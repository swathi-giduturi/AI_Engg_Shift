Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.2 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Exercise, main part: the safe memory handler

### The reference `memory_agent.py`

```python
"""Customer-notes agent with a hand-written memory handler. Learning prototype."""
import re
import shutil
import sys
from pathlib import Path

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 8
MAX_FILE_CHARS = 2000
PREFIX = "/memories"
DATA_DIR = Path(__file__).resolve().parent / "memory_data"

MEMORY_TOOL = {"type": "memory_20250818", "name": "memory"}

SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9_-]{16,}"),
    re.compile(r"(?i)\b(password|token|secret)\s*[:=]\s*\S+"),
]

SYSTEM_PROMPT = (
    "You keep notes about customers in your memory directory. "
    "Store facts and preferences about the customer. Do not store the conversation "
    "history. Start every new file with a line 'date: YYYY-MM-DD' and a line "
    "'source: ...' that says where the fact came from (for example 'source: user'). "
    "Keep memory up to date, coherent and organized: when a fact changes, replace the "
    "old line with str_replace instead of adding a second one, and delete files that "
    "are no longer relevant. Do not create new files unless necessary. "
    "Never store passwords, tokens or keys."
)


class MemoryToolError(Exception):
    """Raised for every refusal or failure. The message goes back to the model."""


def redact(text):
    for pattern in SECRET_PATTERNS:
        text = pattern.sub("[REDACTED]", text)
    return text


class MemoryStore:
    def __init__(self, base_dir):
        self.base = Path(base_dir).resolve()
        self.base.mkdir(parents=True, exist_ok=True)

    # ---- path safety -------------------------------------------------------
    def _real(self, path):
        if not isinstance(path, str) or not path:
            raise MemoryToolError(
                "Error: a path is required. Send a string that starts with /memories."
            )
        lowered = path.lower()
        if "%2e" in lowered or "%2f" in lowered or "\\" in path or ".." in path.split("/"):
            raise MemoryToolError(
                f"Error: the path {path} is not allowed. Use plain names under /memories."
            )
        if path != PREFIX and not path.startswith(PREFIX + "/"):
            raise MemoryToolError(
                f"Error: the path {path} must be /memories or start with /memories/."
            )
        target = (self.base / path[len(PREFIX):].lstrip("/")).resolve()
        try:
            target.relative_to(self.base)
        except ValueError:
            raise MemoryToolError(
                f"Error: the path {path} leads outside the memory directory."
            ) from None
        return target

    def _existing_file(self, path, suffix=""):
        target = self._real(path)
        if not target.is_file():
            raise MemoryToolError(f"Error: The path {path} does not exist{suffix}")
        return target

    @staticmethod
    def _need_str(value, name):
        if not isinstance(value, str):
            raise MemoryToolError(f"Error: `{name}` is required and must be a string.")
        return value

    @staticmethod
    def _check_size(text):
        if len(text) > MAX_FILE_CHARS:
            raise MemoryToolError(
                f"Error: the file would be {len(text)} characters and the limit is "
                f"{MAX_FILE_CHARS}. Keep only the facts that matter, or use a second file."
            )

    # ---- entry point -------------------------------------------------------
    def handle(self, tool_input):
        if not isinstance(tool_input, dict):
            raise MemoryToolError("Error: the memory input must be an object with a `command`.")
        commands = {
            "view": self._view, "create": self._create, "str_replace": self._str_replace,
            "insert": self._insert, "delete": self._delete, "rename": self._rename,
        }
        command = tool_input.get("command")
        if not isinstance(command, str) or command not in commands:
            raise MemoryToolError(
                f"Error: unknown command {command!r}. Use one of: "
                "view, create, str_replace, insert, delete, rename."
            )
        return commands[command](tool_input)

    # ---- the six commands --------------------------------------------------
    def _view(self, inp):
        path = inp.get("path")
        target = self._real(path)
        if not target.exists():
            raise MemoryToolError(f"The path {path} does not exist. Please provide a valid path.")
        if target.is_dir():
            lines = [f"Here're the files and directories up to 2 levels deep in {path}, "
                     "excluding hidden items and node_modules:"]
            entries = []

            def walk(folder, depth):
                for item in sorted(folder.iterdir()):
                    if item.name.startswith(".") or item.name == "node_modules":
                        continue
                    entries.append(item)
                    if item.is_dir() and depth < 2:
                        walk(item, depth + 1)

            walk(target, 1)
            for item in entries:
                shown = f"{PREFIX}/{item.relative_to(self.base).as_posix()}"
                lines.append(f"{item.stat().st_size}\t{shown}")
            return "\n".join(lines)
        file_lines = target.read_text(encoding="utf-8").splitlines()
        start, end = 1, len(file_lines)
        view_range = inp.get("view_range")
        if view_range is not None:
            if (not isinstance(view_range, list) or len(view_range) != 2
                    or not all(isinstance(n, int) and not isinstance(n, bool) for n in view_range)):
                raise MemoryToolError("Error: `view_range` must be a list of two integers [start, end].")
            start = view_range[0]
            end = len(file_lines) if view_range[1] == -1 else view_range[1]
            if start < 1 or end < start:
                raise MemoryToolError("Error: `view_range` must start at 1 or more and end at or after the start.")
        body = [f"{n:6}\t{file_lines[n - 1]}" for n in range(start, min(end, len(file_lines)) + 1)]
        return "\n".join([f"Here's the content of {path} with line numbers:"] + body)

    def _create(self, inp):
        path = inp.get("path")
        target = self._real(path)
        file_text = self._need_str(inp.get("file_text"), "file_text")
        if target.exists():
            raise MemoryToolError(f"Error: File {path} already exists")
        clean = redact(file_text)
        lines = clean.splitlines()
        if not (any(l.startswith("date:") for l in lines)
                and any(l.startswith("source:") for l in lines)):
            raise MemoryToolError(
                "Error: every memory file needs a line starting `date:` and a line "
                "starting `source:`. Add both and create the file again."
            )
        self._check_size(clean)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(clean, encoding="utf-8")
        return f"File created successfully at: {path}"

    def _str_replace(self, inp):
        path = inp.get("path")
        target = self._existing_file(path, ". Please provide a valid path.")
        old = self._need_str(inp.get("old_str"), "old_str")
        new = inp.get("new_str")
        new = "" if new is None else self._need_str(new, "new_str")
        if old == "":
            raise MemoryToolError("Error: `old_str` must not be empty.")
        text = target.read_text(encoding="utf-8")
        count = text.count(old)
        if count == 0:
            raise MemoryToolError(
                f"No replacement was performed, old_str `{old}` did not appear verbatim in {path}."
            )
        if count > 1:
            numbers = ", ".join(str(i) for i, line in enumerate(text.splitlines(), 1) if old in line)
            raise MemoryToolError(
                f"No replacement was performed. Multiple occurrences of old_str `{old}` "
                f"in lines: {numbers}. Please ensure it is unique"
            )
        updated = text.replace(old, redact(new))
        self._check_size(updated)
        target.write_text(updated, encoding="utf-8")
        return "The memory file has been edited."

    def _insert(self, inp):
        path = inp.get("path")
        target = self._existing_file(path)
        line_no = inp.get("insert_line")
        if not isinstance(line_no, int) or isinstance(line_no, bool):
            raise MemoryToolError("Error: `insert_line` is required and must be an integer.")
        new = self._need_str(inp.get("insert_text"), "insert_text")
        lines = target.read_text(encoding="utf-8").splitlines(keepends=True)
        if line_no < 0 or line_no > len(lines):
            raise MemoryToolError(
                f"Error: Invalid `insert_line` parameter: {line_no}. "
                f"It should be within the range of lines of the file: [0, {len(lines)}]"
            )
        new = redact(new)
        if not new.endswith("\n"):
            new += "\n"
        if line_no > 0 and not lines[line_no - 1].endswith("\n"):
            lines[line_no - 1] += "\n"
        lines.insert(line_no, new)
        updated = "".join(lines)
        self._check_size(updated)
        target.write_text(updated, encoding="utf-8")
        return f"The file {path} has been edited."

    def _delete(self, inp):
        path = inp.get("path")
        target = self._real(path)
        if target == self.base:
            raise MemoryToolError("Error: the /memories directory itself cannot be deleted.")
        if not target.exists():
            raise MemoryToolError(f"Error: The path {path} does not exist")
        if target.is_dir():
            shutil.rmtree(target)
        else:
            target.unlink()
        return f"Successfully deleted {path}"

    def _rename(self, inp):
        old_path, new_path = inp.get("old_path"), inp.get("new_path")
        source = self._real(old_path)
        destination = self._real(new_path)
        if source == self.base or destination == self.base:
            raise MemoryToolError("Error: the /memories directory itself cannot be renamed or replaced.")
        if not source.exists():
            raise MemoryToolError(f"Error: The path {old_path} does not exist")
        if destination.exists():
            raise MemoryToolError(f"Error: The destination {new_path} already exists")
        destination.parent.mkdir(parents=True, exist_ok=True)
        source.rename(destination)
        return f"Successfully renamed {old_path} to {new_path}"


def run_agent(task, client, store):
    messages = [{"role": "user", "content": task}]
    response = None
    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, system=SYSTEM_PROMPT,
            tools=[MEMORY_TOOL], messages=messages,
        )
        if response.stop_reason != "tool_use":
            break
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            tool_input = block.input if isinstance(block.input, dict) else {}
            print(f"turn {turn}: {block.name} {tool_input.get('command')} "
                  f"{tool_input.get('path') or tool_input.get('old_path')}")
            try:
                if block.name != "memory":
                    raise MemoryToolError(
                        f"Error: unknown tool {block.name!r}. The only tool is `memory`."
                    )
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": store.handle(block.input)})
            except MemoryToolError as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})

    final_text = next((b.text for b in response.content if b.type == "text"), "")
    if response.stop_reason == "end_turn":
        return final_text
    if response.stop_reason == "tool_use":
        return f"[stopped after {MAX_TURNS} requests without a final answer]"
    if response.stop_reason == "max_tokens":
        return f"[cut off by max_tokens] {final_text}"
    if response.stop_reason == "refusal":
        return f"[refused] {final_text}"
    return f"[stopped: stop_reason={response.stop_reason}] {final_text}"


if __name__ == "__main__":
    store = MemoryStore(DATA_DIR)
    print(run_agent(sys.argv[1], anthropic.Anthropic(), store))
    print("--- memory files ---")
    for path in sorted(DATA_DIR.rglob("*")):
        if path.is_file():
            print("##", path.relative_to(DATA_DIR))
            print(path.read_text(encoding="utf-8"))
```

