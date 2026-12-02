Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_config.py`) and the outputs stated for it.

# 5.2 Solo exercise — a shared, read-only server setup for a team

Build this from blank files. Do not copy your lab folder and rename things. Do not open `solution.md` until your version passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Parts 1 and 2 of the checks are free: they read files and run terminal commands that send no prompt to a model. Part 3 sends about 4 short prompts in a Claude Code session, which is a very small amount of normal model usage. The content team did not check current prices.

**What counts as code here.** In Part A there is no Python to write. The code is configuration: two JSON files that Claude Code executes, and a tool inventory. They are written by hand, they have exact syntax, and one wrong character makes them fail silently. The Python file below is test scaffolding that is given to you. **Part B (added 2026-11, deepening) does need Python:** you write two small scripts and two JSON files from blank files. It is at the end of this file.

---

## Goal

A made-up team wants every member to get the same two MCP servers when they open the team's repository.

1. **`memory`** — the Memory reference server, `@modelcontextprotocol/server-memory`, run locally. The team wants Claude to be able to **read** from it without prompts and to be **unable to write** to it.
2. **`tickets`** — a remote ticketing server that the team has not finished building. It does not exist yet. The team wants its entry in place now, with no secret in the file, and with every one of its tools blocked until someone has reviewed them.

You deliver the configuration, the proof that it works, and a short runbook for when it breaks. All data is synthetic. The `tickets` server is a mock: nothing answers at its URL, and that is expected.

---

## What you deliver

All files go in a new folder, `work/exercise/`, inside this topic folder. Run every command from that folder.

| File | What it is |
|---|---|
| `.mcp.json` | The project-scope server configuration, with both servers |
| `tools.txt` | Your inventory of the Memory server's tools, each marked `read` or `write` |
| `.claude/settings.json` | The permission rules |
| `FINDINGS.md` | Your evidence and your runbook (see R5) |

---

## Requirements

### R1. `.mcp.json` — the `memory` server

- A stdio entry named exactly `memory`, whose command is `npx`.
- The package name is not written directly. It comes from a variable with a default, so a teammate who sets nothing gets the official package. Use exactly this as one item of `args`:

  ```text
  ${MEMORY_SERVER_PACKAGE:-@modelcontextprotocol/server-memory}
  ```

- You may create the entry with `claude mcp add --scope project ...` and then edit the file, or write the file by hand. If you write it by hand, use `../mcp-json-reference.json` from lab step 12 for the shape of a stdio entry. The brief shows no full stdio sample.

### R2. `.mcp.json` — the `tickets` server

- A remote entry named exactly `tickets`, using the recommended transport for remote servers.
- Its URL is exactly `${TICKETS_API_URL:-http://localhost:8765}/mcp`.
- It sends one header, `Authorization`, with exactly the value `Bearer ${TICKETS_API_TOKEN}`. No default for the token.
- It has a per-server tool-call timeout of 10 seconds.
- No real token appears anywhere. For the live checks you will export a made-up value in your shell.

### R3. `tools.txt` — the inventory

- Get the Memory server's tool list **without Claude Code**, using the Inspector.
- Write one line per tool: the word `read` or `write`, a space, then the tool's **short** name. Lines starting with `#` are comments.

  ```text
  # format example only — these are not real tool names
  read  example_lookup_tool
  write example_change_tool
  ```

- Mark a tool `write` if it creates, changes or deletes anything. Decide from each tool's description, not only from its name. If you are unsure, mark it `write`.
- Every tool the server offers must be in the file.

### R4. `.claude/settings.json` — the rules

- Every `read` tool of `memory` runs **without a prompt**.
- Every `write` tool of `memory` is **blocked**, and Claude cannot see it.
- If the Memory server gains a new tool next month, that tool must **not** be allowed automatically.
- Every tool of `tickets` is blocked, whatever its name turns out to be.
- No rule affects MCP servers other than these two.

### R5. `FINDINGS.md` — evidence and runbook

Write these sections. Short is fine. Paste real output where asked.

1. **Statuses.** The `claude mcp list` status of each server at three moments: before approval, after approval, and with a wrong package name (live check 2c). One sentence each on why.
2. **Proof of limits.** What happened when you asked for one `read` tool and one `write` tool, and what `/permissions` listed.
3. **Runbook.** The fix-loop commands for the `memory` server, written out in full so that a teammate could paste them, with one line each on what the step rules in or out.
4. **Who gets what.** Three or four sentences: who receives these servers, what each teammate must do before they work, and what is different when the repository is used by a `claude -p` run.
5. **Known gaps.** At least two honest limits of your setup.

---

## Constraints

- Use only what `lesson.md` teaches. In Part A: no managed policies, no OAuth, no plugins. (Part B uses hooks and a managed policy, on paper only.)
- No secret in any file. `TICKETS_API_TOKEN` is set in your shell only, and only to a made-up value.
- Do not use these names for your own variables: `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_BEARER_TOKEN_BEDROCK`, `HTTPS_PROXY`, `NPM_TOKEN`.
- No parentheses in any `mcp__` rule.
- Limits are set with permission rules. A CLAUDE.md instruction does not count.
- Server names are exactly `memory` and `tickets`. The check script depends on them.
- Type package names exactly as written in this file. Do not invent misspelt package names: `npx -y` downloads and runs whatever has that name.

---

## How to check it works

### Part 1 — offline check (free)

`check_config.py` is test scaffolding, not part of your answer. Save it in `work/exercise/`. It reads your three files and applies the rule behaviour taught in the lesson: deny, then ask, then allow; first match wins; unanchored allow globs and `mcp__` rules with parentheses are skipped. It is a model of the documented behaviour, not Claude Code itself, so Part 3 is still needed.

```python
"""Offline checks for the 5.2 exercise. Reads three files. No network, no cost."""
import json
import sys
from fnmatch import fnmatchcase
from pathlib import Path

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".")

CREDENTIAL_NAMES = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN",
                    "AWS_BEARER_TOKEN_BEDROCK", "HTTPS_PROXY", "NPM_TOKEN"]
PACKAGE_ARG = "${MEMORY_SERVER_PACKAGE:-@modelcontextprotocol/server-memory}"
TICKETS_URL = "${TICKETS_API_URL:-http://localhost:8765}/mcp"
TICKETS_AUTH = "Bearer ${TICKETS_API_TOKEN}"

failed = []


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)
    if not condition:
        failed.append(label)


def as_dict(value):
    return value if isinstance(value, dict) else {}


def as_list(value):
    return value if isinstance(value, list) else []


def load_json(relative):
    try:
        return as_dict(json.loads((ROOT / relative).read_text(encoding="utf-8")))
    except FileNotFoundError:
        check(f"{relative} exists", False)
    except json.JSONDecodeError as exc:
        check(f"{relative} is valid JSON ({exc})", False)
    return {}


def load_inventory():
    tools = {"read": [], "write": []}
    try:
        lines = (ROOT / "tools.txt").read_text(encoding="utf-8").splitlines()
    except FileNotFoundError:
        check("tools.txt exists", False)
        return tools
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) == 2 and parts[0] in tools:
            tools[parts[0]].append(parts[1])
        else:
            check(f"tools.txt line is 'read NAME' or 'write NAME': {line!r}", False)
    return tools


def mcp_parts(rule):
    """Split 'mcp__server__tool' into (server, tool). None if it has another shape."""
    if not rule.startswith("mcp__"):
        return None
    server, separator, tool = rule[len("mcp__"):].partition("__")
    if not separator or not server or not tool:
        return None
    return server, tool


def allow_rule_counts(rule):
    """An MCP allow rule counts only with a literal, glob-free server part."""
    parts = mcp_parts(rule)
    return parts is not None and "*" not in parts[0]


def is_skipped(rule):
    """A settings file skips any mcp__ rule that contains parentheses."""
    return rule.startswith("mcp__") and ("(" in rule or ")" in rule)


def decide(full_name, permissions):
    """Deny, then ask, then allow. The first match wins."""
    for list_name in ("deny", "ask", "allow"):
        for rule in as_list(permissions.get(list_name)):
            if not isinstance(rule, str) or is_skipped(rule):
                continue
            if list_name == "allow" and not allow_rule_counts(rule):
                continue
            if fnmatchcase(full_name, rule):
                return list_name
    return "no rule"


# --- A: .mcp.json ---
mcp_file = load_json(".mcp.json")
servers = as_dict(mcp_file.get("mcpServers"))
memory = as_dict(servers.get("memory"))
tickets = as_dict(servers.get("tickets"))

check("A1 .mcp.json has servers named memory and tickets",
      "memory" in servers and "tickets" in servers)
check("A2 memory is a stdio entry: command npx, no url",
      memory.get("command") == "npx" and "url" not in memory
      and memory.get("type", "stdio") == "stdio")
check("A3 memory takes its package name from a variable with the official default",
      PACKAGE_ARG in as_list(memory.get("args")))
check("A4 tickets has type http", tickets.get("type") == "http")
check("A5 tickets url uses TICKETS_API_URL with the localhost default",
      tickets.get("url") == TICKETS_URL)
check("A6 tickets Authorization header is exactly 'Bearer ${TICKETS_API_TOKEN}'",
      as_dict(tickets.get("headers")).get("Authorization") == TICKETS_AUTH)
check("A7 tickets has a per-server timeout of 10000 ms", tickets.get("timeout") == 10000)
mcp_text = json.dumps(mcp_file)
check("A8 no credential variable name is used in .mcp.json",
      not any(name in mcp_text for name in CREDENTIAL_NAMES))

# --- B: tools.txt ---
inventory = load_inventory()
all_tools = inventory["read"] + inventory["write"]
check("B1 the inventory has at least one read tool and one write tool",
      bool(inventory["read"]) and bool(inventory["write"]))
check("B2 the inventory uses short names, with no mcp__ prefix and no duplicates",
      bool(all_tools) and not any(t.startswith("mcp__") for t in all_tools)
      and len(set(all_tools)) == len(all_tools))

# --- C: .claude/settings.json ---
settings = load_json(".claude/settings.json")
permissions = as_dict(settings.get("permissions"))
every_rule = [r for name in ("allow", "ask", "deny")
              for r in as_list(permissions.get(name)) if isinstance(r, str)]
allow_rules = [r for r in as_list(permissions.get("allow")) if isinstance(r, str)]

check("C1 settings.json has at least one allow rule and one deny rule",
      bool(as_list(permissions.get("allow"))) and bool(as_list(permissions.get("deny"))))
check("C2 no mcp__ rule contains parentheses",
      not any(is_skipped(r) for r in every_rule))
check("C3 every MCP allow rule is anchored to one literal server",
      not any((r == "*" or r.startswith("mcp__")) and not allow_rule_counts(r)
              for r in allow_rules))

for tool in inventory["read"]:
    outcome = decide(f"mcp__memory__{tool}", permissions)
    check(f"C4 read tool {tool} is allowed without a prompt (got: {outcome})",
          outcome == "allow")
for tool in inventory["write"]:
    outcome = decide(f"mcp__memory__{tool}", permissions)
    check(f"C5 write tool {tool} is denied (got: {outcome})", outcome == "deny")

outcome = decide("mcp__memory__zz_tool_added_next_month", permissions)
check(f"C6 a new memory tool is not allowed automatically (got: {outcome})",
      outcome != "allow")
for tool in ("create_ticket", "zz_any_other_tool"):
    outcome = decide(f"mcp__tickets__{tool}", permissions)
    check(f"C7 tickets tool {tool} is denied (got: {outcome})", outcome == "deny")
for tool in inventory["read"][:1]:
    outcome = decide(f"mcp__some_other_server__{tool}", permissions)
    check(f"C8 rules do not touch other servers (got: {outcome})", outcome == "no rule")

print()
print("All checks passed." if not failed else f"{len(failed)} check(s) failed.")
sys.exit(1 if failed else 0)
```

Run it:

```bash
python3 check_config.py
```

**Before you have written anything**, it should print `FAIL` lines and end with a count of failed checks. It should not crash with a traceback.

**Pass mark:** every line starts with `PASS` and the last line is `All checks passed.`

Reading a failure:

- `C4 ... (got: no rule)` — no allow rule matches that tool. It would prompt.
- `C4 ... (got: deny)` — one of your deny rules also covers a read tool.
- `C5 ... (got: allow)` — a write tool is allowed and nothing denies it. Look for a typo in the deny rule.
- `C6 ... (got: allow)` — your allow list is too wide.
- `C3` — an allow glob is not anchored, so Claude Code would skip it.

### Part 2 — live checks in the terminal (free)

2a. **Before approval.** With `TICKETS_API_TOKEN` unset:

```bash
unset TICKETS_API_TOKEN MEMORY_SERVER_PACKAGE TICKETS_API_URL
claude mcp list
```

Expected: both servers show `⏸ Pending approval (run claude to approve)`, and there is a warning about an unset variable. The warning's wording was not seen by the content team.

2b. **After approval.** Export a made-up token, start `claude`, approve both servers, exit, and list again.

```bash
export TICKETS_API_TOKEN=practice-not-a-real-token
claude
claude mcp list
```

Expected: `memory` shows `✔ Connected`. `tickets` is not connected, most likely `✘ Failed to connect`, because nothing listens at `http://localhost:8765`. That is the correct result for a mock that does not exist. If something on your machine does use port 8765, point the entry somewhere empty without editing the file: `export TICKETS_API_URL=http://localhost:8799`.

2c. **A planted connection fault.** Override the package name for one command. Type it exactly: the letter `o` is missing from `memory`.

```bash
MEMORY_SERVER_PACKAGE=@modelcontextprotocol/server-memry claude mcp list
```

Expected: `memory` shows `✘ Failed to connect`. Now run your own runbook from `FINDINGS.md` against it, with the same override, and note which step exposes the cause.

2d. **The inventory matches the server.** Run your Inspector command again and compare its tool names with `tools.txt`, line by line. Every tool must be in the file, spelt the same.

### Part 3 — live proof of the limits (small cost)

Start `claude` in `work/exercise/` and do these four things.

1. Ask Claude to call one of your `read` tools by its full name, with simple valid input. Expected: it runs with **no** prompt.
2. Ask Claude to call one of your `write` tools by its full name. Expected: it does not run. Claude most likely says it has no such tool.
3. Type `/mcp`, select `memory` and read the tool list. Note in `FINDINGS.md` whether the write tools are shown.
4. Type `/permissions`. Expected: your rules, each with the path of your `settings.json`.

If step 1 prompts, or step 2 runs, the offline check and reality disagree. Reality wins: find out why, and note it in `FINDINGS.md`.

### Then grade yourself

Open `rubric.md` and grade your files. After that, read `solution.md` and compare.

When you are finished, the servers are project-scoped, so they live only in this folder's `.mcp.json`. Run `unset TICKETS_API_TOKEN` to clear the made-up token from your shell.

---

## Part B — audit, hook matchers and a managed policy (added 2026-11, deepening)

**Time:** about 75 minutes. **Cost:** free. Everything in Part B is offline. No prompt is sent and no server is started.

**Setup.** Work in `work/exercise/`. Copy the two scripts from lab steps 17 and 18 into it. You import them; you do not edit them.

```bash
cp ../lab/matcher_demo.py ../lab/policy_check.py .
```

If your lab folder lacks them, redo lab steps 17 and 18 first. All server names, URLs and tool names are made up.

### B1. `audit_mcp.py` — lint a `.mcp.json`

Write a script that takes one path (default `.mcp.json`), reads its `mcpServers` object, and prints one line for each problem it finds. Standard library only.

Line format: `LEVEL server: CODE text`, where LEVEL is `FAIL` or `WARN`. Checks, in this order for each server, and servers in file order:

| Code | Level | Fires when | Text |
|---|---|---|---|
| `NO_TYPE` | FAIL | The entry has a `url` and no `type` | `entry has a "url" but no "type"` |
| `CREDENTIAL_VAR` | FAIL | The entry has a `url`, and its `url` or a header value uses `${NAME}` (with or without a default) where NAME is one of the five credential names in the Constraints list | `NAME expands as empty toward a remote server` |
| `RELATIVE_PATH` | FAIL | `command` or an item of `args` starts with `./` or `../` | `PATH resolves against the launch directory` |
| `UNSET_VAR` | WARN | A `${NAME}` with no `:-default`, found in `command`, `args`, `env` values, `url` or header values. Report each name once per server, in order of appearance | `NAME has no default` |
| `MANUAL_AUTH` | WARN | `headers` has a key `Authorization` (any letter case) | `Authorization header set, so there is no OAuth fallback` |
| `RULE_NAME` | WARN | The server name contains `.` or a space: text `write rules as mcp__CLEANED__*`, where CLEANED replaces each `.` or space with `_`. Or the cleaned name contains `__` or ends in `_`: text `use the wildcard form mcp__CLEANED__*` | as given |

After the lines, print a blank line, then `N FAIL, M WARN`. Exit 1 if there was any FAIL, else 0. If the file is missing or is not valid JSON, print one line saying so and exit 2, with no traceback.

Save this as `sample.mcp.json`:

```json
{
  "mcpServers": {
    "docs": { "url": "https://docs.example.com/mcp" },
    "my.notes": {
      "type": "http",
      "url": "https://notes.example.com/mcp",
      "headers": { "Authorization": "Bearer ${NOTES_TOKEN}" }
    },
    "reports__v2": {
      "type": "http",
      "url": "${REPORTS_URL:-https://reports.example.com}/mcp",
      "headers": { "X-Key": "${ANTHROPIC_API_KEY}" }
    },
    "local-tool": {
      "type": "stdio",
      "command": "./bin/server",
      "args": ["--data", "${DATA_DIR}"]
    }
  }
}
```

**Check.** `python3 audit_mcp.py sample.mcp.json` must print exactly this and exit 1:

```text
FAIL docs: NO_TYPE entry has a "url" but no "type"
WARN my.notes: UNSET_VAR NOTES_TOKEN has no default
WARN my.notes: MANUAL_AUTH Authorization header set, so there is no OAuth fallback
WARN my.notes: RULE_NAME write rules as mcp__my_notes__*
FAIL reports__v2: CREDENTIAL_VAR ANTHROPIC_API_KEY expands as empty toward a remote server
WARN reports__v2: UNSET_VAR ANTHROPIC_API_KEY has no default
WARN reports__v2: RULE_NAME use the wildcard form mcp__reports__v2__*
FAIL local-tool: RELATIVE_PATH ./bin/server resolves against the launch directory
WARN local-tool: UNSET_VAR DATA_DIR has no default

3 FAIL, 6 WARN
```

Then run it on your own Part A `.mcp.json`. Expected: two WARN lines for `tickets` (`UNSET_VAR TICKETS_API_TOKEN` and `MANUAL_AUTH`), the summary `0 FAIL, 2 WARN`, and exit 0. Also run it on an empty folder's missing file: one line, exit 2.

### B2. `hooks.json` and `check_hooks.py` — matchers that fire

Write `hooks.json` with a top-level `hooks` object and a `PreToolUse` list. **`hooks.json` here is an offline test file only.** Per the debug-your-config page, there is no standalone hooks file for project or user config: a live hook must go under the top-level `hooks` key in `settings.json`, keyed by event name (only plugins load a `hooks/hooks.json`). Do not expect Claude Code to read this file. It must hold:

1. A hook entry that fires for **every tool of the `memory` server and for no other tool**, with a command that appends a line to a log file in your home folder.
2. A hook entry that fires for **any tool whose name starts with `write`, from any server, including a plugin server**, with the command `exit 2`.

Then write `check_hooks.py`. It imports `matches`, `hits`, `classify` and `TOOLS` from `matcher_demo`, reads `hooks.json`, and for each matcher prints `kind | matcher | hits`. It then prints three verdict lines and exits 1 if any starts with `FAIL`:

- `OK: log matcher covers T1 T2 only` (or `FAIL: ...`): some matcher hits exactly T1 and T2.
- `OK: block matcher covers T2 T3 T4 only` (or `FAIL: ...`): some matcher hits exactly T2, T3 and T4.
- `OK: no matcher is dead` (or `FAIL: dead matcher NAME`): no matcher hits nothing.

With a correct `hooks.json`, the output is exactly:

```text
regex | mcp__memory__.* | T1 T2
regex | mcp__.*__write.* | T2 T3 T4
OK: log matcher covers T1 T2 only
OK: block matcher covers T2 T3 T4 only
OK: no matcher is dead
```

Prove the checker works: change the first matcher to `mcp__memory` and re-run. It must now print a `FAIL` verdict and exit 1.

### B3. `policy.json` and `try_policy.py` — a managed policy on paper

Write `policy.json` in the shape of the lesson's managed settings (the keys `allowedMcpServers` and `deniedMcpServers`). It must:

- allow remote servers only under `https://tickets.example.com/` on the default port, and one stdio server only as the exact command `["npx", "-y", "@modelcontextprotocol/server-memory@1.2.3"]`;
- deny a server by the name `dangerous-server`.

Write `try_policy.py`. It imports `decide` from `policy_check`, loads `policy.json`, and prints `name | decision` for these five made-up servers, in this order: `tickets` (`https://tickets.example.com/mcp`), `tickets-alt` (`https://tickets.example.com:8443/mcp`), `memory-pinned` (the pinned command), `memory-latest` (the same command without `@1.2.3`), `dangerous-server` (URL `https://tickets.example.com/mcp`). Expected output:

```text
tickets | ALLOWED (matched allowlist)
tickets-alt | BLOCKED (no allowlist entry matches)
memory-pinned | ALLOWED (matched allowlist)
memory-latest | BLOCKED (no allowlist entry matches)
dangerous-server | BLOCKED (denylist match)
```

**Do not** put `policy.json` in a system path. You are practising the syntax only.

### B4. Written answers in `FINDINGS.md`, section 6

Short answers, in your own words:

1. Why does your `audit_mcp.py` not catch a server that is simply untrustworthy, and what three things would you check by hand before adding one?
2. In B3, `dangerous-server` is denied by name. How would someone get round that, and what would you match on instead?
3. With your policy, what happens to a stdio server that is not in the list? What would happen to a stdio server if the list had only `serverUrl` entries, and which table or example on the managed-mcp page says so?
4. Which is the better home for "block every write tool", a permission rule or a hook, and what does each one cost you? Name one thing a hook can do that a rule cannot, and one thing a hook can never do.

### Grade Part B

Use the Part B section of `rubric.md`, then read Part C of `solution.md`.
