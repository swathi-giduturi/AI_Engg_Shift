Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.2 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that they pass the checks in `exercise.md`, that you saw the limits hold in a live session, and that you can give a reason for each decision below.

Quality label: learning prototype. The `.mcp.json` pattern with variables is the production pattern from the docs; the rest is practice.

---

## Part A — Exercise: the shared, read-only server setup

### A.1 Reference `.mcp.json`

```json
{
  "mcpServers": {
    "memory": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "${MEMORY_SERVER_PACKAGE:-@modelcontextprotocol/server-memory}"]
    },
    "tickets": {
      "type": "http",
      "url": "${TICKETS_API_URL:-http://localhost:8765}/mcp",
      "headers": {
        "Authorization": "Bearer ${TICKETS_API_TOKEN}"
      },
      "timeout": 10000
    }
  }
}
```

The `tickets` entry is adapted from Sample B in `resources.md`. What changed: the server name, the variable names, the default URL, and the added `"timeout"`. The `memory` entry's shape is assembled from the field names in `resources.md` (`type`, `command`, `args`); no full stdio sample was seen. If Claude Code refuses it, create the entry with `claude mcp add --scope project --transport stdio memory -- npx -y @modelcontextprotocol/server-memory` and then edit only the package argument.

**Reasoning for each decision**

| Decision | Reason |
|---|---|
| Project scope, so the file is `.mcp.json` | The goal says every team member gets the servers. Project scope is the only one that is shared, through version control. Local and user scope live in `~/.claude.json` on one machine. |
| `"type": "http"` on `tickets` | `http` is the recommended transport for remote servers; `sse` is deprecated. The `type` is also required: an entry with a `url` and no `type` is treated as stdio and skipped. |
| `${TICKETS_API_URL:-http://localhost:8765}` | The default after `:-` makes the file work for a teammate who has set nothing. The variable lets one person point at another address without editing a shared file. |
| `${TICKETS_API_TOKEN}` with no default | A default for a secret would put a secret, or a fake that looks like one, in a shared file. The cost is known: if the variable is unset, the server still loads, the header holds the literal text `${TICKETS_API_TOKEN}`, and `claude mcp list` warns. |
| A dedicated variable name for the token | Credential variables such as `ANTHROPIC_API_KEY` or `NPM_TOKEN` expand as empty in a remote server's `url` or `headers`. A name that belongs to this server avoids that, and avoids sending one system's key to another system. |
| `"timeout": 10000` | A per-server `"timeout"` in milliseconds overrides `MCP_TOOL_TIMEOUT` for this server only. An unfinished server is the one most likely to hang. |
| The package name behind a variable with a default | The requirement asked for it. It shows expansion in `args`, and it gave you a safe way to plant a connection fault in check 2c without editing the file. |

### A.2 Reference `tools.txt`

The brief does not list the Memory server's tool names, so this file cannot print them. Yours must hold the real names from your Inspector run. The command:

```bash
npx @modelcontextprotocol/inspector --cli \
  npx -y @modelcontextprotocol/server-memory \
  --method tools/list
```

The shape of the result, with placeholder names:

```text
# Memory server inventory, read from the Inspector on <date>
read  <read tool 1>
read  <read tool 2>
write <write tool 1>
write <write tool 2>
write <write tool 3>
```

**Reasoning**

- The Inspector is used, not `/mcp`, because the requirement said "without Claude Code". It also means you read the tool descriptions before the server is connected to anything. That is the lesson's trust advice: read what a server does before you add it.
- "If unsure, mark it `write`" is the safe direction. A read tool wrongly marked `write` costs a prompt-free call. A write tool wrongly marked `read` runs without anyone seeing it.

### A.3 Reference `.claude/settings.json`

Replace each placeholder with a real short name from your `tools.txt`. One allow line per `read` tool, one deny line per `write` tool.