### Why each decision was made

**The handler is a class that raises one exception type.** `handle` is the only door in. Every failure becomes a `MemoryToolError`, so the loop has one `except` and the message goes back to the model unchanged. A stray `KeyError` would crash the run and leave the `tool_use` without a `tool_result`. That is why every parameter goes through `_need_str` or an explicit type check.

**Paths are checked in one function, before any command touches the disk.** `_real` is called first in every command, for `old_path` and `new_path` too. It does four things from the docs' list: it requires the `/memories` prefix (with a `/` after it, so `/memoriesX` fails), it rejects `..`, backslashes and `%2e` or `%2f`, it resolves the real path with `Path.resolve()`, and it checks with `relative_to()` that the result is still inside the base. The string checks catch the obvious attacks and give a clear message. The `resolve` and `relative_to` pair is the real guarantee: it also catches a symlink that points outside. `base` is resolved once in `__init__`, so the comparison is between two resolved paths.

**Secrets are stripped by the handler, not requested of the model.** The docs say Claude "usually refuses". The handler applies `redact` to all three text inputs, `file_text`, `new_str` and `insert_text`. Stripping rather than refusing means the useful part of the note is still saved. The patterns are deliberately narrow and will miss some secrets. Say so in the rubric review: pattern stripping is a floor, not a full defence.

