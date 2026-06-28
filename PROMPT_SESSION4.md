# ABLE v2 — Session 4 Implementation Prompt
## Use this in a new Claude Code session · Sonnet 4.6 · MEDIUM mode

---

You are building **ABLE v2** — a complete redesign of the Autonomous Back-Office Litigation Engine for the AI Engineer World's Fair Hackathon 2026. Sessions 1–3 built a working MVP. This session upgrades it into a demo-ready system that clearly shows "4 things ABLE does that no paralegal can."

Read `ABLE_V2_PLAN.md` in full before writing any code. It contains complete UI specs, component architecture, mock portal designs, backend architecture, and implementation order. Follow it precisely.

---

## What exists (do not break these)

### Backend (`able/backend/`)
- `main.py` — FastAPI + WebSocket at ws://localhost:8000/ws. Currently handles `run_able` and `hitl_response` actions.
- `computer_use.py` — Single CU agent. Playwright runs in a dedicated background thread with `ProactorEventLoop`. Thread + queue pattern works. **Do not change this architecture.**
- `multi_agent.py` — Alpha/Beta adversarial loop. `run_multi_agent_loop(case_file, ws_send)`. Works.
- `gemini_client.py` — Wraps `google-genai` SDK. `client.interactions.create()` with `gemini-3.5-flash`. Computer Use via `tools=[{"type": "computer_use", "environment": "browser"}]`. Uses PNG screenshots (not JPEG). **Do not revert to JPEG.**
- `run.py` — `uvicorn.run("main:app", reload=False)`. Sets `WindowsProactorEventLoopPolicy` before uvicorn. **Always use this to start the backend, never `uvicorn` CLI directly.**
- `mock_portal/index.html` — Simple single-page login form. Will be replaced.

### Frontend (`able/frontend/`)
- React 18 + Vite 5 + Tailwind CSS 3.4
- `src/workers/websocket.worker.js` — WebSocket in a Web Worker. `CONNECT` → creates `new WebSocket('ws://localhost:8000/ws')`. Posts `STATUS` and `MESSAGE` events back to main thread. **Do not break this pattern.**
- `App.jsx` — Handles all 7 WebSocket message types including `hitl_required` modal.
- `vite.config.js` — Proxies `/ws` to `ws://localhost:8000`.
- `package.json` — `react-diff-viewer-continued@3.4.0` installed.

### Critical constraints
- **Windows/ProactorEventLoop**: Playwright MUST run in a separate thread from uvicorn's event loop. The existing `_thread_worker` + `_playwright_inner` pattern in `computer_use.py` is correct. Never call `asyncio.run()` from a running event loop.
- **google-cloud-aiplatform is removed from PyPI (June 24, 2026)** — do NOT install it, do NOT use Vertex AI SDK.
- **google-genai >= 2.7.0 is required** for `interactions.create` computer use support. It is already installed.
- **PNG only** — all screenshots must be `type="png"`. JPEG causes 400 errors from the Interactions API.
- Backend starts with `.\venv\Scripts\python run.py` (Windows). Frontend with `npm run dev`.

---

## What to build in this session

### Priority 1 — Fix critical UI bugs (do these FIRST, they take < 30 min)

**Bug 1: Diff view unreadable font**
The `react-diff-viewer-continued` component renders with monospace letter-spaced characters that are nearly unreadable in the demo. Fix by adding CSS overrides to `able/frontend/src/index.css`:
```css
/* Target the internal structure of react-diff-viewer-continued */
/* Check the rendered DOM first with browser devtools to find the exact class names */
/* The text in diff cells should use readable font, normal letter-spacing */
/* Suggested fix: set font-family to Georgia/serif, letter-spacing: normal, line-height: 1.6 */
```
Or replace with `diff2html` library: `npm install diff2html`. Use `Diff.createTwoFilesPatch()` from the `diff` package to generate a patch string, then render with `html()` from diff2html. This is cleaner and more readable.

**Bug 2: Playwright Mirror dead space**
The screenshot container has large empty black areas above/below the portal image. The `img` tag uses `object-contain` inside a tall flex container. Fix: remove the flex centering and instead let the image drive the container height, or use `object-fill` with a fixed aspect ratio. The portal (1440×900) should fill the panel from top to bottom.

