# ABLE — Session Plan
## 3-Session Build Plan for AI Engineer World's Fair Hackathon 2026

> Hacking window: Sat June 27 11:30 AM → Sun June 28 12:00 PM (~24 hours)
> Submission: public GitHub repo + 1-min demo video + team added

---

## Session Overview

| Session | Focus | Claude Code Mode | Est. Duration | Output |
|---|---|---|---|---|
| **1** | Python backend: Gemini APIs + Computer Use + multi-agent loop + FastAPI/WebSocket | **MEDIUM** | 4–5 hours | Working `backend/` with API + WebSocket streaming |
| **2** | React frontend: 3-panel UI + WebSocket worker + diff viewer + screenshot stream | **MEDIUM** | 3–4 hours | Working `frontend/` connected to backend |
| **3** | Integration, demo prep, polish, GitHub, video | **LOW** | 2 hours | Submitted, demo-ready |

---

## Session 1 — Backend Engine

### Goal
A running FastAPI server at `localhost:8000` that:
- Serves the mock court portal at `/portal`
- Has a `/ws` WebSocket endpoint
- On receiving `{"action": "run_able", "case": "Smith v. State"}`:
  1. Launches Playwright, navigates mock portal, extracts "dockets"
  2. Streams `playwright_frame` messages (base64 JPEG screenshots)
  3. Runs Agent Alpha to draft motion, streams `agent_text` chunks
  4. Runs Agent Beta to critique, streams `thought` + `agent_text`
  5. Runs Alpha redraft (2nd iteration), streams `diff_update`
  6. Sends `task_complete`

### Files Created
```
backend/
├── requirements.txt
├── main.py
├── gemini_client.py
├── computer_use.py
├── multi_agent.py
└── mock_portal/index.html
```

### Success Criteria
- [ ] `uvicorn main:app --reload` starts without errors
- [ ] Navigating to `localhost:8000/portal` shows the mock court portal HTML
- [ ] `wscat -c ws://localhost:8000/ws` receives streaming JSON messages
- [ ] Computer Use loop executes at least 3 turns (navigate → search → download)
- [ ] Multi-agent loop completes 2 full Alpha→Beta→Alpha iterations
- [ ] All 6 message types stream correctly (playwright_frame, agent_text, thought, diff_update, loop_status, task_complete)

### Key Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Wrong model name for Computer Use | Use `gemini-3-flash-preview` exactly — verified against API docs |
| Budget overrun during dev | Set `turn_limit=3` and `max_iterations=1` for dev runs |
| Playwright chromium missing | `playwright install chromium` in requirements setup |
| API key not set | Read from `.env` via python-dotenv; fail fast with clear error |

### Dev Environment Setup (do once before Session 1)
```bash
cd able/backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
cp .env.example .env            # Add your GEMINI_API_KEY
```

---

## Session 2 — Frontend Dashboard

### Prerequisite
Session 1 backend is running and the WebSocket endpoint is verified working.

### Goal
A React app at `localhost:5173` with:
- **Left panel** (30% width): Live Playwright screenshot stream. Updates as base64 JPEG. SVG crosshair overlay showing click target coordinates.
- **Center panel** (40% width): Diff gate. Shows `react-diff-viewer-continued` split view of Alpha draft vs Beta-revised version. Animates word-level changes on each `diff_update` event.
- **Right panel** (30% width): Orchestration console. Append-only event log. Agent text in green monospace. Thought traces in collapsible accordions (subdued gray). Tool/status cards in monochrome boxes.
- **Header bar**: "ABLE — Autonomous Back-Office Litigation Engine" | Status indicator | "Run ABLE" button
- **HITL modal**: Full-screen blur + confirmation card when `hitl_required` event received

### Files Created
```
frontend/
├── package.json
├── vite.config.js
├── index.html
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── components/
    │   ├── PlaywrightPanel.jsx
    │   ├── DiffGatePanel.jsx
    │   └── OrchestratorPanel.jsx
    └── workers/
        └── websocket.worker.js
```

