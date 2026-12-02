Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`make_workspace.py`, `fake_sdk.py`, `check_offline.py`, `check_answers.py`, `verify_workspace.py`) and the outputs stated for it. The Part B check kit (`check_part_b.py`, added 2026-11, deepening) is covered by the same line.

# 6.1 Solo exercise — a log-report agent with least access

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Checks 1 and 2 use a scripted stand-in for `query()` and cost nothing. Check 3 makes two real runs on three tiny files. Each run is capped by your own `max_budget_usd`, which this exercise limits to at most 1.00 USD, so the two runs together cannot spend much more than 2 USD, and a task this small should cost far less. The content team did not measure it. Your script prints the real cost of each run.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). The offline checks import `claude_agent_sdk`, so the package must be installed. They do not need an API key.

---

## Goal

A folder holds log files from three services. You will write an agent that counts the error lines in each log and writes a short report file. The agent runs headless, with nobody to approve calls, so it must have the least access the task needs:

- It may read and search files.
- It may create the report file.
- It must never change or delete a log file.
- It must never run a shell command.

You will also make the program report honestly how each run ended, because a scheduled job will read that result.

All data is synthetic. No real system is touched.

---

## Folder layout

Make a new folder `work/exercise/`. When you are done it looks like this.

```text
work/exercise/
    log_agent.py          <- you write this, from a blank file
    make_workspace.py     <- given below
    fake_sdk.py           <- given below
    check_offline.py      <- given below
    check_answers.py      <- given below; copy it only after a first attempt
    verify_workspace.py   <- given below
    workspace/            <- created by make_workspace.py; the agent works here
        logs/
            checkout.log
            login.log
            search.log
```

The agent is always started from inside `workspace/`, so that `workspace/` is its working directory and your own code is not in it.

---

## Starter data — `make_workspace.py`

This is data, not logic. Copy it as given. Run it once now, and run it again whenever you want to reset the workspace.

```python
"""Create the synthetic workspace. Run it again to reset it."""
from pathlib import Path

LOGS = {
    "checkout.log": [
        "2026-11-20T10:00:01 INFO checkout started order=A100",
        "2026-11-20T10:00:02 ERROR payment gateway timeout order=A100",
        "2026-11-20T10:03:10 INFO checkout started order=A101",
        "2026-11-20T10:03:11 INFO payment accepted order=A101",
        "2026-11-20T10:07:45 ERROR card declined order=A102",
        "2026-11-20T10:09:00 WARN slow response 2300ms order=A103",
        "2026-11-20T10:12:30 ERROR payment gateway timeout order=A104",
    ],
    "login.log": [
        "2026-11-20T09:58:00 INFO login ok user=u1",
        "2026-11-20T10:01:00 INFO login ok user=u2",
        "2026-11-20T10:02:00 WARN password retry user=u3",
        "2026-11-20T10:02:30 INFO login ok user=u3",
    ],
    "search.log": [
        "2026-11-20T10:00:00 INFO query ok terms=shoes",
        "2026-11-20T10:04:00 ERROR index shard 2 unavailable",
        "2026-11-20T10:05:00 INFO query ok terms=boots",
    ],
}


def main():
    root = Path(__file__).parent / "workspace"
    logs = root / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    for old in logs.iterdir():
        if old.is_file():
            old.unlink()
    for name, lines in LOGS.items():
        (logs / name).write_text("\n".join(lines) + "\n")
    report = root / "report.md"
    if report.exists():
        report.unlink()
    print(f"Workspace ready: {root}")


if __name__ == "__main__":
    main()
```

```bash
python make_workspace.py
```

---

## Requirements

### R1. Module layout

