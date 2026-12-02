Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_client.py`, `check_offline.py`) and the outputs stated for it.

# 2.8 Solo exercise — a research-notes agent with a cost report

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the offline checks, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours.

**Cost.** Checks 1 to 5 use a scripted fake client and cost nothing. Check 6 makes real runs: one short run with up to 2 web searches (about $0.02 in search fees at $10 per 1,000, plus tokens) and one two-request tool search comparison (tokens only). Read the cost warning at the top of `lab.md` again before check 6. If your account has no credit or web search is disabled, skip the first command of check 6.

**Before you start.** Activate your lab virtual environment. `research_agent.py` imports `anthropic`, so the package must be installed even for the free offline checks. The offline checks need no API key.

---

## Goal

Write a small agent that researches a question with web search, can do arithmetic with code execution, saves notes through one client tool, and reports exactly what the run cost. A second part builds a 50-tool set for tool search and measures the saving.

All data is synthetic. The notes live in an in-memory list.

---

## Requirements

### R1. Module layout

`research_agent.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `NOTES` | A list. The note tool appends `{"title": ..., "text": ...}`. Change it in place. Never reassign it. |
| `CLIENT_TOOLS` | A list with one tool definition: `notes_save_note`. |
| `SERVER_TOOLS` | A list with two server tool definitions: web search and code execution. |
| `TOOLS` | `CLIENT_TOOLS + SERVER_TOOLS`. |
| `MAX_REQUESTS` | An integer, 8. It counts every request to the model, including `pause_turn` continuations. |
| `run_tool(name, tool_input)` | The client tool dispatcher. Returns a dictionary. Raises an exception on any failure. |
| `estimate_cost(usage)` | Returns the cost in US dollars for one response's `usage`. |
| `find_search_errors(content)` | Returns a list of `error_code` strings found in web search result blocks. |
| `run_agent(task, client, tools=None)` | Runs the loop. `tools=None` means use `TOOLS`. Returns a report dictionary (R5). |
| `build_tool_set(n=50)` | Part B. Returns the tool list for a tool search request. |
| `compare_tool_tokens(client, n=50)` | Part B. Returns `(input_tokens_without, input_tokens_with)`. |

Do not create the client inside `run_agent`. When the file is run as a script it creates `anthropic.Anthropic()`. `python research_agent.py "task text"` runs `run_agent` and prints the report. `python research_agent.py --compare` runs `compare_tool_tokens` and prints the two numbers.

### R2. Tool definitions (Part A)

- `notes_save_note`: inputs `title` (string, 1 to 100 characters) and `text` (string, 1 to 2,000 characters). Returns `{"saved": <title>}`. Write the `input_schema` by hand with `required` listing both. The `description` has at least 3 sentences: what it does, when to use it and when not to, what each parameter means, one caveat.
- Web search: `web_search_20250305`, name `web_search`, `max_uses` between 1 and 3.
- Code execution: `code_execution_20250825`, name `code_execution`.
- Server tool definitions contain only `type`, `name` and options such as `max_uses`. No `input_schema`, no `description`.

### R3. The client tool does not trust its input

`run_tool` raises an exception, with a message that says what went wrong and what to try, for: a missing `title` or `text`, a value that is not a string, an empty or too-long value, and an unknown tool name. Nothing is saved when it raises.

### R4. The loop (Part A)

- Written by hand. No SDK tool runner.
- Send the same `tools` on every request.
- Decide from `stop_reason` and block `type` only, never from the wording of a text block.
- `end_turn`: finish. `max_tokens`: stop and say it was cut off. `refusal`: stop and say it was refused.
- `pause_turn`: append `response.content` unchanged as an `assistant` message, add no user message, and send again.
- `tool_use`: build one `tool_result` for each block whose `type` is `"tool_use"`, and only for those. Never answer a `server_tool_use` block. A failed tool gets `is_error: true` and the exception message. Append the assistant message (`response.content`, unchanged), then one `user` message holding only the `tool_result` blocks. This must also work in a mixed turn, where a `server_tool_use` block has no result block yet.
- If `stop_reason` is `tool_use` but there is no client `tool_use` block to answer, stop with status `stopped` and do not send an empty user message.
- Any other stop reason: status `stopped`.
- Print one trace line per request: the request number, the stop reason and the block types.

### R5. Report and cost

`run_agent` returns a dictionary with these keys:

| Key | Meaning |
|---|---|
| `status` | `"done"`, `"stopped"`, `"cut_off"` or `"refused"` |
| `text` | All `text` blocks of the last response, joined (empty string if none) |
| `requests` | Number of requests made |
| `web_searches` | Total of `usage.server_tool_use.web_search_requests` over all requests |
| `cost_usd` | Sum of `estimate_cost` over all requests |
| `search_errors` | All error codes found by `find_search_errors`, over all requests |

`estimate_cost(usage)` uses the `claude-sonnet-5-5` prices from the lesson: $2 per million input tokens, $10 per million output tokens, plus $10 per 1,000 searches. It must work when `usage.server_tool_use` is missing or `None`. Ignore code execution container time (it is inside the free allowance for this exercise) and ignore caching; say so in a comment.

`find_search_errors` looks inside `web_search_tool_result` blocks. A block whose `content` has type `web_search_tool_result_error` gives its `error_code`. A block whose `content` is a list of results gives nothing.

### R6. Part B: the tool set

- `build_tool_set(n)` returns a list for a tool search request: one `tool_search_tool_regex_20251119` search tool (name `tool_search_tool_regex`, never deferred), then `n` fake tools named `crm_action_0` to `crm_action_{n-1}`, each with a `record_id` string input. Exactly 3 of the `n` tools are not deferred; the rest have `defer_loading: True`. All `n` definitions are in the list. None has `cache_control`.
- `build_tool_set(n)` raises `ValueError` with a clear message if `n < 10` (tool search is for 10 or more tools) or `n > 100`.
- `run_tool` also handles any `crm_action_<i>` with `i` from 0 to 99, taking `record_id` (a non-empty string) and returning `{"status": "done", "action": <name>, "record_id": <id>}`.
- `compare_tool_tokens(client, n)` sends the request "Run crm_action_42 on record R-9." twice with `max_tokens=512`: once with the plain `n` tools (no search tool, no `defer_loading`), once with `build_tool_set(n)`. It returns the two `usage.input_tokens` values, plain first.

---

## Part C (added 2026-11, deepening): the deeper tools in `builtin_tools.py`

Part C is a second file, `builtin_tools.py`. It is entirely offline: no API key, no cost. It needs `ptc_fake.py` from lab Step 13 in the same folder (copy it; do not change it). Do not copy your lab files and rename them: Part C asks for more than the lab did (several round trips, deadlines, a class with more commands). **Extra time:** about 90 minutes.

All data is synthetic.

### R7. A programmatic tool calling loop that survives real conditions

`run_ptc(client, task, tools, handlers, max_round_trips=6, tool_deadline=1.0)`:

- `tools` is sent unchanged on every request. `handlers` maps a tool name to a function that takes the input dictionary and returns a **string**.
- Carry the container: save `response.container.id` whenever the response has one, and send it as the top-level `container` field on every later request. Do not send the field on the first request.
- Decide only from `stop_reason` and block `type`. `end_turn`: status `done`. `pause_turn`: append `response.content` unchanged as an `assistant` message, add no user message, send again. `tool_use`: answer **every** `tool_use` block, in one user message that holds only `tool_result` blocks. Any other stop reason: status `stopped`.
- The `server_tool_use` block that holds Claude's code never gets a result.
- A handler that raises gives the content `"Error: " + str(exc)`. An unknown tool name gives `"Error: unknown tool 'NAME'"`. A handler that has not answered within `tool_deadline` seconds gives `"Error: tool did not answer within SECONDS seconds. Try a smaller request."` where SECONDS is the `tool_deadline` value. Use a worker thread, and do not wait for a stuck one. Content is always a string. Do not set `is_error` (the programmatic calling page shows errors as plain content).
- If `stop_reason` is `tool_use` but there is nothing to answer, stop with status `stopped` and do not send an empty user message.
- At most `max_round_trips` requests, counting `pause_turn` continuations. Hitting the cap gives status `stopped`.
- Returns a dictionary: `status`, `text` (all `text` blocks of the last response, joined), `round_trips`, `container_id` (or `None`), `tool_calls` (a list of `(tool name, "ok" or "error")` tuples, in order).

### R8. A safe text editor

`SafeEditor(root, max_characters=None)` with a method `handle(inp)` that returns `(text, is_error)`. It must never raise for bad input.

- Every path is resolved under `root`: a leading `/` is stripped, the path is resolved, and containment is checked. Anything outside (including `../` and a symlink that points out) returns `("Error: Permission denied. Cannot write to file.", True)` and touches nothing.
- `view`: a file returns its text. An optional `view_range` of two 1-indexed integers returns those lines, with `-1` as the end meaning to the end of the file. A directory returns its entry names sorted, one per line, each followed by `"\n"`. A missing path returns `("Error: File not found", True)`. If `max_characters` is set and the text is longer, return the first `max_characters` characters followed by `"\n[truncated]"`.
- `create`: writes a new file and any missing parent folders. If the path already exists, return an error and change nothing.
- `str_replace`: needs exactly one match. No match returns an error whose text contains `No match found`. More than one returns an error whose text contains `Found N matches` (N is the count). On success, write `<name>.backup` with the old text first, then edit.
- `insert`: `insert_line` must be an integer from 0 to the number of lines; 0 inserts at the start. Anything else returns an error.
- A missing `path`, a missing required parameter, or an unknown command returns an error tuple. No exception.

### R9. Getting generated files out

`collect_output_files(content)` takes a response's `content` list and returns the `file_id` strings from every `bash_code_execution_tool_result` block whose `content` has type `bash_code_execution_result` (the `file_id` of each entry in that result's `content` list), in order. Error variants, other block types and empty lists give nothing.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from `ANTHROPIC_API_KEY`. It never appears in a file, a print or an error message.
- Use `tool_choice` at its default. Do not force a tool.
- No real network calls other than the Claude API. No real systems. No real secrets anywhere in the conversation.
- Use `claude-sonnet-5-5`.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

Test scaffolding, not part of your answer. Copy it into the same folder. It is a scripted stand-in for the Anthropic client. It returns the responses you give it, in order. It copies some API rules: every client `tool_use` must be answered by a `tool_result` in the next message; that message holds only `tool_result` blocks; no `tool_result` may answer a `srvtoolu_` id; and a server tool used in the history must still be in `tools` (this last check is stricter than the documented rule, which covers only a server tool that is still waiting). In other ways it checks less than the real API does.

