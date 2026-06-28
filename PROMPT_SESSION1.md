# Claude Code Prompt — Session 1: Backend Engine
## Copy this entire prompt into Claude Code at session start

---

You are building the backend of **ABLE (Autonomous Back-Office Litigation Engine)**, a recursive multi-agent legal AI system for a hackathon. This session builds the complete Python backend. Do not build any frontend yet.

## Context

ABLE is a Python FastAPI server that:
1. Serves a mock county court portal (HTML page)
2. Runs a Gemini Computer Use loop to navigate that portal using Playwright (Gemini sees screenshots → returns click/type actions → Playwright executes them)
3. Runs a multi-agent adversarial loop: Agent Alpha drafts a legal motion, Agent Beta critiques it, Alpha redrafts — recursively
4. Streams all events (screenshots, text chunks, diffs, status) over WebSocket to the frontend

**Working directory**: `able/` (create this directory at repo root if it doesn't exist)

---

## Step 1: Project Structure

Create this exact directory structure:
```
able/
├── .env.example
├── .gitignore
├── backend/
│   ├── requirements.txt
│   ├── main.py
│   ├── gemini_client.py
│   ├── computer_use.py
│   ├── multi_agent.py
│   └── mock_portal/
│       └── index.html
└── demo/
    └── smith_v_state.md
```

---

## Step 2: Files to Create

### `able/.env.example`
```
GEMINI_API_KEY=your_key_here
```

### `able/.gitignore`
```
.env
__pycache__/
*.pyc
venv/
.venv/
node_modules/
dist/
output/
*.log
```

### `able/backend/requirements.txt`
```
fastapi==0.111.0
uvicorn[standard]==0.29.0
websockets==12.0
python-dotenv==1.0.1
google-genai==2.8.0
playwright==1.44.0
python-multipart==0.0.9
aiofiles==23.2.1
```

### `able/backend/mock_portal/index.html`

Create a realistic-looking mock county court portal with:
- A dark navy header: "Riverside County Superior Court — Case Management Portal"
- Login form with username (`paralegal@lawfirm.com`) and password fields pre-filled with `••••••••`
- A "Sign In" button
- After clicking Sign In (simulate with JavaScript show/hide), show:
  - A case search bar with placeholder "Search by case number or party name"
  - A "Search" button
  - When the search button is clicked, show a case results table with one row:
    - Case #: `2024-CV-08821`
    - Parties: `Smith v. State of California`
    - Filed: `2024-03-15`
    - Status: `Active`
    - A "View Docket" link
  - When "View Docket" is clicked, show a docket list:
    - Document 1: "Complaint.pdf" — Download link
    - Document 2: "Motion_to_Dismiss.pdf" — Download link
    - Document 3: "Deposition_Transcript.pdf" — Download link
  - Download links should trigger `<a href="#" download>` (no real file needed, just the click action)
- Style it to look like a real government portal: Arial font, navy/gray color scheme, table borders
- All state transitions handled with vanilla JavaScript (no frameworks)

### `able/backend/gemini_client.py`

```python
"""
Gemini Interactions API wrapper.
Handles stateful sessions via previous_interaction_id.
"""
import os
import base64
from google import genai
from dotenv import load_dotenv

load_dotenv()

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

# Model constants — DO NOT CHANGE THESE
COMPUTER_USE_MODEL = "gemini-3-flash-preview"    # Only model supporting Computer Use tool
AGENT_MODEL = "gemini-3.5-flash"                  # For multi-agent loop

SCREEN_WIDTH = 1440
SCREEN_HEIGHT = 900


def denorm_x(x: int) -> int:
    """Convert normalized coordinate (0-999) to pixel x."""
    return int(x / 1000 * SCREEN_WIDTH)


def denorm_y(y: int) -> int:
    """Convert normalized coordinate (0-999) to pixel y."""
    return int(y / 1000 * SCREEN_HEIGHT)


def screenshot_to_base64(page) -> str:
    """Capture Playwright page screenshot as base64 JPEG string."""
    buf = page.screenshot(type="jpeg", quality=60, full_page=False)
    return base64.b64encode(buf).decode("utf-8")


def create_computer_use_interaction(goal: str, screenshot_b64: str, previous_id: str = None):
    """
    Create or continue a Computer Use interaction.
    Returns the interaction object.
    """
    image_input = {
        "type": "image",
        "data": screenshot_b64,
        "mime_type": "image/jpeg"
    }
    text_input = {"type": "text", "text": goal}

    kwargs = dict(
        model=COMPUTER_USE_MODEL,
        input=[text_input, image_input],
        tools=[{"type": "computer_use", "environment": "browser"}],
    )
    if previous_id:
        kwargs["previous_interaction_id"] = previous_id

    return client.interactions.create(**kwargs)


def create_agent_interaction(system_instruction: str, user_input: str, previous_id: str = None):
    """
    Create or continue a standard agent interaction (Alpha/Beta loop).
    store=True enables server-side state retention.
    """
    kwargs = dict(
        model=AGENT_MODEL,
        system_instruction=system_instruction,
        input=user_input,
        store=True,
    )
    if previous_id:
        kwargs["previous_interaction_id"] = previous_id

    return client.interactions.create(**kwargs)


def extract_text_from_interaction(interaction) -> str:
    """Extract the final text output from an interaction response."""
    texts = []
    for step in interaction.steps:
        if step.type == "model_output":
            for content in step.content:
                if content.type == "text":
                    texts.append(content.text)
    return "\n".join(texts)


def get_function_calls(interaction) -> list:
    """Extract all function_call steps from a Computer Use interaction."""
    return [s for s in interaction.steps if s.type == "function_call"]


def build_function_responses(page, results: list) -> list:
    """
    After executing Playwright actions, build the function_result payloads
    to send back to Gemini with the new screenshot.
    """
    import json
    screenshot_b64 = screenshot_to_base64(page)
    current_url = page.url
    function_responses = []
    for fname, call_id, action_result in results:
        function_responses.append({
            "type": "function_result",
            "name": fname,
            "call_id": call_id,
            "result": [
                {
                    "type": "text",
                    "text": json.dumps({"url": current_url, **action_result})
                },
                {
                    "type": "image",
                    "data": screenshot_b64,
                    "mime_type": "image/jpeg"
                }
            ]
        })
    return function_responses
```

### `able/backend/computer_use.py`

```python
"""
Computer Use loop: Gemini sees screenshots, Playwright executes actions.
Yields WebSocket messages for the frontend.
"""
import time
import asyncio
from playwright.sync_api import sync_playwright
from gemini_client import (
    client, COMPUTER_USE_MODEL, SCREEN_WIDTH, SCREEN_HEIGHT,
    screenshot_to_base64, create_computer_use_interaction,
    get_function_calls, build_function_responses, denorm_x, denorm_y
)

PORTAL_URL = "http://localhost:8000/portal"
TURN_LIMIT = 8  # Reduce to 3 during development to save budget


async def execute_playwright_actions(page, function_calls: list) -> list:
    """
    Execute all Playwright actions from a Computer Use response.
    Returns list of (fname, call_id, result_dict) tuples.
    """
    results = []
    for fc in function_calls:
        fname = fc.name
        args = fc.arguments
        result = {}

        try:
            if fname == "open_web_browser":
                pass  # already open

            elif fname == "navigate":
                page.goto(args.get("url", PORTAL_URL))
                page.wait_for_load_state(timeout=5000)

            elif fname == "click_at":
                px = denorm_x(args["x"])
                py = denorm_y(args["y"])
                page.mouse.click(px, py)
                page.wait_for_load_state(timeout=3000)

            elif fname == "type_text_at":
                px = denorm_x(args["x"])
                py = denorm_y(args["y"])
                page.mouse.click(px, py)
                page.keyboard.press("Control+A")
                page.keyboard.press("Backspace")
                page.keyboard.type(args["text"])
                if args.get("press_enter", True):
                    page.keyboard.press("Enter")
                    page.wait_for_load_state(timeout=3000)

            elif fname == "scroll_document":
                direction = args.get("direction", "down")
                if direction == "down":
                    page.keyboard.press("PageDown")
                elif direction == "up":
                    page.keyboard.press("PageUp")

            elif fname == "go_back":
                page.go_back()

            elif fname == "search":
                page.goto("https://www.google.com")

            elif fname == "wait_5_seconds":
                time.sleep(5)

            else:
                result = {"warning": f"Unimplemented action: {fname}"}

        except Exception as e:
            result = {"error": str(e)}

        results.append((fname, fc.id, result))
        time.sleep(0.5)  # Brief pause between actions

    return results


async def run_computer_use_loop(case_name: str, ws_send):
    """
    Full Computer Use loop. Navigates mock portal, extracts case docket.
    Streams playwright_frame messages via ws_send callback.
    
    ws_send: async callable that accepts a dict and sends it over WebSocket
    """
    goal = (
        f"Navigate to the court portal and find the case '{case_name}'. "
        "Log in with username 'paralegal@lawfirm.com' and password 'password123'. "
        "Search for the case, view the docket, and click on all document download links. "
        "Report what documents you found."
    )

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)  # headless=False for demo visibility
        context = browser.new_context(
            viewport={"width": SCREEN_WIDTH, "height": SCREEN_HEIGHT}
        )
        page = context.new_page()
        page.goto(PORTAL_URL)

        # Initial screenshot
        initial_screenshot = screenshot_to_base64(page)

        # Stream initial frame
        await ws_send({
            "type": "playwright_frame",
            "data": initial_screenshot,
            "action": "navigate",
            "x": 0, "y": 0
        })

        # First interaction
        interaction = create_computer_use_interaction(goal, initial_screenshot)
        extracted_docs = []

        for turn in range(TURN_LIMIT):
            function_calls = get_function_calls(interaction)

            # Check if model is done (no more function calls)
            has_calls = len(function_calls) > 0
            if not has_calls:
                final_text = ""
                for step in interaction.steps:
                    if step.type == "model_output":
                        for c in step.content:
                            if c.type == "text":
                                final_text += c.text
                await ws_send({
                    "type": "agent_text",
                    "agent": "computer_use",
                    "text": f"[Portal Navigation Complete]\n{final_text}",
                    "thinking": False
                })
                break

            # Execute actions
            results = await execute_playwright_actions(page, function_calls)

            # Stream each action's screenshot
            for fname, call_id, result in results:
                screenshot_b64 = screenshot_to_base64(page)
                # Get coordinates for overlay if available
                fc = next((f for f in function_calls if f.id == call_id), None)
                x_coord = denorm_x(fc.arguments.get("x", 0)) if fc and "x" in fc.arguments else 0
                y_coord = denorm_y(fc.arguments.get("y", 0)) if fc and "y" in fc.arguments else 0

                await ws_send({
                    "type": "playwright_frame",
                    "data": screenshot_b64,
                    "action": fname,
                    "x": x_coord,
                    "y": y_coord
                })

            # Build function responses and continue
            function_responses = build_function_responses(page, results)
            interaction = client.interactions.create(
                model=COMPUTER_USE_MODEL,
                previous_interaction_id=interaction.id,
                input=function_responses,
                tools=[{"type": "computer_use", "environment": "browser"}]
            )

        browser.close()

    return extracted_docs
```

### `able/backend/multi_agent.py`

```python
"""
Multi-agent adversarial loop.
Agent Alpha drafts, Agent Beta critiques, Alpha redrafts.
Yields WebSocket messages for the frontend.
"""
from gemini_client import create_agent_interaction, extract_text_from_interaction

MAX_ITERATIONS = 3  # Reduce to 1 during development
QUALITY_THRESHOLD = 0.85  # Score at which Beta is satisfied

ALPHA_SYSTEM = """You are Agent Alpha, a senior appellate litigator at a top-tier law firm.
Your task is to draft a motion for summary judgment that is:
- Legally rigorous and citation-ready
- Structured with Introduction, Statement of Facts, Legal Standard, Argument, Conclusion
- Persuasive and airtight

When revising, carefully address every critique point from opposing counsel.
Output only the motion text, formatted in legal brief style."""

BETA_SYSTEM = """You are Agent Beta, an aggressive opposing counsel and former federal clerk.
Your ONLY job is to destroy Agent Alpha's legal argument.
Find every flaw: logical fallacies, missing case citations, weak fact patterns, procedural errors.
Also provide a quality score from 0.0 to 1.0 where:
- 0.0–0.5: Fatal flaws, argument will be dismissed
- 0.5–0.75: Significant weaknesses, needs major revision
- 0.75–0.85: Minor weaknesses, needs targeted revision
- 0.85–1.0: Argument is sound, minor polish only

Format your response as:
SCORE: [0.0-1.0]
CRITIQUE:
[Your detailed critique]"""


def parse_beta_score(critique_text: str) -> float:
    """Extract the numeric score from Beta's critique response."""
    import re
    match = re.search(r'SCORE:\s*([0-9.]+)', critique_text)
    if match:
        try:
            return float(match.group(1))
        except ValueError:
            pass
    return 0.5  # Default if parsing fails


async def run_multi_agent_loop(case_file: str, ws_send):
    """
    Full adversarial multi-agent loop.
    
    case_file: string containing the case facts and documents
    ws_send: async callable to stream messages to frontend
    """
    alpha_interaction_id = None
    current_draft = None
    current_critique = None

    for iteration in range(1, MAX_ITERATIONS + 1):
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": None,
            "threshold": QUALITY_THRESHOLD,
            "status": "drafting"
        })

        # ── Agent Alpha: Draft or Redraft ──────────────────────────────────
        if iteration == 1:
            alpha_prompt = f"""Draft a motion for summary judgment for the following case.
Use all provided facts and documents.

CASE FILE:
{case_file}

Draft the complete motion now."""
        else:
            alpha_prompt = f"""Revise your motion based on opposing counsel's critique.
Address every point raised. Strengthen every weakness identified.

OPPOSING COUNSEL'S CRITIQUE:
{current_critique}

Provide the complete revised motion."""

        await ws_send({
            "type": "agent_text",
            "agent": "alpha",
            "text": f"\n[Agent Alpha — Iteration {iteration}: {'Drafting' if iteration == 1 else 'Redrafting'}]\n",
            "thinking": False
        })

        alpha_interaction = create_agent_interaction(
            system_instruction=ALPHA_SYSTEM,
            user_input=alpha_prompt,
            previous_id=alpha_interaction_id
        )
        alpha_interaction_id = alpha_interaction.id
        current_draft = extract_text_from_interaction(alpha_interaction)

        # Stream Alpha's output in chunks
        words = current_draft.split()
        chunk_size = 20
        for i in range(0, len(words), chunk_size):
            chunk = " ".join(words[i:i+chunk_size]) + " "
            await ws_send({
                "type": "agent_text",
                "agent": "alpha",
                "text": chunk,
                "thinking": False
            })

        # ── Agent Beta: Critique ────────────────────────────────────────────
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": None,
            "threshold": QUALITY_THRESHOLD,
            "status": "critiquing"
        })

        await ws_send({
            "type": "agent_text",
            "agent": "beta",
            "text": f"\n[Agent Beta — Adversarial Review of Iteration {iteration}]\n",
            "thinking": False
        })

        beta_interaction = create_agent_interaction(
            system_instruction=BETA_SYSTEM,
            user_input=f"Critique this motion:\n\n{current_draft}"
        )
        current_critique = extract_text_from_interaction(beta_interaction)
        score = parse_beta_score(current_critique)

        # Stream Beta's critique as a thought trace
        await ws_send({
            "type": "thought",
            "agent": "beta",
            "text": current_critique
        })

        # Send diff update (old=previous draft or empty, new=current draft)
        await ws_send({
            "type": "diff_update",
            "old_text": "" if iteration == 1 else current_draft,
            "new_text": current_draft,
            "iteration": iteration
        })

        # Send loop status with score
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": round(score, 2),
            "threshold": QUALITY_THRESHOLD,
            "status": "scored"
        })

        # Check if we've met the threshold
        if score >= QUALITY_THRESHOLD:
            await ws_send({
                "type": "agent_text",
                "agent": "beta",
                "text": f"\n[Agent Beta — Score {score:.2f} exceeds threshold {QUALITY_THRESHOLD}. Motion approved.]\n",
                "thinking": False
            })
            break

        if iteration == MAX_ITERATIONS:
            await ws_send({
                "type": "agent_text",
                "agent": "alpha",
                "text": f"\n[Max iterations reached. Final score: {score:.2f}]\n",
                "thinking": False
            })

    # Save final motion
    import os
    os.makedirs("output", exist_ok=True)
    with open("output/motion_final.md", "w") as f:
        f.write(current_draft or "")

    return current_draft
```

### `able/backend/main.py`

```python
"""
FastAPI application.
Serves mock portal and WebSocket endpoint.
"""
import os
import json
import asyncio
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
    with open(PORTAL_DIR / "index.html") as f:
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
                    await ws_send({
                        "type": "agent_text",
                        "agent": "system",
                        "text": f"[Computer Use Error] {str(e)}\nContinuing with pre-loaded case file...\n",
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
                    case_file = f"Case: {case_name}\nFacts: Plaintiff alleges wrongful termination under California Labor Code Section 1102.5 (whistleblower protection). Defendant State of California disputes protected activity claim."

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
        except:
            pass
```

### `able/demo/smith_v_state.md`

Create a realistic 2-page legal case file with:
- Case number: 2024-CV-08821
- Parties: Jane Smith (Plaintiff) vs. State of California, Department of Motor Vehicles (Defendant)
- Facts: Jane Smith was a senior data analyst at the DMV who reported fraudulent mileage data manipulation in state vehicle fleet records to her supervisor and then to the State Auditor's Office. Three weeks after the report, she was terminated for alleged "performance issues." The DMV has no documented history of performance concerns prior to the whistleblower report.
- Claims: (1) Violation of California Labor Code § 1102.5 (whistleblower retaliation), (2) Wrongful termination in violation of public policy
- Key evidence: Email chain showing report to supervisor, State Auditor complaint timestamp, HR termination notice dated 21 days after complaint, 3 years of positive performance reviews
- Relevant precedents: Yanowitz v. L'Oreal USA (2005), Freund v. Nycomed Amersham (2003)

---

## Step 3: Verify Everything Works

After creating all files:

1. Create and activate virtual environment:
```bash
cd able/backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
```

2. Create `.env` file from `.env.example` — add the actual Gemini API key from `../hackathon-info.md` (devstar7032@gcplab.me account at aistudio.google.com/api-keys)

3. Start the server:
```bash
cd able/backend
uvicorn main:app --reload --port 8000
```

4. Verify endpoints:
- `curl http://localhost:8000/health` → should return `{"status": "ok", "api_key_set": true}`
- Open `http://localhost:8000/portal` in browser → should show court portal HTML
- Test WebSocket: `python -c "import asyncio, websockets, json; asyncio.run((lambda: websockets.connect('ws://localhost:8000/ws'))().__aenter__())"` (or use wscat)

5. Test the full pipeline with a quick smoke test:
```python
# test_smoke.py (run from able/backend with venv active)
import asyncio
import websockets
import json

async def test():
    async with websockets.connect("ws://localhost:8000/ws") as ws:
        await ws.send(json.dumps({"action": "run_able", "case": "Smith v. State"}))
        for _ in range(10):  # Read first 10 messages
            msg = await asyncio.wait_for(ws.recv(), timeout=30)
            data = json.loads(msg)
            print(f"[{data['type']}]", data.get('text', data.get('action', ''))[:80])

asyncio.run(test())
```

---

## Important Notes

- **GEMINI_API_KEY**: Get it from https://aistudio.google.com/api-keys using account devstar7032@gcplab.me (password: asEd7pyme7). Store in `.env` only.
- **Budget**: During development, set `TURN_LIMIT = 3` in `computer_use.py` and `MAX_ITERATIONS = 1` in `multi_agent.py` to conserve the $7.50 dev budget.
- **Computer Use model**: Must be `gemini-3-flash-preview` — any other model name will fail silently or error.
- **Agent model**: Use `gemini-3.5-flash` for Alpha and Beta — this has the 1M context window.
- **Playwright**: Run with `headless=False` so judges can see the browser during demo. Switch to `headless=True` if running on a server.
- Do NOT use Streamlit. Do NOT use RAG or vector databases. Do NOT use any database.

## Session Complete When

All success criteria in SESSION_PLAN.md Session 1 are met:
- Server runs, `/health` returns ok, `/portal` serves HTML, `/ws` streams JSON messages
- Computer Use loop executes Playwright actions against mock portal
- Multi-agent loop produces a draft + critique + revised draft
- All 6 WebSocket message types confirmed working