### Priority 2 — 4 Mock Portals

Replace `able/backend/mock_portal/index.html` with `able/backend/mock_portals/court_portal.html` (multi-page SPA).

Create 3 new portals:
- `able/backend/mock_portals/precedent_search.html`
- `able/backend/mock_portals/counsel_search.html`  
- `able/backend/mock_portals/evidence_portal.html`

Each portal should have 4–5 distinct navigable pages so that Gemini's Computer Use shows clear page-state changes in the screenshots.

**Court Portal (5 pages):**
1. Login form with username/password (pre-filled for demo)
2. Dashboard with case search bar + Recent Cases table showing 2024-CV-08821
3. Search results page for "2024-CV-08821"
4. Case detail page with tabs: Overview / Docket Entries / Documents / Parties
5. Docket entry view / Document viewer showing Exhibit content

**Precedent Search Portal (4 pages):**
1. Search home (legal database, search bar)
2. Search results for "California Labor Code 1102.5 whistleblower temporal proximity" — show 4 real case names (Yanowitz, Freund, Morgan, McRae)
3. Case detail page for Yanowitz v. L'Oreal USA (2005) — key holding
4. Case detail page for Freund v. Nycomed Amersham (2003) — temporal proximity holding

**Counsel Intelligence Portal (4 pages):**
1. Attorney search home
2. Search results for "California AG Labor Division"
3. Attorney profile page: case history, win/loss in Lab §1102.5 cases (2/8 wins)
4. Loss detail: sample case where AG lost on similar whistleblower facts

**Evidence Portal (4 pages):**
1. Document list: Exhibits A–F with file names, dates, page counts
2. Exhibit A (email chain, Dec 22 2023) — full text
3. Exhibit B (State Auditor receipt SA-2024-0041) — with timestamp
4. Exhibit D (Performance reviews "Exceeds Expectations" 2021–2023)

Add routes in `main.py` to serve these 4 portals:
```python
# Mount static portals
app.mount("/portals", StaticFiles(directory=str(PORTALS_DIR)), name="portals")

@app.get("/court-portal", response_class=HTMLResponse)
async def court_portal(): ...

@app.get("/precedents", response_class=HTMLResponse)
async def precedent_portal(): ...

@app.get("/counsel", response_class=HTMLResponse)  
async def counsel_portal(): ...

@app.get("/evidence", response_class=HTMLResponse)
async def evidence_portal(): ...
```

### Priority 3 — research_phase.py (4 parallel CU agents)

Create `able/backend/research_phase.py`:

```python
"""
Research phase: 4 parallel Computer Use agents.
Each runs in its own thread with its own ProactorEventLoop (same pattern as computer_use.py).
Frames tagged with agent_id so frontend routes to correct quadrant.
"""

CU_AGENTS = [
    {
        "id": "cu1",
        "label": "Court Portal",
        "url": "http://localhost:8000/court-portal",
        "goal": """You are controlling a browser on a Riverside County court portal.
Complete these steps IN ORDER — look at the screenshot and execute the NEXT incomplete step:
1. If on LOGIN page: fill username field with 'atty@courthouse.com', fill password, click 'Log In'
2. If on DASHBOARD: click on case '2024-CV-08821' in the Recent Cases table
3. If on CASE DETAIL overview: click the 'Docket Entries' tab
4. If on DOCKET ENTRIES: click on the most recent entry (DEPOSITION July 19)
5. If on a DOCUMENT: you are done, return no function call
Execute exactly ONE action for the current step."""
    },
    {
        "id": "cu2",
        "label": "Precedent Search",
        "url": "http://localhost:8000/precedents",
        "goal": """You are searching a legal database for case precedents.
Complete these steps IN ORDER:
1. If on SEARCH HOME: type 'California Labor Code 1102.5 whistleblower temporal proximity' in the search bar, press Enter
2. If on SEARCH RESULTS: click on the first result (Yanowitz v. L'Oreal USA)
3. If on CASE DETAIL (Yanowitz): read the holding text, then click Back to Results
4. If back on RESULTS: click on the second result (Freund v. Nycomed)
5. If on second CASE DETAIL: you are done, return no function call
Execute exactly ONE action."""
    },
    {
        "id": "cu3",
        "label": "Opposing Counsel",
        "url": "http://localhost:8000/counsel",
        "goal": """You are profiling opposing counsel in a court records database.
Complete these steps IN ORDER:
1. If on SEARCH HOME: type 'California Attorney General Labor Division' in the search field, click Search
2. If on SEARCH RESULTS: click on the 'Office of the Attorney General, Labor & Employment' entry
3. If on ATTORNEY PROFILE: click on the 'Case History' tab to see win/loss record
4. If on CASE HISTORY: click on any case marked 'L' (loss) to see what argument failed
5. If on LOSS DETAIL: you are done, return no function call
Execute exactly ONE action."""
    },
    {
        "id": "cu4",
        "label": "Evidence Mapper",
        "url": "http://localhost:8000/evidence",
        "goal": """You are reading exhibits in an evidence repository to map them to legal claims.
Complete these steps IN ORDER:
1. If on DOCUMENT LIST: click on 'Exhibit A — Email Chain Dec 22 2023'
2. If reading EXHIBIT A: read the content about the whistleblower report, then click Back
3. If back on LIST: click on 'Exhibit B — State Auditor Complaint Receipt'
4. If reading EXHIBIT B: note the timestamp January 3 2024 9:47 AM, then click Back
5. If back on LIST after reading 2+ exhibits: you are done, return no function call
Execute exactly ONE action."""
    },
]

async def run_research_phase(case_name: str, user_task: str, ws_send, feedback_queue) -> dict:
    """Run all 4 CU agents in parallel threads, stream frames tagged by agent_id."""
    # Each agent gets its own stdlib_queue.Queue for frames
    # Main asyncio loop polls all 4 queues concurrently
    # Returns dict of findings from all 4 agents
    ...
```

Key implementation notes:
- Use `threading.Thread` for each agent (same pattern as `computer_use.py`)
- Tag each `playwright_frame` event with `agent_id` field
- Run `TURN_LIMIT = 5` per agent
- Stream all frames to ws_send as they arrive (interleaved is fine)
- After all agents finish, send `research_complete` event with synthesized findings

### Priority 4 — Feedback Gate Architecture

Refactor `main.py` to support mid-run feedback:

```python
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    feedback_queue = asyncio.Queue()
    current_run_task = None
    
    async def ws_send(message: dict):
        await websocket.send_json(message)
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            action = message.get("action")
            if action == "run_able":
                if current_run_task and not current_run_task.done():
                    current_run_task.cancel()
                current_run_task = asyncio.create_task(
                    handle_run(message, ws_send, feedback_queue)
                )
            elif action in ("user_feedback", "hitl_response"):
                await feedback_queue.put(message)
    except WebSocketDisconnect:
        if current_run_task:
            current_run_task.cancel()

async def handle_run(message: dict, ws_send, feedback_queue: asyncio.Queue):
    """Full ABLE run. Pauses at feedback gates waiting for user input."""
    case_name = message.get("case", "Smith v. State")
    user_task = message.get("task", "Draft motion for summary judgment")
    focus = message.get("focus", "")
    instructions = message.get("instructions", "")
    
    # Clear any stale feedback
    while not feedback_queue.empty():
        feedback_queue.get_nowait()
    
    try:
        # PHASE 1: Research
        await ws_send({"type": "phase_change", "phase": "research", "label": "Phase 1: Researching"})
        research_findings, gate1_guidance = await run_research_phase(
            case_name, user_task, ws_send, feedback_queue
        )
        
        # PHASE 2: Drafting
        await ws_send({"type": "phase_change", "phase": "drafting", "label": "Phase 2: Drafting"})
        
        case_file_path = Path(__file__).parent.parent / "demo" / "smith_v_state.md"
        case_file = case_file_path.read_text() if case_file_path.exists() else f"Case: {case_name}"
        
        user_guidance = "\n".join(filter(None, [focus, instructions, gate1_guidance]))
        
        final_motion = await run_multi_agent_loop(
            case_file, ws_send, 
            user_guidance=user_guidance,
            research_findings=research_findings,
            feedback_queue=feedback_queue
        )
        
        # PHASE 3: Complete
        await ws_send({"type": "phase_change", "phase": "complete", "label": "Phase 3: Complete"})
        await ws_send({
            "type": "task_complete",
            "output_path": "./output/motion_final.md",
            "message": "ABLE has completed. Final motion saved.",
            "motion_text": final_motion or ""
        })
        
    except asyncio.CancelledError:
        pass
    except Exception as e:
        import traceback
        await ws_send({"type": "error", "message": f"{type(e).__name__}: {e}"})
```

