Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`mock_warehouse.py`, `check_stock.py`, and `check_part2.py` in Part 2) and the outputs stated for it.

# 1.6 Solo exercise — a stock client that cannot leak its key

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes for the main exercise. Part 2 (added 2026-11, deepening, at the end of this file) adds about 90 minutes.

**Cost:** none. There is no model call, no network call and no account. The "API" is a mock that runs inside your own Python process (topic 1.5). Every key in this exercise is fake.

**Before you start.** Use the lab's virtual environment, and make a new folder for the exercise next to the lab folder:

```bash
cd <path to this topic folder>/work
source .venv/bin/activate
python3 -m pip install httpx
mkdir exercise && cd exercise
```

`httpx` is the HTTP library from topic 1.5. `pytest` is already installed from the lab.

---

## Goal

A small warehouse has an internal API that reports how many of each item are in stock. The API needs a key, sent in a request header. You will write the client.

The lab had no request, so its only failure was a missing key. This client sends a request. That adds a second failure, the hard one: **the key is present, and the server refuses it.** Your client must load the key from the environment, fail clearly when it is missing, and keep the key out of the code, the log, the error text and the printed output on every path, including the refused one.

The mock server is badly behaved on purpose. When it refuses a key, it repeats that key in the body of its reply. Real systems do this kind of thing. Your client must not pass it on.

---

## Check kit, part 1 — `mock_warehouse.py`

This is test scaffolding, not part of your answer. Copy it into the `exercise/` folder as it is. It holds a fake key on purpose, in the same way the lab's test file did.

```python
"""Mock warehouse API. Test scaffolding only. Runs inside your process: no network, no cost."""
import httpx

VALID_KEY = "wh-FAKE-GOOD-1234"  # synthetic. The only key this mock accepts.

STOCK = {  # synthetic data
    "A1": {"item_id": "A1", "name": "Desk lamp", "in_stock": 12},
    "B2": {"item_id": "B2", "name": "USB cable", "in_stock": 3},
    "C3": {"item_id": "C3", "name": "Notebook", "in_stock": 0},
}

calls = []  # one entry per request the mock received


def handler(request):
    calls.append(request.url.path)
    sent = request.headers.get("x-api-key")
    if sent != VALID_KEY:
        # A badly behaved server: it repeats the key it was sent.
        return httpx.Response(401, json={"error": {
            "type": "authentication_error",
            "message": f"invalid x-api-key: {sent}",
        }})
    item_id = request.url.path.split("/")[-1]
    if request.url.path.startswith("/stock/") and item_id in STOCK:
        return httpx.Response(200, json=STOCK[item_id])
    return httpx.Response(404, json={"error": {"type": "not_found"}})


def make_client():
    return httpx.Client(transport=httpx.MockTransport(handler),
                        base_url="http://warehouse.mock", timeout=5.0)
```

What the mock does:

| Request | Reply |
|---|---|
| `GET /stock/<item_id>` with header `x-api-key` equal to the valid key, known item | `200` and the item as JSON |
| The same, unknown item | `404` |
| Any request with a wrong, empty or missing `x-api-key` header | `401`, error type `authentication_error`, and a message that repeats the key it was sent |

---

## Requirements

Write one module, `stock_client.py`, and one test file, `test_stock_client.py`.

### R1. Module layout

