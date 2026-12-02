# 10.2 Rubric — grade your own exercise

Use this on your `reports_server.py` and `test_reports_security.py` from `exercise.md` Part A. Part B has its own rubric at the end of this file (sections 4 to 6, added 2026-11, deepening). Grade before you read `solution.md`. Be strict. For each item, point at a line of code or a line of test output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `pytest -q` passes all eight tests (T1 to T8) | Run it |
| M2 | Name rule is an allowlist (1 to 40 characters, lowercase, digits, `_`, `-`, `.`, ends in `.md`), not a list of bad strings | Read the validation line. No `replace(`, no `"../" in` |
| M3 | The path is resolved, then checked with `is_relative_to` against the resolved folder, before any write | Read the helper; the mutation check in step 2 of the exercise fails T2 |
| M4 | A symlink pointing outside is refused and the outside file is unchanged | T2 asserts the file text afterward |
| M5 | Text length is checked, and a refused call creates no file | T4 asserts the file does not exist |
| M6 | The weather key is read from `WEATHER_API_KEY` at call time. It is in no source file | Search your server file for the fake key. No match |
| M7 | A missing key raises something that is not `ToolError`, so the SDK masks it | T6 passes, and the result text does not hold your explanation |
| M8 | Every refusal is raised with `ToolError`. No `return "Error..."` | Search for `return f"Error` and `return "Error`. No match |
| M9 | No message to the model contains a path, URL, key or exception text | Read every `ToolError(` message |
| M10 | The key and the host are in neither the result nor the captured log | T5 asserts both with `caplog` |
| M11 | `list_reports` and `write_report` return names only | T7 |
| M12 | No `subprocess`, no `shell` | Search the file |
| M13 | Each attack test asserts both `is_error is True` and that the harm did not happen | Read each attack test |
| M14 | You ran all four mutation checks and each named test failed, then passed after the undo | Your terminal history or notes |
| M15 | A good-calls test exists and passes | T8 |
| M16 | Tests use `tmp_path`, a marker file and the fake key only | Read the fixture |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Error messages are actionable | Each refusal tells the model what a valid value looks like (an example), and says nothing about the server's insides |
| Q2 | Two independent path layers | Allowlist and resolve-then-contain are both present, and a test targets each (T1/T3 and T2) |
| Q3 | Log what happened, not secrets | Server-side log lines hold the type of an outside exception, never its text, and blocked attempts are logged with `%r` |
| Q4 | Expected vs unexpected failures | Expected failures (bad name, unknown city, write error) are caught and translated. Unexpected ones are left to escape and be masked |
| Q5 | Narrow catches | `except ConnectionError` and `except OSError`, not `except Exception` |
| Q6 | Tool docstrings | Each docstring says what to pass, with an example value, because the model reads it |
| Q7 | Payload variety in tests | T1 uses at least three payload shapes. T3 covers upper case, space, `;`, extension, empty and too long |
| Q8 | Tests that cannot pass by accident | T5 asserts something was logged. T3 asserts the folder is empty |
| Q9 | Limits are named | Constants such as `MAX_TEXT`, not magic numbers scattered about |
| Q10 | Honest header comment | Three gaps stated: access control and rate limit, key storage, downstream authorization |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the mutation checks. 10 or below: re-read lesson sections 3.4 to 3.6 and 3.8, then redo the failing parts.

---

## 3. Gaps to look for

Go through each heading and look at your own code as a reviewer would.

### Architecture

- The model, or the caller, chooses the folder. Only the file name should come from the caller.
- Validation is spread across tools with no shared helper, so one tool gets a weaker version of a rule. (The path helper should be used by every tool that takes a name.)
- A tool is open-ended: any argument that is a whole path, whole command or whole URL.
- The only defence is input checking, with no note that real authorization belongs in the downstream system (and in 10.3, 10.5, 10.6).
- Errors are split across the two channels without thought: a refusal that arrives as a protocol error, or as a result with `is_error` false.

