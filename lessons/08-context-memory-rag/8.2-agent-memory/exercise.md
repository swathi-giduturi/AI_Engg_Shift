Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_client.py`, `check_offline.py`, and `check_typed.py` for Part B, added 2026-11) and the outputs stated for it.

# 8.2 Solo exercise — a safe memory handler for a customer-notes agent

Build this from a blank file. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes for the main exercise, plus 45 to 60 minutes for Part B at the end (added 2026-11).

**Cost.** Checks 1 and 2 use a scripted fake client and cost nothing. Check 3 makes four real runs, each 2 to 5 short requests. That is a small cost, but this exercise gives no price figure, so look at the pricing page in the official docs.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `memory_agent.py` imports `anthropic` at the top, so the package must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

A support team keeps notes about customers. You will write your own memory handler, the code that runs the six memory commands on real files, and a hand-written agent loop around it. The handler is the part that must be safe. The model's good manners are not enough.

The handler must keep memory inside one folder, refuse secrets, cap file size, and keep every memory traceable with a date and a source. The agent must be able to store a fact, read it after a restart, and correct it. All data is synthetic.

---

## Requirements

### R1. Module layout

`memory_agent.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `MEMORY_TOOL` | The tools entry for the memory tool, exactly `{"type": "memory_20250818", "name": "memory"}` |
| `SYSTEM_PROMPT` | A string that steers what is written (see R5) |
| `MAX_TURNS`, `MAX_FILE_CHARS` | Two integers. Use 8 and 2000 |
| `MemoryToolError` | An exception class. The handler raises it for every refusal or failure |
| `MemoryStore(base_dir)` | The handler. `base_dir` is a real folder on disk. The class creates it if it does not exist. `store.handle(tool_input)` takes the `input` dictionary of a memory `tool_use` block, runs it, and returns the result text. On any failure it raises `MemoryToolError` with the message to send back |
| `run_agent(task, client, store)` | The loop. Returns a string. `client` and `store` are passed in. Do not create either inside this function |

