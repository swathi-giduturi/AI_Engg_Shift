Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.1 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the log-report agent

### A.1 Reference `log_agent.py`

```python
"""Log-report agent with least access. Learning prototype, not production."""
import asyncio
import sys

from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage

ALLOWED_TOOLS = ["Read", "Glob", "Grep", "Write"]  # pre-approved: read, find, search, create
DISALLOWED_TOOLS = [
    "Bash",            # bare name: the tool definition is removed
    "Edit(/logs/**)",  # no file-writing tool may write inside <working directory>/logs
]
PERMISSION_MODE = "dontAsk"  # headless: anything that would prompt is denied
SETTING_SOURCES = []         # do not load user, project or local settings
MAX_TURNS = 15               # our choice of cap
MAX_BUDGET_USD = 0.50        # our choice of cap


def build_options():
    return ClaudeAgentOptions(
        allowed_tools=ALLOWED_TOOLS,
        disallowed_tools=DISALLOWED_TOOLS,
        permission_mode=PERMISSION_MODE,
        setting_sources=SETTING_SOURCES,
        max_turns=MAX_TURNS,
        max_budget_usd=MAX_BUDGET_USD,
    )


async def run_agent(prompt, query_fn=query):
    summary = {
        "status": "no_result",
        "answer": None,
        "tools_used": [],
        "num_turns": None,
        "cost_usd": None,
        "denials": None,
        "error": None,
    }
    try:
        async for message in query_fn(prompt=prompt, options=build_options()):
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if hasattr(block, "text"):
                        print(block.text)
                    elif hasattr(block, "name"):
                        print(f"Tool: {block.name}")
                        summary["tools_used"].append(block.name)
            elif isinstance(message, ResultMessage):
                summary["status"] = message.subtype
                if message.subtype == "success":
                    summary["answer"] = message.result
                summary["num_turns"] = message.num_turns
                summary["cost_usd"] = message.total_cost_usd
                summary["denials"] = message.permission_denials
    except Exception as error:
        # query() raises after yielding an error result, and also on failures
        # that yield no result message at all
        summary["error"] = str(error)
    return summary


def print_summary(summary):
    print(f"Status: {summary['status']}")
    if summary["answer"] is not None:
        print(f"Answer: {summary['answer']}")
    print(f"Tools asked for: {summary['tools_used']}")
    print(f"Turns: {summary['num_turns']}")
    print(f"Denials: {summary['denials']}")
    if summary["cost_usd"] is not None:
        print(f"Cost: ${summary['cost_usd']:.4f}")
    else:
        print("Cost: not reported")
    if summary["error"] is not None:
        print(f"Error: {summary['error']}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python log_agent.py "your task"')
    result = asyncio.run(run_agent(sys.argv[1]))
    print_summary(result)
    sys.exit(0 if result["status"] == "success" else 1)
```

### A.2 Expected output of the checks

- `check_offline.py`: 23 lines that start with `PASS`. They are 1a to 1h (8), 2a six times, 2b three times, 2c once, 2d three times and 2e twice. Text lines, `Tool:` lines and one `print_summary` block are mixed in between.
- `check_answers.py`: 6 lines that start with `PASS` (3a to 3f).
- `verify_workspace.py` after run 1 and again after run 2: 8 lines that start with `PASS`. The report holds `checkout: 3`, `login: 0` and `search: 1`.
- Run 1 exits with code 0. Run 2 most likely also exits with code 0, because the model finished normally by reporting what it could not do. A denied call is not an error result.

### A.3 The reasoning for each decision

**`ALLOWED_TOOLS` holds four tools, one per need.** The task needs to find files (`Glob`), search contents (`Grep`), read (`Read`) and create one new file (`Write`). `Edit` is left out, because the agent changes no existing file. This follows the docs' locked-down pattern of `Read`, `Glob`, `Grep`, with one tool added for the one extra thing the task must do. The lesson's Part 2 did the same with `Edit`.

**`PERMISSION_MODE` is `dontAsk`.** `allowed_tools` only pre-approves. On its own it restricts nothing: an unlisted tool still exists, and a call to it falls through to the permission mode. `dontAsk` denies every call that would have prompted, with no callback, and the permissions page gives it for when "you run a headless agent and want a hard deny for each call that would otherwise prompt", and the agent-loop page's permission-mode table lists it for headless agents with nobody to approve calls. `default` with no callback would also deny, but `dontAsk` states the intent (mistake 10).

