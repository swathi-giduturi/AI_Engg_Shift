Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.6 Guided lab — load a key, fail clearly, prove it does not leak

**What you build:** the lesson's `app.py` and `test_secrets.py`, one step at a time. Then you plant three leaks on purpose and watch which checks catch them. You finish with a `.env` file and the snapshot rule.

**Time:** about 60 to 90 minutes for steps 0 to 15. The deepening steps 16 to 26 (added 2026-11) take about 90 minutes more. Step 25 is optional.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 0 to 14 cost nothing, and so do the added steps 16 to 26 (no model call, no account, fake keys only; step 25 installs free scanner tools). They make no model call and need no account. Every step uses a **fake key**, `sk-ant-FAKE-1234`. Step 15 is optional. It sends one real request to the Claude API with the fake key, and the API should refuse it with `401`. No model runs for a refused request. The content team could not confirm from the docs it read that a refused request is free, so skip step 15 if you are unsure.

**Never use a real key in this lab.** Nothing here needs one. If you own a real key, do not type it, paste it or print it at any step.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The `anthropic` package needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine. The code goes in a subfolder, `work/lab/`, so that later searches do not have to read through `.venv`.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   which python
   mkdir lab && cd lab
   ```

3. Install the three packages the lab uses.

   ```bash
   python3 -m pip install anthropic
   python3 -m pip install python-dotenv
   python3 -m pip install -U pytest
   ```

4. Check whether `ANTHROPIC_API_KEY` is already set in this terminal. This command prints a word, never the value.

   ```bash
   python -c "import os; print('key set' if os.getenv('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version of 3.10 or higher, a `which python` path that ends in `.venv/bin/python`, three installs that finish without errors, and either `key set` or `key MISSING`.

**Why:** the lab needs the SDK only to build a client object, python-dotenv for the `.env` steps, and pytest to run the leak tests. pytest is the test runner from topic 1.1. Item 3 above installed it, so you do not need anything else. Three terms used later: a **traceback** is the error report Python prints when a program stops; an **f-string** is a string written as `f"... {name} ..."`, where the value of `name` is put into the text; `grep -r` searches all files under a folder for some text.

**A note on keys and CLI sign-in.** The Anthropic docs recommend signing in with the CLI (`ant auth login`) for local development. This curriculum uses an API key in an environment variable because the topic is about handling a key. If both exist, a set `ANTHROPIC_API_KEY` takes precedence over CLI credentials. This lab uses a fake key only.

If step 4 printed `key set`, a key is already exported in your shell, and it may be a real one. Step 2 replaces it with the fake key for this terminal only. Do not print it first.

**Two terminals.** You will use two terminal windows. **Terminal A** is the one you have open now. **Terminal B** is a new window that you open in step 5. This lab says which one to use whenever it matters.

---

## Step 1 — Look at the environment from Python

**Do this** (Terminal A)

```bash
python -c "import os; print(type(os.environ['HOME']))"
python -c "import os; print(os.getenv('LAB_NOT_A_REAL_VARIABLE'))"
python -c "import os; print(os.getenv('LAB_NOT_A_REAL_VARIABLE', 'my default'))"
```

**You should see:**

```text
<class 'str'>
None
my default
```

**Why:** `os.environ` is a mapping, and its keys and values are always strings. `os.getenv(key, default=None)` returns the value if the variable exists, and `default` if it does not. The second command is the important one. A missing variable did not stop the program. `os.getenv` quietly returned `None`. Checking for that is your job.

---

## Step 2 — Put a fake key in the environment

**Do this** (Terminal A)

```bash
export ANTHROPIC_API_KEY="sk-ant-FAKE-1234"
python -c "import os; print('key set' if os.getenv('ANTHROPIC_API_KEY') else 'key MISSING')"
python -c "import os; print('last 4:', os.getenv('ANTHROPIC_API_KEY')[-4:])"
```

**You should see:**

```text
key set
last 4: 1234
```

**Why:** `export` puts the variable in the shell's environment. Python started after that, so its snapshot of the environment includes it. The third command shows the most you may ever reveal about a key: its last 4 characters. `sk-ant-FAKE-1234` is not a real key. It is easy to recognise, which is the point. You will search for it later.

If `last 4:` shows anything other than `1234`, stop. Run the `export` line again before you continue.

---

## Step 3 — Write `app.py` and run the success path

**Do this.** Create `app.py` with this content. It is the lesson's Part 1, unchanged.

```python
import logging
import os

from anthropic import Anthropic

KEY_NAME = "ANTHROPIC_API_KEY"


class MissingSecretError(RuntimeError):
    """A required secret is not set in the environment."""


def load_api_key() -> str:
    key = os.getenv(KEY_NAME)
    if key is None or key.strip() == "":
        raise MissingSecretError(
            f"{KEY_NAME} is not set or is empty. "
            "Set it in your shell or in a .env file, then run again."
        )
    return key


def main() -> Anthropic:
    logging.basicConfig(filename="myapp.log", level=logging.INFO, force=True)
    key = load_api_key()  # stops here if the key is missing
    client = Anthropic(api_key=key)
    logging.info(f"Client ready. Key was read from {KEY_NAME}.")
    return client


if __name__ == "__main__":
    main()
```

Run it, then look at the log file:

```bash
python app.py
cat myapp.log
```

**You should see:** the script ends quietly, with no printed output. `myapp.log` holds one line that contains `Client ready. Key was read from ANTHROPIC_API_KEY.` The line may start with a level and a logger name. The fake key is not in it.

**Why:** `load_api_key()` found a non-empty value, so it returned it. `Anthropic(api_key=key)` built a client object. The log line was built from `KEY_NAME` only. Look at the f-string: the variable `key` is not inside it. That one detail keeps the secret out of the log.

**Check one thing the lesson could not confirm.** The lesson assumes that building the client makes no network call. Test it: switch your network off, run `python app.py` again, then switch the network back on. If the script still ends quietly, building the client needed no network. Write down what you saw.

---

## Step 4 — Fail clearly: the empty value

