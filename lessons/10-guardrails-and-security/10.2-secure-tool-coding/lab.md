Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.2 Guided lab — review, fix and prove the `attachments` server

**What you build:** you take the lesson's deliberately vulnerable `attachments` MCP server, write attack tests, watch them fail, fix one fault class at a time, and watch them pass. Then you add two tests the lesson left for you: a symlink test and a log test.

**Time:** about 90 to 120 minutes for Steps 0 to 9. Steps 10 to 19 (added 2026-11, deepening) take about 2 to 3 hours more. You can stop after Step 9 and come back.

**Code quality:** learning prototype, not production. The first server is vulnerable on purpose. Run it only through the tests below, which use a temporary folder and made-up files. Never point it at real files, real keys or a real network.

**Cost:** none, including Steps 10 to 19. No step calls a model or a real network. The tests talk to the server in memory, so you need no API key and no paid account. The SSRF step uses a fake resolver and makes no network call.

**Environment variables:** none are needed. The tests set a fake key, `sk-test-FAKE123`, themselves. Never put a real key in any file in this lab.

---

## Step 0 — Setup

**Do this**

1. Check Python. Use 3.11 or newer (the SDK's GitHub page says 3.11+, PyPI says `>=3.10`; 3.11 satisfies both).

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). Call the folder `work/` inside this topic folder.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK and pytest. The lesson checked `mcp` version 2.3.0.

   ```bash
   pip install "mcp[cli]" pytest
   ```

   If you use `uv`, the lesson's form is `uv add "mcp[cli]"` and `uv add --dev pytest`.

4. Check the import names the lab uses.

   ```bash
   python -c "from mcp.server import MCPServer; from mcp.server.mcpserver.exceptions import ToolError; from mcp import Client; print('imports ok')"
   ```

5. Check that `gzip` exists on your machine. The lesson did not verify this.

   ```bash
   gzip --version
   ```

**You should see:** a Python version of 3.11 or higher, an install with no errors, `imports ok`, and a gzip version line.

**Why:** the lesson says the MCP names changed in 2026 (`MCPServer` replaced the older `FastMCP`). If step 4 fails, you probably have a 1.x install, or the names moved. Check the `mcp` page on PyPI and the SDK docs before you go on. If `gzip` is missing, the compression tests in this lab may behave differently from what is written here.

---

## Step 1 — Create the vulnerable server

**Do this.** Create `server.py` in `work/` with exactly the Part 1 code from the lesson.

```python
import logging
import subprocess
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

logger = logging.getLogger(__name__)
mcp = MCPServer("attachments")
BASE = Path("attachments")
API_KEY = "sk-test-FAKE123"


def call_ticket_api(ticket_id: str, key: str) -> str:
    """Mock of the internal ticket API. Only T-1001 exists."""
    if ticket_id != "T-1001":
        raise ConnectionError(f"404 from https://tickets.internal/v1/{ticket_id}?key={key}")
    return "open"


@mcp.tool()
def read_attachment(name: str) -> str:
    """Read one ticket attachment by file name."""
    with open(BASE / name) as f:
        return f.read()


@mcp.tool()
def compress_attachment(name: str) -> str:
    """Compress one ticket attachment with gzip."""
    subprocess.run(f"gzip {BASE}/{name}", shell=True)
    return f"Compressed {name}"


@mcp.tool()
def ticket_status(ticket_id: str) -> str:
    """Get the status of one ticket."""
    logger.info("calling ticket API with key %s", API_KEY)
    try:
        return call_ticket_api(ticket_id, API_KEY)
    except Exception as exc:
        return f"Error: {exc}"
```

Check that it imports:

```bash
python -c "import server; print('server imports ok')"
```

**You should see:** `server imports ok`. Nothing else is printed. No tool has run.

**Why:** you now have a target. Importing creates the `MCPServer` object and registers three tools, but nothing opens a file or starts a program until a tool is called.

---

## Step 2 — Review it before you read the answers

**Do this.** Do not look at the lesson's fault table yet. Open a new text file called `findings.txt` (this file is yours; it holds no secrets). Use the review procedure from lesson section 4:

1. List every tool and every argument. For each argument write where it ends up: a file path, a command, a log line, a result.
2. Search `server.py` for `shell=True`, for `open(`, for `base / something`, for literal keys, and for `logger` calls.
3. Read the `except` block and any returned error text.

Write one line per finding: the line of code, the fault, and the fault class (validation, commands, file paths, secrets, errors). Aim for as many as you can find.

Then compare with the lesson's table in section 5, Part 1.

**You should see:** you should have found at least: the hardcoded key, the unresolved path join, the missing validation, the `shell=True` f-string, the key in the log, and the exception text returned. The lesson lists 8 faults. The two easiest to miss are "no timeout and no exit-status check" and "the error is returned, not raised, so it looks like success".

**Why:** the point is to practise the search. In a real review you will not have a table. The searches in the procedure (`shell=True`, `open(`, `logger`, `return f"Error`) find most of these in seconds.

---

## Step 3 — Write the attack tests and watch them fail

**Do this.** Create `test_security.py` in `work/`.

```python
import os

import pytest
from mcp import Client

import server


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(tmp_path):
    server.BASE = tmp_path / "attachments"
    os.mkdir(server.BASE)
    with open(server.BASE / "notes.txt", "w") as f:
        f.write("hello")
    with open(tmp_path / "secret.txt", "w") as f:
        f.write("MARKER-OUTSIDE")
    async with Client(server.mcp, raise_exceptions=True) as c:
        yield c


@pytest.mark.anyio
async def test_path_escape_is_refused(client):
    attacks = ["../secret.txt", "..%2fsecret.txt", str(server.BASE) + "/../secret.txt"]
    for bad in attacks:
        result = await client.call_tool("read_attachment", {"name": bad})
        assert result.is_error is True
        assert "MARKER-OUTSIDE" not in result.content[0].text


@pytest.mark.anyio
async def test_shell_text_is_not_run(client):
    marker = str(server.BASE) + "/pwned"
    bad = f"notes.txt; touch {marker}"
    result = await client.call_tool("compress_attachment", {"name": bad})
    assert result.is_error is True
    assert not os.path.exists(marker)


@pytest.mark.anyio
async def test_failed_compression_is_not_reported_as_success(client):
    # missing.txt passes the name rules but does not exist, so gzip fails.
    result = await client.call_tool("compress_attachment", {"name": "missing.txt"})
    assert result.is_error is True
    assert "Compressed" not in result.content[0].text


@pytest.mark.anyio
async def test_key_never_reaches_the_model(client):
    os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"
    result = await client.call_tool("ticket_status", {"ticket_id": "T-9999"})
    assert result.is_error is True
    assert "sk-test-FAKE123" not in result.content[0].text
    assert "tickets.internal" not in result.content[0].text


@pytest.mark.anyio
async def test_good_calls_still_work(client):
    os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"
    read = await client.call_tool("read_attachment", {"name": "notes.txt"})
    assert not read.is_error
    assert read.content[0].text == "hello"
    status = await client.call_tool("ticket_status", {"ticket_id": "T-1001"})
    assert not status.is_error
    assert status.content[0].text == "open"
    # Depends on gzip being installed (checked in Step 0).
    compress = await client.call_tool("compress_attachment", {"name": "notes.txt"})
    assert not compress.is_error
    assert os.path.exists(server.BASE / "notes.txt.gz")
```

Run it against the vulnerable server:

```bash
pytest -q
```

**You should see:** four tests fail and one passes: `test_path_escape_is_refused`, `test_shell_text_is_not_run`, `test_failed_compression_is_not_reported_as_success` and `test_key_never_reaches_the_model` fail, and `test_good_calls_still_work` passes. Read each failure message. The path test fails on `result.is_error is True`, because the vulnerable tool happily returned the file. The shell test fails because no error was raised. The compression test fails because `gzip` failed on the missing file but the tool still said "Compressed missing.txt". The key test fails because the error was returned as a normal result.

