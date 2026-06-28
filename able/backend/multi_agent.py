"""
Multi-agent adversarial loop — ABLE v2.
Alpha drafts, Beta critiques. Accepts user_guidance, research_findings, feedback_queue.
"""
import asyncio
import re
from gemini_client import create_agent_interaction, extract_text_from_interaction


def clean_motion_text(text: str) -> str:
    """
    Remove California 28-line paper format artifacts from LLM output.
    Handles lines like '1  text', '12  text', blank numbered lines,
    and the ) caption column divider format.
    """
    lines = text.splitlines()
    cleaned = []
    for line in lines:
        # Strip leading line numbers: "1  text" -> "text", "12  text" -> "text"
        line = re.sub(r'^\s*\d{1,2}\s{1,2}', '', line)
        # Remove lines that are just a number or whitespace after stripping
        if re.fullmatch(r'\s*\d{0,2}\s*', line):
            cleaned.append('')
            continue
        # Collapse the caption ) column: "JANE SMITH,     )  Case No. 2024"
        # -> keep only the left-side content (before the first ) block)
        if re.search(r'\s{3,}\)\s', line):
            left = re.split(r'\s{3,}\)\s', line)[0].strip()
            right = re.split(r'\s{3,}\)\s', line)[-1].strip()
            # Only keep non-empty meaningful parts
            if left and not re.fullmatch(r'[\s_]+', left):
                cleaned.append(left)
            if right and not re.fullmatch(r'[\s_\[\]]+', right):
                cleaned.append(right)
            continue
        # Remove pure underscore divider lines
        if re.fullmatch(r'[\s_]+', line):
            cleaned.append('')
            continue
        cleaned.append(line)

    # Collapse 3+ consecutive blank lines into 2
    result = re.sub(r'\n{3,}', '\n\n', '\n'.join(cleaned))
    return result.strip()

MAX_ITERATIONS = 3
QUALITY_THRESHOLD = 0.85

ALPHA_SYSTEM = """You are Agent Alpha, a senior appellate litigator drafting a motion.

OUTPUT FORMAT — MANDATORY:
- Use ONLY plain markdown: ## headings, **bold**, *italic*, bullet lists, paragraphs.
- Do NOT number lines. Do NOT use "1  text", "2  text" line-number prefixes.
- Do NOT use the California 28-line paper format under any circumstances.
- Do NOT use column-aligned text or the ) separator for the case caption.
- Do NOT use tab characters or fixed-width spacing for alignment.
- Do NOT output a Table of Contents.

REQUIRED DOCUMENT STRUCTURE — follow this exact markdown layout:

## [Firm Name] | [Attorney Name] (SBN XXXXXX)
[Address, Phone, Email]
**Attorneys for Plaintiff [NAME]**

---

# SUPERIOR COURT OF THE STATE OF CALIFORNIA
## For the County of [COUNTY]

**[PLAINTIFF NAME]**, Plaintiff v. **[DEFENDANT NAME]**, Defendant.

**Case No.:** [NUMBER] | **Motion:** [MOTION TYPE] | **Date:** [DATE] | **Dept:** [DEPT]

---

## I. Introduction

[2-3 paragraph introduction...]

## II. Statement of Undisputed Material Facts

[Numbered facts as a markdown ordered list...]

## III. Legal Standard

[...]

## IV. Argument

### A. [First Argument Heading]

[...]

## V. Conclusion

[...]

---
*[Firm Name]* | By: **[Attorney Signature]** | Attorneys for Plaintiff
"""

BETA_SYSTEM = """You are Agent Beta, an aggressive opposing counsel and former federal clerk.
Your ONLY job is to destroy Agent Alpha's legal argument.
Find every flaw: logical fallacies, missing case citations, weak fact patterns, procedural errors, unsupported conclusions.
Also provide a quality score from 0.0 to 1.0 where:
- 0.0–0.5: Fatal flaws, argument will be dismissed
- 0.5–0.75: Significant weaknesses, needs major revision
- 0.75–0.85: Minor weaknesses, needs targeted revision
- 0.85–1.0: Argument is sound, minor polish only

Format your response EXACTLY as:
SCORE: [0.0-1.0]
CRITIQUE:
[Your detailed critique]"""


def parse_beta_score(critique_text: str) -> float:
    match = re.search(r'SCORE:\s*([0-9.]+)', critique_text)
    if match:
        try:
            return min(1.0, max(0.0, float(match.group(1))))
        except ValueError:
            pass
    return 0.5


def build_research_context(research_findings: dict) -> str:
    if not research_findings:
        return ""
    lines = ["RESEARCH FINDINGS FROM COMPUTER USE AGENTS:", ""]
    labels = {
        "cu1": "Court Portal (Case Facts & Docket)",
        "cu2": "Legal Precedent Research",
        "cu3": "Opposing Counsel Intelligence",
        "cu4": "Evidence Analysis",
    }
    for aid, finding in research_findings.items():
        label = labels.get(aid, aid)
        lines.append(f"[{label}]")
        lines.append(finding)
        lines.append("")
    return "\n".join(lines)


