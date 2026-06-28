# ABLE — Autonomous Back-Office Litigation Engine
## Architecture Reference Document

> Hackathon: AI Engineer World's Fair 2026 | Prize Target: Best Usage of Gemini 3.5 ($5,000)
> Theme: Recursive Intelligence | Solo build | Web app (no Tauri)

---

## 1. What ABLE Does (Pitch-Ready Summary)

ABLE is a recursive, multi-agent litigation engine that:
1. **Physically navigates** a court case portal using Gemini 3.5's built-in Computer Use tool + Playwright (the model sees the screen, clicks, fills forms, downloads dockets — no scraping scripts)
2. **Drafts a legal motion** in an isolated session (Agent Alpha) using the full case file as context — no RAG, no chunking
3. **Adversarially critiques** that draft (Agent Beta acting as opposing counsel) in the same stateful session
4. **Recursively redrafts** until Agent Beta scores the document above a legal quality threshold
5. **Streams everything** live to a 3-panel dashboard: Playwright mirror | Diff gate | Orchestration console

This is NOT a chatbot. It is a synthetic law firm operating at machine speed.

---

## 2. Hackathon Qualifying Features Used

| Gemini Feature | How ABLE Uses It | Prize Qualifier |
|---|---|---|
| **Computer Use** (`gemini-3-flash-preview`) | Navigates mock court portal, clicks, extracts dockets | ✅ Primary |
| **Interactions API** (stateful `previous_interaction_id`) | Chains Alpha→Beta→Alpha loop without resending full history | ✅ Secondary |
| **Managed Agents / Antigravity** (`antigravity-preview-05-2026`) | Shared Linux sandbox for Alpha+Beta file exchange | ✅ Tertiary (attempt) |

---

## 3. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Backend language | Python | 3.11+ |
| Backend framework | FastAPI | 0.111+ |
| WebSocket server | FastAPI WebSocket (built-in) | — |
| Gemini SDK | `google-genai` | 2.8.0+ |
| Browser automation | Playwright (sync_api) | 1.44+ |
| Frontend framework | React + Vite | React 18, Vite 5 |
| Frontend styling | Tailwind CSS | 3.x |
| Diff viewer | `react-diff-viewer-continued` | 3.4.0 |
| Thread isolation | Web Worker (native browser API) | — |
| Env vars | python-dotenv | — |

---

## 4. Complete File Tree

```
able/
├── .env                          # GEMINI_API_KEY=... (never commit)
├── .gitignore
├── README.md
│
├── backend/
│   ├── requirements.txt
│   ├── main.py                   # FastAPI app + WebSocket endpoint
│   ├── gemini_client.py          # Interactions API wrapper (stateful sessions)
│   ├── computer_use.py           # Computer Use loop: Gemini sees → Playwright acts
│   ├── multi_agent.py            # Agent Alpha + Agent Beta adversarial loop
│   └── mock_portal/
│       └── index.html            # Fake county court portal (served by FastAPI)
│
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx               # Root: 3-panel layout
│       ├── components/
│       │   ├── PlaywrightPanel.jsx   # Left: live browser screenshot stream
│       │   ├── DiffGatePanel.jsx     # Center: Alpha draft vs Beta critique diff
│       │   └── OrchestratorPanel.jsx # Right: SSE event log + thought traces
│       └── workers/
│           └── websocket.worker.js  # WebSocket lives in background thread
│
└── demo/
    ├── smith_v_state.md          # Pre-built case file for demo
    └── demo_script.md            # Talking points for 3-min presentation
```

---

## 5. Exact API Patterns

### 5.1 Gemini Client Setup
```python
import os
from google import genai

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
```

### 5.2 Computer Use Loop (CRITICAL: use `gemini-3-flash-preview`, NOT `gemini-3.5-flash`)
```python
# Step 1: Initial request with computer_use tool
interaction = client.interactions.create(
    model='gemini-3-flash-preview',          # ← EXACT model string
    input=[
        {"type": "text", "text": user_goal},
        {"type": "image", "data": base64_screenshot, "mime_type": "image/png"}
    ],
    tools=[{"type": "computer_use", "environment": "browser"}]
)

# Step 2: Extract function calls from response
function_calls = [s for s in interaction.steps if s.type == "function_call"]

# Step 3: Execute with Playwright, capture new screenshot
# Step 4: Continue loop with previous_interaction_id
interaction = client.interactions.create(
    model='gemini-3-flash-preview',
    previous_interaction_id=interaction.id,  # ← stateful chaining
    input=function_responses,                 # screenshot + url
    tools=[{"type": "computer_use", "environment": "browser"}]
)
```