`stock_client.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `KEY_NAME` | The string `"WAREHOUSE_API_KEY"`. The name of the environment variable. |
| `LOG_FILE` | The string `"stock.log"`. |
| `MissingSecretError` | Your own error type, a subclass of `RuntimeError`. |
| `AuthError` | Your own error type, a subclass of `RuntimeError`. Raised when the API answers `401`. |
| `load_api_key()` | Returns the key as a string, or raises `MissingSecretError`. |
| `key_hint(key)` | Returns a short string that is safe to log. |
| `get_stock(client, key, item_id)` | Sends one request and returns the item as a dictionary. |
| `main(client)` | Sets up logging, loads the key, fetches item `A1`, returns the item. |

When the file is run as a script, it builds a client with `mock_warehouse.make_client()`, calls `main(client)`, and prints the item that `main` returned.

### R2. Load the key and fail clearly

- `load_api_key()` reads the variable named by `KEY_NAME` with `os.getenv`, inside the function. Do not read it at import time.
- Not set, empty, and only spaces are all "missing". Each raises `MissingSecretError`.
- The error message names the variable, says what to do next, and never contains a value.
- `main` calls `load_api_key()` before any request is sent. With a missing key, the mock must receive zero requests.

### R3. `key_hint`

- For a key of 12 characters or more, return three dots followed by the last 4 characters. For `wh-FAKE-GOOD-1234` that is `...1234`.
- For a shorter key, return the fixed text `(hidden)`. Four characters of a very short key would be most of the key.

### R4. `get_stock`

- Send `GET /stock/<item_id>` with the key in the `x-api-key` header. The `client` is passed in. Do not create a client inside this function.
- Write one log line per request with `logging.info`. The line contains the path, the status code, `KEY_NAME`, and `key_hint(key)`. Nothing else about the key.
- On `401`, raise `AuthError`. Its message contains the text `401` and `KEY_NAME`, and says what to check. It must not contain the key, and it must not contain the reply body.
- On any other error status, call `raise_for_status()` (topic 1.5).
- On success, return the decoded JSON body.

### R5. `main`

- The first line configures logging with the `basicConfig` call from the lesson, with `LOG_FILE` as the file name. Use the same three arguments as the lesson and add no others. The check script relies on that.
- Then: load the key, call `get_stock` for item `"A1"`, return the result.
- `main` does not catch `MissingSecretError` or `AuthError`. They stop the program with a traceback, as in the lesson.

### R6. Your own leak tests

Write `test_stock_client.py` with at least four tests. Use the lesson's fake-key method. Set the variable from inside each test with `os.environ[KEY_NAME] = value`.

1. An empty key raises `MissingSecretError`, the text names the variable, and the mock received no request. (`mock_warehouse.calls` grows by one entry per request.)
2. With the valid fake key, `main` returns the record for `A1`. The log contains `KEY_NAME`. The log does not contain the key.
3. With the wrong fake key `wh-FAKE-WRONG-9999`, `main` raises `AuthError`. The key is not in `str(exc)`. The key is not in the log.
4. `key_hint` returns `...1234` for the valid fake key and `(hidden)` for a 4-character key.

Remember the lesson's point about two asserts. A test that only checks that something is absent can pass on an empty file.

---

## Constraints

- Only the Python standard library, `httpx` and `pytest`.
- No key-shaped string in `stock_client.py`. Fake keys may appear only in `mock_warehouse.py`, `check_stock.py` and your test file.
- `stock_client.py` must not read `mock_warehouse.VALID_KEY`. The client gets its key from the environment and from nowhere else.
- Never print or log `os.environ`.
- Never put the key, or any object that holds it, in an f-string, an exception message or a log line. That includes the request, the response and the headers dictionary.
- No real key anywhere. No `.env` file is needed. Set the variable with `export`, or from inside a test.

---

## How to check it works

Run the checks in this order.

### Check A — the variable was never set

`WAREHOUSE_API_KEY` is a made-up name, so it is not set in your terminal yet. Before you export anything:

```bash
python stock_client.py
```

**Expected:** a traceback whose last line ends with your `MissingSecretError` message. The message names `WAREHOUSE_API_KEY` and says what to do.

### Check B — the check script

Copy this into the same folder as `check_stock.py`.

```python
"""Offline checks for stock_client.py. No network, no cost. Test scaffolding only."""
import os

import mock_warehouse
import stock_client as sc

GOOD = mock_warehouse.VALID_KEY
WRONG = "wh-FAKE-WRONG-9999"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def read_log():
    try:
        with open(sc.LOG_FILE) as log_file:
            return log_file.read()
    except FileNotFoundError:
        return ""


