# Architecting the Autonomous Back-Office Litigation Engine: A Blueprint for Recursive Legal Intelligence

The evolution of artificial intelligence in the legal sector has historically been constrained by the limitations of Retrieval-Augmented Generation (RAG). Traditional RAG pipelines, which rely on chunking, embedding, and retrieving fragmented text snippets, inherently destroy the narrative arc, sequential logic, and structural integrity of complex legal documentation. For highly technical environments such as the AI Engineer World's Fair Hackathon 2026, relying on basic RAG applications or building superficial wrappers around standard large language models is actively discouraged and strategically unviable.

The central theme of the 2026 event-"Recursive Self-Improvement" and "AI building itself"-demands a fundamental architectural shift. The solution lies in deploying a multi-agent, recursively self-critiquing system powered by the newly generalized Gemini Interactions API and the Managed Agents infrastructure<sup>1</sup>. By leveraging the native capabilities of Gemini 3.5 Flash, the antigravity-preview-05-2026 agent, and the highly sophisticated Computer Use tool, it is possible to architect an "Autonomous Back-Office Litigation Engine" (ABLE). This system bypasses legacy API walled gardens, synthesizes massive evidentiary contexts natively without vector databases, and utilizes a recursive loop of drafting, adversarial critique, and revision within a persistent remote Linux sandbox<sup>4</sup>.

This comprehensive technical briefing provides an exhaustive architecture proposal for ABLE, designed explicitly to maximize the 40% technicality and 20% live demo judging criteria for the Best Usage of Gemini prize.

## The Fallacy of Retrieval-Augmented Generation in Complex Litigation

The traditional approach to building a legal AI assistant involves vectorizing court documents and retrieving them via semantic search. This method fails catastrophically in complex litigation, where the omission of a single buried clause, the misinterpretation of a chronological timeline, or the loss of contextual dependencies can fundamentally alter case outcomes. RAG forces a model to operate on a fractured mosaic of information, relying on similarity scores that often fail to grasp the nuanced, cross-referential nature of jurisprudential arguments.

The ABLE architecture discards standard RAG entirely in favor of exploiting the massive context windows available in the 2026 Gemini ecosystem. Gemini 3.5 Flash natively supports a one-million token input context window, which is sufficient to ingest entire case files, including hundreds of pages of deposition transcripts, evidentiary PDFs, and historical dockets<sup>7</sup>. Rather than splitting these documents into semantically isolated vectors, the architecture feeds the entire corpus directly into the model's working memory. This preserves the perfect narrative cohesion of the case, allowing the model to perform holistic reasoning over the entire evidentiary record. The economic and latency barriers that previously prevented this approach have been resolved by server-side implicit caching, a core feature of the newly released Interactions API<sup>2</sup>.

## Exploiting Gemini Superpowers: A Native Agentic Foundation

To construct an AI paralegal capable of autonomous operation, the architecture must transition away from stateless, single-turn text generation. The system requires persistence, digital agency, and multimodal fluency. This is achieved by combining three distinct "superpowers" of the Gemini 3.5 ecosystem: the Interactions API, the Computer Use tool, and the Live Translate API.

### The Interactions API and Stateful Persistence

As of June 2026, the Interactions API replaces the legacy generateContent endpoint as the primary, generally available interface for building with both standard models and autonomous agents<sup>2</sup>. The critical advantage of the Interactions API is server-side state management. When an interaction is initiated, the system creates an Interaction resource-a chronological sequence of execution steps including user inputs, model thoughts, and function calls-which acts as a complete session record<sup>2</sup>. By default, these interactions are stored (store=True) on Google's servers for 55 days on paid tiers, or one day on the free tier<sup>2</sup>.

Instead of a client-side application maintaining a massive array of conversation history and re-transmitting millions of tokens per request-which is computationally expensive, prone to network latency, and inefficient-the architecture simply references the previous_interaction_id<sup>2</sup>. The server utilizes this identifier to retrieve the entire conversation history automatically.

