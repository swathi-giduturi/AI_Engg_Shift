Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.6 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and `debug.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the stock client

### A.1 Reference `stock_client.py`

```python
"""Stock client for the mock warehouse API. Learning prototype, not production."""
import logging
import os

import mock_warehouse

KEY_NAME = "WAREHOUSE_API_KEY"
LOG_FILE = "stock.log"


class MissingSecretError(RuntimeError):
    """A required secret is not set in the environment."""


class AuthError(RuntimeError):
    """The warehouse API refused the key (HTTP 401)."""


def load_api_key() -> str:
    key = os.getenv(KEY_NAME)
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. "
            "Set it in your shell with export, then run again."
        )
    return key


def key_hint(key: str) -> str:
    if len(key) < 12:
        return "(hidden)"
    return "..." + key[-4:]


def get_stock(client, key: str, item_id: str) -> dict:
    path = "/stock/" + item_id
    r = client.get(path, headers={"x-api-key": key})
    logging.info(
        f"GET {path} status={r.status_code}. "
        f"Key was read from {KEY_NAME} ({key_hint(key)})."
    )
    if r.status_code == 401:
        raise AuthError(
            f"The warehouse API refused the key (HTTP 401). "
            f"Check the value of {KEY_NAME}, then run again."
        )
    r.raise_for_status()
    return r.json()


def main(client) -> dict:
    logging.basicConfig(filename=LOG_FILE, level=logging.INFO, force=True)
    key = load_api_key()  # stops here if the key is missing: no request is sent
    return get_stock(client, key, "A1")


if __name__ == "__main__":
    with mock_warehouse.make_client() as client:
        print(main(client))
```

### A.2 Reference `test_stock_client.py`

```python
import os

import mock_warehouse
from stock_client import (KEY_NAME, LOG_FILE, AuthError, MissingSecretError,
                          key_hint, main)

GOOD_KEY = mock_warehouse.VALID_KEY
WRONG_KEY = "wh-FAKE-WRONG-9999"


def run_main():
    with mock_warehouse.make_client() as client:
        return main(client)


def read_log() -> str:
    with open(LOG_FILE) as log_file:
        return log_file.read()


def test_empty_key_fails_before_any_request():
    os.environ[KEY_NAME] = ""
    calls_before = len(mock_warehouse.calls)
    try:
        run_main()
    except MissingSecretError as exc:
        assert KEY_NAME in str(exc)
    else:
        raise AssertionError("expected MissingSecretError")
    assert len(mock_warehouse.calls) == calls_before


def test_good_key_logs_the_name_and_not_the_value():
    os.environ[KEY_NAME] = GOOD_KEY
    assert run_main() == mock_warehouse.STOCK["A1"]
    log_text = read_log()
    assert KEY_NAME in log_text
    assert GOOD_KEY not in log_text


def test_refused_key_is_not_in_error_text_or_log():
    os.environ[KEY_NAME] = WRONG_KEY
    try:
        run_main()
    except AuthError as exc:
        assert "401" in str(exc)
        assert KEY_NAME in str(exc)
        assert WRONG_KEY not in str(exc)
        assert WRONG_KEY not in repr(exc)
    else:
        raise AssertionError("expected AuthError")
    log_text = read_log()
    assert "401" in log_text
    assert WRONG_KEY not in log_text


def test_key_hint_shows_at_most_four_characters():
    assert key_hint(GOOD_KEY) == "...1234"
    assert key_hint("abcd") == "(hidden)"
