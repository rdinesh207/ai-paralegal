# ABLE v2 — Complete Redesign Plan
## "4 Things ABLE Does That No Paralegal Can"

> Implementation session: Claude Sonnet 4.6 · Medium mode
> Deadline: Hackathon submission Sun June 28 12:00 PM
> Time budget: ~4 hours

---

## The Core Pitch

A real paralegal is one person doing one task at a time. ABLE runs **four Computer Use agents in parallel**, each doing a task that would take a paralegal 30–60 minutes, then synthesizes all findings through an adversarial drafting loop with human oversight at every gate.

The demo shows the judges something a law firm cannot do: a complete motion brief in 4 minutes, built from live court data, checked by an adversarial AI critic, and approved by a human at every critical decision point.

---

## The 4 Computer Use Superpowers

### CU-1 — Court Portal Navigator
**What it does:** Navigates the Riverside County e-filing portal: login → dashboard → case search → docket entries → individual documents → exhibits. Extracts case timeline, key filings, hearing dates.

**Why it beats a paralegal:**
- Paralegal: 45 min per portal, one at a time, manual copy-paste
- ABLE: Full extraction in < 2 min, structured JSON output, no typos
- Demo moment: Watch cursor navigate 5 distinct pages while the other agents are also running

### CU-2 — Live Precedent Research
**What it does:** Navigates a mock Google Scholar / CourtListener portal. Searches for "California Labor Code 1102.5 whistleblower retaliation temporal proximity" and extracts the 4 most recent supporting cases with citation + holding.

**Why it beats a paralegal:**
- Paralegal: Westlaw subscription ($500/mo), knowledge cutoff, hours per brief
- ABLE: Always current, free, finds cases filed this month
- Demo moment: Cases appear in the Orchestration Console as Alpha incorporates them live

