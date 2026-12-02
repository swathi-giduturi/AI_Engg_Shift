# 6.4 Cheat sheet: Workflow and agent patterns

## What it is

Five ways to shape a model system (fixed chain, routing, parallel steps, checker reviews writer, free-running agent), plus planning and reflection, built on the Claude Agent SDK and compared on cost, speed and correctness.

## Labels

Workflow patterns and workflow-vs-agent = **Established**. Claude Agent SDK (`claude-agent-sdk` 0.2.x, pre-1.0) = **Emerging**. Evaluator-optimizer = **Established**. "Plan-then-execute" and "reflection" as names, task tools, plan mode = **Emerging** (community vocabulary). Code samples are learning prototypes, "not run by the content team".

## Key terms

| Term | Meaning |
|---|---|
| Workflow | Models and tools orchestrated through predefined code paths. Your code picks the steps. |
| Agent | The model dynamically directs its own process and tool use. The model picks the steps. |
| Prompt chaining | Sequential calls, each on the previous output, with code checks between. |
| Gate | Plain code that inspects one step's output and decides if the chain continues. |
| Routing | Classify an input, then send it to a specialised follow-up (`if` or dict lookup). |
| Sectioning / Voting | Parallel variants: independent subtasks / same task repeated for confidence. |
| Evaluator-optimizer | Writer generates, checker evaluates, loop. Needs clear criteria. |
| Orchestrator-workers | Lead model decides subtasks per input. Not built here (6.6). |
| Compounding error | An early mistake that later steps build on. |
| Plan | List of steps written before work starts. |
| Ground truth | Real signal from the environment (tests, schema check, rules). |
| `ResultMessage` | Ends each `query()`; holds `subtype`, `is_error`, `num_turns`, `total_cost_usd`, `result`, `structured_output`. |

## How it works

```text
1 Chain:    in -> [A] -> (gate) -> [B] -> out        (fail -> stop)
2 Routing:  in -> [classify] -> [handler X|Y|Z] -> out
3 Parallel: in -> [call 1][call 2][call 3] -> code combines -> out
4 Checker:  in -> [writer] -> [checker] -pass-> out
                    ^____ feedback ____|     (code caps rounds)
5 Agent:    in -> [model] -> tool -> result -> [model] ... -> out
6 Plan:     task -> [planner: step list] -> gate+cap -> loop [worker per step]
7 Reflect:  writer -> code check -> checker model -> feedback -> writer
```

Fixed workflow steps: code reads input; `query()` step A; gate (`is_error`, `structured_output` absent, Pydantic validate); step B as a new session with everything in its prompt; add up cost yourself.

Test: if you can point at the line saying "now do step 2", it is a workflow.

Compare on: **cost** (sum of `total_cost_usd`, estimate), **speed** (wall-clock timer), **correctness** (pass/fail code check, "passed N of M").

## Syntax and commands

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install claude-agent-sdk      # needs Python 3.10+, export ANTHROPIC_API_KEY
```

```python
async for message in query(
    prompt=prompt,
    options=ClaudeAgentOptions(model="sonnet", **options)):
    if isinstance(message, ResultMessage):
        result = message
```

```python
def as_format(model_class):
    return {"type": "json_schema", "schema": model_class.model_json_schema()}
# gate:
if step_a is None or step_a.is_error or step_a.structured_output is None: ...
Triage.model_validate(step_a.structured_output)
```

```python
def cost_of(result):
    return (result.total_cost_usd or 0) if result else 0
cost += cost_of(step_b)           # independent calls: add yourself
```

```python
run_step(prompt, allowed_tools=["Read"], max_turns=8, max_budget_usd=0.25,
         output_format=as_format(TriageReply))   # agent: always both limits
tone, facts = await asyncio.gather(run_step(...), run_step(...))  # parallel
```

```python
for _ in range(MAX_ROUNDS):       # checker loop: hard cap
    ...
    if verdict.passed: return writer.result, cost
    feedback = verdict.feedback