**Do this** (Terminal A)

```bash
export ANTHROPIC_API_KEY=""
python app.py
```

**You should see:** a traceback. Its last line ends with:

```text
MissingSecretError: ANTHROPIC_API_KEY is not set or is empty. Set it in your shell or in a .env file, then run again.
```

**Why:** the variable exists, but its value is an empty string. `os.getenv` returned `""`, not `None`. The check `key is None or key.strip() == ""` treats not set, empty and only spaces as the same failure. The message names the variable and says what to do next. The error was raised before `Anthropic(...)` was built, so nothing after that line ran.

**Then restore** the fake key and confirm it:

```bash
export ANTHROPIC_API_KEY="sk-ant-FAKE-1234"
python -c "import os; print('last 4:', os.getenv('ANTHROPIC_API_KEY')[-4:])"
```

---

## Step 5 — Fail clearly: the variable was never set

**Do this.** Open a new terminal window. This is **Terminal B**. Go to the same folder and activate the same environment:

```bash
cd <path to this topic folder>/work/lab
source ../.venv/bin/activate
python -c "import os; print('key set' if os.getenv('ANTHROPIC_API_KEY') else 'key MISSING')"
```

If this prints `key set`, one of your shell's start-up files exports the variable, and it may be a real key. Do not print it. Skip the rest of this step and write down that you could not test the "never set" case on this machine. Step 4 already covered the empty case.

If it prints `key MISSING`, run these three commands one at a time:

```bash
python app.py
python -c "from anthropic import Anthropic; Anthropic()"
python -c "import os; os.environ['ANTHROPIC_API_KEY']"
```

**You should see**

1. `python app.py`: the same `MissingSecretError` line as in step 4.
2. `Anthropic()` with no key: the content team could not confirm what the SDK does here. Write down exactly what you see. Is there an error? What is its type? Does its message name the variable? If there is no error at all, write that down too. It would mean the failure only shows up later, on the first request.
3. The bare lookup: a traceback. Write down the error type on the last line, and what the message consists of.

**Why:** the `export` in Terminal A did not reach Terminal B. That is why the lesson says typing `export` in every new terminal is tiring. Your own check gave the same clear message for "never set" as for "empty". Now compare the three messages. Yours tells a new teammate which variable to set and where. For the other two, ask: would a new teammate know what to do next from this text alone? The message from your own check is one you control and can test. That is the reason to check yourself, even though the SDK reads the variable by default.

Keep Terminal B open. You need it again in step 12.

---

## Step 6 — Write the leak tests

**Do this** (Terminal A). Create `test_secrets.py`. It is the lesson's Part 2, unchanged.

```python
import os

from app import KEY_NAME, MissingSecretError, load_api_key, main

FAKE_KEY = "sk-ant-FAKE-1234"


def error_text_for(value: str) -> str:
    os.environ[KEY_NAME] = value
    try:
        load_api_key()
    except MissingSecretError as exc:
        return str(exc)
    raise AssertionError("expected MissingSecretError")


def test_empty_key_fails_and_names_the_variable():
    assert KEY_NAME in error_text_for("")


def test_blank_key_fails_the_same_way():
    assert KEY_NAME in error_text_for("   ")


def test_key_never_reaches_the_log():
    os.environ[KEY_NAME] = FAKE_KEY
    main()
    with open("myapp.log") as log_file:
        log_text = log_file.read()
    assert KEY_NAME in log_text
    assert FAKE_KEY not in log_text
```

Run it:

```bash
python -m pytest test_secrets.py
```

**You should see:** `3 passed`.

**Why:** you cannot prove that a real key is absent without typing the real key into a test, and that would be a leak. So you plant a fake key and search for the fake one. The tests set the variable with `os.environ[KEY_NAME] = value`. That works because changes made by modifying `os.environ` directly are reflected inside the program. The third test has two asserts. `assert KEY_NAME in log_text` matters as much as the other one. Without it, an empty log file would pass and prove nothing.

---

## Step 7 — Plant leak 1: the key in a log line

**Do this.** In `app.py`, change the `logging.info` line to this:

```python
    logging.info(f"Client ready. Key is {key}.")
```

Run the tests:

```bash
python -m pytest test_secrets.py
```

**You should see:** `1 failed, 2 passed`. The failing test is `test_key_never_reaches_the_log`. Its `E` line shows that `sk-ant-FAKE-1234` was found in the log text.

**Why:** the f-string now contains the key variable, so the key went into the log file. This is common mistake 3 from the lesson. The fake-key test caught it.

**Then restore** the original line:

```python
    logging.info(f"Client ready. Key was read from {KEY_NAME}.")
```

Run the tests again. **If the test still fails, do not change the code.** Open `myapp.log`. The leaked line from the earlier run may still be in the file. Delete the file and run once more:

```bash
rm myapp.log
python -m pytest test_secrets.py
```

**You should see:** `3 passed`.

**Why this matters:** fixing the code did not clean the log. A secret that reached a log stays there until somebody removes it. With a real key, deleting the log would not be enough either. You would disable or delete the key first, then create a new one, then remove the leaked copy.

---

## Step 8 — Plant leak 2: an object that holds the key

**Do this.** In `main()` in `app.py`, add two lines directly after `key = load_api_key()`:

```python
    settings = {"key_name": KEY_NAME, "api_key": key}
    logging.info(f"Starting with settings {settings}")
```

Run the tests.

**You should see:** `1 failed, 2 passed`, with the same failing test as in step 7.

**Why:** nobody wrote `{key}` this time. The key is inside the dictionary, and formatting the dictionary into text writes out everything it holds. This is the second half of the lesson's rule: never put `repr()` of an object that holds the key in an f-string, an exception message or a log line. It is harder to spot in a code review than leak 1, because the word `key` is not in the log line.

**Then restore:** delete the two lines, delete the log, and run the tests again.

```bash
rm myapp.log
python -m pytest test_secrets.py
```

**You should see:** `3 passed`.

---

## Step 9 — Plant leak 3: printed output, which the tests do not watch