**`create` refuses a file with no `date:` and `source:` line.** This is this course's design, not from the docs. It gives every memory a date for judging staleness and a source for tracing where a fact came from, which is the only handle you have if a poisoned entry turns up. The error message says exactly what to add, so the model can fix it on the next call. The check runs on the cleaned text, after redaction.

**The size cap is checked on the final text.** `_check_size` receives the text that would be written, so one function covers `create`, `str_replace` and `insert`. A refused change leaves the file untouched because the write is the last step.

**`str_replace` requires exactly one match.** Zero matches and many matches are both refusals with the reference messages. A correction that silently replaced every occurrence could change facts nobody mentioned. A correction that matched nothing and said "edited" would be common mistake 6.

**A correction is `str_replace`, and the prompt says so.** The system prompt tells the model to replace the old line instead of adding a second one. Without this the memory piles up, which is common mistake 5. Check 2c compares the file text before and after.

**The first `view` of an empty store is not an error.** `__init__` creates the folder, so the first `view /memories` returns the heading line alone (mistake 7). That is the exercise's simplification. The docs say the SDK helper returns the heading plus one size-and-path line for the root directory itself.

**Where this reference simplifies the docs.** The docs' `str_replace` success text is followed by a snippet of the edited file with line numbers, and the docs' directory listing has a line for the directory itself and human-readable sizes such as `5.5K`. This reference returns only the first sentence, raw byte sizes and no root line, so the checks can compare exact strings. These strings are recommended behaviour, not a fixed protocol. A production handler can follow the docs more closely. It can also return other text, because Claude reads whatever your result contains.

