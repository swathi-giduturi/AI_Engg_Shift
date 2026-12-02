# Resources 9.3: The agent evaluation harness, and when an existing evaluation framework is the better choice

Researched 2026-11-25. Pages below were opened in this run. TOPICS.md "Notes for the content team" has no note naming 9.3 (general notes on cost/account apply: any model call costs money). Updated 2026-12-01: the 9.2 lesson now exists (lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md) and its grader names were read from it (`code_grader(reply)`, `judge_grader(reply)`, one argument each, returning strings); the 9.1 lesson's names were not checked. 6.1 resources.md was read for consistent names.

## 1. Key facts

1. Task (also "problem" or "test case"): a single test with defined inputs and success criteria. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. Trial: one attempt at a task. Source: "Because model outputs vary between runs, we run multiple trials to produce more consistent results." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
3. Grader: logic that scores some aspect of performance. A task can have several graders, each with multiple assertions (also called "checks"). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
4. Transcript (also "trace" or "trajectory"): the complete record of a trial: outputs, tool calls, reasoning, intermediate results. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
5. Outcome: the final state in the environment at the end of a trial (page example: whether a reservation exists in the environment's SQL database, not what the agent claims). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
6. Evaluation harness: the infrastructure that runs evals end to end: provides instructions and tools, runs tasks concurrently, records steps, grades outputs, aggregates results. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
7. Agent harness (or "scaffold") is a different thing: the system that lets a model act as an agent. Evaluating "an agent" means evaluating the harness and model together. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
8. Evaluation suite: a collection of tasks measuring specific capabilities, typically sharing a broad goal. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
9. pass@k: likelihood the agent gets at least one correct solution in k attempts; rises as k rises. pass^k: probability all k trials succeed; falls as k rises. Example on the page: 75% per-trial success over three trials gives (0.75)^3 ≈ 42% for pass^3. Use pass@k when one success matters, pass^k when consistency is essential (e.g. customer-facing agents). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
10. Isolation: each trial should start from a clean environment. Leftover files, cached data or resource exhaustion cause correlated failures; shared state can inflate scores (the page reports Claude gaining an unfair advantage by reading git history from earlier trials). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
11. A 0% pass rate across many trials (page: 0% pass@100) usually signals a broken task or grader, not an incapable agent. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
12. The eval agent should function roughly the same as the production agent; the environment should not add noise. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
13. The page tracks turns, tool calls, tokens and latency as metrics alongside graders; for coding evals it notes unit tests plus an LLM rubric are typical. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
14. Frameworks listed on the page: Harbor (containerized environments, trials at scale across cloud providers, standard task/grader format); Braintrust (offline evals plus production observability and experiment tracking; `autoevals` library has prebuilt scorers); LangSmith (tracing, offline and online evals, dataset management, tight LangChain integration); Langfuse (self-hosted open-source, for data residency needs); Arize Phoenix (open-source tracing, debugging, evaluation) and AX (SaaS extending Phoenix). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
15. Agent SDK `ResultMessage` already carries the per-run numbers a harness needs: `subtype`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `session_id`, `stop_reason`, `total_cost_usd` (can be `None`), `usage`, `result`, `permission_denials`, `errors`. https://code.claude.com/docs/en/agent-sdk/python
16. `ResultMessage.subtype` values: `success` (finished; only this one has `result`), `error_max_turns` (hit `max_turns`), `error_max_budget_usd` (hit `max_budget_usd`), `error_during_execution` (error interrupted loop), `error_max_structured_output_retries` (no valid structured output within retry limit). Check `subtype` before reading `result`. https://code.claude.com/docs/en/agent-sdk/agent-loop (as recorded in 6.1 brief; the Python page was reopened for the dataclass only)
17. `ClaudeAgentOptions.max_turns` (`int | None`, default `None`) and `max_budget_usd` (`float | None`, default `None`): "Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom." https://code.claude.com/docs/en/agent-sdk/python
18. A single-shot `query()` yields the error result and then raises with the failure text (example `Reached maximum number of turns`), so a harness must wrap each run in try/except. Connection or process failures yield no result message. https://code.claude.com/docs/en/agent-sdk/agent-loop (from 6.1 brief)
19. Inspect (open-source LLM eval framework by UK AI Security Institute and Meridian Labs): a `Task` combines a Dataset (samples with `input` and `target`), a Solver (produces an answer, from one model call to a multi-turn agent) and a Scorer (text comparison, model grading or custom logic). https://inspect.aisi.org.uk/
20. Inspect extras: `inspect eval <file> --model <provider/model>`, `inspect view` to browse logs, eval logs written to `./logs` by default, built-in agents such as `react()`, sandboxing in Docker/Kubernetes/Modal/Proxmox/Vagrant, support for external agents such as Claude Code. https://inspect.aisi.org.uk/ and https://inspect.aisi.org.uk/options.html
21. Inspect repeats samples with `--epochs` ("Number of times to repeat each sample (defaults to 1)"); `--epochs-reducer` builds the reduced score; built-in reducers: `mean`, `median`, `mode`, `max`, `at_least_{n}`, `pass_at_{k}`, `pass_k_{k}`; `--no-epochs-reducer` skips it. https://inspect.aisi.org.uk/options.html
22. Inspect parallelism: `--max-connections` "Maximum number of concurrent connections to Model provider (defaults to 10)"; `--max-samples` defaults to it; `--limit` caps samples (e.g. `10` or `10-20`); `--log-dir` defaults to `./logs`. https://inspect.aisi.org.uk/options.html
23. Inspect custom agent: `@agent` decorator wraps a function returning an `Agent`, an async function taking and returning an `AgentState` (which holds only `messages` and `output`). Bridged external agents show up in replayed transcripts for logs from Inspect 0.3.277 or later. https://inspect.aisi.org.uk/agent-custom.html

### 1b. Concurrent trials, retries and infra failures (added 2026-11, deepening)

Researched 2026-11-27; every page below was opened in this run.

24. Python `asyncio.Semaphore(value=1)`: a counter decremented by `acquire()` and incremented by `release()`; it never goes below zero, and `acquire()` blocks at zero. "Not thread-safe." Negative `value` raises `ValueError`. Preferred use is `async with sem:`. `BoundedSemaphore` raises `ValueError` in `release()` if it would pass the initial value; plain `Semaphore` allows extra releases. https://docs.python.org/3/library/asyncio-sync.html
25. Anthropic API HTTP errors (name and meaning): 400 `invalid_request_error` (bad request format or content; also returned when an org or workspace spend limit you set is reached); 401 `authentication_error` (API key problem); 402 `billing_error`; 403 `permission_error`; 404 `not_found_error`; 409 `conflict_error`; 413 `request_too_large`; 429 `rate_limit_error` (rate limit hit, tier monthly spend cap reached, or Claude Code workspace spend limit); 500 `api_error` (internal error); 504 `timeout_error`; 529 `overloaded_error` ("The API is temporarily overloaded"; can occur when the API has high traffic across all users). https://platform.claude.com/docs/en/api/errors
26. A tier spend-cap 429 "has no `retry-after` header and keeps failing until access resumes", so it is not a transient rate limit; the page says to check the error code to tell them apart. A sharp increase in usage can also cause a 429 while under your limits ("Ramp limits"). Confirmed 2026-12-01 by re-opening the errors page: "Some errors also have an error code in `error.details.error_code`." On the Messages API the spend-cap 429 adds `"details": { "error_code": "enforced_spend_limit_reached" }`, and the page's example JSON places `details` INSIDE the `error` object (`{"type":"error","error":{"type":"rate_limit_error","message":"You have reached your API usage limits: ...","details":{"error_code":"enforced_spend_limit_reached"}},"request_id":"req_..."}`). Other APIs that return this 429, such as Claude Managed Agents, "don't add the code. There, only the `message` tells the two causes apart, and you shouldn't match it in code." "The set of codes can grow. If an error has no code or has a code that you don't recognize, handle it by its `type` or HTTP status." Python SDK: `RateLimitError` also catches `anthropic.EnforcedSpendLimitReachedError`. https://platform.claude.com/docs/en/api/errors
27. SDK retry defaults: "By default, the SDK retries a failed request up to two times (three attempts in all)." Set `max_retries` on the client; `0` turns retries off. The SDK follows an `x-should-retry` header (`true`/`false`) if present; otherwise it retries connection errors, timeouts, and statuses 408, 409, 429 and 500 and above. It waits for `retry-after` if present, else exponential backoff from 0.5 to 8 seconds. https://platform.claude.com/docs/en/api/errors
28. The SDK "doesn't retry an error in a stream"; an error can occur after a 200 response on an SSE stream. Every error body has top-level `type: "error"`, an `error` object with `type` and `message`, and a `request_id` field (example form `req_...`) for tracking. https://platform.claude.com/docs/en/api/errors
29. Anthropic eval page on infrastructure noise: shared state "can cause correlated failures due to infrastructure flakiness rather than agent performance"; shared resource limits make trials "not independent", so "the eval results become unreliable for measuring agent performance." The page says the harness "runs tasks concurrently" but gives no concurrency limits. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
30. Inspect parallelism: `max_samples` sets how many samples run at once (`--max-samples=10`, or `Task(..., max_samples=4)`); by default it follows the model's connection limit; a value passed to `eval()`, `eval_set()` or the CLI overrides the task's. `max_tasks` (`--max-tasks`): tasks run one at a time by default. Docker `max_sandboxes` defaults to twice the processors available. https://inspect.aisi.org.uk/parallelism.html
31. (Re-opened 2026-12-01.) Page wording: "By default, adaptive concurrency is used with a maximum of 100 concurrent connections per model."; "Adaptive connections starts at 20 in-flight per model."; `min` "the floor the controller won't cut below (default 10)". Conflict with fact 22: options.html says `--max-connections` "defaults to 10" and mentions no adaptive mode; this page says adaptive is the default. The page also says (as read by the fetch tool): "When both `--max-connections` and `--adaptive-connections` are set, the explicit `max_connections` value takes precedence and adaptive is disabled"; in Python, passing `False` to adaptive "uses static `max_connections` instead"; and during a run `--max-connections` "retunes the ceiling mid-run" via `inspect ctl config`. The page does not say, in what was read, what happens when `--max-connections` is set alone. See section 8. Original fact 31 text follows. Inspect model concurrency: "Adaptive connections is on by default (with a maximum of 100)"; it starts at 20 in-flight per model; `min` floor default 10. HTTP 429 retries shrink the limit by `decrease_factor` (default 0.8), at most one cut per `cooldown_seconds` (default 15s). 5xx, timeouts and network errors pause scale-up but do not shrink the limit. Inspect retries "indefinitely (with exponential backoff)" unless you set `--max-retries` (example `--max-retries 10`); `--timeout` (example `--timeout 600`) limits total retry time. https://inspect.aisi.org.uk/models-concurrency.html
32. Inspect error handling: `fail_on_error` default `True` ("Fail eval immediately on sample errors"); accepts a boolean, a proportion between 0 and 1 (`fail_on_error=0.1`) or a count above 1 (`fail_on_error=5`); CLI `--fail-on-error=0.1` / `--no-fail-on-error`. `--retry-on-error` retries failing samples before they count as failed (`--retry-on-error` = 1 retry, `--retry-on-error=3`; Python `retry_on_error=1`). https://inspect.aisi.org.uk/handling-errors.html
33. Inspect resume: `inspect eval-retry logs/<file>` (Python `eval_retry(...)`) resumes tasks interrupted by errors; it does not overwrite the old log but creates a new one, and completed samples can be reused. Works only for tasks from `@task` functions. `eval_set()`/`eval_retry()` perform crash recovery automatically; `--incomplete-action` default is `retry`. https://inspect.aisi.org.uk/handling-errors.html and https://inspect.aisi.org.uk/eval-logs.html

### 1b-2. Python asyncio.gather and coroutines (added 2026-12-01, deepening)

Source opened this run: https://docs.python.org/3/library/asyncio-task.html
- "The order of result values corresponds to the order of awaitables in aws." Page example: `gather(factorial("A", 2), factorial("B", 3), factorial("C", 4))` returns `[2, 6, 24]` although the tasks finish in a different order.
- "Note that simply calling a coroutine will not schedule it to be executed:" (example shows `main()` returning `<coroutine object main at 0x...>`).
- "If any awaitable in aws is a coroutine, it is automatically scheduled as a Task." (gather section.)
- "If return_exceptions is False (default), the first raised exception is immediately propagated to the task that awaits on gather(). Other awaitables in the aws sequence won't be cancelled and will continue to run." So when one job raises (for example the lab's AbortRun), the others keep running unless the harness cancels them itself.

### 1c. Run records, outcome grading, multiple graders, comparing runs (added 2026-11, deepening)

34. Inspect log format: `.eval` is a "Binary file format optimised for size and speed", default since Inspect v0.3.46 (`INSPECT_LOG_FORMAT=eval` or `--log-format=eval`). `read_eval_log(path, header_only=True)` skips samples. The `stats` field holds model usage (input and output tokens); the `error` field holds error info with traceback when `status == "error"`. The page did not name a latency field. https://inspect.aisi.org.uk/eval-logs.html
35. Outcome grading: "The outcome is the final state in the environment at the end of the trial", e.g. "whether a reservation exists in the environment's SQL database", not what the agent says. Code-based graders are described as reproducible; model-based graders as non-deterministic. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
36. Combining graders: "Scoring can be weighted (combined grader scores must hit a threshold)" or "binary (all graders must pass)", or a hybrid. Advice: "grade each dimension with an isolated LLM-as-judge rather than using one to grade all dimensions"; "LLM-as-judge graders should be closely calibrated with human experts"; "You won't know if your graders are working well unless you read the transcripts and grades from many trials." Graders should be "resistant to bypasses or hacks". https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
37. Baselines and regression: "Once evals exist, you get baselines and regression tests for free." Regression evals "should have a nearly 100% pass rate" and "protect against backsliding." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
38. Offline vs online: automated evals are "especially useful pre-launch and in CI/CD"; "Production monitoring kicks in post-launch to detect distribution drift and unanticipated real-world failures." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
38a. (Added 2026-12-01, re-opened the same article.) The article compares five methods; quotes as returned by the page read this run (wording of fragments may be lightly compressed by the fetch tool):
   - Automated evals: "especially useful pre-launch and in CI/CD"; "Fully reproducible", "No user impact"; run fast, can run on every commit. Catches regressions and quality problems before users see them. Limit: "Can create false confidence if it doesn't match real usage patterns."
   - Production monitoring: "Reveals real user behavior at scale"; "Provides ground truth on how agents actually perform"; "Catches issues that synthetic evals miss" (drift, unanticipated failures). Limit: "Reactive; problems reach users before you know about them."
   - A/B testing: "Measures actual user outcomes (retention, task completion)"; "Controls for confounds". Catches whether a deployed change really helps users. Limits: "Slow; days or weeks to reach significance"; "Only tests changes you deploy."
   - User feedback: "Comes with real examples from actual human users"; "Surfaces problems you didn't anticipate". Limits: "Sparse and self-selected"; "Skews toward severe issues."
   - Manual transcript review: "Builds intuition for failure modes"; "Helps calibrate what 'good' looks like"; "Catches subtle quality issues automated checks miss". Limits: "Time-intensive"; "Doesn't scale."
   The page text read does NOT describe the mechanics of online scoring (sampling rate, reference-free graders). Those mechanics are in section 7 as team advice. Framework descriptions in fact 14 say LangSmith offers "offline and online evals" and Braintrust "production observability"; no source opened explains how.
39. Inspect sandboxing: "Model tool calls are executed within the main process running the evaluation task" unless a sandbox is set. `Task(..., sandbox="docker")` uses a Dockerfile or `compose.yaml` in the task directory; "each sample gets its own sandbox instance, even if the sandbox is defined at Task level", so samples do not interfere. A custom Compose file replaces Inspect's generated one, so add `network_mode: none` yourself unless networking is needed. https://inspect.aisi.org.uk/sandboxing.html
40. Error bars paper: "Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations" (Evan Miller, arXiv:2411.00640, 1 Nov 2024). Abstract: treats evaluation questions as drawn from an unseen super-population; gives formulas for analysing eval data, measuring differences between two models, and planning eval experiments. Only the abstract page was readable (the PDF was not extractable), so the specific formulas are not confirmed here. https://arxiv.org/abs/2411.00640

### 1d. Inspect in depth: epochs, reducers, models (added 2026-11, deepening)

41. Epochs: "If a task is run over more than one `epoch`, multiple scores will be generated for each sample." Metrics use a reduced view that combines each sample's epoch scores into one; default reduction is `mean`. Set with `Task(epochs=Epochs(5, "mode"))`, or several reducers `Epochs(5, ["at_least_2", "at_least_5"])`; headline example `Epochs(5, ["mean", "pass_at_5"])` ("`pass_at(k=5)` is logged as `pass_at_5`"). `eval(epochs=5)` / `--epochs 5` override. https://inspect.aisi.org.uk/metrics.html and https://inspect.aisi.org.uk/tasks.html
42. Inspect built-in reducers (meaning): `mean` average of all scores; `median`; `mode` most common score; `majority` score held by more than half, otherwise unscored; `max`; `pass_at_{k}` probability of at least 1 correct sample given k epochs; `pass_k_{k}` probability that all k epoch attempts succeed; `at_least_{k}` 1 if at least k samples correct else 0; `collect` all scores in a list. https://inspect.aisi.org.uk/metrics.html
43. Definitions (resolves the earlier gap): `pass_at(k: int, value: float = 1.0, value_to_float=...)` docstring "Probability of at least 1 correct sample given `k` epochs", citing arXiv 2107.03374 (Chen et al.). `pass_k` docstring "Probability that all `k` epoch attempts succeed", citing arXiv 2406.12045; described as the draw-without-replacement estimator `C(correct, k) / C(total, k)`, "dual to `pass_at`'s" estimator. `at_least(k, value=1.0, ...)`: "Score correct if there are at least k score values greater than or equal to the value." Only the first 100,000 of 116,416 characters of the reference page were read, so the `pass_k` signature was cut off. https://inspect.aisi.org.uk/reference/inspect_ai.scorer.html
44. Inspect with Claude: `pip install anthropic`, `export ANTHROPIC_API_KEY=...`, `inspect eval arc.py --model anthropic/claude-sonnet-5-5`. Model string form `anthropic/<model-name>`; optional `ANTHROPIC_BASE_URL` (default `https://api.anthropic.com`). https://inspect.aisi.org.uk/providers.html (first 100,000 of 121,325 characters read; the Anthropic section was inside it)

### 1e. Other frameworks, from their own pages (added 2026-11, deepening)

45. promptfoo: "open-source tool for evaluating and red-teaming LLM apps", usable as CLI, library or in CI/CD; concepts: prompts, test cases, providers, assertions/metrics. Install `npm install -g promptfoo` or `brew install promptfoo`; `npx promptfoo@latest init` (interactive; creates `promptfooconfig.yaml` with sample prompts, providers and test cases), `npx promptfoo@latest eval`, `npx promptfoo@latest view`. https://www.promptfoo.dev/docs/intro/ and https://www.promptfoo.dev/docs/getting-started/
46. DeepEval: `pip install -U deepeval`; `LLMTestCase` ("a single unit of LLM app interaction") takes `input`, `actual_output`, optional `expected_output`; `GEval` is an LLM-judge metric scored 0 to 1 with a `threshold` for pass/fail; `assert_test(test_case, [metric])` inside a Pytest-style test; run with `deepeval test run test_example.py` ("plugs into Pytest"). GEval needs `OPENAI_API_KEY` or another configured model. https://deepeval.com/docs/getting-started
47. OpenAI Evals (GitHub): "a framework for evaluating large language models (LLMs) or systems built using LLMs" with a registry of evals. README top note: "You can now configure and run Evals directly in the OpenAI Dashboard." `pip install evals` to run existing evals; `pip install -e .` from a clone to create evals; Python 3.9 minimum. https://github.com/openai/evals
48. Ragas: "a library that helps you move from 'vibe checks' to systematic evaluation loops for your AI applications"; LLM-driven metrics plus an experiments loop (change, evaluate, review, repeat); works with LangChain and LlamaIndex. The home page names no install command, no metrics and no agent-specific scope (a RAG focus is not claimed by this page). https://docs.ragas.io/en/stable/

### 1f. Agent SDK `cwd` (added 2026-12-01, deepening)

49. `ClaudeAgentOptions.cwd` is typed `str | Path | None` in the Python reference. Confirmed on the Python reference page by the review of 2026-12-01 (not re-opened by the content-team writer in this pass). https://code.claude.com/docs/en/agent-sdk/python

## 2. Setup facts

- Harness from scratch needs only Python plus the Agent SDK (or the 2.2 hand-written loop). Agent SDK: Python 3.10+, `pip install claude-agent-sdk` (or `uv add claude-agent-sdk`). https://pypi.org/project/claude-agent-sdk/ (version via 6.1 brief; quickstart https://code.claude.com/docs/en/agent-sdk/quickstart)
- Env var: `ANTHROPIC_API_KEY` in the process environment; the SDK does not load `.env` files (6.1 brief, quickstart URL above).
- Cost: every trial is a billed model call; repeated runs multiply cost (see advice). Page figures only illustrative; no price confirmed.
- `model` option accepts "Claude model alias or full model name"; docs example uses `model="sonnet"`. https://code.claude.com/docs/en/agent-sdk/python . No full model ID confirmed (section 8).
- Optional framework: `pip install inspect-ai`; requires Python 3.11+ (higher than the Agent SDK's 3.10). https://inspect.aisi.org.uk/ and https://pypi.org/project/inspect-ai/
- Inspect model argument form shown: `--model openai/gpt-6-luna` (provider/model); the page's example uses a non-Anthropic provider. (Updated 2026-11-27: the Anthropic form is `anthropic/<model-name>`, e.g. `anthropic/claude-sonnet-5-5`, needs `pip install anthropic` and `ANTHROPIC_API_KEY`; see key fact 44, https://inspect.aisi.org.uk/providers.html)
- Added 2026-11, deepening: promptfoo needs Node (`npm install -g promptfoo`, `brew install promptfoo` or `npx promptfoo@latest ...`); DeepEval `pip install -U deepeval` and an LLM key for GEval (default shown needs `OPENAI_API_KEY`); OpenAI Evals `pip install evals`. Sources in key facts 45 to 47. No account is needed for the local open-source runs; hosted dashboards (Confident AI, OpenAI Dashboard) are optional and were not assessed for cost.

## 3. Reference code

### A. ResultMessage (the fields a harness records), https://code.claude.com/docs/en/agent-sdk/python
```python
@dataclass
class ResultMessage:
    subtype: str
    duration_ms: int
    duration_api_ms: int
    is_error: bool
    num_turns: int
    session_id: str
    stop_reason: str | None = None
    total_cost_usd: float | None = None
    usage: dict[str, Any] | None = None
    result: str | None = None
    structured_output: Any = None
    model_usage: dict[str, ModelUsage] | None = None
    permission_denials: list[Any] | None = None
    deferred_tool_use: DeferredToolUse | None = None
    errors: list[str] | None = None
    api_error_status: int | None = None
    uuid: str | None = None
    terminal_reason: str | None = None
    origin: MessageOrigin | None = None
```
Unchanged.

### B. Options with limits, https://code.claude.com/docs/en/agent-sdk/python
```python
from claude_agent_sdk import query, ClaudeAgentOptions

options = ClaudeAgentOptions(
    model="sonnet",
    max_turns=5,
    max_budget_usd=0.50,
)
```
Unchanged.

### C. Minimal Inspect task, https://inspect.aisi.org.uk/
```python
from inspect_ai import Task, task
from inspect_ai.dataset import FieldSpec, hf_dataset
from inspect_ai.scorer import model_graded_qa
from inspect_ai.solver import generate

@task
def simpleqa():
    return Task(
        dataset=hf_dataset(
            "codelion/SimpleQA-Verified",
            split="train",
            sample_fields=FieldSpec(
                input="problem",
                target="answer",
            ),
        ),
        solver=generate(),
        scorer=model_graded_qa(),
    )
```
Run: `inspect eval simpleqa.py --model openai/gpt-6-luna`, then `inspect view`. Unchanged.

### D. Inspect epochs and reducers (added 2026-11, deepening), https://inspect.aisi.org.uk/metrics.html
```python
@task
def gpqa():
    return Task(
        dataset=read_gpqa_dataset("gpqa_main.csv"),
        solver=[
            system_message(SYSTEM_MESSAGE),
            multiple_choice(),
        ],
        scorer=choice(),
        epochs=Epochs(5, "mode"),
    )
```
Also from the page: `epochs=Epochs(5, ["at_least_2", "at_least_5"]),`. Unchanged.

### E. Semaphore usage (added 2026-11, deepening), https://docs.python.org/3/library/asyncio-sync.html
```python
sem = asyncio.Semaphore(10)

# ... later
async with sem:
    # work with shared resource
```
Unchanged.

### F. Inspect sandbox compose.yaml (added 2026-11, deepening), https://inspect.aisi.org.uk/sandboxing.html
```yaml
services:
  default:
    build: .
    init: true
    command: tail -f /dev/null
    cpus: 1.0
    mem_limit: 0.5gb
    network_mode: none
```
Unchanged. Used with `Task(..., sandbox="docker")`.

For the query()-loop and result-handling sample, reuse sample B in lessons/06-agent-sdk/6.1-agent-sdk-basics/resources.md (source https://code.claude.com/docs/en/agent-sdk/agent-loop).

## 4. Versions (checked 2026-11-25)

- `claude-agent-sdk` (Python) 0.2.189, released 2026-11-25, Python 3.10+ (from the 6.1 brief; https://pypi.org/project/claude-agent-sdk/ not reopened here).
- `inspect-ai` 0.3.292, released November 23, 2026, requires Python >=3.11. https://pypi.org/project/inspect-ai/
- Docs mention Inspect 0.3.277 as the version from which bridged-agent calls replay in transcripts. https://inspect.aisi.org.uk/agent-custom.html

- Re-checked 2026-11-27 (added, deepening): `inspect-ai` and `claude-agent-sdk` version numbers were not re-opened in this pass; the figures above stand as of 2026-11-25. Framework pages (promptfoo, DeepEval, OpenAI Evals, Ragas) showed no version numbers in the parts read.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Demystifying evals for AI agents (Anthropic Engineering) | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Vocabulary (task, trial, grader, transcript, outcome, harness), pass@k vs pass^k, isolation, framework list | 9.1 | 40 min | Essential |
| Agent SDK Python reference (ResultMessage, options) | https://code.claude.com/docs/en/agent-sdk/python | Per-run duration, cost, turns, subtype fields | 6.1 | 20 min (skim) | Essential |
| How the agent loop works | https://code.claude.com/docs/en/agent-sdk/agent-loop | Result subtypes, limits, errors | 6.1 | 30 min | Essential |
| Inspect home page | https://inspect.aisi.org.uk/ | Task/Dataset/Solver/Scorer, install, run, features | Python 3.11 | 15 min | Optional |
| Inspect options reference | https://inspect.aisi.org.uk/options.html | `--epochs`, reducers, `--max-connections`, `--limit`, `--log-dir` | Inspect home | 15 min | Optional |
| Inspect custom agents | https://inspect.aisi.org.uk/agent-custom.html | `@agent`, `AgentState`, external agents | Inspect home | 15 min | Optional |

Added 2026-11, deepening:

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Python asyncio: coroutines and tasks (`gather`) | https://docs.python.org/3/library/asyncio-task.html | Result order, coroutine scheduling, exception behaviour of `gather` | Python async basics | 20 min | Essential |
| Claude API errors | https://platform.claude.com/docs/en/api/errors | 429/529 names, SDK retry rules, `retry-after`, `x-should-retry`, `request_id` | 2.4 | 20 min | Essential |
| Inspect: handling errors | https://inspect.aisi.org.uk/handling-errors.html | `fail_on_error`, `retry_on_error`, `eval-retry`, crash recovery | Inspect home | 15 min | Optional |
| Inspect: model concurrency and parallelism | https://inspect.aisi.org.uk/models-concurrency.html and https://inspect.aisi.org.uk/parallelism.html | Adaptive connections, 429 shrink, `max_samples`, `--max-retries` | Inspect home | 20 min | Optional |
| Inspect: reducing epochs | https://inspect.aisi.org.uk/metrics.html | `Epochs`, built-in reducers, `pass_at_{k}`, `pass_k_{k}` | Inspect home | 15 min | Optional |
| Inspect: sandboxing | https://inspect.aisi.org.uk/sandboxing.html | `sandbox="docker"`, per-sample sandbox, `network_mode: none` | Docker basics (10.4) | 15 min | Optional |
| promptfoo getting started and DeepEval getting started | https://www.promptfoo.dev/docs/getting-started/ and https://deepeval.com/docs/getting-started | CLI/YAML-style vs pytest-style frameworks | Node or Python | 30 min total | Optional |

## 6. Maturity

Practice of repeated-trial agent evaluation with your own harness: Established in principle (task, trial, grader vocabulary is documented by Anthropic), but tooling is Emerging: both SDKs and Inspect are 0.x (0.2.189, 0.3.292) and change often. Frameworks listed vary in maturity; I did not assess them beyond their descriptions.

## 7. Team advice, not from the docs

- Harness shape: loop tasks x trials; each trial in a fresh temp working directory; catch exceptions per trial and record them as failed trials with an error label, not a crash of the harness.
- Record per trial: task id, trial index, pass/fail, grader outputs, wall-clock latency measured by the harness (compare with `duration_ms`), `total_cost_usd` (treat `None` as unknown, not 0), `num_turns`, `subtype`.
- Report: accuracy (mean pass rate), reliability (pass^k per task, or share of tasks passing all trials), latency (median and p95, not just mean), cost (total and per task). Show counts alongside rates, since small trial counts give wide uncertainty.
- Always set `max_turns` and `max_budget_usd`; cap trials and add a total-budget check across the whole run. Use `asyncio.Semaphore` for concurrency and keep it low to avoid rate limits (links to 2.4).
- Keep the harness free of the agent's code: call it through one function `run_agent(task) -> result` so a framework could replace the harness later.
- What a framework adds (the exercise's closing question): the Anthropic page and Inspect docs support these points: dataset management, tracing/logs and a viewer, sandboxed or containerized environments, built-in scorers and reducers, parallelism controls, scale across providers. Costs: new concepts, dependency, possible mismatch with your agent loop. Rule of thumb to teach: write the first harness yourself to learn the measures; adopt a framework when you need sandboxes, large scale, team dashboards or benchmarks.
- Use a cheap or small task set and 3 to 5 trials for the exercise to keep cost low; cheaper model for the model-judge grader.

### Added 2026-11, deepening (team advice, not from the docs)

- Concurrency: run trials with `asyncio.gather` over coroutines that each `async with sem:` (`sem = asyncio.Semaphore(N)`); start N at 3 to 5. Make the semaphore wrap only the agent call, not the grading, if the grader is a different model. Give each concurrent trial its own temp directory and its own `session_id`/state, or concurrency will create the correlated failures the Anthropic page warns about. Keep results in a dict keyed by (task_id, trial) so completion order does not matter.
- Separate infrastructure failures from agent failures: label each trial one of `pass`, `fail` (agent finished, grader said no), `infra_error` (429/529/5xx/timeout/connection after the retries are exhausted), `limit` (`error_max_turns`, `error_max_budget_usd`, and `error_max_structured_output_retries`, which is the agent failing to give valid structured output, not infrastructure; only `no_result` and, as a stated assumption, `error_during_execution` are `infra_error`). Report accuracy over non-infra trials and also show the infra-error count; rerun infra errors, never rerun plain fails. Whether a `limit` result counts as agent failure is a design choice; say which you chose. A tier spend-cap 429 (no `retry-after`) should abort the run, not be retried.
- Do not stack retries blindly: the Anthropic SDK already retries (2 times by default), and the Agent SDK runs a CLI subprocess whose retry behaviour was not verified here. Add a harness-level retry only for whole-trial infra errors, with a small cap and jittered backoff.
- Reproducibility record per run (a `run.json`): run id, start time, harness git commit, dataset file hash, model alias and (if available) resolved model ID, `max_turns`, `max_budget_usd`, trial count, concurrency, SDK versions, prompt/system-prompt hash. Write one JSON line per finished trial (JSONL) as it finishes, so a crashed run can resume by skipping (task_id, trial) pairs already on disk; this is the same idea as Inspect's `eval-retry` reusing completed samples. Model outputs are not deterministic, so "reproducible" means same inputs recorded and comparable, not identical results.
- Comparing two runs: align by task id; report per-task pass rate in A and B and list tasks that moved. For the overall difference use the paired approach (per-task difference, then its standard error) rather than comparing two separate error bars. Standard textbook formulas (my own, not read from a source here): per-task rate p_i; difference d_i = pB_i - pA_i; mean difference and s_d/sqrt(N) as standard error. With tasks as the unit, 20 tasks gives wide intervals; say "inconclusive" when the interval spans zero. The arXiv 2411.00640 paper is the recommended reading, but only its abstract was verified.
- Wiring the 9.2 judge (updated 2026-12-01): the 9.2 graders take ONE argument (the reply text) and return strings (`"pass"`, `"fail"`, and for the judge `"unknown"`, `"unparseable"`), so wire them with an adapter such as `lambda t, f, d: judge_grader(f.result) == "pass"`; the `== "pass"` matters because `bool("fail")` is `True`. Design idea: keep a `Grader = Callable[[Task, Transcript, Outcome], GraderResult]` interface; run cheap code/state graders first and the model judge only if they pass (saves cost); store each grader's result separately so a combined rule (all must pass, or weighted threshold) can be changed without rerunning agents.
- Outcome grading in practice: have the task define a `check_state(workdir) -> bool` (file exists with content, database row, test suite passes) and run it after the agent finishes; do not trust the final message text.
- Real sandboxing: for the exercise, a temp directory plus `max_turns` is only isolation of files, not of the process; for untrusted or code-running agents use a container (see 10.4/10.5) or Inspect's `sandbox="docker"`.
- Offline vs online: this lesson is offline (fixed tasks, known answers, pre-release and CI). Online means scoring sampled real production traces after release (links to 9.5). Do not claim a framework is needed for either.
- Online evaluation mechanism (added 2026-12-01; my own engineering reading, NOT from a source; see fact 38a for what the article does say): there is no expected answer, so only reference-free graders work (code checks on the trace such as "did it call the forbidden tool", format checks, and a model judge given the input and reply but no target). Production traffic is large, so sample N traces (random, plus all traces with errors, low user feedback or high cost) instead of scoring everything, because judge calls cost money. Carry-over from this harness: store production runs in the same record shape (task id becomes trace id, trial becomes 0, same fields for outcome, latency, cost, `subtype`) and call the same grader functions with `target=None`; graders that need `check_state` or a target cannot run online. Small example: sample 100 traces from yesterday, run the 9.2 judge without a target, compare its pass rate with the offline baseline from the same judge; a gap larger than the interval of your sample is a signal to read transcripts, not proof of a regression, since production inputs differ from the test set. Failure modes: (1) drift, where inputs change over time and a fixed offline set stops representing traffic, so offline scores stay high while online scores fall (the article's "false confidence" limit); (2) an uncalibrated judge, where a judge never compared with human labels gives numbers that look precise but may not track quality (the article says judges "should be closely calibrated with human experts"); also sampling bias if only complaint traces are scored.
- asyncio abort (added 2026-12-01): because `gather` does not cancel siblings on the first exception (see 1b-2), an abort path such as a spend-cap 429 should create the jobs as tasks, catch the exception, and call `.cancel()` on the unfinished ones (or use `asyncio.TaskGroup`, which I did not read about this run).
- Choosing a framework: Inspect fits agent evals with sandboxes and epochs; promptfoo fits prompt/provider comparison via a YAML config and CI; DeepEval fits teams already writing pytest; Ragas is described only generally on the page read. These are my reading of the pages, not rankings from a source.
- Hands-on Inspect run for the lesson (untested here, not run): write the Dataset/Solver/Scorer task from sample C with `--model anthropic/<id>`, run with `--epochs 3` and a reducer such as `pass_k_3` (check exact flag syntax against `inspect eval --help` first); then `inspect view`, and compare numbers with your own harness on the same tasks.

## 8. Could not verify

- (Updated 2026-12-01) The 9.2 lesson now exists and its grader names are matched (see "Wiring the 9.2 judge" in section 7). The 9.1 lesson's names were not checked.
- (Resolved 2026-12-01) Where `details` sits in the spend-cap 429 body: inside `error` (fact 26). Still not confirmed: how the Agent SDK passes that body to a harness.
- (Added 2026-12-01) Inspect default concurrency: options.html says `--max-connections` defaults to 10; models-concurrency.html says adaptive connections are the default (start 20, max 100, min 10). The pages are not reconciled. The only precedence statement read is for when both `--max-connections` and `--adaptive-connections` are set (explicit value wins, adaptive off). Behaviour with `--max-connections` alone was not confirmed; tell learners to check `inspect eval --help`.
- (Added 2026-12-01) How online evaluation is sampled and scored: no opened source explains the mechanism; section 7 is team advice. `asyncio.TaskGroup` was not read.
- A current full Claude model ID; only the alias `sonnet` appears in the opened Python page.
- (Resolved 2026-11-27) Inspect's Anthropic provider string and the `pass_at_{k}`/`pass_k_{k}` definitions: now in key facts 42 to 44. Still not seen: the `pass_k` signature (cut off) and the exact `pass_at` formula beyond the docstring and Chen et al. citation.
- Inspect `agent-bridge` page and `inspect_swe` were not opened.
- Anthropic page gives no formula for pass@k/pass^k beyond the (0.75)^3 example; the Python Agent SDK page was cut off after 100,000 of 165,705 characters (ResultMessage and options were within the read portion).
- Facts 16 and 18 and the Agent SDK version are carried from the 6.1 brief (opened in an earlier run), not re-opened here.
- Pricing; Braintrust, LangSmith, Langfuse, Harbor and Phoenix pages were not opened (only the Anthropic description of them).
- Added 2026-11-27: the paired-comparison and clustered-SE formulas from arXiv 2411.00640 (PDF not readable; only the abstract confirmed); Inspect `inspect eval-set` CLI and a latency field in Inspect logs (`working_time` not confirmed); the Inspect `--epochs-reducer` flag was verified earlier in options.html, but combined CLI usage was not run; whether the Agent SDK CLI subprocess retries 429/529 itself; promptfoo assertion types and Anthropic provider config (the sample YAML on the page used an OpenAI provider and was marked as illustration by the fetch tool, so it is not reproduced); Ragas install command and metric names; whether OpenAI Evals still recommends the hosted option over the repo (README says only that Evals can be run in the Dashboard); Wilson or bootstrap interval sources (none opened); no code was run.