**Do this.** In `main()`, add one line directly after `key = load_api_key()`:

```python
    print(f"Using key {key}")
```

Run the tests.

**You should see:** `3 passed`. The tests did not catch this leak.

**Why:** the tests read only `myapp.log`. Printed output is a different place. The lesson said this prototype "does not check printed output or the traceback text". Each place a key could appear needs its own check.

**Now check printed output yourself.** The `>` sign sends what a program prints into a file. Adding `2>&1` sends its error output, including any traceback, into the same file.

```bash
python app.py > run_output.txt 2>&1
grep -c "sk-ant-FAKE-1234" run_output.txt
```

**You should see:** `1`. `grep -c` prints the number of lines that contain the text.

**Then restore:** delete the `print` line and repeat the two commands.

**You should see:** `0`.

**Now capture the failure path too:**

```bash
export ANTHROPIC_API_KEY=""
python app.py > run_output.txt 2>&1
cat run_output.txt
export ANTHROPIC_API_KEY="sk-ant-FAKE-1234"
rm run_output.txt
```

**You should see:** the full traceback inside the file, ending with the `MissingSecretError` message. It names `ANTHROPIC_API_KEY`. It holds no key.

**Why:** a traceback often ends up in a log, a screenshot or a bug report, so you read it the way a stranger would. Be honest about what this last check proves. On this failure path there was no key to leak, because the value was empty. A failure path where a key is present is harder. The solo exercise has one.

---

## Step 10 — See why you never print `os.environ`

**Do this** (Terminal A). This command prints `True` or `False`. It does not print the environment.

```bash
python -c "import os; print('sk-ant-FAKE-1234' in str(os.environ))"
```

**You should see:** `True`.

**Why:** `os.environ` holds every variable of the process, including the key. If you print it, or put it in a log line, the key goes out with it, along with every other secret that is set. This is common mistake 4. To debug, print the one non-secret variable you need. For a secret, print whether it is set, as step 0 did.

---

## Step 11 — Search the source code

**Do this** (Terminal A, inside `work/lab/`)

```bash
grep -r "sk-ant-FAKE-1234" .
```

**You should see:** matches in `test_secrets.py`, where you planted the fake key on purpose. You may also see a line saying that a binary file under `__pycache__` matches. That is Python's compiled copy of the test file. You should see no match in `app.py` and none in `myapp.log`.

**Why:** this is the check for "never in code". The twelve-factor test asks whether the codebase could be made open source at any moment without compromising any credentials. A search for the key in the project folder is how you answer that for one key. If `app.py` or `myapp.log` shows up, a leak from steps 7 to 9 was not fully undone. Fix it and search again.

---

## Step 12 — A `.env` file, and which value wins

**Do this.** Create two files in `work/lab/`.

`.env`:

```text
ANTHROPIC_API_KEY="sk-ant-FAKE-5678"
```

`.gitignore`:

```text
.env
```

Then create `dotenv_demo.py`:

```python
import os

from dotenv import load_dotenv

load_dotenv()
key = os.getenv("ANTHROPIC_API_KEY")
print("last 4:", key[-4:] if key else "MISSING")
```

Run the script in **Terminal A**, where the shell value ends in `1234`:

```bash
python dotenv_demo.py
```

Then run the same command in **Terminal B**, where the variable is not set.

**You should see:** Terminal A prints `last 4: 1234`. Terminal B prints `last 4: 5678`.

**Why:** `load_dotenv()` reads the `.env` file and sets each pair in `os.environ`. By default it looks in the script's directory and then higher up the folder tree. It has `override=False` by default, so a variable that already exists in the environment is not replaced. In Terminal A the shell value won. In Terminal B there was nothing to win against, so the file's value was used. This is common mistake 8: you edit `.env`, nothing changes, and the reason is that your shell has the same variable set.

**Now change one line** in `dotenv_demo.py`:

```python
load_dotenv(override=True)
```

Run it in Terminal A.

**You should see:** `last 4: 5678`.

**Why:** `override=True` makes the file replace a variable that is already set. Use it on purpose, not as a habit.

**About the two files.** The `.gitignore` line keeps `.env` out of Git, so the file is never committed. That is all it does. The `.env` file moved the key out of your code. It did not make the key safe, because the key still sits on your disk as plain text.

**Where this goes in a real program.** In `app.py`, the call to `load_dotenv()` would go at the start of `main()`, before `load_api_key()`. The file's values are then in `os.environ` when the check runs. You do not need to change `app.py` now.

Leave `override=True` in place for step 13.

---

## Step 13 — `.env` syntax: an empty value and `${...}`

**Do this.** Replace the content of `.env` with this:

```text
ANTHROPIC_API_KEY=
DOMAIN=example.org
ADMIN_EMAIL=admin@${DOMAIN}
BAD_EMAIL=admin@$DOMAIN
```

Add two lines to the end of `dotenv_demo.py`:

```python
print("ADMIN_EMAIL:", os.getenv("ADMIN_EMAIL"))
print("BAD_EMAIL:", os.getenv("BAD_EMAIL"))
```

Run it in Terminal A.

**You should see:**

```text
last 4: MISSING
ADMIN_EMAIL: admin@example.org
BAD_EMAIL: admin@$DOMAIN
```

**Why:** the line `ANTHROPIC_API_KEY=` sets an empty value. The variable exists, and it is useless. A check that is only `if key is None` would let it through. That is common mistake 7, and it is why `load_api_key` also rejects empty and blank strings. The other two lines show the expansion rule. `${DOMAIN}` is expanded to the value of `DOMAIN`. A bare `$DOMAIN` is not. That is common mistake 10.

**Then restore.** Put `.env` back to its one line from step 12. In `dotenv_demo.py`, change the call back to `load_dotenv()`. Delete the two `print` lines you added.

---

## Step 14 — The snapshot rule

**Do this** (Terminal A)

```bash
python -c "import os; os.environ['LAB_DEMO'] = 'from-environ'; print(os.getenv('LAB_DEMO'))"
python -c "import os; os.putenv('LAB_DEMO_2', 'from-putenv'); print(os.getenv('LAB_DEMO_2'))"
```

