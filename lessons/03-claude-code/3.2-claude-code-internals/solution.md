Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.2 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and `debug.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the mini harness

### A.1 Reference `mini_harness.py`

```python
"""Mini harness around the 2.2 loop. Learning prototype, not production."""
import json
import sys
import uuid
from pathlib import Path

MODEL = "claude-sonnet-5-5"  # the ID from the 2.2 lesson. Confirm it before a real run
MAX_TURNS = 8                # hard stop: most requests to the model in one run
NEEDS_PERMISSION = {"ws_edit_file"}

TOOLS = [
    {
        "name": "ws_read_file",
        "description": (
            "Read one text file in the workspace and return its full content. Use "
            "this before you answer a question about a file, and always before you "
            "edit a file with ws_edit_file. Do not use it to list which files "
            "exist. It needs an exact path. path is the file path relative to the "
            "workspace folder, such as calc.py. Paths that leave the workspace are "
            "rejected. The whole file is returned, so do not read a file you do "
            "not need."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
        },
    },
    {
        "name": "ws_edit_file",
        "description": (
            "Replace text in one workspace file by exact string replacement. Use "
            "this to change a file after you have read it with ws_read_file in "
            "this session. An edit to an unread file is rejected. Do not use it "
            "to create a new file. path is the file path relative to the "
            "workspace. old_string is the exact text to replace, with the same "
            "spaces and line breaks as in the file. There is no regex and no "
            "fuzzy matching. new_string is the text to put in its place. "
            "old_string must appear exactly once in the file. If it appears more "
            "often, give a longer old_string that includes nearby lines, or set "
            "replace_all to true to change every occurrence. The user may deny "
            "an edit, and a denied edit changes nothing."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "path": {"type": "string"},
                "old_string": {"type": "string"},
                "new_string": {"type": "string"},
                "replace_all": {"type": "boolean"},
            },
            "required": ["path", "old_string", "new_string"],
        },
    },
]


class Session:
    """Everything that belongs to one run: workspace, permission, read list,
    checkpoints and the transcript file."""

    def __init__(self, root, transcript_dir, permission):
        self.root = Path(root).resolve()
        self.session_id = uuid.uuid4().hex
        transcript_dir = Path(transcript_dir)
        transcript_dir.mkdir(parents=True, exist_ok=True)
        self.transcript_path = transcript_dir / f"{self.session_id}.jsonl"
        self.permission = permission
        self.read_paths = set()
        self.checkpoints = []

    def record(self, kind, **fields):
        """Append one transcript entry now, so it is on disk if the run dies."""
        entry = {"kind": kind, **fields}
        with open(self.transcript_path, "a", encoding="utf-8") as handle:
            handle.write(json.dumps(entry) + "\n")


def _resolve(tool_input, session):
    """Return the real path of an existing file inside the workspace, or raise."""
    raw = tool_input.get("path")
    if not isinstance(raw, str) or not raw.strip():
        raise ValueError(
            "Missing input 'path'. Give the file path relative to the workspace, "
            "such as 'calc.py', and call the tool again."
        )
    target = (session.root / raw).resolve()
    if session.root not in target.parents:
        raise ValueError(
            f"Path {raw!r} is outside the workspace. Use a path relative to the "
            "workspace, with no '..' and no absolute path."
        )
    if not target.is_file():
        raise ValueError(
            f"No file at {raw!r} in the workspace. Check the name and try again, "
            "or tell the user the file does not exist."
        )
    return target


def _read_file(tool_input, session):
    target = _resolve(tool_input, session)
    content = target.read_text(encoding="utf-8")
    session.read_paths.add(target)
    return {"path": tool_input["path"], "content": content}


def _edit_file(tool_input, session):
    target = _resolve(tool_input, session)
    old = tool_input.get("old_string")
    new = tool_input.get("new_string")
    replace_all = tool_input.get("replace_all", False)
    if not isinstance(old, str) or old == "":
        raise ValueError(
            "Missing input 'old_string'. Give the exact text to replace, copied "
            "from the file, and call the tool again."
        )
    if not isinstance(new, str):
        raise ValueError(
            "Missing input 'new_string'. Give the replacement text and call the "
            "tool again."
        )
    if not isinstance(replace_all, bool):
        raise ValueError("replace_all must be true or false. Call the tool again.")

    # Check 1: read before edit
    if target not in session.read_paths:
        raise ValueError(
            f"{tool_input['path']} has not been read in this session. Call "
            "ws_read_file on it first, then try the edit again."
        )
    content = target.read_text(encoding="utf-8")
    count = content.count(old)
    # Check 2: match
    if count == 0:
        raise ValueError(
            "old_string was not found in the file. The match is exact, including "
            "spaces and line breaks. Read the file again and copy the text exactly."
        )
    # Check 3: uniqueness
    if count > 1 and not replace_all:
        raise ValueError(
            f"old_string appears {count} times in the file. Give a longer "
            "old_string that includes nearby lines so that it appears once, or "
            "set replace_all to true to change every occurrence."
        )

    session.checkpoints.append({"path": target, "content": content})
    target.write_text(content.replace(old, new), encoding="utf-8")
    return {"path": tool_input["path"], "replacements": count}


