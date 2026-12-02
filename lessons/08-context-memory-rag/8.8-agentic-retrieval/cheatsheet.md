# 8.8 Cheat sheet: Agent-driven retrieval (a search tool instead of a fixed pipeline)

**What it is:** you give the model a search tool and let it decide whether to search, what to query, whether to search again and when to stop. The retriever stays the same, and only the decider changes (your code vs the model). Maturity: **Emerging** (tool-use mechanics underneath are Established; Agent SDK is on a 0.2.x line, python `claude-agent-sdk` 0.2.189 checked 2026-11-25, so pin the version).

**Cost note:** every run calls a model, so it needs an Anthropic API account and key, and it costs money. An agent usually makes several model calls per question, so this topic costs more per question than 8.5 to 8.7.

## Key terms

| Term | Meaning |
|---|---|
| Workflow | LLMs and tools orchestrated through predefined code paths. Your code fixes the steps. |
| Agent | LLM dynamically directs its own process and tool use. |
| Fixed pipeline | Search once, chunks into prompt, one model call. It is a workflow. |
| Pre-inference retrieval | Retrieval before the model starts working (the pipeline). |
| Agent-driven / agentic / just-in-time retrieval | Model gets a search tool; data is loaded at runtime when needed. |
| Hybrid | Retrieve some data up front, and give the agent the tool for follow-up. |
| ACI (agent-computer interface) | Everything the model sees of a tool: name, description, inputs, outputs. |
| Stopping condition | A rule that ends the loop even if the model wants to continue. |
| `ResultMessage` | End-of-run message with `subtype`, `result`, `num_turns`, `duration_ms`, `total_cost_usd`, `usage`. |
| Run that hits a cap | A run ending in `error_max_turns` or `error_max_budget_usd`. |

## How it works

1. Program builds options: register server in `mcp_servers`, approve tool in `allowed_tools`, set `tools=[]`.
2. Run starts. Tool search is on by default, so you may see a `ToolSearch` step in the trace.
3. Model reads the question and decides: answer now, or call the tool. Nothing forces a search.
4. Model calls `mcp__{server_name}__{tool_name}` with a query it wrote.
5. Your handler runs in your program, calls the same `retrieve`, returns `content` blocks (chunk IDs plus text).
6. If the handler fails, the loop continues. Uncaught = raw message; caught with `is_error: True` = your message.
7. Model reads the result and searches again or answers. Each round re-sends the conversation, so cost grows.
8. Run ends: `"success"`, or a cap (`error_max_turns` / `error_max_budget_usd`).
9. Program reads `ResultMessage` and records answer, cost, turns, duration.

```text
question -> Model -> search_docs("refund") -> retrieve -> chunks -> Model
                  -> search_docs("refund digital goods") -> chunks -> Model -> answer
```

## Syntax and commands

Install and run (Python 3.10 or later):

```bash
pip install claude-agent-sdk
python agentic_search.py
```

Tool and server (not run by the content team, verify in the lab):

```python
@tool("search_docs", "<long description>",
      {"query": Annotated[str, "A few key words, not a full sentence"]},
      annotations=ToolAnnotations(readOnlyHint=True))
async def search_docs(args: dict[str, Any]) -> dict[str, Any]: ...
    # ok:   {"content": [{"type": "text", "text": json.dumps(hits)}]}
    # fail: {"content": [...], "is_error": True}
docs_server = create_sdk_mcp_server(name="docs", version="1.0.0", tools=[search_docs])
```

Options (not run by the content team, verify in the lab):

```python
ClaudeAgentOptions(
    mcp_servers={"docs": docs_server},
    allowed_tools=["mcp__docs__search_docs"],  # mcp__{server}__{tool}
    tools=[],             # no built-in tools
    max_turns=8,          # default None = no cap
    max_budget_usd=0.50,  # client-side estimate, can overshoot
    model="sonnet",
)
```

Harness loop (keep the result, do not filter on success):

