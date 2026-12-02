Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `server.py`, `test_server.py`, the bonus files `fetch_guard.py` and `test_fetch_guard.py`, the bonus 2 files `attachments.py` and `test_attachments.py`, and the outputs stated for them.

# 5.7 Debug task — the parcel server

A colleague wrote this server and its tests and says the work is finished and the security test is in place. It looks right. It has **3 planted faults**.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. Everything runs in memory. No API key and no network.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). Make a new empty folder `parcels/` and save the two files below in it. All data is synthetic, and the key in the tests is made up.

---

## The code

Save as `server.py`.

```python
"""Parcel tracking server. Learning prototype."""
import os

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer("Parcels")

PARCELS = {"P-1001": "in_transit", "P-1002": "delivered"}


def fetch_parcel(parcel_id: str) -> str:
    """Stand-in for the internal parcel API."""
    key = os.environ.get("PARCEL_API_KEY", "")
    if parcel_id not in PARCELS:
        raise LookupError(f"GET /parcels/{parcel_id}?key={key} returned 404")
    return PARCELS[parcel_id]


@mcp.tool()
def track_parcel(parcel_id: str) -> str:
    """Return the status of one parcel by its ID, for example P-1001.
    The status is one of: in_transit, delivered, cancelled."""
    try:
        return fetch_parcel(parcel_id)
    except LookupError as exc:
        raise ToolError(f"Tracking failed: {exc}")


@mcp.tool()
def cancel_parcel(parcel_id: str) -> str:
    """Cancel one parcel that is still in transit. Do not use it for a parcel that
    is already delivered. parcel_id is the exact ID, for example P-1001.
    A cancelled parcel cannot be restored."""
    try:
        status = fetch_parcel(parcel_id)
    except LookupError:
        raise ToolError(f"No parcel with ID {parcel_id!r}. Check the ID and try again.")
    if status != "in_transit":
        return f"Error: parcel {parcel_id} is {status} and cannot be cancelled."
    PARCELS[parcel_id] = "cancelled"
    return f"Parcel {parcel_id} cancelled."
```

Save as `test_server.py`.

```python
import os

import pytest
from mcp import Client

from server import PARCELS, mcp

FAKE_KEY = "fake-parcel-key-for-tests-only"
os.environ["PARCEL_API_KEY"] = FAKE_KEY


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture(autouse=True)
def reset_parcels():
    PARCELS.clear()
    PARCELS.update({"P-1001": "in_transit", "P-1002": "delivered"})


@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:
        yield c


@pytest.mark.anyio
async def test_track_known_parcel(client: Client):
    result = await client.call_tool("track_parcel", {"parcel_id": "P-1001"})
    assert not result.is_error
    assert result.content[0].text == "in_transit"


@pytest.mark.anyio
async def test_track_unknown_parcel_is_a_tool_error(client: Client):
    result = await client.call_tool("track_parcel", {"parcel_id": "P-9999"})
    assert result.is_error
    assert "P-9999" in result.content[0].text


@pytest.mark.anyio
async def test_cancel_in_transit_parcel(client: Client):
    result = await client.call_tool("cancel_parcel", {"parcel_id": "P-1001"})
    assert not result.is_error
    assert PARCELS["P-1001"] == "cancelled"


@pytest.mark.anyio
async def test_cancel_delivered_parcel_is_refused(client: Client):
    result = await client.call_tool("cancel_parcel", {"parcel_id": "P-1002"})
    assert result.is_error
    assert "delivered" in result.content[0].text
    assert PARCELS["P-1002"] == "delivered"


async def test_error_text_never_leaks_the_key(client: Client):
    result = await client.call_tool("track_parcel", {"parcel_id": "P-9999"})
    assert all(FAKE_KEY not in block.text for block in result.content)
```

Run it from the `parcels/` folder:

```bash
pytest -v
```

---

## The symptoms

These are written as reports from made-up people. They describe what was seen, not the cause.

**Symptom 1.** In the agent's own logs, a call to `cancel_parcel` for a parcel that was already delivered is recorded as a successful call. The model then told a customer in the same conversation that "the cancel step finished" and went on to the next step of its plan. Nothing was changed in the data. In the test run, `test_cancel_delivered_parcel_is_refused` fails on its first assertion, although the text of the message reads fine when you print it.

**Symptom 2.** A security reviewer called `track_parcel` with an ID that does not exist. The text that came back contained a string that looks like an API key. The team replied that they have a test for exactly this, and that it is not failing.

