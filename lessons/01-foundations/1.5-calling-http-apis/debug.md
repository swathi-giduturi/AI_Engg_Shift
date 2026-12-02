Partly run by the content team. Scenarios 1 to 3 (buggy and fixed) were run and matched the stated outputs on 2026-11-27 (httpx 0.29.0, Python 3.12; code-check.md). Scenario 4 (the `book_trade` fault, the `/trades` mock branch and its stated outputs) has NOT been run through `repro.py`. If a scenario 4 step fails, check the current official docs listed in resources.md.

# 1.5 Debug task — the exchange-rate client

A colleague wrote this client and says it is finished. It works for every request that succeeds. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. No account, no API key, no network.

**Source note.** Scenario 2 relies on a mock handler raising `httpx.ReadTimeout`. That is read from the httpx 0.28.1 source (resources.md, fact 26) and was confirmed by you in lab step 4. If lab step 4 did not work as stated, fix that first.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). Only `httpx` is needed.

All data is synthetic. The rates are made up.

One thing is **not** a planted fault: the client does not validate the reply body against a schema. That is a known simplification of this file. Leave it.

---

## The code

Save this as `buggy_rates.py`.

```python
"""Exchange-rate client. Learning prototype."""
import uuid

import httpx


def _status_problem(exc):
    code = exc.response.status_code
    action = "may retry" if code == 429 or code >= 500 else "fix request"
    return {"ok": False, "kind": "status", "status": code, "action": action,
            "wait_seconds": int(exc.response.headers.get("retry-after"))}


def get_rate(client, currency):
    """Fetch the rate of one currency against the base currency."""
    try:
        r = client.get(f"/rates/{currency}")
        data = r.json()
    except httpx.HTTPStatusError as exc:
        return _status_problem(exc)
    except httpx.RequestError:
        return {"ok": False, "kind": "network", "action": "report"}
    except httpx.TimeoutException:
        return {"ok": False, "kind": "timeout", "action": "may retry"}
    return {"ok": True, "currency": currency, "rate": data["rate"]}


def convert(client, amount, source, target):
    """Ask the service to convert an amount from one currency to another."""
    try:
        r = client.post("/convert",
                        json={"amount": amount, "from": source, "to": target})
        r.raise_for_status()
    except httpx.TimeoutException:
        return {"ok": False, "kind": "timeout", "action": "may retry"}
    except httpx.HTTPStatusError as exc:
        return _status_problem(exc)
    except httpx.RequestError:
        return {"ok": False, "kind": "network", "action": "report"}
    return {"ok": True, "converted": r.json()["converted"]}


def book_trade(client, amount, source, target, max_attempts=3):
    """Book a trade. A lost reply is retried, up to max_attempts times."""
    for attempt in range(1, max_attempts + 1):
        key = str(uuid.uuid4())
        try:
            r = client.post("/trades",
                            json={"amount": amount, "from": source, "to": target},
                            headers={"Idempotency-Key": key})
            r.raise_for_status()
        except httpx.TimeoutException:
            if attempt == max_attempts:
                return {"ok": False, "kind": "timeout", "action": "may retry"}
            continue
        except httpx.HTTPStatusError as exc:
            return _status_problem(exc)
        except httpx.RequestError:
            return {"ok": False, "kind": "network", "action": "report"}
        return {"ok": True, "trade": r.json(), "attempts": attempt}
```

`book_trade` was added 2026-11 (deepening). It is the fourth fault's home. It still calls `_status_problem`, so fault 3 can show up there too.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "Looking up `EUR` works. Looking up a currency code that does not exist, such as `XXX`, kills the script with a Python traceback. The last line is `KeyError: 'rate'`. I expected a result that says the request was wrong."

**Symptom 2.** "When the rate service hangs, `get_rate` returns `kind: network` and `action: report`. So the operations team gets a 'network fault' report, and nobody tries the call again. `convert` reports the same situation as a timeout. The two functions disagree."

**Symptom 3.** "`convert` reports a rate-limited call correctly, with the number of seconds to wait. But a negative amount kills the script with a traceback ending in a TypeError. A colleague says the script also died once while the service was down for maintenance, with a different last line."

**Symptom 4 (added 2026-11, deepening).** "The first attempt to book a trade lost its reply (a timeout). The client tried again and reported success with `'attempts': 2`. Afterwards the ledger team found **two** trades for that one booking request. The server's ledger has one entry per `Idempotency-Key` value, and it never creates a second entry for a key it has already seen."

---

## Reproduce the symptoms offline (free)