```json
{
  "permissions": {
    "allow": [
      "mcp__memory__<read tool 1>",
      "mcp__memory__<read tool 2>"
    ],
    "deny": [
      "mcp__memory__<write tool 1>",
      "mcp__memory__<write tool 2>",
      "mcp__memory__<write tool 3>",
      "mcp__tickets__*"
    ]
  }
}
```

Adapted from Sample C in `resources.md` and the allow forms quoted there. What changed: the server names, literal tool names in place of globs for `memory`, and a deny glob scoped to one server.

**Reasoning for each decision**

| Decision | Reason |
|---|---|
| Literal names in `allow`, not `mcp__memory__*` | A new tool on the server must not be allowed automatically. `mcp__memory__*` would allow it the day it appears. With literal names, a new tool matches no rule, so it prompts. This is "allow the read-only tools first, widen later". |
| A prefix glob such as `mcp__memory__read_*` is also acceptable | It is the docs' own narrow form (`mcp__github__get_*`), and the check accepts it. It is slightly wider: a future tool that starts with the same prefix is allowed unseen. Use it only if the server's naming is consistent, and say so in your known gaps. |
| Write tools are in `deny`, not just left out of `allow` | Leaving them out means "prompt", and a prompt can be approved by a tired person. The requirement said blocked and invisible. A bare-name deny rule removes the tool from Claude's context entirely. |
| `mcp__tickets__*` in `deny` | The server's tools are unknown and unreviewed, so every one is blocked by a glob, whatever its name. It is scoped to one server, so no other server is touched. `"mcp__*"` would have blocked `memory` too, and no allow rule could have brought the read tools back, because deny is checked first. |
| No `ask` list | Nothing in the requirements calls for a prompt. An unlisted tool already prompts by default. |
| No parentheses anywhere | A settings file skips any `mcp__` rule with parentheses. Per-argument limits on MCP tools are not possible in this file. |
| Nothing in CLAUDE.md | Rules are enforced by Claude Code. An instruction in CLAUDE.md is a request to the model and changes no rule. |

### A.4 What your `FINDINGS.md` should contain

**1. Statuses**

| Moment | `memory` | `tickets` | Why |
|---|---|---|---|
| Before approval | `⏸ Pending approval (run claude to approve)` | The same, plus a warning for the unset token | Project-scoped servers come from a file someone else may have written, so an interactive session must approve each one |
| After approval | `✔ Connected` | Most likely `✘ Failed to connect` | `memory` is a working local process. Nothing listens at the `tickets` URL |
| Wrong package override | `✘ Failed to connect` | Unchanged | `npx` cannot find the package, so the process never starts |

If your `tickets` status was different, record what you saw. The table says what the content team expects, not what it observed.

**2. Proof of limits.** A read tool ran with no prompt. A write tool did not run, and Claude reported it had no such tool. `/permissions` listed every rule with the path to your `settings.json`. If `/mcp` still showed the write tools in the server's own list, write that down too: the brief only states that a denied tool is removed from **Claude's context**, and does not say what the `/mcp` screen shows.

**3. Runbook for `memory`**

```bash
# 1. Read the status. Which row of the status table are we in?
claude mcp list

# 2. Read the stored entry. Is the command, package and scope what we meant?
claude mcp get memory

# 2b. What will the variable expand to on this machine?
echo "${MEMORY_SERVER_PACKAGE:-not set, the default is used}"

# 3. Run the server's command by hand. Does it start and wait, or print an error?
npx -y "${MEMORY_SERVER_PACKAGE:-@modelcontextprotocol/server-memory}"

# 4. Ask the server directly. Does it answer outside Claude Code?
npx @modelcontextprotocol/inspector --cli \
  npx -y "${MEMORY_SERVER_PACKAGE:-@modelcontextprotocol/server-memory}" \
  --method tools/list

# 5. Last resort: a debug log.
claude --debug-file /tmp/claude-debug.log
```

