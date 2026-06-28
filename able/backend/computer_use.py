"""
Computer Use loop: Gemini sees screenshots, Playwright executes actions.
Runs Playwright in a dedicated background thread with its own ProactorEventLoop,
bypassing uvicorn's SelectorEventLoop limitation on Windows entirely.
"""
import asyncio
import base64
import json
import threading
import queue as stdlib_queue

from gemini_client import (
    client, COMPUTER_USE_MODEL, SCREEN_WIDTH, SCREEN_HEIGHT,
    create_computer_use_interaction, get_function_calls, denorm_x, denorm_y
)

PORTAL_URL = "http://localhost:8000/portal"
TURN_LIMIT = 3


async def _playwright_inner(case_name: str, frame_queue: stdlib_queue.Queue):
    """Async Playwright logic — runs inside the thread's own ProactorEventLoop."""
    from playwright.async_api import async_playwright

    goal = (
        "You are operating a browser remotely via screenshots. "
        "The current browser state is shown in the attached screenshot. "
        "Your task: locate court case 2024-CV-08821 in this court portal. "
        "Identify the next single UI action to take (click a button, type in a field, scroll) "
        "and return it as a function call."
    )

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=False)
        context = await browser.new_context(
            viewport={"width": SCREEN_WIDTH, "height": SCREEN_HEIGHT}
        )
        page = await context.new_page()
        await page.goto(PORTAL_URL)

        buf = await page.screenshot(type="png", full_page=False)
        initial_screenshot = base64.b64encode(buf).decode("utf-8")
        frame_queue.put({
            "type": "playwright_frame",
            "data": initial_screenshot,
            "action": "navigate",
            "x": 0, "y": 0,
        })

        interaction = await asyncio.to_thread(
            create_computer_use_interaction, goal, initial_screenshot
        )

        for turn in range(TURN_LIMIT):
            function_calls = get_function_calls(interaction)

            if not function_calls:
                final_text = ""
                for step in interaction.steps:
                    if step.type == "model_output":
                        for c in step.content:
                            if c.type == "text":
                                final_text += c.text
                frame_queue.put({
                    "type": "agent_text",
                    "agent": "computer_use",
                    "text": f"[Portal Navigation Complete]\n{final_text}",
                    "thinking": False,
                })
                break

            for fc in function_calls:
                fname = fc.name
                args = fc.arguments
                try:
                    if fname == "navigate":
                        await page.goto(args.get("url", PORTAL_URL))
                        await page.wait_for_load_state(timeout=5000)
                    elif fname == "click_at":
                        px, py = denorm_x(args["x"]), denorm_y(args["y"])
                        await page.mouse.click(px, py)
                        try:
                            await page.wait_for_load_state(timeout=3000)
                        except Exception:
                            pass
                    elif fname == "type_text_at":
                        px, py = denorm_x(args["x"]), denorm_y(args["y"])
                        await page.mouse.click(px, py)
                        await page.keyboard.press("Control+A")
                        await page.keyboard.press("Backspace")
                        await page.keyboard.type(args["text"])
                        if args.get("press_enter", True):
                            await page.keyboard.press("Enter")
                            try:
                                await page.wait_for_load_state(timeout=3000)
                            except Exception:
                                pass
                    elif fname == "scroll_document":
                        key = "PageDown" if args.get("direction") != "up" else "PageUp"
                        await page.keyboard.press(key)
                    elif fname == "go_back":
                        await page.go_back()
                    elif fname == "wait_5_seconds":
                        await asyncio.sleep(5)
                except Exception:
                    pass

                await asyncio.sleep(0.4)
                buf = await page.screenshot(type="png", full_page=False)
                screenshot_b64 = base64.b64encode(buf).decode("utf-8")
                frame_queue.put({
                    "type": "playwright_frame",
                    "data": screenshot_b64,
                    "action": fname,
                    "x": denorm_x(args.get("x", 0)) if "x" in args else 0,
                    "y": denorm_y(args.get("y", 0)) if "y" in args else 0,
                })

            buf = await page.screenshot(type="png", full_page=False)
            screenshot_b64 = base64.b64encode(buf).decode("utf-8")
            current_url = page.url
            function_responses = [
                {
                    "type": "function_result",
                    "name": fc.name,
                    "call_id": fc.id,
                    "result": [
                        {"type": "text", "text": json.dumps({"url": current_url})},
                        {"type": "image", "data": screenshot_b64, "mime_type": "image/png"},
                    ],
                }
                for fc in function_calls
            ]

            interaction = await asyncio.to_thread(
                lambda fr=function_responses, prev_id=interaction.id: client.interactions.create(
                    model=COMPUTER_USE_MODEL,
                    previous_interaction_id=prev_id,
                    input=fr,
                    tools=[{"type": "computer_use", "environment": "browser"}],
                    timeout=30.0,
                )
            )

        await browser.close()

    frame_queue.put(None)  # sentinel: thread is done


def _thread_worker(case_name: str, frame_queue: stdlib_queue.Queue):
    """
    Thread entry point. Creates a brand-new ProactorEventLoop in this thread,
    completely independent of uvicorn's SelectorEventLoop in the main thread.
    """
    if hasattr(asyncio, "WindowsProactorEventLoopPolicy"):
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        loop.run_until_complete(_playwright_inner(case_name, frame_queue))
    except Exception:
        import traceback
        frame_queue.put({"__error__": traceback.format_exc()})
        frame_queue.put(None)
    finally:
        loop.close()


async def run_computer_use_loop(case_name: str, ws_send):
    """
    Called from uvicorn's event loop. Spawns the Playwright thread and
    streams its frames back to the WebSocket as they arrive.
    """
    frame_queue = stdlib_queue.Queue()
    thread = threading.Thread(
        target=_thread_worker, args=(case_name, frame_queue), daemon=True
    )
    thread.start()

    while True:
        try:
            msg = frame_queue.get_nowait()
        except stdlib_queue.Empty:
            await asyncio.sleep(0.05)
            continue

        if msg is None:
            break
        if "__error__" in msg:
            raise RuntimeError(msg["__error__"])
        await ws_send(msg)

    thread.join(timeout=60)
    return []
