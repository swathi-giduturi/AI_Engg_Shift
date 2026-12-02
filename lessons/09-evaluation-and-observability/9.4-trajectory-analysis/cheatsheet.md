# 9.4 Trajectory analysis (Extended: tool-call, router and multi-turn evaluation) - Cheat sheet

**What it is:** record the full path an agent took in each trial, then use code rules, hand reading and failure counts to find wasteful or wrong paths, fix the biggest category, and prove the change with before and after numbers.

**Maturity:** **Emerging** (no standard format or tooling; SDK is 0.x, version 0.2.189 on 2026-11-25; OTel agent traces are beta). Pin the SDK version. Code in the lesson is a learning prototype, **not run by the content team**: you verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Trajectory (= transcript, trace) | Complete record of one trial: outputs, tool calls, reasoning, intermediate results |
| Outcome | Final state of the environment, not what the agent says it did |
| Turn | One pass through the agent loop (each pass with tool calls, plus one final text-only response) |
| Step | Lesson's word for one tool call (not an SDK term) |
| Wasteful path | Acceptable result, but more steps, tokens or time than needed (content team's definition) |
| Wrong path | Fails the 9.1 pass criteria; find the earliest bad step |
| Error analysis | Read logs, note failures, label each run, count labels, fix the largest |
| Taxonomy | The full list of failure categories |
| Tool-call eval | Code check on which tools were called and with what arguments |
| Router eval | Scores the tool choice: selection error (wrong tool) vs invocation error (right tool, wrong args) |
| Session | One whole multi-turn conversation; the unit the user experiences |
| Simulated user | A second LLM that plays the user (adds cost and variance) |
| pass@k / pass^k | At least one of k trials correct (rises with k) / all k trials correct (falls with k) |
| JSONL | One JSON object per line; the recorder's file format |
| Subagent | Second agent with its own context; started by the `Agent` tool; only its final message returns to the parent |
| `parent_tool_use_id` | Field on `AssistantMessage` / `UserMessage`; set = step ran inside a subagent, `None` = main agent |
| `ClaudeSDKClient` | Reuses one session across several exchanges (`query()` starts a new session by default) |
| TPR / TNR | Judge catches actual failures / judge passes good outputs (calibration numbers) |
| Open / axial coding | Write open notes on traces / group notes into a taxonomy and count |
| Paired difference | Per-task (after - before); use its standard error for before/after claims |

## 2. How it works (analysis cycle)

1. Baseline: run the 9.3 harness with the recorder on, one trajectory file per trial.
2. Run checkable rules over every trajectory (repeat, identical retry, budget, required/forbidden calls).
3. Read at least 10 failing or most expensive runs by hand.
4. Give each run one failure category.
5. Count the categories.
6. Fix only the largest category, one change.
7. Rerun: same tasks, same repeat count.
8. Report before and after on every measure (accuracy, pass^k, latency, cost, tokens, steps). Next largest category, repeat.

Three kinds of check over recorded data (lesson Diagram 3): **session** (state-check outcome, turns-to-resolution), **all calls** in a trial (tool-call rules: required, forbidden, limits, step budget), **first call** (router check: selection, then arguments).

Message types and how a run ends (SDK stream): `AssistantMessage` holds `ToolUseBlock`s (calls); `UserMessage` holds `ToolResultBlock`s (results); `ResultMessage` ends the run and carries `subtype` (see section 3).

## 3. Syntax and commands

Recorder (SDK stream to `run-001.jsonl`); limits default to none:
```python
OPTIONS = ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)
async for message in query(prompt=prompt, options=OPTIONS):
    # AssistantMessage -> ToolUseBlock(id, name, input)      => "call" row (+ "parent": message.parent_tool_use_id)
    # UserMessage (content is a list) -> ToolResultBlock(tool_use_id, content, is_error) => "result" row (+ "parent")
    # ResultMessage(subtype, num_turns, duration_ms, total_cost_usd, usage, model_usage, result) => "summary" row
```
Pair a call to its result: `ToolUseBlock.id == ToolResultBlock.tool_use_id`. Wrap the loop in `try` / `except` and write a `"crash"` row. `usage` = main loop only; `model_usage` = whole tree, keyed by model name (TypeScript keys `inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `costUSD`; print one to confirm the Python spelling). Report both when Project 1 has subagents.

Analyser (run as `python analyse.py run-001.jsonl`); compare a call only with the previous call of the same `parent` (`last[cur.get("parent")]`):
```python
same = prev["tool"] == cur["tool"] and prev["input"] == cur["input"]
if same and prev["id"] in errors: "identical retry after an error"
elif same:                         "repeated identical call"
```

Tool-call rules and router eval (Part 3):
```python
check_calls(calls, required=(), forbidden=(), limits=(), max_calls=None)
# limits item: (tool, param, top)
router_eval(cases)   # case = (expected_tool, expected_args, calls); expected_tool None = negative case
# returns {"selection": "x/n", "arguments": "y/m"}
```
Session scoring (Part 4): `score_session(turns, outcome_ok, max_turns=10, turn_rules=None)`

Optional libraries (vendor-specific, re-check on the pages):
```python
from deepeval.metrics import ToolCorrectnessMetric, ConversationCompletenessMetric
from deepeval.test_case import LLMTestCase, ToolCall, Turn, ConversationalTestCase
from phoenix.evals.metrics import ToolSelectionEvaluator, ToolInvocationEvaluator
```
Install: `pip install claude-agent-sdk`, `pip install -U deepeval`, `pip install arize-phoenix-evals`.
Lesson code parts: Part 1 recorder, Part 2 analyser, Part 3 tool-call rules and router eval, Part 4 scoring a scripted conversation (later parts: 4b partial credit, 5 subagents, 6 multi-turn driver, 7 calibration, 7b judge prompt, 7c LLM tagger, 8 error bar, 9 TTFT).
OTel (beta): `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, `OTEL_TRACES_EXPORTER` (use `otlp`, not `console`). Content logging: `OTEL_LOG_TOOL_DETAILS=1` / `OTEL_LOG_TOOL_CONTENT=1` (leave unset).

**Depth additions (2026-11):**

Subagent attribution (Lesson Part 5):
```python
if isinstance(b, ToolUseBlock) and b.name in ("Task", "Agent"):   # old versions say "Task"
    spawns[b.id] = b.input.get("subagent_type") or "general-purpose"   # no subagent_type = built-in general-purpose
owner = "main" if m.parent_tool_use_id is None else spawns.get(m.parent_tool_use_id, "unknown")
```
Id-to-`parent_tool_use_id` match is the team's reading: check on a real run. Needs `allowed_tools` with `"Agent"` and `agents={...: AgentDefinition(...)}`. Stream events are main-session only (no subagent deltas). Python has no `agent_id` (TypeScript only). Caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (3), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (20, `Concurrent subagent limit reached`), `max_budget_usd` (`Budget limit reached`, `error_max_budget_usd`). `AgentDefinition.maxTurns` hit = output marked partial.

Subagents run in the background by default: the Agent tool result has `status: "async_launched"` (a launch receipt, not the output; the report comes in a later turn), and `status: "completed"` when Claude waited. Two opposite levers: ask Claude in the prompt to wait (same-turn result); `AgentDefinition.background=True` forces the agent to always run in the background (does not make Claude wait). Log the `status` per Agent result; group by `parent_tool_use_id`, not file position. Single-shot `query()` waits for running background subagents (up to a cap) before the result; the result's cost and `model_usage` include that work.

Multi-turn driver (Lesson Part 6): `async with ClaudeSDKClient(options=ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)) as client:` (signature `ClaudeSDKClient(options=None, transport=None)`) then per user turn `await client.query(text)` and `async for m in client.receive_response()` (drains to `ResultMessage`; never `break`). Other methods: `connect`, `receive_messages`, `interrupt`, `disconnect`. Cost in a multi-turn call (cost-tracking page, streaming input mode): `total_cost_usd` and `model_usage` are running totals, so read the latest result and do not sum; `usage` is per turn, main loop only. Unverified: that `ClaudeSDKClient` is that mode, `num_turns`, and `max_turns` per turn or per session; confirm with two turns.

Simulated user: LLM + fixed scenario prompt + running transcript (tau-bench). Add a turn cap and a stop token, log rows with `role: simulated_user`. tau-bench `--user-strategy`: `llm` (default) / `react` / `verify` / `reflection`; default user model `gpt-4o`. tau-bench tasks are not updated; tau2-bench: `uv sync`, Python `>=3.12,<3.14`, `tau2 run --domain airline --agent-llm ... --user-llm ... --num-trials 1 --num-tasks 5`, `--dry-run`.

Partial credit (Part 4b): per-dimension pass/fail dict in, `{all_or_nothing, fraction, failed}` out; 3 of 4 passed gives fraction 0.75 but all_or_nothing False. Gate on all-or-nothing. Judge template (Part 7b): one dimension, answer `VERDICT: pass|fail|unknown` and `FIRST_BAD_STEP: n`; parser maps anything else to `unknown`. Team's own, not run.

Optional libraries: DeepEval `ToolCorrectnessMetric` without `available_tools` does no LLM evaluation (page says so). Phoenix `ToolSelectionEvaluator(llm=LLM(provider=..., model=...))` takes `input`, `available_tools`, `tool_selection`; labels `correct` (1.0) / `incorrect` (0.0); dataframe form uses `async_evaluate_dataframe(dataframe=..., evaluators=[...], concurrency=10)`.

Judge calibration: TPR = caught failures / actual failures; TNR = passed goods / actual goods. Ask for `pass | fail | unknown`, one dimension per judge. Hamel: at least 50 pass and 50 fail when debugging a judge; keep a held-out set (paraphrase, not a quote); split 10-20 / 40-45 / 40-45.

Earliest wrong step: annotate the first upstream failure; count by tool; transition matrix (rows last good state, columns first failure). Who&When: best method 53.5% agent, 14.2% step accuracy, so an LLM step guess is a hint only.

Scale: open coding (30+ traces yourself), axial coding (taxonomy + counts), stop at saturation, pool of about 100 diverse traces. Team workflow: LLM proposes tags, human merges, LLM tags all, spot-check 20, re-count.

LLM tagger (Lesson Part 7c, lab Step 24; team's own, not run): prompt = fixed taxonomy + `other`, exactly one tag, tag only. Strict `parse_tag(raw, taxonomy)` returns `(tag, was_mapped)`; any unknown or invented answer becomes `other`. `agreement(hand, raw_outputs)` gives per-tag (human, agreed), overall matches, `other` share (tagger vs hand) and the mapped count. Failure modes: invented tags (mapped count above 0), over-use of `other`, drift between batches (re-tag the hand-checked anchor runs each batch), a tag never found, tagging the last failure. Re-tag everything when the taxonomy changes (`needs_retag`). The LLM only suggests; you accept or reject.

Before/after stats (error-bars paper): `SE = sqrt(s_bar(1 - s_bar)/n)` for binary scores; `CI = mean +/- 1.96 x SE`; paired `SE = sqrt((1/(n-1)) sum (d_i - d_bar)^2 / n)`. Average per task over K repeats first (pooled KN is inconsistent). Interval contains 0 = "not shown". Paper advises at least 1,000 questions for new evals; a 5 to 10 task lab gives wide intervals.

TTFT: set `include_partial_messages=True`; `from claude_agent_sdk.types import StreamEvent`; `m.event.get("type")`. Stream order: `message_start`, (`content_block_start`, `content_block_delta`*, `content_block_stop`)*, `message_delta`+, `message_stop`. Team method: TTFT = first `content_block_delta` time minus request time; tokens/sec = output tokens from `ResultMessage` / stream seconds. Check with `duration_ms`. Cut-off stream: `message_stop` with an open tool block means input incomplete.

`ResultMessage.subtype`: `success` | `error_max_turns` | `error_max_budget_usd` | `error_during_execution` | `error_max_structured_output_retries`.

## 4. Decision rules

- Use **code-only checks** first (required, forbidden, argument limit, step budget, repeated call), not an LLM judge. Add a judge only for what code cannot decide, and check it against hand-labelled cases with an "Unknown" option.
- Use **path rules to find things to investigate**, not as strict pass/fail; Anthropic: better to grade what the agent produced, not the path.
- Use the **ground-truth router check** (plain code, no model call) when you know the expected tool; use `ToolSelectionEvaluator` (LLM judge) only without an expected answer.
- Use **scripted user turns** first; add a simulated user later with fixed persona text.
- Use **pass^k** when users need it to work every time.
- Do not use a router eval when you have no labelled expected tools, or the agent has one tool.
- Do not use trajectory analysis before you have outcome checks (9.1 to 9.3).
- Do not use it when you may not store the content: record metrics only.
- Use a **hook** (`PostToolUse`) to record calls without touching the message loop; you still need the stream for the run summary.
- A run that ended `error_max_turns`: read it first (content team's advice).
- Multi-agent system: record messages with `parent_tool_use_id` too; report parent-only and whole-tree cost. `model_usage` is whole-tree totals per MODEL, not per agent (per-agent only if each subagent uses a different model); otherwise count steps per owner and report tokens as parent-only (`usage`) vs whole tree.
- Conversations: scripted turns first, simulated user second (capped, stop token, logged), N-1 replay as an alternative; report pass^k.
- LLM judge on trajectories: only after TPR and TNR on hand labels; one dimension per judge; allow `unknown`.
- Failing run: label the earliest bad step, not the last.
- Before/after claim: per-task pass rates, paired difference, 95% interval; contains 0 means "not shown".

## 5. Common mistakes

- Looking only at the final answer -> record every trial and read transcripts.
- Blaming the last step -> walk back to the earliest off-course step.
- Defining "wasteful" after reading -> write checkable rules first.
- Failing valid but unexpected paths -> grade the outcome; keep path rules as findings.
- One run before vs one after -> same task set and repeat count through the 9.3 harness.
- Changing several things at once -> fix the largest category only.
- Double counting tokens -> dedupe by `message_id`; read output tokens from the result message.
- Treating cost as exact or `None` as 0 -> it is a client-side estimate; `None` is unknown.
- Missing subagent tokens -> `usage` is top-level only; use `model_usage` (whole tree, per model) for the whole-tree total.
- No `try` / `except` -> the `max_turns` runs you need most crash the recorder.
- Trials sharing state -> start each trial clean.
- 0% pass rate = "agent can't do it" -> check the task and grader first.
- Secrets in `.jsonl` files -> redact, truncate, keep out of version control.
- Requiring an exact tool sequence -> required, forbidden and limit checks only.
- Blending selection and argument errors -> report two numbers; count arguments only where the tool was right.
- Router set with positive cases only -> add negative cases (overtriggering).
- Scoring a chat by its last turn -> per-turn checks plus a session score.
- Trusting an unchecked LLM judge -> hand-label a few cases and compare.
- Using the `console` exporter through the SDK -> set `OTEL_TRACES_EXPORTER` to `otlp`.
- Starting a simulated user before scripted turns work -> script the user turns first; add a simulated user later with fixed persona text.
- Recording only the parent agent -> tag steps with `parent_tool_use_id`; compare `usage` tokens with `model_usage` tokens.
- Matching only `"Agent"` -> match `"Task"` too (older versions).
- `break` inside `receive_response()` -> drain to the `ResultMessage`.
- Summing per-turn cost -> `total_cost_usd` / `model_usage` are running totals; read the latest result.
- Simulated user with no cap or stop token -> add both.
- Judge trusted without TPR and TNR -> hand-label, hold out a set, add `unknown`.
- Labelling the last failure -> annotate the first upstream failure.
- Pooling all K repeats into one SE -> average per task, then paired difference.
- Calling a win when the 95% interval contains 0 -> write "not shown".

## 6. Numbers and limits worth remembering

- `max_turns` and `max_budget_usd` both default to no limit (agent-loop docs). Budget stop is a client-side estimate and can pass the value: leave headroom.
- Read at least 10 runs by hand (content team's number, not the docs').
- Example budget: twice the median of successful runs (lesson section 3.5 example).
- `total_cost_usd` is a "client-side estimate, not authoritative billing data"; `usage` keys: `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`.
- Recorder keeps `str(block.content)[:300]` of each result (content team's choice).
- Field guide case study: three issues were over 60% of problems; date handling went from 33% to 95%.
- Anthropic example limit: `max_turns: 10`. Phoenix path score: `optimal_path_length / path_length`.
- DeepEval defaults: `threshold` 0.5 (both metrics); `should_consider_ordering` False; `should_exact_match` False. Score = correct tools / total tools called (1 of 2 = 0.5).
- Depth additions: Hamel stopping rule = until new reviews stop revealing failure modes; start at about 30 self-annotated traces, pool of about 100. Error-bars multiplier 1.96 for 95%; at least 1,000 questions for new evals. Subagent caps: depth 3, concurrent 20 (Python SDK v0.2.127+); partial-marking needs Claude Code v2.1.246+; TypeScript `agent_id` needs v0.3.292+. Model IDs on the streaming page include `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`, `claude-haiku-4-5-20251001`.
- Versions (checked 2026-11-25/26): `claude-agent-sdk` 0.2.189 (Python 3.10+), `deepeval` 4.3.6, `arize-phoenix-evals` 3.10.0 (Python 3.11+).

## 7. Limits, alternatives and trade-offs

- **Limits:** a good path is not one fixed path (strict path rules fail valid runs); hand reading does not scale (code rules find only what you told them to); cost is an estimate and can be `None`; `usage` misses subagents; the SDK is 0.x so fields may change (pin the version); stored trajectories are sensitive; small samples mislead.
- **Tool-call, router and multi-turn limits:** sequence checks are brittle; a tool-call check cannot see a good alternative route (review misses by hand); LLM judges add cost and error; simulated users add variance (scripted turns remove it but test fewer conversations); vendor library APIs change fast (re-check); not covered in the lesson: Braintrust tool-call evals (no usable source).
- **Depth-addition limits:** `parent_tool_use_id` to Agent-call `id` match is unverified; that `ClaudeSDKClient` is the page's "streaming input mode", `num_turns` and per-turn vs per-session `max_turns` are unverified; simulated users add cost and variance; tau-bench tasks are not updated (see tau2-bench); no official trajectory-judge recipe; embedding clustering not covered; LLM step attribution is weak (Who&When); small task sets give wide intervals; self-measured TTFT is approximate and main-session only.

| Alternative | Trade-off | Maturity |
|---|---|---|
| Own JSONL recorder / plain Python over `.jsonl` (lesson) | Full control, free, deterministic; you write and maintain it | Emerging |
| `PostToolUse` hook | Records calls without touching the message loop; sees calls only after they run, so you still need the stream for the run summary | Emerging |
| OpenTelemetry traces | Standard spans; beta, needs an OTLP collector, content redacted by default | Experimental (beta) |
| Langfuse code evaluators | Same checks as scores on traces and sessions; needs Langfuse setup | Emerging |
| DeepEval `ToolCorrectnessMetric` | Ready-made score; extra dependency, some options need an LLM judge (the getting-started example sets `OPENAI_API_KEY` or another configured LLM) | Emerging |
| Phoenix evaluators | Selection and invocation evaluators; needs Python 3.11+ and a judge model for LLM-judged ones | Emerging |
| Outcome-only grading | Simple, allows any valid path; cannot see waste or explain failures | Established |

## 8. Interview one-liners

- **Agent passes 70%: why does the other 30% fail?** Read recorded failing and costly runs, label each with one category, count, fix the largest, find the earliest bad step.
- **Wasteful vs wrong path?** Wasteful: passes but spends more than needed, with rules defined up front. Wrong: fails the pass criteria.
- **Grade output, not path: why record trajectories?** The outcome decides pass/fail; the trajectory explains failure and reveals hidden cost. Path rules are findings, not gates.
- **How do you prove a fix worked?** Same tasks and repeats before and after, one change at a time, report all measures (including pass^k) honestly.
- **How do you test tool choice and multi-turn chats?** Labelled router set with negative cases, report selection and argument accuracy separately; for chats, scripted turns, per-turn rules plus session outcome, pass^k, calibrated judge.

Explain-it-back prompts (answer in your own words, from lesson section 9):
- Trajectory vs outcome: an example where the outcome passes but the trajectory shows a problem, and which message types and block fields you would record.
- 30 trajectories, 70% accuracy: the steps from files to one fix, what you rerun, what you report, and why one run before and after is not enough.
- Why analyse the path if the outcome is what counts: one path rule used only to investigate, and what goes wrong as a pass or fail check.
- Selection vs invocation error: a small router test set with a negative case, code-only scoring, and why two numbers.
- Passes single-turn tests but long chats fail: what you measure per turn and per session, why scripted turns first, what you check before trusting a judge score.
- **Subagent waste is hidden, how do you find it?** Tag every step with `parent_tool_use_id`, map it to the `Agent` call's `subagent_type`, group counts and tokens per owner, and report parent-only against whole-tree cost.
- **How do you test a multi-turn agent?** `ClaudeSDKClient` driver, scripted turns first, then a capped simulated user; per-session state check plus per-turn rules; pass^k.
- **How do you trust an LLM judge?** Hand-label, report TPR and TNR on a held-out set, one dimension each, allow unknown.
- **How do you show a fix really helped?** Per-task pass rates, paired difference, 95% interval; if it contains 0, say "not shown".

## 9. Links

- Anthropic, Demystifying evals for AI agents: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Agent SDK, how the agent loop works: https://code.claude.com/docs/en/agent-sdk/agent-loop
- Langfuse, AI agent evaluation: https://langfuse.com/resources/engineering/ai-agent-evaluation
- Agent SDK, subagents: https://code.claude.com/docs/en/agent-sdk/subagents
- Hamel Husain, LLM Evals FAQ: https://hamel.dev/blog/posts/evals-faq/
- Anthropic, Adding Error Bars to Evals: https://arxiv.org/abs/2411.00640
- tau-bench: https://github.com/sierra-research/tau-bench (successor: https://github.com/sierra-research/tau2-bench)