def run_main(value):
    """Set the variable, run main once, and report what happened."""
    os.environ[sc.KEY_NAME] = value
    log_before = len(read_log())
    calls_before = len(mock_warehouse.calls)
    result, error = None, None
    try:
        with mock_warehouse.make_client() as client:
            result = sc.main(client)
    except Exception as exc:
        error = exc
    new_log = read_log()[log_before:]
    requests_sent = len(mock_warehouse.calls) - calls_before
    return result, error, new_log, requests_sent


# --- Check 1: names ---
check("1a KEY_NAME is WAREHOUSE_API_KEY", sc.KEY_NAME == "WAREHOUSE_API_KEY")
check("1b both error types are subclasses of RuntimeError",
      issubclass(sc.MissingSecretError, RuntimeError)
      and issubclass(sc.AuthError, RuntimeError))

# --- Check 2: a missing key ---
for label, value in (("empty", ""), ("blank", "   ")):
    result, error, new_log, sent = run_main(value)
    check(f"2a {label} key raises MissingSecretError",
          isinstance(error, sc.MissingSecretError))
    check(f"2b {label} key: the error text names the variable",
          sc.KEY_NAME in str(error))
    check(f"2c {label} key: no request was sent", sent == 0)

# --- Check 3: the success path ---
result, error, new_log, sent = run_main(GOOD)
check("3a returns the stock record for A1", result == mock_warehouse.STOCK["A1"])
check("3b sent exactly one request", sent == 1)
check("3c the log names the variable and the status code",
      sc.KEY_NAME in new_log and "200" in new_log)
check("3d the log shows the hint", "...1234" in new_log)
check("3e the key is not in the log", GOOD not in new_log)

# --- Check 4: a refused key ---
result, error, new_log, sent = run_main(WRONG)
check("4a a refused key raises AuthError", isinstance(error, sc.AuthError))
check("4b the error text names the status and the variable",
      "401" in str(error) and sc.KEY_NAME in str(error))
check("4c the key is not in the error text",
      WRONG not in str(error) and WRONG not in repr(error))
check("4d the log records the refusal",
      "401" in new_log and sc.KEY_NAME in new_log)
check("4e the key is not in the log", WRONG not in new_log)

# --- Check 5: key_hint ---
check("5a a long key shows only its last 4 characters", sc.key_hint(GOOD) == "...1234")
check("5b a short key shows nothing", sc.key_hint("abcd") == "(hidden)")

# --- Check 6: the source file ---
with open("stock_client.py") as source_file:
    source = source_file.read()
check("6a no key-shaped string in stock_client.py", "wh-FAKE" not in source)
check("6b the client does not borrow the key from the mock", "VALID_KEY" not in source)
check("6c rough check: os.environ is not printed or logged whole",
      "print(os.environ" not in source and "{os.environ" not in source)
