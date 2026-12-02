Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.2 Solutions

Label: **learning prototype**. These are reference designs written to show the method. Nobody has built or measured them. Every number is an assumption. Compare your decisions with these, not your wording.

---

## Part 1 — Exercise: the enterprise knowledge agent

### Clarify (assumed answers)

| Question | Assumed answer | Why it matters |
|---|---|---|
| Who asks? | 5,000 employees. | Sets load. |
| What is one finished task? | A cited answer to a question, or "I could not find this". | Defines success and the evaluation target. |
| What may it do without a person? | Answer read-only questions. It never edits documents or takes actions. | Keeps the agent read-only, which limits risk. |
| What is sensitive? | HR and finance documents. Access depends on department. | Drives the isolation design. |
| How are questions distributed? | Most are simple lookups ("what is the leave policy?"). A few need comparing several documents. | Decides workflow versus agent. |
| Latency? | An answer within a few seconds is expected for lookups. | Cost and latency are first-class constraints. |

Decision: lookups are well-defined, so a workflow fits. Cross-document comparison is open-ended, so an agent may fit.

### Estimate (all inputs assumed)

| Item | Working | Result |
|---|---|---|
| Questions per day | 5,000 employees, 1 question per person per day | 5,000 per day |
| Average load | 5,000 / 8 hours | about 600 per hour, 10 per minute |
| Peak | 3 times average | 30 per minute, 0.5 QPS |
| Plain chat baseline | assumed | 3,000 tokens |
| Single agent on all | 4x | 12,000 per question, 60 million per day |
| Multi-agent on all | 15x | 45,000 per question, 225 million per day |
| Design: 90% lookups at 3,000, 10% agent at 12,000 | 0.9 x 3,000 + 0.1 x 12,000 = 2,700 + 1,200 | 3,900 per question, 19.5 million per day |

The 4x and 15x multipliers are one vendor's historical measurements on one task type with older models. Part 1 stays in tokens. The dollar version, using the prices in lesson 4.5 read on 2026-11-27, is in Part 3 (2A): about $240, $900 and $78 a day.

The estimate argues for the routed design: it is about 3x cheaper than agent-for-everything (60 / 19.5), and about 11.5x cheaper than multi-agent-for-everything (225 / 19.5). Say these ratios are consequences of the assumptions, not measurements.

### Architecture

```mermaid
flowchart TD
    Q["Question"] --> SAFE["Safety and PII layer<br/>user identity attached"]
    SAFE --> R{"Router: classify"}
    R -->|lookup| W["Workflow: retrieve with<br/>department filter, then<br/>one call to answer with citations"]
    R -->|comparison| A["Single agent with search and read tools<br/>stop after at most 8 iterations"]
    W --> G["Post-LLM guardrails:<br/>citation present, no restricted text"]
    A --> G
    G --> ANS["Answer with sources"]
    O["Observability: traces"] -.watches.- R
    O -.watches.- W
    O -.watches.- A
    O -.watches.- G
```

Patterns named: routing (router), prompt chaining (retrieve then answer), and a single agent for open-ended comparisons. The agent's stopping condition (8 iterations) is the content team's example value. Choose your own.

### Box defence table

| Box | Purpose | Simplest replacement | Why it fails or is accepted |
|---|---|---|---|
| Safety and PII layer | Attach identity, strip personal data from logs | None | HR and finance data is sensitive. Keep. |
| Router | Send cheap path to simple questions | Send all to one agent | Every lookup would pay the agent cost (estimate: 3x more tokens). Accepted risk: a wrong classification sends a hard question down the cheap path. |
| Lookup workflow | Retrieve, then answer with citations | One model call with no retrieval | The model would answer from memory and could state false things. Fails the cited-answer requirement. |
| Comparison agent | Handle questions that need several documents | Route to a person or a "try rephrasing" reply | Real option. Compare both on the evaluation set. Keep the agent if the set shows it answers correctly. |
| Guardrails | Check citations exist and no restricted content | None | Last line of defence before the user. Keep. |
| Observability | See routes, errors, cost | None | Required to detect failures. Keep. |

Evidence column: for each row, add your own Project or 15.4 record, for example "in Project 2 I capped the agent at N iterations and the run was cheaper". Without your own evidence, an answer is still correct as design but weaker as a defence.

**Removed default boxes:** response streaming (answers are short and shown at once, so it is not needed). Kept: input layer, safety, orchestrator, retrieval, model, guardrails, observability.

### Deep dive 1: context management

Technique: just-in-time retrieval. Keep lightweight references (document IDs and titles) in context and load a document only when needed. Clear old tool results as a low-risk form of compaction. Why: context rot means recall declines as the context grows, so a smaller context is more reliable. A knowledge base is far larger than any window, so loading everything is not possible anyway. A hybrid with some retrieval done up front is often best, so the workflow retrieves top results first and the agent can load more.

### Deep dive 2: state and recovery