Save this as `mock_rates.py`. It is test scaffolding. The faults are not in this file. It reads `request.url.path` and `request.content`, which the httpx API page documents (https://www.python-httpx.org/api/, resources.md fact 27) and which you checked in lab step 2.

```python
"""Mock exchange-rate API. Synthetic data. Test scaffolding only."""
import json

import httpx

RATES = {"EUR": 90.0, "USD": 83.0}  # made-up rates against the base currency
LEDGER = {}                         # idempotency key -> trade (added 2026-11)
LOST_REPLY = {"done": False}        # the first /trades call loses its reply (added 2026-11)


def handler(request):
    path = request.url.path
    if path.startswith("/rates/"):
        currency = path[len("/rates/"):]
        if currency == "SLOW":
            raise httpx.ReadTimeout("simulated timeout")
        if currency in RATES:
            return httpx.Response(200, json={"currency": currency,
                                             "rate": RATES[currency]})
        return httpx.Response(404, json={"error": "unknown currency"})
    if path == "/convert":
        body = json.loads(request.content)
        amount = body.get("amount")
        source = body.get("from")
        if source == "BUSY":
            return httpx.Response(429, headers={"Retry-After": "2"},
                                  json={"error": "too many requests"})
        if source == "DOWN":
            return httpx.Response(
                503, headers={"Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT"},
                json={"error": "maintenance"})
        if not isinstance(amount, (int, float)) or amount <= 0:
            return httpx.Response(422, json={"error": "amount must be above zero"})
        if source not in RATES:
            return httpx.Response(404, json={"error": "unknown currency"})
        return httpx.Response(200, json={"converted": amount * RATES[source]})
    if path == "/trades" and request.method == "POST":
        key = request.headers.get("idempotency-key")
        if key is None:
            return httpx.Response(400, json={"error": "Idempotency-Key required"})
        body = json.loads(request.content)
        if key not in LEDGER:                      # a known key never adds a second trade
            LEDGER[key] = {"amount": body["amount"], "id": len(LEDGER) + 1}
        if not LOST_REPLY["done"]:                 # the work is done, but the reply is lost
            LOST_REPLY["done"] = True
            raise httpx.ReadTimeout("simulated lost reply")
        return httpx.Response(201, json=LEDGER[key])
    return httpx.Response(404, json={"error": "no such path"})
```

The `/trades` branch, `LEDGER` and `LOST_REPLY` were added 2026-11 (deepening). The faults are still not in this file.

Save this as `repro.py`.

```python
"""Reproduces the four symptoms against the mock. No network, no cost."""
import sys

import httpx

from buggy_rates import book_trade, convert, get_rate
from mock_rates import LEDGER, handler

scenario = sys.argv[1]

with httpx.Client(transport=httpx.MockTransport(handler),
                  base_url="http://rates.local", timeout=5.0) as client:
    if scenario == "1":
        print(get_rate(client, "EUR"))
        print(get_rate(client, "XXX"))
    elif scenario == "2":
        print(get_rate(client, "SLOW"))
    elif scenario == "3":
        print(convert(client, 100, "EUR", "INR"))
        print(convert(client, 100, "BUSY", "INR"))
        print(convert(client, -5, "EUR", "INR"))
        print(convert(client, 100, "DOWN", "INR"))
    elif scenario == "4":
        print(book_trade(client, 100, "EUR", "INR"))
        print("trades in ledger:", len(LEDGER))
    else:
        raise SystemExit("Usage: python repro.py 1|2|3|4")
```

Run each scenario (each in its own process, because scenario 4 keeps state in the mock):

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 4
```

**With the code as given**, you should see:

| Scenario | What happens |
|---|---|
| 1 | One good line for `EUR`, then a traceback whose last line is `KeyError: 'rate'` |
| 2 | No traceback. It prints `{'ok': False, 'kind': 'network', 'action': 'report'}` |
| 3 | Two good lines (a conversion, then a 429 with `'wait_seconds': 2`), then a traceback whose last line starts with `TypeError: int() argument must be` |
| 4 | No traceback. A success line with `'attempts': 2` and `'id': 2` inside `trade`, then `trades in ledger: 2` |

Fixing one fault may uncover another in a scenario you thought was done. Run all four scenarios after every change.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_rates.py`. Change as little as you can. Do not touch `mock_rates.py` or `repro.py`.
3. Prove each fix by running the four scenarios again.

**When all four are fixed, you should see exactly this:**

Scenario 1:

```text
{'ok': True, 'currency': 'EUR', 'rate': 90.0}
{'ok': False, 'kind': 'status', 'status': 404, 'action': 'fix request', 'wait_seconds': None}
```

Scenario 2:

```text
{'ok': False, 'kind': 'timeout', 'action': 'may retry'}
```

Scenario 3:

```text
{'ok': True, 'converted': 9000.0}
{'ok': False, 'kind': 'status', 'status': 429, 'action': 'may retry', 'wait_seconds': 2}
{'ok': False, 'kind': 'status', 'status': 422, 'action': 'fix request', 'wait_seconds': None}
{'ok': False, 'kind': 'status', 'status': 503, 'action': 'may retry', 'wait_seconds': None}
```

Scenario 4:

```text
{'ok': True, 'trade': {'amount': 100, 'id': 1}, 'attempts': 2}
trades in ledger: 1
```

`wait_seconds` is an `int` when the server gave a whole number of seconds, and `None` in every other case. You do not have to turn the date form into seconds.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

Then compare your work with `solution.md`.
