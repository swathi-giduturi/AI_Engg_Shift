# 9.3 Cheat sheet: the agent evaluation harness, and when an existing framework is the better choice

**What it is:** a program that runs an agent on a set of tasks, several trials each, grades every trial and reports accuracy, reliability, latency and cost. A framework (example: Inspect) is a ready-made harness you adopt when you outgrow your own.

**Maturity:** the practice is **Established** in principle. The tooling is **Emerging** (Agent SDK 0.2.189, Inspect 0.3.292, both 0.x). Other frameworks were not assessed beyond what their own opening pages say. Code in the lesson is "Not run by the content team"; verify in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Task | One test with defined inputs and success criteria (Inspect calls one test a "sample") |
| Trial | One attempt at a task; run several because outputs vary |
| Grader | Logic that scores some aspect of performance; a task can have several graders, each with several assertions ("checks") |
| Transcript (trace, trajectory) | Complete record of a trial: outputs, tool calls, reasoning |
| Outcome | Final state in the environment, not what the agent claims |
| Evaluation harness | Infrastructure that runs evals end to end (you write this) |
| Agent harness (scaffold) | System that lets a model act as an agent (the thing under test) |
| pass@k | Chance of at least one success in k tries; rises with k |
| pass^k | Chance all k trials succeed; falls with k |
| Isolation | Each trial starts from a clean environment |
| Inspect `Task` | Whole evaluation = Dataset (`input`, `target`) + Solver + Scorer |

## 2. How it works

```text
task set -> for each task, for each trial -> fresh temp folder -> clock
  -> run_agent (query with limits, in try/except) -> stop clock
  -> subtype == "success"? yes: grade   no: record failed trial with label
  -> append one record -> budget left? loop : report
```

1. Read the task set (id, prompt, files, expected).
2. Loop tasks, then trials inside each.
3. Make a clean temp folder, write the task files.
4. Start the harness clock.
5. Call `run_agent`, the only door to the agent.
6. Stop the clock; check `subtype` (only `success` has `result`).
7. Grade on success; otherwise record a failed trial with a label.
8. Append one record, check total budget, then aggregate the report with counts.

## 3. Syntax and commands

Options with per-trial limits (inside `run_agent`):
```python
options = ClaudeAgentOptions(
    model="sonnet", allowed_tools=["Read", "Glob", "Grep"],
    permission_mode="dontAsk", setting_sources=[],
    cwd=workdir, max_turns=5, max_budget_usd=0.50,
)
```
`cwd=workdir`: the Python reference types `cwd` as `str | Path | None`, so a folder string is fine. Lab step 4 checks the agent really used the folder.

Never crash on a failed run:
```python
try:
    async for message in query(prompt=task["prompt"], options=options):
        if isinstance(message, ResultMessage):
            final = message
except Exception as exc:
    error = str(exc)
return final, error
```
Clean folder per trial, clock, record:
```python
with tempfile.TemporaryDirectory() as workdir:
    start = time.perf_counter()
    final, error = await run_agent(task, workdir)
    latency_s = time.perf_counter() - start
ok = final is not None and final.subtype == "success"
```
Unverified: what `duration_ms` and `duration_api_ms` include, and how they differ from the harness clock. `ResultMessage` fields used: `subtype`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `session_id`, `stop_reason`, `total_cost_usd` (can be `None`), `usage`, `result`, `permission_denials`, `errors`.

`subtype` values: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. `no_result` is our own label, not an SDK value.

Inspect (needs Python 3.11+):
```text
pip install inspect-ai
inspect eval simpleqa.py --model openai/gpt-6-luna
inspect view
```
Inspect flags: `--epochs`, `--epochs-reducer` (`mean`, `median`, `mode`, `max`, `at_least_{n}`, `pass_at_{k}`, `pass_k_{k}`; definitions in the added block below: at least one, and all k), `--no-epochs-reducer`, `--max-connections`, `--max-samples`, `--limit 10`, `--log-dir` (default `./logs`).

