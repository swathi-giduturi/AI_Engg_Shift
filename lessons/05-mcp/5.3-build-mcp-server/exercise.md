Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the starter data and the check script below (`check_api.py`), and the outputs stated for them.

# 5.3 Solo exercise — an MCP server for a mock build system

Build this from blank files. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours, plus about 30 minutes for Part B (added 2026-11), plus about 90 minutes for Part C (added 2026-11-27, deepening).

**Cost.** Checks 1 and 2 run on your machine and cost nothing. Check 3 sends three short prompts in a Claude Code session. That is normal Claude Code usage, billed as described in topic 3.1: a very small amount. The content team did not check current prices. If Claude Code is not available, checks 1 and 2 are enough to grade the exercise, and you record check 3 as not done.

**Label your work** as a learning prototype, not production.

---

## Goal

Your company has an internal build system. It runs the automated checks for each code change. One run is called a build. No public MCP server exists for it, so you write one.

You will write two files:

- `build_api.py` — a mock of the internal build system, as a small client class. Plain Python, data in memory.
- `server.py` — an MCP server with three tools that call that class.

All data is synthetic. No real system is touched. No secret is needed.

---

## Setup

Make a new project next to your lab project.

```bash
cd work            # the work/ folder from the lab, inside this topic folder
uv init builds
cd builds
uv venv
source .venv/bin/activate
uv add "mcp[cli]"
```

No environment variable is required. Do not put any secret in any file.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `build_api.py`. You write everything else.

```python
import asyncio

SLOW_IDS = {"B-2040"}  # looking up one of these IDs hangs, like a stuck backend


def _build(build_id, branch, status, minutes):
    return {"id": build_id, "branch": branch, "status": status, "minutes": minutes,
            "retried": False, "log": "synthetic log line " * 200}


def starter_builds():
    """Return a fresh copy of the synthetic builds. Call it once per BuildAPI object."""
    builds = [
        _build("B-2040", "release/9", "passed", 11),
        _build("B-2041", "main", "passed", 12),
        _build("B-2042", "feature/login", "failed", 7),
        _build("B-2043", "main", "failed", 9),
        _build("B-2044", "fix/export", "running", 3),
        _build("B-2045", "main", "passed", 12),
    ]
    return {b["id"]: b for b in builds}
```

Each build carries a long `log` field on purpose.

---

## Requirements

### R1. The mock API: `build_api.py`

This file must not import anything from `mcp`. It exposes these names, because the check script imports them.

| Name | What it is |
|---|---|
| `BuildNotFound` | Exception. Raised when a build ID is not in the system. |
| `BuildNotRetryable` | Exception. Raised when a build exists but may not be retried. Its message says why, in one short sentence. |
| `BuildAPI` | The client class. `BuildAPI()` takes no arguments and starts with its own fresh data from `starter_builds()`. |

`BuildAPI` has three `async` methods. Each one awaits `asyncio.sleep(0.05)` first, to stand in for a network delay.

| Method | Behaviour |
|---|---|
| `get(build_id)` | If `build_id` is in `SLOW_IDS`, it also awaits `asyncio.sleep(30)`. Raises `BuildNotFound` for an unknown ID. Otherwise returns the build dictionary. |
| `search(status, limit)` | Returns a list of the builds with that status, newest first (highest ID first), at most `limit` of them. An unknown status gives an empty list. |
| `retry(build_id)` | Raises `BuildNotFound` for an unknown ID. Raises `BuildNotRetryable` if the build's status is not `failed`, or if it was already retried. Otherwise it marks the old build as retried, creates a new build on the same branch with status `running`, `minutes` 0 and the next free ID (the highest existing number plus one, so the first is `B-2046`), and returns the new build dictionary. |

### R2. The server: `server.py`

- One `MCPServer` object named `builds`.
- One `BuildAPI` object, shared by the tools.
- Runs over stdio when the file is run as a script.
- A logger from the standard `logging` module. No `print()` anywhere in the file.

### R3. Three tools

Every tool is an `async def` function with `@mcp.tool()`, type hints on every parameter, a return type of `str`, and a docstring.