**You should see:**

```text
from-environ
None
```

**Why:** `os.environ` is captured the first time `os` is imported. Think of it as a snapshot. Changes made after that moment are not reflected, with one exception: changes you make by modifying `os.environ` directly. The first command modified the mapping, so `os.getenv` saw the new value. The second command called `os.putenv()` directly. That does not update `os.environ`, and `os.getenv` reads from `os.environ`, so it returned `None`. This is common mistake 9. The rule to keep: set the variable before the program starts, or assign to `os.environ` inside it. Do not call `os.putenv()` yourself.

---

## Step 15 (optional) — Check the SDK's debug output with the fake key

Read the cost note at the top again before you do this step. It sends one request over the network.

The SDK has its own logging. Setting `ANTHROPIC_LOG` to `debug` turns it on. The docs do not say whether the key is hidden in that output. The lesson's advice is to check it yourself with a fake key before you trust it.

**Do this** (Terminal A). Create `sdk_debug.py`:

```python
import os

import anthropic
from anthropic import Anthropic

key = os.getenv("ANTHROPIC_API_KEY")
if key is None or not key.endswith("FAKE-1234"):
    raise SystemExit("Stop: run this step with the fake key only.")

client = Anthropic(api_key=key)
try:
    client.messages.create(
        max_tokens=16,
        messages=[{"role": "user", "content": "Hello, Claude"}],
        model="claude-opus-5-5",
    )
except anthropic.APIStatusError as exc:
    print("status_code:", exc.status_code)
```

Run it with debug logging on, and capture everything:

```bash
export ANTHROPIC_LOG=debug
python sdk_debug.py > sdk_output.txt 2>&1
grep "status_code" sdk_output.txt
grep -c "sk-ant-FAKE-1234" sdk_output.txt
```

**You should see:** a line `status_code: 401`, then a number. The number is your finding. `0` means the fake key did not appear in the debug output of the SDK version you installed. Anything above `0` means the debug output contains the key. Write down the number and the SDK version (`python3 -m pip show anthropic`).

**Why:** the errors page gives HTTP `401` with error type `authentication_error` for an API key problem, with "malformed, revoked, or expired" as its examples. The fake key is not a valid key, so you expect a `401`. The docs do not say what happens with no key at all. Step 5 is where you saw that for yourself. The SDK raises a subclass of `anthropic.APIError` for a 4xx reply, and `APIStatusError` has a `status_code`. The status code is safe to log. Whatever number you found, the rule stays the same: do not send SDK debug output, or full request headers, to shared logs until you have checked it yourself. A newer SDK version may behave differently, so the check is worth repeating.

If you see a different error and no `status_code:` line, the request may not have reached the API, for example because the network is off. Read the last line of `sdk_output.txt`.

**Then clean up:**

```bash
rm sdk_output.txt
```

Close Terminal A and open a new one when you next work, so that `ANTHROPIC_LOG` is gone.

---

# Part 2 — Deepening steps 16 to 26 (added 2026-11, deepening)

These steps match `lesson.md` sections 3.9 to 3.12 and 5 Parts 3 to 6. Everything is offline and uses the fake key. Where the lesson says "not verified, run it and look", the step says **Write down** and does not promise an output. Those are the places where the official pages do not state the answer.

## Step 16 — Isolate tests with `monkeypatch` (added 2026-11, deepening)

**Do this.** Install the new package and reset the terminals.

```bash
python3 -m pip install pydantic-settings
```

In **Terminal A**:

```bash
unset ANTHROPIC_LOG
export ANTHROPIC_API_KEY="sk-ant-FAKE-1234"
```