Update `multi_agent.py` to accept `user_guidance`, `research_findings`, and `feedback_queue`:

```python
async def run_multi_agent_loop(
    case_file: str, 
    ws_send,
    user_guidance: str = "",
    research_findings: dict = None,
    feedback_queue: asyncio.Queue = None
):
    # Build research context string from findings
    research_context = ""
    if research_findings:
        research_context = build_research_context(research_findings)
    
    for iteration in range(1, MAX_ITERATIONS + 1):
        # Alpha draft prompt includes research_context + user_guidance
        if iteration == 1:
            alpha_prompt = f"""Draft a motion for summary judgment.

CASE FILE:
{case_file}

{research_context}

{f"USER GUIDANCE: {user_guidance}" if user_guidance else ""}

Draft the complete motion now."""
        else:
            # After scoring, ask for feedback at Gate 2 (non-blocking, 20s timeout)
            if feedback_queue:
                await ws_send({
                    "type": "feedback_prompt",
                    "gate": 2,
                    "prompt": f"Score {score:.2f} — below threshold. Add revision guidance (or wait 20s to skip):",
                    "placeholder": "e.g. Strengthen pretext argument, cite Morgan v. Regents...",
                    "timeout": 20
                })
                try:
                    feedback = await asyncio.wait_for(feedback_queue.get(), timeout=20.0)
                    user_guidance = feedback.get("text", user_guidance)
                except asyncio.TimeoutError:
                    pass
            
            alpha_prompt = f"""Revise your motion based on Beta's critique.
Address every point raised. {f"ADDITIONAL GUIDANCE: {user_guidance}" if user_guidance else ""}

CRITIQUE:
{current_critique}

Provide the complete revised motion."""
        
        # ... rest of loop unchanged ...
```

### Priority 5 — Frontend Phase Architecture

Redesign `App.jsx` as a phase state machine:

```jsx
const PHASES = {
  CONFIG: 'config',      // Pre-run form
  RESEARCH: 'research',  // 2×2 CU grid
  GATE1: 'gate1',        // Post-research review
  DRAFTING: 'drafting',  // Diff + timeline
  COMPLETE: 'complete'   // Final motion
}
```

New components to build:

**`ConfigPhase.jsx`** — Pre-run task form
- Case number input (default: 2024-CV-08821)
- Motion type select: Motion for Summary Judgment / Motion to Dismiss / Demurrer
- Focus areas textarea (default: "temporal proximity, pretext defense, whistleblower protection")
- Additional instructions textarea (free text)
- Large "▶ START ABLE" button
- Sends: `{action: 'run_able', case, task, focus, instructions}`

**`ResearchPhase.jsx`** — 2×2 agent grid
- 4 `AgentQuadrant` components in a 2×2 CSS grid
- Each quadrant shows: agent label, current screenshot (fills container), current action, finding badge

**`AgentQuadrant.jsx`** — Single agent window
- Shows the latest `playwright_frame` for this `agent_id`
- `img` fills the entire quadrant (no dead space — use `object-fill` or `width:100% height:100%`)
- Bottom bar: action label + coordinates
- Top badge: `RESEARCHING` → `COMPLETE` → finding summary

**`FeedbackGate.jsx`** — Reusable feedback overlay (used at Gate 1 and Gate 2)
```jsx
// Gate 1: full-screen research review
// Gate 2: smaller inline card
// Props: gate, findings, prompt, placeholder, timeout, onSubmit, onSkip
```

**`DraftingPhase.jsx`** — 3-panel drafting view
- Left sidebar (collapsible): research findings from all 4 agents
- Center: fixed DiffGatePanel (readable font)
- Right: TimelinePanel (phase progress + event log)

**`TimelinePanel.jsx`** — Phase progress + event stream
```jsx
// Top section: Phase stepper (Research → Gate 1 → Drafting → Complete)
// Bottom section: scrollable event log (replaces current OrchestratorPanel)
// Events: agent_text, thought, loop_status rendered as timeline items
```

