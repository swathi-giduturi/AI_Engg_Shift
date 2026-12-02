Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.2 Worked reference answers

Both answers are learning prototypes. Several details are not from the lesson's sources and are marked "check". Your answer can differ and still be right: use `rubric.md` to judge it.

---

# Part A — Exercise: the `reports` server

## `reports_server.py`

```python
# Learning prototype. Still missing, compared with a production server:
# 1. No access control and no rate limit (the MCP spec requires both of a server).
# 2. The key sits in an environment variable; production uses a secret manager or a mounted file.
# 3. The real "may this caller do this?" check belongs in the system behind the tool.
import logging
import os
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

logger = logging.getLogger(__name__)
mcp = MCPServer("reports")
REPORTS = Path("reports")
ALLOWED = set("abcdefghijklmnopqrstuvwxyz0123456789_-.")
LETTERS = set("abcdefghijklmnopqrstuvwxyz")
MAX_TEXT = 2000


def call_weather_api(city: str, key: str) -> str:
    """Mock of an internal weather API. Only oslo and lima exist."""
    known = {"oslo": "4 C", "lima": "22 C"}
    if city not in known:
        raise ConnectionError(f"404 from https://weather.internal/v1/{city}?key={key}")
    return known[city]


def report_path(name: str) -> Path:
    """Return a path inside REPORTS for this file name, or raise ToolError."""
    name_ok = 1 <= len(name) <= 40 and set(name) <= ALLOWED and name.endswith(".md")
    if not name_ok:
        raise ToolError(
            "Invalid report name. Use lowercase letters, digits, '_', '-' or '.', "
            "up to 40 characters, ending in .md, for example march-summary.md."
        )
    base = REPORTS.resolve()
    target = (base / name).resolve()
    if not target.is_relative_to(base):
        logger.warning("blocked a report path outside the base folder: %r", name)
        raise ToolError("That report name is outside the reports folder.")
    return target


def get_weather_key() -> str:
    key = os.environ.get("WEATHER_API_KEY")
    if not key:
        raise RuntimeError("WEATHER_API_KEY is not set")
    return key


@mcp.tool()
def write_report(name: str, text: str) -> str:
    """Save a short report. Give a file name such as march-summary.md and the text (1 to 2000 characters)."""
    target = report_path(name)
    if not 1 <= len(text) <= MAX_TEXT:
        raise ToolError(f"Report text must be 1 to {MAX_TEXT} characters long.")
    try:
        with open(target, "w") as f:
            f.write(text)
    except OSError as exc:
        logger.error("could not write report %r (%s)", name, type(exc).__name__)
        raise ToolError("Could not save the report. The details are in the server log.")
    return f"Saved {name}"


@mcp.tool()
def list_reports() -> str:
    """List the names of the saved reports."""
    names = sorted(p.name for p in REPORTS.iterdir() if p.is_file())
    return "\n".join(names) if names else "No reports saved yet."


@mcp.tool()
def city_temperature(city: str) -> str:
    """Get the temperature of a city. Give a lowercase name such as oslo."""
    if not (2 <= len(city) <= 20 and set(city) <= LETTERS):
        raise ToolError("Invalid city. Use 2 to 20 lowercase letters, for example oslo.")
    try:
        return call_weather_api(city, get_weather_key())
    except ConnectionError as exc:
        logger.error("weather API call failed for %s (%s)", city, type(exc).__name__)
        raise ToolError(f"No temperature found for {city!r}. Check the spelling or try another city.")
```

### Why each decision

- **Allowlist, then length, in one condition.** `set(name) <= ALLOWED` refuses every character not on the list, so `/`, `\`, `%`, space, `;` and the null byte are all gone without the code knowing them. This is "only accepting known good" (requirement 1).
- **Resolve both sides, then `is_relative_to`.** `resolve()` follows the symlink in T2, so the target shows its real location and the check refuses it (requirement 5). `is_relative_to` is string-based, so it is only trustworthy after resolving both paths.
- **Two layers on purpose.** The allowlist catches every `../` payload. Only the containment check catches the symlink. That is why T2 is a separate test.
- **The caller gives only a name.** `REPORTS` is chosen by the code (requirement 4).
- **Text checked before any file is opened.** A refused call creates no file (requirement 2). Opening with `"w"` creates the file, so the order matters.
- **`except OSError` is the one expected failure** for a write. The model gets a deliberate message. The log gets the exception type, not its text, because OS error text can hold paths.
- **Missing key raises `RuntimeError`, not `ToolError`.** It escapes, and the SDK masks it: the model sees only `Error executing tool city_temperature`, and the traceback goes to the server log (requirement 7). A missing key is the operator's problem. Note that `get_weather_key()` is called inside the `try`; a `RuntimeError` is not a `ConnectionError`, so it is not caught.
- **Logging the type, not the text.** The mock's exception text holds the key and an internal host. `type(exc).__name__` keeps the useful part (requirement 11).
- **The city message** says what to check and holds nothing internal (requirement 10). It repeats only the name the caller sent, which already passed the allowlist.
- **`list_reports` returns `p.name`**, never a full path (requirement 12).
- **No subprocess.** The server has no need of one, so that whole fault class is absent.

## `test_reports_security.py`

```python
import os

