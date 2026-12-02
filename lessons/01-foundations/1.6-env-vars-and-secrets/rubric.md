# 1.6 Rubric — grade your own exercise

Use this on your `stock_client.py` and `test_stock_client.py` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_stock.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | With the variable never set, the program stops with `MissingSecretError` and the message names `WAREHOUSE_API_KEY` | Check A |
| M3 | Empty and blank values are rejected in the same way as a variable that is not set | Checks 2a, 2b |
| M4 | With a missing key, no request is sent | Check 2c; `load_api_key()` is called before `get_stock` in `main` |
| M5 | No error message contains a key. This holds for `MissingSecretError` and for `AuthError` | Check 4c; read both `raise` statements and confirm the key variable is in neither |
| M6 | The log never contains a key, on the success path and on the refused path | Checks 3e, 4e |
| M7 | The log does contain the variable's name and the status code | Checks 3c, 4d |
| M8 | Printed output and the traceback contain no key on the refused path | Check D prints `0` |
| M9 | No key-shaped string is in `stock_client.py`, and the client does not read the mock's key | Checks 6a, 6b; check E |
| M10 | `test_stock_client.py` has at least the four required tests, and they pass | Check C, first command |
| M11 | Your tests fail when a leak is planted in the log line, and again when the reply body is added to the `AuthError` message | Check C, steps 1 and 3 |
| M12 | No real key was used anywhere, and `os.environ` is never printed or logged | Read your files; check 6c |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | The error message helps | `MissingSecretError` names the variable and says what to do next. A new teammate could act on it without asking anyone |
| Q2 | The `401` message helps | `AuthError` names the status, names the variable, and says what to check. It does not guess at causes it cannot know |
| Q3 | One name for the variable | The text `WAREHOUSE_API_KEY` appears once in `stock_client.py`, as the value of `KEY_NAME`. Every message uses `KEY_NAME` |
| Q4 | One place turns the key into text | Only `key_hint` does. No other line formats, slices or joins the key |
| Q5 | `key_hint` is safe for short keys | A key shorter than 12 characters gives `(hidden)` (check 5b) |
| Q6 | The key lives in as few places as possible | It is a local variable in `main` and an argument to `get_stock`. It is not a module-level name, and not a field of a settings object |
| Q7 | Paired asserts | Every "not in" assert in your tests has a matching "in" assert that proves the text was written |
| Q8 | The refused path is tested fully | Your test checks `str(exc)`, `repr(exc)` and the log, with the wrong fake key |
| Q9 | Log lines are useful | One line per request with the path and the status code. Someone reading only the log could tell what happened |
| Q10 | Readability | Loading the key, sending the request and starting the program are three separate functions, and each fits on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is the key read at import time, in a module-level line such as `KEY = os.getenv(...)`? Then a missing key is found when the module is imported, or never, and tests cannot change the value.
- Is the check for a missing key in more than one place? There should be one function that decides what "missing" means.
- Is the client created inside `get_stock` or `main`? Then the functions cannot be tested against the mock without changing them.
- Does the key travel inside a dictionary or object together with ordinary settings? That object will be printed one day. Section 3.8 of the lesson is about exactly this.
- Does `main` catch `MissingSecretError` and carry on with a default or an empty key? Failing clearly means stopping.
- Is the check for the key placed after the request, or inside `get_stock`? It belongs at startup, before any request.
- Can a caller tell "the key is missing" from "the key was refused" by the error type alone, without reading the message text?

### Code

- `if key is None:` or `if not key:` used alone. The first lets `""` and `"   "` through. The second lets `"   "` through.
- `os.getenv(KEY_NAME, "something")` with a default value. For a secret, a default is a hardcoded key, and it also means the missing case is never detected.
- A bare `os.environ[KEY_NAME]` with no check around it. The error message is then not yours.
- The key variable inside any f-string. Search your file for `{key`.
- `r.text`, `r.json()`, `r.headers`, `r.request` or the headers dictionary inside a message or log line.
- A test with only "not in" asserts. It passes on an empty log file.
- A test that compares `len(mock_warehouse.calls)` with a fixed number. The list is shared by all tests in the run.
- `logging.basicConfig` called without `force=True`, or called after the first log line. Lines may then go nowhere.
- `raise_for_status()` called before the `401` check. The `401` then leaves as `httpx.HTTPStatusError` and your `AuthError` is never raised.
- The `401` branch returning `None` or an empty dictionary where it should raise.

### Security

- A key in an error message. Remember that the mock repeats the key in its `401` body, so the reply body counts as an object that holds the key.
- A key in a log line, in printed output, or in the output of a `print` you added while debugging and forgot.
- `key_hint` returning 4 characters of a very short key, or more than 4 characters of any key.
- A fake key left in `stock_client.py` from an early experiment. Check 6a looks for `wh-FAKE` only. Read the file yourself for any other literal string that looks like a key.
- `stock.log` or `run_output.txt` left in the folder with a leaked line from check C. Fixing the code did not clean the file.
- If you did the stretch: is `.env` listed in `.gitignore`? Does `.env.example` hold a name and no value?
- Did you export a key in your terminal that is not fake? This exercise needs none.
- A limit to state, even though you cannot fix it here: environment variables are generally accessible to all processes, and may be included in logs or system dumps. Your client is careful with the key. The environment it reads from is not a vault.

### Performance (cost and speed)