```

### A.3 The reasoning for each decision

**The key is read inside `load_api_key`, not at import time.** A line such as `KEY = os.getenv(KEY_NAME)` at the top of the module would run once, when the module is first imported. A test that sets `os.environ[KEY_NAME]` later would not change it, and the check script would report failures that look confusing. Reading inside the function means the value is looked up each time it is needed. It also keeps the key out of a module-level name that other code could import and print.

**Three cases count as missing.** `os.getenv` returns `None` for a variable that does not exist, and a string for one that does. An empty string and a string of spaces are both strings, and both are useless as a key. The check `key is None or key.strip() == ""` is the lesson's check, unchanged. It is what makes check 2 pass for both `""` and `"   "`.

**The error message is built from `KEY_NAME` only.** Read the f-string in `load_api_key`. The variable `key` is not in it. The function handles the key, and still cannot leak it through its error, because the value is never formatted into the text. The message also says what to do next.

**The check runs before the request.** `main` calls `load_api_key()` on the line before `get_stock`. If the key is missing, the error is raised there and nothing after it runs. Check 2c proves this by counting the requests the mock received. Without the check, the client would send an empty header, the mock would answer `401`, and the user would be told about an authentication failure when the real cause is a variable they forgot to set. That is slower to diagnose and further from the cause.

**The header is a plain dictionary entry.** `headers={"x-api-key": key}` passes the value straight to `httpx`. The key is not formatted into any string in your code. The request header is one of the places a key is allowed to be. The dictionary exists only inside that one call and is never stored, logged or returned.

**One log line per request, written before the status is judged.** The line goes out for a `200`, a `401` and anything else, so the log always shows what happened. It holds four facts: the path, the status code, the variable's name, and the hint. All four are safe. The status code is the most useful single fact for debugging, and the lesson names it as something to log.

**`key_hint` is the only function that turns the key into text.** It gives at most the last 4 characters, which is the lesson's limit. For a key shorter than 12 characters it gives nothing, because 4 characters of a short key would be a large part of it. Having one function do this means there is one place to review. The number 12 is a choice made for this exercise, not a rule from the docs.

**`AuthError` says `401` and names the variable. It leaves out the reply body.** This is the trap in the exercise. The mock repeats the key it was sent inside its `401` reply. Any of these would have leaked the key into the error text, and from there into the traceback and the terminal:

- `raise AuthError(f"... {r.text}")`
- `raise AuthError(f"... {r.json()}")`
- `raise AuthError(f"... sent headers {headers}")`

The rule from the lesson covers all three: never put the key, or `repr()` of an object that holds it, in an exception message. A reply body from a server you do not control is such an object until you have proved otherwise. Check 4c and check D catch this.

**`401` is handled before `raise_for_status()`.** A `401` has a specific meaning here: the server could not authenticate you, so the thing to check is the key. It deserves its own error type and its own message. Every other error status goes to `raise_for_status()`, which raises `httpx.HTTPStatusError` as you learned in 1.5. This client does not try to classify those. That was the 1.5 exercise.

**The client is passed in.** `get_stock(client, ...)` and `main(client)` receive the client. Only the `if __name__ == "__main__":` block decides that it is a mock. The same functions would work with a real client, and the tests can watch the mock's `calls` list. `with ... as client:` closes the client when the block ends.

**`main` does not catch its own errors.** Both errors stop the program with a traceback. That is acceptable for a learning prototype, and it is what makes check D meaningful: the traceback is real output that you inspect for the key. Note what a traceback shows. It shows the lines of your source code and the final error message. It does not show the values of your variables. So the traceback is only as safe as your source code and your message.

**The level is `logging.info` for both outcomes.** A refused key is arguably worth a higher level. The lesson only uses `logging.info`, so the reference stays with it.

### A.4 About the tests

- **A fake key, never a real one.** You cannot assert that a real key is absent without writing the real key into the test file. So each test plants a recognisable fake and searches for that.
- **Each "absent" assert has a "present" partner.** `assert GOOD_KEY not in log_text` passes on an empty file. `assert KEY_NAME in log_text` proves that the log line was written. The same pairing is in the refused-key test: `"401" in log_text` and `WRONG_KEY not in log_text`.
- **`repr(exc)` is checked as well as `str(exc)`.** Error text reaches people in both forms.
- **The request count is compared before and after.** `mock_warehouse.calls` is shared by every test in the run, so the test reads its length first and compares afterwards. A fixed number would break when the tests run in a different order.
- **Known limits.** The tests change `os.environ` and do not put the old value back. They read the whole log file, so a leaked line from an earlier run makes them fail until you delete `stock.log`. They do not test a variable that was never set. Check A covers that from the terminal. All of this is fine for a learning prototype and not fine in a larger test suite.

### A.5 The optional stretch

With `WAREHOUSE_API_KEY` exported in the shell and a different value in `.env`, the client uses the shell value. `load_dotenv` has `override=False` by default, so a variable that is already set in the environment is not replaced by the file. Pass `override=True` only when you want the file to win.

`.env.example` holds the name with no value, so it is safe to commit. `.env` holds a value, so it is listed in `.gitignore`.

### A.6 Part 2 reference answer (added 2026-11, deepening)

Learning prototype, not production. None of this was run by the content team. The two things the sources do not settle (whether `SecretStr` works on a flat `BaseSettings` field, and what an empty variable does) are covered by your `check_part2.py` run: lines `1a` to `1c` are where you would see a surprise.

**`settings.py`**

```python
from pydantic import SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file_encoding="utf-8", extra="ignore")
    warehouse_api_key: SecretStr