### CU-3 — Opposing Counsel Profiler
**What it does:** Navigates a mock attorney records portal. Looks up the defense attorney (State AG's office). Extracts: win/loss record in similar cases, arguments they typically raise, judges they've won against.
  
**Why it beats a paralegal:**
- Paralegal: Has no systematic way to do this; would read 20 cases manually
- ABLE: Builds a competitive intelligence profile in 90 seconds
- Demo moment: Beta incorporates opposing counsel's known weaknesses into critique

### CU-4 — Evidence-to-Claim Mapper
**What it does:** Navigates a mock document repository portal. Reads each uploaded exhibit (Exhibits A–F). For each exhibit, determines which legal claim it supports and what its evidentiary weight is. Outputs a structured exhibit map.

**Why it beats a paralegal:**
- Paralegal: Most error-prone, tedious task in litigation prep — missing one exhibit loses cases
- ABLE: Never misses an exhibit, always maps correctly, flags contradictory evidence
- Demo moment: Center panel shows exhibit map populating while Alpha drafts

---

## Human Feedback Architecture (4 Gates)

```
GATE 0 — Pre-Run Config (always visible)
  User fills: Case #, Motion type, Focus areas, Special instructions
  Sent with run_able payload

GATE 1 — Post-Research Review (blocking)
  After all 4 CU agents complete
  Show: research summary cards for each agent
  User actions: "Accept all", edit individual findings, add context
  Typed feedback → injected into Alpha's system prompt

GATE 2 — Mid-Draft Guidance (non-blocking, 20s timeout)
  After Alpha iteration 1, before Beta scores
  Show: Alpha's draft summary (not full text)
  User action: "Add guidance" text input or skip
  Typed guidance → prepended to Alpha's redraft prompt

GATE 3 — Quality Gate Override (blocking only if score ≥ threshold)  
  When Beta approves OR max iterations reached
  Show: Final score, Beta's top 3 remaining critiques
  User action: "Accept and save" OR "Request specific revision" (natural language)
  If revision requested → one more Alpha iteration with direct user instruction
```

---

## UI Redesign — Full Specification

### Layout Principles
- Phase-aware layout: different views for Research phase vs Drafting phase
- No wasted space: Playwright screenshots fill their containers
- Readable text: proper serif font for legal content, not monospace letter-spaced
- Visual hierarchy: phase header dominates, panels are secondary

### Phase 0 — Task Configuration (shown before run)
```
┌─────────────────────────────────────────────────────────────────┐
│ ABLE  v2.0                              ⚖ LITIGATION ENGINE      │
├──────────────────────────────────┬──────────────────────────────┤
│ Case: [2024-CV-08821           ] │ Motion type: [MSJ ▾]         │
│ Focus: [temporal proximity, pretext defense, Yanowitz]          │
│ Instructions: [additional guidance for Alpha...]                │
├─────────────────────────────────────────────────────────────────┤
│                         ▶ START ABLE                            │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 1 — Research (2×2 Agent Grid)
```
┌──── ABLE ─ Phase 1/3: Research ─────────────────── ● RUNNING ──┐
│  CU-1: Court Portal      │  CU-2: Precedent Search             │
│  [screenshot]            │  [screenshot]                       │
│  → navigate @ (320, 450) │  → click result #3                  │
│  ─────────────────────── │ ─────────────────────────────────── │
│  CU-3: Opposing Counsel  │  CU-4: Evidence Mapper              │
│  [screenshot]            │  [screenshot]                       │
│  → search "State AG"     │  → reading Exhibit B                │
└─────────────────────────────────────────────────────────────────┘

┌── Research Findings (building up live) ────────────────────────┐
│  ✓ CU-1: 4 docket entries extracted, hearing Oct 24             │
│  ✓ CU-2: Freund v. Nycomed (9th Cir. 2003) — 21-day temporal   │
│  ⟳ CU-3: Profiling defense counsel...                           │
│  ⟳ CU-4: Reading Exhibit A...                                   │
└─────────────────────────────────────────────────────────────────┘
```

### Gate 1 — Research Review (full-screen overlay)
```
┌─────────────── RESEARCH COMPLETE — REVIEW FINDINGS ────────────┐
│                                                                  │
│  [CU-1 Portal] 4 dockets · Hearing 10/24 · Denial of MTD       │
│  [CU-2 Cases]  Freund (2003) · Yanowitz (2005) · Morgan (2000) │
│  [CU-3 Counsel] AG office: 2/8 wins in Lab §1102.5 cases       │
│  [CU-4 Exhibits] Exhibit B → strongest proof of protected act.  │
│                                                                  │
│  Add drafting guidance: ┌────────────────────────────────────┐ │
│                         │ Focus on the 21-day gap and pretext│ │
│                         └────────────────────────────────────┘ │
│                                                                  │
│           [ ✏ Edit Findings ]    [ ▶ Start Drafting ]           │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 2 — Drafting (3-panel, improved)
```
┌──── ABLE ─ Phase 2/3: Drafting ─ iter 1 · 0.50 ─── ● RUNNING ─┐
│                                                                  │
│ Research Context │        DIFF GATE           │  TIMELINE       │
│ (collapsible)    │  Agent Alpha — Draft        │  ───────────── │
│                  │  Agent Beta  — Revised      │  ◉ Phase 1 done│
│ CU-1: dockets    │                             │  ◉ Gate 1      │
│ CU-2: 4 cases    │  [diff content, readable    │  ● Drafting    │
│ CU-3: opp intel  │   font, proper line height, │    iter 1/2    │
│ CU-4: exhibits   │   highlighted changes]      │  ○ Gate 2      │
│                  │                             │  ○ Complete    │
│ [Add guidance]   │  score: 0.50 / 0.85 ──────► │               │
└─────────────────────────────────────────────────────────────────┘
```

### Phase 3 — Completion
```
┌──── ABLE ─ Phase 3/3: Complete ──────────────────── ● DONE ────┐
│                                                                  │
│  Final Score: 0.91  ████████████████░  ✅ Threshold met         │
│                                                                  │
│  ┌─── Final Motion — Smith v. State ───────────────────────┐   │
│  │  PLAINTIFF'S MOTION FOR SUMMARY JUDGMENT                 │   │
│  │  [full readable motion text with proper formatting]      │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  [ ⬇ Export .docx ]  [ 📋 Copy ]  [ ↺ Run again ]  [ ✏ Revise]│
└─────────────────────────────────────────────────────────────────┘
```

---

## Critical UI Bug Fixes

### 1. Diff View Font — BREAKING BUG
**Problem:** `react-diff-viewer-continued` renders with letter-spaced monospace — character-spaced, unreadable
**Fix:** Override the diff viewer's CSS. Add to `index.css`:
```css
/* Override react-diff-viewer monospace letter spacing */
.rd__line-number, .rd__content-text {
  font-family: 'Georgia', 'Times New Roman', serif !important;
  font-size: 12px !important;
  letter-spacing: normal !important;
  word-spacing: normal !important;
  white-space: pre-wrap !important;
}
```
Or switch diff library to `diff2html` which renders HTML diffs with proper fonts.

### 2. Playwright Mirror Dead Space
**Problem:** Screenshot container has large empty black area above/below — `object-contain` on a vertically short screenshot in a tall container
**Fix:** Change img to `object-cover` or use `width: 100%; height: auto` + `max-height: 100%`. The container should dynamically size to the screenshot.

### 3. No Phase Awareness
**Problem:** UI looks identical before, during, and after a run
**Fix:** Phase state in App.jsx drives layout. 3 different views rendered based on `phase: 'config' | 'research' | 'drafting' | 'complete'`

### 4. No Feedback Inputs
**Problem:** UI has nowhere for the user to add guidance during a run
**Fix:** Feedback prompt event → inline card with textarea + submit button in the console

---

## Backend Architecture Changes

### New File Structure
```
able/backend/
├── main.py              # WebSocket + feedback_queue pattern
├── computer_use.py      # Single CU agent (parameterizable)
├── research_phase.py    # NEW: orchestrates 4 parallel CU agents
├── multi_agent.py       # Updated: accepts user_guidance + research_findings
├── gemini_client.py     # Updated: support both interactions.create and generate_content
├── mock_portals/
│   ├── court_portal.html        # Expanded multi-page SPA (5 pages)
│   ├── precedent_search.html    # NEW: Google Scholar style
│   ├── counsel_search.html      # NEW: Attorney records portal
│   └── evidence_portal.html     # NEW: Document repository
└── requirements.txt
```

### research_phase.py — 4 Parallel CU Agents
```python
async def run_research_phase(case_name: str, user_task: str, ws_send, feedback_queue):
    """Run 4 CU agents in parallel, stream all frames, collect findings."""
    
    # Each agent runs in its own thread (separate Playwright browser)
    # Frames tagged with agent_id so frontend routes to correct quadrant
    
    agents = [
        ("cu1", "court_portal", "http://localhost:8000/portal", COURT_GOAL),
        ("cu2", "precedent_search", "http://localhost:8000/precedents", PRECEDENT_GOAL),
        ("cu3", "counsel_search", "http://localhost:8000/counsel", COUNSEL_GOAL),
        ("cu4", "evidence_portal", "http://localhost:8000/evidence", EVIDENCE_GOAL),
    ]
    
    # Run all 4 in parallel threads
    results = await run_parallel_cu_agents(agents, case_name, user_task, ws_send)
    
    # Synthesize findings
    research_summary = synthesize_findings(results)
    
    # Send Gate 1 feedback prompt
    await ws_send({"type": "research_complete", "findings": research_summary})
    await ws_send({"type": "feedback_prompt", "gate": 1, ...})
    
    feedback = await wait_for_feedback(feedback_queue, timeout=60)
    return research_summary, feedback
```

### main.py — feedback_queue pattern
```python
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    feedback_queue = asyncio.Queue()
    
    async def receiver():
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            if msg.get("action") == "run_able":
                asyncio.create_task(handle_run(msg, ws_send, feedback_queue))
            elif msg.get("action") in ("user_feedback", "hitl_response"):
                await feedback_queue.put(msg)
    
    await receiver()
```

### New WebSocket Message Types (Backend → Frontend)

| type | payload | trigger |
|---|---|---|
| `research_frame` | `agent_id`, `data` (PNG), `action`, `x`, `y` | Each CU screenshot |
| `research_finding` | `agent_id`, `finding` | When CU agent extracts data |
| `research_complete` | `findings` (object) | All 4 agents done |
| `feedback_prompt` | `gate`, `prompt`, `placeholder`, `timeout` | Gate 1, 2, or 3 |
| `phase_change` | `phase`, `label` | Phase transition |
| `final_motion` | `text`, `score` | Run complete |

### New WebSocket Message Types (Frontend → Backend)

| action | payload | when |
|---|---|---|
| `run_able` | `case`, `task`, `focus`, `instructions` | Run button |
| `user_feedback` | `gate`, `text` | Any feedback gate |
| `accept_research` | `edits` | Gate 1 acceptance |
| `request_revision` | `instruction` | Phase 3 revision |

---

## Model Decision: interactions.create vs generate_content

### For CU Agents (4 parallel)
**Recommended: Stay on `client.interactions.create` with `gemini-3.5-flash`**
- Already working (verified in Session 2)
- Server-side state management = lower cost for multi-turn sessions
- 4 parallel sessions = 4 separate `previous_interaction_id` chains

**GCP Vertex option: `gemini-2.5-computer-use-preview-10-2025`**
- Dedicated computer use model, potentially more accurate
- Requires `google-cloud-aiplatform` → REMOVED from PyPI June 24, 2026
- Alternative: use `google-genai` SDK `generate_content` with the preview model
- Risk: model might not be available on AI Studio key (may need GCP project)
- Decision: Try interactions.create first; fallback to generate_content if 400s persist

### For Multi-Agent Loop (Alpha/Beta)
**Stay on `client.interactions.create` with `gemini-3.5-flash`**
- Server-side history = efficient for multi-turn drafts
- Proven working

---

## Infrastructure: Local vs DigitalOcean

### For Hackathon Demo (Recommended: Local)
- Keep backend on localhost:8000
- Keep frontend on localhost:5173
- Demo from laptop
- Pros: Simple, no latency, no deployment risk 30 min before deadline
- Cons: Only works on demo machine

### For Production / Post-Hackathon (DigitalOcean)
- DigitalOcean Droplet: $12/mo (2GB RAM, 1 vCPU) or $24/mo (4GB for Playwright)
- Playwright needs ~2GB RAM for 4 simultaneous Chromium browsers
- Dockerfile: Python 3.11 + Playwright + FastAPI + uvicorn
- Frontend: DigitalOcean App Platform (static site) or serve from same droplet
- Nginx reverse proxy: `/` → Vite build, `/ws` → uvicorn
- Setup time: ~2 hours if doing fresh deploy

### Recommendation for Hackathon
**Run locally. Add a Dockerfile for the README to show production-readiness.**
The judges care about the demo, not the deployment.

---

## Mock Portal Expansions (4 portals)

### Portal 1: court_portal.html (expanded from current)
Pages: Login → Dashboard → Search → Case Detail → Docket → Document Viewer
Already planned in earlier sessions.

### Portal 2: precedent_search.html (new — Google Scholar style)
Pages:
1. Search home (search bar, recent searches)
2. Search results for "California Labor Code 1102.5 whistleblower retaliation"
3. Case detail: Yanowitz v. L'Oreal USA, Inc. (2005) — full opinion summary
4. Case detail: Freund v. Nycomed Amersham (9th Cir. 2003)
5. Citation export confirmation

Goal for CU-2:
```
Search for cases supporting 'whistleblower retaliation temporal proximity California'.
Click on the first result, read the holding, then go back and click the second result.
```

### Portal 3: counsel_search.html (new — attorney records)
Pages:
1. Search by attorney / bar number
2. Results: "Office of the Attorney General, Labor Division"
3. Case history: list of Lab §1102.5 cases defended
4. Win/loss breakdown

Goal for CU-3:
```
Search for the defense attorney 'State of California Office of the Attorney General'.
Find their record in Labor Code 1102.5 cases. Click on any case they lost to read the pattern.
```

### Portal 4: evidence_portal.html (new — document repository)
Pages:
1. Document list (Exhibits A–F)
2. Exhibit A: Email chain (full text)
3. Exhibit B: State Auditor receipt
4. Exhibit C: Termination letter
5. Exhibit D: Performance reviews

Goal for CU-4:
```
Open each exhibit in the document repository. For each document, identify what legal claim it supports.
Pay special attention to dates and temporal relationships between documents.
```

---

## Frontend Component Architecture

### New components needed
```
src/
├── App.jsx                      # Phase state machine, feedback routing
├── phases/
│   ├── ConfigPhase.jsx          # Gate 0: task form
│   ├── ResearchPhase.jsx        # Phase 1: 2×2 agent grid
│   ├── DraftingPhase.jsx        # Phase 2: diff + timeline
│   └── CompletePhase.jsx        # Phase 3: final motion
├── components/
│   ├── AgentQuadrant.jsx        # Single CU agent in 2×2 grid
│   ├── ResearchSidebar.jsx      # Research findings list
│   ├── DiffGatePanel.jsx        # FIXED: readable diff
│   ├── TimelinePanel.jsx        # Phase timeline + event log
│   ├── FeedbackGate.jsx         # Reusable feedback input overlay
│   ├── PhaseHeader.jsx          # Breadcrumb + progress
│   └── FinalMotion.jsx          # Readable motion viewer
└── workers/
    └── websocket.worker.js
```

### DiffGatePanel fix
Replace `react-diff-viewer-continued` or override its CSS completely:
```jsx
// Option A: override CSS (faster)
// Add to index.css targeting the diff viewer's internal classes

// Option B: switch to diff2html (cleaner)
import { html as diff2html } from 'diff2html'
import 'diff2html/bundles/css/diff2html.min.css'

// Generate unified diff string from old/new text
// Convert to HTML via diff2html
// Render as dangerouslySetInnerHTML (controlled, not user input)
```

### ResearchPhase 2×2 grid
```jsx
<div className="grid grid-cols-2 grid-rows-2 gap-2 h-full">
  {CU_AGENTS.map(agent => (
    <AgentQuadrant
      key={agent.id}
      label={agent.label}
      frame={frames[agent.id]}
      finding={findings[agent.id]}
      status={agentStatus[agent.id]}
    />
  ))}
</div>
```

---

## Session 4 Implementation Order

### Hour 1 — Foundation (highest ROI)
1. Fix diff view font bug (5 min, CSS only)
2. Fix Playwright mirror dead space (10 min)
3. Build 4 mock portals (30 min)
4. Add user task config form to header (15 min)

### Hour 2 — Research Phase
1. `research_phase.py` — 4 parallel CU agents
2. `ResearchPhase.jsx` — 2×2 grid component
3. `AgentQuadrant.jsx` — single agent window
4. Update `websocket.worker.js` for `research_frame` events

### Hour 3 — Feedback Gates
1. Refactor `main.py` to feedback_queue pattern
2. Update `multi_agent.py` to accept `user_guidance` + `research_findings`
3. `FeedbackGate.jsx` — reusable blocking feedback overlay
4. Wire Gate 1 (post-research) and Gate 2 (mid-iteration) in App.jsx

### Hour 4 — Polish + Integration Test
1. `PhaseHeader.jsx` — breadcrumb + phase progress bar
2. `CompletePhase.jsx` — readable final motion viewer
3. Full end-to-end integration test
4. README update + final commit

---

## Success Criteria for v2

### Computer Use
- [ ] All 4 CU agents navigate at least 4 distinct pages each (16 total page-state changes)
- [ ] Playwright Mirror 2×2 grid shows all 4 agents live simultaneously
- [ ] Each agent produces structured findings (not just screenshots)

### Human Feedback
- [ ] Gate 0: User can specify task + focus before run
- [ ] Gate 1: User sees research summary, can add guidance, run continues
- [ ] Gate 2: User can add iteration guidance, appears in next Alpha draft
- [ ] Gate 3: User reviews and approves final motion

### UI
- [ ] Diff view is readable (no letter-spacing bug)
- [ ] No dead space in any panel
- [ ] Phase header shows current phase + progress
- [ ] All panels fill their containers properly
- [ ] Feedback gates appear inline, don't break layout

### Demo Script (1-min video)
```
0:00–0:10  Config form: user types case + focus areas, clicks START ABLE
0:10–0:30  Research phase: 2×2 grid of 4 portal navigations running in parallel
0:30–0:40  Gate 1: research summary appears, user adds "focus on 21-day gap"
0:40–0:50  Drafting: diff view populating, readable text, score badge animating
0:50–0:58  Gate 3: score 0.91, user clicks Accept — final motion displayed
0:58–1:00  Title card: "ABLE — 4 minutes. A paralegal would need 4 hours."
```

---

## Files to Create/Modify

### New Files
- `able/backend/research_phase.py`
- `able/backend/mock_portals/court_portal.html` (expanded)
- `able/backend/mock_portals/precedent_search.html`
- `able/backend/mock_portals/counsel_search.html`
- `able/backend/mock_portals/evidence_portal.html`
- `able/frontend/src/phases/ConfigPhase.jsx`
- `able/frontend/src/phases/ResearchPhase.jsx`
- `able/frontend/src/phases/DraftingPhase.jsx`
- `able/frontend/src/phases/CompletePhase.jsx`
- `able/frontend/src/components/AgentQuadrant.jsx`
- `able/frontend/src/components/ResearchSidebar.jsx`
- `able/frontend/src/components/TimelinePanel.jsx`
- `able/frontend/src/components/FeedbackGate.jsx`
- `able/frontend/src/components/PhaseHeader.jsx`
- `able/frontend/src/components/FinalMotion.jsx`

### Modified Files
- `able/backend/main.py` — feedback_queue + serve 4 portal routes
- `able/backend/computer_use.py` — parameterizable goal + portal URL
- `able/backend/multi_agent.py` — user_guidance + research_findings injection
- `able/backend/gemini_client.py` — no changes unless CU model switch needed
- `able/frontend/src/App.jsx` — phase state machine
- `able/frontend/src/components/DiffGatePanel.jsx` — fix font bug
- `able/frontend/src/components/PlaywrightPanel.jsx` — fix dead space (deprecated in favor of AgentQuadrant)
- `able/frontend/src/index.css` — diff viewer overrides
- `able/frontend/vite.config.js` — proxy rules for 4 portal routes
