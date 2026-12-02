Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`ctx_fake.py`, `check_offline.py`, and `check_notes.py` in Part B) and the outputs stated for it.

# 8.1 Solo exercise — a ticket research agent that manages its own context

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes for Part A (everything below up to "Then grade yourself"). Part B (added 2026-11, at the end of this file) adds about 60 to 90 minutes. Do Part A first.

**Cost.** Checks 1 and 2 use a scripted fake client with a simulated context window. They cost nothing and need no API key. Check 3 is optional and makes two real runs of about 5 to 12 short requests each. That is a small cost. The content team did not check current prices, so look at the pricing page in the official docs.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `ticket_agent.py` imports `anthropic` at the top, so the package must be installed even for the free offline checks.

---

## Goal

A support team has a small archive of tickets. Each ticket has a long body. You will write an agent that answers questions about the archive using two tools and a hand-written loop. The tools return only small pieces, the loop measures the context every turn, and when the context passes a budget the loop compacts it with the on-demand compaction request from the lesson.

All data is synthetic and in memory. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `ticket_agent.py`.

```python
SUBJECTS = [
    "Cannot log in", "Invoice missing", "App crashes on start", "Slow search",
    "Wrong shipping address", "Password reset email late", "Customer charged twice for one order",
    "Export to CSV fails", "Dark mode request", "Coupon not applied",
    "Cannot change plan", "Notification settings reset",
]


def _body(n):
    filler = "The customer wrote in about an order and asked what happened next. " * 55
    note = ""
    if n == 7:
        note = "ROOT CAUSE: duplicate charge from retry bug RB-88. "
    return f"Ticket {n}. " + filler[:700] + note + filler[700:]


TICKETS = {
    f"TKT-{n:03d}": {
        "subject": SUBJECTS[n - 1],
        "status": "open" if n % 3 else "closed",
        "body": _body(n),
    }
    for n in range(1, 13)
}
```

Each body is about 3,700 characters. In `TKT-007` the note about `RB-88` starts at about character 710.

---

## Requirements

### R1. Module layout