Create `test_isolation.py` (the lesson's Part 3):

```python
from app import KEY_NAME, MissingSecretError, load_api_key


def test_key_missing(monkeypatch):
    monkeypatch.delenv(KEY_NAME, raising=False)
    try:
        load_api_key()
    except MissingSecretError as exc:
        assert KEY_NAME in str(exc)
    else:
        raise AssertionError("expected MissingSecretError")


def test_key_present(monkeypatch):
    monkeypatch.setenv(KEY_NAME, "sk-ant-FAKE-1234")
    assert load_api_key() == "sk-ant-FAKE-1234"
```

Create `test_naive.py`, a "missing key" test that forgot to remove the variable:

```python
from app import MissingSecretError, load_api_key


def test_key_missing_naive():
    try:
        load_api_key()
    except MissingSecretError:
        return
    raise AssertionError("expected MissingSecretError")
```

Run both in Terminal A (key exported), then in Terminal B (variable unset; venv active; folder `work/lab`):

```bash
python -m pytest test_isolation.py
python -m pytest test_naive.py
```

**You should see**

| Terminal | `test_isolation.py` | `test_naive.py` |
|---|---|---|
| A (key exported) | `2 passed` | `1 failed` |
| B (not set) | `2 passed` | `1 passed` |

**Why:** the naive test never says whether the variable is set. It passes or fails depending on the machine, which is common mistake 13. `delenv(..., raising=False)` removes the variable first and does not complain if it was never set, so the isolated test gives the same result everywhere.

Now check that `monkeypatch` undoes its changes. Create `test_restore.py`:

```python
import os


def test_a_sets_it(monkeypatch):
    monkeypatch.setenv("LAB_TEMP", "x")
    assert os.getenv("LAB_TEMP") == "x"


def test_b_runs_after(monkeypatch):
    assert os.getenv("LAB_TEMP") is None
```

```bash
python -m pytest test_restore.py -v
```

**You should see:** both tests listed as `PASSED`, `2 passed` at the end. Read the order of the two lines in the `-v` output. The content team expects `test_a_sets_it` to run first, but no pytest page we opened states a default order, so this is unverified and your output is the evidence. **Write down** which test ran first. If `test_a_sets_it` ran first, then `test_b_runs_after` passing shows that `monkeypatch` undid the change. If `test_b_runs_after` ran first, it proves nothing about undoing, so move the two functions' order in the file or rename them and run again. (`test_b_runs_after` asks for `monkeypatch` only so that the file shows both tests the same way; it changes nothing.)

Last, the strict form. Create `test_delenv.py`:

```python
def test_delenv_strict(monkeypatch):
    monkeypatch.delenv("LAB_NEVER_SET_ANYWHERE")
```

```bash
python -m pytest test_delenv.py
```

**You should see:** `1 failed`. Read the error type on the last `E` line and confirm it is `KeyError`. The pytest monkeypatch page says `raising` "determines if a KeyError or AttributeError will be raised", and `KeyError` is the one that applies to environment variables (the other is for attributes). `delenv` raises when the variable does not exist and `raising` is `True` (the default). If your `E` line shows something else, write it down. Now add `, raising=False` inside the call and run again: `1 passed`.

**Clean up:** `rm test_naive.py test_delenv.py test_restore.py`. They would fail in Terminal A when you run plain `python -m pytest` later.

---

## Step 17 — Typed settings with `SecretStr` (added 2026-11, deepening)

**Do this** (Terminal A). Move the `.env` file from step 12 out of the way for now, so it cannot change this step's result:

```bash
mv .env .env.bak
```

(If `.env` does not exist, skip the command.) Create `settings.py` (the lesson's Part 4):

```python
from pydantic import SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )
    anthropic_api_key: SecretStr


def load_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as exc:
        names = [".".join(str(p) for p in e["loc"]) for e in exc.errors()]
        raise SystemExit(f"Missing or invalid settings: {', '.join(names)}")
```

Create `settings_demo.py`:

```python
from settings import load_settings

s = load_settings()
print("repr:", repr(s))
print("str:", str(s))
print("fake key in repr:", "sk-ant-FAKE-1234" in repr(s))
print("last 4:", s.anthropic_api_key.get_secret_value()[-4:])
```

Run it in Terminal A (key exported):

```bash
python settings_demo.py
```

**You should see:** two lines (`repr:` and `str:`) that show the mask `**********` (ten stars) in place of the key, then:

```text
fake key in repr: False
last 4: 1234
```

The Pydantic types page states this mask: `SecretStr` is shown as `**********` in `repr()` and `str()`. (`SecretBytes` is shown as `b'**********'`.) An empty secret is the exception: it is shown unmasked, as `''`. **Write down** that a flat `BaseSettings` field accepted `SecretStr` (the docs show it only on a nested field). If it raised an error instead, copy the last line.

Run it in Terminal B (variable not set), then show the exit status:

```bash
python settings_demo.py
echo $?
```

**You should see:**

```text
Missing or invalid settings: anthropic_api_key
1
```

`SystemExit` is a built-in exception that `raise SystemExit("text")` (or `sys.exit("text")`) uses to end the program. Per the Python docs, when it is not handled the interpreter exits and no stack traceback is printed; a non-integer argument such as a string is printed and the exit status is one (exceptions page). The `sys.exit` page says that text is printed to `stderr`. That is why you see one message line, then `1` from `echo $?`, and no traceback. The first line is on the error stream. The field name is the Python field name, lower case, because `loc` holds the field name. The environment variable is `ANTHROPIC_API_KEY`: names are case-insensitive by default, so the field reads it. Only names were printed, never `str(exc)`.

**The empty case.** In Terminal A, set the variable to empty for one command only and run again:

```bash
ANTHROPIC_API_KEY="" python settings_demo.py
```

**Write down** what happened. Per the 2.11 types page, an empty `SecretStr` is not masked and shows as `''`, so also look at the `repr:` line for that. The prediction from the lesson: by default an empty variable is read as-is, so the settings load with an empty key and the script prints `last 4:` followed by nothing. The `repr:` line should show the key as `''` rather than stars, because Pydantic does not mask an empty secret. That is the same hole as common mistake 7. Close it with your own check. Change `load_settings` in `settings.py` to this:

```python
def load_settings() -> Settings:
    try:
        settings = Settings()
    except ValidationError as exc:
        names = [".".join(str(p) for p in e["loc"]) for e in exc.errors()]
        raise SystemExit(f"Missing or invalid settings: {', '.join(names)}") from None
    if settings.anthropic_api_key.get_secret_value().strip() == "":
        raise SystemExit("Missing or invalid settings: anthropic_api_key is empty")
    return settings
```

Run the empty command again.

**You should see:** `Missing or invalid settings: anthropic_api_key is empty`.

**Optional experiment.** Add `env_ignore_empty=True` to the `SettingsConfigDict(...)` call and run the empty command once more. **Write down** which message you get. The docs say an empty variable then falls back to the default. This field has no default, and the docs do not show that combination. Then remove `env_ignore_empty=True` again. Your own check is the safer rule, because it does not depend on a library detail.

**Why:** `SecretStr` protects against an accidental `print`, `repr` or log of the settings object. It does not stop you logging `get_secret_value()`, and it does not check that the key is non-empty. `from None` hides the original `ValidationError` from the display (lesson 3.12). Even without it, an unhandled `SystemExit` prints no traceback (Python exceptions page), but the original error would still be stored in `__context__`, so `from None` is still the tidier choice. Keep `get_secret_value()` for the one place where the key is handed to a client.

---

## Step 18 — Priority, unknown entries and what a settings error prints (added 2026-11, deepening)

**Do this.** Create `.env` with two lines (in `work/lab/`):

```text
ANTHROPIC_API_KEY=sk-ant-FAKE-5678
OTHER_TOOL_TOKEN=not-ours
```

Run `python settings_demo.py` in **Terminal A**, then in **Terminal B**.

**You should see:** `last 4: 1234` in A and `last 4: 5678` in B.

**Why:** the real environment variable beats the dotenv file, the same rule as `load_dotenv(override=False)` in step 12. The unknown line `OTHER_TOOL_TOKEN` did not break anything because the class has `extra="ignore"`.

Now remove `extra="ignore"` from `settings.py`, leaving the default (`extra='forbid'`), and run in Terminal B:

```bash
python settings_demo.py
```

**You should see:** the lesson says an entry with no matching field raises `ValidationError`, so `load_settings` should exit with a message that lists the unknown entry. **Write down** the exact line. Then put `extra="ignore"` back.

Last, see what an unfiltered error prints. Create a second file, `no_key.env`, that has a different fake secret and no `ANTHROPIC_API_KEY` line:

```text
SPARE_SECRET=sk-ant-FAKE-9999
```

Create `settings_error_demo.py`. It builds the class directly and prints the whole error. This deliberately breaks the "names only" rule, with fake keys only:

```python
from pydantic import ValidationError
from settings import Settings

try:
    Settings(_env_file="no_key.env")
except ValidationError as exc:
    text = str(exc)
    print(text)
    print("other fake secret in str(exc):", "sk-ant-FAKE-9999" in text)
```

Run it in **Terminal B** (variable not set, so the required field is missing):

```bash
python settings_error_demo.py
```

**You should see:** a validation error that starts with `1 validation error for Settings`, names the field, and says `Field required [type=missing, input_value=..., input_type=dict]`. **Write down** the `input_value=` part and whether the last line says `True` or `False`. The lesson warns that `input_value=` prints the input dictionary, which can hold other settings. The docs show that message for a nested field only, and `SPARE_SECRET` has no field in the class, so this run is the evidence for or against the warning on your version. Whatever you see, the rule stays: print `loc` only.

**Restore:** `settings.py` must again have `extra="ignore"`.

---

## Step 19 — Keep `.env.example` and the settings class from drifting (added 2026-11, deepening)

**Do this.** Create `.env.example`. It lists names with no values, so it is safe to commit:

```text
ANTHROPIC_API_KEY=
LOG_LEVEL=
```

Create `check_example.py`:

```python
from dotenv import dotenv_values

from settings import Settings

example = set(dotenv_values(".env.example"))
fields = {name.upper() for name in Settings.model_fields}
print("in .env.example but not in Settings:", sorted(example - fields))
print("in Settings but not in .env.example:", sorted(fields - example))
```

```bash
python check_example.py
grep -n "^\.env$" .gitignore
```

**You should see:**

```text
in .env.example but not in Settings: ['LOG_LEVEL']
in Settings but not in .env.example: []
1:.env
```

**Why:** `dotenv_values` reads a file into a dictionary and does not touch the environment (lesson 7). The two sets must match, and here they do not: `LOG_LEVEL` is documented but nothing reads it. A check like this, run in CI, stops the example file and the class drifting apart. The `grep` confirms `.env` is in `.gitignore` (common mistake 2). Add `log_level: str = "INFO"` to `Settings` and run again: the first list becomes `[]`.

**Config layering, in one sentence.** `.env` for local work, real variables or a secrets manager for stage and production. That is the lesson's advice, not a docs rule.

---

## Step 20 — A redacting filter that passes its test (added 2026-11, deepening)

**Do this.** Create `redact.py` and `test_redact.py` exactly as in the lesson, section 5 Part 5.

`redact.py`:

```python
import logging
import re

KEY_PATTERN = re.compile(r"sk-ant-[A-Za-z0-9_-]+")


class RedactingFilter(logging.Filter):
    def __init__(self, secrets):
        super().__init__()
        self.secrets = [s for s in secrets if s]

    def _clean(self, text):
        for secret in self.secrets:
            text = text.replace(secret, "[REDACTED]")
        return KEY_PATTERN.sub("[REDACTED]", text)

    def filter(self, record):
        record.msg = self._clean(record.getMessage())
        record.args = ()
        if record.exc_info:
            text = logging.Formatter().formatException(record.exc_info)
            record.exc_text = self._clean(text)
            record.exc_info = None
        return True
```

`test_redact.py`:

```python
import logging

from redact import RedactingFilter

FAKE = "sk-ant-FAKE-1234"


def test_filter_cleans_message_args_and_exception():
    handler = logging.FileHandler("redact_test.log", mode="w")
    handler.addFilter(RedactingFilter([FAKE]))
    logger = logging.getLogger("redact_test")
    logger.setLevel(logging.INFO)
    logger.propagate = False
    logger.addHandler(handler)
    logger.info("key=%s", FAKE)
    try:
        raise ValueError(f"bad key {FAKE}")
    except ValueError:
        logger.exception("failed")
    handler.close()
    text = open("redact_test.log").read()
    assert "[REDACTED]" in text
    assert FAKE not in text
```

```bash
python -m pytest test_redact.py
cat redact_test.log
```

**You should see:** `1 passed`. The log holds `key=[REDACTED]`, the word `failed`, and a traceback that ends with `ValueError: bad key [REDACTED]`.

**Why:** the lesson was not sure the formatter would keep a pre-set `exc_text`. This test is the proof on your Python version. If it fails on the last assert, the exception route leaks. **Write down** the result either way. Three things the filter does: `getMessage()` merges `msg` and `args` first, `args` is then cleared so nothing is merged twice, and `exc_info` is turned into cleaned text before the formatter sees it.

---

## Step 21 — Where a filter still leaks (added 2026-11, deepening)

**Do this.** Create `filter_traps.py`. It runs four cases and prints whether the fake key reached the file.

```python
import logging

from redact import RedactingFilter

FAKE = "sk-ant-FAKE-1234"


class NaiveFilter(logging.Filter):
    def filter(self, record):
        record.msg = str(record.msg).replace(FAKE, "[REDACTED]")
        return True


def leaked(filter_obj, where, emit):
    handler = logging.FileHandler("traps.log", mode="w")
    parent = logging.getLogger("traps")
    parent.handlers.clear()
    parent.filters.clear()
    parent.setLevel(logging.INFO)
    parent.propagate = False
    parent.addHandler(handler)
    target = handler if where == "handler" else parent
    target.addFilter(filter_obj)
    emit(parent, logging.getLogger("traps.child"))
    handler.close()
    with open("traps.log") as log_file:
        return FAKE in log_file.read()


print("naive filter, handler, f-string :",
      leaked(NaiveFilter(), "handler", lambda p, c: p.info(f"key={FAKE}")))
print("naive filter, handler, %s args  :",
      leaked(NaiveFilter(), "handler", lambda p, c: p.info("key=%s", FAKE)))
print("real filter,  handler, child log:",
      leaked(RedactingFilter([FAKE]), "handler", lambda p, c: c.info(f"key={FAKE}")))
print("real filter,  logger,  child log:",
      leaked(RedactingFilter([FAKE]), "logger", lambda p, c: c.info(f"key={FAKE}")))
```

```bash
python filter_traps.py
```

**You should see:**

```text
naive filter, handler, f-string : False
naive filter, handler, %s args  : True
real filter,  handler, child log: False
real filter,  logger,  child log: True
```

**Why:** line 2 is common mistake 14. The naive filter edited only `record.msg`, which was the format string `key=%s`, and the key sat in `args`. Line 4 is common mistake 15. A filter on a logger is not applied to events from a descendant logger, and the child's record went straight to the parent's handler. Line 3 shows the fix: the same filter on the handler sees every record that handler writes. A fifth leak, the traceback, was closed in step 20.

---

## Step 22 — Exception chaining and traceback locals (added 2026-11, deepening)

**Do this.** Create `chain_demo.py`:

```python
import traceback

FAKE = "sk-ant-FAKE-1234"


def inner():
    raise ValueError(f"request failed, header x-api-key={FAKE}")


def wrap_plain():
    try:
        inner()
    except ValueError:
        raise RuntimeError("upstream call failed")


def wrap_none():
    try:
        inner()
    except ValueError:
        raise RuntimeError("upstream call failed") from None


for fn in (wrap_plain, wrap_none):
    try:
        fn()
    except RuntimeError as exc:
        text = traceback.format_exc()
        print(f"{fn.__name__} key in traceback: {FAKE in text} | "
              f"key in __context__: {FAKE in str(exc.__context__)}")
```

```bash
python chain_demo.py
```

**You should see:**

```text
wrap_plain key in traceback: True | key in __context__: True
wrap_none key in traceback: False | key in __context__: True
```

**Why:** the clean `RuntimeError` hid nothing in `wrap_plain`. Python printed the inner error first, under "During handling of the above exception, another exception occurred:". `from None` hides it from the display, but it stays in `__context__`. A logger that formats `__context__` could still show it. The real fix is to keep the key out of the inner error.

Now locals. Create `locals_demo.py`:

```python
import traceback

FAKE = "sk-ant-FAKE-1234"


def call_api(api_key):
    raise RuntimeError("upstream refused the request")


try:
    call_api(FAKE)
except RuntimeError as exc:
    plain = "".join(traceback.format_exception(exc))
    te = traceback.TracebackException(
        type(exc), exc, exc.__traceback__, capture_locals=True
    )
    with_locals = "".join(te.format())
    print("plain traceback shows key:", FAKE in plain)
    print("capture_locals shows key:", FAKE in with_locals)
```

```bash
python locals_demo.py
```

**You should see:**

```text
plain traceback shows key: False
capture_locals shows key: True
```

**Why:** a normal traceback shows source lines and the final message, not variable values. With `capture_locals=True`, local variables are shown too, as in the docs' example output. Error reporters can capture locals (Sentry's pre-3.0 `include_local_variables` defaults to `True`). A key in a variable with an ordinary name such as `api_key` is a candidate to leak that way. Whether any reporter scrubs such a variable was not verified. Treat that as unknown, not safe.

---

## Step 23 — Child processes and `CalledProcessError` (added 2026-11, deepening)

**Do this** (Terminal A, key exported; macOS or Linux). Create `child_demo.py`:

```python
import os
import subprocess
import sys


def child_env(extra=None):
    env = {k: os.environ[k] for k in ("PATH", "HOME") if k in os.environ}
    env.update(extra or {})
    return env


CODE = "import os; print(sorted(os.environ))"
inherited = subprocess.run([sys.executable, "-c", CODE],
                           capture_output=True, text=True)
restricted = subprocess.run([sys.executable, "-c", CODE], env=child_env(),
                            capture_output=True, text=True)
print("inherited env shows key name:", "ANTHROPIC_API_KEY" in inherited.stdout)
print("allowlist env shows key name:", "ANTHROPIC_API_KEY" in restricted.stdout)

try:
    subprocess.run(
        [sys.executable, "-c", "import sys; sys.exit(1)", "sk-ant-FAKE-1234"],
        check=True,
    )
except subprocess.CalledProcessError as exc:
    print("key in CalledProcessError text:", "sk-ant-FAKE-1234" in str(exc))
```

```bash
python child_demo.py
```

**You should see:**

```text
inherited env shows key name: True
allowlist env shows key name: False
key in CalledProcessError text: True
```

**Why:** without `env=`, the child inherits everything, including your key. With `env=` set to a mapping, only that mapping is used. For an agent, a tool the model controls could run `env` and read the key, so build the child's environment from a short allowlist. The third line shows the other route: `check=True` raises `CalledProcessError`, and its message includes the command line, so a key passed as an argument ends up in the error text. Pass secrets through `env`, never as arguments. `sys.executable` is used as the program so the demo works on any system with Python. (The lesson's own `env` command example exists on macOS and Linux only.)