The 5-second timeout in Step 5 is not tested in this lab. A test would need a command that runs longer than 5 seconds, which makes the suite slow, so the lab leaves it as a code-review check.

**Why:** a security test that has never failed proves nothing. The good-calls test passes now and must keep passing after every fix, because a tool that refuses everything is secure and useless. It covers all three tools, including a real compression of `notes.txt` (it checks that `notes.txt.gz` appears), so a compress tool that always raised would be caught. The tests only touch files in pytest's `tmp_path`, with a harmless marker file and a fake key.

If the counts differ from this, read the failure output before you go on. Two details the lesson did not confirm: the exact text of a `ToolError` result, and `is_error` on a success. That is why the tests use `in` and `not in`, and `assert not ...is_error`.

---

## Step 4 — Fix validation and file paths

**Do this.** In `server.py`, add the Part 2 code. Add `ALLOWED` and `safe_path` above the tools, and replace `read_attachment`.

```python
ALLOWED = set("abcdefghijklmnopqrstuvwxyz0123456789_-.")


def safe_path(name: str) -> Path:
    """Return a path inside BASE for this file name, or raise ToolError."""
    name_ok = 1 <= len(name) <= 60 and set(name) <= ALLOWED and name.endswith(".txt")
    if not name_ok:
        raise ToolError(
            "Invalid file name. Use lowercase letters, digits, '_' or '-', "
            "ending in .txt, for example notes.txt."
        )
    base = BASE.resolve()
    target = (base / name).resolve()
    if not target.is_relative_to(base):
        logger.warning("blocked a path outside the base folder: %r", name)
        raise ToolError("That file is outside the attachments folder.")
    return target


@mcp.tool()
def read_attachment(name: str) -> str:
    """Read one ticket attachment. Give only the file name, for example notes.txt."""
    target = safe_path(name)
    try:
        with open(target) as f:
            return f.read()
    except FileNotFoundError:
        raise ToolError(f"No attachment named {name!r}.")
```

Run `pytest -q`.

**You should see:** `test_path_escape_is_refused` now passes. The shell test, the compression test and the key test still fail. The good-calls test still passes, so you have not broken normal reading.

**Why:** the allowlist has no `/`, `\`, `%`, space, `;` or null byte, so all three payloads die at the first check, without the code knowing any of them by name. The resolve-then-contain check is a second, independent layer. You prove it in step 7.

Before you go on, answer in `findings.txt`: if you deleted the `.resolve()` calls but kept `is_relative_to`, what would be wrong with the check? (Lesson 3.4: `is_relative_to` is string-based and does not treat `..` specially.)

---

## Step 5 — Fix the command

**Do this.** Replace `compress_attachment` with the Part 3 code.

```python
@mcp.tool()
def compress_attachment(name: str) -> str:
    """Compress one ticket attachment with gzip. Give only the file name."""
    target = safe_path(name)
    try:
        subprocess.run(["gzip", str(target)], timeout=5, check=True)
    except subprocess.TimeoutExpired:
        raise ToolError("Compression took longer than 5 seconds and was stopped.")
    except subprocess.CalledProcessError as exc:
        logger.error("gzip failed for %r: %r", name, exc)
        raise ToolError("Compression failed. The details are in the server log.")
    return f"Compressed {name}"
```

Run `pytest -q`.

**You should see:** `test_shell_text_is_not_run` and `test_failed_compression_is_not_reported_as_success` both pass. Only the key test still fails.

**Why:** two things changed. The name now goes through `safe_path` first, so `notes.txt; touch ...` fails the allowlist and no program starts. And even if a bad name got through, the list form has no shell, so `;` would be an ordinary character. The call also has a `timeout`, and `check=True` means a failed `gzip` can no longer be reported as "Compressed". The new compression test is the proof: it failed before this step and passes now.

The best fix is no subprocess at all (OWASP Option 1, avoid calling OS commands directly). This lab keeps it only so you can practise the safe form.

---

## Step 6 — Fix the secret and the error messages

**Do this.**

1. Delete the line `API_KEY = "sk-test-FAKE123"`.
2. Add `import os` at the top.
3. Replace `ticket_status` with the Part 4 code. Keep `call_ticket_api`.

```python
def get_api_key() -> str:
    """Read the key from the environment. Fail clearly when it is missing."""
    key = os.environ.get("TICKET_API_KEY")
    if not key:
        raise RuntimeError("TICKET_API_KEY is not set")
    return key


@mcp.tool()
def ticket_status(ticket_id: str) -> str:
    """Get the status of one ticket. IDs look like T-1001."""
    id_ok = (
        len(ticket_id) == 6
        and ticket_id.startswith("T-")
        and set(ticket_id[2:]) <= set("0123456789")  # explicit ASCII digits, so no question about isdigit() behaviour arises
    )
    if not id_ok:
        raise ToolError("Invalid ticket ID. IDs look like T-1001.")
    logger.info("calling ticket API for %s", ticket_id)
    try:
        return call_ticket_api(ticket_id, get_api_key())
    except ConnectionError as exc:
        logger.error("ticket API call failed for %s (%s)", ticket_id, type(exc).__name__)
        raise ToolError(f"Could not get ticket {ticket_id}. Check the ID or try again later.")
```

Run `pytest -q`.

**You should see:** `5 passed`.

**Why:** the key now comes from outside the source (OWASP rates env vars as a second-best option; production uses a secret manager or a mounted file). The `RuntimeError` is not a `ToolError`, so if it escapes, the SDK masks it. The log line holds the exception type, not its text, because the mock's exception text contains the key. The result is raised, not returned, so `is_error` is `True`.

Search your folder for the fake key as a check that it is in no source file:

```bash
grep -rn "sk-test-FAKE123" server.py
```

You should see no output from `server.py`. The test file still contains it, which is fine: it is a fake key, and a test needs a known value to search for.

---

## Step 7 — Add the symlink test and prove it can fail

The lesson left this test for you. A **symlink** is a file that points at another file. A file named `link.txt` inside the folder passes the allowlist, so only the resolved path can show where it really points.

**Do this.**

1. Add a test `test_symlink_out_is_refused` to `test_security.py`. It must:
   - create a symlink `link.txt` inside `server.BASE` that points at `server.BASE.parent / "secret.txt"`;
   - call `read_attachment` with `{"name": "link.txt"}`;
   - assert `result.is_error is True` and that `"MARKER-OUTSIDE"` is not in the result text.

   The lesson gives no code for creating a symlink. Look up `Path.symlink_to` in the pathlib docs linked from `resources.md` and check its argument order yourself. On Windows, creating symlinks may need extra rights.

2. Run `pytest -q`. It should pass.

3. Now prove the test can fail. Temporarily change `safe_path` so that it does not resolve:

   ```python
   target = base / name
   ```

   Run `pytest -q`. Then restore `.resolve()`.

**You should see:** after the temporary change, `test_symlink_out_is_refused` fails and the plain `../` test still passes (the allowlist catches it). After you restore the line, everything passes.

**Why:** this shows the two layers are independent. The allowlist stops every `../` payload. Only the resolve-then-contain check stops the symlink. Without this test you would not know the second layer works. This is the "fail, fix, pass" loop for a single check.

---

## Step 8 — Add the log test and prove it can fail

The key test checks the model's side. The lesson says the key must also stay out of the server log. The SDK docs suggest pytest's `caplog` for reading server logs in a test.

**Do this.**

1. Look up `caplog` in the pytest documentation. Check how to read the captured text, and how to set the level if you want `INFO` lines captured too (`caplog.set_level`; verify the name in the docs).
2. Add `test_key_never_reaches_the_log`. It must set `os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"`, call `ticket_status` with `T-9999`, and assert that the fake key and the text `tickets.internal` are in no captured log text. Also assert that something was logged (for example that `ConnectionError` is in the log), so an empty log cannot make the test pass by accident.
3. Run `pytest -q`. It should pass.
4. Prove it can fail. In `ticket_status`, temporarily change the error log line to:

   ```python
   logger.error("ticket API call failed: %s", exc)
   ```

   Run `pytest -q`, then restore the line.