def load_settings(env_file=".env") -> Settings:
    try:
        settings = Settings(_env_file=env_file)
    except ValidationError as exc:
        names = [".".join(str(p) for p in e["loc"]) for e in exc.errors()]
        raise SystemExit(f"Missing or invalid settings: {', '.join(names)}") from None
    # The one place the real value is read: an empty key is "set" but useless.
    if settings.warehouse_api_key.get_secret_value().strip() == "":
        raise SystemExit("Missing or invalid settings: warehouse_api_key is empty")
    return settings
```

**`redact.py`**

```python
import logging


class RedactingFilter(logging.Filter):
    def __init__(self, secrets, patterns=()):
        super().__init__()
        self.secrets = sorted((s for s in secrets if s), key=len, reverse=True)
        self.patterns = list(patterns)

    def clean(self, text):
        for secret in self.secrets:
            text = text.replace(secret, "[REDACTED]")
        for pattern in self.patterns:
            text = pattern.sub("[REDACTED]", text)
        return text

    def filter(self, record):
        record.msg = self.clean(record.getMessage())
        record.args = ()
        if record.exc_info:
            text = logging.Formatter().formatException(record.exc_info)
            record.exc_text = self.clean(text)
            record.exc_info = None
        return True
```

**`tool_runner.py`**

```python
import os
import subprocess
from pathlib import Path


class ToolError(RuntimeError):
    """A tool process failed."""


def child_env(extra=None):
    env = {k: os.environ[k] for k in ("PATH", "HOME") if k in os.environ}
    env.update(extra or {})
    return env


def run_tool(argv, extra_env=None):
    try:
        result = subprocess.run(
            argv,
            env=child_env(extra_env),
            capture_output=True,
            text=True,
            check=True,
        )
    except subprocess.CalledProcessError as exc:
        raise ToolError(
            f"tool {Path(argv[0]).name} exited with status {exc.returncode}"
        ) from None
    return result.stdout
```

**`test_part2.py`**

```python
from settings import load_settings

KEY_NAME = "WAREHOUSE_API_KEY"
FAKE = "wh-FAKE-PART2-4321"


def make_file(name, text=""):
    with open(name, "w") as f:
        f.write(text)
    return name


def message_for(monkeypatch, value):
    if value is None:
        monkeypatch.delenv(KEY_NAME, raising=False)
    else:
        monkeypatch.setenv(KEY_NAME, value)
    try:
        load_settings(env_file=make_file("empty.env"))
    except SystemExit as exc:
        return str(exc)
    raise AssertionError("expected SystemExit")


def test_unset_key_names_the_field(monkeypatch):
    assert "warehouse_api_key" in message_for(monkeypatch, None)


def test_empty_key_names_the_field(monkeypatch):
    assert "warehouse_api_key" in message_for(monkeypatch, "")


def test_blank_key_names_the_field(monkeypatch):
    assert "warehouse_api_key" in message_for(monkeypatch, "   ")


def test_present_key_is_masked(monkeypatch):
    monkeypatch.setenv(KEY_NAME, FAKE)
    s = load_settings(env_file=make_file("empty.env"))
    assert s.warehouse_api_key.get_secret_value() == FAKE
    assert "warehouse_api_key" in repr(s)
    assert FAKE not in repr(s)


