Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the build-system server

### A.0 Reference for lab step 13 and exercise Check 3: the absolute-path registration

Adapted from the quickstart's host setup, which passes `uv --directory /ABSOLUTE/PATH/... run weather.py` and says to use the full path from `which uv`. Not run by the content team.

```bash
pwd        # the absolute path of the project folder
which uv   # the full path to uv
claude mcp remove tickets
claude mcp add --transport stdio --scope user tickets -- /full/path/to/uv --directory /abs/path/to/tickets run server.py
claude mcp get tickets
```

For the exercise, use the name `builds`, the path of the `builds` folder, and drop `--scope user` to keep the default local scope. Why it works: the command no longer depends on the folder Claude Code starts in, because `--directory` tells `uv` where the project is, and the full `uv` path does not depend on `PATH`. The `--` still separates Claude's options from the server command. Your path will differ from the examples.

### A.1 Reference `build_api.py`

```python
"""Mock internal build system. The data lives in memory. Learning prototype."""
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


class BuildNotFound(Exception):
    """Raised when a build ID is not in the system."""


class BuildNotRetryable(Exception):
    """Raised when a build exists but may not be retried. The message says why."""


class BuildAPI:
    """Mock internal build system."""

    def __init__(self) -> None:
        self._builds = starter_builds()

    async def get(self, build_id: str) -> dict:
        await asyncio.sleep(0.05)  # stands in for a network delay
        if build_id in SLOW_IDS:
            await asyncio.sleep(30)  # a stuck backend
        if build_id not in self._builds:
            raise BuildNotFound(build_id)
        return self._builds[build_id]

    async def search(self, status: str, limit: int) -> list[dict]:
        await asyncio.sleep(0.05)
        found = [b for b in self._builds.values() if b["status"] == status]
        found.sort(key=lambda b: b["id"], reverse=True)  # newest first
        return found[:limit]

    async def retry(self, build_id: str) -> dict:
        await asyncio.sleep(0.05)
        if build_id not in self._builds:
            raise BuildNotFound(build_id)
        old = self._builds[build_id]
        if old["status"] != "failed":
            raise BuildNotRetryable(
                f"build {build_id} is {old['status']!r} and only failed builds can be retried"
            )
        if old["retried"]:
            raise BuildNotRetryable(f"build {build_id} was already retried")
        next_number = max(int(existing[2:]) for existing in self._builds) + 1
        new = {"id": f"B-{next_number}", "branch": old["branch"], "status": "running",
               "minutes": 0, "retried": False, "log": ""}
        old["retried"] = True
        self._builds[new["id"]] = new
        return new
```

### A.2 Reference `server.py`