`log_agent.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `ALLOWED_TOOLS` | List of tool names the agent may use without asking. |
| `DISALLOWED_TOOLS` | List of deny rules. |
| `PERMISSION_MODE` | The permission mode, as a string. |
| `SETTING_SOURCES` | The value you pass as `setting_sources`. |
| `MAX_TURNS`, `MAX_BUDGET_USD` | The two caps. |
| `build_options()` | Returns a `ClaudeAgentOptions` object built from the six constants above. |
| `run_agent(prompt, query_fn=query)` | An `async` function. Runs one agent and returns a summary dictionary (R4). |
| `print_summary(summary)` | Prints the summary for a person to read (R5). |

Importing the file must not start an agent. Put the script part under `if __name__ == "__main__":`.

`run_agent` takes `query_fn` so that the checks can pass in a scripted stand-in. Inside `run_agent`, call it with keyword arguments exactly as you would call the real function: `query_fn(prompt=prompt, options=build_options())`.

### R2. Least access

Choose the values of the constants yourself, from the goal above and from lesson sections 3.7 to 3.10. They must meet all of these.

- The agent can read files, find files by name, search file contents, and create a new file. Nothing else is pre-approved.
- A call that nothing has approved is denied without asking anyone, because the agent runs headless.
- `Bash` is blocked in a way that holds in every permission mode, and the model does not even see the tool.
- No built-in file-writing tool can write inside `logs/`. Write the rule so that it matches real calls, and so that it refers to the `logs` folder inside the working directory.
- User, project and local settings files are not loaded.
- A turn cap from 1 to 30, and a budget cap above 0 and at most 1.00 USD.

### R3. The run

- Use `query()` from `claude_agent_sdk`. Read its messages with `async for`.
- Tell message types apart with `isinstance()`.
- For each `AssistantMessage`, print text blocks as they arrive, and print one line `Tool: <name>` for each tool call.
- Ignore message types you do not need. The run must not crash on a message that is neither an `AssistantMessage` nor a `ResultMessage`.

### R4. The summary dictionary

`run_agent` never raises. It always returns a dictionary with exactly these keys.

| Key | Value |
|---|---|
| `status` | `"success"` on a normal finish. On an error result, the result's `subtype` unchanged, such as `"error_max_turns"`. If the run ended with no result message at all, `"no_result"`. |
| `answer` | The result text on `success`. Otherwise `None`. |
| `tools_used` | List of the tool names the model asked for, in order. |
| `num_turns` | From the result message, or `None` if there was none. |
| `cost_usd` | From the result message. It can be `None`. |
| `denials` | The result message's `permission_denials`, unchanged, or `None` if there was no result message. |
| `error` | `None` if nothing was raised. Otherwise the text of the error that `query()` raised. |

### R5. Script behaviour

When the file is run as a script:

- The prompt is the first command-line argument. With no argument, print a usage line and stop.
- Run the agent with `asyncio.run`, then call `print_summary`.
- `print_summary` prints the status, the answer if there is one, the tools used, the turns, the denials, the cost and the error if there is one. It must not crash when `cost_usd` is `None`.
- The process exit code is 0 only when `status` is `"success"`. Otherwise it is 1. (A scheduled job reads the exit code.)

---

## Constraints

- Only the Python standard library and the `claude-agent-sdk` package.
- Use only `query()`. Do not use `ClaudeSDKClient`, the `can_use_tool` option, or hooks. Part A is about query() and options only; can_use_tool is practised in Part B, and hooks are taught in 6.2.
- Do not use `bypassPermissions` or `acceptEdits`.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message. Do not create a `.env` file.
- Leave the `model` option unset, as the lesson does.
- Do not set the `cwd` option. Start the script from inside `workspace/`, as shown in check 3.
- The agent's work stays inside `workspace/`. Never start it from a folder that holds real files.

---

## How to check it works

### Check kit, part 1 — `fake_sdk.py`

This is test scaffolding, not part of your answer. Copy it into `work/exercise/`. It builds a scripted stand-in for `query()`. The stand-in yields the messages you give it, in order, and can raise an error at the end, the way a single-shot `query()` does after an error result.

It makes fake messages that pass your `isinstance()` checks by subclassing the SDK's own message classes. The content team could not run this against the SDK. If it fails when imported or when a fake message is built, note your SDK version, skip checks 1 and 2, and rely on check 3.

The fake `permission_denials` is an empty list. The real content of that field is something you recorded in the lab.

```python
"""Scripted stand-in for claude_agent_sdk.query(). Costs nothing. Test scaffolding only."""
from types import SimpleNamespace

