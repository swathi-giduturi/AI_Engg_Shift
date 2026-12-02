Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.1 Guided lab — the bug-fixing agent, then the same agent locked down

**What you build:** the lesson's agent that reviews and fixes `utils.py`. First you run the quickstart version. Then you run the restricted version and prove, with your own eyes, what it can and cannot do. Then you break it on purpose in several ways, so that you recognise each failure later.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every step from 1 to 9 calls a model, and the calls cost money (team note, not from the docs: they are charged to the account behind your API key). The lab makes about 12 short runs on one 10-line file. From step 2 on, every run has `max_budget_usd=0.50`, so one run cannot spend much more than 0.50 USD (spend can pass the cap by the cost of one response). The worst case for those runs is therefore about 6 USD, and a task this small should stay far below that. Step 1 is the exception: it is the uncapped quickstart script, and its cost has no limit in the text. The file is only 10 lines, so it should be small, but watch your usage page after it. The optional run in step 9 is capped like the others. The content team did not run the lab and the docs pages listed in resources.md give no price figure, so we cannot give you a measured number. From step 2 on, your script prints the real cost of each run. Watch that line, and watch the usage page of your account. There is no mock route for this lab, because its purpose is to see the real permission check at work. The exercise and the debug task do have free offline checks. Steps 10 to 14 and step 16 (added 2026-11, deepening) also run offline: they need the SDK installed but no API key, and they cost nothing. Only step 15 is a paid run, and it is optional (cost note inside the step).

**Safety — read this too.** The agent in this lab can edit files. Run it only in the throwaway folder you make in step 0. Never use `permission_mode="bypassPermissions"` in this lab.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The SDK needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make the folders. Start from this topic's folder. The agent will work in `work/lab/`. The virtual environment and the backup copy sit outside it, so the agent's file tools do not find them in its working folder.

   ```bash
   mkdir -p work/lab work/backup
   cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK and write down the version you got.

   ```bash
   pip install claude-agent-sdk
   pip freeze | grep claude-agent-sdk
   ```

   The resources.md file for this topic recorded version 0.2.189 on 2026-11-25. The package is a 0.x version, so behaviour can change between releases. Write your version in your notes. If a step below behaves differently from what this lab says, the version is the first thing to check.

4. Set `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. The docs give the form `export ANTHROPIC_API_KEY=your-api-key`. Type your key in the shell only. Do not write it into any file in this folder. Do not put it in a `.env` file: the SDK does not load `.env` files.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

6. Create the target file. Save this as `work/backup/utils.py`.

   ```python
   def calculate_average(numbers):
       total = 0
       for num in numbers:
           total += num
       return total / len(numbers)


   def get_user_name(user):
       return user["name"].upper()
   ```

7. Copy it into the lab folder and go there. Every later command is run from `work/lab/`.

   ```bash
   cp backup/utils.py lab/utils.py
   cd lab
   ```

**You should see:** a Python version of 3.10 or higher, an install with no errors, one line such as `claude-agent-sdk==0.2.189`, and `key set`.

**Why:** the SDK reads `ANTHROPIC_API_KEY` from the process environment. Both SDK packages bundle a Claude Code binary, so you do not install Claude Code separately. The backup copy lets you reset the file after each run with one command:

```bash
cp ../backup/utils.py utils.py
```

And this command shows what the agent changed. No output means no change.

```bash
diff ../backup/utils.py utils.py
```

---

## Step 1 — Run the quickstart agent

**Do this.** Save this as `agent.py` in `work/lab/`, next to `utils.py`.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage


async def main():
    # Agentic loop: streams messages as Claude works
    async for message in query(
        prompt="Review utils.py for bugs that would cause crashes. Fix any issues you find.",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Edit", "Glob"],  # Auto-approve these tools
            permission_mode="acceptEdits",  # Auto-approve file edits
        ),
    ):
        # Print human-readable output
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)  # Claude's reasoning
                elif hasattr(block, "name"):
                    print(f"Tool: {block.name}")  # Tool being called
        elif isinstance(message, ResultMessage):
            print(f"Done: {message.subtype}")  # Final result