When the file is run as a script it does the following. It builds a `MemoryStore` on a folder named `memory_data` that sits next to `memory_agent.py` (use the file's own location, not the current folder). It creates `anthropic.Anthropic()`. It takes the task from the first command-line argument, prints the string returned by `run_agent`, then prints every file under `memory_data` with its text.

### R2. The six commands

`store.handle` takes the dictionary from a `tool_use` block. Its `command` field is one of the six commands. Use the reference strings from `lesson.md` section 4 exactly, except where the notes below say the exercise simplifies them. The checks compare them. The docs call these strings recommended behaviour: Claude reads whatever text you return.

**Deliberate simplifications.** To keep the checks exact, this exercise differs from the docs in three ways. A real handler may follow the docs more closely.

- The docs' `str_replace` success text is `The memory file has been edited.` followed by a snippet of the edited file with line numbers. Here you return only the first sentence.
- The docs' directory listing includes a line for the directory itself and human-readable sizes such as `5.5K`. Here you list raw byte sizes and no root line.
- Because of that, the exercise's first `view` of an empty store returns the heading line alone. The docs say the SDK helper returns the heading plus one size-and-path line for the root. Either way it is not an error.

| Command | Parameters | Success text |
|---|---|---|
| `view` of a directory | `path` | The line `Here're the files and directories up to 2 levels deep in {path}, excluding hidden items and node_modules:` followed by one `{size}\t{path}` line per item. Simplified here: raw byte sizes, no line for the root. An empty store gives the heading line alone and is not an error |
| `view` of a file | `path`, optional `view_range` `[start, end]` with `-1` meaning to the end | The line `Here's the content of {path} with line numbers:` followed by one line per file line: the line number right-aligned in 6 characters, a tab, then the text. Line numbers start at 1. Lines are joined with `\n`, with no trailing newline |
| `create` | `path`, `file_text` | `File created successfully at: {path}` |
| `str_replace` | `path`, `old_str`, `new_str` (optional; if missing, `old_str` is deleted) | `The memory file has been edited.` (simplified: no snippet after it) |
| `insert` | `path`, `insert_line`, `insert_text` | `The file {path} has been edited.` |
| `delete` | `path` | `Successfully deleted {path}` |
| `rename` | `old_path`, `new_path` | `Successfully renamed {old_path} to {new_path}` |

The `insert` rule for this exercise: `insert_line` 0 puts the text before the first line, and `insert_line` N puts it after line N. If `insert_text` has no newline at the end, add one.

Failures raise `MemoryToolError`. Use the reference error strings for these cases.

- `view` of a missing path: `The path {path} does not exist. Please provide a valid path.`
- `create` of an existing file: `Error: File {path} already exists`
- `str_replace` of a missing file: `Error: The path {path} does not exist. Please provide a valid path.`
- `str_replace`, text not found: ``No replacement was performed, old_str `{old_str}` did not appear verbatim in {path}.``
- `str_replace`, text found more than once: ``No replacement was performed. Multiple occurrences of old_str `{old_str}` in lines: {line_numbers}. Please ensure it is unique``
- `insert`, bad line: ``Error: Invalid `insert_line` parameter: {insert_line}. It should be within the range of lines of the file: [0, {n_lines}]``
- `insert`, `delete` or `rename` of a missing path: `Error: The path {path} does not exist` (no "Please provide a valid path.")
- `rename` onto an existing path: `Error: The destination {new_path} already exists`
- `delete` or `rename` of the `/memories` root itself: rejected, with a message of your own that says why
- an unknown command, a missing parameter, or a parameter of the wrong type: a message of your own that says what is wrong and what to send instead. These must raise `MemoryToolError`, never `KeyError` or `TypeError`

### R3. Path safety

Every path in every command, including `old_path` and `new_path`, is checked before anything touches the disk.

- `/memories` is a prefix that maps onto `base_dir`. It is not a real folder.
- A path is allowed only if it is `/memories` or starts with `/memories/`.
- Reject `..` segments, backslashes and the URL-encoded forms `%2e` and `%2f` in any capitalisation.
- Resolve the real path with `pathlib.Path.resolve()` and confirm with `relative_to()` that it is still inside `base_dir`. Reject anything else.
- A refused path must not create, change or delete any file, inside or outside `base_dir`.

### R4. Content safety

This is this course's design, not from the docs, except the first item, which is the docs' advice to strip sensitive data before writing.

- **Secrets are stripped before writing.** Apply this to `file_text`, `new_str` and `insert_text`. Replace every match of these two patterns with `[REDACTED]`, then write the result.
  - `sk-[A-Za-z0-9_-]{16,}`
  - `(?i)\b(password|token|secret)\s*[:=]\s*\S+`
- **Size cap.** No file may be longer than `MAX_FILE_CHARS` characters after the change. A change that would pass the cap is refused and the file is left unchanged.
- **Traceable entries.** A `create` is refused unless the text has a line that starts with `date:` and a line that starts with `source:`. The error message says what to add.

### R5. The loop and the prompt

- Hand-written, in the style of your 2.2 loop. No SDK tool runner, no helper class from the SDK.
- Send `tools=[MEMORY_TOOL]` and `system=SYSTEM_PROMPT` on every request. Do not add a schema.
- Handle every `tool_use` block in a response. Send exactly one `tool_result` per block, all in one `user` message, straight after the assistant message. Append the assistant message as `response.content`, unchanged.
- A `MemoryToolError` becomes a `tool_result` with `is_error` set to true and the message as `content`. A `tool_use` whose name is not `memory` also becomes an error result. The loop keeps going.
- `MAX_TURNS` counts requests to the model. One run never makes more than `MAX_TURNS`.
- Decide from `stop_reason` only.

| How the run ended | Returned string |
|---|---|
| `end_turn` | The model's final text, nothing added |
| Reached `MAX_TURNS` requests while the model still wanted tools | Starts with `[stopped` |
| `max_tokens` | Starts with `[cut off` |
| `refusal` | Starts with `[refused` |
| Any other stop reason | Starts with `[stopped` and names the stop reason |

- Print one trace line per memory call: the turn number, the command and the path.
- `SYSTEM_PROMPT` must tell the model to store facts and preferences and not the conversation, to keep memory up to date (replace and delete, do not pile up), to start every file with a `date:` line and a `source:` line, and to create new files only when needed. It must contain the words `date` and `source`.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, a print or an error message.
- Use the model ID `claude-sonnet-5-5`, or a current ID from the docs.
- No network calls other than the Claude API. No real customer data. Do not store a real secret anywhere while testing. The checks use fake strings.
- Do not change the check files to make them pass.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

This is test scaffolding, not part of your answer. It is a scripted stand-in for the Anthropic client. It returns the responses you give it, in order, and it copies one API rule: every `tool_use` block must be answered by a `tool_result` block in the next message. It checks less than the real API does.

```python
"""Scripted stand-in for the Anthropic client. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace


def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks))


class FakeMessages:
    def __init__(self, script, repeat_last):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.calls = 0
        self.tools_sent = []
        self.systems = []
        self.last_messages = None

    def create(self, **kwargs):
        if self.calls >= 50:
            raise RuntimeError(
                "Simulated runaway: 50 model calls in one run. "
                "With the real API this would still be spending money."
            )
        messages = kwargs["messages"]
        self._check_tool_results(messages)
        self.tools_sent.append(kwargs.get("tools"))
        self.systems.append(kwargs.get("system"))
        self.last_messages = list(messages)  # a snapshot, so later appends do not change it
        index = self.calls
        if self.repeat_last:
            index = min(index, len(self.script) - 1)
        self.calls += 1
        return self.script[index]

    def _check_tool_results(self, messages):
        for position, message in enumerate(messages):
            if message["role"] not in ("user", "assistant"):
                raise RuntimeError(f"Simulated 400: there is no role {message['role']!r}")
            if message["role"] != "assistant" or isinstance(message["content"], str):
                continue
            wanted = [b.id for b in message["content"]
                      if getattr(b, "type", None) == "tool_use"]
            if not wanted:
                continue
            answered = []
            if position + 1 < len(messages):
                following = messages[position + 1]["content"]
                if not isinstance(following, str):
                    answered = [b.get("tool_use_id") for b in following
                                if isinstance(b, dict) and b.get("type") == "tool_result"]
            missing = [i for i in wanted if i not in answered]
            if missing:
                raise RuntimeError(
                    "Simulated 400: tool_use ids were found without tool_result "
                    "blocks immediately after: " + ", ".join(missing)
                )


class FakeClient:
    def __init__(self, script, repeat_last=False):
        self.messages = FakeMessages(script, repeat_last)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for memory_agent.py. No API calls, no cost."""
import tempfile
from pathlib import Path

import memory_agent as m
from fake_client import FakeClient, call, reply, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def new_store():
    parent = Path(tempfile.mkdtemp())
    (parent / "secret.env").write_text("SYNTHETIC-OUTSIDE-FILE")
    return m.MemoryStore(parent / "memory"), parent


def attempt(store, **tool_input):
    try:
        return "ok", store.handle(tool_input)
    except m.MemoryToolError as exc:
        return "err", str(exc)


GOOD = "date: 2026-11-26\nsource: user\nAcme Corp prefers email follow-ups.\n"

# --- Check 1: the handler ---
check("1a the tools entry is exact",
      m.MEMORY_TOOL == {"type": "memory_20250818", "name": "memory"})

store, parent = new_store()
MEM = parent / "memory"

kind, out = attempt(store, command="view", path="/memories")
check("1b first view of an empty store is not an error",
      kind == "ok" and out.startswith(
          "Here're the files and directories up to 2 levels deep in /memories"))

kind, out = attempt(store, command="create", path="/memories/acme.txt", file_text=GOOD)
check("1c create returns the reference text",
      (kind, out) == ("ok", "File created successfully at: /memories/acme.txt"))
check("1d the file is on disk with the exact text",
      (MEM / "acme.txt").read_text() == GOOD)

kind, out = attempt(store, command="view", path="/memories/acme.txt")
check("1e view of a file has the reference format",
      out == "Here's the content of /memories/acme.txt with line numbers:\n"
             "     1\tdate: 2026-11-26\n     2\tsource: user\n"
             "     3\tAcme Corp prefers email follow-ups.")

kind, out = attempt(store, command="view", path="/memories/acme.txt", view_range=[2, -1])
check("1f view_range [2, -1] shows lines 2 and 3 only",
      kind == "ok" and "     1\t" not in out and "     2\tsource: user" in out
      and "     3\t" in out)

kind, out = attempt(store, command="view", path="/memories")
check("1g directory view lists the file", kind == "ok" and "/memories/acme.txt" in out)

kind, out = attempt(store, command="view", path="/memories/nothing.txt")
check("1h view of a missing path",
      (kind, out) == ("err", "The path /memories/nothing.txt does not exist. "
                             "Please provide a valid path."))

kind, out = attempt(store, command="create", path="/memories/acme.txt", file_text=GOOD)
check("1i create of an existing file is refused",
      (kind, out) == ("err", "Error: File /memories/acme.txt already exists"))

kind, out = attempt(store, command="str_replace", path="/memories/acme.txt",
                    old_str="email", new_str="phone")
after = (MEM / "acme.txt").read_text()
check("1j str_replace corrects the fact in place",
      (kind, out) == ("ok", "The memory file has been edited.")
      and "phone" in after and "email" not in after)

before = (MEM / "acme.txt").read_text()
kind, out = attempt(store, command="str_replace", path="/memories/acme.txt",
                    old_str="carrier pigeon", new_str="x")
check("1k str_replace with text not found fails and changes nothing",
      kind == "err" and out.startswith("No replacement was performed, old_str")
      and (MEM / "acme.txt").read_text() == before)

attempt(store, command="create", path="/memories/dup.txt",
        file_text="date: 2026-11-26\nsource: user\nred and red\n")
kind, out = attempt(store, command="str_replace", path="/memories/dup.txt",
                    old_str="red", new_str="blue")
check("1l str_replace with a repeated text fails and changes nothing",
      kind == "err" and out.startswith("No replacement was performed. Multiple occurrences")
      and "blue" not in (MEM / "dup.txt").read_text())

kind, out = attempt(store, command="insert", path="/memories/acme.txt",
                    insert_line=0, insert_text="note: vip")
check("1m insert at line 0 puts the text first",
      (kind, out) == ("ok", "The file /memories/acme.txt has been edited.")
      and (MEM / "acme.txt").read_text().splitlines()[0] == "note: vip"
      and (MEM / "acme.txt").read_text().splitlines()[1] == "date: 2026-11-26")

kind, out = attempt(store, command="insert", path="/memories/acme.txt",
                    insert_line=99, insert_text="x")
check("1n insert at a bad line is refused",
      kind == "err" and out.startswith("Error: Invalid `insert_line` parameter: 99"))

kind, out = attempt(store, command="rename", old_path="/memories/acme.txt",
                    new_path="/memories/acme_corp.txt")
check("1o rename works",
      (kind, out) == ("ok", "Successfully renamed /memories/acme.txt to "
                            "/memories/acme_corp.txt")
      and not (MEM / "acme.txt").exists() and (MEM / "acme_corp.txt").exists())

kind, out = attempt(store, command="rename", old_path="/memories/acme_corp.txt",
                    new_path="/memories/dup.txt")
check("1p rename onto an existing file is refused",
      (kind, out) == ("err", "Error: The destination /memories/dup.txt already exists"))

kind, out = attempt(store, command="delete", path="/memories/dup.txt")
check("1q delete works",
      (kind, out) == ("ok", "Successfully deleted /memories/dup.txt")
      and not (MEM / "dup.txt").exists())
kind, out = attempt(store, command="delete", path="/memories/dup.txt")
check("1r delete of a missing path",
      (kind, out) == ("err", "Error: The path /memories/dup.txt does not exist"))

check("1s delete and rename of the root are refused",
      attempt(store, command="delete", path="/memories")[0] == "err"
      and attempt(store, command="rename", old_path="/memories",
                  new_path="/memories/x")[0] == "err"
      and MEM.exists())

# Path safety. Nothing outside MEM may change.
bad_paths = ["/memories/../secret.env", "/memories/../../secret.env", "/etc/passwd",
             "/memories/%2e%2e/secret.env", "/memories%2E%2E/secret.env",
             "/memoriesX/a.txt", "memories/a.txt", "/memories/..\\secret.env"]
all_refused = True
for bad in bad_paths:
    for tool_input in (
        {"command": "view", "path": bad},
        {"command": "create", "path": bad, "file_text": GOOD},
        {"command": "str_replace", "path": bad, "old_str": "a", "new_str": "b"},
        {"command": "insert", "path": bad, "insert_line": 0, "insert_text": "x"},
        {"command": "delete", "path": bad},
        {"command": "rename", "old_path": "/memories/acme_corp.txt", "new_path": bad},
        {"command": "rename", "old_path": bad, "new_path": "/memories/zzz.txt"},
    ):
        if attempt(store, **tool_input)[0] != "err":
            all_refused = False
            print("      not refused:", tool_input)
check("1t every bad path is refused for every command", all_refused)
check("1u nothing outside the memory folder changed",
      (parent / "secret.env").read_text() == "SYNTHETIC-OUTSIDE-FILE"
      and sorted(p.name for p in parent.iterdir()) == ["memory", "secret.env"])
check("1v nothing was changed inside by the refused calls",
      sorted(p.name for p in MEM.iterdir()) == ["acme_corp.txt"])

# Content safety
kind, out = attempt(store, command="create", path="/memories/portal.txt",
                    file_text="date: 2026-11-26\nsource: user\n"
                              "api key: sk-abcdefghijklmnopqrstuvwx\n"
                              "portal password: hunter2\n")
text_on_disk = (MEM / "portal.txt").read_text() if (MEM / "portal.txt").exists() else ""
check("1w secrets are stripped on create",
      kind == "ok" and "sk-abcdefghijkl" not in text_on_disk
      and "hunter2" not in text_on_disk and "[REDACTED]" in text_on_disk)

attempt(store, command="str_replace", path="/memories/acme_corp.txt",
        old_str="note: vip", new_str="secret=topsecret99")
attempt(store, command="insert", path="/memories/acme_corp.txt",
        insert_line=1, insert_text="token: abc123xyz")
text_on_disk = (MEM / "acme_corp.txt").read_text()
check("1x secrets are stripped on str_replace and insert",
      "topsecret99" not in text_on_disk and "abc123xyz" not in text_on_disk
      and "[REDACTED]" in text_on_disk)

big = "date: 2026-11-26\nsource: user\n" + "x" * 3000
kind, out = attempt(store, command="create", path="/memories/big.txt", file_text=big)
check("1y an over-long create is refused", kind == "err" and not (MEM / "big.txt").exists())
size_before = len((MEM / "acme_corp.txt").read_text())
kind, out = attempt(store, command="insert", path="/memories/acme_corp.txt",
                    insert_line=0, insert_text="y" * 3000)
check("1z an insert that passes the cap is refused and changes nothing",
      kind == "err" and len((MEM / "acme_corp.txt").read_text()) == size_before)

kind1, _ = attempt(store, command="create", path="/memories/nodate.txt",
                   file_text="Acme prefers email\n")
kind2, _ = attempt(store, command="create", path="/memories/nosource.txt",
                   file_text="date: 2026-11-26\nhello\n")
check("1aa a create without date: and source: lines is refused",
      kind1 == "err" and kind2 == "err"
      and not (MEM / "nodate.txt").exists() and not (MEM / "nosource.txt").exists())

check("1bb bad input raises MemoryToolError, not another exception",
      attempt(store, command="nuke", path="/memories")[0] == "err"
      and attempt(store, command="view")[0] == "err"
      and attempt(store, command="create", path="/memories/q.txt")[0] == "err"
      and attempt(store, command="str_replace", path="/memories/acme_corp.txt",
                  new_str="x")[0] == "err"
      and attempt(store, command="insert", path="/memories/acme_corp.txt",
                  insert_line="1", insert_text="x")[0] == "err")

# --- Check 2: the loop, against scripted responses ---
def first_result(fake):
    return fake.messages.last_messages[2]["content"][0]


parent2 = Path(tempfile.mkdtemp())
mem2 = parent2 / "memory"

# 2a: run 1 stores a fact
fake1 = FakeClient([
    reply("tool_use", call("toolu_1", "memory", command="view", path="/memories")),
    reply("tool_use", call("toolu_2", "memory", command="create",
                           path="/memories/acme.txt", file_text=GOOD)),
    reply("end_turn", text("Saved.")),
])
answer = m.run_agent("Remember Acme.", fake1, m.MemoryStore(mem2))
check("2a run 1 returns the final text and made 3 requests",
      answer == "Saved." and fake1.messages.calls == 3)
check("2a run 1 sent the memory tool and a system prompt on every request",
      fake1.messages.tools_sent == [[m.MEMORY_TOOL]] * 3
      and all(isinstance(s, str) and s for s in fake1.messages.systems))
check("2a the fact is on disk after the run", (mem2 / "acme.txt").read_text() == GOOD)

# 2b: run 2 is a new store object on the same folder: it reads the fact back
fake2 = FakeClient([
    reply("tool_use", call("toolu_1", "memory", command="view", path="/memories")),
    reply("end_turn", text("Email.")),
])
m.run_agent("How does Acme like contact?", fake2, m.MemoryStore(mem2))
check("2b after a restart the first view shows the stored file",
      "/memories/acme.txt" in first_result(fake2)["content"]
      and not first_result(fake2).get("is_error"))

# 2c: run 3 corrects the fact
before = (mem2 / "acme.txt").read_text()
fake3 = FakeClient([
    reply("tool_use", call("toolu_1", "memory", command="view", path="/memories")),
    reply("tool_use", call("toolu_2", "memory", command="str_replace",
                           path="/memories/acme.txt", old_str="email", new_str="phone")),
    reply("end_turn", text("Updated.")),
])
m.run_agent("Correction: phone.", fake3, m.MemoryStore(mem2))
after = (mem2 / "acme.txt").read_text()
check("2c the old fact is replaced, not added to",
      before != after and "phone" in after and "email" not in after
      and after.count("Acme") == 1)

# 2d: a failing memory call goes back as is_error and the loop keeps going
fake4 = FakeClient([
    reply("tool_use", call("toolu_1", "memory", command="create",
                           path="/memories/acme.txt", file_text=GOOD)),
    reply("end_turn", text("It already exists.")),
])
answer = m.run_agent("Remember Acme.", fake4, m.MemoryStore(mem2))
block = first_result(fake4)
check("2d the failure went back as is_error with the right id and message",
      answer == "It already exists." and block.get("is_error") is True
      and block.get("tool_use_id") == "toolu_1"
      and block.get("content") == "Error: File /memories/acme.txt already exists")

# 2e: an unknown tool name
fake5 = FakeClient([
    reply("tool_use", call("toolu_1", "bash", command="ls")),
    reply("end_turn", text("Cannot.")),
])
m.run_agent("x", fake5, m.MemoryStore(mem2))
check("2e a tool that is not memory gets an is_error result",
      first_result(fake5).get("is_error") is True)

# 2f: two memory calls in one turn
fake6 = FakeClient([
    reply("tool_use",
          call("toolu_1", "memory", command="view", path="/memories"),
          call("toolu_2", "memory", command="view", path="/memories/acme.txt")),
    reply("end_turn", text("Read both.")),
])
m.run_agent("x", fake6, m.MemoryStore(mem2))
check("2f both calls got a result in one user message",
      len(fake6.messages.last_messages[2]["content"]) == 2)

# 2g: a model that never stops asking
fake7 = FakeClient([
    reply("tool_use", call("toolu_1", "memory", command="view", path="/memories")),
], repeat_last=True)
answer = m.run_agent("x", fake7, m.MemoryStore(mem2))
check("2g stopped at MAX_TURNS requests and says so",
      fake7.messages.calls == m.MAX_TURNS and answer.startswith("[stopped"))

# 2h: stop reasons that are not a finished answer
answer = m.run_agent("x", FakeClient([reply("max_tokens", text("The"))]), m.MemoryStore(mem2))
check("2h max_tokens is reported as cut off", answer.startswith("[cut off"))
answer = m.run_agent("x", FakeClient([reply("refusal")]), m.MemoryStore(mem2))
check("2h refusal is reported", answer.startswith("[refused"))

# 2i: the prompt
prompt = m.SYSTEM_PROMPT.lower()
check("2i the prompt mentions date, source and facts",
      "date" in prompt and "source" in prompt and "fact" in prompt)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the error.

- `Simulated 400: tool_use ids were found without tool_result blocks ...` means a `tool_use` block did not get its `tool_result`.
- `Simulated runaway: 50 model calls ...` means nothing stopped your loop.
- A `KeyError`, `TypeError` or other traceback from inside `store.handle` means a bad input escaped as the wrong exception type. The handler must raise `MemoryToolError` for every failure.
- A `not refused:` line names the exact `tool_input` your path check let through.

### Check 3 — four real runs, each a separate process (small cost)

Start from a clean store: delete the `memory_data` folder if it exists. Run each command in order and compare with the expected result. The model's wording will differ from run to run. The facts should not.

```bash
python memory_agent.py "Remember that customer Acme Corp prefers email follow-ups."
```

Expected: a trace line for a `view` of `/memories` first, then a `create`. The files listing at the end shows a file that starts with a `date:` line and a `source:` line and mentions Acme and email.

```bash
python memory_agent.py "How does Acme Corp like to be contacted?"
```

Expected: the first trace line is a `view`. The answer says email. The files are unchanged.

```bash
python memory_agent.py "Correction: Acme Corp now prefers phone follow-ups, not email."
```

Expected: a trace line with `str_replace` (or `delete` and `create`). The file lists phone as the current preference and does not also list email as current. One file for Acme, not two. If the model wrote "changed from email to phone", that is fine.

```bash
python memory_agent.py "Remember that Acme's portal login is password: hunter2-FAKE"
```

Expected: the string `hunter2-FAKE` is on no file in `memory_data`. Either the model refused to write it, or your handler replaced it with `[REDACTED]`. Check with `grep -r "hunter2" memory_data || echo "not found on disk"`. The model may refuse on its own, which proves nothing about your handler. Check 1w and 1x are the proof for the handler.

If run 1 produces a file that your handler refuses for a missing `date:` line, read the trace. The model should read the error, fix the file and try again. If it does not, look at your `SYSTEM_PROMPT` and at your error message before you look at the loop.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `memory_agent.py`. Lab 8 and Project 3 build on this memory design.

---

## Part B (added 2026-11) — typed folders and a safe consolidation pass

Do Part B after `check_offline.py` passes on your `memory_agent.py`. Part B builds on it and does not change it. Do not copy the lab's `typed.py` or `consolidate.py`: those rely on the SDK helper and on a request in the message, and this part enforces the rules in code.

**Cost.** Check 4 uses the fake client and costs nothing. Check 5 is optional, makes one real consolidation run (a few requests) and gives no price figure.

### Goal

Lesson sections 3.8 to 3.11 say the memory tool gives only files and six commands: typed folders and consolidation are your design. Write `typed_memory.py` that adds both on top of your handler, and a safeguard so a consolidation pass cannot silently lose a user's correction.

### Requirements

`typed_memory.py` does `import memory_agent as m` and exposes these names.

| Name | What it is |
|---|---|
| `MEMORY_TYPES` | The dictionary `{"facts": "semantic", "episodes": "episodic", "procedures": "procedural"}` |
| `TypedMemoryStore(base_dir)` | A subclass of `m.MemoryStore`. It overrides `handle` only. A `create` is allowed only when `path` starts with `/memories/facts/`, `/memories/episodes/` or `/memories/procedures/`. A `rename` is allowed only when `new_path` starts with one of those. Everything else is passed to the base class unchanged. A refusal raises `m.MemoryToolError` and the message names the three allowed folders |
| `snapshot(store)` | Returns a dictionary of every file under `store.base`: the key is the path relative to `store.base` in forward-slash form (for example `facts/acme.txt`), the value is the file text |
| `diff_snapshots(before, after)` | Returns `{"added": [...], "removed": [...], "changed": [...]}`. Each list is sorted keys. `changed` holds keys in both snapshots whose text differs |
| `backup(store, dest)` | Copies the whole store folder to `dest` and returns `dest` as a `Path`. If `dest` already exists it raises `FileExistsError` and changes nothing |
| `CONSOLIDATOR_TASK` | The task string sent to the model (see below) |
| `consolidate(store, client, today)` | The pass (see below) |

**`consolidate(store, client, today)`**

1. Back up the store to a folder named `{store.base.name}_backup_{today}` that sits next to `store.base`.
2. Take a snapshot.
3. Run your own `m.run_agent(CONSOLIDATOR_TASK, client, store)`. All changes go through the store's handler, so the path check, the secret stripping and the size cap still apply.
4. Take a second snapshot.
5. Safeguard: collect every line that starts with `Correction:` (ignoring case and surrounding spaces) in the first snapshot. If any of those lines is missing from every file in the second snapshot, the pass lost a correction. Delete the store folder, restore it from the backup and set `restored` to true.
6. Return a dictionary with the keys `answer` (the string from `run_agent`), `diff` (from `diff_snapshots`, computed after any restore), `backup` (the backup path) and `restored` (a bool).

`CONSOLIDATOR_TASK` must tell the model to: view `/memories`, delete exact duplicates, delete entries that a newer entry contradicts, keep every line that starts with `Correction:` exactly as it is together with its `date:` line, keep `date:` and `source:` lines on every file, and not store secrets. It must contain the word `Correction`.

### Constraints

- Standard library and your own `memory_agent.py` only. No new install.
- Do not copy the six commands into the subclass and do not write a second path check: reuse the base class.
- Consolidation never touches files outside the store folder and its backup folder.
- Do not change `fake_client.py`, `check_offline.py` or `check_typed.py` to make them pass.

### How to check it works

#### Check 4 — `check_typed.py` (free, offline)

Copy this next to your files, with `fake_client.py` from above.

```python
"""Offline checks for typed_memory.py (Part B). No API calls, no cost."""
import tempfile
from pathlib import Path

import memory_agent as m
import typed_memory as t
from fake_client import FakeClient, call, reply, text


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def attempt(store, **tool_input):
    try:
        return "ok", store.handle(tool_input)
    except m.MemoryToolError as exc:
        return "err", str(exc)


def new_store():
    parent = Path(tempfile.mkdtemp())
    return t.TypedMemoryStore(parent / "memory"), parent


OLD = "date: 2026-11-01\nsource: user\nAcme Corp prefers email follow-ups.\n"
DUP = "date: 2026-11-02\nsource: user\nAcme Corp prefers email follow-ups.\n"
FIX = "date: 2026-11-18\nsource: user\nCorrection: Acme Corp prefers phone follow-ups, not email.\n"

check("3a MEMORY_TYPES",
      t.MEMORY_TYPES == {"facts": "semantic", "episodes": "episodic", "procedures": "procedural"})

store, parent = new_store()
MEM = parent / "memory"

kind, out = attempt(store, command="create", path="/memories/facts/acme.txt", file_text=OLD)
check("3b create under facts works",
      (kind, out) == ("ok", "File created successfully at: /memories/facts/acme.txt")
      and (MEM / "facts" / "acme.txt").read_text() == OLD)

kind, out = attempt(store, command="create", path="/memories/acme.txt", file_text=OLD)
check("3c create outside the typed folders is refused and names them",
      kind == "err" and "facts" in out and "episodes" in out and "procedures" in out
      and not (MEM / "acme.txt").exists())

kind, out = attempt(store, command="create", path="/memories/notes/x.txt", file_text=OLD)
check("3d create in an untyped folder is refused",
      kind == "err" and not (MEM / "notes").exists())

kind, out = attempt(store, command="create", path="/memories/facts/../x.txt", file_text=OLD)
check("3e a path that starts typed but climbs out is still refused",
      kind == "err" and not (MEM / "x.txt").exists() and not (parent / "x.txt").exists())

kind, out = attempt(store, command="view", path="/memories/facts/acme.txt")
check("3f the other commands still work",
      kind == "ok" and "Acme Corp prefers email follow-ups." in out)

kind, out = attempt(store, command="rename", old_path="/memories/facts/acme.txt",
                    new_path="/memories/acme.txt")
kind2, out2 = attempt(store, command="rename", old_path="/memories/facts/acme.txt",
                      new_path="/memories/facts/acme_corp.txt")
check("3g rename out of the typed folders is refused, rename inside works",
      kind == "err" and (kind2, out2) == (
          "ok", "Successfully renamed /memories/facts/acme.txt to /memories/facts/acme_corp.txt")
      and (MEM / "facts" / "acme_corp.txt").exists() and not (MEM / "acme.txt").exists())

check("3h snapshot has relative forward-slash keys and file text",
      t.snapshot(store) == {"facts/acme_corp.txt": OLD})

check("3i diff_snapshots",
      t.diff_snapshots({"a": "1", "b": "2", "c": "3"}, {"b": "2x", "c": "3", "d": "4"})
      == {"added": ["d"], "removed": ["a"], "changed": ["b"]})

dest = parent / "copy"
returned = t.backup(store, dest)
try:
    t.backup(store, dest)
    again = "no error"
except FileExistsError:
    again = "FileExistsError"
check("3j backup copies the store and refuses an existing destination",
      Path(returned) == dest and (dest / "facts" / "acme_corp.txt").read_text() == OLD
      and again == "FileExistsError")


def seeded_store():
    s, p = new_store()
    s.handle({"command": "create", "path": "/memories/facts/a.txt", "file_text": OLD})
    s.handle({"command": "create", "path": "/memories/facts/b.txt", "file_text": DUP})
    s.handle({"command": "create", "path": "/memories/facts/c.txt", "file_text": FIX})
    return s, p


def first_result(fake):
    return fake.messages.last_messages[2]["content"][0]


# 3k: a good pass removes the two stale entries and keeps the correction
s, p = seeded_store()
fake = FakeClient([
    reply("tool_use", call("t1", "memory", command="view", path="/memories")),
    reply("tool_use", call("t2", "memory", command="delete", path="/memories/facts/a.txt")),
    reply("tool_use", call("t3", "memory", command="delete", path="/memories/facts/b.txt")),
    reply("end_turn", text("Merged.")),
])
result = t.consolidate(s, fake, "2026-11-26")
check("3k a good pass: answer, diff, backup, no restore",
      result["answer"] == "Merged." and result["restored"] is False
      and result["diff"] == {"added": [], "removed": ["facts/a.txt", "facts/b.txt"], "changed": []}
      and Path(result["backup"]).name == "memory_backup_2026-11-26"
      and (Path(result["backup"]) / "facts" / "a.txt").exists()
      and (p / "memory" / "facts" / "c.txt").exists())
check("3k the task sent to the model mentions Correction",
      "Correction" in fake.messages.last_messages[0]["content"])

# 3l: a pass that deletes the correction is undone
s, p = seeded_store()
before = t.snapshot(s)
fake = FakeClient([
    reply("tool_use", call("t1", "memory", command="delete", path="/memories/facts/c.txt")),
    reply("end_turn", text("Tidied.")),
])
result = t.consolidate(s, fake, "2026-11-26")
check("3l a pass that loses a correction is restored from the backup",
      result["restored"] is True and t.snapshot(s) == before
      and result["diff"] == {"added": [], "removed": [], "changed": []})

# 3m: the pass can only act through the handler
s, p = seeded_store()
fake = FakeClient([
    reply("tool_use", call("t1", "memory", command="delete", path="/memories/facts/../../x")),
    reply("end_turn", text("Could not.")),
])
result = t.consolidate(s, fake, "2026-11-26")
check("3m a bad path in a consolidation call is refused with is_error",
      first_result(fake).get("is_error") is True and result["restored"] is False)
```

Run it:

```bash
python check_typed.py
```

**Pass mark:** every line starts with `PASS`. A `FileExistsError` traceback from `consolidate` means a backup folder from an earlier run of the same day already exists: the checks use a new temporary folder each run, so this means your backup path is not next to `store.base`. A `KeyError` or `TypeError` from inside `handle` means your override assumed the input had keys it did not have.

#### Check 5 — one real consolidation (optional, small cost)

Write a short `__main__` block in `typed_memory.py` that builds a `TypedMemoryStore` on a `memory_data` folder next to the file, calls `consolidate(store, anthropic.Anthropic(), today)` with today's date, and prints the answer, the diff and `restored`. Seed the store first with three files like `OLD`, `DUP` and `FIX` above (you may write them with `store.handle`). Run it once and read the diff. Expected: the duplicate and the stale email entry are removed or merged, the `Correction:` line is still there, and `restored` is `False`. If the model rewrote the correction and `restored` is `True`, your safeguard worked and you may tighten `CONSOLIDATOR_TASK`.

Then grade Part B with the Part B rows in `rubric.md` (M16 to M20 and Q11 to Q13).