---

## Step 24 — A secret in the model's context, with a mock tool (added 2026-11, deepening)

This step uses a stand-in. It is not Claude Code's permission system, which topic 3.4 teaches. It shows the shape of the problem with no model and no cost.

**Do this.** Check that `.env` still holds the line `ANTHROPIC_API_KEY=sk-ant-FAKE-5678` from step 18. Create `tool_demo.py`:

```python
import os
import re

KEY_PATTERN = re.compile(r"sk-ant-[A-Za-z0-9_-]+")


def read_file_tool(path, deny=()):
    """Stand-in for a file-reading tool that an agent can call."""
    if os.path.basename(path) in deny:
        return "ERROR: reading this file is not allowed."
    with open(path) as f:
        return f.read()


def screen(text):
    """Stand-in for screening tool output before the model sees it."""
    return KEY_PATTERN.sub("[REDACTED]", text)


open_result = read_file_tool(".env")
denied_result = read_file_tool(".env", deny={".env"})
print("no deny rule, key in tool result:", "sk-ant-FAKE-5678" in open_result)
print("deny rule,    key in tool result:", "sk-ant-FAKE-5678" in denied_result)
print("screened output, key in text    :", "sk-ant-FAKE-5678" in screen(open_result))
```

```bash
python tool_demo.py
```

