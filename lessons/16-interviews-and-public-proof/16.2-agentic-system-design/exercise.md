Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.2 Exercise — design an enterprise knowledge agent from a blank page

**Cost:** nothing. Part 1 needs no code, no API key, no money. Part 2 (added 2026-11, at the end of this file) has small offline code and also costs nothing. Part 3 (added 2026-11, deepening, after Part 2) is more offline code and a design addendum, and also costs nothing.

**Time:** 40 minutes for the design, then 15 minutes for the self-check. Use a countdown timer.

**What is different from the lab:** the lab guided you step by step on a code review agent. Here you get a blank file and no step list, and a different prompt. The deliverable is a written design file you could hand to an interviewer.

## The prompt

> "Design an enterprise knowledge agent."

An employee asks a question in plain language. The agent answers using the company's internal documents (policies, runbooks, wiki pages), with sources. You are the candidate. The interviewer has not told you anything else. Clarifying is your job.

## Setup

1. Create a blank file `design.md` in a folder of your choice (a notes folder is fine).
2. Start the timer.
3. Do not look at your lab page, your cheat sheet or `solution.md` while you work. Your 15.4 decision records may be open, because they are your evidence.
4. If you have no usable 15.4 records, use the fallback card from the lab (step 0).
5. Write no real secrets or real company data in the file. All numbers are assumptions you invent and label.

## Goal

Produce `design.md`: a complete design for the prompt, with every trade-off defended, written in 40 minutes.

## Requirements

`design.md` must contain these sections, in any order that suits you.

1. **Clarify.** At least five questions you would ask, each followed by an assumed answer, written as "assumed". At least one question must decide workflow versus agent.
2. **Estimate.** A table with round numbers and the working shown: load per hour or minute, peak, tokens per request for plain chat, and tokens for a single agent and for multi-agent using the lesson's multipliers. Label the multipliers as one vendor's historical numbers.
3. **Architecture diagram.** A Mermaid diagram (or a clear hand drawing pasted as an image link). Every box is labelled. Each box that is a workflow pattern names the pattern. Every agent box shows a stopping condition.
4. **Box defence table.** For every box: purpose, the simplest thing that could replace it, why that replacement fails (or "accepted: I would replace it"), and one piece of evidence from your own Project 1, 2 or 3 or from a 15.4 decision record.
5. **Default boxes you removed**, with the reason for each. Remove at least one of the eight default layers, or explain for each why it stays.
6. **Deep dive** on two components of your choice. One must be context management (name a technique and say why). The other may be tools or state and recovery.
7. **Multi-agent decision.** One paragraph: use it or not, and why, with reference to what kind of task this is.
8. **Failure modes and detection.** All five named in the lesson, each with how you would detect it.
9. **Evaluation plan.** Size of the first set, how you score, what you score (end state or path), and how humans stay involved.
10. **Security, cost and evolution.** At least three lines each.
11. **Self-score** against the seven-item checklist, at the end.

## Constraints

- Finish the design in 40 minutes of writing. Stop when the timer ends, even if it is incomplete, and note which sections are missing.
- Draw the simplest design first. Do not start with multi-agent unless you argue for it from the task.
- Name each number as assumed, or say where it comes from. Do not quote the 90.2% or "40 to 70%" figures as facts.
- No code is needed. Diagrams are Mermaid text or hand drawings.
- All data is invented. No real secrets, names or documents.

## How to check it works

A design cannot be run, so you check it against four tests.

1. **The checklist:** clarified, estimated, simplest design first, failure modes named, evaluation stated, security stated, cost stated. Each must be visible in the file.
2. **The "remove it" test.** Point at every box and say aloud, in one breath, why the simplest replacement fails. If you cannot, remove the box or note it as a gap.
3. **The "what if" test.** Answer each in writing, in one or two lines.
   - What if step 7 of 10 fails mid-run?
   - What if the agent loops and never finishes?
   - What if one department's documents must never reach another department?
   - What if the first 20 test questions show a 60% pass rate?
4. **The arithmetic test.** Redo each estimate line. The daily totals must follow from your stated assumptions.

Then grade yourself with `rubric.md`. Read `solution.md` only after you have graded.

---

## Part 2 (added 2026-11, deepening) — the operations addendum and a small ops kit

Part 1 above is unchanged. Part 2 uses the same enterprise knowledge agent. It adds money, limits, side effects and a small amount of real code. **Cost:** nothing. All code runs offline, with no API key and no network. **Time:** about 25 minutes for 2A and 45 minutes for 2B.

