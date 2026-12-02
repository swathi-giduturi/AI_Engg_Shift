# Resource brief: 16.3 Mock interviews, one question at a time

Outcome: pass a mock round for each of the four target roles in `MASTER.md`, answering from your own project decisions and scoring yourself against the rubric. Prerequisites: 16.1, 16.2. JD: R9. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. Quotes marked as quotes were returned inside quotation marks by the tool. The topic is mostly reasoning, so facts below are the technical claims a learner must be able to state and defend in an interview. Local workspace files read: `MASTER.md`, `curriculum/JD.md`, `curriculum/TOPICS.md`, `INTERVIEW_NOTES.md`. The 16.1 and 16.2 lesson folders do not exist yet, so they were not read.

## 1. Key facts

Format and roles (workspace facts, not web facts)

1. `MASTER.md` names the four target roles: Agentic AI Engineer, GenAI Engineer, Agentic Automation Architect, AI Engineering Lead. Source: `/Users/coschool/Documents/Agentic_AI_engg/MASTER.md` (local file).
2. `MASTER.md` says interview preparation must include Python coding, system design, MCP development, multi-agent orchestration, RAG, context engineering, evaluation, security and production debugging. Source: `MASTER.md` (local file).
3. `MASTER.md` says to conduct mock interviews one question at a time, challenge weak answers, and evaluate the learner's ability to explain actual implementation decisions. Source: `MASTER.md` (local file).
4. `INTERVIEW_NOTES.md` has the columns Date, Topic, Question, Answer quality (Weak / OK / Strong), What to improve. This is where mock answers and feedback are recorded. Source: `/Users/coschool/Documents/Agentic_AI_engg/INTERVIEW_NOTES.md` (local file).
5. JD line R9 reads "Document patterns and mentor engineers on effective agentic development practices". Source: `curriculum/JD.md` (local file).

MCP

6. MCP has three participants. MCP Host: the AI application that coordinates one or more MCP clients. MCP Client: a component that keeps a connection to one MCP server and gets context for the host. MCP Server: a program that provides context to clients. The host creates one client per server. https://modelcontextprotocol.io/docs/learn/architecture
7. MCP has two layers. The data layer is the JSON-RPC 2.0 protocol (discovery, tools, resources, prompts, notifications). The transport layer carries messages. https://modelcontextprotocol.io/docs/learn/architecture
8. Two transports. Stdio: standard input/output between local processes, no network overhead. Streamable HTTP: HTTP POST client to server with optional Server-Sent Events; supports bearer tokens, API keys and custom headers; MCP recommends OAuth for tokens. https://modelcontextprotocol.io/docs/learn/architecture
9. Three server primitives. Tools: executable functions the AI can invoke. Resources: data sources that give context. Prompts: reusable interaction templates. Methods: `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/get`. https://modelcontextprotocol.io/docs/learn/architecture
10. A tool in `tools/list` has `name`, `title`, `description` and `inputSchema` (JSON Schema). The page advises a clear name such as `calculator_arithmetic` rather than `calculate`. https://modelcontextprotocol.io/docs/learn/architecture
11. The page shows protocol version `2026-07-28`. In that version MCP is stateless: every request carries the protocol version and capabilities in `_meta`, and `server/discover` lets a client learn a server's versions and capabilities (calling it is optional). It also states roots, sampling and protocol logging are deprecated as of `2026-07-28`. Older versions worked differently, so name the version when you answer. https://modelcontextprotocol.io/docs/learn/architecture
12. MCP security attacks named on the security best-practices page: Confused Deputy (a proxy with a static client ID, dynamic client registration and a consent cookie lets an attacker skip consent; fix is per-client consent), Token Passthrough (server accepts tokens not issued to it; "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server"), SSRF (a malicious server makes the client fetch internal URLs such as `http://169.254.169.254/`), Session Hijacking (stolen or guessed session ID; "MCP Servers MUST NOT use sessions for authentication"), Local MCP Server Compromise (malicious startup commands; show the exact command and get consent), Scope Minimization (start with minimal scopes, avoid wildcard scopes such as `*`). https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices (the URL returned content that links to the 2025-11-25 spec, so it may be the later text)

Agent architecture and multi-agent

13. Workflows are systems where LLMs and tools are orchestrated through predefined code paths. Agents are systems where LLMs dynamically direct their own processes and tool usage. https://www.anthropic.com/engineering/building-effective-agents
14. Workflow patterns: prompt chaining (fixed sequence of calls), routing (classify then send to a specialist), parallelization (sectioning or voting), orchestrator-workers (central LLM delegates and combines), evaluator-optimizer (generate then give feedback in a loop). The autonomous agent is an LLM using tools in a loop with stopping conditions. https://www.anthropic.com/engineering/building-effective-agents
15. Advice: "find the simplest solution possible, and only increasing complexity when needed". Agents trade latency and cost for performance and their autonomy can compound errors. Frameworks can obscure prompts and responses and make debugging harder. https://www.anthropic.com/engineering/building-effective-agents
16. Anthropic's multi-agent research system used an orchestrator-worker design. Agents use about 4x the tokens of chat and multi-agent systems about 15x. Poor fit: tasks where all agents need shared context, many dependencies between agents, most coding tasks, and low-value tasks. https://www.anthropic.com/engineering/multi-agent-research-system
17. Multi-agent production lessons from the same article: errors compound in long-running stateful agents, so resume from checkpoints instead of restarting; debug with full production tracing; use rainbow deployments to shift traffic gradually; give subagents a clear objective, output format, tool guidance and task boundaries because vague instructions led to duplicated work. https://www.anthropic.com/engineering/multi-agent-research-system

Context engineering and RAG

18. Context engineering is "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference". Context rot: recall from the context declines as the window grows. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
19. Three long-horizon techniques. Compaction: summarise a conversation near the limit and start a new window with the summary. Structured note-taking: the agent writes notes outside the window and reads them back. Sub-agent architectures: sub-agents work in clean windows and return condensed summaries. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
20. Just-in-time retrieval: keep lightweight identifiers (file paths, stored queries, links) and load data at runtime with tools, instead of preloading everything. A common failure is a bloated tool set with ambiguous choices. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
21. Contextual Retrieval prepends chunk-specific context to each chunk before embedding (Contextual Embeddings) and before building the BM25 index (Contextual BM25). Failed-retrieval reductions (1 minus recall@20): 35% embeddings alone, 49% with BM25, 67% with reranking, in Anthropic's own test. Reranking: retrieve top 150, rerank, pass top 20. If the knowledge base is "smaller than 200,000 tokens" you can put it all in the prompt instead of using RAG. https://www.anthropic.com/news/contextual-retrieval

Evaluation

22. Eval vocabulary: task (one test), trial (one attempt), grader (scoring logic), transcript (full record of a trial), outcome (final environment state), evaluation harness (runs evals end to end). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
23. Grader types: code-based (fast, cheap, objective, but brittle), model-based (flexible, but non-deterministic and needs calibration against humans), human (gold standard, but slow and costly). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
24. pass@k is the chance of at least one success in k tries (rises with k). pass^k is the chance all k succeed (falls with k). Example from the page: 75% per-trial success gives about 42% for three of three. Capability evals start with low pass rates; regression evals sit near 100%. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
25. Start with "20-50 simple tasks drawn from real failures". Grade the outcome, not a rigid sequence of steps. Calibrate LLM judges against human experts. Read the transcripts. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
26. LLM-grading tips: use a different model to grade than the one that produced the output; constrain the output format (for example "Output only 'yes' or 'no'"); define the scale endpoints; validate the grader's output. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (read only the first 100,000 of 151,306 characters)
27. The multi-agent article's evaluation advice: start with about 20 real queries; use an LLM judge with a rubric (factual accuracy, citation accuracy, completeness, source quality, tool efficiency); judge outcome not exact path; keep human testing for edge cases. https://www.anthropic.com/engineering/multi-agent-research-system

Security

28. OWASP Top 10 for LLM Applications, 2025 edition: LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure, LLM03 Supply Chain, LLM04 Data and Model Poisoning, LLM05 Improper Output Handling, LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector and Embedding Weaknesses, LLM09 Misinformation, LLM10 Unbounded Consumption. https://genai.owasp.org/llm-top-10/

Added in fix round (2026-11-26; pages re-opened; WebFetch returns processed summaries, so wording is partly paraphrase unless in quotation marks)

