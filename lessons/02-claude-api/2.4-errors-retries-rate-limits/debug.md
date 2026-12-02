Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_summariser.py`, `repro.py` and the outputs stated for them.

# 2.4 Debug task — the nightly changelog summariser

A colleague wrote this job and says it is finished. It runs every night, sends a changelog to the model and stores a two-sentence summary. On a normal night it works, and it does survive a short overload. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. A second, smaller file at the end of this task (added 2026-11, deepening) has **1 more planted fault**, so the whole task has 4.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.**

- Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `buggy_summariser.py` imports `anthropic`, so the package must be installed.
- Copy `fake_api.py` from lab step 3 into the folder you work in.
- The code uses `anthropic.EnforcedSpendLimitReachedError`. You checked in lab step 0 that this name exists in your SDK. If it does not, this task cannot be run as written. Read the code and reason about it on paper.

All data is synthetic.

---

## The code

Save this as `buggy_summariser.py`.

```python
"""Nightly changelog summariser. Learning prototype."""
import random
import sys
import time

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_ATTEMPTS = 4     # attempts per call
BASE_DELAY = 0.5     # seconds
MAX_DELAY = 8.0      # seconds: the cap

CHANGELOG = (  # synthetic data
    "v2.4.0: added export to CSV. Fixed a crash when the cart is empty. "
    "v2.4.1: faster search. Removed the old login page. "
    "v2.4.2: fixed wrong totals for orders with a discount code."
)


class RetriesExhausted(Exception):
    """A temporary error kept happening until attempts ran out."""


def wait_seconds(attempt):
    """Exponential backoff with a cap and jitter."""
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)


def call_with_retry(client, sleep=time.sleep, **request):
    for attempt in range(MAX_ATTEMPTS):
        try:
            return client.messages.create(**request)
        except anthropic.RateLimitError as exc:
            failure = exc      # rate limited: wait, then try again
        except anthropic.EnforcedSpendLimitReachedError:
            raise              # monthly spend cap: retrying cannot work
        except anthropic.BadRequestError:
            raise              # our request is wrong: retrying cannot work
        except Exception as exc:
            failure = exc      # anything else: assume it is temporary
        if attempt == MAX_ATTEMPTS - 1:
            raise RetriesExhausted(
                f"Gave up after {MAX_ATTEMPTS} attempts") from failure
        delay = wait_seconds(attempt)
        print(f"attempt={attempt + 1} "
              f"status={getattr(failure, 'status_code', None)} "
              f"request_id={getattr(failure, 'request_id', None)} "
              f"wait={delay:.2f}s")
        sleep(delay)


def summarise(changelog, client, sleep=time.sleep):
    response = call_with_retry(
        client, sleep=sleep, model=MODEL, max_tokens=300,
        messages=[{"role": "user", "content":
                   "Summarise this changelog in two sentences:\n\n" + changelog}],
    )
    return next((b.text for b in response.content if b.type == "text"), "")


if __name__ == "__main__":
    real_client = anthropic.Anthropic(max_retries=0, timeout=60.0)  # we own the retries
    print(summarise(CHANGELOG, real_client))
```

---

## The symptoms

These are written as bug reports from made-up colleagues. They describe what was seen, not the cause.

**Symptom 1.** "On the 28th the job failed every night until the end of the month. Each night it logged three lines with `status=429`, then ended with `RetriesExhausted: Gave up after 4 attempts`. The on-call engineer read that as normal rate limiting and waited for it to clear. It never did. Days later someone opened the full traceback and found a 429 whose message began `You have reached your API usage limits`."

**Symptom 2.** "Someone revoked the job's API key by mistake. The job did not fail fast. It made four requests, waited between them, and then reported `RetriesExhausted: Gave up after 4 attempts`. The alert said nothing about the key. A week later a developer misspelt a keyword argument in the `summarise` call. The same thing happened: four attempts, three waits, and `RetriesExhausted`, for what was a typing mistake."

**Symptom 3.** "During a busy hour the job got a 429. The response had a `retry-after` header that said 6 seconds. Our log shows waits of about 0.5, 1 and 2 seconds, three more 429s, and then `RetriesExhausted`. If the job had waited 6 seconds once, the second attempt would have worked."

---

## Reproduce the symptoms offline (free)

Save this as `repro.py` in the same folder.

```python
"""Reproduces the symptoms with scripted failures. No API calls, no cost."""
import sys

import buggy_summariser as app
from fake_api import FakeClient, connection_error, reply, status_error, text

OK = reply("end_turn", text("Summary ready."))
waits = []


class BusyClient:
    """Rate limited until 6 simulated seconds have been waited."""
    def __init__(self):
        self.calls = 0
        self.messages = self

    def create(self, **kwargs):
        self.calls += 1
        if sum(waits) < 6:
            raise status_error(429, headers={"retry-after": "6"})
        return OK


scenario = sys.argv[1] if len(sys.argv) > 1 else ""

if scenario == "1":
    client = FakeClient([status_error(429, error_code="enforced_spend_limit_reached")],
                        repeat_last=True)
elif scenario == "2a":
    client = FakeClient([status_error(401)], repeat_last=True)
elif scenario == "2b":
    client = FakeClient(
        [TypeError("create() got an unexpected keyword argument 'max_token'")],
        repeat_last=True)
