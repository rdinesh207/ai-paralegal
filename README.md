# ABLE — Autonomous Back-Office Litigation Engine

> Built for the AI Engineer World's Fair Hackathon 2026 · Shack15 SF · June 27–28

ABLE is a recursive multi-agent system that autonomously drafts legal motions. It uses **Gemini Computer Use** to navigate court portals and extract case files, then runs an **adversarial Alpha/Beta agent loop** where one agent drafts and the other critiques until the motion exceeds a quality threshold. Every step is visible in real time through a 3-panel React dashboard.

---

## Architecture

```
Browser (React)
  └── WebSocket Worker → ws://localhost:8000/ws
        │
        ▼
FastAPI + WebSocket
  ├── Phase 1: Computer Use Loop
  │     Gemini 3.5 Flash (Interactions API, computer_use tool)
  │     └── Playwright → Mock Court Portal
  │           streams: playwright_frame, agent_text
  │
  └── Phase 2: Multi-Agent Loop
        ┌── Agent Alpha (Senior Litigator)  ← drafts / redrafts
        └── Agent Beta (Adversarial Critic) ← scores + critiques
              streams: agent_text, thought, diff_update, loop_status
              triggers: hitl_required (Human-In-The-Loop gate)
```

**Key design decisions:**
- No RAG, no vector database — Gemini's 1M-token context window holds the entire case file
- Gemini Interactions API for stateful multi-turn sessions (`previous_interaction_id`)
- Computer Use runs in a dedicated background thread with `ProactorEventLoop` (Windows-safe)
- WebSocket Web Worker keeps the React UI responsive during streaming

---

## Demo

The demo case is **Smith v. State of California, DMV (2024-CV-08821)** — a whistleblower retaliation case with realistic evidence, legal citations, and $2.3M in alleged fraud.

**What you'll see:**
1. Playwright window opens, Gemini navigates the mock court portal
2. Left panel: live browser screenshots with red crosshair cursor overlay
3. Right panel: Agent Alpha streaming motion text, Beta's adversarial critique appearing in collapsible thought traces
4. Center panel: split diff view animating word-level changes between Alpha's iterations
5. Loop badge shows `Iteration 2 / Score: 0.91` when threshold is met

---

## Stack

| Layer | Technology |
|---|---|
| LLM | Gemini 3.5 Flash via `google-genai` SDK |
| Computer Use | Gemini Interactions API + `computer_use` tool |
| Multi-Agent | Gemini Interactions API (stateful sessions) |
| Browser Automation | Playwright (Chromium) |
| Backend | FastAPI + WebSocket |
| Frontend | React 18 + Vite 5 + Tailwind CSS 3.4 |
| Diff View | react-diff-viewer-continued 3.4.0 |
| WS Isolation | Web Worker (background thread) |

---

## Setup

### Prerequisites

- Python 3.11+
- Node.js 20+
- A Google AI Studio API key with Gemini 3.5 Flash access

### Backend

```bash
cd able/backend
python -m venv venv

# Windows
.\venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
playwright install chromium
```

Create `able/backend/.env`:
```
GEMINI_API_KEY=your_key_here
```

Start backend:
```bash
# Windows (required — uses ProactorEventLoop for Playwright)
.\venv\Scripts\python run.py

# macOS / Linux
python run.py
```

Backend runs at `http://localhost:8000`. Verify: `curl http://localhost:8000/health`

### Frontend

```bash
cd able/frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

### Run

1. Open `http://localhost:5173`
2. Wait for the green **● CONNECTED** indicator in the top right of the Orchestration Console
3. Click **▶ RUN ABLE**

---

## Project Structure

```
able/
├── backend/
│   ├── main.py             # FastAPI app, WebSocket endpoint
│   ├── computer_use.py     # Gemini Computer Use loop (Playwright thread)
│   ├── multi_agent.py      # Alpha/Beta adversarial agent loop
│   ├── gemini_client.py    # Gemini Interactions API wrapper
│   ├── run.py              # Uvicorn launcher (ProactorEventLoop on Windows)
│   ├── mock_portal/        # Static HTML mock court portal
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx                      # Main state, WS handler, HITL modal
│   │   ├── components/
│   │   │   ├── PlaywrightPanel.jsx      # Left: screenshot + crosshair
│   │   │   ├── DiffGatePanel.jsx        # Center: split diff view
│   │   │   └── OrchestratorPanel.jsx    # Right: event log + thought traces
│   │   └── workers/
│   │       └── websocket.worker.js      # WebSocket in background thread
│   ├── vite.config.js
│   └── package.json
└── demo/
    └── smith_v_state.md    # Case file: Smith v. State of California DMV
```

---

## WebSocket Protocol

All messages are JSON. Backend → Frontend:

| `type` | Payload fields | Description |
|---|---|---|
| `playwright_frame` | `data` (base64 PNG), `action`, `x`, `y` | Browser screenshot + cursor position |
| `agent_text` | `agent` (alpha/beta/system/computer_use), `text` | Streaming text from any agent |
| `thought` | `agent`, `text` | Beta's critique (collapsible in UI) |
| `diff_update` | `old_text`, `new_text`, `iteration` | Triggers split diff view update |
| `loop_status` | `iteration`, `score`, `threshold`, `status` | Progress card with score bar |
| `hitl_required` | `action`, `details` | Human confirmation gate |
| `task_complete` | `output_path`, `message` | Run finished |
| `error` | `message` | Graceful error display |

Frontend → Backend:

| `action` | Payload | Description |
|---|---|---|
| `run_able` | `case` | Start a new run |
| `hitl_response` | `confirmed` (bool) | Respond to HITL gate |

---

## Hackathon

Built in ~24 hours for the **AI Engineer World's Fair Hackathon 2026** at Shack15, San Francisco.

Targeting the **$5,000 Gemini 3.5 prize** — uses Gemini 3.5 Flash with Computer Use (Interactions API), Managed Agent loop (stateful `previous_interaction_id` sessions), and real-time WebSocket streaming of all agent activity.

Team: Raghavendra Dinesh