- Step 2b is this setup's own addition. The entry depends on a variable, so the first question is what that variable holds. Your shell understands the same `${VAR:-default}` form, which is why steps 3 and 4 can reuse it.
- For check 2c, the cause shows at step 2b (the variable holds a misspelt name) and is confirmed at step 3 (`npx` reports that the package was not found). Step 4 fails as well, which places the fault in the server command and not in Claude Code's own configuration.
- If step 4 lists tools and Claude Code still cannot connect, the fault is on the Claude Code side: approval state, a same-named entry in local scope hiding this one, or a server switched off in `/mcp`.

**4. Who gets what.** Everyone who works in the repository gets both entries, because `.mcp.json` is in version control. Each person must approve the servers once in an interactive session, have Node.js, and set `TICKETS_API_TOKEN` in their own shell. A `claude -p` run or an Agent SDK run loads the project servers **without** the approval question, so in a pipeline the file is trusted automatically and a change to it deserves the same review as a code change. The permission rules in `.claude/settings.json` are shared the same way.

**5. Known gaps.** Any two of these, or your own:

- Rules match tool **names**, not behaviour. If a tool marked `read` starts writing in a later version of the server, the allow rule still lets it run.
- A new write tool is not auto-allowed, but it is not denied either. It prompts, and a person can approve it. Someone has to re-run the inventory when the server changes.
- The rules contain the server name. If someone renames the server in `.mcp.json`, every rule silently stops matching.
- A teammate who has a local-scope server also named `memory` gets their local entry, whole. The project entry is hidden and no fields are merged.
- With `TICKETS_API_TOKEN` unset, the literal text `${TICKETS_API_TOKEN}` is sent as the header. That is only a warning in `claude mcp list`.
- `mcp__tickets__*` blocks everything. When the server is ready, someone must replace it with a reviewed, narrow rule set, and prove it again.
- The offline checker models the documented rule behaviour. It is not Claude Code. Only the live session in Part 3 is proof.

---

## Part B — Debug task: the team's Everything setup

### B.1 The four faults

| # | Symptom | Cause | Line | Lesson mistake |
|---|---|---|---|---|
| 1 | `✘ Failed to connect` on every machine | The package name is misspelt: `server-everthing`, with the `y` missing. `npx` cannot find it, so the process never starts | `.mcp.json`, the `args` line | 7 — a wrong command or package name |
| 2 | Every tool call prompts | The allow rule `"mcp__*"` is an unanchored glob. In an allow rule a glob is accepted only after a literal `mcp__<server>__` prefix, so the rule is skipped and approves nothing | `settings.json`, the `allow` entry | 9 — an unanchored allow glob |
| 3 | TOOL_A is visible and runs after a prompt | The deny rule has one underscore between the server name and the tool name: `mcp__everything_TOOL_A`. It matches no tool | `settings.json`, the `deny` entry | 8 — a typo in the tool name inside a rule |
| 4 (added 2026-11, deepening) | The log file is never created and no error shows | The hook matcher is `mcp__everything`. It holds only letters and underscores, so it is read as an exact tool name, and no tool has that name. The hook never fires | `settings.json`, the `matcher` line | 16 — a hook matcher that names only the server |

### B.2 How to find each one

**Fault 1 — with the fix loop.**

1. `claude mcp list` gives `✘ Failed to connect`. That row of the status table means the process did not start or the URL did not answer.
2. `claude mcp get everything` shows the stored entry. A careful reader spots the spelling here.
3. `npx -y @modelcontextprotocol/server-everthing` by hand fails with a "not found" error from `npx`. This is the step that proves the cause, with no Claude Code involved.
4. The Inspector fails as well, which confirms the fault is in the server command and not in Claude Code's configuration.
5. No debug log is needed. Stop at the cheapest step that gives the answer.

"The same on three machines" was a clue: the fault travels with the shared file, so it is not one person's environment.

**Fault 2 — by reading the rule against the lesson.** The symptom is "allowed, but still prompts". Two mistakes produce that: a typo in an allow rule (mistake 8) and an unanchored allow glob (mistake 9). The rule has no server part at all, so it is mistake 9. `/permissions` lists the rule, which is why it looks as if it should work.

