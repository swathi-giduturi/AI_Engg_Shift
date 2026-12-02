Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check script below (`check_data.py`) and the outputs stated for it.

# 5.4 Solo exercise — an on-call handbook server

Build this from blank files. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes.

**Cost:** none. Nothing in this exercise calls a model. You need no API key, no account and no environment variable.

**Before you start.** Work in a project where `mcp[cli]` is installed (the lab's project is fine). Make a new folder for the two files, so that they do not mix with the lab.

---

## Goal

A made-up company has an on-call team. When a service breaks, the engineer on call needs three things fast: the state of the services, the right runbook, and a consistent way to start the incident conversation. A **runbook** is a short written procedure for one known problem.

You will write an MCP server named `Handbook` that offers these through the right building blocks. All data is synthetic and lives in memory. No real system is touched.

The exercise has three parts. Part A is a written decision. Part B is the build. Part C (added 2026-11, deepening) extends the build with a binary resource, completions, paging and change notices.

---

## Part A — Decide first (15 minutes, in writing)

Write this before you read Part B. Create a file named `DECISIONS.md`. For each need below, write the block you choose (tool, direct resource, resource template or prompt), who decides when it is used, and one sentence of reasoning. Where a second block would also be justified, say so and say what it costs.

1. The engineer wants the list of services, and how many are degraded, attached to the chat.
2. The engineer wants the text of one runbook, chosen by service and by runbook name.
3. The system must record that a named person has acknowledged an incident on a service.
4. The team wants one standard way to open an incident conversation, picked from a menu, given a service and a severity.
5. The team wants a standard "write my handover note" request for the end of a shift, for one service.
6. A nightly agent runs with no person present. In the middle of its task it must decide for itself whether it needs a runbook, and fetch it.

The reference answers are in `solution.md`.

---

## Part B — Build it

### Starter data

This is data, not logic. Copy it to the top of a new file named `handbook_data.py`.

```python
SERVICES = {  # synthetic data
    "payments": {"owner": "team-pay", "status": "degraded"},
    "search": {"owner": "team-find", "status": "healthy"},
    "login": {"owner": "team-id", "status": "healthy"},
}

RUNBOOKS = {  # key: (service, slug)
    ("payments", "restart-workers"): (
        "Runbook: restart the payment workers\n"
        "1. Check the queue depth.\n"
        "2. Restart one worker and wait two minutes.\n"
        "3. If the queue shrinks, restart the rest."
    ),
    ("payments", "failover"): (
        "Runbook: fail over payments to the standby\n"
        "1. Confirm the standby is healthy.\n"
        "2. Switch traffic.\n"
        "3. Tell the payments owner."
    ),
    ("search", "reindex"): (
        "Runbook: rebuild the search index\n"
        "1. Pause indexing jobs.\n"
        "2. Start a full reindex.\n"
        "3. Resume jobs when it finishes."
    ),
}

ACKS = []  # acknowledge() appends {"service": ..., "who": ...} here
```

A **slug** is the short name used in an address, such as `restart-workers`.

### R1. `handbook_data.py` — plain Python, no MCP

This file must not import anything from `mcp`. The check script imports it on its own. Add one exception class and five functions.

| Name | What it does |
|---|---|
| `HandbookLookupError` | Your own exception class. Raised when a service or runbook is not in the handbook. |
| `services_overview()` | Returns `{"total": 3, "degraded": 1, "services": ["login", "payments", "search"]}`. Compute it from `SERVICES`. The names are sorted. |
| `runbook_slugs(service)` | Returns the sorted list of slugs for that service. A known service with no runbooks returns `[]`. An unknown service raises `HandbookLookupError`. |
| `runbook_text(service, slug)` | Returns the runbook text. An unknown service or an unknown slug raises `HandbookLookupError`. |
| `parse_severity(value)` | Takes a string. Returns the integer 1, 2, 3 or 4 for the strings `"1"` to `"4"`. Anything else raises `ValueError`. |
| `acknowledge(service, who)` | Appends `{"service": service, "who": who}` to `ACKS` and returns `{"service": service, "acknowledged_by": who}`. An unknown service raises `HandbookLookupError`. An empty `who` raises `ValueError`. Nothing is appended when it raises. |

- Every exception message says what was wrong and what a valid value looks like. "not found" or "invalid" alone is not enough.
- Look runbooks up by key in `RUNBOOKS`. Never build a file path from `service` or `slug`.
- Change `ACKS` in place (`append`). Never reassign it.
- Only `acknowledge` may change any data.

### R2. `server.py` — the MCP layer

Create one `MCPServer("Handbook")`. Each decorated function is thin: it calls a function from `handbook_data.py` and translates errors. Register exactly these five things.

| Kind | Name or URI | Behaviour |
|---|---|---|
| Direct resource | `handbook://services` | Returns the dictionary from `services_overview()`. Its MIME type must show as `application/json`. |
| Resource template | `handbook://{service}/runbooks/{slug}` | Returns the runbook text. A missing service or runbook must give error `-32602`, never empty contents and never `-32603`. |
| Prompt | `start_incident` | Arguments: `service` (required) and `severity` (optional, default `"3"`). Returns a list of three messages. See R3. |
| Prompt | `handover_note` | Argument: `service` (required). Returns a plain string. See R3. |
| Tool | `acknowledge_incident` | Inputs: `service` and `who`. Calls `acknowledge`. On a failure the model could fix, it raises `ToolError`, as in 5.3. |

End the file with the run block from 5.3 (`if __name__ == "__main__": mcp.run(transport="stdio")`).

### R3. The two prompts

`start_incident`

- Set a display title on the decorator: `Start an incident`.
- The description must say what format each argument has, because prompt arguments carry no types.
- Message 1, role `user`: names the service, its current status from `SERVICES`, and the severity as a number.
- Message 2, role `user`: lists the URI of every runbook for that service, in the form `handbook://payments/runbooks/failover`, or says that the service has no runbooks.
- Message 3, role `assistant`: a short pre-filled opening that steers the reply.
- An unknown service or a bad severity must make the request fail. It must not return messages.

`handover_note`

- Returns one string that asks for a handover note for the service and includes its owner and status.
- An unknown service must make the request fail.

### Constraints

- Only the Python standard library and the `mcp` package.
- No `print()` anywhere in `server.py`. It is a stdio server (5.3).
- No secrets and no environment variables. No files, no network.
- No resource function and no prompt function may change any data.
- Do not embed a resource inside a prompt message in this exercise. The lesson shows that code (section 5, Part 4) and lab step 17b practises it, but here naming the URIs in the text is enough and keeps the prompt small.
- Import `ResourceNotFoundError` as you did in lab step 6: `from mcp.server.mcpserver.exceptions import ResourceNotFoundError`. Your installed SDK version may differ; if the import fails, check the "Python SDK: URI templates" page.
- `ToolError` (`from mcp.server.mcpserver.exceptions import ToolError`) and the run block come from 5.3, not from the 5.4 SDK pages.

---

## How to check it works

### Check 1 — `check_data.py` (offline)

This is test scaffolding, not part of your answer. Save it in the same folder and run it.

```python
"""Offline checks for handbook_data.py. No server, no model, no cost."""
import copy

import handbook_data as data


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def raises(exc_type, fn, *args):
    """True if fn(*args) raises exc_type with a message longer than 20 characters."""
    try:
        fn(*args)
    except exc_type as exc:
        return len(str(exc)) > 20
    except Exception:
        return False
    return False


services_before = copy.deepcopy(data.SERVICES)
runbooks_before = dict(data.RUNBOOKS)

# --- 1: services_overview ---
check("1a overview has the right counts and sorted names",
      data.services_overview() == {"total": 3, "degraded": 1,
                                   "services": ["login", "payments", "search"]})

# --- 2: runbook_slugs ---
check("2a slugs for payments are sorted",
      data.runbook_slugs("payments") == ["failover", "restart-workers"])
check("2b a known service with no runbooks gives an empty list",
      data.runbook_slugs("login") == [])
check("2c an unknown service raises HandbookLookupError with a useful message",
      raises(data.HandbookLookupError, data.runbook_slugs, "billing"))

# --- 3: runbook_text ---
check("3a returns the runbook text",
      data.runbook_text("search", "reindex") == data.RUNBOOKS[("search", "reindex")])
for service, slug in [("search", "failover"), ("billing", "reindex"),
                      ("..", "reindex"), ("payments", ""), ("payments", "../failover")]:
    check(f"3b rejects ({service!r}, {slug!r}) with a useful message",
          raises(data.HandbookLookupError, data.runbook_text, service, slug))

# --- 4: parse_severity ---
check("4a '1' and '4' become the integers 1 and 4",
      data.parse_severity("1") == 1 and data.parse_severity("4") == 4
      and isinstance(data.parse_severity("2"), int))
for bad in ["0", "5", "high", "", "2.5", "-1"]:
    check(f"4b rejects severity {bad!r} with a useful message",
          raises(ValueError, data.parse_severity, bad))

# --- 5: reads change nothing ---
check("5a no read function changed any data",
      data.SERVICES == services_before and data.RUNBOOKS == runbooks_before
      and data.ACKS == [])

# --- 6: acknowledge ---
acks = data.ACKS  # keep a handle on the original list
check("6a unknown service raises HandbookLookupError",
      raises(data.HandbookLookupError, data.acknowledge, "billing", "asha"))
check("6b empty who raises ValueError",
      raises(ValueError, data.acknowledge, "payments", ""))
check("6c failed calls appended nothing", data.ACKS == [])
check("6d a good call returns the confirmation",
      data.acknowledge("payments", "asha")
      == {"service": "payments", "acknowledged_by": "asha"})
check("6e a good call appended one record, in place",
      acks == [{"service": "payments", "who": "asha"}] and data.ACKS is acks)
```

```bash
uv run python check_data.py
```

**Pass mark:** 23 lines, and every line starts with `PASS`.

### Check 2 — the server file imports

```bash
uv run python -c "import server"
```

**Pass mark:** it prints nothing. A `ValueError: Mismatch between URI parameters ...` means a placeholder name and a parameter name differ.

Then search `server.py` for `print(`. There must be none.

### Check 3 — the Inspector

```bash
uv run mcp dev server.py
```

Work through this table. Tick a row only when you have seen it.

| # | Do this | Pass when |
|---|---|---|
| 3a | List resources | Exactly one: `handbook://services` |
| 3b | List resource templates | Exactly one: `handbook://{service}/runbooks/{slug}` |
| 3c | Read `handbook://services` | `mimeType` is `application/json`; the text holds `total` 3 and `degraded` 1 |
| 3d | Read `handbook://search/runbooks/reindex` | Text starts with `Runbook: rebuild the search index` |
| 3e | Read `handbook://search/runbooks/failover` | Error code `-32602`. Not empty contents, not `-32603` |
| 3f | Read `handbook://billing/runbooks/reindex` | Error code `-32602` |
| 3g | In the template form, set `service` to `..` and `slug` to `reindex` and read | Error code `-32602`. No runbook text. Write down the message text |
| 3h | Read `handbook://%2Fetc/runbooks/passwd` (or put `%2Fetc` in the `service` field) | Error code `-32602`. No file content. Write down the message text |
| 3i | List prompts | Two: `start_incident` (title `Start an incident`; `service` required, `severity` optional) and `handover_note` (`service` required) |
| 3j | Get `start_incident` with `service` = `payments`, `severity` empty | Three messages: user, user, assistant. Message 1 says degraded and severity 3. Message 2 lists two runbook URIs |
| 3k | Get `start_incident` with `service` = `login`, `severity` = `1` | Message 2 says there are no runbooks |
| 3l | Get `start_incident` with `service` = `payments`, `severity` = `high` | Record what you observe; the expectation is an error and no messages |
| 3m | Get `start_incident` with `service` = `billing` | Record what you observe; the expectation is an error and no messages |
| 3n | Get `start_incident` with `service` empty | Error code `-32602`, or the form refuses to send |
| 3o | Get `handover_note` with `service` = `search` | One message, role `user`, naming `team-find` and `healthy` |
| 3p | List tools | Exactly one: `acknowledge_incident` |
| 3q | Call the tool with `service` = `payments`, `who` = `asha` | A normal result that confirms the acknowledgement |
| 3r | Call the tool with `service` = `billing`, `who` = `asha` | A result marked as an error, with a message that names the valid services |
| 3s | Read `handbook://services` again | The same counts as in 3c. Acknowledging did not change them, and no read changed anything |

For rows 3g and 3h the URI templates page says the path checks run on the decoded value and that a rejected value and an unmatched URI both reach the client as `-32602`; only the exact message text is unverified, so write it down. For rows 3l and 3m the docs checked do not record the outcome or code (the SDK Prompts page does not cover a prompt function that raises). Write down what you see.

### Then grade yourself

Open `rubric.md` and grade your two files and your `DECISIONS.md`. After that, read `solution.md` and compare.

Keep the files. The pattern of a plain data module behind a thin MCP layer is what Lab 5 and topic 5.7 (testing) build on.

---

## Part C — Completions, paging, change notices and a binary resource (added 2026-11, deepening)

Do Part C after Part B passes. Keep the Part B checks passing. Part C counts change: the server now has two direct resources, one template, two prompts and two tools.

**Cost:** none. No model call, no key, no environment variable. All data is synthetic.

Not run by the content team — the check script `check_part_c.py` and its pass mark were written by hand against the reference answer. If a check looks wrong, test it against the spec text in the task before you change your code.

### C1. Add to `handbook_data.py` (still no `mcp` import)

Add `import base64` at the top, then these. The status values are `healthy`, `degraded` and `down`.

| Name | What it does |
|---|---|
| `LOGO_BYTES` | `base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")`. A 1x1 GIF used as a placeholder logo. |
| `suggest_services(prefix, allowed)` | Sorted service names that are in the set `allowed` and start with `prefix`. At most 100. No match gives `[]`. Never raises. |
| `suggest_slugs(service, prefix, allowed)` | Sorted runbook slugs for `service` that start with `prefix`. At most 100. An unknown service, or a service not in `allowed`, gives `[]`. Never raises. |
| `InvalidCursorError` | Your own exception. Stands in for JSON-RPC `-32602`. |
| `list_runbook_uris(cursor=None, page_size=2)` | All runbook URIs, sorted, in the form `handbook://payments/runbooks/failover`, one page at a time. Returns `{"uris": [...], "ttlMs": 300000, "cacheScope": "public"}` plus `"nextCursor"` only when more pages remain. The cursor is an opaque string that you design. `None` means the first page. A cursor this server never issued (an empty string, text that is not a cursor, or one pointing outside the list) raises `InvalidCursorError`. `page_size` below 1 raises `ValueError`. |
| `ChangeBus` | A stand-in for the SDK's subscription bus. `listen(uris)` returns a subscription with an `events` list. `close(sub)` stops it. `publish_updated(uri)` appends `{"method": "notifications/resources/updated", "params": {"uri": uri}}` to each open subscription whose `uris` contain exactly that `uri`. No replay for later subscribers. Publishing with no listener does not raise. |
| `set_status(service, status)` | Sets the status in place and returns `{"service": service, "status": status}`. An unknown service raises `HandbookLookupError`. A status outside the three values raises `ValueError`. Nothing changes when it raises. |

- Every exception message says what was wrong and what a valid value looks like.
- Completion helpers must filter by the caller (`allowed`) and not only by prefix.

### C2. Add to `server.py`

- A direct resource `handbook://logo` that returns `LOGO_BYTES` with the right MIME type (`image/gif`).
- A tool `set_service_status(service, status, ctx)`. It calls `set_status`, raises `ToolError` on a failure the model could fix, and on success calls `await ctx.notify_resource_updated("handbook://services")`. It must be `async def`. The `ctx` parameter is annotated `Context`.
- One `@mcp.completion()` handler. For the template, it completes `service` with `suggest_services` and `slug` with `suggest_slugs` (read the chosen service from `context.arguments`). For the two prompts, it completes `service`. Use a module constant `CALLER_ALLOWED = {"payments", "search"}` for the synthetic caller, who may not see `login`. Anything else returns `None`.
- Keep the handler thin. Do not filter inside the handler. Call the data functions.

### C3. Written answers (add to a new file `DECISIONS_C.md`)

1. Give `ttlMs` and `cacheScope` for the `resources/list` of this server, and for a read of a made-up resource `handbook://me/oncall-shifts` that depends on the signed-in user. One sentence of reason each. (The Python SDK pages checked do not show how to set these, so this part is in writing only.)
2. A client was subscribed to `handbook://services` and was disconnected for a minute while `set_service_status` ran. What did it miss, and what must it do on reconnect?
3. Your server now runs on three replicas behind a load balancer. What happens to subscribers, what makes it hard to notice, and what do you change?
4. A teammate says: "The `login` service is hidden from completions, so it is protected." Give two reasons that is wrong.
5. In Claude Code, what would an engineer type to attach the `restart-workers` runbook, and to start `start_incident` for `payments` at severity 2? Say which parts you have verified and which you have not.

### C4. Check it works

**Check C1 — `check_part_c.py` (offline).** Save it next to `handbook_data.py`.

```python
"""Offline checks for Part C of handbook_data.py. No server, no model, no cost."""
import copy

import handbook_data as data


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def raises(exc_type, fn, *args):
    """True if fn(*args) raises exc_type with a message longer than 20 characters."""
    try:
        fn(*args)
    except exc_type as exc:
        return len(str(exc)) > 20
    except Exception:
        return False
    return False


ALLOWED = {"payments", "search"}
runbooks_before = dict(data.RUNBOOKS)

# --- 1: suggest_services ---
check("1a prefix p gives payments", data.suggest_services("p", ALLOWED) == ["payments"])
check("1b empty prefix gives every allowed name, sorted",
      data.suggest_services("", ALLOWED) == ["payments", "search"])
check("1c a restricted service is never suggested", data.suggest_services("l", ALLOWED) == [])
check("1d no match is an empty list, not an error", data.suggest_services("zzz", ALLOWED) == [])

# --- 2: suggest_slugs ---
check("2a all slugs for payments, sorted",
      data.suggest_slugs("payments", "", ALLOWED) == ["failover", "restart-workers"])
check("2b prefix re gives restart-workers",
      data.suggest_slugs("payments", "re", ALLOWED) == ["restart-workers"])
check("2c an unknown service gives an empty list",
      data.suggest_slugs("billing", "", ALLOWED) == [])
check("2d a service the caller may not see gives an empty list",
      data.suggest_slugs("payments", "", {"search"}) == [])
saved = copy.deepcopy(data.SERVICES)
data.SERVICES.update({f"svc{n:03d}": {"owner": "x", "status": "healthy"} for n in range(150)})
many = data.suggest_services("svc", set(data.SERVICES))
data.SERVICES.clear()
data.SERVICES.update(saved)
check("2e at most 100 values, sorted", len(many) == 100 and many == sorted(many))

# --- 3: list_runbook_uris ---
page1 = data.list_runbook_uris()
check("3a first page has 2 URIs and a nextCursor string",
      len(page1["uris"]) == 2 and isinstance(page1.get("nextCursor"), str))
page2 = data.list_runbook_uris(page1["nextCursor"])
check("3b last page has 1 URI and no nextCursor",
      len(page2["uris"]) == 1 and "nextCursor" not in page2)
check("3c the pages together hold every runbook URI once, sorted",
      page1["uris"] + page2["uris"] == [
          "handbook://payments/runbooks/failover",
          "handbook://payments/runbooks/restart-workers",
          "handbook://search/runbooks/reindex",
      ])
check("3d each page has an integer ttlMs of 0 or more and cacheScope public",
      all(isinstance(p["ttlMs"], int) and p["ttlMs"] >= 0 and p["cacheScope"] == "public"
          for p in (page1, page2)))
check("3e bad cursors raise InvalidCursorError with a useful message",
      all(raises(data.InvalidCursorError, data.list_runbook_uris, bad)
          for bad in ["", "garbage", "!!!"]))
check("3f page_size 0 raises ValueError", raises(ValueError, data.list_runbook_uris, None, 0))
check("3g paging changed no data", data.RUNBOOKS == runbooks_before)

# --- 4: ChangeBus ---
bus = data.ChangeBus()
sub = bus.listen(["handbook://services"])
bus.publish_updated("handbook://services/extra")
check("4a only an exact URI matches", sub.events == [])
bus.publish_updated("handbook://services")
check("4b a match gives one notice that holds only the uri",
      sub.events == [{"method": "notifications/resources/updated",
                      "params": {"uri": "handbook://services"}}])
bus.close(sub)
bus.publish_updated("handbook://services")
check("4c a closed subscription gets nothing more", len(sub.events) == 1)
sub2 = bus.listen(["handbook://services"])
check("4d a new subscription gets no replay of missed events", sub2.events == [])
try:
    bus.publish_updated("handbook://nobody")
    quiet = True
except Exception:
    quiet = False
check("4e publishing to nobody does not raise", quiet)

# --- 5: set_status ---
before = copy.deepcopy(data.SERVICES)
check("5a unknown service raises HandbookLookupError",
      raises(data.HandbookLookupError, data.set_status, "billing", "down"))
check("5b a bad status raises ValueError", raises(ValueError, data.set_status, "search", "broken"))
check("5c failed calls changed nothing", data.SERVICES == before)
check("5d a good call returns the result and changes the data in place",
      data.set_status("search", "down") == {"service": "search", "status": "down"}
      and data.SERVICES["search"]["status"] == "down")
data.set_status("search", "healthy")
data.set_status("login", "degraded")
two = data.services_overview()["degraded"]
data.set_status("login", "healthy")
check("5e the overview is computed live", two == 2 and data.services_overview()["degraded"] == 1)

# --- 6: the logo ---
check("6a LOGO_BYTES is a GIF", data.LOGO_BYTES[:6] == b"GIF89a")
```

```bash
uv run python check_part_c.py
```

**Pass mark:** 27 lines, and every line starts with `PASS`. Part B's `check_data.py` must still show 23 `PASS` lines.

**Check C2 — import.** `uv run python -c "import server"` prints nothing. Search `server.py` for `print(`. There must be none.

**Check C3 — the Inspector.** Run `uv run mcp dev server.py` and tick a row only when you have seen it.

| # | Do this | Pass when |
|---|---|---|
| 3t | List resources | Two: `handbook://services` and `handbook://logo` |
| 3u | Read `handbook://logo` | One item with a `blob` and `mimeType` `image/gif`. No `text` |
| 3v | List tools | Two: `acknowledge_incident` and `set_service_status` |
| 3w | Call `set_service_status` with `payments` and `healthy` | A normal result. No error, though nobody is subscribed |
| 3x | Read `handbook://services` | `degraded` is now 0 |
| 3y | Call `set_service_status` with `payments` and `broken` | A result marked as an error that names the three valid statuses |
| 3z | (optional) Try completions in the template form, if your Inspector has a place for them | `service` offers only `payments` and `search`. Write down what you see, or that there is no such control |

For row 3z the content team did not check whether the Inspector exercises completions or subscriptions.

### Then grade yourself

Grade Part C with the Part C section of `rubric.md`, then compare with `solution.md`, Part C.