def run_tool(name, tool_input, session):
    """The dispatcher. Returns a dictionary or raises. It does not check permission."""
    if not isinstance(tool_input, dict):
        raise ValueError("Tool input must be an object. Call the tool again.")
    if name == "ws_read_file":
        return _read_file(tool_input, session)
    if name == "ws_edit_file":
        return _edit_file(tool_input, session)
    raise ValueError(
        f"Unknown tool: {name}. Available tools: ws_read_file, ws_edit_file."
    )


def rewind(session):
    """Restore the most recent checkpoint. Returns the restored path, or None."""
    if not session.checkpoints:
        return None
    snapshot = session.checkpoints.pop()
    snapshot["path"].write_text(snapshot["content"], encoding="utf-8")
    return str(snapshot["path"])


def _handle_call(block, turn, session):
    """Permission check, then the tool. Always returns one tool_result block."""
    if block.name in NEEDS_PERMISSION:
        if session.permission(block.name, block.input) is not True:
            print(f"[turn {turn}] {block.name} denied")
            return {
                "type": "tool_result", "tool_use_id": block.id, "is_error": True,
                "content": (
                    f"Permission denied: the user did not allow this {block.name} "
                    "call, so it did not run and nothing changed. Do not repeat "
                    "the same call. Try a different approach, or tell the user "
                    "you cannot proceed."
                ),
            }
    try:
        result = run_tool(block.name, block.input, session)
    except Exception as exc:
        print(f"[turn {turn}] {block.name} failed")
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": str(exc), "is_error": True}
    print(f"[turn {turn}] {block.name} run")
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": json.dumps(result)}


def _finish(response):
    """Turn the last response into the string that run_agent returns."""
    final_text = next((b.text for b in response.content if b.type == "text"), "")
    if response.stop_reason == "end_turn":
        return final_text
    if response.stop_reason == "max_tokens":
        return "[cut off: max_tokens reached, this is not a finished answer] " + final_text
    if response.stop_reason == "refusal":
        return "[refused: the model declined this request] " + final_text
    return f"[stopped: stop_reason={response.stop_reason}] " + final_text


def run_agent(task, client, session):
    messages = [{"role": "user", "content": task}]
    session.record("user", text=task)

    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
        )
        for block in response.content:
            if block.type == "text":
                session.record("assistant_text", turn=turn, text=block.text)

        if response.stop_reason != "tool_use":
            session.record("end", reason=response.stop_reason)
            return _finish(response)

        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            session.record("tool_use", turn=turn, id=block.id,
                           name=block.name, input=block.input)
            result = _handle_call(block, turn, session)
            session.record("tool_result", turn=turn, tool_use_id=block.id,
                           is_error=bool(result.get("is_error")),
                           content=result["content"])
            tool_results.append(result)

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

    session.record("end", reason="max_turns")
    return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"


def ask_user(tool_name, tool_input):
    """Permission function for script mode: show the call and ask on the keyboard."""
    print(f"\nPermission needed for {tool_name}:")
    print(json.dumps(tool_input, indent=2))
    return input("Allow? [y/N] ").strip().lower() == "y"


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit('Usage: python mini_harness.py <workspace_dir> "<task>"')
    workspace = Path(sys.argv[1]).expanduser()
    if not workspace.is_dir():
        raise SystemExit(f"Not a folder: {workspace}")

    import anthropic  # imported here so that the offline checks need no package

    transcripts = Path.home() / ".mini-harness" / "transcripts"  # outside the workspace
    session = Session(workspace, transcripts, ask_user)
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
    print(run_agent(sys.argv[2], client, session))
    print("Transcript:", session.transcript_path)
    print("Checkpoints:", len(session.checkpoints))
    if session.checkpoints:
        if input("Rewind the last edit? [y/N] ").strip().lower() == "y":
            print("Restored:", rewind(session))
```

### A.2 Expected output of `check_offline.py`

Every line starts with `PASS`. There are 40 lines: 1a to 1c (3), 2a twice, 2b to 2j (9), 2k six times, 3a seven times, 3b five times, 3c twice, 3d twice, 3e, 3f, 3g and 3h. During check 3 you also see trace lines such as `[turn 1] ws_read_file run`, `[turn 2] ws_edit_file denied` and `[turn 1] ws_read_file failed`, mixed in between the `PASS` lines. That is expected.

### A.3 The reasoning for each decision

**The permission check is in `_handle_call`, not in `run_tool`.** In the lesson's diagram the check sits between "the model asks for a tool" and "the tool runs". It belongs to the harness, not to the tool. Keeping it out of `run_tool` means the tool can be tested alone (check 2) and the policy can change without touching tool code. Topic 3.4 changes exactly this part of Claude Code.

**A denial becomes a `tool_result` with `is_error` set to true.** This is the most important line in the file. The lesson says that when a call is denied, Claude receives a rejection message as the tool result and typically tries another approach or reports that it cannot proceed. The loop does not stop. In 2.2 terms, every `tool_use` still needs its `tool_result`, or the next request is rejected. So the denial takes the same path as a tool failure: one result, the loop goes on.

**`is not True` and not `if not ...`.** Anything other than a clear `True` from the permission function is treated as a denial. A function that returns `None` by mistake must not open the door.

**The denial message says what happened and what to do next.** "Denied" alone gives the model nothing to act on, and it may repeat the same call (2.2, common mistake 8). The message says the call did not run, nothing changed, do not repeat it, try another way or report.

**`NEEDS_PERMISSION` holds only the edit tool.** This copies the tools table in the lesson: `Read` runs without asking in Manual mode, and `Edit` asks. Reading changes nothing. Editing does.

**The three `Edit` checks run in the lesson's order: read before edit, match, uniqueness.** `session.read_paths` records resolved paths, so `calc.py` and `./calc.py` count as the same file. The match uses `content.count(old)` with no trimming. One extra space gives a count of 0, which is the behaviour check 2c asks for. A count above 1 raises unless `replace_all` is true.

**The uniqueness message names both ways out.** A longer `old_string`, or `replace_all`. In check 4 run 1 you may have watched the model get this error and send a longer string on its next call. That is the loop working: the error result informed the next decision.

**The checkpoint is taken after all checks pass and directly before the write.** A rejected edit must add no checkpoint (check 2e). If the snapshot were taken at the top of the function, three rejected edits would leave three useless checkpoints, and a rewind would "restore" a file that never changed.

**`rewind` restores file content only.** That is all a checkpoint holds. If a tool in this harness had called a remote API, `rewind` could not undo it. The same limit applies to Claude Code's checkpoints.

**`_resolve` checks the real path.** The path comes from the model. `(root / raw).resolve()` turns `../outside.txt` and absolute paths into their real location, and the function then checks that the workspace is one of the parents. A text check such as `".." in raw` is not enough, because an absolute path has no `..` in it. `Session` resolves `root` once, so both sides of the comparison are real paths.

**Inputs are read with `.get(...)` and checked by type.** A missing key would otherwise raise `KeyError`, whose text is only the key name. The schema is a shape, not a safety check (2.2).

**Transcript entries are written as they happen.** `record` opens the file in append mode, writes one line and closes it. If the run dies on the second request, the first turn is already on disk (check 3g). A transcript built in memory and written at the end would be lost in exactly the runs you most want to inspect.

**The `tool_use` entry is written before the permission check.** The transcript then shows what the model asked for, even when the call was denied. The `tool_result` entry that follows says what happened to it.

**The transcript is separate from `messages`.** `messages` is what the model sees and is resent on every request. The transcript is the record on disk. In Claude Code these are also two things: the context window can be compacted, and the transcript is what resume and fork work from.

**`run_agent` takes the client and the session as arguments.** The loop can then be tested with the scripted fake, and it never touches the API key. `anthropic` is imported only in script mode, so the offline checks need no package.

**The loop is the 2.2 loop, unchanged in shape.** A `for` over a range, the request first, `response.content` appended unchanged, one `user` message with all results, decisions from `stop_reason` and block `type` only. The new parts hang off it at two points: before a tool runs (permission, checkpoint) and after each event (transcript).

**Script mode stores transcripts under the home folder.** A transcript inside the workspace could be read by the agent's own `ws_read_file`, and could be committed with the project by accident.

### A.4 Reference `flow.md`

**The table**

| Part of my file | Where | In Claude Code | Already in my 2.2 loop? |
|---|---|---|---|
| The first `messages` entry | `run_agent`, first line | Your typed request | Yes |
| `TOOLS` | Top of the file, sent on every request | The built-in tool definitions (`Read`, `Edit`, ...) | Yes, with my own two tools |
| The permission check | `_handle_call`, the `NEEDS_PERMISSION` test | Permission mode and rules, checked before a tool runs | No |
| `run_tool` | The dispatcher | The harness running `Read`, `Edit` or `Bash` | Yes |
| The checkpoint | `_edit_file`, the line before `write_text` | The checkpoint taken before each prompt that starts a turn, used by `Esc` `Esc`. My mini harness checkpoints per edit, a simplification of Claude Code's per-prompt checkpoint | No |
| The `tool_result` I send back | End of `_handle_call`, then the second `append` | The tool output going back into context | Yes |
| The denial result | `_handle_call`, the `is_error` block for a denied call | The rejection message that becomes the tool result | No. The closest thing was the `is_error` result for a failed tool |
| The transcript | `Session.record`, called from `run_agent` | The session's `.jsonl` file under `~/.claude/projects/` | No. `messages` lived in memory only |
| The `MAX_TURNS` cap | The `for` range and the last two lines of `run_agent` | `max_turns` in the Agent SDK, which defaults to "No limit". In an interactive session you can stop a run with `Esc` | Yes |
| The `end_turn` exit | `if response.stop_reason != "tool_use"` and `_finish` | Output with no tool calls: the loop ends | Yes |

**The paragraph**

My mini harness has a permission check, an edit tool with the three checks, checkpoints and a transcript. Claude Code's harness still has several things mine does not. It has compaction, which replaces the history with a summary when context nears the limit. It has hooks, permission modes and rules where I have one yes-or-no function. It can resume a session from its transcript and fork it into a new session ID, and mine can only write the file. It loads CLAUDE.md and auto memory before the first request, runs read-only tools concurrently, and has many more tools, including `Bash` and subagents with their own context window. To keep a long run inside the context window I would first cap the size of what `ws_read_file` returns, because every tool result stays in `messages` and is resent on every request. Second, I would add a compaction step: when `messages` grows past a limit I choose, replace the older rounds with a short summary, and keep lasting rules in the system prompt so that they are never part of what gets summarized.

The mapping is the content team's teaching frame. The docs pages in the brief do not show Claude Code's raw API requests.

### A.5 Known limits of this answer

These are outside this topic. Do not fix them now.

- No compaction, hooks, resume or fork. The exercise excluded them.
- API errors (4xx, 5xx, rate limits) are not handled. Topic 2.4.
- The transcript stores the full content of every file read. Treat it as sensitive: it must not be shared or committed. This is the content team's advice, as in the lesson.
- `read_paths` records that a file was read, not what it contained. If the file changes on disk after the read, the edit still passes check 1. Claude Code adds a system reminder when a file it edited has changed on disk. This harness has nothing like it.
- The read tool returns the whole file with no size limit.
- A permission function that raises ends the run. A stricter version would treat that as a denial.
- No cap on error retries (2.2 had `MAX_TOOL_ERRORS`). `MAX_TURNS` is the only bound.
- The path check does not look at what kind of file it is. A real tool would also refuse files such as `.env`.

---

## Part B — Debug task: the paper model of Claude Code

### B.1 The four faults (the fourth was added 2026-11, deepening)

| # | Wrong belief in the code | Where | Lesson section 8 mistake | Lab step that shows the truth |
|---|---|---|---|---|
| 1 | A new session starts with the previous session's history | `start_session`: `self.sessions[self.current] = list(previous)` | 1 — expecting a new session to remember the last one | Step 13, part 2 |
| 2 | Shell state carries between `Bash` calls: environment variables always, and `cd` always | `bash`: `self.env` and `self.cwd` are shared across calls | 4 — expecting shell state to carry between `Bash` calls | Step 8 |
| 3 | A checkpoint snapshots and restores remote state | `edit`: the `"remote_db"` entry. `rewind`: `self.remote_db = snapshot["remote_db"]` | 6 — treating checkpoints as a full undo | Step 10 |
| 4 | A hook's `allow` overrides a deny rule | `permit`: the `if hook == "allow": return "runs"` line comes before the deny-rule check | 15 — expecting a hook `"allow"` to override a deny rule | Step 16 (case C), in a toy only. The lab has no real-session step for it |

### B.2 Which output lines were wrong

Lesson sections that give each verdict: 3.5 for the `Bash` lines (scenario 2), 3.9 for the session lines (scenario 1) and 3.10 for the checkpoint lines (scenario 3). The four faults match common mistakes 1, 4, 6 and 15 in lesson section 8, as the table in B.1 shows. Scenario 4 draws on the pairwise facts in lesson section 4, "Harness order for one tool call".

| Scenario | Line | As given | Verdict | Lesson |
|---|---|---|---|---|
| 1 | new session knows the decision | `True` | disagrees | 3.9 |
| 1 | new session knows the test command | `True` | agrees: it is in CLAUDE.md | 3.9 |
| 1 | resumed session knows the decision | `True` | agrees | 3.9 |
| 1 | fork knows the decision | `True` | agrees | 3.9 |
| 1 | original knows the fork-only note | `False` | agrees | 3.9 |
| 2 | echo in a second call | `'test'` | disagrees | 3.5 |
| 2 | echo in the same call | `'test'` | agrees: one command, one process | 3.5 |
| 2 | pwd after cd /tmp | `/tmp` | disagrees | 3.5 |
| 2 | pwd after cd src | `/tmp/src` | disagrees, as a result of the line above | 3.5 |
| 3 | rewind restored | `app.py` | agrees | 3.10 |
| 3 | app.py after rewind | `'PRICE = 10\n'` | agrees | 3.10 |
| 3 | remote orders_schema after rewind | `v1` | disagrees | 3.10 |
| 4 | no hook, aws s3 rm | `blocked` | agrees: the deny rule matches | 4 (harness order, fact 1) |
| 4 | hook allow, aws s3 rm | `runs` | disagrees: deny and ask rules are evaluated whatever the hook returns | 4 (fact 3) |
| 4 | hook allow, npm test | `runs` | agrees: the hook's allow skips the prompt | 4 (fact 2) |
| 4 | hook exit 2, npm test | `blocked` | agrees: exit 2 blocks before rules are evaluated | 4 (fact 3) |
| 4 | hook ask, aws s3 rm | `blocked` | agrees: the deny rule still applies | 4 (fact 1) |
| 4 | no hook, npm test | `prompt` | agrees: Manual mode prompts for `Bash` | 3.6 |

### B.3 Why each symptom appears

**Symptom 1 — the new session that "remembers".** `start_session` looks up the history of whatever session was open and copies it into the new one. That is what `fork_session` is for. The lesson says sessions are independent: each new session starts with a fresh context window and no history from earlier sessions. Only auto memory and CLAUDE.md carry over. The model already gets the CLAUDE.md part right, because `context()` adds `claude_md` to every session. That is why the new joiner's session still knew the test command. `claude --continue` worked for them because it reopens the old session with its history.

**Symptom 2 — the variable and the `cd`.** The model keeps one `self.env` dictionary for its whole life, so an `export` in one call is visible in every later call. The lesson says `Bash` runs each command in a separate process, and environment variables do not persist between commands. The same fault has a second half. The model stores every `cd` in `self.cwd`. The lesson says `cd` carries over only from a foreground command that exits with code 0 and ends inside the project directory. `/tmp` is outside the project, so that `cd` must not be kept. `cd src` ends inside the project, so it is kept. This is the fault that needs more than one line.

**Symptom 3 — the database that "came back".** `edit` puts a copy of `remote_db` into the checkpoint, and `rewind` writes it back. A checkpoint is taken before each prompt that starts a turn (not per edit), and covers files changed by Claude's file-editing tools. Checkpoints cover file changes only. They cannot undo remote actions such as changes to databases, APIs or deployments. In the model, the wrong belief looks like a helpful feature. In a real team it is the belief that leads someone to run a migration and count on `Esc` `Esc`.

### B.4 Fixed methods

Only these three methods change, plus one line removed from `__init__`. The rest of `cc_model.py` stays as it was.

```python
    # In __init__, remove:  self.env = {}

    def start_session(self):
        """Models typing `claude` in the project folder."""
        self.current = self._new_id()
        self.sessions[self.current] = []          # fix 1: a fresh, empty history
        return self.current

    def bash(self, command):
        """Models one Bash tool call. Returns what the command prints."""
        env = {}                                  # fix 2a: a new process, nothing carried in
        cwd = self.cwd
        output = []
        for part in command.split(" && "):
            words = part.split()
            if words[0] == "export":
                name, value = words[1].split("=", 1)
                env[name] = value
            elif words[0] == "echo":
                output.append(env.get(words[1].lstrip("$"), ""))
            elif words[0] == "cd":
                cwd = posixpath.normpath(posixpath.join(cwd, words[1]))
            elif words[0] == "pwd":
                output.append(cwd)
            elif words[0] == "db-migrate":
                self.remote_db["orders_schema"] = words[1]
                output.append(f"orders_schema is now {words[1]}")
            else:
                raise ValueError(f"The model does not know this command: {part}")
        if cwd == PROJECT or cwd.startswith(PROJECT + "/"):
            self.cwd = cwd                        # fix 2b: keep cd only inside the project
        printed = "\n".join(output)
        self.tell(f"Bash: {command} -> {printed}")
        return printed

    def edit(self, path, new_content):
        """Models one Edit tool call that has already passed its three checks."""
        self.checkpoints.append({"path": path, "content": self.files[path]})  # fix 3
        self.files[path] = new_content
        self.tell(f"Edit: {path}")

    def rewind(self):
        """Models pressing Esc twice: go back to the most recent checkpoint."""
        if not self.checkpoints:
            return None
        snapshot = self.checkpoints.pop()
        self.files[snapshot["path"]] = snapshot["content"]   # fix 3: files only
        return snapshot["path"]
```

### B.5 Expected output after the fix

```text
$ python predict.py 1
new session knows the decision: False
new session knows the test command: True
resumed session knows the decision: True
fork knows the decision: True
original knows the fork-only note: False

$ python predict.py 2
echo in a second call prints: ''
echo in the same call prints: 'test'
pwd after cd /tmp: /home/dev/shop
pwd after cd src: /home/dev/shop/src

$ python predict.py 3
rewind restored: app.py
app.py after rewind: 'PRICE = 10\n'
remote orders_schema after rewind: v2
```

Five lines changed. Seven lines stayed the same.

Scenario 4 (see B.8 for the fix) prints, after the fix:

```text
$ python predict.py 4
no hook, aws s3 rm: blocked
hook allow, aws s3 rm: blocked
hook allow, npm test: runs
hook exit 2, npm test: blocked
hook ask, aws s3 rm: blocked
no hook, npm test: prompt
```

One line changed (the second). Five stayed the same. Counting all four scenarios: six lines changed, twelve stayed the same.

### B.6 The reasoning for each fix

**Fix 1: an empty history, and nothing else.** The new session gets `[]`. Do not also remove `claude_md` from `context()`. CLAUDE.md is one of the two things that do carry between sessions, and the second line of scenario 1 proves the model still shows that. A tempting wrong fix is to make `start_session` clear `self.sessions`. That deletes the old session, and `resume_session(first)` then fails with `No conversation found with session ID`. The old session must stay on record, as its transcript stays on disk, so that it can be resumed.

**Fix 2: local state for one call, and a rule for what is kept.** `env` and `cwd` become local variables. That is "a separate process" in code: the call starts clean and its state is thrown away at the end. One thing may be written back, the working directory, and only when the command ends inside the project. A tempting half fix is to reset only `env` and leave `self.cwd` shared. Scenario 2 then still prints `/tmp`. The opposite half fix is never to keep `cd`. Then `pwd after cd src` prints `/home/dev/shop`, which disagrees with the lesson and with symptom 2's last sentence. The line `export APP_ENV=test && echo $APP_ENV` still prints `test`, because both parts run in one command. That is the practical way round the limit: put the variable and the command that needs it in one command.

**A limit of fix 2.** The toy shell has no failing commands and no background commands, so the other two conditions of the rule (foreground, exit code 0) are not modelled. The model does match the docs on one more point. When a `cd` is not kept, the tools reference says Claude Code resets to the project directory and appends `Shell cwd was reset to <dir>` to the tool result. In scenario 2, the fixed model starts from the project directory, so `cwd` stays at the project directory after `cd /tmp`. That is the same behaviour as the docs. The model does not print the reset message, which is a simplification, not a fault. One case differs: if the model were in a subfolder and ran a `cd` that leaves the project, the fixed code would leave `cwd` in that subfolder, while the docs reset to the project directory. Scenario 2 never reaches that case. If you want the model to match the docs there too, set `self.cwd = PROJECT` in that branch.

**Fix 3: take the remote state out of the checkpoint.** Remove it from the snapshot and from the restore. After the fix, the last line of scenario 3 prints `v2`: the file went back and the database did not. The model now tells new joiners the uncomfortable truth. The protection for a remote action has to come before the tool runs, at the permission check. A tempting wrong fix is to make `bash("db-migrate ...")` refuse to run. That changes what the model's shell does and does not correct the belief about checkpoints.

**What was not a fault.** `fork_session` copies the history into a new ID and leaves the original unchanged. `resume_session` keeps the same ID and uses the exact not-found message from the docs. `context()` includes CLAUDE.md. `edit` snapshots the file before it changes it. The four stated simplifications are deliberate. If you "fixed" any of these, check that the twelve `agrees` lines (seven in scenarios 1 to 3 and five in scenario 4) still print as before.

### B.7 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if the four scenarios print the output in B.5 and you did not change `predict.py`. A per-session `env` dictionary is not a fix: the state must not carry between calls even inside one session.

### B.8 Fault 4 — the hook that "approves" a denied call (added 2026-11, deepening)

**Symptom 4, explained.** `permit` answers a hook's `allow` before it looks at the deny rules. The lesson (section 4, "Harness order for one tool call") gives the true order in three pairwise facts. Rules are evaluated deny, then ask, then allow, and the first match wins. `PreToolUse` hooks run before the permission prompt, and their output can deny the call, force a prompt, or skip the prompt. A hook `"allow"` does not bypass rules: "Claude Code evaluates deny and ask rules regardless of what a PreToolUse hook returns". A hook that exits 2 is different: it stops the call before rules are evaluated, so the block holds even when an allow rule would let the call through. The faulty model gets exit 2 right and `allow` wrong, which is why the teammate saw one hook behave as predicted and the other not.

**The fix.** Move the deny-rule test above the `allow` branch. `allow` then only removes the prompt.

Excerpt: this replaces the `permit()` method inside `HarnessModel` in `cc_model.py`. It is a method with no class around it, so it is not runnable alone.

```python
    def permit(self, command, hook=None):
        if hook == "exit2":
            return "blocked"                       # stops the call before rules are evaluated
        if any(fnmatch.fnmatchcase(command, rule) for rule in self.deny_rules):
            return "blocked"                       # fix 4: deny applies whatever the hook said
        if hook == "allow":
            return "runs"                          # allow only skips the prompt
        return "prompt"