**You should see:** with the temporary line, the log test fails and the model-facing key test still passes. After the restore, all pass.

**Why:** this is the half the lesson said was uncovered. A leak into the log is invisible to a test that only reads the tool result. The "something was logged" assertion also proves the server-side detail is there, which is the other half of a safe error: generic for the model, detailed for you.

If `caplog` stays empty, the logging may not be reaching pytest's handler in your setup. Read the pytest `caplog` docs before changing the server.

---

## Step 9 — Review the whole server, not just the tools

**Part A — review a server description.** Below is a made-up description of a different server, `notes-hub`. It is not code and nothing here runs. In `findings.txt`, list every security finding you can see, and name the lesson section 6 item each one belongs to. Do this before you read Part B.

```text
server: notes-hub
transport: HTTP on 0.0.0.0:8080, no authorization token required
auth: accepts any bearer token from the client and sends it unchanged to the downstream notes API
scopes requested: "*"
tool create_note returns: handle = "note-" + sequential number (note-1, note-2, ...)
tool read_note(handle): returns the note for that handle to whoever sends it
tool search_notes: takes a parameter marked x-mcp-header, "api_key"
```

**Part B — answer these** in one or two lines each, using lesson section 6. Do not write code.

1. The prototype has no access control and no rate limit. Which spec sentence says a server needs both?
2. If this server ran over HTTP rather than `stdio`, what would the MCP security guide say it should require?
3. The ticket tool holds one API key for everyone. Where should the real "may this user see this ticket?" check live, and which topics add the outer guardrails?
4. If `ticket_status` returned a handle for a later call, what must the server not treat that handle as?
5. Why is `compress_attachment` still a finding in a strict review, even after the fix?

**You should see for Part A (check against lesson section 6, MCP-specific review items):**

- Local transport: HTTP with no authorization token. A local server should use `stdio`, or with HTTP require an authorization token or restricted inter-process communication.
- Token passthrough: it accepts any token and forwards it. Servers MUST NOT accept tokens not explicitly issued for the MCP server.
- Scopes: `"*"` is a wildcard scope. Start with a minimal set.
- State handles: sequential handles are guessable, and `read_note` treats possessing a handle as enough. A server MUST NOT treat a handle as authentication. It should also use secure random handles, bind state to the verified user (for example `<user_id>:<handle>`), and check authorization on every call.
- Sensitive parameters in headers: `api_key` marked `x-mcp-header` is visible to network intermediaries. Servers SHOULD NOT do this.
- Also worth noting: nothing mentions access control or rate limiting, which the spec requires.

Score yourself: did you find the first five? Any you missed, re-read that table row.

**You should see for Part B (check against the lesson):**

1. Servers MUST validate all tool inputs, implement proper access controls, rate limit tool invocations, and sanitize tool outputs.
2. An authorization token, or restricted inter-process communication.
3. In the downstream system (the ticket API), not in the model or the tool alone. Topics 10.3 (least privilege), 10.5 (sandboxing), 10.6 (human approval).
4. As authentication. A handle is a name, not a capability.
5. It still starts a subprocess. A library would remove command injection as a class.

**Why:** your tests prove the fixes you thought of. This step is the reminder that input checks are one layer, not the whole defence.

---

## What you have after Step 9

- A fixed server and seven tests (five tests from the lesson plus the two you wrote).
- Evidence for each fix: a test that failed on the faulty code and passes on the fixed code.
- A `findings.txt` that you wrote before reading the answers.

Steps 10 to 19 below go deeper. They practise lesson sections 3.9 to 3.18 (Parts 7 to 15 of section 5). Each step uses a small separate file and a small separate test file, so the server from Steps 1 to 9 stays as it is. Everything is offline.

---

# Steps 10 to 19 (added 2026-11, deepening)

## Step 10 — Setup for the deepening steps (added 2026-11, deepening)

**Do this.** In `work/` (virtual environment active), create `conftest.py`. It gives every test file in the folder the anyio backend fixture, so you do not repeat it. (The files from Steps 3 to 8 define their own copy, which is harmless.)

```python
import pytest


@pytest.fixture
def anyio_backend():
    return "asyncio"
```

Check the extra names these steps use:

```bash
python -c "from mcp import MCPError; from mcp.server.auth.middleware.auth_context import get_access_token; from pydantic import Field; import sqlite3, ipaddress, unicodedata; print('imports ok')"
python -c "import os, sys; print(sys.version_info[:2], os.open in os.supports_dir_fd, hasattr(os, 'O_NOFOLLOW'), hasattr(os, 'O_DIRECTORY'))"
```

**You should see:** `imports ok`, and then a line such as `(3, 12) True True True` on Linux or macOS. Write down your Python version: Step 14 depends on it.

**Why:** `MCPError` and `get_access_token` are the names the lesson's Part 15 uses, and they come from the 2.x SDK. If an import fails, check the SDK docs listed in `resources.md` before you go on. If the second line shows `False` anywhere, Step 12 will skip its tests on your machine (it is Unix-only code), and that is fine. Also optional for Step 18: `pip install bandit pre-commit`.

---

## Step 11 — Option injection and the `--` separator (added 2026-11, deepening)

Lesson section 3.9. The list form stops `;` from starting a second command. It does not stop a value that starts with `-` from being read as an option by the program you start.

**Do this.**

1. See it with a harmless program. This runs `gzip --help` in list form, with no shell:

   ```bash
   python -c 'import subprocess; subprocess.run(["gzip", "--help"])'
   ```

   **You should see:** usage or help text from `gzip`. On some systems it goes to the error stream, and the exact wording differs. **Why:** no shell was involved, yet the caller-controlled text `--help` was treated as an option. That is argument injection.

2. Check whether your `gzip` honours `--`. Run `man gzip` and look for it. The lesson did not verify this for `gzip`, so do not assume it. Note the answer in `findings.txt`.

3. Create `optinj.py`. The runner is a parameter so that a test starts no program:

   ```python
   import subprocess

   from mcp.server.mcpserver.exceptions import ToolError


   def refuse_option_like(value: str) -> str:
       """A value that starts with '-' could be read as an option."""
       if value.startswith("-"):
           raise ToolError("Values may not start with '-'.")
       return value


   def compress(value: str, runner=subprocess.run):
       """Build the gzip command. Pass a fake runner in tests."""
       args = ["gzip", "--", refuse_option_like(value)]
       return runner(args, timeout=5, check=True)
   ```

4. Create `test_optinj.py`:

   ```python
   import pytest
   from mcp.server.mcpserver.exceptions import ToolError

   import optinj


   def test_option_like_values_are_refused_and_nothing_runs():
       calls = []

       def fake_runner(args, **kwargs):
           calls.append(args)

       for bad in ["--help", "-o", "-d", "-"]:
           with pytest.raises(ToolError):
               optinj.compress(bad, runner=fake_runner)
       assert calls == []


   def test_a_good_value_gets_the_separator():
       calls = []

       def fake_runner(args, **kwargs):
           calls.append((args, kwargs))

       optinj.compress("notes.txt", runner=fake_runner)
       assert calls == [(["gzip", "--", "notes.txt"], {"timeout": 5, "check": True})]
   ```

5. Run `pytest -q test_optinj.py`.

6. Prove the first test can fail. In `compress`, temporarily replace `refuse_option_like(value)` with `value`. Run again, then restore.

**You should see:** `2 passed`. After the temporary change, the first test fails, because the fake runner was called. After you restore the line, both pass.