def test_environment_beats_the_file(monkeypatch):
    monkeypatch.setenv(KEY_NAME, FAKE)
    path = make_file("file.env", f"{KEY_NAME}=wh-FAKE-FILE-0000\n")
    s = load_settings(env_file=path)
    assert s.warehouse_api_key.get_secret_value() == FAKE
```

**Reasoning for each decision**

- **`_env_file` as a function argument.** The lesson says a `_env_file` passed when you build the object overrides `env_file` in `model_config`. That is the way to keep tests away from a real `.env` without touching the process: the test hands the loader a path. There is no `env_file` in `model_config` at all, so a forgotten argument still defaults to `.env` through the function's default, in one visible place.
- **`extra="ignore"`.** A shared dotenv file holds other tools' variables. With the default `forbid`, one stray line stops the service. Check `1d` proves it.
- **Names only, `from None`.** The `ValidationError` text for a missing field prints `input_value=` with the input dictionary. Only `loc` leaves the function. `from None` also keeps the original error out of any traceback display. `SystemExit` is the built-in exception that ends the program. The Python exceptions page says that when it is not handled the interpreter exits and no stack traceback is printed, and that a non-integer value such as a string is printed with exit status one; the `sys.exit` page says the text goes to `stderr` (resources.md facts 69 and 70). So `from None` matters mainly for the day someone catches the `SystemExit` or wraps `load_settings` in something that does print chains (lesson 3.12). Do not claim `from None` removes the inner error: it stays in `__context__`.
- **An own emptiness check.** By default an empty variable is read as-is, so a required `SecretStr` can hold an empty string. The check is not hidden behind `env_ignore_empty=True` because the docs describe that option only as a fallback to the default, and this field has none. Your own check does not depend on a library detail. It is also the only place `get_secret_value()` is called inside the settings module, and the comment says so.
- **`monkeypatch` only.** `os.environ[...] = value` in a test leaves the value behind for the next test. `setenv` and `delenv` are undone at the end of each test. Check `4c` looks for the direct assignment.
- **Paired assert in the masking test.** `FAKE not in repr(s)` passes if `repr(s)` is empty. `"warehouse_api_key" in repr(s)` proves the object was printed and the field was in it.
- **`getMessage()` first, then `args = ()`.** `msg` is a format string and the key can be in `args`. Merge first, clean, then stop the formatter merging again. That is common mistake 14.
- **Cleaning `exc_info` into `exc_text`.** A filter that runs before formatting sees only a tuple. The reference formats the traceback itself, cleans it and clears `exc_info`. Whether the formatter keeps a pre-set `exc_text` was a lesson open question. Line `2b` is your proof on your Python version.
- **Known secrets first, then patterns.** An exact value is certain. A pattern such as `sk-ant-[A-Za-z0-9_-]+` finds keys you did not know about (check `2f`) but can also over-match. Longest secret first means a secret that contains another one is not left half cleaned.
- **Handler, not logger.** Check `2b` logs through a child logger. A filter on a logger is not applied to events from descendant loggers. The record travels to the parent's handler and its filter chain does run there.
- **A limit, written as a check.** Line `2e` passes when a base64 copy of the key is still in the log. A filter finds only text it can match. It is a second line of defence. The first is never writing the key down.
- **`env=` from an allowlist, `PATH` and `HOME` only.** A child with no `env=` inherits everything, and a tool the model controls could print the key. The mapping replaces inheritance. A tool that needs something extra gets it through `extra_env`, by name, on purpose.
- **`from None` plus no arguments in the message.** `CalledProcessError` prints the command line, so a key passed as an argument is in its text. Check `3d` and `3e` pass the fake key as an argument on purpose and prove it does not come back. Better still, never pass a secret as an argument. Use `env`.
- **Capturing output.** `capture_output=True` keeps the child's standard error from landing on your terminal. It also means you decide what to log from it. The reference returns standard output only. If you log standard error, run it through the filter.
- **Limit.** `child_env` stops the child inheriting the key. It does not stop the parent logging, and it does nothing about a key written to a file the tool can read (lab step 24).

**Stretch answer.** With secrets `["wh-FAKE", FAKE]` and replacement in list order, `wh-FAKE` is replaced inside the long key first and leaves `[REDACTED]-PART2-4321`, a half-cleaned key whose tail is still in the log. Replacing the longest secret first removes the whole key.

---

## Part B — Debug task: the low-stock report job

### B.1 The four faults (fault 4 added 2026-11, deepening)

| # | Fault | Where | Lesson section 8 |
|---|---|---|---|
| 1 | A key is hardcoded as the default value of `os.getenv` | `load_settings`, the `os.getenv(KEY_NAME, "wh-FAKE-OLD-0000")` line | Mistake 1 (hardcoding the key). It also causes mistake 5 (the missing key is never detected). |
| 2 | An empty value passes the check | `load_settings`, the `if key is None:` line | Mistake 7 (treating an empty value as a valid key) |
| 3 | A dictionary that holds the key is formatted into text, in two places | `main`, the `"Report job started with {settings}"` log line, and `get_stock`, the `AuthError` message | Mistake 3 (the key in an error message or log line) |
| 4 | The helper runs a child process with no `env=`, so the child inherits the whole environment, key included | `run_export_tool`, the `subprocess.run(...)` call | Mistake 18 (passing the whole environment to a child process) |

### B.2 Fault 1 — the hardcoded default

**Cause in one sentence.** `os.getenv(KEY_NAME, "wh-FAKE-OLD-0000")` returns the hardcoded string when the variable does not exist, so `key` is never `None`, the `MissingSecretError` branch can never run, and the job sends an old key that the server refuses.

**Why it matches the symptom.** On the new machine the variable was not set. The job did not say so. It used the default, sent a request, and got a `401`. The person saw an authentication failure, far from the real cause. The reviewer's remark is the twelve-factor test: the codebase could not be made open source without compromising a credential, because a key is in the source file.

**Why someone writes this.** A default feels helpful: "it works on my machine with no setup". For a secret, a default is a hardcoded key under another name.

**The fix.** Remove the default.

```python
    key = os.getenv(KEY_NAME)