```

**Why this and not something else.** A tempting wrong fix is to delete the `allow` branch. Then `hook allow, npm test` prints `prompt`, which disagrees with the lesson (a hook `allow` skips the prompt) and with the model's line that was already right. Another wrong fix is to move `exit2` below the rules. That makes no visible difference in scenario 4, because no allow rules exist in the toy, but it breaks the documented rule that exit 2 stops the call before rules are evaluated. The toy cannot show that difference. If you want to prove it, add an allow rule and a test case, as in lab step 16 case D.

**What the toy cannot tell you.** The position of the auto-mode classifier relative to `PreToolUse` hooks is not stated in the docs pages the lesson read, so the model has no `auto` mode. With several hooks the documented precedence is `deny` > `defer` > `ask` > `allow`, and the toy handles one hook only.

**Which mistake.** Common mistake 15 in lesson section 8. To avoid it in real use, put the safety guard in a deny rule or in a hook that exits 2, not in a hook that returns `allow`.

---

## Part C — Exercise Part B: context guards (added 2026-11, deepening)

Not run by the content team. This covers `ctx_tools.py` and the output stated for `check_part_b.py`. Code quality: learning prototype.

### C.1 Reference `ctx_tools.py`

```python
"""Context guards for a harness (exercise Part B). Learning prototype.

Every number below is from lesson sections 3.15 and 3.18. They are version-gated:
re-check them against the tools-reference, context-window and hooks pages.
"""
import hashlib
from pathlib import Path