29. MCP caching fields, from the architecture page's "Understanding the Tool Discovery Response": "The result is marked `"resultType": "complete"` and carries two caching fields. `ttlMs` is a freshness hint in milliseconds, so this tool list can be cached for five minutes. `cacheScope` indicates who may reuse the response." The example uses `"ttlMs": 300000` and `"cacheScope": "public"`. The page points to the spec's caching utility for the full rules: https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching.md. https://modelcontextprotocol.io/docs/learn/architecture
30. The architecture page's definition of stateless: "MCP is a stateless protocol (Every request contains all the information needed to process it, so servers infer nothing from previous requests)". Its glossary gloss of capabilities: "Features and operations that a client or server supports, such as tools, resources, or prompts". The page also says the discovery response is typically cacheable. https://modelcontextprotocol.io/docs/learn/architecture
31. Transport terms on the architecture page: Streamable HTTP "uses HTTP POST for client-to-server messages with optional Server-Sent Events for streaming capabilities" and supports "bearer tokens, API keys, and custom headers"; "MCP recommends using OAuth to obtain authentication tokens." The page does not define OAuth, bearer token or Server-Sent Events beyond this, so any fuller definition is outside this source. https://modelcontextprotocol.io/docs/learn/architecture
32. OWASP one-line definitions (opening sentences only; the tool returned truncated text, so these are not full definitions). LLM01 Prompt Injection: "A Prompt Injection Vulnerability occurs when user prompts alter the LLM's behavior or output in unintended ways"; the page adds that such inputs can affect the model even when humans cannot perceive them. https://genai.owasp.org/llmrisk/llm01-prompt-injection/
33. LLM02 Sensitive Information Disclosure: "Sensitive information can affect both the LLM and its application context"; it includes personal identifiable information (PII), financial details, health records, confidential business data, security credentials and legal documents. https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/
34. LLM05 Improper Output Handling: "refers specifically to insufficient validation, sanitization, and handling" of model outputs before they reach other parts of a system (the rest of the sentence was summarised by the tool, not quoted). https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/
35. LLM06 Excessive Agency: "Excessive Agency is the vulnerability that enables damaging actions to be performed" (sentence cut off by the tool). The page names three root causes: "excessive functionality," "excessive permissions," and "excessive autonomy." https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
36. Rainbow deployments (multi-agent article): used "to avoid disrupting running agents, by gradually shifting traffic from old to new versions", so both versions run at once while traffic moves. Checkpoints: instead of restarting failed agents from the beginning, the team built systems that "can resume from where the agent was when the errors occurred", paired with retry logic and regular checkpoints. https://www.anthropic.com/engineering/multi-agent-research-system
37. Reranking and recall@20 (contextual retrieval page): "Reranking is a commonly used filtering technique to ensure that only the most relevant chunks are passed to the model." The failure metric is "1 minus recall@20", described as the percentage of relevant documents that fail to be retrieved within the top 20 chunks, so lower is better. https://www.anthropic.com/news/contextual-retrieval

### 1.A MCP depth: lifecycle, capabilities, resources vs tools, elicitation, annotations, HTTP auth, Inspector, versioning (added 2026-11, deepening)

Reading note: the MCP spec pages below were returned close to raw text (MUST/SHOULD wording kept). They are the `2025-11-25` spec. The architecture page (fact 11) shows `2026-07-28`, which this brief did not read in full, so name the spec version in every interview answer.