```

**Proof.** Scenario 1 now gives `error type: MissingSecretError` and `requests sent: 0`. `grep -c "wh-FAKE" buggy_report.py` prints `0`.

### B.3 Fault 2 — the empty value

**Cause in one sentence.** The check is only `if key is None`, and a variable set to an empty string gives `""`, which is not `None`, so the job goes on and sends an empty key.

**Why it matches the symptom.** The config line `STOCK_REPORT_API_KEY=` sets an empty value. The variable exists. The job did not stop at startup. It sent a request, and the `401` came back from the server.

**Note the order.** Fixing fault 1 alone does not fix this. Scenario 2 still fails with `AuthError` until the check changes. Fixing fault 2 alone does not fix scenario 1 either, because the default hides the missing variable. They are two separate faults.

**The fix.** Reject empty and blank strings too, and say so in the message.

```python
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. Set it in your shell, then run again."
        )
```

**Proof.** Scenario 2 now gives `error type: MissingSecretError` and `requests sent: 0`.

### B.4 Fault 3 — the settings dictionary in text

**Cause in one sentence.** `settings` holds the key under `"api_key"`, and both `f"Report job started with {settings}"` and `f"... Settings used: {settings}"` write out the whole dictionary, so the key goes into the log on every run and into the error text on every refused run.

**Why it matches the symptom.** The log line is written at the start of every run, including successful ones. That is why the scan found key-shaped strings even when nothing went wrong. The `AuthError` message is what was pasted into the chat.

**Why it is easy to miss.** Neither line contains the word `key`. The author did not think "log the key". They thought "log the settings". This is the second half of the lesson's rule: never put `repr()` of an object that holds the key in an f-string, an exception message or a log line.

**The fix.** Build both messages from the fields that are safe, by name.

```python
        raise AuthError(
            f"HTTP 401 from the warehouse API. Check the value of {KEY_NAME}."
        )
```

```python
    logging.info(
        f"Report job started. Items: {settings['items']}. "
        f"Key was read from {KEY_NAME}."
    )
