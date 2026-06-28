# Use Gemini / GCP / Vertex AI for the Hackathon

Use this skill to build with Google's Gemini 3.5 ecosystem — the key stack for the $5,000 Best Usage of Gemini 3.5 prize.

**Trigger when:** user wants to use Gemini models, build with the Interactions API, use Computer Use, use Live Translate, deploy on GCP, or access Vertex AI.

## Credit Budget Guardrail
> **Total credits: $25 (Gemini models only, expires ~June 30) | Dev/test budget: $7.50 (30%) | Reserve $17.50 for final demo**
>
> - Use `gemini-3.5-flash` (cheaper) over `gemini-3.5-pro` during dev/testing
> - Set `max_output_tokens` low (e.g. 256–512) while iterating on prompts
> - Use short/synthetic test inputs — don't run full workloads until the logic is proven
> - Check usage at: https://console.cloud.google.com/billing
> - Avoid looping API calls in debug code — one mistake can burn credits fast
> - If spend approaches $7.50, switch to mocked responses for further dev

## Credentials (Temporary — Expires ~June 30, 2026)
- **GCP Account:** devstar7032@gcplab.me
- **Password:** asEd7pyme7
- **GCP Console:** https://console.cloud.google.com
- **Credits:** $25 (Gemini models only)

## Get Your API Key
1. Go to: https://aistudio.google.com/api-keys
2. Sign in with devstar7032@gcplab.me
3. Click "Create API Key" → copy it somewhere safe

```bash
export GEMINI_API_KEY="your_key_here"
pip install google-generativeai
```

---

## Prize-Winning Features (use at least one)

### 1. Managed Agents — Interactions API
Spin up autonomous agents that reason, browse, and execute code in Google-hosted isolated Linux environments.

```python
import google.generativeai as genai

genai.configure(api_key="YOUR_API_KEY")

# Create an autonomous agent session
# Uses antigravity-preview-05-2026 model
response = genai.interact(
    model="antigravity-preview-05-2026",
    prompt="Search the web for the latest papers on continual learning and summarize them",
    # Pass environment_id to resume a session
    # environment_id="env_abc123"
)

print(response.text)
print("Environment ID:", response.environment_id)  # Save for follow-up calls
```

Define agent skills in `AGENTS.md` and `SKILL.md` files in your project root.

**Docs:** https://ai.google.dev/gemini-api/docs/get-started

### 2. Computer Use — Gemini 3.5 Flash
Model takes screenshots and generates native UI actions (clicks, drags, keystrokes).

```python
import google.generativeai as genai
import base64
from PIL import ImageGrab

genai.configure(api_key="YOUR_API_KEY")
model = genai.GenerativeModel("gemini-3.5-flash")

# Capture screenshot
screenshot = ImageGrab.grab()
screenshot.save("/tmp/screen.png")

with open("/tmp/screen.png", "rb") as f:
    image_data = base64.b64encode(f.read()).decode()

response = model.generate_content([
    {"mime_type": "image/png", "data": image_data},
    "What is on this screen? Click the 'Submit' button."
])

# Parse the returned UI actions from response
print(response.text)
```

**Docs:** https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.5

### 3. Live Translate — Real-time Speech-to-Speech
70+ languages, WebSocket stream, ~2 second latency.

```python
import asyncio
import websockets
import json

GEMINI_API_KEY = "YOUR_API_KEY"
WS_URL = f"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key={GEMINI_API_KEY}"

async def live_translate():
    async with websockets.connect(WS_URL) as ws:
        # Setup message
        setup = {
            "setup": {
                "model": "models/gemini-3.5-live-translate-preview",
                "generation_config": {
                    "response_modalities": ["AUDIO"],
                    "speech_config": {
                        "source_language_code": "en-US",
                        "target_language_code": "es-ES"
                    }
                }
            }
        }
        await ws.send(json.dumps(setup))
        
        # Stream audio chunks
        # audio_chunk = read_microphone()
        # await ws.send(json.dumps({"realtime_input": {"media_chunks": [{"data": audio_chunk, "mime_type": "audio/pcm"}]}}))
        
        async for message in ws:
            data = json.loads(message)
            # Process translated audio output
            print(data)

asyncio.run(live_translate())
```

**Docs:** https://ai.google.dev/gemini-api/docs/live-api/live-translate

### 4. Gemma 4 (On-Device)
Lightweight reasoning model, runs locally.

```bash
pip install transformers torch
```

```python
from transformers import AutoTokenizer, AutoModelForCausalLM

model_id = "google/gemma-4-2b-it"
tokenizer = AutoTokenizer.from_pretrained(model_id)
model = AutoModelForCausalLM.from_pretrained(model_id)

inputs = tokenizer("Explain continual learning in 3 sentences:", return_tensors="pt")
outputs = model.generate(**inputs, max_new_tokens=200)
print(tokenizer.decode(outputs[0]))
```

**Docs:** https://ai.google.dev/gemma/docs/get_started

---

## Antigravity Agent (Desktop App)
Download: https://antigravity.google/download  
This is Google's agent runtime — install locally to test agents that use `AGENTS.md` + `SKILL.md` definition files.

---

## Vertex AI (GCP Console)
1. Log in at https://console.cloud.google.com with devstar7032@gcplab.me
2. Navigate to: Vertex AI → Model Garden
3. Deploy Gemini endpoints or use managed notebooks

```bash
pip install google-cloud-aiplatform

python - <<'EOF'
import vertexai
from vertexai.generative_models import GenerativeModel

vertexai.init(project="YOUR_PROJECT_ID", location="us-central1")
model = GenerativeModel("gemini-3.5-flash")
response = model.generate_content("Hello, build me a continual learning system")
print(response.text)
EOF
```

---

## Useful Links
- AI Studio (API Keys): https://aistudio.google.com/api-keys
- GCP Console: https://console.cloud.google.com
- Gemini API Docs: https://ai.google.dev/gemini-api/docs
- Gemini 3.5 What's New: https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.5
- Hackathon Discord support: `#google-questions` — ping @Google