```python
"""Scripted stand-in for the Anthropic client. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace as NS


def text(value):
    return NS(type="text", text=value)


def call(call_id, name, **tool_input):
    return NS(type="tool_use", id=call_id, name=name, input=tool_input)


def server_call(call_id, name, **tool_input):
    return NS(type="server_tool_use", id=call_id, name=name, input=tool_input)


def search_result(call_id, n=2):
    items = [NS(type="web_search_result", url=f"https://example.test/{i}", title=f"Page {i}")
             for i in range(n)]
    return NS(type="web_search_tool_result", tool_use_id=call_id, content=items)


def search_error(call_id, code):
    return NS(type="web_search_tool_result", tool_use_id=call_id,
              content=NS(type="web_search_tool_result_error", error_code=code))


def tool_search_result(call_id, *names):
    refs = [NS(type="tool_reference", tool_name=n) for n in names]
    return NS(type="tool_search_tool_result", tool_use_id=call_id,
              content=NS(type="tool_search_tool_search_result", tool_references=refs))


def make_usage(inp=100, out=50, searches=0, code=0):
    return NS(input_tokens=inp, output_tokens=out,
              server_tool_use=NS(web_search_requests=searches, code_execution_requests=code))


def reply(stop_reason, *blocks, usage=None):
    return NS(stop_reason=stop_reason, content=list(blocks), usage=usage or make_usage())


class FakeMessages:
    def __init__(self, script, repeat_last):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.calls = 0
        self.tools_log = []        # the tools list of every request
        self.last_messages = None  # snapshot of the messages of the latest request

    def create(self, **kwargs):
        if self.calls >= 50:
            raise RuntimeError("Simulated runaway: 50 model calls in one run. "
                               "With the real API this would still be spending money.")
        messages = kwargs["messages"]
        tools = kwargs.get("tools") or []
        self._check(messages, tools)
        self.tools_log.append(tools)
        self.last_messages = list(messages)
        index = min(self.calls, len(self.script) - 1) if self.repeat_last else self.calls
        if index >= len(self.script):
            raise RuntimeError("The script has no more replies: your code made an extra request.")
        self.calls += 1
        return self.script[index]

    def _check(self, messages, tools):
        names = [t.get("name") for t in tools]
        for pos, message in enumerate(messages):
            if message["role"] not in ("user", "assistant"):
                raise RuntimeError(f"Simulated 400: there is no role {message['role']!r}")
            if message["role"] != "assistant" or isinstance(message["content"], str):
                continue
            blocks = message["content"]
            # NOTE: this check is stricter than the documented API rule. The docs describe
            # this 400 only for a server tool that is still waiting (a paused turn ending in an
            # unrun server_tool_use, or a mixed-turn resume). The fake rejects it for any history.
            # Sending the same tools on every request is the safe practice either way.
            for b in blocks:
                if getattr(b, "type", None) == "server_tool_use" and b.name not in names:
                    raise RuntimeError(
                        f"Simulated 400: a server tool was used but no {b.name} tool was provided")
            wanted = [b.id for b in blocks if getattr(b, "type", None) == "tool_use"]
            if not wanted:
                continue
            following = messages[pos + 1]["content"] if pos + 1 < len(messages) else None
            if not isinstance(following, list):
                raise RuntimeError("Simulated 400: tool_use ids were found without tool_result "
                                   "blocks immediately after: " + ", ".join(wanted))
            for item in following:
                if not (isinstance(item, dict) and item.get("type") == "tool_result"):
                    raise RuntimeError("Simulated 400: the message after tool_use blocks must "
                                       "hold only tool_result blocks")
                if str(item.get("tool_use_id", "")).startswith("srvtoolu_"):
                    raise RuntimeError("Simulated 400: a tool_result was sent for a server tool id")
            answered = [i.get("tool_use_id") for i in following]
            missing = [i for i in wanted if i not in answered]
            if missing:
                raise RuntimeError("Simulated 400: tool_use ids were found without tool_result "
                                   "blocks immediately after: " + ", ".join(missing))


class FakeClient:
    def __init__(self, script, repeat_last=False):
        self.messages = FakeMessages(script, repeat_last)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for research_agent.py. No API calls, no cost."""
import json

import research_agent as agent
from fake_client import (FakeClient, call, make_usage, reply, search_error,
                         search_result, server_call, text, tool_search_result)

SAVE = "notes_save_note"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def same_tools(fake):
    log = fake.messages.tools_log
    return len(log) > 0 and all(t == log[0] for t in log)


# --- Check 1: tool definitions ---
srv = {t.get("type"): t for t in agent.SERVER_TOOLS}
ws = srv.get("web_search_20250305", {})
check("1a web search definition", ws.get("name") == "web_search")
check("1b web search capped with max_uses 1 to 3",
      isinstance(ws.get("max_uses"), int) and 1 <= ws["max_uses"] <= 3)
check("1c code execution definition",
      srv.get("code_execution_20250825", {}).get("name") == "code_execution")
check("1d server tools carry no input_schema or description",
      all("input_schema" not in t and "description" not in t for t in agent.SERVER_TOOLS))
check("1e one client tool, TOOLS is client + server",
      [t["name"] for t in agent.CLIENT_TOOLS] == [SAVE]
      and agent.TOOLS == agent.CLIENT_TOOLS + agent.SERVER_TOOLS)
note_tool = agent.CLIENT_TOOLS[0]
check("1f note tool: schema with required, description of several sentences",
      note_tool["input_schema"]["type"] == "object"
      and sorted(note_tool["input_schema"].get("required", [])) == ["text", "title"]
      and note_tool["description"].count(".") >= 3)

# --- Check 2: the client tool function ---
agent.NOTES.clear()
out = agent.run_tool(SAVE, {"title": "Python", "text": "3.x is current"})
check("2a saves a note and returns saved", out == {"saved": "Python"} and len(agent.NOTES) == 1)
bad = [
    (SAVE, {"text": "x"}), (SAVE, {"title": "t"}), (SAVE, {"title": "", "text": "x"}),
    (SAVE, {"title": "t", "text": 5}), (SAVE, {"title": "t" * 101, "text": "x"}),
    (SAVE, {"title": "t", "text": "x" * 2001}), ("shell_exec", {"cmd": "ls"}),
]
for name, tool_input in bad:
    try:
        agent.run_tool(name, tool_input)
        check(f"2b rejects {name} {str(tool_input)[:30]}", False)
    except Exception as exc:
        check(f"2b rejects {name} {str(tool_input)[:30]} with a useful message", len(str(exc)) > 20)
check("2c bad input saved nothing", len(agent.NOTES) == 1)

# --- Check 3: cost ---
U = make_usage
check("3a 1M input tokens cost $2",
      abs(agent.estimate_cost(U(inp=1_000_000, out=0)) - 2.0) < 1e-9)
check("3b 100k output tokens cost $1",
      abs(agent.estimate_cost(U(inp=0, out=100_000)) - 1.0) < 1e-9)
check("3c 3 searches cost $0.03",
      abs(agent.estimate_cost(U(inp=0, out=0, searches=3)) - 0.03) < 1e-9)
check("3d works when server_tool_use is None",
      abs(agent.estimate_cost(type("X", (), {"input_tokens": 1_000_000, "output_tokens": 0,
                                             "server_tool_use": None})()) - 2.0) < 1e-9)

# --- Check 4: the loop ---
# 4a: pause_turn, then the answer
agent.NOTES.clear()
first = reply("pause_turn", text("Looking."), server_call("srvtoolu_1", "web_search", query="python"),
              search_result("srvtoolu_1"), usage=U(inp=1000, out=500, searches=1))
fake = FakeClient([first, reply("end_turn", text("Python is current."),
                                usage=U(inp=1000, out=500, searches=1))])
report = agent.run_agent("task", fake)
check("4a status done and the final text", report["status"] == "done" and report["text"] == "Python is current.")
check("4a two requests", fake.messages.calls == 2 and report["requests"] == 2)
check("4a continuation is just the user task plus the paused content, unchanged",
      len(fake.messages.last_messages) == 2 and fake.messages.last_messages[1]["role"] == "assistant"
      and fake.messages.last_messages[1]["content"] is first.content)
check("4a same tools on every request", same_tools(fake))
check("4a counted 2 searches", report["web_searches"] == 2)
check("4a cost is 2 x (0.002 + 0.005 + 0.01) = $0.034", abs(report["cost_usd"] - 0.034) < 1e-9)

# 4b: mixed turn: a server_tool_use with no result yet, plus a client call
agent.NOTES.clear()
fake = FakeClient([
    reply("tool_use", server_call("srvtoolu_2", "web_search", query="x"),
          call("toolu_1", SAVE, title="Note", text="body")),
    reply("end_turn", text("Saved.")),
])
report = agent.run_agent("task", fake)
last = fake.messages.last_messages
check("4b mixed turn: one tool_result only, for the client id",
      len(last) == 3 and len(last[2]["content"]) == 1
      and last[2]["content"][0]["tool_use_id"] == "toolu_1")
check("4b note saved, status done", len(agent.NOTES) == 1 and report["status"] == "done")
check("4b same tools on every request", same_tools(fake))

# 4c: a model that never stops pausing
fake = FakeClient([reply("pause_turn", server_call("srvtoolu_3", "web_search", query="x"),
                         search_result("srvtoolu_3"))], repeat_last=True)
report = agent.run_agent("task", fake)
check("4c stopped at MAX_REQUESTS requests", fake.messages.calls == agent.MAX_REQUESTS)
check("4c status stopped", report["status"] == "stopped")

# 4d: the client tool fails
agent.NOTES.clear()
fake = FakeClient([reply("tool_use", call("toolu_1", SAVE, title="", text="x")),
                   reply("end_turn", text("Could not save."))])
report = agent.run_agent("task", fake)
block = fake.messages.last_messages[2]["content"][0]
check("4d failure went back with is_error and the right id",
      block.get("is_error") is True and block.get("tool_use_id") == "toolu_1")
check("4d loop survived, nothing saved", report["status"] == "done" and agent.NOTES == [])

# 4e: a search error inside an HTTP 200 response
fake = FakeClient([reply("end_turn", server_call("srvtoolu_4", "web_search", query="x"),
                         search_error("srvtoolu_4", "max_uses_exceeded"), text("Search was refused."))])
report = agent.run_agent("task", fake)
check("4e search error code surfaced in the report",
      report["search_errors"] == ["max_uses_exceeded"] and report["status"] == "done")
check("4e find_search_errors ignores normal results",
      agent.find_search_errors([search_result("srvtoolu_5")]) == [])

# 4f: other stop reasons
check("4f max_tokens", agent.run_agent("t", FakeClient([reply("max_tokens", text("The"))]))["status"] == "cut_off")
check("4f refusal", agent.run_agent("t", FakeClient([reply("refusal")]))["status"] == "refused")
check("4f tool_use with no client call is stopped, no empty user message",
      agent.run_agent("t", FakeClient([reply("tool_use", text("hm"))]))["status"] == "stopped")

# --- Check 5: tool search (Part B) ---
tools = agent.build_tool_set(50)
search = [t for t in tools if str(t.get("type", "")).startswith("tool_search_tool")]
mine = [t for t in tools if "input_schema" in t]
check("5a 1 search tool (regex, not deferred) plus 50 definitions",
      len(tools) == 51 and len(search) == 1
      and search[0]["type"] == "tool_search_tool_regex_20251119"
      and search[0]["name"] == "tool_search_tool_regex" and not search[0].get("defer_loading"))
check("5b exactly 3 loaded, 47 deferred",
      sum(1 for t in mine if not t.get("defer_loading")) == 3
      and sum(1 for t in mine if t.get("defer_loading") is True) == 47)
check("5c names crm_action_0..49, unique, no cache_control",
      sorted(t["name"] for t in mine) == sorted(f"crm_action_{i}" for i in range(50))
      and not any("cache_control" in t for t in tools))
for n in (3, 101):
    try:
        agent.build_tool_set(n)
        check(f"5d build_tool_set({n}) raises ValueError", False)
    except ValueError as exc:
        check(f"5d build_tool_set({n}) raises ValueError with a message", len(str(exc)) > 20)
check("5e run_tool runs a crm action",
      agent.run_tool("crm_action_42", {"record_id": "R-9"})
      == {"status": "done", "action": "crm_action_42", "record_id": "R-9"})
for name, tool_input in [("crm_action_100", {"record_id": "R"}), ("crm_action_1", {"record_id": ""})]:
    try:
        agent.run_tool(name, tool_input)
        check(f"5f rejects {name} {tool_input}", False)
    except Exception:
        check(f"5f rejects {name} {tool_input}", True)
fake = FakeClient([
    reply("tool_use", server_call("srvtoolu_9", "tool_search_tool_regex", pattern="crm_action_42"),
          tool_search_result("srvtoolu_9", "crm_action_42"),
          call("toolu_7", "crm_action_42", record_id="R-9")),
    reply("end_turn", text("Done.")),
])
report = agent.run_agent("task", fake, tools=agent.build_tool_set(50))
last = fake.messages.last_messages
check("5g discovered tool run, one tool_result, search block not answered",
      report["status"] == "done" and len(last[2]["content"]) == 1
      and last[2]["content"][0]["tool_use_id"] == "toolu_7")
fake = FakeClient([reply("end_turn", text("ok"), usage=make_usage(inp=3000)),
                   reply("end_turn", text("ok"), usage=make_usage(inp=900))])
check("5h compare_tool_tokens returns (plain, with search)",
      agent.compare_tool_tokens(fake, 50) == (3000, 900) and fake.messages.calls == 2)
plain_tools, search_tools = fake.messages.tools_log
check("5h the plain request has 50 tools and no search tool, no defer_loading",
      len(plain_tools) == 50 and not any("defer_loading" in t for t in plain_tools))
check("5h the search request has 51 tools", len(search_tools) == 51)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the error:

- `Simulated 400: a tool_result was sent for a server tool id` means your loop answered a `srvtoolu_` block.
- `Simulated 400: the message after tool_use blocks must hold only tool_result blocks` means you added text or another block to the results message.
- `Simulated 400: a server tool was used but no web_search tool was provided` means you changed `tools` between requests.
- `The script has no more replies` means your code made a request it should not have made (for example, treating `pause_turn` as `tool_use`, or continuing after `end_turn`).
- `Simulated runaway: 50 model calls` means nothing stopped your loop.

### Check 6 — real runs (small cost)

First command (web search, up to 2 searches, roughly $0.02 in search fees plus tokens):

```bash
python research_agent.py "Search the web for the latest stable Python version. Use code execution to compute 3.5% of 12,480. Save one note with the version and the result."
```

Expected: one trace line per request, with block types such as `server_tool_use` and `web_search_tool_result`. A report with `status` of `done`, `web_searches` of 1 or 2 (never more than your `max_uses` per turn), a `cost_usd` figure, an empty `search_errors` list in the normal case, and one entry in `NOTES`. Compare `web_searches / 1000 * 10` with the search part of your `cost_usd`. Then compare `cost_usd` with the amount your Console usage page shows for this run. They will not match to the cent (the console may round, and you ignored container time), but they should be close. Write down the gap.

Second command (tokens only, 2 requests):

```bash
python research_agent.py --compare
```

Expected: two numbers, the second smaller. Write both down and the difference.

### Check 7 (added 2026-11, deepening) — Part C, offline

Copy this into the same folder as `builtin_tools.py` and `ptc_fake.py`. It needs no API key and costs nothing.

```python
"""Offline checks for builtin_tools.py (Part C). No API calls, no cost."""
import os
import pathlib
import tempfile
import time
from types import SimpleNamespace as NS