```

**Proof.** Delete `report.log` first. Then scenarios 3 and 4 both print `a fake key is in the log file: False`, and scenario 4 prints `a fake key is in the error text: False`.

**A stronger fix, if you were allowed to change more.** The root problem is that the secret sits in the same object as ordinary settings. Sooner or later someone will print that object. Keeping the key out of `settings`, and passing it as its own argument as the exercise does, removes the risk. The task asked for the smallest change, so the reference keeps the dictionary.

### B.4a Fault 4 — the inherited environment (added 2026-11, deepening)

**Cause in one sentence.** `subprocess.run([...], capture_output=True, text=True, check=True)` has no `env=` argument, so the child process inherits the parent's whole environment, and `STOCK_REPORT_API_KEY` is in it.

**Why it matches the symptom.** The helper only prints its environment, so whatever it inherits appears in its output. With the key in the parent's environment, the listing shows the name and the value. A tool that an AI agent can be told to run could do the same, and then the key is in the model's context.

**Why someone writes this.** The default works. `subprocess.run` with no `env` is the shortest call, and nothing fails. The leak is silent.

**The fix.** Pass a mapping built from a short allowlist. A mapping replaces inheritance.

```python
        env={k: os.environ[k] for k in ("PATH", "HOME") if k in os.environ},
```

added as an argument to the `subprocess.run(...)` call. A tool that really needs one more variable gets it by name, on purpose.

**Proof.** `python repro.py 5` now prints `tool saw the key name: False` and `tool saw the key value: False`.

**Limits.** This stops inheritance. It does not stop a key passed as a command-line argument (`CalledProcessError` repeats the command in its message), and it does nothing about a key in a file the tool can read. The lab steps 23 and 24 show both.

### B.5 The fixed functions together

```python
def load_settings() -> dict:
    key = os.getenv(KEY_NAME)
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. Set it in your shell, then run again."
        )
    return {"api_key": key, "items": ITEMS, "low_stock_below": LOW_STOCK_BELOW}


def get_stock(client, settings: dict, item_id: str) -> dict:
    r = client.get("/stock/" + item_id, headers={"x-api-key": settings["api_key"]})
    if r.status_code == 401:
        raise AuthError(
            f"HTTP 401 from the warehouse API. Check the value of {KEY_NAME}."
        )
    r.raise_for_status()
    return r.json()


def main(client) -> list:
    logging.basicConfig(filename=LOG_FILE, level=logging.INFO, force=True)
    settings = load_settings()
    logging.info(
        f"Report job started. Items: {settings['items']}. "
        f"Key was read from {KEY_NAME}."
    )
    low = []
    for item_id in settings["items"]:
        item = get_stock(client, settings, item_id)
        if item["in_stock"] < settings["low_stock_below"]:
            low.append(item["item_id"])
    logging.info(f"Report job finished. Low stock: {low}")
    return low
```

The rest of the file is unchanged, except for the fourth fix (added 2026-11):

```python
def run_export_tool() -> str:
    """Stand-in for a tool an AI agent could run: it prints its own environment."""
    result = subprocess.run(
        [sys.executable, "-c", "import os; print(dict(os.environ))"],
        env={k: os.environ[k] for k in ("PATH", "HOME") if k in os.environ},
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout
```

### B.6 Why you had to delete `report.log`

After the fixes, `repro.py` still printed `a fake key is in the log file: True` until you deleted the file. The old lines were still in it. Fixing the code stops new leaks. It does nothing about the copies that already exist.

### B.7 If the keys had been real

The code fix is the last step, not the first. In order:

1. **Disable or delete every exposed key at once.** That means the old key that was hardcoded in the source, and every key that was ever written to `report.log` or pasted into the chat. In the Console, Disable can be reversed and Delete is permanent.
2. **Create new keys and put them in the environment.** This is rotation.
3. **Remove the secrets from the places they were exposed:** the source file, the log files and their copies, and the chat message.
4. **Then fix the code**, so that it does not happen again.

The order matters because a leaked key keeps working until it is revoked. Removing the line from the source file, or deleting the commit that added it, does not stop anyone who already copied the key. Removing a secret from Git history is time-consuming, and often unnecessary once the key is revoked. An expiration date on the key would have limited how long the leak was useful, but expiration is not a substitute for secret hygiene.