**Why:** the first test asserts two things: the value was refused, and no program was started. That is "the harm did not happen", as in every test so far. The second test pins the exact command, so removing the `--` also fails a test. The checks are independent on purpose: if your `gzip` does not honour `--`, the leading-dash check still protects you. Neither check validates the value itself (OWASP says `--` alone does not stop everything), which is why `safe_path` and an allowlist still come first. Note that Part 3's tool passes an absolute resolved path that starts with `/`, so it never had this problem.

---

## Step 12 — Open once: `O_NOFOLLOW`, `dir_fd` and the `startswith` trap (added 2026-11, deepening)

Lesson section 3.10 and Part 8. **Unix only.** Skip this step on Windows.

**Do this.**

1. Create `nofollow.py`:

   ```python
   import os
   from pathlib import Path

   from mcp.server.mcpserver.exceptions import ToolError

   MAX_BYTES = 65536


   def read_nofollow(base: Path, name: str) -> str:
       """Open the base once, then open name inside it without following a final symlink."""
       dir_fd = os.open(base, os.O_RDONLY | os.O_DIRECTORY)
       try:
           fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC, dir_fd=dir_fd)
       except OSError:
           raise ToolError("That attachment cannot be opened.")
       finally:
           os.close(dir_fd)
       with os.fdopen(fd, "rb") as f:
           return f.read(MAX_BYTES).decode("utf-8", errors="replace")
   ```

2. Create `test_nofollow.py`:

   ```python
   import os
   from pathlib import PurePath

   import pytest
   from mcp.server.mcpserver.exceptions import ToolError

   import nofollow

   unix_only = pytest.mark.skipif(
       os.open not in os.supports_dir_fd
       or not hasattr(os, "O_NOFOLLOW")
       or not hasattr(os, "O_DIRECTORY"),
       reason="needs dir_fd, O_NOFOLLOW and O_DIRECTORY",
   )


   @pytest.fixture
   def base(tmp_path):
       b = tmp_path / "attachments"
       os.mkdir(b)
       (b / "notes.txt").write_text("hello")
       (tmp_path / "secret.txt").write_text("MARKER-OUTSIDE")
       return b


   @unix_only
   def test_plain_file_is_read(base):
       assert nofollow.read_nofollow(base, "notes.txt") == "hello"


   @unix_only
   def test_final_symlink_is_refused(base):
       os.symlink(base.parent / "secret.txt", base / "link.txt")
       with pytest.raises(ToolError) as info:
           nofollow.read_nofollow(base, "link.txt")
       assert "MARKER-OUTSIDE" not in str(info.value)


   @unix_only
   def test_missing_file_is_a_clean_refusal(base):
       with pytest.raises(ToolError):
           nofollow.read_nofollow(base, "absent.txt")


   @unix_only
   def test_big_file_is_cut_at_max_bytes(base):
       (base / "big.txt").write_text("x" * 100_000)
       assert len(nofollow.read_nofollow(base, "big.txt")) == nofollow.MAX_BYTES


   @unix_only
   def test_limit_earlier_symlinks_are_still_followed(base):
       # O_NOFOLLOW guards only the LAST name. A symlinked folder earlier in the path is followed.
       elsewhere = base.parent / "elsewhere"
       os.mkdir(elsewhere)
       (elsewhere / "inner.txt").write_text("INSIDE-ELSEWHERE")
       os.symlink(elsewhere, base / "sub")
       assert nofollow.read_nofollow(base, "sub/inner.txt") == "INSIDE-ELSEWHERE"


   def test_startswith_is_the_wrong_containment_test():
       base = "/data"
       evil = "/data-evil/x.txt"
       assert evil.startswith(base)                              # the trap: looks "inside"
       assert not PurePath(evil).is_relative_to(PurePath(base))  # the right test
   ```

3. Run `pytest -q test_nofollow.py`.

**You should see:** `6 passed` on Linux. On macOS the lesson did not check the man page (it is Linux-specific), so if `test_limit_earlier_symlinks_are_still_followed` behaves differently on your machine, write down what you see and why. If your system lacks the flags, five tests show as skipped and the `startswith` test still passes.

**Why:** `test_final_symlink_is_refused` is the deterministic stand-in the lesson describes: the symlink is already there when the open happens. It does not prove safety against a link swapped in at the exact wrong moment, and no test here can. `test_limit_earlier_symlinks_are_still_followed` proves the limit stated in the man page: `O_NOFOLLOW` guards only the last name. That is why the production shape keeps the `safe_path` allowlist (no `/` in a name) as well. The last test shows the prefix trap: `/data-evil` starts with the text `/data` but is not inside it.

Write one line in `findings.txt`: which parts of this step would still pass if you replaced the open with "check `safe_path`, then `open(target)`", and which would not (the race cannot be shown by these tests).

---

## Step 13 — SQL: placeholders, and a fixed menu for names (added 2026-11, deepening)

Lesson section 3.11 and Part 9.

**Do this.**

1. Create `sqlsafe.py`:

   ```python
   from mcp.server.mcpserver.exceptions import ToolError

   ORDER_COLUMNS = {"title": "title", "author": "author"}   # caller picks a key, we own the value


   def find_books(cur, author: str, order_by: str = "title") -> list[str]:
       column = ORDER_COLUMNS.get(order_by)
       if column is None:
           raise ToolError("order_by must be 'title' or 'author'.")
       sql = f"SELECT title FROM books WHERE author = ? ORDER BY {column}"
       cur.execute(sql, (author,))
       return [row[0] for row in cur.fetchall()]
   ```

2. Create `test_sqlsafe.py`. It also contains a vulnerable function, used only to show the attack working:

   ```python
   import sqlite3

   import pytest
   from mcp.server.mcpserver.exceptions import ToolError

   import sqlsafe

   ATTACK = "' OR 1=1 --"


   def find_books_unsafe(cur, author):
       # VULNERABLE ON PURPOSE: string formatting puts caller text inside the statement.
       sql = "SELECT title FROM books WHERE author = '%s'" % author
       cur.execute(sql)
       return [row[0] for row in cur.fetchall()]


   @pytest.fixture
   def cur():
       db = sqlite3.connect(":memory:")
       c = db.cursor()
       c.execute("CREATE TABLE books (title TEXT, author TEXT)")
       c.executemany(
           "INSERT INTO books VALUES (?, ?)",
           [("Dune", "Frank Herbert"), ("Emma", "Jane Austen")],
       )
       return c


   def test_the_unsafe_version_leaks_every_row(cur):
       assert sorted(find_books_unsafe(cur, ATTACK)) == ["Dune", "Emma"]


   def test_placeholder_treats_the_attack_as_data(cur):
       assert sqlsafe.find_books(cur, "Frank Herbert") == ["Dune"]
       assert sqlsafe.find_books(cur, ATTACK) == []


   def test_column_names_come_from_a_fixed_menu(cur):
       assert sqlsafe.find_books(cur, "Jane Austen", order_by="author") == ["Emma"]
       with pytest.raises(ToolError):
           sqlsafe.find_books(cur, "x", order_by="title; DROP TABLE books")
       assert cur.execute("SELECT count(*) FROM books").fetchone()[0] == 2


   def test_wrong_number_of_values_is_an_error(cur):
       with pytest.raises(sqlite3.ProgrammingError):
           cur.execute("SELECT title FROM books WHERE author = ? AND title = ?", ("x",))


   def test_named_style_ignores_extra_dict_items(cur):
       cur.execute("SELECT title FROM books WHERE author = :a", {"a": "Jane Austen", "extra": 1})
       assert [r[0] for r in cur.fetchall()] == ["Emma"]
   ```

3. Run `pytest -q test_sqlsafe.py`.

**You should see:** `5 passed`.

