"""
Windows-compatible uvicorn launcher.
Sets WindowsProactorEventLoopPolicy BEFORE uvicorn creates its event loop,
so async_playwright can use asyncio.create_subprocess_exec (not available on SelectorEventLoop).
"""
import sys

if sys.platform == "win32":
    import asyncio
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

import uvicorn

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