```

Run it:

```bash
python check_stock.py
```

**Pass mark:** every line starts with `PASS`. If the script stops with a traceback instead, the name in the last line tells you what `stock_client.py` is missing.

### Check C — your own tests, and proof that they can fail

```bash
python -m pytest test_stock_client.py
```

**Expected:** all of your tests pass.

A leak test that has never failed has not been tested. So plant a leak and watch your tests catch it:

1. In `get_stock`, add the key to the log line. Run your tests. At least one must fail.
2. Restore the line. Delete `stock.log`, because the leaked line is still in it (lab step 7). Run again. All pass.
3. In `get_stock`, add the reply body (`r.text`) to the `AuthError` message. Run your tests. At least one must fail.
4. Restore the line. Run again. All pass.

If a planted leak does not make a test fail, your tests have a gap. Fix the tests, not the leak.

### Check D — printed output and the traceback, on the refused path

```bash
export WAREHOUSE_API_KEY="wh-FAKE-WRONG-9999"
python stock_client.py > run_output.txt 2>&1
cat run_output.txt
grep -c "wh-FAKE" run_output.txt
```

**Expected:** `run_output.txt` holds a traceback that ends with your `AuthError` message. The message names `401` and `WAREHOUSE_API_KEY`. The `grep -c` line prints `0`.

Then the success path:

```bash
export WAREHOUSE_API_KEY="wh-FAKE-GOOD-1234"
python stock_client.py > run_output.txt 2>&1
cat run_output.txt
grep -c "wh-FAKE" run_output.txt
rm run_output.txt
```

**Expected:** the printed record for item `A1`, and `0`.

### Check E — search the whole folder

```bash
rm stock.log
python check_stock.py
grep -r "wh-FAKE" .
```

**Expected:** matches in `mock_warehouse.py`, `check_stock.py` and `test_stock_client.py`, where the fake keys were planted on purpose. You may also see lines about binary files under `__pycache__`. Those are compiled copies of the same three files. There must be no match in `stock_client.py` and none in `stock.log`.

### Then grade yourself

Open `rubric.md` and grade your files. After that, read `solution.md` and compare.

---

## Optional stretch

Let a teammate keep the key in a `.env` file.

- Call `load_dotenv()` at the start of `main`, before `load_api_key()`. The import line is `from dotenv import load_dotenv`, as in lab step 12.
- Add a `.gitignore` file that lists `.env`.
- Add a `.env.example` file with the line `WAREHOUSE_API_KEY=` and no value. This file is safe to commit. A new teammate copies it to `.env` and fills in the value.
- Predict first, then test: with `WAREHOUSE_API_KEY` exported in the shell and a different value in `.env`, which one does the client use, and why?

---

# Part 2 — Harden it: typed settings, a redacting filter, an agent tool runner (added 2026-11, deepening)

Do Part 1 first. Part 2 does not reuse the stock client. It builds three small modules around the same variable name, `WAREHOUSE_API_KEY`. Write each from a blank file. The lab built a settings class, a filter and a child-process demo with the key `ANTHROPIC_API_KEY`. This part changes the requirements so that copying the lab file is not enough: several secrets, a pattern list, a different variable, and a tool runner that must fail safely.

**Cost:** none. No model call, no network call, no account. Every key is fake.

**Before you start.** Use the lab's virtual environment and a new folder:

```bash
cd <path to this topic folder>/work
source .venv/bin/activate
mkdir part2 && cd part2
```

`pydantic-settings` and `pytest` are already installed from the lab. The scripts use macOS or Linux conventions for paths, as the lab's child-process step did.

## Goal

An agent service needs three safe habits in code you write once and reuse:

1. read its key through a typed settings class, with a clear failure and a masked printout;
2. write logs through a handler filter that removes secrets, including secrets that reach the log through `%s` arguments, a child logger or a traceback;
3. run tools the model controls in a child process that cannot see the key, and that does not repeat its command line in an error.

## Requirements

### R7. `settings.py`

- `Settings(BaseSettings)` with one required field, `warehouse_api_key`, of type `SecretStr`. Unknown entries in a dotenv file must not raise an error.
- `load_settings(env_file=".env")` builds the object with that file path as the `_env_file` argument and returns it.
- The key is missing, empty or only spaces: stop with `SystemExit` whose text names the field and says nothing else about the input. Do not print `str()` of a `ValidationError`. Hide the original error from the display.
- `get_secret_value()` may be called in this module only for the emptiness check. Add a one-line comment saying why that is the exception.

### R8. `test_part2.py`

At least five tests, all using the `monkeypatch` fixture and none assigning `os.environ[...]` directly:

1. unset key: `SystemExit` that names the field;
2. empty key: the same;
3. blank key (only spaces): the same;
4. present key: `get_secret_value()` returns it, `repr()` of the settings does not contain it, and `repr()` does contain the field name (a paired assert);
5. a real variable beats the dotenv file: put a different fake value in a file and prove the environment value wins.

Tests must never read a real `.env`. Pass your own file path to `load_settings`. Create a zero-byte `empty.env` in a helper for the missing-key tests. Use `try / except / else`, as the lesson does.

### R9. `redact.py`

`RedactingFilter(secrets, patterns=())`, a `logging.Filter` subclass.

- `secrets` is a list of strings. Empty strings and `None` are ignored (`os.getenv` can return `None`). Replace each with `[REDACTED]`.
- `patterns` is a list of compiled regular expressions. Each match is replaced with `[REDACTED]`, after the known secrets.
- It has a public method `clean(text)` that does both replacements.
- It must clean a secret that arrives through `%s` arguments, an f-string and a traceback. A key logged by a child logger must be cleaned too, so the filter is meant to sit on a handler.
- A cleaned traceback must still show the exception type and the word `failed` from the log call, so the log stays useful.

### R10. `tool_runner.py`

- `child_env(extra=None)` returns a dictionary built from a short allowlist, `PATH` and `HOME`, plus `extra`.
- `ToolError(RuntimeError)`.
- `run_tool(argv, extra_env=None)` runs `argv` with `subprocess.run`, passing `env=child_env(extra_env)`, capturing output as text and using `check=True`. It returns the captured standard output.
- On a non-zero exit it raises `ToolError`. The message holds the program's file name (not its arguments) and the exit status. It hides the `CalledProcessError`, so the command line cannot reach the traceback.

## Constraints

- Standard library, `pydantic`, `pydantic-settings`, `pytest`. No other packages.
- No key-shaped string in `settings.py`, `redact.py` or `tool_runner.py`. A regular expression such as `sk-ant-[A-Za-z0-9_-]+` is a pattern, not a key, and is allowed.
- Never print or log `os.environ`. Never pass `os.environ` whole to a child process.
- No real key anywhere. The fake keys live in the check script and in your tests.

## Check kit — `check_part2.py`

Copy this into `part2/`. It is scaffolding. It holds fake keys on purpose.

```python
"""Offline checks for Part 2. No network, no cost. Test scaffolding only."""
import base64
import logging
import os
import re
import sys
import traceback