import builtin_tools as bt
from ptc_fake import FakePTCClient, code_result, ptc_call, reply, server_code, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


TOOLS = [
    {"type": "code_execution_20260120", "name": "code_execution"},
    {"name": "lookup", "description": "Look up a key. Returns JSON text.",
     "input_schema": {"type": "object", "properties": {"key": {"type": "string"}},
                      "required": ["key"]},
     "allowed_callers": ["code_execution_20260120"]},
]
HANDLERS = {"lookup": lambda inp: '{"value": "' + inp["key"] + '"}'}


def first(*calls):
    return reply("tool_use", server_code("srvtoolu_1", "code"), *calls, container="c1")


# P1: two round trips, parallel calls in the first
fake = FakePTCClient([
    first(ptc_call("toolu_1", "lookup", "srvtoolu_1", key="a"),
          ptc_call("toolu_2", "lookup", "srvtoolu_1", key="b")),
    reply("tool_use", ptc_call("toolu_3", "lookup", "srvtoolu_1", key="c"), container="c1"),
    reply("end_turn", code_result("srvtoolu_1", "ok"), text("All three found."), container="c1"),
])
r = bt.run_ptc(fake, "task", TOOLS, HANDLERS)
check("P1 status done and the final text", r["status"] == "done" and r["text"] == "All three found.")
check("P1 three requests, container c1", fake.calls == 3 and r["round_trips"] == 3
      and r["container_id"] == "c1")