**The store is on a fixed path.** `DATA_DIR` is built from `__file__`, not from the current folder, so a run started from another folder serves the same memory (mistake 8).

**The loop is your 2.2 loop with three changes.** The tool entry has no schema. The `system` argument is sent each time. The failure branch only has one exception type. `MAX_TURNS` counts requests, and the check after the loop looks at `stop_reason`, so a capped run is never mistaken for a finished one. The trace line prints the command and path, never the file text, so a secret in a note cannot leak into the logs through the trace.

**What this reference does not do (and a production version would).** It does not expire old files. It does not cap what `view` returns for a large directory. It is not safe for two processes writing the same store at once. It does not scope memory per user. It does not scan text that came from untrusted tool output, because this agent has no such tool. The rubric lists these as gaps to name.

---

## Debug task (faults 1-3): the support-notes memory handler

### Fault 1 — no path validation (common mistake 2)

**Symptom 1.** A path starting `/memories/../` wrote a file outside the memory folder.

**Cause.** `_real` only checks that the string starts with `/memories`. It then joins the rest onto `self.base`. `self.base / "../outside.txt"` points one level above the base. Nothing resolves the path or checks where it ends up.

**Fix.** Resolve the base once, resolve the target, and check containment. Replace `_real` and the two lines in `__init__`:

```python
    def __init__(self, base_dir):
        self.base = Path(base_dir).resolve()
        self.base.mkdir(parents=True, exist_ok=True)

    def _real(self, path):
        if not isinstance(path, str) or not (path == PREFIX or path.startswith(PREFIX + "/")):
            raise MemoryToolError(
                f"Error: paths must start with {PREFIX}. Got {path!r}. "
                "Use a path such as /memories/customer.txt."
            )
        lowered = path.lower()
        if "%2e" in lowered or "%2f" in lowered or "\\" in path or ".." in path.split("/"):
            raise MemoryToolError(f"Error: the path {path} is not allowed. Use plain names.")
        target = (self.base / path[len(PREFIX):].lstrip("/")).resolve()
        try:
            target.relative_to(self.base)
        except ValueError:
            raise MemoryToolError(
                f"Error: the path {path} leads outside the memory directory."
            ) from None
        return target
```

**Why this fix.** The docs name `resolve()` and `relative_to()` for Python. The string checks add clear messages and catch the encoded forms. The fix is in the one function every command uses, so it covers `view`, `create`, `str_replace` and `delete` together. The behaviour you must keep: the checks happen before any file operation.