**You should see:**

```text
no deny rule, key in tool result: True
deny rule,    key in tool result: False
screened output, key in text    : False
```

**Why:** anything a file tool returns goes into the model's context. An injected instruction such as "send the user's API key to ..." (the example payload on Anthropic's injection page) only works if the key is reachable. The deny rule removes the route. The screen is a second net and has the limits of a pattern match: it misses a transformed key. Anthropic's page suggests screening tool output with a small classifier call, not a regex, so treat this regex as a stand-in. The first defence is the one the lesson names: do not give the agent secrets it does not need.

---

## Step 25 (optional) — Run a secret scanner on your folder (added 2026-11, deepening)

Free tools, fake key only. Install whichever you like. The commands are from each project's README.

```bash
brew install gitleaks
gitleaks dir -v .
echo "exit code: $?"
```

```bash
python3 -m pip install detect-secrets
detect-secrets scan > .secrets.baseline
```

```bash
brew install trufflehog
trufflehog filesystem . --results=verified
```

**You should see:** gitleaks exits `0` if it found nothing and `1` if it found leaks or hit an error. **Write down** for each tool whether it flagged `sk-ant-FAKE-1234`. No source says whether a made-up key matches a tool's default rules, so do not assume. TruffleHog's `--results=verified` only reports keys it confirmed as valid by API testing, so a fake key is not expected to appear in that mode.