check("P1 container sent on every request except the first", fake.containers_sent == [None, "c1", "c1"])
check("P1 three ok calls in order", r["tool_calls"] == [("lookup", "ok")] * 3)

# P2: the handler raises
def boom(inp):
    raise ValueError("bad key")


fake = FakePTCClient([first(ptc_call("toolu_1", "lookup", "srvtoolu_1", key="x")),
                      reply("end_turn", text("Handled."), container="c1")])
r = bt.run_ptc(fake, "task", TOOLS, {"lookup": boom})
check("P2 error text went back as a string", fake.last_messages[-1]["content"][0]["content"] == "Error: bad key")
check("P2 run finished, call marked error", r["status"] == "done" and r["tool_calls"] == [("lookup", "error")])

# P3: the handler is too slow
def slow(inp):
    time.sleep(0.5)
    return "[]"


fake = FakePTCClient([first(ptc_call("toolu_1", "lookup", "srvtoolu_1", key="x")),
                      reply("end_turn", text("Timed out."), container="c1")])
t0 = time.time()
r = bt.run_ptc(fake, "task", TOOLS, {"lookup": slow}, tool_deadline=0.05)
sent = fake.last_messages[-1]["content"][0]["content"]
check("P3 deadline error with the stated wording", sent.startswith("Error:") and "within 0.05 seconds" in sent)
check("P3 did not wait for the slow tool", time.time() - t0 < 0.4)