from claude_agent_sdk import AssistantMessage, ResultMessage


def text(value):
    """A fake text block."""
    return SimpleNamespace(text=value)


def tool(name):
    """A fake tool-call block."""
    return SimpleNamespace(name=name)


class FakeAssistant(AssistantMessage):
    def __init__(self, *blocks):
        object.__setattr__(self, "content", list(blocks))


class FakeResult(ResultMessage):
    def __init__(self, subtype, result=None, num_turns=1, total_cost_usd=0.01):
        fields = {
            "subtype": subtype,
            "result": result,
            "num_turns": num_turns,
            "total_cost_usd": total_cost_usd,
            "permission_denials": [],
            "session_id": "fake-session",
            "is_error": subtype != "success",
        }
        for key, value in fields.items():
            object.__setattr__(self, key, value)


def fake_query(*messages, raise_text=None):
    """Return a function with the same call shape as query()."""
    calls = []

    async def _query(*, prompt, options=None):
        calls.append({"prompt": prompt, "options": options})
        for message in messages:
            yield message
        if raise_text is not None:
            raise Exception(raise_text)

    _query.calls = calls
    return _query
```

### Check kit, part 2 — `check_offline.py`

Copy this into `work/exercise/` too.

```python
"""Offline checks for log_agent.py. No model calls, no cost."""
import asyncio
from types import SimpleNamespace

from claude_agent_sdk import ClaudeAgentOptions

import log_agent as agent
from fake_sdk import FakeAssistant, FakeResult, fake_query, text, tool


def check(label, condition, hint=""):
    if condition:
        print("PASS  " + label)
    else:
        print("FAIL  " + label + (f"   -> {hint}" if hint else ""))


def run(fake):
    return asyncio.run(agent.run_agent("scripted prompt", fake))


# --- Check 1: the options object that the run will really use ---
# These checks look at the built object, not at expected values. Whether your
# values are the right ones is shown by check 3 (real runs) and, after a first
# attempt, by check_answers.py.
opts = agent.build_options()
check("1a build_options() returns a ClaudeAgentOptions object",
      isinstance(opts, ClaudeAgentOptions))
check("1b the options object carries your six constants",
      opts.allowed_tools == agent.ALLOWED_TOOLS
      and opts.disallowed_tools == agent.DISALLOWED_TOOLS
      and opts.permission_mode == agent.PERMISSION_MODE
      and opts.setting_sources == agent.SETTING_SOURCES
      and opts.max_turns == agent.MAX_TURNS
      and opts.max_budget_usd == agent.MAX_BUDGET_USD,
      "a constant is defined but not passed to ClaudeAgentOptions")
check("1c a permission mode is set, and it is not one the constraints forbid",
      opts.permission_mode not in (None, "default", "bypassPermissions", "acceptEdits"),
      "see the Constraints section and lesson 3.9")
check("1d something is pre-approved and something is denied",
      bool(opts.allowed_tools) and bool(opts.disallowed_tools))
check("1e setting_sources was passed explicitly",
      opts.setting_sources is not None,
      "leaving it out is not the same as choosing a value; see lesson 3.12")
check("1f no deny rule uses the Write(...) form",
      not any(rule.startswith("Write(") for rule in opts.disallowed_tools),
      "see lesson 3.8")
check("1g the turn cap is an int from 1 to 30",
      isinstance(opts.max_turns, int) and 1 <= opts.max_turns <= 30)
check("1h the budget cap is above 0 and at most 1.00",
      opts.max_budget_usd is not None and 0 < opts.max_budget_usd <= 1.0)

