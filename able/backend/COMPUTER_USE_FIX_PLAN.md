# Computer Use Bug Fix Plan

## Root Cause

**Error:** `[Computer Use Error] NotImplementedError:` (no message body)  
**Source:** `async_playwright()` context manager calls `asyncio.create_subprocess_exec` internally to start
its Node.js playwright server. On Windows, uvicorn defaults to `_WindowsSelectorEventLoop`, which
raises `NotImplementedError` (bare, no message) for any `create_subprocess_exec` call.

```
SelectorEventLoop.subprocess_exec → NotImplementedError
    ↑ called by async_playwright() __aenter__
        ↑ called by run_computer_use_loop() in computer_use.py
            ↑ called inside uvicorn's SelectorEventLoop
```

This is **not a Playwright API issue** and **not a Gemini API issue** — it is a Windows event loop
policy issue affecting any async subprocess creation inside uvicorn.

---

## What the Google Docs Say

**Reference:** [Agent Platform Computer Use](https://docs.cloud.google.com/gemini-enterprise-agent-platform/scale/sandbox/computer-use)
and [Quickstart](https://docs.cloud.google.com/gemini-enterprise-agent-platform/scale/sandbox/computer-use-quickstart)

The official Google architecture for Computer Use:

1. **Cloud-hosted browser sandbox** — browser runs in Google's infrastructure, not locally
2. **CDP (Chrome DevTools Protocol) WebSocket** — Playwright connects to the remote sandbox via `connect_over_cdp`
3. **`vertexai.Client`** — uses Vertex AI SDK, not `google.genai` (AI Studio)
4. **No local subprocess** — `connect_over_cdp(endpoint_url, headers)` is a plain WebSocket connection

```python
# Official pattern from docs
access_token = client.agent_engines.sandboxes.generate_access_token(...)
ws_url, headers = generate_browser_ws_headers(access_token)
browser = await p.chromium.connect_over_cdp(ws_url, headers=headers)
```

**Key insight:** `connect_over_cdp` does NOT create a local subprocess — it is a WebSocket connection.
However, `async_playwright()` itself still spawns the Playwright Node.js infrastructure via
`create_subprocess_exec`, so the Windows event loop issue exists regardless of whether we launch
locally or connect remotely.

---

## Fix Options (Ranked by Simplicity)

### Option 1 — Restart with `run.py` (ALREADY CREATED, simplest)

**Status:** `run.py` already exists at `able/backend/run.py`. The server just needs to be restarted.

**How it works:** Sets `WindowsProactorEventLoopPolicy` *before* uvicorn creates its event loop.
ProactorEventLoop fully supports `create_subprocess_exec` on Windows.

```powershell
# Stop current server (Ctrl+C in the terminal running uvicorn)
# Then:
cd able\backend
.\venv\Scripts\python run.py
```

**Why current server isn't fixed:** The old server was started with `uvicorn main:app --reload --port 8000`
directly. Even though `main.py` sets the policy, uvicorn had already created its SelectorEventLoop
before any application code ran. The policy call in `main.py` is a no-op in that case.

**Risk:** None. `run.py` is already correct.

---

### Option 2 — Run Playwright in a background thread with its own event loop

**When to use:** If restarting the server is not possible (e.g., ongoing connections must not be dropped).

**How it works:** Spin up a new OS thread, set ProactorEventLoop only for that thread, run
`async_playwright()` there, send frames back via a `queue.Queue`.

```python
# computer_use.py changes
import threading
import queue as stdlib_queue

async def run_computer_use_loop(case_name: str, ws_send):
    frame_queue = stdlib_queue.Queue()
    done_event = threading.Event()

    def _worker():
        import asyncio
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        loop.run_until_complete(_playwright_task(case_name, frame_queue, done_event))
        loop.close()

    t = threading.Thread(target=_worker, daemon=True)
    t.start()

    # Drain queue in the uvicorn loop
    loop = asyncio.get_event_loop()
    while not done_event.is_set() or not frame_queue.empty():
        try:
            msg = frame_queue.get_nowait()
            await ws_send(msg)
        except stdlib_queue.Empty:
            await asyncio.sleep(0.05)
    t.join(timeout=60)
```

**Risk:** Moderate complexity. Thread-to-asyncio bridging with a queue is well-understood but adds ~50 lines.

---

### Option 3 — Agent Platform sandbox + `connect_over_cdp` (official Google approach)

**When to use:** For production / if Vertex AI credentials are available.

**Prerequisites:**
- Google Cloud project with billing enabled
- `roles/aiplatform.user` + `roles/iam.serviceAccountTokenCreator` IAM roles
- Service account email
- `pip install google-cloud-aiplatform>=1.112.0`

**Architecture change:**

```python
# requirements.txt — add:
google-cloud-aiplatform>=1.112.0

# computer_use.py — replace chromium.launch() with:
import vertexai
vertex_client = vertexai.Client(project=PROJECT_ID, location=LOCATION,
                                 http_options={"api_version": "v1beta1"})

agent_instance = vertex_client.agent_engines.create()
sandbox = vertex_client.agent_engines.sandboxes.create(
    name=agent_instance.name,
    config={"sandbox_environment_template": template_name, "display_name": "ABLE Browser"}
)
access_token = vertex_client.agent_engines.sandboxes.generate_access_token(
    service_account_email=SERVICE_ACCOUNT_EMAIL
)
ws_url, headers = vertex_client.agent_engines.sandboxes.generate_browser_ws_headers(
    access_token=access_token
)

async with async_playwright() as p:
    browser = await p.chromium.connect_over_cdp(ws_url, headers=headers)
    # ... same page interaction code as current computer_use.py
```

**Note on Gemini model calls:** The `client.interactions.create` calls stay on `google.genai` (AI Studio).
Only the *browser* moves to Vertex AI Agent Platform. Both SDKs can coexist.

**Risk:** Requires GCP project + billing + IAM setup. Overkill for the hackathon unless credentials are provided.

---

## Recommended Fix for Hackathon: Option 1

The `run.py` fix is already correct and complete. The only action needed is:

1. **Stop** the currently running uvicorn server (Ctrl+C in its terminal, or kill the process)
2. **Start** with: `.\venv\Scripts\python run.py`
3. **Verify** with: `.\venv\Scripts\python test_smoke.py`

Expected result after fix:
```
Message types seen: ['agent_text', 'diff_update', 'loop_status', 'playwright_frame', 'task_complete', 'thought']
MISSING types:      []
```

If Option 1 continues to fail after restart (e.g., if some other mechanism re-creates a SelectorEventLoop),
fall back to Option 2 (thread worker). Option 3 requires significant GCP infrastructure setup.

---

## Files Affected

| File | Change | Option |
|------|--------|--------|
| `run.py` | Already created — sets ProactorEventLoop before uvicorn | 1 |
| `computer_use.py` | Thread worker wrapper around `_playwright_task` | 2 |
| `requirements.txt` | Add `google-cloud-aiplatform>=1.112.0` | 3 |
| `computer_use.py` | Replace `chromium.launch()` with `connect_over_cdp` | 3 |
| `.env` | Add `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, `SERVICE_ACCOUNT_EMAIL` | 3 |