| Tool | Parameters | Returns on success |
|---|---|---|
| `get_build` | `build_id`: string, required, with a per-argument description that includes an example ID | One line: ID, branch, status, minutes. Example: `B-2042: feature/login, failed, 7 min` |
| `list_builds` | `status`: exactly one of `passed`, `failed`, `running`, `cancelled`. `limit`: whole number from 1 to 20, optional, default 5 | One line per build in the same format, newest first. If there are none: a normal result such as `No cancelled builds.` |
| `retry_build` | `build_id`: string, required, with a per-argument description | One line that names the old build and the new build's ID and status |

- The allowed values of `status` and the range of `limit` must be in the type hints, so that the SDK puts them in the schema and enforces them. Do not check them with `if` statements in the function body.
- Each docstring says what the tool does, when to use it, and what to do instead when it is the wrong tool. Write it as instructions to a model.
- `retry_build` changes data. Its docstring must say so.
- No tool returns the `log` field, or any part of it.

### R4. Errors

- Every call to the API is wrapped in a timeout of 2 seconds. A timeout becomes a `ToolError` whose message says the build system did not answer in time.
- An unknown build ID becomes a `ToolError` whose message names the ID that was given, shows what a valid ID looks like, and says what to do next.
- A build that may not be retried becomes a `ToolError` whose message says why and tells the model not to try again for that build.
- No tool ever returns an error message as a normal result.
- No expected failure (not found, not retryable, timeout) may reach the caller as "Error executing tool ...".
- No error message contains a stack trace, a file path, or any text from a `log` field.

---

## Constraints

- Python 3.11 or higher (the quickstart says 3.10+, the SDK home page says 3.11+; use 3.11+), the `mcp` package at 2.0.0 or higher, and the standard library. `pydantic` comes with `mcp`. Nothing else.
- Use `from mcp.server import MCPServer`. Do not use `FastMCP`.
- Use `ToolError` only. Do not use `MCPError`: it is not needed here, because every failure in this task is one the model can act on.
- The tools hold no data and no business rules of the build system. They call `BuildAPI` and translate its results and exceptions.
- No real system, no files, no network calls, no secrets.

---

## How to check it works

### Check 1 — the API and a few text checks, offline (free)

Copy this into the `builds` folder as `check_api.py`. It is test scaffolding, not part of your answer. It tests `build_api.py` with plain Python, and it searches the text of your two files for a few things. The text checks are rough: they look for exact pieces of text.

```python
"""Offline checks for build_api.py, plus text checks on server.py. No MCP calls, no cost."""
import asyncio
from pathlib import Path

from build_api import BuildAPI, BuildNotFound, BuildNotRetryable


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


async def raises(awaitable, expected):
    try:
        await awaitable
    except expected:
        return True
    except Exception:
        return False
    return False


def ids(builds):
    return [b["id"] for b in builds]


async def main():
    api = BuildAPI()

    build = await api.get("B-2042")
    check("1a get returns the build",
          build["id"] == "B-2042" and build["status"] == "failed")
    check("1b get raises BuildNotFound for an unknown ID",
          await raises(api.get("B-9999"), BuildNotFound))
    try:
        await asyncio.wait_for(api.get("B-2040"), timeout=0.5)
        check("1c get hangs for a slow ID", False)
    except asyncio.TimeoutError:
        check("1c get hangs for a slow ID", True)

    check("1d search returns failed builds, newest first",
          ids(await api.search("failed", 20)) == ["B-2043", "B-2042"])
    check("1e search respects limit",
          ids(await api.search("passed", 1)) == ["B-2045"])
    check("1f search returns an empty list for a status with no builds",
          await api.search("cancelled", 5) == [])

    new = await api.retry("B-2042")
    check("1g retry creates B-2046, running, on the same branch",
          new["id"] == "B-2046" and new["status"] == "running"
          and new["branch"] == "feature/login")
    check("1h a second retry of the same build raises BuildNotRetryable",
          await raises(api.retry("B-2042"), BuildNotRetryable))
    check("1i retry of a passed build raises BuildNotRetryable",
          await raises(api.retry("B-2041"), BuildNotRetryable))
    check("1j retry of an unknown build raises BuildNotFound",
          await raises(api.retry("B-9999"), BuildNotFound))
    check("1k the new build shows up in search",
          ids(await api.search("running", 5)) == ["B-2046", "B-2044"])

    fresh = BuildAPI()
    check("1l a second BuildAPI object has its own fresh data",
          ids(await fresh.search("running", 5)) == ["B-2044"]
          and (await fresh.retry("B-2042"))["id"] == "B-2046")

    api_text = Path("build_api.py").read_text()
    server_text = Path("server.py").read_text()
    check("2a build_api.py never mentions mcp", "mcp" not in api_text)
    check("2b server.py has no print( statement",
          not any(line.strip().startswith("print(") for line in server_text.splitlines()))
    check("2c server.py uses MCPServer and not FastMCP",
          "MCPServer(" in server_text and "FastMCP" not in server_text)
    check("2d server.py raises ToolError", "raise ToolError(" in server_text)
    check("2e server.py uses a timeout", "wait_for(" in server_text)
    check("2f server.py runs over stdio",
          "mcp.run(" in server_text and "stdio" in server_text)
    check("2g server.py does not touch the log field", "log\"]" not in server_text
          and "log']" not in server_text)


asyncio.run(main())
```