38. Lifecycle has three phases: Initialization, Operation, Shutdown. The client MUST start with an `initialize` request carrying `protocolVersion`, `capabilities` and `clientInfo`; the server replies with its own `protocolVersion`, `capabilities`, `serverInfo` and optional `instructions`; the client then sends the `notifications/initialized` notification. Before the server has answered `initialize`, the client SHOULD NOT send requests other than pings. https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
39. Version negotiation: the client sends a version it supports (SHOULD be its latest). If the server supports it, it MUST answer with the same version; otherwise it answers with another version it supports; if the client does not support that, it SHOULD disconnect. Over HTTP the client MUST send the header `MCP-Protocol-Version: <protocol-version>` on later requests. Example failure: JSON-RPC error `-32602` with message "Unsupported protocol version" and `data.supported` / `data.requested`. https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
40. Capabilities decide which optional features exist in the session. Client capabilities: `roots`, `sampling`, `elicitation`, `tasks`, `experimental`. Server capabilities: `prompts`, `resources`, `tools`, `logging`, `completions`, `tasks`, `experimental`. Sub-capabilities: `listChanged` (list change notifications for prompts, resources, tools) and `subscribe` (per-item change subscriptions, resources only). Both sides MUST only use capabilities that were negotiated. https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
41. Shutdown has no protocol message. For stdio the client closes the child's input stream, waits, sends `SIGTERM`, then `SIGKILL` if needed. For HTTP, closing the connection is shutdown. Implementations SHOULD set a timeout on every request and send a cancellation notification on timeout; they SHOULD enforce a maximum timeout even if progress notifications keep arriving. https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
42. Resources versus tools by control model. Resources are "application-driven": the host decides how to bring context in (picker UI, search, or automatic inclusion). Tools are "model-controlled": the model can discover and call them on its own, with a human in the loop that SHOULD be able to deny calls. https://modelcontextprotocol.io/specification/2025-11-25/server/resources and https://modelcontextprotocol.io/specification/2025-11-25/server/tools
43. Resource methods: `resources/list` (paginated with `cursor`), `resources/read` (param `uri`, result `contents` with `text` or `blob`), `resources/templates/list` (URI templates, result `resourceTemplates` with `uriTemplate`), `resources/subscribe`, notifications `notifications/resources/list_changed` and `notifications/resources/updated`. Not-found error code is `-32002`; internal error `-32603`. Servers MUST validate all resource URIs. https://modelcontextprotocol.io/specification/2025-11-25/server/resources
44. Tool errors come in two kinds. Protocol errors are JSON-RPC errors (unknown tool, malformed request; example code `-32602`). Tool execution errors are returned inside a normal result with `isError: true` (API failure, input validation, business logic) and clients SHOULD pass them to the model so it can self-correct. https://modelcontextprotocol.io/specification/2025-11-25/server/tools
45. Tool result shapes: `content` array items of type `text`, `image`, `audio`, `resource_link`, or embedded `resource`; optional `structuredContent` JSON object validated against an optional `outputSchema`, and a tool returning structured content SHOULD also return the serialized JSON in a text block. The spec notes `structuredContent` is unrelated to LLM "structured outputs". A tool with no parameters should use `{ "type": "object", "additionalProperties": false }`. Names SHOULD be 1 to 128 characters from A-Z, a-z, 0-9, `_`, `-`, `.`. https://modelcontextprotocol.io/specification/2025-11-25/server/tools
46. Tool annotations: the tools page says the `annotations` field holds "optional properties describing tool behavior" and "clients MUST consider tool annotations to be untrusted unless they come from trusted servers". https://modelcontextprotocol.io/specification/2025-11-25/server/tools
46A. `ToolAnnotations` fields and defaults, read 2026-11-27 from the schema reference (WebFetch with `offset` 100000, which reached the `ToolAnnotations` section). All fields are optional. `title?: string` (human-readable title). `readOnlyHint?: boolean`: "If true, the tool does not modify its environment. Default: false". `destructiveHint?: boolean`: "If true, the tool may perform destructive updates to its environment. If false, the tool performs only additive updates. (This property is meaningful only when `readOnlyHint == false`) Default: true". `idempotentHint?: boolean`: "If true, calling the tool repeatedly with the same arguments will have no additional effect on its environment. (This property is meaningful only when `readOnlyHint == false`) Default: false". `openWorldHint?: boolean`: "If true, this tool may interact with an 'open world' of external entities. If false, the tool's domain of interaction is closed. For example, the world of a web search tool is open, whereas that of a memory tool is not. Default: true". Trust rule: "NOTE: all properties in ToolAnnotations are **hints**. They are not guaranteed to provide a faithful description of tool behavior (including descriptive properties like `title`). Clients should never make tool use decisions based on ToolAnnotations received from untrusted servers." Display name precedence on `Tool`: `title`, then `annotations.title`, then `name`. https://modelcontextprotocol.io/specification/2025-11-25/schema
47. Tool security rules on the same page: servers MUST validate all tool inputs, implement access controls, rate limit tool invocations and sanitize tool outputs; clients SHOULD prompt for confirmation on sensitive operations, show tool inputs to the user before calling the server (to avoid exfiltration), validate results before passing them to the LLM, implement timeouts and log tool usage. https://modelcontextprotocol.io/specification/2025-11-25/server/tools
48. Elicitation lets a server ask the user for input through the client, using the `elicitation/create` request. The client MUST declare the `elicitation` capability (`{"form":{},"url":{}}`; an empty object means form only). Params: `mode` (`form` or `url`; defaults to `form`) and `message`. Form mode adds `requestedSchema`, a flat object of primitives only (string, number/integer, boolean, enum, multi-select array); nested objects and arrays of objects are deliberately unsupported. https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
49. Elicitation response `action` has three values: `accept` (user submitted; form mode carries `content` matching the schema), `decline` (user explicitly refused), `cancel` (dismissed without choosing, for example closed the dialog). Servers should handle each differently (process data, offer alternatives, ask again later). https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
50. URL mode elicitation (new in `2025-11-25`) sends the user to an external URL so sensitive data does not pass through the client. Params: `url`, `elicitationId`. `accept` only means consent to open the URL, not that the interaction finished; the server MAY send `notifications/elicitation/complete` with the `elicitationId`. Error `-32042` `URLElicitationRequiredError` tells the client a URL elicitation must finish before a request can be retried. https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
51. Elicitation security: servers MUST NOT request passwords, API keys, access tokens or payment credentials in form mode (use URL mode); URLs MUST NOT contain user secrets or be pre-authenticated; clients MUST show the full URL, get explicit consent and MUST NOT prefetch it. A phishing attack is described where Alice tricks Bob into completing an OAuth link, so the server MUST check the user who opens the URL is the user who started the elicitation (for example compare the `sub` claim with the session). State MUST NOT be tied to session IDs alone. https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
52. HTTP authorization is optional. An MCP server acts as an OAuth 2.1 resource server, the client as an OAuth client. Stdio servers SHOULD NOT use this flow and instead read credentials from the environment. Servers MUST implement OAuth 2.0 Protected Resource Metadata (RFC 9728) with an `authorization_servers` field. https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
53. Discovery flow: client calls without a token, server returns `401 Unauthorized` with `WWW-Authenticate: Bearer resource_metadata="...", scope="..."`; client fetches the metadata (fallback: `/.well-known/oauth-protected-resource/<path>` then `/.well-known/oauth-protected-resource`), then authorization server metadata (`/.well-known/oauth-authorization-server` or `/.well-known/openid-configuration`, in a stated priority order). https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
54. Client registration priority: pre-registered client; Client ID Metadata Documents (HTTPS URL as `client_id`, document needs `client_id`, `client_name`, `redirect_uris`; advertised by `client_id_metadata_document_supported`); Dynamic Client Registration (RFC 7591, kept for backwards compatibility, `registration_endpoint`); else prompt the user. https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
55. Token rules: PKCE is required and clients MUST refuse to proceed if `code_challenge_methods_supported` is absent; use `S256`. The `resource` parameter (RFC 8707) MUST be in both authorization and token requests. Send `Authorization: Bearer <token>` on every request, never in the query string. Servers MUST validate the token was issued for them (audience) and MUST NOT accept or pass through other tokens. https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
56. Insufficient scope at runtime: server SHOULD answer `403 Forbidden` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="...", resource_metadata="..."`; client SHOULD run a step-up authorization with a few retries at most. Status codes: 401 token missing or invalid, 403 invalid scopes or permissions, 400 malformed request. https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
57. MCP Inspector is the reference test tool, package `@modelcontextprotocol/inspector`, run with `npx @modelcontextprotocol/inspector <server command>`. Modes: web (default), `--cli`, `--tui`. Remote server: `--server-url <url> --transport http`. CLI example: `--cli node path/to/server/index.js --method tools/list`. Needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+. Secrets go to the OS keychain, else unencrypted `~/.mcp-inspector/secrets.json`. https://modelcontextprotocol.io/docs/tools/inspector
58. Versioning: the Inspector page says the same connection logic handles "legacy vs. modern 2026-07-28" protocol eras. Combined with fact 11 (stateless in `2026-07-28`, `server/discover`) and fact 38 (stateful `initialize` handshake in `2025-11-25`), an answer about "how does an MCP connection start" must name the spec version. https://modelcontextprotocol.io/docs/tools/inspector

### 1.B Multi-agent depth: handoffs, orchestrator-workers, A2A, isolation, cost, SDK subagents (added 2026-11, deepening)

59. Two multi-agent shapes in the OpenAI Agents SDK docs: manager pattern (agents as tools via `Agent.as_tool()`, one agent owns the final answer) and handoffs (a triage agent routes and the specialist "becomes the active agent for the rest of the turn"). They can be combined. https://openai.github.io/openai-agents-python/multi_agent/
60. A handoff is shown to the model as a tool, default name `transfer_to_<agent_name>` (for example `transfer_to_refund_agent`). `handoff()` parameters: `agent`, `tool_name_override`, `tool_description_override`, `on_handoff`, `input_type`, `input_filter` (edits the history the next agent sees); the page also lists `is_enabled` and `nest_handoff_history`. https://openai.github.io/openai-agents-python/handoffs/
61. Claude Agent SDK subagents: define with the `agents` option of `query()`; the main agent calls them through the `Agent` tool, which must be in `allowed_tools` / `allowedTools`. It appears as `"Agent"` in `tool_use` blocks but as `"Task"` in the `system:init` tools list (older versions used `"Task"`). `AgentDefinition` fields include: `description` (required, when to use), `prompt` (required), `tools`, `disallowedTools`, `model`, `skills`, `memory`, `mcpServers`, `initialPrompt` ("Auto-submitted as the first user turn when this agent runs as the main thread agent. Ignored when the agent is invoked as a subagent"), `maxTurns`, `autoCompactWindow` (lowers the auto-compact window for this agent as a subagent to a token count of `100000` or more; "Requires TypeScript Agent SDK v0.3.296 or later. The Python SDK's `AgentDefinition` doesn't have this field"), `background`, `omitClaudeMd` (leaves user, project and local CLAUDE.md files out of the agent's initial context; managed policy files still load; "Requires TypeScript Agent SDK v0.3.271 or later. The Python SDK's `AgentDefinition` doesn't have this field"), `effort`, `permissionMode`. https://code.claude.com/docs/en/agent-sdk/subagents
62. Failure isolation and context: a subagent starts with a fresh context; the only thing the parent passes is the Agent tool's prompt string, so file paths, errors and decisions must be put in it. Intermediate tool calls stay inside the subagent; only its final message returns. The subagent does not get the parent's history, tool results or system prompt. An API error that ends a subagent early (for example a rate limit) is never delivered as its result. https://code.claude.com/docs/en/agent-sdk/subagents
63. Cost and runaway control for subagents: each subagent makes its own API requests that count toward `total_cost_usd`, and a subagent can spawn subagents. Limits: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20; error text `Concurrent subagent limit reached`), and `max_budget_usd` / `maxBudgetUsd` (error text `Budget limit reached`, result subtype `error_max_budget_usd`). `maxTurns` returns partial output that can be resumed. https://code.claude.com/docs/en/agent-sdk/subagents
64. Shared state in the SDK case is by prompt string, resume, or files: a subagent can be resumed with `resume: sessionId` plus the `agentId` found in the Agent tool result. Parallelism: multiple subagents run concurrently so independent tasks take the time of the slowest. https://code.claude.com/docs/en/agent-sdk/subagents
65. A2A (Agent2Agent) is an open standard for agent-to-agent communication built on HTTP, JSON-RPC and SSE. The page contrasts MCP (model to data and tools, tools typically stateless) with A2A (agent to agent, multi-turn, "Opaque Execution": agents collaborate without exposing internal logic, memory or tools). Concepts: A2A Client, A2A Server (remote agent), Agent Card discovered at `/.well-known/agent-card.json` (lists `securitySchemes`, `supportedInterfaces`), `SendMessage`, `SendStreamingMessage`, Task (states such as Submitted, Working, Completed), Artifact. https://a2a-protocol.org/latest/topics/what-is-a2a/
64A. Fork subagents, re-read 2026-11-27: "A fork is a subagent that copies the conversation so far instead of starting fresh. From Claude Code v2.1.302, Claude can start forks in your application with nothing configured, by calling the Agent tool with `subagent_type: "fork"`." To stop forks, add an `Agent(fork)` deny rule, for example Python `disallowed_tools=["Agent(fork)"]`, TypeScript `disallowedTools: ["Agent(fork)"]` ("Deny only the fork subagent type; other subagents still run"). The "what subagents inherit" statements (fact 62) apply "unless the subagent is a fork". https://code.claude.com/docs/en/agent-sdk/subagents
64B. Waiting versus background, section "Choose whether Claude waits for subagents": "By default, a subagent your main agent spawns runs in the background. The Agent tool result has `status: "async_launched"`, and the report arrives in a later turn. Claude waits when its next action needs the report: the call blocks and returns `status: "completed"`." To choose yourself: "In your prompt: ask Claude to wait, such as "run the test-runner agent and wait for it"" or "In the definition: set `background` to `true` to keep that agent in the background". The field table describes `background` as "Run this agent as a non-blocking background task when invoked". So `background: true` does NOT make the parent wait; it keeps the agent in the background. https://code.claude.com/docs/en/agent-sdk/subagents
64C. `maxTurns`: "When the agent reaches the limit, Claude Code returns its output marked as partial, and you can resume the agent to continue. The partial marking requires Claude Code v2.1.246 or later." The Resume section repeats: when a subagent stops at its `maxTurns` limit, Claude Code marks the output in the Agent tool result as partial. https://code.claude.com/docs/en/agent-sdk/subagents
64D. Subagent output scanning (v2.1.210 and later): Claude Code scans the subagent's final message for instruction-shaped patterns before the parent reads it. Control-tag imitation (such as `<system-reminder>`) is neutralized with a backslash; turn markers `Human:` or `Assistant:` get a backslash before the colon; permission-configuration mentions are kept as written; a `[harness: ...]` marker line is added for control-tag or permission-configuration matches. It "never removes or rewords the subagent's text". https://code.claude.com/docs/en/agent-sdk/subagents

66. Cost and effort of multi-agent, restated from the Anthropic article (see fact 16): about 4x tokens for agents, about 15x for multi-agent; poor fit when agents share context or have many dependencies. These figures are Anthropic's, not yours. https://www.anthropic.com/engineering/multi-agent-research-system

### 1.C RAG depth: chunking, HNSW, RRF, HyDE, ACL filtering, metrics (added 2026-11, deepening)

67. Chunking approaches (Azure Architecture Center): fixed-size with overlap, sentence-based, semantic (embeddings group similar content, high effort and cost), custom code (regex on known structure), language-model augmentation (describe images or summarise tables into chunks), document layout analysis, graph-based, prebuilt and custom models. It says chunking is "a semipermanent choice" and changing it "can significantly affect downstream processes". Chunks that are too small lack context; oversized chunks are costly and add irrelevant text. For fixed-size it suggests tokens rather than character counts. https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/rag/rag-chunking-phase
68. HNSW index in pgvector: `CREATE INDEX ON items USING hnsw (embedding vector_l2_ops) WITH (m = 16, ef_construction = 64);` `m` is max connections per layer (default 16); `ef_construction` is the candidate list size while building (default 64); query-time `hnsw.ef_search` default 40 (`SET hnsw.ef_search = 100;`, or `SET LOCAL` per transaction). The README says HNSW has better speed-recall trade-off than IVFFlat but slower builds and more memory, and needs no training step. Operator classes include `vector_l2_ops`, `vector_ip_ops`, `vector_cosine_ops`. https://github.com/pgvector/pgvector
69. ACL filtering pitfall: with approximate indexes the `WHERE` filter is applied after the index scan, so a filter matching 10% of rows with `ef_search` 40 returns about 4 rows on average. pgvector 0.8.0 adds `hnsw.iterative_scan` (`strict_order` or `relaxed_order`), stopping at `hnsw.max_scan_tuples` (default 20000). Interview point: permission filters can silently reduce recall. https://github.com/pgvector/pgvector
70. Reciprocal Rank Fusion (RRF) merges ranked lists from parallel queries (for example BM25 plus vector): each document scores `1/(rank + k)` in each list and the scores are summed; the page says experiments show it performs best with a small constant such as `k = 60`, and that this `k` is unrelated to the nearest-neighbour `k`. Semantic ranking (a reranker) runs after RRF and reports `@search.rerankerScore`. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
71. HyDE (Hypothetical Document Embeddings, Gao, Ma, Lin, Callan): an instruction-following LM writes a hypothetical answer document, an unsupervised contrastive encoder embeds it, and that vector retrieves real documents; the encoder's "dense bottleneck" filters out incorrect details. Reported comparable to fine-tuned retrievers on several tasks. https://arxiv.org/abs/2212.10496
72. RAG metrics named by Ragas: Context Precision (`context_precision`), Context Recall (`context_recall`), Context Entities Recall (`context_entities_recall`), Noise Sensitivity (`noise_sensitivity`), Faithfulness (`faithfulness`), Response Relevancy (slug `answer_relevance`). The page gives no per-metric definitions, so the retrieval-versus-answer split (retrieval: precision, recall; answer: faithfulness, relevancy) is a reasonable reading, not stated on that page. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/
73. OWASP LLM08 Vector and Embedding Weaknesses: risks are unauthorized access and data leakage, cross-context leaks in multi-tenant vector stores, embedding inversion, data poisoning, behavior alteration. Prevention: permission-aware vector stores with "strict logical and access partitioning", validate and authenticate data sources, tag and review data, keep "detailed immutable logs of retrieval activities". https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/
74. Freshness and query rewriting: the sources read do not give a verified freshness or query-rewriting mechanism beyond HyDE (fact 71) and the chunking-economics note that incremental documents cost ongoing processing (fact 67). See section 8.

### 1.D Context engineering depth: caching, tool-result clearing, token counting, memory tool, long context vs RAG (added 2026-11, deepening)

75. Prompt caching: add `cache_control` (only type `"ephemeral"`). The cached prefix follows the order `tools`, `system`, `messages`, up to the block with `cache_control`. Automatic caching: one top-level `cache_control` field (not on Amazon Bedrock `bedrock-runtime`, which returns 400). Explicit breakpoints: up to 4; the system looks back up to 20 blocks for a previous write. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
76. Cache TTL and price: default 5 minutes (refreshed on each use), 1 hour with `"ttl": "1h"`. Multipliers on base input price: 1.25x for a 5-minute write, 2x for a 1-hour write, 0.1x for a read (0.05x on Opus 5.5 and Sonnet 5.5; 0.025x on the Fable and Mythos 5.1/5.2 models). Minimum cacheable prompt: 512 tokens on Sonnet 5.5, Opus 5.5, Haiku 5.5; 1,024 on Sonnet 5 and Sonnet 4.x; 4,096 on Haiku 4.5. Shorter prompts are processed uncached with no error. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
77. Cache usage fields: `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens` (only tokens after the last breakpoint). Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. Hits need a 100% identical prefix. Invalidators: changing tool definitions (invalidates tools, system, messages), changing system, `tool_choice` or images (messages), thinking parameters. Page read to character 100,000 of 155,417 only. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
78. Caching also raises throughput: `cache_read_input_tokens` do NOT count toward ITPM; `input_tokens` and `cache_creation_input_tokens` do. Example on the page: 2,000,000 ITPM with an 80 percent hit rate processes 10,000,000 total input tokens per minute. https://platform.claude.com/docs/en/api/rate-limits
79. Tool result clearing (context editing, beta): beta header `context-management-2025-06-27`; strategy `clear_tool_uses_20250919` replaces the oldest tool results with placeholder text. Parameters and defaults: `trigger` (100,000 input tokens), `keep` (3 tool uses), `clear_at_least` (none), `exclude_tools` (none), `clear_tool_inputs` (`false`). Clearing invalidates the cached prefix, so `clear_at_least` makes sure each clear is worth it. Result appears in `context_management.applied_edits` (`cleared_tool_uses`, `cleared_input_tokens`). Thinking blocks: `clear_thinking_20251015`, listed first when combined. https://platform.claude.com/docs/en/build-with-claude/context-editing
80. Compaction: client-side `compaction_control` is deprecated in the TypeScript and Ruby SDKs; the page recommends server-side compaction `compact_20260112` in `context_management`. The memory tool page says compaction summarises the whole conversation server-side near the window limit, while context editing clears specific tool results. https://platform.claude.com/docs/en/build-with-claude/context-editing and https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
81. Memory tool: tools entry `{"type": "memory_20250818", "name": "memory"}`. It is client-side: Claude requests file operations under `/memories` and your application runs them. Commands: `view`, `create`, `str_replace`, `insert`, `delete`, `rename`. Error text examples: `The path {path} does not exist. Please provide a valid path.` and `Error: File {path} already exists`. The API adds a memory-protocol instruction to the system prompt automatically. SDK helpers: `BetaAbstractMemoryTool` (Python, C#), `betaMemoryTool` (TypeScript), `BetaLocalFilesystemMemoryTool`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
82. Memory tool security: path traversal such as `/memories/../../secrets.env` must be blocked (validate prefix `/memories`, resolve to canonical form, reject `../` and `%2e%2e%2f`); cap file sizes; expire stale files; Claude "usually refuses" to store sensitive data but add validation for stronger guarantees. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
83. Token counting: `client.messages.count_tokens(model=..., system=..., messages=..., tools=...)` returns `{"input_tokens": N}`; it is free, has its own rate limit (Start 5,000 RPM, Build 10,000, Scale 20,000), is an estimate, does not use caching, and errors with `invalid_request_error` for server tools, the MCP connector, and image or document blocks with a `url` or `file` source. Claude 4.7 and later (and the Fable and Mythos models) use a newer tokenizer giving about 30 percent more tokens for the same text, so recount per model. https://platform.claude.com/docs/en/build-with-claude/token-counting
84. Long context versus RAG: the Contextual Retrieval page (fact 21) says a knowledge base "smaller than 200,000 tokens" can go in the prompt instead of RAG. The Claude docs read here give no other numeric decision rule, so anything beyond that is team advice (section 7). https://www.anthropic.com/news/contextual-retrieval
85. System prompt as a security boundary: OWASP LLM07 System Prompt Leakage says not to embed sensitive information in prompts, not to rely on prompts for strict behavior control ("avoid using system prompts to control the model behavior where possible"), to add an independent output check, and that privilege separation and authorization checks "must not be delegated to the LLM". https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/

### 1.E Evaluation depth: sample size, confidence, judge bias (added 2026-11, deepening)

86. Report a standard error of the mean (SEM) with each eval score; 95% confidence interval is mean plus or minus 1.96 x SEM. When questions are grouped (several per passage) cluster the standard errors on the unit of randomization; clustered errors "can be over three times as large as naive standard errors". https://www.anthropic.com/research/statistical-approach-to-model-evals
87. Comparing two models on the same questions: use paired differences (removes question-difficulty variance; higher correlation gives a smaller standard error of the difference); report mean difference, SE, CI and correlation. For chain-of-thought evals resample several answers per question. Do a power analysis to decide how many questions or resamples a target gap needs. https://www.anthropic.com/research/statistical-approach-to-model-evals
88. LLM-as-judge biases from the MT-Bench paper abstract: "position, verbosity, and self-enhancement biases" plus "limited reasoning ability"; strong judges reached over 80% agreement with humans, the same level as humans agree with each other. https://arxiv.org/abs/2306.05685
89. Capability versus regression suites and pass@k / pass^k: see facts 24 and 25 (start with 20-50 tasks from real failures). Dataset-size guidance beyond those facts and fact 86 was not found in an official source. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
89A. Capability versus regression suites, re-read 2026-11-27 (WebFetch summary; text in quotation marks was returned as quotes). Capability evals ask "What can this agent do well?"; "They should start at a low pass rate, targeting tasks the agent struggles with and giving teams a hill to climb." Regression evals ask "Does the agent still handle all the tasks it used to?"; they "protect against backsliding, as a decline in score signals that something is broken and needs to be improved" and "should have a nearly 100% pass rate." Graduation: "After an agent is launched and optimized, capability evals with high pass rates can 'graduate' to become a regression suite that is run continuously to catch any drift." Saturation: "Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement"; "An eval at 100% tracks regressions but provides no signal for improvement." Release gating: the page does not discuss gating a release per suite. The closest passage says automated evals are "especially useful pre-launch and in CI/CD, running on each agent change and model upgrade." What to do on saturation beyond the above (for example add harder tasks) is not stated in the text returned; see section 7. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
90. Online eval: the Anthropic postmortem says its benchmarks, safety evals, spot checks and canaries missed the degradation, that it "relied too heavily on noisy evaluations", and that it committed to continuous quality evaluations "on true production systems". https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues

### 1.F Security depth: injection, least privilege, sandboxing, approvals, secrets, Claude Code controls, exfiltration, all ten OWASP items (added 2026-11, deepening)

91. The "lethal trifecta" (Simon Willison): access to private data, exposure to untrusted content, ability to communicate externally. His mitigation: "The only way to stay safe there is to avoid that lethal trifecta combination entirely." He says "we still don't know how to 100% reliably prevent this" and, per the page, "in web application security 95% is very much a failing grade". Community source, not official. https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
92. Claude Code permission modes (`defaultMode` setting): `default` (prompts before most edits, shell commands, network requests), `acceptEdits` (auto-accepts edits and common filesystem commands in the working directory), `plan` (reads and read-only commands, no source edits), `auto` (a background classifier checks actions against your request), `dontAsk` (auto-denies anything that would prompt), `bypassPermissions` (skips prompts; only for isolated containers or VMs). https://code.claude.com/docs/en/permissions
93. Rule order is deny, then ask, then allow; the first match wins and specificity does not change it, so a broad `Bash(aws *)` deny beats a narrower allow. A bare tool name such as `Bash` in deny removes the tool from the model's context; a scoped rule like `Bash(rm *)` blocks matching calls. "Permission rules are enforced by Claude Code, not by the model", so CLAUDE.md instructions do not change them. Keys `permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode` set to `"disable"` (best in managed settings) switch those modes off. https://code.claude.com/docs/en/permissions
94. Hooks run user-defined commands at lifecycle points. A `PreToolUse` hook can block a tool: the command reads tool input JSON on stdin (for example `.tool_input.file_path`), writes a reason to stderr and exits with code 2; Claude receives the message as feedback. Config shape: `hooks` > `PreToolUse` > `{"matcher": "Edit|Write", "hooks": [{"type": "command", "command": "..."}]}` in `.claude/settings.json`. The page warns Claude can still change protected files through shell commands, so add `Edit` deny rules such as `Edit(/.env)` under `permissions.deny`. https://code.claude.com/docs/en/hooks-guide
95. Claude Code sandbox (default off; enable with `/sandbox` or `sandbox.enabled: true`): OS-enforced boundary for Bash, PowerShell and Monitor commands, Seatbelt on macOS, bubblewrap on Linux and WSL2 (needs `bubblewrap` and `socat`); native Windows has no sandbox. Default writes: working directory and temp; default reads: most of the machine including `~/.ssh` and `~/.aws/credentials`; network: only through a proxy checking `network.allowedDomains` (starts empty). Keys: `sandbox.failIfUnavailable`, `sandbox.allowUnsandboxedCommands`, `sandbox.excludedCommands`, `sandbox.filesystem.allowWrite/denyWrite/allowRead/denyRead`, `sandbox.credentials`. https://code.claude.com/docs/en/sandboxing
96. Sandbox limits stated on the page: built-in Read/Edit/Write, WebFetch, WebSearch, MCP servers and command hooks run outside the sandbox; `excludedCommands` run with full access; TLS is not inspected by default; in auto-allow mode a malicious command can run without a prompt, so do not rely on the sandbox alone; for stronger isolation wrap the whole process in a container or VM. Page read to character 100,000 of 111,990. https://code.claude.com/docs/en/sandboxing
97. Exfiltration and MCP-specific controls from the MCP spec: clients SHOULD show tool inputs before calling to avoid exfiltration (fact 47); token passthrough is forbidden and tokens need audience validation (fact 55); SSRF via `http://169.254.169.254/` (fact 12). Secrets: elicitation form mode must not collect credentials (fact 51); Inspector keeps secrets in the OS keychain (fact 57). https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation
98. OWASP LLM03 Supply Chain: risks include outdated third-party packages, vulnerable pre-trained models ("Models are binary black boxes"), weak provenance, malicious LoRA adapters, licensing issues. Mitigations: vet suppliers, scan and patch, keep an SBOM (including AI BOMs), verify model integrity with signatures and hashes, red team third-party models. https://genai.owasp.org/llmrisk/llm032025-supply-chain/
99. OWASP LLM04 Data and Model Poisoning: "Data poisoning occurs when pre-training, fine-tuning, or embedding data is manipulated" to add weaknesses, backdoors or bias. Prevention: track provenance (OWASP CycloneDX or ML-BOM), vet sources, sandbox training to verified sources, restrict access, use narrow fine-tuning datasets, red team and monitor, ground with RAG at inference. https://genai.owasp.org/llmrisk/llm042025-data-and-model-poisoning/
100. OWASP LLM09 Misinformation: "Misinformation occurs when LLMs produce false or misleading information that appears credible." Main cause is hallucination. Prevention: RAG grounding, human oversight and fact-checking for critical content, automatic validation, risk communication, labelling AI content in the UI. https://genai.owasp.org/llmrisk/llm092025-misinformation/
101. OWASP LLM10 Unbounded Consumption: attack types are variable-length input flood, Denial of Wallet, continuous input overflow, resource-intensive queries, model extraction via API, functional model replication, side-channel attacks. Prevention: input size validation, rate limiting and user quotas, resource allocation management, timeouts and throttling, limiting logits and logprobs, logging and anomaly detection. https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
102. With facts 28, 32 to 35, 85 and 98 to 101, all ten OWASP 2025 items now have a source-backed one-line meaning: LLM01 prompt injection (user prompts alter behavior unintentionally), LLM02 sensitive information disclosure, LLM03 supply chain, LLM04 poisoning, LLM05 improper output handling (insufficient validation of outputs before downstream use), LLM06 excessive agency (excessive functionality, permissions, autonomy), LLM07 system prompt leakage, LLM08 vector and embedding weaknesses, LLM09 misinformation, LLM10 unbounded consumption. LLM01 also defines direct and indirect prompt injection and lists mitigations; see fact 102A. (Corrected 2026-11-27: this fact earlier said indirect injection was not defined on the pages read.)

