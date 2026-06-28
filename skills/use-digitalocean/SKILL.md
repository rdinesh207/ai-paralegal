# Use DigitalOcean for the Hackathon

Use this skill to deploy and manage infrastructure on DigitalOcean for the AI Engineer World's Fair Hackathon 2026.

**Trigger when:** user wants to deploy an app, create a droplet, set up GPU instances, use DigitalOcean's GenAI platform, or manage cloud infrastructure for the hackathon.

## Credit Budget Guardrail
> **Total credits: $200 | Dev/test budget: $60 (30%) | Reserve $140 for final demo**
>
> - Use the smallest droplet size that works during development (Basic $12/mo)
> - **Destroy droplets when not actively using them** — don't leave them running overnight
> - Check current spend before provisioning anything: https://cloud.digitalocean.com/account/billing
> - GPU Droplets are expensive — limit to final demo/submission only
> - If spend approaches $60, stop and reassess before continuing

## Account
- **Login:** raghavendrad60@gmail.com (Google SSO)
- **Portal:** https://cloud.digitalocean.com
- **Credits:** $200 already applied
- **New Droplet:** https://cloud.digitalocean.com/droplets/new

## Key Services for the Hackathon

### Droplets (VMs)
Best for: running inference servers, API backends, agent orchestration

Recommended config for hackathon:
- Region: SFO3 (San Francisco, closest to venue)
- Size: Basic / Regular — $12-24/mo (within credits)
- OS: Ubuntu 22.04 LTS
- Enable: Monitoring, IPv6

```bash
# Quick setup after SSH into droplet
apt update && apt upgrade -y
apt install python3-pip python3-venv -y
pip3 install google-generativeai livekit-sdk
```

### GPU Droplets (H100/A100)
Best for: running local models, fine-tuning, inference at scale
- Navigate to: https://cloud.digitalocean.com/droplets/new
- Select "GPU Droplets" tab
- Use credits for compute-intensive workloads

### App Platform
Best for: deploying web apps and APIs quickly with auto-scaling

```bash
# Install doctl CLI
brew install doctl  # macOS
doctl auth init     # authenticate

# Deploy from GitHub
doctl apps create --spec .do/app.yaml
```

### DigitalOcean GenAI Platform
Best for: managed AI agent endpoints, serverless AI

- Navigate to: https://cloud.digitalocean.com/gen-ai
- Create Agent Endpoint → connect to model
- Supports: Llama, custom models

### Managed Databases
For hackathon: use the free-tier-compatible PostgreSQL or MongoDB
- Navigate to: https://cloud.digitalocean.com/databases

## Quick Deploy Pattern (Python API + Droplet)

```python
# app.py — simple FastAPI backend on DigitalOcean
from fastapi import FastAPI
import google.generativeai as genai

app = FastAPI()
genai.configure(api_key="YOUR_GEMINI_KEY")  # from aistudio.google.com/api-keys

@app.get("/generate")
async def generate(prompt: str):
    model = genai.GenerativeModel("gemini-3.5-flash")
    response = model.generate_content(prompt)
    return {"result": response.text}
```

```bash
# On the droplet
pip install fastapi uvicorn google-generativeai
uvicorn app:app --host 0.0.0.0 --port 8000
```

## Useful Links
- Docs: https://docs.digitalocean.com
- API Reference: https://docs.digitalocean.com/reference/api/
- Billing: https://cloud.digitalocean.com/account/billing
- Support (hackathon Discord): `#DO-questions` — ping @DO