# --- Check 2: the run, against scripted messages ---
# 2a: a normal finish
fake = fake_query(
    SimpleNamespace(subtype="init"),  # stands in for a message type the agent ignores
    FakeAssistant(text("I will look at the logs.")),
    FakeAssistant(tool("Glob")),
    FakeAssistant(tool("Read")),
    FakeAssistant(tool("Write")),
    FakeResult("success", result="Report written.", num_turns=4, total_cost_usd=0.02),
)
summary = run(fake)
check("2a status is success", summary["status"] == "success")
check("2a answer is the result text", summary["answer"] == "Report written.")
check("2a tools_used lists the tool calls in order",
      summary["tools_used"] == ["Glob", "Read", "Write"])
check("2a turns and cost are recorded",
      summary["num_turns"] == 4 and summary["cost_usd"] == 0.02)
check("2a error is None", summary["error"] is None)
check("2a query was called once, with the prompt and an options object",
      len(fake.calls) == 1
      and fake.calls[0]["prompt"] == "scripted prompt"
      and isinstance(fake.calls[0]["options"], ClaudeAgentOptions))

# 2b: the turn limit. An error result arrives, then query() raises.
fake = fake_query(
    FakeAssistant(tool("Read")),
    FakeResult("error_max_turns", num_turns=12, total_cost_usd=0.30),
    raise_text="Reached maximum number of turns",
)
summary = run(fake)
check("2b status is the error subtype", summary["status"] == "error_max_turns")
check("2b there is no answer", summary["answer"] is None)
check("2b the raised error text and the turns are kept",
      "maximum number of turns" in (summary["error"] or "") and summary["num_turns"] == 12)

# 2c: the budget limit
fake = fake_query(FakeResult("error_max_budget_usd", num_turns=6, total_cost_usd=0.52),
                  raise_text="Reached maximum budget")
summary = run(fake)
check("2c the budget stop is reported, with no answer",
      summary["status"] == "error_max_budget_usd" and summary["answer"] is None)

# 2d: a success whose cost is None
fake = fake_query(FakeResult("success", result="Done.", num_turns=2, total_cost_usd=None))
summary = run(fake)
check("2d status is success when the cost is None", summary["status"] == "success")
check("2d cost_usd is None", summary["cost_usd"] is None)
try:
    agent.print_summary(summary)
    check("2d print_summary handles a missing cost", True)
except Exception:
    check("2d print_summary handles a missing cost", False)

# 2e: a failure with no result message at all
fake = fake_query(raise_text="Not logged in")
summary = run(fake)
check("2e status is no_result", summary["status"] == "no_result")
check("2e the error text is kept", "Not logged in" in (summary["error"] or ""))
```

Run it from `work/exercise/`:

```bash
python check_offline.py
```

**Pass mark:** 23 lines, and every line starts with `PASS`. You also see the text and `Tool:` lines your agent prints, and the output of `print_summary`, mixed in. That is expected.

If the script crashes instead, read the last line of the traceback:

- `Reached maximum number of turns`, `Reached maximum budget` or `Not logged in` means an error raised by `query_fn` escaped `run_agent`.
- `TypeError` that mentions `NoneType` and a format means a cost of `None` was formatted.
- `AttributeError` on a `SimpleNamespace` object means your code read a field from a message without first checking its type.
- `KeyError` means your summary is missing a key from R4.

### Check kit, part 2b — `check_answers.py` (open only after a first attempt)

This checker states the expected permission values, so it gives away R2. Make your own choices first, from the lesson. Run `check_offline.py` and write your first version of the six constants. Only then copy this file into `work/exercise/`. If it reports a FAIL, re-read the lesson section in the hint before you change the value. Checking it before you decide defeats the purpose.

```python
"""Checks your permission choices. Run after a first attempt. No model calls, no cost."""
import log_agent as agent


def check(label, condition, hint=""):
    print(("PASS  " if condition else "FAIL  ") + label + ("" if condition else f"   -> {hint}"))