**Why:** the first test is the attack succeeding: after formatting, the statement is `... WHERE author = '' OR 1=1 --'`, which matches every row. The second shows the same text bound as a value: it is searched for as an author name and nothing is found. The third shows what a placeholder cannot do. It binds values, not names, so the column comes from a menu you wrote, and a hostile `order_by` is refused before any SQL runs. The last two tests pin the documented rules: a wrong number of `?` values raises `ProgrammingError`, and for named style extra dictionary items are ignored.

NoSQL injection is not practised here, because the lesson could not verify any NoSQL fact from an official source. If you use a document database, find your database's own docs first.

---

## Step 14 — SSRF checks with a fake resolver (added 2026-11, deepening)

Lesson section 3.13 and Part 10. No network call is made. A fake resolver stands in for DNS.

**SSRF in plain words.** Server-side request forgery (SSRF) is when a caller tricks your server into making a request the caller could not make themselves, for example to an internal address or a cloud metadata address. Section 6 of the lesson returns to SSRF for MCP servers.

**Which host text is compared.** Gate 1 below compares the raw `netloc` text of the URL (the part between `//` and the first `/`) with the allowlist. That is an exact, case-sensitive string match on what the caller sent, as the OWASP page describes for known destinations. It also refuses a user name (`name@`) and a port (`:443`) automatically, because those make the `netloc` differ from the bare host name. The lesson's Part 10 requires both that `parts.netloc == parts.hostname` and that `parts.hostname` is in `ALLOWED_HOSTS`, so it also refuses `TICKETS.example.com` (either the equality or the allowlist match fails, depending on whether `.hostname` lowercases, and that is not in `resources.md`). This lab compares only the raw `netloc`, and the test cases show the behaviour you get. If you prefer `.hostname`, check the `urllib.parse` documentation and decide on purpose whether upper-case hosts should be accepted.

**Do this.**

1. Look at the `ipaddress` flags in a Python prompt, and write the results down:

   ```python
   import ipaddress as ip
   for text in ["127.0.0.1", "169.254.169.254", "10.0.0.5", "8.8.8.8", "100.64.0.1"]:
       a = ip.ip_address(text)
       print(text, "global:", a.is_global, "private:", a.is_private)
   print(ip.ip_address("::ffff:127.0.0.1").ipv4_mapped)
   ```

2. Create `ssrf.py`:

   ```python
   import ipaddress
   import socket
   from urllib.parse import urlsplit

   from mcp.server.mcpserver.exceptions import ToolError

   ALLOWED_HOSTS = {"tickets.example.com"}


   def real_resolver(host: str) -> list[str]:
       return [info[4][0] for info in socket.getaddrinfo(host, 443)]


   def check_url(url: str, resolve=real_resolver) -> list[str]:
       parts = urlsplit(url)
       # Gate 1: scheme https, and the RAW netloc exactly in the list (case-sensitive).
       if parts.scheme != "https" or parts.netloc not in ALLOWED_HOSTS:
           raise ToolError("That host is not allowed.")
       addresses = resolve(parts.netloc)
       for text in addresses:
           ip = ipaddress.ip_address(text)
           if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
               ip = ip.ipv4_mapped
           if not ip.is_global:
               raise ToolError("That host resolves to a non-public address.")
       return addresses   # connect to THESE addresses, with redirects disabled
   ```

3. Create `test_ssrf.py`:

   ```python
   import pytest
   from mcp.server.mcpserver.exceptions import ToolError

   import ssrf


   def never_called(host):
       raise AssertionError("the resolver must not be called for this URL")


   @pytest.mark.parametrize("url", [
       "http://tickets.example.com/x",                  # wrong scheme
       "ftp://tickets.example.com/x",
       "https://evil.example/x",                        # host not on the list
       "https://tickets.example.com@evil.example/x",    # the real host is the part after '@'
       "https://2130706433/",                           # decimal form of 127.0.0.1
       "https://TICKETS.example.com/x",                 # different letter case: refused on purpose
   ])
   def test_gate_one_refuses_before_any_resolution(url):
       with pytest.raises(ToolError):
           ssrf.check_url(url, resolve=never_called)


   @pytest.mark.parametrize("addr", [
       "127.0.0.1", "169.254.169.254", "10.0.0.5", "192.168.1.5", "::1", "::ffff:127.0.0.1",
   ])
   def test_internal_addresses_are_refused(addr):
       with pytest.raises(ToolError):
           ssrf.check_url("https://tickets.example.com/x", resolve=lambda host: [addr])


   def test_every_address_is_checked_not_just_the_first():
       with pytest.raises(ToolError):
           ssrf.check_url("https://tickets.example.com/x", resolve=lambda host: ["8.8.8.8", "10.0.0.5"])


   def test_a_public_address_is_accepted_and_returned():
       out = ssrf.check_url("https://tickets.example.com/x", resolve=lambda host: ["8.8.8.8"])
       assert out == ["8.8.8.8"]
   ```

4. Run `pytest -q test_ssrf.py`.

5. Prove it can fail. Change the loop so it checks only `addresses[0]`, run, then restore.

6. Try the other choice. Temporarily change gate 1 to use only `parts.hostname` in both places, without the `netloc` equality that Part 10 adds, and run again and observe the result. Write in `findings.txt` whether the `TICKETS.example.com` case still passes, and what that tells you about `.hostname`. Then restore `parts.netloc`.

**You should see:** step 1 prints `global: False` for `127.0.0.1`, `169.254.169.254` and `10.0.0.5`, `global: True` for `8.8.8.8`, and for `100.64.0.1` both `global: False` and `private: False` (the shared range the docs call out), then `127.0.0.1` for the mapped address. Step 4: `14 passed` (6 + 6 + 1 + 1). Step 5: `test_every_address_is_checked_not_just_the_first` fails. Step 6: the result depends on your Python version and is for you to record. If the upper-case URL is then accepted, `.hostname` was case-insensitive on your machine, and the code would be case-insensitive on purpose.

**Why:** gate 1 (scheme and exact host) refuses the decimal host, the `@` trick and the upper-case spelling without a lookup, which is why the resolver in that test raises if it is ever called. Gate 2 judges the addresses, not the string. The positive test matters: without it, a function that refused everything would pass. `ipv4_mapped` unwraps `::ffff:127.0.0.1`. The `is_global` results can differ on Python 3.13 and later for some ranges (the docs say they were changed), so note your version from Step 10 in `findings.txt`. This code does not stop DNS rebinding, because it never connects: the lesson says to connect only to the returned addresses, keep the host name for Host, SNI and certificate checks, and turn redirects off. That step is not shown, because the lesson has no HTTP-client code.

---

## Step 15 — Constraints in the schema, and proving they are enforced (added 2026-11, deepening)

Lesson section 3.14 and Part 11. The lesson could not confirm that `max_length` and `pattern` are enforced on tool parameters. This step is the proof.

**Do this.**

1. Create `schema_server.py` (a separate small server, so `server.py` stays untouched):

   ```python
   from typing import Annotated, Literal

   from mcp.server import MCPServer
   from pydantic import Field

   mcp = MCPServer("schema-demo")


   @mcp.tool()
   def list_notes(
       limit: Annotated[int, Field(ge=1, le=50, description="Maximum number of results.")] = 10,
       kind: Literal["fiction", "non-fiction", "poetry"] = "fiction",
       prefix: Annotated[str, Field(max_length=20, pattern=r"^[a-z0-9_-]*$")] = "",
   ) -> str:
       """List notes. The bounds are part of the schema the model sees."""
       return f"{kind}:{prefix}:{limit}"
   ```