elif scenario == "3":
    client = BusyClient()
elif scenario == "4":
    client = FakeClient([status_error(529), connection_error(), OK])
else:
    raise SystemExit("Usage: python repro.py 1|2a|2b|3|4")

try:
    print("result:", app.summarise(app.CHANGELOG, client, sleep=waits.append))
except Exception as exc:
    print("raised:", type(exc).__name__, "-", exc)
print("requests made:", client.messages.calls)
print("waits:", [round(w, 2) for w in waits])
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2a
python repro.py 2b
python repro.py 3
python repro.py 4
```

**With the code as given**, you should see this. Each run also prints its `attempt=` log lines first.

| Scenario | `raised:` or `result:` line | Requests made | Waits |
|---|---|---|---|
| 1 | `raised: RetriesExhausted - Gave up after 4 attempts` | 4 | three, about 0.5, 1, 2 |
| 2a | `raised: RetriesExhausted - Gave up after 4 attempts` | 4 | three, about 0.5, 1, 2 |
| 2b | `raised: RetriesExhausted - Gave up after 4 attempts` | 4 | three, about 0.5, 1, 2 |
| 3 | `raised: RetriesExhausted - Gave up after 4 attempts` | 4 | three, about 0.5, 1, 2 |
| 4 | `result: Summary ready.` | 3 | two, about 0.5, 1 |

Scenario 4 is not a symptom. It is the behaviour that already works: a short overload and one dropped connection are retried, and the job finishes. It must still work after your fixes.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_summariser.py`. Keep the constants, `summarise` and the `__main__` block as they are.
3. Prove each fix by running all five scenarios again.

**When all three are fixed, you should see:**

| Scenario | `raised:` or `result:` line | Requests made | Waits |
|---|---|---|---|
| 1 | `raised: FakeEnforcedSpendLimitReachedError - fake HTTP 429` | 1 | none |
| 2a | `raised: FakeAuthenticationError - fake HTTP 401` | 1 | none |
| 2b | `raised: TypeError - create() got an unexpected keyword argument 'max_token'` | 1 | none |
| 3 | `result: Summary ready.` | 2 | one, exactly 6.0 |
| 4 | `result: Summary ready.` | 3 | two, about 0.5, 1 |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One more question, to answer in writing: after your fix, what does the job do with a 500 whose `x-should-retry` header is `false`? Check your answer against the lesson, section 4, step 4.

Then do the second file below, and compare your work with `solution.md`.

---

# Second file: the order poster (added 2026-11, deepening)

**Time:** about 15 minutes. **Cost:** none, offline, no API key.

The nightly job also has a small write tool that posts an order. After a crash the job resumes from a saved transcript and replays the saved `tool_use` blocks, so it meets tool calls it already ran, with the same `tool_use` id. The author says: "A repeat of the same tool call returns the stored result, so it can never post twice." There is **1 planted fault**. It matches a common mistake from `lesson.md` section 8. Symptoms only.

Save this as `buggy_orders.py`.

```python
"""Order poster with a replay-safe tool runner. Learning prototype."""
import json
import uuid

ORDERS = []   # synthetic orders system
STORED = {}   # key -> stored result text


def post_order(sku, quantity):
    ORDERS.append({"sku": sku, "quantity": quantity})
    return {"status": "order_created", "sku": sku, "quantity": quantity}


def run_write_tool_once(block_id, name, tool_input):
    """Run a write tool once per tool_use id. A repeat returns the stored result."""
    key = uuid.uuid4().hex              # a unique key for this call
    if key in STORED:
        return STORED[key]
    if name != "post_order":
        raise ValueError(f"Unknown tool: {name}")
    result = json.dumps(post_order(**tool_input))
    STORED[key] = result
    return result
```

**Symptom 4.** "After the crash on the 3rd the job resumed and replayed its saved tool calls, and the customer got two orders for SKU-100, 20 units each. The transcript showed one `post_order` call, `toolu_1`. The log shows that call ran twice. The table of stored results had one entry for each run, so it held two entries for one `tool_use` id."

Save this as `repro_orders.py` in the same folder.

```python
"""Replays the same tool_use id twice, as after a resume. No API calls."""
import buggy_orders as app

args = ("toolu_1", "post_order", {"sku": "SKU-100", "quantity": 20})
first = app.run_write_tool_once(*args)
second = app.run_write_tool_once(*args)   # the same id again
print("same result text:", first == second)
print("orders created:", len(app.ORDERS))
print("stored entries:", len(app.STORED))
```

Run it:

```bash
python repro_orders.py
```

**With the code as given**, you should see:

```text
same result text: True
orders created: 2
stored entries: 2
```

**Your task.**

1. Write one sentence that names the cause and the line responsible.
2. Fix it in `buggy_orders.py`, changing as little as you can.
3. Run `repro_orders.py` again. **When fixed, you should see:**

   ```text
   same result text: True
   orders created: 1
   stored entries: 1
   ```

4. Write down which numbered common mistake from `lesson.md` section 8 this matches.
5. One question, in writing: even with your fix, name one failure of a write tool that this runner cannot protect against, and what the lesson says to do about it. Check against `lesson.md` section 3.11.
6. Stretch question: if the model itself asked again for the same order, the new block would have a NEW `tool_use` id. Would your fix stop the second order? What key would?