```python
row = {"question": question, "subtype": "no_result", "exception": None}
try:
    async for message in query(prompt=INSTRUCTIONS + question, options=options):
        if isinstance(message, ResultMessage):
            row.update(
                subtype=message.subtype, answer=message.result,
                cost_usd=message.total_cost_usd, turns=message.num_turns,
                seconds=message.duration_ms / 1000, usage=message.usage,
            )
except Exception as error:  # a capped run may raise after its ResultMessage
    row["exception"] = repr(error)
row["searches"] = list(SEARCH_LOG)
```

Wildcard (from resources.md): `mcp__docs__*` covers every tool on that server. `subtype` values: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. Every `error_*` has `is_error=True`, and `result` is `None` on them.

## Decision rules

- Use the **fixed pipeline** when it already passes your evaluation, speed matters more than a small quality gain, there is a hard per-question cost ceiling, or most questions are simple one-fact lookups. Not when you need re-search or rephrasing.
- Use the **agent with a search tool** when your own numbers show a clear gain on multi-part questions at acceptable cost and latency. Not when it only adds cost.
- Use a **hybrid** to get speed on simple questions plus follow-up on hard ones. It costs more to build and evaluate.
- Use `tools=[]` so the agent can use only the search tool, and when you want to measure search alone.
- Use the dict schema `{"query": ...}` for simple required inputs. Use a full JSON Schema dict for enums or optional fields (leave out of `required`, read with `args.get()`).
- Default guidance: find "the simplest solution possible, and only increasing complexity when needed."
- Maturity labels: fixed pipeline **Established**; agent with search tool **Emerging**; hybrid **Emerging**; multi-agent research **Emerging** (first, third and fourth are the content team's reading).

## Common mistakes

- Different model, index or retriever for each system → wrap the same 8.7 `retrieve`, same model, same dataset.
- No stopping condition → set `max_turns` and `max_budget_usd`, count runs that hit a cap.
- Keeping only `subtype == "success"` → record every `ResultMessage`; runs that hit a cap count as failures and keep their cost and time.
- Judging from one run → repeat each question, report average and spread.
- Built-in tools left on → `tools=[]`.
- `searches` empty but there is an answer → check the exact `allowed_tools` name, then the instructions.
- Long whole-sentence queries → tell the agent to start short and broad, then narrow.
- Over-searching simple questions → add effort guidance; review results per call.
- Huge tool results (`input_tokens` climbs) → fewer chunks, truncate with a steering message, or add `"concise"` format.
- No chunk IDs returned → return `chunk_id` per chunk and ask for citations.
- Raw exception reaches the model → catch it, return `is_error: True` with what to try.
- Confused by `ToolSearch` step → nothing is broken; note it when counting steps.
- Quoting "4x tokens" as your own → measure your own ratio.

## Numbers and limits

- `max_turns` default: `None` (no cap). Source: Agent SDK Python reference.
- Lesson starting values `max_turns=8`, `max_budget_usd=0.50`: the content team's choice, not docs recommendations.
- Lesson values `max_turns=8` allow 7 searches plus the answer.
- Anthropic Research system: agents use about 4x the tokens of chat, multi-agent about 15x. These are not a prediction for your dataset (research-system article). The "3-10 tool calls" figure is for that system too, so do not borrow it as a scale.
- `response_format` "concise" used about one-third of the tokens in the article's Slack example (writing-tools article).
- Claude Code caps tool responses at 25,000 tokens by default (writing-tools article).
- No published benchmark for pipeline vs agent was found. Every number in your comparison must be one you measured.
- Unverified in the lesson: whether `ToolSearch` uses a turn of its own, the meaning of `duration_api_ms`, a way to force a tool in the Agent SDK, any official page on query decomposition or "clarify" routing.

## Deepening additions (added 2026-11, deepening)

**Turns and caps** ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- Turn = one pass: Claude output, then tool calls run, results fed back. Ends when output has no tool calls.
- `max_turns = searches allowed + 1` (the final text-only turn counts). Too low gives `error_max_turns` and no `result`.
- A capped single-shot `query()` yields the `ResultMessage`, then raises (e.g. `Reached maximum number of turns`). Read the result inside the loop, catch outside. Connection failures yield no result message. Confirm on your version.
- Every subtype has `total_cost_usd`, `usage`, `num_turns`, `session_id` (cost fields optional in Python: check `None`). Budget can overshoot by one response. Defaults: no limit.

**`system_prompt`** ([doc](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts))
- Unset = minimal prompt (no safety text). Custom string replaces everything (add the system-reminder sentence). `{"type": "preset", "preset": "claude_code", "append": "..."}` is lowest risk. `{"type": "file", "path": ...}` for long prompts. Non-coding agents: write your own.

**Forcing search** ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))
- `tool_choice`: `auto` (default), `any`, `tool`, `none`. `any` and `tool` return 400 on Sonnet 5.5, Opus 5.5 and other listed models, and with manual extended thinking. Forced calls skip prose and thinking; changing `tool_choice` invalidates cached message blocks. `disable_parallel_tool_use` goes inside `tool_choice`.
- No `tool_choice` found in the Agent SDK options read. Steer by prompt, then track the skipped-search rate (runs with zero searches).