**`FinalMotion.jsx`** — Phase 3 complete view
- Full readable motion text (not monospace, proper line height)
- Score display with large number
- Export buttons: Download .md, Copy to clipboard
- "Run again" button to go back to ConfigPhase

### Priority 6 — Header redesign

Replace the current minimal header with a `PhaseHeader.jsx`:
- Left: ABLE logo + "Autonomous Back-Office Litigation Engine"
- Center: Phase stepper (dots or breadcrumb: Config → Research → Review → Draft → Complete)
- Right: Case number + iteration badge + status indicator

The phase stepper should visually show progress and where the user is in the workflow.

---

## Testing Checklist

Before marking this session complete, verify:

**Computer Use:**
- [ ] All 4 CU agents start their portals and show screenshots in the 2×2 grid
- [ ] Each agent navigates at least 3 visible page-state changes
- [ ] No `BadRequestError` (400) from Gemini — use operator-framing goal prompts
- [ ] `playwright_frame` events arrive tagged with correct `agent_id`

**Feedback Gates:**
- [ ] Gate 0 (ConfigPhase): task form submits correctly, values arrive in `handle_run`
- [ ] Gate 1: research_complete fires, feedback overlay appears, user input reaches `handle_run`
- [ ] Gate 2: feedback_prompt fires after iter 1 score, 20s timeout works if user doesn't type
- [ ] Backend `feedback_queue` receives messages correctly without race conditions

**UI:**
- [ ] Diff view text is readable (test by running and checking the center panel)
- [ ] No black dead space in any screenshot panel
- [ ] Phase transitions update the header and switch the main layout
- [ ] FeedbackGate overlay appears and dismisses correctly

**Integration:**
- [ ] Full end-to-end run without crashes: Config → Research (4 agents) → Gate 1 → Draft → Complete
- [ ] Backend restart required: `.\venv\Scripts\python run.py` (run.py, not uvicorn CLI)
- [ ] Frontend: `npm run dev` in `able/frontend`

---

## Key Technical Warnings

1. **Windows + 4 parallel Playwright browsers**: Each browser needs ~300MB RAM. Total: ~1.5GB. Make sure the laptop has enough memory. If it crashes, set TURN_LIMIT=3 per agent and test one agent at a time first.

2. **ProactorEventLoop per thread**: Each CU agent thread MUST create its own `asyncio.new_event_loop()` with `WindowsProactorEventLoopPolicy`. Copy the exact pattern from `computer_use.py`'s `_thread_worker`.

3. **WebSocket message routing**: The `research_frame` message has an `agent_id` field (e.g., `"cu1"`, `"cu2"`). The frontend `websocket.worker.js` posts it to the main thread. `App.jsx` routes it to the correct `AgentQuadrant` via state like `frames[msg.agent_id] = msg`.

4. **Feedback queue clearing**: When a new `run_able` starts, clear any stale messages from the feedback_queue before starting the run. Otherwise, a Gate 1 feedback sent during a previous run could accidentally be consumed as Gate 2 feedback in the new run.

5. **Mock portal JavaScript navigation**: The portals use onclick handlers for navigation (pure SPA, no server). Playwright's `.click()` triggers the onclick. Make sure the portal HTML has clearly-labeled buttons/links with visible text so Gemini can identify them in screenshots.

6. **Gemini goal prompt engineering**: The biggest risk is Gemini not navigating the portals correctly. Use step-numbered prompts with explicit "IF you see X: do Y" format. This pattern was verified to work in Session 2. Do NOT use self-browse framing ("browse this website") — it triggers a 400 content filter.

---

## Files to Read First

Before writing any code, read:
1. `ABLE_V2_PLAN.md` — complete design spec
2. `able/backend/computer_use.py` — the working CU pattern to replicate for 4 agents
3. `able/backend/main.py` — current WebSocket handler to refactor
4. `able/frontend/src/App.jsx` — current state management to extend
5. `able/frontend/src/workers/websocket.worker.js` — message routing to extend

---

## Commit when done
```
git add able/ README.md
git commit -m "ABLE v2: 4 parallel CU agents, feedback gates, phase-aware UI"
git push
```
