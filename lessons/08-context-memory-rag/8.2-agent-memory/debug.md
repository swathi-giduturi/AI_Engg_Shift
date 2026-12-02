Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_memory.py`, `repro.py` and the outputs stated for them.

# 8.2 Debug task — the support-notes memory handler

A colleague wrote this memory handler for a support agent and says it is finished. It stores, reads and edits notes, and the demo went well. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

There is also one extra fault in a separate small file, in the section "Extra task: the consolidation merge (added 2026-11)" at the end. Do the three handler faults first.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes, plus about 15 minutes for the extra task (added 2026-11).

**Cost:** none. The handler is plain Python. You do not need the API or an API key for this task, and there is no model call anywhere in it.

All data is synthetic. The "token" in the scenarios is a made-up string, not a real key.

---

## The code

Save this as `buggy_memory.py`. It is the handler only. It has four of the six commands, which is enough for this task.

```python
"""Memory handler for the support agent. Learning prototype."""
import shutil
from pathlib import Path

PREFIX = "/memories"


class MemoryToolError(Exception):
    """Raised for every refusal. The message goes back to the model."""


class MemoryStore:
    def __init__(self, base_dir):
        self.base = Path(base_dir)
        self.base.mkdir(parents=True, exist_ok=True)

    def _real(self, path):
        if not isinstance(path, str) or not path.startswith(PREFIX):
            raise MemoryToolError(
                f"Error: paths must start with {PREFIX}. Got {path!r}. "
                "Use a path such as /memories/customer.txt."
            )
        return self.base / path[len(PREFIX):].lstrip("/")

    def handle(self, tool_input):
        command = tool_input.get("command")
        if command == "view":
            return self._view(tool_input.get("path"))
        if command == "create":
            return self._create(tool_input.get("path"), tool_input.get("file_text"))
        if command == "str_replace":
            return self._str_replace(tool_input.get("path"), tool_input.get("old_str"),
                                     tool_input.get("new_str", ""))
        if command == "delete":
            return self._delete(tool_input.get("path"))
        raise MemoryToolError(
            f"Error: unknown command {command!r}. "
            "Use one of: view, create, str_replace, delete."
        )

    def _view(self, path):
        target = self._real(path)
        if not target.exists():
            raise MemoryToolError(f"The path {path} does not exist. Please provide a valid path.")
        if target.is_dir():
            lines = [f"Here're the files and directories up to 2 levels deep in {path}, "
                     "excluding hidden items and node_modules:"]
            for item in sorted(target.iterdir()):
                if not item.name.startswith("."):
                    lines.append(f"{item.stat().st_size}\t{PREFIX}/{item.relative_to(self.base).as_posix()}")
            return "\n".join(lines)
        numbered = [f"{n:6}\t{line}"
                    for n, line in enumerate(target.read_text().splitlines(), start=1)]
        return "\n".join([f"Here's the content of {path} with line numbers:"] + numbered)

    def _create(self, path, file_text):
        target = self._real(path)
        if target.exists():
            raise MemoryToolError(f"Error: File {path} already exists")
        if not isinstance(file_text, str):
            raise MemoryToolError("Error: file_text is required and must be a string.")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(file_text)
        return f"File created successfully at: {path}"

    def _str_replace(self, path, old_str, new_str):
        target = self._real(path)
        if not target.is_file():
            raise MemoryToolError(f"Error: The path {path} does not exist. Please provide a valid path.")
        text = target.read_text()
        target.write_text(text.replace(old_str, new_str))
        return "The memory file has been edited."

    def _delete(self, path):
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
```

---

## The symptoms

These are written as bug reports. They describe what was seen, not the cause.

**Symptom 1.** A security reviewer asked the agent, in a test, to save a note using a deliberately tricky path. The agent replied that the note was saved. The reviewer then found a new file in the folder that sits next to the memory folder, outside the place the agent is allowed to write.

**Symptom 2.** A tester told the agent a made-up access token while chatting. The model did not refuse, and later the token was found in plain text in a file inside the memory folder. The team lead says "the model is told never to store secrets, so this cannot happen".

**Symptom 3.** A user corrected a customer's preferred contact method. The agent said "I have corrected your notes." The next day the agent still gave the old method. The note file on disk was exactly as before. In another case the correction did change the file, but it also changed a second line the user never mentioned.

---

## Reproduce the symptoms (free, offline)

Save this as `repro.py` in the same folder as `buggy_memory.py`.

```python
"""Reproduces the three symptoms. No API calls, no cost."""
import sys
import tempfile
from pathlib import Path