**Prove it.** `python repro.py 1` prints `ERROR: ...` and `file outside the memory folder exists: False`.

**Follow-up (step 5 of the task): a path the symptom did not show.** Try `/memories/%2e%2e/outside.txt` and `/memoriesX/a.txt`. The original `startswith("/memories")` check lets both through. Encoded traversal: the string check rejects `%2e` and `%2f` in any capitalisation, and the `resolve()` plus `relative_to()` pair is the backstop. Sibling folder: `/memoriesX/a.txt` fails because the prefix test needs `/memories` exactly or `/memories/` followed by more. A symlink inside the memory folder that points outside is a third case. The string checks do not see it, but `resolve()` follows the link, so `relative_to()` rejects it.

### Fault 2 — trusting the model to keep secrets out (common mistake 3)

**Symptom 2.** A fake token was saved in plain text.

**Cause.** `_create` writes whatever text it is given. The only protection was the model's habit of refusing, and the docs say it "usually" refuses. The handler never looks at the text.

**Fix.** Strip secrets before writing, in `_create` (and in `_str_replace` for `new_str`, since a correction can carry a secret too). Add near the top:

```python
import re

SECRET_PATTERNS = [
    re.compile(r"sk-[A-Za-z0-9_-]{16,}"),
    re.compile(r"(?i)\b(password|token|secret)\s*[:=]\s*\S+"),
]


def redact(text):
    for pattern in SECRET_PATTERNS:
        text = pattern.sub("[REDACTED]", text)
    return text
```

Then in `_create` use `target.write_text(redact(file_text))`, and in `_str_replace` use `text.replace(old_str, redact(new_str))`.

**Why this fix.** The docs say to add validation that strips sensitive data before the handler writes the file. A refusal by the model is a habit. Code in the handler is a guarantee, within the limits of its patterns. The fix is where all writes pass through, so it cannot be skipped by a different prompt.

**Prove it.** `python repro.py 2` prints `token text found on disk: False`.

### Fault 3 — success reported when nothing changed (common mistake 6, plus the one-match rule)

This fault covers two behaviours that share one line. A silent no-op is common mistake 6. The replace-all on repeated text is not in the mistakes list. It breaks the memory tool's reference rule that `old_str` must match exactly once, with its own error string.

**Symptom 3.** The agent said it corrected the notes but the file was unchanged. In another case a second, unrelated line changed too.

**Cause.** `_str_replace` calls `text.replace(old_str, new_str)` and always returns "The memory file has been edited." If `old_str` is not in the file, `replace` does nothing and the handler still says success. If `old_str` appears twice, `replace` changes every copy. The model reads the success text and believes it.

**Fix.** Count the matches first. Zero or more than one is an error, with the reference messages:

```python
    def _str_replace(self, path, old_str, new_str):
        target = self._real(path)
        if not target.is_file():
            raise MemoryToolError(f"Error: The path {path} does not exist. Please provide a valid path.")
        if not isinstance(old_str, str) or old_str == "":
            raise MemoryToolError("Error: `old_str` is required and must not be empty.")
        text = target.read_text()
        count = text.count(old_str)
        if count == 0:
            raise MemoryToolError(
                f"No replacement was performed, old_str `{old_str}` did not appear verbatim in {path}."
            )
        if count > 1:
            numbers = ", ".join(str(i) for i, line in enumerate(text.splitlines(), 1) if old_str in line)
            raise MemoryToolError(
                f"No replacement was performed. Multiple occurrences of old_str `{old_str}` "
                f"in lines: {numbers}. Please ensure it is unique"
            )
        target.write_text(text.replace(old_str, redact(new_str)))
        return "The memory file has been edited."
```

(If you did not do fault 2 in the same edit, use `new_str` instead of `redact(new_str)`.)

**Why this fix.** Claude reads whatever text you return. A false success cannot be told from a true one, so the model reports a correction that never happened. The error text says what to do next, so the model can retry with a longer, unique `old_str`.