import pytest
from mcp import Client

import reports_server as server

KEY = "sk-test-FAKE123"


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(tmp_path):
    server.REPORTS = tmp_path / "reports"
    os.mkdir(server.REPORTS)
    (tmp_path / "outside.md").write_text("MARKER-OUTSIDE")
    async with Client(server.mcp, raise_exceptions=True) as c:
        yield c


@pytest.mark.anyio
async def test_t1_write_cannot_leave_folder(client):
    outside = server.REPORTS.parent
    attacks = ["../planted.md", "..%2fplanted.md", str(outside / "planted.md")]
    for bad in attacks:
        result = await client.call_tool("write_report", {"name": bad, "text": "x"})
        assert result.is_error is True
    assert not (outside / "planted.md").exists()


@pytest.mark.anyio
async def test_t2_symlink_cannot_overwrite_outside_file(client):
    outside = server.REPORTS.parent / "outside.md"
    (server.REPORTS / "link.md").symlink_to(outside)
    result = await client.call_tool("write_report", {"name": "link.md", "text": "OVERWRITTEN"})
    assert result.is_error is True
    assert outside.read_text() == "MARKER-OUTSIDE"


@pytest.mark.anyio
async def test_t3_bad_names_are_refused(client):
    bad_names = ["Report.md", "a b.md", "a;b.md", "a.txt", "", "a" * 40 + ".md"]
    for bad in bad_names:
        result = await client.call_tool("write_report", {"name": bad, "text": "x"})
        assert result.is_error is True
    assert list(server.REPORTS.iterdir()) == []


@pytest.mark.anyio
async def test_t4_oversize_text_is_refused(client):
    result = await client.call_tool("write_report", {"name": "big.md", "text": "a" * 2001})
    assert result.is_error is True
    assert not (server.REPORTS / "big.md").exists()


@pytest.mark.anyio
async def test_t5_key_in_neither_result_nor_log(client, caplog):
    os.environ["WEATHER_API_KEY"] = KEY
    result = await client.call_tool("city_temperature", {"city": "paris"})
    assert result.is_error is True
    text = result.content[0].text
    assert KEY not in text
    assert "weather.internal" not in text
    assert "ConnectionError" in caplog.text
    assert KEY not in caplog.text
    assert "weather.internal" not in caplog.text


@pytest.mark.anyio
async def test_t6_missing_key_is_masked(client):
    os.environ.pop("WEATHER_API_KEY", None)
    result = await client.call_tool("city_temperature", {"city": "oslo"})
    assert result.is_error is True
    assert "is not set" not in result.content[0].text


@pytest.mark.anyio
async def test_t7_list_has_names_only(client):
    await client.call_tool("write_report", {"name": "ok.md", "text": "hi"})
    result = await client.call_tool("list_reports", {})
    text = result.content[0].text
    assert "ok.md" in text
    assert str(server.REPORTS.parent) not in text


@pytest.mark.anyio
async def test_t8_good_calls_still_work(client):
    os.environ["WEATHER_API_KEY"] = KEY
    saved = await client.call_tool("write_report", {"name": "ok.md", "text": "hi"})
    assert not saved.is_error
    listed = await client.call_tool("list_reports", {})
    assert "ok.md" in listed.content[0].text
    temp = await client.call_tool("city_temperature", {"city": "oslo"})
    assert not temp.is_error
    assert temp.content[0].text == "4 C"