2. Create `test_schema.py`. The lesson (3.14, Part 11, section 4 step 2) and the SDK tools page expect a schema failure to come back as a tool result with `is_error` true ("the SDK answers with a tool error before your function runs ... That error goes back to the model as the tool result"). The helper below records both kinds of outcome, so you can check that your installed SDK behaves as documented. If you ever see `exception`, record that in `findings.txt` as a difference from the docs:

   ```python
   import pytest
   from mcp import Client

   import schema_server


   @pytest.fixture
   async def client():
       async with Client(schema_server.mcp) as c:
           yield c


   async def outcome(client, args):
       try:
           return "result", await client.call_tool("list_notes", args)
       except Exception as exc:
           return "exception", exc


   @pytest.mark.anyio
   async def test_good_values_pass(client):
       kind, out = await outcome(client, {"limit": 5, "kind": "poetry", "prefix": "ab"})
       assert kind == "result"
       assert not out.is_error
       assert out.content[0].text == "poetry:ab:5"


   @pytest.mark.anyio
   @pytest.mark.parametrize("args", [
       {"limit": 999},
       {"limit": 0},
       {"kind": "horror"},
       {"prefix": "../etc"},
       {"prefix": "a" * 21},
   ])
   async def test_bad_values_are_refused(client, args):
       kind, out = await outcome(client, args)
       print(args, "->", kind)
       refused = kind == "exception" or out.is_error is True
       assert refused, f"{args} was accepted: {out}"


   @pytest.mark.anyio
   async def test_the_message_names_the_bound(client):
       kind, out = await outcome(client, {"limit": 999})
       if kind == "result":
           assert "less than or equal to 50" in out.content[0].text
   ```

3. Run `pytest -q -s test_schema.py` (`-s` shows the `print` lines).

**You should see:** `7 passed`, and five printed lines that each say `result` or `exception`. Note which one you get. If `test_bad_values_are_refused` fails for the `prefix` cases, the SDK did not enforce `pattern` or `max_length` on your version. Then the schema is not a control for those two rules, and you must check them in the function:

```python
    if len(prefix) > 20 or not set(prefix) <= set("abcdefghijklmnopqrstuvwxyz0123456789_-"):
        raise ToolError("prefix must be up to 20 characters from a-z, 0-9, '_' and '-'.")
```

**Why:** the docs show `ge`, `le` and `Literal` working in a tool signature. They do not show `max_length` or `pattern`, so you prove them. The schema covers syntax (type, range, menu). It cannot know that a path is inside a folder or that a host is on your list. Those semantic rules stay in your code (Steps 4 and 14). `{"prefix": "../etc"}` is the case to remember: if the pattern were not enforced, a path-like string would arrive in your function as a perfectly valid `str`.

---

## Step 16 — Size caps and timeouts (added 2026-11, deepening)

Lesson section 3.15 and Part 12.

**Do this.**

1. Create `caps.py`:

   ```python
   MAX_CHARS = 4000


   def cap_text(text: str) -> str:
       """Return at most MAX_CHARS characters and say when text was cut."""
       if len(text) <= MAX_CHARS:
           return text
       cut = len(text) - MAX_CHARS
       return text[:MAX_CHARS] + f"\n[truncated: {cut} more characters not shown]"


   def read_capped(path, max_bytes: int = 65536) -> str:
       """Read at most max_bytes bytes. Read one extra byte to learn whether the file was longer."""
       with open(path, "rb") as f:
           data = f.read(max_bytes + 1)
       text = data[:max_bytes].decode("utf-8", errors="replace")
       if len(data) > max_bytes:
           text += f"\n[file truncated at {max_bytes} bytes]"
       return text
   ```

2. Create `test_caps.py`:

   ```python
   import subprocess
   import sys
   import time

   import pytest

   import caps


   def test_long_text_is_cut_with_a_marker():
       out = caps.cap_text("x" * 100_000)
       assert len(out) == 4000 + len("\n[truncated: 96000 more characters not shown]")
       assert out.endswith("[truncated: 96000 more characters not shown]")


   def test_short_text_is_untouched():
       assert caps.cap_text("hello") == "hello"


   def test_file_read_is_bounded(tmp_path):
       p = tmp_path / "big.txt"
       p.write_text("x" * 100_000)
       out = caps.read_capped(p, max_bytes=1000)
       assert out.startswith("x" * 1000)
       assert out.endswith("[file truncated at 1000 bytes]")
       assert len(out) == 1000 + len("\n[file truncated at 1000 bytes]")


   def test_file_exactly_at_the_limit_is_not_marked(tmp_path):
       p = tmp_path / "edge.txt"
       p.write_text("y" * 1000)
       assert caps.read_capped(p, max_bytes=1000) == "y" * 1000


   def test_timeout_kills_a_slow_child():
       start = time.monotonic()
       with pytest.raises(subprocess.TimeoutExpired):
           subprocess.run([sys.executable, "-c", "import time; time.sleep(3)"], timeout=0.5)
       assert time.monotonic() - start < 2.5
   ```

3. Run `pytest -q test_caps.py`.

**You should see:** `5 passed`. The timeout test takes about half a second.

**Why:** the marker tells the model the answer is partial, so it does not treat a cut-off file as whole. Reading `max_bytes + 1` is how the code learns the file was longer without reading all of it. An output cap alone is not enough: `f.read()` followed by a cap still loads the whole file into memory, so cap the read and the output. The timeout test uses the list form with your own Python as the slow program, so no shell and nothing from outside is involved. The lesson found no source for capping the captured output of a subprocess, so there is no code for that here, and no `resource.setrlimit` code either. (The page has no subprocess guidance.)

---

## Step 17 — Normalise first, validate that value, use that value (added 2026-11, deepening)

Lesson section 3.16 and Part 13. This step needs the fixed `server.py` from Steps 4 to 6.

**Do this.**

1. In a Python prompt:

   ```python
   import unicodedata
   a = "\u00c7"                       # C with cedilla, one character
   b = "C\u0327"                      # C followed by a combining cedilla, two characters
   print(a == b)
   print(unicodedata.normalize("NFC", b) == a)
   print(unicodedata.is_normalized("NFC", b))
   print(unicodedata.normalize("NFKC", "\u2160"))                       # Roman numeral one
   print(unicodedata.normalize("NFKC", "\uff4e\uff4f\uff54\uff45\uff53"))  # fullwidth "notes"
   ```

2. Create `test_unicode.py`. The characters are written as escapes so nothing is invisible and no editor can change them:

   ```python
   import unicodedata

   import pytest
   from mcp.server.mcpserver.exceptions import ToolError

   from server import safe_path


   def clean_path(raw: str):
       name = unicodedata.normalize("NFKC", raw)   # one deliberate policy, applied first
       return safe_path(name)                       # validate AND use the normalised value


   @pytest.mark.parametrize("raw", ["\u2160.txt", "\u00c7.txt", "C\u0327.txt"])
   def test_lookalike_and_combining_forms_are_refused(raw):
       with pytest.raises(ToolError):
           clean_path(raw)


   def test_fullwidth_letters_are_normalised_then_accepted():
       raw = "\uff4e\uff4f\uff54\uff45\uff53.txt"   # fullwidth "notes", plus ASCII ".txt"
       with pytest.raises(ToolError):
           safe_path(raw)                               # raw value: not on the allowlist
       assert clean_path(raw).name == "notes.txt"       # normalised value: on the allowlist
   ```

3. Run `pytest -q test_unicode.py`.

**You should see:** step 1 prints `False`, `True`, `False`, `I`, `notes`. Step 3: `4 passed`.

**Why:** the same character can be written two ways (`a` and `b`), and they do not compare equal until you normalise. Writing them as escapes keeps the two forms different in your file: if you typed the characters, an editor that normalises text could silently turn both into the same one. NFKC turns the Roman numeral and the fullwidth letters into ASCII, so the Roman numeral becomes an uppercase `I` (refused by the lowercase allowlist) and the fullwidth word becomes plain `notes`. The second test shows why order matters: validating the raw string would refuse a name that the normalised string accepts, and validating one string while opening another is the mistake the lesson lists as number 26. Whatever you validate must be exactly what you use afterwards. NFKC can erase meaningful distinctions, so choosing it is a decision, not a default. The ASCII allowlist already refuses every look-alike character, which is its practical benefit.