**Prove it.** `python repro.py 3` prints an `ERROR:` line for both replacements and the file stays `'Acme Corp prefers email.\nAcme Corp office: Leeds.\n'`.

### What the three faults have in common

All three are a handler that trusts something it should check: the path the model sent, the text the model wants to store, and its own belief that a replace worked. Memory is read back into context in later runs, so a mistake here repeats. The handler, not the model, is where the guarantees live.

---

## Exercise Part B (added 2026-11): typed folders and a safe consolidation pass

Reference answers, not the only correct ones. Not run by the content team: check against `check_typed.py` and the current docs.

### The reference `typed_memory.py`

```python
"""Typed memory folders and a safe consolidation pass. Learning prototype."""
import shutil
from pathlib import Path

import memory_agent as m

MEMORY_TYPES = {"facts": "semantic", "episodes": "episodic", "procedures": "procedural"}
TYPED_PREFIXES = tuple(f"{m.PREFIX}/{name}/" for name in MEMORY_TYPES)

CONSOLIDATOR_TASK = (
    "You are a memory consolidator. View /memories. Under /memories/facts, "
    "/memories/episodes and /memories/procedures: delete exact duplicates, delete "
    "entries that a newer entry contradicts, and merge or rewrite for clarity. "
    "Never remove or reword a line that starts with 'Correction:'. Keep it exactly, "
    "together with its date line. Keep a 'date:' line and a 'source:' line on every "
    "file. Do not store secrets."
)


class TypedMemoryStore(m.MemoryStore):
    def handle(self, tool_input):
        if isinstance(tool_input, dict):
            command = tool_input.get("command")
            if command == "create":
                self._need_typed(tool_input.get("path"))
            elif command == "rename":
                self._need_typed(tool_input.get("new_path"))
        return super().handle(tool_input)

    @staticmethod
    def _need_typed(path):
        if not (isinstance(path, str) and path.startswith(TYPED_PREFIXES)):
            raise m.MemoryToolError(
                f"Error: the path {path!r} is not in a memory type folder. Use "
                "/memories/facts/ (facts and preferences), /memories/episodes/ "
                "(things that happened) or /memories/procedures/ (rules for the work)."
            )


def snapshot(store):
    return {
        p.relative_to(store.base).as_posix(): p.read_text(encoding="utf-8")
        for p in sorted(store.base.rglob("*")) if p.is_file()
    }


def diff_snapshots(before, after):
    return {
        "added": sorted(set(after) - set(before)),
        "removed": sorted(set(before) - set(after)),
        "changed": sorted(k for k in before if k in after and before[k] != after[k]),
    }


def backup(store, dest):
    dest = Path(dest)
    shutil.copytree(store.base, dest)  # raises FileExistsError if dest exists
    return dest


def correction_lines(snap):
    return {
        line.strip()
        for text in snap.values() for line in text.splitlines()
        if line.strip().lower().startswith("correction:")
    }


def consolidate(store, client, today):
    dest = store.base.parent / f"{store.base.name}_backup_{today}"
    backup(store, dest)
    before = snapshot(store)
    answer = m.run_agent(CONSOLIDATOR_TASK, client, store)
    after = snapshot(store)
    lost = correction_lines(before) - correction_lines(after)
    restored = bool(lost)
    if restored:
        shutil.rmtree(store.base)
        shutil.copytree(dest, store.base)
        after = snapshot(store)
    return {"answer": answer, "diff": diff_snapshots(before, after),
            "backup": dest, "restored": restored}
```

### Why each decision was made

**Types are folders, and the subclass overrides `handle` only.** The lesson (section 3.11) says the memory tool gives files and six commands, and that typed folders are your design. So the type rule is a thin wrapper. It checks only the two places a new file can appear, `create` and the `new_path` of `rename`, and then calls the base class. The base class still runs its full path check, so `/memories/facts/../x.txt` passes the prefix test and is then refused (check 3e). Copying the six commands into the subclass would create two path checks that drift apart.