Agents are stateful and errors compound. Save a checkpoint after each tool result in the agent branch, so that a run which fails at step 5 resumes from step 5. Combine retry logic with letting the model adapt: if a search tool returns nothing, the model may rephrase. Keep a hard stop of 8 iterations.

### Multi-agent decision

Not used. A knowledge question is mostly a lookup, and even a comparison is a task with shared context across the documents it compares. Multi-agent is a poor fit for tasks that need shared context across all agents, and for low-value tasks given the token cost (about 15x). Evidence that would change the decision: an evaluation set showing that the comparison questions are broad, have independent directions and are high value, and that a single agent fails them.

### Failure modes and detection (starter ideas, replace with your own)

| Failure | Detection |
|---|---|
| Hallucination | Faithfulness metric on a sample of answers; answers with no citation blocked by the guardrail and counted. |
| Prompt injection | A document with a planted instruction as a test case; guardrail hits and unexpected tool calls in traces. |
| Provider outage | Error rate in traces; checkpointed runs that resumed. |
| Embedding drift | Falling context-recall on the evaluation set after new documents are added. |
| Multi-tenant isolation | A test user from one department who asks about another department's document, and must get nothing. Enforce the filter in the retrieval layer, not only in the prompt. |

### Evaluation plan

Start with about 20 real questions with known correct answers. Use an LLM judge with a rubric (accuracy, citation accuracy, completeness). Judge the end state: is the answer correct and cited? Do not require a fixed tool order. Keep human review, because in Anthropic's work human testing caught a source bias that automated evaluation missed. Offline set plus online metrics (faithfulness, context recall, answer relevance).

### Security, cost, evolution

- Security: identity attached before retrieval; department filter enforced in code; read-only agent; sandboxed test runs with guardrails; log prompt hashes and model versions, not raw text.
- Cost: the 19.5 million tokens per day estimate; routing is the main lever; the routing saving claim from the community article is unverified, so measure it.
- Evolution: A/B prompt tests, evaluation gates before release, gradual model migration. Move the comparison branch to orchestrator-workers only if evaluation shows broad, independent, high-value questions that one agent fails.

### Self-score

Clarified 1, estimated 1, simplest design first 1, failure modes named 1, evaluation stated 1, security stated 1, cost stated 1. Seven out of seven.

### What the "what if" test answers look like

- *Step 7 of 10 fails:* resume from the saved checkpoint, do not restart.
- *Agent loops:* the 8-iteration stop ends it and the run reports that the cap was hit.
- *Departments must stay apart:* the retrieval filter uses the caller's identity, and a test checks it.
- *First 20 questions pass 60%:* look at the failures by type before changing the architecture. If failures are wrong routes, fix the router. If the failures are retrieval misses, fix retrieval. Do not add agents first.

---

## Part 2 — Debug task answers

### Fault 1 (symptom 1): no effort scaling

- **The fault:** the lead always creates exactly three subagents, whatever the input is. A one-line ticket gets the same effort as a multi-service feature.
- **Matches:** common mistake 7, No effort scaling. Anthropic's early failure was 50 subagents spawned for simple queries.
- **Why it causes the symptom:** every simple ticket pays multi-agent tokens (about 15x), which the candidate's own estimate showed. Low-value routine work is a poor fit for multi-agent.
- **Fix:** add scaling rules and a router in front. Start from the simplest design:

```mermaid
flowchart TD
    IN["Ticket or failing test"] --> R{"Router: size and kind"}
    R -->|simple| W["Single workflow:<br/>one call proposes test cases"]
    R -->|medium| A["Single agent<br/>stop after 12 iterations"]
    R -->|complex, many independent areas| L["Lead agent plus 2 to 4 subagents<br/>stop after 12 iterations"]
    W --> G["Guardrails"]
    A --> G
    L --> G
    G --> H["Person approves"]
```

Rules written into the lead's prompt: simple items, no subagents; a direct comparison, 2 to 4 subagents; only a complex, broad item may use more. (The lesson's rules: 1 agent with 3 to 10 tool calls for simple fact-finding; 2 to 4 subagents with 10 to 15 calls each for direct comparison; more than 10 for complex research. Choose values that fit your task.) Test on the 100 simple tickets again.

### Fault 2 (symptom 2): vague delegation

- **The fault:** subagents are named "research", "helper" and "helper 2" and have no objective, output format, tool guidance or task boundaries.
- **Matches:** common mistake 6, Vague delegation to subagents.
- **Why it causes the symptom:** with no boundaries, two subagents do the same work, and a third drifts off topic. Anthropic saw duplicated work for the same reason.
- **Fix:** give each subagent four things. Example for three subagents on a feature ticket:

| Subagent | Objective | Output format | Tool guidance | Boundaries |
|---|---|---|---|---|
| Happy-path cases | Propose test cases for normal use of the feature | A list of up to 10 cases: title, steps, expected result | Read the ticket and the spec only | Do not cover errors or limits |
| Error and limit cases | Propose cases for bad input and boundary values | Same list format | Same tools | Do not repeat normal use cases |
| Existing-test check | Find existing tests that already cover the feature | A list of test names with one line each | Search the test index | Do not propose new cases |

Also check whether the task needs subagents at all, using the simplest-replacement question.

### Fault 3 (symptom 3): restart on failure

- **The fault:** a failed run starts again from the beginning.
- **Matches:** common mistake 11, Restart on failure.
- **Why it causes the symptom:** agents are stateful and errors compound, so restarting throws away completed work and repeats its cost.
- **Fix:** save a checkpoint after each finished item and record which items are done. On failure, resume from the first unfinished item. Combine retry logic (retry the failed item a limited number of times) with letting the model adapt. Add the same rule to the nightly batch design: "item 70 fails, items 1 to 69 are not rerun".

### Fault 4 (symptom 4, added 2026-11): retrying a spend-cap 429

- **The fault:** "any 429 means wait and retry forever". Two things are wrong. It treats every 429 as one kind. And it has no limit on attempts, so it has no retry budget and no point where it stops and tells a person.
- **Matches:** common mistake 16, Retrying a spend-cap 429, and the retry-storm point in mistake 25 (no cap on attempts).
- **Why it causes the symptom:** the symptom's clues are no `retry-after` header and a date late in the month. A spend-cap 429 has `error.details.error_code` of `enforced_spend_limit_reached` and no `retry-after` header, and retries fail until 00:00 UTC on the first day of next month. Waiting 60 seconds cannot fix it, so the job sat there all night and the team learned nothing until a person asked. (Source for the 429 variants: the rate-limits page, as in lesson 4.5. Which monthly cap applied is not stated in the symptom; do not guess a tier.)
- **Fix:** read the error code and branch, and bound the retries.

| Response | Action |
|---|---|
| 429, `enforced_spend_limit_reached` | Stop calling. Alert a person. Mark the remaining items "not done" so the checkpoint resumes them later. Optionally hand the items to a person. |
| 429, `ramp_limit_exceeded` | Slow the ramp (raise traffic by at most one step per minute). |
| 429 with `retry-after` | Wait that long, within the retry budget. |
| 529 or 500 | Retry within the budget (at most three attempts, retry ratio under 10 percent), then queue or use a smaller model. |