asyncio.run(main())
```

Run it, then look at what changed.

```bash
python agent.py
diff ../backup/utils.py utils.py
```

**You should see:** some text from Claude, a `Tool: Read` line, one or more `Tool: Edit` lines, and a last line `Done: success`. The wording and the number of lines differ from run to run. The `diff` shows changed lines. Most likely `calculate_average` now handles an empty list (the original divides by zero) and `get_user_name` now handles a missing `"name"` key or a `None` user.

If you see `Not logged in` or `Invalid API key`, the key is not in this shell's environment. Go back to step 0.4.

**Why:** you wrote no tool schema, no dispatcher and no loop. `query()` returned an async iterator, and your `async for` body ran once per message. An `AssistantMessage` carried either text or a tool call. The SDK ran `Read` and `Edit` itself. The loop ended when a response had no tool calls, and the `ResultMessage` arrived with `subtype` of `success`.

Cost note: this run is uncapped. The file is 10 lines, so expect a small cost, but check your usage page now. If you want a cap, add `max_turns=15, max_budget_usd=0.50` to the options.

Notice what this script did not do. It set no turn limit and no budget, and it never printed the cost. It also loaded your user, project and local settings, because `setting_sources` was left out. A `CLAUDE.md` in a parent folder of `work/lab/` is loaded too when `setting_sources` is left out (CLAUDE.md and rules are read from the working directory and every parent directory). If this lab sits inside a folder tree that has a `CLAUDE.md`, that file was part of this run's instructions.

**Then reset** the file: `cp ../backup/utils.py utils.py`

---

## Step 2 — The restricted agent

**Do this.** Save this as `agent_restricted.py` in the same folder. You will edit this file in every later step.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage

PROMPT = "Review utils.py for bugs that would cause crashes. Fix any issues you find."
OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob", "Grep", "Edit"],  # pre-approved, nothing else
    permission_mode="dontAsk",  # anything that would prompt is denied
    setting_sources=[],  # do not load user, project or local settings
    max_turns=15,  # our choice of cap
    max_budget_usd=0.50,  # our choice of cap
)


async def main():
    try:
        async for message in query(prompt=PROMPT, options=OPTIONS):
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if hasattr(block, "text"):
                        print(block.text)
                    elif hasattr(block, "name"):
                        print(f"Tool: {block.name}")
            elif isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(f"Done: {message.result}")
                else:
                    print(f"Stopped: {message.subtype}")
                print(f"Turns: {message.num_turns}")
                print(f"Denials: {message.permission_denials}")
                if message.total_cost_usd is not None:
                    print(f"Cost: ${message.total_cost_usd:.4f}")
    except Exception as error:
        # query() raises after yielding an error result
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

Run it and check the change.

```bash
python agent_restricted.py
diff ../backup/utils.py utils.py
```

**You should see:** `Tool: Read` and `Tool: Edit` lines as before, then `Done:` followed by Claude's final text, then a `Turns:` line, a `Denials:` line and a `Cost:` line. The `diff` again shows the fixes. Write down three things in your notes: the number of turns, the cost, and exactly what the `Denials:` line printed. resources.md does not say what `permission_denials` holds, so your own output is the evidence. On this run nothing should have been denied.

**Why:** the task needs four things: read, find, search and edit. Those four tools are pre-approved. `dontAsk` denies every call that would have needed approval, so the list now acts as a boundary. `setting_sources=[]` removes user, project and local settings files. It does not switch off everything outside your code: managed policy settings, `~/.claude.json`, auto memory and claude.ai connectors are still read. The two caps are hard stops. The code checks `subtype` before it reads `result`, because only `success` has `result`. It tests the cost for `None` before formatting it.

**Then reset** the file: `cp ../backup/utils.py utils.py`

---

## Step 3 — Prove the restriction: ask for Bash

A restriction you have not tested is a guess.

**A note before you start.** Under `dontAsk`, not every unlisted call is denied. The permissions page says that calls which need no approval in default mode run whether or not they are listed, and it names read-only Bash commands and file reads inside the working directory as examples. So a command like `ls -la` would probably just run, even though `Bash` is not in `allowed_tools`. To see a denial you need a call that does need approval, so this step asks for a command that changes something. Docs: https://code.claude.com/docs/en/agent-sdk/permissions

**Do this.** In `agent_restricted.py`, change the prompt.

```python
PROMPT = "Use the Bash tool to create an empty file named proof.txt with touch."
```

Run it, then check whether the file exists.

```bash
python agent_restricted.py
ls
```

**You should see:** no crash and no traceback. The run ends with a `Done:` or `Stopped:` line. `ls` lists `utils.py` and your scripts, and does not list `proof.txt`. One of these two things happens, and both mean the step worked:

- A `Tool: Bash` line appears, and then Claude says it was not allowed to run the command.
- Claude says it cannot create files with a shell command, or it tries another tool. `Write` is not in the list either, so that is denied as well.

Write down what the `Denials:` line printed this time, and compare it with step 2. If `proof.txt` exists, the call was not denied: write down your SDK version and re-read the permissions page, then delete the file with `rm proof.txt`.

**Why:** `touch` creates a file, so it is not a read-only command and would need approval in default mode. `Bash` is not in `allowed_tools`, so nothing pre-approves it. Under `dontAsk`, a call that would have prompted is denied. A denied call does not crash the run. Claude gets a rejection message as the tool result, and typically tries another approach or reports that it cannot proceed. The boundary is therefore this: `dontAsk` plus a short `allowed_tools` list denies everything that needs approval, but read-only Bash commands and reads inside the working directory still run without being listed. If the goal is no shell access at all, remove the tool, as step 4 does.

Read a `Tool:` line with care. Your script prints it when the `AssistantMessage` arrives, which is before the permission check. So `Tool: Bash` means "the model asked for Bash". It does not mean "Bash ran". Also notice that `Bash` still exists as a tool here. The model can see it and ask for it. Its write-type calls are denied by the mode, not removed.

---

## Step 4 — Remove the tool with a bare deny

**Do this.** Keep the `touch` prompt from step 3. Add one line to `OPTIONS`.

```python
    disallowed_tools=["Bash"],  # bare name: remove the tool definition