| **Feature**            | **Legacy generateContent API**                            | **Modern Interactions API**                                                             |
| ---------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **State Management**   | Client-side; full history array transmitted per request.  | Server-side; managed via previous_interaction_id<sup>2</sup>.                           |
| ---                    | ---                                                       | ---                                                                                     |
| **Context Caching**    | Explicit caching required; higher latency for multi-turn. | Implicit caching automatically utilized, reducing token costs<sup>2</sup>.              |
| ---                    | ---                                                       | ---                                                                                     |
| **Execution Model**    | Synchronous blocking calls.                               | Supports asynchronous execution via background=True<sup>3</sup>.                        |
| ---                    | ---                                                       | ---                                                                                     |
| **Tool Configuration** | Globally applied across the session.                      | Interaction-scoped; tools and system instructions are re-declared per turn<sup>2</sup>. |
| ---                    | ---                                                       | ---                                                                                     |

This architecture is uniquely suited for legal analysis. An entire case file can be loaded into the initial interaction. Because the state is managed server-side, implicit caching is maximized, resulting in near-instantaneous multi-turn reasoning across hundreds of pages of legal text<sup>2</sup>. Furthermore, while the conversation history is preserved, other configuration parameters such as tools, system_instruction, and generation_config are strictly interaction-scoped<sup>2</sup>. This allows developers to dynamically alter the agent's capabilities mid-conversation-for example, granting it access to a financial calculation tool in turn three, while revoking web search capabilities to force reliance on internal logic.

### Bridging the Legacy Database Gap via Computer Use

The legal technology sector is notoriously hindered by legacy databases, municipal court portals, and proprietary research platforms (such as PACER, LexisNexis, or Westlaw) that feature draconian API limits, paywalls, and outdated, non-machine-readable interfaces. The ABLE architecture overcomes this bottleneck by utilizing the computer_use tool natively built into Gemini 3.5 Flash<sup>5</sup>.

The Computer Use capability transitions the model from a passive text generator into an active digital operator. By defining the environment parameter as ENVIRONMENT_BROWSER, ENVIRONMENT_MOBILE, or ENVIRONMENT_DESKTOP, the model enters an Observe-Think-Act loop<sup>13</sup>. The system sends a task along with a screenshot of the current user interface. The model analyzes the visual layout, bypassing the need to parse raw HTML or query the Document Object Model (DOM), and returns a structured function_call containing precise instructions, such as pixel coordinates for mouse clicks, text strings for keyboard input, or scroll magnitudes<sup>5</sup>.

Because the model functions merely as the "brain" and the "eyes," the architecture requires a client-side execution environment to act as the "hands." In the ABLE implementation, this is achieved using Microsoft Playwright (playwright.sync_api)<sup>5</sup>. The Python backend intercepts the function_call, maps the normalized coordinates to the configured viewport dimensions (e.g., 1440x900 pixels), and executes the action natively on a Chromium instance<sup>5</sup>. Following execution, the backend captures a new screenshot and the updated URL, transmitting this ComputerState back to the Interactions API as a FunctionResponse to request the next step<sup>5</sup>.

This completely circumvents the need for specialized web scraping scripts or expensive API licenses. The agent visually navigates legacy court dockets, clicks through nested folders, and downloads relevant motions exactly as a human paralegal would.

Deploying agents into live web environments introduces significant security risks, notably indirect prompt injection, where malicious text embedded on a webpage instructs the agent to ignore its primary directives. To satisfy enterprise security standards, the ABLE implementation utilizes the enable_prompt_injection_detection parameter, which leverages targeted adversarial training to identify hostile environment instructions<sup>12</sup>. Furthermore, the system processes the safety_response payload appended to each function call. If the internal safety system flags an action as require_confirmation-such as clicking a final "Submit Filing" button or accepting terms of service-the client application is programmed to halt execution and require human-in-the-loop cryptographic approval before proceeding<sup>5</sup>.

### Multimodal Evidentiary Grounding and Live Translation

Litigation is inherently multimodal. Evidence frequently includes scanned, unsearchable contracts, photographs of accident scenes, and hours of audio recordings from depositions. The Interactions API accepts multimodal arrays naturally within the input parameter, allowing images, audio, and text to be interleaved seamlessly<sup>10</sup>. Instead of employing brittle, disjointed OCR pipelines or separate speech-to-text models, the ABLE architecture feeds raw .pdf, .jpg, and .wav files directly into the interaction.

Furthermore, global litigation frequently involves cross-lingual evidence. To process foreign-language depositions or intercept audio, the architecture integrates the gemini-3.5-live-translate-preview model via the Gemini Live API<sup>20</sup>. This model skips traditional turn-by-turn text relays, functioning instead as a continuous, stateful WebSocket connection that streams audio bidirectionally<sup>21</sup>.