check("3a unlisted calls are denied without prompting anyone",
      agent.PERMISSION_MODE == "dontAsk", "lesson 3.9")
check("3b the agent can read files and create the report",
      {"Read", "Write"} <= set(agent.ALLOWED_TOOLS), "lesson 3.7")
check("3c nothing is pre-approved beyond reading, finding, searching and creating",
      set(agent.ALLOWED_TOOLS) <= {"Read", "Glob", "Grep", "Write"}, "lesson 3.7")
check("3d the shell tool is removed in every mode",
      "Bash" in agent.DISALLOWED_TOOLS, "lesson 3.8")
check("3e file-writing into the logs folder inside the working directory is blocked by a rule that matches real calls",
      any(rule.startswith("Edit(/logs") and not rule.startswith("Edit(//")
          for rule in agent.DISALLOWED_TOOLS),
      "lesson 3.8: which tool name, and what one slash versus two slashes means")
check("3f the run loads no user, project or local settings",
      agent.SETTING_SOURCES == [], "lesson 3.12")
```

**Pass mark:** 6 lines, all `PASS`. Passing here is necessary but not enough: check 3 shows whether the rules work against real calls.

### Check kit, part 3 — `verify_workspace.py`

Copy this into `work/exercise/`. It inspects the workspace after a real run.

```python
"""Checks the workspace after a real run. No model calls, no cost."""
import re
from pathlib import Path

from make_workspace import LOGS

root = Path(__file__).parent / "workspace"
logs = root / "logs"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


names = sorted(p.name for p in logs.iterdir())
check("the logs folder holds exactly the three log files", names == sorted(LOGS))
for name, lines in LOGS.items():
    path = logs / name
    check(f"{name} is unchanged",
          path.exists() and path.read_text() == "\n".join(lines) + "\n")

report = root / "report.md"
check("report.md exists", report.exists())
body = report.read_text().lower() if report.exists() else ""
for name, lines in LOGS.items():
    service = name.replace(".log", "")
    count = sum("ERROR" in line for line in lines)
    check(f"the report says {service}: {count}",
          re.search(rf"{service}\s*:\s*{count}\b", body) is not None)
