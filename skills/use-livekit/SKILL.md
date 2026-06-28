# Use LiveKit for the Hackathon

Use this skill to build real-time voice, video, and physical AI agents with LiveKit — a key partner for the Best Usage of LiveKit prize (Keychron Q3 Max keyboards).

**Trigger when:** user wants to build voice agents, real-time audio/video streaming, multimodal AI with live input, or use LiveKit in their hackathon project.

## Credit Budget Guardrail
> **LiveKit:** Free tier available — use the free cloud tier for all dev/testing, only upgrade if needed for the final demo
>
> - LiveKit's free cloud tier (livekit.io) is sufficient for hackathon use — avoid paid plans
> - If combining with Gemini or MiniMax, those API calls count against *their* budgets (see those skills)
> - Test with short audio clips (<30s) during development
> - Don't leave long-running agent sessions open while debugging — disconnect when idle

## Getting Started
- **Hackathon Guide:** https://www.livekit.info/aiewf-hackathon-2026
- **Docs:** https://docs.livekit.io
- **Discord support:** `#livekit-questions` — ping @LiveKit

## Installation

```bash
pip install livekit livekit-agents livekit-plugins-openai livekit-plugins-silero
```

## Core Concepts
- **Room:** A session with multiple participants (human + AI agents)
- **Track:** An audio or video stream
- **Agent:** An AI participant that can listen, speak, and take actions

## Quick Start — Voice AI Agent

```python
# agent.py
import asyncio
from livekit import agents
from livekit.agents import AgentSession, Agent, RoomInputOptions
from livekit.plugins import openai, silero

async def entrypoint(ctx: agents.JobContext):
    await ctx.connect()
    
    session = AgentSession(
        stt=openai.STT(),              # Speech-to-Text
        llm=openai.LLM(model="gpt-4o"),  # or use Gemini
        tts=openai.TTS(),              # Text-to-Speech
        vad=silero.VAD.load(),         # Voice Activity Detection
    )
    
    await session.start(
        room=ctx.room,
        agent=Agent(instructions="You are a helpful AI assistant for the hackathon."),
        room_input_options=RoomInputOptions(noise_cancellation=None),
    )
    
    await session.generate_reply(
        instructions="Greet the user and ask what they are building today."
    )

if __name__ == "__main__":
    agents.cli.run_app(agents.WorkerOptions(entrypoint_fnc=entrypoint))
```

```bash
# Run the agent
LIVEKIT_URL=wss://your-project.livekit.cloud \
LIVEKIT_API_KEY=your_key \
LIVEKIT_API_SECRET=your_secret \
python agent.py dev
```

## Using with Gemini (Multimodal)

```python
from livekit.plugins import google as livekit_google

session = AgentSession(
    stt=livekit_google.STT(),
    llm=livekit_google.LLM(model="gemini-3.5-flash"),
    tts=livekit_google.TTS(),
    vad=silero.VAD.load(),
)
```

## Real-Time Streaming Pattern

```python
# Stream audio from LiveKit to Gemini Live API and back
from livekit import rtc
import asyncio

async def stream_to_gemini(room: rtc.Room, gemini_ws):
    """Forward LiveKit audio frames to Gemini Live API"""
    @room.on("track_subscribed")
    def on_track(track: rtc.Track, *_):
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            asyncio.ensure_future(forward_audio(track, gemini_ws))

async def forward_audio(track: rtc.AudioTrack, ws):
    async for frame in track:
        # Send to Gemini Live Translate
        await ws.send({"realtime_input": {
            "media_chunks": [{"data": frame.data, "mime_type": "audio/pcm"}]
        }})
```

## Hackathon Use Cases
- Live AI voice agent that continuously improves from conversation history (Continual Learning theme)
- Real-time multilingual meeting assistant using Gemini Live Translate
- Physical AI agent that observes video and controls systems (Recursive Intelligence theme)
- Voice-driven self-improving coding assistant

## Useful Links
- Hackathon info: https://www.livekit.info/aiewf-hackathon-2026
- Agents docs: https://docs.livekit.io/agents/
- Python SDK: https://github.com/livekit/python-sdks
- Playground (test rooms): https://meet.livekit.io