**Routing and corrective ideas** (Experimental; abstracts only)
- Adaptive-RAG: small classifier routes to no, single-step or iterative retrieval. CRAG: evaluator scores documents, may add web search. Self-RAG: trained model with reflection tokens. A prompt-level "rewrite and retry at most N times" only approximates these.
- Agent version: no retrieval = no tool call; iterative = several calls; clarify = `AskUserQuestion` (built-in, removed by `tools=[]`).

**Multi-hop, tools and filters**
- Second search uses the first result (the loop). Parallel read-only calls in one turn need `readOnlyHint`. Filters = schema enum or optional string; validate in the handler. Optional params: leave out of `required`, read with `args.get()`. Descriptions: 3-4+ sentences; consolidate tools; namespace names.

**Native citations and hosted tools**
- `search_result` block: `type`, `source`, `title`, `content` (text blocks), optional `citations: {"enabled": true}` (same on all results). Citation: `search_result_location`, `search_result_index`, `start_block_index`, `end_block_index` (exclusive), whole-block granularity. Messages API only: not in documented Agent SDK handler return types.
- Hosted `web_search` ($10 per 1,000 searches plus tokens, `max_uses`, `allowed_domains` or `blocked_domains`) and `web_fetch` (no extra charge, only URLs already in the conversation) search the open web, not your corpus.

**Trajectory metrics** ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Log per question: searches (count `ToolUseBlock` named `mcp__docs__search_docs`), distinct and repeated queries, turns, seconds, cost, chunks returned vs cited, skipped-search, cap hit. Grade the outcome, not the path. pass@k = one success in k; pass^k = all k succeed.

**Injection through retrieved content** ([mitigate-jailbreaks](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks))
- Untrusted text only in tool results; say where it came from; `<untrusted_content_policy>` in the system prompt; JSON-encode strings; least privilege (search-only agent); optional Haiku screening call per result (extra cost and latency); red-team with a planted chunk.

**Added mistakes:** off-by-one in `max_turns`; reading the result after the raise; forcing a tool on a model that rejects it; copying the Opus 5 forced-tool sample; mixing `search_result` with hosted web search; grading the path; trusting retrieved text; passing model filters straight to the DB; replacing `system_prompt` and losing the safety and system-reminder text.

## Limits and alternatives

Limits of agent-driven retrieval:

- Slower: "Runtime exploration is slower than retrieving pre-computed data."
- More expensive: "These architectures burn through tokens fast."
- Less predictable: two runs of one question can differ.
- It can skip the search: nothing forces a tool call. Check `searches` for empty lists.
- It can end without an answer: a run that hits a cap has an `error_*` subtype. The fixed pipeline has no such outcome.
- Only as good as the retriever: more searches do not fix an index that lacks the answer.
- Moving SDK: version 0.2.x, names and defaults may change.