**Fault 3 — by copying the real name.** The symptom is "denied, but still runs". Select TOOL_A in `/mcp`, copy its full name, and put it beside the rule. The shape is `mcp__<server>__<tool>`: two underscores, then the server, then two underscores, then the tool. The rule has only one underscore in the second place.

**Fault 4 — by reading the matcher the way a hook reads it (added 2026-11, deepening).** The symptom is "nothing happens, and nothing is reported". A matcher with only letters, digits, `_`, `-`, spaces, `,` and `|` is an exact string. `mcp__everything` is such a string, and the tool names are `mcp__everything__<tool>`, so it matches none. The trap is that the same text works as a permission rule for a whole server (3.8), so it looks right. You can confirm it offline: run `matcher_demo.py` from lab step 17 and add the matcher to its list. It prints `exact | ... | (nothing)`.

### B.3 The fixed files

`.mcp.json` — one word changed.

```json
{
  "mcpServers": {
    "everything": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-everything"]
    }
  }
}
```

`.claude/settings.json` — one value changed in each list, and one in the hook (added 2026-11, deepening). `TOOL_A` stands for your real tool name.

```json
{
  "permissions": {
    "allow": [
      "mcp__everything__*"
    ],
    "deny": [
      "mcp__everything__TOOL_A"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__everything__.*",
        "hooks": [
          { "type": "command", "command": "echo 'everything call' >> ~/mcp-operations-debug.log" }
        ]
      }
    ]
  }
}
```

**Reasoning for fault 4.** Add `__.*`. The matcher now contains `.` and `*`, so it is a regular expression, and it fires for every tool of the server. Change nothing else: the command is the colleague's. After the TOOL_B call, `cat ~/mcp-operations-debug.log` shows the line. Whether the hook also fires for a call that a deny rule has removed from Claude's context was not checked by the content team, so do not rely on the log to record refused calls.

**Reasoning for each fix**

- **Fault 1.** Correct the name in the shared file. Do not work round it with a local-scope server of the same name: that would win on your machine only and leave the team's file broken.
- **Fault 2.** The colleague's note says "every tool of the server", so the glob is anchored to that one server: `mcp__everything__*`. Listing tools one by one would be stricter, but it would change the stated intent, and the task was to fix faults and nothing more. The lesson calls this allow-all-deny-one shape the loose way round. Say so in the review; do not silently redesign it.
- **Fault 3.** Add the missing underscore. With the rule correct, deny is checked before allow, so TOOL_A is blocked even though the allow glob also matches it. Because the rule is a bare tool name, TOOL_A is also removed from Claude's context.

**Order matters for the proof.** Fix fault 1 first, or there is nothing to call. Then prove faults 2 and 3 separately: TOOL_B with no prompt proves the allow rule, and TOOL_A refused proves the deny rule. A deny rule you have not seen refuse a call is not yet proven.

### B.4 Answer to the written question

More was allowed than intended, not only less.

- The allow rule was skipped, so nothing ran without a prompt. That part was stricter than intended.
- The deny rule matched nothing. So when Claude asked for TOOL_A, the check went: deny — no match; ask — no match; allow — no usable rule. With no rule matching, Claude Code prompted, and a person who clicked "yes" ran the tool that was meant to **never** run. TOOL_A also stayed in Claude's context, so Claude could choose to ask for it.

The two faults hid each other. Fix only fault 2, and TOOL_A runs with **no** prompt at all, because the corrected allow glob now matches it and the broken deny still does not. That is why each rule is proven on its own.

---

## Part C — Exercise Part B: audit, hook matchers, managed policy (added 2026-11, deepening)

Quality label: learning prototype. Your code can look different. What must hold is the exact output stated in `exercise.md` and a reason for each decision.

### C.1 Reference `audit_mcp.py`