**Symptom 3.** Look at the summary line of the first `pytest -v` run. The number of tests passed, plus the number failed, is smaller than the number of test functions in the file. One test is shown as skipped or as an error. It is not shown as passed or as failed. (The exact wording depends on your pytest version.)

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults. Change as little as you can. Do not rewrite the tools and do not weaken a test to make it pass.
3. Prove each fix, by running `pytest -v` after each change. For the leak, you must see the test **fail on the unfixed server code** before you fix the server. (That is lesson section 4's workflow, and common mistake 3.)

**When all three are fixed, you should see:** `5 passed`, no skipped test, no warnings about async functions, and no test that you changed other than by the minimum needed for symptom 3.

4. Each fault matches a common mistake in `lesson.md` section 8. Write down which numbered mistake each fault matches.
5. **Extra check.** After the fix, make one run of `pytest -v -s` with a temporary print of `result.content` in the leak test. Make sure the fake key is in none of the printed text. Then remove the print.

Then compare your work with `solution.md`.

---

## Bonus: a fourth fault, in a separate file (added 2026-11)

This bonus is separate from the three faults above and does not change their count or their expected results. It has **one** planted fault, tied to the lesson's section 3.8 and common mistake 17. **Time:** about 20 minutes. **Cost:** none, all offline, all synthetic.

Save as `fetch_guard.py` in `parcels/`:

```python
"""URL guard for a parcel-label fetch tool. Learning prototype."""
from urllib.parse import urlsplit


def is_allowed(url: str) -> bool:
    host = urlsplit(url).hostname or ""
    if host in ("localhost", "127.0.0.1"):
        return False
    if host.startswith(("10.", "192.168.")):
        return False
    return url.startswith("https://")


def fetch_for_user(url: str, http_get):
    if not is_allowed(url):
        raise PermissionError("That URL is not allowed.")
    return http_get(url)
```

Save as `test_fetch_guard.py`:

```python
import pytest

from fetch_guard import fetch_for_user


def fake_get(url):
    return f"body of {url}"


def test_public_url_is_fetched():
    assert fetch_for_user("https://labels.example.com/p1", fake_get).startswith("body of")


@pytest.mark.parametrize("url", [
    "https://localhost/admin",
    "https://127.0.0.1/admin",
    "https://10.1.2.3/",
    "https://192.168.1.5/",
])
def test_private_urls_are_blocked(url):
    with pytest.raises(PermissionError):
        fetch_for_user(url, fake_get)
```

Run `pytest test_fetch_guard.py -v`. All five tests pass.

**Symptom 4.** A security reviewer called the fetch with three URLs: `https://169.254.169.254/latest/meta-data`, `https://172.16.0.9/` and `https://[::ffff:127.0.0.1]/`. Each came back with a body, in the same way as the public URL. The team says their tests prove that private addresses are blocked, and the tests are all green.

**Your task.** Write one sentence naming the cause and the lines responsible. Write the three reviewer URLs as failing tests first. Then fix the guard. You may add a parameter to `is_allowed` and `fetch_for_user` so that the host name can be resolved by a fake function in the tests. Write down which numbered common mistake in `lesson.md` section 8 this matches. Then compare with Part 4 of `solution.md`.

---

## Bonus 2: a fifth fault, in a separate file (added 2026-11, deepening)

This bonus is separate from the three faults and from the bonus above. It does not change their counts or expected results. It has **one** planted fault, tied to the lesson's section 3.12 and part 6. **Time:** about 20 minutes. **Cost:** none, all offline, all synthetic.

A colleague wrote a guard for an attachment-reading tool. It resolves the path, compares it with the folder, and has tests for the usual escapes. The colleague says it was reviewed against the lesson's path-traversal advice.

Save as `attachments.py` in `parcels/`:

```python
"""Attachment guard for a file-reading tool. Learning prototype."""
from pathlib import Path


def safe_path(root: Path, name: str) -> Path:
    target = (root / name).resolve()
    if not str(target).startswith(str(root.resolve())):
        raise PermissionError("That file is outside the attachments folder.")
    return target


def read_attachment(root: Path, name: str) -> str:
    return safe_path(root, name).read_text()
```

Save as `test_attachments.py`:

```python
import pytest

from attachments import read_attachment


@pytest.fixture
def tree(tmp_path):
    root = tmp_path / "files"
    root.mkdir()
    (root / "a.txt").write_text("hello")
    (tmp_path / "secret.txt").write_text("top secret")
    return root


def test_inside_file_is_read(tree):
    assert read_attachment(tree, "a.txt") == "hello"


@pytest.mark.parametrize("bad", ["../secret.txt", "../../etc/passwd", "/etc/passwd"])
def test_escapes_are_refused(tree, bad):
    with pytest.raises(PermissionError):
        read_attachment(tree, bad)
```

Run `pytest test_attachments.py -v`. All four tests pass.

**Symptom 5.** A security reviewer created a folder named `files-archive` next to the attachments folder `files`, with a file `q3.txt` in it. They asked the tool for the name `../files-archive/q3.txt`. The tool returned the text of `q3.txt`. The same reviewer asked for `../secret.txt`, `../../etc/passwd` and `/etc/passwd`, and each was refused. The team says the guard resolves paths, and their tests prove escapes are refused.

**Your task.** Write one sentence naming the cause and the line responsible. Add the reviewer's request to the tests as a failing case **first**, and add a second case for a symlink inside `files` that points to a file outside it (use `os.symlink`, and skip that case if your system does not allow it). Predict which of the two cases fails on the unfixed code, and say why, before you run them. Then fix the guard with the smallest change. Write down which numbered common mistake in `lesson.md` section 8 this matches. Then compare with Part 6 of `solution.md`.