async def run_multi_agent_loop(
    case_file: str,
    ws_send,
    user_guidance: str = "",
    research_findings: dict = None,
    feedback_queue: asyncio.Queue = None,
) -> str:
    """Full adversarial multi-agent loop with research context and feedback gates."""
    research_context = build_research_context(research_findings) if research_findings else ""

    alpha_interaction_id = None
    current_draft = None
    previous_draft = None
    current_critique = None
    score = 0.0

    for iteration in range(1, MAX_ITERATIONS + 1):
        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": None,
            "threshold": QUALITY_THRESHOLD,
            "status": "drafting"
        })

        # ── Agent Alpha: Draft or Redraft ─────────────────────────────────
        if iteration == 1:
            alpha_prompt = f"""Draft a motion for summary judgment for the following case.

CASE FILE:
{case_file}

{research_context}

{f"ATTORNEY GUIDANCE: {user_guidance}" if user_guidance else ""}

Draft the complete motion now. Use proper legal citations and formatting."""
        else:
            # Gate 2: non-blocking feedback prompt (20s timeout)
            if feedback_queue is not None:
                await ws_send({
                    "type": "feedback_prompt",
                    "gate": 2,
                    "prompt": f"Score {score:.2f} — below threshold. Add revision guidance (or wait 20s to skip):",
                    "placeholder": "e.g. Strengthen pretext argument, cite Morgan v. Regents, add more facts about 21-day gap...",
                    "timeout": 20,
                })
                try:
                    feedback = await asyncio.wait_for(feedback_queue.get(), timeout=20.0)
                    extra_guidance = feedback.get("text", "")
                    if extra_guidance:
                        user_guidance = (user_guidance + "\n" + extra_guidance).strip()
                except asyncio.TimeoutError:
                    pass

            alpha_prompt = f"""Revise your motion based on opposing counsel's critique below.
Address every point raised. Strengthen every weakness identified.
{f"ADDITIONAL ATTORNEY GUIDANCE: {user_guidance}" if user_guidance else ""}

OPPOSING COUNSEL'S CRITIQUE:
{current_critique}

Provide the complete revised motion."""

        await ws_send({
            "type": "agent_text",
            "agent": "alpha",
            "text": f"\n[Agent Alpha — Iteration {iteration}: {'Drafting' if iteration == 1 else 'Redrafting'}]\n",
            "thinking": False,
        })

        alpha_interaction = await asyncio.to_thread(
            create_agent_interaction,
            ALPHA_SYSTEM,
            alpha_prompt,
            alpha_interaction_id,
        )
        alpha_interaction_id = alpha_interaction.id
        previous_draft = current_draft
        current_draft = clean_motion_text(extract_text_from_interaction(alpha_interaction))

        # Stream Alpha's output in chunks
        words = current_draft.split()
        chunk_size = 20
        for i in range(0, len(words), chunk_size):
            chunk = " ".join(words[i:i + chunk_size]) + " "
            await ws_send({
                "type": "agent_text",
                "agent": "alpha",
                "text": chunk,
                "thinking": False,
            })

        # ── Agent Beta: Critique ──────────────────────────────────────────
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
            "thinking": False,
        })

        beta_interaction = await asyncio.to_thread(
            create_agent_interaction,
            BETA_SYSTEM,
            f"Critique this motion:\n\n{current_draft}",
        )
        current_critique = extract_text_from_interaction(beta_interaction)
        score = parse_beta_score(current_critique)

        await ws_send({
            "type": "thought",
            "agent": "beta",
            "text": current_critique,
        })

        await ws_send({
            "type": "diff_update",
            "old_text": previous_draft or "",
            "new_text": current_draft,
            "iteration": iteration,
        })

        await ws_send({
            "type": "loop_status",
            "iteration": iteration,
            "score": round(score, 2),
            "threshold": QUALITY_THRESHOLD,
            "status": "scored",
        })

        if score >= QUALITY_THRESHOLD:
            await ws_send({
                "type": "agent_text",
                "agent": "beta",
                "text": f"\n[Agent Beta — Score {score:.2f} exceeds threshold {QUALITY_THRESHOLD}. Motion approved.]\n",
                "thinking": False,
            })
            break

        if iteration == MAX_ITERATIONS:
            await ws_send({
                "type": "agent_text",
                "agent": "alpha",
                "text": f"\n[Max iterations reached. Final score: {score:.2f}]\n",
                "thinking": False,
            })

    # Save final motion
    import os
    os.makedirs("output", exist_ok=True)
    with open("output/motion_final.md", "w", encoding="utf-8") as f:
        f.write(current_draft or "")

    return current_draft