102A. OWASP LLM01 Prompt Injection, re-read 2026-11-27 (WebFetch summary; text in quotation marks was returned as quotes). Direct: "Direct prompt injections occur when a user's prompt input directly alters the behavior of the model" (deliberate or accidental). Indirect: "Indirect prompt injections occur when an LLM accepts input from external sources, such as websites or files." Outside content can carry instructions the model then acts on. Mitigations: least privilege, under the heading "Enforce privilege control and least privilege access": "Restrict the model's access privileges to the minimum necessary for its intended operations" (also give the application its own API tokens and handle extra functions in code); approvals: "Implement human-in-the-loop controls for privileged operations to prevent unauthorized actions"; segregation: "Separate and clearly denote untrusted content to limit its influence on user prompts." Linking these to Willison's lethal trifecta (fact 91) as removing a leg is team reasoning (section 7), not stated by OWASP. https://genai.owasp.org/llmrisk/llm01-prompt-injection/

### 1.G Production debugging depth: traces, non-determinism, regressions, 429/529, cost spikes, timeouts, postmortems (added 2026-11, deepening)

103. Claude API error table: 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large` (Messages API 128 MB), 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error` ("temporarily overloaded", can happen under high traffic across all users). Error body: `{"type":"error","error":{"type":...,"message":...},"request_id":"req_..."}`; log `request_id` for support. https://platform.claude.com/docs/en/api/errors
104. SDK retry behavior: retries up to 2 times (3 attempts) by default, configurable with `max_retries` (0 disables). If the response has `x-should-retry` the SDK follows it; otherwise it retries connection errors, timeouts and 408, 409, 429 and 500 and above. Waits for `retry-after` if present, else exponential backoff from 0.5 to 8 seconds. The SDK does not retry an error inside a stream; for long requests use streaming. https://platform.claude.com/docs/en/api/errors
105. A 429 has several causes: a rate limit; the tier monthly spend cap (no `retry-after`, keeps failing until access resumes, `error.details.error_code` is `enforced_spend_limit_reached`); and ramp limits (`error_code` `ramp_limit_exceeded`, a cap on how fast usage may grow even under ITPM and OTPM). A workspace or org spend limit you set returns 400 `invalid_request_error` instead. Tier caps: Start $500, Build $1,000, Scale $200,000 per month. https://platform.claude.com/docs/en/api/rate-limits
105A. `retry-after` and the Claude Code workspace exception, re-read 2026-11-27. Header table: `retry-after` is "The number of seconds to wait until you can retry the request. Earlier retries might fail. Not every 429 carries it; the spend-cap 429 never does." Rate-limit section: "When the response has a `retry-after` header, wait that many seconds before retrying." Spend-cap 429: "the response has no `retry-after` header. Retrying, including the SDK's automatic retries, fails until access resumes." Ramp limit 429: "Wait at least the number of seconds in the `retry-after` header before retrying", then hold traffic where requests succeed and raise by at most one step per minute. Tell the causes apart with `error.details.error_code`: `enforced_spend_limit_reached` or `ramp_limit_exceeded`; the page gives no `error_code` for a plain rate limit. A spend limit you set returns HTTP 400 `invalid_request_error` (message starts "You have reached your specified API usage limits", or "...specified workspace API usage limits"). Exception, verbatim: "Limits on the Claude Code workspace are checked separately: Claude Code requests over that workspace's limit can instead receive a 429 that carries a `retry-after` header." https://platform.claude.com/docs/en/api/rate-limits
106. Rate limits are RPM, ITPM and OTPM per model class, enforced with a token bucket (capacity replenishes continuously, not at fixed resets); bursts can trip limits even under the per-minute figure. Headers: `retry-after`, `anthropic-ratelimit-requests-limit/remaining/reset`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`, `anthropic-ratelimit-tokens-*`. For ramp 429s: hold traffic where requests succeed, raise by at most one step per minute, start bulk jobs slowly. Message Batches are exempt from ramp limits. https://platform.claude.com/docs/en/api/rate-limits
107. Timeouts and cascades: MCP says set a timeout on every request, cancel on timeout, always keep a maximum timeout (fact 41). Anthropic's multi-agent article (facts 17, 36) gives checkpoints, resume-from-failure and rainbow deployments. A "timeout cascade" explanation is not stated by any source read; see section 7.
108. Cost spikes: levers with sources are prompt caching (fact 76), `max_budget_usd` for agent runs (fact 63), OWASP LLM10 denial of wallet and quotas (fact 101), workspace spend and rate limits set in the Console (fact 105 source: "Setting lower limits for workspaces"), and the Usage page cache-rate chart. https://platform.claude.com/docs/en/api/rate-limits
109. Postmortem case study: Anthropic's September 2025 write-up of three infrastructure bugs (context window routing error with "sticky" routing affecting about 30% of Claude Code users at least once; output corruption from a TPU misconfiguration; approximate top-k XLA:TPU miscompilation). Worst hour: 16% of Sonnet 4 requests. It states why detection was slow (symptoms looked like random degradation, privacy controls limited access to interactions, reliance on noisy evals) and the fixes (more sensitive evals, continuous production evals, faster privacy-preserving debugging tools). https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues
110. Blameless postmortem (Google SRE book): "a written record of an incident, its impact, the actions taken to mitigate or resolve it", root causes and follow-up actions; "Writing a postmortem is not punishment"; focus on contributing causes without indicting any person or team. Triggers include user-visible degradation beyond a threshold, data loss, on-call intervention such as a rollback, long resolution time, and a monitoring failure; define criteria before incidents. The page does not list timeline or lessons-learned sections explicitly. https://sre.google/sre-book/postmortem-culture/
111. Tracing and non-determinism: the multi-agent article (facts 17, 36) says to debug with full production tracing; the evals article (fact 22, 25) says to read transcripts and run multiple trials (pass@k, pass^k) because trials vary. No OpenTelemetry or tracing-tool source was read for this topic; module 9.5 covers that.

### 1.H Claude Code, Agent SDK, cost and performance, and behavioural areas (added 2026-11, deepening)

112. Claude Code and Agent SDK interview topics with a source behind them: permission modes and rule order (facts 92, 93), hooks (fact 94), sandbox (facts 95, 96), subagents and their limits (facts 61 to 64), memory tool (fact 81). Not read for this topic: skills, plugins, `canUseTool`, streaming input, hosting; see section 8.
113. Cost and performance topics with a source behind them: prompt caching multipliers and minimum lengths (fact 76), cache-aware throughput (fact 78), token counting before sending (fact 83) and the roughly 30 percent tokenizer difference across model generations, rate limits and tier spend caps (facts 105, 106), SDK `max_budget_usd` (fact 63), Message Batches rate limits (Start tier: 1,000 RPM, 200,000 batch requests in queue, 100,000 per batch). https://platform.claude.com/docs/en/api/rate-limits
114. Behavioural and leadership questions for the Lead role: no official source was opened for answer structure. Only the blameless-postmortem principles (fact 110) and the workspace's own `MASTER.md` text (fact 3) are source-backed. See sections 7 and 8.

## 2. Setup facts

- No install is needed to run a mock round. The round is spoken or written answers, and you score yourself with the rubric. Source: this topic's row in `curriculum/TOPICS.md` (local file) lists no code.
- Needs from earlier work: your own project decisions (the three `MASTER.md` projects and your decision records in `DECISIONS.md`) and the rubrics from 16.1 and 16.2. Source: TOPICS.md row 16.3 (outcome text) (local file).
- Optional: having Claude play the interviewer costs normal model usage if done through the API. No model ID or account was verified for this topic, so the lesson should not name one. Account and cost details are in the 2.1 brief.
- Recording: write each answer's quality into `INTERVIEW_NOTES.md` using its columns. Source: `INTERVIEW_NOTES.md` (local file).

### 2.A Added setup facts for the deepened question banks (added 2026-11, deepening)

- Inspector practice: Node.js 22.23.4+, 24.22.1+ or 26.12.1+; run `npx @modelcontextprotocol/inspector node path/to/server/index.js`; no install. https://modelcontextprotocol.io/docs/tools/inspector
- Agent SDK subagent practice: Python `from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition`; TypeScript `import { query } from "@anthropic-ai/claude-agent-sdk"`. The package install commands and API key variable are not on the subagents page; take them from the 6.x brief. Subagent calls cost normal model usage and count toward `total_cost_usd`. https://code.claude.com/docs/en/agent-sdk/subagents
- Prompt caching, token counting and memory tool examples use the `anthropic` SDK with an API key from the Console (`ANTHROPIC_API_KEY` in the curl examples) and the header `anthropic-version: 2026-10-21` shown in those pages. Docs examples name `claude-opus-5-5`; pick a cheaper model for practice. Token counting is free. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Context editing needs `betas=["context-management-2025-06-27"]` and `client.beta.messages.create(...)`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- pgvector HNSW practice needs a PostgreSQL with the pgvector extension (0.8.0+ for iterative scans). Install steps were not read. https://github.com/pgvector/pgvector
- Claude Code sandbox practice: macOS needs nothing extra; Linux and WSL2 need `bubblewrap` and `socat`. https://code.claude.com/docs/en/sandboxing
- Hooks example needs `jq` (`brew install jq` on macOS). https://code.claude.com/docs/en/hooks-guide
- Mock-round practice for every added area needs no account; the question banks themselves must be written by the lesson team (section 7).

## 3. Reference code

### A. MCP `tools/list` response, the tool-definition shape to recall in an MCP round

Source: https://modelcontextprotocol.io/docs/learn/architecture (shortened to one tool).

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "resultType": "complete",
    "tools": [
      {
        "name": "weather_current",
        "title": "Weather Information",
        "description": "Get current weather information for any location worldwide",
        "inputSchema": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "City name, address, or coordinates (latitude,longitude)"
            }
          },
          "required": ["location"]
        }
      }
    ],
    "ttlMs": 300000,
    "cacheScope": "public"
  }
}
```