Run it from the `builds` folder:

```bash
uv run check_api.py
```

(Fixed 2026-11-27: check 2b used to look for the text `print(` anywhere, so it failed on a comment such as `# never use print()`. It now looks only for a line that starts with `print(`. It is still a rough text check: it would miss `x = print(...)`, so read the file too.)

**Pass mark:** every line starts with `PASS`. The script takes about one second. If it crashes with an `ImportError`, a name from R1 is missing. If a text check fails and you are sure your code meets the requirement in another way, write the reason in your notes and count it as a gap to discuss, not as a pass.

### Check 2 — the tools, in the Inspector (free)

```bash
uv run mcp dev server.py
```

Run these calls **in this order**, without restarting in between. The data lives in memory, so a restart resets it. For each call, compare the result with the expected column and tick it off.

| # | Tool | Input | Expected |
|---|---|---|---|
| 1 | `get_build` | `build_id` = `B-2042` | Success. One line with `B-2042`, `feature/login`, `failed`, `7 min`. No log text. |
| 2 | `get_build` | `build_id` = `B-9999` | Marked as an error. The text names `B-9999`, shows what an ID looks like, and points to `list_builds`. |
| 3 | `get_build` | `build_id` = `B-2040` | After about 2 seconds, not 30: marked as an error. The text says the build system did not answer in time. |
| 4 | `list_builds` | `status` = `failed`, `limit` empty | Success. Two lines: `B-2043` first, then `B-2042`. |
| 5 | `list_builds` | `status` = `passed`, `limit` = `1` | Success. One line: `B-2045`. |
| 6 | `list_builds` | `status` = `cancelled` | Success, **not** an error. Text such as `No cancelled builds.` |
| 7 | `list_builds` | `status` = `failed`, `limit` = `21` | Refused by the schema: an error such as "Input should be less than or equal to 20", or a form that will not send it. |
| 8 | `list_builds` | `status` = `broken` | Refused by the schema, or the form only offers the four allowed values. |
| 9 | `retry_build` | `build_id` = `B-2042` | Success. The text names `B-2042` and the new build `B-2046`, status `running`. |
| 10 | `retry_build` | `build_id` = `B-2042` again | Marked as an error. The text says it was already retried and tells the model not to try again. |
| 11 | `retry_build` | `build_id` = `B-2041` | Marked as an error. The text says only failed builds can be retried. |
| 12 | `retry_build` | `build_id` = `B-9999` | Marked as an error with the same kind of "not found" message as call 2. |
| 13 | `list_builds` | `status` = `running` | Success. Two lines: `B-2046` first, then `B-2044`. |

Also read the three tool definitions in the Inspector and check:

- Each description is your docstring and would make sense to someone who has never seen your code.
- The schema of `list_builds` has an enum with four values, a `minimum` of 1, a `maximum` of 20, a default of 5, and only `status` in `required`.
- `build_id` has its own description with an example ID.

**Pass mark:** all 13 calls match, and no result anywhere contains the text `Error executing tool`. If you see that text, an exception escaped. Look for the traceback on the server side, as in lab step 8.

### Check 3 — three requests in Claude Code (small cost)

Register the server from the `builds` folder. Use the absolute-path form you worked out in lab step 13 if you have it. Otherwise:

```bash
claude mcp add --transport stdio builds -- uv run server.py
claude mcp list
claude
```

Ask these three things, one at a time. The model's wording will differ from run to run. The facts should not.

1. `Which builds failed recently?`
   Expected: Claude calls `list_builds` with `status` set to `failed`, and names `B-2043` and `B-2042`.