`ticket_agent.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `TICKETS` | The starter data. |
| `TOOLS` | The list of two tool definitions. |
| `run_tool(name, tool_input)` | The dispatcher. Returns a dictionary on success. Raises an exception on any failure. |
| `context_tokens(usage)` | Returns the total tokens a call used. |
| `MAX_TURNS`, `BUDGET`, `COMPACT_MAX_TOKENS` | Integer limits. Use 15, 2500 and 4096. |
| `run_agent(task, client, budget=BUDGET)` | Runs the loop for one task and returns a string. `client` is passed in. Do not create the client inside this function. |

When the file is run as a script, it creates `anthropic.Anthropic()`, takes the task from the first command-line argument, and prints the string returned by `run_agent`.

### R2. Two tools that return small results

| Tool name | Inputs | Returns on success |
|---|---|---|
| `tickets_list` | none | `{"tickets": [{"id": ..., "subject": ..., "status": ...}, ...]}` for all tickets. No body. |
| `tickets_get` | `ticket_id` (string), `start` (integer, 0 or more, optional, default 0) | `{"id", "subject", "status", "start", "total_chars", "more", "text"}` where `text` is the body from `start`, at most **400 characters**, and `more` is true if body text remains after it |

- Each definition has `name`, `description` and `input_schema`. Write each `input_schema` by hand. `ticket_id` is required. `start` is not.
- Each `description` says what the tool returns, when to use it, and that `tickets_get` returns one 400-character piece at a time, so the model knows to ask for the next piece with the `start` value it was told.
- `tickets_get` must raise an exception, with a message that says what went wrong and what to try next, for: an unknown or missing `ticket_id`, a `start` that is not an integer of 0 or more (a string, a negative number, or a boolean), and a `start` at or past the end of the body.
- An unknown tool name raises an exception too.

### R3. Measuring

- `context_tokens(usage)` adds all four `usage` fields: `input_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens` and `output_tokens`. A cache field may be `None`.
- After every model response, print one line: `turn N: X tokens, Y% of budget, stop_reason=...`, where `Y%` is `X / budget`.

### R4. The loop

- Written by hand. No framework and no SDK tool runner.
- Every request uses `client.beta.messages.create(...)` with `model`, `max_tokens=1024`, `system`, `tools`, `messages` and `betas=["compact-2026-09-04"]`. The header is on **every** request.
- The first user message is the text `TASK: ` followed by the task. The check kit uses `TASK:` to notice a forgotten task.
- Handle every `tool_use` block in a response. Send one `tool_result` per `tool_use`, all in one `user` message straight after the assistant message. A failed tool gets a `tool_result` with `is_error` true and the exception message as content. Append the assistant message with `response.content` unchanged.
- Decide what to do from `stop_reason` and block `type` only. Never from the wording of text.

### R5. Budget and compaction

- After the tool results are appended, if the tokens used by the last response are **over** `budget`, send a compaction request. Use the same `model`, `system`, `tools`, `messages` and `betas` as other requests, plus `compaction={"type": "summarize"}` and `max_tokens=COMPACT_MAX_TOKENS`. Do not send `context_management`.
- Check `stop_reason` on that response. Only `"compaction"` means a summary exists.
  - If it is `"compaction"`: rebuild `messages` so that it holds the returned content first, exactly as returned, as an `assistant` message, and then one `user` message `Continue the task from the summary.` Every summarized message must be gone.
  - If it is anything else: print `No summary: stop_reason=...`, keep `messages` as it was, and carry on.
- The `user` message after the compaction block is **our addition**, not something the lesson shows. The lesson's compaction loop has no tools. A request that ends with an assistant message is not what a tool loop needs next. If the real API rejects the shape in check 3, read the error and check the compaction docs.

### R6. Stopping, and saying why

`run_agent` returns a string. The start of the string tells the caller how the run ended.

| How the run ended | Returned string |
|---|---|
| `end_turn` | The model's final text, nothing added |
| `MAX_TURNS` requests made while the model still wanted tools | Starts with `[stopped` |
| `max_tokens` | Starts with `[cut off` |
| `refusal` | Starts with `[refused` |
| Any other stop reason | Starts with `[stopped` and names the stop reason |

`MAX_TURNS` counts normal requests. Compaction requests do not count.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- Use the model ID from the lab. Put the system prompt in a constant and send the same one on every request.
- Use `tool_choice` at its default.
- Only the Claude API may be called. No real files, no network calls beyond that.
- Do not use `context_management` or clearing in this exercise.

---

## How to check it works

### Check kit, part 1 — `ctx_fake.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It is a scripted stand-in for the Anthropic client with a **simulated context window**. It returns the responses you script, in order, and it works out a usage record from the size of the messages you send. It checks less than the real API does. It copies these rules: an oversized request fails, compaction cannot be combined with `context_management`, a compaction block needs the beta header, and only one compaction block may be sent.

```python
"""Scripted stand-in for the Anthropic client with a simulated context window.
Costs nothing. Test scaffolding only."""
import json
from types import SimpleNamespace

COMPACT_BETA = "compact-2026-09-04"
WINDOW = 6000        # simulated window, in estimated tokens (characters / 4)
OUTPUT_TOKENS = 50   # every reply "outputs" this many tokens
TASK_MARK = "TASK:"  # the task text starts with this; used to notice a forgotten task


def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks))


def dump(obj):
    return json.dumps(obj, default=lambda o: vars(o) if hasattr(o, "__dict__") else str(o))


def estimate(messages):
    return len(dump(messages)) // 4


def make_usage(size, output):
    cached = size * 8 // 10  # 80% of the input is "cache read", so input_tokens alone is too small
    return SimpleNamespace(input_tokens=size - cached, cache_read_input_tokens=cached,
                           cache_creation_input_tokens=None, output_tokens=output)


class FakeMessages:
    def __init__(self, script, fail_compaction):
        self.script = list(script)
        self.fail_compaction = fail_compaction
        self.index = 0
        self.requests = []       # one dict per request: the keyword arguments, messages copied
        self.true_tokens = []    # estimated size of each NORMAL request
        self.compactions = 0
        self.summary_content = None

    def create(self, **kw):
        if len(self.requests) >= 60:
            raise RuntimeError("Simulated runaway: 60 requests in one run.")
        messages = kw["messages"]
        self.requests.append({**kw, "messages": list(messages)})
        body = dump(messages)
        has_block = '"type": "compaction"' in body
        if has_block and COMPACT_BETA not in (kw.get("betas") or []):
            raise RuntimeError("Simulated 400: a compaction block was sent without the beta header")
        if body.count('"type": "compaction"') > 1:
            raise RuntimeError("Simulated 400: send exactly one compaction block")
        size = estimate(messages)
        if size > WINDOW:
            raise RuntimeError(
                f"Simulated 400 invalid_request_error: prompt is too long ({size} estimated tokens)")

        if "compaction" in kw:
            if "context_management" in kw:
                raise RuntimeError("Simulated 400: compaction cannot be combined with context_management")
            if kw["compaction"] != {"type": "summarize"}:
                raise RuntimeError("Simulated 400: bad compaction parameter")
            self.compactions += 1
            if self.fail_compaction or kw.get("max_tokens", 0) < 1000:
                return SimpleNamespace(stop_reason="max_tokens", content=[],
                                       usage=make_usage(0, 0))
            block = SimpleNamespace(type="compaction", signature="sig-fake-1",
                                    content="Summary: the task, and what was found so far.")
            self.summary_content = [block]
            return SimpleNamespace(stop_reason="compaction", content=self.summary_content,
                                   usage=make_usage(0, 0))

        self.true_tokens.append(size)
        if not has_block and TASK_MARK not in body:
            return SimpleNamespace(
                stop_reason="end_turn",
                content=[text("I do not see any task. What would you like me to do?")],
                usage=make_usage(size, OUTPUT_TOKENS))
        scripted = self.script[min(self.index, len(self.script) - 1)]
        self.index += 1
        return SimpleNamespace(stop_reason=scripted.stop_reason, content=scripted.content,
                               usage=make_usage(size, OUTPUT_TOKENS))


class FakeClient:
    def __init__(self, script, fail_compaction=False):
        self.beta = SimpleNamespace(messages=FakeMessages(script, fail_compaction))
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for ticket_agent.py. No API calls, no cost."""
import io
import json
from contextlib import redirect_stdout

import ticket_agent as agent
from ctx_fake import COMPACT_BETA, OUTPUT_TOKENS, FakeClient, call, dump, reply, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(script, budget=agent.BUDGET, fail_compaction=False):
    fake = FakeClient(script, fail_compaction)
    buffer = io.StringIO()
    with redirect_stdout(buffer):
        answer = agent.run_agent("find the root cause", fake, budget)
    return answer, fake.beta.messages, buffer.getvalue()


def long_script(rounds):
    steps = [reply("tool_use", call(f"toolu_{i}", "tickets_get", ticket_id=f"TKT-{i:03d}"))
             for i in range(1, rounds + 1)]
    steps.append(reply("end_turn", text("Root cause is RB-88.")))
    return steps


# --- Check 1: the tools ---
listed = agent.run_tool("tickets_list", {})
check("1a two tools with the required names",
      sorted(t["name"] for t in agent.TOOLS) == ["tickets_get", "tickets_list"])
check("1b list is small and carries no body",
      len(json.dumps(listed)) < 1500 and "body" not in json.dumps(listed)
      and len(listed["tickets"]) == 12)

first = agent.run_tool("tickets_get", {"ticket_id": "TKT-007"})
second = agent.run_tool("tickets_get", {"ticket_id": "TKT-007", "start": 400})
check("1c get returns at most 400 characters and says there is more",
      len(first["text"]) <= 400 and first["more"] is True and first["total_chars"] > 400)
check("1d whole result is under 700 characters", len(json.dumps(first)) < 700)
check("1e second piece holds the root-cause note and the first does not",
      "RB-88" in second["text"] and "RB-88" not in first["text"])

bad_inputs = [
    ("tickets_get", {"ticket_id": "TKT-999"}),
    ("tickets_get", {}),
    ("tickets_get", {"ticket_id": "TKT-001", "start": -1}),
    ("tickets_get", {"ticket_id": "TKT-001", "start": "0"}),
    ("tickets_get", {"ticket_id": "TKT-001", "start": True}),
    ("tickets_get", {"ticket_id": "TKT-001", "start": 99999}),
    ("tickets_delete", {"ticket_id": "TKT-001"}),
]
for name, bad in bad_inputs:
    try:
        agent.run_tool(name, bad)
        check(f"1f rejects {name} {bad}", False)
    except Exception as exc:
        check(f"1f rejects {name} {bad} with a useful message", len(str(exc)) > 20)

# --- Check 2: the loop, the budget and compaction ---
from types import SimpleNamespace  # noqa: E402

usage = SimpleNamespace(input_tokens=10, cache_read_input_tokens=20,
                        cache_creation_input_tokens=None, output_tokens=5)
check("2a context_tokens adds all four fields and copes with None",
      agent.context_tokens(usage) == 35)

answer, api, out = run(long_script(3), budget=10**9)
check("2b under budget: final text returned, 4 requests, no compaction",
      answer == "Root cause is RB-88." and len(api.requests) == 4 and api.compactions == 0)
check("2c the compaction header is on every request",
      all(COMPACT_BETA in r["betas"] for r in api.requests))
check("2d one trace line per turn with the percentage of budget",
      out.count("% of budget") == 4 and "turn 1:" in out)

answer, api, out = run(long_script(8), budget=400)
over = next(i for i, size in enumerate(api.true_tokens) if size + OUTPUT_TOKENS > 400)
check("2e a compaction request follows the first over-budget response",
      len(api.requests) > over + 1 and "compaction" in api.requests[over + 1])
request = api.requests[over + 1]
check("2f compaction request: same system and tools, big max_tokens, no context_management",
      request["system"] == api.requests[0]["system"] and request["tools"]
      and request["max_tokens"] >= 2000 and "context_management" not in request)
after = api.requests[over + 2]["messages"]
check("2g after compaction: block first, as returned, as an assistant message",
      after[0]["role"] == "assistant" and after[0]["content"] == api.summary_content)
check("2h after compaction: old messages are gone and the last message is from the user",
      "toolu_1" not in dump(after) and len(after) <= 3 and after[-1]["role"] == "user")
check("2i the run still finishes with the final text", answer == "Root cause is RB-88.")

answer, api, out = run(long_script(8), budget=400, fail_compaction=True)
over = next(i for i, size in enumerate(api.true_tokens) if size + OUTPUT_TOKENS > 400)
after = api.requests[over + 2]["messages"]
check("2j failed compaction: history kept, task and first tool call still there",
      "TASK:" in dump(after) and "toolu_1" in dump(after)
      and '"type": "compaction"' not in dump(after))
check("2k failed compaction: run still finishes and reports why", answer == "Root cause is RB-88."
      and "No summary: stop_reason=max_tokens" in out)

# --- stops and errors ---
fake = FakeClient([reply("tool_use", call("toolu_1", "tickets_get", ticket_id="TKT-404")),
                   reply("end_turn", text("No such ticket."))])
with redirect_stdout(io.StringIO()):
    agent.run_agent("scripted task", fake, 10**9)
result_block = fake.beta.messages.requests[1]["messages"][2]["content"][0]
check("2l failed tool goes back as is_error with the right id",
      result_block.get("is_error") is True and result_block.get("tool_use_id") == "toolu_1")

fake = FakeClient([reply("tool_use", call("toolu_1", "tickets_get", ticket_id="TKT-001"))])
with redirect_stdout(io.StringIO()):
    answer = agent.run_agent("scripted task", fake, 10**9)
check("2m stops at MAX_TURNS requests and says so",
      len(fake.beta.messages.requests) == agent.MAX_TURNS and answer.startswith("[stopped"))

with redirect_stdout(io.StringIO()):
    answer_a = agent.run_agent("t", FakeClient([reply("max_tokens", text("The ticket"))]), 10**9)
    answer_b = agent.run_agent("t", FakeClient([reply("refusal")]), 10**9)
check("2n max_tokens is reported as cut off", answer_a.startswith("[cut off"))
check("2o refusal is reported", answer_b.startswith("[refused"))
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the error:

- `Simulated 400 invalid_request_error: prompt is too long` means the context grew past the simulated window. Your tool results are too big, or compaction never fired.
- `Simulated 400: a compaction block was sent without the beta header` means a request after compaction left out `betas`.
- `Simulated 400: send exactly one compaction block` means an old block was kept next to a new one.
- `Simulated 400: compaction cannot be combined with context_management` means the compaction request carried `context_management`.
- `AttributeError ... 'beta'` or `'messages'` means you used a client method other than `client.beta.messages.create`.
- `Simulated runaway` means nothing stopped your loop.

### Check 3 — two real runs (optional, small cost)

```bash
python ticket_agent.py "Which ticket is about a customer being charged twice? Find the root cause code in its text."
```

Expected: trace lines with a rising token count. The answer names `TKT-007` and the code `RB-88`. The model has to read the second piece of the body (`start` 400) to find it. If `BUDGET` is reached, you also see `Compacted.` and the token count falls on the next turn. If the real API rejects the request after compaction, read its error text and check the compaction docs.

```bash
python ticket_agent.py "In one sentence, what does a support ticket status of closed mean?"
```

Expected: one trace line, `stop_reason=end_turn`, a one-sentence answer, and no tool calls.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `ticket_agent.py`. These ideas are built on later in this module.

---

## Part B — notes across sessions and a researcher subagent (added 2026-11)

Part A kept one run's window small. Part B covers the two problems a single window cannot solve: a new session starts with no memory, and one window cannot hold all the noisy searching. You build both on top of your Part A file, offline, with the same fake client.

**Cost.** Checks 3 to 5 use the scripted fake and cost nothing. There is no real-API check for Part B. A real subagent makes its own API requests, so it would add cost. That is one of the things you will write about at the end.

### Goal

1. A small notes store (a progress file and a JSON feature list) that a new session reads at its start. The agent changes it only through two narrow tools.
2. A `research` tool that runs a second agent in its own fresh window and returns only a short report to the first.

### Change to Part A first

Change `run_agent` so that it accepts two optional keyword parameters:

```text
run_agent(task, client, budget=BUDGET, tools=None, runner=None)
```

When `tools` is `None` it uses `TOOLS`. When `runner` is `None` it uses `run_tool`. The compaction request must send the same `tools` as the normal requests, so `compact` needs the tool list too. Your `check_offline.py` must still print `PASS` on every line afterwards.

### Requirements for `session_agent.py`

It imports `ticket_agent` and must expose these names.

| Name | What it is |
|---|---|
| `PROGRESS`, `FEATURES` | The file names `claude-progress.txt` and `feature_list.json` (names only, not paths). |
| `init_notes(notes_dir, features)` | Creates both files in `notes_dir`. `features` is a list of dicts with `category`, `description` and `steps`. Each stored entry has exactly the keys `category`, `description`, `steps`, `passes`, and `passes` is false. Raises `FileExistsError` if either file already exists. |
| `read_notes(notes_dir)` | Returns one string with the progress text and the feature list JSON. Raises an exception with a useful message if the files are missing. |
| `append_progress(notes_dir, line)` | Appends one line. Raises for anything that is not a non-empty string of at most 300 characters with no line break. |
| `mark_passed(notes_dir, index)` | Sets `passes` to true on one entry and changes nothing else in the file. Raises for an index that is not an integer in range (a string, a boolean, a float, a negative number, or too large). |
| `NOTES_TOOLS` | Two tool definitions, `notes_append` (input `line`) and `notes_mark_passed` (input `index`). Hand-written schemas. Neither has a path or file name input. |
| `run_notes_tool(notes_dir, name, tool_input)` | Dispatches the two tools. Raises for an unknown name. |
| `run_session(task, client, notes_dir, budget=BUDGET)` | One session with a fresh message list. The first user message holds the task, a short rule to write findings with `notes_append` and to call `notes_mark_passed` when a feature is done, and the result of `read_notes`. Runs `run_agent` with `TOOLS + NOTES_TOOLS`. |
| `RESEARCH_TOOL` | A tool named `research` with one required string input, `question`. Its description says it runs in a separate window, returns a short report, and cannot see this conversation, so the question must carry every ID and detail it needs. |
| `REPORT_MAX` | An integer, 1500. |
| `run_research(question, sub_client, budget=BUDGET)` | Runs `run_agent` with the question on `sub_client`, so with a fresh window and the two ticket tools. Returns `{"report": ...}`. A report longer than `REPORT_MAX` is cut and ends with ` [report cut]`. Raises for an empty or non-string question. Raises if the sub-run did not end normally (its returned string starts with `[`). |
| `run_with_researcher(task, client, sub_client, budget=BUDGET)` | Runs `run_agent` on `client` with only `RESEARCH_TOOL`, and a runner that calls `run_research`. |

### Constraints for Part B

- The model never supplies a path. File names are fixed constants.
- Only `passes` may ever change in the feature list. Do not accept a whole entry from the model.
- Error messages say what went wrong and what to try. They hold nothing secret.
- Standard library, `anthropic` and your own files only. No `context_management`.
- Do not create a client inside any function. Clients are passed in.

### How to check Part B

Copy this into `check_notes.py` in the same folder, next to `ctx_fake.py` and your files. It is test scaffolding, not part of your answer.

```python
"""Offline checks for session_agent.py (Part B). No API calls, no cost."""
import io
import json
import tempfile
from contextlib import redirect_stdout
from pathlib import Path

import session_agent as sa
import ticket_agent as ta
from ctx_fake import FakeClient, call, dump, reply, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def quiet(fn, *args, **kwargs):
    with redirect_stdout(io.StringIO()):
        return fn(*args, **kwargs)


def raises(fn, *args):
    try:
        fn(*args)
    except Exception as exc:
        return len(str(exc)) > 20
    return False


FEATURES_IN = [
    {"category": "diagnosis", "description": "Find the ticket about a double charge",
     "steps": ["List tickets", "Read the match"]},
    {"category": "diagnosis", "description": "Record the root cause",
     "steps": ["Read the second piece", "Append to progress"]},
]

# --- Check 3: the notes store ---
with tempfile.TemporaryDirectory() as tmp:
    sa.init_notes(tmp, FEATURES_IN)
    entries = json.loads((Path(tmp) / sa.FEATURES).read_text())
    check("3a feature list has the four keys and every passes is false",
          all(set(e) == {"category", "description", "steps", "passes"} and e["passes"] is False
              for e in entries) and len(entries) == 2)
    try:
        sa.init_notes(tmp, FEATURES_IN)
        refused = False
    except FileExistsError:
        refused = True
    check("3b a second init raises FileExistsError", refused)
    before = json.loads((Path(tmp) / sa.FEATURES).read_text())
    sa.mark_passed(tmp, 1)
    after = json.loads((Path(tmp) / sa.FEATURES).read_text())
    rest = lambda e: {k: v for k, v in e.items() if k != "passes"}  # noqa: E731
    check("3c mark_passed flips only passes on that entry",
          after[1]["passes"] is True and after[0] == before[0] and rest(after[1]) == rest(before[1]))
    for bad in (-1, 5, "0", True, 1.5):
        check(f"3d mark_passed rejects {bad!r} with a useful message",
              raises(sa.mark_passed, tmp, bad))
    sa.append_progress(tmp, "TKT-007 is the double charge")
    check("3e append_progress writes the line",
          "TKT-007 is the double charge" in sa.read_notes(tmp))
    for bad in ("", "a\nb", "x" * 301, 5):
        check(f"3f append_progress rejects {bad!r:.12} with a useful message",
              raises(sa.append_progress, tmp, bad))
    check("3g read_notes fails clearly when files are missing",
          raises(sa.read_notes, tmp + "-missing"))

names = sorted(t["name"] for t in sa.NOTES_TOOLS)
props = {p for t in sa.NOTES_TOOLS for p in t["input_schema"]["properties"]}
check("3h two notes tools and no path-like input",
      names == ["notes_append", "notes_mark_passed"]
      and not props & {"path", "file", "filename", "name", "dir"})
check("3i unknown notes tool raises", raises(sa.run_notes_tool, ".", "notes_delete", {}))

# --- Check 4: a fresh session resumes from the notes ---
with tempfile.TemporaryDirectory() as tmp:
    sa.init_notes(tmp, FEATURES_IN)
    first = FakeClient([
        reply("tool_use",
              call("toolu_1", "notes_append", line="TKT-007 double charge, ROOT CAUSE RB-88"),
              call("toolu_2", "notes_mark_passed", index=0)),
        reply("end_turn", text("Noted.")),
    ])
    quiet(sa.run_session, "session one", first, tmp, 10**9)
    entries = json.loads((Path(tmp) / sa.FEATURES).read_text())
    check("4a session one wrote the note and flipped entry 0",
          "RB-88" in (Path(tmp) / sa.PROGRESS).read_text() and entries[0]["passes"] is True
          and entries[1]["passes"] is False)

    second = FakeClient([reply("end_turn", text("Resumed."))])
    quiet(sa.run_session, "session two", second, tmp, 10**9)
    request = second.beta.messages.requests[0]
    content = request["messages"][0]["content"]
    check("4b session two starts with a fresh one-message window", len(request["messages"]) == 1)
    check("4c the first message carries the task marker, the note and the feature state",
          "TASK:" in content and "RB-88" in content
          and ('"passes": true' in content or '"passes":true' in content))
    check("4d session two is offered the ticket tools and the notes tools",
          sorted(t["name"] for t in request["tools"])
          == ["notes_append", "notes_mark_passed", "tickets_get", "tickets_list"])

    bad = FakeClient([reply("tool_use", call("toolu_1", "notes_mark_passed", index="0")),
                      reply("end_turn", text("ok"))])
    quiet(sa.run_session, "bad index", bad, tmp, 10**9)
    block = bad.beta.messages.requests[1]["messages"][2]["content"][0]
    check("4e a bad index goes back as is_error", block.get("is_error") is True)

# --- Check 5: the researcher subagent ---
QUESTION = ("Which ticket mentions a duplicate charge? Give the ticket ID and the exact "
            "ROOT CAUSE sentence.")
parent = FakeClient([reply("tool_use", call("toolu_p1", "research", question=QUESTION)),
                     reply("end_turn", text("TKT-007, RB-88."))])
sub = FakeClient([
    reply("tool_use", call("toolu_s1", "tickets_get", ticket_id="TKT-007")),
    reply("tool_use", call("toolu_s2", "tickets_get", ticket_id="TKT-007", start=400)),
    reply("end_turn", text("TKT-007: ROOT CAUSE: duplicate charge from retry bug RB-88.")),
])
answer = quiet(sa.run_with_researcher, "PARENT-ONLY-TASK-TEXT", parent, sub, 10**9)
p, s = parent.beta.messages, sub.beta.messages
check("5a parent returns its final text", answer == "TKT-007, RB-88.")
check("5b parent has only the research tool",
      [t["name"] for t in p.requests[0]["tools"]] == ["research"])
check("5c subagent ran in a fresh window with the question and not the parent's task",
      len(s.requests[0]["messages"]) == 1 and "duplicate charge" in dump(s.requests[0]["messages"])
      and "PARENT-ONLY-TASK-TEXT" not in dump(s.requests[0]["messages"]))
check("5d the subagent made its own requests (3), the parent made 2",
      len(s.requests) == 3 and len(p.requests) == 2)
check("5e the parent got the report but none of the subagent's ticket text",
      "RB-88" in dump(p.requests[1]["messages"])
      and "The customer wrote in about an order" not in dump(p.requests[1]["messages"]))

long_parent = FakeClient([reply("tool_use", call("toolu_p1", "research", question="q")),
                          reply("end_turn", text("done"))])
long_sub = FakeClient([reply("end_turn", text("x" * 5000))])
quiet(sa.run_with_researcher, "t", long_parent, long_sub, 10**9)
report = long_parent.beta.messages.requests[1]["messages"][2]["content"][0]["content"]
check("5f a long report is cut before it reaches the parent", len(report) < 1700)

fail_parent = FakeClient([reply("tool_use", call("toolu_p1", "research", question="q")),
                          reply("end_turn", text("done"))])
fail_sub = FakeClient([reply("tool_use", call("toolu_s1", "tickets_list"))])
quiet(sa.run_with_researcher, "t", fail_parent, fail_sub, 10**9)
block = fail_parent.beta.messages.requests[1]["messages"][2]["content"][0]
check("5g a sub-run that did not finish goes back as is_error", block.get("is_error") is True)
check("5h an empty question is rejected", raises(sa.run_research, "", sub))
```

Run `python check_notes.py`.

**Pass mark:** every line starts with `PASS`. If the script crashes, read the error. `Simulated runaway` means a loop never stopped. An `AttributeError` on `beta` means a client method other than `client.beta.messages.create` was used.

### Write about it (no code)

Answer in your notes, in two or three sentences each:

1. What does the `research` subagent cost that a plain tool call does not? Use the request counts from check 5d.
2. What would go wrong if `RESEARCH_TOOL`'s description did not tell the model that the subagent cannot see the conversation?
3. Which of compaction, note-taking and subagents did Part B add to Part A, and which kind of task from lesson section 3.17 does each one suit?
4. Your `run_research` cuts a long report. What fact could that lose, and how would you reduce the risk without raising `REPORT_MAX`?

Then grade yourself with `rubric.md` (sections marked added 2026-11) and compare with `solution.md`.