return None, cost                 # cap ran out: fail, do not guess
```

```python
ClaudeAgentOptions(permission_mode="plan")                # plan mode
await client.set_permission_mode("acceptEdits")           # ClaudeSDKClient, mid-session
ClaudeAgentOptions(env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"})  # opt in to task tools
```

Task tools: `TodoWrite`, `TaskCreate`, `TaskGet`, `TaskUpdate`, `TaskList` (`pending` -> `in_progress` -> completed; `status: "deleted"` removes). Subagent: `AgentDefinition(description, prompt, tools, model, maxTurns)` in `agents={...}`; camelCase fields, snake_case raises `TypeError`. Claude Code plan mode: `claude --permission-mode plan`, `Shift+Tab`, `/plan`, `Ctrl+G`.

`subtype` values: `success`, `error_during_execution`, `error_max_turns`, `error_max_budget_usd`, `error_max_structured_output_retries`.

## Deepening: Client SDK steps, reliability, stats, latency (added 2026-11, deepening)

```python
# Client SDK step = one API call (pip install anthropic; Python 3.10+)
m = client.messages.create(model="claude-haiku-5-5", max_tokens=400, messages=[...])
text = "".join(b.text for b in m.content if b.type == "text")
m.usage.input_tokens, m.usage.output_tokens     # cost = tokens x price table
client.messages.count_tokens(model=..., messages=[...]).input_tokens   # before sending
client.messages.parse(..., output_format=PydModel).parsed_output       # router label
Anthropic(timeout=20.0, max_retries=2)          # per-step; with_options(...) per request
```

- **Three arms for a fair cost comparison:** workflow on Client SDK; agent on Client SDK (2.2 loop); Agent SDK agent. Client SDK cost = tokens x prices (estimate); Agent SDK = `total_cost_usd` (estimate). Label each. Agent SDK adds Claude Code's prompt and tools (overhead).
- **Model IDs / base price per M tokens (in/out):** `claude-fable-5-2` $8/$40; `claude-opus-5-5` $4/$20; `claude-sonnet-5-5` $2/$10; `claude-haiku-5-5` from $0.10/$0.50. Batch -50%. Cache reads 10% (2.5% on Fable 5.2, 5% on Opus 5.5 and Sonnet 5.5). Default effort: Sonnet 5.5 `high`, Opus 5.5 and Haiku 5.5 `medium`; same model and effort when comparing.
- **Cookbook `basic_workflows.ipynb`:** `chain` has no gate; `parallel` (ThreadPoolExecutor, `n_workers=3`) is sectioning, one failure fails all; `route` does `routes[key]` so an invented key gives `KeyError`.
- **Voting:** the one official hint: moderation votes need "different vote thresholds to balance false positives and negatives", so pick the threshold by which error costs more (stricter, e.g. 2 of 3 flag: fewer false positives, more false negatives; looser: the reverse; numbers are team examples). No official tie-break or fallback rule. Odd voters for yes/no; strict majority; `no_majority` goes to stronger model or human; vary prompts or models; keep the split.
- **Router:** enum label with `unsure`; `routes.get(key, default)`; fallback to stronger model; log route counts; hand spot-check. No official threshold.
- **Parallel guardrail:** start screen and answer together, hold answer, fail closed, cancel on flag. Still pay for both.
- **Retries:** default 2 retries (3 attempts) on connection errors, timeouts, 408, 409, 429, 5xx; `x-should-retry` overrides; waits `retry-after` or short exponential backoff. Default timeout 10 min. 20 s timeout can take about 60 s plus backoff. Stream errors are not retried.
- **Exceptions:** `APITimeoutError` (subclass of `APIConnectionError`; catch first); `APIStatusError` has `status_code`. `_request_id` on responses. 429 from a tier spend cap has no `retry-after`. Retry only idempotent steps. Overall `asyncio.wait_for` deadline.
- **Errors:** 400 invalid_request, 401 authentication, 402 billing, 403 permission, 404 not_found, 409 conflict, 413 request_too_large, 429 rate_limit, 500 api, 504 timeout, 529 overloaded.
- **ACI / tools:** write the description like a docstring for a junior developer; example usage, edge cases; poka-yoke (for example require absolute paths); test many inputs; few well-described tools. `@tool(name, description, input_schema)` + `create_sdk_mcp_server`; name `mcp__{server}__{tool}`; `readOnlyHint` allows parallel calls; annotations are metadata, not enforcement.
- **ReAct** = reasoning traces interleaved with actions (Yao et al., 2022, arXiv 2210.03629). The agent loop has the same shape (our mapping; Anthropic's page does not use the word).
- **Stats:** per-task pass/fail over several runs; pass rate with standard error `sqrt(p(1-p)/n)`; paired per-task difference with its SE; report n tasks and runs; "not significant" within about 2 SE (team rule). Paper: Miller, arXiv 2411.00640. Its 1,000-question figure is not a rule for a small lab.
- **Latency:** TTFT = time to first token. With thinking on, the first delta may be thinking, so name two numbers: time to first event (first `content_block_delta`) and time to first visible text (first `text_stream` chunk); label which you report. Wall-clock = whole run. Agent: wall-clock only; `duration_ms` and `duration_api_ms` exist but their difference is undocumented in pages read; no TTFT field found (Experimental).

## Decision rules

- Use a **single call** when it already passes your correctness check; add a pattern only if it measurably improves the outcome.
- Use a **fixed chain** when the task splits cleanly into fixed subtasks, not when it does not. Costs latency, gains accuracy.
- Use **routing** when there are distinct categories, not when there are none. Easy inputs can go to a cheaper model.
- Use **parallel** sectioning for speed, voting for confidence, not when subtasks depend on each other. Voting multiplies cost.
- Use a **checker** when you can write clear criteria and refinement adds measurable value, not otherwise. Two calls per round.
- Use a **free-running agent** for open-ended problems with unpredictable step counts, not when steps are known. Costs more, can compound errors.
- Use a **plan** when the task has several dependent steps, not for one-step tasks (extra call).
- Use **plan in code** when you want control; use **plan mode or todo list** when the model holds the plan and you watch or approve.
- Prefer a **code check** (tests, schema, rules) over a checker that is the same model with the same prompt.
- Use `tools` to restrict built-in tools; `allowed_tools` only pre-approves.

## Common mistakes

- Agent first -> build the fixed workflow, measure both, keep the agent only if it wins.
- Step B assumed to remember step A -> each `query()` is a new session; put everything in the prompt (or `continue_conversation=True` / `resume`).
- Counting only the last call's cost -> add every call.
- Reading cost only on success -> error results carry cost too.
- `total_cost_usd` without a `None` check -> `or 0`.
- Trusting `subtype == "success"` for structured output -> also check `is_error` and `structured_output`, then validate.
- `allowed_tools` as a restriction -> use `tools`.
- Agent with no limits -> set `max_turns` and `max_budget_usd`; handle `error_max_turns` and `error_max_budget_usd`.
- Checker loop with no cap (`while not passed`) -> `for _ in range(MAX_ROUNDS)`.
- Checker with no criteria ("is this good?") -> write the rules into its prompt.
- Unfair comparison (one run, different models or inputs) -> same task, model, inputs, several runs.
- Cost shown as an exact bill -> label "estimate".
- Key in `.env`, run says `Not logged in` -> the SDK does not load `.env`; export `ANTHROPIC_API_KEY`.
- Reflection with no real signal -> add a code check and feed its result back.
- Copying the cookbook loop (stops only on PASS) -> add a round cap.
- Planning a task with no steps -> measure both; keep the plan only where it helps.
- No `TaskCreate` calls seen -> task tools are on by default only for some models; opt in.
- Expecting a subagent's `acceptEdits` to override `plan` -> plan mode holds for subagents.
- Agent SDK dollars vs self-computed token cost side by side -> three arms, label methods.
- `routes[key]` with free-text label -> enum, `unsure`, `.get`, stronger-model fallback.
- Even or identical voters -> odd count, varied prompts, `no_majority` path.
- Guardrail that fails open -> release only on a clear pass.
- Catching `APIConnectionError` before `APITimeoutError` -> timeout first.
- Retries multiply timeout -> lower `max_retries`, overall deadline.
- Retrying side-effect steps -> idempotency first.
- Winner from one run or small gap -> several runs, SE, paired gap, "not significant".
- Invented agent TTFT -> report wall-clock only.
- Vague tool description -> docstring-style description, enums, test inputs.

## Numbers and limits

- `max_turns=3`, `max_budget_usd=0.10` per single step; agent `max_turns=8`, `max_budget_usd=0.25`; `MAX_ROUNDS = 3`; `MAX_STEPS = 5`. These are content team picks, not from the docs (lesson section 5).
- `max_budget_usd` stops on the client-side estimate, which can pass the value: leave headroom (python reference).
- Cost fields are estimates from a bundled price table, not billing data (cost-tracking).
- `usage` counts only the top-level loop; `total_cost_usd` and `model_usage` include subagents (cost-tracking).
- Research system context window truncates past 200,000 tokens, so plans are saved to memory (multi-agent-research-system).
- SDK schemas use JSON Schema draft-07; `format` keywords not enforced (structured-outputs).
- `claude-agent-sdk` 0.2.189 on PyPI, read via summary only; Python 3.10+ (lesson section 10).
- Not verified: Agent SDK `model` accepting a full ID (only alias `"sonnet"` shown; API IDs are above), `tools=[]` for no tools, `messages.parse` behaviour on validation failure, and any of the lesson's code was run by the content team. No official rule exists for vote ties or fallback routes (team advice); the only vote guidance is the threshold sentence above. Leave `max_tokens` headroom for adaptive thinking and log `stop_reason`; treat an empty or cut-off reply as invalid/unsure. The cookbook `evaluator_optimizer.ipynb` names were read through a summarising tool.

## Interview one-liners

- **Workflow vs agent?** Workflow: your code decides the steps. Agent: the model does. Start with the simplest solution and add complexity only when it measurably helps.
- **Name the workflow patterns.** Chain (with gates), routing, parallel (sectioning/voting), evaluator-optimizer. Orchestrator-workers differs: the lead model decides subtasks per input.
- **How do you compare workflow and agent fairly?** Same task, model and inputs, several runs; cost summed (estimate), wall-clock time, correctness as a code check "passed N of M".
- **How do you track cost in the SDK?** Read `total_cost_usd` from every `ResultMessage` (errors too, `None` check), sum independent calls, treat it as an estimate, leave budget headroom.
- **Checker loop is burning money?** Check the round cap first, what happens when it runs out, whether criteria are written, and cost per round.
- **Reliable reflection?** Back it with a code check, write criteria, cap rounds, stop early on PASS, feed feedback into the next writer prompt.

## Links

- Building effective agents (patterns, definitions): https://www.anthropic.com/engineering/building-effective-agents
- Agent SDK Python reference (`query`, options, `ResultMessage`): https://code.claude.com/docs/en/agent-sdk/python
- Track cost and usage: https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Python Client SDK (retries, timeouts, usage, streaming): https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- API errors: https://platform.claude.com/docs/en/api/errors
- Models and prices: https://platform.claude.com/docs/en/models/overview
- Reducing latency (TTFT): https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Custom tools (Agent SDK): https://code.claude.com/docs/en/agent-sdk/custom-tools
- Error bars for evals: https://arxiv.org/abs/2411.00640
- ReAct: https://arxiv.org/abs/2210.03629
- Cookbook basic_workflows: https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb
