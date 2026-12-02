Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_client.py`, `check_offline.py`, and `check_part_b.py` in Part B) and the outputs stated for them.

# 3.2 Solo exercise — a mini harness around your 2.2 loop

Build this from a blank file. Do not copy your lab notes or your 2.2 file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours.

**Cost.** Checks 1 to 3 use a scripted fake client and cost nothing. They need no API key and no installed package. Check 4 is three real runs against the Claude API, each 1 to 5 short requests. That is a very small cost, but the content team did not check current prices, so look at the pricing page in the official docs.

**Code quality:** learning prototype, not production.

---

## Goal

In the lab you watched Claude Code's harness from the outside. Now you build a very small one, so that you can point at each part in code.

Take the loop you wrote in 2.2 and add four things that Claude Code has and your 2.2 loop does not:

1. a **permission check** between "the model asks for a tool" and "the tool runs"
2. an **edit tool** with the three `Edit` checks: read before edit, match, uniqueness
3. a **checkpoint** before each edit, and a rewind
4. a **transcript**: a JSONL file that records every message, tool use and result as it happens

The agent works on files in one folder, called the workspace. The check script builds a throwaway workspace with one synthetic file. No real project is touched.

**If your 2.2 loop is broken or missing:** do not repair it. Start from the loop in section 5 of the 2.2 lesson, as it stands.

---

## Requirements

Write one file, `mini_harness.py`. A folder named `work/` inside this topic folder is a fine place for it.

### R1. Module layout

The check script imports these names.

| Name | What it is |
|---|---|
| `TOOLS` | The list of two tool definitions |
| `MAX_TURNS` | Integer limit on requests to the model in one run. Use 8 |
| `NEEDS_PERMISSION` | A set of tool names that need permission. It contains `ws_edit_file` only |
| `Session` | A class. See R2 |
| `run_tool(name, tool_input, session)` | The dispatcher. Returns a dictionary on success. Raises an exception on any failure. It does **not** check permission |
| `run_agent(task, client, session)` | Runs the loop for one task and returns a string. `client` is passed in |
| `rewind(session)` | Restores the most recent checkpoint. See R5 |

Do not import `anthropic` at the top of the file. Import it only inside the `if __name__ == "__main__":` block, so that the offline checks run without the package.

### R2. The `Session` class

`Session(root, transcript_dir, permission)` holds everything that belongs to one run.

| Attribute | What it holds |
|---|---|
| `root` | The workspace folder |
| `session_id` | A new unique string for each `Session` |
| `transcript_path` | `<transcript_dir>/<session_id>.jsonl`. The constructor creates `transcript_dir` if it does not exist |
| `permission` | A function `permission(tool_name, tool_input)` that returns `True` to allow or `False` to deny |
| `read_paths` | The files read in this session. Starts empty |
| `checkpoints` | A list. Starts empty. One item is added before each edit that changes a file |

### R3. Two tool definitions

| Tool name | Inputs | Returns on success |
|---|---|---|
| `ws_read_file` | `path` (string, relative to the workspace) | `{"path": ..., "content": ...}` |
| `ws_edit_file` | `path` (string), `old_string` (string), `new_string` (string), `replace_all` (boolean, optional, default false) | `{"path": ..., "replacements": ...}` where `replacements` is how many occurrences were replaced |

- Each definition has `name`, `description` and `input_schema`, written by hand, as in 2.2.
- Each `description` has at least 3 to 4 sentences: what the tool does, when to use it and when not to, what each parameter means, and at least one caveat.
- `required` lists every input except `replace_all`.

### R4. Tool functions

The `input` of a `tool_use` block was written by the model. Check the values before you act on them (2.2).

**Both tools**

- `path` must point to an existing file **inside** the workspace. A path that leaves the workspace (`../outside.txt`, or an absolute path to a file elsewhere) is rejected.
- A missing input, a missing file and an unknown tool name each raise an exception.
- Each exception message says what went wrong and what to try next.

**`ws_edit_file`: the three checks, in this order**

1. **Read before edit.** The file must have been read with `ws_read_file` in this session. If not, raise.
2. **Match.** `old_string` must appear in the file exactly as written. If it appears zero times, raise. No trimming, no regex, no fuzzy matching.
3. **Uniqueness.** If `old_string` appears more than once and `replace_all` is not true, raise. The message names the two ways out.

A rejected edit changes nothing on disk and adds no checkpoint.

### R5. Checkpoints and rewind

- Just before `ws_edit_file` writes a file, it saves the file's current content as a checkpoint on `session.checkpoints`.
- `rewind(session)` restores the most recent checkpoint to disk, removes it from the list, and returns the path it restored. With no checkpoint left, it returns `None`.
- Checkpoints cover file contents only.
- Simplification: this toy checkpoints before each edit. Claude Code takes its checkpoint before each prompt that starts a turn (not per edit), and keeps the last 100.

### R6. The permission check

- The check lives in the loop, not in the tool function.
- For each `tool_use` block whose name is in `NEEDS_PERMISSION`, call `session.permission(name, tool_input)` before the tool runs.
- If the answer is `False`, the tool does **not** run. The model still gets a `tool_result` for that call, with `is_error` set to true and a rejection message as content. The loop continues.
- `ws_read_file` runs without asking.

### R7. The loop

Everything you learned in 2.2 still holds:

- Hand-written. Send `TOOLS` on every request.
- Handle every `tool_use` block. Send exactly one `tool_result` per `tool_use`, all in one `user` message, straight after the assistant message with `response.content` unchanged.
- A tool that raises gets a `tool_result` with `is_error` set to true and the exception message as content.
- Decide from `stop_reason` and block `type` only.
- Run tools only when `stop_reason` is `tool_use`.
- Print one trace line per tool call: the turn number, the tool name and whether it was run, failed or denied.

`run_agent` returns a string whose start says how the run ended:

| How the run ended | Returned string |
|---|---|
| `end_turn` | The model's final text, nothing added |
| Reached `MAX_TURNS` requests while the model still wanted tools | Starts with `[stopped` |
| `max_tokens` | Starts with `[cut off` |
| `refusal` | Starts with `[refused` |
| Any other stop reason | Starts with `[stopped` and names the stop reason |

### R8. The transcript

Append one JSON object per line to `session.transcript_path`. Write each line **when the thing happens**, not at the end of the run. Every entry has a `kind`.

| `kind` | When | Other fields |
|---|---|---|
| `user` | Once, before the first request | `text` |
| `assistant_text` | For each text block in a response | `turn`, `text` |
| `tool_use` | For each `tool_use` block, before the permission check | `turn`, `id`, `name`, `input` |
| `tool_result` | Directly after its `tool_use` entry, whether the tool ran, failed or was denied | `turn`, `tool_use_id`, `is_error` (true or false), `content` |
| `end` | Once, when the run ends | `reason`: the final `stop_reason`, or `max_turns` if the cap was hit |

Order inside one response: first one `assistant_text` entry per text block. Then, only if `stop_reason` is `tool_use`, for each `tool_use` block a `tool_use` entry followed directly by its `tool_result` entry.

### R9. Script mode

`python mini_harness.py <workspace_dir> "<task>"` must:

- create the Anthropic client, which reads `ANTHROPIC_API_KEY` from the environment
- create a `Session` whose transcripts go in a folder **outside** the workspace (for example `~/.mini-harness/transcripts`)
- use a permission function that prints the tool name and input, and asks `Allow? [y/N]` on the keyboard
- print the string returned by `run_agent`, then the transcript path and the number of checkpoints
- if there is a checkpoint, ask `Rewind the last edit? [y/N]` and call `rewind` on `y`

### R10. A short written part

Create `flow.md` next to your code, with two things:

1. A table with one row for each of these parts of your file: the first `messages` entry, `TOOLS`, the permission check, `run_tool`, the checkpoint, the `tool_result` you send back, the denial result, the transcript, the `MAX_TURNS` cap, the `end_turn` exit. For each row give: the line or function in your file, what it corresponds to in Claude Code, and whether your 2.2 loop already had it.
2. Five to eight sentences: what Claude Code's harness still has that your mini harness does not, and what you would add first to keep a long run inside the context window.

---

## Constraints

- Only the Python standard library, plus the `anthropic` package in script mode.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, in the transcript or in an error message.
- No shell tool. Do not run model-supplied commands.
- Tools never read or write outside the workspace.
- Use `tool_choice` at its default. Use the model ID from your 2.2 lab.
- Do not add compaction, hooks, resume or fork. They are for the written part only.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

This is test scaffolding, not part of your answer. It is the same file as in the 2.2 exercise. If you still have it, reuse it. It is a scripted stand-in for the Anthropic client. It returns the responses you give it, in order, and it copies one API rule: every `tool_use` block must be answered by a `tool_result` block in the next message.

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
        self.last_messages = None

    def create(self, **kwargs):
        if self.calls >= 50:
            raise RuntimeError(
                "Simulated runaway: 50 model calls in one run. "
                "With the real API this would still be spending money."
            )
        messages = kwargs["messages"]
        self._check_tool_results(messages)
        self.tools_sent.append(bool(kwargs.get("tools")))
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

Copy this into the same folder. It builds each workspace in a temporary folder, so it never touches your own files.

```python
"""Offline checks for mini_harness.py. No API calls, no cost."""
import json
import tempfile
from pathlib import Path

import mini_harness as harness
from fake_client import FakeClient, call, reply, text

READ = "ws_read_file"
EDIT = "ws_edit_file"
ORIGINAL = "def add(a, b):\n    return a - b\n\n\ndef sub(a, b):\n    return a - b\n"
OLD_ADD = "def add(a, b):\n    return a - b"
NEW_ADD = "def add(a, b):\n    return a + b"
FIXED = ORIGINAL.replace(OLD_ADD, NEW_ADD)


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def allow(name, tool_input):
    return True


def fresh(permission=allow):
    """A new synthetic workspace, a new transcript folder and a new session."""
    base = Path(tempfile.mkdtemp())
    root = base / "workspace"
    root.mkdir()
    (root / "calc.py").write_text(ORIGINAL, encoding="utf-8")
    (base / "outside.txt").write_text("not in the workspace", encoding="utf-8")
    session = harness.Session(root, base / "transcripts", permission)
    return root, session


def on_disk(root):
    return (root / "calc.py").read_text(encoding="utf-8")


def entries(session):
    lines = Path(session.transcript_path).read_text(encoding="utf-8").splitlines()
    return [json.loads(line) for line in lines if line.strip()]


def raises(name, tool_input, session):
    """True if run_tool raises an exception with a message of useful length."""
    try:
        harness.run_tool(name, tool_input, session)
    except Exception as exc:
        return len(str(exc)) > 20
    return False


def read_reply(call_id):
    return reply("tool_use", text("I will read the file first."),
                 call(call_id, READ, path="calc.py"))


def edit_reply(call_id):
    return reply("tool_use",
                 call(call_id, EDIT, path="calc.py", old_string=OLD_ADD, new_string=NEW_ADD))


# --- Check 1: tool definitions ---
check("1a two tools with the required names",
      sorted(t["name"] for t in harness.TOOLS) == [EDIT, READ])
check("1b each description has several sentences (rough count of full stops)",
      all(t["description"].count(".") >= 3 for t in harness.TOOLS))
check("1c each input_schema is an object with a required list",
      all(t["input_schema"]["type"] == "object" and t["input_schema"].get("required")
          for t in harness.TOOLS))

# --- Check 2: the tool functions, the three Edit checks, checkpoints ---
root, session = fresh()
good_edit = {"path": "calc.py", "old_string": OLD_ADD, "new_string": NEW_ADD}
check("2a edit before read is rejected", raises(EDIT, good_edit, session))
check("2a the file is unchanged", on_disk(root) == ORIGINAL)
out = harness.run_tool(READ, {"path": "calc.py"}, session)
check("2b read returns the file content", out.get("content") == ORIGINAL)
check("2c one extra space is a miss",
      raises(EDIT, {"path": "calc.py", "old_string": "return a -  b",
                    "new_string": "return a + b"}, session))
check("2d a string that appears twice is rejected",
      raises(EDIT, {"path": "calc.py", "old_string": "return a - b",
                    "new_string": "return a + b"}, session))
check("2e rejected edits changed nothing and took no checkpoint",
      on_disk(root) == ORIGINAL and len(session.checkpoints) == 0)
out = harness.run_tool(EDIT, good_edit, session)
check("2f a unique string is replaced once",
      on_disk(root) == FIXED and out.get("replacements") == 1)
check("2g one checkpoint was taken", len(session.checkpoints) == 1)
check("2h rewind restores the file",
      bool(harness.rewind(session)) and on_disk(root) == ORIGINAL)
check("2i rewind with no checkpoint returns None", harness.rewind(session) is None)
out = harness.run_tool(EDIT, {"path": "calc.py", "old_string": "a - b",
                              "new_string": "a + b", "replace_all": True}, session)
check("2j replace_all changes every occurrence",
      out.get("replacements") == 2 and on_disk(root) == ORIGINAL.replace("a - b", "a + b"))

root, session = fresh()
bad_inputs = [
    (READ, {"path": "../outside.txt"}),
    (READ, {"path": str(root.parent / "outside.txt")}),
    (READ, {"path": "missing.py"}),
    (READ, {}),
    (EDIT, {"path": "calc.py", "new_string": "x"}),
    ("ws_delete_file", {"path": "calc.py"}),
]
for name, bad in bad_inputs:
    check(f"2k rejects {name} {bad}", raises(name, bad, session))

# --- Check 3: the loop, against scripted responses ---
# 3a: read, edit, answer. Permission allows everything.
root, session = fresh()
fake = FakeClient([read_reply("toolu_1"), edit_reply("toolu_2"),
                   reply("end_turn", text("Fixed add in calc.py."))])
answer = harness.run_agent("scripted task", fake, session)
check("3a returns the final text", "Fixed add in calc.py." in answer)
check("3a made exactly 3 requests and sent tools on each",
      fake.messages.calls == 3 and fake.messages.tools_sent == [True, True, True])
check("3a the file on disk was edited", on_disk(root) == FIXED)
check("3a a checkpoint was taken", len(session.checkpoints) == 1)
check("3a transcript entries are in the required order",
      [e.get("kind") for e in entries(session)] ==
      ["user", "assistant_text", "tool_use", "tool_result",
       "tool_use", "tool_result", "assistant_text", "end"])
check("3a the transcript file is named after the session ID",
      Path(session.transcript_path).name == session.session_id + ".jsonl")
check("3a rewind after the run restores the file",
      bool(harness.rewind(session)) and on_disk(root) == ORIGINAL)

# 3b: the edit is denied
asked = []


def record_and_deny(name, tool_input):
    asked.append(name)
    return False


root, session = fresh(record_and_deny)
fake = FakeClient([read_reply("toolu_1"), edit_reply("toolu_2"),
                   reply("end_turn", text("The edit was denied, so calc.py is unchanged."))])
answer = harness.run_agent("scripted task", fake, session)
denied = fake.messages.last_messages[4]["content"][0]
check("3b the loop survived the denial and returned the final text",
      "calc.py is unchanged" in answer and fake.messages.calls == 3)
check("3b the denial went back as a tool_result with is_error",
      denied.get("is_error") is True and denied.get("tool_use_id") == "toolu_2")
check("3b the denied edit did not run",
      on_disk(root) == ORIGINAL and len(session.checkpoints) == 0)
check("3b permission was asked for the edit only, not for the read", asked == [EDIT])
check("3b the denial is in the transcript",
      any(e.get("kind") == "tool_result" and e.get("tool_use_id") == "toolu_2"
          and e.get("is_error") is True for e in entries(session)))

# 3c: two calls in one response, and one of them fails
root, session = fresh()
fake = FakeClient([
    reply("tool_use", call("toolu_1", READ, path="calc.py"),
          call("toolu_2", READ, path="missing.py")),
    reply("end_turn", text("calc.py exists. missing.py does not.")),
])
answer = harness.run_agent("scripted task", fake, session)
results = fake.messages.last_messages[2]["content"]
check("3c two tool_use blocks got two tool_results in one message", len(results) == 2)
check("3c the good call succeeded and the bad call is an error",
      len(results) == 2 and not results[0].get("is_error")
      and results[1].get("is_error") is True)

# 3d: a model that never stops asking for tools
root, session = fresh()
fake = FakeClient([reply("tool_use", call("toolu_1", READ, path="calc.py"))],
                  repeat_last=True)
answer = harness.run_agent("scripted task", fake, session)
check("3d stopped at MAX_TURNS requests and says so",
      fake.messages.calls == harness.MAX_TURNS and answer.startswith("[stopped"))
last = entries(session)[-1]
check("3d the transcript ends with reason max_turns",
      last.get("kind") == "end" and last.get("reason") == "max_turns")

# 3e and 3f: stop reasons that are not a finished answer
root, session = fresh()
answer = harness.run_agent("scripted task",
                           FakeClient([reply("max_tokens", text("The fix is"))]), session)
check("3e max_tokens is reported as cut off, with the reason in the transcript",
      answer.startswith("[cut off") and entries(session)[-1].get("reason") == "max_tokens")
root, session = fresh()
answer = harness.run_agent("scripted task", FakeClient([reply("refusal")]), session)
check("3f refusal is reported", answer.startswith("[refused"))

# 3g: the run dies on the second request. What is already on disk?
root, session = fresh()
fake = FakeClient([reply("tool_use", call("toolu_1", READ, path="calc.py"))])
try:
    harness.run_agent("scripted task", fake, session)
except Exception:
    pass  # the fake has no second response, so the second request fails
check("3g entries were written as they happened, before the failure",
      [e.get("kind") for e in entries(session)][:3] == ["user", "tool_use", "tool_result"])

# 3h: sessions are separate
check("3h two sessions get two transcript files",
      fresh()[1].transcript_path != fresh()[1].transcript_path)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** 40 lines, and every one starts with `PASS`. Your own trace lines will be mixed in between them. If the script crashes instead, read the error:

- `Simulated 400: tool_use ids were found without tool_result blocks ...` means a `tool_use` block did not get its `tool_result`. Look at what your loop does on a denial and on a tool failure.
- `Simulated runaway: 50 model calls ...` means nothing stopped your loop.
- A traceback from inside `run_tool` during check 3 means an exception escaped your loop.
- `FileNotFoundError` on a `.jsonl` path means the transcript was never written, or its folder was never created.

### Check 4 — three real runs (small cost)

Set up once. Use a virtual environment that has the `anthropic` package (your 2.2 `work/.venv` is fine), and make sure `ANTHROPIC_API_KEY` is set in the shell as in topic 1.6. Never write the key into a file.

Create a synthetic workspace **outside** this learning workspace:

```bash
mkdir -p ~/cc-lab/harness-ws
```

Create `~/cc-lab/harness-ws/calc.py` with this content:

```python
def add(a, b):
    return a - b


def sub(a, b):
    return a - b
```

**Run 1 — allow, then rewind.**

```bash
python mini_harness.py ~/cc-lab/harness-ws "calc.py has a bug: add(2, 3) returns -1. Read the file, fix only the add function, then say what you changed."
```

Answer `y` at the permission prompt. Before you answer the rewind question, look at the file in a second terminal with `cat ~/cc-lab/harness-ws/calc.py`. Then answer `y` to the rewind and look again.

Expected: a trace line for `ws_read_file` with no prompt. A prompt for `ws_edit_file` that shows the input. You may see one edit fail first, because `return a - b` appears twice, followed by a second edit with a longer `old_string`. After the edit, `add` returns `a + b` and `sub` is unchanged. The script prints a transcript path outside the workspace and `1` checkpoint. After the rewind, the file is back to the original.

**Run 2 — deny.** The same command. Answer `n` at every permission prompt.

Expected: no crash and no 400 error. The model's final answer says it could not make the change. The file is unchanged. Checkpoints: `0`. No rewind question.

**Run 3 — no tool needed.**

```bash
python mini_harness.py ~/cc-lab/harness-ws "In one sentence, what is a checkpoint in a coding agent?"
```

Expected: no trace lines, no prompt, a one-sentence answer.

**Then look at one transcript.** Use the path printed by run 1.

```bash
wc -l <transcript path>
head -n 4 <transcript path>
```

Expected: one JSON object per line, starting with a `user` entry. Note that the `tool_result` entry for the read holds the whole content of `calc.py`. Think about what that means for a real project before you grade the security section of the rubric.

### Then grade yourself

Open `rubric.md` and grade your file and your `flow.md`. After that, read `solution.md` and compare.

Keep `mini_harness.py`. It is your own small picture of what Claude Code does around the loop.

---

# Part B — context guards: output caps, exit codes and compaction with a hook (added 2026-11, deepening)

Do Part A first. Part B is a second, separate build. It covers lesson sections 3.15 (tool output limits), 3.18 (compaction budgets and the `PreCompact` hook) and common mistakes 3 and 14. It does not change `mini_harness.py`, and `check_offline.py` must still print 40 `PASS` lines when you are done.

**Time:** about 75 minutes. **Cost:** none. Standard library only, no API key, no network, no Claude Code session. All data is synthetic.

**Code quality:** learning prototype.

## Goal

Write `ctx_tools.py` from a blank file: three small pieces that a harness needs once a session gets long. They are the toy versions of rules the lesson gives: what comes back from a big tool result, which exit codes count as a failure, and what a compaction keeps.

**Honesty note.** The numbers (30,000 characters, 2,000-character preview, 10,000 for a failure, five files, 5,000 and 25,000 tokens, 10,000 for hook text) are the lesson's. They are version-gated, so keep each one as a named constant and say in `notes-b.md` where you would re-check it. Where the docs are silent (for example the wording of the marker) the spec below says "the toy's choice". Do not treat those choices as Claude Code behaviour.

## Requirements

### RB1. `cap_output(text, is_error, spill_dir, limit=30_000, preview=2_000, error_limit=10_000)`

Returns the string that goes back into context.

- A valid result (`is_error` false) of `limit` characters or fewer comes back unchanged.
- A valid result over `limit`: write the whole text to one file inside `spill_dir` (create the folder if needed; name the file from a hash of the text so the same text gives the same file). Return a string that contains the full file path and the first `preview` characters of the text, and nothing more of it.
- A failure (`is_error` true) of `error_limit` characters or fewer comes back unchanged.
- A failure over `error_limit`: keep the first `error_limit // 2` characters and the last `error_limit // 2` characters, with a marker between them that says how many characters were left out (the marker wording is the toy's choice). Write **no** file.

### RB2. `is_failure(command, exit_code)`

Returns true when a `Bash`-style result counts as a failure.

- Exit code 0 is never a failure.
- Exit code 1 is **not** a failure when the command is one of `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff` or `git grep`. Look at the first word of the command text, and the first two words for the git forms.
- Every other non-zero exit code is a failure, and so is exit code 1 for any other command.

### RB3. `compact(state, trigger, hook=None, custom_instructions=None, recovering=False)` and `ContextLimitError`

Models one compaction. `state` is a dictionary with these keys, and `compact` must not change it:

| Key | Holds |
|---|---|
| `history` | A list of strings: the conversation |
| `files` | A list of `{"path", "mtime", "tokens"}`: files Claude has read or edited |
| `skills` | A list of `{"name", "tokens"}`, oldest invoked first |
| `claude_md` | The text of the project-root CLAUDE.md |
| `nested_rules` | A list of nested CLAUDE.md or path-scoped rule names |

`trigger` is `"manual"` or `"auto"`; anything else raises `ValueError`. `hook` is `None` or a function `hook(trigger, custom_instructions)` that returns `(exit_code, text)`. It stands in for a `PreCompact` hook (its exit code and its stdout or stderr).

1. **What the hook is given.** For `manual`, `custom_instructions` is what the user typed after `/compact`, or `None`. For `auto` it is always `None`, whatever the caller passed.
2. **Exit code 2 blocks.**
   - `manual`: return `{"compacted": False, "shown": <the hook's text>, "history": <a copy of the history>}`.
   - `auto`, not `recovering`: the compaction is skipped and the conversation continues uncompacted. Return the same shape with `"shown": None`.
   - `auto` with `recovering=True` (the compaction was recovering from an API context-limit error): raise `ContextLimitError`, so the request fails.
3. **Exit code 0.** If the hook printed text, it joins the instructions for the summary. The hooks page says: "Keep that stdout under 10,000 characters per hook. Claude Code cuts longer output at the cap and appends a marker." So the documented behaviour is the spec: if the text is longer than 10,000 characters, keep the first 10,000 characters and append a marker. The marker wording is the toy's choice (the page does not give it); keep the marker under 2,000 characters. Text of 10,000 characters or fewer is kept as it is. Any other exit code is ignored (the docs read for this topic do not say what it does).
4. **A successful compaction returns** `{"compacted": True, "shown": None, "history": [...], "instructions": [...], "files": [...], "skills": [...], "claude_md": ..., "nested_rules": [...]}` where:
   - `history` is a list holding one string that starts with `SUMMARY`
   - `instructions` is the `custom_instructions` that were passed to the hook (if not `None`), then the hook text (if any, cut at 10,000 characters with a marker as in step 3)
   - `files` holds up to five files, **most recently modified first**, as `{"path", "referenced"}`; `referenced` is true for a file over 5,000 tokens (it comes back as a path only)
   - `skills` holds the skill bodies after two limits: each capped at 5,000 tokens, then, while the total is over 25,000, the **oldest** is dropped
   - `claude_md` is the same text (it is re-read from disk)
   - `nested_rules` is empty (they are summarized away and reload on demand)

### RB4. A short written part

Create `notes-b.md` with four to six sentences: (a) which constants are version-gated and which docs page you would re-check each one against; (b) which behaviours in your module are the toy's own choice and not documented; (c) why a blocked compaction that was recovering from a context-limit error must fail the request instead of carrying on.

## Constraints

- Only the Python standard library.
- No network and no real files outside `spill_dir`. Never put a real secret in any test data.
- Each lesson number is a named module-level constant, not a literal inside a function.
- `compact` and `cap_output` never touch your Part A files.

## How to check it works

Save this as `check_part_b.py` in the same folder as `ctx_tools.py`. It builds its own temporary folder.

```python
"""Offline checks for Part B (ctx_tools.py). No API calls, no cost."""
import tempfile
from pathlib import Path

import ctx_tools as ct


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def make_state(skills=None):
    files = [{"path": f"f{i}.py", "mtime": i, "tokens": 100} for i in range(1, 8)]
    files.append({"path": "big.py", "mtime": 4.5, "tokens": 9000})
    if skills is None:
        skills = [{"name": name, "tokens": 5000} for name in "abcdef"]
        skills[0]["tokens"] = 6000
    return {
        "history": ["u1", "a1", "u2"],
        "files": files,
        "skills": skills,
        "claude_md": "Never change files under migrations/.",
        "nested_rules": ["src/CLAUDE.md"],
    }


def hook_returning(code, text=""):
    def hook(trigger, custom):
        return code, text
    return hook


class Recorder:
    def __init__(self):
        self.seen = []

    def __call__(self, trigger, custom):
        self.seen.append((trigger, custom))
        return 0, ""


# --- RB1: cap_output ---
spill = Path(tempfile.mkdtemp())
small = "x" * 100
check("1a small valid output is returned unchanged",
      ct.cap_output(small, False, spill) == small)
edge = "x" * 30000
check("1b valid output of exactly 30,000 characters is unchanged",
      ct.cap_output(edge, False, spill) == edge and not list(spill.glob("*")))
big = "line of text\n" * 3000
out = ct.cap_output(big, False, spill)
files = list(spill.glob("*"))
check("1c valid output over the limit is saved whole to one file in spill_dir",
      len(files) == 1 and files[0].read_text(encoding="utf-8") == big)
check("1d the result names the file and shows only a 2,000-character preview",
      bool(files) and str(files[0]) in out and big[:2000] in out
      and big[:2100] not in out and len(out) < len(big))
err = "E" * 4000 + "M" * 4000 + "T" * 4000
out = ct.cap_output(err, True, spill)
check("1e failure output over the limit keeps the first and last 5,000 characters",
      out.startswith("E" * 4000 + "M" * 1000) and out.endswith("M" * 1000 + "T" * 4000)
      and "M" * 1001 not in out and len(out) < len(err))
check("1f failure output writes no file, and exactly 10,000 characters is unchanged",
      len(list(spill.glob("*"))) == 1 and ct.cap_output("e" * 10000, True, spill) == "e" * 10000)
table = [
    ("grep foo notes.txt", 1, False), ("find . -name x.py", 1, False),
    ("git diff HEAD", 1, False), ("test -f x", 1, False), ("[ -f x ]", 1, False),
    ("python run.py", 1, True), ("git status", 1, True),
    ("grep foo notes.txt", 2, True), ("npm test", 0, False),
]
check("1g exit code 1 is a failure except for the listed commands",
      all(ct.is_failure(cmd, code) == want for cmd, code, want in table))

# --- RB3: compact ---
r = ct.compact(make_state(), "manual")
check("2a the five most recently modified files come back, newest first",
      [f["path"] for f in r["files"]] == ["f7.py", "f6.py", "f5.py", "big.py", "f4.py"])
check("2b only the file over 5,000 tokens comes back as a reference",
      {f["path"]: f["referenced"] for f in r["files"]} ==
      {"f7.py": False, "f6.py": False, "f5.py": False, "big.py": True, "f4.py": False})
check("2c skill bodies: oldest dropped until the total is 25,000 or less",
      [s["name"] for s in r["skills"]] == list("bcdef")
      and sum(s["tokens"] for s in r["skills"]) <= 25000)
alone = ct.compact(make_state([{"name": "a", "tokens": 6000}]), "manual")
check("2d one skill body is capped at 5,000 tokens",
      alone["skills"] == [{"name": "a", "tokens": 5000}])
check("2e history becomes one summary; CLAUDE.md stays; nested rules are gone",
      len(r["history"]) == 1 and r["history"][0].startswith("SUMMARY")
      and r["claude_md"] == "Never change files under migrations/."
      and r["nested_rules"] == [])
check("2f manual instructions are passed on; with none, the list is empty",
      ct.compact(make_state(), "manual", None, "focus on the API changes")["instructions"]
      == ["focus on the API changes"]
      and ct.compact(make_state(), "manual")["instructions"] == [])
rec = Recorder()
ct.compact(make_state(), "auto", rec, "ignored")
ct.compact(make_state(), "manual", rec, "keep paths")
check("2g the hook gets None for auto and the user's text for manual",
      rec.seen == [("auto", None), ("manual", "keep paths")])
short = ct.compact(make_state(), "auto", hook_returning(0, "keep file paths"))
long = ct.compact(make_state(), "auto", hook_returning(0, "k" * 12000))
kept = long["instructions"][0] if len(long["instructions"]) == 1 else ""
check("2h exit 0 text joins the instructions; over 10,000 characters is cut there and a marker added",
      short["instructions"] == ["keep file paths"]
      and kept[:10000] == "k" * 10000 and 10000 < len(kept) < 12000)
m = ct.compact(make_state(), "manual", hook_returning(2, "blocked by policy"))
check("2i exit 2 on manual: not compacted, the message is shown, history unchanged",
      m["compacted"] is False and m["shown"] == "blocked by policy"
      and m["history"] == ["u1", "a1", "u2"])
a = ct.compact(make_state(), "auto", hook_returning(2, "blocked by policy"))
check("2j exit 2 on auto: skipped quietly, history unchanged",
      a["compacted"] is False and a["shown"] is None and a["history"] == ["u1", "a1", "u2"])
try:
    ct.compact(make_state(), "auto", hook_returning(2, "no"), recovering=True)
    raised = False
except ct.ContextLimitError:
    raised = True
check("2k exit 2 while recovering from a context-limit error raises ContextLimitError", raised)
check("2l with no hook, compaction goes ahead",
      ct.compact(make_state(), "auto")["compacted"] is True)
```

Run it:

```bash
python check_part_b.py
```

**Pass mark:** 19 lines, every one starting with `PASS`. The labels are `1a` to `1g` and `2a` to `2l`. If it crashes, read the traceback: `ModuleNotFoundError` means `ctx_tools.py` is not in the same folder; a `KeyError` in `compact` usually means you read a key from `state` that the table does not list.

**Then grade yourself** with section 3b of `rubric.md`, and compare with Part C of `solution.md`.