### Success Criteria
- [ ] `npm run dev` starts without errors
- [ ] "Run ABLE" button sends `{"action": "run_able", "case": "Smith v. State"}` over WebSocket
- [ ] Left panel updates with each `playwright_frame` (visible screenshot progression)
- [ ] Right panel appends each `agent_text` and `thought` event in real time
- [ ] Center panel shows before/after diff on `diff_update` events
- [ ] HITL modal appears on `hitl_required` event, blocks UI
- [ ] No console errors; UI stays responsive during streaming (Web Worker isolation)

### Key Risks & Mitigations
| Risk | Mitigation |
|---|---|
| WebSocket CORS | FastAPI allows all origins by default; Vite proxies `/ws` to backend |
| react-diff-viewer-continued SSR issues | Import with `dynamic` or ensure Vite handles it |
| Base64 image flicker | Use `img.src = "data:image/jpeg;base64," + data` directly; don't use URL.createObjectURL |
| Worker file not resolving | Use `new Worker(new URL('../workers/websocket.worker.js', import.meta.url))` |

---

## Session 3 — Integration, Polish & Demo Prep

### Prerequisite
Sessions 1 and 2 complete; full stack runs end-to-end.

### Goal
- App is demo-ready, handles the full "Smith v. State" case without crashing
- GitHub repo is public with clear README
- 1-minute demo video recorded and ready to upload

### Tasks
1. **Integration test**: Run full stack, verify all 3 panels update correctly end-to-end
2. **Demo case file**: Finalize `demo/smith_v_state.md` with realistic legal content
3. **Error handling**: Wrap Computer Use loop in try/except; send `{"type": "error"}` on failures so UI shows graceful message
4. **Budget check**: Count tokens used in one full run; ensure demo run fits in $17.50 remainder
5. **UI polish**: Dark theme consistency, loading states, iteration counter badge
6. **README**: Project description, setup steps, demo GIF or screenshot
7. **GitHub**: `git init`, public repo, push all code
8. **Demo video**: 60-second screen recording showing the full recursive loop
9. **Submission**: Submit at cerebralvalley.ai/e/aiewf-hackathon-2026/hackathon/submit

### Demo Script (3-minute version for judges)
```
0:00–0:45  Show terminal: uvicorn + npm run dev
           Open browser: 3-panel UI loads
           Click "Run ABLE" — Playwright window opens
           Judges watch cursor navigate mock court portal, click links, download dockets

0:45–2:00  Left panel: screenshots streaming
           Right panel: Agent Alpha streaming draft text
           Center panel: diff appears as Agent Beta redlines
           Right panel: Beta's adversarial critique in collapsible thought trace
           Loop status badge: "Iteration 2 / Score: 0.79"

2:00–2:30  Loop completes. Final motion displayed in center panel.
           "Score: 0.91 — threshold met"

2:30–3:00  Show architecture diagram (from ARCHITECTURE.md)
           Key points: no RAG, no vector DB, native 1M context
           "We didn't build a legal search engine. We built a synthetic law firm."
```

### Success Criteria
- [ ] Full end-to-end run completes without crashes
- [ ] GitHub repo is public and accessible
- [ ] README explains the project clearly
- [ ] Demo video is <= 60 seconds and shows all 3 panels
- [ ] Submission form filled with all required fields

---

## Critical Path Summary

```
[Session 1] Backend working + WebSocket streaming verified
      ↓
[Session 2] Frontend wired to backend, 3 panels live
      ↓
[Session 3] End-to-end clean run + submission
```

The only hard dependency is Session 2 requires Session 1's WebSocket to be stable.
Sessions 1 and 3 could partially overlap (Session 3 demo prep doesn't need Session 2).

---

## Claude Code Mode Recommendation

| Session | Recommended Mode | Reason |
|---|---|---|
| 1 | **MEDIUM** | Novel API integration (Computer Use loop, stateful Interactions API, multi-agent), complex Python async patterns — reasoning helps catch bugs early |
| 2 | **MEDIUM** | Web Worker + WebSocket + diff viewer + 3-panel layout is non-trivial React; Medium reduces back-and-forth debugging |
| 3 | **LOW** | Mostly mechanical tasks (README, git, error handling, CSS polish) — fully specified, no architectural decisions needed |