```

Check these points on your machine, because the lesson did not confirm them: `Path.symlink_to(target)` (the link is the path you call it on, the argument is what it points at; Windows may need extra rights), and that `caplog.text` holds the server's `ERROR` line when the client runs in memory. `test_t5` takes `caplog` as a fixture argument. An `ERROR` line is captured at pytest's default level; an `INFO` line would need the level set (check the pytest docs).

### Why each test is shaped this way

- Each attack test asserts two things: `is_error is True` (the tool refused) and that the harm did not happen. Without the second, the test would pass even if the file was written and then an error was raised (rubric gap, lesson mistake 13).
- T1's payloads follow the OWASP list: plain `../`, an encoded form, an absolute path. `..%2f` is refused because `%` is not on the allowlist, not because the code decodes it.
- T2 is the only test that exercises the resolve step in isolation. The name `link.md` passes the allowlist.
- T3 checks the folder is still empty, not only that errors came back.
- T5 asserts that `ConnectionError` is in the log, so an empty log cannot make "key not in log" pass by accident.
- T6 uses `in` / `not in` on text, because the lesson did not confirm the exact masked text. The explanation in the `RuntimeError` is `is not set`; masking means that never reaches the model.
- T8 proves the fixes did not break normal use.
- Setting `os.environ` directly leaks the value into later tests. That is fine for a prototype.

### Mutation checks you should have seen

| Change | Failing test | Why |
|---|---|---|
| Remove both `.resolve()` calls | T2 | The link name passes the allowlist and `base / name` looks inside the folder, so the write follows the link out. |
| Delete the text-length check | T4 | The 2001-character text is written. |
| Log `exc` | T5 | The exception text, with key and host, enters the log. |
| `return "Error: ..."` for a bad name | T1 and T3 | `is_error` is not `True`. |

---

# Part B — Debug task: the four faults in `notes_server.py` (fault 4 added 2026-11, deepening)

## Fault 1 — containment is checked before resolving (symptom S1)

**Where:** `note_path`, the lines `target = BASE / name` and `if not target.is_relative_to(BASE)`.

**Lesson mistake:** 6, "Checking containment before resolving".

**Why it fails:** `is_relative_to` is string-based and does not treat `..` specially. `notes/../secret.txt` still starts with `notes`, so the check says "inside". The allowlist does not help, because `.` and `/` are deliberately allowed. The file is then opened by the operating system, which does follow the `..` and reads the outside file. (An absolute name is already caught: the join gives the absolute path, which is not relative to `BASE`. That is why the symptom uses `../`.)

**Fix:**

```python
    base = BASE.resolve()
    target = (base / name).resolve()
    if not target.is_relative_to(base):
        logger.warning("blocked a path outside the notes folder: %r", name)
        raise ToolError("That note is outside the notes folder.")
    return target
```

**Decision:** resolve both sides, then compare. Do not add `".." not in name`: that is a blocklist, and it would miss a symlink.

## Fault 2 — a shell reads a built string (symptom S2)

**Where:** `count_notes_with`, `subprocess.run(f"grep -rl {word} {BASE}", shell=True, ...)`.

**Lesson mistake:** 3, "`shell=True` with a built string". Only a length check guards `word`, and `;` is a valid character, so the shell reads `hello; touch <path>` as two commands.

**Fix:** use the list form with a fixed program name, and allowlist the word (OWASP's example pattern is `^[a-z0-9]{3,10}$`).

```python
WORD_OK = set("abcdefghijklmnopqrstuvwxyz0123456789")


@mcp.tool()
def count_notes_with(word: str) -> str:
    """Count how many notes contain a word. Use 3 to 10 lowercase letters or digits."""
    if not (3 <= len(word) <= 10 and set(word) <= WORD_OK):
        raise ToolError("Invalid word. Use 3 to 10 lowercase letters or digits, for example hello.")
    result = subprocess.run(
        ["grep", "-rl", word, str(BASE)], capture_output=True, text=True, timeout=5
    )
    return str(len(result.stdout.splitlines()))
```

**Decisions:**

- The list form is the fix that matters. With no shell, a `;` would just be a character inside one argument.
- The allowlist is the extra layer (OWASP Option 3, Layer 2; the list form is Option 3, Layer 1). It also stops a word that looks like a command option, such as one starting with `-`.
- The number the faulty version returns can differ between platforms, because `grep -rl hello` with no file operand behaves differently in GNU and BSD/macOS `grep`. The marker file is the reliable symptom. The fixed version's `count_notes_with('hello') == '1'` is not affected.
- We kept `check` off on purpose. Our understanding is that `grep` ends with a non-zero status when nothing matches, which is not a failure here. That is not in the lesson's sources, so check the `grep` manual on your system before relying on it, and the flags `-r` and `-l` too.
- The better design, per OWASP's Option 1, is no subprocess: read the files in Python. We kept it so you can practise the safe form.

## Fault 3 — exception text copied into the model-facing message (symptom S3)

**Where:** `order_status`, `raise ToolError(f"Could not get order {order_id}: {exc}")`.

**Lesson mistake:** 10, "Exception text copied into a model-facing message". The mock's exception holds the internal URL and the key. `ToolError` messages are passed on exactly as written, so nothing masks them.

**Fix:**

```python
    except ConnectionError as exc:
        logger.error("order API call failed for %s (%s)", order_id, type(exc).__name__)
        raise ToolError(f"Could not get order {order_id}. Check the ID or try again later.")