Harness-to-Inspect map: `TASKS` = Dataset; `run_agent` = a Solver; a custom agent is a function under `@agent` that returns an `Agent`, which is an async function taking and returning `AgentState` (only `messages` and `output`); `grade` = Scorer; `TRIALS` = `--epochs`; `all()`/`any()` ~ `--epochs-reducer` (pairing is the content team's own; see the reducer definitions below); loop = `--max-connections`; records = `./logs`; temp folder is replaced by Inspect's sandboxing (Docker, Kubernetes, Modal, Proxmox, Vagrant); not an equivalence.

Setup: Python 3.10+, `pip install claude-agent-sdk`, `ANTHROPIC_API_KEY` in the environment (the SDK does not load `.env`).

### Added 2026-11 (deepening)

**Inspect reducers (resolved):** `pass_at_{k}` = probability of at least 1 correct sample given k epochs; `pass_k_{k}` = probability all k epoch attempts succeed (estimator `C(correct,k)/C(total,k)`); `at_least_{k}` = 1 if at least k correct; `mean` (default), `median`, `mode`, `majority` (more than half, else unscored), `max`, `collect`. Example: 3 epochs, 2 correct, `pass_k_3` = 0, `pass_k_2` = 1/3 (our arithmetic). Exact `pass_at` formula and `pass_k` signature not seen. Source: inspect.aisi.org.uk/metrics.html, /reference/inspect_ai.scorer.html.

**Inspect with Claude:** `pip install inspect-ai anthropic`; `ANTHROPIC_API_KEY`; `--model anthropic/<model-name>` (e.g. `anthropic/claude-sonnet-5-5`).
```text
inspect eval simpleqa.py --model anthropic/claude-sonnet-5-5 --limit 10 --epochs 3 --epochs-reducer pass_k_3
```
Flags verified singly; combined command not run. Python: `Epochs(5, ["mean", "pass_at_5"])` (import path not verified).

**Inspect concurrency and errors:** the options page says `--max-connections` "defaults to 10"; the model-concurrency page says adaptive connections are on by default (max 100, start 20, floor 10). Not reconciled. If both `--max-connections` and `--adaptive-connections` are set, the explicit value wins and adaptive is off; `--max-connections` alone was not confirmed. Check `inspect eval --help`, and set it explicitly if it matters. Adaptive details: 429 retries cut the limit by 0.8 at most once per 15 s; 5xx/timeouts pause scale-up only. Retries are indefinite unless `--max-retries`; `--timeout` caps retry time. `fail_on_error` default `True` (also a proportion like `0.1` or a count); `--retry-on-error=3`; resume with `inspect eval-retry logs/<file>` (new log, completed samples reused). `max_samples`, `max_tasks` (one at a time by default). Logs: `.eval` binary format (default since 0.3.46), `read_eval_log(path, header_only=True)`; no latency field confirmed.

**Sandbox:** `Task(..., sandbox="docker")`; one sandbox per sample; custom `compose.yaml` replaces the generated one, so add `network_mode: none` yourself. Without a sandbox, tool calls run in the main process.

**Concurrent trials (harness):**
```python
# fragment: the `async with` and `await` lines must sit inside `async def` functions
sem = asyncio.Semaphore(3)

async def run_one(task, workdir):
    async with sem:                  # wrap only the agent call
        return await run_agent(task, workdir)

async def run_all(jobs):             # jobs: a list of coroutines, e.g. run_one(...)
    return await asyncio.gather(*jobs)
```
Semaphore never goes below 0, `acquire()` blocks at 0, not thread-safe. One folder per trial. Start N at 3 to 5.

**Trial labels (team advice):** `pass`, `fail` (never rerun), `limit` (`error_max_turns`, `error_max_budget_usd`, `error_max_structured_output_retries`; say how you count it), `infra_error` (429/529/5xx/timeout/no result, and `error_during_execution` as our assumption; rerun with a small cap). Report accuracy over non-infra trials plus the infra count.

**API errors:** 429 `rate_limit_error`, 529 `overloaded_error`, 500 `api_error`, 504 `timeout_error`, 400 `invalid_request_error` (also org/workspace spend limit). A tier spend-cap 429 has no `retry-after` and keeps failing: abort, do not retry. On the Messages API it carries `details.error_code == "enforced_spend_limit_reached"` (other APIs, e.g. Managed Agents, do not; do not match on the message). Anthropic SDK retries 2 times by default (`max_retries`; 0 = off), honours `retry-after`, else backoff 0.5 to 8 s; no retry inside a stream; log `request_id`. Not verified: whether the Agent SDK subprocess retries 429/529.

**Run record:** `run.json` (settings, dataset hash, SDK version, model alias, concurrency) plus one JSONL line per finished trial; on restart skip finished `(task_id, trial)` except `infra_error`. Reproducible = comparable, not identical.

**Comparing runs (textbook method, ours, not from a source):** align by task id; `d = pB - pA` per task; mean d; SE = `s_d / sqrt(N)`; "inconclusive" if within about 2 SE. List moved tasks. Paper: arXiv 2411.00640 (abstract only read).

**Outcome and several graders:** grade final state (`check_state(workdir)`), not the message. Combine binary (all pass), weighted (threshold) or hybrid; one isolated judge per dimension; calibrate judges against humans; run cheap graders first; store each result separately; read many transcripts.

**Offline vs online:** offline = fixed tasks, pre-release and CI (this lesson); online = scoring production traces after release (9.5). Regression evals should pass about 100%.
- Five methods (Anthropic article): automated evals (reproducible, no user impact; limit: false confidence if unlike real usage); production monitoring (real behaviour, catches drift; limit: reactive); A/B testing (real user outcomes; slow, only tests what you deploy); user feedback (unanticipated problems; sparse, skews severe); manual transcript review (builds intuition; does not scale).
- Online mechanism (team advice, NOT sourced; no opened page explains it): no expected answer, so reference-free graders only (code checks on the trace, a judge with no target); sample N traces (random plus errors, low feedback, high cost); same record shape as offline; compare the online pass rate with the offline baseline from the same judge, with counts.
- Failure modes: drift (offline stays high, online falls) and an uncalibrated judge. A gap means read transcripts, not "regression proven".
- Spend-cap code location: `error.details.error_code` (confirmed on the errors page); `body["error"].get("details", {}).get("error_code")`. How the Agent SDK passes the body is unverified.
- `asyncio.gather` returns results in the order of the jobs; when one raises (e.g. `AbortRun`) the others are NOT cancelled, so cancel them yourself (asyncio tasks page).

**Other frameworks (own pages, not run):** promptfoo (`npx promptfoo@latest init|eval|view`, YAML config, Node); DeepEval (`pip install -U deepeval`, `LLMTestCase`, `GEval`, `assert_test`, `deepeval test run`; needs an LLM key); OpenAI Evals (`pip install evals`, registry, dashboard option); Ragas (page names no install, metrics or agent scope). Fit-judgements are our reading.

## 4. Decision rules

- Use pass@k when one success is enough. Use pass^k when consistency is essential (for example a customer-facing agent).
- Write your own first harness to learn the measures, not when you need sandboxes, large scale, team dashboards or benchmarks.
- Adopt a framework when trials must run in containers, you need a published benchmark, or several people must browse results; not while you are still learning the measures, the task set is small, or the adapter would cost more than the harness.
- Report median and p95 latency, not just the mean; print counts beside every rate.
- Run one trial and check it by eye before scaling to many trials.
- Evaluate the production agent's options, not a lookalike.

## 5. Common mistakes

- Running each task once -> several trials per task.
- One failed trial crashes the run -> `try` / `except`, record a labelled failed trial.
- Grading `result` without checking `subtype` -> check `subtype` first.
- Dropping failed runs from totals -> keep them, show the `subtype` breakdown.
- Counting unknown cost as zero (`cost or 0`) -> `None` is unknown; sum known, print how many unknown.
- One shared working folder -> clean environment per trial.
- Blaming the agent for 0% -> check task and grader first.
- No limits -> set `max_turns`, `max_budget_usd`, a trial cap and a total-budget check.
- Mixing up pass@k and pass^k -> "at least one" versus "all k".
- Agent code inside the harness -> keep it behind `run_agent(task, workdir)`.

## 6. Numbers and limits

- 75% per trial gives pass^3 = (0.75)^3, about 42% (Anthropic article, in lesson 3.4).
- 3 to 5 trials in the lab; `TRIALS = 3`, `TOTAL_BUDGET_USD = 2.00` in the example (team advice).
- `max_turns` and `max_budget_usd` both default to `None` (no limit). The budget is a client-side estimate that can pass its value, so leave headroom (python reference).
- Inspect `--epochs` defaults to 1; `--max-connections` "defaults to 10" on the options page, but the model-concurrency page says adaptive connections (start 20, max 100) are the default. Unreconciled: check `inspect eval --help`.
- Python: Agent SDK 3.10+, Inspect 3.11+ (PyPI).
- Report example: 4 of 6 trials passed (67%); task A 3/3, task B 1/3 gives reliability 1/2 tasks (derived here: only task A passed all trials; lesson quiz 9 Q2 asks you to state it).
- Temp folder is not a sandbox: it does not stop file-system or network access (sandboxing is 10.5).

## 7. Interview one-liners

- **How do you measure an agent?** Tasks, several trials each, graders, fresh environment per trial; report accuracy, reliability (all trials pass), latency (median and p95), cost, with counts.
- **75% pass rate, ship?** Depends on failure cost; pass^3 is about 42%, so a customer-facing agent needs pass^k, trial counts, and a grader check.
- **Trial hits turn limit, another loses connection?** Neither crashes the run; `run_agent` returns `(final, error)`, both become labelled failed records (`error_max_turns`, `no_result`).
- **Isolation and cost control?** Fresh folder per trial (not a sandbox), `max_turns` and `max_budget_usd`, total-budget check, note the lesson's own weakness: `spent += record["cost_usd"] or 0.0` adds nothing for unknown cost, so the total-budget check undercounts.
- **Own harness or framework?** Write the first to learn the measures; switch for sandboxes, scale, dashboards or benchmarks; costs are new concepts, a dependency, and an `AgentState` adapter.

## 8. Not verified (check in the lab)

- No code in the lesson has been run.
- Python stdlib calls used (`tempfile.TemporaryDirectory`, `time.perf_counter`, `pathlib.Path.write_text`, `statistics.median`, `math.ceil`) have no source in the brief.
- What `duration_ms` and `duration_api_ms` include. (`cwd` is `str | Path | None`: resolved.)
- Exact `pass_at` formula and `pass_k` signature; Inspect log latency field; import path of `Epochs`; combined Inspect command; Agent SDK subprocess retry behaviour; error-bars paper formulas (abstract only).
- A current full Claude model ID (only alias `sonnet` seen); the price of a trial.

## 9. Links

- Demystifying evals for AI agents (Essential): https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Agent SDK Python reference (Essential): https://code.claude.com/docs/en/agent-sdk/python
- Inspect options reference (Optional): https://inspect.aisi.org.uk/options.html
