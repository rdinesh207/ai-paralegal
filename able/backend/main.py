"""
FastAPI application — ABLE v2.
WebSocket with feedback_queue pattern. Serves 4 mock portals.
"""
import sys
import os
import json
import asyncio

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from research_phase import run_research_phase
from multi_agent import run_multi_agent_loop

app = FastAPI(title="ABLE Backend v2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BACKEND_DIR = Path(__file__).parent
PORTALS_DIR = BACKEND_DIR / "mock_portals"

# Serve portal static assets
if PORTALS_DIR.exists():
    app.mount("/portal-assets", StaticFiles(directory=str(PORTALS_DIR)), name="portal-assets")

# Legacy portal route
PORTAL_DIR = BACKEND_DIR / "mock_portal"
if PORTAL_DIR.exists():
    app.mount("/portal-static", StaticFiles(directory=str(PORTAL_DIR)), name="portal")


def _read_portal(filename: str) -> str:
    path = PORTALS_DIR / filename
    if path.exists():
        return path.read_text(encoding="utf-8")
    return f"<html><body><h1>Portal not found: {filename}</h1></body></html>"


@app.get("/court-portal", response_class=HTMLResponse)
async def court_portal():
    return _read_portal("court_portal.html")


@app.get("/precedents", response_class=HTMLResponse)
async def precedent_portal():
    return _read_portal("precedent_search.html")


@app.get("/counsel", response_class=HTMLResponse)
async def counsel_portal():
    return _read_portal("counsel_search.html")


@app.get("/evidence", response_class=HTMLResponse)
async def evidence_portal():
    return _read_portal("evidence_portal.html")


@app.get("/portal", response_class=HTMLResponse)
async def serve_portal():
    """Legacy single-agent portal route."""
    old_path = PORTAL_DIR / "index.html"
    if old_path.exists():
        return old_path.read_text(encoding="utf-8")
    return _read_portal("court_portal.html")


@app.get("/health")
async def health():
    return {"status": "ok", "api_key_set": bool(os.environ.get("GEMINI_API_KEY"))}


async def handle_run(message: dict, ws_send, feedback_queue: asyncio.Queue):
    """Full ABLE v2 run: Research → Gate 1 → Drafting → Gate 2 → Complete."""
    case_name = message.get("case", "Smith v. State")
    user_task = message.get("task", "Draft motion for summary judgment")
    focus = message.get("focus", "")
    instructions = message.get("instructions", "")

    # Clear any stale feedback from previous runs
    while not feedback_queue.empty():
        try:
            feedback_queue.get_nowait()
        except asyncio.QueueEmpty:
            break

    try:
        # ── Phase 1: Research ──────────────────────────────────────────────
        await ws_send({
            "type": "phase_change",
            "phase": "research",
            "label": "Phase 1: Researching"
        })

        research_findings, gate1_guidance = await run_research_phase(
            case_name, user_task, ws_send, feedback_queue
        )

        # ── Phase 2: Drafting ──────────────────────────────────────────────
        await ws_send({
            "type": "phase_change",
            "phase": "drafting",
            "label": "Phase 2: Drafting"
        })

        case_file_path = Path(__file__).parent.parent / "demo" / "smith_v_state.md"
        if case_file_path.exists():
            case_file = case_file_path.read_text(encoding="utf-8")
        else:
            case_file = (
                f"Case: {case_name}\n"
                "Facts: Plaintiff Jennifer Smith alleges wrongful termination under California Labor Code "
                "Section 1102.5 (whistleblower protection). She filed a complaint with the State Auditor "
                "on January 3, 2024, and was terminated 21 days later on January 24, 2024. "
                "She received 'Exceeds Expectations' performance reviews for 2021, 2022, and 2023. "
                "Defendant State of California disputes protected activity claim, citing reorganization."
            )

        user_guidance = "\n".join(filter(None, [focus, instructions, gate1_guidance]))

        final_motion = await run_multi_agent_loop(
            case_file,
            ws_send,
            user_guidance=user_guidance,
            research_findings=research_findings,
            feedback_queue=feedback_queue,
        )

        # ── Phase 3: Complete ──────────────────────────────────────────────
        await ws_send({
            "type": "phase_change",
            "phase": "complete",
            "label": "Phase 3: Complete"
        })
        await ws_send({
            "type": "task_complete",
            "output_path": "./output/motion_final.md",
            "message": "ABLE has completed. Final motion saved.",
            "motion_text": final_motion or "",
        })

    except asyncio.CancelledError:
        pass
    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        print(f"[handle_run error]\n{tb}")
        await ws_send({"type": "error", "message": f"{type(e).__name__}: {e}"})


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("[WS] Client connected")

    feedback_queue: asyncio.Queue = asyncio.Queue()
    current_run_task = None

    async def ws_send(message: dict):
        try:
            await websocket.send_json(message)
        except Exception as e:
            print(f"[WS] Send error: {e}")

    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            action = message.get("action")

            if action == "run_able":
                # Cancel any in-flight run
                if current_run_task and not current_run_task.done():
                    current_run_task.cancel()
                    try:
                        await current_run_task
                    except asyncio.CancelledError:
                        pass

                current_run_task = asyncio.create_task(
                    handle_run(message, ws_send, feedback_queue)
                )

            elif action in ("user_feedback", "hitl_response", "accept_research"):
                await feedback_queue.put(message)

    except WebSocketDisconnect:
        print("[WS] Client disconnected")
        if current_run_task and not current_run_task.done():
            current_run_task.cancel()
    except Exception as e:
        print(f"[WS] Outer error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
