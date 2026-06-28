"""
Smoke test — run from able/backend with venv active:
  python test_smoke.py
Tracks all 6 required message types and prints a summary.
"""
import asyncio
import websockets
import json


REQUIRED_TYPES = {
    "playwright_frame", "agent_text", "thought",
    "diff_update", "loop_status", "task_complete"
}


async def test():
    seen_types = set()
    total = 0

    async with websockets.connect("ws://localhost:8000/ws") as ws:
        await ws.send(json.dumps({"action": "run_able", "case": "Smith v. State"}))
        print("[smoke] Message sent. Streaming (timeout 120s per msg)...\n")

        while True:
            try:
                msg = await asyncio.wait_for(ws.recv(), timeout=120)
            except asyncio.TimeoutError:
                print("\n[smoke] 120s silence — stopping.")
                break

            data = json.loads(msg)
            t = data.get("type", "?")
            seen_types.add(t)
            total += 1

            # Always print non-text-chunk messages; truncate streaming text
            if t == "agent_text":
                text = data.get("text", "")
                if text.startswith("\n[") or len(text) < 120:
                    print(f"  [{t}:{data.get('agent','?')}] {text.strip()[:100]}")
                # else: streaming chunk — skip to reduce noise
            elif t == "playwright_frame":
                print(f"  [playwright_frame] action={data.get('action')} x={data.get('x')} y={data.get('y')} img={len(data.get('data',''))}b")
            elif t == "thought":
                print(f"  [thought:{data.get('agent','?')}] {data.get('text','')[:120].strip()}")
            elif t == "diff_update":
                print(f"  [diff_update] iteration={data.get('iteration')} new_len={len(data.get('new_text',''))}")
            elif t == "loop_status":
                print(f"  [loop_status] iter={data.get('iteration')} score={data.get('score')} status={data.get('status')}")
            elif t == "task_complete":
                print(f"  [task_complete] {data.get('message','')}")
                break
            elif t == "error":
                print(f"  [ERROR] {data.get('message','')}")

    print(f"\n{'='*60}")
    print(f"Total messages received: {total}")
    print(f"Message types seen:      {sorted(seen_types)}")
    missing = REQUIRED_TYPES - seen_types
    if missing:
        print(f"MISSING types:           {sorted(missing)}")
    else:
        print("ALL 6 required types confirmed [OK]")


asyncio.run(test())
