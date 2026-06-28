# ABLE v2 — Demo Walkthrough Plan

## Pre-flight: Start Servers

```powershell
# Terminal 1 — Backend (FastAPI + WebSocket)
cd able\backend
.\venv\Scripts\python run.py
# Expected: "Uvicorn running on http://0.0.0.0:8000"
# Verify: GET http://localhost:8000/health → {"status":"ok","api_key_set":true}

# Terminal 2 — Frontend (Vite + React)
cd able\frontend
npm run dev
# Expected: "Local: http://localhost:8080/"
```

Open Chrome → navigate to `http://localhost:8080`

---

## Phase 1 — Config Screen

**What to show:**
- Dark `bg-gray-950` full-screen layout with ABLE header
- Phase stepper at top: **Config** (active blue dot) → Research → Gate 1 → Drafting → Complete
- WebSocket status dot in top-right: **green = CONNECTED**
- Case number field pre-filled: `2024-CV-08821`
- Motion type dropdown: `Motion for Summary Judgment (MSJ)`
- Focus areas textarea: `temporal proximity, pretext defense, whistleblower protection`
- 4 agent info pills: Court Portal · Legal Precedents · Opposing Counsel · Evidence Repo

**Action:** Click **▶ START ABLE**

---

## Phase 2 — Research Phase (2×2 Agent Grid)

**What to show:**
- Phase stepper advances to **Research** (animated blue dot)
- 4 agent quadrants fill the screen simultaneously:
  - `cu1` — Court Portal (navy blue SPA, clicks into case 2024-CV-08821)
  - `cu2` — Precedents (LexSearch Pro, finds Yanowitz + Freund cases)
  - `cu3` — Opposing Counsel (OAG profile, 2W/8L record, loss detail)
  - `cu4` — Evidence Repo (dark-mode portal, opens Exhibits A/B/D)
- Each quadrant shows live Playwright screenshots filling the frame (`object-fit: fill`)
- Status dot pulses **amber** while agent is researching, turns **green** when complete
- Bottom strip: live findings appear as agents complete

**Slow-demo narration points:**
- "Each agent runs in its own thread with its own ProactorEventLoop — 4 parallel Playwright browsers"
- "Gemini computer use drives each browser: click, type, scroll, go_back"
- "Screenshots stream back to the UI in real-time via WebSocket"

---

## Phase 3 — Gate 1: Research Review Overlay

**What to show:**
- Full-screen overlay appears when all 4 agents finish
- Phase stepper advances to **Gate 1**
- 4 finding cards (one per agent) with icons and colors:
  - 🏛️ Court Portal: `"Case 2024-CV-08821 docket shows MSJ filed Jan 2024, hearing set March 2024"`
  - 📚 Precedents: `"Yanowitz: temporal proximity (3 weeks) defeats MSJ on causation"`
  - ⚖️ Counsel: `"OAG has 2W/8L record; lost Washington v. Cal HHS on 'reorganization' pretext"`
  - 🔍 Evidence: `"Exhibit A: whistleblower email Dec 22 2023; Exhibit B: termination Jan 3 2024 (12 days)"`
- Textarea for optional user guidance (e.g. `"Focus heavily on the 12-day gap in Exhibit B"`)
- 60-second countdown bar
- **▶ Start Drafting** button + **Skip (Ns)** button

**Action:** Type guidance in textarea → click **▶ Start Drafting**

---

## Phase 4 — Drafting Phase (3-Panel Layout)

**What to show:**

### Left Panel — Research Sidebar
- Collapsible sidebar showing all 4 agent findings
- Color-coded per agent (cu1=blue, cu2=purple, cu3=red, cu4=green)
- Guidance input at bottom (adds mid-run guidance for Gate 2)

### Center Panel — Side-by-Side Diff (Georgia Serif)
- **Alpha Agent** (left, blue header) — first draft motion
- **Beta Agent** (right, red header) — critique and revised draft
- Both panels use `font-family: Georgia, Times New Roman, serif` with `line-height: 1.75`
- No letter-spacing bug — clean readable legal text
- Live updates as agents write (diff updates via `diff_update` WebSocket message)

### Right Panel — Timeline
- Phase stepper: Research ✓ → Review ✓ → **Draft** (active) → Done
- Event log showing `agent_text` (streamed, colored by agent), `thought` (collapsible), `loop_status` (progress bar with score)

**Gate 2 (non-blocking):**
- Compact feedback card appears above diff after iteration 1
- 20-second countdown bar
- User can type additional guidance or skip
- Drafting continues regardless

**Slow-demo narration points:**
- "Alpha drafts, Beta critiques and improves — adversarial loop pattern"
- "Score threshold 0.85 — loop exits when Beta's similarity score exceeds threshold"
- "Research findings are injected into Alpha's system prompt"

---

## Phase 5 — Complete

**What to show:**
- Phase stepper: all steps green with ✓ checkmarks
- Left: `FinalMotion` component
  - Large score display (e.g. `0.91`) with color-coded progress bar (green ≥ 0.85)
  - Full motion text in Georgia serif `pre-wrap` — readable legal brief
  - **Download .md** button, **Copy** button, **↺ Run Again** button
- Right: full timeline event log scrollable

**Action:** Click **Download .md** → shows browser download of the generated motion

---

## What to Highlight for Hackathon Judges

| Feature | Tech |
|---|---|
| 4 parallel CU agents | `threading.Thread` + `asyncio.new_event_loop()` per agent |
| Windows Playwright | `WindowsProactorEventLoopPolicy` isolation from uvicorn |
| Feedback gates | `asyncio.wait_for(feedback_queue.get(), timeout=N)` |
| Live streaming UI | WebSocket Web Worker → React state machine |
| Georgia serif diff | Custom side-by-side, no `react-diff-viewer` monospace bug |
| Mock portals | 4 HTML SPAs: court, precedents, counsel, evidence |
| Gemini Computer Use | `client.interactions.create` with `tools=[{"type":"computer_use"}]` |
| PNG-only screenshots | JPEG → 400 BadRequestError from Interactions API |

---

## Fallback if Gemini API is slow

- TURN_LIMIT = 5 per agent → `DEFAULT_FINDINGS` dict used as fallback
- Demo still shows full UI flow with populated findings
- Total expected demo time: **~3–4 minutes** end-to-end
