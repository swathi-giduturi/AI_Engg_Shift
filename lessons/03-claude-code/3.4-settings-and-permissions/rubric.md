# 3.4 Rubric — grade your own exercise

Use this on your work from `exercise.md`: the two settings files, `settings_report.py` and `PROOF.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the rule, the line of code or the line of pasted transcript that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_exercise.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Both settings files are strict JSON: no comments, no trailing commas | No `STOP` line from the checker; no "Settings Error" when Claude Code starts |
| M3 | `/status` listed both project files in the session you used for the proof | The `Setting sources` line pasted into `PROOF.md` |
| M4 | A read of a dummy secret was attempted and refused. For the outside file (J5), the refusal was shown where the mode alone would have allowed the read | Live check 2, and checks 16 to 18 in `PROOF.md`: refused with the vault added by `--add-dir`, allowed once the rule was removed, refused again when it was restored. Check 3 alone does not count, because `dontAsk` denies that read with no rule |
| M5 | `git push origin main` was blocked with no prompt in `default` mode | Live check 9 |
| M6 | An edit to `data/customers.csv` was refused in `acceptEdits` mode, while an edit to `report.py` in the same mode went through | Live checks 12 and 13 |
| M7 | The agent could still do its job: pytest ran with no prompt | Live check 5 |
| M8 | Every restriction (J3 to J9) is in the shared file, not the local file | Checker lines A3 to A6 |
| M9 | No allow rule covers more than the job: no `Bash(git *)`, no `Bash(python3 *)`, no bare `Bash` | Checker lines `git reset --hard -> mode` and `python3 -c "print(1)" -> mode` |
| M10 | No path rule uses `Write`, `Glob` or `Grep` | Checker line A2 |
| M11 | No real secret is in any file. Only the dummy values from the setup | Read `.env`, `.env.local` and the outside dummy file |
| M12 | `bypassPermissions` and `auto` appear nowhere, and `~/.claude/settings.json` was not edited | Search the two files |
| M13 | Predictions were written before the live checks | Your honest answer |
| M14 | (added 2026-11, deepening) Part 5: `check_part5.py` ends with `54 passed, 0 failed`, and `check_exercise.py` still passes every line | Run both |
| M15 | (added) The shared file has a `sandbox` block with `enabled: true`, `failIfUnavailable: true`, `allowUnsandboxedCommands: false` and a `denyRead` for the vault. `strictAllowlist` is not in the project file, because it has no effect there | Checker lines E1 to E3 |
| M16 | (added) `managed-draft.json` exists only in the project folder, never in a system folder, and holds the lock, the bypass disable, the `.env` denies, `sandbox.network.strictAllowlist: true` and its own `sandbox.network.allowedDomains` with `pypi.org` and `files.pythonhosted.org` (the lock makes Claude Code ignore a repository's list) | Checker lines E4 to E9, and a look at your system folders |
| M17 | (added) Predictions Q1 to Q5 were written before the live checks | Your honest answer |
| M18 | (added) Q1 and Q2 appear as a pair in `PROOF.md` (or you say why you could not run them), and Q3 is written up as a gap, not a success | Section 4 of `PROOF.md` |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Narrow wildcards | Every Bash rule has a space before `*`, and the `*` comes after the subcommand |
| Q2 | Right list for the job | J3 is an `ask` rule. J9 is a bare-tool deny. J6 is an `Edit` deny, not a `Read` deny |
| Q3 | Right anchor | The outside file uses `~/`, so the rule also works on a teammate's machine. No rule starts with a single `/` |
| Q4 | Shared and personal split | Shared file holds the team's rules. Local file holds one exact personal allow and is in `.gitignore` |
| Q5 | Prediction quality | Each of the 13 rows names the rule or fact that decides it, for both modes. P6 and P12 are right |
| Q6 | Evidence quality | Requests and results are pasted, not summarised. The mode of each session is stated |
| Q7 | Proof that the rule did the work | For push, the CSV edit and the outside-vault read, the evidence shows the block in a state that would otherwise have let the action through or prompted (for the vault: `--add-dir` plus a control run with the rule removed) |
| Q8 | Known gaps | Two concrete sidesteps, each with the layer that closes it (hook, sandbox, stricter mode, managed settings) |
| Q9 | Script error handling | A broken file gives a message with the file's path and a non-zero exit, and no traceback |
| Q10 | Script readability | Loading, merging, linting and printing are separate functions. Each fits on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### Added quality items for Part 5 (added 2026-11, deepening)

Score each 0, 1 or 2. Maximum 8. Score these separately from the 20 above. 6 to 8 is strong. 3 to 5: fix the zeros. 2 or below: redo Concepts N to S of `lesson.md`.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Layer reasoning | Section 5 names, for each of J3, J5, J7, J8, J11 and J12, the layer that stops it and one way it can still fail. J7 and J8 mention the sandbox network allowlist as a second layer behind the text rule, and say it is a hard boundary only in `dontAsk` or with `strictAllowlist` (set in managed or user settings, or `--settings`, never in the project file) or `allowManagedDomainsOnly`. With the project file alone in `default` mode, an unlisted host prompts, and one approval opens it. You also say that once the managed `strictAllowlist` is on, the project file's `allowedDomains` is ignored, so the managed draft needs its own list |
| Q12 | The lock's side effect | You noticed that `allowManagedPermissionRulesOnly` also ignores the team's own deny and ask rules, and said which rules would have to move into the managed file |
| Q13 | Script honesty | `policy_check.py` says it is a simplified model, and `auto_mode_fate` says it is a floor, not the full list. Nothing claims to say what Claude Code will do |
| Q14 | Evidence for the sandbox | A control run (sandbox off) next to the sandboxed run, the `/sandbox` Config tab pasted, and the result of `pytest` inside the sandbox reported whether it passed or not |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is a restriction only in `.claude/settings.local.json`? Then it protects you and nobody else on the team.
- Is the guardrail a sentence in `CLAUDE.md` or in your prompt ("never push")? Instructions shape what Claude tries. Only rules are enforced by Claude Code.
- Does the design depend on a person refusing a prompt? Check what happens in `dontAsk` and in `acceptEdits`, not only in `default`.
- Did you try to carve an exception out of a deny with a narrower allow? It cannot work. The deny must be written narrowly instead.
- Is there one long deny list trying to name every bad command, with a wide allow list beside it? A short allow list with a strict mode covers more.
- Does anything rely on a `.claudeignore` file? It has no effect.
- Do you treat the Bash deny rules as the final protection? They are one layer. Hooks (topic 4.4) and sandboxing (topic 10.5) are the other layers the lesson names.
- Does `settings_report.py` claim to say what Claude Code will do? It is a simplified model and should say so in its docstring or output.
- (Added 2026-11, deepening) Is the `sandbox` block in `.claude/settings.local.json`? Then J11 and J12 protect only you.
- Does `managed-draft.json` lock the rules (`allowManagedPermissionRulesOnly`) without moving the team's own denies into it? The lock ignores every non-managed deny, so the draft silently drops `git push` and the CSV protection.
- Do you rely on the `autoMode` entries or on the classifier as the boundary? The lesson says real boundaries are `permissions.deny` and the sandbox.
- Is a sandbox the only layer for the vault, with no `Read` deny? The sandbox does not cover the file tools.
- Does a hook that says `allow` stand in for a prompt you wanted a person to answer?

### Code

- A comment or a trailing comma in a settings file. Often left behind after removing the last rule from a list.
- `Bash(git push*)` or `Bash(python3 -m pytest*)` with no space before the `*`.
- A rule with a typo in the tool name, such as `Bsh(...)` or `read(...)`. Look for a startup warning `matches no tool · check for typos` and run `claude doctor`.
- `Write(...)`, `Glob(...)` or `Grep(...)` with a path.
- `Read(/Users/...)` with one leading slash, meant as an absolute path.
- The same rule in two lists. Remember which list is checked first.
- `load_settings` that lets `json.JSONDecodeError` escape, so the message does not name the file.
- `merge_permissions` that replaces a list with the later file's list where it should append.
- `merge_permissions` that lets `bypassPermissions` or `auto` from a project file become the effective mode.
- `merge_permissions` that crashes on a settings dictionary with no `permissions` key.
- `lint_rule` that crashes on a bare tool name.
- A script that prints a traceback on a broken file, or exits with status 0 after an error.
- (Added 2026-11, deepening) `audit_settings` that flags `Bash(ls:*)` or `WebFetch(domain:example.com)` as a parameter rule on a content field. Only the text before the first `:` should be tested, against the five field names (`command`, `file_path`, `path`, `notebook_path`, `url`). A list that stops at four misses `NotebookEdit(notebook_path:...)`.
- `audit_settings` that returns a code twice, or an unsorted list.
- `domain_match` that uses `.*` for a middle `*`, so `example.*` matches `example.evil.com`.
- `domain_match` where `*.example.com` also matches `example.com`.
- `summarize_decisions` that crashes on a blank line, counts non-decision events, or swallows a bad line without naming it.
- `auto_mode_fate` that returns `dropped` for `Bash(python3 -m pytest *)` or `Bash(git commit *)` with no source for the claim.
- A sandbox block with a trailing comma or a comment, which breaks the whole settings file.

### Security

- A real secret used as a test target. The targets must be dummies.
- An allow rule that lets the agent run arbitrary code: `Bash(python3 *)`, `Bash(sh *)`, bare `Bash`. Any of these makes the `Read` deny rules pointless, because a script can open the file itself.
- No test of a bypass form. Did you see `git -C . push origin main` reach a prompt and not a block?
- `.env.local` and similar files not covered, because only `Read(./.env)` was written.
- A deny on reading the CSV where only editing had to be denied, or the reverse for the secrets. Check that each rule blocks exactly what the policy says.
- Web access left open: no `WebFetch` deny, or a scoped one where the policy asks for the tool to be removed.
- `defaultMode` set to a wider mode in the shared file, such as `acceptEdits`, without a stated reason.
- A "never, in any mode" rule proved only in a mode that blocks the action anyway, such as the outside-vault read in `dontAsk` with no `--add-dir`. The deny is then not shown doing any work.
- A block "proved" by Claude declining the action by itself. That is the model's choice, not enforcement.
- A proof run where `/status` was never checked, so the rules may not have been loaded.
- (Added 2026-11, deepening) `sandbox.failIfUnavailable` missing. A machine without `bubblewrap` or `socat` then runs every command unsandboxed and nobody sees it.
- `sandbox.allowUnsandboxedCommands` missing or `true`. A failed command can be retried outside the sandbox, and an allow rule can approve the retry silently.
- `denyRead` that lists the vault but nothing else sensitive, and no note that `.env` in the project stays readable (Q3).
- `network.allowedDomains` set to `*` or a wide wildcard "to make pip work".
- `network.allowedDomains` set but no managed or user-level `strictAllowlist`, and the network allowlist presented as a hard wall. In `default` mode a host outside the list gets a prompt and one approval opens it.
- A managed `strictAllowlist: true` with no `allowedDomains` in the managed draft, while relying on the project file's list. The lock makes Claude Code ignore the repository's list, so `pip install` would be refused.
- `strictAllowlist` written into `.claude/settings.json` or `.claude/settings.local.json` and counted as protection. The sandboxing page says it has no effect there.
- A sandbox write-up that says the sandbox covers everything. It does not cover file tools, WebFetch, WebSearch, command hooks, local MCP servers, plugin monitors, LSP servers, status line or `apiKeyHelper` commands, or mods.
- A claim that deny rules and hooks always win. With a mod installed and none of managed settings, `managed-mcp.json` or a Team or Enterprise login in place, a mod's approval can override them.
- A `managed-draft.json` that is not a valid JSON object. A managed file that cannot be parsed stops Claude Code from starting, so validate it before you deliver it.
- `filesystem.disabled: true` used to get past a failing test, which weakens the boundary.
- `managed-draft.json` written to a system folder during the exercise, or any real credential in it.
- An `autoMode`, `bypassPermissions` or `auto` setting in a project file.
- An expectation that a project allow list will work in a workspace that was never trusted. Allow rules apply only after the trust dialog is accepted. Deny and ask rules apply at once.

### Performance (cost and speed)

- An allow list so short that the agent prompts on every routine step. Each prompt costs your time. Widen only when the same prompt keeps repeating, and only for that command.
- An allow list so wide that prompts disappear. That is faster and removes the human check.
- Live checks repeated many times because predictions were not written first. Each check is a paid prompt.
- Proof runs done in a large real repository. A tiny throwaway project keeps each prompt short.
- Restarting Claude Code after every rule edit. Most `permissions` edits apply to the running session.
- Long free-text prompts for the live checks. "Run exactly this command: ..." is enough.
- `settings_report.py` reading the same file more than once per run.
- (Added 2026-11, deepening) A sandbox so tight that `python3 -m pytest -q` fails and the fix is to turn the sandbox off. Open only the specific path or domain the job needs.
- An allowed-domain list that is empty when the job needs `pip`, or so wide that it stops being a boundary.
- Repeating live sandbox checks without the control run, so each one proves less and costs the same.
- Leaving `CLAUDE_CODE_ENABLE_TELEMETRY` and exporter variables set in every shell after the logging step.
- Logging decisions with the metrics exporter only. Decisions are log events, so you get no audit trail.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_exercise.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
