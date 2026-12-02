# 1.6 Quiz — environment variables and secrets

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

**Added 2026-11 (deepening):** questions 11 to 17 cover the new lesson sections. Pass mark for those: 5 out of 7.

---

## Questions

**1. (easy)** The variable `REPORT_KEY` does not exist. What does `os.getenv("REPORT_KEY")` return? Does the program stop? What type are the values in `os.environ`?

**2. (easy)** Which environment variable do the Anthropic SDKs read the API key from? What does `Anthropic()` with no arguments do?

**3. (easy)** The lesson gives "fail clearly" three parts. Name them.

**4. (easy)** Name four places a key must never appear, and two places where it is allowed to be.

**5. (medium)** A program contains these two lines, one after the other. What does the second line print, and why? What should the first line have been?

```python
os.putenv("MODE", "test")
print(os.getenv("MODE"))
```

**6. (medium)** Your shell has `ANTHROPIC_API_KEY` exported with a value ending in `1111`. Your `.env` file sets the same variable with a value ending in `2222`. The program calls `load_dotenv()` and then reads the variable. Which value does it get, and why? Give two ways to make it use the other one.

**7. (medium)** A `.env` file contains the line `ANTHROPIC_API_KEY=`. The program has this check. What happens, and how do you fix the check?

```python
key = os.getenv("ANTHROPIC_API_KEY")
if key is None:
    raise MissingSecretError("ANTHROPIC_API_KEY is not set.")
```

**8. (medium)** Find every line in this code that leaks the key, and say how for each one.

```python
key = load_api_key()
config = {"model": "claude-opus-5-5", "api_key": key}
print(os.environ)
logging.info(f"Starting with config {config}")
logging.info(f"Key was read from {KEY_NAME}.")
if len(key) < 20:
    raise ValueError(f"Key looks too short: {key}")
```

**9. (hard)** The lesson's log test ends with these two lines. Why is the first one there? And why does the test use `sk-ant-FAKE-1234` and not the real key?

```python
assert KEY_NAME in log_text
assert FAKE_KEY not in log_text
```

**10. (hard)** A colleague tells you that a real API key was committed to a shared repository last week. They have already deleted the commit and say the problem is solved. What do you do, in what order, and why is their fix not enough? Then name one thing that would have limited the damage before the leak, and one thing that would have caught it earlier.

### Questions 11 to 17 (added 2026-11, deepening)

**11. (medium)** A "key is missing" test passes on the build server and fails on your laptop. Your laptop has a key exported. Name the cause and the fix. Why is `delenv(name, raising=False)` the right form here?

**12. (medium)** A settings class reads `ANTHROPIC_API_KEY`. The shell has it set to a value ending `1111`. A `.env` file has it ending `2222`, and your code passes `anthropic_api_key="...3333"` when it builds the object. Put the three in order of which wins, and say what happens to a line in `.env` for another tool when the class uses the default `extra` setting.

**13. (medium)** A filter does `record.msg = record.msg.replace(KEY, "[REDACTED]")` and is attached to the logger `app`. Name two ways the key still reaches the log file.

**14. (hard)** Code catches a low-level error whose message contains a header with the key, and raises `RuntimeError("upstream failed")` without `from`. What does the traceback show? What changes with `from None`, and what does not change?

**15. (hard)** An agent runs a shell command chosen by the model with `subprocess.run(cmd)`. What does the child inherit? How do you restrict it? Name one other way the key can leave through `subprocess`.

**16. (hard)** `SecretStr` is on your settings field. List two things it protects against and two things it does not. Where should `get_secret_value()` be called?

**17. (hard)** A scanner reports a real key in a commit pushed an hour ago. In order, what do you do? Then say why "the scanner found nothing" is not proof that a repository holds no secrets.

---
---

## Answers

**1.** It returns `None`, because the signature is `os.getenv(key, default=None)` and no default was given. The program does not stop. `os.getenv` quietly hands back `None`, and you must check for it yourself. The keys and values of `os.environ` are always strings. — Lesson 3.3, 3.4.

**2.** `ANTHROPIC_API_KEY`. `Anthropic()` with no arguments reads that variable itself. The docs call this "the default". — Lesson 1, 4 (step 6).

**3.** (1) Check for the key once, at startup. (2) If it is missing, raise one error that names the variable, never its value. (3) Stop before any network call is made. An empty string counts as missing. — Lesson 3.7.

**4.** Never: source code, any file that Git tracks, log lines, exception and error messages, printed output, browser code. (Any four.) Allowed: the shell's environment, a `.env` file that Git ignores, `os.environ` inside the process, the request header sent by the SDK. (Any two.) — Lesson 4, "Where the key is allowed to be".

**5.** It prints `None`. `os.getenv` reads from `os.environ`, and calling `os.putenv()` directly does not update `os.environ`. The first line should have been `os.environ["MODE"] = "test"`. Changes made by modifying `os.environ` directly are reflected. — Lesson 3.5; common mistake 9.

**6.** It gets the shell value, ending in `1111`. `load_dotenv` has `override=False` by default, so a variable that is already set in the environment is not replaced by the file. To use the file's value: call `load_dotenv(override=True)`, or run the program in a terminal where the variable is not exported. Changing the shell value itself also works. — Lesson 3.6; common mistake 8.