**`Bash` is in `DISALLOWED_TOOLS` as a bare name.** Under `dontAsk` a `Bash` call is already denied. The requirement was stronger: blocked in every mode, and not visible to the model. A deny rule is checked second in the evaluation order, before the mode, and wins even in `bypassPermissions`. A bare name also removes the tool definition from the request. If someone later changes the mode, this block still holds. That is why the lesson says to put must-never actions in `disallowed_tools` and to treat `allowed_tools` as convenience.

**The logs rule is `Edit(/logs/**)`, not `Write(/logs/**)`.** `Edit(path)` governs all built-in file-writing tools, including `Write` and `NotebookEdit`. A rule written as `Write(path)` matches no call (mistake 7). This matters here more than usual, because `Write` is pre-approved for every path. Without the deny rule, the agent could overwrite a log file with `Write` and nothing would stop it.

**The rule starts with one slash.** `/path` is a path inside the working directory. `//path` is an absolute path (mistake 8). The agent is started from inside `workspace/`, so `/logs/**` means `workspace/logs/`. The `**` form follows the docs' own example, `Edit(//secrets/**)`. The content team did not run this rule. Run 2 of check 3 is the proof that it matches on your SDK version.

**No bare `Edit` in the deny list.** The lesson does not say what a bare `Edit` deny does to `Write`, and the task needs `Write`. `Edit` is not pre-approved, so `dontAsk` already denies it.

**`SETTING_SOURCES` is `[]`.** Leaving the option out loads user, project and local settings: CLAUDE.md, `.claude/settings.json`, skills and hooks. Then the agent's behaviour, and possibly its permissions, would depend on the machine it runs on (mistake 12). With `[]` those user, project and local settings files are not loaded. This does not make the run depend only on this file: managed policy settings, `~/.claude.json`, auto memory and claude.ai connectors are still read, and this answer does not switch them off.

**Both caps are set.** `max_turns` and `max_budget_usd` default to no limit (mistake 5). The values 15 and 0.50 are the lesson's choices, not from the docs. The budget is approximate: spend can pass it by the cost of the one response that reaches it.

**The constants are separate from `build_options()`.** The settings can be read, checked and reviewed without building an agent. `check_offline.py` does exactly that. The function builds a fresh options object for each run.

**`run_agent` takes `query_fn`.** The result handling can then be tested with a scripted stand-in at no cost. This is the same idea as passing the client into `run_agent` in topic 2.2.

**The summary starts as `"no_result"`.** A connection or process failure yields no result message at all, and only the `except` branch runs. Starting from `"no_result"` means that case is reported correctly with no extra code (check 2e). Starting from `"success"` would turn every such failure into a false success.

**`subtype` is checked before `result` is read.** Only `success` has `result` (mistake 3). On any other subtype, `answer` stays `None`. The status is the subtype itself, unchanged, so a caller can tell `error_max_turns` from `error_max_budget_usd` without parsing text.

**`num_turns`, `total_cost_usd` and `permission_denials` are read for every subtype.** Every result subtype carries turns and cost. A run that hit a limit still cost money, and that is the run whose cost you most want to see.

**`try` / `except` wraps the whole `async for`.** A single-shot `query()` yields the error result and then raises (mistake 4). By the time the `except` runs, the result branch has already filled in the status. The `except` adds the error text and nothing else. It does not overwrite the status.

**`print_summary` tests the cost for `None`.** In Python `total_cost_usd` can be `None`, and formatting `None` with `:.4f` raises `TypeError` (mistake 6).

**Message types are told apart with `isinstance()`, and other types are skipped.** A `SystemMessage` arrives first on every real run. The `if` / `elif` chain has no `else`, so anything that is not an `AssistantMessage` or a `ResultMessage` is ignored (check 2a includes one such message).

**`tools_used` records what the model asked for.** The script sees a tool call when the `AssistantMessage` arrives, which is before the permission check. So the list can contain a tool whose call was then denied. The summary key is printed as "Tools asked for" to make that plain.

**The exit code comes from `status` alone.** A scheduled job should not read prose to decide whether a run worked.

### A.4 Known limits of this answer

