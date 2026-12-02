Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.2 Lab — a guided 40-minute design: the code review agent

**What you will do:** run one full mock design round on paper, following the lesson's plan step by step, then score yourself on the checklist. The prompt is "design a code review agent". The lesson's worked example was support triage, so this is a new problem.

**Cost:** nothing. Part A (Steps 0 to 9) needs no code, no install, no API key, no model call, no money. Part B (Steps 10 to 19, added 2026-11) runs small Python programs offline and also costs nothing. Part C (Steps 20 to 29, added 2026-11, deepening) does the same for RAG, Batch, MCP authorization, container hardening, telemetry, delegation and data eligibility. No money, no key, no network.

---

## 0. Setup

You need:

1. Paper or a whiteboard, and a pen. (A text file plus a Mermaid preview is fine if you prefer a screen. Mermaid is a text format for drawing diagrams.)
2. A timer that counts down from 40 minutes.
3. Your 15.4 reference architecture and decision records. Keep them closed until step 9.
4. Your one-page cheat sheet from lesson section 6.2, copied out by hand. Keep it closed until step 9 too.
5. Environment variables: none. Do not write any real secret, key or customer data on your design.

**Fallback if your 15.4 records are missing or unusable.** Write these three one-line decisions on a card now, and use them as your "evidence" in this lab. They are synthetic stand-ins, not your real work.

- Decision A: "In my project I used a fixed workflow for the routine path and an agent only for the unusual path."
- Decision B: "In my project I capped each agent at a maximum number of iterations."
- Decision C: "In my project I put a person approval step before any state-changing action."

Replace them with your real records as soon as you can. Real evidence is stronger.

