"""
Gemini Interactions API wrapper.
Handles stateful sessions via previous_interaction_id.
"""
import os
import base64
from google import genai
from dotenv import load_dotenv

load_dotenv()

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

# Model constants
# Hackathon docs: "Computer Use in Gemini 3.5 Flash" — gemini-3.5-flash supports computer_use tool
COMPUTER_USE_MODEL = "gemini-3.5-flash"   # Computer Use via Interactions API
AGENT_MODEL = "gemini-3.5-flash"          # Multi-agent loop (Alpha / Beta)

SCREEN_WIDTH = 1440
SCREEN_HEIGHT = 900


def denorm_x(x: int) -> int:
    """Convert normalized coordinate (0-999) to pixel x."""
    return int(x / 1000 * SCREEN_WIDTH)


def denorm_y(y: int) -> int:
    """Convert normalized coordinate (0-999) to pixel y."""
    return int(y / 1000 * SCREEN_HEIGHT)


def screenshot_to_base64(page) -> str:
    """Capture Playwright page screenshot as base64 JPEG string."""
    buf = page.screenshot(type="png", full_page=False)
    return base64.b64encode(buf).decode("utf-8")


def create_computer_use_interaction(goal: str, screenshot_b64: str, previous_id: str = None):
    """
    Create or continue a Computer Use interaction.
    Returns the interaction object.
    """
    image_input = {
        "type": "image",
        "data": screenshot_b64,
        "mime_type": "image/png"
    }
    text_input = {"type": "text", "text": goal}

    kwargs = dict(
        model=COMPUTER_USE_MODEL,
        input=[text_input, image_input],
        tools=[{"type": "computer_use", "environment": "browser"}],
    )
    if previous_id:
        kwargs["previous_interaction_id"] = previous_id

    return client.interactions.create(**kwargs, timeout=30.0)


def create_agent_interaction(system_instruction: str, user_input: str, previous_id: str = None):
    """
    Create or continue a standard agent interaction (Alpha/Beta loop).
    store=True enables server-side state retention.
    """
    kwargs = dict(
        model=AGENT_MODEL,
        system_instruction=system_instruction,
        input=user_input,
        store=True,
    )
    if previous_id:
        kwargs["previous_interaction_id"] = previous_id

    return client.interactions.create(**kwargs)


def extract_text_from_interaction(interaction) -> str:
    """Extract the final text output from an interaction response."""
    texts = []
    for step in interaction.steps:
        if step.type == "model_output":
            for content in step.content:
                if content.type == "text":
                    texts.append(content.text)
    return "\n".join(texts)


def get_function_calls(interaction) -> list:
    """Extract all function_call steps from a Computer Use interaction."""
    return [s for s in interaction.steps if s.type == "function_call"]


def build_function_responses(page, results: list) -> list:
    """
    After executing Playwright actions, build the function_result payloads
    to send back to Gemini with the new screenshot.
    """
    import json
    screenshot_b64 = screenshot_to_base64(page)
    current_url = page.url
    function_responses = []
    for fname, call_id, action_result in results:
        function_responses.append({
            "type": "function_result",
            "name": fname,
            "call_id": call_id,
            "result": [
                {
                    "type": "text",
                    "text": json.dumps({"url": current_url, **action_result})
                },
                {
                    "type": "image",
                    "data": screenshot_b64,
                    "mime_type": "image/png"
                }
            ]
        })
    return function_responses