```python
"""MCP server for the mock build system. Learning prototype, not production."""
import asyncio
import logging
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

from build_api import BuildAPI, BuildNotFound, BuildNotRetryable

logger = logging.getLogger(__name__)  # logging writes to stderr, never use print()
mcp = MCPServer("builds")
api = BuildAPI()

API_TIMEOUT_SECONDS = 2
TIMEOUT_TEXT = (
    f"The build system did not answer within {API_TIMEOUT_SECONDS} seconds. "
    "Try once more. If it fails again, tell the user the build system is not responding."
)


def _not_found_text(build_id: str) -> str:
    return (
        f"No build with ID {build_id!r}. IDs look like B-2042. "
        "Call list_builds to find valid IDs."
    )


def _line(build: dict) -> str:
    return f"{build['id']}: {build['branch']}, {build['status']}, {build['minutes']} min"


@mcp.tool()
async def get_build(
    build_id: Annotated[str, Field(description="Build ID, for example B-2042.")],
) -> str:
    """Get one build by its ID: branch, status and duration in minutes.

    Use this when the user names a specific build. If you do not know
    the ID, call list_builds first. The build log is not returned.
    """
    logger.info("get_build called with %s", build_id)
    try:
        build = await asyncio.wait_for(api.get(build_id), timeout=API_TIMEOUT_SECONDS)
    except BuildNotFound:
        raise ToolError(_not_found_text(build_id))
    except asyncio.TimeoutError:
        raise ToolError(TIMEOUT_TEXT)
    return _line(build)


@mcp.tool()
async def list_builds(
    status: Literal["passed", "failed", "running", "cancelled"],
    limit: Annotated[int, Field(ge=1, le=20)] = 5,
) -> str:
    """List builds that have the given status, newest first.

    Use this to find build IDs, or when the user asks which builds passed,
    failed, are running or were cancelled. Returns one line per build:
    ID, branch, status, minutes. To see one build you already know the ID
    of, call get_build.
    """
    logger.info("list_builds called with %s, limit %s", status, limit)
    try:
        builds = await asyncio.wait_for(api.search(status, limit), timeout=API_TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        raise ToolError(TIMEOUT_TEXT)
    if not builds:
        return f"No {status} builds."
    return "\n".join(_line(build) for build in builds)


@mcp.tool()
async def retry_build(
    build_id: Annotated[str, Field(description="ID of the failed build to retry, for example B-2042.")],
) -> str:
    """Start a new run of one failed build. This changes data: it creates a new build.

    Use this only when the user clearly asks to retry or re-run a build.
    Only a build with status failed can be retried, and only once. If you
    are not sure of the status, call get_build first. Do not use this to
    look at a build.
    """
    logger.info("retry_build called with %s", build_id)
    try:
        new = await asyncio.wait_for(api.retry(build_id), timeout=API_TIMEOUT_SECONDS)
    except BuildNotFound:
        raise ToolError(_not_found_text(build_id))
    except BuildNotRetryable as exc:
        raise ToolError(
            f"Cannot retry: {exc}. Do not call retry_build again for this build. "
            "Tell the user why."
        )
    except asyncio.TimeoutError:
        raise ToolError(TIMEOUT_TEXT)
    return f"Retry of {build_id} started as {new['id']} (status: {new['status']})."


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

### A.3 The reasoning behind each decision

**1. Two files, and no `mcp` import in `build_api.py`.**
The API class is the "internal system". The server is a thin layer that translates. Because the class has no MCP in it, `check_api.py` could test every business rule with plain Python in about one second. When a tool gives a wrong answer, you run that script first and know at once which file to open. This split is team advice from `resources.md`, not a rule from the docs.

**2. The business rules live in the API, not in the tools.**
"Only failed builds can be retried" and "only once" are rules of the build system. If they were written in `retry_build`, any other code that used `BuildAPI` could skip them. The tool's job is Layer 2 in a narrow sense: call the API, and turn what it says into a result or a `ToolError` for a model.

**3. `status` is a `Literal`, and `limit` uses `Field(ge=1, le=20)` with a default.**
These are the lesson's Layer 1. The SDK puts an enum, a `minimum`, a `maximum` and a default in the schema, and refuses a bad call before the function runs. That is why the function body has no `if limit > 20` line: checks 7 and 8 in the Inspector pass with no code of yours involved. `limit` has a default, so only `status` is in `required`.

**4. `build_id` is a plain `str` with a description, and existence is checked in code.**
The schema can say "this is a string". It cannot know whether `B-9999` exists. That is a fact, not a shape, so it is Layer 2. The `Field(description=...)` gives the model an example value, which is the cheapest way to get well-formed IDs.

**5. Every expected failure is caught and raised as `ToolError`.**
There are three expected failures: not found, not retryable, timeout. Each has its own `except` branch. If one were missing, the exception would escape, and the model would receive only "Error executing tool retry_build" (lesson mistake 3). `ToolError` is the right choice by the lesson's test: the model can fix or work around each of these, by using a real ID, by not retrying, or by trying once more and then telling the user.

**6. Nothing is caught that is not expected.**
There is no `except Exception`. A real bug in the code should stay a crash. The SDK then hides the details from the client and logs the full traceback on the server at ERROR level, which is the safe default and the place to debug. A catch-all that turned every bug into a friendly `ToolError` would hide bugs from you.

**7. Error messages say what was wrong and what to do next, and are short.**
`No build with ID 'B-9999'. IDs look like B-2042. Call list_builds to find valid IDs.` names the bad value, shows the format, and gives the next step. The not-retryable message ends with "Do not call retry_build again for this build", because a model that only reads "cannot retry" may try again. Short messages also stay far below the point where Claude Code cuts error text (about 11,000 characters).

**8. The `BuildNotRetryable` message is passed through, and that is a deliberate, limited choice.**
`f"Cannot retry: {exc}. ..."` puts the API's own sentence in front of the model. That is acceptable here only because you wrote that sentence in `build_api.py` and know it holds a build ID and a status and nothing else. Do not do this with messages from a real internal system that you did not write. They can hold file paths, queries or other internals. There you would write your own text for each case. Topic 10.2 returns to safe error messages.

**9. The timeout is one constant, and the message is built from it.**
`API_TIMEOUT_SECONDS = 2` is used in all three `wait_for` calls and in `TIMEOUT_TEXT`. If the number changes, the message cannot go out of date. Inspector call 3 proves it works: `B-2040` answers after about 2 seconds, not 30.

**10. An empty list is a normal result.**
`No cancelled builds.` is a true answer to the question, so it is returned, not raised. The quickstart does the same with "No active alerts for this state." Raising here would tell the model that something went wrong when nothing did.

**11. The tools return one short line per build and never touch `log`.**
Each `log` field is about 3,800 characters. Twenty builds with logs would be about 76,000 characters, which is past the 50,000-character point where Claude Code saves a text result to a file and gives the model a file path instead. `_line` picks four fields. The upper bound of 20 on `limit` keeps the worst case small. Leaving the log out also means no text from a log can reach the model through this server.

**12. `_line`, `_not_found_text` and `TIMEOUT_TEXT` are shared.**
Two tools format a build and two tools report "not found". With one helper each, the model sees the same format and the same wording whichever tool it called, and you fix a message in one place. The helpers are plain functions with no decorator, so they are not tools.

**13. Docstrings are written for a model.**
Each says what the tool does, when to use it, and which tool to use instead. `retry_build` starts by saying it changes data and says "only when the user clearly asks". This is what makes Claude Code pick `list_builds` for "Which builds failed recently?" in check 3. The docstring is a request, not a control. See the next point.

**14. What this answer does not do, and you should be able to say so.**
- `retry_build` writes data and nothing but the client's approval prompt stands in front of it. The spec says a server MUST implement access controls and rate limit tool invocations. This prototype has neither. Topics 5.6, 5.7 and 10.2 add them.
- The base exercise sets no annotations. Part C adds them with the import from lesson Part 6, path still to verify. `retry_build` is a tool that writes, so `destructive_hint` and `idempotent_hint` would apply to it. Annotations are hints, not security, so leaving them out removes no protection.
- A timeout on `retry_build` leaves a question open: did the retry start or not? Here the mock never hangs on `retry`, so it does not arise. With a real system you would have to design for it.
- The state is one object in memory. A restart resets it.
- There are no automated tests of the tools themselves. `check_api.py` tests the API class only. Testing a server is topic 5.7.
- The base tools return text. Part C adds a typed `get_build_data` (lesson 3.8).

### A.4 If your version differs

- **You checked `limit` or `status` with `if` statements.** It works, but the schema then does not show the rule, so the model cannot know it in advance, and the Inspector form cannot help. Move the rule into the type hint.
- **You caught `Exception` around the API call.** Read point 6. Narrow it to the three expected exceptions.
- **You put the data dictionary in `server.py`.** Then check 2a may still pass, but the server cannot be separated from the data. Move it behind the class.
- **You wrote one helper that wraps `wait_for` and the timeout branch.** That is a fine design and removes repetition. Make sure the text check 2e still finds `wait_for(` and that each tool still handles its own not-found case.
- **Your error texts differ in wording.** Fine, as long as each one names the problem and the next step, and check 2 in the Inspector matches on the facts.

### A.5 Part B reference: `check_errors.sh` (added 2026-11)

Written by the content team from the CLI facts in `resources.md` (flags, exit codes, the stderr error line, `--format json` with `jq`). Not run by the content team. Learning prototype.

```bash
#!/usr/bin/env bash
# Run from the builds folder: bash check_errors.sh
INSPECT="npx @modelcontextprotocol/inspector --cli uv run server.py"
ERR="$(mktemp)"
trap 'rm -f "$ERR"' EXIT
pass=0
fail=0

report() {  # report <label> <status: 0 means pass>
  if [ "$2" -eq 0 ]; then echo "PASS  $1"; pass=$((pass + 1))
  else echo "FAIL  $1"; fail=$((fail + 1)); fi
}

# call <tool> [key=value ...]  -> sets OUT (stdout) and CODE (exit code)
call() {
  local tool="$1"; shift
  local args=()
  for a in "$@"; do args+=(--tool-arg "$a"); done
  OUT=$($INSPECT --method tools/call --tool-name "$tool" "${args[@]}" 2>"$ERR")
  CODE=$?
}

error_code() { tail -1 "$ERR" | jq -r '.error.code'; }
no_crash_text() { ! printf '%s' "$OUT" | grep -q "Error executing tool"; }

# 1. exactly three tools
names=$($INSPECT --method tools/list --format json 2>"$ERR" | jq -r '.result.tools[].name' | sort | tr '\n' ' ')
[ "$names" = "get_build list_builds retry_build " ]
report "1 tools/list shows the three tools" $?

# 2. good call
call get_build build_id=B-2042
[ "$CODE" -eq 0 ]
report "2 get_build B-2042 exits 0" $?

# 3. unknown ID: our own ToolError
call get_build build_id=B-9999
[ "$CODE" -eq 5 ] && [ "$(error_code)" = "tool_is_error" ] && no_crash_text
report "3 get_build B-9999 exits 5, tool_is_error, own message" $?

# 4. slow ID: the 2-second timeout must fire, not the 30-second hang
start=$SECONDS
call get_build build_id=B-2040
elapsed=$((SECONDS - start))
[ "$CODE" -eq 5 ] && no_crash_text && [ "$elapsed" -lt 20 ]
report "4 get_build B-2040 exits 5 in ${elapsed}s, own message" $?

# 5. passed build cannot be retried
call retry_build build_id=B-2041
[ "$CODE" -eq 5 ] && no_crash_text
report "5 retry_build B-2041 exits 5, own message" $?

# 6. failed build can be retried
call retry_build build_id=B-2042
[ "$CODE" -eq 0 ]
report "6 retry_build B-2042 exits 0" $?

# (No assertion for a second retry of B-2042: every CLI run starts a new server
# process, and the data lives in memory, so B-2042 is fresh again each time.)

# 7. unknown tool
call get_builds build_id=B-2042
[ "$CODE" -eq 5 ] && [ "$(error_code)" = "tool_not_found" ]
report "7 unknown tool exits 5, tool_not_found" $?

# 8. over the limit: assert only non-zero, print what we got
call list_builds status=failed limit=21
echo "info: limit=21 gave exit code $CODE, error code $(error_code)"
# Comment to fill in from the Protocol tab: tool error (a result with isError) or protocol error (JSON-RPC error).
[ "$CODE" -ne 0 ]
report "8 list_builds limit=21 exits non-zero" $?

echo "passed $pass, failed $fail"
[ "$fail" -eq 0 ]
```

**Reasoning**

1. **`--cli` first, then the server command, then `--method`.** Mode flags are only recognised at the front. A mode flag after the server command would be passed to your server.
2. **Exit code right after the command.** `CODE=$?` is the next line after the command substitution. Any command in between would replace `$?`.
3. **stderr goes to a temp file, and the last line is the error JSON.** On a non-zero exit the CLI writes one JSON line `{"error": {"code": ..., "message": ...}}`. Server log lines may sit above it, so `tail -1`. A `trap` removes the file.
4. **Exit code `5` is not enough.** Both your `ToolError` and an escaped exception ("Error executing tool ...") come back with `isError` true, so both exit `5`. The error code (`tool_is_error`) does not separate them either. Only the printed text does. That is why `no_crash_text` exists. A script that checks only the exit code would pass a server with a missing `except` branch.
5. **Assertion 8 does not fix a code.** The docs name `5` for tool errors only. Which code a protocol error gives is not in the sources. If the Protocol tab showed a result with `isError`, the comment says "tool error"; if it showed a JSON-RPC `error`, it says "protocol error". Asserting `-ne 0` is honest about what is known.
6. **No second-retry assertion.** Each CLI run connects, sends one request and exits, and the server is a new process with fresh in-memory data. To test "retry twice" you would need a single session, which the web client gives you (Tools tab, two calls in a row) or a Python client, which is topic 5.7.
7. **The timing bound is loose on purpose** (under 20 seconds, not "about 2"). It includes `npx` and `uv` start-up. It still proves the 30-second hang did not happen.

**The two deliberate breaks**

- Changing a `raise ToolError(...)` in the not-found branch to a `return`: the call exits `0` with the text in the payload. Assertion 3 fails on the exit code. (This is lesson mistake 2, seen from the outside.)
- Removing `except BuildNotRetryable`: assertion 5 still exits `5`, because the escaped exception is also reported with `isError`. It fails on `no_crash_text`, because the payload is "Error executing tool retry_build". (Mistake 3.) This is the reason for the extra check.

**The three web-client answers (example)**

- With a `print("x")` added, the Inspector's connection fails or the transcript holds a line that is not JSON-RPC, and the session status may show Closed. What you saw is the real answer: the sources do not say. The cause is the same as lesson mistake 1.
- First places to look: (1) the Tools tab, for the schema the SDK built and the result of the call; (2) the Protocol tab, for the raw `tools/call` and its response, to tell a tool error from a protocol error; (3) the Console tab, for the server's stderr, where `logging` output and, for a crash, the traceback appear. After that, Claude Code.

**If your version differs.** A script that uses `--tool-args-json` instead of `--tool-arg` is fine, but the two flags cannot be mixed in one call. A script with no `jq` can use `grep` on the output, but then name the limitation in a comment.

### A.6 Part C reference: typed results, a safe write tool, a rate limit and tests (added 2026-11-27, deepening)

Written by the content team from lesson Parts 4, 6, 8 and 9. Not run by the content team. Learning prototype. Where an SDK detail was not seen in the sources, a comment says so.

**Step 1. `build_api.py`: replace `__init__` and add `start`.**

```python
    def __init__(self) -> None:
        self._builds = starter_builds()
        self._started: dict[str, dict] = {}  # request_id -> the build it started

    async def start(self, request_id: str, branch: str) -> dict:
        await asyncio.sleep(0.05)
        if request_id in self._started:  # a retry: return the first build, create nothing
            return self._started[request_id]
        next_number = max(int(existing[2:]) for existing in self._builds) + 1
        new = {"id": f"B-{next_number}", "branch": branch, "status": "running",
               "minutes": 0, "retried": False, "log": ""}
        self._builds[new["id"]] = new
        self._started[request_id] = new
        return new
```

**Step 2. `limiter.py`:** the class from lab step 24, unchanged. Copy it from the lab, not from the lesson Part 8 block: the file must start with `from mcp.server.mcpserver.exceptions import ToolError`, because `check()` raises `ToolError`. Without that import the third call fails with `NameError: name 'ToolError' is not defined` instead of the rate-limit message.

**Step 3. `server_plus.py`:** a copy of `server.py` with these changes. Add to the imports:

```python
from mcp.types import ToolAnnotations  # import path: verify, see lesson Part 6
from pydantic import BaseModel, Field, ValidationError

from limiter import RateLimiter
```

Add above the `if __name__ == "__main__":` block:

```python
limiter = RateLimiter(max_calls=5, window=60)


class BuildData(BaseModel):
    id: str
    branch: str
    status: Literal["passed", "failed", "running", "cancelled"]
    minutes: int


@mcp.tool(annotations=ToolAnnotations(read_only_hint=True, open_world_hint=False))
async def get_build_data(
    build_id: Annotated[str, Field(description="Build ID, for example B-2042.")],
) -> BuildData:
    """Get one build as typed data. Use this only when another program needs the
    fields. To show a build to the user, call get_build. The log is not returned."""
    logger.info("get_build_data called with %s", build_id)
    try:
        build = await asyncio.wait_for(api.get(build_id), timeout=API_TIMEOUT_SECONDS)
    except BuildNotFound:
        raise ToolError(_not_found_text(build_id))
    except asyncio.TimeoutError:
        raise ToolError(TIMEOUT_TEXT)
    try:
        return BuildData(id=build["id"], branch=build["branch"],
                         status=build["status"], minutes=build["minutes"])
    except ValidationError:
        logger.error("build %s does not fit BuildData", build_id)
        raise ToolError(
            f"Build {build_id!r} has data that does not fit the build schema. "
            "Do not retry. Tell the user."
        )


# Hints, all honest: not read-only (it writes), not destructive (it only adds a build),
# idempotent (a repeated request_id changes nothing more), not open-world (one closed system).
@mcp.tool(annotations=ToolAnnotations(
    read_only_hint=False, destructive_hint=False, idempotent_hint=True, open_world_hint=False))
async def start_build(
    request_id: Annotated[str, Field(min_length=1, max_length=64,
                                     description="Your unique key. Reuse it to retry.")],
    branch: Annotated[str, Field(min_length=1, max_length=60,
                                 description="Branch to build, for example main.")],
) -> str:
    """Start a new build of one branch. This changes data: it creates a build.

    Safe to retry: call again with the same request_id and you get the first
    build back, and no second build is started. Do not use this to look at a
    build, call get_build for that.
    """
    limiter.check()  # first line: refuse before doing any work
    logger.info("start_build called with %s on %s", request_id, branch)
    try:
        new = await asyncio.wait_for(api.start(request_id, branch), timeout=API_TIMEOUT_SECONDS)
    except asyncio.TimeoutError:
        raise ToolError(
            "The build system did not answer in time. "
            "Retry with the same request_id, so no second build is started."
        )
    return f"Started {new['id']} on {new['branch']} (status: {new['status']})."
```

**Step 4. `test_server_plus.py`.**

```python
import re

import pytest
from mcp import Client
from mcp.server.mcpserver.exceptions import ToolError

from server_plus import RateLimiter, mcp


@pytest.fixture
def anyio_backend():
    return "asyncio"


async def tool_names(client):
    # list_tools() has no example on the SDK testing page: if `.tools` is not
    # the attribute on your version, print the result and adjust.
    return [t.name for t in (await client.list_tools()).tools]


@pytest.mark.anyio
async def test_tool_names_are_valid_and_stable():
    async with Client(mcp) as client:
        first = await tool_names(client)
        second = await tool_names(client)
    assert first == second
    assert all(re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", name) for name in first)


@pytest.mark.anyio
async def test_get_build_data_is_typed_and_has_no_log():
    async with Client(mcp) as client:
        result = await client.call_tool("get_build_data", {"build_id": "B-2042"})
    assert result.structured_content == {
        "id": "B-2042", "branch": "feature/login", "status": "failed", "minutes": 7}
    assert "log" not in result.structured_content


@pytest.mark.anyio
async def test_missing_build_is_a_tool_error():
    async with Client(mcp) as client:
        result = await client.call_tool("get_build", {"build_id": "B-9999"})
    assert result.is_error
    assert "B-9999" in result.content[0].text


@pytest.mark.anyio
async def test_start_build_is_idempotent():
    async with Client(mcp) as client:
        args = {"request_id": "test-key-1", "branch": "main"}
        first = await client.call_tool("start_build", args)
        second = await client.call_tool("start_build", args)
    assert not first.is_error and not second.is_error
    assert first.content[0].text == second.content[0].text


def test_rate_limiter_refuses_the_third_call():
    limiter = RateLimiter(max_calls=2, window=60)
    limiter.check()
    limiter.check()
    with pytest.raises(ToolError, match="Rate limit reached"):
        limiter.check()


@pytest.mark.anyio
async def test_limit_over_20_is_refused_by_the_schema():
    async with Client(mcp) as client:
        result = await client.call_tool("list_builds", {"status": "failed", "limit": 21})
    assert result.is_error
    assert "less than or equal to 20" in result.content[0].text
```

Run `uv run pytest -q`. Expected last line: `6 passed` and a time of about a second (the time varies). A second run gives the same result.

**Reasoning**

1. **Named fields, not `**build`.** `BuildData(id=build["id"], ...)` can only ever carry four fields. `BuildData(**build)` would also work today because Pydantic ignores extra keys by default, but one added `log` field on the model would put the whole log in the result. The explicit version makes leaking a code change you can see in a review. Test 2 guards it.
2. **`ValidationError` becomes a `ToolError`.** Pydantic's error is not a `ToolError`, so left alone it is a crash: "Error executing tool get_build_data" and nothing else (lesson mistake 19, lab step 20). The message says what is wrong and "Do not retry", because retrying cannot fix bad data. The `logger.error` line keeps the detail on the server.
3. **The key is stored in the API class, next to the data.** The rule "a repeated key returns the first build" belongs to the build system, as "only failed builds can be retried" did. A second caller of `BuildAPI` gets the same rule. Each object has its own `_started`, so two `BuildAPI()` objects do not share keys, which keeps the tests independent.
4. **The annotation values each have a reason.** A client uses these to decide what to confirm, but they enforce nothing (lesson Part 6). That is why the description and the code say the same thing, and test 4 checks the code. A lie in the annotations is worse than no annotations, because it removes a warning a user would have seen (see the debug task, Part 2).
5. **`limiter.check()` is the first line.** A refused call should do no work and write no log line about work. It counts every call, including a retry with a repeated key. That is a choice: counting only new builds would let a retry loop run free. The refusal is a `ToolError` with a wait time, because the model can fix it by waiting. The limit is global: one bucket for the whole process.
6. **Each test stands alone.** The tests use their own key (`test-key-1`) and a local `RateLimiter`, so they pass in any order and on a second run. The rate-limit test targets the class, not the tool, because the tool's limiter is shared and a loop of six calls would use up its five calls for every other test.
7. **The breaks.** Ignoring the key fails test 4. Putting a `log` field on `BuildData` and building it with `**build` fails test 2. A name with a space fails test 1 (or the import fails first, which counts as caught).

**C5 model answers**

1. **Overlap.** Keep `get_build` for people and `get_build_data` only if another program reads the result. In a server where only the model reads results, drop `get_build_data`: two tools that fetch one build make the model's choice a coin toss, and lesson 3.12 says overlapping tools distract. If both stay, the docstrings must say when to use each, as above.
2. **`oneOf` by hand.**

   ```json
   {
     "type": "object",
     "properties": {
       "id": { "type": "string", "description": "Build ID, for example B-2042" },
       "branch": { "type": "string", "description": "Branch name, for example main" }
     },
     "oneOf": [{ "required": ["id"] }, { "required": ["branch"] }]
   }
   ```

   `properties` sit at the root, and the branches only say which property must be present. The reason, from the spec: a subschema that fails on a type error cannot be told from one that does not apply, so type rules inside a branch are not enforced for the branch that does not match. Note that `oneOf` means exactly one branch: a call that sends both `id` and `branch` matches both branches and fails. If you want "at least one", the spec text in the sources only covers `oneOf`, so say so rather than guess.
3. **Same key, different branch.** As written, the code returns the first build and ignores the new branch, so the model believes it started a build on `main` when the build runs on the old branch. A better rule is to remember the branch with the key and raise a `ToolError` ("request_id was used for another branch; use a new key"). This is the content team's engineering judgement. No MCP page gives guidance on idempotency keys.
4. **What the limiter does not do.** (a) It does not know who is calling, so one noisy caller can use the whole budget; a per-caller limit needs an identity from your authorization layer, not from `ctx.headers`. (b) Its state is in memory, so a restart resets it and two processes each have their own count. (c) There is no access control at all and no audit log with caller identity. Also acceptable: no concurrency cap, and the same limit for every tool.

---

## Part B — Debug task: the orders server

### B.1 The three faults

| # | Symptom | Cause | Where | Lesson mistake |
|---|---|---|---|---|
| 1 | Claude Code shows a problem for the server; it "tells me it is ready" when run by hand | `print()` writes to stdout, the channel that carries the protocol messages on a stdio server | `print("orders server ready")` in the `if __name__ == "__main__":` block | 1 — a `print()` in a stdio server |
| 2 | No `get_order` result is ever marked as an error; an agent treated "Error: no order ..." as order details | The not-found branch returns the error text, so it is a successful result | `return (f"Error: no order with ID ...")` in the `except OrderNotFound:` branch of `get_order` | 2 — returning an error message instead of raising |
| 3 | The model gets only "Error executing tool delivery_estimate"; traceback in the server log | `delivery_estimate` has no `try` / `except`, so `OrderNotFound` escapes and the SDK treats it as a crash | `order = await asyncio.wait_for(api.get(order_id), timeout=5)` in `delivery_estimate` | 3 — letting an ordinary exception escape (and 6 — trusting the schema for everything) |

### B.2 Fix 1 — remove the `print()`, log instead

```python
if __name__ == "__main__":
    logger.info("orders server starting")
    mcp.run(transport="stdio")
```

Deleting the line is enough. Replacing it with `logger.info(...)` keeps what the colleague wanted, a sign of life, on a channel that is safe.

**Reasoning.** On a stdio server the client reads every line of the server's standard output as a JSON-RPC message. `orders server ready` is not one. The docs say writing to stdout "will corrupt the JSON-RPC messages and break your server". The `logging` module writes to standard error, which the client does not parse.

The colleague's remark, "it even tells me it is ready", was the clue. A healthy stdio server started by hand says nothing on stdout and waits. The reproduction command used `2>/dev/null` to throw away standard error, so anything still visible had to be on standard output.

**Proof.** `uv run buggy_server.py 2>/dev/null` now shows nothing until you press Ctrl+C.

Whether the `logger.info` line is visible depends on the default log level, which the brief does not record. You noted the answer for your machine in lab step 3.

### B.3 Fix 2 — raise, do not return

```python
    except OrderNotFound:
        raise ToolError(
            f"No order with ID {order_id!r}. IDs look like O-5001. "
            "Call list_orders to find valid IDs."
        )
```

**Reasoning.** A returned string is a success. The result arrives with `isError` false, so the dashboard counts no failure, and the model has no signal that this text is different from real order data. The words of the message were already good: they name the ID, show the format and give the next step. Only the way it left the function was wrong. The `Error:` prefix is dropped because the error flag now carries that meaning.

Note that the `except asyncio.TimeoutError:` branch three lines below was already correct. A file can do the right thing in one branch and the wrong thing in the next, so read every exit of a tool.

**Proof.** In the Inspector, `get_order` with `O-9999` is now marked as an error, and the text still names `O-9999` and points to `list_orders`.

### B.4 Fix 3 — catch the expected failures in `delivery_estimate`

```python
    try:
        order = await asyncio.wait_for(api.get(order_id), timeout=5)
    except OrderNotFound:
        raise ToolError(
            f"No order with ID {order_id!r}. IDs look like O-5001. "
            "Call list_orders to find valid IDs."
        )
    except asyncio.TimeoutError:
        raise ToolError("The order system did not answer within 5 seconds. Try again.")
```

**Reasoning.** `order_id` is typed `str`, so the schema accepts `O-9999`. The schema checks shape, not truth. Inside the function the API raises `OrderNotFound`. That is not a `ToolError`, so the SDK treats it as a crash: the client gets only "Error executing tool delivery_estimate", and the traceback goes to the server log at ERROR level. Hiding the details is the right default for a real bug. It is the wrong outcome for a failure you can predict, because the model gets nothing to act on.

**Both branches are needed.** The line already had a `wait_for` with a 5-second timeout, but nothing caught the timeout. So a slow order system would have produced the same useless "Error executing tool" text. That is the answer to question 5 in the task. If you added only the `OrderNotFound` branch, the reported symptom is gone but the fault is half fixed.

**Proof.** In the Inspector, `delivery_estimate` with `O-9999` is marked as an error with the helpful message, and no new traceback appears on the server side. To prove the timeout branch, change `asyncio.sleep(0.1)` in `order_api.py` to `asyncio.sleep(10)` for a moment, restart, call `delivery_estimate` with `O-5001`, see the timeout message after about 5 seconds, and restore the line. The task said not to change `order_api.py`. This is a temporary change for a test, and you put it back.

### B.5 Going further (optional)

The two not-found messages are now the same text in two places. A small helper function that builds the text, used by both tools, keeps them the same in future. The task said "change as little as you can", so the minimal fix repeats the text, and that is acceptable.

### B.5b The optional Inspector CLI runs (added 2026-11)

Not run by the content team, so the exact exit codes are for you to record. Expected pattern:

| Run | Code as given | After fix 1 | After fix 2 | After fix 3 |
|---|---|---|---|---|
| `tools/list` | Likely lists three tools, possibly with a parse-error line on stderr for the `print` text. Record whether it connected. | Lists three tools, no parse-error line | same | same |
| `get_order` `O-9999` | Likely connects: exit `0`, text starts `Error: no order ...` | exit `0`, text starts `Error: no order ...` | exit `5`, your `ToolError` text | same |
| `delivery_estimate` `O-9999` | Likely connects: exit `5`, only the bare text "Error executing tool delivery_estimate" | exit `5`, same bare text | same | exit `5`, payload is the helpful not-found message |

The "code as given" values are the likely ones, from the content team's code check, which ran the same server with the Python SDK's own client (mcp 2.3.0): it logged a parse error for the stray line but still connected and listed tools. The Inspector CLI and Claude Code were not run, so record what you actually got, including whether the first run connected.

**Reasoning.** Two different faults look the same to an exit code. The unfixed `delivery_estimate` and the fixed one both exit `5`, because an escaped exception also comes back with `isError` true. What changes is the printed text. The unfixed `get_order` exits `0` for a missing order, which is the dashboard's symptom seen in one number. Fault 1 does not show in the exit codes at all: a client may tolerate the stray stdout line and still connect, so a green connection does not clear a `print()`. The rule does not change: stdout is the protocol channel, and the docs say writing to it "will corrupt the JSON-RPC messages and break your server". The reliable proof of fault 1 is the `2>/dev/null` run, where the line is visible on stdout. How Claude Code reacts was not tested by the content team.

### B.6 What was not a fault

- `list_orders` is correct. Its `Literal` and its `Field(ge=1, le=20)` are Layer 1, and "No shipped orders." as a normal result is right.
- `order_api.py` is correct. Raising its own `OrderNotFound` is what an API class should do. The server is the place that translates.
- `logger.info("get_order called with %s", order_id)` is correct. It uses `logging`, not `print()`.
- The server has no access control and no rate limit. That is a gap against the spec, and it is true of the lab server too. It is not one of the three planted faults.

### B.7 Part 2 — the refunds server (added 2026-11-27, deepening)

Not run by the content team. Expected outputs below follow from reading the code.

**The fault.**

| # | Symptom | Cause | Where | Lesson mistake |
|---|---|---|---|---|
| 4 | A retry with the same `request_id` refunded the customer twice; two records; no warning, no error | `create_refund` accepts `request_id` and stores it, but never looks it up. Every call makes a new refund ID from `len(refunds) + 1`. The annotation `idempotent_hint=True` and the docstring promise a retry-safety that the code does not have | the body of `create_refund` | 22 (a write tool that is not safe to retry), and 13 (an annotation treated as protection) |

**Fix.** Look for the key before creating anything. Keep the check and the write together, with no `await` between them:

```python
    await asyncio.sleep(0.05)  # stands in for a network delay
    for refund_id, existing in refunds.items():
        if existing["request_id"] == request_id:  # a retry: return the first refund
            return f"{refund_id}: refund of {existing['amount']} for {existing['order_id']}"
    refund_id = f"R-{len(refunds) + 1:04d}"
    refunds[refund_id] = {"request_id": request_id, "order_id": order_id, "amount": amount}
    logger.info("created %s for %s", refund_id, order_id)
    return f"{refund_id}: refund of {amount} for {order_id}"
```

**Proof.** `uv run try_refunds.py` prints:

```text
attempt 1 -> R-0001: refund of 20 for O-5001
attempt 2 -> R-0001: refund of 20 for O-5001
R-0001: 20 for O-5001
```

**Reasoning.**

1. **The annotation was the clue, and it was the lie.** `idempotent_hint=True` means "calling the tool repeatedly with the same arguments will have no additional effect". The SDK and the spec treat it as a hint and check nothing, so it can be set on code that is not idempotent. Here it did harm twice: the model trusted the description and retried, and a client that reads the hint may have shown no warning. Only a test that calls the tool twice finds this (lab step 22, the break).
2. **The key must be used, not only stored.** The fault is not that `request_id` is missing from the schema. It is in the schema, validated, described, and ignored. Read what each argument is used for, not only whether it exists.
3. **Check and write sit together.** Asyncio runs one piece of code at a time and switches only at an `await`. In the fixed code there is no `await` between the lookup and the write, so two calls with the same key cannot both pass the check. If a real backend call sat between them, two simultaneous retries could both create a refund. Then you need a lock, or the backend's own idempotency support. That is the content team's engineering judgement.
4. **Q5: same key, different `amount`.** The fix returns the first refund and ignores the new amount, so a model that asked for 50 is told "refund of 20" in the text but may not notice. A safer rule: if the stored arguments differ from the new ones, raise a `ToolError` ("request_id was already used with different arguments; use a new key if you really want another refund"). No MCP page gives guidance on this; it is team judgement.
5. **After the fix the annotation is true, and it is still only a hint.** Keep `destructive_hint` honest too: a refund adds a record and moves money outside this system, which a reviewer may argue is not harmless. The annotation does not replace a confirmation step or access control. Those are topics 5.6 and 10.2.

**What was not a fault.** `list_refunds` is correct, including `read_only_hint=True`: it changes nothing. The `Field(ge=1, le=500)` limit is Layer 1 and needs no `if`. The server has no access control and no rate limit, which is a gap against the spec but not the planted fault.