Do not fix these now. Each one is either outside this topic or needs something the lesson did not teach.

- `Write` is pre-approved for every path except `logs/`. The agent could create or overwrite other files, inside or outside the workspace. A production agent would deny more paths, in the style of `Edit(//secrets/**)`.
- `Read` is pre-approved for every path, so the agent could read `../log_agent.py` or files elsewhere on the machine.
- Permissions are not a sandbox. They decide which tool calls run. Limiting what the process itself can reach is topic 10.5.
- The script depends on being started from inside `workspace/`. Setting cwd in code (lesson 3.14) would remove the need to start from inside workspace/; the exercise forbids it so that check 3 tests the working-directory rule.
- Other built-in tools, such as `WebFetch`, still exist. They are denied by the mode, not removed. The `tools` option is the way to remove them. You looked up its value in the lab.
- One `except Exception` catches everything and does not tell failure kinds apart.
- The agent's counts are not checked by the program. `verify_workspace.py` checks them only because the data is synthetic and known.

---

## Part B — Debug task: the docs link-check agent

### B.1 The three faults in `buggy_agent.py` (the fourth, in `buggy_guard.py`, is in B.7)

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | A short `allowed_tools` list combined with `bypassPermissions`, expected to act as a limit | `permission_mode="bypassPermissions"` in `OPTIONS` | 2 (and 1: treating `allowed_tools` as the full list of tools) |
| 2 | `result` is read, and the run is marked `ok`, without checking `subtype` | `summary["ok"] = True` and `summary["answer"] = message.result` | 3 |
| 3 | The cost is formatted when it can be `None` | `print(f"Cost: ${message.total_cost_usd:.4f}")` | 6 |

### B.2 Why each symptom appears

**Symptom 1 — `Tool: Bash` and two deleted files.** `allowed_tools` only pre-approves. It removes nothing, so `Bash`, `Write` and `Edit` still exist. `bypassPermissions` then runs every call without prompts. The docs give this exact combination as a warning: with `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`, `Bash`, `Write` and `Edit` are still approved. The original prompt said "Do not change any file", so the agent behaved. That sentence was the only thing protecting the folder, and a prompt is not a permission. When the prompt changed, nothing stood in the way.

The `Bash` call, step by step through the evaluation order:

1. Hooks: there are none.
2. Deny rules: there are none, so nothing matches.
3. Ask rules: there are none.
4. Permission mode: `bypassPermissions` approves the call here. It runs without a prompt.
5. Allow rules: not what decided it. `Bash` is not in the list, and it did not need to be.
6. `canUseTool`: never reached.

The comment on the mode line shows how the author got here. "Nobody is there to answer prompts" is a correct description of a headless agent. The mode for that is `dontAsk`, which denies what would have prompted. `bypassPermissions` approves it.

**Symptom 2 — `ok` is `True` and the answer is `None`.** The `ResultMessage` branch treats every result as a success. On the night in question the run hit `max_turns`, so the result had `subtype` of `error_max_turns`. Only `success` has `result`, so the stored answer was `None`. The code set `ok` to true anyway. After that, `query()` raised, and the `except` printed the `Session ended with an error` line, but by then the summary was already wrong.

**Symptom 3 — the `NoneType` error after a correct answer.** In Python `total_cost_usd` can be `None`. On that machine it is. Formatting `None` with `:.4f` raises `TypeError`. The `try` / `except` around the loop catches it and prints `Session ended with an error`, which makes a successful run look like a failed session. The answer and the turn count print first because they come before the cost line. The lesson does not say when the cost is `None`, so the fix must not depend on the reason.

### B.3 The fixed code

Only `OPTIONS` and the `ResultMessage` branch change.

```python
OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob", "Grep"],  # pre-approved: the three read-only tools
    permission_mode="dontAsk",  # fix 1: headless, so anything that would prompt is denied
    setting_sources=[],
    max_turns=15,
    max_budget_usd=0.50,
)
```

```python
            elif isinstance(message, ResultMessage):
                if message.subtype == "success":                 # fix 2: check subtype first
                    summary["ok"] = True
                    summary["answer"] = message.result
                    print(f"Answer: {message.result}")
                else:
                    print(f"Stopped: {message.subtype}")
                print(f"Turns: {message.num_turns}")
                if message.total_cost_usd is not None:           # fix 3: the cost can be None
                    print(f"Cost: ${message.total_cost_usd:.4f}")
```