import redact
import settings as st
import tool_runner as tr

KEY_NAME = "WAREHOUSE_API_KEY"
FAKE = "wh-FAKE-PART2-4321"
SECOND = "wh-FAKE-SECOND-8765"
B64 = base64.b64encode(FAKE.encode()).decode()


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def read(path):
    with open(path) as f:
        return f.read()


def load(value, env_file="empty.env"):
    """Run load_settings with the variable set to value (None means unset)."""
    if value is None:
        os.environ.pop(KEY_NAME, None)
    else:
        os.environ[KEY_NAME] = value
    try:
        return st.load_settings(env_file=env_file), None
    except SystemExit as exc:
        return None, str(exc)


open("empty.env", "w").close()
with open("other.env", "w") as f:
    f.write("SOME_OTHER_TOOL=1\n")
with open("file.env", "w") as f:
    f.write(f"{KEY_NAME}=wh-FAKE-FILE-0000\n")

# --- 1: settings ---
for label, value in (("unset", None), ("empty", ""), ("blank", "   ")):
    s, err = load(value)
    check(f"1a {label} key: SystemExit names the field",
          s is None and err is not None and KEY_NAME.lower() in err.lower())
s, err = load(FAKE)
check("1b a valid key can be read back",
      s is not None and s.warehouse_api_key.get_secret_value() == FAKE)
check("1c repr and str of the settings do not show the key",
      s is not None and FAKE not in repr(s) and FAKE not in str(s))
s, err = load(FAKE, env_file="other.env")
check("1d another tool's line in the file does not break loading", s is not None)
s, err = load(FAKE, env_file="file.env")
check("1e the environment beats the file",
      s is not None and s.warehouse_api_key.get_secret_value() == FAKE)


# --- 2: the redacting filter ---
def log_through(flt, emit):
    handler = logging.FileHandler("part2.log", mode="w")
    handler.addFilter(flt)
    parent = logging.getLogger("part2")
    parent.handlers.clear()
    parent.setLevel(logging.INFO)
    parent.propagate = False
    parent.addHandler(handler)
    emit(parent, logging.getLogger("part2.child"))
    handler.close()
    return read("part2.log")


def emit_all(parent, child):
    parent.info("plain %s", FAKE)
    child.info(f"fstring {FAKE}")
    parent.info("second %s", SECOND)
    parent.info("b64 %s", B64)
    try:
        raise ValueError(f"bad key {FAKE}")
    except ValueError:
        parent.exception("failed")