The implementation opens a secure WebSocket (wss://generativelanguage.googleapis.com/ws/), configuring the translationConfig with the target language code (e.g., "en" for English)<sup>20</sup>. Raw 16-bit PCM audio sampled at 16kHz is transmitted in 100-millisecond chunks, and the model returns translated 24kHz audio alongside real-time transcripts generated via the inputAudioTranscription and outputAudioTranscription parameters<sup>20</sup>. This continuous stream processing allows the system to synthesize thousands of hours of foreign-language audio evidence into a unified English-language logical framework with near-zero latency, preserving the acoustic details, pacing, and intonation of the original speakers<sup>21</sup>.

## The Antigravity Infrastructure: Ephemeral Sandboxes as Shared Legal Workspaces

The central requirement of the hackathon-"Recursive Intelligence" and "AI building itself"-cannot be achieved reliably on a local machine due to dependency conflicts, security risks associated with autonomous code execution, and resource constraints. This requirement is fulfilled through the programmatic orchestration of Managed Agents via Google's Antigravity infrastructure<sup>1</sup>.

The Managed Agents API abstracts away the vast complexity of scaffolding, containerization, and orchestration required to run code safely. A single API call to the antigravity-preview-05-2026 base agent provisions an isolated, persistent Linux container hosted by Google. Within this environment, the agent can reason, install dependencies (such as pandas or numpy for financial damage calculations), write files, and execute local bash and Python scripts<sup>1</sup>.

### Collaborative State via the Persistent Environment

The foundation of the recursive loop is the persistent runtime environment. When the first API call to the Antigravity agent is made with environment="remote", or by explicitly passing a configuration block, the API returns a unique environment_id<sup>25</sup>. This identifier maps to a specific, stateful Linux container. The environment features a standard time-to-live (TTL) of seven days, which is automatically reset upon each subsequent interaction, ensuring that long-running legal projects remain intact<sup>24</sup>.

Crucially, multiple distinct custom agents can share this exact same environment by passing the returned environment_id in their respective API calls<sup>24</sup>. This shared sandbox acts as the central nervous system for the multi-agent workflow. If a "Drafting Agent" generates a legal brief and saves it to the local filesystem at /workspace/draft_v1.md, a separate "Critique Agent" can be spawned into the identical environment_id. The Critique Agent can immediately utilize the sandbox's built-in file system tools to read the draft, execute a validation script against it, or overwrite it with revisions<sup>4</sup>. This shared state eliminates the need to pass massive text strings back and forth over the network; the agents communicate entirely through the remote Linux filesystem.

### Declarative Agent Personas and Progressive Disclosure

Instead of relying on fragile, massive system prompts injected client-side, the ABLE architecture defines autonomous agents declaratively using standard markdown files loaded directly into the persistent environment<sup>6</sup>. The Antigravity harness automatically discovers and loads configurations from a .agents directory placed within the sandbox<sup>28</sup>. This approach mirrors infrastructure-as-code principles, transforming prompt engineering into version-controlled software development.

The overarching persona of the agent is defined in .agents/AGENTS.md. This file contains long-form instructions, ethical constraints, and strategic objectives, essentially programming the agent to operate as a "Senior Appellate Litigator" rather than a helpful generic assistant<sup>28</sup>.

However, injecting all possible legal knowledge into the context window simultaneously degrades reasoning performance. Therefore, the system utilizes "Skills"-modular packages of domain expertise stored in .agents/skills/&lt;skill-name&gt;/SKILL.md<sup>28</sup>.

| **Component**                   | **Architecture Role**  | **Execution Mechanism**                                                                                                                                             |
| ------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AGENTS.md**                   | Global Persona         | Automatically loaded on startup; dictates primary behavior and tone<sup>28</sup>.                                                                                   |
| ---                             | ---                    | ---                                                                                                                                                                 |
| **Skill Definition (SKILL.md)** | Capability Extension   | Contains YAML frontmatter with a name and highly specific description<sup>31</sup>.                                                                                 |
| ---                             | ---                    | ---                                                                                                                                                                 |
| **Skill Activation**            | Progressive Disclosure | The agent reads only the metadata initially. It injects the full SKILL.md body into its context only if the task semantically matches the description<sup>31</sup>. |
| ---                             | ---                    | ---                                                                                                                                                                 |
| **Helper Scripts (scripts/)**   | Complex Execution      | Python or Bash scripts bundled with the skill, executed by the agent as black boxes to perform math or complex logic without hallucination<sup>31</sup>.            |
| ---                             | ---                    | ---                                                                                                                                                                 |

By implementing a skill registry, the ABLE architecture scales infinitely. A skill for analyzing jurisdictional statutes or a skill containing Python scripts for calculating compound interest on civil damages remains dormant until the specific litigation context triggers its activation<sup>24</sup>.

### Context Compaction and Long-Horizon Execution

As agents engage in continuous drafting, execution, and iteration, the context window fills rapidly with thought traces, tool execution logs, and file outputs. To support infinite-horizon execution, the Antigravity agent implements automatic context compaction. Triggered automatically when the session context reaches approximately 135,000 tokens, this background process distills the interaction history, preserving the core task objectives and critical state variables while shedding redundant observational data<sup>4</sup>. This ensures the recursive loop never crashes due to token exhaustion, a frequent failure point in naive agentic implementations.

## Recursive Architecture: Implementing the Multi-Agent Adversarial Loop

The thematic mandate of the hackathon-"Recursive Intelligence" and "AI building itself"-is achieved through a precise, programmatic orchestration of Managed Agents. The architecture does not rely on a single agent attempting to perform all tasks simultaneously, which predictably leads to cognitive overload and hallucination<sup>33</sup>. Instead, it defines a rigid, adversarial pipeline where specialized personas critique and overwrite each other's work within the shared Linux sandbox.

### Phase I: Asynchronous Precedent Discovery

The recursive cycle begins with data acquisition. Rather than relying on the general-purpose Antigravity agent for deep research, the system invokes the specialized deep-research-preview-04-2026 agent via the Interactions API<sup>11</sup>. Deep Research is designed for maximum comprehensiveness, navigating the web, reading extensive documentation, and synthesizing facts over a period of several minutes<sup>11</sup>.

Because synchronous client requests will inevitably time out during this process, the interaction is initiated with the background=True parameter<sup>3</sup>. The Python backend enters a polling loop, periodically checking the status of the interaction_id. Upon completion, the agent outputs a highly structured, heavily cited factual matrix, which serves as the foundational ground truth for the litigation<sup>11</sup>.

### Phase II: Initial Drafting via Agent Alpha

With the research matrix secured, the system creates a custom managed agent (Agent Alpha) using the client.agents.create() endpoint, establishing the antigravity-preview-05-2026 model as the base_agent<sup>6</sup>. The system mounts the Deep Research matrix, raw evidentiary documents, and the .agents configuration directory into the base_environment using inline and Google Cloud Storage sources<sup>6</sup>.

Agent Alpha is instructed via its specific interaction prompt to synthesize the research matrix and draft a primary motion for summary judgment, saving the output directly to the remote Linux filesystem as motion_draft.md.

### Phase III: Adversarial Critique via Agent Beta

Once Agent Alpha completes its execution, the Python orchestrator initializes a second agent profile (Agent Beta), designed to act as an adversarial entity-representing opposing counsel or a meticulous judicial clerk. Crucially, the orchestrator passes the environment_id generated by Agent Alpha into Agent Beta's initialization request<sup>25</sup>.

Agent Beta spawns inside the identical container. It is instructed to read motion_draft.md using the built-in file system tools<sup>4</sup>. Agent Beta is programmed exclusively to destroy the argument. It searches for logical fallacies, utilizes the Google Search tool to verify the validity of cited precedents, and executes Python scripts to recalculate any financial claims made in the document<sup>4</sup>. After identifying all weaknesses, it compiles a rigorous critique and writes it to the shared filesystem as adversarial_feedback.md.

### Phase IV: Redrafting and the Recursive Cycle

The cycle loops back to Agent Alpha. To maintain its conversational memory and context regarding why it wrote the original draft, the orchestrator invokes Agent Alpha using its previous_interaction_id<sup>2</sup>. The prompt instructs Alpha to read adversarial_feedback.md, acknowledge the critical flaws identified by Beta, and overwrite motion_draft.md with a strategically superior version.

This loop-Draft, Critique, Redraft-continues autonomously. It represents a synthetic law firm operating at machine speed. The process only terminates when Agent Beta scores the document above a strict predefined legal standard, or when a maximum iteration threshold is reached, at which point the final document is pulled from the sandbox to the local user.

## Bleeding-Edge Tech Stack: Prioritizing Backend Reasoning

To strictly adhere to the hackathon guidelines-which ban "dashboard-first" projects and emphasize technicality-the ABLE tech stack is deliberately lean, decentralized, and entirely backend-focused. The architecture avoids monolithic web frameworks like React or Next.js, opting instead for a Terminal-first execution paradigm that highlights the raw asynchronous power of the Gemini ecosystem.

The system is constructed on Python 3.12, matching the runtime of the remote Antigravity sandbox to ensure total parity when developing local helper scripts<sup>24</sup>. The google-genai library (version 2.8.0 or higher) serves as the exclusive interface to the Gemini API, managing all interactions, agent creation, and file uploads<sup>2</sup>.

For the Computer Use execution layer, Microsoft Playwright is deployed in a headless configuration for background tasks, and a visible configuration during demonstrations to prove physical UI automation<sup>5</sup>. Network security is tightly controlled; because the agents operate in live environments, egress proxy rules are applied via the Agents API to restrict the sandbox's network access strictly to whitelisted domains, ensuring compliance with enterprise credential hygiene protocols<sup>29</sup>.

To manage the long-running recursive loops without blocking the main application thread, the architecture heavily relies on Server-Sent Events (SSE). The Interactions API is called with stream=True, and the local terminal handler parses InteractionSseEvent chunks<sup>19</sup>. This provides real-time observability into the agent's internal logic, streaming step.delta events for text generation, thought events detailing the model's chain-of-thought reasoning, and function_call events showing precisely when tools are invoked<sup>9</sup>. This transforms a black-box execution into an observable, debuggable process<sup>42</sup>.

## Hackathon Value Proposition and Demo Choreography

Winning the Best Usage of Gemini prize requires aligning the technical architecture perfectly with the specific judging criteria of the AI Engineer World's Fair. The criteria are weighted heavily toward technical complexity (40%) and the impact of the live demo (20%). A standard chatbot interface, no matter how intelligent the underlying model, will fail to capture the judges' attention. The presentation must reframe legal technology from "document search" to "autonomous operations."

The core value proposition is that ABLE operates as a highly skilled, asynchronous legal worker. Modern law firms are bottlenecked by the sheer volume of manual document retrieval across disparate legacy systems and the grueling iterative process of preliminary drafting. By combining the Computer Use tool with the Antigravity Managed Agents infrastructure, ABLE demonstrates that artificial intelligence can now physically operate the software tools built for humans, conduct multi-hour research tasks in the background, and output court-ready documents through an adversarial, self-improving loop without human intervention.

To maximize the 20% live demo score, the presentation must be visually arresting and technically transparent. Because background processes and server-side API calls are inherently invisible, the choreography of the demo must surface the agentic loop dynamically.

**Minute 0:00 - 0:45 (The Act of Autonomy):** The demonstration begins in a raw terminal, immediately establishing the project's technical rigor. A single Command Line Interface (CLI) command is executed: able-cli ingest-docket --case "Smith v. State". Instantly, a visible Playwright Chromium window spawns on screen. The judges watch as the Gemini 3.5 Flash computer_use model physically moves the cursor, types login credentials into a mock legacy county court portal, navigates through complex, deeply nested DOM structures, and downloads a target docket of evidentiary PDFs<sup>5</sup>. This sequence definitively proves the integration of the Computer Use tool and visually validates the circumvention of traditional API limitations.

**Minute 0:45 - 2:00 (The Recursive Visualization):** The visual focus shifts back to the terminal, which splits into two vertical panes. On the left pane, an SSE stream outputs the real-time thought logs and step.delta text generation of Agent Alpha as it drafts the initial motion within the remote Linux sandbox<sup>9</sup>. On the right pane, the terminal outputs the adversarial reasoning of Agent Beta. The judges witness a high-speed, machine-to-machine exchange: Alpha drafts a paragraph claiming specific financial damages; Beta executes a Python script within the shared sandbox to verify the calculation<sup>4</sup>, identifies a mathematical discrepancy, and outputs a harsh rejection to feedback.md; Alpha instantly ingests the critique and rewrites the paragraph. This visceral ping-pong match physically visualizes the "Recursive Intelligence" theme.

**Minute 2:00 - 2:30 (The Reveal):** The system finalizes the loop. A command is executed to pull the final, optimized PDF from the remote Google-hosted sandbox to the local machine. The document is opened on screen, revealing a perfectly formatted, rigorously argued legal motion that survived multiple rounds of internal adversarial critique.

**Minute 2:30 - 3:00 (The Architecture Breakdown):** A rapid-fire architectural diagram is displayed, explicitly highlighting the total absence of vector databases or chunking mechanisms. The presenter emphasizes the lean reliance on the Interactions API's server-side state (previous_interaction_id), the collaborative capabilities of the shared persistent environment_id, and the declarative, infrastructure-as-code nature of the .agents/AGENTS.md file structure<sup>2</sup>.

The pitch concludes with a definitive statement: "We did not build a legal search engine. By combining Gemini 3.5 Flash's massive native context, physical computer use, and recursive agentic sandboxes, we built a synthetic law firm."

## Conclusion

The "Autonomous Back-Office Litigation Engine" represents a definitive paradigm shift away from traditional, brittle Retrieval-Augmented Generation architectures, moving instead toward dynamic, stateful, and recursive agentic workflows. By effectively exploiting Gemini 3.5's massive context window via the stateful Interactions API, utilizing the Computer Use tool to physically navigate and extract data from restrictive legacy databases, and orchestrating a self-critiquing loop within a persistent, shared remote Antigravity sandbox, this architecture directly fulfills the hackathon's mandate of "Recursive Intelligence" and "AI building itself."

For the AI Engineer World's Fair Hackathon 2026, this proposal ensures maximum technical scoring by utilizing the absolute bleeding-edge features of the Gemini ecosystem in unconventional, highly advanced configurations. Furthermore, by deliberately avoiding a UI-heavy, dashboard-first approach in favor of a raw, observable, streaming terminal interface, the project guarantees a visceral and compelling live demonstration of true artificial autonomous operation, positioning it as a frontrunner for the Best Usage of Gemini prize.

#### Works cited

- Managed Agents in Gemini API - Google AI Studio, <https://aistudio.google.com/managed-agents>
- Interactions API | Gemini API - Google AI for Developers, <https://ai.google.dev/gemini-api/docs/interactions-overview>
- Interactions API: our primary interface for Gemini models and agents - Google Blog, <https://blog.google/innovation-and-ai/technology/developers-tools/interactions-api-general-availability/>
- Antigravity Agent | Gemini API - Google AI for Developers, <https://ai.google.dev/gemini-api/docs/antigravity-agent>
- Computer Use | Gemini API - Google AI for Developers, <https://ai.google.dev/gemini-api/docs/computer-use>
- Introducing Managed Agents in the Gemini API - Google Blog, <https://blog.google/innovation-and-ai/technology/developers-tools/managed-agents-gemini-api/>
- Antigravity preview | Gemini API | Google AI for Developers, <https://ai.google.dev/gemini-api/docs/models/antigravity-preview-05-2026>
- Gemini Interactions API - Google AI for Developers, <https://ai.google.dev/api/interactions-api>
- gemini-interactions-api | Agent Skills Library - Awesome MCP Servers, <https://mcpservers.org/agent-skills/google-gemini/gemini-skills/gemini-interactions-api>
- Gemini Interactions API Quick Start - Philschmid, <https://www.philschmid.de/interactions-api-quickstart>
- How to use Deep Research with the Gemini API - Google AI Studio, <https://aistudio.google.com/learn/deep-research-developer-guide>
- Introducing computer use in Gemini 3.5 Flash - Google Blog, <https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-computer-use-gemini-3-5-flash/>
- Mastering Gemini Computer Use : A Comprehensive Hands-on Guide - Medium, <https://medium.com/google-cloud/mastering-gemini-computer-use-a-comprehensive-hands-on-guide-ab8ec7db3aab>
- Gemini Computer Use Tutorial: Control a Browser with Gemini 3.5 Flash, <https://knightli.com/en/2026/06/25/gemini-computer-use-guide/>
- Computer Use - generateContent API | Google AI for Developers, <https://ai.google.dev/gemini-api/docs/generate-content/computer-use>
- Computer Use model and tool | Gemini Enterprise Agent Platform, <https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/computer-use>
- Computer Use in Gemini 3.5 Flash: A Hands-On Guide - QWE AI Academy, <https://www.qwe.edu.pl/tutorial/gemini-3-5-flash-computer-use-tutorial/>
- Gemini Computer Use & Playwright - Luka Fontanilla - Medium, <https://lukafontanilla.medium.com/gemini-computer-use-playwright-dc1c41418dbe>
- Text generation - Interactions API - Google AI for Developers, <https://ai.google.dev/gemini-api/docs/text-generation>
- Live translation with Gemini Live API - Google AI for Developers, <https://ai.google.dev/gemini-api/docs/live-api/live-translate>
- What is Gemini 3.5 Live Translate? A plain-English guide | eesel AI, <https://www.eesel.ai/blog/what-is-gemini-3-5-live-translate>
- gemini-live-api-dev | Agent Skills Library - Awesome MCP Servers, <https://mcpservers.org/agent-skills/google-gemini/gemini-skills/gemini-live-api-dev>
- Gemini Live API Examples - GitHub, <https://github.com/google-gemini/gemini-live-api-examples>
- Managed Agents API on Agent Platform sandbox environment, <https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/managed-agents/sandbox-environment>
- Gemini Managed Agents: Developer Guide - Philschmid, <https://www.philschmid.de/gemini-managed-agents-developer-guide>
- cookbook/quickstarts/Get_started_managed_agents.ipynb at main · google-gemini ... - GitHub, <https://github.com/google-gemini/cookbook/blob/main/quickstarts/Get_started_managed_agents.ipynb>
- Interact with agents | Gemini Enterprise Agent Platform - Google Cloud Documentation, <https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/managed-agents/interact-with-agents>
- Building Managed Agents | Gemini API | Google AI for Developers, <https://ai.google.dev/gemini-api/docs/custom-agents>
- Building Managed Agents with the Gemini API (2026) - Eigent AI, <https://www.eigent.ai/blog/building-managed-agents-gemini-api>
- Agents in AI Studio Playground | Gemini API - Google AI for Developers, <https://ai.google.dev/gemini-api/docs/aistudio-agents>
- Agent Skills - Google Antigravity Documentation, <https://antigravity.google/docs/skills>
- Authoring Google Antigravity Skills - Codelabs, <https://codelabs.developers.google.com/getting-started-with-antigravity-skills>
- Build Autonomous Developer Pipelines using agents.md and skills.md in Antigravity, <https://codelabs.developers.google.com/autonomous-ai-developer-pipelines-antigravity>
- gemini-samples/examples/interactions-deep-research-getting-started.ipynb at main - GitHub, <https://github.com/philschmid/gemini-samples/blob/main/examples/interactions-deep-research-getting-started.ipynb>
- Create and manage agents | Gemini Enterprise Agent Platform | Google Cloud Documentation, <https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/managed-agents/create-manage>
- Antigravity Managed Agents Tutorial: Ship Production AI Agents | by Romin Irani | Google Cloud - Community | Jun, 2026 | Medium, <https://medium.com/google-cloud/antigravity-managed-agents-tutorial-ship-production-ai-agents-b5917844932b>
- generative-ai/agents/managed-agents/intro_managed_agents_python.ipynb at main - GitHub, <https://github.com/GoogleCloudPlatform/generative-ai/blob/main/agents/managed-agents/intro_managed_agents_python.ipynb>
- Managed Agents API on Agent Platform overview - Google Cloud Documentation, <https://docs.cloud.google.com/gemini-enterprise-agent-platform/build/managed-agents>
- Interactions API | Gemini Enterprise Agent Platform - Google Cloud Documentation, <https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/models/interactions-api>
- Getting started with the Gemini Interactions API - Philschmid, <https://www.philschmid.de/interactions-api-developer-guide>
- gemini-interactions-api | Agent Skills Library - Awesome MCP Servers, <https://mcpservers.org/agent-skills/google-gemini/gemini-interactions-api>
- Building with Antigravity SDK Managed AI Agents | by Jaco Kotzee | Jun, 2026 | Medium, <https://medium.com/@jakwakwa/building-with-antigravity-sdk-managed-ai-agents-c82f93733598>