Changes: removed the `calculator_arithmetic` tool, removed the `units` property, and removed the `_meta` block in the result. Everything else is unchanged.

### B. Exact-match grader

Source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```

Unchanged.

### 3.A Added reference code (added 2026-11, deepening)

#### C. MCP elicitation request and response (form mode)

Source: https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "elicitation/create",
  "params": {
    "mode": "form",
    "message": "Please provide your GitHub username",
    "requestedSchema": {
      "type": "object",
      "properties": { "name": { "type": "string" } },
      "required": ["name"]
    }
  }
}
```

Response from the same page: `{"jsonrpc":"2.0","id":1,"result":{"action":"accept","content":{"name":"octocat"}}}`

Changes: Unchanged for the request except the single-line `properties` formatting; the response is shown on one line (content unchanged).

#### D. Agent SDK subagent with read-only tools, spend and depth caps

Source: https://code.claude.com/docs/en/agent-sdk/subagents (two samples joined)

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage

async def main():
    try:
        async for message in query(
            prompt="Review the authentication module for security issues",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Grep", "Glob", "Agent"],
                agents={
                    "code-reviewer": AgentDefinition(
                        description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                        prompt="You are a code review specialist with expertise in security, performance, and best practices.",
                        tools=["Read", "Grep", "Glob"],
                        model="sonnet",
                    ),
                },
                env={
                    "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
                    "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5",
                },
                max_budget_usd=5.0,
            ),
        ):
            if isinstance(message, ResultMessage):
                print(f"{message.subtype}: ${message.total_cost_usd}")
    except Exception as error:
        print(f"Session ended with an error: {error}")