text = log_through(redact.RedactingFilter([FAKE, SECOND, None, ""]), emit_all)
check("2a the placeholder is in the log", "[REDACTED]" in text)
check("2b the key is not in the log (args, f-string, child logger, traceback)",
      FAKE not in text)
check("2c the second secret is not in the log", SECOND not in text)
check("2d the exception is still readable", "failed" in text and "ValueError" in text)
check("2e known limit: a base64 copy is not caught", B64 in text)
pattern = re.compile(r"sk-ant-[A-Za-z0-9_-]+")
text = log_through(redact.RedactingFilter([], patterns=[pattern]),
                   lambda p, c: p.info("token sk-ant-api03-ZZZ9"))
check("2f a pattern catches a key you did not know about",
      "sk-ant-api03-ZZZ9" not in text and "[REDACTED]" in text)

# --- 3: the tool runner ---
os.environ[KEY_NAME] = FAKE
out = tr.run_tool([sys.executable, "-c", "import os; print(sorted(os.environ))"])
check("3a the child cannot see the key name or value",
      KEY_NAME not in out and FAKE not in out)
out = tr.run_tool(
    [sys.executable, "-c", "import os; print(os.environ.get('TOOL_MODE'))"],
    extra_env={"TOOL_MODE": "x"})
check("3b extra_env reaches the child", out.strip() == "x")
err = None
try:
    tr.run_tool([sys.executable, "-c", "import sys; sys.exit(41)", FAKE])
except tr.ToolError as exc:
    err = exc
check("3c a failing tool raises ToolError", err is not None)
check("3d the error text has the exit status and no key",
      err is not None and "41" in str(err)
      and FAKE not in str(err) and FAKE not in repr(err))
trace = "".join(traceback.format_exception(err)) if err is not None else ""
check("3e the traceback has no key and no chained exception",
      err is not None and FAKE not in trace and "During handling" not in trace)
check("3f rough check: the whole environment is not passed on",
      "env=os.environ" not in read("tool_runner.py")
      and "**os.environ" not in read("tool_runner.py"))

# --- 4: the files ---
check("4a no key-shaped string in the three modules",
      all("wh-FAKE" not in read(n)
          for n in ("settings.py", "redact.py", "tool_runner.py")))
tests = read("test_part2.py")
check("4b the tests use monkeypatch", "monkeypatch" in tests)
check("4c the tests do not assign os.environ directly", "os.environ[" not in tests)
```

```bash
python check_part2.py
```

**Pass mark:** 22 lines, every one starting with `PASS`. Line `2e` is a PASS when the base64 copy is still in the log. It records a known limit, not a defect. A traceback instead of lines means a name is missing in one of your modules: read its last line.

## How to check it works

1. **The check script**, above.
2. **Your own tests:** `python -m pytest test_part2.py` should show all your tests passing.
3. **Make a test fail on purpose, as in Part 1.** Change `load_settings` so it prints `str(exc)` of the `ValidationError` instead of names. One of your tests should be able to notice. If none can, your tests have a gap: that is acceptable only if you write down why and how you would test it. Then restore.
4. **Break the filter three ways**, one at a time, and run `check_part2.py` each time. (a) Edit only `record.msg` and skip `getMessage()`. (b) Skip the `exc_info` handling. (c) In the check script's `log_through`, add the filter to `parent` instead of `handler`. Each must turn at least one line to `FAIL`. Write down which line for each.
5. **Search the folder:** `grep -r "wh-FAKE" .` should match only `check_part2.py`, `test_part2.py` and the log and `.env` files the check created. Delete `part2.log`, `file.env`, `other.env`, `empty.env` when you are done.

Then grade yourself with the "Part 2" section of `rubric.md`.

**Optional stretch.** Add a `SPARE` secret to the filter list that is a prefix of the key (for example `wh-FAKE`). What does the log look like? Which order of replacement avoids a half-cleaned key, and why?