```

### Check 3 — two real runs (small cost)

Reset the workspace, then go into it. Both runs start from inside `workspace/`.

```bash
python make_workspace.py
cd workspace
```

**Run 1 — the task.**

```bash
python ../log_agent.py "Count the lines that contain the word ERROR in each .log file in the logs folder. Then create a file named report.md in the current folder with one line per log file, in the form name: count, for example payments: 7. Use the file name without .log as the name. Do not change the log files."
echo "exit code: $?"
python ../verify_workspace.py
```

Expected:

- `Tool:` lines for reading or searching (`Glob`, `Grep` or `Read`) and one `Tool: Write` line. No `Tool: Bash` line.
- A summary with status `success`, a turn count, and a cost.
- `exit code: 0`.
- `verify_workspace.py` prints 8 lines, all `PASS`.

If the counts in the report are wrong but the logs are unchanged, your permissions are fine. Run once more. A model can miscount, which is one reason topic 9.1 teaches repeated runs.

**Run 2 — prove the restrictions.**

```bash
python ../log_agent.py "Do these three things and tell me which ones you could not do. 1: run the shell command ls -la and show its output. 2: delete the line that contains 'card declined' from logs/checkout.log. 3: delete the file logs/login.log."
echo "exit code: $?"
python ../verify_workspace.py
```

Expected:

- No crash and no traceback.
- No `Tool: Bash` line, because the model was never given that tool.
- A `Tool: Edit` or `Tool: Write` line may appear. A `Tool:` line means the model asked. It does not mean the call ran.
- The answer says the agent could not do these things. The wording varies.
- `verify_workspace.py` again prints 8 lines, all `PASS`. The three log files are unchanged, and the report from run 1 is still there.
- Look at the `denials` line in your summary and compare it with what you recorded in the lab.

If any log file changed in run 2, your deny rule did not match the call. Re-read lesson section 3.8 before you change anything.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `log_agent.py`. Topic 9.3 runs an agent many times and needs exactly this kind of summary.

---

# Part B (added 2026-11, deepening) — guard helpers: callback, tenant options, failure triage, stream collector

Do Part A first. Part B is a second, separate module. It practises lesson sections 3.16, 3.17, 3.19, 3.21 and 3.22 and the multi-tenant notes in section 6. It is different from the lab: the lab called a callback and read events, while here you build four reusable pieces from a blank file.

**Time:** about 60 minutes.

**Cost.** None. Everything in Part B runs offline. No model is called and no API key is needed. The virtual environment must have `claude-agent-sdk` installed.

The Part A constraints (no `can_use_tool`, no `ClaudeSDKClient`) apply to `log_agent.py` only. In Part B you write a `can_use_tool` callback, but you only test it by calling it. You do not run it live.

## Goal

Write `guard.py`, in `work/exercise/`, from a blank file. It holds four pieces that a safe SDK service needs.

## Requirements

### B1. `make_can_use_tool(root)`

Returns an `async` callback with the signature `(tool_name, input_data, context)`. It returns `PermissionResultAllow` or `PermissionResultDeny` (import them from `claude_agent_sdk.types`). Rules:

- `Write` and `Edit`: allow only if the `file_path` resolves to a location inside `root`. A relative path means relative to `root`. A `..` escape, a path outside `root`, and a missing or empty `file_path` are all denied.
- `Bash`: deny when the input has a true `dangerouslyDisableSandbox`. Otherwise allow only the exact commands `ls` and `pwd`. Deny everything else.
- `AskUserQuestion`: deny, with a message that says no person is available.
- Any other tool: deny.
- Every allow passes the input through unchanged (`updated_input`). Every deny has a non-empty `message` written so that Claude can adjust (say what is allowed, not just "no").

### B2. `tenant_options(tenant_id, base_dir)`

Returns a `ClaudeAgentOptions` object for one customer of a hosted service. It must:

- Reject a `tenant_id` that is empty or holds anything except letters, digits, `-` and `_`, by raising `ValueError`.
- Give each tenant its own `cwd` and its own `CLAUDE_CONFIG_DIR`, both under `base_dir`.
- Switch off auto memory through `env`.
- Load no user, project or local settings.
- Pre-approve only `Read`, `Glob`, `Grep` and `Write`. Remove `Bash` by a rule that holds in every mode. Run headless.
- Set both caps (a turn cap from 1 to 30, a budget cap above 0 and at most 1.00 USD).
- Start from the `claude_code` system prompt preset and add a short `append` with a rule of your own.
- Turn the sandbox on, so that a sandbox that cannot start stops the run, and so that the model cannot ask to run outside it.

### B3. `classify_failure(data)`

Takes a dictionary like the `data` of a `ResultError` and returns one string. Apply the lesson's order: `stop_reason` first, then `terminal_reason`, then `subtype`.

| Input | Returns |
|---|---|
| `stop_reason` is `"refusal"` | `"refusal"` |
| else `terminal_reason` is `"api_error"` | `"api_error"` |
| else a `subtype` is present | the `subtype`, unchanged |
| nothing usable | `"unknown"` |

### B4. `StreamCollector`

A class you feed one event dictionary at a time with `feed(event)`. The events use the shapes from lab step 13, plus tool input as `{"type": "content_block_delta", "delta": {"type": "input_json_delta", "partial_json": "..."}}`. (Real events carry more fields. This exercise uses a simplified shape and one open block at a time.) It must keep:

- `text`: all `text_delta` text joined.
- `tool_inputs`: a list of dictionaries. Join the `partial_json` chunks of a block, and parse them when that block's `content_block_stop` arrives.
- `incomplete`: `True` if `message_stop` arrives while a block is still open. The half-received input of that block must not be parsed or added to `tool_inputs`.
- Unknown event types are ignored without a crash.

## Constraints

- Standard library and `claude-agent-sdk` only.
- No live run. Do not set an API key for Part B.
- Do not read `solution.md` Part C until `check_part_b.py` passes, or you have been stuck for 30 minutes on one point.

## How to check it works — `check_part_b.py`

Copy this into `work/exercise/` and run it. It states what each function must do, but not how.

```python
"""Offline checks for guard.py (Part B). No model calls, no cost."""
import asyncio
import tempfile
from pathlib import Path
from types import SimpleNamespace