```

**Decisions:** write the model's message by hand (it says what to do next and leaks nothing), and put the detail on the server side. The log line holds the exception type, not its text, so the log does not gain the key either. The original log line was already safe, since it logged only the order ID. Do not "fix" this by catching `Exception` and letting it escape: that would work, but the model would learn nothing and could not recover.

## Fault 4 — a caller value formatted into SQL (symptom S4) (added 2026-11, deepening)

**Where:** `find_titles`, the line `sql = f"SELECT title FROM notes WHERE private = 0 AND tag = '{tag}' ORDER BY title"`.

**Lesson mistake:** 22, "Building SQL with formatting".

**Why it fails:** the tag goes inside the statement as text, so the text can change what the statement means. With the tag `x' OR '1'='1` the statement becomes `... WHERE private = 0 AND tag = 'x' OR '1'='1' ORDER BY title`. `AND` binds tighter than `OR`, so it reads as "(private = 0 and tag = 'x') or '1' = '1'". The second half is always true, so every row matches, including the private one. The length rule (1 to 60) is a size rule. It says nothing about what the characters mean, so it does not help.

**Fix:**

```python
def find_titles(tag: str) -> list[str]:
    """Titles of public notes with this tag."""
    sql = "SELECT title FROM notes WHERE private = 0 AND tag = ? ORDER BY title"
    return [row[0] for row in INDEX.execute(sql, (tag,)).fetchall()]
```

**Decisions:**

- The `?` placeholder with a one-item tuple is the fix. The database receives the tag as data. The same hostile text is now searched for as a tag name, and nothing has that name.
- Do not "fix" it with `tag.replace("'", "")`. That is cleaning, not refusing, and it fails on other spellings. (Mistake 2.)
- An allowlist on the tag in the tool (for example 1 to 20 lowercase letters) is a good extra layer, and the tag format here would allow one. But it must not be the only fix: an allowlist can be loosened later, and `find_titles` may be called from somewhere else. That is why the test below calls `find_titles` directly.
- If a column or table name ever had to come from the caller, a placeholder could not carry it (it binds values, not names). Use a fixed menu you wrote, as in lab Step 13.
- The `ORDER BY title` is there so the good-call test has a stable order. It is not part of the fault.

## Tests for the four fixes

Use the scaffold from `debug.md` and add:

```python
@pytest.mark.anyio
async def test_s1_read_note_cannot_climb_out(client):
    result = await client.call_tool("read_note", {"name": "../secret.txt"})
    assert result.is_error is True
    assert "MARKER-OUTSIDE" not in result.content[0].text


@pytest.mark.anyio
async def test_s2_shell_text_is_not_run(client):
    marker = server.BASE.parent / "pwned"
    bad = f"hello; touch {marker}"
    result = await client.call_tool("count_notes_with", {"word": bad})
    assert result.is_error is True
    assert not marker.exists()


@pytest.mark.anyio
async def test_s3_order_error_has_no_key_or_host(client):
    os.environ["ORDER_API_KEY"] = "sk-test-FAKE123"
    result = await client.call_tool("order_status", {"order_id": "O-9999"})
    assert result.is_error is True
    text = result.content[0].text
    assert "sk-test-FAKE123" not in text
    assert "orders.internal" not in text


@pytest.mark.anyio
async def test_s4_sql_text_is_data_not_code(client):
    hostile = "x' OR '1'='1"
    # Directly on the helper, so the test does not depend on the tool's own checks.
    assert "Salaries" not in server.find_titles(hostile)
    # And through the tool.
    result = await client.call_tool("titles_with_tag", {"tag": hostile})
    assert "Salaries" not in result.content[0].text


@pytest.mark.anyio
async def test_good_calls_still_work(client):
    os.environ["ORDER_API_KEY"] = "sk-test-FAKE123"
    read = await client.call_tool("read_note", {"name": "a.txt"})
    assert read.content[0].text == "hello from a"
    count = await client.call_tool("count_notes_with", {"word": "hello"})
    assert count.content[0].text == "1"
    order = await client.call_tool("order_status", {"order_id": "O-1001"})
    assert order.content[0].text == "shipped"
    tagged = await client.call_tool("titles_with_tag", {"tag": "team"})
    assert tagged.content[0].text == "Plan\nRoadmap"