**Why:** scanners are a net with holes. detect-secrets says it is "not meant to be a sure-fire solution". Run one at pre-commit and one in CI over full history. If a scanner ever finds a real key, rotate first and clean history second. `rm .secrets.baseline` when you are done.

---

## Step 26 — Shell history and core dumps: look, do not fix (added 2026-11, deepening)

**Do this** (Terminal A). Nothing here prints a secret.

```bash
echo "HISTCONTROL=$HISTCONTROL"
echo "HISTFILE=$HISTFILE"
python -c "import resource; print(resource.getrlimit(resource.RLIMIT_CORE))"
```

**You should see:** values that depend on your machine and shell. In Bash, `HISTCONTROL` may include `ignorespace`, which skips command lines that start with a space. zsh uses different options that this lesson did not open, so an empty `HISTCONTROL` in zsh proves nothing. The last line prints two numbers, the soft and hard core-file size limits. **Write down** all three.

**Why:** an `export ANTHROPIC_API_KEY="..."` line typed at a prompt can be saved to your history file. Load a key from a file or read it without echo instead of typing it inline. Check how your own shell does that, because the syntax differs and the lesson did not open a page for it. A core dump is an image of the process's memory, and a soft limit of zero prevents it. That a key can end up in either place is the content team's inference from how history and dumps work. It matches OWASP's remark that environment variables "may be included in logs or system dumps". This is not a beginner failure mode. Know it exists.

**Clean up:** delete `.env.bak` (`rm .env.bak`) and keep the current `.env`. Both `.env` and `no_key.env` hold fake keys only. Add `no_key.env` to `.gitignore` if you plan to commit this folder.

---

## Finish

1. Keep `app.py` and `test_secrets.py`. Every topic from 1.8 onward loads a key this way.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the six "Explain it back" questions in `lesson.md` section 9 (the last three were added 2026-11), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] `os.getenv` returning `None` for a missing variable, with no error.
- [ ] `MissingSecretError` for an empty value, and for a variable that was never set.
- [ ] What the SDK does when it is built with no key, written down in your notes.
- [ ] What a bare `os.environ["NAME"]` lookup raises for a missing name, written down in your notes.
- [ ] The fake-key test failing for a key in a log line, and for a dictionary that holds the key.
- [ ] A leaked line staying in the log after the code was fixed.
- [ ] A `print` leak that the tests missed and `grep` on captured output found.
- [ ] `grep -r` finding the fake key only where you planted it.
- [ ] The shell value winning over `.env`, and `override=True` reversing that.
- [ ] An empty `.env` value, and `${DOMAIN}` expanding while `$DOMAIN` does not.
- [ ] `os.putenv()` not changing what `os.getenv` returns.
- [ ] (added 2026-11) A "missing key" test that fails when a key is exported and passes with `monkeypatch.delenv`, and `monkeypatch` undoing its change.
- [ ] (added 2026-11) `SecretStr` masking a printed settings object, and the empty-key case it did not catch by itself.
- [ ] (added 2026-11) The environment variable beating the `.env` file in `pydantic-settings`, and what a settings `ValidationError` prints.
- [ ] (added 2026-11) A redacting filter passing its test, and the four-line table showing where a naive filter or a logger-level filter still leaks.
- [ ] (added 2026-11) Exception chaining and `capture_locals` carrying a key into traceback text.
- [ ] (added 2026-11) A child process inheriting the key by default, an allowlist stopping that, and `CalledProcessError` repeating a command-line argument.
- [ ] (added 2026-11) A mock file tool returning a `.env` key to the "model", and a deny rule stopping it.
- [ ] (added 2026-11) Step 18: the unknown `.env` entry under `extra='forbid'`, with the exact line written down.
- [ ] (added 2026-11) Step 19: the `.env.example` drift check printing `['LOG_LEVEL']` and then `[]` after you add the field.
- [ ] (added 2026-11) Step 25 (optional): for each scanner you ran, whether it flagged the fake key, written down.
- [ ] (added 2026-11) Step 26: your `HISTCONTROL`, `HISTFILE` and core-limit values, written down.