This exercise makes no paid call, so performance here means wasted work and wasted time.

- A request sent when the key is missing. It costs a round trip and returns a `401` that points away from the cause. Check 2c must show zero requests.
- The environment read, or the check repeated, before every request. Check once at startup and pass the key on.
- The key loaded again inside `get_stock`. One lookup per program run is enough.
- More than one log line per request, or a log line that carries a whole reply body. Logs are stored and read by many people and tools. Short lines with the status code are cheaper to keep and faster to read.
- A new client created for every request. The client is passed in so that one client can be reused (topic 1.5).

---

## 4. After grading

1. Fix every must-have gap and re-run `check_stock.py` and your own tests.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.

---

## 5. Part 2 rubric (added 2026-11, deepening)

Use this on `settings.py`, `redact.py`, `tool_runner.py` and `test_part2.py` from Part 2 of `exercise.md`. Same rules as above: point at a line of code or output for each item.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_part2.py` prints 22 lines and every one starts with `PASS` | Run it |
| M14 | Unset, empty and blank keys all stop with `SystemExit` that names the field | Checks 1a (three lines) |
| M15 | `repr()` and `str()` of the settings object do not show the key, and the key is still readable with `get_secret_value()` | Checks 1b, 1c |
| M16 | The filter removes the key from `%s` args, an f-string, a child logger's line and a traceback, and the log is still readable | Checks 2a to 2d |
| M17 | The child process cannot see the key, and a failing tool's error text and traceback do not repeat a key given as an argument | Checks 3a, 3d, 3e |
| M18 | Your tests use `monkeypatch`, never assign `os.environ[...]`, never read a real `.env`, and include a paired assert | Checks 4b, 4c; read the tests |
| M19 | You broke the filter three ways and saw a `FAIL` each time, and wrote down which line | Exercise Part 2, check 4 |

### Quality items

Score each 0, 1 or 2. Maximum 16.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Names only | The `ValidationError` is never printed or logged. Only `loc` leaves `load_settings`, and the original error is hidden |
| Q12 | The emptiness check is explained | A comment says why `get_secret_value()` is called here, and your notes say why `env_ignore_empty` was not relied on |
| Q13 | Filter order | The longest secret is replaced first, and `None` and empty strings in the secret list are ignored |
| Q14 | Filter is on the handler | You can explain why, using the child-logger case |
| Q15 | Honest limits | You wrote down what the filter cannot catch (check 2e) and what `child_env` cannot stop (a key in an argument, a key in a readable file) |
| Q16 | Allowlist, not blocklist | `child_env` names what is allowed. It does not try to list what to remove |
| Q17 | Error text is useful | `ToolError` gives the program name and exit status, so a person can act on it without the command line |
| Q18 | Test isolation | Each test sets up its own state and does not depend on test order or on a key on your machine |

**Reading your score:** 13 to 16 with all must-haves is strong. 9 to 12: fix the zeros. 8 or below: redo lab steps 16 to 23.

### Gaps to look for

**Architecture**

- Is the key read through two routes (the settings class and a bare `os.getenv` somewhere else)? There should be one.
- Is the redacting filter on a logger rather than a handler? A child logger's lines then bypass it.
- Does the filter rely on being the only defence? It should be a second line behind "never write the key".
- Does the tool runner pass `os.environ` through whole, or build the child's environment ad hoc in each caller? One function, one allowlist.
- Is `.env.example` kept in step with the settings fields, and is that checked by something that fails?
- Does the settings module have a default for the key? A required secret should have none.

**Code**

- `str(exc)` of a `ValidationError` in a message. It prints `input_value=`.
- A filter that edits only `record.msg`, or never touches `exc_info`.
- `record.args` not cleared after `getMessage()`, so the key is merged back.
- A secret list that includes `None` (from `os.getenv`) and crashes, or an empty string that makes `str.replace` insert the placeholder between every character.
- `from None` missing, or relied on to remove the inner error. It stays in `__context__`.
- `subprocess.run` with no `env=`, `shell=True`, or an f-string that builds the command line with a key in it.
- Tests that assign `os.environ[...]` directly, or that only have "not in" asserts.
- A SecretStr unwrapped early and kept in a variable that is later logged.

**Security**

- The key anywhere in the child's environment, command line, or the error raised from the child's failure.
- A key-shaped literal in a module. Search with `grep -r "wh-FAKE"`.
- A real `.env` read by a test, or a real key typed into a test to "check it works".
- Treating the regex pattern as proof. It catches known shapes only. A base64 or split copy is not caught.
- Treating `SecretStr` as safe storage. It reduces accidents with `print` and `repr`. It does not protect memory, a logged `get_secret_value()`, or a value handed to another library.
- Leftover `part2.log`, `file.env` or `.env` files with a leaked or fake key in them.
- Agent angle: a file the tool can read (`.env`) still gives the model the key. Lab step 24 is the stand-in.

**Performance**

- A settings object rebuilt on every request. Build it once at startup and pass it on.
- A compiled pattern list rebuilt on every log record. Compile once, in the filter's constructor or at module level.
- A regex with heavy backtracking applied to every log line. Keep patterns simple and anchored on a literal prefix such as `sk-ant-`.
- A filter that formats a traceback for records that have no `exc_info`. Only format when it is there.
- A tool runner with no timeout. This exercise does not require one. Note it as a gap you would close before using it with a real agent, and do not add it from memory without checking the `subprocess` docs.
