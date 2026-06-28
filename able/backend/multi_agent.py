"""
Multi-agent adversarial loop.
Agent Alpha drafts, Agent Beta critiques, Alpha redrafts.
Yields WebSocket messages for the frontend.
"""
import asyncio
from gemini_client import create_agent_interaction, extract_text_from_interaction

MAX_ITERATIONS = 2
QUALITY_THRESHOLD = 0.85  # Score at which Beta is satisfied

ALPHA_SYSTEM = """You are Agent Alpha, a senior appellate litigator at a top-tier law firm.
Your task is to draft a motion for summary judgment that is:
- Legally rigorous and citation-ready
- Structured with Introduction, Statement of Facts, Legal Standard, Argument, Conclusion
- Persuasive and airtight

When revising, carefully address every critique point from opposing counsel.
Output only the motion text, formatted in legal brief style."""

BETA_SYSTEM = """You are Agent Beta, an aggressive opposing counsel and former federal clerk.
Your ONLY job is to destroy Agent Alpha's legal argument.
Find every flaw: logical fallacies, missing case citations, weak fact patterns, procedural errors.
Also provide a quality score from 0.0 to 1.0 where:
- 0.0–0.5: Fatal flaws, argument will be dismissed
- 0.5–0.75: Significant weaknesses, needs major revision
- 0.75–0.85: Minor weaknesses, needs targeted revision
- 0.85–1.0: Argument is sound, minor polish only

Format your response as:
SCORE: [0.0-1.0]
CRITIQUE:
[Your detailed critique]"""


def parse_beta_score(critique_text: str) -> float:
    """Extract the numeric score from Beta's critique response."""
    import re
    match = re.search(r'SCORE:\s*([0-9.]+)', critique_text)
    if match:
        try:
            return float(match.group(1))
        except ValueError:
            pass
    return 0.5  # Default if parsing fails


async def run_multi_agent_loop(case_file: str, ws_send):
    """
    Full adversarial multi-agent loop.

    case_file: string containing the case facts and documents
    ws_send: async callable to stream messages to frontend
    """
    alpha_interaction_id = None
    current_draft = None
    previous_draft = None
    current_critique = None

    for iteration in range(1, MAX_ITERATIONS + 1):
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": None,
            "threshold": QUALITY_THRESHOLD,
            "status": "drafting"
        })

        # ── Agent Alpha: Draft or Redraft ──────────────────────────────────
        if iteration == 1:
            alpha_prompt = f"""Draft a motion for summary judgment for the following case.
Use all provided facts and documents.

CASE FILE:
{case_file}

Draft the complete motion now."""
        else:
            alpha_prompt = f"""Revise your motion based on opposing counsel's critique.
Address every point raised. Strengthen every weakness identified.

OPPOSING COUNSEL'S CRITIQUE:
{current_critique}

Provide the complete revised motion."""

        await ws_send({
            "type": "agent_text",
            "agent": "alpha",
            "text": f"\n[Agent Alpha — Iteration {iteration}: {'Drafting' if iteration == 1 else 'Redrafting'}]\n",
            "thinking": False
        })

        alpha_interaction = await asyncio.to_thread(
            create_agent_interaction,
            ALPHA_SYSTEM,
            alpha_prompt,
            alpha_interaction_id
        )
        alpha_interaction_id = alpha_interaction.id
        previous_draft = current_draft
        current_draft = extract_text_from_interaction(alpha_interaction)

        # Stream Alpha's output in chunks
        words = current_draft.split()
        chunk_size = 20
        for i in range(0, len(words), chunk_size):
            chunk = " ".join(words[i:i + chunk_size]) + " "
            await ws_send({
                "type": "agent_text",
                "agent": "alpha",
                "text": chunk,
                "thinking": False
            })

        # ── Agent Beta: Critique ────────────────────────────────────────────
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": None,
            "threshold": QUALITY_THRESHOLD,
            "status": "critiquing"
        })

        await ws_send({
            "type": "agent_text",
            "agent": "beta",
            "text": f"\n[Agent Beta — Adversarial Review of Iteration {iteration}]\n",
            "thinking": False
        })

        beta_interaction = await asyncio.to_thread(
            create_agent_interaction,
            BETA_SYSTEM,
            f"Critique this motion:\n\n{current_draft}"
        )
        current_critique = extract_text_from_interaction(beta_interaction)
        score = parse_beta_score(current_critique)

        # Stream Beta's critique as a thought trace
        await ws_send({
            "type": "thought",
            "agent": "beta",
            "text": current_critique
        })

        # Send diff update (old=previous draft, new=current draft)
        await ws_send({
            "type": "diff_update",
            "old_text": previous_draft or "",
            "new_text": current_draft,
            "iteration": iteration
        })

        # Send loop status with score
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": round(score, 2),
            "threshold": QUALITY_THRESHOLD,
            "status": "scored"
        })

        # Check if we've met the threshold
        if score >= QUALITY_THRESHOLD:
            await ws_send({
                "type": "agent_text",
                "agent": "beta",
                "text": f"\n[Agent Beta — Score {score:.2f} exceeds threshold {QUALITY_THRESHOLD}. Motion approved.]\n",
                "thinking": False
            })
            break

        if iteration == MAX_ITERATIONS:
            await ws_send({
                "type": "agent_text",
                "agent": "alpha",
                "text": f"\n[Max iterations reached. Final score: {score:.2f}]\n",
                "thinking": False
            })

    # Save final motion
    import os
    os.makedirs("output", exist_ok=True)
    with open("output/motion_final.md", "w") as f:
        f.write(current_draft or "")

    return current_draft