| Design | Trade-off | Maturity |
|---|---|---|
| Fixed pipeline (8.5 to 8.7) | Fast, cheap, predictable. Cannot search again or rephrase. | Established |
| Agent with a search tool | Adapts across several searches. Slower, costlier, can fail in new ways. | Emerging |
| Hybrid | Speed on simple questions plus follow-up on hard ones. More to build and evaluate. | Emerging |
| Multi-agent research (topic 6.6) | About 15x the tokens of chat in Anthropic's system. | Emerging |

## Real-world use

- **Hybrid example:** retrieve some data up front, put it in the prompt, and still give the agent the search tool for follow-up. Claude Code puts CLAUDE.md in up front and uses glob and grep on demand. "The decision boundary for the 'right' level of autonomy depends on the task."
- **Search-tool design:** return high-signal context (readable names, not UUIDs); consolidate search and fetch into one call; offer `response_format` "concise" / "detailed"; control size with pagination, range selection, filtering or truncation; steer with truncation messages and errors; "Poka-yoke your tools"; mark read-only with `ToolAnnotations(readOnlyHint=True)` (metadata, not enforcement).
- **Evaluation:** use realistic tasks. Track runtime, total tool calls, token consumption and tool errors. Many redundant calls may mean pagination or limit defaults need adjusting. Keep a held-out test set.
- **Cost control:** set `max_turns` and `max_budget_usd`. The budget is a client-side estimate that can overshoot, so set it below your real limit. `usage` covers the top-level loop only (no subagents). Each extra search re-sends the conversation.
- **Observability:** log every query, the chunk IDs returned and every run's `subtype`. Alert on the share of runs ending in `error_max_turns` or `error_max_budget_usd`.

## Explain it back

1. Both systems call the same retrieval function. What differs? Use "workflow" and "agent", and say who decides whether to search, what to search for, and when to stop.
2. Trace one agent run for a two-chunk question, from building the options to reading the `ResultMessage`. Say why `tools=[]` is set, what the handler returns, why each search adds cost, and the two ways a run can end.
3. "Should we replace our RAG pipeline with an agent?" Describe your experiment: what you hold the same, what you measure, why you repeat runs, why you split simple and multi-part questions, and one result that makes you keep the pipeline.

## Interview one-liners

1. **Pipeline vs agent-driven retrieval?** Pipeline: your code searches once, then one model call. Agent-driven: the model gets a search tool and decides whether, what and when to search. The retriever can be identical.
2. **How do you design the search tool?** It is the ACI: a thorough description, high-signal results with chunk IDs, bounded response size, `is_error: True` with a fix hint, read-only, and logged queries.
3. **How do you compare them fairly?** Same golden dataset, model, retrieval function and index. Measure quality, cost, seconds and tool calls, repeat runs, split simple from multi-part, and keep capped runs.
4. **Runs are costly and sometimes never finish?** Set `max_turns` and `max_budget_usd` (leave headroom), check result size and redundant queries in the logs, add effort guidance, alert on cap rate, consider a hybrid.
5. **Replace our RAG pipeline with an agent?** It depends, so measure first. Keep the pipeline if there is no meaningful gain or most questions are simple. Favour the agent for a clear multi-part gain at acceptable cost, or go hybrid.

## Links

- Building effective agents (workflows vs agents, simplicity, stopping conditions, ACI): https://www.anthropic.com/engineering/building-effective-agents
- Effective context engineering for AI agents (pre-inference vs just-in-time, hybrid): https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- How we built our multi-agent research system (4x/15x tokens, short broad queries): https://www.anthropic.com/engineering/multi-agent-research-system
- Writing effective tools for agents (concise format, 25,000-token cap, evaluating tools): https://www.anthropic.com/engineering/writing-tools-for-agents
- Give Claude custom tools, Agent SDK (`@tool`, `create_sdk_mcp_server`, naming, errors): https://code.claude.com/docs/en/agent-sdk/custom-tools
- Agent SDK Python reference (`ResultMessage`, `ClaudeAgentOptions`): https://code.claude.com/docs/en/agent-sdk/python
- Tool use overview (tool results count as input tokens): https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- claude-agent-sdk on PyPI (version, Python 3.10+): https://pypi.org/project/claude-agent-sdk/
