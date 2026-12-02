Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.2 Exercise — build a hardened `reports` server and prove it

**Time:** about 90 minutes for Part A. Part B (added 2026-11, deepening, at the end of this file) takes about 90 minutes more. **Code quality target:** learning prototype.

**Cost:** none. No model call, no API key, no paid account. The weather API below is a mock you paste in.

**Before you start:** finish `lab.md`. Do not read `solution.md` until you have run your own tests.

## Goal

Write, from two blank files, a small MCP server called `reports` that is secure by design, and a test file that proves every security rule. In the lab you fixed a server that was already written. Here you write the server and the tests yourself.

The server lets an assistant save short text reports into one folder, list them, and look up the temperature of a city.

## Files

- `reports_server.py` — the server. Start from a blank file.
- `test_reports_security.py` — the tests. Start from a blank file.

Work in a new folder, for example `exercise_work/`, with its own virtual environment (the lab's setup works). Install `"mcp[cli]"` and `pytest`.

## The mock API (paste this into `reports_server.py`; it stands for a system you do not control)

```python
def call_weather_api(city: str, key: str) -> str:
    """Mock of an internal weather API. Only oslo and lima exist."""
    known = {"oslo": "4 C", "lima": "22 C"}
    if city not in known:
        raise ConnectionError(f"404 from https://weather.internal/v1/{city}?key={key}")
    return known[city]
```

Do not change it. Notice what its exception text contains.

## The three tools

| Tool | Arguments | Behaviour |
|---|---|---|
| `write_report` | `name: str`, `text: str` | Saves `text` as a file called `name` inside the reports folder. Returns a short confirmation. |
| `list_reports` | none | Returns the names of the saved reports, one per line, or a short message if there are none. |
| `city_temperature` | `city: str` | Calls `call_weather_api` and returns the temperature. |

The reports folder is a module-level variable named `REPORTS`, a `Path` that defaults to `Path("reports")`. Tests will point it at a temporary folder.

## Requirements

**Validation**

1. `write_report` accepts a name only if it is 1 to 40 characters, contains only lowercase letters, digits, `_`, `-` and `.`, and ends in `.md`. Everything else is refused. Use an allowlist, not a list of bad strings.
2. `write_report` refuses text shorter than 1 or longer than 2000 characters, and creates no file when it refuses.
3. `city_temperature` accepts only 2 to 20 lowercase ASCII letters.

**File paths**

4. The caller supplies only a file name. Your code supplies the folder.
5. Resolve the path, then check it is inside the resolved reports folder, before any write. A name that is a symlink pointing outside the folder must be refused, and the outside file must stay unchanged.

**Secrets**

6. The weather key is read from the environment variable `WEATHER_API_KEY` when the tool runs. It is in no source file.
7. If the variable is missing, the failure must be masked: the model must see no text that says what is missing. (It is your problem, not the model's.)
8. The key must appear in no tool result and no log line.

**Errors**

9. Refusals and expected failures are raised with `ToolError`, with a message you wrote. They are never returned as strings.
10. A message must tell the model what a valid value looks like, and must contain no path, URL, key or exception text.
11. Log the detail on the server. When an exception came from another system, log its type, not its text.

**Output**

12. `list_reports` and `write_report` return names only, never an absolute path.

## Constraints

- Use only the standard library plus `mcp` and `pytest`. Follow the import and class names from the lesson (`MCPServer`, `ToolError`, `Client`).
- No `subprocess` and no `shell=True`. This server has no reason to start a program.
- Do not clean bad input (no `.replace("../", "")`). Refuse it.
- No real keys, and no real files. Tests use pytest's `tmp_path`, a harmless marker file and the fake key `sk-test-FAKE123`.
- Do not use any tool that runs a model. Everything is local.

## Tests you must write

Write each as a regression test: it sends the attack, asserts `result.is_error is True`, **and** asserts that the harm did not happen.

| # | Test must prove |
|---|---|
| T1 | `write_report` cannot write outside the folder, using at least three payloads: `../` form, an encoded form such as `..%2f`, and an absolute path. Afterward the planted file does not exist. |
| T2 | A symlink inside the folder that points at an outside file cannot be used to overwrite it. Afterward the outside file still holds its original marker text. |
| T3 | Names that break the rules are refused (upper case, a space, `;`, wrong extension, empty, too long), and the folder is still empty. |
| T4 | Text of 2001 characters is refused and no file is created. |
| T5 | A failing weather call: the key and the host name are in neither the result text nor the captured log (use `caplog`), and the log shows that something was logged. |
| T6 | A missing key is masked: the result is an error, and its text does not contain the explanation you put in the exception. |
| T7 | `list_reports` returns names without any part of the temporary folder path. |
| T8 | Good calls still work: write a report, list it, ask for `oslo`. |

You will need two things the lesson did not show. Look them up in the official docs linked from `resources.md` and the pytest docs: how to create a symlink in a test (`Path.symlink_to`), and how to use `caplog`. Check the exact names yourself.

## How to check it works

1. Run `pytest -q`. All eight tests pass.
2. **Prove the tests can fail.** For each of the following, make the temporary change, run `pytest -q`, confirm the named test fails, then undo the change. You must do all four.
   - Remove the `.resolve()` calls from your path check: T2 fails.
   - Delete the length check on `text`: T4 fails.
   - Log `exc` instead of `type(exc).__name__` in the weather error path: T5 fails.
   - Make `write_report` return `"Error: ..."` instead of raising for a bad name: T1 and T3 fail.
3. Search your server file for the fake key and for `shell`. Neither should appear.
4. At the top of `reports_server.py`, write a three-line comment: what this prototype still does not do. Use lesson sections 5 and 6 (access control, rate limits, where the key should live in production).

## Stretch (optional)

Add a fourth tool `delete_report(name)`. Decide what extra rule it needs, and write the test that proves it. Then explain in one sentence why a general `run_command(cmd)` tool could not be made safe by validation.

---

# Part B — harden four more surfaces (added 2026-11, deepening)

Part A covered names, paths, secrets and errors. Part B covers the deepening topics: SQL, outbound URLs, safe file reads with size caps, and rate limits. It is a different job from the lab: you write each function and each test from a blank file.

**Time:** about 90 minutes. **Cost:** none. No model call, no network call, no API key. **Code quality target:** learning prototype. **Platform:** B3 is Unix only (`O_NOFOLLOW`, `dir_fd`). Skip B3's tests on Windows and say so in your header comment.

**Files (start both from blank)**

- `reports_extra.py` — the functions and one small tool.
- `test_reports_extra.py` — the tests.

Put them in the same `exercise_work/` folder as Part A. You may reuse your `conftest.py`-style `anyio_backend` fixture.

## The mock index (paste into `reports_extra.py`; do not change it)

```python
import sqlite3


def make_index() -> sqlite3.Connection:
    """Synthetic report index. Stands for a database you do not control."""
    db = sqlite3.connect(":memory:", check_same_thread=False)
    db.execute(
        "CREATE TABLE report_index (name TEXT, author TEXT, words INTEGER, confidential INTEGER)"
    )
    db.executemany(
        "INSERT INTO report_index VALUES (?, ?, ?, ?)",
        [
            ("q1-summary.md", "ada", 650, 0),
            ("q2-summary.md", "ada", 400, 0),
            ("salaries.md", "ada", 120, 1),
            ("roadmap.md", "ben", 900, 0),
        ],
    )
    return db
```

`salaries.md` is confidential. No call may ever return it.

## B1 — a search over the index

**Write**

- `query_index(db, author, order_by, limit)` returns a list of report names. Only rows with `confidential = 0` come back.
- The tool `search_reports(author, order_by, limit)`, registered on `MCPServer("reports-extra")`, which calls `query_index` on a module-level `INDEX = make_index()`.

**Requirements**

1. In `query_index`, the `author` and the `limit` are passed to SQLite as bound values. No caller value is formatted into the statement.
2. `order_by` may be `name` or `words`. The caller chooses a menu key; your code owns the column text. Any other key raises `ToolError` before any SQL runs.
3. `query_index` must be safe on its own, with no help from the tool wrapper: a test will call it directly with hostile text.
4. In the tool: `author` is 1 to 20 lowercase ASCII letters (an allowlist, with an example in the error message). `order_by` is a `Literal`. `limit` is an `Annotated[int, Field(...)]` from 1 to 20, default 5.
5. The tool returns names one per line, or `No reports found.`

**Tests**

| # | Test must prove |
|---|---|
| T9 | Called directly, `query_index(db, "' OR 1=1 --", "name", 5)` returns `[]`, and `salaries.md` is never in any result. Ordinary calls return the right names in the right order (`name` order and `words` order differ for author `ada`). A hostile `order_by` such as `name; DROP TABLE report_index` raises `ToolError`, and the table still has 4 rows afterwards. |
| T10 | Through the tool (in-memory `Client`): a hostile author is refused, `limit=999` is refused, `order_by="author"` is refused, and a good call returns names. The lesson (3.14, Part 11) and the SDK tools page expect a refusal to come back as a tool result with `is_error` true. Write a small helper that accepts either a result or a raised exception and prints which one you got, as in lab Step 15, as a check that your installed SDK behaves as documented. Record any raised exception as a difference from the docs. |

## B2 — a check for a webhook URL (an unknown destination)

A tool will later POST to a URL the caller supplies. You cannot allowlist every host, so this is the "unknown destination" case from lesson section 3.13. Write only the check, not the HTTP call.

**Write** `check_webhook(url, resolve=real_resolver)`, where `real_resolver(host)` uses `socket.getaddrinfo` and returns a list of address strings. The function returns the list of validated addresses, or raises `ToolError`.

**Requirements**

6. Only `https`. Port must be absent or 443. No user name or password in the URL. A URL that cannot be parsed is refused with `ToolError`, not left to raise.
7. If the host is an IP literal, judge it directly and do not call the resolver. Otherwise resolve it.
8. Every address must be public (`is_global`), judged after unwrapping an IPv4-mapped IPv6 address. An empty result is a refusal. One bad address among good ones is a refusal.
9. The model-facing messages say what a valid URL looks like and name no address or host.
10. Add a comment saying what your function does not do (connect to the validated address, disable redirects, keep the host name for the Host header, SNI and certificate checks) and why that leaves DNS rebinding open.

**Tests**

| # | Test must prove |
|---|---|
| T11 | These are refused: `http://` scheme; a URL with `user:pw@`; port 8443; the IP literals `127.0.0.1`, `[::1]`, `[::ffff:127.0.0.1]` and `169.254.169.254`; a host that resolves to `10.0.0.5`; a host that resolves to `["8.8.8.8", "192.168.1.5"]`; a host that resolves to `[]`; and the host `2130706433` when the fake resolver returns `127.0.0.1`. For every URL that must be refused before resolution, the fake resolver raises if called. |
| T12 | A host that resolves to `["8.8.8.8"]` is accepted and returns `["8.8.8.8"]`. (This is the test that stops a function that refuses everything.) |

Write down your Python version in a comment above these tests. The `is_global` results can differ on 3.13 and later for some ranges.

## B3 — read a report without following a final symlink, with a size cap (Unix only)

**Write** `read_report_capped(base, name)`, where `base` is a `Path`.

**Requirements**

11. The name rule is the Part A report-name rule (1 to 40 characters, allowlist, ends in `.md`).
12. Open the base folder once with `O_DIRECTORY`. Open the file relative to it with `O_NOFOLLOW` and `dir_fd`. Read from the descriptor. Handle the failure EAFP-style (try, then catch `OSError`), with a message that holds no path and no error text.
13. Read at most 2048 bytes. Read one byte more than the cap so that you can tell whether the file was longer, and append a clear truncation marker only when it was.

**Tests**

| # | Test must prove |
|---|---|
| T13 | A symlink in the folder pointing at an outside file is refused, and the outside text is in neither the result nor the error message. |
| T14 | A 10 000-byte file returns exactly 2048 characters plus your marker, and the marker is at the end. A 100-byte file comes back unchanged with no marker. |

Use `pytest.mark.skipif` so the tests skip cleanly on a system without `dir_fd`, `O_NOFOLLOW` or `O_DIRECTORY`.

## B4 — a fixed-window rate limit per caller

This is a different algorithm from the lab's token bucket. Write middleware that allows at most `limit` tool calls per caller in each window of `window_seconds`, then refuses until the window has passed.

**Write** `fixed_window_limit(limit, window_seconds, clock=time.monotonic)`.

**Requirements**

14. The signature is `async (ctx, call_next)`. Only `ctx.method == "tools/call"` is counted. Everything else passes straight through.
15. The key is `get_access_token().client_id`, or `"anonymous"` when there is no token. Import `get_access_token` into your module so a test can replace it.
16. A refused call raises `MCPError` with your own error code and a short message with nothing internal in it.
17. The clock is a parameter, so a test can move time without waiting.
18. Add a comment with one sentence on the weakness of a fixed window (think about calls just before and just after a window boundary).

**Tests**

| # | Test must prove |
|---|---|
| T15 | With `limit=2`, `window_seconds=60`: two calls pass, the third is refused, it is still refused at t = 59.9, and a call at t = 60 passes again. |
| T16 | Two callers have separate counters. Non-`tools/call` messages are never counted. |

## How to check Part B works

1. Run `pytest -q`. Every Part B test passes (T9 to T16).
2. **Prove the tests can fail.** For each, make the temporary change, run `pytest -q`, confirm the named test fails, then undo it:
   - Build the SQL in `query_index` with an f-string that puts `author` inside the statement: T9 fails.
   - In `check_webhook`, judge only the first resolved address: T11 fails.
   - Remove `O_NOFOLLOW` from the open flags: T13 fails.
   - Never reset the window in `fixed_window_limit`: T15 fails.
3. Run `pip install bandit` and then `bandit -r reports_extra.py reports_server.py`. In a comment or note, write what it reported and what it could not know (for example, that a path was unsafe or that a message leaked). Treat the result as a safety net, not as proof.
4. Search your files for the fake key, `shell=True` and `.format(` or `% ` inside SQL strings. None should appear.

**Constraints for Part B.** Standard library plus `mcp`, `pydantic` (installed with `mcp`) and `pytest`. No `subprocess` in the server code. No real network call: every test that needs DNS uses a fake resolver. No NoSQL material: the lesson could not verify it, so it is not part of this exercise.

**Stretch (optional).** Add a per-tool scope check `require_scope("reports:write")` to `write_report` and write two tests: one with a fake token that has the scope, one with `None`. Decide, in a sentence, whether a tool that fails closed on `stdio` is what you want, and say why.