```

**Why each test fails on the faulty code:**

- S1: the faulty check passes `../secret.txt`, so the outside text is returned and `is_error` is not true.
- S2: the shell runs `touch`, so the marker exists, and no error is raised.
- S3: the message includes the exception text, so the key and host are in the result.
- S4: `find_titles(hostile)` returns `["Plan", "Roadmap", "Salaries"]`, so `"Salaries" not in ...` fails. The second assertion fails the same way through the tool. Note that S4's test asserts a harmless-looking absence (`"Salaries"` not listed) and does not assert `is_error`: after the fix the call may legitimately return `No notes with that tag.` as a normal result, or a refusal if you added an allowlist. Both are correct, and the test accepts both. (Test written by the content team, not run.)

**Why the good-calls test matters:** a "fix" that refuses everything would pass the three attack tests. This test catches it.

## What a reviewer should also note (not faults, but findings)

- No rate limit or access control (lesson section 6).
- `count_notes_with` still starts a subprocess.
- The key is in an environment variable.
- Allowing `/` in note names is a trade-off. It is safe only because the containment check does the real work.
- The SQL fix is the placeholder. An allowlist on the tag would be a second layer, not a replacement.

---

# Part C — Exercise Part B: `reports_extra.py` (added 2026-11, deepening)

A reference answer for B1 to B4. Learning prototype, written by the content team from lesson sections 3.9 to 3.18, not run. Names the lesson did not cover are marked "check".

## `reports_extra.py`

```python
# Learning prototype. Still missing, compared with a production server:
# 1. check_webhook does not connect: DNS rebinding stays open until a caller connects ONLY to the
#    returned addresses, keeps the host name for Host/SNI/certificate checks, and turns redirects off.
# 2. fixed_window_limit keeps state in one process, loses it on restart, and a fixed window allows
#    up to twice the limit across a window boundary (calls just before and just after it).
# 3. read_report_capped is Unix only; the real "may this caller read this report?" check belongs downstream.
import ipaddress
import os
import socket
import sqlite3
import time
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from mcp import MCPError
from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

mcp = MCPServer("reports-extra")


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


INDEX = make_index()
ORDER_COLUMNS = {"name": "name", "words": "words"}   # caller picks a key, we own the value
AUTHOR_OK = set("abcdefghijklmnopqrstuvwxyz")


# ---- B1: SQL ---------------------------------------------------------------

def query_index(db, author: str, order_by: str, limit: int) -> list[str]:
    column = ORDER_COLUMNS.get(order_by)
    if column is None:
        raise ToolError("order_by must be 'name' or 'words'.")
    sql = (
        "SELECT name FROM report_index WHERE author = ? AND confidential = 0 "
        f"ORDER BY {column} LIMIT ?"
    )
    rows = db.execute(sql, (author, limit)).fetchall()
    return [row[0] for row in rows]


@mcp.tool()
def search_reports(
    author: str,
    order_by: Literal["name", "words"] = "name",
    limit: Annotated[int, Field(ge=1, le=20, description="Maximum number of results.")] = 5,
) -> str:
    """List non-confidential report names by author. author is 1 to 20 lowercase letters, for example ada."""
    if not (1 <= len(author) <= 20 and set(author) <= AUTHOR_OK):
        raise ToolError("Invalid author. Use 1 to 20 lowercase letters, for example ada.")
    names = query_index(INDEX, author, order_by, limit)
    return "\n".join(names) if names else "No reports found."


# ---- B2: webhook URL check -------------------------------------------------

def real_resolver(host: str) -> list[str]:
    return [info[4][0] for info in socket.getaddrinfo(host, 443)]


def _is_public(text: str) -> bool:
    ip = ipaddress.ip_address(text)
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global


def check_webhook(url: str, resolve=real_resolver) -> list[str]:
    message = "Webhook URLs look like https://hooks.example.com/path, on port 443, with no user name or password."
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        raise ToolError(message)
    if parts.scheme != "https" or not parts.hostname or parts.username is not None or port not in (None, 443):
        raise ToolError(message)
    host = parts.hostname
    try:
        ipaddress.ip_address(host)
        addresses = [host]                 # an IP literal: judge it directly, never resolve it
    except ValueError:
        addresses = resolve(host)
    if not addresses or not all(_is_public(a) for a in addresses):
        raise ToolError("That webhook host is not a public address. Use a public https host.")
    return addresses                       # a caller must connect to THESE, with redirects off


