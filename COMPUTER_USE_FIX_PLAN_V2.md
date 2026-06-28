# Computer Use Fix Plan — V2

> Supersedes `COMPUTER_USE_FIX_PLAN.md` (that plan targeted a `NotImplementedError` that was already fixed
> by the thread worker, and incorrectly recommended `google-cloud-aiplatform` which was removed from PyPI
> on June 24, 2026).

---

## Root Cause

**Error received:**
```
google.genai.BadRequestError: 400 — Input blocked: The request asks to browse a web application
and navigate through it, which is an action that cannot be fulfilled as I do not have direct
access to browse arbitrary web applications or view browser states.
```

**Cause:** The goal prompt in `computer_use.py` says:
```
"Browse the web application shown in the browser. Use the search form to look up information,
then navigate through the results."
```
The model reads "Browse the web application" as a request for it to autonomously browse the
internet. This triggers a content safety filter and returns 400. This is a **prompt framing
problem**, not an architecture or credentials problem.

Secondary cause: screenshots are captured as JPEG (`type="jpeg"`) but the Interactions API
has better handling of PNG for computer use inputs.

**What was ruled out:**
- `google-cloud-aiplatform` (Vertex AI SDK): removed from PyPI June 24, 2026. Not an option.
- Wrong SDK: `google-genai` is confirmed correct for both Computer Use paths.
- Missing credentials: existing `GEMINI_API_KEY` from AI Studio works. No GCP project needed.
- Thread worker architecture: already correct. Do not change.

---

## Two Fix Paths

### Path A — Fix interactions.create (Recommended)

Keep the existing `client.interactions.create` architecture. Three targeted changes.

**Estimated time:** 30 minutes  
**Risk:** Low — minimal code changes, no architecture shift  
**Model:** `gemini-3.5-flash` (unchanged)  
**SDK:** `google-genai` (unchanged, bump version pin only)

#### Changes

**1. `requirements.txt` — bump version pin**

Minimum version for `interactions.create` computer use support is `2.7.0`.

```
# Before (unversioned or lower):
google-genai

# After:
google-genai>=2.7.0
```

**2. `gemini_client.py` — fix goal prompt and image mime type**

In `create_computer_use_interaction()`, change the `goal` parameter framing from
self-browse language to action-oriented operator language. Also change `mime_type`
from `image/jpeg` to `image/png`.

```python
# BEFORE — triggers content safety filter:
goal = (
    "Browse the web application shown in the browser. "
    "Use the search form to look up information, then navigate through the results. "
    "Describe each page you see and what interactive elements are present."
)

# AFTER — action-oriented, operator framing:
goal = (
    "You are operating a browser remotely via screenshots. "
    "The current browser state is shown in the attached screenshot. "
    "Your task: locate court case 2024-CV-08821 in this court portal. "
    "Identify the next single UI action to take (click a button, type in a field, scroll) "
    "and return it as a function call."
)
```

In `create_computer_use_interaction()`, fix the image input:

```python
# BEFORE:
image_input = {
    "type": "image",
    "data": screenshot_b64,
    "mime_type": "image/jpeg"   # <-- change this
}

# AFTER:
image_input = {
    "type": "image",
    "data": screenshot_b64,
    "mime_type": "image/png"    # <-- PNG preferred by Interactions API
}
```

**3. `computer_use.py` — fix screenshot capture to PNG**

Playwright should capture screenshots as PNG to match the mime type above.

```python
# BEFORE (in _playwright_inner):
buf = await page.screenshot(type="jpeg", quality=60, full_page=False)

# AFTER:
buf = await page.screenshot(type="png", full_page=False)
```

Apply this change to all three screenshot capture calls in `_playwright_inner`:
- Initial screenshot before interaction (line ~39)
- Per-action screenshot inside the `for fc in function_calls` loop (line ~107)
- End-of-turn screenshot before building `function_responses` (line ~117)

---

### Path B — Switch to generate_content (Fallback)

Use only if Path A still returns 400 after the prompt fix. Switches to the dedicated
computer use model via `generate_content` instead of `interactions.create`.

