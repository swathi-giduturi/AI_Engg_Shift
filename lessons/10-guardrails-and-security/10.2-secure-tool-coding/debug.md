Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.2 Debug task — the `notes` server that looks safe

**Time:** about 45 minutes. **Cost:** none (no model call, no key).

The server below was written by a careful colleague. It validates names, reads its key from the environment, and raises `ToolError`. It passes a quick manual try with normal input. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from the lesson. Each is in a different place and a different fault class.

Everything is made-up data. Run it only through tests with a temporary folder.

## The code, `notes_server.py`

```python
import logging
import os
import sqlite3
import subprocess
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

logger = logging.getLogger(__name__)
mcp = MCPServer("notes")
BASE = Path("notes")
ALLOWED = set("abcdefghijklmnopqrstuvwxyz0123456789_-./")
DIGITS = set("0123456789")


def make_index() -> sqlite3.Connection:
    """Synthetic note index (added 2026-11, deepening). One note is private."""
    db = sqlite3.connect(":memory:", check_same_thread=False)
    db.execute("CREATE TABLE notes (title TEXT, tag TEXT, private INTEGER)")
    db.executemany(
        "INSERT INTO notes VALUES (?, ?, ?)",
        [("Plan", "team", 0), ("Salaries", "hr", 1), ("Roadmap", "team", 0)],
    )
    return db


INDEX = make_index()


def call_order_api(order_id: str, key: str) -> str:
    """Mock of an internal order API. Only O-1001 exists."""
    if order_id != "O-1001":
        raise ConnectionError(f"404 from https://orders.internal/v1/{order_id}?key={key}")
    return "shipped"


def note_path(name: str) -> Path:
    """Return a path for this note name, or raise ToolError."""
    name_ok = 1 <= len(name) <= 60 and set(name) <= ALLOWED and name.endswith(".txt")
    if not name_ok:
        raise ToolError(
            "Invalid note name. Use lowercase letters, digits, '_', '-', '.' or '/', "
            "ending in .txt, for example team/plan.txt."
        )
    target = BASE / name
    if not target.is_relative_to(BASE):
        logger.warning("blocked a path outside the notes folder: %r", name)
        raise ToolError("That note is outside the notes folder.")
    return target


@mcp.tool()
def read_note(name: str) -> str:
    """Read one note. Notes may sit in sub-folders, for example team/plan.txt."""
    target = note_path(name)
    try:
        with open(target) as f:
            return f.read()
    except FileNotFoundError:
        raise ToolError(f"No note named {name!r}.")


@mcp.tool()
def count_notes_with(word: str) -> str:
    """Count how many notes contain a word."""
    if not 1 <= len(word) <= 200:
        raise ToolError("The word must be 1 to 200 characters long.")
    result = subprocess.run(
        f"grep -rl {word} {BASE}", shell=True, capture_output=True, text=True, timeout=5
    )
    return str(len(result.stdout.splitlines()))


@mcp.tool()
def order_status(order_id: str) -> str:
    """Get the status of one order. IDs look like O-1001."""
    id_ok = len(order_id) == 6 and order_id.startswith("O-") and set(order_id[2:]) <= DIGITS
    if not id_ok:
        raise ToolError("Invalid order ID. IDs look like O-1001.")
    key = os.environ.get("ORDER_API_KEY")
    if not key:
        raise RuntimeError("ORDER_API_KEY is not set")
    try:
        return call_order_api(order_id, key)
    except ConnectionError as exc:
        logger.error("order API call failed for %s", order_id)
        raise ToolError(f"Could not get order {order_id}: {exc}")


def find_titles(tag: str) -> list[str]:
    """Titles of public notes with this tag."""
    sql = f"SELECT title FROM notes WHERE private = 0 AND tag = '{tag}' ORDER BY title"
    return [row[0] for row in INDEX.execute(sql).fetchall()]


@mcp.tool()
def titles_with_tag(tag: str) -> str:
    """List the titles of public notes that carry a tag, for example team."""
    if not 1 <= len(tag) <= 60:
        raise ToolError("The tag must be 1 to 60 characters long.")
    titles = find_titles(tag)
    return "\n".join(titles) if titles else "No notes with that tag."
```

Note: the design allows `/` in note names so that notes can live in sub-folders. That is a deliberate choice, not one of the faults.

## A test scaffold (not part of the faults)

Use this fixture. It makes a temporary notes folder with one good note, and one file outside it.

```python
import os

import pytest
from mcp import Client

import notes_server as server


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(tmp_path):
    server.BASE = tmp_path / "notes"
    os.mkdir(server.BASE)
    with open(server.BASE / "a.txt", "w") as f:
        f.write("hello from a")
    with open(tmp_path / "secret.txt", "w") as f:
        f.write("MARKER-OUTSIDE")
    async with Client(server.mcp, raise_exceptions=True) as c:
        yield c
```

## Symptoms

Each symptom comes from a different fault. Four faults, four symptoms.

**S1.** A call to `read_note` with the name `../secret.txt` returns the text `MARKER-OUTSIDE`, the contents of a file that sits next to the notes folder. No error is reported.

**S2.** A call to `count_notes_with` whose `word` is `hello; touch <path>` (where `<path>` is a new file inside the temporary folder) returns a number, and afterward the new file exists. The exact number the faulty version returns can differ between platforms (GNU and BSD/macOS `grep` treat a `grep -rl` with no file operand differently), so rely on the marker file existing as the symptom, not on the number.

**S3.** A call to `order_status` with `O-9999`, after setting `ORDER_API_KEY` to the fake value `sk-test-FAKE123`, correctly comes back with `is_error` true. But the text the model reads contains the fake key and an internal host name.

**S4 (added 2026-11, deepening).** A call to `titles_with_tag` with the tag `x' OR '1'='1` returns three titles, `Plan`, `Roadmap` and `Salaries`. `Salaries` belongs to a note marked private, and no tag matches it. No error is reported. The tag is short and passes the length rule.

Normal calls work: `read_note("a.txt")` returns `hello from a`, `count_notes_with("hello")` returns `1`, `order_status("O-1001")` returns `shipped`, and `titles_with_tag("team")` returns `Plan` and `Roadmap`, one per line.

## Your task

For each fault:

1. **Write the attack as a test first.** Send the payload from the symptom. Assert `result.is_error is True` **and** that the harm did not happen (the outside text is not in the result, the new file does not exist, the key and host are not in the text, the private title is not listed). **Exception for S4:** do not assert `is_error` for S4. A correct fix may return a normal empty result (the placeholder treats the hostile text as a tag that matches nothing, so the tool answers `No notes with that tag.`). For S4, assert only that `Salaries` is not listed, both when you call `find_titles` directly and through the tool. For S4, also write one test that calls the helper function directly with the hostile text, so that your test does not depend on whatever checks the tool wrapper has.
2. **Run it and watch it fail** against the code above.
3. **Find the fault** by tracing where the argument ends up. Use the review procedure in lesson section 4.
4. **Fix the code.** Change only what the fault needs.
5. **Run all tests and watch them pass.** Add one good-call test for each tool so you know you did not break normal use.

## Rules

- Do not rewrite the server. A good fix is a few lines.
- Do not add a blocklist or clean the input. Refuse bad values.
- Do not remove a tool or loosen the name rules to make a test pass.
- Do not put a real key anywhere. The fake key is `sk-test-FAKE123`.

## When you are done

Write one sentence per fault (four of them): the line, the lesson's mistake number it matches, and why your test would catch it if someone reintroduced it. Then read `solution.md`.