```python
"""Lint a .mcp.json file. Standard library only."""
import json
import re
import sys
from pathlib import Path

CREDENTIAL_NAMES = ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN",
                    "AWS_BEARER_TOKEN_BEDROCK", "HTTPS_PROXY", "NPM_TOKEN"]
VARIABLE = re.compile(r"\$\{([A-Za-z_][A-Za-z0-9_]*)(:-[^}]*)?\}")


def strings_in(entry, keys):
    found = []
    for key in keys:
        value = entry.get(key)
        if isinstance(value, str):
            found.append(value)
        elif isinstance(value, list):
            found.extend(item for item in value if isinstance(item, str))
        elif isinstance(value, dict):
            found.extend(item for item in value.values() if isinstance(item, str))
    return found


def variables_in(texts):
    """Yield (name, has_default) for each ${NAME} or ${NAME:-default}, in order."""
    for text in texts:
        for match in VARIABLE.finditer(text):
            yield match.group(1), match.group(2) is not None


def audit_server(name, entry):
    problems = []
    if "url" in entry and "type" not in entry:
        problems.append(("FAIL", "NO_TYPE", 'entry has a "url" but no "type"'))
    if "url" in entry:
        seen = []
        for var, _ in variables_in(strings_in(entry, ["url", "headers"])):
            if var in CREDENTIAL_NAMES and var not in seen:
                seen.append(var)
                problems.append(("FAIL", "CREDENTIAL_VAR",
                                 f"{var} expands as empty toward a remote server"))
    for text in strings_in(entry, ["command", "args"]):
        if text.startswith(("./", "../")):
            problems.append(("FAIL", "RELATIVE_PATH",
                             f"{text} resolves against the launch directory"))
    unset = []
    every_text = strings_in(entry, ["command", "args", "env", "url", "headers"])
    for var, has_default in variables_in(every_text):
        if not has_default and var not in unset:
            unset.append(var)
            problems.append(("WARN", "UNSET_VAR", f"{var} has no default"))
    headers = entry.get("headers")
    if isinstance(headers, dict) and any(k.lower() == "authorization" for k in headers):
        problems.append(("WARN", "MANUAL_AUTH",
                         "Authorization header set, so there is no OAuth fallback"))
    cleaned = name.replace(".", "_").replace(" ", "_")
    if cleaned != name:
        problems.append(("WARN", "RULE_NAME", f"write rules as mcp__{cleaned}__*"))
    if "__" in cleaned or cleaned.endswith("_"):
        problems.append(("WARN", "RULE_NAME", f"use the wildcard form mcp__{cleaned}__*"))
    return problems


def main():
    path = Path(sys.argv[1] if len(sys.argv) > 1 else ".mcp.json")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        print(f"cannot read {path}: file not found")
        return 2
    except json.JSONDecodeError as exc:
        print(f"cannot read {path}: invalid JSON ({exc})")
        return 2
    servers = data.get("mcpServers", {}) if isinstance(data, dict) else {}
    fails = warns = 0
    for name, entry in servers.items():
        if not isinstance(entry, dict):
            continue
        for level, code, text in audit_server(name, entry):
            print(f"{level} {name}: {code} {text}")
            if level == "FAIL":
                fails += 1
            else:
                warns += 1
    print()
    print(f"{fails} FAIL, {warns} WARN")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
```

The output on `sample.mcp.json` is the block in `exercise.md`, 3 FAIL and 6 WARN, exit 1. Not run by the content team: the output was traced by hand against the sample.

**Reasoning**

