# Claude Code Prompt — Session 3: Integration, Polish & Demo Prep
## Copy this entire prompt into Claude Code at session start

---

You are finishing **ABLE (Autonomous Back-Office Litigation Engine)** for the AI Engineer World's Fair Hackathon 2026 submission. The backend (Session 1) and frontend (Session 2) are both complete. This session does integration testing, bug fixing, polish, demo prep, and GitHub submission. No new architecture — only hardening and preparation.

**Working directory**: `able/`

---

## Task 1: Integration Test (Run First)

Start both servers and run a full end-to-end test:

```bash
# Terminal 1
cd able/backend && source venv/bin/activate && uvicorn main:app --port 8000

# Terminal 2
cd able/frontend && npm run dev
```

Open `http://localhost:5173`, click "Run ABLE", and verify ALL of the following work:
- Left panel shows Playwright screenshots streaming
- Right panel shows Alpha text (blue), Beta critique (red), system messages (gray)
- Thought traces appear as collapsible accordions in right panel
- Diff view updates in center panel
- Score progress bar appears
- No console errors in browser dev tools
- No Python tracebacks in backend terminal

**Fix any issues before proceeding.** Common issues to check:

1. **WebSocket connection fails**: Check CORS in `main.py` and Vite proxy in `vite.config.js`
2. **react-diff-viewer-continued crash**: If it throws on empty strings, add guards: `oldText={diffState.oldText || ' '}` and `newText={diffState.newText || ' '}`
3. **Playwright chromium not found**: Run `playwright install chromium` in the backend venv
4. **`gemini-3-flash-preview` returns 404**: This model may not be available on the free tier. Fallback: check if `gemini-2.5-computer-use-preview-10-2025` works, or simplify the computer use demo to use `gemini-3.5-flash` with a text-only description of what it would do visually.
5. **Text chunks not streaming smoothly**: In `multi_agent.py`, the word-by-word streaming uses `await ws_send()` — if FastAPI doesn't flush between chunks, add `await asyncio.sleep(0.02)` between chunk sends.
6. **Diff panel shows blank**: Check that `diff_update` messages have both `old_text` and `new_text` populated; the first iteration should send old_text as empty string `""` not `None`.

---

## Task 2: Add Error Resilience

