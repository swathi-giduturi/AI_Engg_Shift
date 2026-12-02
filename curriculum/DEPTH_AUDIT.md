# Curriculum Depth Audit

Date: 2026-11-27. This file is built from 13 module audits (modules 01, 02, 03, 04, 05, 06, 08, 09, 10, 11, 13, 15, 16), 87 topics in total. The findings are copied from those audits. Nothing new has been added. Where an auditor said a gap was their own judgement and not checked against the docs, that caveat is kept.

Rating keys:
- **Depth:** Deep / Adequate / Thin (how far the lesson goes into the mechanism).
- **Breadth:** Complete / Minor gaps / Major gaps (how much of the topic's full scope is covered).
- **Priority:** High / Medium / Low (how urgently the gaps need fixing).

---

## 1. Verdict in plain English

**Short answer: no, not every topic is covered in fine detail yet.** The course is complete in structure. Every audited topic has a lesson plus a lab, exercise, debug task, quiz, interview questions, rubric and solution. Most lessons go well below overview level: they give exact parameters, error codes, defaults and failure modes, with citations. But:

- **Depth:** 35 topics are Deep, 49 Adequate and 3 Thin (1.7 How LLMs work, 8.4 Vector databases, 10.8 Output guardrails).
- **Breadth:** no topic is rated Complete. 46 have Minor gaps and 41 have Major gaps.
- **Priority:** 32 topics are High priority, 41 Medium and 14 Low.
- **No code has been run.** Every audit reports that the lesson, lab and solution code is marked "Not run by the content team". Several API names and outputs are flagged as unverified. Running all samples (the audits suggest a small model such as Haiku) is needed before the content can be trusted as-is.
- **No cheat sheets exist** for any topic. The learner asked for them.
- **Common reasons for Major gaps:** lessons only cover what their source brief read, so they say "not covered" or "not verified" for important mechanisms. Statistics for comparing runs, prompt-injection / security threat models, production plumbing (async, rate limits, idempotency, observability) and senior-level system-design material are missing in many modules.

Strongest modules: 02 Claude API, 03 Claude Code, 10 Guardrails (mostly Deep). Weakest: 01 Foundations (8 of 9 topics have Major gaps), 16 Interviews (3 of 4 High priority) and the RAG core of 08 (8.3 to 8.5).

### Per-module table

| Module | Topics | Deep | Adequate | Thin | Complete | Minor gaps | Major gaps | High | Medium | Low |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 Foundations | 9 | 0 | 8 | 1 | 0 | 1 | 8 | 5 | 4 | 0 |
| 02 Claude API | 8 | 6 | 2 | 0 | 0 | 6 | 2 | 1 | 4 | 3 |
| 03 Claude Code | 5 | 3 | 2 | 0 | 0 | 4 | 1 | 1 | 2 | 2 |
| 04 Extending Claude Code | 5 | 1 | 4 | 0 | 0 | 3 | 2 | 2 | 1 | 2 |
| 05 MCP | 8 | 3 | 5 | 0 | 0 | 4 | 4 | 4 | 3 | 1 |
| 06 Agent SDK | 8 | 4 | 4 | 0 | 0 | 6 | 2 | 2 | 4 | 2 |
| 08 Context, memory, RAG | 8 | 3 | 4 | 1 | 0 | 5 | 3 | 3 | 2 | 3 |
| 09 Evaluation and observability | 5 | 0 | 5 | 0 | 0 | 3 | 2 | 1 | 4 | 0 |
| 10 Guardrails and security | 8 | 5 | 2 | 1 | 0 | 5 | 3 | 2 | 5 | 1 |
| 11 Cost and performance | 4 | 2 | 2 | 0 | 0 | 2 | 2 | 2 | 2 | 0 |
| 13 CI/CD and deployment | 10 | 5 | 5 | 0 | 0 | 4 | 6 | 4 | 6 | 0 |
| 15 Cloud, compliance, leadership | 5 | 1 | 4 | 0 | 0 | 2 | 3 | 2 | 3 | 0 |
| 16 Interviews and public proof | 4 | 2 | 2 | 0 | 0 | 1 | 3 | 3 | 1 | 0 |
| **Total** | **87** | **35** | **49** | **3** | **0** | **46** | **41** | **32** | **41** | **14** |

### One-line verdict per module (from the auditors)

- **01 Foundations:** solid at an accurate beginner to early-intermediate level; not ready for a senior interviewer as-is. Strongest: 1.4, 1.8, 1.5. Weakest: 1.7 (model as a black box) and 1.3 (no $ref/$defs/combinators/descriptions).
- **02 Claude API:** high quality. 2.1–2.4 and 2.6 are senior-ready after small additions; 2.5 needs production streaming; 2.7 and 2.8 need real expansion.
- **03 Claude Code:** strong. 3.1, 3.3 and 3.5 close to senior level; 3.2 has thin sources in places; 3.4 is the weakest (teaches only the `permissions` block, no sandboxing).
- **04 Extending Claude Code:** carefully sourced. 4.1 Skills strongest. 4.4 Hooks and 4.5 Plugins already lag the current docs (34 hook events; many marketplace source types).
- **05 MCP:** much stronger than average, down to wire level; 5.6 and 5.2 near senior level. 5.3, 5.7 and 5.8 not ready for a senior interviewer. Elicitation, Tasks extension, rate limiting and tool poisoning missing.
- **06 Agent SDK:** deep on mechanisms; breadth against the official SDK docs is the problem (skills, canUseTool, streaming input, hosting, secure deployment). 6.1–6.3 not senior-ready as-is.
- **08 Context, memory, RAG:** very uneven. 8.1 and 8.2 near senior level; 8.6 and 8.7 solid; 8.3, 8.4 and 8.5 are the weak core.
- **09 Evaluation and observability:** solid mid-level module; no statistics anywhere; 9.4 strongest; 9.5 thin on metrics and tracing tools.
- **10 Guardrails and security:** needs targeted additions, not a rewrite. Fix 10.8 and the ASI / injection-pattern breadth in 10.1 first.
- **11 Cost and performance:** 11.1 and 11.3 close to senior level; 11.2 and 11.4 need routing, statistics and reliability-engineering material.
- **13 CI/CD and deployment:** careful and well sourced, but the "D" in CI/CD is never automated; SRE material missing; a confirmed accuracy defect in 13.10 (paths filter plus required check).
- **15 Cloud, compliance, leadership:** honest and sourced; 15.1 and 15.3 best; gaps in private networking, regulation beyond GDPR, quantified architecture qualities and leadership.
- **16 Interviews and public proof:** honest but narrow for a senior target; small question banks; module lab reuses already-practised problems.

---

## 2. Priority fix list

### 2a. High priority (32 topics)

#### 1.2 Type hints and data models (Adequate / Major gaps)
Missing subtopics:
- Nested models and lists of models (validation location paths for nested errors)
- Discriminated / tagged unions (Field(discriminator=...)), central to modelling tool calls and message content blocks (judgement)
- Union validation modes (smart vs left_to_right)
- Programmatic access to errors: ValidationError.errors(), error_count(), json()
- Field metadata that flows into JSON Schema sent to an LLM: description, title, examples, alias/validation_alias/serialization_alias
- Serialization details: model_dump(mode='json'), exclude/include, exclude_none, by_alias, round-tripping
- Enums (str Enum) vs Literal
- Comparison with dataclasses, TypedDict, NamedTuple and when to use each
- Static type checking with mypy/pyright, Protocol, TypeVar/generics, Callable, Any vs object
- Computed fields, model_copy/update, model_construct (skips validation)
- Field constraints ge/le/min_length/pattern
- SecretStr/SecretBytes for secret-bearing fields (would tie into 1.6)
- Performance and TypeAdapter (only appears in 1.3)

Shallow sections:
- Section 6: PydanticCustomError, AfterValidator reuse and frozen mentioned in one line each with no example
- Section 7 Alternatives: no real comparison with dataclasses/attrs/msgspec
- Section 3.7 validators: only 'after' mode exemplified; model validators not demonstrated

#### 1.3 JSON and JSON Schemas (Adequate / Major gaps)
Missing subtopics:
- $ref and $defs (reuse and recursion)
- Composition keywords: anyOf, oneOf, allOf, not
- const, if/then/else, dependentRequired/dependentSchemas
- Annotation keywords title, description, examples, default (judgement: most important omission for R2)
- unevaluatedProperties (named only)
- Nullable patterns in 2020-12 (type list vs anyOf with null) and how generators emit them
- Provider subsets of JSON Schema for tool input / structured outputs, with no forward warning
- Partial / streamed JSON parsing (needed for streaming tool input in 2.5)
- json module options: default=, sort_keys, ensure_ascii, indent, separators; Decimal/large int precision; datetime serialization
- JSON Lines (JSONL) for logs/eval datasets
- JSON Pointer / json_path semantics (left unverified)
- Behaviour of bool vs integer in jsonschema left to lab

Shallow sections:
- Sample 2 (Pydantic-generated schema) is a single list[int] example; no generated schema for a real model with $defs
- Section 7 Alternatives: no other validators (fastjsonschema) or performance
- Section 6: tool-schema advice limited to additionalProperties:false

#### 1.4 Async Python (Adequate / Major gaps)
Missing subtopics:
- Cancellation semantics in depth: re-raising CancelledError, cleanup in finally/async with, uncancel(), what a cancelled TaskGroup does to children; shield() only named
- asyncio.as_completed
- asyncio.wait with FIRST_COMPLETED / FIRST_EXCEPTION (only named)
- asyncio.Queue producer/consumer and bounded worker pools
- Async iteration: async for, async generators, __aiter__/__anext__ (prerequisite for 2.5; zero mentions)
- Writing async context managers (__aenter__/__aexit__, asynccontextmanager)
- Reading individual exceptions from an ExceptionGroup (.exceptions, split, subgroup)
- Running async code where a loop already runs; sync/async bridging (run_coroutine_threadsafe)
- contextvars for per-request context/tracing
- Rate limiting beyond concurrency caps (token bucket vs semaphore)
- Event, Lock and Condition primitives; race conditions on shared state
- Alternatives: anyio/trio

Shallow sections:
- Section 3.10/6 blocking code: run_in_executor and process pools given one paragraph, no example
- Section 6 semaphore: no semaphore vs per-second rate limits discussion
- Sample B: timeout inside a TaskGroup left as a lab question

#### 1.5 Calling HTTP APIs (Adequate / Major gaps)
Missing subtopics:
- httpx.AsyncClient (async not covered; module lab uses to_thread)
- Streaming responses: client.stream(), iter_bytes/iter_lines, Server-Sent Events format
- Idempotency: safe/idempotent methods, retrying POST, Idempotency-Key header
- HTTP methods beyond GET/POST and their semantics
- Authentication schemes in headers (Bearer, x-api-key, Basic, OAuth token refresh)
- Pagination patterns (cursor/offset, Link header)
- Connection pool limits (httpx.Limits), keep-alive, HTTP/2
- A total deadline for a request (only solved in the module lab via asyncio.timeout)
- TLS verification, custom CA bundles, proxies
- Rate-limit headers and request-id correlation headers
- Compression, Content-Length, large uploads (multipart, files=)
- Event hooks / transports for logging and tracing
- requests library comparison (docs not opened)
- Which exception r.json() raises on bad JSON (left to lab)

Shallow sections:
- Section 7 Alternatives: requests, RESPX, pytest-httpx named but not opened
- Section 6 Observability: elapsed only, no request-id/trace propagation
- Section 4 outcome table: retry policy for network errors (ConnectError) left undecided

#### 1.7 How LLMs work (Thin / Major gaps)
Missing subtopics:
- Transformer internals: token embeddings, positional information, self-attention, layers, feed-forward blocks
- Logits and log-probabilities
- Inference mechanics: prefill vs decode, KV cache, TTFT vs tokens/sec, why output tokens cost more, why long context costs more
- Attention cost growth with context length (link to context rot in 1.8)
- Post-training beyond RLHF: SFT/instruction tuning, RLAIF/Constitutional AI, DPO; reward hacking; sycophancy
- Reasoning/extended-thinking models: thinking tokens, effort settings, cost/latency trade-off
- In-context learning (why few-shot in 1.9 works)
- Other decoding: beam search, repetition/frequency/presence penalties, min-p, seeds and determinism
- Root causes of non-determinism at temperature 0 (judgement)
- Hallucination taxonomy, calibration, why RAG and citations help
- Embeddings as a concept (8.3 builds on it)
- Model families and size/quality/cost trade-offs, mixture-of-experts (judgement)

Shallow sections:
- Section 3.1: parameters glossed in one sentence; nothing on how training updates them
- Section 4 Diagram 2: tokenizer-to-model step simplified; token IDs unexplained
- Section 3.4: RLHF in two bullets
- Stop condition: how the model emits an end-of-turn token not covered

#### 2.7 Thinking, vision, citations (Adequate / Major gaps)
Missing subtopics:
- Thinking with tool use: keeping thinking blocks and signatures in the agent loop (lesson says not covered)
- Interleaved thinking between tool calls; between_tools updates as thinking blocks
- redacted_thinking blocks
- Multi-turn thinking: earlier turns' thinking blocks, effect on context and cost
- Streaming thinking (thinking_delta, signature_delta) with display modes
- Effort as a cost lever on its own (only an optional lab step)
- Images: base64 and Files API code, several images, image in tool_result, preprocessing, OCR vs vision trade-offs
- Files API: upload once and reference by file_id; lifecycle and cost
- Other citable sources: plain-text documents, custom content documents, search_result blocks; citations_delta in streaming
- PDF via url and file sources, splitting large PDFs, caching a large document across questions

Shallow sections:
- Section 5 Part 3 Images: one paragraph, no runnable code
- Section 7: legacy manual mode and 'Not covered' list admit major omissions
- Section 8: compressed table with no symptom-to-fix walkthroughs

#### 3.4 Settings and permissions (Adequate / Major gaps)
Missing subtopics:
- Sandboxing: `/sandbox` and the `sandbox` settings for filesystem and network isolation of Bash (deferred entirely to 10.5; key names auditor's judgement)
- The rest of settings.json: `env`, `model`, `apiKeyHelper`, `hooks`, `statusLine`, `cleanupPeriodDays`, `attribution`/`includeCoAuthoredBy`, `outputStyle`, `enableAllProjectMcpServers` and MCP allow/deny lists, `disableAllHooks`, `allowManagedHooksOnly`
- How managed settings are delivered (paths per OS, MDM/plist/registry, server-managed); `allowManagedPermissionRulesOnly` and `permissions.denyInsteadOfPrompting`
- List of actions that no mode auto-approves under bypassPermissions (not read)
- Auto mode in depth: classifier inputs, default blocks, trusted environments, model requirements
- Rule forms for other tools: `Agent(name)`, `Skill(name)`, `WebFetch(domain:...)`, MCP server/tool rules, `WebSearch`
- How `--allowedTools`, `--disallowedTools`, `--tools` relate to settings rules (taught in 3.5)
- Settings via environment variables; Agent SDK `setting_sources`
- Audit logging of permission decisions (OpenTelemetry events and metrics)
- PreToolUse hook `permissionDecision` as a programmable permission layer

Shallow sections:
- `/permissions` UI and the exact denied-Bash message are unconfirmed
- `defaultMode` JSON sample came from a summary, not verbatim
- Shortest lesson in the module (about 5,400 words), fewest interview questions (5)

#### 4.4 Hooks (Adequate / Major gaps)
Missing subtopics:
- PreToolUse `updatedInput` (rewriting tool input); not mentioned anywhere in the module
- `additionalContext` from SessionStart and UserPromptSubmit (confirmed in docs, incl. 10,000-character spill-over)
- UserPromptSubmit blocking and prompt-validation patterns
- PermissionRequest hook decisions (named only)
- Universal JSON fields `continue: false`, `stopReason`, `systemMessage` (confirmed in docs)
- async and asyncRewake command hooks (confirmed in docs)
- Prompt-based (`type: prompt`) and http hooks: only rated, no example
- The full event list: live reference has 34 events; lesson names about 12
- The per-event exit-2 behaviour table (not seen)
- Hooks in skill and subagent frontmatter (scoped hooks, `once`)
- Robust command parsing (tokens, `bash -c`, `sudo`, variable expansion, why regex denylists fail)
- Matching MCP tool calls in practice (`mcp__server__.*`)
- Hook environment variables beyond CLAUDE_PROJECT_DIR
- Audit-grade logging: structured JSONL, redaction, log rotation (deferred to 10.7)

Shallow sections:
- Section 3.2 Hook events: a table of 8 plus 'many more exist'
- Section 3.6 Handlers: four of the five types only rated
- Section 5 Part 3: no example of a linter/test check that exits 2 on PostToolUse
- Section 10: reference page and debug section only partly read

#### 4.5 Plugins (Adequate / Major gaps)
Missing subtopics:
- Marketplace source types other than relative path: `github`, `git-subdir`, `url`, `archive`, `npm`, `command`, and `ref`/`sha` pinning (confirmed in docs)
- Team/organisation rollout: `enabledPlugins` and marketplace declarations in committed settings; plugins/org.md
- Hosting and maintaining a marketplace: private-repo access, auto-update, renaming/removing entries
- Bundling an MCP server (`.mcp.json`) or an LSP server in a plugin
- `bin/` executables on PATH and `userConfig` / plugin options (one mention each)
- Plugin relevance suggestions and the plugin loading reference
- Plugins in the Agent SDK (judgement: pointer to module 6 needed)
- Supply-chain review procedure for third-party plugins
- Plugin testing in CI (`claude plugin validate --strict`, `claude plugin eval`)

Shallow sections:
- Section 6 Real-world use: one paragraph on team sharing, no settings snippet
- Section 7 Versioning: brief, no semver or changelog practice
- The 4.5 exercise is the smallest in the module (1,045 words)

#### 5.3 Build an MCP server (Adequate / Major gaps)
Missing subtopics:
- Structured output / outputSchema as a first-class design
- Non-text tool results: ImageContent, AudioContent, ResourceLink, EmbeddedResource
- Context object, lifespan hooks and dependency injection (Context appears only in 5.8)
- Write/mutating tools: idempotency, destructiveHint/idempotentHint, confirmation, partial failure
- Tool naming rules from the current spec and icons
- Current-spec tools page: 5.3 cites 2025-06-18, so the invalid-arguments classification is left as an open contradiction (auditor's recollection of SEP-1303, not confirmed)
- JSON Schema 2020-12 support, $ref resolution, schema portability
- Tool description engineering for model selection beyond one paragraph
- Rate limiting and access control: spec MUSTs stated, no implementation
- TypeScript SDK equivalent
- Server-side pagination of tools/list and deterministic ordering for prompt-cache hits

Shallow sections:
- Section 3.5 spec vs SDK disagreement on invalid arguments: left to the learner
- 'Structured output' alternatives row: read only through a summary
- Security duties paragraph: four MUSTs with no code

#### 5.5 Build an MCP client (Adequate / Major gaps)
Missing subtopics:
- Multi-server routing actually built (prefixing, name-mapping back, session group)
- Mapping non-text content into Claude tool_result content blocks
- Validating structured_content against output_schema on the client
- Handling resultType 'input_required' (MRTR) and inputResponses, incl. elicitation
- Client use of resources and prompts (read_resource, get_prompt)
- Reacting to tools/list_changed via subscriptions/listen
- Per-call timeouts and cancellation implemented
- AsyncAnthropic (prototype blocks the event loop with the sync client)
- Alternatives: Messages API MCP connector and Agent SDK MCP support
- Human approval gate before sensitive calls and an audit log

Shallow sections:
- Section 6 'More than one server': one paragraph, no design
- 'Structured results': validation mentioned but not shown
- Streamable HTTP client options: one dense bullet

#### 5.7 MCP testing and security (Adequate / Major gaps)
Missing subtopics:
- Tool poisoning, rug pulls and tool shadowing (removed as 'unverified')
- Indirect prompt injection through tool and resource results; the 'lethal trifecta'
- Rate limiting and quotas (spec MUST, never implemented or tested)
- Automated HTTP-layer tests (ASGI/httpx test client for 401/403/421/Origin)
- Schema/contract regression tests on tools/list
- Property-based or fuzz testing of tool inputs and URI templates
- Supply-chain security: pinning, MCP Registry/publisher verification, signed artifacts, dependency scanning
- Sandboxing local servers
- Command injection and path traversal in tools that shell out or touch files
- Audit logging with caller identity; mocking downstream APIs
- Testing elicitation/MRTR requestState tampering

Shallow sections:
- Group 5 (tool poisoning) reduced to a disclaimer
- Rate limiting: 'hard to cover in one lesson'
- Confused deputy and SSRF practice are plain-function sketches

#### 5.8 Advanced MCP protocol (Adequate / Major gaps)
Missing subtopics:
- Elicitation (not deprecated; form and URL modes; runs through MRTR inputRequests)
- MRTR built end to end
- Tasks extension (io.modelcontextprotocol/tasks)
- Extensions mechanism (capabilities.extensions)
- Cancellation: stdio vs stream close, server cleanup, no resumability
- Per-request log level (io.modelcontextprotocol/logLevel)
- subscriptions/listen built and consumed
- Server-minted state handles (SEP-2567)
- OpenTelemetry trace-context propagation in _meta
- Caching hints ttlMs/cacheScope

Shallow sections:
- Section 3.8 MRTR: concept only; SDK path for MRTR sampling unconfirmed
- Section 5 stateless wire view: illustration only
- Many SDK behaviours rely on summaries (mode='legacy', NoBackChannelError, stateless_http placement)

#### 6.1 Agent SDK basics (Deep / Major gaps)
Missing subtopics:
- can_use_tool / canUseTool callback: signature, PermissionResultAllow/Deny, updated_input (named 5 times, never shown)
- query() vs ClaudeSDKClient: streaming input, interrupt(), follow-up messages
- system_prompt: claude_code preset vs custom, preset plus append
- model, fallback_model, effort/thinking, cwd/add_dirs only listed; no current model ID verified
- include_partial_messages / StreamEvent and streaming output
- ToolsPreset form of tools; the ask rule category never shown
- The sandbox settings option; no pointer to secure-deployment
- The auto permission mode (classifier) limits
- Hosting: CLI subprocess, resources, concurrency, multi-tenant isolation
- Troubleshooting: CLI fails to start, oversized tool message, exception class names

Shallow sections:
- 3.6 Options: only 7 fields explained
- 6 'Changing permissions during a run': one sentence
- 7 Limits: bypassPermissions root/sudo mentioned but not explored

#### 6.2 SDK tools, MCP and hooks (Adequate / Major gaps)
Missing subtopics:
- Skills in an SDK agent: not covered at all (setting_sources, 'Skill' tool, controlling invocation, plugins loading skills, AgentDefinition.skills); 'skill' absent from all ten 6.2 files
- Hooks that modify input (updatedInput), additionalContext / systemMessage, continue and stopReason
- Worked examples for UserPromptSubmit, Stop, SubagentStop, PreCompact, PermissionRequest
- Hook vs canUseTool vs permission rules as one design decision; 'ask' and 'defer' not explained
- MCP over HTTP/SSE with auth headers and OAuth; needs-auth resolution
- Tool search (deferred schemas) for large tool sets
- Tool design quality (descriptions, schemas, how many tools is too many)
- MCP resources and prompts from an SDK agent
- Validating tool input and SSRF in custom tools (fetch_data fetches any URL)
- Unconfirmed: PostToolUse input contents; hooks with query() vs ClaudeSDKClient

Shallow sections:
- 3.6 hook events table: only 3 events explained
- 3.8 How a hook blocks: only deny explained
- 6 Server config in .mcp.json: one paragraph

#### 8.3 Embeddings (Adequate / Major gaps)
Missing subtopics:
- How embedding models work: encoder, pooling, contrastive training with in-batch and hard negatives
- Model selection with benchmarks (MTEB retrieval) vs evaluating on your own data
- Symmetric vs asymmetric retrieval; why query prefixes exist
- Scores are not calibrated (absolute thresholds not portable; anisotropy)
- Token limits and silent truncation; the truncation parameter
- Batching limits, rate limits, retries, throughput, cost estimation
- Known weaknesses: negation, numbers, rare entities, codes, multilingual, domain shift
- Fine-tuning embeddings; re-embedding and migration when switching models
- Sparse vs dense representations (sets up 8.7)

Shallow sections:
- 3.7: explaining a rank is team advice only
- Section 7: 'when not to use' is three bullets of team judgement
- Context-limit units and the Qwen local route unverified

#### 8.4 Vector databases (Thin / Major gaps)
Missing subtopics:
- How HNSW works inside (layered graph, greedy descent, M/ef trade-offs, insert/delete cost)
- Other ANN index families: IVF, PQ/SQ, DiskANN, flat
- Filtered search strategies: pre- vs post-filtering vs filter-aware traversal (unverified for Chroma)
- Multi-tenancy and access control (needed by Project 3, 12.2)
- Scaling and operations: sharding, replication, persistence/WAL, backups, consistency, rebuild, memory sizing
- Hybrid and sparse support inside the database (links to 8.7)
- Choosing a product: pgvector vs dedicated vs managed
- Benchmarking recall@k vs latency percentiles and QPS; ann-benchmarks
- Batch ingestion throughput; embedding versioning/migration

Shallow sections:
- 3.8 HNSW: 'the lesson does not explain the internals'
- Section 4 diagram: filter/index order and update timing are 'team's reading; not sourced'
- Distance direction left as a lab test
- Section 6 'Real-world use' mostly team advice

#### 8.5 RAG pipeline (Adequate / Major gaps)
Missing subtopics:
- Chunking beyond fixed word windows: recursive, structure-aware, semantic, sentence windows, parent-child, late chunking; token-based sizing
- Document ingestion: PDF, HTML, tables, OCR, cleaning, deduplication, metadata extraction
- Query-side techniques: rewriting/expansion, multi-query, HyDE, decomposition, routing
- Prompt building: chunk order (lost in the middle), dedup, metadata, conflicting/outdated sources
- Detecting 'no relevant result' instead of always returning k chunks
- Incremental re-indexing and freshness
- Prompt caching of retrieved context, latency budget, streaming cited answers (citations_delta not read)
- RAG vs long context vs fine-tuning decision framework
- Advanced patterns named: GraphRAG, RAPTOR, multimodal RAG
- Defence against prompt injection in retrieved chunks

Shallow sections:
- 3.2 Chunking: one paragraph
- 3.4 Top-k: two vendor citations
- Section 6 Security: one bullet
- Later Citations page parts (PDF, streaming) not read

#### 9.5 Observability and tracing (Adequate / Major gaps)
Missing subtopics:
- Metrics as a signal: no SDK metric names, OTel instrument types, histogram buckets, temporality, RED/golden signals, GenAI metrics
- Trace sampling: head vs tail, keeping error traces, cost trade-offs (absent entirely)
- Structured logging in Python and injecting trace_id/span_id into logs
- Context propagation beyond TRACEPARENT: W3C format, baggage, async, HTTP/queue, MCP, span links
- Collector processing: batch, memory_limiter, redaction processors, multi-backend routing
- Cardinality and attribute hygiene
- Tracing-tool landscape (LangSmith, Phoenix, Braintrust, Datadog, Honeycomb vs Langfuse)
- Linking evaluation to observability (scores/feedback on traces, online eval, trace to eval task)
- GenAI events/exception conventions and invoke_agent client span (unread)
- Retention, access control, PII redaction policy for telemetry

Shallow sections:
- 3.1 Metrics row: a single table cell; no metric named, emitted or queried
- 6 Alerting: one sentence deferring to 13.8
- 7 Alternatives: Langfuse only; pricing not checked

#### 10.1 Agent threat model (Adequate / Major gaps)
Missing subtopics:
- ASI05 to ASI10 given by name only; full ASI document not opened
- LLM07, LLM08, LLM09 have no meaning; LLM04/LLM10 one line each
- Tool-description poisoning and MCP 'rug pull' explicitly excluded (contradicts 10.2)
- Exfiltration channels other than a send tool: markdown image/link URLs, DNS, fetch-tool URLs, shared files
- Payload techniques: encoded/obfuscated, Unicode tags, hidden HTML/CSS, text in images, multi-turn/delayed triggers, transformed secrets
- Architectural defences: dual-LLM, CaMeL, plan-then-execute, action-selector
- Standard threat-modelling methods: DFDs, STRIDE, attack trees, risk scoring
- Memory and RAG poisoning; injection spreading between agents
- Real incident case studies (none cited)

Shallow sections:
- 3.8 OWASP LLM list one-liners (several 'no summary given')
- 3.9 OWASP agentic list (six of ten rows name only)
- 6. Classifier screening of tool output: design only
- Part 4 attack suite: 3 cases, one payload text, placement only

#### 10.8 Output guardrails (Thin / Major gaps)
Missing subtopics:
- Staying on topic (topical/scope guard), listed in the ROADMAP row; not covered anywhere
- Improper output handling downstream: HTML/XSS, markdown image/link exfiltration, output in SQL/shell/eval/paths, validating structured output
- Secret/credential detection in outputs; system prompt leakage (LLM07)
- Custom Presidio recognizers, per-entity thresholds, non-US/non-English PII, AnonymizerEngine API
- Guardrails on streaming output and latency budget
- Harmful-content/policy classifiers with code
- Comparison with guardrail frameworks/services (NeMo, Guardrails AI, Llama Guard, LLM Guard, Bedrock, Azure)
- Input guardrails (jailbreak screening): no topic covers them
- Judge calibration assumed from 9.2, not practised

Shallow sections:
- 3.6 Policy check and model screen (one paragraph)
- 6. Real-world use (short bullet list)
- 7. Limits: frameworks 'not verified'
- 5.5 hook scrub: field names are unverified guesses

#### 11.2 Model selection (Adequate / Major gaps)
Missing subtopics:
- Dynamic routing and cascades (router per request; escalate cheap to expensive)
- Statistical decision-making: runs/cases needed, binomial CIs, paired comparison, false-pass risk ('2 points below' unworkable at 3 x 3)
- Latency as a selection criterion with numbers (TTFT, OTPS); prototype measures none
- Per-model tool_choice restrictions for forced tool use (11.4 states them; 11.2 does not)
- Extended/adaptive thinking settings as a third lever
- Using the Models API capabilities object in code
- LLM-as-judge grading for open-ended steps; calibration and bias
- Fine-tuning/distillation and prompt-optimisation as alternatives (judgement)
- Multi-provider selection and gateway/fallback routing (Emerging)

Shallow sections:
- 3.6 Pass rule: one sentence, no noise or sample size
- 6 'Forced tool use also needs checking per model': not covered
- 7 Orchestrator and advisor pairings: no code or design guidance
- Section 5 prototype: one-call step without tools; multi-call tool step only in prose

#### 11.4 Diagnosing failures, retries, fallbacks (Adequate / Major gaps)
Missing subtopics:
- Prompt fixes (title promises them; no prompt-engineering source)
- Idempotency and retry safety for side-effect tools
- Fallbacks for non-refusal failures (529, timeout, degraded mode, cached answers, human handoff)
- Circuit breakers, token-bucket concurrency control, total time/cost budgets; jitter never coded
- Retrying on invalid model output (validate, then re-prompt)
- Streaming error handling (resume/restart)
- Statistical significance of before/after
- LLM-as-judge grader failures and calibration
- Regression gating in CI (deferred to 13.10)
- Retry status for 402, 404, 413 'not stated'; error list not fully read
- Production reliability metrics: error-rate SLOs, fallback-rate alert, request_id correlation

Shallow sections:
- 3.5 'About prompt fixes': one paragraph deferring to 1.9
- 3.7 Fallbacks beyond refusal: team advice only
- Step 5 fallback code returns None (placeholder)
- 6 Jitter and total time budget: prose only

#### 13.6 Cloud identity and cost (AWS) (Adequate / Major gaps)
Missing subtopics:
- CI-to-cloud OIDC federation (GitHub Actions to AWS role, sub-claim conditions, configure-aws-credentials)
- The Condition element and key condition keys; confused-deputy problem
- A secrets store (Secrets Manager / SSM) and KMS basics
- CloudTrail auditing of the service identity
- Multi-account structure and IAM Identity Center
- Availability Zones, data residency, region choice for model access
- Cost Anomaly Detection, cost allocation tags, per-service attribution
- Admitted basics: role ARN format, delete/cleanup commands, complete budget.json
- Azure and Google equivalents (13.7 switches to Google Cloud)

Shallow sections:
- Section 6 'For your pipelines': one sentence deferring OIDC
- Part 6 budget: budget.json not shown
- Clean-up: 'look them up in the lab'

#### 13.7 Deploying (Cloud Run) (Deep / Major gaps)
Missing subtopics:
- Automated deployment from CI (build/push, Workload Identity Federation, gated deploy, automatic canary promotion/rollback)
- Readiness probe (exists, not covered)
- Agent runtime limits: request timeout, concurrency per instance, min instances/cold starts, CPU allocation, streaming/SSE
- Stateful Streamable HTTP MCP sessions across autoscaled instances
- Rollback of non-code changes (prompts, model ID, tool schemas; feature flags; expand/contract migrations)
- Blue/green vs canary; automated rollback criteria
- Infrastructure as code
- Custom domains, ingress settings, VPC egress for private tools
- No other host covered (ECS/Fargate, App Runner, Kubernetes)

Shallow sections:
- Part 3 health check is 'design only' in the lesson
- Traffic behaviour when a plain deploy fails its startup probe: unknown
- Cloud Run IAM auth vs the 5.6 bearer check: unknown

#### 13.8 Monitoring and alerting (Deep / Major gaps)
Missing subtopics:
- SLIs, SLOs, error budgets, multi-window multi-burn-rate alerting
- Multi-instance correctness: histogram_quantile without sum by (le)
- Dead-man alert expression (absent(), up == 0)
- Recording rules, cardinality management, native histograms
- Dashboards (Grafana) and hosted monitoring for the Cloud Run service
- Agent-specific signals: tokens/cost per request, turns per run, tool-call error rate, max_turns hits, cache hit rate, retries, 529 share
- Online quality monitoring (sampled evals, LLM-judge, user feedback)
- Alertmanager routing, inhibition, silences, on-call tools
- OTel metrics push vs scrape; exemplars

Shallow sections:
- 'On a hosted platform': states no facts available
- Saturation: no metric
- Routing and notification: no complete Alertmanager config

#### 13.10 Eval gates in CI (Adequate / Major gaps)
Missing subtopics:
- **Accuracy defect (confirmed):** recommends a paths filter together with a required eval check; path-skipped workflows leave the check Pending and block merges. No workaround taught
- Drift tracking (in the ROADMAP title) absent
- Statistics: pass@k vs pass^k, CIs/bootstrap, sample size, per-task regression detection
- Gating on latency and cost (gate.py checks only pass count)
- LLM-as-judge graders in CI and grader drift
- Posting eval diffs as PR comments; deliberate baseline-refresh workflow
- Record-and-replay / caching responses; Batch API skipped
- Eval frameworks in CI (promptfoo, Inspect, Braintrust)

Shallow sections:
- 3.6 Noise: tolerance is 'a team choice' with no method
- Alternatives: Batch API 'not covered here'
- Job-level timeout unverified

#### 15.2 Claude on Vertex AI (Adequate / Major gaps)
Missing subtopics:
- Service accounts and production identity (Cloud Run/GKE, Workload Identity Federation, impersonation)
- Environment variables the client reads (admittedly unknown)
- VPC Service Controls and Private Service Connect
- CMEK and Vertex data-governance/retention (falls between 15.2 and 15.3)
- Cloud Audit Logs for aiplatform
- Quota mechanics, 429 RESOURCE_EXHAUSTED, retries, increases
- Vertex token counting and batch prediction (not confirmed)
- Prompt caching and thinking specifics on Vertex
- Contents of the Anthropic-managed offering (feature list partly read)
- Terraform/IaC for setup

Shallow sections:
- Section 6: identity covers only 'no API key'
- Logging: no destination, enabling or retention detail
- 'Not verified' list: forced tool_choice, env vars, quotas page, pricing page

#### 15.4 Enterprise architecture (Adequate / Major gaps)
Missing subtopics:
- The deployment layer (no source covered it): versioning prompts/models/tools, canary/shadow/rainbow, rollback, environment promotion
- Availability and scale: SLOs/SLIs, error budgets, failover across providers/regions, capacity planning against TPM/RPM, back-pressure, graceful degradation
- Quality attribute scenarios (ATAM style)
- Architecture description standards (C4, arc42)
- Multi-tenancy and isolation
- Platform components: LLM/AI gateway, MCP gateway/tool registry, prompt registry, agent registry and identity
- Threat modelling as an architecture input
- Idempotency, exactly-once, durable execution
- Event-driven and async agents
- Build vs buy / managed-service choice as a standard ADR
- Governance processes: review board, fitness functions, versioning the reference architecture
- Y-statement ADR format (named, not taught)

Shallow sections:
- 3.1 'Reference architecture' defined with no source; nine layers not from a published reference
- 3.3 Quality requirements: pillars listed by name; AWS GenAI Lens intro page only
- Section 6: reliability/security bullets from one Azure page, no numbers

#### 16.1 Python coding interviews (Deep / Major gaps)
Missing subtopics:
- Jitter implementation and a total-time budget/deadline (Sample 4 omits both)
- Honouring retry-after in a hand-written retry
- Idempotency and idempotency keys when retrying side-effecting tools
- Circuit breaker and token-bucket rate limiter problems
- asyncio.Queue producer/consumer, worker pools, graceful shutdown
- Streaming: SSE/stream events, input_json_delta accumulation, cut-off streams
- Tool input validation against input_schema before dispatch
- tool_choice and disable_parallel_tool_use as levers
- Context/token-budget problems: trimming history while keeping tool_use/tool_result pairs
- Robust JSON extraction (raw_decode, repair vs re-ask, structured outputs)
- Testing practice: pytest, fixtures, parametrize, mock/AsyncMock
- Typing and code-quality signals; Big-O note
- Generic Python screen topics (collections, generators, context managers, retry decorators)

Shallow sections:
- Sample 4 / 3.7: jitter, total cap and retry-after named but not implemented
- Section 6 observability: one line on ANTHROPIC_LOG
- Section 7: asyncio.wait FIRST_COMPLETED and as_completed not covered

#### 16.2 Agentic system design (Adequate / Major gaps)
Missing subtopics:
- Money and latency estimation (no prices, no latency budget, no rate limits/throughput)
- Cost levers: prompt caching, Message Batches, model tiering, token budgets
- Runtime architecture: queues, durable execution, state/checkpoint storage, idempotent side effects, stage timeouts
- Human-in-the-loop design detail
- Tool and integration layer: MCP boundary, tool auth, sandboxing, egress control
- RAG design depth (chunking, hybrid + rerank, freshness, ACL filtering, citations)
- Memory design
- Reliability: provider fallback, multi-region, degraded modes, SLOs, load shedding, cost circuit breakers
- Observability specifics (OTel GenAI conventions, online eval sampling, alerting)
- Data governance and compliance in design (cross-link to module 15)
- Claude-specific building blocks as design options (Agent SDK vs raw API vs Managed Agents; Claude Code features)
- Pulling notes from modules 1–15 (current sheet is one page from 3 articles)
- More canonical prompts with worked answers

Shallow sections:
- 6.2 cheat sheet: no caching, batch, model choice, MCP, auth, latency or numbers
- Step 2 Estimate: tokens only ('no money figure')
- Failure-mode table: one-line detection, no mitigation column
- 4.2 default architecture: no state store, queue, tool gateway or secrets manager

#### 16.3 Mock interviews (Adequate / Major gaps)
Missing subtopics:
- Question bank size: about 19 questions across 7 areas; re-runs redraw the same questions
- MCP: lifecycle/capabilities, resources vs tools, elicitation, tool annotations, HTTP auth flow, Inspector, versioning
- Multi-agent: handoffs vs orchestrator-workers, shared state, A2A, failure isolation, cost/effort, SDK subagents
- RAG: chunking, embedding choice, HNSW, RRF, query rewriting/HyDE, ACL filtering, retrieval vs answer metrics, freshness
- Context engineering: caching mechanics, tool result clearing, token counting, long-context vs RAG, system prompt, memory tool
- Evaluation: dataset sizing, statistical confidence, regression vs capability suites, online eval, judge bias
- Security: indirect injection, least privilege, sandboxing, approvals, secrets, Claude Code permission modes/hooks, exfiltration; six OWASP items name only
- Production debugging: traces, non-determinism, regressions, 429/529 incidents, cost spikes, timeout cascades, postmortems
- Claude Code / Agent SDK area entirely missing
- Cost and performance area missing
- Behavioural and leadership questions for the Lead role

Shallow sections:
- 6.3 RAG: two questions from one article
- 6.6 Security: one question; OWASP definitions for 4 of 10 only
- 6.7 Production debugging: facts from two articles
- Section 5: only two worked examples

### 2b. Medium priority (41 topics)

#### 1.1 Python environment (Adequate / Major gaps)
Missing: pyproject.toml / PEP 621 as the modern standard (only named); lockfiles and reproducibility (uv.lock, pip-tools, --require-hashes, direct vs transitive deps); version specifiers and pinning for libraries vs applications; dependency groups / dev vs runtime; uv as the primary tool (labelled Emerging and deferred; judgement); Python version management (pyenv / uv python, .python-version); pytest beyond assert (fixtures, conftest.py, parametrize, pytest.raises, tmp_path, markers, -k/-x/-q); editable installs (pip install -e .); ruff, mypy/pyright and pre-commit; running scripts as modules, __main__ guard, entry points; zsh $? behaviour and passing-run output left unverified.
Shallow: Section 6 src layout and pyproject named but not exercised; Section 7 uv in one table row; Part 5 script exit codes (sys.exit) barely covered.

#### 1.6 Environment variables and secrets (Adequate / Major gaps)
Missing: test isolation with monkeypatch.setenv/delenv; pydantic-settings BaseSettings and SecretStr; a working redaction filter; secret scanners (gitleaks, detect-secrets, trufflehog, GitHub push protection); child-process env inheritance and least-privilege env for agent tool processes (judgement); secrets entering model context / prompt-injection exfiltration; leaks via exception chaining, traceback locals in error reporters, core dumps, shell history; CI secrets (deferred to module 13); config layering across dev/stage/prod and .env.example validation; os.environ['X'] KeyError left to lab.
Shallow: Section 6 redacting filter described but not implemented; Section 7 secrets managers and workload identity named only; Section 6 'Catching leaks early' names no tool or config.

#### 1.8 Tokens and context windows (Adequate / Minor gaps)
Missing: how tokenizers work (BPE, vocabulary, why numbers/code/whitespace/non-English tokenize less efficiently; judgement); image and PDF token cost; cumulative cost of a growing conversation (roughly quadratic); token-based rate limits; 'lost in the middle' position effects; concrete trimming strategies (deferred to 8.1); latency of input vs output size; local tokenizers (tiktoken) and why they mis-estimate Claude.
Shallow: Section 6 compaction, context editing and tool search named only; Section 3.2 tokens-vs-words table with no mechanism.

#### 1.9 Prompt basics (Adequate / Major gaps)
Missing: prompt injection and treating input as data (XML delimiters are not a security boundary; zero mentions in module 1); thinking/effort controls and chain-of-thought and their cost; system prompt vs user turn and instruction precedence; confidence intervals / sample size for 25-sample rates; prompt templating and versioning; length/verbosity/tone control and conflicting instructions; negative/contrastive examples and example-order bias; prompt chaining (deferred to 6.4); tool descriptions as prompts (no forward link to 2.2); Anthropic prompt improver/generator (judgement).
Shallow: Section 6 model-graded evals, cosine similarity, ROUGE-L named only; Section 7 Structured Outputs deferred with no preview; Section 3.6 no warning that tags in untrusted input can break structure.

#### 2.2 Tool use and the agent loop (Deep / Minor gaps)
Missing: thinking blocks inside the tool loop (signatures passed back unchanged; Sonnet/Haiku 5.5 think adaptively by default); tool_result content as a list of blocks; recovering a tool_use block cut off by max_tokens; working asyncio.gather for parallel read-only tools; hallucinated/unknown tool names with strict off; measuring tool selection accuracy; tool runner with streaming and compaction (not read); MCP tools feeding the loop (deferred to 5.5).
Shallow: 3.12 / Part 5 tool runner only as the docs sample, parallel handling and max_iterations default unverified; Security section has one input-validation bullet, prompt injection deferred.

#### 2.4 Errors, retries, rate limits (Deep / Minor gaps)
Missing: idempotency of write tools on retry/replay; fallback to another model on 529 or refusal; client-side throttling (semaphore or token bucket); circuit breaker / graceful degradation; async retries with AsyncAnthropic and separate httpx timeouts; handling 413/context overflow by trimming; checkpoints so long runs can resume.
Shallow: Section 6 bulk work has no rate-shaping code; observability limited to print lines.

#### 2.5 Streaming (Deep / Minor gaps)
Missing: relaying a stream to a web front-end (SSE endpoint, websockets); cancelling on client disconnect and billing for cancelled streams; measuring TTFT and tokens/sec; streaming thinking within the loop and citations_delta; starting tool execution at content_block_stop; backpressure and buffering.
Shallow: async section is one docs fragment, stream timeout advised with no code; interrupted-stream recovery described in steps only.

#### 2.8 Server and built-in tools (Adequate / Major gaps)
Missing: programmatic tool calling end to end (step 3 not read, 4-minute timeout); reusing a code execution container (parameter not found); code execution result block types and getting generated files out; text editor tool commands and safe implementation; memory tool beyond a path-traversal warning (deferred to 8.2); bash client tool; web fetch in practice (citations, max_content_tokens); web_search_20260318 response_inclusion and dynamic filtering in a real response; regex vs BM25 tool search and selection accuracy; MCP connector and advisor tool (skipped); computer use threat model beyond one paragraph.
Shallow: Example C (programmatic tool calling) cannot run as given; Section 3.10 memory/text editor a few lines each.

#### 3.2 Claude Code internals (Adequate / Minor gaps)
Missing: prompt caching inside Claude Code (stable prefix, what breaks the cache, TTL and cost); deferred tools and ToolSearch; system prompt and tool definition contents and token size; built-in subagents (Explore, Plan, general-purpose) and summary-only return; Read/Write/WebFetch internals (not read); background tasks and how output re-enters context; thinking blocks against context and cost; harness order (PreToolUse hook, permission rules, mode, checkpoint) left unstated (judgement: docs describe it).
Shallow: compaction threshold and budgets not given, no PreCompact hook; Agent SDK reading aid not run, no SDK version; transcript format described only as 'internal JSONL'.

#### 3.5 Scripted runs (Deep / Minor gaps)
Missing: `--input-format stream-json`, `--include-partial-messages`, `--verbose` semantics; `--mcp-config`, `--strict-mcp-config`, `--agents`; `--system-prompt-file`, `--append-system-prompt-file`, `--session-id`; implementing `--permission-prompt-tool`; prompt injection in unattended runs, least-privilege tokens, egress limits; fleet observability (OpenTelemetry, cost/turn aggregation, alerting); concurrency and rate limits across many `-p` jobs.
Shallow: CLI JSON keys confirmed only for the SDK result message; GitHub-trigger section of routines page not read; OS cron/launchd behaviour left to the lab.

#### 4.3 Subagents (Adequate / Minor gaps)
Missing: how `permissionMode` combines with the parent's mode and deny rules (unverified); `memory` field mechanics; `skills` preload, `mcpServers` and `hooks` frontmatter with no example; `isolation: worktree` (edits, merge-back, cleanup); resuming a subagent (one sentence); writing delegation prompts and output contracts; parallel fan-out and merging; SubagentStart/SubagentStop hooks; agent teams and teammates (judgement); failure modes (API errors, partial output at maxTurns; not read); `/agents` UI.
Shallow: Section 6 'Other fields' eight fields one line each; Section 3.10 forks short; Section 6 Cost has no worked comparison.

#### 5.2 Use MCP servers (Deep / Minor gaps)
Missing: resources via @-mentions and MCP prompts as slash commands (not read); tool search / deferred loading and context cost of many tools; managed MCP policy; OAuth login flow for remote servers from the user side; other hosts' config shapes and `claude mcp serve`; vetting third-party servers (Registry, publisher verification, version pinning); PreToolUse hook matchers on mcp__ tools.
Shallow: 'Trust' section is a few lines of team advice; per-argument restriction via --disallowedTools named but not shown.

#### 5.4 MCP resources and prompts (Deep / Minor gaps)
Missing: completion/complete implementation; resource subscriptions via subscriptions/listen and notifications/resources/updated; binary (blob) resources with an example; EmbeddedResource / resource_link in prompts or tool results; resources/list pagination and ttlMs/cacheScope; how hosts surface resources and prompts (unverified); per-caller resource access control and size limits.
Shallow: Section 6 'Keeping the client up to date' one paragraph with no message shapes; completions only described.

#### 5.6 Remote MCP and auth (Deep / Minor gaps)
Missing: a real authorization server in the lab (e.g. local Keycloak); building a JWT/JWKS or introspection verifier here; per-tool scope enforcement and step-up authorization; downstream token exchange (RFC 8693) / on-behalf-of; client credentials and enterprise-managed authorization extensions; TLS termination, reverse proxy, CORS; rate limiting on the HTTP endpoint; private_key_jwt and token_endpoint_auth_method (named only).
Shallow: Section 6 real AS and token checks is advice with no code; full OAuth flow is recognition only.

#### 6.3 Sessions and state (Deep / Minor gaps)
Missing: file checkpointing (enable_file_checkpointing, rewind_files; explicitly excluded); resume_session_at, fork_session() helper and session helper return types (not read); graceful shutdown (SIGTERM/SIGINT, interrupt(), what a killed process leaves); idempotency of side-effecting tools on resume; concurrency and per-tenant session directories; durable-execution alternatives; hosting sessions in containers/serverless; compaction and resume (PreCompact hook).
Shallow: Section 6 session store adapters not opened; 3.6 ClaudeSDKClient one paragraph.

#### 6.4 Workflow and agent patterns (Deep / Minor gaps)
Missing: workflow steps as plain Client SDK single calls (cost comparisons skewed); voting aggregation and ties; routing robustness (low-confidence, fallback route, cheaper model); parallel guardrails; agent-computer interface / tool design and ReAct vocabulary; retries/backoff and per-step timeouts in a workflow; statistical rigour for comparisons; latency measurement (TTFT vs wall clock).
Shallow: three patterns are 'fragments, shape only'; Section 7 cookbook code could not be read.

#### 6.5 Choosing an architecture (Adequate / Minor gaps)
Missing: non-functional criteria (compounding error rates, testability, blast radius, human-in-the-loop placement, observability); quantitative cost/latency estimation before building; industry counterpoints (Cognition 'Don't build multi-agents'; judgement, not opened); autonomy levels, reversibility, hybrid designs; context engineering as a reason to split (cross-ref to 8.1 missing); choosing the surface (SDK, Client SDK, Managed) without a link to 6.7.
Shallow: Section 6 production concerns three bullets of team advice; Section 7 MADR and Y-statements not read.

#### 6.6 Multi-agent orchestration (Deep / Minor gaps)
Missing: transfer-of-control handoffs (peer-to-peer/swarm) vs delegate-and-return; shared state patterns (blackboard, shared filesystem; judgement); conflict resolution and synthesis when workers disagree; evaluating multi-agent systems (deferred to module 9); per-worker cost attribution, timeouts, retry with idempotency; OpenTelemetry for subagent trees; Workflow tool and dynamic workflows (not assessed); security across the handoff (injection in worker reports, least privilege per worker).
Shallow: 3.6 whether the lead reliably launches two workers at once is unverified; Section 7 Workflow tool 'not assessed'.

#### 8.6 RAG evaluation (Adequate / Minor gaps)
Missing: answer correctness, relevancy and completeness metrics; statistical rigour (CIs/bootstrap, McNemar, how many questions); LLM-as-judge validation (kappa, biases, calibration, rubric design); better claim decomposition (LLM or NLI); citation precision and recall; online/production evaluation (feedback, tracing, CI gates, drift); building the golden set from real logs, stratifying, guarding against leakage.
Shallow: 3.7 MAP and NDCG recognition only; Section 6 Ragas example uses OpenAI, no Claude setup; scoring refusals left to the learner.

#### 8.8 Agentic RAG (Adequate / Minor gaps)
Missing: query decomposition with multi-hop chains, corrective RAG, Self-RAG, adaptive routing (answer / search / clarify); multiple retrieval tools and agent-chosen filters; hosted web_search/web_fetch and search_result blocks for native citations; forcing tool use so the agent cannot skip search; evaluating trajectories (search efficiency, redundant queries); prompt injection through retrieved content when the agent has tools.
Shallow: 'turn' definition undocumented; whether capped runs raise is left to test; instructions in the prompt because the SDK system-prompt option was not covered.

#### 9.1 Evaluation fundamentals (Adequate / Major gaps)
Missing: any uncertainty quantification (binomial SE, Wilson/Clopper-Pearson; 'no formula'); sample-size reasoning and paired comparison; unbiased pass@k estimator and per-task pass^k; dataset construction depth (production logs, synthetic generation, stratification, difficulty mix, versioning); overfitting/contamination and eval saturation; offline vs online evaluation; latency p95/p99, TTFT vs end-to-end, wall-clock vs API time; cost with caching and Batch API; non-sampling non-determinism (tool/environment flakiness); partial credit / weighted scoring (named only).
Shallow: 3.10 reliability defined only as 'tasks passing all k'; Section 7 'Small samples are noisy' gives no tool; Section 6 one line each for automation, graduation, partial credit.

#### 9.2 Graders and model judges (Adequate / Minor gaps)
Missing: judge biases with mitigations (position, verbosity, self-preference, leniency); pairwise judging; reference-based vs reference-free; structured judge output via tool use/JSON; reason-then-verdict design; confusion matrix / TPR/TNR and asymmetric error costs; weighted kappa and multi-rater agreement; rubric decomposition into checklists; semantic-similarity code graders and their limits; judge drift and re-calibration; prompt-injection defences for the judge.
Shallow: Section 7 'Possible biases' single unverified bullet; 3.6 rule 4 'Let it reason first' hedged, no implementation; Section 6 Cost one line, no Batch API or caching.

#### 9.3 Agent evaluation harness (Adequate / Minor gaps)
Missing: concurrent trial execution (forbidden in the exercise); 429/529 retries and separating infra failures from agent failures; run metadata and reproducibility, resumable/cached runs; comparing two runs (baseline, per-task diff, significance); outcome/state grading in the environment; wiring the 9.2 judge and multiple graders; real sandboxing (deferred to 10.4/10.5); framework landscape from primary sources (Inspect pass_at_k definitions unverified; promptfoo, DeepEval, OpenAI Evals, RAGAS not mentioned); online vs offline evaluation.
Shallow: Section 6 'Trials run at the same time' two sentences, no code; Section 7 'What a framework adds' bullet list, no hands-on Inspect run.

#### 9.4 Trajectory analysis (Adequate / Minor gaps)
Missing: multi-agent attribution with parent_tool_use_id (explicitly not covered); driving a multi-turn SDK session; building a simulated user; trajectory-level LLM judge with calibration; locating the earliest wrong step; scaling error analysis (clustering, LLM tagging, axial coding); statistical before/after comparison; tau-bench/tau2-bench (named only); TTFT and tokens/sec not captured.
Shallow: Part 4 multi-turn scoring has no method to run the conversation; 3.12 simulated users and partial credit bullets only; DeepEval/Phoenix code paraphrased.

#### 10.2 Secure tool coding (Deep / Minor gaps)
Missing: argument/option injection with the list form and the '--' separator; TOCTOU with symlinks, O_NOFOLLOW, directory-fd opens; SQL/NoSQL injection and parameterised queries; SSRF defence built and tested; schema-level validation with Pydantic/Annotated constraints; output size and resource limits; Unicode normalisation, homoglyphs, case-insensitive filesystems; secret scanning and SAST (gitleaks, bandit, semgrep, pre-commit); implementing the spec's rate-limiting and access-control MUSTs.
Shallow: Section 6 SSRF prose only; Section 6 rate limiting and access control named only; secrets manager 'not covered in this lesson'.

#### 10.3 Least-privilege permissions (Deep / Minor gaps)
Missing: RBAC, ABAC, ReBAC, capability-based security; policy-as-code (OPA/Rego, Cedar); delegated authority (on-behalf-of, RFC 8693; not read); multi-tenant isolation; short-lived workload identity, rotation and revocation; confused deputy as a named concept (only in resources.md); just-in-time elevation and break-glass; managed settings hierarchy and precedence.
Shallow: agent identity in production several 'team advice' bullets, no short-lived token implementation; limits of agent identity 'Not read: RFC 8693'.

#### 10.4 Docker basics (Adequate / Major gaps)
Missing: image layers and build cache (lesson does not know why requirements.txt is copied first); multi-stage builds and minimal bases; build-time secrets and leaks through layers; lifecycle/debug commands, SIGTERM and PID 1; namespaces and cgroups, Docker Desktop VM; image scanning and SBOM; ARG vs ENV, HEALTHCHECK, restart policies, resource flags; rootless Docker, user-namespace remapping, no-new-privileges.
Shallow: Section 3.9 capabilities and -m one line each; Section 6 mostly author advice; Section 7 no comparison with Podman or other runtimes.

#### 10.5 Sandboxing (Deep / Minor gaps)
Missing: the 10.1 attack suite is not re-run here (lab uses a scripted stand-in); sandboxes for model-written code (Firecracker, gVisor, managed sandboxes, Anthropic code execution tool, WASM/Pyodide); seccomp/AppArmor profiles; kernel shared-host escape risk and when to require VM isolation; a runnable egress-proxy allowlist; runtime detection and alerting on violations.
Shallow: isolation-strength comparison (gVisor/VM) named only; proxy pattern for a real agent prose only.

#### 10.6 Human approval (Deep / Minor gaps)
Missing: risk-tiering policy for which actions need approval; binding approval to exact arguments (hash), expiry and replay protection; approver authentication, separation of duties, two-person rule; attacks on the human (ASI09) and safe rendering of untrusted fields; approval fatigue measurement and mitigation; approvals outside the terminal and durable long waits (PermissionRequest hook has no code); framework alternatives (LangGraph interrupt); approve-and-remember / updatedPermissions creep.
Shallow: 3.11 Telling the human no schema or code; Section 6 'human not at the terminal' two sentences; PermissionResultDeny.interrupt effect unexplained.

#### 11.1 Measuring cost and latency (Deep / Minor gaps)
Missing: reconciling estimates with billing (Admin Usage & Cost API, console export; judgement); cost attribution by tenant/user/feature; unit economics (cost per successful task); throughput (OTPS) and latency vs output length; thinking-token accounting (judgement); pre-flight estimation with count_tokens; observability tooling (OTel GenAI, Langfuse/LangSmith; deferred to 13.8); latency under concurrency and load; usage.server_tool_use on the raw API; definitions of duration_ms and duration_api_ms.
Shallow: 3.2 TTFT only for a standalone call, tool-loop TTFT unresolved; Section 7 'Fast mode' and 'Batch' only named; no guidance on how many trials make a p95 meaningful.

#### 11.3 Caching, context trimming, parallel work, batch (Deep / Minor gaps)
Missing: parallel model calls / subagent fan-out with asyncio and concurrency limits; rate limits (RPM/ITPM/OTPM, headers, cache reads and ITPM; judgement, unverified), client throttling; automatic caching code sample; caching across multi-turn conversations, tool definitions, thinking interaction; cache hit rate as a production metric and cache-aware routing; server-side compaction not taught; other context-editing strategies such as clearing thinking (judgement); output-side token cuts (structured outputs, stop_sequences, effort); batch cancel, results JSONL, partial retry; application-level/semantic response caching; Priority Tier / fast mode; tool search to cut tool-definition tokens.
Shallow: 3.4 compaction deferred to 8.1 with no measurement; 3.6 Batch 'where it fits' team reasoning only; Part 3 asyncio.run inside async code flagged but not solved.

#### 13.1 Git (Adequate / Major gaps)
Missing: merging a PR (merge vs squash vs rebase-merge, gh pr merge; out of scope); git rebase and force-with-lease; fetch, pull, tracking branches; git stash (skipped); cherry-pick, tags, semver, git bisect; removing a leaked secret from history and secret scanning/push protection; reviewing someone else's PR, CODEOWNERS; commit conventions, trunk-based vs feature-branch; git internals (objects, refs, detached HEAD).
Shallow: 3.6 --set-upstream not sourced, fetch/pull absent; Part 4 / Lab Step 18 merging is 'the merge button'; Section 6 PR habits two lines.

#### 13.2 GitHub Actions CI (Deep / Minor gaps)
Missing: path- or branch-filtered workflows leave required checks Pending and block merges (confirmed; contradicted in practice by 13.10); GITHUB_OUTPUT, GITHUB_ENV, job outputs, expressions and contexts; GitHub Environments (secrets, reviewers, protection rules); reusable workflows, composite actions, actions/cache; merge queue and merge_group; self-hosted runners and their risks; action supply chain (Dependabot for actions, allowed-actions policy); GITHUB_TOKEN-created events not triggering workflows (only in 13.5); other CI systems.
Shallow: OIDC one bullet with no example; rulesets one fact; act mentioned as untested.

#### 13.3 Containerising agent services (Deep / Minor gaps)
Missing: multi-stage builds, layer-cache ordering, base image digest pinning, image size, lock files with hashes; hardening attribute names (read_only, cap_drop, no-new-privileges, user, tmpfs); resource limits in Compose; tagging and pushing images, building in CI; image scanning and SBOMs; graceful shutdown and exec-form PID 1; override files, profiles, compose watch; logging drivers and rotation; how the SDK subprocess reads a key from a Compose secret file (undocumented, no workaround).
Shallow: hardening paragraph says 'look them up'; healthcheck exit-code semantics unverified; non-root agent image left as a known weakness.

#### 13.4 Claude in code review (Deep / Minor gaps)
Missing: measuring review quality (precision, false positives, acceptance, comparing reviewers); customising review guidance (rules, severity tiers, top-N); large PRs (diff limits, chunking, cost per PR); running the action through Bedrock or Vertex with OIDC; interactive @claude mode (not practised); posting test proposals or opening a test PR, running generated tests in CI; mutation-testing tools and coverage-guided generation; custom GitHub App (named only).
Shallow: test generation labelled Experimental, team-designed; dontAsk inside the action unconfirmed; job result for draft and trivial skips unknown.

#### 13.5 Scheduled agent jobs (Adequate / Major gaps)
Missing: whether the action itself commits/pushes a branch on a schedule run (unconfirmed; decides whether create-pull-request works); refactor and migration technique (codemods, AST tools, batching, matrix, progress tracking); behaviour-preservation proof (characterisation tests, changed-line coverage, output comparison); diff-size cap and cost in PR body (advice only); least-privilege job split (read-only agent job plus separate PR job); letting the agent run scoped tests vs no shell; library/model version migrations and Dependabot/Renovate; idempotency, no-change runs, branch cleanup.
Shallow: 3.1 three kinds of job only defined; Section 6 'keeping the change small' advice with no mechanism; --max-budget-usd in claude_args unconfirmed.

#### 13.9 Production debugging (Adequate / Minor gaps)
Missing: agent-specific production failure modes (silent quality degradation, runaway loops, context overflow, injection incidents, tool schema drift, model deprecation); debugging 'all spans ok but answer wrong' at scale; incident management (severity, roles, comms, MTTD/MTTR); real trace backends and queries; log-based investigation; tail-based sampling and retention; reading the request ID from a failed call's exception (left open); game days and chaos testing (only via Wheel of Misfortune).
Shallow: Part 1 uses an invented schema, not OTel; subagent nested spans not handled.

#### 15.1 Claude on Bedrock (Adequate / Minor gaps)
Missing: VPC interface endpoints (PrivateLink) and endpoint policies; Bedrock model invocation logging vs CloudTrail; KMS customer-managed keys; throttling behaviour, SDK retries, Service Quotas increases; Provisioned Throughput vs on-demand vs cross-region inference; a concrete IAM policy JSON with model and inference-profile ARNs (described 'in words only'); cross-account access and workload roles; streaming on each route; Bedrock Guardrails beyond one mention; prompt caching specifics on Bedrock; error mapping and request-id on Bedrock.
Shallow: 3.5 SigV4 explicitly skipped; Section 6 logging lacks CloudTrail vs invocation-logging distinction and retention/encryption; Section 8 exact error texts mostly unverified.

#### 15.3 Compliance and data handling (Deep / Minor gaps)
Missing: GDPR Art. 33/34 breach notification (72 hours); Art. 15 subject access and Art. 20 portability; international transfers (Chapter V); SOC 2 Type II, ISO 27001, ISO 42001, vendor questionnaires; HIPAA substance (minimum necessary, Security Rule, de-identification); finance and life-sciences specifics (SR 11-7, record-keeping, GxP / 21 CFR Part 11); technical PII redaction before prompts, embeddings and traces; encryption and key management for vector stores, memory, traces; agent-specific privacy threats; NIST AI 600-1 GAI risk list (could not read); EU AI Act Article 50, Article 26, fines; Vertex/Google retention facts (deferred to 15.2, which lacks them).
Shallow: 3.8 NIST AI RMF only four function names; 3.9 EU AI Act orientation only, Annex III not listed; 3.4 EFS ZDR one line; Section 7 excludes every sector rule.

#### 15.5 Technical leadership and mentoring (Adequate / Major gaps)
Missing: mentoring beyond code review (1:1s, goal setting, SBI feedback, coaching vs directing, sponsorship vs mentorship); design docs and RFC processes; influencing without authority and cross-team disagreement; blameless postmortems; community of practice (talks, office hours, inner-source, golden paths); measuring leadership impact; agent-specific anti-pattern catalogue; reviewing agent code and prompts (prompt diffs, eval-diff); behavioural interview framing (STAR) for R9.
Shallow: 3.6 Mentoring three rules from code-review guidance; 5.3 teaching session has no teaching-method source; pattern vocabulary repeats 15.4 / 6.4.

#### 16.4 Public proof (Deep / Minor gaps)
Missing: choosing a licence (MIT vs Apache-2.0 vs GPL; none recommended); reproducibility (lockfile, Python version file, one command, devcontainer/Dockerfile, mock mode); public CI with a badge and no secrets on forks (pull_request vs pull_request_target); protecting a reviewer's spend (cost cap, estimate); hygiene files (SECURITY.md, CONTRIBUTING.md, CODEOWNERS, templates, releases); article route detail; presentation craft (slides, Q&A, timing, demo risk, audiences); distribution and portfolio.
Shallow: Section 6 10-minute presentation one table and three unsourced rules; Section 6 article alternative one paragraph; Section 7 licence row gives no guidance.

### 2c. Low priority (14 topics)

2.1, 2.3, 2.6, 3.1, 3.3, 4.1, 4.2, 5.1, 6.7, 6.8, 8.1, 8.2, 8.7, 10.7. Their gaps are listed in the one-line notes in section 3; the full lists are in the module audits.

---

## 3. Per-topic table (all 87 topics)

| ID | Depth | Breadth | Priority | Note |
|---|---|---|---|---|
| 1.1 Python environment | Adequate | Major gaps | Medium | Precise on venv and pytest exit codes; no pyproject/lockfiles, uv deferred, pytest fixtures/parametrize never taught. |
| 1.2 Type hints and data models | Adequate | Major gaps | High | Good validator and strict-mode coverage; no nested models, discriminated unions, errors() access or static type checking. |
| 1.3 JSON and JSON Schemas | Adequate | Major gaps | High | Strong two-layer framing; no $ref/$defs, anyOf/oneOf or description annotations that tool schemas rely on. |
| 1.4 Async Python | Adequate | Major gaps | High | Strong on TaskGroup/timeout/gather; no async iteration (needed for 2.5), as_completed, Queue or cancellation depth. |
| 1.5 Calling HTTP APIs | Adequate | Major gaps | High | Full httpx exception tree and timeouts; no AsyncClient, streaming/SSE, idempotency or pagination. |
| 1.6 Env vars and secrets | Adequate | Major gaps | Medium | Good leak tests and dotenv rules; no monkeypatch, pydantic-settings, working redaction filter or agent subprocess env risk. |
| 1.7 How LLMs work | Thin | Major gaps | High | Treats the model as a black box on purpose: no attention, KV cache, prefill/decode, logits or reasoning models. |
| 1.8 Tokens and context windows | Adequate | Minor gaps | Medium | Accurate API mechanics; missing tokenizer mechanism (BPE), cumulative cost and trimming practice. |
| 1.9 Prompt basics | Adequate | Major gaps | Medium | Grounded in Anthropic practice with measurement discipline; zero coverage of prompt injection, thinking/effort or statistics. |
| 2.1 Messages and system prompts | Deep | Minor gaps | Low | All stop_reason values and refusal handling; missing continuation of max_tokens-truncated replies and stop_details fields. |
| 2.2 Tool use and agent loop | Deep | Minor gaps | Medium | Very thorough; thinking blocks inside the tool loop are never taught. |
| 2.3 Structured output | Deep | Minor gaps | Low | Full schema support table and repair loop; parse() failure behaviour unverified; Emerging/Established label inconsistent with 2.2. |
| 2.4 Errors, retries, rate limits | Deep | Minor gaps | Medium | Strong practice with fake failing client; no idempotency, model fallback or client-side throttling. |
| 2.5 Streaming | Deep | Minor gaps | Medium | Event order and mid-stream errors covered; no relay to a web front-end, cancellation or TTFT measurement. |
| 2.6 Prompt caching and token counting | Deep | Minor gaps | Low | Best measurement discipline in module 2; latency effect and concurrent caching unverified. |
| 2.7 Thinking, vision, citations | Adequate | Major gaps | High | Compressed lesson; skips thinking with tool use, multi-turn thinking; images get one paragraph. |
| 2.8 Server and built-in tools | Adequate | Major gaps | Medium | Good pause_turn and mixed-turn coverage; programmatic tool calling, container reuse, text editor and memory tool half-taught. |
| 3.1 Claude Code basics | Deep | Minor gaps | Low | Install-to-checked-change with plan mode and effort; model selection and other surfaces missing. |
| 3.2 Claude Code internals | Adequate | Minor gaps | Medium | Good harness-to-loop mapping; prompt caching, ToolSearch and system-prompt contents missing; Read/Write/WebFetch not read. |
| 3.3 CLAUDE.md and memory | Deep | Minor gaps | Low | Most rigorous topic in module 3; missing a 'where should this instruction live' decision guide. |
| 3.4 Settings and permissions | Adequate | Major gaps | High | Teaches only the `permissions` block; no sandboxing, other settings keys or managed-settings delivery. |
| 3.5 Scripted runs | Deep | Minor gaps | Medium | Thorough print-mode coverage; missing stream-json input, --mcp-config, prompt injection in unattended runs. |
| 4.1 Skills | Deep | Minor gaps | Low | Strongest in module 4; `paths` and `context: fork` not taught; API/SDK steps optional. |
| 4.2 Slash commands | Adequate | Minor gaps | Low | Precise argument substitution; no built-in command tour, MCP prompt commands or argument-injection risk. |
| 4.3 Subagents | Adequate | Minor gaps | Medium | Clear context model; permissionMode inheritance unverified; no delegation-prompt or output-contract practice. |
| 4.4 Hooks | Adequate | Major gaps | High | Core exit-code mechanics precise; no updatedInput, additionalContext, async hooks; names ~12 of 34 events. |
| 4.5 Plugins | Adequate | Major gaps | High | Accurate local loop only; no github/git/npm marketplace sources, team rollout or bundled MCP server. |
| 5.1 MCP architecture | Adequate | Minor gaps | Low | Exact JSON-RPC and HTTP envelope; MRTR result type, cache hints and extensions missing. |
| 5.2 Use MCP servers | Deep | Minor gaps | Medium | Very concrete Claude Code usage; resources/prompts in hosts not read; no server vetting. |
| 5.3 Build an MCP server | Adequate | Major gaps | High | Good error contract; no outputSchema, non-text results or rate limiting; cites the 2025-06-18 spec. |
| 5.4 Resources and prompts | Deep | Minor gaps | Medium | Clear control model and URI templates; completions and subscriptions only described. |
| 5.5 Build an MCP client | Adequate | Major gaps | High | Clear connect/convert/call; no multi-server routing, non-text content, MRTR or elicitation. |
| 5.6 Remote MCP and auth | Deep | Minor gaps | Medium | Strong current-spec auth coverage; no real authorization server in the lab. |
| 5.7 MCP testing and security | Adequate | Major gaps | High | Good in-memory tests; tool poisoning, rug pull, indirect injection and rate limiting missing. |
| 5.8 Advanced MCP protocol | Adequate | Major gaps | High | Honest two-era framing; elicitation, Tasks extension and MRTR end to end not built. |
| 6.1 Agent SDK basics | Deep | Major gaps | High | Permission internals deep; canUseTool, ClaudeSDKClient, system prompt presets and hosting missing. |
| 6.2 SDK tools, MCP and hooks | Adequate | Major gaps | High | Skills in an SDK agent have zero coverage although required; hook input rewriting missing. |
| 6.3 Sessions and state | Deep | Minor gaps | Medium | Precise resume/fork and SessionStore; file checkpointing explicitly excluded. |
| 6.4 Workflow and agent patterns | Deep | Minor gaps | Medium | All five patterns with cost measurement; voting, retries and statistical rigour missing. |
| 6.5 Choosing an architecture | Adequate | Minor gaps | Medium | Sound ladder and ADR practice; no numeric cost/latency estimates or non-functional criteria. |
| 6.6 Multi-agent orchestration | Deep | Minor gaps | Medium | Exact AgentDefinition and failure table; only delegate-and-return style, no shared-state or eval. |
| 6.7 Managed Agents and surfaces | Adequate | Minor gaps | Low | Correctly labelled beta with cost model; vaults, files and reconnect not covered. |
| 6.8 Other frameworks and A2A | Adequate | Minor gaps | Low | Fit for read-and-compare scope; LangGraph interrupt not shown in code. |
| 8.1 Context engineering | Deep | Minor gaps | Low | Near senior level on context editing and compaction; a few Python call shapes guessed. |
| 8.2 Memory | Deep | Minor gaps | Low | Detailed memory-tool contract and safety; no retrieval over large memory or concurrency. |
| 8.3 Embeddings | Adequate | Major gaps | High | Clear similarity maths; no model training, benchmark-based selection or score calibration. |
| 8.4 Vector databases | Thin | Major gaps | High | Precise Chroma API but says outright it does not explain HNSW; filter order unresolved. |
| 8.5 RAG pipeline | Adequate | Major gaps | High | Precise on search_result citations; only fixed-size word-window chunking; no ingestion or query rewriting. |
| 8.6 RAG evaluation | Adequate | Minor gaps | Medium | Correct retrieval metrics and faithfulness grader; no answer-correctness or statistics. |
| 8.7 Hybrid search and reranking | Deep | Minor gaps | Low | Thorough contextual retrieval and RRF; no BM25 tuning, SPLADE/ColBERT or MMR. |
| 8.8 Agentic RAG | Adequate | Minor gaps | Medium | Clear workflow-vs-agent comparison; no corrective RAG, multiple tools or forced search. |
| 9.1 Evaluation fundamentals | Adequate | Major gaps | Medium | Clear vocabulary; explicitly gives no uncertainty formula, sample-size or dataset lifecycle. |
| 9.2 Graders and model judges | Adequate | Minor gaps | Medium | Kappa derived by hand; judge biases unverified, no pairwise or structured judges. |
| 9.3 Agent evaluation harness | Adequate | Minor gaps | Medium | Excellent offline mock-agent exercise; no concurrency, retries or run diffing. |
| 9.4 Trajectory analysis | Adequate | Minor gaps | Medium | Most complete topic in module 9; no multi-agent attribution or simulated user. |
| 9.5 Observability and tracing | Adequate | Major gaps | High | Precise SDK OTel wiring; no metrics, sampling, log correlation; Langfuse only. |
| 10.1 Agent threat model | Adequate | Major gaps | High | Good trifecta and template; ASI05–10 name only, few payload types, no architectural defences. |
| 10.2 Secure tool coding | Deep | Minor gaps | Medium | Five fault classes with regression tests; no SQL injection, option injection or SSRF build. |
| 10.3 Least-privilege permissions | Deep | Minor gaps | Medium | Excellent SDK mechanics; no vendor-neutral RBAC/ABAC, OPA/Cedar or delegated authority. |
| 10.4 Docker basics | Adequate | Major gaps | Medium | Good run-time flags; no layer caching reason, multi-stage builds or build-time secrets. |
| 10.5 Sandboxing | Deep | Minor gaps | Medium | Clear filesystem/network model; 10.1 attack suite not re-run as promised; no microVM/gVisor coverage. |
| 10.6 Human approval | Deep | Minor gaps | Medium | Detailed canUseTool gate; no risk tiering, argument binding or approver authentication. |
| 10.7 Audit logging | Deep | Minor gaps | Low | Solid record design; plain hashes of PII reversible without HMAC, no warning. |
| 10.8 Output guardrails | Thin | Major gaps | High | Thinnest lesson in module 10; staying on topic and improper output handling (XSS, markdown exfiltration) missing. |
| 11.1 Measuring cost and latency | Deep | Minor gaps | Medium | Near senior level on usage fields and SDK accounting; no billing reconciliation or cost per success. |
| 11.2 Model selection | Adequate | Major gaps | High | Clear experimental method; no routing/cascades, statistics or latency measurement. |
| 11.3 Caching, trimming, parallel, batch | Deep | Minor gaps | Medium | Most complete in module 11; parallel model calls and rate limits missing. |
| 11.4 Failures, retries, fallbacks | Adequate | Major gaps | High | Excellent diagnostic discipline; no prompt fixes, idempotency or non-refusal fallback code. |
| 13.1 Git | Adequate | Major gaps | Medium | Precise undo ladder; no PR merging, rebase, fetch/pull or secret purge. |
| 13.2 GitHub Actions CI | Deep | Minor gaps | Medium | Exact exit-code and secret mechanics; path-filtered required checks blocking merges not taught. |
| 13.3 Containerising agent services | Deep | Minor gaps | Medium | Agent-specific (421 Host check, healthchecks); no image building, hardening names or registry push. |
| 13.4 Claude in code review | Deep | Minor gaps | Medium | Exact action mechanics; no measurement of review quality. |
| 13.5 Scheduled agent jobs | Adequate | Major gaps | Medium | Sound trust model; core commit behaviour unconfirmed; only the docs job is worked. |
| 13.6 Cloud identity and cost (AWS) | Adequate | Major gaps | High | Solid IAM evaluation model; CI-to-cloud OIDC deferred; Condition keys untaught. |
| 13.7 Deploying (Cloud Run) | Deep | Major gaps | High | Precise Cloud Run mechanics; no automated deploy from CI, readiness probe or multi-instance MCP sessions. |
| 13.8 Monitoring and alerting | Deep | Major gaps | High | Good Prometheus internals; no SLOs/burn-rate alerts; histogram_quantile breaks across instances. |
| 13.9 Production debugging | Adequate | Minor gaps | Medium | Rigorous method and postmortem; invented trace schema, no quality-failure debugging. |
| 13.10 Eval gates in CI | Adequate | Major gaps | High | Clean gate design; confirmed paths-filter defect; drift tracking absent. |
| 15.1 Claude on Bedrock | Adequate | Minor gaps | Medium | Clear two-endpoint model and traps; no PrivateLink, invocation logging or throttling. |
| 15.2 Claude on Vertex AI | Adequate | Major gaps | High | Good route separation; no service accounts, VPC-SC, CMEK, quotas or retention facts. |
| 15.3 Compliance and data handling | Deep | Minor gaps | Medium | Strongest in module 15; no breach notification, SARs, transfers or SOC 2/ISO. |
| 15.4 Enterprise architecture | Adequate | Major gaps | High | Very good ADR practice; deployment layer, availability/SLOs and platform components missing. |
| 15.5 Technical leadership and mentoring | Adequate | Major gaps | Medium | Practical review method; mentoring, RFCs and influence have no source. |
| 16.1 Python coding interviews | Deep | Major gaps | High | Internals-level on loop and asyncio traps; only five problem types; jitter and retry-after not implemented. |
| 16.2 Agentic system design | Adequate | Major gaps | High | Sound 40-minute method; no money/latency estimates, caching, queues or durable execution. |
| 16.3 Mock interviews | Adequate | Major gaps | High | Rigorous scoring protocol; about 19 questions; no Claude Code/SDK, cost or behavioural areas. |
| 16.4 Public proof | Deep | Minor gaps | Medium | Deep on secret hygiene; thin on reproducibility, licence choice and presentation craft. |

---

## 4. Cross-module gaps

These gaps were reported by several module audits.

1. **No code has been run.** Every audited module says its samples are marked "Not run by the content team", with unverified API names and outputs (for example the 2.x SDK import paths, 5.x mcp SDK names, 8.1 compact_boundary, 6.x session ID key). Several audits recommend a run-and-verify pass with a small model such as Haiku before study.
2. **No cheat sheets.** No topic in any module has a quick-reference sheet. The learner asked for one per topic. Audits note that the dense parameter, exit-code and limit tables in each lesson are the natural source.
3. **Statistics are missing.** Modules 1 (1.9), 6 (6.4), 8 (8.6–8.8), 9 (all), 11 (all), 13 (13.10) and 16 warn that small samples are noisy but never teach confidence intervals, sample size, paired comparison or significance.
4. **Prompt injection and security threat models.** Zero mentions in module 1; scattered in modules 3 and 4; absent in module 6 ('injection' has 0 matches); tool poisoning and indirect injection missing in 5.7; retrieved-document injection deferred in module 8; architectural defences missing in module 10.
5. **Production plumbing.** Async HTTP (module 1), async client patterns, concurrency limits, idempotency of side-effecting tools, model fallback and rate limits (modules 2, 11, 16) are thin or missing.
6. **Observability.** Structured logging, request IDs and OpenTelemetry are one-line advice in module 1, absent in modules 3 and 6, and thin on metrics, sampling and log correlation in 9.5. SLOs and burn-rate alerting are missing in 13.8.
7. **Streaming foundations.** Async iteration and SSE are not in module 1 although 2.5 depends on 1.4; stream relay to a front-end is missing in 2.5.
8. **Thinking blocks in agent loops** fall between 2.2 and 2.7 and are taught in neither.
9. **Sandboxing.** Missing from module 3 (deferred to 10.5); 10.5 does not cover sandboxes for model-written code.
10. **Skills, canUseTool and SDK production surfaces** are missing from module 6 (skills, approvals, streaming input, hosting, secure deployment).
11. **Elicitation, Tasks extension and rate limiting** in MCP (module 5) are missing even though they are in the current spec.
12. **Advanced RAG and access control.** Query rewriting, HyDE, parent-child chunking, document ingestion and per-user retrieval permissions (needed by Project 3) are missing across module 8.
13. **Automated deployment.** No module builds and deploys from CI with OIDC; 13.6 uses AWS while 13.7 uses Google Cloud.
14. **Vendor-neutral material.** Module 10 lacks RBAC/ABAC, OPA/Cedar and other guardrail stacks; module 11 lacks other providers and gateways; module 16 has no Claude Code/SDK or cost interview area.
15. **Interview preparation.** Interview files have 5–7 questions per topic and few system-design questions (noted for modules 2, 3, 10, 13 and 16). Module 16 does not consolidate the interview.md files from modules 1–15.
16. **Inconsistencies.** Strict tool use is Established in 2.2 but Emerging in 2.3; MCP spec versions are mixed in module 5; model IDs differ between 6.3/6.7 and 6.8; 13.10 contradicts how GitHub required checks behave with path filters (confirmed against GitHub docs).
17. **Docs not fully read.** Many lessons list "docs sections not read" (module 2), a partly read SDK reference (6.x read 100,000 of 165,705 characters), unread pages for hooks and plugins (module 4, already lagging the live docs), and unread OWASP/NIST documents (modules 10 and 15).

---

## 5. What the audit could not judge

- **Modules 07, 12 and 14 are not in this audit.** No module audit was supplied for them.
- **Running code:** no auditor ran any lesson, lab or solution code. All judgements about correctness of samples are based on reading, not execution.
- **Official docs scope:** most auditors did not reopen the official docs. Gaps marked "judgement" come from practitioner knowledge, not from checking docs. Exceptions: module 4 checked the live hooks reference (34 events) and plugin docs; module 5 checked the 2026-07-28 MCP changelog; module 6 checked the docs index at code.claude.com/docs/llms.txt; module 13 checked the GitHub workflow-syntax page (paths-filter behaviour).
- **Dated and provider-specific facts** were not verified: for example sampling parameters removed in API version 2026-10-21, Fable/Mythos models, 1M-token windows, prices, prefill returning 400, model IDs and tool type dates.
- **Fact-level accuracy inside lessons** was not re-verified (stated explicitly for modules 1, 3, 8, 15 and 16).
- **Partial reads of practice files:** several auditors skimmed headings of lab, exercise, debug, quiz and interview files and did not open resources.md, review.md, rubric.md or solution.md in every case (module 1 states this explicitly).
- **Real interview formats:** module 16's formats, timings and rubrics are content-team judgement with no source; the audit could not check them against real interview reports.