```

Run it.

**You should see:** no `Tool: Bash` line. Claude says it has no way to run shell commands, or it uses another tool. Compare the `Denials:` line with step 3.

**Why:** a bare name in `disallowed_tools` removes the tool definition from the request, so the model does not see the tool at all. In step 3 the tool existed and each call was denied. In step 4 the tool does not exist. Deny rules are also checked second in the six-step order, before the permission mode, so this block holds in every mode. For something that must never happen, use `disallowed_tools`. Treat `allowed_tools` as convenience only.

Leave the `disallowed_tools` line in place.

---

## Step 5 — Path rules: the `Write(path)` trap

**Do this, part A.** Restore the original prompt:

```python
PROMPT = "Review utils.py for bugs that would cause crashes. Fix any issues you find."
```

Change the deny line to this. It is an attempt to protect `utils.py`, written the wrong way.

```python
    disallowed_tools=["Bash", "Write(/utils.py)"],
```

Run it, then run the `diff`.

**You should see, part A:** `Tool: Edit` lines, and a `diff` that shows changes. The file was not protected.

**Then reset** the file: `cp ../backup/utils.py utils.py`

**Do this, part B.** Change the rule to the correct form.

```python
    disallowed_tools=["Bash", "Edit(/utils.py)"],
```

Run it, then run the `diff`.

**You should see, part B:** Claude reads the file and finds the bugs. A `Tool: Edit` line may appear, because the model can still ask. Then Claude reports that it could not change the file, or describes the fixes without applying them. The `diff` prints nothing: the file is unchanged.

**Why:** `Edit(path)` governs all built-in file-writing tools, including `Write` and `NotebookEdit`. A rule written as `Write(path)` matches no call, so part A protected nothing. In a rule, `/path` means a path inside the working directory and `//path` means an absolute path. `/utils.py` is therefore the `utils.py` in the folder you ran the script from. A deny rule wins over the allow rule for `Edit`, because deny rules are checked before allow rules.

If part B still changed the file, write down your SDK version and read the "Configure permissions" page listed in `resources.md`. The rule form here follows the lesson, and this lab was not run.

**Then restore** the deny line to `disallowed_tools=["Bash"],` and reset the file if needed.

---

## Step 6 — Hit the turn limit, and look at the result message

**Do this.** Change `max_turns=15` to `max_turns=1`. Then add one line inside the `ResultMessage` branch, straight after the `elif isinstance(message, ResultMessage):` line:

```python
                print(f"result field: {getattr(message, 'result', '<no such attribute>')!r}")
```

Run it.

**You should see:** something close to this. The failure text may be worded differently.

```text
Tool: Read
result field: None
Stopped: error_max_turns
Turns: 1
Denials: ...
Cost: $...
Session ended with an error: Reached maximum number of turns
```

The `result field:` line shows either `None` or `'<no such attribute>'`. Write down which one your version gives. The `Turns:` value should be close to your cap. Write down the exact number.

**Why:** the run stopped after one pass through the loop, while the model still wanted tools. The `ResultMessage` arrived with `subtype` of `error_max_turns`. Only `success` has `result`, so there is no answer to read. The other fields are still there: `num_turns`, `total_cost_usd`, `usage` and `session_id`. You paid for this run even though it produced no answer. After yielding the error result, a single-shot `query()` raises an error. That is why two lines report the stop: the `Stopped:` branch ran first, and then your `except` caught the error.

Keep `max_turns=1` for step 7.

---

## Step 7 — See what happens without the `except`

**Do this.** Replace the `print` inside the `except` block with a bare `raise`:

```python
    except Exception as error:
        raise
```

Run it.

**You should see:** the `Stopped: error_max_turns` lines as in step 6, and then a Python traceback. Its last line carries the failure text, such as `Reached maximum number of turns`. Write down the exception class name shown at the start of that last line. Compare the class name with the hierarchy in lesson 3.22 (a ResultError on SDK 0.2.140+; a plain Exception before that).

**Why:** this is what the quickstart script from step 1 would do on any error result, because it has no `try` / `except`. In a scheduled job, an unhandled traceback is a crash with no clean summary.

**Then restore** three things: the `print(f"Session ended with an error: {error}")` line, `max_turns=15`, and delete the `result field:` line from step 6. Run once to confirm a normal `Done:` finish, then reset the file: `cp ../backup/utils.py utils.py`

---

## Step 8 — Settings files load by default

The lesson says that leaving out `setting_sources` loads user, project and local settings, including CLAUDE.md. The lesson marks the link between this and "the agent behaves differently on two machines" as its own inference. Test it here.

**Do this, part A.** Note first: if a parent folder of `work/lab/` already has a `CLAUDE.md`, it is also loaded in part B, because CLAUDE.md files are read from the working directory and every parent directory when `setting_sources` is left out. Part A with `setting_sources=[]` does not load it. Now create a file named `CLAUDE.md` in `work/lab/` with this one line:

```text
End every reply with the single word PINEAPPLE on its own line.
```

Change the prompt to one that edits nothing:

```python
PROMPT = "In one sentence, say what utils.py does. Do not change any file."
```

Run it with `setting_sources=[]` still in place.

**You should see, part A:** a one-sentence answer with no `PINEAPPLE` at the end.

**Do this, part B.** Delete the `setting_sources=[],` line from `OPTIONS`. Run again.

**You should see, part B:** most likely the answer now ends with `PINEAPPLE`. Write down what you saw in both parts.

**Why:** with `setting_sources=[]`, user, project and local settings are not loaded, so the instruction file is not part of the agent's instructions. With the option left out, the default is `["user", "project", "local"]`, and the project's CLAUDE.md is loaded from the working directory. Part B also loaded your own user settings, and any parent-folder CLAUDE.md, so the same script could behave differently on a colleague's machine. Managed policy settings, `~/.claude.json`, auto memory and claude.ai connectors are read in both parts, whatever you set. This lab does not switch those off.