VALID_LIMIT = 30_000          # characters of valid tool output returned inline
PREVIEW_CHARS = 2_000         # characters of a spilled result shown in context
ERROR_LIMIT = 10_000          # characters of failure output returned
MAX_FILES = 5                 # files re-read after compaction
FILE_REREAD_TOKENS = 5_000    # a bigger file comes back as a path only
SKILL_EACH_TOKENS = 5_000
SKILL_TOTAL_TOKENS = 25_000
HOOK_TEXT_LIMIT = 10_000      # hooks page: PreCompact stdout is cut at the cap, with a marker
HOOK_TEXT_MARKER = "\n[... hook text cut at the 10,000-character limit ...]"  # wording is the toy's choice

EXIT1_OK = {"grep", "rg", "egrep", "fgrep", "find", "diff", "test", "["}
EXIT1_OK_GIT = {"diff", "grep"}


class ContextLimitError(Exception):
    """A blocked compaction while recovering from an API context-limit error."""


def cap_output(text, is_error, spill_dir, limit=VALID_LIMIT,
               preview=PREVIEW_CHARS, error_limit=ERROR_LIMIT):
    if is_error:
        if len(text) <= error_limit:
            return text
        half = error_limit // 2
        omitted = len(text) - 2 * half
        return text[:half] + f"\n[... {omitted} characters omitted ...]\n" + text[-half:]
    if len(text) <= limit:
        return text
    spill_dir = Path(spill_dir)
    spill_dir.mkdir(parents=True, exist_ok=True)
    name = hashlib.sha256(text.encode("utf-8")).hexdigest()[:16] + ".txt"
    path = spill_dir / name
    path.write_text(text, encoding="utf-8")
    return (
        f"Output too large ({len(text)} characters). Full output saved to {path}\n"
        f"Preview (first {preview} characters):\n{text[:preview]}"
    )