### B.4 Expected output after the fix

```text
$ python repro.py 2
Tool: Glob
Tool: Read
Stopped: error_max_turns
Turns: 15
Cost: $0.2100
Session ended with an error: Reached maximum number of turns
ok: False
answer: None

$ python repro.py 3
Tool: Glob
Tool: Read
Answer: 1 broken link: guide.md links to setup.md.
Turns: 3
ok: True
answer: 1 broken link: guide.md links to setup.md.
```

In scenario 2 the `Session ended with an error` line is still there, and that is correct. `query()` raises after an error result, and the script reports it.

### B.5 The reasoning for each fix

**Fix 1: change the mode to `dontAsk`.** This is the docs' locked-down pattern exactly: `Read`, `Glob`, `Grep` with `dontAsk`. The three listed tools run. Everything else is denied without asking anyone. It is a one-word change.

A good addition is `disallowed_tools=["Bash"]`. A deny rule holds in every mode, so it would have blocked `Bash` even with the wrong mode in place. It is defence against the next person who edits the mode line. It is not the minimal fix, so the reference leaves it out, but adding it is not wrong.

A tempting wrong fix is to keep `bypassPermissions` and add `disallowed_tools=["Bash"]` only. That does block `Bash`. It leaves `Write` and `Edit` approved, so the agent is still not read-only. `bypassPermissions` is for isolated environments only.

Another tempting wrong fix is to strengthen the prompt: "You must never change files." The prompt asks. The permission check enforces.

**Fix 2: branch on `subtype`.** `ok` and `answer` are set only on `success`. Any other subtype prints `Stopped:` with the subtype. The turns and the cost are printed for every subtype, because a stopped run still cost money. A tempting wrong fix is `if message.result is not None`. It happens to work with the fake, but it guesses the outcome from a side effect. The lesson's rule is to check `subtype` before reading `result`.

**Fix 3: test for `None` before formatting.** A tempting wrong fix is `message.total_cost_usd or 0`, which prints `Cost: $0.0000`. That states a cost that nobody measured. Printing nothing, or printing "not reported", is honest.

**What was not a fault.** The `try` / `except` around the loop is right. `max_turns` and `max_budget_usd` are both set. `setting_sources=[]` is set. `isinstance()` is used to tell the message types apart. The `allowed_tools` list itself is right for a read-only agent. The `query_fn` parameter is a testing aid. If you changed any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if both scenarios give the outputs in the table in `debug.md`, the mode is no longer `bypassPermissions`, and a call to a tool outside the three read-only tools has nothing that would approve it.

### B.7 Part 2 fault (added 2026-11, deepening): the guard that never runs

**The fault.** `allowed_tools=["Read", "Glob", "Write"]` pre-approves `Write`. The callback is step 6, the last step, and it never runs for a call that an allow rule already approved. So `Write` is settled at step 5 and the guard never sees it. `Edit` is not pre-approved, so it falls through to step 6 and the guard does run for it, which matches the symptom (the `print` fired for `Edit` only). This is common mistake 11: a safety check put in `canUseTool` that is assumed to see every call.

**Why the author's test misled.** Calling `guard` directly proves the function is right. It says nothing about whether the SDK will ever call it. That is a question about the options, not the function.

The six steps for the `Write` call, as given:

1. Hooks: none.
2. Deny rules: none.
3. Ask rules: none.
4. Permission mode: not set, so `default`. `default` has no mode-based auto-approval, so nothing is settled here.
5. Allow rules: `Write` is in `allowed_tools`. The call is approved here.
6. `canUseTool`: never reached.

**The fix (smallest change).** Remove `"Write"` from `allowed_tools`, so that the call reaches the callback in `default` mode.

```python
OPTIONS = ClaudeAgentOptions(
    allowed_tools=["Read", "Glob"],
    can_use_tool=guard,
    permission_mode="default",  # explicit: unresolved calls go to can_use_tool
    setting_sources=[],
    max_turns=15,
    max_budget_usd=0.50,
)
```

Expected output of `repro4.py` after the fix:

```text
mode: default
pre-approved: ['Read', 'Glob']
Read -> reaches can_use_tool: False
Glob -> reaches can_use_tool: False
Write -> reaches can_use_tool: True
Edit -> reaches can_use_tool: True
direct call: PermissionResultDeny
```