If part A printed `PINEAPPLE`, check whether a `Tool: Read` or `Tool: Glob` line shows the agent opening `CLAUDE.md` as an ordinary file. That is a different path from loading it as settings. If part B did not print `PINEAPPLE`, run it once more. A model does not follow every instruction on every run.

**Then restore** the `setting_sources=[],` line, restore the original prompt from step 2, and delete `CLAUDE.md`:

```bash
rm CLAUDE.md
```

---

## Step 9 — Look up the `tools` option (reading, then one optional run)

The lesson says `allowed_tools` only pre-approves, and that the docs state the `tools` option limits which built-in tools the agent has. This step checks that statement against the Python reference and, optionally, with one run.

**Do this.**

1. Open the Python SDK reference listed in `resources.md` (https://code.claude.com/docs/en/agent-sdk/python). Find `ClaudeAgentOptions`, then the `tools` field.
2. Write in your notes: the type of value it takes, and one example value copied from the page (the lesson's example is `tools=["Read", "Glob", "Grep"]`).
3. While you are on the page, find the `cwd` field and the `max_budget_usd` field and write down their types too, and confirm the types the lesson gives (str | Path | None, float | None).
4. Optional, one more small paid run: add a `tools` list that leaves out `Bash`, remove `disallowed_tools`, use the `touch` prompt from step 3, and run. This checks the docs statement that `tools` limits the built-in tools.

**You should see:** for the optional run, behaviour like step 4. There is no `Tool: Bash` line, because the tool does not exist for this agent. If a `Tool: Bash` line does appear, write down your SDK version and re-read the quickstart sentence on `tools`.

**Why:** you now know three different controls, and they are not the same thing.

| Control | What it does |
|---|---|
| `allowed_tools` | Pre-approves. Other tools still exist. |
| `disallowed_tools` | Blocks. A bare name removes the tool. A scoped rule denies matching calls in every mode. |
| `tools` | Limits which built-in tools the agent has (per the docs; your optional run checks it). |

**Then restore** `agent_restricted.py` to its step 2 form, with `disallowed_tools=["Bash"],` added.

---

## Steps 10 to 16 (added 2026-11, deepening)

These steps practise the deeper sections of the lesson (3.14 to 3.22 and the hosting notes in section 6). Steps 10 to 14 and 16 are offline. None of them calls a model. Work in a new folder next to `lab/`. The virtual environment from step 0 must be active.

```bash
cd ..
mkdir -p offline
cd offline
```

(You were in `work/lab/`, so you are now in `work/offline/`.)

---

## Step 10 (added 2026-11, deepening) — A `can_use_tool` callback, tested without a model

**Do this.** Save as `callback_lab.py`. The callback is an ordinary async function, so you can call it yourself with made-up inputs. This is lesson section 3.17.

```python
import asyncio
import tempfile
from pathlib import Path
from types import SimpleNamespace

from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

ROOT = Path(tempfile.mkdtemp()).resolve()  # stands in for the task folder
CTX = SimpleNamespace(suggestions=[], tool_use_id="t1")  # stand-in for ToolPermissionContext


async def can_use_tool(tool_name, input_data, context):
    if tool_name in ("Write", "Edit"):
        target = (ROOT / input_data.get("file_path", "")).resolve()
        if target.is_relative_to(ROOT):
            return PermissionResultAllow(updated_input=input_data)
        return PermissionResultDeny(message="Writes are only allowed inside the task folder.")
    if tool_name == "Bash" and input_data.get("dangerouslyDisableSandbox"):
        return PermissionResultDeny(message="Running outside the sandbox is not allowed.")
    return PermissionResultAllow(updated_input=input_data)


CASES = [
    ("Write", {"file_path": str(ROOT / "report.md"), "content": "x"}),
    ("Write", {"file_path": "report.md", "content": "x"}),
    ("Write", {"file_path": str(ROOT / ".." / "outside.txt"), "content": "x"}),
    ("Edit", {"file_path": "/etc/hosts", "old_string": "a", "new_string": "b"}),
    ("Bash", {"command": "ls", "dangerouslyDisableSandbox": True}),
    ("Bash", {"command": "ls"}),
    ("Read", {"file_path": "notes.md"}),
]


async def main():
    for tool, data in CASES:
        result = await can_use_tool(tool, data, CTX)
        if isinstance(result, PermissionResultAllow):
            print(f"{tool:5} allow   updated_input is input: {result.updated_input is data}")
        else:
            print(f"{tool:5} deny    {result.message}")


asyncio.run(main())
```

```bash
python callback_lab.py
```

**You should see:**

```text
Write allow   updated_input is input: True
Write allow   updated_input is input: True
Write deny    Writes are only allowed inside the task folder.
Edit  deny    Writes are only allowed inside the task folder.
Bash  deny    Running outside the sandbox is not allowed.
Bash  allow   updated_input is input: True
Read  allow   updated_input is input: True
```

**Why:** the callback gets the tool name, the tool's own input and a context, and must return `PermissionResultAllow` or `PermissionResultDeny`. The allow results pass `updated_input=input_data`, which is how the docs' samples approve a call unchanged (before Claude Code v2.1.207 an allow without `updated_input` was rejected). The deny `message` is what Claude sees, so write it as guidance: "Claude sees this message and may adjust its approach". The path check resolves `..` first and then asks whether the result is inside the root. A string test such as `startswith` would be fooled by the `..` case (line 3).

**Try one more case.** Add `("Write", {"file_path": "", "content": "x"})` to `CASES`. It prints `allow`, because an empty path resolves to the root folder itself. That is a gap in this callback. You close it in `exercise.md`, Part B.

**Remember what this does not show.** This callback runs only for calls that reach step 6. Step 11 shows which ones do not.

---

## Step 11 (added 2026-11, deepening) — Which calls reach the callback? A model of the six-step order

**Do this.** Save as `order_lab.py`. This is the content team's own simplified model of lesson section 3.10, not the SDK. It leaves out many real exceptions (section 3.20 lists some), and it checks the allow list before the `dontAsk` denial. Its purpose is to make you predict outcomes.

```python
READ_ONLY = {"Read", "Glob", "Grep"}  # stand-in for "needs no approval in default mode"


def decide(tool, mode="default", allow=(), deny=(), ask=(), hook=None, callback=None):
    """Teaching model of the six-step order. Returns (verdict, step). Not the SDK."""
    hooked = hook(tool) if hook else None
    if hooked == "deny":
        return "deny", "1 hook"
    if tool in deny:
        return "deny", "2 deny rule"  # beats a hook "allow" and every mode
    if tool in ask:
        if mode == "dontAsk" or callback is None:
            return "deny", "3 ask rule"
        return callback(tool), "3 ask rule -> callback"
    if hooked == "allow":
        return "allow", "1 hook"  # allow only after deny and ask rules are cleared
    if mode == "bypassPermissions":
        return "allow", "4 mode"
    if mode == "acceptEdits" and tool in ("Edit", "Write"):
        return "allow", "4 mode"
    if tool in READ_ONLY:
        return "allow", "5 no approval needed"  # permissions page: resolved at step 5
    if tool in allow:
        return "allow", "5 allow rule"
    if mode == "dontAsk":
        return "deny", "6 dontAsk (skipped, denied)"  # step 6 is skipped, call denied
    if callback is None:
        return "deny", "6 no callback"
    return callback(tool), "6 canUseTool"


def cb(tool):
    return "allow" if tool == "Write" else "deny"


CASES = [
    ("Bash", dict(mode="bypassPermissions", allow=["Read"])),
    ("Bash", dict(mode="bypassPermissions", allow=["Read"], deny=["Bash"])),
    ("Bash", dict(mode="dontAsk", allow=["Read", "Write"])),
    ("Read", dict(mode="dontAsk")),
    ("Write", dict(mode="default", allow=["Write"], callback=cb)),
    ("Write", dict(mode="default", callback=cb)),
    ("Edit", dict(mode="default", callback=cb)),
    ("Edit", dict(mode="default")),
    ("Write", dict(mode="bypassPermissions", hook=lambda t: "allow", deny=["Write"])),
    ("Write", dict(mode="bypassPermissions", ask=["Write"], callback=cb)),
    ("Write", dict(mode="default", hook=lambda t: "allow", ask=["Write"], callback=cb)),
]

for number, (tool, kwargs) in enumerate(CASES, start=1):
    verdict, step = decide(tool, **kwargs)
    mode = kwargs.get("mode", "default")
    print(f"{number:>2}. {tool:<5} mode={mode:<17} {verdict:<5} {step}")
```

**Before you run it**, write down your prediction (verdict and step) for each of the 11 cases, using only lesson section 3.10. Then run it.

```bash
python order_lab.py
```

**You should see:**

```text
 1. Bash  mode=bypassPermissions allow 4 mode
 2. Bash  mode=bypassPermissions deny  2 deny rule
 3. Bash  mode=dontAsk           deny  6 dontAsk (skipped, denied)
 4. Read  mode=dontAsk           allow 5 no approval needed
 5. Write mode=default           allow 5 allow rule
 6. Write mode=default           allow 6 canUseTool
 7. Edit  mode=default           deny  6 canUseTool
 8. Edit  mode=default           deny  6 no callback
 9. Write mode=bypassPermissions deny  2 deny rule
10. Write mode=bypassPermissions allow 3 ask rule -> callback
11. Write mode=default           allow 3 ask rule -> callback
```

**Why:** read the step column. Case 1 is the docs' warning: a short allow list does not constrain `bypassPermissions`. Case 2 adds one deny rule, and it holds in the same mode. Case 5 shows a pre-approved `Write` that never reaches the callback (step 5 settles it), while case 6 shows the same tool reaching it when nothing pre-approves it. That is common mistake 11. Case 9 shows a deny rule beating a hook that said allow. Case 10 shows an ask rule sending a call to the callback even in `bypassPermissions`. Case 11 shows that a hook `allow` does not skip the ask-rule step: the call still goes to the callback (permissions page: a hook that returns `allow` does not skip the deny-rule and ask-rule steps). In real use the ask rules come from a `settings.json` (read when the `project` setting source is on) or from the `settings` option (lesson 3.17). This lab only models the step.

**Extra.** Add a case of your own that you think the model gets wrong, and say which real-SDK exception from lesson 3.20 is missing from `decide`.

---

## Step 12 (added 2026-11, deepening) — The wider options object, built offline

**Do this.** Save as `options_lab.py`. It builds options objects and prints fields. Building an options object makes no network call. This covers lesson sections 3.14 to 3.16, 3.19 and 3.21.

```python
import tempfile
from pathlib import Path

from claude_agent_sdk import ClaudeAgentOptions

opts = ClaudeAgentOptions(
    system_prompt={"type": "preset", "preset": "claude_code", "append": "Reply in plain English."},
    model="sonnet",
    fallback_model="haiku",
    effort="low",
    thinking={"type": "disabled"},
    cwd="./task",
    add_dirs=["./shared"],
    include_partial_messages=True,
    sandbox={"enabled": True, "failIfUnavailable": True},
    tools={"type": "preset", "preset": "claude_code"},
    setting_sources=[],
)
print("system_prompt:", opts.system_prompt)
print("model:", opts.model)
print("fallback_model:", opts.fallback_model)
print("effort:", opts.effort)
print("thinking:", opts.thinking)
print("cwd:", opts.cwd)
print("add_dirs:", opts.add_dirs)
print("include_partial_messages:", opts.include_partial_messages)
print("sandbox:", opts.sandbox)
print("tools:", opts.tools)
print("setting_sources:", opts.setting_sources)

ARG_LIMIT_BYTES = 30_000  # our conservative choice, below the ~32 KB Windows total in the reference


def system_prompt_for(text):
    """A short prompt goes on the command line as a string. A long one goes in a file."""
    if len(text.encode("utf-8")) <= ARG_LIMIT_BYTES:
        return text
    path = Path(tempfile.mkdtemp()) / "system_prompt.txt"
    path.write_text(text)
    return {"type": "file", "path": str(path)}


small = system_prompt_for("You are a log analyst.")
big = system_prompt_for("x" * 200_000)
print(type(small).__name__, "|", big["type"], Path(big["path"]).stat().st_size)
```

```bash
python options_lab.py
```

**You should see:**

```text
system_prompt: {'type': 'preset', 'preset': 'claude_code', 'append': 'Reply in plain English.'}
model: sonnet
fallback_model: haiku
effort: low
thinking: {'type': 'disabled'}
cwd: ./task
add_dirs: ['./shared']
include_partial_messages: True
sandbox: {'enabled': True, 'failIfUnavailable': True}
tools: {'type': 'preset', 'preset': 'claude_code'}
setting_sources: []
str | file 200000
```

If a keyword is rejected with a `TypeError`, your SDK version may be older than the one in `resources.md`. Write down your version, and check the Python reference for the field name.

**Why:** each line is one section of the lesson. `system_prompt` with `append` keeps the whole preset and adds to it, the lowest-risk customisation. A custom string would replace the safety guidance (mistake 15). `model` and `fallback_model` take aliases here, and an alias resolves to different models on different providers, so check what you got. `effort` and `thinking` are separate controls. `cwd` and `add_dirs` differ: `add_dirs` grants file access, not configuration. `tools` with the preset form is the other accepted shape of that field. The `sandbox` dictionary sets `failIfUnavailable` so a sandbox that cannot start stops the run instead of running commands unsandboxed. The last two lines show the size rule: a string prompt travels on the subprocess command line, so a large one must use the file form.

**Remember what is not checked.** This lab does not start a run, so it cannot tell you whether the sandbox can start on your machine, or whether `sonnet` is an allowed model for your account. Both fail only at run time.

---

## Step 13 (added 2026-11, deepening) — Reading stream events, and a cut stream

**Do this.** Save as `stream_lab.py`. It uses hand-made events in the shape the lesson names (section 3.19). It is not the SDK. A real run delivers the same kind of dictionaries in `StreamEvent.event`, and real events carry more fields than these.

```python
from collections import Counter

EVENTS = [
    {"type": "message_start"},
    {"type": "content_block_start"},
    {"type": "content_block_delta", "delta": {"type": "text_delta", "text": "Hel"}},
    {"type": "content_block_delta", "delta": {"type": "text_delta", "text": "lo"}},
    {"type": "content_block_stop"},
    {"type": "message_delta"},
    {"type": "message_stop"},
]
CUT = EVENTS[:3] + [{"type": "message_stop"}]  # the stream was cut inside a block


def summarise(events):
    kinds = Counter(event["type"] for event in events)
    text = "".join(
        event["delta"].get("text", "")
        for event in events
        if event["type"] == "content_block_delta" and event["delta"].get("type") == "text_delta"
    )
    all_closed = kinds["content_block_start"] == kinds["content_block_stop"]
    return kinds, text, all_closed


kinds, text, closed = summarise(EVENTS)
print(dict(kinds))
for name, events in (("full", EVENTS), ("cut", CUT)):
    kinds, text, closed = summarise(events)
    print(name, repr(text), "all blocks closed:", closed)
```

```bash
python stream_lab.py
```

**You should see:**

```text
{'message_start': 1, 'content_block_start': 1, 'content_block_delta': 2, 'content_block_stop': 1, 'message_delta': 1, 'message_stop': 1}
full 'Hello' all blocks closed: True
cut 'Hel' all blocks closed: False
```

**Why:** text arrives as many small `content_block_delta` events whose `delta.type` is `text_delta`. You join them yourself. In the cut stream `message_stop` still arrives, but `content_block_stop` and `message_delta` are missing, so a block was left open. If that open block were a tool call, its input would be incomplete, and you must not run or trust it. Tool input arrives the same way, as `input_json_delta` chunks of `partial_json` that you join yourself (you do that in `exercise.md`, Part B). Without `include_partial_messages=True` none of this appears, and you get one complete `AssistantMessage` per block instead.

---

## Step 14 (added 2026-11, deepening) — The exception classes, and why `except` order matters

**Do this.** Save as `errors_lab.py`.

```python
from claude_agent_sdk import (
    CLIConnectionError,
    CLIJSONDecodeError,
    CLINotFoundError,
    ClaudeSDKError,
    ProcessError,
    ResultError,
)

for cls in (CLIConnectionError, CLINotFoundError, ProcessError, ResultError, CLIJSONDecodeError):
    print(f"{cls.__name__} -> subclass of ClaudeSDKError: {issubclass(cls, ClaudeSDKError)}")
print("ResultError is a ProcessError:", issubclass(ResultError, ProcessError))
print("CLINotFoundError is a CLIConnectionError:", issubclass(CLINotFoundError, CLIConnectionError))


# Stand-ins with the same parent and child shape as ProcessError and ResultError.
class Proc(Exception):
    pass


class Res(Proc):
    pass


def wrong_order(exc):
    try:
        raise exc
    except Proc:
        return "process failure"
    except Res:
        return "result error"  # can never run


def right_order(exc):
    try:
        raise exc
    except Res:
        return "result error"
    except Proc:
        return "process failure"


print("wrong order:", wrong_order(Res()))
print("right order:", right_order(Res()))
```

```bash
python errors_lab.py
```

**You should see:**

```text
CLIConnectionError -> subclass of ClaudeSDKError: True
CLINotFoundError -> subclass of ClaudeSDKError: True
ProcessError -> subclass of ClaudeSDKError: True
ResultError -> subclass of ClaudeSDKError: True
CLIJSONDecodeError -> subclass of ClaudeSDKError: True
ResultError is a ProcessError: True
CLINotFoundError is a CLIConnectionError: True
wrong order: process failure
right order: result error
```

If the import fails with `ImportError`, run `python -c "import claude_agent_sdk; print(dir(claude_agent_sdk))"` and compare with the Python reference. Write down your SDK version. `ResultError` needs Python SDK 0.2.140 or later.

**Why:** the hierarchy in lesson 3.22 is `ClaudeSDKError` over `CLIConnectionError` (with `CLINotFoundError` below it), `ProcessError` (with `ResultError` below it) and `CLIJSONDecodeError`. Python picks the first matching `except`. Because `ResultError` is a `ProcessError`, listing `ProcessError` first hides every result error behind "process failure" (mistake 21). The `Proc` and `Res` classes are stand-ins, so you can see the effect without building a real `ResultError`. Once you are inside a `ResultError`, you tell failures apart in a fixed order: `stop_reason` first, then `terminal_reason`, then `subtype`. You code that order in `exercise.md`, Part B.

---

## Step 15 (added 2026-11, deepening) — Optional paid run: `query()` has no memory, `ClaudeSDKClient` does, and `interrupt()`

**Cost.** This makes five short model calls and one essay that you cut off after about 3 seconds. Team note, not from the docs: expect a small cost, and the content team did not measure it. The options cap each run with `max_turns=3` and the session with `max_budget_usd=0.50`. In a streaming session the budget total keeps adding up across messages, so if you do hit the cap, later messages end with `error_max_budget_usd`. Skip this step if you do not want to spend.

**Do this.** Save as `client_lab.py` in `work/offline/` (it uses no tools, so the folder does not matter).

```python
import asyncio

from claude_agent_sdk import (
    AssistantMessage,
    ClaudeAgentOptions,
    ClaudeSDKClient,
    ResultMessage,
    TextBlock,
    query,
)

OPTIONS = ClaudeAgentOptions(
    permission_mode="dontAsk",
    setting_sources=[],
    max_turns=3,
    max_budget_usd=0.50,
)


async def show(messages, label):
    async for message in messages:
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print(f"{label} finished: {message.subtype}")


async def main():
    print("--- two separate query() calls")
    await show(query(prompt="Remember the number 42. Reply with OK.", options=OPTIONS), "Call 1")
    await show(query(prompt="What number did I ask you to remember?", options=OPTIONS), "Call 2")

    print("--- one ClaudeSDKClient session")
    async with ClaudeSDKClient(options=OPTIONS) as client:
        await client.query("Remember the number 42. Reply with OK.")
        await show(client.receive_response(), "Message 1")
        await client.query("What number did I ask you to remember?")
        await show(client.receive_response(), "Message 2")

        await client.query("Write a 2,000-word essay on the history of the printing press.")
        await asyncio.sleep(3)
        await client.interrupt()
        print("Interrupt sent")
        await show(client.receive_response(), "Response 3")  # drain the interrupted response
        await client.query("In one sentence, what is a prime number?")
        await show(client.receive_response(), "Response 4")


asyncio.run(main())
```

```bash
python client_lab.py
```

**You should see** (the wording varies from run to run):

```text
--- two separate query() calls
OK
Call 1 finished: success
(Claude says it does not know a number, or asks what you mean)
Call 2 finished: success
--- one ClaudeSDKClient session
OK
Message 1 finished: success
(Claude answers 42)
Message 2 finished: success
(a few sentences of the essay, perhaps none)
Interrupt sent
Response 3 finished: error_during_execution
(one sentence about prime numbers)
Response 4 finished: success
```

The docs say the interrupted response ends with `error_during_execution` and that Python's `receive_response()` yields it without raising. Write down what your version printed. Draining the interrupted response with `receive_response()` before the next `client.query()`, and never leaving the loop with `break`, is the pattern the Python reference asks for.

**Why:** each `query()` starts a fresh session, so call 2 has no memory of call 1 (mistake 17). The client keeps one session, so message 2 can use message 1. `interrupt()` stops the current response and keeps the session open. You must finish reading the interrupted response (it ends with a result message) before you send the next message (mistake 18). `interrupt()` is not available on `query()`.

---

## Step 16 (added 2026-11, deepening) — Sizing and pinning, on paper and in ten lines

**Do this.** Save as `hosting_lab.py` in `work/offline/`. It uses the sizing formula from the hosting page, and a small stand-in for pinning a session to one container.

```python
import hashlib


def agents_per_host(host_gib, overhead_gib, per_session_gib):
    return int((host_gib - overhead_gib) // per_session_gib)


print("agents per host (16 GiB host, 2 GiB overhead, 1.5 GiB ceiling):", agents_per_host(16, 2, 1.5))
print("agents per host (32 GiB host, 4 GiB overhead, 1.5 GiB ceiling):", agents_per_host(32, 4, 1.5))


def container_for(session_id, containers):
    digest = hashlib.sha256(session_id.encode()).digest()
    return int.from_bytes(digest[:8], "big") % containers


print("same session, same container:", container_for("s1", 4) == container_for("s1", 4))
moved = sum(container_for(f"s{n}", 4) != container_for(f"s{n}", 5) for n in range(1000))
print("sessions that moved when going from 4 to 5 containers: more than half:", moved > 500)
```

```bash
python hosting_lab.py
```

**You should see:**

```text
agents per host (16 GiB host, 2 GiB overhead, 1.5 GiB ceiling): 9
agents per host (32 GiB host, 4 GiB overhead, 1.5 GiB ceiling): 18
same session, same container: True
sessions that moved when going from 4 to 5 containers: more than half: True
```

**Why:** the hosting page gives `agents per host = (host RAM - overhead) / (per-session RAM ceiling)`, and says 1 GiB RAM, 5 GiB disk and 1 CPU per agent is a floor. You must measure peak memory on a representative session to get the real ceiling. The numbers 1.5 and 2 in this lab are invented, not measured. The docs say to pin each session to one container with consistent hashing on `sessionId`, because the transcript lives on that container's local disk. The modulo stand-in above does the pinning, but it moves most sessions when the container count changes. Consistent hashing exists to avoid that (team note, general knowledge, not from the docs). A moved session loses its local transcript unless you mirrored it with a `SessionStore`.

---

## Finish

1. Keep `agent_restricted.py`. Topics 6.2, 6.3 and 6.4 start from this agent.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the six "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] An agent that read and edited a file with no tool schema, no dispatcher and no loop written by you.
- [ ] A `ResultMessage` with `subtype` of `success`, and the turns and cost of a run.
- [ ] A `Bash` request that changes something (`touch`) denied under `dontAsk`, with the run carrying on and no `proof.txt` created.
- [ ] The difference between a tool that is denied (step 3) and a tool that is removed (step 4).
- [ ] A `Write(path)` deny rule that protected nothing, and an `Edit(path)` rule that worked.
- [ ] A run that ended with `error_max_turns`, followed by the error that `query()` raises.
- [ ] The same script behaving differently with and without `setting_sources=[]`.
- [ ] (added 2026-11, deepening) A `can_use_tool` callback that allows, denies and sees a `..` path escape, tested by calling it directly (step 10).
- [ ] (added 2026-11, deepening) A prediction of which calls reach the callback and which do not, checked against the model in step 11.
- [ ] (added 2026-11, deepening) An options object with `system_prompt`, `fallback_model`, `effort`, `thinking`, `add_dirs`, `sandbox` and `tools`, and the file form for a large prompt (step 12).
- [ ] (added 2026-11, deepening) A cut stream recognised by its missing `content_block_stop` (step 13).
- [ ] (added 2026-11, deepening) Wrong and right `except` order for `ProcessError` and `ResultError` (step 14).
- [ ] (added 2026-11, deepening, optional paid) `query()` forgetting and `ClaudeSDKClient` remembering, and an `error_during_execution` after `interrupt()` (step 15).

**Notes you should now have** (your runs are the evidence):

- Your installed SDK version.
- What `permission_denials` printed with no denial, with a mode denial (step 3) and with a removed tool (step 4).
- Whether `result` is `None` or missing on an error result.
- The exception class that `query()` raised in step 7, compared with the hierarchy in lesson 3.22.
- The value types of `tools`, `cwd` (`str | Path | None`) and `max_budget_usd` (`float | None`) from the Python reference, checked against the lesson, and (if you did the optional run) whether a `tools` list without `Bash` removed the tool.
- The real cost of one run of this task.
- (added 2026-11, deepening) Whether your SDK accepted every keyword in step 12, and whether `ClaudeSDKClient`'s interrupted response ended with `error_during_execution` (step 15, if you ran it).