**Estimated time:** 1 hour  
**Risk:** Medium — response shape differs, history management changes  
**Model:** `gemini-2.5-computer-use-preview-10-2025`  
**SDK:** `google-genai` (same package, no new installs)

#### Key differences from Path A

| | Path A | Path B |
|---|---|---|
| API method | `client.interactions.create` | `client.models.generate_content` |
| Model | `gemini-3.5-flash` | `gemini-2.5-computer-use-preview-10-2025` |
| State management | Server-side via `previous_interaction_id` | Manual `contents[]` list, appended each turn |
| Response shape | `interaction.steps` list | `response.candidates[0].content.parts` |
| Token cost | Lower (server holds history) | Higher (full context sent each turn) |

#### Changes required for Path B

**`gemini_client.py`** — replace `create_computer_use_interaction` and `get_function_calls`:

```python
COMPUTER_USE_MODEL = "gemini-2.5-computer-use-preview-10-2025"

def create_computer_use_turn(goal: str, screenshot_b64: str, history: list = None):
    """
    Single turn of computer use via generate_content.
    history: list of prior Content objects (model + function responses).
    Returns (response, updated_history).
    """
    from google.genai import types

    screenshot_part = types.Part.from_bytes(
        data=base64.b64decode(screenshot_b64),
        mime_type="image/png"
    )
    goal_part = types.Part.from_text(goal)

    contents = (history or []) + [
        types.Content(role="user", parts=[goal_part, screenshot_part])
    ]

    response = client.models.generate_content(
        model=COMPUTER_USE_MODEL,
        contents=contents,
        tools=[{"type": "computer_use", "environment": "browser"}],
    )
    return response, contents + [response.candidates[0].content]


def get_function_calls_from_response(response) -> list:
    """Extract function_call parts from a generate_content response."""
    parts = response.candidates[0].content.parts
    return [p for p in parts if p.function_call is not None]


def build_function_response_content(function_calls, screenshot_b64: str, current_url: str):
    """Build a user Content containing FunctionResponse parts with new screenshot."""
    import json
    from google.genai import types

    parts = []
    for fc in function_calls:
        parts.append(types.Part.from_function_response(
            name=fc.function_call.name,
            response={
                "url": current_url,
                "screenshot": screenshot_b64,
            }
        ))
    return types.Content(role="user", parts=parts)
```

**`computer_use.py`** — update the turn loop to pass `history` and use the new functions.

---

## Implementation Order

1. **Activate venv and upgrade package**
   ```powershell
   cd able\backend
   .\venv\Scripts\activate
   pip install "google-genai>=2.7.0"
   ```

2. **Edit `requirements.txt`** — add version pin

3. **Edit `gemini_client.py`** — fix goal prompt + mime type (Path A)

4. **Edit `computer_use.py`** — change all three screenshot captures to PNG

5. **Smoke test**
   ```powershell
   .\venv\Scripts\python test_smoke.py
   ```
   Expected: `playwright_frame` events appear, no `BadRequestError` in output.

6. **If still 400** → implement Path B changes in `gemini_client.py` and `computer_use.py`,
   re-run smoke test.

---

## What Does NOT Change

| Component | Status |
|---|---|
| Thread worker architecture (`_thread_worker`, `_playwright_inner`) | Keep as-is |
| `multi_agent.py` | Untouched |
| FastAPI `main.py` | Untouched |
| React frontend | Untouched |
| GCP credentials | Not needed — `GEMINI_API_KEY` from AI Studio is sufficient |
| `google-cloud-aiplatform` | Do not install — removed from PyPI June 24, 2026 |

---

## Verification Checklist

- [ ] `pip install "google-genai>=2.7.0"` completes without error
- [ ] `python test_smoke.py` shows `playwright_frame` in message types
- [ ] No `BadRequestError` or `Input blocked` in smoke test output
- [ ] Frontend left panel shows browser screenshots during a live run
- [ ] Computer Use phase completes before handing off to Phase 2 multi-agent loop
- [ ] Full run produces `task_complete` event with no errors in orchestration console
