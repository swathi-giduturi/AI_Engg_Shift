# 2.2 Cheat sheet: Tool use and the hand-written agent loop

## 1. What it is

The model asks for your functions to be run (`tool_use`), your code runs them and answers (`tool_result`), and a loop repeats this until `stop_reason` is no longer `tool_use`.

**Maturity:** core pattern, descriptions, `tool_choice` `auto`/`none`, parallel calls, `is_error`, and `strict` = **Established** (strict docs status `stable`). Forced `tool_choice` (`any`/`tool`) = Established but model-dependent. SDK tool runner = **Emerging** (docs mark it `beta`). `input_examples` = Emerging.

All code in the lesson is a learning prototype and is "Not run by the content team", so run it in the lab before trusting it.

## 2. Key terms

| Term | Meaning |
|---|---|
| Client tool | Runs in your app. Server tools (`web_search`, `code_execution`) run on Anthropic's side (not covered). |
| Tool definition | Dict with `name`, `description`, `input_schema`, passed in top-level `tools`. |
| `tool_use` block | Model's request: `id`, `name`, `input`. Lives in an `assistant` message. |
| `tool_result` block | Your answer: `type`, `tool_use_id`, optional `content`, optional `is_error`. Lives in a `user` message. |
| Agent loop | Call model, run requested tools, send results, repeat. |
| Dispatcher | One function (`run_tool`) that maps a tool name to real code. |
| Strict tool use | `"strict": true`: API guarantees `input` matches the schema (grammar-constrained sampling). |
| `tool_choice` | Request setting: `auto`, `any`, `tool`, `none`. |
| Parallel tool use | Several `tool_use` blocks in one response. |
| Tool runner | SDK helper that runs the loop for you (`@beta_tool`). |
| Indirect prompt injection | Untrusted text inside tool results trying to instruct the model. |

## 3. How it works

```text
you:   messages + tools            -->  API
API:   stop_reason="tool_use", content=[text?, tool_use(id,name,input) ...]
you:   run each tool (try/except)
you:   append assistant msg = response.content (unchanged)
you:   append ONE user msg = [tool_result per tool_use, matched by tool_use_id]
you:   call again with same tools  -->  repeat
API:   stop_reason="end_turn"      -->  exit
```