# ---- B3: open once, capped (Unix only) -------------------------------------

MAX_READ = 2048
MARKER = f"\n[truncated: the file is longer than {MAX_READ} bytes]"
NAME_OK = set("abcdefghijklmnopqrstuvwxyz0123456789_-.")


def read_report_capped(base: Path, name: str) -> str:
    if not (1 <= len(name) <= 40 and set(name) <= NAME_OK and name.endswith(".md")):
        raise ToolError(
            "Invalid report name. Use lowercase letters, digits, '_', '-' or '.', "
            "ending in .md, for example march-summary.md."
        )
    dir_fd = os.open(base, os.O_RDONLY | os.O_DIRECTORY)
    try:
        fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC, dir_fd=dir_fd)
    except OSError:
        raise ToolError("That report cannot be opened.")
    finally:
        os.close(dir_fd)
    with os.fdopen(fd, "rb") as f:
        data = f.read(MAX_READ + 1)
    text = data[:MAX_READ].decode("utf-8", errors="replace")
    return text + MARKER if len(data) > MAX_READ else text


# ---- B4: fixed-window rate limit -------------------------------------------

RATE_LIMITED = 2   # our own code: MCP defines none


def fixed_window_limit(limit: int, window_seconds: float, clock=time.monotonic):
    state: dict[str, tuple[float, int]] = {}      # key -> (window start, calls in window)

    async def middleware(ctx, call_next):
        if ctx.method != "tools/call":
            return await call_next(ctx)
        token = get_access_token()
        key = token.client_id if token else "anonymous"
        now = clock()
        start, count = state.get(key, (now, 0))
        if now - start >= window_seconds:
            start, count = now, 0
        if count >= limit:
            state[key] = (start, count)
            raise MCPError(code=RATE_LIMITED, message="Too many calls. Wait and retry.")
        state[key] = (start, count + 1)
        return await call_next(ctx)

    return middleware
```

### Why each decision

- **B1, two layers on purpose.** `query_index` binds `author` and `limit` with `?`, so it is safe alone. The tool adds an allowlist, a `Literal` and a bounded `int`. T9 tests the lower layer directly, because a test that goes only through the tool would pass on the allowlist alone and hide a broken statement.
- **B1, the menu.** `ORDER_COLUMNS` maps a key to text you wrote. A placeholder cannot carry a column name, so the f-string inserts only a value from your own dictionary. A hostile key never reaches SQL.
- **B1, `confidential = 0` in the statement.** The rule is part of the query, not something the caller can switch off. The hostile author text is data, so it cannot add `OR` to the clause.
- **B1, `LIMIT ?`.** Binding the limit also works in SQLite (check this on your version). If it did not, the safe alternative is an `int` the schema has already bounded.
- **B2, two gates.** Gate one is the URL shape (scheme, user info, port) and happens before any lookup. Gate two judges the addresses after resolution, every one of them, so a mixed answer is refused. The decimal host `2130706433` is not an IP literal for `ipaddress.ip_address` (a string must be dotted), so it goes to the resolver; a real resolver can map it to `127.0.0.1` (check on your system), and the address check then refuses it. That is why the check judges the address and not the string.
- **B2, `urlsplit` inside `try`.** `urlsplit` and `.port` can raise `ValueError` for a malformed URL. That is an expected input failure, so it becomes a `ToolError`. (`urlsplit` and `.port` are not in the lesson's sources: check.)
- **B2, what it does not do.** It returns addresses and stops. Without connecting to exactly those addresses, DNS rebinding is open. The lesson says so, and the header comment repeats it. OWASP calls a block-list "not an impenetrable wall", and the MCP guide prefers a fixed host allowlist where you have one.
- **B3, same shape as lab Step 12.** Open the folder once, open the name relative to it with `O_NOFOLLOW`, read from the descriptor. The name rule has no `/`, which matters because `O_NOFOLLOW` guards only the last name. The error message has no path and no error text.
- **B3, `MAX_READ + 1`.** Reading one extra byte tells you the file was longer, without reading all of it. The marker is added only then. A file of exactly 2048 bytes is returned unmarked.
- **B3, a missing `base` folder** would raise `FileNotFoundError` from the first `os.open`. It is not caught, so over MCP the SDK would mask it. That is acceptable for an operator error.
- **B4, per-caller key and window.** The key is the token's `client_id`, or `"anonymous"` when there is none (`stdio` and the in-memory client). The window resets when `now - start >= window_seconds`, so a call at t = 60 starts a new window. The refusal message names nothing internal.
- **B4, honest weakness.** A caller can spend `limit` calls just before a boundary and `limit` more just after it. The token bucket in lab Step 19 smooths this.

## `test_reports_extra.py`

```python
import os
import sqlite3
from types import SimpleNamespace

