# 9.3 The agent evaluation harness, and when an existing evaluation framework is the better choice

**Outcome:** you can write a harness from scratch that runs an agent many times and reports accuracy, reliability, latency and cost; then say what a framework would add.

**Maturity:** the practice is **Established** in principle. Running an agent on a set of tasks, several times each, and grading the results uses a vocabulary (task, trial, grader) that Anthropic documents. The tooling is **Emerging**: the Agent SDK (0.2.189) and the Inspect framework (0.3.292) are both 0.x versions and change often. The other frameworks named in this lesson were not assessed beyond what their own opening pages say. (Maturity as stated in this topic's `resources.md`; versions from [PyPI: inspect-ai](https://pypi.org/project/inspect-ai/) and, for the Agent SDK, the 6.1 brief.)

**Cost note:** this topic calls a model. Every trial is a billed agent run, and repeated runs multiply the cost. The brief confirms no price. Keep the task set small and use 3 to 5 trials in the lab. (Team advice, not from the docs.)

---

## 1. Why this matters

**In the job description**

- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." This lesson builds exactly that harness, and reports exactly those four measures.
- **P2** — "Experience with evaluation frameworks, LLM observability, and tracing tools." The second half of the lesson shows what an evaluation framework gives you, using Inspect as the worked example, and names five others.

**In real systems**

Model outputs vary between runs. So one run of an agent tells you little, and teams run each test several times to get more consistent results. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Doing that by hand does not scale. In 9.1 you scored repeated runs by hand. In 9.2 you wrote graders. This lesson joins them with the agent from 6.1 into one program that runs everything and prints a report.

Later topics reuse this harness: 9.4 (trajectory analysis), 11.1 (cost and latency per task) and Project 2's proof milestone (14.3). Keep your code from this topic.

---

## 2. Prerequisites

You need two earlier topics.

- **9.2 Graders: code checks, a model as judge, human review.** You must be able to write a code grader: a function that takes the agent's output and returns pass or fail. Through 9.2 you also have 9.1: a task set with pass criteria, and the four measures (accuracy, reliability, latency, cost).
- **6.1 Agent SDK basics.** You must be able to run one agent with `query()` and `ClaudeAgentOptions`, read the final `ResultMessage`, check its `subtype` before reading `result`, set `max_turns` and `max_budget_usd`, and wrap the run in `try` / `except`. You also need the three async facts from 6.1 section 3.2 (`async for`, `async def`, `asyncio.run`).

One thing these prerequisites do not teach: running several async calls at the same time. That is topic 1.4, which is not a listed prerequisite. So the harness in this lesson runs trials one after another. Section 6 says what changes when you run them at the same time, and section 5 Part 6 (added) shows the code. Part 6 and the exercise's Part B need two extra facts, `coroutine object` and `asyncio.gather`. Part 6 explains both in a few sentences, and topic 1.4 teaches them fully.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The vocabulary

These six terms come from one Anthropic article. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

| Term | Meaning |
|---|---|
| **Task** (also "problem" or "test case") | A single test with defined inputs and success criteria. |
| **Trial** | One attempt at a task. |
| **Grader** | Logic that scores some aspect of performance. A task can have several graders, each with several assertions (also called "checks"). |
| **Transcript** (also "trace" or "trajectory") | The complete record of a trial: outputs, tool calls, reasoning and intermediate results. |
| **Outcome** | The final state in the environment at the end of a trial. The article's example: whether a reservation exists in the environment's database, not what the agent claims. |
| **Evaluation suite** | A collection of tasks that measure specific capabilities, typically sharing a broad goal. |

### 3.2 What an evaluation harness is

An **evaluation harness** is the infrastructure that runs evaluations end to end. It gives the agent its instructions and tools, runs the tasks, records the steps, grades the outputs and aggregates the results. ("Aggregate" means combine many results into a few summary numbers.) ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Do not confuse it with an **agent harness** (also called a "scaffold"). An agent harness is the system that lets a model act as an agent. The Agent SDK loop from 6.1 is one. When you evaluate "an agent", you are evaluating the agent harness and the model together. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

So there are two harnesses in this lesson. The evaluation harness is the thing you write. The agent harness is the thing it tests.

### 3.3 The four measures, and where each number comes from

| Measure | The question it answers | Where the harness gets it |
|---|---|---|
| Accuracy | How often is a trial correct? | The grader's pass or fail for each trial. |
| Reliability | Does the agent pass the same task every time? | The pass or fail of all trials of one task, taken together. |
| Latency | How long does a trial take? | A clock in the harness, and `duration_ms` on `ResultMessage`. |
| Cost | How much does a trial cost? | `total_cost_usd` on `ResultMessage`. |

The four measures are from the 9.1 topic row and JD line R6. The right-hand column is team advice, using fields listed in the [python reference](https://code.claude.com/docs/en/agent-sdk/python).

The Agent SDK's `ResultMessage` already carries the per-run numbers a harness needs: `subtype`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `session_id`, `stop_reason`, `total_cost_usd`, `usage`, `result`, `permission_denials` and `errors`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The Anthropic article likewise tracks turns, tool calls, tokens and latency alongside the graders. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### 3.4 Two ways to count success over several trials

Let `k` be the number of trials of one task.

- **pass@k** (say "pass at k") is the likelihood that the agent gets at least one correct solution in `k` attempts. It rises as `k` rises.
- **pass^k** (say "pass to the power k") is the probability that all `k` trials succeed. It falls as `k` rises.

The article's example: an agent that succeeds on 75% of trials has a pass^3 of (0.75)^3, which is about 42%. An agent that looks good on one run can be far less dependable over three. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Which one you report depends on the product. Use pass@k when one success is enough. Use pass^k when consistency is essential, for example in a customer-facing agent. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

The Anthropic article gives no general formula for either measure beyond that one example. So the harness in this lesson reports what it observed directly: for each task, did every trial pass, and did any trial pass. Section 3.11 (added) shows how Inspect defines the two measures.

### 3.5 Isolation

**Isolation** means each trial starts from a clean environment. Without it, two things go wrong. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- Leftover files, cached data or used-up resources cause **correlated failures**: trials that fail together for a shared reason that has nothing to do with the agent.
- Shared state can inflate scores. The article reports Claude gaining an unfair advantage by reading git history left by earlier trials.

### 3.6 Three rules for reading results

- **A 0% pass rate across many trials usually means a broken task or grader**, not an incapable agent. Check the task and the grader first. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **The agent you evaluate should function roughly the same as the production agent**, and the environment should not add noise. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **A failed run is a result, not a crash.** In the Agent SDK a single-shot `query()` yields the error result and then raises. Connection or process failures yield no result message at all. So the harness wraps every run in `try` / `except` and records the failure. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### 3.7 What an evaluation framework is

An **evaluation framework** is a library or service that provides the evaluation harness for you. This lesson uses **Inspect** as the example. Inspect is an open-source evaluation framework from the UK AI Security Institute and Meridian Labs. ([inspect](https://inspect.aisi.org.uk/))

In Inspect, a `Task` combines three parts. ([inspect](https://inspect.aisi.org.uk/))

| Inspect part | What it is |
|---|---|
| **Dataset** | Samples, each with an `input` and a `target`. |
| **Solver** | The thing that produces an answer. It can be one model call or a multi-turn agent. |
| **Scorer** | The thing that judges the answer: text comparison, model grading or custom logic. |

Note that Inspect's `Task` is the whole evaluation. The article's "task" is one test. The closest Inspect word for one test is "sample". The pairing is the content team's own comparison.

### 3.8 Outcome grading and several graders (added 2026-11, deepening)

**Outcome grading** means you grade the final state of the environment, not what the agent says. "The outcome is the final state in the environment at the end of the trial", for example whether a reservation exists in the environment's SQL database. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) An agent can write "Done!" and have done nothing. So for any task that changes something, check the something.

Graders come in two kinds in the article. Code-based graders are described as reproducible. Model-based graders are described as non-deterministic. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A task can have several graders. The article names these ways to combine them. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- **Binary:** all graders must pass.
- **Weighted:** the combined grader scores must reach a threshold.
- **Hybrid:** a mix of the two.

Its advice on model judges (the ones you built in 9.2):

- Grade each dimension with its own isolated judge, not one judge for everything.
- Calibrate judges closely against human experts.
- Read the transcripts and grades from many trials. "You won't know if your graders are working well unless" you do.
- Make graders resistant to bypasses or hacks.

Team advice (not from the docs): run cheap code or state graders first and call the model judge only if they pass. That saves judge cost. Store each grader's result separately, so you can change the combining rule later without re-running any agent.

### 3.9 Infrastructure failures are not agent failures (added 2026-11, deepening)

Some trials fail because the agent was wrong. Others fail because the network, the API or your machine broke. If you mix them, your accuracy measures your infrastructure. The article warns that shared state "can cause correlated failures due to infrastructure flakiness rather than agent performance", and that when shared resource limits make trials "not independent", "the eval results become unreliable for measuring agent performance." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Know the API errors you will meet. Names and meanings from the API error page: ([api errors](https://platform.claude.com/docs/en/api/errors))

| Status | Name | Meaning |
|---|---|---|
| 400 | `invalid_request_error` | Bad request format or content. Also returned when an org or workspace spend limit you set is reached. |
| 401 | `authentication_error` | API key problem. |
| 429 | `rate_limit_error` | Rate limit hit, a tier monthly spend cap reached, or a Claude Code workspace spend limit. |
| 500 | `api_error` | Internal error. |
| 504 | `timeout_error` | Timeout. |
| 529 | `overloaded_error` | "The API is temporarily overloaded"; can occur when traffic is high across all users. |

Two facts matter most for a harness. ([api errors](https://platform.claude.com/docs/en/api/errors))

- A tier spend-cap 429 "has no `retry-after` header and keeps failing until access resumes". It is not a transient rate limit. Check the error code to tell the two apart. A sharp rise in usage can also cause a 429 while you are under your limits ("ramp limits").
- The Anthropic SDK already retries. "By default, the SDK retries a failed request up to two times (three attempts in all)." `max_retries` on the client changes it; `0` turns retries off. It retries connection errors, timeouts and statuses 408, 409, 429 and 500 and above. It waits for `retry-after` if present, else uses exponential backoff from 0.5 to 8 seconds. It "doesn't retry an error in a stream". Every error body carries a `request_id` you can log.

What was not verified: whether the Agent SDK's CLI subprocess retries 429 or 529 by itself. So do not stack retries blindly.

Team advice: give every trial exactly one label.

| Label | Meaning | Rerun it? |
|---|---|---|
| `pass` | The agent finished and the grader said yes. | No |
| `fail` | The agent finished and the grader said no. | **Never.** Rerunning plain fails until they pass inflates accuracy. |
| `limit` | `error_max_turns`, `error_max_budget_usd` or `error_max_structured_output_retries` (the agent did not produce valid structured output in the retry limit, so it is the agent's failure, not the infrastructure's). | No. Whether it counts as an agent failure is a design choice. Say which you chose. |
| `infra_error` | 429, 529, 5xx, timeout or connection failure, after retries ran out. | Yes, with a small cap. |

Report accuracy over the non-infra trials, and print the infra-error count beside it. A tier spend-cap 429 should abort the whole run, not be retried.

**How to recognise the spend-cap 429 (added 2026-11, deepening)**

On the Messages API, the spend-cap 429 carries a machine-readable code. The errors page says it adds `"details": { "error_code": "enforced_spend_limit_reached" }`. ([api errors](https://platform.claude.com/docs/en/api/errors)) Match on that code, not on the message text. Two limits on this fact:

- It is a **Messages API** fact. Other APIs, such as Claude Managed Agents, do not add the code, and the page says not to match on the message there. So the check below only works where you hold the parsed JSON error body of a Messages API call, for example the judge calls you wrote in 9.2. ([api errors](https://platform.claude.com/docs/en/api/errors))
- Where the code sits is confirmed. The errors page says "Some errors also have an error code in `error.details.error_code`", and its example JSON puts `details` inside the `error` object. ([api errors](https://platform.claude.com/docs/en/api/errors)) The page also says the set of codes can grow: if an error has no code or an unrecognised code, handle it by its `type` or HTTP status. What was **not** confirmed is how the Agent SDK passes that body to your harness. Print one real body before you rely on the helper.

```python
SPEND_CAP_CODE = "enforced_spend_limit_reached"

def is_spend_cap(body):
    """body: the parsed JSON error body of a Messages API response."""
    return body["error"].get("details", {}).get("error_code") == SPEND_CAP_CODE
```

Not run by the content team — you will run and verify it in the lab.

Label: learning prototype. The code string and the `error.details.error_code` path are from the errors page; the helper itself is the content team's own. `body["error"]` assumes a normal error body (every error body has an `error` object, per the page); a body that came from somewhere else may not. In the harness you would call it when a trial returns a 429, and raise an abort (as the lab's `AbortRun` does) when it returns true. A 429 without the code is an ordinary rate limit or ramp limit: the SDK's own retry rules apply, and your label is `infra_error`. A 429 you cannot inspect (no parsed body) is best treated as `infra_error` with a small retry cap, and you should read the error text by eye when a whole run fails with 429.

### 3.10 Offline and online evaluation (added 2026-11, deepening)

Automated evals are "especially useful pre-launch and in CI/CD". "Production monitoring kicks in post-launch to detect distribution drift and unanticipated real-world failures." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) This lesson is **offline**: fixed tasks with known answers, run before release. **Online** means scoring real production traces after release. That is topic 9.5. (The split into offline and online is the article's; the link to 9.5 is team advice.)

The article also says: "Once evals exist, you get baselines and regression tests for free." Regression evals "should have a nearly 100% pass rate" and "protect against backsliding." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**What each method catches (added 2026-11, deepening)**

The article compares five ways to learn how an agent performs. Offline evals are only one. Quotes as read from the page; the wording of fragments may be lightly compressed. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

| Method | What it catches | Its limit |
|---|---|---|
| Automated evals (this lesson) | Regressions and quality problems before users see them. "Fully reproducible", "No user impact"; fast enough to run on every commit. | "Can create false confidence if it doesn't match real usage patterns." |
| Production monitoring | "Reveals real user behavior at scale"; "Catches issues that synthetic evals miss", such as drift and unanticipated failures. | "Reactive; problems reach users before you know about them." |
| A/B testing | "Measures actual user outcomes (retention, task completion)"; "Controls for confounds". | "Slow; days or weeks to reach significance"; "Only tests changes you deploy." |
| User feedback | "Comes with real examples from actual human users"; "Surfaces problems you didn't anticipate". | "Sparse and self-selected"; "Skews toward severe issues." |
| Manual transcript review | "Builds intuition for failure modes"; "Catches subtle quality issues automated checks miss". | "Time-intensive"; "Doesn't scale." |

**How online evaluation works (added 2026-11, deepening)**

*What could not be verified.* The article does not describe the mechanics of online scoring: how traces are sampled or how they are scored. No other page opened for this topic explains it either. The framework descriptions only say that LangSmith offers "offline and online evals" and Braintrust offers "production observability". So the mechanism below is **team engineering advice, not a sourced fact**. Treat it as a design to test, not a standard. Maturity: offline evals are Established; this online recipe is our own reading.

The mechanism, step by step:

1. **There is no expected answer.** In production nobody knows the right reply in advance. So a grader that needs `expected` or `check_state` cannot run. Only **reference-free** graders work: code checks on the trace (did it call a forbidden tool? is the format valid?), and a model judge that sees the input and the reply but no target.
2. **Traffic is sampled.** Production is large and every judge call costs money. So you score a sample of N traces: random ones, plus all traces with errors, low user feedback or high cost.
3. **Records have the same shape as offline records.** A production trace becomes a record like the ones in Part 3: the task ID becomes a trace ID, `trial` is 0, and `subtype`, latency and cost are stored in the same fields.
4. **The same grader functions run, without a target.** The 9.2 `judge_grader(reply)` takes only the reply text, so it can be called on a production reply as it is.
5. **The online pass rate is compared with the offline baseline** from the same judge. Other signals (user feedback, monitoring alerts, manual review of flagged traces) sit beside it, as the table above shows.

A small example. It samples N traces and runs the 9.2 judge with no target:

```python
import random

def online_check(traces, n=100, seed=0):
    """traces: production records, each with a 'trace_id' and 'final_text'."""
    sample = random.Random(seed).sample(traces, min(n, len(traces)))
    verdicts = [judge_grader(t["final_text"]) for t in sample]   # no target
    scored = [v for v in verdicts if v in ("pass", "fail")]
    return {"sampled": len(sample), "scored": len(scored),
            "passed": scored.count("pass"),
            "unscored": len(sample) - len(scored)}   # "unknown" / "unparseable"
```

Not run by the content team — you will run and verify it in the lab.

Label: learning prototype. All of it is the content team's own code; `random.Random(seed).sample` is Python standard library with no source in `resources.md`. Compare `passed / scored` with the pass rate the same judge gave on your offline set. Show the counts, and show how many traces went unscored. A gap larger than the noise of a sample of that size is a signal to **read transcripts**, not proof of a regression, because production inputs differ from your test set.

Two failure modes:

- **Drift.** The inputs users send change over time. A fixed offline set stops representing real traffic, so offline scores stay high while online scores fall. This is the article's "false confidence" limit of automated evals. Spot it: offline pass rate steady, online pass rate falling, and sampled traces that look unlike your tasks. Fix: read the sampled traces and add new real cases to the offline set.
- **A judge with no calibration.** A model judge never compared with human labels gives numbers that look precise but may not track quality. The article says judges "should be closely calibrated with human experts". Spot it: the judge disagrees with your own reading on a handful of traces. Fix: calibrate it as 9.2 teaches before you trust an online number. A related bias: if you score only complaint traces, the pass rate will look worse than it is.

Online evaluation is topic 9.5. This harness gives you the record shape and the graders to carry over. You do not need a framework for either side.

### 3.11 How Inspect defines pass@k and pass^k (added 2026-11, deepening)

Inspect repeats each sample in **epochs**. With more than one epoch, "multiple scores will be generated for each sample". A **reducer** combines one sample's epoch scores into a single score. The default reducer is `mean`. ([inspect metrics](https://inspect.aisi.org.uk/metrics.html))

| Reducer | Meaning |
|---|---|
| `mean` | Average of all scores. |
| `median` | Middle score. |
| `mode` | Most common score. |
| `majority` | The score held by more than half; otherwise unscored. |
| `max` | Highest score. |
| `pass_at_{k}` | Probability of at least 1 correct sample given k epochs. |
| `pass_k_{k}` | Probability that all k epoch attempts succeed. |
| `at_least_{k}` | 1 if at least k samples are correct, else 0. |
| `collect` | All scores in a list. |

Source: [inspect metrics](https://inspect.aisi.org.uk/metrics.html). The reference page cites Chen et al. (arXiv 2107.03374) for `pass_at` and arXiv 2406.12045 for `pass_k`. It describes `pass_k` as a draw-without-replacement estimator, `C(correct, k) / C(total, k)`, "dual to `pass_at`'s". ([inspect reference](https://inspect.aisi.org.uk/reference/inspect_ai.scorer.html)) So these match the article's two ideas: `pass_at_{k}` is "at least one", `pass_k_{k}` is "all k".

Worked from the stated formula (our arithmetic): a sample with 3 epochs and 2 correct. For k = 3, C(2,3) = 0, so `pass_k_3` is 0. For k = 2, C(2,2) / C(3,2) = 1/3. Note the difference from the simple "all trials passed" check in `harness.py`: the estimator is a probability built from your counts, not a yes or no. The exact `pass_at` formula and the `pass_k` function signature were not seen.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Task set: id, prompt, files, expected answer] --> B{For each task,<br/>for each trial}
    B --> C[Create a fresh temporary folder<br/>and write the task's files into it]
    C --> D[Start the clock]
    D --> E[run_agent: query with limits,<br/>inside try / except]
    E --> F[Stop the clock]
    F --> G{ResultMessage with<br/>subtype success?}
    G -- yes --> H[Grader: compare result with expected]
    G -- no --> I[Record a failed trial<br/>with its subtype or error text]
    H --> J[Append one record:<br/>pass/fail, latency, cost, turns, subtype]
    I --> J
    J --> K{Total budget left<br/>and trials left?}
    K -- yes --> B
    K -- no --> L[Report: accuracy, reliability,<br/>latency, cost, with counts]
```

Built from the harness description in [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) and the team's harness shape in `resources.md`.

### Step by step

1. **The harness reads the task set.** Each task has inputs and success criteria. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
2. **It loops over tasks, and over trials inside each task.** Several trials per task, because outputs vary between runs. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
3. **It makes a clean environment for the trial.** Here that is a fresh temporary folder. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents); the temporary folder is team advice.)
4. **It starts a clock.** This is the harness's own wall-clock time: the time a person would wait. (Team advice.)
5. **It calls one function, `run_agent`.** That function calls `query()` with `max_turns` and `max_budget_usd` set. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
6. **The agent runs and ends with a `ResultMessage`,** or raises. On an error subtype it does both: the result first, then the exception. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
7. **The harness stops the clock.**
8. **It checks `subtype`.** Only `success` has `result`. The other values are `error_max_turns`, `error_max_budget_usd`, `error_during_execution` and `error_max_structured_output_retries`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
9. **On `success`, the grader scores the result.** On anything else, the trial is recorded as failed, with a label saying why. (Team advice.)
10. **It appends one record per trial:** task ID, trial index, pass or fail, latency, `total_cost_usd`, `num_turns`, `subtype`. (Team advice.)
11. **It checks the total budget** across the whole run, and stops early if it is used up. (Team advice.)
12. **After the loops, it aggregates the records** into the four measures and prints them with counts. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### The boundary that matters

```text
+------------------- evaluation harness (you write this) -------------------+
|  task set -> loops -> clean folder -> clock -> grader -> records -> report |
|                              |                                             |
|                     run_agent(task, workdir)   <-- the only door           |
+------------------------------|---------------------------------------------+
                               v
              +---- agent harness + model (the thing under test) ----+
              |   Agent SDK loop, tools, permissions, limits         |
              +------------------------------------------------------+
```

The harness knows nothing about the agent except this one function. That is team advice: it keeps the harness free of the agent's code, so a framework could replace the harness later without touching the agent.

### Inside the harness, deeper (added 2026-11, deepening)

**Concurrent trials.** A semaphore is a counter. `acquire()` lowers it, `release()` raises it, it never goes below zero, and `acquire()` blocks at zero. `async with sem:` is the preferred form. It is "not thread-safe", and a negative start value raises `ValueError`. ([asyncio sync docs](https://docs.python.org/3/library/asyncio-sync.html)) Flow, with `N = 3`:

```text
all (task, trial) jobs are created at once
        |
   each job:  fresh folder -> async with sem (wait if 3 already inside)
                              -> clock -> run_agent -> clock
              -> release -> grade (outside the semaphore) -> record
        |
results stored by key (task_id, trial); finish order does not matter
```

Team advice: put only the agent call inside the semaphore, give each trial its own folder and state, and start `N` at 3 to 5. Without per-trial folders, concurrency creates exactly the correlated failures of section 3.5.

**The failure path.** After a trial, the harness labels it (`pass`, `fail`, `limit`, `infra_error`, section 3.9). Only `infra_error` trials may be rerun. A rerun is a new attempt that replaces the infra-error record, so the report never counts it as an agent failure.

**The run record.** Each finished trial is appended as one JSON line to a file (JSONL: one JSON object per line). A `run.json` beside it stores what you need to compare runs later. On restart the harness reads the file and skips the `(task_id, trial)` pairs already finished. Inspect uses the same idea: `inspect eval-retry logs/<file>` resumes an interrupted task, creates a new log instead of overwriting the old one, and can reuse completed samples. `eval_set()` and `eval_retry()` do crash recovery automatically. ([inspect handling errors](https://inspect.aisi.org.uk/handling-errors.html), [inspect eval logs](https://inspect.aisi.org.uk/eval-logs.html))

**Grading order.** `outcome check (state) -> other code graders -> model judge`, stopping at the first failure. Each grader's result is stored under its own name.

---

## 5. Small working example

The example is one script, `harness.py`, shown in four parts. Put each part directly below the one before it in the same file. Setup is the same as 6.1: Python 3.10 or later, `pip install claude-agent-sdk`, and `ANTHROPIC_API_KEY` exported in the process environment, because the SDK does not load `.env` files. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), via the 6.1 brief)

The agent under test reads a small file and answers a question about it. The task is deliberately tiny, so that you study the harness and not the agent.

### Part 1 — the task set and the grader (learning prototype)

```python
import asyncio
import math
import statistics
import tempfile
import time
from pathlib import Path

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

TASKS = [
    {
        "id": "order-number",
        "prompt": "Read notes.txt. Reply with only the order number, nothing else.",
        "files": {"notes.txt": "Customer: R. Iyer\nOrder number: A-1042\nStatus: shipped\n"},
        "expected": "A-1042",
    },
    {
        "id": "status",
        "prompt": "Read notes.txt. Reply with only the order status, one word.",
        "files": {"notes.txt": "Customer: R. Iyer\nOrder number: A-1042\nStatus: shipped\n"},
        "expected": "shipped",
    },
]
TRIALS = 3               # trials per task
TOTAL_BUDGET_USD = 2.00  # stop the whole run at this spend


def grade(output, expected):
    return (output or "").strip().lower() == expected.lower()
```

Not run by the content team — you will run and verify it in the lab.

The task set, the two constants and the shape of a task are the content team's own. The import line follows the docs sample in the 6.1 brief. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The names `TASKS` and `grade` are this lesson's own. The 9.2 lesson now exists and names its graders `code_grader(reply)` and `judge_grader(reply)`, each taking one argument, the reply text. Part 9 shows how to plug them in with a small adapter. The 9.1 lesson's names were not checked for this topic, so rename `TASKS` and `grade` to match your own 9.1 code if they differ.

**What each important part does**

- Each entry in `TASKS` is one task: defined inputs (`prompt`, `files`) and a success criterion (`expected`). ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `id` is a short name so the report can group trials by task.
- `TRIALS = 3` is the number of attempts per task. 3 to 5 keeps the lab cheap. (Team advice.)
- `TOTAL_BUDGET_USD` is a cap on the whole run. It is separate from the per-trial cap in Part 2. (Team advice.)
- `grade` is a code grader: logic that scores one aspect of performance. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) It is an exact match after trimming spaces and ignoring case, the kind you wrote in 9.2.
- `(output or "")` guards against `None`, because `result` is typed `str | None`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

### Part 2 — `run_agent`, the only door to the agent (learning prototype)

```python
async def run_agent(task, workdir):
    options = ClaudeAgentOptions(
        model="sonnet",
        allowed_tools=["Read", "Glob", "Grep"],  # pre-approved (6.1)
        permission_mode="dontAsk",               # everything else is denied (6.1)
        setting_sources=[],                      # no settings files (6.1)
        cwd=workdir,                             # the trial's own folder
        max_turns=5,
        max_budget_usd=0.50,
    )
    final, error = None, None
    try:
        async for message in query(prompt=task["prompt"], options=options):
            if isinstance(message, ResultMessage):
                final = message
    except Exception as exc:
        # query() raises after yielding an error result; connection or
        # process failures yield no result message at all
        error = str(exc)
    return final, error
```

Not run by the content team — you will run and verify it in the lab.

Adapted from two docs samples: the options with limits ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) and the result-handling loop ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), reused from the 6.1 brief). What we changed: the function returns the result and the error text instead of printing them. `allowed_tools`, `permission_mode` and `setting_sources` are the restricted options you learned in 6.1. `cwd` is our addition.

**What each important part does**

- `model="sonnet"` uses the alias from the docs example. The `model` option accepts a "Claude model alias or full model name". ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) Naming the model means every trial tests the same thing.
- `max_turns=5` and `max_budget_usd=0.50` are the per-trial hard stops. Both default to `None`, which means no limit. The budget is a client-side cost estimate, and the docs say: "The estimate can pass this value, so leave headroom." ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `cwd=workdir` points the agent at the trial's own folder. The Python reference types `cwd` as `str | Path | None`, so a folder path as a string is accepted. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The lab's step 4 checks that the agent really used the folder.
- `final = message` keeps the `ResultMessage`. The function does not stop the loop there, because on an error subtype `query()` raises next, and the `except` must be in place to catch it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `error = str(exc)` keeps the failure text. After this function, three cases are possible: a result and no error (finished), a result and an error (an error subtype), or no result and an error (connection or process failure). ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- The function never prints and never grades. It only runs the agent. That is what makes it replaceable. (Team advice.)

### Part 3 — one trial, and the loops (learning prototype)

```python
async def run_trial(task, trial):
    with tempfile.TemporaryDirectory() as workdir:  # clean folder per trial
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        start = time.perf_counter()
        final, error = await run_agent(task, workdir)
        latency_s = time.perf_counter() - start
    ok = final is not None and final.subtype == "success"
    return {
        "task_id": task["id"], "trial": trial,
        "passed": ok and grade(final.result, task["expected"]),
        "subtype": final.subtype if final else "no_result",
        "error": error,
        "latency_s": latency_s,
        "duration_ms": final.duration_ms if final else None,
        "cost_usd": final.total_cost_usd if final else None,
        "num_turns": final.num_turns if final else None,
    }


async def main():
    records, spent = [], 0.0
    for task, trial in [(t, i) for t in TASKS for i in range(TRIALS)]:
        if spent >= TOTAL_BUDGET_USD:
            print("Total budget reached. Stopping early.")
            break
        record = await run_trial(task, trial)
        records.append(record)
        spent += record["cost_usd"] or 0.0
        print(record["task_id"], record["trial"], record["passed"], record["subtype"])
    report(records)
```

Not run by the content team — you will run and verify it in the lab.

This part is the content team's own code, following the harness shape in the team advice of `resources.md`. The fields read from `final` are from the `ResultMessage` dataclass. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) `tempfile`, `time.perf_counter` and `pathlib` are Python standard-library tools. The brief has no source for them, so confirm their behaviour in the lab.

**What each important part does**

- `tempfile.TemporaryDirectory()` gives each trial a new empty folder, and removes it when the `with` block ends. This is the isolation rule from section 3.5: no trial sees files left by another. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- The two `time.perf_counter()` calls measure wall-clock latency in the harness. `duration_ms` is the SDK's own figure. Recording both lets you compare them. (Team advice.) The brief does not say exactly what `duration_ms` and `duration_api_ms` include.
- `ok` is true only for a `ResultMessage` whose `subtype` is `success`. The grader runs only then, because only `success` has `result`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `"subtype": ... "no_result"` gives a label to trials where no `ResultMessage` arrived. `no_result` is our own label, not an SDK value.
- A trial that hit a limit or raised is recorded with `passed` false. It stays in the records. The harness does not crash and does not drop it. (Team advice.)
- `cost_usd` keeps `None` as `None`. In Python `total_cost_usd` can be `None`, and that means unknown, not free. ([python reference](https://code.claude.com/docs/en/agent-sdk/python); "unknown, not 0" is team advice.)
- The list `[(t, i) for t in TASKS for i in range(TRIALS)]` is every task paired with every trial number. One flat loop means one `break` stops everything.
- `spent >= TOTAL_BUDGET_USD` is the total-budget check. **Known weakness, left in on purpose:** `record["cost_usd"] or 0.0` adds nothing for a trial of unknown cost, so the guard undercounts when costs are `None`. You will improve this in the lab.

### Part 4 — the report (learning prototype)

```python
def report(records):
    if not records:
        print("No trials ran.")
        return
    n, passes = len(records), sum(r["passed"] for r in records)
    print(f"Accuracy: {passes}/{n} trials passed ({passes / n:.0%})")
    by_task = {}
    for r in records:
        by_task.setdefault(r["task_id"], []).append(r["passed"])
    for task_id, results in by_task.items():
        print(f"  {task_id}: {sum(results)}/{len(results)} passed, "
              f"all: {all(results)}, at least one: {any(results)}")
    steady = sum(all(results) for results in by_task.values())
    print(f"Reliability: {steady}/{len(by_task)} tasks passed every trial")
    lat = sorted(r["latency_s"] for r in records)
    p95 = lat[max(0, math.ceil(0.95 * len(lat)) - 1)]
    print(f"Latency: median {statistics.median(lat):.1f}s, p95 {p95:.1f}s")
    costs = [r["cost_usd"] for r in records if r["cost_usd"] is not None]
    print(f"Cost: ${sum(costs):.4f} total over {len(costs)} trials, "
          f"{n - len(costs)} trials with unknown cost")
    for label in sorted({r["subtype"] for r in records}):
        print(f"  {label}: {sum(r['subtype'] == label for r in records)} trials")


if __name__ == "__main__":   # guard: importing this file must not start paid runs
    asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

This part is the content team's own code, following the report shape in the team advice of `resources.md`. `statistics.median` is from the Python standard library and has no source in the brief.

**What each important part does**

- **Accuracy** is the share of all trials that passed. The line prints the count (`passes/n`) next to the rate, because a rate from a handful of trials is very uncertain. (Team advice.)
- `by_task` groups the pass or fail values by task. `all(results)` is "every trial of this task passed", which is the event pass^k describes. `any(results)` is "at least one passed", which is the event pass@k describes. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Reliability** is the share of tasks that passed every trial. (Team advice.) It is an observed count, not a probability.
- **Latency** prints the median and the p95. The **median** is the middle value when the latencies are sorted. The **p95** is the value that 95% of trials are at or below. The line `lat[max(0, math.ceil(0.95 * len(lat)) - 1)]` picks that position in the sorted list. Reporting median and p95, not just the mean, is team advice: a mean hides a few very slow trials. With only 6 trials the p95 is simply the slowest trial.
- **Cost** sums only the known costs and says how many were unknown. (Team advice.)
- The last loop counts trials per `subtype`. If accuracy is low, this tells you at once whether the agent answered wrongly (`success` but failed) or never finished (`error_max_turns`, `no_result`).

**What this prototype does not do**

This applies to Parts 1 to 4. Parts 6 to 9 add concurrency, a run record and several graders; sandboxing stays in 10.5.

- It keeps no transcript. A transcript is the complete record of a trial ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)), and this harness keeps only the final numbers. Topic 9.4 adds trajectories.
- It grades the agent's final text, not an outcome in the environment. For this read-only task there is no outcome to check. For a task that changes files, you would grade the files. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- It has one grader per task and no model judge.
- It runs trials one at a time, so it is slow.
- It saves nothing to disk. Close the terminal and the results are gone.
- A temporary folder is not a sandbox. It gives the agent clean files. It does not stop the agent reaching other files or the network. Sandboxing is topic 10.5.

### Part 5 — the same idea in a framework (learning prototype)

This is a separate file, `simpleqa.py`. It is here to read and compare, not to merge into `harness.py`.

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

Copied unchanged from the Inspect docs. Source: [inspect](https://inspect.aisi.org.uk/)

Not run by the content team — you will run and verify it in the lab.

```text
pip install inspect-ai
inspect eval simpleqa.py --model openai/gpt-6-luna
inspect view
```

Commands copied from the Inspect docs. Source: [inspect](https://inspect.aisi.org.uk/)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `Task(dataset=..., solver=..., scorer=...)` is the whole evaluation in three parts. ([inspect](https://inspect.aisi.org.uk/))
- `dataset=hf_dataset(...)` supplies the samples. `FieldSpec(input="problem", target="answer")` says which fields of the dataset become each sample's `input` and `target`. The brief does not describe `hf_dataset` further.
- `solver=generate()` produces the answer. This sample is one model call, not an agent. Inspect also has built-in agents such as `react()`, and supports external agents such as Claude Code. ([inspect](https://inspect.aisi.org.uk/))
- `scorer=model_graded_qa()` is a model-graded scorer: a model judge, as in 9.2. ([inspect](https://inspect.aisi.org.uk/))
- `inspect eval <file> --model <provider/model>` runs it. `inspect view` opens a viewer on the logs, which are written to `./logs` by default. ([inspect](https://inspect.aisi.org.uk/), [inspect options](https://inspect.aisi.org.uk/options.html))

**Before you run it, three warnings**

- Inspect needs Python 3.11 or later. The Agent SDK needs only 3.10. ([PyPI: inspect-ai](https://pypi.org/project/inspect-ai/))
- The docs example above uses a non-Anthropic provider. For Claude the model string is `anthropic/<model-name>`, for example `anthropic/claude-sonnet-5-5`. You need `pip install anthropic` and `ANTHROPIC_API_KEY` set. ([inspect providers](https://inspect.aisi.org.uk/providers.html)) Check that the model name is current before you run.
- The command runs the whole dataset, and every sample is a billed call. `--limit` caps the samples, for example `--limit 10`. ([inspect options](https://inspect.aisi.org.uk/options.html))

**Your harness and Inspect, side by side**

| In `harness.py` you wrote | In Inspect |
|---|---|
| `TASKS`, a list of dictionaries | A Dataset of samples with `input` and `target`. |
| `run_agent` | A Solver. A custom agent is a function under the `@agent` decorator that returns an `Agent`: an async function that takes and returns an `AgentState`, which holds only `messages` and `output`. |
| `grade` | A Scorer. |
| `TRIALS = 3` | `--epochs`: "Number of times to repeat each sample (defaults to 1)". |
| The `all(...)` and `any(...)` lines in `report` | `--epochs-reducer`. Built-in reducers: `mean`, `median`, `mode`, `max`, `at_least_{n}`, `pass_at_{k}`, `pass_k_{k}`. |
| The sequential loop | `--max-connections`: "Maximum number of concurrent connections to Model provider (defaults to 10)". `--max-samples` defaults to it. (The default is stated differently on another Inspect page; see the note below the table.) |
| The `records` list, lost at exit | Eval logs in `./logs` (`--log-dir`), browsed with `inspect view`. |
| `tempfile.TemporaryDirectory()` | Sandboxing in Docker, Kubernetes, Modal, Proxmox or Vagrant. |

Left column: this lesson's code. Right column: [inspect](https://inspect.aisi.org.uk/), [inspect options](https://inspect.aisi.org.uk/options.html), [inspect custom agents](https://inspect.aisi.org.uk/agent-custom.html). The pairing is the content team's own comparison. The `pass_at_{k}` and `pass_k_{k}` reducers are defined in section 3.11 (added): "at least one" and "all k", as probabilities estimated from your epochs.

**Two Inspect pages disagree on the concurrency default (added 2026-11, deepening).** The options reference says `--max-connections` "defaults to 10" and mentions no adaptive mode. The model-concurrency page says adaptive connections are on by default, starting at 20 in flight (maximum 100, floor 10). Section 6 gives the details. The only precedence rule found is for when both `--max-connections` and `--adaptive-connections` are set: the explicit `max_connections` value wins and adaptive is turned off. What happens when you set `--max-connections` alone was not confirmed, and the two pages were not reconciled. So do not rely on either number: run `inspect eval --help` and set `--max-connections` explicitly if the number matters. ([inspect options](https://inspect.aisi.org.uk/options.html), [inspect models concurrency](https://inspect.aisi.org.uk/models-concurrency.html))

### Part 6 — concurrent trials with a semaphore (learning prototype) (added 2026-11, deepening)

First, move the record-building out of `run_trial` so both versions share it. This replaces the `return {...}` block of Part 3.

```python
def make_record(task, trial, final, error, latency_s):
    ok = final is not None and final.subtype == "success"
    return {
        "task_id": task["id"], "trial": trial,
        "passed": ok and grade(final.result, task["expected"]),
        "subtype": final.subtype if final else "no_result",
        "error": error, "latency_s": latency_s,
        "duration_ms": final.duration_ms if final else None,
        "cost_usd": final.total_cost_usd if final else None,
        "num_turns": final.num_turns if final else None,
    }

async def run_trial_limited(sem, spent, task, trial):
    with tempfile.TemporaryDirectory() as workdir:   # own folder per trial
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        async with sem:                              # only the agent call waits here
            if spent["usd"] >= TOTAL_BUDGET_USD:
                return None                          # budget gone: skip, do not run
            start = time.perf_counter()
            final, error = await run_agent(task, workdir)
            latency_s = time.perf_counter() - start  # queue wait is not counted
    record = make_record(task, trial, final, error, latency_s)
    spent["usd"] += record["cost_usd"] or 0.0
    return record

async def main_concurrent(n=3):
    sem, spent = asyncio.Semaphore(n), {"usd": 0.0}
    jobs = [run_trial_limited(sem, spent, t, i) for t in TASKS for i in range(TRIALS)]
    records = [r for r in await asyncio.gather(*jobs) if r is not None]
    report(records)
```

Not run by the content team — you will run and verify it in the lab.

Based on the semaphore usage in the [asyncio docs](https://docs.python.org/3/library/asyncio-sync.html) (`async with sem:`). The rest is the content team's own code.

- **What a "job" is.** Calling an `async def` function, such as `run_trial_limited(...)`, does not run its body. It returns a **coroutine object**: a paused job that has not started. It starts only when something awaits it, or when `asyncio.gather` takes it. `jobs = [run_trial_limited(...) for ...]` therefore builds a list of paused jobs, and `await asyncio.gather(*jobs)` starts them all together and waits until every one has finished. The Python docs say: "simply calling a coroutine will not schedule it to be executed", and that if an awaitable passed to `gather` is a coroutine, "it is automatically scheduled as a Task". ([asyncio tasks](https://docs.python.org/3/library/asyncio-task.html)) Topic 1.4 teaches this fully. The `*` unpacks the list into separate arguments.
- `asyncio.Semaphore(n)` lets at most `n` agent calls run at once. The other jobs wait at `async with sem:`.
- `make_record` keeps `duration_ms`, as Part 3 does, so the SDK's own duration stays beside the harness clock. Without that line the field would silently vanish from every record.
- Only the agent call is inside the semaphore. Folder setup and (in a real harness) grading are outside, which matters when the grader is another model with its own limits. (Team advice.)
- The clock starts after the semaphore is acquired. Latency then means "how long the agent took", not "how long it waited for a slot". (Team design choice; say which you measure.)
- `asyncio.gather(*jobs)` runs all jobs and returns results in the order of `jobs`, so the order of the list does not depend on which trial finished first. The docs: "The order of result values corresponds to the order of awaitables in aws." Their example returns `[2, 6, 24]` although the jobs finish in a different order. ([asyncio tasks](https://docs.python.org/3/library/asyncio-task.html)) Our records carry `(task_id, trial)` anyway.
- **When one job raises, `gather` does not stop the others.** With the default `return_exceptions=False`, "the first raised exception is immediately propagated to the task that awaits on `gather()`", and the other awaitables "won't be cancelled and will continue to run". ([asyncio tasks](https://docs.python.org/3/library/asyncio-task.html)) So if one job raises an abort (the lab's `AbortRun` for a spend-cap 429), the other trials keep running and keep spending. A real abort must cancel the remaining jobs itself. Team advice: create the jobs with `asyncio.create_task`, catch the exception, and call `.cancel()` on each unfinished task. (`asyncio.TaskGroup` may also fit; it was not read for this topic.)
- The budget check runs when a job gets a slot. With `n` trials in flight, spend can still pass the budget by up to `n` trials. The check is as approximate as `max_budget_usd`.
- Start with `n = 3`. If you see 429 errors, lower it. The harness cannot tell a ramp-limit 429 from a spend-cap 429 without reading the error code. On the Messages API that code is `details.error_code == "enforced_spend_limit_reached"`; the helper `is_spend_cap` in section 3.9 shows the check, and a spend-cap 429 should abort the run, not lower `n`.

### Part 7 — labels, a run record and resume (learning prototype) (added 2026-11, deepening)

```python
import hashlib, json
from importlib.metadata import version

def label(record):
    if record["subtype"] == "success":
        return "pass" if record["passed"] else "fail"
    if record["subtype"] in ("error_max_turns", "error_max_budget_usd",
                             "error_max_structured_output_retries"):
        return "limit"     # the agent hit a limit or could not produce valid output
    return "infra_error"   # no_result; error_during_execution (our assumption)

def dataset_hash(tasks):
    # a function (such as check_state in Part 9) cannot go into json.dumps,
    # so drop it before hashing
    clean = [{k: v for k, v in t.items() if k != "check_state"} for t in tasks]
    return hashlib.sha256(json.dumps(clean, sort_keys=True).encode()).hexdigest()

def write_run_meta(path, n):
    meta = {
        "started": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "model_alias": "sonnet", "max_turns": 5, "max_budget_usd": 0.50,
        "trials": TRIALS, "concurrency": n,
        "dataset_sha256": dataset_hash(TASKS),
        "claude_agent_sdk": version("claude-agent-sdk"),
    }
    Path(path).write_text(json.dumps(meta, indent=2))

def append_record(path, record):
    record["label"] = label(record)
    with open(path, "a") as f:
        f.write(json.dumps(record) + "\n")      # one JSON line per trial

def finished(path):                             # pairs to skip on restart
    if not Path(path).exists():
        return set()
    rows = [json.loads(x) for x in Path(path).read_text().splitlines()]
    return {(r["task_id"], r["trial"]) for r in rows if r["label"] != "infra_error"}
```

Not run by the content team — you will run and verify it in the lab.

All content team code, following the run-record advice in `resources.md`. `hashlib`, `json` and `importlib.metadata` are Python standard-library modules with no source in the brief.

- `label` gives every trial one label from section 3.9. `error_max_structured_output_retries` goes to `limit`, not `infra_error`: it means the agent did not give valid structured output within the retry limit ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)), which is the agent's failure. Sending it to `infra_error` would rerun it, break the rule "never rerun plain fails" (mistake 14) and inflate accuracy. Only `no_result` (our own label for "no result message arrived") and, as a stated assumption, `error_during_execution` are `infra_error`. The brief says only that an error interrupted the loop for the second one, so decide for your own product.
- `dataset_hash` is the same function the lab uses (`deep_lib.py`, step 11). **Why it drops `check_state`:** the plain version, `json.dumps(TASKS, sort_keys=True)`, raises `TypeError: Object of type function is not JSON serializable` as soon as a task carries a function, such as `WRITE_TASK` in Part 9. Lab step 18 shows that failure. The cost of dropping it: the grader's code is not part of the hash, so a changed `check_state` does not change the hash. A fuller harness would hash the grader's source too.
- `write_run_meta` records what you need to compare runs later: the settings, a hash of the task file, and the SDK version. Also worth recording: the harness git commit and a hash of the system prompt. Model outputs are not deterministic, so "reproducible" here means "the same inputs are recorded and runs are comparable", not "identical results".
- `append_record` writes each trial as soon as it finishes. A crash loses at most the trials in flight.
- `finished` skips every pair already on disk except `infra_error` ones. On restart, call it, skip those pairs, and append the new records. This is the idea behind Inspect's `eval-retry`. Plain `fail` trials are not rerun.
- Real harnesses also abort the run on a spend-cap 429. Section 3.9 shows how to recognise it on the Messages API (`details.error_code == "enforced_spend_limit_reached"`, helper `is_spend_cap`). The abort itself is not shown here; the lab's `AbortRun` is the idea.

### Part 8 — comparing two runs (learning prototype) (added 2026-11, deepening)

```python
def rates(path):
    by_task = {}
    for line in Path(path).read_text().splitlines():
        r = json.loads(line)
        if r["label"] != "infra_error":
            by_task.setdefault(r["task_id"], []).append(r["passed"])
    return {t: sum(v) / len(v) for t, v in by_task.items()}

def compare(path_a, path_b):
    a, b = rates(path_a), rates(path_b)
    ids = sorted(set(a) & set(b))
    diffs = [b[i] - a[i] for i in ids]
    for i in ids:
        if a[i] != b[i]:
            print(f"moved: {i}  A={a[i]:.0%}  B={b[i]:.0%}")
    n = len(diffs)
    if n == 0:
        print("No tasks in common; check dataset_sha256 in run.json")
        return
    mean = sum(diffs) / n
    se = statistics.stdev(diffs) / math.sqrt(n) if n > 1 else float("nan")
    print(f"tasks compared: {n}, mean difference (B - A): {mean:+.2f}, "
          f"standard error: {se:.2f}")
    if n > 1 and abs(mean) < 2 * se:
        print("Inconclusive: the difference is within about two standard errors.")
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. The method is the standard textbook paired approach, not read from a source here: per task, `d = pB - pA`; the mean of `d`; and `s_d / sqrt(N)` as the standard error, with tasks as the unit. The "within two standard errors" rule is a rough rule of thumb of ours, not a source's threshold.

- Align runs by task id, so each task is compared with itself. This is a **paired** comparison.
- If the two runs share no task ids (for example the ids were renamed), `n` is 0 and the mean would divide by zero. The guard prints a message and returns. That is the case the `dataset_sha256` in `run.json` (Part 7) helps you catch: different hashes mean different task sets.
- The moved tasks tell you where the change happened. Read their transcripts.
- With 20 tasks the band is wide. Say "inconclusive" when the difference is within it.
- The paper "Adding Error Bars to Evals" (Evan Miller, arXiv:2411.00640) treats eval questions as drawn from an unseen super-population and gives formulas for analysing eval data, for the difference between two models, and for planning experiments. ([arXiv abstract](https://arxiv.org/abs/2411.00640)) Only the abstract was read for this lesson, so its exact formulas are not given here. Read the paper before you rely on any interval.

### Part 9 — outcome grading and several graders (learning prototype) (added 2026-11, deepening)

```python
def check_summary(workdir):                     # outcome: the file, not the message
    f = Path(workdir, "summary.txt")
    return f.exists() and f.read_text().strip() == "DONE"

WRITE_TASK = {
    "id": "write-summary",
    "prompt": "Create summary.txt containing exactly the word DONE.",
    "files": {}, "expected": "DONE", "check_state": check_summary,
}

def run_graders(task, final, workdir, graders):
    results = {}
    for name, fn in graders:                    # cheap graders first
        results[name] = bool(fn(task, final, workdir))
        if not results[name]:
            break                               # skip the costlier ones
    return results                              # binary rule: all(results.values())

# judge_grader(reply) is your 9.2 model judge: ONE argument, the reply text.
# It returns "pass", "fail", "unknown" or "unparseable". Import it from your 9.2 file.
GRADERS = [
    ("state", lambda t, f, d: t["check_state"](d)),
    ("judge", lambda t, f, d: judge_grader(f.result) == "pass"),   # billed call
]
```

Not run by the content team — you will run and verify it in the lab.

Content team code. In `run_trial` you would call `run_graders(...)` **inside** the `with tempfile.TemporaryDirectory()` block, because the folder is deleted when the block ends.

- `check_state` looks at the file the agent was told to create. It ignores the agent's final message. That is outcome grading (section 3.8).
- This task needs the `Write` tool. Add `"Write"` to `allowed_tools` for it. The Part 2 options allow only `Read`, `Glob` and `Grep`, so as printed the agent could not do this task.
- `run_graders` stops at the first failing grader, so a model judge is called only when the cheap checks pass. The results dict keeps each grader's answer under its name.
- To use a weighted rule instead, keep the per-grader results and change only the final line. No agent needs to run again.
- **Wiring the 9.2 judge needs an adapter.** `run_graders` calls every grader with three arguments: `(task, final, workdir)`. The 9.2 graders take one: `judge_grader(reply)` and `code_grader(reply)` each take the reply text. So the entry in `GRADERS` is a small lambda that takes the three arguments and passes only `f.result`, the reply text of the `ResultMessage`, on to the judge. It uses `f.result` because `run_graders` runs only after `subtype == "success"`, and only `success` has `result`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **Why `== "pass"`.** The 9.2 graders return the strings `"pass"`, `"fail"` (and for the judge also `"unknown"` and `"unparseable"`). `run_graders` wraps the answer in `bool(...)`, and `bool("fail")` is `True`, because any non-empty string is true. Without the comparison every verdict would count as a pass. With it, `"unknown"` and `"unparseable"` count as not passed, which matches 9.2's rule that they are never a pass. The same adapter works for the code grader: `("code", lambda t, f, d: code_grader(f.result) == "pass")`.
- **The judge is a billed call, and it runs last.** `GRADERS` lists the state grader first, and `run_graders` stops at the first failing grader. So the judge is called only for trials whose outcome check passed. That saves judge cost. (Team advice.)
- **Match the rubric to the task.** The `RUBRIC` in the 9.2 lesson is about refund replies. It does not fit the `write-summary` task. The adapter shows the wiring only. For a real task, write a rubric for that task and calibrate the judge against your own labels, as 9.2 teaches.
- Real isolation is a container, not a folder. A temp folder isolates files only; the process can still reach the rest of the machine. For untrusted or code-running agents use containers (10.4, 10.5) or Inspect's `sandbox="docker"` (section 7).

### Part 10 — a hands-on Inspect run (learning prototype) (added 2026-11, deepening)

Use the `simpleqa.py` file from Part 5. Setup and run:

```text
pip install inspect-ai anthropic
export ANTHROPIC_API_KEY=...
inspect eval simpleqa.py --model anthropic/claude-sonnet-5-5 --limit 10 --epochs 3 --epochs-reducer pass_k_3
inspect view
```

Not run by the content team — you will run and verify it in the lab.

Each flag is documented in the Inspect pages ([options](https://inspect.aisi.org.uk/options.html), [providers](https://inspect.aisi.org.uk/providers.html), [metrics](https://inspect.aisi.org.uk/metrics.html)). **The combined command was not run, and the exact combined syntax was not confirmed.** Check `inspect eval --help` first. Inspect needs Python 3.11 or later.

What to look at:

- `--limit 10` caps the samples (every sample is a billed call). `--epochs 3` repeats each sample three times. `--epochs-reducer pass_k_3` reduces the three scores to "all three succeed".
- The Python form sets epochs on the task, for example `Epochs(5, ["mean", "pass_at_5"])`, where `pass_at(k=5)` is logged as `pass_at_5`. ([inspect metrics](https://inspect.aisi.org.uk/metrics.html)) The import location of `Epochs` was not shown in the brief, so check the docs.
- `inspect view` opens the logs. They are in `./logs` by default, in the `.eval` binary format ("optimised for size and speed", the default since Inspect v0.3.46). `read_eval_log(path, header_only=True)` skips the samples. The `stats` field holds model usage (input and output tokens). When `status == "error"`, the `error` field holds the traceback. The page did not name a latency field. ([inspect eval logs](https://inspect.aisi.org.uk/eval-logs.html))
- Compare its numbers with your own harness on the same questions. Write down what each reports that the other does not.

This sample runs one model call per sample, not an agent. To test an agent, use a built-in agent such as `react()` or a custom `@agent`. ([inspect](https://inspect.aisi.org.uk/), [custom agents](https://inspect.aisi.org.uk/agent-custom.html))

---

## 6. Real-world use

A production harness keeps the same skeleton. The differences are in what surrounds it.

**The agent under test is the real one**

- The evaluated agent should function roughly the same as the production agent. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) In practice `run_agent` imports the production agent's options instead of defining its own. (Team advice.)
- The environment should not add noise. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Trials run at the same time**

- The article's definition of a harness includes running tasks concurrently, meaning several at once. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Team advice: use `asyncio.Semaphore` to cap how many trials run at once, and keep the number low to avoid rate limits (topic 2.4). A semaphore is a counter that lets only a set number of tasks through at a time. Topic 1.4 teaches the async tools this needs.

**Isolation is stronger than a folder**

- Each trial starts from a clean environment, with no leftover files, cached data or exhausted resources. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Frameworks provide this with containers or sandboxes. A container is an isolated environment for running a program; topics 10.4 and 10.5 teach containers and sandboxing. Harbor runs trials in containerized environments, and Inspect offers several sandbox types. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [inspect](https://inspect.aisi.org.uk/))

**More than one grader**

- A task can have several graders. For coding agents the article notes that unit tests plus a model-graded rubric are typical. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Team advice: if you add a model-judge grader, use a cheaper model for it, and remember the judge calls cost money too.

**Cost is capped at three levels**

- Per trial: `max_turns` and `max_budget_usd`, with headroom, because the estimate can pass the value. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- Per run: a cap on the number of trials and a total-budget check. (Team advice.)
- Per record: `total_cost_usd` stored for every trial, with `None` kept as unknown. (Team advice.)

**Results are kept and read**

- The harness records steps, not just scores. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Team advice: write every record, and later every transcript, to a file, so that two runs can be compared.
- A team that needs shared dashboards, dataset management or production tracing usually reaches for a framework at this point. Section 7 lists them.

**Concurrency, retries and resume in production (added 2026-11, deepening)**

- Code for the semaphore, the labels, the run record and resume is in section 5, Parts 6 and 7. The article says a harness "runs tasks concurrently" but gives no limits. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) The number is yours to choose and tune.
- Inspect shows what a mature version looks like. `max_samples` sets how many samples run at once (default: the model's connection limit). `max_tasks` defaults to one task at a time. ([inspect parallelism](https://inspect.aisi.org.uk/parallelism.html)) "Adaptive connections is on by default (with a maximum of 100)". It starts at 20 in flight per model, with a floor (`min`) of 10. (The options reference says `--max-connections` "defaults to 10" instead; the two pages are not reconciled. See the note under the side-by-side table in section 5 Part 5, and check `inspect eval --help`.) HTTP 429 retries shrink the limit by `decrease_factor` (default 0.8), at most once per `cooldown_seconds` (default 15 s). 5xx errors, timeouts and network errors pause scale-up but do not shrink the limit. ([inspect models concurrency](https://inspect.aisi.org.uk/models-concurrency.html)) Your semaphore is a fixed number; this is one that adapts.
- Inspect retries "indefinitely (with exponential backoff)" unless you set `--max-retries`. `--timeout` limits total retry time. ([inspect models concurrency](https://inspect.aisi.org.uk/models-concurrency.html)) Indefinite retry is a risk for a budgeted run. Set both.
- Inspect error policy: `fail_on_error` defaults to `True` ("Fail eval immediately on sample errors"). It also accepts a proportion such as `0.1` or a count such as `5`. `--retry-on-error` retries a failing sample before it counts as failed. ([inspect handling errors](https://inspect.aisi.org.uk/handling-errors.html)) That is the same split as section 3.9: retry the infrastructure, do not hide the agent.
- Do not stack retries blindly. The Anthropic SDK already retries twice by default ([api errors](https://platform.claude.com/docs/en/api/errors)). Add a harness-level retry only for whole-trial infra errors, with a small cap and jittered backoff. (Team advice.)

**Run records and comparison (added 2026-11, deepening)**

- Keep a baseline run. Compare each new run with it, task by task, as in Part 8. Run regression evals on every change; they "should have a nearly 100% pass rate". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Record per run: settings, dataset hash, SDK versions and model. Store one JSON line per trial. Part 7 shows the shape.

**Offline now, online later (added 2026-11, deepening)**

- Everything in this lesson is offline. It runs before release and in CI/CD. After release, production monitoring detects drift and unexpected failures. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) You do not need a framework for either. Topic 9.5 covers the online side.
- To carry this harness online (team advice, see section 3.10): store sampled production traces in the Part 3 record shape and run the reference-free graders (code checks and the 9.2 judge) without a target. Then compare the online pass rate with your offline baseline. Watch for drift and for a judge that was never calibrated. Production monitoring is reactive: "problems reach users before you know about them". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

---

## 7. Limits, alternatives and trade-offs

**Limits of the hand-written harness**

- **Few trials give uncertain numbers.** "2 of 3 passed" and "67%" are the same fact, and the second looks more precise than it is. Always show counts. (Team advice.)
- **You own everything.** Storage, a viewer, concurrency, sandboxes and retries are all code you must write and maintain. (Team advice.)
- **The budget is approximate.** `max_budget_usd` stops the query when a client-side cost estimate reaches the value, and the estimate can pass it. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- **It measures the agent harness and the model together.** A changed score may come from either. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **It rests on 0.x tooling.** The Agent SDK is 0.2.189 and changes often. Pin the version. (Version from the 6.1 brief; pinning is team advice.)

**What a framework adds, and what it costs**

The docs opened for this lesson support these additions. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [inspect](https://inspect.aisi.org.uk/), [inspect options](https://inspect.aisi.org.uk/options.html))

- Dataset management.
- Tracing, logs and a viewer.
- Sandboxed or containerized environments.
- Built-in scorers and reducers.
- Parallelism controls.
- Scale across cloud providers.

The costs are team advice, not from the docs: new concepts to learn, one more dependency, and a possible mismatch with your agent loop. For example, an Inspect custom agent must take and return an `AgentState` that holds only `messages` and `output`. ([inspect custom agents](https://inspect.aisi.org.uk/agent-custom.html)) Your `run_agent` returns something else, so it needs an adapter.

**The frameworks the Anthropic article lists**

| Framework | What the article says it gives you |
|---|---|
| Harbor | Containerized environments, trials at scale across cloud providers, a standard task and grader format. |
| Braintrust | Offline evaluations plus production observability and experiment tracking. Its `autoevals` library has prebuilt scorers. |
| LangSmith | Tracing, offline and online evaluations, dataset management, tight LangChain integration. |
| Langfuse | Self-hosted and open-source, for data residency needs. |
| Arize Phoenix | Open-source tracing, debugging and evaluation. AX is a hosted service that extends it. |

Source: [demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents). The brief did not open these products' own pages and did not assess their maturity. Inspect is described from its own docs. ([inspect](https://inspect.aisi.org.uk/))

**The rule of thumb**

Team advice: write the first harness yourself, to learn the measures. Adopt a framework when you need sandboxes, large scale, team dashboards or benchmarks.

**When not to write your own harness**

- When trials must run in sandboxes or containers and you would have to build that yourself.
- When you need to run a published benchmark that already exists in a framework's format.
- When several people need to browse and compare results.

**When not to adopt a framework**

- When you are still learning what the four measures mean. A framework prints the numbers and hides how they were made.
- When the task set is small and the report in section 5 answers your question.
- When the framework's agent shape does not fit your agent and the adapter would cost more than the harness.

All six points are team advice, not from the docs.

### Sandboxing in Inspect (added 2026-11, deepening)

Unless a sandbox is set, "model tool calls are executed within the main process running the evaluation task". With `Task(..., sandbox="docker")`, Inspect uses a Dockerfile or `compose.yaml` in the task directory. "Each sample gets its own sandbox instance, even if the sandbox is defined at Task level", so samples do not interfere. A custom Compose file replaces Inspect's generated one, so add `network_mode: none` yourself unless the task needs a network. Docker `max_sandboxes` defaults to twice the processors available. ([inspect sandboxing](https://inspect.aisi.org.uk/sandboxing.html), [inspect parallelism](https://inspect.aisi.org.uk/parallelism.html))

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

Copied from the Inspect docs. Source: [inspect sandboxing](https://inspect.aisi.org.uk/sandboxing.html)

Not run by the content team — you will run and verify it in the lab.

Label: learning prototype (a docs sample that we did not test). It is the stronger version of the temp folder in `harness.py`. Docker basics are topic 10.4.

### Other frameworks, from their own pages (added 2026-11, deepening)

These were read from each project's own opening pages. We did not run any of them, and we did not assess their maturity.

| Framework | What its own page says | How you use it |
|---|---|---|
| **promptfoo** | "Open-source tool for evaluating and red-teaming LLM apps"; CLI, library or CI/CD. Concepts: prompts, test cases, providers, assertions/metrics. ([intro](https://www.promptfoo.dev/docs/intro/)) | `npx promptfoo@latest init` creates `promptfooconfig.yaml`; `npx promptfoo@latest eval`; `npx promptfoo@latest view`. Needs Node. ([getting started](https://www.promptfoo.dev/docs/getting-started/)) |
| **DeepEval** | `LLMTestCase` is "a single unit of LLM app interaction" (`input`, `actual_output`, optional `expected_output`). `GEval` is an LLM-judge metric scored 0 to 1 with a `threshold`. It "plugs into Pytest". ([getting started](https://deepeval.com/docs/getting-started)) | `pip install -U deepeval`; `assert_test(test_case, [metric])` inside a test; `deepeval test run test_example.py`. `GEval` needs `OPENAI_API_KEY` or another configured model. |
| **OpenAI Evals** | "A framework for evaluating large language models (LLMs) or systems built using LLMs", with a registry of evals. The README says you can now configure and run Evals in the OpenAI Dashboard. ([GitHub](https://github.com/openai/evals)) | `pip install evals` to run existing evals; `pip install -e .` from a clone to create evals. Python 3.9 minimum. |
| **Ragas** | "A library that helps you move from 'vibe checks' to systematic evaluation loops for your AI applications". LLM-driven metrics and an experiments loop. ([docs](https://docs.ragas.io/en/stable/)) | The page read names no install command, no metrics and no agent-specific scope. We say nothing more. |

Map them onto your harness. In every case the same parts appear: test cases (your `TASKS`), a thing under test (your `run_agent`), and checks (your `grade`). What differs is the shape. promptfoo is configured in a YAML file and fits comparing prompts or providers in CI. DeepEval is written as pytest tests and fits teams already using pytest. Inspect has a Dataset, Solver and Scorer, plus sandboxes and epochs, and fits agent evaluation. Ragas is only described generally. These fit-judgements are our reading of the pages, not rankings from a source.

**What a framework adds, in the terms of this lesson.** From Inspect: epochs and built-in reducers (section 3.11), adaptive concurrency, an error policy, resume with `eval-retry`, a log format and viewer, per-sample sandboxes. From the article's list: shared dashboards, dataset management, production tracing (Braintrust, LangSmith, Langfuse, Phoenix). What no framework gives you: a correct grader, a good task set, or an answer to "is this change real?". You still read the transcripts. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents); the last sentence is team advice.)

**When not to run repeated trials at all**

- When you have not yet read a single transcript or checked a single grade by hand. A broken grader repeated 100 times is still broken; a 0% pass rate across many trials usually signals exactly that. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Run one trial, check it by eye, then scale up. (The order is team advice.)

---

## 8. Common mistakes

**1. Running each task once**

- *How to spot it:* `TRIALS = 1`, or the report shows one trial per task. Two runs of the harness disagree.
- *How to fix it:* run several trials per task. Outputs vary between runs. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**2. One failed trial crashes the whole harness**

- *How to spot it:* the run ends with an unhandled error such as `Reached maximum number of turns`, and there is no report.
- *How to fix it:* wrap each run in `try` / `except` and record the failure as a failed trial with a label. A single-shot `query()` yields the error result and then raises. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**3. Grading `result` without checking `subtype`**

- *How to spot it:* the grader receives `None`, or a trial that hit a limit is graded as if it had answered.
- *How to fix it:* check `subtype` first. Only `success` has `result`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**4. Leaving failed runs out of the totals**

- *How to spot it:* the number of trials in the report is smaller than tasks times trials, and accuracy looks high.
- *How to fix it:* a trial that errored is a failed trial. Keep it in the count and show the `subtype` breakdown. (Team advice.)

**5. Counting an unknown cost as zero**

- *How to spot it:* the total cost is suspiciously low, or the code has `cost or 0` in the report.
- *How to fix it:* `total_cost_usd` can be `None`. Treat `None` as unknown, sum only the known values and print how many were unknown. ([python reference](https://code.claude.com/docs/en/agent-sdk/python); the treatment is team advice.)

**6. Sharing one working folder between trials**

- *How to spot it:* later trials pass more often than early ones, or several trials fail together for the same odd reason.
- *How to fix it:* start every trial from a clean environment. Shared state causes correlated failures and can inflate scores. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**7. Blaming the agent for a 0% pass rate**

- *How to spot it:* every trial of a task fails, including ones where the printed answer looks right to you.
- *How to fix it:* check the task and the grader first. A 0% pass rate across many trials usually signals a broken task or grader. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**8. No limits on a harness that runs many trials**

- *How to spot it:* the options have neither `max_turns` nor `max_budget_usd`, and there is no total-budget check. Both options default to `None`.
- *How to fix it:* set both per trial, cap the number of trials, and check the total spend between trials. ([python reference](https://code.claude.com/docs/en/agent-sdk/python); the run-level caps are team advice.)

**9. Mixing up pass@k and pass^k**

- *How to spot it:* a report says "the agent passes" because one trial of three passed, for a customer-facing agent.
- *How to fix it:* pass@k is "at least one of k". pass^k is "all k". Use pass^k when consistency is essential. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**10. Reporting rates without counts, or only the mean latency**

- *How to spot it:* the report says "83%" with no trial count, or one latency number.
- *How to fix it:* print counts beside every rate, and print the median and p95. (Team advice.)

**11. Evaluating a different agent from the one you ship**

- *How to spot it:* the options in `run_agent` (model, tools, limits, prompt) differ from the production agent's.
- *How to fix it:* the evaluated agent should function roughly the same as the production agent. Import the same options. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**12. Mixing the agent's code into the harness**

- *How to spot it:* `ClaudeAgentOptions` or `query` appears inside the loop or the report code.
- *How to fix it:* keep one function, `run_agent(task, workdir)`, as the only place that knows about the agent. Then the harness or the agent can be replaced alone. (Team advice.)

**13. Mixing infrastructure failures into accuracy (added 2026-11, deepening)**

- *How to spot it:* accuracy drops on a busy afternoon with no code change, and the failing trials are `no_result` or carry 429 or 529 text.
- *How to fix it:* label each trial (section 3.9), report accuracy over non-infra trials, show the infra-error count, and rerun only the infra errors. ([api errors](https://platform.claude.com/docs/en/api/errors); the labels are team advice.)

**14. Retrying plain failures until they pass (added 2026-11, deepening)**

- *How to spot it:* the code reruns any trial where `passed` is false. Accuracy creeps up.
- *How to fix it:* rerun only `infra_error` trials. A `fail` is a result. (Team advice.)

**15. Retrying a spend-cap 429 (added 2026-11, deepening)**

- *How to spot it:* every trial fails with 429 and the run loops on retries with no `retry-after` header.
- *How to fix it:* a tier spend-cap 429 "keeps failing until access resumes". Check the error code and abort the run. ([api errors](https://platform.claude.com/docs/en/api/errors))

**16. Concurrency without isolation, or too much of it (added 2026-11, deepening)**

- *How to spot it:* trials fail together, or 429s appear as soon as you raise the semaphore.
- *How to fix it:* one folder and one state per trial; lower `N`. Shared resource limits make trials "not independent". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**17. Trusting the final message instead of the outcome (added 2026-11, deepening)**

- *How to spot it:* a task that creates a file or row passes, but the file or row is missing.
- *How to fix it:* grade the final state. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Run the state check before the temp folder is deleted.

**18. Declaring a winner from a small difference (added 2026-11, deepening)**

- *How to spot it:* "B is 5 points better" from 20 tasks and 3 trials, with no band.
- *How to fix it:* compare per task, report the mean difference and its standard error, and say "inconclusive" when it is within the band (Part 8). Read the error-bars paper first. ([arXiv abstract](https://arxiv.org/abs/2411.00640))

**19. Running Inspect on the full dataset by accident (added 2026-11, deepening)**

- *How to spot it:* a large bill after one `inspect eval`.
- *How to fix it:* add `--limit 10`. Every sample is a billed call. ([inspect options](https://inspect.aisi.org.uk/options.html))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Follow one trial through `harness.py`, from the moment the loop picks a task to the moment a record is appended. Name each step, say where the latency number and the cost number come from, and say what the record looks like in each of these three cases: the agent answers, the agent hits `max_turns`, the network connection fails.
2. Your agent passes 4 of 6 trials: task A passes 3 of 3, task B passes 1 of 3. State the accuracy and the reliability the report would print. Then explain the difference between pass@k and pass^k using task B, and say which one you would show the owner of a customer-facing agent, and why.
3. A colleague says "we should have just used a framework from day one". Using the side-by-side table, name three things Inspect would have given you that `harness.py` lacks, and two costs of adopting it. Then state the rule of thumb for when to switch, and one situation where you would keep your own harness.

Added 2026-11, deepening:

4. Your run of 60 trials ends with 9 trials labelled `no_result` and 12 labelled `error_max_turns`. Explain what each label means, which ones you would rerun and which you would not, and how you would report accuracy. Then say why a spend-cap 429 must abort the run.
5. Explain, using one task that creates a file, why `check_state` is better than reading the agent's final message. Then describe the order in which you would run a state check, a code grader and a model judge, and why.
6. You have run A and B on the same 20 tasks. Say how you would compare them (which unit, which difference, which standard error), what "inconclusive" means here, and why this is a different question from "which run has the higher accuracy". Then explain what Inspect's `pass_k_3` reducer reports for a sample with 3 epochs and 2 correct.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Demystifying evals for AI agents (Anthropic Engineering) — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python (the brief read only the first part of this page)
- How the agent loop works — https://code.claude.com/docs/en/agent-sdk/agent-loop (carried from the 6.1 brief, not reopened for this topic)
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart (carried from the 6.1 brief)
- Inspect home page — https://inspect.aisi.org.uk/
- Inspect options reference — https://inspect.aisi.org.uk/options.html
- Inspect custom agents — https://inspect.aisi.org.uk/agent-custom.html
- `inspect-ai` on PyPI — https://pypi.org/project/inspect-ai/
- `claude-agent-sdk` on PyPI — https://pypi.org/project/claude-agent-sdk/ (version carried from the 6.1 brief)

Added 2026-11, deepening:

- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Python asyncio synchronization primitives — https://docs.python.org/3/library/asyncio-sync.html
- Python asyncio coroutines and tasks (`gather`) — https://docs.python.org/3/library/asyncio-task.html
- Inspect handling errors — https://inspect.aisi.org.uk/handling-errors.html
- Inspect model concurrency — https://inspect.aisi.org.uk/models-concurrency.html
- Inspect parallelism — https://inspect.aisi.org.uk/parallelism.html
- Inspect reducing epochs (metrics) — https://inspect.aisi.org.uk/metrics.html
- Inspect scorer reference — https://inspect.aisi.org.uk/reference/inspect_ai.scorer.html
- Inspect eval logs — https://inspect.aisi.org.uk/eval-logs.html
- Inspect sandboxing — https://inspect.aisi.org.uk/sandboxing.html
- Inspect model providers — https://inspect.aisi.org.uk/providers.html
- Adding Error Bars to Evals (abstract only) — https://arxiv.org/abs/2411.00640
- promptfoo — https://www.promptfoo.dev/docs/intro/ and https://www.promptfoo.dev/docs/getting-started/
- DeepEval getting started — https://deepeval.com/docs/getting-started
- OpenAI Evals (GitHub) — https://github.com/openai/evals
- Ragas — https://docs.ragas.io/en/stable/

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- The Python standard-library pieces used by the harness (`tempfile.TemporaryDirectory`, `time.perf_counter`, `pathlib.Path.write_text`, `statistics.median`, `math.ceil`) have no source in the brief. They come from the content team's own Python knowledge.
- (Resolved, added 2026-11) The value `cwd` takes: `str | Path | None` per the Python reference (see `resources.md`, fact 49).
- What `duration_ms` and `duration_api_ms` include, and how they differ from the harness's own clock.
- A general formula for pass@k and pass^k. The article gives only the (0.75)^3 example.
- (Resolved, added 2026-11) The reducers and the Anthropic provider prefix are now in sections 3.11 and 5 (Part 5 warnings). Still not seen: the exact `pass_at` formula and the `pass_k` signature, and what `hf_dataset` does beyond supplying the dataset.
- Added 2026-11: whether the Agent SDK's CLI subprocess retries 429 or 529 itself; the formulas in the error-bars paper (abstract only); a latency field in Inspect logs; the import location of `Epochs`; the combined Inspect command in Part 10 (flags verified singly); promptfoo assertion types and its Anthropic provider config; Ragas install and metrics; whether OpenAI Evals recommends the hosted option over the repo; the meaning of `ResultMessage.api_error_status`; Wilson or bootstrap interval sources. The two-standard-error rule and the paired-difference formulas in Part 8 are standard textbook methods written by the content team, not read from a source.
- No code in Parts 6 to 10 has been run, nor the section 3.9 helper `is_spend_cap`.
- A current full Claude model ID. Only the alias `sonnet` appears in the pages opened.
- The price of a trial. No price was confirmed.
- The grader and task-set names used in 9.1. They were not checked, so `TASKS` and `grade` are this lesson's own names. The 9.2 names were read from the 9.2 lesson: `code_grader(reply)` and `judge_grader(reply)`, one argument each, returning strings. Part 9 adapts them.
- How the Agent SDK passes the spend-cap error body to a harness, and the `is_spend_cap` helper (not run). The code value and its location (`error.details.error_code`) are from the errors page.
- (Resolved, added 2026-11) The `coroutine object` and `asyncio.gather` behaviour in Part 6 now has a source: the asyncio tasks page. Still not read: `asyncio.TaskGroup`, and `asyncio.create_task` / `.cancel()` details beyond the team advice in Part 6.
- (Added 2026-11) How online evaluation is sampled and scored: no opened source describes it, so section 3.10's mechanism is team advice.
- (Added 2026-11) What `--max-connections` does when set alone, given the two Inspect pages that disagree on the default (Part 5 note).
- Braintrust, LangSmith, Langfuse, Harbor and Phoenix are described only from the Anthropic article. Their own pages were not opened.
- The facts about result subtypes, the raise after an error result, and the Agent SDK version were carried from the 6.1 brief, not reopened for this topic.