Also add an alert on "no item finished in N minutes", which would have caught this in minutes and not hours. (The alert is the content team's advice.) A weak answer only changes 60 seconds to a longer wait.

### Fault 5 (symptom 5, added 2026-11, second pass): a cache that can never hit

- **The fault:** the system prompt starts with `Run started at <current time>, run id <id>.` and the stable text comes after it. Caching works on a prefix, and the order is `tools`, then `system`, then `messages`. A change at one level invalidates that level and everything after it. A first line that differs on every call means the prefix differs on every call.
- **Matches:** common mistake 17, Caching that never hits (the lesson's design consequence: keep tools and the system prompt stable and put anything that changes per request at the end).
- **Why it causes the symptom:** the 6,000-token guidelines are above the minimum cacheable size (512 tokens on Sonnet 5.5), so every call writes a fresh cache entry and never reads one. That is the large `cache_creation_input_tokens` and the zero `cache_read_input_tokens`. A 5-minute write costs 1.25 times the base input price, so input cost goes up. Nothing errors, because a miss is not an error. Do not blame the minimum size: it is cleared here.
- **Fix:** put the stable parts first and the changing parts last.

```text
tools (fixed)
system: test-writing guidelines (fixed, 6,000 tokens)   <- breakpoint after this
messages: Run started at <time>, run id <id>. Then the ticket text.
```

The run time and run id belong at the end of the messages, or in your logs and trace attributes and not in the prompt at all. Then check on the second call that `cache_read_input_tokens` is above 0. Also check that nothing earlier changes between calls, for example a tool definition. (Source: prompt caching and pricing pages, as in lesson 4.6.) A weak answer says "caching is flaky" or raises the model size.

### Fault 6 (symptom 6, added 2026-11, second pass): telemetry that fails silently

- **The fault:** the exporter is `console`, traces need the beta flag `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, and there is no collector endpoint. The claim "traces will show every tool call and every wait for a person" holds only after those are set.
- **Matches:** common mistake 26, Silent telemetry failure.
- **Why it causes the symptom:** the lesson says to use `otlp` and not `console` through the SDK, and that traces are beta and need the flag. Export errors fail silently unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1`. So no spans reach the backend and no error is shown, and "no traces" was read as "no activity".
- **Fix:** set these settings, then confirm one trace arrives before you rely on it.

```text
CLAUDE_CODE_ENABLE_TELEMETRY=1
CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1
OTEL_TRACES_EXPORTER=otlp
OTEL_METRICS_EXPORTER=otlp
OTEL_LOGS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=<collector>
CLAUDE_CODE_OTEL_DIAG_STDERR=1
```

For short tasks, lower the export intervals (defaults are 60 s for metrics and 5 s for traces and logs), so a task that ends first still exports. Keep prompt and tool-content logging off unless you have a retention and access policy. Add an alert on "no spans received for N minutes" (the content team's advice, and the threshold is your own guess), so silence is itself a signal. Spans and settings are beta and may change. A weak answer switches to a different tracing product and keeps the same silent failure mode.

### Not faults (checked)

Some parts only look suspicious. The agent has a stopping condition (12 iterations). Evaluation judges the end state. The candidate clarified, estimated and named all five failure modes with detection. A person approves everything. A reader who "fixes" these has misread the design.

### Why these six

Each symptom points at one box, and each fix is the smallest change that removes the cause. A weak answer adds more agents or a bigger model. A strong answer removes cost (routing), adds boundaries (delegation), adds state (checkpoints), reads the error before it decides to retry, orders the prompt for the cache, and checks that telemetry really arrives.

---

## Part 3 (added 2026-11, deepening) — Exercise Part 2: reference answers

Label: **learning prototype**. Not run by the content team. The expected outputs are hand arithmetic.

### 2A. Operations addendum (reference)

**Money table.** Prices as in lesson 4.5 (Sonnet 5.5 at $2 and $10 per MTok, read 2026-11-27). Assumed input and output split of 75 and 25 percent, and the token counts from Part 1.

| Path | Tokens per question | In / out | Cost per question | Questions per day | Per day |
|---|---|---|---|---|---|
| Agent for all | 12,000 | 9,000 / 3,000 | $0.018 + $0.030 = $0.048 | 5,000 | $240 |
| Multi-agent for all | 45,000 | 33,750 / 11,250 | $0.0675 + $0.1125 = $0.18 | 5,000 | $900 |
| Routed: lookups | 3,000 | 2,250 / 750 | $0.0045 + $0.0075 = $0.012 | 4,500 | $54 |
| Routed: comparisons | 12,000 | 9,000 / 3,000 | $0.048 | 500 | $24 |
| Routed total | | | | | $78 |

The ratios (240 / 78 is about 3.1, and 900 / 78 is about 11.5) match the token ratios in Part 1, because the same split is used everywhere. Say so. It is arithmetic from assumptions, not a forecast. Lookups could move to Haiku 5.5 only after testing on your evaluation set.

**Limits check.** Peak is 30 questions a minute: 27 lookups and 3 comparisons (the 90 and 10 percent split). Assume 2 model calls per lookup and 8 per comparison. RPM = 27 x 2 + 3 x 8 = 78. Uncached ITPM = 27 x 2,250 + 3 x 9,000 = 60,750 + 27,000 = 87,750. OTPM = 27 x 750 + 3 x 3,000 = 20,250 + 9,000 = 29,250. Against Start tier Sonnet 5.5 limits (4,000 RPM, 2,000,000 ITPM, 400,000 OTPM) the fractions are 1.95, 4.4 and 7.3 percent, so OTPM is the binding one but all are far away. Say that a burst can still trip a limit because of the token bucket, and that the call counts are assumed.

**Cost levers.**

- Caching: yes, for the system prompt and tool definitions at the front, which are stable. The retrieved chunks and the question go at the end. Check that the prefix is at least 512 tokens on Sonnet 5.5 and read the usage fields.
- Batch: only for the offline evaluation set and nightly re-indexing jobs, not for live questions. Not for anything that needs ZDR.
- Tiering: the router is tiering. Test Haiku on lookups.
- Budgets: `max_tokens`, `max_turns` of 8 on the agent branch, and a per-tenant daily token budget kept in our own store (the content team's suggestion, not a product feature), which downgrades and then refuses.

**Runtime.** The lookup branch is stateless. The agent branch keeps a checkpoint after each tool result in a session store, so a restart resumes. Queue: not drawn at 0.5 QPS. The trigger to add it is sustained 429 or 529 errors, or batch work that must wait for limits. Stage limits: turn cap of 8, and our own wall-clock timer per question (for example the time the user would wait), because the SDK has no built-in deadline.

**Human in the loop.** The agent is read-only, so no per-call approval is needed. A person is involved in feedback and in handoff when the agent says "I could not find this". If we ever add a write tool, add `can_use_tool` and a `defer` policy for people who answer slowly.

**Boundaries.** Who calls: employees authenticated at a gateway, identity passed on to retrieval. What it reaches: an internal search index and the model API through a proxy with an egress allowlist. What it never holds: API keys, which stay in the proxy.

**Reliability.**

| Failure | Mode |
|---|---|
| Our own 429 | Wait for `retry-after`, within the budget. |
| Spend-cap 429 | Stop, show "service paused", alert. |
| 529 | Retry within the budget (3 attempts, ratio under 10 percent), then a retrieval-only answer with citations. |
| Refusal | Retry once on another model after testing it on the evaluation set, or hand off. Server-side `fallbacks` helps only here and is not outage failover. |

**Governance.** Prompt caching and the memory tool are eligible for ZDR and HIPAA, Batch is not. Question to ask: "How long may we retain questions and answers, and are HR documents under a stricter rule?" Do not send HR content through Batch before that is answered.

**What I could not rely on.** A latency budget with numbers (no page gives time to first token figures; I would measure). A cross-provider failover recipe (not documented; I would test any second model on my evaluation set). Online evaluation sampling rates (a guess I would tune).

### 2B. `ops_kit.py`

```python
"""ops_kit.py - learning prototype, offline, standard library only."""
from pathlib import Path
from urllib.parse import unquote

# per MTok: (input, output, cache_read_multiplier)  read 2026-11-27; re-check
PRICES = {
    "sonnet-5.5": (2.00, 10.00, 0.05),
    "opus-5.5": (4.00, 20.00, 0.05),
    "haiku-5.5": (0.10, 0.50, 0.10),   # prompts up to 100,000 tokens
}


def run_cost(model, input_tokens, output_tokens, cache_read_tokens=0):
    p_in, p_out, read_mult = PRICES[model]
    total = input_tokens * p_in + cache_read_tokens * p_in * read_mult + output_tokens * p_out
    return total / 1e6


class TokenBudget:
    def __init__(self, daily_limit, warn_at=0.80):
        self.daily_limit = daily_limit
        self.warn_at = warn_at
        self.used = {}

    def charge(self, tenant, tokens):
        total = self.used.get(tenant, 0) + tokens
        if total > self.daily_limit:
            return "refuse"                      # refused tokens are not added
        self.used[tenant] = total
        if total >= self.warn_at * self.daily_limit:
            return "downgrade"
        return "ok"


def classify_error(status, headers, body):
    code = (body.get("error", {}).get("details") or {}).get("error_code")
    if status == 429:
        if code == "enforced_spend_limit_reached":
            return "stop_and_alert"
        if code == "ramp_limit_exceeded":
            return "slow_down"
        if "retry-after" in headers:
            return f"wait:{headers['retry-after']}"
        return "retry_budget"
    if status in (500, 504, 529):
        return "retry_budget"
    return "fail"


class Retryable(Exception):
    pass


class RetryBudget:
    def __init__(self, ratio=0.10, max_attempts=3):
        self.ratio = ratio
        self.max_attempts = max_attempts
        self.requests = 0
        self.retries = 0

    def call(self, fn):
        self.requests += 1
        attempt = 1
        while True:
            try:
                return fn()
            except Retryable:
                if attempt >= self.max_attempts or self.retries / self.requests >= self.ratio:
                    raise
                self.retries += 1
                attempt += 1


class NeedsReview(Exception):
    pass


class StepStore:
    def __init__(self):
        self.records = {}      # in production: a table with a unique key

    def run_once(self, run_id, step, action, *args):
        key = f"{run_id}:{step}"
        record = self.records.get(key)
        if record and record["state"] == "done":
            return record["result"]
        if record and record["state"] == "pending":
            raise NeedsReview(key)               # unknown whether the action happened
        self.records[key] = {"state": "pending"}  # write BEFORE acting
        result = action(*args)
        self.records[key] = {"state": "done", "result": result}
        return result


def safe_path(root, requested):
    root = Path(root).resolve()
    decoded = unquote(requested)                 # decode once, then check
    if not (decoded == "/memories" or decoded.startswith("/memories/")):
        raise ValueError(f"not under /memories: {requested}")
    full = (root / decoded.removeprefix("/memories").lstrip("/")).resolve()
    full.relative_to(root)                       # ValueError if it escapes
    return full
```

Reasoning for the decisions:

- `run_cost` adds the three parts in tokens and divides once, which keeps the arithmetic easy to check by hand. Cache-write cost is left out and the docstring in your answer should say so.
- `TokenBudget` checks the limit before it adds, so a refused request does not eat budget. The circuit breaker is your own code because no product feature does it.
- `classify_error` reads the error code before it looks at the header. A 400 returns `fail` because it is not retryable, but note that a spend limit you set yourself also returns 400, so log the message.
- `RetryBudget` puts the budget check after the attempt cap. Both must hold to retry. Counting the current request in `requests` is what gives about 1.1 times worst-case load.
- `StepStore` refuses to act on a `pending` record. That is the honest answer to "unknown": hand it to a person or check the outside system. It still cannot make a non-idempotent downstream safe by itself.
- `safe_path` rejects `/memoriesX/...` by checking for a whole segment, decodes once so that `%252e%252e` becomes the plain folder name `%2e%2e` inside the root, and uses `resolve()` and `relative_to()` as the lesson advises.

### `test_ops_kit.py`

```python
import math
import tempfile
from pathlib import Path

from ops_kit import (NeedsReview, Retryable, RetryBudget, StepStore, TokenBudget,
                     classify_error, run_cost, safe_path)

# money
assert math.isclose(run_cost("sonnet-5.5", 50_000, 5_000), 0.15)
assert math.isclose(run_cost("opus-5.5", 10_000, 1_000), 0.06)
assert math.isclose(run_cost("haiku-5.5", 100_000, 10_000), 0.015)
assert math.isclose(run_cost("haiku-5.5", 0, 0, 100_000), 0.001)

# budget
b = TokenBudget(1000)
assert [b.charge("a", n) for n in (700, 150, 200, 150, 1)] == [
    "ok", "downgrade", "refuse", "downgrade", "refuse"]
assert b.charge("b", 10) == "ok"

# error classes
spend = {"error": {"details": {"error_code": "enforced_spend_limit_reached"}}}
assert classify_error(429, {}, spend) == "stop_and_alert"
assert classify_error(429, {"retry-after": "30"}, {"error": {}}) == "wait:30"
assert classify_error(529, {}, {}) == "retry_budget"
assert classify_error(401, {}, {}) == "fail"

# retry budget
calls = []
def always_fails():
    calls.append(1)
    raise Retryable()
rb = RetryBudget()
for _ in range(100):
    try:
        rb.call(always_fails)
        raise AssertionError("should have raised")
    except Retryable:
        pass
assert len(calls) == 110

ok_calls = []
rb2 = RetryBudget()
for _ in range(100):
    rb2.call(lambda: ok_calls.append(1))
assert len(ok_calls) == 100

# idempotent steps
s = StepStore()
log = []
s.run_once("r", 1, log.append, "x")
assert s.run_once("r", 1, log.append, "x") is None and log == ["x"]

def act_then_crash():
    log2.append("did it")
    raise RuntimeError("crash")
log2 = []
try:
    s.run_once("r", 2, act_then_crash)
except RuntimeError:
    pass
try:
    s.run_once("r", 2, act_then_crash)
    raise AssertionError("should need review")
except NeedsReview:
    pass
assert log2 == ["did it"]

# paths
root = Path(tempfile.mkdtemp()).resolve()
assert safe_path(root, "/memories/a/b.md") == root / "a" / "b.md"
for bad in ("/memories/../x", "/memories/%2e%2e/x", "/etc/passwd"):
    try:
        safe_path(root, bad)
        raise AssertionError(f"should reject {bad}")
    except ValueError:
        pass
assert safe_path(root, "/memories/%252e%252e/x") == root / "%2e%2e" / "x"

print("all checks passed")
```

Run: `python3 test_ops_kit.py`. Expected output: `all checks passed`.

Notes on traps in the tests. In the retry test the `raise AssertionError` sits inside the `try`, and `AssertionError` is not `Retryable`, so it escapes the `except` and fails the test as intended. The 110 comes from the same arithmetic as lab Step 12: a retry happens at requests 1, 11, 21 and so on up to 91, ten retries in all.

---

## Part 4 (added 2026-11, deepening) — Exercise Part 3: reference answers

Label: **learning prototype**. Not run by the content team. Expected outputs are hand arithmetic. Prices are from lesson 4.5, read on 2026-11-27.

### 3A. Integration addendum (reference)

**Prompt or RAG.** Assume the knowledge base is 150,000 tokens, under the 200,000 line. Sonnet 5.5, $2 and $10 per MTok, cache reads at 0.05 times, 1,000 question tokens and 500 answer tokens, 5,000 questions a day (all assumed). Full prompt uncached: $0.307 per question, about $1,535 a day. Full prompt with cache reads: $0.022, about $110 a day, ignoring cache-write cost. RAG with 20 chunks of 800 tokens: $0.039, about $195 a day. On these numbers a warm cache wins. What could force RAG: different access per person or department (one shared cached prompt cannot serve them), a base that grows past the line, and a cache that goes cold (5-minute default life). Questions to ask: "Who may see which document?" and "How stale may an answer be?" Both are questions, because no page was opened that gives a recipe for access filtering or freshness.

**RAG pipeline.** Chunks of a few hundred tokens (the article's cost example uses 800). Contextual embeddings plus contextual BM25, retrieve about 150, rerank, pass about 20. Citations come from the retrieved sources, with a CitationAgent-style step as in the research system. Quote the 5.7 percent to 1.9 percent top-20 failure figure only as "one vendor's dataset", and measure on your own questions.

**Batch.** Can use it: nightly re-indexing and the offline evaluation set. Must not: a live employee question. For shared context across a batch that runs longer than 5 minutes, the 1-hour cache is the page's suggestion. Batch is not ZDR eligible (29-day retention), so HR content must not go through it until the retention question is answered.

**Tools and MCP.** If an internal search tool is an MCP server over HTTP: the server checks the bearer token on every request, that it was issued for this server (audience), and the scope. No token gives 401 with `WWW-Authenticate: Bearer resource_metadata=...`. A wrong audience gives 401. A missing scope gives 403 with `error="insufficient_scope"` and the scope list. If the server calls an upstream API it uses a separate upstream token and never passes the client's token on, because passthrough is explicitly forbidden. The token never goes in the query string. (If you use no MCP server and call a plain internal API from your own code, that is also a valid answer, with the same least-privilege reasoning.)

**Containment.** Docker with the hardened flags, because the host runs one trusted service. Trade-off: Docker isolation is rated setup dependent (secure-deployment page); like other containers it shares the host kernel (content team's note, not from the brief). If the agent ran untrusted model-written code for many tenants, move up to gVisor or a microVM and pay the overhead. Required flags: the eight in lesson 4.9, no mounts of `~/.ssh`, `~/.aws` or `~/.config`, and the model API reached through a proxy over a mounted Unix socket. The allowlist does not stop the agent sending data to any domain on the list.

**Seeing it run.** The eight telemetry settings from the lesson, with `otlp` exporters and the beta flag. Look at `claude_code.llm_request` for model time and `claude_code.tool.blocked_on_user` against `claude_code.tool.execution` to separate a slow tool from a waiting person. Content logging stays off by default. Alerts (my own guesses to tune): no spans for 10 minutes during working hours, error rate above a chosen percentage, and daily tokens per tenant above 80 percent of budget.

**Multi-tenant.** Empty `settingSources`, auto memory off (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`), a per-tenant `CLAUDE_CONFIG_DIR`, a per-tenant `cwd` on every `query()`, and per-tenant egress rules at the proxy. Test: a user from one tenant asks about another tenant's document and must get nothing.

**What I cut.** No queue, because the load is about 0.5 questions a second: the trigger is sustained 429 or 529 errors. No session store for the lookup branch, because it is stateless: the trigger is the agent branch needing to resume after a restart.

### 3B. `guards.py`

```python
"""guards.py - learning prototype, offline."""
import re
import shlex

from ops_kit import run_cost

ID_OK = re.compile(r"[a-zA-Z0-9_-]{1,64}")


def make_batch(prefix, prompts, model, max_tokens, max_requests=100_000):
    if max_tokens < 1:
        raise ValueError("max_tokens must be at least 1 in a batch")
    requests = []
    for i, text in enumerate(prompts):
        cid = f"{prefix}-{i:06d}"
        if not ID_OK.fullmatch(cid):
            raise ValueError(f"bad custom_id: {cid!r}")
        requests.append({"custom_id": cid, "params": {
            "model": model, "max_tokens": max_tokens,
            "messages": [{"role": "user", "content": text}]}})
    return [requests[k:k + max_requests] for k in range(0, len(requests), max_requests)]


def batch_saving(model, input_tokens, output_tokens, n):
    return 0.5 * n * run_cost(model, input_tokens, output_tokens)


def authorize(headers, query, claims, resource, needed_scopes, metadata_url):
    if "access_token" in query:
        return 400, {}               # the spec page names no status here: my choice
    if not headers.get("authorization", "").startswith("Bearer "):
        return 401, {"www-authenticate": f'Bearer resource_metadata="{metadata_url}"'}
    if claims is None or claims.get("aud") != resource:
        return 401, {}
    have = set(claims.get("scope", "").split())
    missing = [s for s in needed_scopes if s not in have]
    if missing:                      # header layout is my choice, not stated in resources.md
        return 403, {"www-authenticate":
                     f'Bearer error="insufficient_scope", scope="{" ".join(missing)}"'}
    return 200, {}


EXPECTED = {                         # flag -> required value (None = bare flag)
    "--cap-drop": "ALL",
    "--security-opt": "no-new-privileges",
    "--read-only": None,
    "--tmpfs": "/tmp:rw,noexec,nosuid,size=100m",
    "--network": "none",
    "--memory": "2g",
    "--pids-limit": "600",
    "--user": "1000:1000",
}
SECRET_DIRS = (".ssh", ".aws", ".config")


def _parse(cmd):
    tokens = shlex.split(cmd)
    flags, mounts = {}, []
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok in ("-v", "--volume") and i + 1 < len(tokens):
            mounts.append(tokens[i + 1])
            i += 2
            continue
        if tok.startswith("--volume="):
            mounts.append(tok.split("=", 1)[1])
        elif tok.startswith("--") and "=" in tok:
            name, value = tok.split("=", 1)
            flags.setdefault(name, []).append(value)
        elif tok.startswith("--"):
            if EXPECTED.get(tok) is not None and i + 1 < len(tokens):
                flags.setdefault(tok, []).append(tokens[i + 1])
                i += 1
            else:
                flags.setdefault(tok, []).append(None)
        i += 1
    return flags, mounts


def audit_container(cmd):
    flags, mounts = _parse(cmd)
    problems = {flag for flag, want in EXPECTED.items() if want not in flags.get(flag, [])}
    for m in mounts:
        parts = m.split(":", 1)[0].replace("\\", "/").split("/")
        problems |= {f"mount:{d}" for d in SECRET_DIRS if d in parts}
    return sorted(problems)
```

Reasoning for the decisions:

- `make_batch` validates the id as it builds it, so a bad prefix fails before any request is returned. `fullmatch` is used because `$` accepts a trailing newline. The counter runs across batches so ids stay unique everywhere. The batch limit is a parameter so it can be tested with 100 and not 100,000.
- `batch_saving` reuses `run_cost`, so the price table lives in one place.
- `authorize` checks in the order the lab's gate uses, and it returns all missing scopes in one 403, so the client can step up once and not once per scope. Two of its choices (400 for a token in the query and the header layout of the 403) are marked as mine, because the pages do not state them. It does not verify signatures, expiry or the token source. Real code does that before it builds `claims`.
- `audit_container` parses with `shlex`, accepts both `--flag value` and `--flag=value`, and compares values, so `--memory 20g` is caught. A set removes duplicates. A bare flag such as `--read-only` has the value `None`. It still cannot see inside an image or tell whether a Unix socket is mounted, so it is one layer of a review and not a verdict.

### `test_guards.py`

```python
import math

from guards import audit_container, authorize, batch_saving, make_batch

R = "https://mcp.example.com"
M = "https://mcp.example.com/.well-known/oauth-protected-resource"
bearer = {"authorization": "Bearer abc"}      # invented placeholder
MODEL = "claude-sonnet-5-5"

# batches
b = make_batch("night", ["a", "b", "c"], MODEL, 256)
assert len(b) == 1 and [r["custom_id"] for r in b[0]] == [
    "night-000000", "night-000001", "night-000002"]
assert b[0][0]["params"]["messages"] == [{"role": "user", "content": "a"}]
big = make_batch("night", [f"p{i}" for i in range(250)], MODEL, 256, max_requests=100)
assert [len(x) for x in big] == [100, 100, 50]
ids = [r["custom_id"] for x in big for r in x]
assert len(set(ids)) == 250 and ids[-1] == "night-000249"
assert make_batch("night", [], MODEL, 256) == []
for prefix, mt in (("bad id", 256), ("x" * 60, 256), ("night", 0)):
    try:
        make_batch(prefix, ["a"], MODEL, mt)
        raise AssertionError(f"should reject {prefix!r} {mt}")
    except ValueError:
        pass
assert math.isclose(batch_saving("sonnet-5.5", 15_000, 5_000, 300), 12.0)

# authorization
assert authorize({}, {}, None, R, ["a"], M) == (
    401, {"www-authenticate": f'Bearer resource_metadata="{M}"'})
assert authorize(bearer, {}, None, R, ["a"], M) == (401, {})
other = {"aud": "https://other.example.com", "scope": "a"}
assert authorize(bearer, {}, other, R, ["a"], M) == (401, {})
status, hdrs = authorize(bearer, {}, {"aud": R, "scope": "a"}, R, ["a", "b", "c"], M)
assert status == 403 and 'scope="b c"' in hdrs["www-authenticate"]
assert authorize(bearer, {}, {"aud": R, "scope": "a b"}, R, ["a", "b"], M) == (200, {})
assert authorize(bearer, {"access_token": "abc"}, {"aud": R, "scope": "a b"}, R, ["a"], M)[0] == 400

# containers
GOOD = ("docker run --rm --cap-drop ALL --security-opt no-new-privileges --read-only "
        "--tmpfs /tmp:rw,noexec,nosuid,size=100m --network none --memory 2g "
        "--pids-limit 600 --user 1000:1000 -v /srv/work:/workspace:ro agent-image")
assert audit_container(GOOD) == []
assert audit_container(GOOD.replace("--memory 2g", "--memory=2g")
                       .replace("--network none", "--network=none")) == []
assert audit_container(GOOD.replace("--memory 2g", "--memory 20g")) == ["--memory"]
assert audit_container(GOOD.replace("agent-image", "-v ~/.aws:/root/.aws:ro agent-image")) == ["mount:.aws"]
assert audit_container(GOOD.replace("--network none", "--network host")) == ["--network"]
assert audit_container("docker run --rm img") == [
    "--cap-drop", "--memory", "--network", "--pids-limit",
    "--read-only", "--security-opt", "--tmpfs", "--user"]

print("all guards passed")
```

Run: `python3 test_guards.py` (in the same folder as `ops_kit.py` and `guards.py`). Expected output: `all guards passed`.

Notes on traps in the tests. The `raise AssertionError` inside the batch loop is not a `ValueError`, so it escapes the `except` and fails the test as intended. The test for `--network=none` also exercises the `=` branch of the parser, and `--read-only` followed by `--tmpfs` shows that a bare flag must not swallow the next token (its expected value is `None`, so the parser does not consume it). The 12.0 is 300 runs times $0.08 times 0.5.