### 5.3 Coordinate Denormalization (model returns 0–999, Playwright needs pixels)
```python
SCREEN_WIDTH, SCREEN_HEIGHT = 1440, 900

def denorm_x(x): return int(x / 1000 * SCREEN_WIDTH)
def denorm_y(y): return int(y / 1000 * SCREEN_HEIGHT)
```

### 5.4 Multi-Agent Loop via Interactions API
```python
# Agent Alpha: draft the motion
alpha_interaction = client.interactions.create(
    model='gemini-3.5-flash',
    system_instruction="You are a senior appellate litigator drafting motions...",
    input=f"Draft a motion for summary judgment based on:\n{case_file}",
    store=True
)
draft = alpha_interaction.steps[-1].content[0].text

# Agent Beta: critique the draft (new session, reads Alpha's output)
beta_interaction = client.interactions.create(
    model='gemini-3.5-flash',
    system_instruction="You are adversarial opposing counsel. Destroy this argument...",
    input=f"Critique this draft:\n{draft}",
    store=True
)
critique = beta_interaction.steps[-1].content[0].text

# Agent Alpha: redraft using critique (chains to original session)
alpha_interaction = client.interactions.create(
    model='gemini-3.5-flash',
    previous_interaction_id=alpha_interaction.id,  # ← memory preserved
    input=f"Revise based on this critique:\n{critique}",
)
```

### 5.5 WebSocket Message Schema (backend → frontend)
```json
// Playwright frame (left panel)
{"type": "playwright_frame", "data": "<base64_jpeg>", "action": "click_at", "x": 450, "y": 320}

// Agent text chunk (right panel)
{"type": "agent_text", "agent": "alpha", "text": "...", "thinking": false}

// Thought trace (right panel, collapsible)
{"type": "thought", "agent": "beta", "text": "The argument on page 3 fails because..."}

// Diff update (center panel)
{"type": "diff_update", "old_text": "...", "new_text": "..."}

// Loop status
{"type": "loop_status", "iteration": 2, "score": 0.72, "threshold": 0.85}

// HITL confirmation required
{"type": "hitl_required", "action": "submit_filing", "details": "About to click Submit on docket #4821"}

// Task complete
{"type": "task_complete", "output_path": "./output/motion_final.md"}
```

---

## 6. Data Flow

```
User clicks "Run ABLE" in UI
        │
        ▼
FastAPI WebSocket endpoint (main.py)
        │
        ├──► computer_use.py
        │         │  Playwright.launch() → navigate mock portal
        │         │  Gemini sees screenshot → returns click/type actions
        │         │  Execute actions → new screenshot → loop
        │         │  Stream: {type: "playwright_frame"} to frontend
        │         │
        │         └─► Docket PDFs extracted → saved to ./output/
        │
        ├──► multi_agent.py
        │         │  Load case file + dockets
        │         │  Agent Alpha drafts motion → stream text chunks
        │         │  Agent Beta critiques → stream critique
        │         │  Score critique → if < threshold, loop again
        │         │  Stream: {type: "diff_update"} after each iteration
        │         │
        │         └─► Final motion saved → ./output/motion_final.md
        │
        └──► WebSocket sends all events → frontend Web Worker → React state
```

---

## 7. Mock Court Portal

`backend/mock_portal/index.html` — a simple HTML page served at `/portal` that simulates:
- Login form (username/password fields)
- Case search box
- Case docket list (links to PDF downloads)
- PDF download endpoint

This gives Computer Use something visually realistic to navigate without PACER credentials.

---

## 8. Budget Management

| Resource | Total | Dev Limit | Strategy |
|---|---|---|---|
| Gemini API | $25 | $7.50 | Use `thinking_level: "low"` during dev, stream SSE to monitor token use |
| Computer Use loops | — | Max 5 turns/dev run | Set `turn_limit = 5` in dev, `turn_limit = 10` in demo |
| Multi-agent iterations | — | Max 2 iterations/dev run | Set `max_iterations = 2` in dev, `max_iterations = 3` in demo |

---

## 9. Banned Patterns (Instant Disqualification)

- No Streamlit (use FastAPI + React only)
- No RAG / vector databases (full context window only)
- No basic chatbot UI (3-panel streaming dashboard only)
- No dashboard-as-main-feature (Computer Use + recursive loop is the feature)