**The clock plan** (the content team's suggestion, not a documented standard): about 5 min Clarify, 5 min Estimate, 10 min Sketch, 10 min Deep dive, 10 min Trade-offs, failures, evaluation, evolution.

---

## Step 1 — Clarify (minutes 0 to 5)

Start the timer. Do not draw yet. On paper, write the heading `CLARIFY`, then write questions and answers. Because there is no interviewer, **you play both roles**: use the assumed answers below. Write each one down as "assumed".

| Question to write | Assumed answer for this lab |
|---|---|
| Who are the users? | Engineers in a team of 40. |
| What is one finished task? | A pull request gets review comments on bugs and style, and a summary. |
| What may it do without a person? | Post comments as suggestions. A person merges. It never merges or changes code. |
| How many pull requests? | 300 per day, in a 10-hour window. |
| What is sensitive? | Source code is private to the company. |
| Is the task well-defined? | Style and rule checks are well-defined. Finding logic bugs across several files is open-ended. |

Then write one sentence: "Part of this task is well-defined and part is open-ended."

**What you should see:** a block of questions on the page, no boxes yet, and a decision about the task shape.

**Why:** skipping Clarify is called the most reported failure in the community article. The last answer matters most: workflows suit well-defined tasks, agents suit open-ended problems. That sentence will decide your sketch.

---

## Step 2 — Estimate (minutes 5 to 10)

Write the heading `ESTIMATE`. Work with round numbers and say each assumption aloud.

1. Average load: 300 pull requests over 10 hours = 30 per hour = 0.5 per minute.
2. Peak: assume 3 times average = 1.5 per minute. Peak QPS is under 0.03. Write "low load".
3. Baseline: assume a plain chat review costs 5,000 tokens per pull request (assumed, because diffs are larger than tickets).
4. Single agent on every PR: about 4x the baseline = about 20,000 tokens per PR = 6 million tokens per day.
5. Multi-agent on every PR: about 15x the baseline = about 75,000 tokens per PR = 22.5 million tokens per day.
6. Write beside the multipliers: "one vendor's historical numbers, older models."

**What you should see:** a small table with arithmetic you can redo, and the note about the multipliers.

**Why:** the lesson says to apply the 4x and 15x multipliers as rough guides and to say where they come from. In Part A you stay in tokens. Part B, Step 10, turns the same tokens into money with the prices from lesson 4.5. In a real interview you would state a price and its date as an assumption.

**Check yourself:** the multi-agent daily number is 15 / 4 = 3.75 times the single-agent one. 22.5 / 6 = 3.75. If your numbers do not agree, find the slip.

---

## Step 3 — Sketch, simplest first (minutes 10 to 20)

Write the heading `SKETCH`. Draw in this order. After each box, write one line: "what simpler thing could replace this?"

1. **Input and safety layer.** The diff arrives. Source code is private, so keep a safety layer that controls what leaves the company. Simpler replacement: none, because the data is sensitive.
2. **Router.** Classify the pull request: small and routine, or large or touching many files. This is the routing pattern. Simpler replacement: send all to one agent. Why that fails: every PR then pays the agent token cost.
3. **Fixed workflow for routine PRs.** Draw two steps: run programmatic checks, then one model call to write comments. This is close to prompt chaining. The source defines prompt chaining as sequential model steps with checks between them. Here one step is programmatic, so the label is loose. Say so if asked. Simpler replacement: one model call with no checks. Write "try this first, keep the checks only if evaluation shows they are needed".
4. **Single agent for hard PRs.** It reads files on demand. Write on the box: "stop after at most N iterations" (pick N yourself and write it). Simpler replacement: flag the PR for a person. Real option. Write "compare on the evaluation set".
5. **Post-LLM guardrails**, then **comments posted as suggestions**, then **person merges**.
6. **Observability** as a dashed line across router, workflow, agent and guardrails.
7. **Cross out streaming.** The default eight-layer list includes response streaming. Nobody watches comments being typed. Write "removed, because no one needs it".
8. **Write "no multi-agent" and the reason.** The lesson says multi-agent is a poor fit for most coding tasks, and for tasks that need shared context across all agents. Calling code review "close to a coding task" is the content team's judgement, not the source's. Argue the point yourself from the size of the pull request and how much context the files share.

**What you should see:** a diagram with a router, two branches, a stopping condition on the agent box, and one crossed-out default box. Every box has a "simpler replacement" line.

**Why:** the lesson's rule is to find the simplest solution possible and add complexity only when needed. Naming the pattern on each box shows you know the vocabulary. A stopping condition on every agent box fixes mistake 5, an agent with no stopping condition.

---

## Step 4 — Deep dive on the agent branch (minutes 20 to 30)

Heading `DEEP DIVE`. Write three short parts.

**Tools.** List a minimal set (for example: read a file, search the repository, list changed files). Write the poka-yoke idea beside one tool: "file tool accepts only a full repository path from the pull request's changed-file list". This follows the lesson's example of mistake-proofing with absolute paths, applied here as an illustration. Tools get as much design effort as the main prompt.

**Context.** A repository is large. Write: "just-in-time retrieval: keep file paths in context, load a file only when needed; clear old tool results." Name the technique you use for a long review: structured note-taking (the agent writes a `NOTES.md`-style file outside the context window) or compaction. Say which and why.

**State.** Write: "agents are stateful and errors compound. Save a checkpoint after each file reviewed. If a run fails at file 7 of 10, resume from file 7, do not restart."

**What you should see:** three short, specific paragraphs, each naming a technique from the lesson.

**Why:** the deep-dive block is where an interviewer checks that you can go below the boxes. The lesson names tools, context and state as good choices.

---

## Step 5 — Trade-offs, failures, evaluation, evolution (minutes 30 to 40)

Heading `TRADE-OFFS`. Write at least:

1. "The router saves tokens on routine PRs, but a wrong classification sends a hard PR down the cheap path."
2. "The agent branch handles open-ended review better, at the price of latency, cost and compounding errors."

Heading `FAILURES`. Make a two-column table with all five failure modes and a detection idea for each. Fill in your own idea first, then compare with this starter:

| Failure | Starter detection idea |
|---|---|
| Hallucination | Comments that cite lines or functions that do not exist; developers dismissing a comment. |
| Prompt injection | A code comment saying "ignore instructions" appears in the diff; guardrail hits logged; unexpected tool calls in traces. |
| Provider outage | Error rate in traces; runs resumed from a checkpoint. |
| Embedding drift | Falling context-recall on the evaluation set (if you use retrieval over the repository). |
| Multi-tenant isolation | A test repository from one team that must never be read when reviewing another team's PR. |

Note: the detection ideas are the content team's suggestions. Swap in what you did in your own projects.

Heading `EVALUATION`. Write: start with about 20 real pull requests; LLM judge with a rubric; judge the end state (are the comments correct and useful?), not the path; keep human testing.

Heading `EVOLUTION`. Write: A/B prompt tests, evaluation gates before release, gradual model migration. Then write what evidence would make you move the hard-PR branch to orchestrator-workers.

Heading `SECURITY` and `COST`. One line each. Security: the model proposes comments and code never merges; source code is the sensitive data; test in a sandbox. Cost: say your estimate from step 2 and the routing choice that controls it.

**What you should see:** the board is full, and the timer is at or near zero.

**Why:** the checklist at the end of the lesson requires failure modes, evaluation, security and cost to all be stated. Candidates most often run out of time before reaching this block (mistake 13).

---

## Step 6 — Stop the timer and note your time

Write down your actual minutes per block. Compare them with the plan. If you were still sketching at minute 25, you ran long. Note which block was short.

**Why:** the plan is a suggestion, but the habit of watching the clock is not.

---

## Step 7 — Score yourself on the checklist

Score each item 1 (done) or 0 (not done). Point at the part of your page that shows it.

| Item | Where on your page? |
|---|---|
| Clarified | |
| Estimated | |
| Simplest design first | |
| Failure modes named, each with a detection method | |
| Evaluation stated | |
| Security stated | |
| Cost stated | |

**What you should see:** a score out of 7. Aim for 7. Fix any zero by adding the missing part now.

---

## Step 8 — Defend three boxes aloud

Pick three boxes. For each, say aloud in 30 seconds: what the box is (name the pattern), the simplest thing that could replace it, and why that replacement fails. Then say one number or decision from your own project that supports you (your 15.4 record, or the fallback card).

**What you should see:** you can finish each answer without saying "it is best practice". If you did say it, redo that box.

**Why:** this is lesson section 3.8, and mistake 12. A box you cannot defend is a box to remove.

---

## Step 9 — Compare with your notes

Open your cheat sheet and your 15.4 records. Find two things you said wrong or left out. Write them under `GAPS`. Then repeat the whole lab once more, 3 days later, without the step-by-step guide. Use the "refund agent that changes things" prompt from lesson section 5, Step 7 (the "QA platform" prompt is used by the debug task, so keep it fresh for that). Design it blind first, then compare with Step 7 of the lesson.

**Optional: a challenger.** Part A has no outside person to push back on your defence. If you can, ask a peer to pick three boxes and ask "what is the simplest thing that could replace this?" after each answer. Live defence under questioning is practised in 16.3.

---

## Part B (added 2026-11, deepening) — money, limits, retries, side effects, approvals, memory paths, caching, load shedding

Part A was on paper. Part B is small Python programs that run offline, one per idea in lesson sections 4.5 to 4.12. Each program is a learning prototype, not production code.

**Cost:** nothing. No API key, no network, no model call. The two lesson samples that call the API (the caching sample in 4.6 and the memory tool sample in 4.11) are NOT run here. If you run them later they make paid calls. On `claude-opus-5-5` with `max_tokens` 1024 the output side is at most 1,024 x $20 / 1e6, about two cents per call, at the prices read on 2026-11-27. Re-check prices first.

**Setup for Part B**

1. Python 3.10 or newer (`python3 --version`). No packages to install.
2. Make a folder: `mkdir lab16_2_ops && cd lab16_2_ops`. Put each file below in it.
3. Environment variables: none. Never put a real key in these files.
4. The prices are the ones in lesson 4.5, read on 2026-11-27. They are examples. The expected outputs below are the content team's hand arithmetic. Offline samples were run by the code checker on 2026-11-27 and matched (see code-check.md); the live API samples were not run. If your output differs, redo the arithmetic first, then check the docs.

### Step 10 — Cost per path (`costs.py`)

```python
# per MTok: (input, output, cache_read_multiplier)  read 2026-11-27; re-check
PRICES = {
    "sonnet-5.5": (2.00, 10.00, 0.05),
    "opus-5.5": (4.00, 20.00, 0.05),
    "haiku-5.5": (0.10, 0.50, 0.10),  # valid for prompts up to 100,000 tokens
}

def run_cost(model, input_tokens, output_tokens, cache_read_tokens=0):
    """USD for one run. input_tokens = uncached input only."""
    p_in, p_out, read_mult = PRICES[model]
    cost = input_tokens * p_in / 1e6
    cost += cache_read_tokens * p_in * read_mult / 1e6
    cost += output_tokens * p_out / 1e6
    return cost

PRS_PER_DAY = 300
paths = [
    ("single agent, Sonnet 5.5", "sonnet-5.5", 15_000, 5_000),
    ("multi-agent, Sonnet 5.5", "sonnet-5.5", 56_250, 18_750),
    ("routine PR, Haiku 5.5", "haiku-5.5", 3_750, 1_250),
]
for name, model, tin, tout in paths:
    one = run_cost(model, tin, tout)
    print(f"{name}: per PR ${one:.4f}, per day ${one * PRS_PER_DAY:.2f}")

cached = run_cost("sonnet-5.5", 3_000, 5_000, cache_read_tokens=12_000)
print(f"single agent with 12,000 cache-read tokens: per PR ${cached:.4f}")
```

Run: `python3 costs.py`

**What you should see**

```text
single agent, Sonnet 5.5: per PR $0.0800, per day $24.00
multi-agent, Sonnet 5.5: per PR $0.3000, per day $90.00
routine PR, Haiku 5.5: per PR $0.0010, per day $0.30
single agent with 12,000 cache-read tokens: per PR $0.0572
```

**Why:** these are the token counts from Step 2 (20,000 and 75,000 tokens per PR, an assumed 75 percent input and 25 percent output split, and a 5,000-token baseline for Haiku). Money turns "3.75 times the tokens" into "$24 against $90 a day". The last line moves 12,000 of the 15,000 input tokens to cache reads: 3,000 x $2 + 12,000 x $0.10 per MTok on input, so $0.006 + $0.0012 + $0.05. It ignores the cache-write cost on the first call, which you should say aloud.

### Step 11 — Which limit binds first (`limits.py`)

```python
# Start tier, Sonnet 5.5 (lesson 4.5): RPM, ITPM, OTPM
limits = {"RPM": 4_000, "ITPM": 2_000_000, "OTPM": 400_000}
# one agent run: 10 calls, 10,000 uncached input tokens, 5,000 output tokens (assumed)
per_run = {"RPM": 10, "ITPM": 10_000, "OTPM": 5_000}

caps = {k: limits[k] / per_run[k] for k in limits}
print(caps)
print("binding:", min(caps, key=caps.get))

# cache reads do not count toward ITPM: an 80 percent hit rate leaves 2,000 uncached tokens
print(2_000_000 / (10_000 * 0.2))
```

**What you should see**

```text
{'RPM': 400.0, 'ITPM': 200.0, 'OTPM': 80.0}
binding: OTPM
1000.0
```

**Why:** the lesson says to check RPM, ITPM and OTPM and use the most restrictive. With these assumed numbers the output limit binds, not the input limit, so a guess based on input alone would have been wrong by 2.5 times. The last line shows why caching raises throughput. It is an average per minute. Because the limit is a token bucket, a burst can still trip a limit.

### Step 12 — Two 429s and a retry budget (`errors.py`)

```python
def classify_429(headers, body):
    code = (body.get("error", {}).get("details") or {}).get("error_code")
    if code == "enforced_spend_limit_reached":
        return "stop_and_alert"          # retries cannot succeed
    if code == "ramp_limit_exceeded":
        return "slow_down_ramp"          # raise traffic by one step per minute at most
    if "retry-after" in headers:
        return f"wait_{headers['retry-after']}s"
    return "backoff"

spend = ({}, {"error": {"type": "rate_limit_error", "details": {"error_code": "enforced_spend_limit_reached"}}})
ramp = ({}, {"error": {"type": "rate_limit_error", "details": {"error_code": "ramp_limit_exceeded"}}})
normal = ({"retry-after": "30"}, {"error": {"type": "rate_limit_error"}})
bare = ({}, {"error": {"type": "rate_limit_error"}})
for headers, body in (spend, ramp, normal, bare):
    print(classify_429(headers, body))

class RetryBudget:
    """Retry only while retries / requests is below the ratio (lesson 4.12)."""
    def __init__(self, ratio=0.10):
        self.ratio = ratio
        self.requests = 0
        self.retries = 0
    def can_retry(self):
        return self.retries / self.requests < self.ratio

budget = RetryBudget()
attempts = 0
for _ in range(100):                    # 100 requests, and the backend fails every attempt
    budget.requests += 1
    attempts += 1
    for _retry in range(2):             # at most three attempts per request
        if not budget.can_retry():
            break
        budget.retries += 1
        attempts += 1
print(budget.retries, attempts)
```

**What you should see**

```text
stop_and_alert
slow_down_ramp
wait_30s
backoff
10 110
```

**Why:** the first four lines are the decision from lesson 4.5: read `error.details.error_code` before deciding. The spend-cap 429 has no `retry-after`, so a loop that only waits would wait until the first of next month. For the ramp-limit 429 this prototype only returns `slow_down_ramp`. A real handler would also honour `retry-after` there: wait at least that many seconds, hold traffic at the level where requests succeed, then raise it by at most one step per minute, and start scheduled or bulk jobs at a low rate. The last line is the point of a retry budget. Without it, every one of the 100 failing requests would try three times, which is 300 attempts, three times the load on an overloaded backend. With the 10 percent budget the total is 110, about 1.1 times. The first request retries because 0 of 1 is under 10 percent. The next retry is allowed at request 11 (1 of 11), then 21, and so on, so 10 retries in all.

### Step 13 — An idempotency key, and where it stops helping (`idem.py`)

```python
store = {}  # in production: a database table with a unique key

def run_once(run_id, step, action, *args):
    key = f"{run_id}:{step}"
    if store.get(key, {}).get("state") == "done":
        return store[key]["result"]        # replayed step: do not act again
    store[key] = {"state": "pending"}      # write the key BEFORE acting
    result = action(*args)
    store[key] = {"state": "done", "result": result}
    return result

calls = []
run_once("run-1", 7, calls.append, "refund #42")
run_once("run-1", 7, calls.append, "refund #42")   # replay
print(calls)

def send_then_crash(log):
    log.append("send")
    raise RuntimeError("crash after sending")

sent = []
for _attempt in range(2):
    try:
        run_once("run-2", 3, send_then_crash, sent)
    except RuntimeError:
        pass
print(store["run-2:3"])
print(sent)
```

**What you should see**

```text
['refund #42']
{'state': 'pending'}
['send', 'send']
```

**Why:** the first line is the happy case. The replay finds `done` and does not act again. The second and third lines are the hole the lesson warns about. The action ran, the process died before `done` was written, and the retry ran the action again. A `pending` record with no `done` means "unknown". The prototype cannot tell whether the side effect happened, so the honest fix is in the exercise: stop and send the step to a person, or check the outside system.

### Step 14 — An approval callback with a time limit (`approve.py`)

The lesson's callback uses `PermissionResultAllow` and `PermissionResultDeny` from the Agent SDK. Here they are replaced by two small stand-in classes so that this runs without the SDK. The real callback waits as long as your code lets it, and the lesson says it "can stay pending indefinitely". The timeout below is your own policy, not an SDK feature.

```python
import asyncio
from dataclasses import dataclass

@dataclass
class PermissionResultAllow:
    updated_input: dict

@dataclass
class PermissionResultDeny:
    message: str

RISKY = {"issue_refund", "send_email"}
APPROVAL_TIMEOUT = 0.05                                  # seconds, tiny for the demo
HUMAN_DELAY = {"issue_refund": 0.0, "send_email": 1.0}   # scripted people

async def ask_user(tool_name):
    await asyncio.sleep(HUMAN_DELAY[tool_name])
    return True

async def can_use_tool(tool_name, input_data, context=None):
    if tool_name not in RISKY:
        return PermissionResultAllow(updated_input=input_data)
    try:
        approved = await asyncio.wait_for(ask_user(tool_name), APPROVAL_TIMEOUT)
    except asyncio.TimeoutError:
        return PermissionResultDeny(message=f"No approval within {APPROVAL_TIMEOUT}s")
    if approved:
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message="User declined")

async def main():
    requests = [
        ("read_file", {"path": "a.txt"}),
        ("issue_refund", {"amount": 5}),
        ("send_email", {"to": "x@example.com"}),
    ]
    for name, args in requests:
        print(name, "->", await can_use_tool(name, args))

asyncio.run(main())
```

**What you should see**

```text
read_file -> PermissionResultAllow(updated_input={'path': 'a.txt'})
issue_refund -> PermissionResultAllow(updated_input={'amount': 5})
send_email -> PermissionResultDeny(message='No approval within 0.05s')
```

**Why:** the read tool needs no person. The risky tool waits for the scripted person. The slow person loses the race against the timeout, and the deny message is what Claude would see. For a person who may take hours, the lesson's answer is different: a `PreToolUse` hook that returns `defer`, so the process can exit and resume from the persisted session. Decide on paper which of "deny", "defer" or "escalate" you want for each risky tool.

### Step 15 — A memory path check (`memory_path.py`)

```python
from pathlib import Path
from urllib.parse import unquote

ROOT = Path("/srv/agent/memories").resolve()   # your own storage root

def safe_path(requested: str) -> Path:
    decoded = unquote(requested)                # decode first, then check
    rel = decoded.removeprefix("/memories").lstrip("/")
    full = (ROOT / rel).resolve()
    full.relative_to(ROOT)                      # raises ValueError if it escapes ROOT
    return full

print(safe_path("/memories/notes.md"))
for bad in ("/memories/../../secrets.env", "/memories/%2e%2e/%2e%2e/secrets.env"):
    try:
        safe_path(bad)
    except ValueError:
        print("rejected")
```

**What you should see**

```text
/srv/agent/memories/notes.md
rejected
rejected
```

**Why:** the first path stays inside the root. The second escapes by `..` and the third by URL-encoded dots, which the lesson names as a thing to watch. The folder `/srv/agent/memories` does not need to exist, because `resolve()` does not require it. On Windows the printed path looks different. This check only covers paths. The lesson also asks you to cap file size, expire old files and strip sensitive data before writing.

### Step 16 — Is the cache doing anything (`cache_check.py`)

The lesson says a prompt below the minimum size runs uncached with no error, so you must read the usage fields. These are four made-up usage records.

```python
def cache_status(usage, minimum=512):      # 512 on Sonnet 5.5, 1,024 on Sonnet 5
    total = (usage["input_tokens"] + usage["cache_creation_input_tokens"]
             + usage["cache_read_input_tokens"])
    if usage["cache_read_input_tokens"] > 0:
        return "hit"
    if usage["cache_creation_input_tokens"] > 0:
        return "written"
    if total < minimum:
        return "below minimum: runs uncached, no error"
    return "no cache activity: check the breakpoint and that tools and system did not change"

def usage(i, w, r):
    return {"input_tokens": i, "cache_creation_input_tokens": w, "cache_read_input_tokens": r}

for u in (usage(300, 0, 0), usage(50, 4_000, 0), usage(50, 0, 4_000), usage(4_050, 0, 0)):
    print(cache_status(u))
```

**What you should see**

```text
below minimum: runs uncached, no error
written
hit
no cache activity: check the breakpoint and that tools and system did not change
```

**Why:** `input_tokens` counts only the tokens after the last breakpoint, so the total prompt is the sum of the three fields. The first record is the lesson's short-system-prompt case. The second is a first call that writes the cache. The third is a later call that reads it. The fourth is big enough but never caches, which is mistake 17. The usual causes are no breakpoint, or a change to tools or system text earlier in the prompt, because the order is tools, then system, then messages.

### Step 17 — Load shedding by criticality (`shed.py`)

The four level names come from the Google SRE chapter. The load thresholds are the content team's own illustration, not from that chapter.

```python
LEVELS = {"CRITICAL_PLUS": 3, "CRITICAL": 2, "SHEDDABLE_PLUS": 1, "SHEDDABLE": 0}
JOBS = [
    ("live", "CRITICAL_PLUS"),
    ("review", "CRITICAL"),
    ("nightly", "SHEDDABLE_PLUS"),   # batch jobs default to SHEDDABLE_PLUS in the chapter
    ("eval", "SHEDDABLE"),
]

def shed_floor(load):
    if load < 0.80:
        return 0
    if load < 0.90:
        return 1      # shed SHEDDABLE
    if load < 0.95:
        return 2      # also shed SHEDDABLE_PLUS
    return 3          # only CRITICAL_PLUS

for load in (0.50, 0.85, 0.92, 0.97):
    admitted = [name for name, level in JOBS if LEVELS[level] >= shed_floor(load)]
    print(load, admitted)
```

**What you should see**

```text
0.5 ['live', 'review', 'nightly', 'eval']
0.85 ['live', 'review', 'nightly']
0.92 ['live', 'review']
0.97 ['live']
```

**Why:** as load rises, work is rejected in order of how critical it is, not at random. Pick your own thresholds in an interview and say they are guesses to tune. The lesson's degraded-mode menu (cached answer, smaller model, retrieval-only answer, queue, handoff) is the other half: shedding rejects, degradation serves less.

### Step 18 — Put the new layers on your Part A board

Go back to your code review design from Steps 1 to 5. Add, in 10 minutes:

1. A money line: your Step 2 tokens times a stated price, per path, per day. Compare with Step 10.
2. A limits line: which of RPM, ITPM and OTPM binds at peak, with your assumed calls per PR.
3. The production layers from lesson 4.4: gateway authentication, a task store or queue, a session store, a credential proxy with an egress allowlist. For each, write the trigger that would make you draw it (for example "no queue until sustained 429s"), and cross out any box you cannot justify at 0.5 PRs a minute.
4. Which actions need a person, and what happens if nobody answers.
5. A degraded mode for each of: 429 from your own limit, spend-cap 429, 529, a refusal.

**What you should see:** a page with a money line, a binding limit, and at least one production box crossed out with a reason.

**Why:** a code review agent posts suggestions and a person merges, so it has few side effects. A queue and a credential proxy are still worth a sentence. Crossing out a box with a reason is the same habit as Step 3.

### Step 19 — Re-score

Add three items to the Step 7 checklist and score them 1 or 0: "money stated with a price date", "binding rate limit named", "side effects safe to repeat or approved". Aim for 10 out of 10.

---

## Part C (added 2026-11, deepening) — RAG choice, Batch, MCP gate, hardening, telemetry, delegation, eligibility

Part C covers lesson sections 4.9, 4.10, 4.13, 4.14 and 6.1 and the Batch limits in 4.6. Same rules as Part B: Python 3.10 or newer, standard library only, no key, no network, invented data, and the expected outputs are the content team's hand work, not captured runs. Put each file in `lab16_2_ops`. If you want the debug task fresh, do `debug.md` before Step 25, because Step 25 lists what a good subagent brief contains.

### Step 20 — Full prompt or RAG, in dollars (`rag_vs_prompt.py`)

This applies a prompt-versus-RAG cost comparison to the code review agent from Part A. The "knowledge base" here is the team's repository docs and style guide. Anthropic's advice is to skip RAG when the knowledge base is under about 200,000 tokens. The prices are Sonnet 5.5 from lesson 4.5, read on 2026-11-27. Cache-write cost is ignored. All sizes are invented for this lab. The exercise (Part 3) asks you to do this comparison for a different system, with your own numbers, so do not copy these.

```python
P_IN, P_OUT, READ = 2.00, 10.00, 0.05      # per MTok; cache reads at 0.05x
BASE, DIFF, REVIEW, PER_DAY = 60_000, 4_000, 1_000, 300   # all assumed: docs, diff, comments, PRs a day

def per_review(prefix_tokens, prefix_rate):
    cost = prefix_tokens * prefix_rate + DIFF * P_IN + REVIEW * P_OUT
    return cost / 1e6

designs = [
    ("docs in prompt, uncached", per_review(BASE, P_IN)),
    ("docs in prompt, cache reads", per_review(BASE, P_IN * READ)),
    ("RAG, 10 chunks of 600", per_review(10 * 600, P_IN)),
]
for name, cost in designs:
    print(f"{name}: ${cost:.4f} per review, ${cost * PER_DAY:.2f} per day")

def choose(base_tokens, same_access):
    if base_tokens >= 200_000:
        return "RAG"
    if not same_access:
        return "RAG (filter chunks by access)"
    return "docs in prompt"

print(choose(60_000, True))
print(choose(60_000, False))
print(choose(250_000, True))
```

Run: `python3 rag_vs_prompt.py`

**What you should see**

```text
docs in prompt, uncached: $0.1380 per review, $41.40 per day
docs in prompt, cache reads: $0.0240 per review, $7.20 per day
RAG, 10 chunks of 600: $0.0300 per review, $9.00 per day
docs in prompt
RAG (filter chunks by access)
RAG
```

**Why:** the diff (4,000 tokens) and the review comments (1,000 tokens) are added to every design. Each review has a fixed part (the diff and the output, $0.018) and a part that depends on the design (the docs). On these assumed numbers a warm cache is cheapest and uncached is the most expensive. RAG sits close to the cached prompt, so the gap is small and the decision turns on other things: does the base fit, does everyone see the same documents, how fresh must it be. The second `choose` line is the access question: one shared cached prompt cannot serve people who may see different repositories. The lesson says ACL filtering and freshness were not verified in any page, so treat that line as your own reasoning and a question to ask in Clarify. A cold cache, the 5-minute lifetime and the write cost can all move the real answer.

### Step 21 — Check a Batch before you submit it (`batch_check.py`)

The rules are from lesson 4.6: each request has a unique `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$` and a `params` object; `stream: true`, `speed`, `fallbacks` and `max_tokens: 0` are not supported; up to 100,000 requests per batch; 50 percent discount.

```python
import re

ID_OK = re.compile(r"[a-zA-Z0-9_-]{1,64}")

def check_batch(requests):
    problems = []
    if len(requests) > 100_000:
        problems.append("more than 100,000 requests in one batch")
    seen = set()
    for r in requests:
        cid = r.get("custom_id", "")
        if not ID_OK.fullmatch(cid):
            problems.append(f"bad custom_id: {cid!r}")
        if cid in seen:
            problems.append(f"duplicate custom_id: {cid}")
        seen.add(cid)
        params = r.get("params")
        if not isinstance(params, dict):
            problems.append(f"{cid}: missing params")
            continue
        if params.get("stream") is True:
            problems.append(f"{cid}: stream not supported in a batch")
        if "speed" in params:
            problems.append(f"{cid}: speed not supported in a batch")
        if "fallbacks" in params:
            problems.append(f"{cid}: fallbacks not supported in a batch")
        if params.get("max_tokens") == 0:
            problems.append(f"{cid}: max_tokens 0 not supported in a batch")
    return problems

def req(cid, **extra):
    params = {"model": "claude-sonnet-5-5", "max_tokens": 512,
              "messages": [{"role": "user", "content": "hello"}]}
    params.update(extra)
    return {"custom_id": cid, "params": params}

batch = [req("tri-001"), req("tri-001"), req("bad id!"), req("t4", stream=True),
         req("t5", fallbacks="default"), req("t6", max_tokens=0), {"custom_id": "t7"}]
for p in check_batch(batch):
    print(p)
print(check_batch([req("ok-1")]))
print(f"live $0.08 run in a batch: ${0.08 * 0.5:.2f}")
```

Run: `python3 batch_check.py`

**What you should see**

```text
duplicate custom_id: tri-001
bad custom_id: 'bad id!'
t4: stream not supported in a batch
t5: fallbacks not supported in a batch
t6: max_tokens 0 not supported in a batch
t7: missing params
[]
live $0.08 run in a batch: $0.04
```

**Why:** a batch fails on shape, so check the shape offline first. `fullmatch` is used because `$` in a regular expression also accepts a trailing newline. Five problems are planted and one request is clean. The last line is the 50 percent discount. What the checker cannot tell you is whether Batch belongs in the design at all: most batches finish within an hour and up to 24 hours is allowed, so a user who is waiting must not depend on one, and Batch is not eligible for Zero Data Retention (Step 26).

### Step 22 — A gate for an MCP server (`mcp_gate.py`)

From lesson 4.9: an unauthenticated request gets `401` with `WWW-Authenticate: Bearer resource_metadata="..."`; invalid or expired tokens get 401; a token issued for another server is refused (audience); insufficient scope gets 403 with `error="insufficient_scope"` and a scope list; the token must never be in the URI query string. `claims` stands in for a token that real code would have verified (signature and expiry) first. This step does not verify anything cryptographic.

```python
RESOURCE = "https://mcp.example.com"
METADATA = "https://mcp.example.com/.well-known/oauth-protected-resource"

def gate(headers, query, claims, needed_scope):
    if "access_token" in query:
        return "reject: token in the URI query string"
    if not headers.get("authorization", "").startswith("Bearer "):
        return f'401 WWW-Authenticate: Bearer resource_metadata="{METADATA}"'
    if claims is None:
        return "401 invalid or expired token"
    if claims.get("aud") != RESOURCE:
        return "401 token was not issued for this server"
    if needed_scope not in claims.get("scope", "").split():
        return f'403 error="insufficient_scope" scope="{needed_scope}"'
    return "200 allowed"

bearer = {"authorization": "Bearer abc"}       # invented placeholder, not a token
good = {"aud": RESOURCE, "scope": "tickets:read"}
cases = [
    ({}, {}, None, "tickets:read"),
    (bearer, {}, None, "tickets:read"),
    (bearer, {}, {"aud": "https://other.example.com", "scope": "tickets:read"}, "tickets:read"),
    (bearer, {}, good, "tickets:write"),
    (bearer, {}, good, "tickets:read"),
    ({}, {"access_token": "abc"}, good, "tickets:read"),
]
for headers, query, claims, scope in cases:
    print(gate(headers, query, claims, scope))
```

Run: `python3 mcp_gate.py`

**What you should see**

```text
401 WWW-Authenticate: Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource"
401 invalid or expired token
401 token was not issued for this server
403 error="insufficient_scope" scope="tickets:write"
200 allowed
reject: token in the URI query string
```

**Why:** the order matters. Anything without a bearer header gets the discovery challenge, so a client can find the authorization server. A token for a different audience is refused even if it is otherwise valid. That is what stops a server from accepting tokens meant for someone else. The 403 tells the client which scope to ask for, which starts the step-up flow. The spec page used in the lesson names no status for a token in the query string, so the first line is a label and not a status code. Token passthrough is not in this program because it is about the outgoing call: if this server calls an upstream API it must use its own separate upstream token, never the one it just received. The spec marks that "explicitly forbidden".

### Step 23 — Audit a container command (`hardening.py`)

The flags are the hardened-container list from lesson 4.9. This is a naive text check for learning. It does not parse the command and it cannot see what is inside an image. The exercise (Part 3) asks you to write a better one.

```python
REQUIRED = [
    "--cap-drop ALL",
    "--security-opt no-new-privileges",
    "--read-only",
    "--tmpfs /tmp:rw,noexec,nosuid,size=100m",
    "--network none",
    "--memory 2g",
    "--pids-limit 600",
    "--user 1000:1000",
]
SECRET_DIRS = ("~/.ssh", "~/.aws", "~/.config")

def audit(cmd):
    problems = [f"missing {flag}" for flag in REQUIRED if flag not in cmd]
    problems += [f"mounts {d}" for d in SECRET_DIRS if d in cmd]
    return problems

good = ("docker run --rm --cap-drop ALL --security-opt no-new-privileges --read-only "
        "--tmpfs /tmp:rw,noexec,nosuid,size=100m --network none --memory 2g "
        "--pids-limit 600 --user 1000:1000 -v /srv/work:/workspace:ro agent-image")
weak = "docker run --rm -v ~/.aws:/root/.aws -v /srv/work:/workspace agent-image"

print(audit(good))
for p in audit(weak):
    print(p)
```

Run: `python3 hardening.py`

**What you should see**

```text
[]
missing --cap-drop ALL
missing --security-opt no-new-privileges
missing --read-only
missing --tmpfs /tmp:rw,noexec,nosuid,size=100m
missing --network none
missing --memory 2g
missing --pids-limit 600
missing --user 1000:1000
mounts ~/.aws
```

**Why:** the weak command misses all eight flags and mounts a credentials folder. `--network none` means the container has no network at all, so in the lesson's design the model and tool calls go through a proxy reached by a mounted Unix socket. The check cannot see that socket, so a pass here is not a security review. The lesson also warns that a read-only code mount can still expose `.env`, `.git-credentials` and `*.pem` files, which no flag list catches. A flag list is one layer. Defence in depth means the other layers still exist: least privilege, the egress allowlist and keys held in the proxy.

### Step 24 — Is telemetry configured, and where did the time go (`telemetry_check.py`)

Part 1 checks the settings from lesson 4.13. Part 2 totals a made-up trace by span name. The span names are the Claude Code names from the lesson. The `ms` numbers are invented, and the real spans carry their own attribute names, so this part is a stand-in.

```python
def check_telemetry(env):
    problems = []
    if env.get("CLAUDE_CODE_ENABLE_TELEMETRY") != "1":
        problems.append("telemetry is not enabled")
    for name in ("OTEL_TRACES_EXPORTER", "OTEL_METRICS_EXPORTER", "OTEL_LOGS_EXPORTER"):
        value = env.get(name)
        if value == "console":
            problems.append(f"{name}=console: do not use console through the SDK; use otlp")
        elif value != "otlp":
            problems.append(f"{name} is not set to otlp")
    if env.get("OTEL_TRACES_EXPORTER") and env.get("CLAUDE_CODE_ENHANCED_TELEMETRY_BETA") != "1":
        problems.append("traces are beta: set CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1")
    if "OTEL_EXPORTER_OTLP_ENDPOINT" not in env:
        problems.append("no collector endpoint (OTEL_EXPORTER_OTLP_ENDPOINT)")
    if env.get("CLAUDE_CODE_OTEL_DIAG_STDERR") != "1":
        problems.append("note: export errors fail silently without CLAUDE_CODE_OTEL_DIAG_STDERR=1")
    return problems

good = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1", "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "otlp", "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp", "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector.example:4318",
    "CLAUDE_CODE_OTEL_DIAG_STDERR": "1",
}
bad = {"CLAUDE_CODE_ENABLE_TELEMETRY": "1", "OTEL_TRACES_EXPORTER": "console",
       "OTEL_METRICS_EXPORTER": "otlp"}
print(check_telemetry(good))
for p in check_telemetry(bad):
    print(p)

spans = [  # (id, parent, name, ms): invented numbers
    ("1", None, "claude_code.interaction", 9000),
    ("2", "1", "claude_code.llm_request", 2500),
    ("3", "1", "claude_code.tool", 6000),
    ("4", "3", "claude_code.tool.blocked_on_user", 5000),
    ("5", "3", "claude_code.tool.execution", 900),
    ("6", "1", "claude_code.llm_request", 400),
]
totals = {}
for _id, _parent, name, ms in spans:
    totals[name] = totals.get(name, 0) + ms
for name, ms in totals.items():
    print(name, ms)
print(f"person wait share of the interaction: {totals['claude_code.tool.blocked_on_user'] / totals['claude_code.interaction']:.0%}")
```

Run: `python3 telemetry_check.py`

**What you should see**

```text
[]
OTEL_TRACES_EXPORTER=console: do not use console through the SDK; use otlp
OTEL_LOGS_EXPORTER is not set to otlp
traces are beta: set CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1
no collector endpoint (OTEL_EXPORTER_OTLP_ENDPOINT)
note: export errors fail silently without CLAUDE_CODE_OTEL_DIAG_STDERR=1
claude_code.interaction 9000
claude_code.llm_request 2900
claude_code.tool 6000
claude_code.tool.blocked_on_user 5000
claude_code.tool.execution 900
person wait share of the interaction: 56%
```

**Why:** the bad settings are the silent kind: the run works, nothing arrives and no error is shown (lesson mistake 26). The child span `claude_code.tool.blocked_on_user` is how a trace separates "the tool was slow" from "we were waiting for a person": here 5,000 of 9,000 ms is the person, and only 900 ms is the tool. Without that split you might tune the wrong thing. Note the other rules from the lesson that this program does not test: lower the export intervals for short tasks (defaults are 60 s for metrics and 5 s for traces and logs), and leave content logging off in production unless you have a retention and access policy. The lesson found no source for online sampling rates or alert thresholds, so choose your own, say they are guesses, and tune from real traffic.

### Step 25 — Effort scaling and the subagent brief (`delegation.py`)

From lesson 6.1: simple fact-finding is one agent (no subagents); a direct comparison is 2 to 4 subagents; complex research is more than 10. An early failure was 50 subagents for simple queries. Vague delegation caused duplicated work, so each subagent gets an objective, an output format, tool guidance and task boundaries.

```python
RULES = {"simple": (0, 0), "comparison": (2, 4), "complex": (11, None)}   # (min, max); None = no cap

def check_plan(kind, subagents):
    low, high = RULES[kind]
    if subagents < low:
        return f"too few for {kind}: need at least {low}"
    if high is not None and subagents > high:
        return f"too many for {kind}: {subagents} requested, rule allows {high}"
    return "ok"

for kind, n in (("simple", 50), ("comparison", 3), ("comparison", 1), ("complex", 12)):
    print(check_plan(kind, n))

FIELDS = ("objective", "output_format", "tools", "boundaries")

def missing_fields(brief):
    return [f for f in FIELDS if not brief.get(f)]

print(missing_fields({"name": "research"}))
print(missing_fields({
    "name": "happy-path cases",
    "objective": "propose test cases for normal use",
    "output_format": "list of up to 10: title, steps, expected result",
    "tools": "read the ticket and the spec only",
    "boundaries": "no error or limit cases",
}))
```

Run: `python3 delegation.py`

**What you should see**

```text
too many for simple: 50 requested, rule allows 0
ok
too few for comparison: need at least 2
ok
['objective', 'output_format', 'tools', 'boundaries']
[]
```

**Why:** the first line is Anthropic's early failure caught by a rule. The rules are a guard in your own code or a line in the lead's prompt, so the number of subagents follows the task and not the lead's mood. The complex minimum of 11 is one reading of "more than 10". The brief check is shallow: it tests that a field is filled, not that it is good. A brief with `objective: "research"` passes. Quality is judged on the evaluation set. Also remember the lesson's limit: synchronous subagents (the lead waits) create a bottleneck, and large fan-outs can hit rate limits, so size them with Step 11.

### Step 26 — Which design choices remove data eligibility (`eligibility.py`)

From lesson 4.14: prompt caching, the memory tool, citations and structured outputs are eligible for ZDR and HIPAA; Batch, Files, the MCP connector, code execution and Managed Agents are not. This is the lesson's list, simplified (for example, self-hosted Managed Agents are a ZDR exception, and no PHI may go in structured-output schemas). Features not on the list are reported as unknown, not as fine.

```python
ELIGIBLE = {"prompt_caching", "memory_tool", "citations", "structured_outputs"}
NOT_ELIGIBLE = {"batch", "files", "mcp_connector", "code_execution", "managed_agents"}

def review(features):
    return {
        "blocked": sorted(f for f in features if f in NOT_ELIGIBLE),
        "unknown": sorted(f for f in features if f not in ELIGIBLE | NOT_ELIGIBLE),
    }

print(review({"prompt_caching", "memory_tool", "citations"}))
print(review({"batch", "prompt_caching", "managed_agents", "web_search"}))
```

Run: `python3 eligibility.py`

**What you should see**

```text
{'blocked': [], 'unknown': []}
{'blocked': ['batch', 'managed_agents'], 'unknown': ['web_search']}
```

**Why:** a cheap choice such as Batch for the nightly job can silently remove an eligibility the whole design assumed. Say it aloud: choosing Batch or Managed Agents for a regulated workload removes ZDR and HIPAA eligibility. `web_search` is reported unknown because the lesson's list does not cover it. "Unknown" means go and read the retention page, not "assume it is fine". Also ask the interviewer how long questions and answers may be retained.

### Step 27 — Add Part C to your Part A board

Go back to the code review design. Add, in 10 minutes:

1. Does the agent need RAG over the repository, or does the diff plus a few files fit in the prompt? Re-run Step 20 with your own numbers (for example a much larger style guide, or a monorepo) and see whether the choice flips.
2. If any job is offline (nightly re-review of old pull requests), say whether it goes through Batch, and what that does to eligibility for private source code.
3. If the agent has MCP tools, write the gate rules from Step 22 for them: audience, scopes per tool, no passthrough.
4. Which of the Step 23 flags you would require, and where the keys live.
5. Which settings and spans you would watch, and your own guess at an alert (say it is a guess).
6. Effort scaling: how many subagents for a one-line change, if any. (Your Step 3 answer was "no multi-agent". Write the rule that would change it.)

**What you should see:** a board with one new decision per line above, each with a reason or a "not needed, because" note.

### Step 28 — Build your evidence bank

Lesson 6.3 has a table of modules 1 to 15 with the decision each one supports. Copy its first two columns and add your own evidence: a number you measured or a decision record, for each module you have finished. Make one row per module you have finished.

| Module | One design decision this module lets me defend | A number or record from my own work | Used in which box |
|---|---|---|---|

Fill at least five rows. Leave a row empty if you have no evidence for it. An empty row is a gap to close, not something to invent. Never write real keys, customer data or company secrets into this table.

### Step 29 — Re-score

Add four items to the checklist and score them 1 or 0: "knowledge shortcut checked (prompt vs RAG)", "batch or live path stated for each job", "boundaries and gate rules stated", "what I could not verify said aloud". Aim for 14 out of 14.

---

## What you have now

- (Part C) Seven more offline programs: prompt versus RAG cost, a batch checker, an MCP gate, a container audit, a telemetry check with a span total, an effort-scaling guard with a brief check, and a data-eligibility review, plus an evidence bank.
- One complete 40-minute design on paper, scored on the seven-item checklist.
- Three defended boxes and a list of gaps.
- A habit: simplest design first, and a reason for each box.
- (Part B) Eight small offline programs: cost per path, binding rate limit, 429 classification with a retry budget, an idempotency key and its hole, an approval callback with a timeout, a memory path check, a cache status check and load shedding.