### 2A. Addendum to `design.md`

Add a section `## Operations addendum` with these parts.

1. **Money table.** Price each path from Part 1 (agent for all, multi-agent for all, your routed design) per question and per day. State the model, the input and output split, the price and the date you read it. Use the prices in lesson 4.5.
2. **Limits check.** At your peak, compute RPM, ITPM and OTPM and name the binding limit against the Start tier Sonnet 5.5 limits. State your assumed calls per question.
3. **Cost levers.** Choose which of caching, Batch, model tiering and budgets you use, and which you reject, each with a reason. For any caching you choose, say what is in the stable prefix and what goes at the end.
4. **Runtime.** State what is stored and where (session store, checkpoints), whether you draw a queue (and the trigger if you do not), and the stage limits: turn cap, your own wall-clock timer.
5. **Human in the loop.** Say which actions need a person (this agent is read-only, so argue whether any do) and what happens if nobody answers.
6. **Boundaries.** Three lines: who may call the agent, what the agent may reach, what the agent never holds.
7. **Reliability.** A table of at least four failures (your own 429, spend-cap 429, 529, refusal) with the degraded mode you pick for each, and the retry rule.
8. **Governance.** Which features you use that affect data retention or eligibility (for example Batch), and the question you would ask the interviewer about retention.
9. **What you could not rely on.** List at least two things you would state as guesses or questions because no official page backs them (for example a latency budget with numbers, or a failover recipe).

### 2B. Write `ops_kit.py` and `test_ops_kit.py` from blank files

Write `ops_kit.py` in plain Python 3.10 or newer, using only the standard library. Write `test_ops_kit.py` with plain `assert` statements that end by printing `all checks passed`. Run it with `python3 test_ops_kit.py`.

**Requirements.** `ops_kit.py` provides:

1. `PRICES` and `run_cost(model, input_tokens, output_tokens, cache_read_tokens=0)` for the models `"sonnet-5.5"`, `"opus-5.5"` and `"haiku-5.5"`, using the prices and cache-read multipliers in lesson 4.5. `input_tokens` is uncached input only. Returns US dollars.
2. `TokenBudget(daily_limit, warn_at=0.80)` with `charge(tenant, tokens)`. After adding the tokens, if the tenant's total for the day would be above `daily_limit`, return `"refuse"` and do not add them. Else add them and return `"downgrade"` if the total is at or above `warn_at * daily_limit`, otherwise `"ok"`. Tenants are tracked separately.
3. `classify_error(status, headers, body)` returning one of `"stop_and_alert"`, `"slow_down"`, `"wait:<seconds>"`, `"retry_budget"`, `"fail"`. The rules: a 429 whose `error.details.error_code` is `enforced_spend_limit_reached` is `stop_and_alert`; a 429 with `ramp_limit_exceeded` is `slow_down`; any other 429 with a `retry-after` header is `wait:` plus the header value; any other 429, and any 500, 504 or 529, is `retry_budget`; every other status is `fail`. Header names are lower case. `details` may be missing.
4. `Retryable` (an exception class) and `RetryBudget(ratio=0.10, max_attempts=3)` with `call(fn)`. `call` counts one request, runs `fn`, and on `Retryable` retries only if fewer than `max_attempts` attempts were made and `retries / requests` is below `ratio` (requests includes the current one). Otherwise it re-raises the last `Retryable`.
5. `NeedsReview` (an exception class) and `StepStore` with `run_once(run_id, step, action, *args)`. A finished step returns its stored result without acting. A step with a record that never finished raises `NeedsReview(key)` and does not act. A new step records itself as pending before acting, then records the result.
6. `safe_path(root, requested)` for a memory directory. It must reject (raise `ValueError`) a path that does not start with `/memories` as a whole segment, a path that escapes the root with `..`, and a path that escapes with URL-encoded dots. It decodes once only. It returns the resolved path otherwise.

**Constraints**

- Standard library only. No network, no API key, no real secrets. All data in your tests is invented.
- Do not copy the lab programs line by line. The lab versions are shorter and do less. Read your requirements and write to them.
- Keep each function under about 20 lines.

**How to check it works.** Your tests must pass and must include at least these cases. Expected values are given so you can check your own tests.