1. Send `messages` and `tools`.
2. If `stop_reason != "tool_use"`, leave the loop.
3. For every `tool_use` block, run the tool; on failure build `is_error: true`.
4. Append the assistant message, `response.content` unchanged.
5. Append one user message with all `tool_result` blocks (results first, any text after).
6. Call the model again with the same `tools`. `messages` grows by 2 per round.
7. Stop on non-`tool_use`, or at your own turn cap (the official tutorial loop has none; the cap is the content team's safeguard).

Ordering rules (break either and you get a 400): the result message comes immediately after the `tool_use` message; `tool_result` blocks come before any text.

## 4. Syntax and commands

Tool definition and strict mode (Part 3):
```python
{"name": "get_weather", "description": "...", "strict": True,
 "input_schema": {"type": "object",
   "properties": {"location": {"type": "string"},
                  "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]}},
   "required": ["location"], "additionalProperties": False}}
```

Loop core (Part 2):
```python
for _ in range(MAX_TURNS):
    response = client.messages.create(model=MODEL, max_tokens=1024, tools=tools, messages=messages)
    if response.stop_reason != "tool_use":
        break
    # per tool_use block: try run_tool -> {"type":"tool_result","tool_use_id":block.id,"content":json.dumps(result)}
    # except Exception as exc -> same block with "content": str(exc), "is_error": True
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": tool_results})
```

Error result (docs):
```json
{"type": "tool_result", "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
 "content": "ConnectionError: the weather service API is not available (HTTP 500)", "is_error": true}
```

Parallel off, flag goes INSIDE `tool_choice` (Part 4):
```python
tool_choice={"type": "auto", "disable_parallel_tool_use": True}
```

Skipped call still gets a result (Part 4):
```python
if failed:
    tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                         "content": "Not executed: a preceding call failed.", "is_error": True})
```

Tool runner (Part 5):
```python
from anthropic import Anthropic, beta_tool
@beta_tool
def get_weather(location: str, unit: str = "fahrenheit") -> str:
    """Get the current weather in a given location.

    Args:
        location: The city and state, e.g. San Francisco, CA
        unit: Temperature unit, either 'celsius' or 'fahrenheit'
    """
    return json.dumps({"temperature": "20°C", "condition": "Sunny"})

runner = client.beta.messages.tool_runner(model="claude-opus-5-5", max_tokens=1024,
                                          tools=[get_weather], messages=messages)
for message in runner: print(message)
```

Other names: `@beta_async_tool` (async client), `runner.until_done()` (final message), `max_iterations` (cap, you set it), `runner.generate_tool_call_response()` (intercept errors, returns `{"role":"user","content":[...]}` or `None`), `runner.append_messages(...)` (you manage history), `set_messages_params()`, `ANTHROPIC_LOG=info|debug`.

### Deepening additions (2026-11)

Thinking in the loop: append `response.content` whole (thinking blocks + `signature` must come back unchanged within a tool turn). Altered block gives 400 "`thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified". Keep history append-only on preserved-thinking models (Sonnet 5.5, Haiku 5.5, Opus 5.5): changed `system`/`tools`/earlier messages gives 400 "Invalid `signature` in `thinking` block...". Do not toggle thinking mid-turn (silently disabled). Sonnet 5.5: no `disabled`; use `{"type": "between_tools"}`. Sonnet/Haiku 5.5 think adaptively by default; `enabled` + `budget_tokens` is a 400. `display` defaults to `"omitted"` (empty text, signature set). Thinking tokens are output tokens and share `max_tokens`.

`tool_result.content`: string, or list of `text`/`image`/`document`/`search_result` blocks, or omitted. Text before `tool_result` blocks gives 400.

`max_tokens` with last block `tool_use`: do not run, do not append; retry same `messages`/`tools` with larger `max_tokens` (ceiling + retry cap).

Unknown tool name / bad input, strict off: docs give no guaranteed behaviour (not verified). Write a dispatcher guard: dict lookup, check required keys, return `is_error` listing valid names. Strict on: name always valid, input follows schema. Runner: "not found" error result for unknown names; Claude's input "is not validated at runtime".

Parallel read-only with asyncio:
```python
async def run_batch(response):
    uses = [b for b in response.content if b.type == "tool_use"]
    return list(await asyncio.gather(*(run_one(b) for b in uses)))  # run_one never raises
```
`gather` keeps result order; default leaves other tasks running if one raises; `return_exceptions=True` returns exceptions as results; `TaskGroup` cancels the rest; `asyncio.to_thread` for sync tools. All results in ONE user message (separate messages teach the model to stop calling in parallel).

Measuring: no docs "tool selection accuracy" metric. Own method: labelled prompts (include "no tool"), record first `tool_use.name`, match rate. Also collect runtime, call count, tokens, tool errors; "average tools per message" should be > 1.0 if parallel works.

Runner depth: `max_iterations` has no documented default (always set). Python runner stops on stop reasons other than `tool_use`, `pause_turn`, `compaction` (yields them). Break does not stop it: `until_done()` resumes; `runner.close()` ends it. `from anthropic.lib.tools import ToolError` = intentional error (not logged; may hold content blocks); plain exception = `repr()` and logged. `stream=True` then `get_final_message()`. `run_tools_eagerly=True` + `stream=True`: one at a time, `defer_tool_call`, a call that ran cannot be taken back. Compaction: `compact_20260112` edit in `context_management` + beta, or `runner.compact_before_next_turn()` (one kind per runner); `compact-2026-01-12` is the beta for threshold compaction (`compact_20260112` edit); `compact-2026-09-04` is the beta for on-demand compaction (`compact_before_next_turn()`). The runner adds neither, so pass the one that matches the kind you use, and use only one kind per runner. On-demand compaction returns `stop_reason` "compaction" (top-level usage 0, cost in `usage.iterations`, not counted toward `max_iterations`). Compaction `max_tokens` caps the whole summary call including thinking, so allow several thousand (docs samples use 4096). A missing summary is a 200 with empty `content`: check `stop_reason` (`max_tokens` = resend larger; `model_context_window_exceeded` = shorter `instructions` or fewer messages; `tool_use` = tell it not to call tools; `refusal`/`end_turn` = continue without a summary). Whether a runner stops on a `max_tokens` compaction turn is unverified (content team inference). Store blocks with `to_dict()` / `model_dump(exclude_none=True)`, never a plain `model_dump()`. Whether the default runner runs parallel calls concurrently: unverified.

MCP tools in the loop: `{"name": t.name, "description": t.description, "input_schema": t.input_schema}` from `list_tools()`; `call_tool(name, input)` replaces `run_tool`; forward `result.is_error`; cap turns (`MAX_TOOL_TURNS = 10`). Full client is topic 5.5.

Security: tool results are data not instructions; keep inside `tool_result`; allowlist tools and args in code; cap big results; approval for writes (content team's rules).

Maturity: thinking round-trip rules Established; per-model thinking details Emerging; runner extras Experimental to Emerging.

## 5. Decision rules

- Use `strict: true` when bad input would break something; not as a substitute for validating values (ranges, IDs, permissions).
- Use `auto` + strict when forcing fails; use structured outputs when you need a fixed JSON response shape.
- Use `any`/`tool` only on models that accept it; not on Sonnet 5.5, Opus 5.5 or under manual extended thinking (400 error).
- Run read-only independent calls in parallel (`asyncio.gather`); not writes, shared state or ordered calls (content team's advice).
- Use `disable_parallel_tool_use` inside `tool_choice` when you want at most one call per turn; not as a top-level argument.
- Use the SDK tool runner for most apps; use the manual loop for human-in-the-loop approval, custom logging, conditional execution, or control of batching, ordering and error handling.
- Consolidate related actions into one tool with an `action` parameter; namespace names (`github_list_prs`); return only high-signal fields and stable IDs.
- Do not use tools when the model can answer from the prompt alone.
- Good description covers: what it does, when to use and when not, each parameter, caveats (incl. what it does NOT return). At least 3 to 4 sentences. Test with 5 to 10 prompts, some where the tool should NOT be used (content team's advice).
- Do not ask for "reasoning" in a parameter (`reasoning_extraction` refusal); ask for a short explanation or evidence.

## 6. Common mistakes (mistake → fix)

- No `tool_result` for a `tool_use` (esp. on failure or skip) → one result per id, `is_error: true`, wrapped in try/except.
- Text before `tool_result` blocks, or a message in between → results first, text after, result message immediately next.
- `next(...)` takes only the first `tool_use` → loop over all blocks, all results in ONE user message.
- Rebuilding the assistant message → append `response.content` unchanged.
- A `"role": "tool"` message → no such role; use `user` with `tool_result`.
- No iteration cap → `for _ in range(MAX_TURNS)` and report when hit.
- Treating every exit as success → branch on `stop_reason`; `end_turn` and `stop_sequence` exit; `max_tokens`, `refusal` and `model_context_window_exceeded` are not final answers.
- Error text "failed" → say what went wrong and what to try next; cap retries.
- One-line descriptions → 3 to 4+ sentences, covering the four points.
- Parsing the text before `tool_use` → decide from `stop_reason` and block `type` only.
- Forgetting to resend `tools`, or returning huge results → resend each call; return high-signal data.
- `disable_parallel_tool_use` at top level → put it inside `tool_choice`.
- Forcing `tool_choice` on Sonnet 5.5 / Opus 5.5 → `auto` + strict.
- Believing strict makes input safe → it guarantees shape only; validate values.
- Running writes in parallel → one at a time, in order.
- Runner with no cap, hidden errors → `max_iterations`, `ANTHROPIC_LOG=debug`, or `generate_tool_call_response()`.
- Rebuilt assistant message drops thinking block → append `response.content` verbatim.
- Edited `system`/`tools`/history with thinking on → keep append-only.
- Running a `max_tokens`-truncated `tool_use` → retry with higher `max_tokens`.
- `asyncio.gather` with raising tools or writes → catch inside each task; writes sequential.
- One user message per parallel result → all results in one message.
- Break from runner loop assumed to stop it → `runner.close()`.

## 7. Numbers and limits

| Fact | Source |
|---|---|
| `name` regex `^[a-zA-Z0-9_-]{1,128}$` | define-tools |
| Description: at least 3 to 4 sentences | define-tools |
| Hidden tool-use system prompt: 286 tokens (Sonnet 5.5, `auto`) | overview |
| `input_examples`: about 100 to 200 input tokens each; invalid one usually gives 400 | define-tools |
| Strict schemas cached up to 24 hours (no sensitive data in property names, `enum`, `const`, `pattern`) | strict-tool-use |
| Strict: JSON Schema subset only; computer use and browser use tools reject it | strict-tool-use |
| Forced `tool_choice` gives 400 on Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1, Mythos 5.1 | define-tools |
| Compaction thresholds in runner examples: 100,000 input tokens (`compact_before_next_turn`); TS retry ceiling `MAX_TOKEN_CEILING = 8192` | SDK tools.md, tool-runner |
| Not confirmed: runner `max_iterations` default, runner parallel concurrency, strict cost overhead, raw-API behaviour for undefined tool names | lesson section 7 |

Stop reasons: `end_turn` exit; `tool_use` continue; `max_tokens` truncated (may leave incomplete `tool_use`); `stop_sequence` exit; `pause_turn` server-tool loop only; `refusal` HTTP 200, exit and report; `model_context_window_exceeded` truncated, exit and report. API 4xx/5xx are exceptions (topic 2.4).

## 8. Interview one-liners

1. **What happens when a model "calls a tool"?** It returns a `tool_use` request (`stop_reason="tool_use"`); your code runs the function, appends the assistant message plus one user message of `tool_result` blocks, and loops. No `tool` role exists.
2. **What can go wrong in a hand-written loop?** No natural end (add a turn cap and report it), tool failures (still send `is_error` results), unbounded retries, unhandled stop reasons, and growing cost as `messages` is resent each turn.
3. **Agent picks the wrong tool. Investigate how?** Fix descriptions first (what, when/when not, params, caveats), consolidate and namespace tools, re-run 5 to 10 test prompts; do not parse the model's text.
4. **Security concerns with tools?** `input` is model-written (shape is not safety, so validate values); tool results can carry indirect prompt injection; a turn cap is the content team's safeguard against a runaway, costly loop.
5. **What does `strict` give, and would you force a tool?** Schema-valid input and a valid name via grammar-constrained sampling, shape only. Forcing (`any`/`tool`) fails on Sonnet 5.5 and Opus 5.5, so use `auto` + strict.
6. **Three tool calls, one fails?** Process all blocks (reads together, writes in order), return one `tool_result` each in one user message before any text, `is_error: true` for the failure and for any skipped call, cap retries.
7. **Why hand-write when a runner exists?** You see and control every step (caps, errors, logging, stop reasons); use the runner (Emerging, `beta`) when the loop is not what you need to control.

## 9. Links

- Handle tool calls (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Define tools (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Tool runner, SDK (Essential, beta): https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner
- Strict tool use (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
- Parallel tool use (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- Thinking (Essential): https://platform.claude.com/docs/en/build-with-claude/thinking
- Thinking in tool workflows: https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows
- Troubleshooting thinking (Optional): https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
- Python SDK tools.md (Optional): https://github.com/anthropics/anthropic-sdk-python/blob/main/tools.md
- Writing effective tools for AI agents (Essential): https://www.anthropic.com/engineering/writing-tools-for-agents
- MCP client tutorial (Optional): https://modelcontextprotocol.io/docs/2026-07-28/develop/build-client.md
