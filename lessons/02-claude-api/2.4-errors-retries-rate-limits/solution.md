Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.4 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and `debug.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the stock reorder agent

### A.1 Reference `reorder_agent.py`

The starter code (imports, `MODEL`, `STOCK`, `REORDERS`, `RETRY_LOG`, `TOOLS`, `_item`, `run_tool`) is unchanged and is not repeated here. Everything below goes under it.

```python
MAX_ATTEMPTS = 4        # hard stop 1: attempts per call
BASE_DELAY = 0.5        # seconds
MAX_DELAY = 8.0         # seconds: the cap on the computed backoff
MAX_TURNS = 6           # hard stop 2: requests that return a response
MAX_TOOL_FAILURES = 2   # failures in a row allowed for one tool
MAX_SECONDS = 30        # hard stop 3: time budget for the whole task


class RetriesExhausted(Exception):
    """A retryable error kept happening until attempts ran out."""


class LoopBudgetExceeded(Exception):
    """The loop hit a hard stop before a final answer."""


def is_retryable(exc):
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False                      # spend cap: retrying cannot work
    if isinstance(exc, anthropic.APIConnectionError):
        return True                       # no response: network or timeout
    if isinstance(exc, anthropic.APIStatusError):
        if exc.response.headers.get("x-should-retry") == "false":
            return False
        status = exc.status_code
        if status is None:                # e.g. a stream error event
            return False
        return status in (408, 409, 429) or status >= 500
    return False                          # unknown: treat as permanent


def wait_seconds(exc, attempt):
    response = getattr(exc, "response", None)
    if response is not None:
        try:
            return float(response.headers.get("retry-after"))
        except (TypeError, ValueError):
            pass                          # header absent or not a number
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)


def validate_input(name, tool_input):
    tool = next((t for t in TOOLS if t["name"] == name), None)
    if tool is None:
        raise ValueError(
            f"Unknown tool: {name}. Available tools: "
            f"{', '.join(t['name'] for t in TOOLS)}."
        )
    validator = Draft202012Validator(tool["input_schema"])
    problems = sorted(error.message for error in validator.iter_errors(tool_input))
    if problems:
        raise ValueError(
            f"Invalid input for {name}: {'; '.join(problems)}. "
            f"{name} needs {tool['input_schema']['required']}. "
            "Correct the input and call the tool again."
        )


def _log_failure(attempt, exc, delay, action):
    entry = {
        "attempt": attempt,
        "status": getattr(exc, "status_code", None),
        "request_id": getattr(exc, "request_id", None),
        "delay": delay,
        "action": action,
        "error_code": getattr(exc, "error_code", None),  # tells spend cap from rate limit
    }
    RETRY_LOG.append(entry)
    print(" ".join(f"{key}={value}" for key, value in entry.items()))


def _call_with_retry(client, sleep, clock, deadline, **request):
    for attempt in range(MAX_ATTEMPTS):
        try:
            return client.messages.create(**request)
        except anthropic.APIError as exc:
            if not is_retryable(exc):
                _log_failure(attempt + 1, exc, None, "not_retryable")
                raise
            if attempt == MAX_ATTEMPTS - 1:
                _log_failure(attempt + 1, exc, None, "gave_up")
                raise RetriesExhausted(
                    f"Gave up after {MAX_ATTEMPTS} attempts") from exc
            delay = wait_seconds(exc, attempt)
            if clock() + delay > deadline:
                _log_failure(attempt + 1, exc, None, "over_budget")
                raise LoopBudgetExceeded(
                    f"A wait of {delay:.1f} s would pass the "
                    f"{MAX_SECONDS} s budget") from exc
            _log_failure(attempt + 1, exc, delay, "retry")
            sleep(delay)


def run_agent(task, client, sleep=time.sleep, clock=time.monotonic):
    messages = [{"role": "user", "content": task}]
    deadline = clock() + MAX_SECONDS
    failures = {}                         # tool name -> failures in a row

    for _ in range(MAX_TURNS):
        if clock() > deadline:
            raise LoopBudgetExceeded(f"Over {MAX_SECONDS} seconds")
        response = _call_with_retry(client, sleep, clock, deadline,
                                    model=MODEL, max_tokens=1024,
                                    tools=TOOLS, messages=messages)
        if response.stop_reason != "tool_use":
            return next((b.text for b in response.content if b.type == "text"), "")

        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                validate_input(block.name, block.input)
                content, is_error = json.dumps(run_tool(block.name, block.input)), False
                failures[block.name] = 0
            except Exception as exc:
                content, is_error = str(exc), True
                failures[block.name] = failures.get(block.name, 0) + 1
            tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                 "content": content, "is_error": is_error})

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

        for name, count in failures.items():
            if count >= MAX_TOOL_FAILURES:
                raise LoopBudgetExceeded(f"{name} failed {count} times in a row")

    raise LoopBudgetExceeded(f"No final answer after {MAX_TURNS} turns")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python reorder_agent.py "your task"')
    real_client = anthropic.Anthropic(max_retries=0, timeout=60.0)  # we own the retries
    try:
        print(run_agent(sys.argv[1], real_client))
    except (RetriesExhausted, LoopBudgetExceeded) as exc:
        print("REORDERS:", REORDERS)
        print("RETRY_LOG:", RETRY_LOG)
        raise SystemExit(f"Stopped: {type(exc).__name__}: {exc}")
    print("REORDERS:", REORDERS)
    print("RETRY_LOG:", RETRY_LOG)
```

### A.2 Expected output of `check_offline.py`

Every line that starts with `PASS` or `FAIL` starts with `PASS`. There are 46 such lines: 1a to 1k (11), 1l four times, then 2a six times, 2b three times, 2c three times, 2d four times, 2e twice, 2f twice, 2g four times, 2h twice, 2i once, 2j twice and 2k twice. Between them you see the log lines printed by `_log_failure`, for example:

```text
attempt=1 status=529 request_id=req_fake_0001 delay=0.6131... action=retry error_code=None
attempt=2 status=None request_id=None delay=1.0822... action=retry error_code=None
attempt=1 status=429 request_id=req_fake_0001 delay=3.0 action=retry error_code=None
```

### A.3 The reasoning for each decision

**`is_retryable` is the lesson's function, including its `status is None` guard.** The guard returns `False` for an error with no status, such as a stream error event, so the comparison `status >= 500` never sees `None`. The exercise did not ask for a new policy. It asked you to rebuild the same one without the page in front of you. The order of the checks is the part to get right. The spend cap is tested first, because it is a kind of `RateLimitError` with status 429 and would pass the status test further down. The `x-should-retry` header is tested before the status, because the docs say to retry a 500 only if that header is not `false`. The last line returns `False`, so an error the code does not know is treated as permanent. The docs say the set of error codes can grow.

**If `anthropic.EnforcedSpendLimitReachedError` does not exist in your SDK**, test the code instead: `getattr(exc, "error_code", None) == "enforced_spend_limit_reached"`. The lesson gives both forms. Both pass the checks.

**`wait_seconds` tries `float(...)` and falls back.** The SDK source reads three forms (lesson 3.10): `retry-after-ms`, then `retry-after` as float seconds, then an HTTP date. This answer reads only plain seconds, so an HTTP-date or `-ms` value falls back to backoff. Not every 429 carries the header either. So there are three cases to survive: no response at all, no header, and a header that is not a plain number. `float(None)` raises `TypeError` and `float("soon")` raises `ValueError`. Catching those two, and only those two, covers all three cases with the backoff formula. This is the same fallback as the lesson's Part 1, written a little more compactly.

**The cap is applied before the jitter.** `min(MAX_DELAY, ...)` first, then `+ random.uniform(0, 0.25)`. The largest computed wait is therefore 8.25 seconds, which is what check 1g allows. The cap does not apply to `retry-after`. When the API says how long to wait, the code obeys, and the time budget is what protects you from a very long value.

**`validate_input` uses the tool's own `input_schema`.** The schema you send to the model and the rule you enforce are then the same object. `iter_errors` collects every problem, and `sorted` makes the order stable. The message names the tool, lists the problems, repeats what the tool needs and says what to do next. The model reads this text, so it must tell the model how to correct the call.

**It raises `ValueError`, not the library's own error.** The loop catches any exception from the `try` block anyway. A plain `ValueError` with your own message means the model never sees raw library output that you did not write.

**Validation and `run_tool` share one `try`.** Both failures have the same outcome: one `tool_result` with `is_error` set to true, and one more failure counted for that tool. The model does not need to know which layer refused the call. It needs to know what to fix.

**Why validation matters with this `run_tool`.** The starter `run_tool` reads `tool_input["quantity"]` directly. Without `validate_input`, a missing `quantity` would raise `KeyError`, and `str(KeyError("quantity"))` is just `'quantity'`. That tells the model nothing. Check 2g looks for an error text longer than 20 characters for this reason.

**The log is written before the action, for every failed attempt.** The team advice is to log the request ID, attempt number, delay and status on every failure. The lesson's prototype logs only before a wait, so the last failure and the permanent ones leave no line of their own. Here each branch logs first and then raises or sleeps. The `action` field answers the question a person reading the log has: what did the code do about it?

**The log holds six small values and nothing else.** The sixth, `error_code`, is what lets a person reading the log tell a spend-cap 429 (`enforced_spend_limit_reached`, never retried) from an ordinary rate-limit 429 (retried), which share the same status. No task text, no messages, no headers, no key. The team advice is never to log the API key or full prompts. `getattr(exc, ..., None)` is used because a connection error has no status and no request ID.

**The retrying call takes `client`, `sleep`, `clock` and `deadline` as arguments.** Nothing is global, so each test can pass its own fake client and fake clock. The function name starts with an underscore because the checks drive it only through `run_agent`.

**The deadline is computed once, as an absolute time.** `deadline = clock() + MAX_SECONDS` at the start. Both checks then compare against the same value: `clock() > deadline` at the top of a turn, and `clock() + delay > deadline` before a wait. Check 2f shows why the second one must look at time already spent: two waits of 12 seconds are allowed, and the third would end at 36 seconds, so it is refused.

**Refusing a wait raises `LoopBudgetExceeded`, not `RetriesExhausted`.** The attempts did not run out. The time did. A caller that catches the exception by name learns which limit was hit. The last real error is still attached with `from exc`.

**What the time budget still does not cover.** One call can take up to the client `timeout`, 60 seconds here, which is longer than the whole budget. To make the budget strict you would also lower the timeout. The lesson lists this limit, and the exercise did not ask you to close it.

**Failures are counted in a dictionary keyed by tool name.** A success sets that tool's entry to 0. A failure adds 1. Other tools' entries are not touched. Check 2i fails with a single shared counter: two different tools fail once each, one after the other, and a shared counter would reach 2 and stop a run that the model was about to finish.

**The failure check comes after both `append` lines.** `messages` is then in a valid state when the exception is raised: every `tool_use` has its `tool_result`.

**The loop ends with `raise`, not `break`.** `run_agent` returns from inside the loop when the model is done. If the `for` loop finishes by itself, the model still wanted tools after `MAX_TURNS` responses, so the only thing left to do is raise. A caller cannot take a capped run for a finished one.

**`except anthropic.APIError`, not `except Exception`.** Check 2k sends a `TypeError` through the fake. It reaches the caller unchanged after one request. A bug in your own code is not a transient failure, and retrying it four times only hides it under the name `RetriesExhausted`.

**The script builds the client with `max_retries=0` and `timeout=60.0`.** This is Design A. With the SDK default of two retries, each of your four attempts could be three real attempts, and your log would show only a third of the requests. The timeout replaces the default of 10 minutes.

**The script catches only the two named exceptions.** They are the expected ways for a run to stop, so one line is enough. A 401 or a spend-cap error is left as a traceback on purpose. It carries the status and request ID, and it needs a person.

### A.4 Known limits of this answer

These are outside this topic or outside the exercise. Do not fix them now.

- There is no token budget. Topic 2.6 teaches how to count tokens.
- `x-should-retry: true` is not treated specially. The lesson's policy acts only on `false`.
- A negative or absurdly large `retry-after` value is passed through. The time budget catches the large case. A negative value would make `time.sleep` raise.
- A `retry-after` wait gets no jitter. Many clients told to wait the same number of seconds will come back together.
- `str(exc)` is sent to the model for any exception, including ones you did not write. In this file every exception text is safe. In a real tool, check that an error text can never contain a secret (topic 1.6).
- Stop reasons other than `tool_use` all return text, as in the lesson's prototype. Your 2.2 exercise handled them properly. In a real agent you would keep that handling.
- Streaming is not used. The SDK does not retry an error inside a stream, so a loop that streams needs its own decision there (topic 2.5).

---

## Part B — Debug task: the nightly changelog summariser

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The spend-cap `except` line can never run, so the spend cap is retried | `except anthropic.RateLimitError` is placed above `except anthropic.EnforcedSpendLimitReachedError` | 4 (wrong order), which causes 3 (retrying the spend-cap 429) |
| 2 | Every error that is not a 400 or a 429 is retried, including bugs | `except Exception as exc:` with the comment "assume it is temporary" | 2 |
| 3 | The `retry-after` header is never read | `wait_seconds(attempt)` takes no error and always computes a backoff | 5 |

### B.2 Why each symptom appears

**Symptom 1 — the spend cap that looked like rate limiting.** `EnforcedSpendLimitReachedError` is a subclass of `RateLimitError`. Python tries `except` lines from top to bottom and takes the first that matches. The `RateLimitError` line is first and it matches a spend-cap error, so the code sets `failure` and goes on to wait and retry. The line written for the spend cap is never reached. The docs say a spend-cap 429 fails until access resumes, so all four attempts failed, and the final error said `RetriesExhausted`. The real cause was pushed down into the chained traceback. The log showed `status=429`, which looks the same as an ordinary rate limit, because the log line does not print the error code.

**Symptom 2 — the revoked key and the typing mistake.** A 401 is not a `RateLimitError` or a `BadRequestError`, so it falls to `except Exception`. The comment says "assume it is temporary". A bad key is permanent, so four requests were sent where one was enough. The same line catches a `TypeError`, which is not an API error at all. In both cases the caller gets `RetriesExhausted`, a name that says "the API was unavailable", when the truth was "your key is wrong" or "your code is wrong".

**Symptom 3 — the 6 seconds nobody waited.** `wait_seconds` never sees the error, so it cannot read the response headers. It always returns the computed backoff: about 0.5, 1 and 2 seconds. That is 3.5 to 4.25 seconds in total, less than the 6 seconds the API asked for. All four attempts landed inside the window in which the API had already said it would refuse them.

### B.3 Fixed code

`wait_seconds` and `call_with_retry` change, and `is_retryable` is new. The constants, `RetriesExhausted`, `summarise` and the `__main__` block stay as they were.

```python
def is_retryable(exc):                                        # fixes 1 and 2
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False                      # spend cap first: it is also a 429
    if isinstance(exc, anthropic.APIConnectionError):
        return True                       # no response: network or timeout
    if isinstance(exc, anthropic.APIStatusError):
        if exc.response.headers.get("x-should-retry") == "false":
            return False
        status = exc.status_code
        if status is None:                # e.g. a stream error event
            return False
        return status in (408, 409, 429) or status >= 500
    return False


def wait_seconds(exc, attempt):                               # fix 3
    """retry-after when the response has it, else backoff with a cap and jitter."""
    response = getattr(exc, "response", None)
    if response is not None and response.headers.get("retry-after"):
        return float(response.headers["retry-after"])
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)


def call_with_retry(client, sleep=time.sleep, **request):
    for attempt in range(MAX_ATTEMPTS):
        try:
            return client.messages.create(**request)
        except anthropic.APIError as exc:                     # fix 2: SDK errors only
            if not is_retryable(exc):
                raise                                         # fixes 1 and 2: at once
            if attempt == MAX_ATTEMPTS - 1:
                raise RetriesExhausted(
                    f"Gave up after {MAX_ATTEMPTS} attempts") from exc
            delay = wait_seconds(exc, attempt)                # fix 3: pass the error
            print(f"attempt={attempt + 1} "
                  f"status={getattr(exc, 'status_code', None)} "
                  f"request_id={getattr(exc, 'request_id', None)} "
                  f"wait={delay:.2f}s")
            sleep(delay)
```

Note: this `wait_seconds` leaves out the lesson's `try` / `except (TypeError, ValueError)` around `float(...)` on purpose, to keep the fix to the planted fault. The debug scenarios only send numeric `retry-after` values. In your own code, keep the fallback from A.1.

### B.4 Expected output after the fix

```text
$ python repro.py 1
raised: FakeEnforcedSpendLimitReachedError - fake HTTP 429
requests made: 1
waits: []

$ python repro.py 2a
raised: FakeAuthenticationError - fake HTTP 401
requests made: 1
waits: []

$ python repro.py 2b
raised: TypeError - create() got an unexpected keyword argument 'max_token'
requests made: 1
waits: []

$ python repro.py 3
attempt=1 status=429 request_id=req_fake_0001 wait=6.00s
result: Summary ready.
requests made: 2
waits: [6.0]

$ python repro.py 4
attempt=1 status=529 request_id=req_fake_0001 wait=0.63s
attempt=2 status=None request_id=None wait=1.17s
result: Summary ready.
requests made: 3
waits: [0.63, 1.17]
```

The decimals in scenario 4 differ on every run.

### B.5 The reasoning for each fix

**Fix 1: test for the spend cap before anything that also matches it.** The smallest possible fix is to move the `EnforcedSpendLimitReachedError` line above the `RateLimitError` line. That is correct, and scenario 1 then passes. The reference answer goes one step further and replaces the chain of `except` lines with one `is_retryable` function, because fault 2 needs the same decision made properly. Either way the rule is the one from the lesson: put the narrower class first.

**Fix 2: catch SDK errors only, and decide which are retryable.** `except anthropic.APIError` leaves a `TypeError` alone, so it reaches the caller as itself. Inside, `is_retryable` says yes only to connection errors, timeouts, 408, 409, 429 and 5xx. A 401 is re-raised at once with a bare `raise`, so the caller sees the original exception, with its status and request ID.

A tempting wrong fix is to delete the `except Exception` branch and stop there. Scenarios 2a and 2b then pass, and scenario 4 breaks: a 529 and a dropped connection are no longer retried, and the job has lost the one thing it did well. This is why scenario 4 is in the list. A second tempting fix is to add `except anthropic.AuthenticationError: raise` above the catch-all. That fixes the one error someone reported and leaves 403, 404, 413 and every bug still retried. The fault is the default. "Retry unless I know it is permanent" should be "re-raise unless I know it is transient".

**Fix 3: give `wait_seconds` the error, and prefer the header.** The function now reads `retry-after` from the response and uses the backoff only when the header is absent. `getattr(exc, "response", None)` is needed because a connection error has no response. In scenario 3 the code waits 6 seconds once and the second attempt succeeds: two requests where the buggy version made four and failed.

**The answer to task question 5.** After the reference fix, a 500 with `x-should-retry: false` is re-raised at once, because `is_retryable` checks the header before the status. The buggy code retried it, like everything else. If your fix kept the `except` chain, look at whether any line reads that header. If none does, your job still retries a 500 that the API said not to retry. That is not one of the three planted faults, but it is part of doing fix 2 fully: once you stop retrying everything, you take on the whole rule for what to retry, and the docs' rule includes that header.

**What was not a fault.** The client is built with `max_retries=0` and a 60-second timeout, which is Design A done correctly. `MAX_ATTEMPTS` bounds the retries, and a named exception is raised when they run out, with the last real error attached. The backoff formula doubles, has a cap and has jitter. The log line has the attempt, status, request ID and delay. `sleep` is passed in so that tests do not wait. The `except anthropic.BadRequestError: raise` line was correct, and the new code covers the same case. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all five scenarios give the outputs in the second table in `debug.md`. A version that keeps a chain of `except` lines is fine, as long as the spend cap comes before `RateLimitError`, nothing catches plain `Exception`, and `wait_seconds` reads the header. If you also added the error code to the log line, that is an improvement: it is exactly what the on-call engineer in symptom 1 was missing.

### B.7 The fourth fault: the order poster (added 2026-11, deepening)

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 4 | The idempotency key is new on every call, so a repeat never finds its stored result | `key = uuid.uuid4().hex` in `run_write_tool_once` | 13 (retrying a write tool), caused by a key that is not stable (the debug scenario is a replay of the same `tool_use` id) |

**Why symptom 4 appears.** The function does check `STORED` before it runs the tool. The check can never succeed, because the key is a fresh random value each time. So the first call stores its result under key A, the repeat looks for key B, finds nothing, posts the order again and stores it under B. That is two orders and two stored entries for one `tool_use` id, which is what the symptom says. The text of the two results is the same, so the repeat looked harmless in a log that compared results only.

**The fix.** One line:

```python
    key = block_id                      # stable: the same tool_use id gives the same key
```

Output after the fix: `same result text: True`, `orders created: 1`, `stored entries: 1`.

**What this fix covers.** The scenario is a replay: after the crash the job re-sends the saved `tool_use` blocks, so `toolu_1` comes again with the same id. `key = block_id` fixes that replay. It is not the full fix for a write tool under lesson 3.11. When the model itself re-issues a call, the new block has a NEW `tool_use` id, and a `block_id` key would let a second order through. The full fix for a write tool is a business key built from the fields that make two orders different, for example `key = f"{name}:{tool_input['sku']}"`. Include every field that matters: if two orders for the same SKU with different quantities are really different orders, the key needs the quantity too, and a key with a missing field merges different writes into one.

**The reasoning.** An idempotency key has one job: to be the same on every repeat of the same logical operation. A "unique key per call" is the opposite of that. It feels safe because uniqueness sounds like a good property, which is why this mistake is natural. The key must come from something that is stable across repeats: the `tool_use` block `id` (stable for a replay of the same block, and stored in the transcript so it survives a resume) or a business key such as an order number or the `name:sku` key above. The block id is enough for a replay, or for a read-only or harmless tool. A business key is needed when the same order might arrive under a different `tool_use` id, for example after the model decides again. (Lesson sections 3.11 and Part 4, team advice.)

**Stretch answer.** Call `run_write_tool_once("toolu_9", "post_order", {"sku": "SKU-100", "quantity": 20})` after the replay. With `key = block_id` it creates a second order (`orders created: 2`). With the business key it returns the stored result and `orders created` stays 1.

**Answer to task question 5.** The runner stores a result only after `post_order` returns. If the call times out inside the service, the order may have been created while `STORED` has no entry, so a retry posts a second one. The lesson's answer: do not auto-retry a write tool after a timeout unless it is idempotent, and pass the key to the service so that the service itself ignores a repeat. Whether a given service supports that is up to the service. The runner can only protect against repeats that it can see.

---

## Part C — Exercise Part B: `resilience_kit.py` (added 2026-11, deepening)

### C.1 Reference `resilience_kit.py`

```python
"""resilience_kit.py: pieces for long, shared, restartable runs. Learning prototype."""
import json
import os
import time

import anthropic

MIN_RATE = 0.01


class RetriesExhausted(Exception):
    """A retryable error kept happening until attempts ran out."""


class RetryBudgetEmpty(Exception):
    """The shared retry allowance is used up."""


class RetryBudget:
    def __init__(self, capacity, refill_per_success):
        self.capacity, self.refill = capacity, refill_per_success
        self.tokens = capacity

    def try_spend(self):
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False

    def record_success(self):
        self.tokens = min(self.capacity, self.tokens + self.refill)


def call_with_budget(fn, budget, is_retryable, wait, sleep, max_attempts=4):
    for attempt in range(max_attempts):
        try:
            result = fn()
        except Exception as exc:
            if not is_retryable(exc):
                raise                                   # permanent: at once, spend nothing
            if attempt == max_attempts - 1:
                raise RetriesExhausted(f"Gave up after {max_attempts} attempts") from exc
            if not budget.try_spend():
                raise RetryBudgetEmpty("No retry budget left") from exc
            sleep(wait(exc, attempt))
        else:
            budget.record_success()
            return result


class TokenBucket:
    def __init__(self, capacity, rate, clock=time.monotonic):
        self.capacity, self.rate, self.clock = capacity, rate, clock
        self.tokens, self.last = capacity, clock()

    def take(self, cost=1):
        if cost > self.capacity:
            raise ValueError("cost is larger than the bucket")
        now = self.clock()
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= cost:
            self.tokens -= cost
            return 0.0
        return (cost - self.tokens) / self.rate         # nothing is taken

    def slow_down(self, factor=0.5):
        self.rate = max(self.rate * factor, MIN_RATE)

    def speed_up(self, step, ceiling):
        self.rate = min(self.rate + step, ceiling)


class ToolRunner:
    def __init__(self, run_tool, write_tools):
        self.run_tool, self.write_tools = run_tool, set(write_tools)
        self.done, self.executions = {}, []

    def run(self, block_id, name, tool_input):
        if block_id in self.done:
            return self.done[block_id]                  # a repeat: no second execution
        self.executions.append(block_id)                # an attempt counts, even a failed one
        result = json.dumps(self.run_tool(name, tool_input))
        if name in self.write_tools:
            self.done[block_id] = result                # only after success, only writes
        return result

    def pending(self, ids):
        return [i for i in ids if i not in self.done]

    def export(self):
        return {"done": dict(self.done)}

    def restore(self, state):
        self.done.update(state["done"])


def save_state(path, state):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(state, f)
    os.replace(tmp, path)                               # one-step swap


def load_state(path):
    if not os.path.exists(path):
        return None
    with open(path) as f:
        return json.load(f)


def next_action(response):
    reason = response.stop_reason
    if reason == "tool_use":
        return "run_tools"
    if reason == "end_turn":
        return "finish"
    if reason == "refusal":
        return "refuse"
    if reason == "pause_turn":
        return "resend"
    if reason == "max_tokens":
        if any(getattr(b, "type", None) == "tool_use" for b in response.content):
            return "raise_max_tokens"
        return "truncated"
    if reason == "model_context_window_exceeded":
        return "truncated"
    return "other"


def is_context_overflow(exc):
    return (isinstance(exc, anthropic.BadRequestError)
            and "prompt is too long" in str(getattr(exc, "api_message", "")).lower())


def truncate_result(value, limit):
    if len(value) <= limit:
        return value
    return value[:limit] + f"... [truncated {len(value) - limit} characters]"