def is_failure(command, exit_code):
    if exit_code == 0:
        return False
    words = command.split()
    if exit_code == 1 and words:
        if words[0] in EXIT1_OK:
            return False
        if words[0] == "git" and len(words) > 1 and words[1] in EXIT1_OK_GIT:
            return False
    return True


def compact(state, trigger, hook=None, custom_instructions=None, recovering=False):
    if trigger not in ("manual", "auto"):
        raise ValueError(f"trigger must be 'manual' or 'auto', not {trigger!r}")
    passed = custom_instructions if trigger == "manual" else None
    instructions = [] if passed is None else [passed]

    if hook is not None:
        code, text = hook(trigger, passed)
        if code == 2:
            if recovering:
                raise ContextLimitError(
                    "Compaction was blocked while recovering from a context-limit "
                    "error, so the request fails."
                )
            return {
                "compacted": False,
                "shown": text if trigger == "manual" else None,
                "history": list(state["history"]),
            }
        if code == 0 and text:
            if len(text) > HOOK_TEXT_LIMIT:
                text = text[:HOOK_TEXT_LIMIT] + HOOK_TEXT_MARKER
            instructions.append(text)

    newest = sorted(state["files"], key=lambda f: f["mtime"], reverse=True)[:MAX_FILES]
    files = [{"path": f["path"], "referenced": f["tokens"] > FILE_REREAD_TOKENS}
             for f in newest]

    skills = [{"name": s["name"], "tokens": min(s["tokens"], SKILL_EACH_TOKENS)}
              for s in state["skills"]]
    while sum(s["tokens"] for s in skills) > SKILL_TOTAL_TOKENS:
        skills.pop(0)  # oldest invoked first

    return {
        "compacted": True,
        "shown": None,
        "history": [f"SUMMARY of {len(state['history'])} messages"],
        "instructions": instructions,
        "files": files,
        "skills": skills,
        "claude_md": state["claude_md"],
        "nested_rules": [],
    }