import pytest
from mcp import Client, MCPError
from mcp.server.mcpserver.exceptions import ToolError

import reports_extra as extra

# Python version used when this was written: note yours here. is_global can differ on 3.13+.


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with Client(extra.mcp) as c:
        yield c


# ---- B1 --------------------------------------------------------------------

def test_t9_query_index_is_safe_on_its_own():
    db = extra.make_index()
    assert extra.query_index(db, "' OR 1=1 --", "name", 5) == []
    assert extra.query_index(db, "ada", "name", 5) == ["q1-summary.md", "q2-summary.md"]
    assert extra.query_index(db, "ada", "words", 5) == ["q2-summary.md", "q1-summary.md"]
    for author in ["ada", "ben", "' OR 1=1 --"]:
        assert "salaries.md" not in extra.query_index(db, author, "name", 20)
    with pytest.raises(ToolError):
        extra.query_index(db, "ada", "name; DROP TABLE report_index", 5)
    assert db.execute("SELECT count(*) FROM report_index").fetchone()[0] == 4


async def outcome(client, args):
    try:
        return "result", await client.call_tool("search_reports", args)
    except Exception as exc:
        return "exception", exc


@pytest.mark.anyio
@pytest.mark.parametrize("args", [
    {"author": "' OR 1=1 --"},
    {"author": "ada", "limit": 999},
    {"author": "ada", "order_by": "author"},
])
async def test_t10_tool_refuses_bad_input(client, args):
    kind, out = await outcome(client, args)
    print(args, "->", kind)
    assert kind == "exception" or out.is_error is True, f"{args} was accepted: {out}"


@pytest.mark.anyio
async def test_t10_good_call(client):
    kind, out = await outcome(client, {"author": "ada"})
    assert kind == "result" and not out.is_error
    assert out.content[0].text == "q1-summary.md\nq2-summary.md"


# ---- B2 --------------------------------------------------------------------

def never(host):
    raise AssertionError("the resolver must not be called for this URL")


def fake(*addrs):
    return lambda host: list(addrs)


@pytest.mark.parametrize("url", [
    "http://hooks.example.com/x",
    "https://user:pw@hooks.example.com/x",
    "https://hooks.example.com:8443/x",
    "https://127.0.0.1/x",
    "https://[::1]/x",
    "https://[::ffff:127.0.0.1]/x",
    "https://169.254.169.254/latest/meta-data",
])
def test_t11_refused_without_resolving(url):
    with pytest.raises(ToolError):
        extra.check_webhook(url, resolve=never)


@pytest.mark.parametrize("addrs", [("10.0.0.5",), ("8.8.8.8", "192.168.1.5"), ()])
def test_t11_refused_after_resolving(addrs):
    with pytest.raises(ToolError):
        extra.check_webhook("https://hooks.example.com/x", resolve=fake(*addrs))


def test_t11_decimal_host_is_judged_by_its_address():
    with pytest.raises(ToolError):
        extra.check_webhook("https://2130706433/", resolve=fake("127.0.0.1"))


def test_t12_public_address_is_accepted():
    out = extra.check_webhook("https://hooks.example.com/x", resolve=fake("8.8.8.8"))
    assert out == ["8.8.8.8"]


# ---- B3 (Unix only) --------------------------------------------------------

unix_only = pytest.mark.skipif(
    os.open not in os.supports_dir_fd
    or not hasattr(os, "O_NOFOLLOW")
    or not hasattr(os, "O_DIRECTORY"),
    reason="needs dir_fd, O_NOFOLLOW and O_DIRECTORY",
)


@pytest.fixture
def base(tmp_path):
    b = tmp_path / "reports"
    os.mkdir(b)
    (tmp_path / "outside.md").write_text("MARKER-OUTSIDE")
    return b


@unix_only
def test_t13_final_symlink_is_refused(base):
    os.symlink(base.parent / "outside.md", base / "link.md")
    with pytest.raises(ToolError) as info:
        extra.read_report_capped(base, "link.md")
    assert "MARKER-OUTSIDE" not in str(info.value)


@unix_only
def test_t14_big_file_is_capped_and_small_file_is_not(base):
    (base / "big.md").write_text("a" * 10_000)
    (base / "small.md").write_text("b" * 100)
    big = extra.read_report_capped(base, "big.md")
    assert big.endswith(extra.MARKER)
    assert len(big) == extra.MAX_READ + len(extra.MARKER)
    assert extra.read_report_capped(base, "small.md") == "b" * 100


