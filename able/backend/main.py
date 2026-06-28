"""
FastAPI application.
Serves mock portal and WebSocket endpoint.
"""
import sys
import os
import json
import asyncio

# Windows: SelectorEventLoop doesn't support subprocesses (Playwright needs ProactorEventLoop)
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from computer_use import run_computer_use_loop
from multi_agent import run_multi_agent_loop

app = FastAPI(title="ABLE Backend")

# Allow all origins for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve mock portal static files
PORTAL_DIR = Path(__file__).parent / "mock_portal"
app.mount("/portal-static", StaticFiles(directory=str(PORTAL_DIR)), name="portal")


@app.get("/portal", response_class=HTMLResponse)
async def serve_portal():
    """Serve the mock court portal."""
    with open(PORTAL_DIR / "index.html", encoding="utf-8") as f:
        return f.read()


@app.get("/health")
async def health():
    return {"status": "ok", "api_key_set": bool(os.environ.get("GEMINI_API_KEY"))}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("[WS] Client connected")

    async def ws_send(message: dict):
        """Send a JSON message to the WebSocket client."""
        try:
            await websocket.send_json(message)
        except Exception as e:
            print(f"[WS] Send error: {e}")

    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)

            if message.get("action") == "run_able":
                case_name = message.get("case", "Smith v. State")

                await ws_send({
                    "type": "agent_text",
                    "agent": "system",
                    "text": f"[ABLE] Starting case: {case_name}\n",
                    "thinking": False
                })

                # Phase 1: Computer Use — navigate portal
                await ws_send({
                    "type": "agent_text",
                    "agent": "system",
                    "text": "[Phase 1] Computer Use: Navigating court portal...\n",
                    "thinking": False
                })

                try:
                    await run_computer_use_loop(case_name, ws_send)
                except Exception as e:
                    import traceback
                    err_detail = traceback.format_exc()
                    print(f"[Computer Use Error]\n{err_detail}")
                    await ws_send({
                        "type": "agent_text",
                        "agent": "system",
                        "text": f"[Computer Use Error] {type(e).__name__}: {e}\nContinuing with pre-loaded case file...\n",
                        "thinking": False
                    })

                # Phase 2: Multi-agent loop — draft and critique
                await ws_send({
                    "type": "agent_text",
                    "agent": "system",
                    "text": "[Phase 2] Multi-Agent Loop: Alpha drafting, Beta critiquing...\n",
                    "thinking": False
                })

                # Load case file
                case_file_path = Path(__file__).parent.parent / "demo" / "smith_v_state.md"
                if case_file_path.exists():
                    case_file = case_file_path.read_text()
                else:
                    case_file = (
                        f"Case: {case_name}\n"
                        "Facts: Plaintiff alleges wrongful termination under California Labor Code "
                        "Section 1102.5 (whistleblower protection). Defendant State of California "
                        "disputes protected activity claim."
                    )

                try:
                    final_motion = await run_multi_agent_loop(case_file, ws_send)
                except Exception as e:
                    await ws_send({
                        "type": "error",
                        "message": f"Multi-agent loop error: {str(e)}"
                    })
                    final_motion = None

                # Done
                await ws_send({
                    "type": "task_complete",
                    "output_path": "./output/motion_final.md",
                    "message": "ABLE has completed. Final motion saved."
                })

    except WebSocketDisconnect:
        print("[WS] Client disconnected")
    except Exception as e:
        print(f"[WS] Error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