In `able/backend/main.py`, wrap the Computer Use and multi-agent calls in try/except blocks that:
- Log the error to console
- Send `{"type": "error", "message": "..."}` over WebSocket
- Continue to the next phase (don't crash the whole session)

The structure should already be there from Session 1 — verify it handles these cases:
- Gemini API quota exceeded → graceful message: "API quota reached. Using cached case file."
- Playwright browser fails to launch → graceful message: "Browser unavailable. Skipping portal navigation."
- Network timeout → retry once, then continue

---

## Task 3: Demo Config

In `able/backend/computer_use.py`, confirm `TURN_LIMIT` is set to `8` (not the dev value of `3`).
In `able/backend/multi_agent.py`, confirm `MAX_ITERATIONS` is set to `3` (not the dev value of `1`).

Add an environment variable override so you can switch without editing code:
```python
# computer_use.py
import os
TURN_LIMIT = int(os.environ.get("TURN_LIMIT", "8"))

# multi_agent.py
import os
MAX_ITERATIONS = int(os.environ.get("MAX_ITERATIONS", "3"))
```

Add to `able/.env.example`:
```
GEMINI_API_KEY=your_key_here
TURN_LIMIT=8
MAX_ITERATIONS=3
```

---

## Task 4: Create README.md

Create `able/README.md` with this exact content (fill in details where indicated):

```markdown
# ABLE — Autonomous Back-Office Litigation Engine

> AI Engineer World's Fair Hackathon 2026 | Theme: Recursive Intelligence
> Prize target: Best Usage of Gemini 3.5 ($5,000 cash)

## What It Does

ABLE is a recursive, multi-agent litigation engine powered by Gemini 3.5:

1. **Computer Use** — Gemini 3.5 (`gemini-3-flash-preview`) physically navigates a court case portal using screenshots + Playwright. No scraping scripts. No APIs. The model sees the screen and clicks.
2. **Agent Alpha** drafts a motion for summary judgment from the full case file — no RAG, no chunking, native 1M token context window.
3. **Agent Beta** acts as adversarial opposing counsel — finding logical flaws, weak citations, procedural errors — and scores the draft.
4. **Recursive loop** — Alpha redrafts based on Beta's critique. This continues until the quality score exceeds 0.85 or max iterations is reached.
5. **Live 3-panel dashboard** streams everything in real time: Playwright mirror | Diff gate | Orchestration console.

This is not a chatbot. It is a synthetic law firm.

## Gemini Features Used

- **Computer Use** (`gemini-3-flash-preview`) — model sees + acts on browser UI
- **Interactions API** (stateful `previous_interaction_id`) — agents chain sessions without resending full history
- **1M token context** — entire case file loaded natively, no vector database

## Tech Stack

- **Backend**: Python 3.11, FastAPI, google-genai, Playwright
- **Frontend**: React 18, Vite, Tailwind CSS, react-diff-viewer-continued
- **Streaming**: FastAPI WebSocket → Web Worker → React state

## Setup

### Prerequisites
- Python 3.11+, Node 18+
- Gemini API key with access to `gemini-3-flash-preview` and `gemini-3.5-flash`

### Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
playwright install chromium
cp ../.env.example ../.env  # Add your GEMINI_API_KEY
uvicorn main:app --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, click **Run ABLE**.

## Demo Case
Smith v. State of California (2024-CV-08821) — whistleblower retaliation claim under California Labor Code § 1102.5.

## Architecture
See [ARCHITECTURE.md](../ARCHITECTURE.md) for full technical spec.
```

---

## Task 5: Create demo/demo_script.md

Create `able/demo/demo_script.md`:

```markdown
# ABLE — 3-Minute Demo Script

## Setup (before judges arrive)
- Both servers running: backend on :8000, frontend on :5173
- Browser open to localhost:5173 with 3 panels visible
- Terminal visible in background showing backend logs
- `.env` has real GEMINI_API_KEY with sufficient credits

## Minute 0:00–0:45 — The Computer Use Hook
Say: "Most legal AI tools are search engines. ABLE is a synthetic law firm."
- Click "Run ABLE"
- Watch Playwright browser open — point to left panel
- Say: "Gemini 3.5 sees this screen. It decides where to click. It's not scripted."
- Point to red crosshair moving across the mock portal
- Say: "It logs in, searches for the docket, downloads the case files — all from screenshots"

## Minute 0:45–2:00 — The Recursive Loop
- Right panel starts streaming Agent Alpha text
- Say: "Agent Alpha drafts the motion using the full case file. No chunking. No RAG. Native 1 million token context."
- Diff panel populates
- Say: "Agent Beta is adversarial opposing counsel. It reads Alpha's draft and finds every flaw."
- Click to expand Beta's thought trace in right panel
- Say: "Score is 0.71. Below threshold. The loop continues."
- Alpha redrafts — diff panel animates changes
- Score updates to 0.89

## Minute 2:00–2:30 — The Reveal
- Say: "Score 0.89 — threshold met. Motion finalized."
- Point to center panel showing the final diff
- Say: "This went from raw docket to court-ready draft in under 3 minutes."

## Minute 2:30–3:00 — Architecture
- Pull up ARCHITECTURE.md or the diagram slide
- Say: "No vector database. No RAG pipeline. No prompt templates. Just the Interactions API's stateful sessions chaining three agents that critique each other until the argument is sound."
- Final line: "We didn't build a legal search engine. We built a synthetic law firm."

## Q&A Answers
- "Why not RAG?" → RAG destroys narrative coherence in litigation. One missing clause changes case outcomes. The 1M context window makes chunking obsolete.
- "How do you prevent hallucination?" → Agent Beta acts as a verification layer. It checks claims against the source documents and scores them.
- "What would make this production-ready?" → Real PACER credentials, cryptographic HITL signing for filings, MongoDB for case history, and Antigravity managed agents for the isolated sandbox.
```

---

## Task 6: GitHub Setup

```bash
cd able
git init
git add .
git commit -m "ABLE: Autonomous Back-Office Litigation Engine — AI Engineer World's Fair 2026"
```

Then create a public repo on GitHub named `able-litigation-engine` and push:
```bash
git remote add origin https://github.com/YOUR_USERNAME/able-litigation-engine.git
git branch -M main
git push -u origin main
```

Verify `.gitignore` excludes `.env` and `output/` before pushing.

---

## Task 7: Final Verification Checklist

Run through this before submission:

```
BACKEND
[ ] uvicorn main:app --port 8000 starts cleanly
[ ] GET /health returns {"status": "ok", "api_key_set": true}
[ ] GET /portal returns mock court portal HTML
[ ] WebSocket /ws accepts connection and streams on run_able

FRONTEND
[ ] npm run dev starts cleanly at localhost:5173
[ ] 3 panels render correctly (Playwright Mirror | Diff Gate | Orchestration Console)
[ ] Status indicator shows green CONNECTED
[ ] Run ABLE button triggers WebSocket message

END-TO-END
[ ] Full run completes without crashes
[ ] All 3 panels animate during the run
[ ] output/motion_final.md is created after run
[ ] Score reaches threshold (or max iterations hit gracefully)

SUBMISSION
[ ] GitHub repo is public
[ ] README.md is clear and accurate
[ ] .env is NOT committed (check git log)
[ ] Demo video is <= 60 seconds
```

---

## Task 8: 60-Second Demo Video

Record a screen capture of the full run:
- Use OBS Studio, QuickTime, or Windows Game Bar (Win+G)
- Show the 3-panel UI from first click to task_complete message
- Keep audio optional — text overlays are fine
- Trim to 60 seconds maximum
- Export as MP4

Upload to YouTube (unlisted) or directly to the submission form.

---

## Submission

Submit at: https://cerebralvalley.ai/e/aiewf-hackathon-2026/hackathon/submit

Required fields:
- Project name: ABLE — Autonomous Back-Office Litigation Engine
- Demo video: [your recording URL]
- GitHub repo: https://github.com/YOUR_USERNAME/able-litigation-engine
- Description: "Recursive multi-agent litigation engine using Gemini 3.5 Computer Use + adversarial Alpha/Beta agent loop. No RAG, no vector DB. Drafts court-ready motions through recursive self-critique."
- Team members: Add all members

**Deadline: Sunday June 28, 12:00 PM**