**7.** The line sets an empty value, so the variable exists and `os.getenv` returns `""`. That is not `None`, so the check passes. The program carries on with an empty key and fails later, far from the cause. If it sends a request with that empty key, expect the API to refuse it. A bad key gets `401` with error type `authentication_error`. Fix: `if key is None or key.strip() == "":`. — Lesson 3.7; common mistakes 5 and 7.

**8.** Three lines leak.

- `print(os.environ)` prints every variable of the process, including the key.
- `logging.info(f"Starting with config {config}")` writes out the whole dictionary, and the dictionary holds the key. The word `key` is not in the log call, which is why this one is easy to miss.
- `raise ValueError(f"Key looks too short: {key}")` puts the key in an exception message, which ends up in a traceback, a log or a bug report.

The line `logging.info(f"Key was read from {KEY_NAME}.")` is fine. It names the variable only. Building `config` is not a leak by itself, but putting the key in the same object as ordinary settings is what made the log line leak. — Lesson 3.8; common mistakes 3 and 4.

**9.** Without `assert KEY_NAME in log_text`, an empty log file would pass the test and prove nothing. For example, the test would pass if logging were not configured at all. The first assert proves that the log line was really written. Only then does the absence of the key mean something. The fake key is used because you cannot prove that a real key is absent without typing the real key into the test file, and that would itself be a leak. A recognisable fake can be planted and searched for safely. — Lesson 5, Part 2.

**10.** In order:

1. Disable or delete the key at once. In the Console, Disable can be reversed and Delete is permanent.
2. Create a new key and put it in the environment. This is rotation.
3. Remove the secret from the system where it was exposed.

Deleting the commit is not enough, because the key itself still works. Anyone who copied it during the week can still use it, and removing it from history changes nothing for them. Removing a secret from Git history is time-consuming, and often unnecessary once the key is revoked. So revoking comes first.

Limiting the damage before the leak: an expiration set when the key was created, periodic rotation, or a key with the minimum privileges. Note that expiration "is not a substitute for secret hygiene". Catching it earlier: an IDE plugin or a pre-commit hook that checks for secrets before each commit, `.env` listed in `.gitignore` before the first commit, or GitHub secret scanning, which checks the full Git history on all branches. — Lesson 6; common mistakes 1, 2 and 12.

### Answers 11 to 17 (added 2026-11, deepening)

**11.** The test depends on the machine's environment. On the laptop `load_api_key()` finds the exported key and does not raise. Start the test with `monkeypatch.delenv(KEY_NAME, raising=False)`. `raising=False` means no complaint if the variable was never set (with the default `raising=True`, deleting a missing variable raises). `monkeypatch` undoes its changes when the test ends. — Lesson 3.11; common mistake 13.

**12.** In order, strongest first: the argument passed when the object is built (`3333`), then the real environment variable (`1111`), then the dotenv file (`2222`). A dotenv entry with no matching field raises `ValidationError` under the default `extra='forbid'`. With `extra='ignore'` it is dropped. — Lesson 3.10, 4 (priority list).

**13.** (1) The key can be in `record.args`, as in `logger.info("key=%s", key)`: `msg` is the format string and holds no key, so the replace does nothing. (2) A child logger such as `app.child`: filters on a logger are not applied to events from descendant loggers, so its records skip the filter. A third is the traceback: `logger.exception(...)` carries `exc_info`, which the filter does not touch. Fix: attach the filter to the handler, build text with `getMessage()`, set `args` to `()`, and clean the formatted exception. — Lesson 3.12, section 5 Part 5; common mistakes 14 to 16.

**14.** Without `from`, Python sets `__context__` and the traceback prints the inner error first, under "During handling of the above exception, another exception occurred:", so the key in the inner message is printed. With `from None` the display hides the inner error. It stays in `__context__`, so a logger that formats `__context__` could still show it. The real fix is to keep the key out of the inner error. — Lesson 3.12; common mistake 17.

**15.** By default the child inherits the whole environment, including the key. Pass `env=` with a mapping built from an allowlist such as `PATH` and `HOME`, because a mapping is used instead of inheriting. The other route: the command line. `check=True` raises `CalledProcessError`, whose message includes the command, so a key passed as an argument appears in the error text. Pass secrets through `env`, not arguments. (Other valid answers: a file the tool can read, such as `.env`.) — Lesson 3.12, 6; common mistake 18.

**16.** It protects against an accidental `print`, `repr`, `str` or log of the settings object (and JSON serialization masks it by default). It does not stop `get_secret_value()` being logged, and it gives no protection once the real string is passed to another library. It also does not check the value is non-empty and does not protect memory or disk. Call `get_secret_value()` once, where the key is handed to the client. — Lesson 3.10; common mistake 20.

**17.** Disable or delete the key first (Disable is reversible, Delete is permanent). Create a new key and deploy it. Remove the exposed copy, including from code or logs. Cleaning history comes after, and is often unnecessary once the key is revoked. A scanner is a net with holes: detect-secrets says it is "not meant to be a sure-fire solution", and misses multi-line secrets and some default passwords. A secret that was transformed or split also gets past pattern matching. — Lesson 6 (scanners, "When a key does leak"); common mistakes 21 and 22.

---

## Score yourself

- **9 to 10:** go on to `interview.md`.
- **8:** passed. Re-read the section for each miss.
- **7 or below:** re-read lesson sections 3, 4 and 8, repeat lab steps 4 to 9, and take the quiz again tomorrow.