# P4: unknown tool
fake = FakePTCClient([first(ptc_call("toolu_1", "nope", "srvtoolu_1", key="x")),
                      reply("end_turn", text("Ok."), container="c1")])
bt.run_ptc(fake, "task", TOOLS, HANDLERS)
check("P4 unknown tool answered with an error string",
      fake.last_messages[-1]["content"][0]["content"] == "Error: unknown tool 'nope'")

# P5: a run that never ends
fake = FakePTCClient([first(ptc_call("toolu_1", "lookup", "srvtoolu_1", key="a"))], repeat_last=True)
r = bt.run_ptc(fake, "task", TOOLS, HANDLERS, max_round_trips=3)
check("P5 stopped at max_round_trips requests", fake.calls == 3)
check("P5 status stopped", r["status"] == "stopped")

# P6: pause_turn
fake = FakePTCClient([reply("pause_turn", server_code("srvtoolu_1", "code"), container="c1"),
                      reply("end_turn", text("Resumed."), container="c1")])
r = bt.run_ptc(fake, "task", TOOLS, HANDLERS)
check("P6 status done after a pause", r["status"] == "done" and r["text"] == "Resumed.")
check("P6 container sent on the continuation", fake.containers_sent == [None, "c1"])
check("P6 no user message added after the pause", fake.last_messages[-1]["role"] == "assistant")