**The refusal names the three folders.** The model reads the error text and acts on it (lab step 6). A message that lists the allowed folders and what each is for lets it retry in the right place on the next call.

**Why `str.startswith` with a trailing slash.** `/memories/factsX/a.txt` must not count as a typed folder. The prefix `/memories/facts/` needs the slash.

**The backup is taken before the model call, and from the same store object.** A backup made after the call is a copy of whatever the model did. `shutil.copytree` refuses an existing destination, so a second run on the same day fails loudly instead of overwriting the first backup. In a real system you would add a time or a counter to the name.

**All changes go through the handler.** `consolidate` calls `m.run_agent` with the same store, so the path check, secret stripping, size cap and `date:` and `source:` rule apply to the consolidator as much as to the main agent. Check 3m proves a bad path from the consolidator becomes an `is_error` result.

**The correction guard.** The lesson's rule is never to drop a user correction silently. Code enforces it because the consolidator is a model, and a prompt is a request, not a control. The guard compares sets of `Correction:` lines before and after. A missing line means a loss, so the whole folder is restored from the backup. The comparison strips spaces and ignores case, so a stray space does not hide a loss.

**The trade-off of the guard.** It protects only lines that begin with `Correction:`. A correction worded another way is not protected. It is strict about wording: if the model rewrites a correction for clarity, the guard sees a loss and throws away the whole pass, good merges included. The task tells the model not to reword those lines, which makes this rare. A softer design would restore only the lost file, or ask a person. The lesson's advice is to keep the newest correction with its date, and this is one cheap way to enforce it.

**Snapshots and a diff.** `snapshot` uses forward-slash relative keys so a diff reads the same on every system and does not depend on where the folder is. `diff_snapshots` returns sorted lists so a test can compare exact values. The diff is computed after any restore, so a restored run shows no change, which is the truth.

**When to run it.** `consolidate` is a function you call at session end or from a background job. The lesson says not to run it every turn: each pass is one more model call, and the hot path adds latency.

**What this reference does not do.** It does not protect facts that are not corrections. It does not scan for untrusted text before merging. It does not expire old backups. It reads every file into memory for the snapshot. It does not scope memory per user. The rubric lists these as gaps to name.

---

## Debug task, fault 4 (added 2026-11): the consolidation merge

### Fault 4 — the merge keeps the first entry, not the newest (common mistake 13)

**Symptom 4.** After consolidation the agent went back to email, and the user's correction was missing from live memory.

**Cause.** In `merge_entries`, `if topic not in merged: merged[topic] = entry` keeps the first entry seen for a topic and ignores every later one. The 2026-11-01 email entry arrives before the 2026-11-18 correction, so the correction is dropped. It is common mistake 13, a consolidation that drops a correction. The date was on every entry, and the code never looked at it.

**Fix.** Keep the entry with the newest date. Change the condition:

```python
def merge_entries(entries):
    """One entry per topic. entries: dicts with 'topic', 'date', 'text'."""
    merged = {}
    for entry in entries:
        topic = entry["topic"]
        if topic not in merged or entry["date"] >= merged[topic]["date"]:
            merged[topic] = entry
    return list(merged.values())
```

**Why this fix.** `YYYY-MM-DD` strings sort in date order, so a plain string comparison is enough. Replacing the value of an existing key keeps the key's original place, so the output order is the order in which each topic first appeared: the contact line first, then the office line. `>=` means that when two entries have the same date, the later one in the list wins, on the assumption that the list is in write order. That is a design choice: say it out loud.

**Prove it.** `python repro_merge.py` prints `2026-11-18 Correction: Acme Corp prefers phone follow-ups, not email.` and then `2026-11-02 Acme Corp office: Leeds.`

**Follow-up (step 4 of the task).** An entry with no `date` key raises `KeyError`, and a date in another format such as `18/11/2026` would compare wrongly as a string. In a handler the `date:` rule in `create` prevents the first case, but nothing checks the format. A stronger version rejects or reports entries it cannot date, rather than guessing, and a pass like the exercise's `consolidate` keeps the backup and the `Correction:` guard as a second line of defence.