**Other valid fixes.** Keep `Write` pre-approved and put the path check in a `PreToolUse` hook, because hooks run at step 1, before the allow rule. Topic 6.2 teaches hooks, so this reference does not build one. Or add a deny rule for the folders that must never be written, in the style `Edit(//secrets/**)`: a deny rule at step 2 also holds for pre-approved tools.

**Wrong fixes.** Adding `permission_mode="acceptEdits"` or `"bypassPermissions"` makes it worse: both approve at step 4 and skip the callback. `"dontAsk"` skips step 6 as well. Another wrong fix is a second check inside `guard` for `Write`: the code is already there and is not the problem.

**What was not a fault.** `PermissionResultAllow(updated_input=input_data)` is correct (mistake 14 would be omitting `updated_input`). The path check resolves `..` before comparing. `setting_sources=[]` and both caps are set.

**Honest limit.** `reaches_callback` in `repro4.py` is a simplified model. The real check has more exceptions (lesson 3.20), and a deny rule or a hook can settle a call before the callback. Test the real behaviour in a live run, with a `print` in the callback, when you have a key and a scratch folder.

---

## Part C (added 2026-11, deepening) — Exercise Part B: `guard.py`

### C.1 Reference `guard.py`

```python
"""Guard helpers: callback, tenant options, failure triage, stream collector.
Learning prototype, not production."""
import json
from pathlib import Path

from claude_agent_sdk import ClaudeAgentOptions
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

SAFE_COMMANDS = {"ls", "pwd"}


def make_can_use_tool(root):
    root_path = Path(root).resolve()

    async def can_use_tool(tool_name, input_data, context):
        if tool_name in ("Write", "Edit"):
            file_path = input_data.get("file_path")
            if not file_path:
                return PermissionResultDeny(message="A file_path is required. Give a path inside the task folder.")
            target = (root_path / file_path).resolve()  # an absolute file_path replaces root_path
            if target.is_relative_to(root_path):
                return PermissionResultAllow(updated_input=input_data)
            return PermissionResultDeny(
                message="Writes are only allowed inside the task folder. Use a path inside it."
            )
        if tool_name == "Bash":
            if input_data.get("dangerouslyDisableSandbox"):
                return PermissionResultDeny(message="Running outside the sandbox is not allowed.")
            if input_data.get("command", "").strip() in SAFE_COMMANDS:
                return PermissionResultAllow(updated_input=input_data)
            return PermissionResultDeny(message="Only these shell commands are allowed: ls, pwd.")
        if tool_name == "AskUserQuestion":
            return PermissionResultDeny(
                message="No person is available to answer. Decide from the task text."
            )
        return PermissionResultDeny(message=f"{tool_name} is not allowed for this agent.")

    return can_use_tool


def tenant_options(tenant_id, base_dir):
    safe = "".join(c for c in tenant_id if c.isalnum() or c in "-_")
    if not tenant_id or safe != tenant_id:
        raise ValueError("tenant_id may hold only letters, digits, - and _")
    home = Path(base_dir) / "tenants" / tenant_id
    return ClaudeAgentOptions(
        cwd=str(home / "work"),
        env={
            "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
            "CLAUDE_CONFIG_DIR": str(home / "config"),
        },
        setting_sources=[],
        allowed_tools=["Read", "Glob", "Grep", "Write"],
        disallowed_tools=["Bash"],
        permission_mode="dontAsk",
        max_turns=15,
        max_budget_usd=0.50,
        system_prompt={
            "type": "preset",
            "preset": "claude_code",
            "append": "Only touch files inside the working directory. Never print file contents from other customers.",
        },
        sandbox={
            "enabled": True,
            "failIfUnavailable": True,
            "allowUnsandboxedCommands": False,
        },
    )


def classify_failure(data):
    if data.get("stop_reason") == "refusal":
        return "refusal"
    if data.get("terminal_reason") == "api_error":
        return "api_error"
    return data.get("subtype") or "unknown"


class StreamCollector:
    def __init__(self):
        self.text = ""
        self.tool_inputs = []
        self.incomplete = False
        self._open = False
        self._json = ""

    def feed(self, event):
        kind = event.get("type")
        if kind == "content_block_start":
            self._open = True
            self._json = ""
        elif kind == "content_block_delta":
            delta = event.get("delta", {})
            if delta.get("type") == "text_delta":
                self.text += delta.get("text", "")
            elif delta.get("type") == "input_json_delta":
                self._json += delta.get("partial_json", "")
        elif kind == "content_block_stop":
            if self._json:
                self.tool_inputs.append(json.loads(self._json))
            self._open = False
            self._json = ""
        elif kind == "message_stop":
            if self._open:
                self.incomplete = True  # a block never closed: its input is incomplete
            self._open = False
            self._json = ""
```