### Code

- `is_relative_to` is called on a path that was not resolved first.
- Only the target is resolved, not the base (a base folder that is itself a symlink gives a wrong answer).
- A blocklist or a "clean" step (`replace`) instead of a refusal.
- `return "Error: ..."` instead of `raise ToolError(...)`.
- `except Exception` hiding a real bug, or a bare `except:`.
- The text length checked after the file was opened with `"w"`, so a refused call still leaves an empty file.
- An absolute path built in a message, for example `f"Saved {target}"`.
- A test with a single assertion (`is_error` only).
- A security test that was never run against a faulty version.

### Security

- The key appears in the source, the log, the result or an error message. Search all four.
- The log line holds the whole exception from the weather mock, which carries the key.
- A refusal message echoes back raw attacker text without the allowlist having passed first. (Messages that echo a name should do so only after the name passed validation.)
- The missing-key explanation reaches the model.
- Overwriting an existing file is possible through a symlink (T2 should catch this).
- The test file holds a real key, or reads a real system file such as `/etc/passwd`.
- Stopping at "inputs are validated" with no mention of the key's own permissions.

### Performance

- No size limit on `text` allows a huge write. A limit is also a cost control.
- A network or process call with no timeout. (This exercise has none, since the weather call is a mock. If you added a real call or a subprocess, it needs a `timeout`.)
- `list_reports` returns unbounded output when the folder has thousands of files. A cap or a count is better.
- Resolving the base folder on every call is cheap here. Note it, and note that you accepted it on purpose.
- No rate limit on tool calls. The spec requires one of a server. State it as a known gap.

---

# Part B rubric (added 2026-11, deepening)

Use this on `reports_extra.py` and `test_reports_extra.py` from Part B of `exercise.md`. The same strictness applies: point at a line of code or test output for every item.

## 4. Part B must-have items

All must be met.

| # | Item | How to prove it |
|---|---|---|
| B-M1 | `pytest -q` passes T9 to T16 (T13 and T14 may be skipped only on a system without the Unix flags, and you say so) | Run it |
| B-M2 | `author` and `limit` are bound with `?`. No caller value is formatted into any SQL string | Read `query_index`. Search for `f"`, `%` and `.format(` near SQL |
| B-M3 | `order_by` comes from a fixed menu you wrote, and a bad key raises `ToolError` before any SQL runs | Read the helper. T9 includes the `DROP TABLE` case and checks 4 rows remain |
| B-M4 | `query_index` is safe without the tool wrapper | T9 calls it directly with hostile text |
| B-M5 | The confidential row can never be returned | T9 asserts `salaries.md` absent for good and hostile authors |
| B-M6 | The tool's `limit` is an `Annotated` int with bounds, `order_by` is a `Literal`, and a test shows bad values are refused (result with `is_error` or an exception, you recorded which) | T10 output |
| B-M7 | `check_webhook` accepts only `https`, port 443 or none, no user info, and turns a malformed URL into `ToolError` | Read the first gate. T11 |
| B-M8 | IP literals are judged without calling the resolver | T11 uses a resolver that raises |
| B-M9 | Every resolved address is checked, IPv4-mapped addresses are unwrapped, an empty answer is refused | T11 mixed and empty cases; read the loop |
| B-M10 | A positive test exists and passes | T12 |
| B-M11 | The header comment says the function does not connect, so DNS rebinding is open | Read the comment |
| B-M12 | `read_report_capped` opens the folder once with `O_DIRECTORY`, the file with `O_NOFOLLOW` and `dir_fd`, reads from the descriptor, and refuses a final symlink | T13 |
| B-M13 | The read is capped at 2048 bytes by reading at most one byte more, and the marker appears only when the file was longer | T14, plus read `f.read(MAX_READ + 1)` |
| B-M14 | The rate limiter keys on the token's `client_id` with an `"anonymous"` fallback, counts only `tools/call`, and takes the clock as a parameter | Read the code. T15 and T16 |
| B-M15 | You ran all four Part B mutation checks and each named test failed | Terminal history or notes |
| B-M16 | No real network call anywhere. Every DNS-dependent test uses a fake resolver | Search for `getaddrinfo` in tests. No match |
| B-M17 | You ran `bandit` and wrote down what it reported and what it could not know | Your note |