| Check | Expected |
|---|---|
| `run_cost("sonnet-5.5", 50_000, 5_000)` | 0.15 |
| `run_cost("opus-5.5", 10_000, 1_000)` | 0.06 |
| `run_cost("haiku-5.5", 100_000, 10_000)` | 0.015 |
| `run_cost("haiku-5.5", 0, 0, 100_000)` | 0.001 |
| `TokenBudget(1000)`: charge `"a"` 700, 150, 200, 150, 1; then `"b"` 10 | `ok`, `downgrade`, `refuse`, `downgrade`, `refuse`; then `ok` |
| `classify_error(429, {}, {"error": {"details": {"error_code": "enforced_spend_limit_reached"}}})` | `stop_and_alert` |
| `classify_error(429, {"retry-after": "30"}, {"error": {}})` | `wait:30` |
| `classify_error(529, {}, {})` | `retry_budget` |
| `classify_error(401, {}, {})` | `fail` |
| 100 calls to a `fn` that always raises `Retryable`, through one `RetryBudget` | `fn` is called 110 times in total, and each of the 100 calls raises |
| 100 calls to a `fn` that always succeeds | `fn` is called 100 times |
| `run_once` twice for the same step with an action that appends to a list | the list has one item, and the second call returns the stored result |
| `run_once` with an action that appends and then raises, called twice | the second call raises `NeedsReview` and the list has one item |
| `safe_path(root, "/memories/a/b.md")` with a temporary directory as root | a path inside the resolved root |
| `safe_path(root, "/memories/../x")`, `"/memories/%2e%2e/x"`, `"/etc/passwd"` | `ValueError` each |
| `safe_path(root, "/memories/%252e%252e/x")` | no error; a path inside the root (decoded once, so it is a plain folder name) |

Use `math.isclose` for the money checks. Use `tempfile.mkdtemp()` for the root.

Then add the Part 2 items to your self-grade in `rubric.md`. Read `solution.md` only after you have graded.

---

## Part 3 (added 2026-11, deepening) — integration guards and a design addendum

Part 3 uses the same enterprise knowledge agent. It covers lesson sections 4.6, 4.9, 4.10 and 4.14. **Cost:** nothing. Offline, standard library only, no key, no network. **Time:** about 20 minutes for 3A and 45 minutes for 3B. Part 3B imports `run_cost` from your own `ops_kit.py` from Part 2, so finish Part 2 first.

### 3A. Second addendum to `design.md`

Add a section `## Integration addendum` with these parts.

1. **Prompt or RAG.** The knowledge base is invented by you: choose its size in tokens. State which side of the 200,000-token line it is on, and price the two designs per question and per day with a stated model, price and date. If it is under the line, say what in the access rules could still force RAG. Write two questions you would ask about access and freshness, and label them as questions, since no page backs a recipe for them.
2. **RAG pipeline, if you keep it.** Chunk size, how many chunks you retrieve and how many you pass to the model, and where citations come from. Quote any improvement figure only with its source and the words "one vendor's dataset".
3. **Batch.** Name at least one job in this system that could use Batch and one that must not. For the first, say why 1-hour caching might help. Say what Batch does to data retention eligibility.
4. **Tools and MCP.** If the agent calls any MCP server over HTTP, write the authorization rules in one line each: what the server checks, what it returns on a missing token, a wrong audience and a missing scope, and what it does about an upstream API. If you use no MCP server, argue in two lines why not.
5. **Containment.** The isolation option you pick (sandbox runtime, Docker, gVisor, microVM) with its trade-off, the flags you require, and the one thing your egress allowlist does not stop.
6. **Seeing it run.** The telemetry settings, the spans you would look at to separate slow tools from waiting for a person, what you leave off by default and why, and your own alert guesses labelled as guesses.
7. **Multi-tenant.** The five isolation settings from the lesson, in your own words, and the cross-tenant test case.
8. **What you cut.** Two production layers from lesson 4.4 that you do not draw, each with the trigger that would add it.

### 3B. Write `guards.py` and `test_guards.py` from blank files

Write `guards.py` in plain Python 3.10 or newer, standard library plus `from ops_kit import run_cost`. Write `test_guards.py` with plain `assert` statements that ends by printing `all guards passed`. Run it with `python3 test_guards.py`.

**Requirements.** `guards.py` provides:

1. `make_batch(prefix, prompts, model, max_tokens, max_requests=100_000)`. It returns a list of batches. Each batch is a list of at most `max_requests` request dicts shaped `{"custom_id": ..., "params": {"model": ..., "max_tokens": ..., "messages": [{"role": "user", "content": <prompt>}]}}`. The ids are `f"{prefix}-{i:06d}"` where `i` counts up across all batches, so ids are unique everywhere. Raise `ValueError` if `max_tokens` is below 1, or if any id does not match `^[a-zA-Z0-9_-]{1,64}$` as a whole (a prefix with a space, or one that makes an id longer than 64 characters). No prompts gives an empty list.
2. `batch_saving(model, input_tokens, output_tokens, n)`. Dollars saved by sending `n` identical runs through a batch at 50 percent off instead of live, using `run_cost`.
3. `authorize(headers, query, claims, resource, needed_scopes, metadata_url)` returning a pair `(status, response_headers)`. Header names are lower case. The rules, in this order: a key `access_token` in `query` gives `(400, {})` (the spec page used in the lesson names no status for this, so say so in a comment); no bearer `authorization` header gives `(401, {"www-authenticate": 'Bearer resource_metadata="<metadata_url>"'})`; `claims` of `None` or an `aud` that is not `resource` gives `(401, {})`; any scope in `needed_scopes` missing from the space-separated `claims["scope"]` gives `(403, {"www-authenticate": 'Bearer error="insufficient_scope", scope="<missing scopes joined by a space>"'})` (the exact header layout is not in `resources.md`, so state that this layout is your choice); otherwise `(200, {})`.
4. `audit_container(cmd)`. Use `shlex.split`, not substring search. It returns a sorted list of problem strings. The eight required settings are `--cap-drop ALL`, `--security-opt no-new-privileges`, `--read-only`, `--tmpfs /tmp:rw,noexec,nosuid,size=100m`, `--network none`, `--memory 2g`, `--pids-limit 600`, `--user 1000:1000`. Each may be written `--flag value` or `--flag=value`. A missing flag, or a flag with a different value, adds the flag name (for example `"--memory"`). A `-v`, `--volume` or `--volume=` argument whose host path (the part before the first `:`) has a path segment named `.ssh`, `.aws` or `.config` adds `"mount:.ssh"`, `"mount:.aws"` or `"mount:.config"`. Report each problem once.

**Constraints**

- Standard library plus your own `ops_kit.py`. No network, no real key, no real token. Use invented placeholders such as `"Bearer abc"` in tests.
- Do not copy the lab programs. The lab versions are shorter and check substrings. Write to the requirements.
- Keep each function under about 25 lines.

**How to check it works.** Your tests must pass and include at least these cases.

| Check | Expected |
|---|---|
| `make_batch("night", ["a", "b", "c"], "claude-sonnet-5-5", 256)` | one batch of 3; ids `night-000000`, `night-000001`, `night-000002` |
| `make_batch("night", 250 prompts, ..., max_requests=100)` | three batches of sizes 100, 100, 50; all 250 ids unique; last id `night-000249` |
| `make_batch("night", [], ...)` | `[]` |
| `make_batch("bad id", ["a"], ...)`, `make_batch("x" * 60, ["a"], ...)`, `max_tokens=0` | `ValueError` each |
| `batch_saving("sonnet-5.5", 15_000, 5_000, 300)` | 12.0 (use `math.isclose`) |
| `authorize({}, {}, None, R, ["a"], M)` | `(401, {"www-authenticate": 'Bearer resource_metadata="M-value"'})` with your values |
| bearer header, `claims=None` | `(401, {})` |
| bearer header, `aud` is another server | `(401, {})` |
| claims scope `"a"`, needed `["a", "b", "c"]` | status 403; the header contains `scope="b c"` |
| claims scope `"a b"`, needed `["a", "b"]`, right audience | `(200, {})` |
| query has `access_token` | status 400, even with a good header and claims |
| `audit_container` on a command with all eight settings and `-v /srv/work:/workspace:ro` | `[]` |
| the same command written with `--memory=2g` and `--network=none` | `[]` |
| the same command with `--memory 20g` | `["--memory"]` |
| the same command plus `-v ~/.aws:/root/.aws:ro` | `["mount:.aws"]` |
| the same command with `--network host` | `["--network"]` |
| `audit_container("docker run --rm img")` | `['--cap-drop', '--memory', '--network', '--pids-limit', '--read-only', '--security-opt', '--tmpfs', '--user']` |

Then add the Part 3 items to your self-grade in `rubric.md`. Read `solution.md` only after you have graded.