| Decision | Reason |
|---|---|
| Parse JSON, never grep the text | A regex over raw text would be fooled by comments in strings and by key order. `json.loads` gives fields. |
| `NO_TYPE` is a FAIL | An entry with a `url` and no `type` is treated as stdio and skipped. The server silently never loads. |
| `CREDENTIAL_VAR` only for entries with a `url` | The documented rule is about remote servers' `url` and `headers`. A stdio `env` may use those names. |
| `UNSET_VAR` is a WARN, not a FAIL | The docs say the server still loads with the literal text `${VAR}` and only `claude mcp list` warns. Your linter mirrors the severity of the product. |
| `MANUAL_AUTH` is a WARN | A manual header can be right. It is worth a human look because it turns off the OAuth fallback and a rejected header shows as a failed connection. |
| `RULE_NAME` uses only `.` and space | The docs name those two as examples. The full list of characters is not stated for rules, so the text says to copy the name from `/mcp` in doubt. Do not extend the list from guesswork. |
| Exit 2 for a missing or broken file | A linter that crashes in CI looks the same as a linter that found a fault. Three exit codes keep them apart. |

Limits of the audit, which your `FINDINGS.md` should admit: it checks shape, not trust. It does not know whether a package is safe, whether a URL belongs to who you think, or whether the server's tool descriptions are honest. It also cannot see servers that load from other scopes, plugins or claude.ai connectors.

### C.2 Reference `hooks.json` and `check_hooks.py`

`hooks.json` here is an offline test file only. Per the debug-your-config page, there is no standalone hooks file for project or user config: a live hook goes under the top-level `hooks` key in `settings.json` (as in the fault-4 fix in B.3), and only plugins load `hooks/hooks.json`. The content below has the same shape as that `hooks` key, so you can paste it into `settings.json` for a live test.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "mcp__memory__.*",
        "hooks": [{ "type": "command", "command": "echo 'memory call' >> ~/mcp-memory-calls.log" }]
      },
      {
        "matcher": "mcp__.*__write.*",
        "hooks": [{ "type": "command", "command": "exit 2" }]
      }
    ]
  }
}
```

```python
"""Check that hooks.json matchers fire where intended. Needs matcher_demo.py beside it."""
import json
import sys

from matcher_demo import TOOLS, classify, hits, matches

with open("hooks.json", encoding="utf-8") as handle:
    data = json.load(handle)
matchers = [entry["matcher"] for entry in data.get("hooks", {}).get("PreToolUse", [])]


def covered(matcher):
    return {label for label, name in TOOLS.items() if matches(matcher, name)}


for matcher in matchers:
    print(f"{classify(matcher)} | {matcher} | {hits(matcher)}")

verdicts = []
if any(covered(m) == {"T1", "T2"} for m in matchers):
    verdicts.append("OK: log matcher covers T1 T2 only")
else:
    verdicts.append("FAIL: no matcher covers exactly T1 T2")
if any(covered(m) == {"T2", "T3", "T4"} for m in matchers):
    verdicts.append("OK: block matcher covers T2 T3 T4 only")
else:
    verdicts.append("FAIL: no matcher covers exactly T2 T3 T4")
dead = [m for m in matchers if not covered(m)]
verdicts.append("OK: no matcher is dead" if not dead else "FAIL: dead matcher " + ", ".join(dead))

for line in verdicts:
    print(line)
sys.exit(1 if any(v.startswith("FAIL") for v in verdicts) else 0)
```

With the reference `hooks.json` the output is the five lines in `exercise.md`. With the first matcher changed to `mcp__memory`, it prints `exact | mcp__memory | (nothing)`, then the verdicts `FAIL: no matcher covers exactly T1 T2` and `FAIL: dead matcher mcp__memory`, and exits 1.

**Reasoning**

| Decision | Reason |
|---|---|
| `mcp__memory__.*` | Contains `.` and `*`, so it is a regular expression. It covers every tool of the `memory` server and, because the plugin tool name starts differently, none of T3 or T4. |
| `mcp__.*__write.*` | One matcher covers all servers, including the plugin server, because the plugin tool's full name also has `__write` after `mcp__`. It is unanchored, so a tool whose name merely contains `__write` also fires. For a block, that errs on the safe side. |
| `exit 2` as the block | The docs say a hook that exits 2 blocks before permission rules are evaluated. It needs no output schema, which the lesson says was only partly verified. |
| A matcher test that is a script | The dead-matcher mistake is silent in Claude Code: no error, no log. An offline check turns it into a visible `FAIL`. |
| Hook plus rule for writes | A rule removes the tool from context and is the primary control. A hook adds argument-level or logging logic. A hook `allow` can never override a deny or ask rule, so the hook can only add a block, never remove one. A hook can run code and look at the call (for example to log or to check arguments), which a rule cannot. |

### C.3 Reference `policy.json` and `try_policy.py`

```json
{
  "allowedMcpServers": [
    { "serverUrl": "https://tickets.example.com/*" },
    { "serverCommand": ["npx", "-y", "@modelcontextprotocol/server-memory@1.2.3"] }
  ],
  "deniedMcpServers": [
    { "serverName": "dangerous-server" }
  ]
}
```

```python
import json