asyncio.run(main())
```

Changes: combined the `code-reviewer` definition from the first sample with the `env` and `max_budget_usd` options from the "Cap subagent depth, concurrency, and spend" sample; removed the `test-runner` agent and `Bash(npm test *)`; shortened the `prompt` text; replaced the final-result printing with the `ResultMessage` print from the second sample; changed the prompt to the first sample's. Not run.

#### E. PreToolUse hook that blocks edits to protected files

Source: https://code.claude.com/docs/en/hooks-guide

`.claude/hooks/protect-files.sh`:

```bash
#!/bin/bash
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
PROTECTED_PATTERNS=(".env" "package-lock.json" ".git/")
for pattern in "${PROTECTED_PATTERNS[@]}"; do
  if [[ "$FILE_PATH" == *"$pattern"* ]]; then
    echo "Blocked: $FILE_PATH matches protected pattern '$pattern'" >&2
    exit 2
  fi
done
exit 0
```

`.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }
        ]
      }
    ]
  }
}
```

Changes: removed the comment lines and the Windows backslash-normalising line from the script; settings JSON reformatted onto fewer lines. Not run.

## 4. Versions

- MCP protocol version shown on the architecture page: `2026-07-28`. The security page text links to spec `2025-11-25`. Source: https://modelcontextprotocol.io/docs/learn/architecture and the security page above. Date checked: 2026-11-25.
- OWASP Top 10 for LLM Applications: 2025 edition. Source: https://genai.owasp.org/llm-top-10/. Date checked: 2026-11-25.
- No SDK or package version applies to this topic.

Added 2026-11-27 (deepening), as shown on the pages named, checked 2026-11-27:
- MCP spec pages read for lifecycle, tools, resources, elicitation and authorization: `2025-11-25`. https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
- Claude API header shown in docs examples: `anthropic-version: 2026-10-21`; model ID used in examples: `claude-opus-5-5`. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Memory tool type `memory_20250818`; context editing beta header `context-management-2025-06-27`, strategies `clear_tool_uses_20250919` and `clear_thinking_20251015`; server-side compaction `compact_20260112`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool and https://platform.claude.com/docs/en/build-with-claude/context-editing
- Subagent limits section applies to TypeScript SDK v0.3.219 and Python SDK v0.2.127 and later (bundling Claude Code v2.1.219 or later). https://code.claude.com/docs/en/agent-sdk/subagents
- pgvector iterative index scans start in 0.8.0. https://github.com/pgvector/pgvector
- Inspector Node requirement: 22.23.4+, 24.22.1+ or 26.12.1+. https://modelcontextprotocol.io/docs/tools/inspector
- Azure hybrid search page shows REST `api-version=2026-10-01`. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking

## 5. Resources

| Title | URL | What it covers | Prerequisites | Time | Essential or Optional |
|---|---|---|---|---|---|
| Building effective agents | https://www.anthropic.com/engineering/building-effective-agents | Workflow patterns, agent vs workflow, simplicity advice | 2.2 | 30 min | Essential |
| How we built our multi-agent research system | https://www.anthropic.com/engineering/multi-agent-research-system | Orchestrator-worker design, token cost, when not to use multi-agent, eval and production lessons | Building effective agents | 40 min | Essential |
| Effective context engineering for AI agents | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Context rot, compaction, notes, sub-agents, just-in-time retrieval | 8.1 | 30 min | Essential |
| Demystifying evals for AI agents | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Eval terms, graders, pass@k and pass^k, how to start | 9.1 | 40 min | Essential |
| MCP architecture overview and security best practices | https://modelcontextprotocol.io/docs/learn/architecture and https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices | Participants, layers, primitives; named attacks and fixes | 5.1 | 60 min | Essential |
| Introducing Contextual Retrieval | https://www.anthropic.com/news/contextual-retrieval | RAG retrieval improvements with numbers, skip-RAG threshold | 8.5 | 20 min | Optional |
| Define success criteria and build evaluations (page frontmatter title; the tool showed no separate H1 line; URL slug `develop-tests`) | https://platform.claude.com/docs/en/test-and-evaluate/develop-tests | Grader types and the `evaluate_exact_match` code; LLM-grading tips. Note: its own Python Likert and privacy examples use the same model (`claude-opus-5-5`) to generate and to grade, although a code comment says to use a different model for grading. Last ~51,000 characters not read. | 9.1 | 25 min (estimate) | Optional |

### 5.A Added resources (added 2026-11, deepening)

| Title | URL | What it covers | Prerequisites | Time | Essential or Optional |
|---|---|---|---|---|---|
| MCP spec: lifecycle, tools, resources, elicitation (2025-11-25) | https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle (siblings: `/server/tools`, `/server/resources`, `/client/elicitation`) | Handshake, capabilities, errors, elicitation modes, security rules | 5.1 | 60 min | Essential |
| MCP spec: authorization (2025-11-25) | https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization | 401 and 403 flow, RFC 9728 metadata, PKCE, resource parameter, client registration | OAuth basics | 40 min | Essential |
| Subagents in the Claude Agent SDK | https://code.claude.com/docs/en/agent-sdk/subagents | `AgentDefinition`, isolation, depth, concurrency, spend caps | 6.x | 30 min | Essential |
| Claude Code permissions, hooks guide, sandboxing | https://code.claude.com/docs/en/permissions, https://code.claude.com/docs/en/hooks-guide, https://code.claude.com/docs/en/sandboxing | Modes, rule order, PreToolUse blocking, OS sandbox keys and limits | 3.4 | 60 min | Essential |
| Claude API: prompt caching, context editing, memory tool, token counting | https://platform.claude.com/docs/en/build-with-claude/prompt-caching and siblings | Cache mechanics and pricing multipliers, tool-result clearing, memory commands, counting | 2.1 | 60 min | Essential |
| Claude API errors and rate limits | https://platform.claude.com/docs/en/api/errors, https://platform.claude.com/docs/en/api/rate-limits | Status codes, retries, 429 causes, headers, token bucket | 2.1 | 40 min | Essential |
| A statistical approach to model evaluations | https://www.anthropic.com/research/statistical-approach-to-model-evals | SEM, 95% CI, clustering, paired differences, power | 9.1 | 25 min | Essential |
| pgvector README (HNSW) and Azure RRF page | https://github.com/pgvector/pgvector, https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking | HNSW parameters, filtering pitfall, RRF formula | 8.4 | 30 min | Optional |
| OWASP LLM risk pages (LLM03, 04, 07, 08, 09, 10) | https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/ and siblings (see facts 98 to 101) | Definitions and mitigations for the remaining items | 10.1 | 30 min | Optional |
| Anthropic postmortem of three issues; Google SRE postmortem culture | https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues, https://sre.google/sre-book/postmortem-culture/ | Real incident, detection failure, blameless practice | None | 30 min | Optional |
| A2A protocol overview; OpenAI Agents SDK handoffs and multi-agent | https://a2a-protocol.org/latest/topics/what-is-a2a/, https://openai.github.io/openai-agents-python/handoffs/ | Agent-to-agent standard, handoff versus manager pattern | 6.x | 30 min | Optional |

## 6. Maturity

Mock-interview practice itself is Established (a rehearsal and self-scoring habit). The technical content it tests varies: workflow patterns and eval basics are Established; MCP is Emerging (the spec changed its protocol version and deprecated features, per the architecture page); multi-agent orchestration and agent security practice are Emerging. These labels are my judgment, based on the version changes shown on the MCP page and the sources' own cautions about cost and error compounding.

### 6.A Maturity of the added areas (added 2026-11, deepening)

Labels are my judgment. Established: HTTP error handling and retries, OAuth 2.1 and PKCE, HNSW and RRF, statistical reporting of eval scores (SEM, CI), blameless postmortems, prompt caching. Emerging: MCP elicitation and URL mode (the spec marks URL mode as new in 2025-11-25 and subject to change), context editing and server-side compaction (context editing is labelled beta on its page), memory tool (page status "stable" but design patterns are young), A2A, Agent SDK subagents and their limits. Experimental or contested: LLM guardrail detection claims (the lethal-trifecta author calls 95% detection a failing grade), HyDE as a production default (a research paper; no production evidence was read), automatic `auto` permission mode classifier.

## 7. Team advice, not from the docs

- Teach answer structure the sources do not give: state the decision, the alternative you rejected, the evidence from your own project, and the cost. Interviewers push on the last two.
- Use only measured numbers from the learner's own runs. Do not let the learner quote Anthropic's figures (15x tokens, 67% reduction) as their own results. Say "Anthropic reports".
- One question at a time, one follow-up that challenges the weakest part of the answer, then score. Score before looking at any model answer.
- Map each of the four roles to a different weighting: Agentic AI Engineer (loop, tools, MCP code), GenAI Engineer (RAG, eval), Agentic Automation Architect (design trade-offs, multi-agent justification), AI Engineering Lead (mentoring, decision records, risk). This mapping is my suggestion, not from MASTER.md.
- Include one "do not use multi-agent here" question, since MASTER.md says to avoid multi-agent when simpler designs fit.
- Include a production-debugging question built from the learner's own Lab 13 planted failure, and a security question built from their Lab 10 attack. Give a fallback scenario if those labs are not done.
- The pass mark is not defined in any source. The lesson writer must define a score threshold in the rubric.

### 7.A Added team advice (added 2026-11, deepening). None of this is from a source.

- Question bank size: write at least 5 questions per area (MCP, multi-agent, RAG, context, evaluation, security, production debugging, Claude Code and SDK, cost and performance, behavioural) with a 3-level follow-up ladder each, so re-runs can draw different questions. Tag each question with the role it fits.
- Convert verified facts into question stems, not answers. Example stems: "Walk me through the first three messages of an MCP connection." "Your tool needs the user's API key; how do you collect it?" (expects URL mode, fact 51). "Your RAG answers drop in quality after you add per-user permissions; why?" (expects the post-filter pitfall, fact 69). "Two prompts score 78% and 81% on 40 cases; is B better?" (expects SEM, paired comparison, facts 86 and 87).
- Multi-agent answers should name the failure-isolation choice (what returns to the parent, fact 62) and a cost cap (fact 63) before naming the pattern.
- Timeout cascade: no source read explains it. A reasonable answer to teach is that retries multiplied across layers (SDK retries x app retries x queue retries) plus long timeouts exhaust workers; fix with one retry layer, total deadline, jitter, and a circuit breaker. This is my reasoning; label it so in the lesson.
- Debugging drill order for incidents: check status page and error type, then `request_id`, then 429 `error_code`, then cache hit rate, then recent prompt or tool-schema changes (which invalidate caches, fact 77), then traces. This ordering is my suggestion.
- Behavioural questions for the Lead role: use a STAR-style structure (situation, task, action, result) plus "what I would do differently", based on the learner's own decision records. STAR is not documented in any source read here.
- Suites (my suggestion, not from the evals article): gate a release on the regression suite staying near its baseline, and treat the capability suite as a progress measure, not a gate. When a suite saturates, add harder tasks drawn from new real failures. Say aloud that these rules are yours; the article only gives the definitions in fact 89A.
- Statistics caution: Anthropic's SEM guidance (fact 86) assumes enough questions for the central limit theorem; with 20 to 50 tasks the interval will be wide. Teach learners to say that out loud.
- Re-check spec versions before each interview week; MCP, Claude Code settings and Agent SDK limits all changed within the last year.

## 8. Could not verify

- Any official or community interview rubric or pass criteria for the four roles. None was searched beyond the workspace; the rubric must be written by the lesson team.
- The contents of the 16.1 and 16.2 lessons (folders do not exist yet).
- The full text of the MCP security page at the exact 2025-06-18 URL versus the 2025-11-25 text it appeared to return.
- The last ~51,000 characters of the Claude "develop tests" page.
- Any production-debugging-specific official source (for example a postmortem). Facts 17 and 27 come from the multi-agent article only.
- Anthropic's own numbers (4x, 15x, 35/49/67%) were read as reported; I did not check the underlying experiments.

Added 2026-11-27 (deepening):
- (Resolved 2026-11-27) MCP `ToolAnnotations` field names and defaults are now confirmed from the 2025-11-25 schema page, read with `offset` 100000; see fact 46A.
- Release gating per eval suite (what pass rate blocks a release for capability versus regression suites): the evals article, re-read 2026-11-27, does not state it (fact 89A). Also not stated: concrete steps on saturation beyond "no signal for improvement", and any criterion for when exactly a capability task graduates beyond "high pass rates" after launch and optimization.
- The MCP `2026-07-28` lifecycle, caching and `server/discover` details: only the architecture page (earlier brief) and the Inspector page's mention of "legacy vs. modern" eras were read. The 2025-11-25 lifecycle was read in full.
- MCP "tool poisoning" and "rug pull" attacks: no spec page read names them; only `notifications/tools/list_changed` and the untrusted-annotations rule were found.
- Query rewriting (other than HyDE), RAG freshness and re-indexing, embedding-model choice: no official page opened.
- Retrieval versus answer metric definitions: the Ragas metrics list page gives names only; definitions not read.
- Long-context versus RAG beyond the 200,000-token rule, and the Claude context-window page: not opened.
- Dataset sizing beyond "20-50 tasks" and the statistical article's power-analysis mention (no numbers given); online eval design beyond the postmortem's commitments.
- Dual-LLM, CaMeL and similar injection defences: not opened (a 10.1 gap). (The indirect-injection definition and OWASP's least-privilege, human-approval and segregation mitigations are now covered by fact 102A, re-read 2026-11-27.)
- Claude Code `auto` mode classifier details, `bypassPermissions` protected paths list: linked pages not opened. Permissions page read in part (about the first 90 lines of a 92 KB result); hooks guide read in part (notification, formatting and file-protection sections).
- Claude Code skills, plugins, `canUseTool`, streaming input and hosting for the Agent SDK: not opened.
- Cost and performance beyond caching, token counting, rate limits and spend caps: Batches pricing discount, model-tiering and routing guidance not opened.
- Tracing, OpenTelemetry GenAI conventions and tracing tools for production debugging: not opened (module 9.5).
- Behavioural and leadership interview structure: no source opened; STAR is team advice only.
- A2A task state names beyond "Submitted, Working, Completed" and the A2A specification itself: only the overview page was read.
- Memory tool, context editing and prompt caching pages were each read only to character 100,000 where longer (caching 155,417; context editing 102,146); memory tool and token counting pages read in full.
- The OWASP pages returned processed summaries; quoted phrases are as returned by the tool.
