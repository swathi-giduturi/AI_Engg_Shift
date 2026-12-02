# 5.8 Exercise — a triage server with rate-limited progress and two ways to summarise

**Time:** about 2 to 3 hours.

**Cost:** none. The sampling callback in the check kit is canned and the "direct" summary is a stub. No API key is needed. (A stretch goal at the end is optional and does cost a very small amount.)

**Quality label:** learning prototype, not production.

You write a new server from a blank file. It is not the lab's server: different tools, a larger data set, a rate limit on progress, a helper that takes `ctx`, and two routes to a summary (sampling and direct), so that you have to design the difference yourself.

All data is synthetic. No secret goes in any file.

---

## Goal

Build `triage_server.py`, an MCP server over a mock bulk ticket API. It has:

1. a tool that scans many tickets and reports **rate-limited, strictly increasing progress**;
2. a tool that summarises one ticket by **either** sampling **or** a direct route, behind one common function shape;
3. both transports, with a port you can choose;

and you finish with a short written note on what changes when the server holds no session state.

---

## Starter file (provided, do not edit)

Save as `bulk_api.py` in a new folder `work/triage` inside this topic folder (use the lab's venv recipe: `uv init triage`, `uv add "mcp[cli]"`).

```python
import asyncio


class TicketNotFound(Exception):
    """Raised when a ticket ID is not in the system."""


class BulkTicketAPI:
    """Mock ticket system with 12 synthetic tickets. B-001..B-008 are open, B-009..B-012 are closed."""

    def __init__(self) -> None:
        self._tickets = {
            f"B-{n:03d}": {
                "id": f"B-{n:03d}",
                "title": f"Synthetic ticket number {n}",
                "status": "open" if n <= 8 else "closed",
            }
            for n in range(1, 13)
        }

    async def list_ids(self, status: str) -> list[str]:
        await asyncio.sleep(0.05)
        return [t["id"] for t in self._tickets.values() if t["status"] == status]

    async def get(self, ticket_id: str) -> dict:
        await asyncio.sleep(0.05)  # stands in for a network delay
        if ticket_id not in self._tickets:
            raise TicketNotFound(ticket_id)
        return self._tickets[ticket_id]
```

---

## Requirements

**Server basics**

- R1. File `triage_server.py`, server name `"triage"`, using `MCPServer` from `mcp.server`.
- R2. Running `uv run triage_server.py` serves stdio. Running it with `--http` serves Streamable HTTP on port 3001. Running it with `--http --port N` serves on port N. Transport options go where the SDK says they go.
- R3. The file contains no `print(` anywhere. Use `logging` if you need to log.

**Tool 1: `scan_tickets`**

- R4. Input: `status`, which is either `"open"` or `"closed"` and nothing else (the schema must say so). The tool also takes a `Context` parameter, and `ctx` must **not** appear in the tool's input schema.
- R5. It gets the IDs with `list_ids`, then fetches each ticket one at a time with `get`.
- R6. It reports progress with the total known and a non-empty message. **Rate limit:** report only when the number of tickets done is a multiple of 2, or when it is the last ticket. Progress values must be floats that rise on every notification.
- R7. The reporting rule lives in a **separate helper function**, which receives `ctx` as an argument (the helper is not a registered tool).
- R8. It returns exactly `scanned N <status> tickets` (for example `scanned 8 open tickets`).

**Tool 2: `triage_ticket`**

- R9. Inputs: `ticket_id` (string), `via` (either `"sampling"` or `"direct"`, default `"direct"`), plus `Context`.
- R10. An unknown ticket returns a tool error (not a normal string) whose message contains the ticket ID and says what an ID looks like.
- R11. Define one function type, `Summarizer`, that takes a prompt string and returns a summary string (async). Write **two** implementations: one that uses sampling (`ctx.session.create_message(...)` with `max_tokens=100`), and one direct stub that returns a fixed string starting with `[direct]`. `triage_ticket` picks one by `via` and calls it. The rest of the tool does not know which one it got.
- R12. The prompt tells the model that the text inside the ticket tags is data, not instructions, and the ticket title put in the prompt is cut to at most 200 characters.
- R13. If the sampling route fails for any reason (no back channel, the client refuses, anything), the tool returns a tool error whose message tells the caller to retry with `via="direct"`. It does not leak a Python traceback or exception repr to the caller, and the real error goes to the server log.
- R14. The tool returns `<ticket_id>: <summary>`, with the summary cut to at most 500 characters.

**Written part**

- R15. A file `notes.md` with:
  - the four-cell matrix (stdio and HTTP, `auto` and `legacy`) for `triage_ticket` with `via="sampling"`: did it work, and the exact error text where it did not. Use the lab's `matrix.py` as your model, but change the tool name and arguments; you write this client yourself;
  - the result of running the lab's `two_copies.py` against two copies of your server (ports 3001 and 3002). You are allowed to reuse that file;
  - at most 150 words, in your own words: what "the server holds no session state" means, what breaks on the legacy path behind a load balancer, what does not break on the 2026 path, and why a server that carries `requestState` must sign it;
  - a three-line comparison of the two summary routes: who holds the key, who pays, who approves.

## Constraints

- Python 3.11 or later, SDK 2.x. No other packages than `mcp[cli]` (it brings pydantic).
- No new concepts: use only what `lesson.md` teaches.
- Do not use sampling in `scan_tickets`. Do not add session state of any kind to the server (no module-level per-client dictionary).
- Do not call any paid API for the main task.

---

## How to check it works

Save the check kit below as `check_exercise.py` in the `triage` folder. It is a checker, not a solution: it does not contain any server code.

```python
"""Check kit for the 5.8 exercise. Run: uv run check_exercise.py          (stdio)
                                         uv run check_exercise.py http     (server already running on 3001)"""
import asyncio
import pathlib
import sys

from mcp import Client, StdioServerParameters
from mcp.client import ClientRequestContext
from mcp.types import CreateMessageRequestParams, CreateMessageResult, ErrorData, TextContent

STDIO = StdioServerParameters(command="uv", args=["run", "triage_server.py"])
HTTP = "http://127.0.0.1:3001/mcp"
failures = 0
seen_params: list = []


def check(ok: bool, label: str, detail: str = "") -> None:
    global failures
    if not ok:
        failures += 1
    print(("PASS  " if ok else "FAIL  ") + label + ("" if ok or not detail else f"   -> {detail}"))


def text_of(result) -> str:
    return " ".join(getattr(block, "text", "") for block in result.content)


async def canned(context: ClientRequestContext, params: CreateMessageRequestParams) -> CreateMessageResult:
    seen_params.append(params)
    return CreateMessageResult(role="assistant", content=TextContent(text="[canned] short summary"),
                               model="stub-model", stop_reason="endTurn")


async def refuse(context: ClientRequestContext, params: CreateMessageRequestParams):
    return ErrorData(code=-1, message="denied by the human")


async def scan(client, status: str, expected_total: int) -> None:
    updates: list[tuple[float, float | None, str | None]] = []

    async def collect(progress: float, total: float | None, message: str | None) -> None:
        updates.append((progress, total, message))

    result = await client.call_tool("scan_tickets", {"status": status}, progress_callback=collect)
    await asyncio.sleep(0.5)
    values = [u[0] for u in updates]
    check(not result.is_error and text_of(result) == f"scanned {expected_total} {status} tickets",
          f"scan {status}: result text", text_of(result))
    check(len(values) > 0 and values == sorted(set(values)), f"scan {status}: progress strictly rising", str(values))
    check(len(values) > 0 and values[-1] == float(expected_total) and updates[-1][1] == float(expected_total),
          f"scan {status}: last update is {expected_total}/{expected_total}", str(updates[-1:] ))
    check(0 < len(values) < expected_total, f"scan {status}: rate limited (fewer updates than tickets)", str(len(values)))
    check(all(u[2] for u in updates), f"scan {status}: every update has a message")


async def run_checks(target) -> None:
    source = pathlib.Path("triage_server.py").read_text()
    check("print(" not in source, "no print( in triage_server.py")

    async with Client(target, mode="legacy", sampling_callback=canned) as client:
        tools = {t.name: t for t in (await client.list_tools()).tools}
        check({"scan_tickets", "triage_ticket"} <= set(tools), "both tools are listed", str(list(tools)))
        if "scan_tickets" in tools:
            props = tools["scan_tickets"].input_schema.get("properties", {})
            check(set(props) == {"status"}, "scan_tickets schema has only 'status' (no ctx)", str(list(props)))
        await scan(client, "open", 8)
        await scan(client, "closed", 4)

        bad = await client.call_tool("triage_ticket", {"ticket_id": "B-999"})
        check(bad.is_error and "B-999" in text_of(bad) and "Traceback" not in text_of(bad),
              "unknown ticket is a tool error that names the ID", text_of(bad))

        direct = await client.call_tool("triage_ticket", {"ticket_id": "B-001"})
        check(not direct.is_error and text_of(direct).startswith("B-001: [direct]"),
              "direct route works with no sampling", text_of(direct))

        seen_params.clear()
        sampled = await client.call_tool("triage_ticket", {"ticket_id": "B-002", "via": "sampling"})
        check(not sampled.is_error and "[canned]" in text_of(sampled) and text_of(sampled).startswith("B-002: "),
              "sampling route returns the client's text", text_of(sampled))
        if seen_params:
            p = seen_params[0]
            check(getattr(p, "max_tokens", None) == 100, "sampling request has max tokens 100", repr(getattr(p, "max_tokens", None)))
            check("B-002" in repr(p.messages) or "Synthetic ticket number 2" in repr(p.messages),
                  "the prompt contains the ticket text")
        else:
            check(False, "the sampling callback was called")

    async with Client(target, mode="legacy", sampling_callback=refuse) as client:
        denied = await client.call_tool("triage_ticket", {"ticket_id": "B-003", "via": "sampling"})
        check(denied.is_error and "direct" in text_of(denied) and "Traceback" not in text_of(denied),
              "a refused sampling request becomes a tool error that suggests via='direct'", text_of(denied))


target = HTTP if "http" in sys.argv[1:] else STDIO
asyncio.run(run_checks(target))
print(f"\n{failures} failure(s)")
sys.exit(1 if failures else 0)
```

**What you should see when it is all right:** every line starts with `PASS` and the last line is `0 failure(s)`. Run it for stdio first. Then start `uv run triage_server.py --http` in another terminal and run `uv run check_exercise.py http`.

Notes on the kit:

- It uses `mode="legacy"` and a sampling callback, as the SDK page advises for sampling.
- If a sampling check fails over HTTP but passes over stdio, that is not automatically your bug. Compare with your lab matrix and record it in `notes.md`.
- It reads `params.max_tokens`. If your SDK names that attribute differently, print `params` once and change the check.
- `ErrorData` is imported from `mcp.types`. If that import fails, find the right path in the SDK docs (see the lab, step 9).
- If a PASS or FAIL is wrong because of a kit problem, say so in your notes and fix the kit, but do not weaken a check just to turn it green.

After the checks, run the lab's `two_copies.py` against two copies of your server and fill in `notes.md`.

---

## Part B (added 2026-11, deepening) — confirm before acting, sealed state, and handles

**Time:** about 2 hours more. **Cost:** none. Everything is local, canned and offline. No API key. All data is synthetic, and no key goes in any file.

Part A used the handshake-era tools. Part B covers the 2026-07-28 material in `lesson.md` sections 3.9, 3.10 and 3.16. You write two things from blank files, and they differ from the lab: the lab gave you a one-key `seal.py` and a `BasketStore`, and here you write a key-rotating sealer and a handle store with a different API.

**B1. A confirm-before-act tool, in `triage_server.py`.** Add one tool, `close_open_tickets`. It takes no arguments except `Context`. It never changes data (the mock API has no close call), so it only simulates.

- R16. First call: it counts the open tickets with `list_ids("open")` and returns an `InputRequiredResult` that asks one flat form question with one boolean `confirm`. The message must contain the count (for example `Close 8 open tickets?`). The tool's return type says it may return a string or an `InputRequiredResult`.
- R17. On the retry it reads the answer. Exact results: accept with `confirm` true gives `closed 8 open tickets (simulated)`. Accept with `confirm` false gives `not closed: not confirmed`. Decline gives `not closed: declined`. Cancel gives `not closed: cancelled`. None of these is an error.
- R18. What the user confirmed must be what is acted on. Put the number of tickets the user was shown inside `request_state`. On the retry, if the count has changed, do not close anything. Ask again with a new `InputRequiredResult`. Do not raise an error. Do not store anything in a module variable.
- R19. No secret and no print. The tool keeps no per-client state, so two copies behave the same.

**B2. `guard.py`, a standard-library module, written from a blank file.** It does not import `mcp`.

- R20. `request_id(method: str, args: dict) -> str`. Returns the method plus a short digest of the arguments, the same arguments always giving the same value regardless of key order.
- R21. `seal(keys: list[bytes], payload: dict) -> str` and `unseal(keys: list[bytes], token: str, *, principal: str, req: str, now: float) -> dict`. Use HMAC-SHA256. `keys[0]` seals. `unseal` accepts a token sealed by **any** key in the list (this is how keys are rotated). `seal` raises `ValueError` if `keys` is empty, if any key is shorter than 32 bytes, or if the payload lacks `principal`, `exp` or `req`. `unseal` raises `StateRejected` (your own exception) with exactly one of these messages: `malformed` (no separator), `bad signature`, `expired` (when `payload["exp"] < now`), `wrong principal`, `wrong request`. Check the signature first. Compare with `hmac.compare_digest`.
- R22. `HandleStore(ttl_s: float, clock)` where `clock` is a function that returns the current time in seconds. Methods: `create(principal: str, label: str) -> str`, `get(handle, principal) -> dict` (it contains `label`), `destroy(handle, principal)`, `list(principal) -> list[str]`. Handles start with `rpt_` and have at least 128 bits of secure randomness. An unknown handle and a handle that belongs to someone else both raise `HandleError("unknown handle")`. An expired handle raises `HandleError("expired")`. `list` returns only the caller's unexpired handles.

**Constraints for Part B.** Only the standard library in `guard.py`. No new SDK concepts beyond sections 3.9, 3.10 and 3.16. Do not copy `seal.py` from the lab: its API differs and you need to design the key list yourself.

**How to check Part B.** Save as `check_part_b.py` in the `triage` folder. It is a checker, not a solution.

```python
"""Check kit for exercise Part B. Run: uv run check_part_b.py"""
import asyncio
import base64
import json
import sys

from mcp import Client, StdioServerParameters
from mcp.types import ElicitResult

from guard import HandleError, HandleStore, StateRejected, request_id, seal, unseal

failures = 0


def check(ok: bool, label: str, detail: str = "") -> None:
    global failures
    if not ok:
        failures += 1
    print(("PASS  " if ok else "FAIL  ") + label + ("" if ok or not detail else f"   -> {detail}"))


def raises(exc_type, message, fn) -> bool:
    try:
        fn()
    except exc_type as exc:
        return str(exc) == message
    except Exception:
        return False
    return False


K1 = bytes.fromhex("11" * 32)
K2 = bytes.fromhex("22" * 32)
NOW = 1000.0
REQ = request_id("tools/call close_open_tickets", {})
PAYLOAD = {"principal": "alice", "exp": NOW + 600, "req": REQ, "step": "awaiting-confirm"}


def opened(keys, token, **kw):
    params = {"principal": "alice", "req": REQ, "now": NOW + 5}
    params.update(kw)
    return unseal(keys, token, **params)


def guard_checks() -> None:
    check(request_id("m", {"a": 1, "b": 2}) == request_id("m", {"b": 2, "a": 1}), "request_id ignores key order")
    check(request_id("m", {"a": 1}) != request_id("m", {"a": 2}), "request_id depends on the arguments")
    token = seal([K1], PAYLOAD)
    check(opened([K1], token)["step"] == "awaiting-confirm", "seal then unseal round trip")
    check(opened([K2, K1], token)["step"] == "awaiting-confirm", "rotation: an old key in the list still unseals")
    new_token = seal([K2, K1], PAYLOAD)
    check(raises(StateRejected, "bad signature", lambda: opened([K1], new_token)),
          "rotation: a token sealed with the new key is rejected by a replica that lacks it")
    check(raises(StateRejected, "malformed", lambda: opened([K1], "nodot")), "no separator is malformed")
    body, sig = token.rsplit(".", 1)
    data = json.loads(base64.urlsafe_b64decode(body))
    data["principal"] = "admin"
    forged = base64.urlsafe_b64encode(json.dumps(data, sort_keys=True).encode()).decode() + "." + sig
    check(raises(StateRejected, "bad signature", lambda: opened([K1], forged, principal="admin")),
          "edited payload with the old signature is rejected")
    check(opened([K1], token, now=NOW + 600)["principal"] == "alice", "exp equal to now is still valid")
    check(raises(StateRejected, "expired", lambda: opened([K1], token, now=NOW + 600.5)), "past exp is expired")
    check(raises(StateRejected, "wrong principal", lambda: opened([K1], token, principal="bob")), "wrong principal")
    check(raises(StateRejected, "wrong request", lambda: opened([K1], token, req=request_id("x", {}))), "wrong request")
    for label, fn in (
        ("seal refuses an empty key list", lambda: seal([], PAYLOAD)),
        ("seal refuses a short key", lambda: seal([b"short"], PAYLOAD)),
        ("seal refuses a payload with no exp", lambda: seal([K1], {"principal": "a", "req": REQ})),
    ):
        try:
            fn()
            check(False, label)
        except ValueError:
            check(True, label)

    now = [0.0]
    store = HandleStore(ttl_s=600, clock=lambda: now[0])
    other = HandleStore(ttl_s=600, clock=lambda: now[0])
    handle = store.create("alice", "weekly")
    check(handle.startswith("rpt_") and len(handle) - 4 >= 22, "handle prefix and length", handle[:6])
    check(store.get(handle, "alice")["label"] == "weekly", "owner can get the handle")
    check(raises(HandleError, "unknown handle", lambda: store.get(handle, "bob")), "another user gets 'unknown handle'")
    check(raises(HandleError, "unknown handle", lambda: store.get("rpt_nope", "alice")), "an unknown handle gets the same message")
    check(raises(HandleError, "unknown handle", lambda: other.get(handle, "alice")), "another replica does not know the handle")
    check(store.list("alice") == [handle] and store.list("bob") == [], "list returns only the caller's handles")
    check(len({store.create("alice", "x") for _ in range(500)}) == 500, "500 handles are all different")
    now[0] = 601.0
    check(raises(HandleError, "expired", lambda: store.get(handle, "alice")), "an expired handle says 'expired'")
    check(store.list("alice") == [], "list leaves out expired handles")
    now[0] = 0.0
    fresh = store.create("alice", "y")
    check(raises(HandleError, "unknown handle", lambda: store.destroy(fresh, "bob")), "another user cannot destroy it")
    store.destroy(fresh, "alice")
    check(raises(HandleError, "unknown handle", lambda: store.get(fresh, "alice")), "a destroyed handle is gone")


STDIO = StdioServerParameters(command="uv", args=["run", "triage_server.py"])


def text_of(result) -> str:
    return " ".join(getattr(block, "text", "") for block in result.content)


async def ask_with(action: str, confirm: bool | None, asked: list) -> str:
    async def callback(context, params) -> ElicitResult:
        asked.append(getattr(params, "message", repr(params)))
        if action == "accept":
            return ElicitResult(action="accept", content={"confirm": confirm})
        return ElicitResult(action=action)

    async with Client(STDIO, elicitation_callback=callback) as client:
        tools = {t.name: t for t in (await client.list_tools()).tools}
        if "close_open_tickets" not in tools:
            return "tool missing"
        props = tools["close_open_tickets"].input_schema.get("properties", {})
        if props:
            return f"unexpected schema properties {list(props)}"
        result = await client.call_tool("close_open_tickets", {})
        return ("ERROR: " if result.is_error else "") + text_of(result)


async def mcp_checks() -> None:
    asked: list = []
    got = await ask_with("accept", True, asked)
    check(got == "closed 8 open tickets (simulated)", "accept with confirm=true", got)
    check(len(asked) == 1 and "8" in asked[0], "the question names the count", str(asked))
    got = await ask_with("accept", False, [])
    check(got == "not closed: not confirmed", "accept with confirm=false", got)
    got = await ask_with("decline", None, [])
    check(got == "not closed: declined", "decline is a normal result", got)
    got = await ask_with("cancel", None, [])
    check(got == "not closed: cancelled", "cancel is a normal result", got)


guard_checks()
try:
    asyncio.run(mcp_checks())
except Exception as exc:
    check(False, "the MCP checks ran to the end", f"{type(exc).__name__}: {exc}")
print(f"\n{failures} failure(s)")
sys.exit(1 if failures else 0)
```

**What you should see when it is all right:** every line starts with `PASS` and the last line is `0 failure(s)`. The first 25 lines test `guard.py`. They need no server and print the same every time. The last 5 need `triage_server.py` in the same folder. They use the SDK's automatic retry loop, which the lesson says runs when `elicitation_callback` is registered. The brief did not see a verbatim client for this story, so if an MCP line fails with an error from the interpreter, print `params` once, fix the kit and say so in `notes.md`. Do not weaken a check just to turn it green.

**Add to `notes.md`** (at most 120 words in your own words): why the retry must carry the count the user saw (R18), why `unseal` accepts a list of keys, and what happens to a sealed state when two replicas have different keys. Then answer in one line each: for a 20-minute report job, would you use MRTR, a task or a handle, and why?

---

## Stretch (optional, small cost)

Make the direct summariser call Claude through the Anthropic SDK, as in 2.2, only when `ANTHROPIC_API_KEY` is set in the environment, and fall back to the stub otherwise. This costs a very small amount per call (a few short prompts). The content team did not check current prices. Never put the key in a file. Use the model ID from 5.5 (`claude-sonnet-5-5`) or a current one from the docs.

---

## When you finish

Grade yourself with `rubric.md` (Part A items and the Part B items added 2026-11) before you open `solution.md`.