# E: the editor
root = pathlib.Path(tempfile.mkdtemp()).resolve()
ed = bt.SafeEditor(root)


def h(**inp):
    return ed.handle(inp)


h(command="create", path="a.txt", file_text="a\nb\nc\nd\n")
check("E1 create wrote the file", (root / "a.txt").read_text() == "a\nb\nc\nd\n")
t, err = h(command="create", path="a.txt", file_text="x")
check("E1 create refuses to overwrite", err is True and (root / "a.txt").read_text() == "a\nb\nc\nd\n")
check("E2 view", h(command="view", path="a.txt") == ("a\nb\nc\nd\n", False))
check("E2 view_range", h(command="view", path="a.txt", view_range=[2, 3]) == ("b\nc\n", False))
check("E2 view_range to the end", h(command="view", path="a.txt", view_range=[3, -1]) == ("c\nd\n", False))
(root / "sub").mkdir()
check("E2 directory listing", h(command="view", path="/") == ("a.txt\nsub\n", False))
check("E2 truncation", bt.SafeEditor(root, max_characters=5).handle(
    {"command": "view", "path": "a.txt"}) == ("a\nb\nc\n[truncated]", False))
(root / "m.txt").write_text("x y y")
t, err = h(command="str_replace", path="m.txt", old_str="y", new_str="z")
check("E3 two matches refused, file unchanged",
      err is True and "2 matches" in t and (root / "m.txt").read_text() == "x y y")
t, err = h(command="str_replace", path="m.txt", old_str="q", new_str="z")
check("E3 no match refused", err is True and "No match" in t)
t, err = h(command="str_replace", path="m.txt", old_str="x", new_str="w")
check("E3 unique replace with a backup", err is False and (root / "m.txt").read_text() == "w y y"
      and (root / "m.txt.backup").read_text() == "x y y")
t, err = h(command="insert", path="a.txt", insert_line=0, insert_text="top\n")
check("E4 insert at line 0", err is False and (root / "a.txt").read_text() == "top\na\nb\nc\nd\n")
check("E4 insert out of range refused", h(command="insert", path="a.txt", insert_line=99,
                                          insert_text="x\n")[1] is True)
for p in ["../escape.txt", "/../escape.txt", "sub/../../escape.txt"]:
    t, err = h(command="create", path=p, file_text="x")
    check(f"E5 traversal {p!r} refused", err is True and not (root.parent / "escape.txt").exists())
outside = pathlib.Path(tempfile.mkdtemp()).resolve()
(outside / "s.txt").write_text("synthetic")
try:
    os.symlink(outside / "s.txt", root / "link.txt")
    check("E6 symlink out of the root refused", h(command="view", path="link.txt")[1] is True)
except (OSError, NotImplementedError):
    print("SKIP  E6 this system cannot create symlinks")
check("E7 missing path is an error, not a crash", h(command="view")[1] is True)
check("E7 unknown command", h(command="undo_edit", path="a.txt")[1] is True)
check("E7 view of a missing file", h(command="view", path="nope.txt") == ("Error: File not found", True))

# F: output files
def bash_block(files):
    inner = NS(type="bash_code_execution_result", stdout="", stderr="", return_code=0,
               content=[NS(file_id=f) for f in files])
    return NS(type="bash_code_execution_tool_result", tool_use_id="srvtoolu_1", content=inner)


bad = NS(type="bash_code_execution_tool_result", tool_use_id="srvtoolu_2",
         content=NS(type="bash_code_execution_tool_result_error", error_code="unavailable"))
other = NS(type="text", text="hi")
check("F1 two ids in order", bt.collect_output_files([other, bash_block(["file_1", "file_2"])]) == ["file_1", "file_2"])
check("F2 error variant, text and empty list give nothing",
      bt.collect_output_files([bad, other, bash_block([])]) == [])
check("F3 several blocks combine in order", bt.collect_output_files(
    [bash_block(["file_1"]), bash_block(["file_2"])]) == ["file_1", "file_2"])
```

Run it:

```bash
python check_part_c.py
```

**Pass mark:** every line starts with `PASS`. There are 36 checks, or 35 `PASS` lines and one `SKIP` if your system cannot create symlinks. If the script crashes instead, read the `Simulated 400` message: it names the rule that your loop broke (text or a missing result in the results message, a missing container id, or a missing code execution tool).

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.