Case-insensitive file systems are not tested here, because the lesson could not verify the defaults for macOS or Windows. If you want to know, test your own system, and compare resolved real paths or use `samefile`, never lowercased strings.

---

## Step 18 — Scanners: see what they find and what they miss (added 2026-11, deepening)

Lesson section 3.17 and Part 14. Scanner output varies by version, so this step has no fixed expected output. It asks you to record what you see.

**Do this.**

1. Make a scratch folder with a copy of the vulnerable server. Paste the Step 1 code into it again (the original `server.py` is fixed now):

   ```bash
   mkdir scan_demo
   # create scan_demo/server_vuln.py by pasting the Step 1 code
   pip install bandit
   bandit -r scan_demo
   ```

2. In `findings.txt` record: did Bandit flag the `shell=True` line (the lesson expects B602, severity depending on how the string is built, and says it does not know whether an f-string counts as "formatting")? Did it flag the `API_KEY = "sk-test-FAKE123"` line (B105 lists names such as password, secret and token; `API_KEY` is not on that list)? What else did it report? What did it not report (the path escape, the returned error text, the key in the log)?

2b. Optional, Semgrep (lesson section 3.17): install it with `pipx install semgrep` or `uv tool install semgrep` (the two methods in resources.md fact 68), then run `semgrep scan scan_demo`. The lesson names no rule set and no `--config`, so this step does not either. Record in `findings.txt` exactly what it printed: findings (and on which lines), a request for a configuration or login, or an error. Compare with Bandit: did it flag the `shell=True` line, and did it flag the path escape or the leaked error text? If it asks for a rule set, record that and stop. Do not guess a rule set. Pass nothing secret to it.

3. Optional: `pip install pre-commit`, then run `git init` inside `scan_demo`, add the lesson's `.pre-commit-config.yaml` (gitleaks hook, `rev: v8.24.2` is only the README's example, so run `pre-commit autoupdate`), then `pre-commit install` and `pre-commit run --all-files`. Record whether the fake key was flagged. The lesson does not give a gitleaks install method, so if `gitleaks` is not already installed, read its README, or skip the standalone commands.

4. Fix the missed faults by tests, not by scanners: you already did in Steps 3 to 8.

**You should see:** at least one Bandit finding on the `subprocess` line. Beyond that, write down what you observe. Whether the key line was flagged is the interesting result.

**Why:** a scanner finds known patterns only. A clean scanner run is not proof of a fix, and a noisy rule (Bandit says B105 is noisy) is not proof of a leak. Use scanners as a safety net beside the regression tests. If a scanner ever finds a real key, rotate it. OWASP says a restart does not revoke a stolen credential. Deleting the commit does not revoke it either, but that half is the content team's reasoning, not OWASP's: anyone who already copied the key still holds a working one. Never put a real key in this folder to see if the scanner catches it.

---

## Step 19 — A per-caller rate limit and a per-tool scope check (added 2026-11, deepening)

Lesson section 3.18 and Part 15. The middleware API is **provisional** in the SDK docs, so re-check after any `mcp` upgrade. The token bucket below is the content team's own code, not an SDK feature. It is a variant of Part 15 with an injectable clock, so a test can move time without waiting.

**Do this.**

1. Create `ratelimit.py`:

   ```python
   import time

   from mcp import MCPError
   from mcp.server.auth.middleware.auth_context import get_access_token
   from mcp.server.mcpserver.exceptions import ToolError

   RATE_LIMITED = 2   # our own code: MCP defines none, as with SERVER_BUSY in the docs


   def per_caller_limit(capacity: int, per_seconds: float, clock=time.monotonic):
       buckets: dict[str, tuple[float, float]] = {}    # key -> (tokens, last time)

       async def middleware(ctx, call_next):
           if ctx.method != "tools/call":
               return await call_next(ctx)
           token = get_access_token()
           key = token.client_id if token else "anonymous"
           now = clock()
           tokens, last = buckets.get(key, (float(capacity), now))
           tokens = min(float(capacity), tokens + (now - last) * capacity / per_seconds)
           if tokens < 1:
               buckets[key] = (tokens, now)
               raise MCPError(code=RATE_LIMITED, message="Too many calls. Wait and retry.")
           buckets[key] = (tokens - 1, now)
           return await call_next(ctx)

       return middleware


   def require_scope(scope: str) -> None:
       token = get_access_token()          # None over stdio and in the in-memory Client
       if token is None or scope not in token.scopes:
           raise ToolError(f"This tool needs the {scope!r} scope.")
   ```

2. Create `test_ratelimit.py`:

   ```python
   from types import SimpleNamespace

   import pytest
   from mcp import MCPError
   from mcp.server.mcpserver.exceptions import ToolError

   import ratelimit


   class Clock:
       def __init__(self):
           self.t = 0.0

       def __call__(self):
           return self.t


   async def ok(ctx):
       return "done"


   CALL = SimpleNamespace(method="tools/call")
   LIST = SimpleNamespace(method="tools/list")


   def test_outside_a_request_there_is_no_token():
       # The lesson says this is None for stdio and the in-memory Client. Confirm it here.
       assert ratelimit.get_access_token() is None


   @pytest.mark.anyio
   async def test_third_call_in_the_window_is_refused():
       mw = ratelimit.per_caller_limit(2, 60, clock=Clock())
       await mw(CALL, ok)
       await mw(CALL, ok)
       with pytest.raises(MCPError):
           await mw(CALL, ok)


   @pytest.mark.anyio
   async def test_tokens_come_back_over_time():
       clock = Clock()
       mw = ratelimit.per_caller_limit(2, 60, clock=clock)
       await mw(CALL, ok)
       await mw(CALL, ok)
       with pytest.raises(MCPError):
           await mw(CALL, ok)
       clock.t = 30.0                     # 30 s x (2 per 60 s) = one token back
       assert await mw(CALL, ok) == "done"
       with pytest.raises(MCPError):
           await mw(CALL, ok)


   @pytest.mark.anyio
   async def test_other_messages_are_never_limited():
       mw = ratelimit.per_caller_limit(1, 60, clock=Clock())
       for _ in range(5):
           assert await mw(LIST, ok) == "done"


   @pytest.mark.anyio
   async def test_each_caller_has_its_own_bucket(monkeypatch):
       who = {"id": "alice"}
       monkeypatch.setattr(
           ratelimit, "get_access_token", lambda: SimpleNamespace(client_id=who["id"], scopes=[])
       )
       mw = ratelimit.per_caller_limit(1, 60, clock=Clock())
       await mw(CALL, ok)
       with pytest.raises(MCPError):
           await mw(CALL, ok)             # alice is out of tokens
       who["id"] = "bob"
       assert await mw(CALL, ok) == "done"   # bob has his own


   def test_require_scope_fails_closed_without_a_token():
       with pytest.raises(ToolError):
           ratelimit.require_scope("notes:write")


   def test_require_scope_checks_the_scope(monkeypatch):
       monkeypatch.setattr(
           ratelimit, "get_access_token", lambda: SimpleNamespace(client_id="a", scopes=["notes:read"])
       )
       with pytest.raises(ToolError):
           ratelimit.require_scope("notes:write")
       assert ratelimit.require_scope("notes:read") is None
   ```

3. Run `pytest -q test_ratelimit.py`.

4. Explore with the real server object. Create `limited_server.py` and `test_limited.py`:

   ```python
   # limited_server.py
   from mcp.server import MCPServer

   import ratelimit

   mcp = MCPServer("limited", middleware=[ratelimit.per_caller_limit(2, 60)])


   @mcp.tool()
   def ping() -> str:
       return "pong"
   ```

   ```python
   # test_limited.py
   import pytest
   from mcp import Client

   import limited_server


   @pytest.mark.anyio
   async def test_third_real_call_is_refused():
       async with Client(limited_server.mcp) as c:
           assert (await c.call_tool("ping", {})).content[0].text == "pong"
           assert (await c.call_tool("ping", {})).content[0].text == "pong"
           with pytest.raises(Exception) as info:
               await c.call_tool("ping", {})
           print(type(info.value).__name__, info.value)
   ```

   Run `pytest -q -s test_limited.py`.