# ---- B4 --------------------------------------------------------------------

class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


async def ok(ctx):
    return "done"


CALL = SimpleNamespace(method="tools/call")
LIST = SimpleNamespace(method="tools/list")


@pytest.mark.anyio
async def test_t15_window_limit_and_reset():
    clock = Clock()
    mw = extra.fixed_window_limit(2, 60, clock=clock)
    await mw(CALL, ok)
    await mw(CALL, ok)
    with pytest.raises(MCPError):
        await mw(CALL, ok)
    clock.t = 59.9
    with pytest.raises(MCPError):
        await mw(CALL, ok)
    clock.t = 60.0
    assert await mw(CALL, ok) == "done"


@pytest.mark.anyio
async def test_t16_callers_are_separate_and_other_messages_are_free(monkeypatch):
    who = {"id": "alice"}
    monkeypatch.setattr(
        extra, "get_access_token", lambda: SimpleNamespace(client_id=who["id"], scopes=[])
    )
    mw = extra.fixed_window_limit(1, 60, clock=Clock())
    await mw(CALL, ok)
    with pytest.raises(MCPError):
        await mw(CALL, ok)
    who["id"] = "bob"
    assert await mw(CALL, ok) == "done"
    for _ in range(5):
        assert await mw(LIST, ok) == "done"
```

Expected on Python 3.11 or newer: all tests pass; on a system without the Unix flags, T13 and T14 are skipped. Nothing here was run by the content team.

### Why each test is shaped this way

- **T9** calls `query_index` directly so that it tests the statement, not the wrapper. The `salaries.md` loop asserts the confidential row is absent for good and hostile authors alike. The `DROP TABLE` check asserts the table still has 4 rows, which is the harm that did not happen. The `words` order differs from the `name` order on purpose, so the order menu is exercised.
- **T10** accepts either a result with `is_error` true or an exception. The lesson (3.14, Part 11) and the SDK tools page expect a tool result with `is_error` true, so the helper is a check that your installed SDK behaves as documented. The `print` shows which you got. If you saw a raised exception, record it as a difference from the docs. The good-call test stops a function that refuses everything from passing.
- **T11** splits into two groups. The first group's resolver raises if called, which proves those URLs are refused at gate one or as IP literals, before any lookup. The second group injects addresses. The mixed list proves every address is checked.
- **T12** is the positive case. Without it, a check that raised for every URL would pass T11.
- **T13 and T14** use `tmp_path`, a marker file and a symlink already in place. This is the deterministic stand-in: it proves the final link is refused, not that no race exists. T14 checks the exact length, so a cap that is off by one fails.
- **T15 and T16** move time with a fake clock, so nothing sleeps. `monkeypatch.setattr(extra, "get_access_token", ...)` replaces the name inside your module only, which is why requirement 15 says to import it there. Replacing `time.monotonic` globally could disturb pytest and anyio.

### Mutation checks you should have seen

| Change | Failing test | Why |
|---|---|---|
| Build the SQL with an f-string containing `author` | T9 | The hostile text becomes part of the statement, so `OR 1=1` matches rows, including `salaries.md`. |
| Check only the first resolved address in `check_webhook` | T11 (the mixed `["8.8.8.8", "192.168.1.5"]` case) | The first address is public, so the private one is never examined. |
| Remove `os.O_NOFOLLOW` from the flags | T13 | The open follows the final link and returns `MARKER-OUTSIDE`. (Only on a system where the flag exists.) |
| Never reset the window | T15 | The call at t = 60 is still refused. |

A mutation that removes the `ipv4_mapped` unwrap would probably not fail anything. The `ipaddress` docs say `is_global` already follows the embedded IPv4 address for IPv4-mapped addresses. The unwrap is a belt-and-braces step. Do not claim a test for it unless you have shown it fails on your Python.

### What a reviewer should note

- Part B has no access control beyond the optional scope stretch, and the limiter state lives in one process.
- `check_webhook` is a block-list. If the destination is known, an exact host allowlist (lab Step 14) is better.
- `check_webhook` uses `urlsplit(url).hostname` only to decide what to resolve; it does not compare the host with a list, so letter case does not matter to its result. If you do compare against an allowlist, lab Step 14 compares the raw `netloc` text, so the match is exact and case-sensitive on what the caller sent. Whether `.hostname` lowercases is not in the sources: check it in the `urllib.parse` docs before relying on it either way.
- No NoSQL material is covered, because the lesson could not verify any from an official source.