## 5. Part B quality items

Score each 0, 1 or 2. Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| B-Q1 | Two layers for SQL | A lower function that is safe alone, and a tool wrapper with allowlist, `Literal` and bounds. Each has its own test |
| B-Q2 | Honest limits stated | The three header comments name real gaps (rebinding, fixed-window boundary burst, Unix only) in your own words |
| B-Q3 | Messages are actionable and clean | Each refusal gives an example of a valid value and names no host, address, path or error text |
| B-Q4 | Tests that cannot pass by accident | A positive webhook test, a small-file test with no marker, a good-call test for the tool, a check that the table still has 4 rows |
| B-Q5 | Narrow catches | `except ValueError` around parsing, `except OSError` around the open. No `except Exception` |
| B-Q6 | Resource cleanup | The directory descriptor is closed in `finally`, and the file descriptor is closed by `with` |
| B-Q7 | Version awareness | The Python version is noted above the SSRF tests, and the `is_global` caveat is acknowledged |
| B-Q8 | Provisional API acknowledged | A comment or note says middleware is provisional and must be re-checked after an `mcp` upgrade |
| B-Q9 | Scanner result interpreted | You say which of your own faults (if you made any) bandit would miss, and why that does not matter because tests cover them |
| B-Q10 | Constants named | `MAX_READ`, `MARKER`, `RATE_LIMITED`, `ORDER_COLUMNS` instead of bare numbers or strings |

**Reading your score:** 16 to 20 with all Part B must-haves is a strong answer. 11 to 15: fix the zeros and re-run the mutation checks. 10 or below: re-read lesson sections 3.9 to 3.18, then redo the failing parts.

## 6. Part B gaps to look for

### Architecture

- The only SQL safety is the allowlist in the tool, so the lower function is unsafe if reused.
- The webhook check and the HTTP call are in different places with no statement that the call must use the returned addresses.
- Security rules (confidential rows) live in the caller's arguments instead of inside the statement.
- A rate limit keyed on one global counter, so one caller can starve all others.
- A tool that fails closed on `stdio` with no decision recorded about whether that is wanted.

### Code

- `f"... WHERE author = '{author}'"`, or `%` formatting, in any SQL string.
- An `order_by` that is passed through to the statement, or "cleaned" with `replace`.
- Only the first resolved address checked, or `.startswith("127.")` style checks on the host string.
- The resolver called for IP literals, or the URL parse left outside a `try`.
- `os.open` with a path built from `base` and `name` instead of `dir_fd`, or `O_NOFOLLOW` left out.
- `f.read()` with no limit, or a marker added when the file was exactly at the limit.
- A directory descriptor never closed.
- `time.monotonic` replaced globally in a test, instead of an injected clock.

### Security

- The confidential row is returned through any path (hostile author, hostile `order_by`, large `limit`).
- Messages that echo an address, a host from the URL, or an exception's text.
- A symlink inside the folder can still be read.
- Stopping at "inputs are validated", with no mention that real authorization belongs downstream.
- Claiming rebinding is solved when the code never connects.
- Treating a clean bandit run as proof.

### Performance

- No size cap on the read, or a cap that reads the whole file first.
- No cap on `limit`, so one call can return the whole index.
- Rate-limit state that grows for ever with new keys (state it as a known limit), and state lost on restart.
- A resolver call with no timeout in the real (non-test) resolver. The lesson shows none; name it as a gap.
- No time limit on any subprocess you added (none is required in Part B).