2. `What happened with build B-9999?`
   Expected: Claude calls `get_build`, gets your error, and tells you the build does not exist. It may call `list_builds` on the way.
3. `Retry build B-2041.`
   Expected: Claude ends by telling you that `B-2041` cannot be retried because it passed. It does not call `retry_build` again and again. No new build is created: ask `Which builds are running?` and you should get only `B-2044`.

If request 1 picks the wrong tool or no tool, look at your docstrings before you look at your code.

When you are done, decide whether to keep the server registered. To remove it: `claude mcp remove builds`.

### Part B — Test your server with the MCP Inspector CLI (added 2026-11)

Do this after checks 1 and 2 pass. It is free and needs no model. You need Node.js 22.23.4+, 24.22.1+ or 26.12.1+ and `npx`. `jq` is optional.

**Goal.** Write one shell script, `check_errors.sh`, in the `builds` folder. It runs the Inspector in CLI mode against `server.py` and asserts your error handling with exit codes. Start from a blank file.

**Requirements**

- Every Inspector command puts `--cli` first and starts the server with `uv run server.py`.
- The script runs these assertions and prints one `PASS` or `FAIL` line for each:
  1. `tools/list` shows exactly the three tool names `get_build`, `list_builds` and `retry_build`.
  2. `get_build` with `B-2042` exits `0`.
  3. `get_build` with `B-9999` exits `5`, and the last line of stderr is JSON whose `error.code` is `tool_is_error`.
  4. `get_build` with `B-2040` (the slow ID) exits `5`, and the whole run takes well under 30 seconds.
  5. `retry_build` with `B-2041` (a passed build) exits `5`.
  6. `retry_build` with `B-2042` exits `0`.
  7. A call to a tool name that does not exist exits `5`, and `error.code` is `tool_not_found`.
  8. `list_builds` with `status=failed` and `limit=21` exits non-zero. Do not assert which non-zero code. Print the code you got, with a comment in the script saying whether it is a tool error or a protocol error, based on what the Protocol tab of the web client shows for the same call.
- For assertions 3, 4 and 5, also check that the printed payload (stdout) does not contain `Error executing tool`. An escaped exception also exits `5`, so the exit code alone cannot tell your own `ToolError` from a crash.
- The script ends with a count of passes and fails, and exits non-zero if any assertion failed.
- Capture the exit code right after the command it belongs to. Send the CLI's stderr to a temporary file, not to your terminal, and remove the file when the script ends.

**Constraints**

- No new Python code. Do not change `server.py` to make the script pass, unless a check exposes a real fault.
- Bash and the Inspector only. No secret in the script. No `DANGEROUSLY_OMIT_AUTH` and no `HOST=0.0.0.0`.
- Do not assert that a second retry of `B-2042` fails. Think about why that cannot work here, and write the reason as a comment in the script.

**Then, in the web client (written answers, 5 lines at most)**

1. Run `npx @modelcontextprotocol/inspector uv run server.py`, and open the printed URL.
2. Add one `print("x")` to `server.py`, reconnect, and write down what the Inspector showed (Protocol, Console, session status). Remove the `print`.
3. Say which three places you would look first, in order, if a tool returned a wrong result, and what each one shows.

**How to check it works.** Run `bash check_errors.sh`. Every line should be `PASS` except line 8, which prints a code. Then break `server.py` on purpose in two ways, one at a time: change one `raise ToolError(...)` to a `return`, and then remove the `except BuildNotRetryable` branch. Your script should now show at least one `FAIL` each time. Say which assertion caught each break, and why the exit code alone would have missed the second one. Restore the file after each. If a break is not caught, add the assertion that would catch it.

### Part C — Typed results, a safe write tool, a rate limit and in-process tests (added 2026-11-27, deepening)

Do this after checks 1 and 2 pass. It is free: no model, no Node.js, no network. You need `uv add --dev pytest` in the `builds` folder. Learning prototype.

**Goal.** Grow the build server with three things and prove them with automated tests. Work in a **copy**: `cp server.py server_plus.py`. Part B's script asserts that `server.py` has exactly three tools, so leave `server.py` alone. The new tests go in `test_server_plus.py`, which you write from a blank file.

**Requirements**