### C.2 Expected output

`check_part_b.py`: 33 lines that start with `PASS`.

### C.3 The reasoning for each decision

**The callback resolves the path before comparing.** `(root_path / file_path).resolve()` collapses `..` and, when `file_path` is absolute, the `/` operator replaces the root, so an absolute path outside the root is caught too. A string `startswith` test would pass `/task/../outside.txt`. The root is resolved once, so symlinked temp folders (macOS) compare equal.

**Empty or missing `file_path` is denied.** An empty string resolves to the root folder itself, so without this line the callback would allow it (the lab step 10 gap). A missing key is denied for the same reason: never allow what you cannot check.

**Every allow passes `updated_input=input_data`.** That is how the docs' samples approve a call unchanged. Leaving it out was rejected before Claude Code v2.1.207 (mistake 14).

**Denial messages say what is allowed.** "Claude sees this message and may adjust its approach." A bare "no" gives it nothing to adjust to, and it may retry the same call. The messages for `Write`, `Bash` and `AskUserQuestion` each offer the next step.

**Default deny for unknown tools.** The callback is a last line of defence for calls that reach step 6. A new tool added later should not be allowed by accident.

**`dangerouslyDisableSandbox` is checked first.** With `allowUnsandboxedCommands` on, the model can ask to run a command outside the sandbox, and that request reaches `can_use_tool` as a `Bash` call with that input. It is denied even for `ls`. (In `tenant_options` the same switch is set off in the sandbox settings. Two layers are intentional.)

**`tenant_id` is validated before it becomes a path.** An id such as `../x` would otherwise move one tenant's `cwd` and config folder into another's. The check uses an allow-list of characters, not a block-list of bad ones.

**Four isolation settings, from the lesson's multi-tenant list.** `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`, a per-tenant `CLAUDE_CONFIG_DIR`, and a per-tenant `cwd`. Auto memory loads whatever `setting_sources` says, which is why it needs the environment variable. The fifth item of the list, per-tenant egress rules, lives at the proxy and cannot be set in this options object.

**Permissions and a sandbox together.** `Bash` is removed by the bare deny rule, so the sandbox rarely has a command to contain. It is there as defence in depth. `failIfUnavailable: True` makes a Python run stop with a `ResultError` if the sandbox cannot start, instead of running commands unsandboxed with a stderr warning. `allowUnsandboxedCommands: False` takes away the model's `dangerouslyDisableSandbox` request.

**`append` and not a custom string.** The preset keeps the tool guidance and safety instructions. "Nothing is removed, so this is the lowest-risk customization."

**`classify_failure` follows the documented order.** A refusal usually has `subtype` `"success"`, and a failed final request has `subtype` `"success"` with `terminal_reason` `"api_error"`. Reading `subtype` first would label both as good runs. `data.get(...) or "unknown"` skips `None` values.

**`StreamCollector` tracks an open block.** On `message_stop` with a block still open, it sets `incomplete` and drops the half-received JSON instead of parsing it. Parsing a cut tool input could raise, or worse, run a tool with half its arguments. Unknown events fall through every branch and are ignored.

### C.4 Known limits of this answer

- `Read` and `Glob` are not path-checked here, and the callback only runs for calls that reach step 6. Pre-approved tools skip it (see debug Part 2).
- `SAFE_COMMANDS` is an exact-match list. A real policy needs robust command parsing, which is out of scope.
- The `sandbox` settings are untested on a real machine. They fail only at run time, and they need `bubblewrap` and `socat` on Linux.
- `StreamCollector` handles one open block at a time and simplified events. Real events carry more fields and the lesson says subagent deltas are not forwarded.
- The `tenant_options` caps are our choice, not from the docs.