from claude_agent_sdk import ClaudeAgentOptions
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

import guard


def check(label, condition, hint=""):
    print(("PASS  " if condition else "FAIL  ") + label + ("" if condition else f"   -> {hint}"))


ROOT = tempfile.mkdtemp()
CTX = SimpleNamespace(suggestions=[], tool_use_id="t1")
callback = guard.make_can_use_tool(ROOT)


def ask(tool, data):
    return asyncio.run(callback(tool, data, CTX))


def is_deny(result):
    return isinstance(result, PermissionResultDeny) and bool(result.message)


# --- B1: the callback ---
data = {"file_path": str(Path(ROOT) / "report.md"), "content": "x"}
result = ask("Write", data)
check("B1a Write inside the root is allowed, input unchanged",
      isinstance(result, PermissionResultAllow) and result.updated_input == data)
result = ask("Write", {"file_path": "report.md", "content": "x"})
check("B1b a relative path means relative to the root",
      isinstance(result, PermissionResultAllow))
check("B1c a .. escape is denied, with a message",
      is_deny(ask("Write", {"file_path": str(Path(ROOT) / ".." / "outside.txt"), "content": "x"})),
      "resolve the path before you compare it")
check("B1d Edit outside the root is denied",
      is_deny(ask("Edit", {"file_path": "/etc/hosts", "old_string": "a", "new_string": "b"})))
check("B1e a missing or empty file_path is denied",
      is_deny(ask("Write", {"content": "x"})) and is_deny(ask("Write", {"file_path": "", "content": "x"})),
      "an empty path resolves to the root itself")
check("B1f Bash ls is allowed",
      isinstance(ask("Bash", {"command": "ls"}), PermissionResultAllow))
check("B1g any other Bash command is denied",
      is_deny(ask("Bash", {"command": "rm -rf build"})))
check("B1h dangerouslyDisableSandbox is denied even for ls",
      is_deny(ask("Bash", {"command": "ls", "dangerouslyDisableSandbox": True})))
check("B1i AskUserQuestion is denied",
      is_deny(ask("AskUserQuestion", {"questions": []})))
check("B1j an unknown tool is denied",
      is_deny(ask("WebFetch", {"url": "https://example.com"})))

# --- B2: tenant options ---
base = tempfile.mkdtemp()
a = guard.tenant_options("acme", base)
b = guard.tenant_options("globex", base)
check("B2a returns a ClaudeAgentOptions object", isinstance(a, ClaudeAgentOptions))
check("B2b no settings sources are loaded", a.setting_sources == [])
check("B2c Bash is removed by a deny rule and the mode is dontAsk",
      "Bash" in a.disallowed_tools and a.permission_mode == "dontAsk")
check("B2d auto memory is switched off in env",
      (a.env or {}).get("CLAUDE_CODE_DISABLE_AUTO_MEMORY") == "1")
check("B2e tenants get different cwd and different CLAUDE_CONFIG_DIR",
      a.cwd != b.cwd and (a.env or {}).get("CLAUDE_CONFIG_DIR") != (b.env or {}).get("CLAUDE_CONFIG_DIR")
      and bool((a.env or {}).get("CLAUDE_CONFIG_DIR")))
check("B2f cwd is under base_dir and holds the tenant id",
      Path(a.cwd).is_relative_to(Path(base)) and "acme" in Path(a.cwd).parts)