from policy_check import decide

with open("policy.json", encoding="utf-8") as handle:
    policy = json.load(handle)

PINNED = ["npx", "-y", "@modelcontextprotocol/server-memory@1.2.3"]
SERVERS = [
    {"name": "tickets", "url": "https://tickets.example.com/mcp"},
    {"name": "tickets-alt", "url": "https://tickets.example.com:8443/mcp"},
    {"name": "memory-pinned", "command": PINNED},
    {"name": "memory-latest", "command": ["npx", "-y", "@modelcontextprotocol/server-memory"]},
    {"name": "dangerous-server", "url": "https://tickets.example.com/mcp"},
]

for server in SERVERS:
    print(f"{server['name']} | {decide(server, policy)}")
```

Output: the five lines in `exercise.md`.

**Reasoning**

| Decision | Reason |
|---|---|
| `https://tickets.example.com/*` with no port | The docs say this pattern matches port 443 only. `https://tickets.example.com:*/*` would allow any port, which is wider than the requirement. |
| A pinned `serverCommand` | The entry must equal the exact array, so any other version or extra argument fails. This is the documented exact matching. Pinning as a vetting practice is the content team's advice, not a documented recommendation. |
| `serverName` only in the denylist | A name is chosen by the user, so it is not a security control. Use it to block a known label, never to let something in. |
| No `allowManagedMcpServersOnly` in the file | The task was the lists only. In a real rollout you would add it in managed settings so that user and project allowlists are ignored. |

### C.4 Answers for `FINDINGS.md` section 6

1. The audit checks the shape of a file. It cannot tell if a publisher or a package is trustworthy. By hand, check: who publishes the server (a Registry namespace is a hint, not an audit), what its source and tool descriptions say, and what credentials it needs and whether it fetches external content (prompt injection risk). Also start at local scope and allow read-only tools first.
2. Rename the server in a local entry, or use any other label: the name is the user's choice, so `dangerous-server` is bypassed by `harmless-name` (see lab step 18). Match on `serverUrl` or `serverCommand`, which describe what actually runs. For an exclusive setup, `managed-mcp.json`.
3. A stdio server not in the list is blocked: the list has a `serverCommand` entry, so stdio servers must match a command, and a name match no longer counts. If the list had only `serverUrl` entries, a stdio server is blocked too. The managed-mcp page says so: a stdio server needs a `serverCommand` entry, or a `serverName` match when the list has no `serverCommand` entries, and a URL-only list has neither (its "URL-only allowlist" example says "Blocked: no name or command entries to match"). The model prints `BLOCKED (no allowlist entry matches)`. Source: https://code.claude.com/docs/en/managed-mcp
4. A permission rule is the primary control: it is enforced by Claude Code, it removes the tool from context, and it needs no code. It cannot look at arguments for an MCP tool (a settings file skips `mcp__` rules with parentheses). A hook costs a script to write, test and keep, and its matcher mistakes fail silently, but it can run code: log, check arguments, block with exit 2. A hook can never grant what a rule denies: an `allow` from a hook does not override deny or ask rules.
