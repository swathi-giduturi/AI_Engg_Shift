# 5.2 Rubric — grade your own exercise

Use this on your `work/exercise/` folder from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of a file or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_config.py` ends with `All checks passed.` | Run it |
| M2 | Both servers are in project scope, in `.mcp.json` in the project root, named `memory` and `tickets` | Check A1; `ls -a` shows the file |
| M3 | The remote entry has `"type": "http"` | Check A4 |
| M4 | No secret is in any file. The token is referred to as `${TICKETS_API_TOKEN}` only | Check A6; read all four files |
| M5 | `tools.txt` lists every tool the Inspector printed, spelt the same, each marked `read` or `write` | Live check 2d |
| M6 | A `read` tool ran in a live session with no prompt | Your note in `FINDINGS.md` section 2 |
| M7 | A `write` tool was asked for in a live session and did not run | Your note in `FINDINGS.md` section 2 |
| M8 | Every `tickets` tool is denied by a rule scoped to that one server | Check C7, C8 |
| M9 | `memory` reached `✔ Connected` after approval | Pasted `claude mcp list` output |
| M10 | The planted wrong-package fault was traced to its cause with the fix loop, and the step that exposed it is named | `FINDINGS.md` sections 1 and 3 |
| M11 | Limits are set by permission rules, not by CLAUDE.md text | Read your folder |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Narrow allow | Read tools are allowed by literal name or by a tight prefix glob. A new tool is not allowed unseen (check C6) |
| Q2 | Explicit deny for writes | Each write tool has a deny rule with the full name copied, not retyped. None relies on "it is just not allowed" |
| Q3 | Inventory judgement | Each `read` / `write` mark can be defended from the tool's description. Doubtful tools are marked `write` |
| Q4 | Variable design | Defaults where a default is safe (URL, package). No default for the token. No credential variable name used (check A8) |
| Q5 | Timeout | The unfinished remote server has a per-server `"timeout"` (check A7) and you can say what it overrides |
| Q6 | Status evidence | All three moments are recorded with real output, and each status is explained in one sentence |
| Q7 | Runbook | Five steps in the lesson's order, commands that can be pasted, and what each step rules in or out |
| Q8 | Server versus configuration | The runbook says how to tell a server fault from a Claude Code configuration fault |
| Q9 | Who gets what | Covers sharing, approval, each person's variables, and the `claude -p` difference |
| Q10 | Known gaps | At least two real limits, stated plainly |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is either server in the wrong scope? A local-scope `memory` on your machine makes everything work for you and for nobody else.
- Do you also have a local-scope or user-scope server named `memory` or `tickets`? Then your session uses that entry, whole, and your project entry was never tested. `claude mcp get memory` shows which entry you have.
- Do the rules live in `.claude/settings.json` (shared), or in `.claude/settings.local.json` (yours only)? The team needs the shared file.
- Does anything depend on the approval question as a safety step? A `claude -p` run or an Agent SDK run skips it.
- Is the allow-all-deny-some shape used (`mcp__memory__*` plus denies)? That is the loose way round. A new write tool would run unseen.
- Did you assume the offline checker is proof? It is a model of the documented behaviour. Only a live refusal is proof.
- Does your write-up say what must change when the `tickets` server becomes real?

### Code

- One underscore where two are needed, in either position: `mcp_memory__x` or `mcp__memory_x`.
- A tool name retyped by hand, when it should be copied from `/mcp` or the Inspector.
- An unanchored allow glob: `"*"` or `"mcp__*"`. It is skipped and approves nothing.
- A broad deny (`"mcp__*"` or `"mcp__memory__*"`) with allow rules meant as exceptions. Deny is checked first, so the exceptions never apply.
- A `url` with no `type`. The entry is treated as stdio and skipped.
- An `mcp__` rule with parentheses. It is skipped, and shows in the invalid-settings dialog and in `claude doctor`.
- A variable with no default where a default was safe, so the file breaks for a teammate who set nothing.
- Invalid JSON: a trailing comma, a missing quote, a comment inside the file.
- `"timeout"` written in seconds (`10`) and not milliseconds (`10000`).
- A rule that names a server you have since renamed.

### Security

- A token, key or password typed into `.mcp.json`, `settings.json`, `FINDINGS.md` or a shell script.
- A default value for the token variable.
- A credential variable name (`ANTHROPIC_API_KEY`, `NPM_TOKEN` and the others listed in the lesson) reused for this server. It expands as empty toward a remote server, and reusing one system's key for another is poor practice anyway.
- A write tool marked `read` because its name sounded harmless. Did you read each description?
- Write tools left to prompt, with no deny rule. A prompt can be approved by mistake.
- The server added before you read what it does. A stdio server is code running with your rights. A remote server receives your prompts and data.
- Pasted debug-log or terminal output in `FINDINGS.md` that shows more than you meant to share. Read what you pasted.
- A misspelt package name of your own invention run with `npx -y`. It downloads and runs whatever has that name.
- A "tell Claude not to use X" line in CLAUDE.md offered as a limit. It changes no rule.

### Performance (cost and speed)

- No `"timeout"` on a server that may hang, so a slow call can hold up a session.
- A slow-starting server and no thought given to `MCP_TIMEOUT`, the start-up timeout.
- Servers left connected that the task does not need. A deny rule removes tools from Claude's context; an unneeded server that is merely allowed keeps its tools there.
- The `tickets` entry left enabled while it cannot connect. A first connection that fails with a temporary error is retried up to three times. Switching the server off in `/mcp` is the tidy state until it exists.
- No thought given to large results. A result over 25,000 tokens, or text over 50,000 characters, is saved to a file and Claude receives only the file path.
- Every tool allowed without a prompt "to save time", when only two or three are used.

---

## 4. After grading

1. Fix every must-have gap, re-run `check_config.py`, and repeat the live proof for anything you changed.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.

---

## 5. Part B grading (added 2026-11, deepening)

Use this on the files from exercise Part B: `audit_mcp.py`, `hooks.json`, `check_hooks.py`, `policy.json`, `try_policy.py` and `FINDINGS.md` section 6. Grade the part A items above separately.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| MB1 | `audit_mcp.py sample.mcp.json` prints exactly the nine lines and the summary `3 FAIL, 6 WARN`, and exits 1 | Run it, then `echo $?` |
| MB2 | `audit_mcp.py` on your Part A file prints 2 WARN lines and `0 FAIL, 2 WARN`, exit 0. A missing file gives one line and exit 2, with no traceback | Run all three |
| MB3 | The audit parses the JSON. It does not search the raw text | Read the code |
| MB4 | `check_hooks.py` prints the five stated lines for your `hooks.json`, and prints a `FAIL` and exits 1 when the first matcher is changed to `mcp__memory` | Run both |
| MB5 | The block hook uses a matcher with a `.` or `*`, not a bare server name. You can say that `hooks.json` is an offline test file and live hooks go in `settings.json` | Read `hooks.json` |
| MB6 | `try_policy.py` prints the five stated lines | Run it |
| MB7 | `policy.json` has no `serverName` entry in the allowlist, and `policy.json` is not in a system path | Read it, `ls` |
| MB8 | `FINDINGS.md` section 6 answers all four questions, and says that a stdio server under a URL-only list is blocked (no `serverCommand` entry and no `serverName` match to rely on; managed-mcp "URL-only allowlist" example) | Read it |

### Quality items

Score each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Severity matches the product | `UNSET_VAR` is a warning because the server still loads. `NO_TYPE` is a failure because the entry is skipped. You can say why for each |
| QB2 | No invented rules | The audit uses only `.` and space for rule-name cleaning, and does not claim a full character list |
| QB3 | Dead-matcher check | The checker catches a matcher that hits nothing, and you ran it against the `mcp__memory` trap |
| QB4 | Layering | Your answer says rule first, hook second, and why a hook `allow` cannot undo a deny |
| QB5 | Allowlist key choice | Allowlist uses `serverUrl` and `serverCommand` and explains why `serverName` is weak |
| QB6 | Honest limits | Says the audit checks shape, not trust, and that the policy model is not Claude Code |

### Gaps to look for

**Architecture**

- A hook used as the only control for write tools, with no deny rule behind it.
- A policy that relies on `serverName` to let servers in.
- No plan for servers that arrive by other routes: other scopes, plugins and claude.ai connectors. Reading `.mcp.json` does not show them.
- A design that assumes `managed-mcp.json` can be delivered through server-managed settings. It cannot.
- No answer for the stdio-with-only-URL-entries case, or an answer other than the documented one (a stdio server is blocked: no name or command entries to match).

**Code**

- `audit_mcp.py` crashes on a missing file, on invalid JSON, or on an entry that is not an object.
- UNSET_VAR reported for variables that have a `:-default`, or reported twice for the same name.
- Matcher logic that treats every matcher as a regex. A bare `mcp__memory` would then match every `mcp__memory__...` tool by substring search, hiding the trap. The exact-string rule must be implemented.
- A regex that anchors differently from the docs (the hook regex is unanchored).
- Output that differs from the stated lines by a space or a word: compare character by character.

**Security**

- A real token typed into a sample file or into `FINDINGS.md`.
- Treating `hooks.json` as a live config file. Per the debug-your-config page, project and user hooks go under the top-level `hooks` key in `settings.json`; only plugins load `hooks/hooks.json`. Your `hooks.json` is an offline test file.
- A hook command that sends data over the network or runs a downloaded script. The hooks here only append to a log or `exit 2`.
- Trusting a server because its name is on the allowlist.
- Treating a clean audit as a vetting result.

**Performance**

- A `PreToolUse` hook that does slow work on every call to a busy server. It runs for every matching call.
- A matcher so wide (for example `.*`) that it runs the hook for every tool of every server.
- Keeping every server's tools loaded upfront. Run `/context` and consider tool search or `alwaysLoad` only for the server that needs it.
- No thought for the 4,096-character cut on server instructions and upfront tool descriptions.
