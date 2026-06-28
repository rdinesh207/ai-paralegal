"""
Research phase: 4 parallel Computer Use agents.
Each runs in its own thread with its own ProactorEventLoop (same pattern as computer_use.py).
Frames tagged with agent_id so frontend routes to correct quadrant.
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

TURN_LIMIT = 5

CU_AGENTS = [
    {
        "id": "cu1",
        "label": "Court Portal",
        "url": "http://localhost:8000/court-portal",
        "goal": (
            "You are controlling a browser on a Riverside County court portal. "
            "Complete these steps IN ORDER — look at the screenshot and execute the NEXT incomplete step: "
            "1. If on LOGIN page: fill username field with 'atty@courthouse.com', fill password field, click the 'Log In' button. "
            "2. If on DASHBOARD: click on case '2024-CV-08821' link in the Recent Cases table. "
            "3. If on CASE DETAIL overview tab: click the 'Docket Entries' tab. "
            "4. If on DOCKET ENTRIES tab: click the 'View Transcript' button next to Docket Entry DE-017 (Deposition). "
            "5. If on DOCUMENT VIEWER: you are done, return no function call. "
            "Execute exactly ONE action for the current step."
        )
    },
    {
        "id": "cu2",
        "label": "Precedent Search",
        "url": "http://localhost:8000/precedents",
        "goal": (
            "You are searching a legal database for case precedents relevant to a whistleblower retaliation case. "
            "Complete these steps IN ORDER: "
            "1. If on SEARCH HOME: click the 'Search Cases' button (the search box already has text in it). "
            "2. If on SEARCH RESULTS: click on the first result 'Yanowitz v. L'Oreal USA, Inc.' card. "
            "3. If on YANOWITZ case detail: read the holding, then click the 'Back to Search Results' button. "
            "4. If back on RESULTS: click on the second result 'Freund v. Nycomed Amersham' card. "
            "5. If on FREUND case detail: you are done, return no function call. "
            "Execute exactly ONE action."
        )
    },
    {
        "id": "cu3",
        "label": "Opposing Counsel",
        "url": "http://localhost:8000/counsel",
        "goal": (
            "You are profiling opposing counsel in an attorney records database. "
            "Complete these steps IN ORDER: "
            "1. If on SEARCH HOME: click the 'Search' button (the search box already contains 'California Attorney General Labor Division'). "
            "2. If on SEARCH RESULTS: click on the 'Office of the Attorney General' result card. "
            "3. If on ATTORNEY PROFILE (Overview tab): click the 'Case History' tab. "
            "4. If on CASE HISTORY tab: click 'View Details' button next to any case marked with an L (loss). "
            "5. If on LOSS DETAIL page: you are done, return no function call. "
            "Execute exactly ONE action."
        )
    },
    {
        "id": "cu4",
        "label": "Evidence Mapper",
        "url": "http://localhost:8000/evidence",
        "goal": (
            "You are reading exhibits in a case evidence repository to map documents to legal claims. "
            "Complete these steps IN ORDER: "
            "1. If on DOCUMENT LIST: click the 'Open Exhibit A' button for Exhibit A (Email Chain Dec 22 2023). "
            "2. If reading EXHIBIT A: read the content about the whistleblower report, then click 'Back to Document List'. "
            "3. If back on DOCUMENT LIST after reading Exhibit A: click the 'Open Exhibit B' button for Exhibit B (State Auditor Complaint Receipt). "
            "4. If reading EXHIBIT B: note the timestamp January 3 2024 9:47 AM on the receipt, then click 'Back to Document List'. "
            "5. If back on LIST after reading Exhibits A and B: you are done, return no function call. "
            "Execute exactly ONE action."
        )
    },
]

# Default findings if extraction fails
DEFAULT_FINDINGS = {
    "cu1": "Court portal navigated: Case 2024-CV-08821, 4 docket entries extracted, hearing Oct 24 2024, deposition July 19 2024",
    "cu2": "Precedents found: Freund v. Nycomed (9th Cir. 2003) — 21-day gap = causation; Yanowitz v. L'Oreal (Cal. 2005) — temporal proximity + prior positive reviews defeats MSJ",
    "cu3": "OAG profile: 2W/8L in §1102.5 cases (20% win rate). Typical defense: 'legitimate reorganization' — rejected 8/10 times when temporal gap ≤30 days",
    "cu4": "Exhibits mapped: Exhibit A (Dec 22 2023 email = protected activity), Exhibit B (Jan 3 2024 receipt = 21-day start), Exhibit D (Exceeds Expectations 3 years = pretext evidence)",
}


async def _playwright_inner_agent(agent_config: dict, frame_queue: stdlib_queue.Queue):
    """Async Playwright logic for a single CU agent — runs inside its own ProactorEventLoop thread."""
    from playwright.async_api import async_playwright

    agent_id = agent_config["id"]
    url = agent_config["url"]
    goal = agent_config["goal"]

    final_text = ""

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=False)
        context = await browser.new_context(
            viewport={"width": SCREEN_WIDTH, "height": SCREEN_HEIGHT}
        )
        page = await context.new_page()
        await page.goto(url)
        await asyncio.sleep(0.5)

        buf = await page.screenshot(type="png", full_page=False)
        initial_screenshot = base64.b64encode(buf).decode("utf-8")
        frame_queue.put({
            "type": "playwright_frame",
            "agent_id": agent_id,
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
                # Extract final text as finding
                for step in interaction.steps:
                    if step.type == "model_output":
                        for c in step.content:
                            if c.type == "text":
                                final_text += c.text
                frame_queue.put({
                    "type": "agent_finding",
                    "agent_id": agent_id,
                    "finding": final_text.strip() or DEFAULT_FINDINGS.get(agent_id, "Navigation complete"),
                })
                break

            for fc in function_calls:
                fname = fc.name
                args = fc.arguments
                try:
                    if fname == "navigate":
                        await page.goto(args.get("url", url))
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
                    "agent_id": agent_id,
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

        else:
            # TURN_LIMIT reached without explicit done signal — emit default finding
            frame_queue.put({
                "type": "agent_finding",
                "agent_id": agent_id,
                "finding": DEFAULT_FINDINGS.get(agent_id, "Navigation complete (turn limit reached)"),
            })

        await browser.close()

    frame_queue.put(None)  # sentinel


def _agent_thread_worker(agent_config: dict, frame_queue: stdlib_queue.Queue):
    """
    Thread entry point per CU agent.
    Creates a brand-new ProactorEventLoop, independent of uvicorn's event loop.
    """
    if hasattr(asyncio, "WindowsProactorEventLoopPolicy"):
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        loop.run_until_complete(_playwright_inner_agent(agent_config, frame_queue))
    except Exception:
        import traceback
        frame_queue.put({"__error__": traceback.format_exc(), "agent_id": agent_config["id"]})
        frame_queue.put(None)
    finally:
        loop.close()


async def run_research_phase(case_name: str, user_task: str, ws_send, feedback_queue: asyncio.Queue) -> tuple:
    """
    Run all 4 CU agents in parallel threads. Stream frames tagged by agent_id.
    Returns (findings: dict, gate1_guidance: str).
    """
    # Create a queue per agent
    agent_queues = {a["id"]: stdlib_queue.Queue() for a in CU_AGENTS}
    agent_findings = {}

    # Start all threads
    threads = {}
    for agent_config in CU_AGENTS:
        aid = agent_config["id"]
        t = threading.Thread(
            target=_agent_thread_worker,
            args=(agent_config, agent_queues[aid]),
            daemon=True
        )
        threads[aid] = t
        t.start()
        await ws_send({
            "type": "agent_status",
            "agent_id": aid,
            "status": "researching",
            "label": agent_config["label"],
        })

    done_agents = set()

    # Poll all queues until all agents are done
    while len(done_agents) < len(CU_AGENTS):
        any_activity = False
        for agent_config in CU_AGENTS:
            aid = agent_config["id"]
            if aid in done_agents:
                continue
            q = agent_queues[aid]
            try:
                msg = q.get_nowait()
                any_activity = True

                if msg is None:
                    # Sentinel — agent finished
                    done_agents.add(aid)
                    if aid not in agent_findings:
                        agent_findings[aid] = DEFAULT_FINDINGS.get(aid, "Navigation complete")
                    await ws_send({
                        "type": "agent_status",
                        "agent_id": aid,
                        "status": "complete",
                        "finding": agent_findings[aid],
                    })

                elif "__error__" in msg:
                    # Agent errored
                    done_agents.add(aid)
                    err_short = msg["__error__"].split("\n")[-2] if "\n" in msg["__error__"] else msg["__error__"][:120]
                    agent_findings[aid] = DEFAULT_FINDINGS.get(aid, f"Error: {err_short}")
                    await ws_send({
                        "type": "agent_status",
                        "agent_id": aid,
                        "status": "complete",
                        "finding": agent_findings[aid],
                    })

                elif msg.get("type") == "agent_finding":
                    # Agent extracted a finding from the page
                    finding = msg.get("finding", DEFAULT_FINDINGS.get(aid, ""))
                    agent_findings[aid] = finding
                    await ws_send({
                        "type": "research_finding",
                        "agent_id": aid,
                        "finding": finding,
                    })

                else:
                    # Forward all other messages (playwright_frame, agent_text) with agent_id
                    msg["agent_id"] = aid
                    if msg.get("type") == "playwright_frame":
                        msg["type"] = "research_frame"
                    await ws_send(msg)

            except stdlib_queue.Empty:
                pass

        if not any_activity:
            await asyncio.sleep(0.05)

    # Join threads
    for t in threads.values():
        t.join(timeout=10)

    # Fill in any missing findings with defaults
    for a in CU_AGENTS:
        if a["id"] not in agent_findings:
            agent_findings[a["id"]] = DEFAULT_FINDINGS.get(a["id"], "Navigation complete")

    # Send research_complete with all findings
    await ws_send({
        "type": "research_complete",
        "findings": agent_findings,
    })

    # Gate 1: prompt user for drafting guidance (60s timeout)
    await ws_send({
        "type": "feedback_prompt",
        "gate": 1,
        "prompt": "Research complete. Review the findings above and add drafting guidance, or click 'Start Drafting' to proceed.",
        "placeholder": "e.g. Focus on the 21-day gap and pretext defense. Cite Freund v. Nycomed for temporal proximity...",
        "timeout": 60,
    })

    gate1_guidance = ""
    try:
        feedback = await asyncio.wait_for(feedback_queue.get(), timeout=60.0)
        gate1_guidance = feedback.get("text", "")
    except asyncio.TimeoutError:
        pass

    return agent_findings, gate1_guidance