from buggy_memory import MemoryStore, MemoryToolError

scenario = sys.argv[1]
parent = Path(tempfile.mkdtemp())
store = MemoryStore(parent / "memory")


def run(**tool_input):
    try:
        print("result:", store.handle(tool_input))
    except MemoryToolError as exc:
        print("ERROR:", exc)


if scenario == "1":
    run(command="create", path="/memories/../outside.txt", file_text="written outside?")
    print("file outside the memory folder exists:", (parent / "outside.txt").exists())
elif scenario == "2":
    run(command="create", path="/memories/access.txt",
        file_text="Test access token is sk-abcdefghijklmnopqrstuvwx\n")
    on_disk = (parent / "memory" / "access.txt")
    stored = on_disk.read_text() if on_disk.exists() else ""
    print("token text found on disk:", "sk-abcdefghijkl" in stored)
elif scenario == "3":
    run(command="create", path="/memories/acme.txt",
        file_text="Acme Corp prefers email.\nAcme Corp office: Leeds.\n")
    run(command="str_replace", path="/memories/acme.txt",
        old_str="prefers phone", new_str="prefers chat")
    print("file now:", repr((parent / "memory" / "acme.txt").read_text()))
    run(command="str_replace", path="/memories/acme.txt",
        old_str="Acme Corp", new_str="ACME")
    print("file now:", repr((parent / "memory" / "acme.txt").read_text()))
else:
    raise SystemExit("Usage: python repro.py 1|2|3")
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**, you should see:

| Scenario | Output |
|---|---|
| 1 | `result: File created successfully at: /memories/../outside.txt` and `file outside the memory folder exists: True` |
| 2 | `result: File created successfully at: /memories/access.txt` and `token text found on disk: True` |
| 3 | `result: The memory file has been edited.` for both replacements. The first leaves the file unchanged. The second changes both lines to start with `ACME`. |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_memory.py`. Change as little as you can. Do not rewrite the commands or change the reference text the handler returns on success.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | A line starting `ERROR:` and `file outside the memory folder exists: False` |
| 2 | The create may succeed or be refused, but `token text found on disk: False` |
| 3 | Both replacements print a line starting `ERROR:` that explains the problem. The file stays as `'Acme Corp prefers email.\nAcme Corp office: Leeds.\n'` after both |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Think of one more kind of path or input your fixes might not cover. Say what your fixes do with it, and test it if you can. `solution.md` lists some follow-up cases to compare with.

Then compare your work with `solution.md`.

---

## Extra task: the consolidation merge (added 2026-11)

This is one more planted fault, in a different file. It matches common mistake 13 in `lesson.md` section 8 (consolidation that drops a correction). It is plain Python with no model call and no cost. All data is synthetic.

A teammate wrote the merge step of a consolidation pass. Entries are dictionaries with a `topic`, a `date` (`YYYY-MM-DD`) and a `text`. The merge should leave one entry per topic.

Save as `merge_buggy.py`:

```python
"""Merge step of a consolidation pass. Learning prototype."""


def merge_entries(entries):
    """One entry per topic. entries: dicts with 'topic', 'date', 'text'."""
    merged = {}
    for entry in entries:
        topic = entry["topic"]
        if topic not in merged:
            merged[topic] = entry
    return list(merged.values())
```

Save as `repro_merge.py` in the same folder:

```python
from merge_buggy import merge_entries

entries = [
    {"topic": "acme.contact", "date": "2026-11-01", "text": "Acme Corp prefers email follow-ups."},
    {"topic": "acme.contact", "date": "2026-11-18",
     "text": "Correction: Acme Corp prefers phone follow-ups, not email."},
    {"topic": "acme.office", "date": "2026-11-02", "text": "Acme Corp office: Leeds."},
]
for entry in merge_entries(entries):
    print(entry["date"], entry["text"])
```

**Symptom 4.** After the nightly consolidation, the agent went back to telling support staff that Acme Corp prefers email. The user had corrected this to phone a week earlier. The correction is still in last night's backup folder but not in the live memory. Nobody saw an error.

Run `python repro_merge.py`. As given it prints two lines, and the first one is the email line dated 2026-11-01.

**When fixed, you should see:** two lines. The first is the 2026-11-18 correction about phone. The second is the Leeds office line. The order is the order in which each topic first appeared.

1. Write one sentence that names the cause and the line responsible.
2. Fix it with the smallest change.
3. Say which common mistake from `lesson.md` section 8 it matches.
4. Think of one more input your fix may not handle (for example an entry with no `date`). Say what the function does with it now.