```

### C.2 Expected output of `check_kit.py`

45 lines, all `PASS`, with nothing printed between them: 1a to 1c (3), 2a to 2h (8), 3a to 3i (9), 4a to 4g (7), 5a to 5d (4), 6a to 6h (8) and 7a to 7f (6).

### C.3 The reasoning for each decision

**The last attempt spends no token.** The budget exists to stop retries. A last attempt that fails is not followed by a retry, so there is nothing to pay for. Checking the attempt count first also means `RetriesExhausted` and `RetryBudgetEmpty` mean different things: the first says this call used its own limit, the second says the whole process used the shared one. Check 2e (tokens 2, not 1) fails if you spend before you check.

**A permanent error spends nothing and is raised unchanged.** It is not a retry, and the caller needs the original exception with its status and request ID (lesson 3.12 and the rule "client errors should not be retried"). The `except Exception` here is safe only because `is_retryable` is injected and decides first. In Part A the retry code catches `anthropic.APIError` instead. Both ways keep a bug from being retried: here the caller's `is_retryable` must say no to it, as the check's `ValueError` case shows.

**Success refills the budget.** `record_success` is what makes the budget "a bucket" and not a lifetime counter. During an outage nothing succeeds, so tokens drain and retries stop. When the service recovers, successes give tokens back slowly. That is the AWS idea in section 3.12, in four lines.

**`take` returns a wait instead of sleeping.** A function that only computes can be tested with a fake clock and no waiting. The caller chooses how to wait: `time.sleep`, `asyncio.sleep`, or putting the job back on a queue. A bucket that sleeps inside forces one of these on everyone. It also lets the caller see the wait before committing to it, for example to compare it with a deadline.

**A refused `take` removes nothing.** If it consumed tokens while telling you to wait, the caller would pay twice when it came back. Check 3b calls `take` twice and expects 1.0 both times.

**`speed_up` takes a step and a ceiling.** The docs' advice for ramp limits is to hold traffic where requests succeed and increase by at most one step per minute. A step with a ceiling is a direct copy of that. A factor, such as doubling, can jump past the level that works. `slow_down` and `speed_up` together give a rate that follows the API: shrink on a 429, creep back up while things succeed. When to call `speed_up` (for example once per quiet minute) is your policy and is not in the checks.

**`MIN_RATE` stops the bucket from stalling.** Without a floor, repeated `slow_down` calls head towards zero, and `(cost - tokens) / rate` becomes enormous or divides by zero.

**`ToolRunner` counts an attempt before it runs the tool.** `executions` answers "how many times did we call the tool?", and a call that raised is still a call. A write that raised is not stored, so a replay of the same block runs again because nothing was stored. That is what check 4e shows for `t3`. A corrected call from the model has a new id (the tool-use docs say Claude calls again "with a new tool_use block", resources fact 38), so it is a fresh call and is not helped or blocked by `done`. The risk is in the unclear cases, a timeout in particular, and that is task question 3.

**`block_id` covers replays only.** This runner stops the same saved block running twice. A production write tool also needs a business key (lesson 3.11), built from every field that makes two writes different, for example `f"{name}:{tool_input['sku']}"` for an order tool. Without it a re-issue with a new id runs again. With a key that misses a field (`None`), different writes merge into one and real writes are skipped. To add it here, build `key = f"{name}:{...}"` for names in `write_tools` and use `key` in place of `block_id` for `done`. The check script tests only the `block_id` behaviour.

**Reads are never stored.** They are safe to repeat, and storing them would hand back stale data.

**`export` and `restore` go through plain JSON.** The check sends the state through `json.dumps` and `json.loads` before `restore`, so a state that cannot be written to disk fails there. Results are stored as text for that reason.

**`save_state` writes a temporary file and renames it.** `os.replace` swaps the finished file over the old one. A crash during `json.dump` leaves the old state intact and a stray `.tmp` file, never half a state. Check 5c is about the success path leaving no `.tmp`.

**`next_action` checks for a `tool_use` block, not just the stop reason, on `max_tokens`.** A reply cut off by the token limit while it held a tool call is useless and needs a larger `max_tokens`. A reply cut off in plain text is "truncated", a different fate. A refusal is its own branch: it is a normal 200, so nothing else in the loop would notice it. `getattr(b, "type", None)` is used so that a block with no `type` does not crash the router.

**`is_context_overflow` tests the class first.** It then looks for the text, and the text is a hint because it is unstable (lesson 3.16). A 413 is a different error about bytes, and the check says so. The `getattr` with a default keeps a strange error from raising inside an error handler.

**`truncate_result` says how much it cut.** The model, and the person reading the transcript, can see that the result is not whole. A silent cut is a quiet source of wrong answers.

### C.4 Answers to the three written questions

1. The last attempt will not be followed by a retry, so a token would be wasted. A permanent error would not be retried either, so spending would drain the shared allowance on failures that no retry could fix. Both rules keep the budget for what it is for: pacing real retries.
2. A function that returns the wait can be tested with a fake clock and no sleeping, and it works with any waiting style: sync, async or a queue. It also lets the caller compare the wait with a deadline before it commits. (Any two such points are fine.)
3. (Re-issue part) A re-issued call arrives with a NEW `tool_use` id, so `done` does not recognise it and the write runs again. A business key built from the fields that identify the operation (for example `f"{name}:{tool_input['sku']}"`) would stop it. (Failure part) A timeout in the middle of a write: the service may have done the work while `done` has no entry. What to do: pass the key to the service so it can ignore repeats, and do not auto-retry a write after a timeout unless it is idempotent (lesson 3.11). A crash between `run_tool` returning and the result being saved is the same case. Another valid answer: a tool with a side effect you did not record in `done`.

### C.5 Known limits of this answer

- `RetryBudget`, `TokenBucket` and `ToolRunner` live in one process. Ten workers each have their own copy. Sharing needs a shared store, which the lesson does not cover.
- `TokenBucket` is not thread-safe or task-safe. In async code you would need a lock, as the lab's version has.
- `call_with_budget` uses `except Exception`. That is acceptable only because the caller supplies `is_retryable`. A caller who passes `lambda exc: True` re-creates mistake 2.
- `next_action` does not read `stop_details`. A refusal handler must still read it and show the text, not parse it.
- Nothing here connects the pieces to the Part A loop. Doing that is a good next exercise.
