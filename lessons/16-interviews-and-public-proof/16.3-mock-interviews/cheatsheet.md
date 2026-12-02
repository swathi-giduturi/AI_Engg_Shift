# Cheat sheet: 16.3 Mock interviews, one question at a time

**What it is:** a self-scored rehearsal (one question, one follow-up, one score) that trains you to defend your own project decisions on MCP, multi-agent, RAG, context engineering, evaluation, security and production debugging.

Maturity: mock practice **Established**; workflow patterns and eval basics **Established**; MCP **Emerging**; multi-agent and agent security practice **Emerging** (brief writer's judgement). Code in the lesson: "Not run by the content team", learning prototypes. Rubric, pass mark, question bank and per-role question counts are content-team rules, not from documents. The role weightings are the brief writer's suggestion, not from `MASTER.md`.

Prerequisites: 16.1 Python coding interviews, 16.2 system design for agentic systems, and the three `MASTER.md` projects with decision records in `DECISIONS.md`.

## 1. Key terms

| Term | Meaning |
|---|---|
| Mock round | One sitting for one target role, six questions |
| Rubric | Fixed list of criteria with points, so scores compare over time |
| Follow-up | Second question that challenges the weakest part of your answer |
| Four-part answer | Decision, rejected alternative, evidence, cost |
| Host / client / server (MCP) | App that coordinates clients / keeps a connection to one server / program that gives context. One client per server |
| Stateless (MCP) | "Every request contains all the information needed to process it" |
| Workflow vs agent | Predefined code paths vs LLM directs its own process and tools |
| Context rot | Recall from the context declines as the window grows |
| Compaction | Summarise near the limit, start a new window with the summary |
| Just-in-time retrieval | Keep light identifiers, load data at runtime with tools |
| Task / trial / grader / transcript / outcome | One test / one attempt / scoring logic / full record of a trial / final environment state |
| pass@k / pass^k | At least one success in k tries (rises) / all k succeed (falls) |
| Checkpoint | Saved point to "resume from where the agent was when the errors occurred" |
| Rainbow deployment | Gradually shift traffic from old to new versions |
| Reranking | Filter so only the most relevant chunks reach the model |

## 2. How it works (per question)

```mermaid
flowchart TD
    A[Pick role, draw six questions] --> B[ONE question] --> C[Answer in 4 parts]
    C --> D[ONE follow-up] --> E[Answer it] --> F[Score 5 criteria, 0-2 each]
    F --> G[Then check fact list] --> H[Row in INTERVIEW_NOTES.md]
    H --> I{Six done?}
    I -- no --> B
    I -- yes --> J{42+, no Weak, no 0 on Correct?}
    J -- yes --> K[Passed, next role]
    J -- no --> L[Revise Weak areas, repeat with new questions]
```

1. Pick a role; draw questions face down from the bank (section 6 of the lesson).
2. Answer in 2-3 minutes. Open `DECISIONS.md` before, close it during.
3. Take one follow-up (printed one if alone).
4. Write the five scores first.
5. Check the fact list. You may lower a score, never raise one. A wrong statement drops Correct to 0.
6. Record a row with one specific "What to improve".

## 3. Syntax and commands

Rubric criteria: Correct, Decision and alternative, Evidence, Cost, Follow-up (0/1/2 each, max 10).
Points to quality: 0-4 Weak, 5-7 OK, 8-10 Strong.

`INTERVIEW_NOTES.md` columns:
```
| Date | Topic | Question | Answer quality (Weak / OK / Strong) | What to improve |
```

MCP `tools/list` reply (lesson example, shortened):
```json
{ "jsonrpc": "2.0", "id": 2,
  "result": { "resultType": "complete",
    "tools": [ { "name": "weather_current", "title": "Weather Information",
      "description": "Get current weather information for any location worldwide",
      "inputSchema": { "type": "object",
        "properties": { "location": { "type": "string",
          "description": "City name, address, or coordinates (latitude,longitude)" } },
        "required": ["location"] } } ],
    "ttlMs": 300000, "cacheScope": "public" } }
```
Methods: `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/get`. Version `2026-07-28` also has `_meta` and `server/discover` (optional).

Simplest grader (from "develop tests"):
```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()
```

pass@k vs pass^k (from "demystifying evals"): pass@k = at least one success in k tries, rises with k. pass^k = all k succeed, falls with k. Source example: 75% per trial gives about 42% for 3 of 3.

## 4. Decision rules

- Use stdio when the server is a local process, no network hop; not when other machines must share it.
- Use Streamable HTTP for a networked server (bearer tokens, API keys, custom headers; OAuth recommended for tokens); not when you need no network.
- Use a resource for data that gives context, a prompt for a reusable template, a tool for an executable function.
- Use multi-agent only after the simplest design fails; not when agents share context, have many dependencies, it is coding, or it is low value.
- Use RAG; not when the knowledge base is "smaller than 200,000 tokens" (put it in the prompt).
- Use compaction, notes or sub-agents for long tasks; use just-in-time retrieval instead of preloading.
- Use code graders for fast cheap checks; model graders for flexibility (calibrate vs humans, use a different model to grade); humans as gold standard.
- Use pass^k when the user needs it to work every time; pass@k when once is enough.
- Resume from checkpoints, not restart, on long failed runs.
- Do not run a mock round before the projects exist, as sole proof of understanding, to learn a topic first time, or as memorising.

## 5. Common mistakes

- Reciting the article, not the project → start every answer "In my project", one line per area prepared.
- Quoting a published number as yours → say "Anthropic reports", add your own measured number.
- Reading fact list before scoring → write five numbers first; lower only.
- No rejected alternative → name the option not picked and one reason per decision record.
- No cost named → state the cost you actually paid.
- Defending multi-agent on the "do not use it" question → check the four poor-fit questions.
- MCP with no version → name the version you built against.
- Mixing pass@k and pass^k → 75% per trial is about 42% for 3 of 3.
- Several questions at once → cards face down.
- Bluffing → "I have not verified that; I would check the spec".
- Not recording the round → one row per question, specific improvement.

## 6. Numbers and limits

- Round: 6 questions, 60 points; pass = total 42+ AND no Weak AND no 0 on Correct (content team, lesson 3.5).
- Anthropic reports agents use about 4x tokens of chat, multi-agent about 15x (multi-agent research system; not verified by the brief).
- Anthropic reports failed-retrieval cuts: 35% contextual embeddings, 49% plus contextual BM25, 67% plus reranking (contextual retrieval). Rerank: top 150 in, top 20 out.
- Skip RAG under 200,000 tokens (contextual retrieval).
- 75% per trial = about 42% for 3 of 3 (demystifying evals).
- Evals: start with "20-50 simple tasks drawn from real failures"; multi-agent article: about 20 real queries.
- `ttlMs` 300000 = cache for five minutes.
- OWASP LLM Top 10 (2025): 01 Prompt Injection, 02 Sensitive Info Disclosure, 03 Supply Chain, 04 Data and Model Poisoning, 05 Improper Output Handling, 06 Excessive Agency, 07 System Prompt Leakage, 08 Vector and Embedding Weaknesses, 09 Misinformation, 10 Unbounded Consumption.
- MCP security attacks: Confused Deputy (fix per-client consent), Token Passthrough, SSRF (`http://169.254.169.254/`), Session Hijacking, Local MCP Server Compromise (show exact command, get consent), Scope Minimization (no `*`). Say "the MCP security best-practices page", claim no version.
- Checked 2026-11-25; recheck MCP version and OWASP edition before a real interview.

## 6A. Depth facts (added 2026-11, deepening)

MCP (spec `2025-11-25`; name the version, `2026-07-28` is stateless):
- Lifecycle: `initialize` (`protocolVersion`, `capabilities`, `clientInfo`) -> server reply -> `notifications/initialized`. Only pings before the reply. No shutdown message: stdio closes stdin, then SIGTERM, then SIGKILL.
- HTTP: send `MCP-Protocol-Version` header. Bad version -> error `-32602` "Unsupported protocol version".
- Resources are application-driven, tools are model-controlled. Resource not found `-32002`. Tool failure = result with `isError: true`; protocol error = JSON-RPC error.
- Annotations: `readOnlyHint` (default false), `destructiveHint` (default true), `idempotentHint` (default false), `openWorldHint` (default true). All are hints, untrusted unless the server is trusted.
- Elicitation: `elicitation/create`, `mode` form (flat primitives) or url. `action` = accept / decline / cancel. Never ask for secrets in form mode; use URL mode. `-32042` = URL elicitation required.
- Auth: 401 + `WWW-Authenticate` with `resource_metadata` -> RFC 9728 metadata -> auth server metadata. PKCE `S256` required, `resource` (RFC 8707) in both requests, Bearer header never in query, validate audience, no passthrough. 403 `insufficient_scope` -> step-up, few retries.
- Inspector: `npx @modelcontextprotocol/inspector <server command>`; `--cli ... --method tools/list`; Node 22.23.4+/24.22.1+/26.12.1+.

Multi-agent and Claude Code:
- Manager (`Agent.as_tool()`, one owner) vs handoff (`transfer_to_<agent_name>`, specialist takes over; `input_filter` edits history). A2A: agent to agent, opaque, Agent Card at `/.well-known/agent-card.json`.
- SDK subagent: fresh context, only the prompt string goes in, only the final message comes back. `Agent` tool must be in `allowed_tools`. Caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (3), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (20), `max_budget_usd` (`error_max_budget_usd`).
- Permission modes: default, acceptEdits, plan, auto, dontAsk, bypassPermissions (containers/VMs only). Order deny > ask > allow, first match wins. CLAUDE.md does not change rules.
- Hook: PreToolUse, reads JSON on stdin, stderr reason, exit 2 blocks. Shell can still bypass, so add `Edit(...)` deny rules.
- Sandbox: default off; Seatbelt/bubblewrap; reads include `~/.ssh`; Read/Edit/Write, MCP servers and hooks run outside it; use a container or VM for stronger isolation.

RAG and context:
- pgvector HNSW: `m` 16, `ef_construction` 64, `hnsw.ef_search` 40. Post-filter pitfall: 10% match at ef_search 40 -> about 4 rows. `hnsw.iterative_scan` in 0.8.0+.
- RRF: sum of `1/(rank + k)`, `k = 60`. HyDE: research paper, Experimental. Chunking is "semipermanent".
- Caching: `cache_control` ephemeral, order tools > system > messages, up to 4 breakpoints, 5 min default or `"ttl": "1h"`. Write 1.25x / 2x, read 0.1x. Cache reads do not count toward ITPM. Changing tools invalidates all.
- Tool-result clearing: beta `context-management-2025-06-27`, `clear_tool_uses_20250919`, trigger 100,000, keep 3. Server compaction `compact_20260112`.
- Memory tool `memory_20250818`, client-side, `/memories`; block `../`. `count_tokens` is free and an estimate; newer tokenizers about 30% more tokens.
- OWASP LLM07: do not put secrets in prompts; authorisation is not the LLM's job.

Eval, security, debugging:
- 95% CI = mean +/- 1.96 x SEM; cluster grouped questions (can be over 3x larger); paired differences for model comparison; 20-50 tasks gives a wide interval.
- Judge biases: position, verbosity, self-enhancement.
- Lethal trifecta: private data + untrusted content + external communication. Remove a leg.
- OWASP: LLM03 supply chain (SBOM), 04 poisoning (provenance), 09 misinformation (grounding), 10 unbounded consumption (quotas, Denial of Wallet).
- Errors: 400, 401, 402, 403, 404, 409, 413, 429, 500, 504, 529. Log `request_id`. SDK retries 2 times, honours `retry-after`, backoff 0.5 to 8 s, no retry inside a stream.
- 429 causes: rate limit; `enforced_spend_limit_reached` (no retry-after); `ramp_limit_exceeded`. Ramp: raise one step per minute. Batches exempt from ramp limits.
- Postmortem: blameless, "not punishment". Anthropic's slow detection: noisy evals, privacy limits.
- Team advice, not sourced: timeout cascade (stacked retries), debug order (status, request_id, error_code, cache rate, prompt/tool changes, traces), STAR for behavioural answers, follow-up ladder (recall, mechanism, failure).
- Not verified: tool poisoning/rug pull, query rewriting, RAG freshness, Batches discount.

Bank: every area now has 5+ questions in the lesson (section 6, depth banks 6.1A-6.7A, new banks 6.8 Claude Code/SDK, 6.9 cost, 6.10 behavioural). Swap at most two of six per round.

## 7. Interview one-liners

1. **Colleague wants four agents for one step?** Start from the simplest design (single call, workflow or one agent). Check poor fit: shared context, many dependencies, coding, low value. Anthropic reports about 15x tokens; cite my own measured gain to justify it.
2. **Passes 3 of 4. Ship?** Depends: pass@k rises with k, pass^k falls. 75% per trial is about 42% for 3 of 3. Ship if once is enough, not if every time.
3. **How does the agent learn what an MCP server can do?** Client sends `tools/list`; server returns `name`, `title`, `description`, `inputSchema`; later `tools/call`. Name the version; `2026-07-28` is stateless, roots, sampling and protocol logging deprecated.
4. **Server forwards the user's token downstream?** Token Passthrough: servers MUST NOT accept tokens not issued for them. Start with minimal scopes, avoid wildcard scopes such as `*`.
5. **Review a junior's agent design?** Ask for decision, rejected alternative, evidence, cost; one question at a time on the weakest part; specific feedback, recorded; credit published figures. It is one reviewer's judgement.

## 8. Explain it back

Answer in your own words, without looking. Vague answers get challenged.

1. Name the four parts of an answer. Which two do interviewers push hardest on, and why can't someone who only read about a pattern supply them?
2. State the three-part pass mark. Why does one 0 on Correct fail the round, and why write scores before opening the fact list?
3. "Multi-agent uses 15 times the tokens, so never use it." Fix two things: whose number it is, and how the decision should be made (poor-fit list plus your own project).

## 9. Links

- Multi-agent research system (cost, poor fit, production lessons): https://www.anthropic.com/engineering/multi-agent-research-system
- MCP architecture overview: https://modelcontextprotocol.io/docs/learn/architecture
- Demystifying evals for AI agents: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