C1. **Structured output.** Add a tool `get_build_data(build_id)` that returns a Pydantic model `BuildData` with `id`, `branch`, `status` (the same four allowed values as `list_builds`) and `minutes`. Build it from named fields, never from the whole dictionary. Same not-found and timeout handling as `get_build`. If the data cannot make a `BuildData`, the caller must get a `ToolError` that says what is wrong, not "Error executing tool ...".

C2. **A write tool that is safe to retry.** Add a tool `start_build(request_id, branch)` that starts a new build on a branch.
- `BuildAPI` gets a new async method `start(request_id, branch)`. It awaits `asyncio.sleep(0.05)` first like the others. A repeated `request_id` returns the **first** build and creates no second one. A new one creates a build with status `running`, `minutes` 0 and the next free ID, like `retry`. Every `BuildAPI` object has its own record of keys.
- `request_id`: required string, 1 to 64 characters, with a description that says to reuse it to retry. `branch`: required string, 1 to 60 characters, with a description and an example.
- Annotations: set all four hints, honestly. Say in a comment why each value is what it is.
- The docstring says that the tool changes data, that a repeated `request_id` returns the first build, and when not to use it.

C3. **A rate limit.** Add the `RateLimiter` class from lab step 24 (copy `limiter.py`, or import it). Give `start_build` a limiter of 5 calls per 60 seconds, checked as the **first** line of the tool. The refusal is a `ToolError` that says how long to wait.

C4. **Tests.** `test_server_plus.py` uses `from mcp import Client` and `@pytest.mark.anyio` with an `anyio_backend` fixture that returns `"asyncio"`, as in lesson Part 9. Write these six tests, each one independent of the others and of run order:
1. The tool names are valid by the spec's rule (`A-Z a-z 0-9 _ - .`, 1 to 128 characters) and `list_tools` returns the same names in the same order twice.
2. `get_build_data` for `B-2042` has `structured_content` equal to `{"id": "B-2042", "branch": "feature/login", "status": "failed", "minutes": 7}`, and no key `log`.
3. `get_build` for `B-9999` returns `is_error` true, and the text names `B-9999`.
4. Two calls of `start_build` with the same `request_id` return the same text.
5. `RateLimiter(max_calls=2, window=60)` accepts two calls and refuses the third with a `ToolError`. Test the class directly, not through the tool.
6. `list_builds` with `limit` 21 returns `is_error` true and the text says `less than or equal to 20`.

C5. **Written answers (in your notes, 8 lines at most).**
1. `get_build` and `get_build_data` overlap. Which would you keep in a real server, which would you drop, and why? (Use lesson 3.12.)
2. Write by hand, as JSON, the `inputSchema` of a tool `find_build` that takes a build `id` or a `branch` and must refuse a call that has neither. Where do `properties` and `required` go, and why are there no type rules inside the `oneOf` branches?
3. `start_build` is called with the same `request_id` but a different `branch`. What does your code do? What should it do? You do not have to implement your answer.
4. Name three things your limiter does not do that the spec's wording ("proper access controls", "rate limit tool invocations") expects of a production server.

**Constraints**

- Standard library, `mcp`, `pydantic` and `pytest` only. No real system, no network, no secret.
- `build_api.py` still imports nothing from `mcp`. The limiter and the annotations live in the server file or in `limiter.py`.
- Do not change the three original tools' behaviour. Checks 1 and 2 must still pass when run against `server.py` (the copy is the one you change).
- No `print()`. No `except Exception`.

**How to check it works**

1. Run the tests from the `builds` folder:

   ```bash
   uv run pytest -q
   ```

   Pass mark: `6 passed`. Run it a second time: still `6 passed`, because the tests do not depend on run order or on what ran before.
2. Break your code on purpose, one break at a time, and watch for at least one failing test each time. Restore after each.
   - In `start_build`, make `BuildAPI.start` ignore a repeated key. Test 4 should fail.
   - In `get_build_data`, build the model with `**build` instead of named fields and add `log` to the model. Test 2 should fail.
   - Rename `list_builds` to `list builds` (with a space) with `@mcp.tool(name="list builds")`. Test 1 should fail. (The spec says a name SHOULD NOT have spaces, and the sources do not say whether the SDK refuses it at start-up. If the import itself fails, record that and count it as caught.)
3. For each break, say which test caught it. If one is not caught, add the test that would catch it.

### Then grade yourself

Open `rubric.md` and grade your two files, your script from Part B and your Part C work. After that, read `solution.md` and compare.
