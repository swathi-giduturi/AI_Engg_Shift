Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_report.py`, `repro.py` and the outputs stated for them.

# 1.6 Debug task — the low-stock report job

A colleague wrote this job and says it is finished. With a valid key it prints the right answer. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8. One of the four shows up in two places in the code.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. No model call, no network call, no account. Every key is fake.

**Before you start.** Use the lab's virtual environment, and make a new folder for this task:

```bash
cd <path to this topic folder>/work
source .venv/bin/activate
mkdir debug && cd debug
```

Copy `mock_warehouse.py` from `exercise.md` (section "Check kit, part 1") into this folder. You need `httpx` installed, as in the exercise.

All data is synthetic.

---

## The code

Save this as `buggy_report.py`.

```python
"""Low-stock report job for the mock warehouse API. Learning prototype."""
import logging
import os
import subprocess
import sys

import mock_warehouse

KEY_NAME = "STOCK_REPORT_API_KEY"
LOG_FILE = "report.log"
ITEMS = ["A1", "B2", "C3"]
LOW_STOCK_BELOW = 5


class MissingSecretError(RuntimeError):
    """A required secret is not set in the environment."""


class AuthError(RuntimeError):
    """The warehouse API refused the key (HTTP 401)."""


def load_settings() -> dict:
    key = os.getenv(KEY_NAME, "wh-FAKE-OLD-0000")
    if key is None:
        raise MissingSecretError(
            f"{KEY_NAME} is not set. Set it in your shell, then run again."
        )
    return {"api_key": key, "items": ITEMS, "low_stock_below": LOW_STOCK_BELOW}


def get_stock(client, settings: dict, item_id: str) -> dict:
    r = client.get("/stock/" + item_id, headers={"x-api-key": settings["api_key"]})
    if r.status_code == 401:
        raise AuthError(f"HTTP 401 from the warehouse API. Settings used: {settings}")
    r.raise_for_status()
    return r.json()


def run_export_tool() -> str:
    """Stand-in for a tool an AI agent could run: it prints its own environment."""
    result = subprocess.run(
        [sys.executable, "-c", "import os; print(dict(os.environ))"],
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout


def main(client) -> list:
    logging.basicConfig(filename=LOG_FILE, level=logging.INFO, force=True)
    settings = load_settings()
    logging.info(f"Report job started with {settings}")
    low = []
    for item_id in settings["items"]:
        item = get_stock(client, settings, item_id)
        if item["in_stock"] < settings["low_stock_below"]:
            low.append(item["item_id"])
    logging.info(f"Report job finished. Low stock: {low}")
    return low


if __name__ == "__main__":
    with mock_warehouse.make_client() as client:
        print("Low stock:", main(client))
```

---

## The symptoms

These are written as bug reports from made-up colleagues. They describe what was seen, not the cause.

**Symptom 1.** "I set the job up on a new build machine and forgot to set `STOCK_REPORT_API_KEY`. The job did not tell me that. It sent a request and then failed with an HTTP 401. I lost an hour looking at the server. Separately, a reviewer says this repository could not be made open source today."

**Symptom 2.** "Our config had the line `STOCK_REPORT_API_KEY=` with nothing after the equals sign. The job did not stop at startup. It sent a request and failed with an HTTP 401."

**Symptom 3.** "A scan of `report.log` found strings that look like keys. They start with `wh-`. This happens even on runs that succeed. Also, someone pasted the error from a failed run into the team chat, and the same kind of string is in that text."

**Symptom 4 (added 2026-11, deepening).** "Our security review ran the job's export helper. It stands in for a tool that an AI agent could be told to run, and all it does is print its own environment. The listing it printed contained the job's key variable, name and value. The helper has no need of that key."

---

## Reproduce the symptoms offline (free)

Save this as `repro.py` in the same folder.

```python
"""Reproduces the symptoms with fake keys. No network, no cost."""
import os
import sys

import mock_warehouse
from buggy_report import KEY_NAME, LOG_FILE, main, run_export_tool

scenario = sys.argv[1] if len(sys.argv) > 1 else ""

if scenario == "1":
    # The variable was never set.
    if os.getenv(KEY_NAME) is not None:
        raise SystemExit(f"{KEY_NAME} is set in this terminal. "
                         "Open a new terminal and run scenario 1 there.")
elif scenario == "2":
    # The variable is set, and empty.
    os.environ[KEY_NAME] = ""
elif scenario == "3":
    # A valid key.
    os.environ[KEY_NAME] = mock_warehouse.VALID_KEY
elif scenario == "4":
    # A key the server refuses.
    os.environ[KEY_NAME] = "wh-FAKE-WRONG-9999"
elif scenario == "5":
    # The export helper: what can a child process see? (added 2026-11)
    os.environ[KEY_NAME] = mock_warehouse.VALID_KEY
    output = run_export_tool()
    print("tool saw the key name:", KEY_NAME in output)
    print("tool saw the key value:", mock_warehouse.VALID_KEY in output)
    raise SystemExit(0)
else:
    raise SystemExit("Usage: python repro.py 1|2|3|4|5")

error_text = ""
try:
    with mock_warehouse.make_client() as client:
        print("result:", main(client))
except Exception as exc:
    error_text = str(exc)
    print("error type:", type(exc).__name__)
    print("error text:", error_text)

with open(LOG_FILE) as log_file:
    log_text = log_file.read()

print("requests sent:", len(mock_warehouse.calls))
print("a fake key is in the error text:", "wh-FAKE" in error_text)
print("a fake key is in the log file:", "wh-FAKE" in log_text)
```

`STOCK_REPORT_API_KEY` is a made-up name, so it is not set in your terminal. Do not export it during this task. `repro.py` sets it for scenarios 2 to 5 from inside the program.

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 4
python repro.py 5
```

**With the code as given**, you should see this:

| Scenario | `result` or `error type` | `requests sent` | Fake key in the error text | Fake key in the log file |
|---|---|---|---|---|
| 1 never set | `error type: AuthError` | 1 | True | True |
| 2 empty | `error type: AuthError` | 1 | False | True |
| 3 valid key | `result: ['B2', 'C3']` | 3 | False | True |
| 4 refused key | `error type: AuthError` | 1 | True | True |

Scenario 5 (added 2026-11) does not call `main`, so it has no row above. With the code as given it prints:

```text
tool saw the key name: True
tool saw the key value: True
```

The log file is not emptied between runs. After scenario 1 has run once, "a fake key is in the log file" stays `True` until you delete `report.log`. Keep that in mind when you prove your fixes.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_report.py`. Change as little as you can. Keep the report logic and the function names.
3. Delete `report.log`, then prove each fix by running the four scenarios again.

**When all four are fixed, you should see:**

| Scenario | `result` or `error type` | `requests sent` | Fake key in the error text | Fake key in the log file |
|---|---|---|---|---|
| 1 never set | `error type: MissingSecretError` | 0 | False | False |
| 2 empty | `error type: MissingSecretError` | 0 | False | False |
| 3 valid key | `result: ['B2', 'C3']` | 3 | False | False |
| 4 refused key | `error type: AuthError` | 1 | False | False |

In scenarios 1 and 2 the error text names `STOCK_REPORT_API_KEY`. In scenario 4 the error text names the status `401` and the variable, and nothing about its value. Scenario 5 prints `tool saw the key name: False` and `tool saw the key value: False`.

4. Run one last check on the source file:

   ```bash
   grep -c "wh-FAKE" buggy_report.py
   ```

   It must print `0`.

5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

6. Answer in writing: suppose the keys in this task were real. The code is fixed now. What else has to happen, and in what order?

Then compare your work with `solution.md`.