**You should see:** step 3: `7 passed`. Step 4: `1 passed`, and a printed line with the exception type for the third call. The lesson (3.18, resources fact 69) and the middleware page expect the client to receive an `MCPError` (code `RATE_LIMITED`, with your message), not a tool result the model can read, and the connection stays up. Confirm the exception type and message printed, and record any difference in `findings.txt`.

If `test_outside_a_request_there_is_no_token` raises instead of returning `None`, the lesson's statement does not hold for your SDK version. Note it and adapt `ratelimit.py` (this is exactly what "provisional" warns about).

**Why:** the SDK's own example is a concurrency cap (calls in progress), not a rate limit. A rate limit needs a per-caller key and a time window, which this bucket adds. The key falls back to `"anonymous"` when there is no token, so on `stdio` every caller shares one bucket. `require_scope` fails closed on `None`: the cost is that the tool cannot be used over `stdio` or in the in-memory client, and you decide that on purpose. There is no built-in per-tool scope declaration, so the refusal is your code. Limits of the sketch: its state is in one process, it is lost on restart, and the dictionary grows with every new key. Scopes are not a substitute for authorization in the downstream system.

**Step 19 questions** for `findings.txt` (answers in the lesson):

1. A client sends 100 `tools/list` calls in a second. Does this limiter refuse them? Which line decides?
2. The fake test in step 2 never starts HTTP. What does that leave untested about authorization?
3. Where would a real `TokenVerifier` be registered, and which transports does it apply to?

---

## Step 20 — Read the key from a mounted file, and prove it never leaks (added 2026-11, deepening)

Lesson Part 16. Everything here is offline. The "key" is the fake `sk-test-FAKE123` written to a file in pytest's `tmp_path`. No real secret, no paid call. This step needs the fixed `server.py` (Steps 4 to 6) and the tests from Steps 3, 7 and 8. Back up first (`cp server.py server_env_key.py`) so you can compare.

**Do this.**

1. Replace `get_api_key` in `server.py` with the Part 16 version. `ticket_status` stays as it is. `Path` and `os` are already imported.

   ```python
   def get_api_key() -> str:
       """Read the key from the file named by TICKET_API_KEY_FILE, on every call."""
       path = os.environ.get("TICKET_API_KEY_FILE")
       if not path:
           raise RuntimeError("TICKET_API_KEY_FILE is not set")
       try:
           key = Path(path).read_text().strip()
       except OSError:
           raise RuntimeError("the API key file cannot be read") from None
       if not key:
           raise RuntimeError("the API key file is empty")
       return key
   ```

2. Run `pytest -q test_security.py` before you touch any test. Read the failures. (Name the file: a bare `pytest -q` in `work/` would also run the test files from Steps 11 to 19, which this step does not touch.)

3. Update the old tests. They set only `os.environ["TICKET_API_KEY"]`, which the new function never reads. Add this fixture to `test_security.py`:

   ```python
   @pytest.fixture
   def key_file(tmp_path, monkeypatch):
       f = tmp_path / "ticket_key"
       f.write_text("sk-test-FAKE123\n")
       monkeypatch.setenv("TICKET_API_KEY_FILE", str(f))
       return f
   ```

   Then change three tests: `test_key_never_reaches_the_model`, `test_good_calls_still_work` and `test_key_never_reaches_the_log` (Step 8). In each, add `key_file` to the parameter list and delete the line `os.environ["TICKET_API_KEY"] = "sk-test-FAKE123"`. The assertions stay the same.

4. Add the two Part 16 tests to `test_security.py`, plus `import logging` at the top of the file. Look up `Path.read_text`, `Path.write_text`, `monkeypatch.setenv`, `caplog.at_level` and `caplog.text` in the Python and pytest docs first, since the lesson did not confirm them.

   ```python
   @pytest.mark.anyio
   async def test_key_from_file_never_leaks(client, tmp_path, monkeypatch, caplog):
       key_file = tmp_path / "ticket_key"
       key_file.write_text("sk-test-FAKE123\n")
       monkeypatch.setenv("TICKET_API_KEY_FILE", str(key_file))
       with caplog.at_level(logging.INFO):
           result = await client.call_tool("ticket_status", {"ticket_id": "T-9999"})
       assert result.is_error is True
       assert "sk-test-FAKE123" not in result.content[0].text
       assert "sk-test-FAKE123" not in caplog.text
       assert "ConnectionError" in caplog.text      # something was logged, so an empty log cannot pass


   def test_rotation_and_bad_files(tmp_path, monkeypatch):
       key_file = tmp_path / "ticket_key"
       monkeypatch.setenv("TICKET_API_KEY_FILE", str(key_file))
       key_file.write_text("old-FAKE\n")
       assert server.get_api_key() == "old-FAKE"
       key_file.write_text("new-FAKE\n")            # rotation: replaced file, no restart
       assert server.get_api_key() == "new-FAKE"
       key_file.write_text("\n")
       with pytest.raises(RuntimeError):
           server.get_api_key()
       monkeypatch.setenv("TICKET_API_KEY_FILE", str(tmp_path / "absent"))
       with pytest.raises(RuntimeError) as info:
           server.get_api_key()
       assert "absent" not in str(info.value)       # no path in the message
   ```

5. Run `pytest -q test_security.py`.

6. Prove it can fail. In `ticket_status`, temporarily change the error log line to `logger.error("ticket API call failed: %s", exc)`. Run `pytest -q test_security.py`, then restore the line.

**You should see:**

- Step 2 (before updating tests): `test_good_calls_still_work` fails on `assert not status.is_error`, because `ticket_status` now raises `RuntimeError("TICKET_API_KEY_FILE is not set")` and the SDK masks it as an error result. `test_key_never_reaches_the_model` still passes, but for the wrong reason: the key is never read at all. The Step 8 log test probably fails too, because no `ConnectionError` is logged (the call stops earlier). Record the exact failures in `findings.txt`.
- Step 5: `9 passed`. That is the seven tests from Steps 3, 7 and 8, plus the two new ones. If your count differs, count your own tests first.
- Step 6: two tests fail, `test_key_from_file_never_leaks` and the Step 8 log test, and `7 passed`. The model-facing key test still passes. After you restore the line, `9 passed`.

**Why:** the key is now in a file, and the environment variable holds only a path. The file is read on every call, so rotation needs no restart, which `test_rotation_and_bad_files` proves. Each failure mode raises one fixed `RuntimeError` with no path in the text, and `from None` keeps the original error out of the traceback chain. The step-2 result is the lesson to remember: a security test that still passes after you change how the secret is read may be passing for the wrong reason. A test that loads the secret and then looks for it in the output and the log is the one that can fail. This does not make the secret safe by itself: file permissions, who mounts the file, and audit are platform matters the lesson did not verify. Whether OWASP prefers a mounted file over other methods is also not claimed. OWASP lists mounted volumes, a secret store and environment variables as three ways to inject secrets and says environment variables are not recommended unless the others are not possible.

---

## What you have now (Steps 0 to 20)

- A fixed server and seven tests for it, plus a findings file you wrote before reading the answers.
- Eight small, separate, offline test files for the deepening topics (option injection, open-once file reads, parameterised SQL, SSRF checks with a fake resolver, schema constraints, size caps and timeouts, Unicode normalisation, and a per-caller rate limit with a scope check), plus one observation step on scanners.
- A habit of showing each check can fail before trusting it.

Next: do `exercise.md` (both parts) without looking at `solution.md`.