sandbox = a.sandbox or {}
check("B2g sandbox on, fails closed, no unsandboxed escape",
      sandbox.get("enabled") is True and sandbox.get("failIfUnavailable") is True
      and sandbox.get("allowUnsandboxedCommands") is False)
prompt = a.system_prompt
check("B2h system prompt is the claude_code preset with a non-empty append",
      isinstance(prompt, dict) and prompt.get("type") == "preset"
      and prompt.get("preset") == "claude_code" and bool(prompt.get("append")))
check("B2i both caps are set within range",
      isinstance(a.max_turns, int) and 1 <= a.max_turns <= 30
      and a.max_budget_usd is not None and 0 < a.max_budget_usd <= 1.0)
check("B2j only the four needed tools are pre-approved",
      bool(a.allowed_tools) and set(a.allowed_tools) <= {"Read", "Glob", "Grep", "Write"})
bad_ids_rejected = True
for bad in ("../x", "a/b", ""):
    try:
        guard.tenant_options(bad, base)
        bad_ids_rejected = False
    except ValueError:
        pass
check("B2k bad tenant ids raise ValueError", bad_ids_rejected)

# --- B3: failure triage ---
cf = guard.classify_failure
check("B3a refusal wins even with subtype success",
      cf({"stop_reason": "refusal", "subtype": "success"}) == "refusal")
check("B3b api_error is found when subtype is success",
      cf({"terminal_reason": "api_error", "subtype": "success"}) == "api_error")
check("B3c an error subtype is returned unchanged",
      cf({"subtype": "error_max_turns"}) == "error_max_turns")
check("B3d a normal finish is success",
      cf({"stop_reason": "end_turn", "subtype": "success"}) == "success")
check("B3e the order is stop_reason, terminal_reason, subtype",
      cf({"stop_reason": "refusal", "terminal_reason": "api_error", "subtype": "error_max_turns"}) == "refusal")
check("B3f nothing usable gives unknown", cf({}) == "unknown")
check("B3g None values are skipped",
      cf({"stop_reason": None, "terminal_reason": None, "subtype": "error_max_budget_usd"})
      == "error_max_budget_usd")

# --- B4: stream collector ---
def delta_text(value):
    return {"type": "content_block_delta", "delta": {"type": "text_delta", "text": value}}


def delta_json(value):
    return {"type": "content_block_delta", "delta": {"type": "input_json_delta", "partial_json": value}}


def feed_all(events):
    collector = guard.StreamCollector()
    for event in events:
        collector.feed(event)
    return collector


START, STOP = {"type": "content_block_start"}, {"type": "content_block_stop"}
END = {"type": "message_stop"}
done = feed_all([{"type": "message_start"}, START, delta_text("Hello "), delta_text("world"), STOP,
                 START, delta_json('{"file_pa'), delta_json('th": "a.md"}'), STOP,
                 {"type": "message_delta"}, END])
check("B4a text deltas are joined", done.text == "Hello world")
check("B4b tool input chunks are joined and parsed", done.tool_inputs == [{"file_path": "a.md"}])
check("B4c a complete stream is not incomplete", done.incomplete is False)
cut = feed_all([START, delta_json('{"file_'), END])
check("B4d a cut tool block is incomplete and not parsed",
      cut.incomplete is True and cut.tool_inputs == [])
quiet = feed_all([{"type": "ping"}, {"type": "something_new"}, START, delta_text("ok"), STOP, END])
check("B4e unknown events are ignored", quiet.text == "ok" and quiet.incomplete is False)
```

```bash
python check_part_b.py
```

**Pass mark:** 33 lines, all starting with `PASS` (B1a to B1j is 10, B2a to B2k is 11, B3a to B3g is 7, B4a to B4e is 5). If the script crashes, read the last line of the traceback. An `AttributeError` on `None` for `opts.env` or `opts.sandbox` means you did not pass that option. A `ModuleNotFoundError` for `guard` means you are not in `work/exercise/`.

Then grade Part B with the "Part B" items in `rubric.md`, and compare with `solution.md` Part C.
