# Use MiniMax for the Hackathon

Use this skill to integrate MiniMax multimodal AI models in your hackathon project. MiniMax is sponsoring $1,000–$5,000 in credits for top prize winners plus $30 API credits for all participants.

**Trigger when:** user wants to use MiniMax models, claim MiniMax API credits, or integrate MiniMax into their project.

## Credit Budget Guardrail
> **Total credits: $30 | Dev/test budget: $9 (30%) | Reserve $21 for final demo**
>
> - Text generation is cheapest — prototype with text before adding video/speech
> - Video generation is expensive — use short durations (≤5s) and low resolution during testing
> - Test with a single sample before running batch generation
> - Check usage at: https://www.minimaxi.com/en (dashboard)
> - If spend approaches $9, mock video/speech outputs and finalize only for the demo

## Get Your $30 API Credits
1. Go to: https://vrfi1sk8a0.feishu.cn/share/base/form/shrcnL6XluHedHm47caMgggpKSg
2. Fill out the form with your hackathon participant info
3. Credits will be sent to your email
4. **Discord support:** `#minimax-questions` — ping @MiniMax

## MiniMax Models
MiniMax is a global multimodal AI research lab with models for:
- Text generation (MiniMax-Text-01)
- Video generation (Video-01)
- Speech synthesis (Speech-02)
- Image generation

## Quick Start

```bash
pip install openai  # MiniMax uses OpenAI-compatible API
```

```python
from openai import OpenAI

client = OpenAI(
    api_key="YOUR_MINIMAX_API_KEY",
    base_url="https://api.minimaxi.chat/v1",
)

response = client.chat.completions.create(
    model="MiniMax-Text-01",
    messages=[
        {"role": "system", "content": "You are an AI assistant helping build a self-improving system."},
        {"role": "user", "content": "Design a continual learning architecture for an LLM agent."}
    ]
)
print(response.choices[0].message.content)
```

## Video Generation

```python
import requests

response = requests.post(
    "https://api.minimaxi.chat/v1/video_generation",
    headers={"Authorization": f"Bearer YOUR_API_KEY"},
    json={
        "model": "video-01",
        "prompt": "A self-improving AI agent evolving its knowledge graph in real-time",
        "duration": 5
    }
)
print(response.json())
```

## Speech Synthesis

```python
response = requests.post(
    "https://api.minimaxi.chat/v1/t2a_v2",
    headers={"Authorization": f"Bearer YOUR_API_KEY"},
    json={
        "model": "speech-02",
        "text": "Your AI system has successfully improved its performance by 15 percent.",
        "stream": False,
        "voice_setting": {"voice_id": "Calm_Woman", "speed": 1.0}
    }
)
```

## Hackathon Use Cases
- Use MiniMax video generation to create visual explanations of your AI's self-improvement
- Multimodal agent demos combining text + video + speech
- Speech-driven continual learning assistant with MiniMax TTS

## Useful Links
- MiniMax API: https://www.minimaxi.com/en
- API Docs: https://api.minimaxi.chat/document
- Discord: `#minimax-questions` — ping @MiniMax