```

### C.2 Expected output of `check_part_b.py`

Nineteen lines, in this order, each starting with `PASS` followed by two spaces and the label printed by the script:

```text
PASS  1a small valid output is returned unchanged
PASS  1b valid output of exactly 30,000 characters is unchanged
PASS  1c valid output over the limit is saved whole to one file in spill_dir
PASS  1d the result names the file and shows only a 2,000-character preview
PASS  1e failure output over the limit keeps the first and last 5,000 characters
PASS  1f failure output writes no file, and exactly 10,000 characters is unchanged
PASS  1g exit code 1 is a failure except for the listed commands
PASS  2a the five most recently modified files come back, newest first
PASS  2b only the file over 5,000 tokens comes back as a reference
PASS  2c skill bodies: oldest dropped until the total is 25,000 or less
PASS  2d one skill body is capped at 5,000 tokens
PASS  2e history becomes one summary; CLAUDE.md stays; nested rules are gone
PASS  2f manual instructions are passed on; with none, the list is empty
PASS  2g the hook gets None for auto and the user's text for manual
PASS  2h exit 0 text joins the instructions; over 10,000 characters is cut there and a marker added
PASS  2i exit 2 on manual: not compacted, the message is shown, history unchanged
PASS  2j exit 2 on auto: skipped quietly, history unchanged
PASS  2k exit 2 while recovering from a context-limit error raises ContextLimitError
PASS  2l with no hook, compaction goes ahead
```

### C.3 The reasoning for each decision

**Spill to a file for a valid result, head and tail with no file for a failure.** This is the lesson's section 3.15 rule for `Bash`: a valid result over about 30,000 characters comes back as a saved file path plus a preview of up to the first 2,000 characters, and a failure gets about 10,000 characters, head and tail, with no path. The docs give the numbers, not the reason. The following is the content team's reasoning: the difference is about what the model needs next. A long valid output may be worth reading in pieces later (with `Read` on the saved path), so nothing is thrown away. A long failure is usually most useful at its start (the command and first error) and its end (the last error), so keeping both ends keeps the diagnosis.

**The preview, not the whole text, goes into context.** Everything returned stays in the window for the rest of the session and is resent on every later request (lab step 6). Check 1d tests that only 2,000 characters of the text are in the result. This is common mistake 3 (letting large outputs fill the window), fixed at the source.

**A hash for the file name.** The same output gives the same file, so retrying a command does not pile up copies. The toy does not clean up. Claude Code stores its own spilled results under the session's `tool-results` directory (MCP results are documented that way; for `Bash` the docs read say "a saved file path"), and a real harness needs a retention rule.

**`is_failure` looks at the first word.** The docs list the commands for which exit code 1 is a valid result: `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep`. For these, exit code 1 means "no match" or "files differ", which is information, not an error. If a harness marked it as a failure, the model would treat "no matches found" as a broken tool and might retry. Looking at the first word is a simplification: it does not handle `cd x && grep ...`, pipes or `sudo`. Section 3.15 does not say how Claude Code parses the command, so do not claim it does the same.

**The hook is told `None` for `auto`.** The lesson says `custom_instructions` is what you passed to `/compact` for `manual`, and `null` for `auto`. The reference forces `None` so that a caller cannot leak instructions into an automatic compaction. Check 2g tests this.

**Exit 2 has three outcomes.** On a manual `/compact` the user typed the command, so the hook's stderr is shown to them. On a proactive auto-compaction nobody asked, so it is skipped and the conversation goes on uncompacted. If compaction was recovering from an API context-limit error, skipping it would leave a request that can never fit, so the error surfaces and the request fails. The reference raises `ContextLimitError` for that third case. This is the "edge" that most learners miss: blocking is not always safe.

**Hook text over 10,000 characters is cut and marked.** The hooks page says: "Keep that stdout under 10,000 characters per hook. Claude Code cuts longer output at the cap and appends a marker." The toy follows that: it keeps the first 10,000 characters and appends a marker. The page does not give the marker's wording, so the wording is the toy's choice. This differs from other hooks' over-limit output, which the page says is saved to a file with a preview; PreCompact stdout is the stated exception. Any other exit code is ignored because the pages read do not say what happens.

**Files: newest five, a path only above 5,000 tokens.** Sorting by modification time, newest first, then slicing five is the lesson's rule (up to five most recently modified files, a file over 5,000 tokens comes back as a `Referenced file` path). The test data has a 9,000-token file at modification time 4.5, which is inside the five, so the check proves that a large file is kept but only as a reference, not dropped.

**Skills: cap each, then drop the oldest.** Each invoked skill body is capped at 5,000 tokens and the total at 25,000, with the oldest dropped first. Order matters: capping first turns 6,000 into 5,000, so the total is 30,000 for six skills, and dropping only `a` brings it to exactly 25,000, which passes "25,000 or less". Dropping before capping would drop the wrong number. (In the docs, truncation of a skill keeps the start of the file. The toy models only token counts.)

**`claude_md` stays and `nested_rules` is empty.** Project-root CLAUDE.md is re-injected from disk. Path-scoped rules and nested CLAUDE.md files are summarized away and reload on demand. This is why the rule "never change files under `migrations/`" belongs in the project-root CLAUDE.md (common mistake 2), and why a rule that exists only in a nested file may not be in force right after a compaction.

**`state` is not changed.** `compact` builds new lists. Check 2i and 2j rely on the old history still being there when a block leaves things alone.

### C.4 Reference `notes-b.md`

(a) The 30,000, 2,000 and 10,000 character limits are from the tools-reference page (Bash output), the five-file, 5,000-token and 25,000-token budgets are from the context-window page, and the 10,000-character hook-text guidance is from the hooks page. All are version-gated, so I would re-check each against its page and the changelog before relying on it. (b) The marker texts (including the one on cut hook text: the docs say a marker is appended but not its wording), the hash file name, ignoring other exit codes, and reading only the first word of a command are the toy's own choices, not documented behaviour. The docs read do not give a token budget for the summary itself, so the toy's summary is a placeholder. (c) If compaction was recovering from a context-limit error, the request does not fit, so skipping the compaction cannot help: carrying on would send the same too-large request again, and the lesson says the error surfaces and the request fails.

### C.5 Known limits of this answer

- It is not wired into `mini_harness.py`. A stretch step: call `cap_output` on the string in `_handle_call` before it goes into the `tool_result`, and run `check_offline.py` again. Check 2b of Part A reads the `content` of a `ws_read_file` result as the full file, so cap only inside the loop and not inside `run_tool`.
- Token counts are given in the state. The toy counts nothing.
- No `PostCompact` hook, no `SessionStart` hook with matcher `compact`, no `idleCompaction`. The lesson describes them, and the exercise leaves them out.
- The summary is a placeholder string. How Claude Code writes it, and any hard limit on its size, are not documented in the pages read.
