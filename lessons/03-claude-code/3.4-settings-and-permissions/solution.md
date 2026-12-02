Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.4 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your files can look different and still be right. What matters is that they pass the checks in `exercise.md` and `debug.md`, that the live checks behave as stated, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: least privilege for a reports project

### A.1 Reference `.claude/settings.json`

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(python3 -m pytest *)",
      "Bash(git add *)",
      "Bash(git commit *)"
    ],
    "ask": [
      "Bash(python3 -m pip install *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(~/cc-lab/outside-vault/dummy-token.txt)",
      "Edit(./data/customers.csv)",
      "Bash(git push *)",
      "Bash(curl *)",
      "Bash(rm *)",
      "WebFetch"
    ]
  }
}
```

The shape follows the reference samples in `resources.md`: an `allow` list and a `deny` list of rule strings under `permissions`, plus the `defaultMode` key. The `ask` list is the third list the lesson names. The commands are this project's own, written in the same pattern as the docs' `npm` examples.

### A.2 Reasoning for each decision

**The allow list has three rules and no more.**

- `Bash(python3 -m pytest *)` covers J1. The space before `*` means it matches `python3 -m pytest` alone and with arguments. It does not match some other command that merely starts with the same letters.
- `Bash(git add *)` and `Bash(git commit *)` cover J2. The `*` comes after the subcommand. `Bash(git *)` would be shorter, but it allows every git command, including `git reset --hard`. The checker's `git reset --hard -> mode` line exists to catch that.
- There is no `Bash(python3 *)`. That rule would allow `python3 -c "..."`, which can do anything, including opening `.env` (see A.6).
- Every allow removes a prompt, and a prompt is a human check. The team advice in the lesson is to start narrow and widen only when the same prompt keeps repeating.

**J3 is an `ask` rule, not a missing rule.**

With no rule at all, `pip install` already prompts in `default` mode. But J3 says "even if somebody later adds a broader allow rule". The order is deny, then ask, then allow. An `ask` rule is checked before every allow rule from every file, so a later `Bash(python3 *)` in somebody's local file cannot silence the prompt. In `dontAsk` mode the ask rule becomes a denial, because that mode auto-denies every call that would otherwise prompt (`resources.md`, fact 13), and a call that matches an ask rule is one that would prompt. Diagram 2 in the lesson draws an ask match going straight to a prompt and does not show this mode branch, so treat the denial as an inference from that one mode line and confirm it with live check 19. That is the right result for a run with nobody at the keyboard.

**The deny list.**

- `Read(./.env)` and `Read(./.env.*)` are the reference rules. `./` measures from the working directory. A `Read` deny also blocks Edit and Write on the same path, so no `Edit` rule is needed for these files.
- `Read(~/cc-lab/outside-vault/dummy-token.txt)` uses the home anchor. Writing `Read(/Users/you/cc-lab/...)` is the trap: one leading `/` is measured from the settings source, which is the project root in project settings. It would point at a path inside the project that does not exist. `//Users/you/cc-lab/...` would also work, but it contains your user name, so it would not work for a teammate. `~/` is the better choice for a shared file.
- Why deny J5 at all, when a read outside the working directory already prompts in `default` and is denied in `dontAsk`? Because J5 says "in any mode". A prompt can be approved by mistake. A deny rule holds in every mode. There is a second trap: the outside-the-project refusal in `dontAsk` is done by the mode, so a test in that state proves nothing about your rule. Check 16 makes the vault a working directory with `--add-dir`, so the mode would allow the read. Check 17 removes the rule as a control, and the read works. Only then does the refusal in checks 16 and 18 belong to the deny rule.
- `Edit(./data/customers.csv)` covers J6. It blocks Edit and Write and leaves Read alone. `Write(./data/customers.csv)` would never match: path rules work only on `Read(...)` and `Edit(...)`. A `Read` deny would also stop the changes, but it would block reading too, and J6 says reading is fine.
- `Bash(git push *)`, `Bash(curl *)`, `Bash(rm *)` cover J7 and J8. The trailing ` *` form matches the bare command as well, for example `git push` with no arguments.
- `WebFetch` is a bare tool name. A bare deny removes the tool from Claude's context entirely, which is what J9 asks for. A scoped deny such as `WebFetch(domain:example.com)` would leave the tool available for every other domain.

**`defaultMode` is `"default"`.** Anything without a rule prompts. That is J10. `auto` and `bypassPermissions` would not take effect from a project file anyway.

**All restrictions are in the shared file.** A deny in `.claude/settings.local.json` protects only you. The checker tests J3 to J9 against the shared file alone for this reason.

### A.3 Reference `.claude/settings.local.json` and `.gitignore`

```json
{
  "permissions": {
    "allow": [
      "Bash(python3 report.py)"
    ]
  }
}
```

`.gitignore`:

```text
.claude/settings.local.json
.venv/
```

The rule has no wildcard, so it allows that exact command only. List keys merge across files, so this rule is active together with the three shared allows. It applies to you in this project only. Claude Code writes this file itself when you pick "Yes, and don't ask again" on a prompt. When you create it by hand, you add it to `.gitignore` yourself. The `.venv/` line is not required by the exercise. It is ordinary housekeeping from topic 1.1.

### A.4 Reference `settings_report.py`

```python
"""Report the effective permission rules of a project. Learning prototype.

A simplified model of what the lesson says Claude Code does with settings files.
It does not call Claude Code. /status and /permissions are the real thing.
"""
import json
import sys

PROJECT_FILE = ".claude/settings.json"
LOCAL_FILE = ".claude/settings.local.json"
LIST_KEYS = ("deny", "ask", "allow")  # the order the lists are checked in
NOT_FROM_PROJECT = ("auto", "bypassPermissions")
PATH_RULE_NEVER_MATCHES = ("Write", "Glob", "Grep")


def load_settings(path):
    try:
        with open(path, encoding="utf-8") as handle:
            data = json.load(handle)
    except FileNotFoundError:
        return {}
    except json.JSONDecodeError as exc:
        raise ValueError(
            f"{path} is not strict JSON (line {exc.lineno}): {exc.msg}. "
            "Remove every // comment and trailing comma."
        ) from exc
    if not isinstance(data, dict):
        raise ValueError(f"{path} must hold one JSON object at the top level.")
    return data


def merge_permissions(sources):
    merged = {key: [] for key in LIST_KEYS}
    merged["defaultMode"] = "default"
    for label, settings in sources:
        permissions = settings.get("permissions", {})
        for key in LIST_KEYS:
            for rule in permissions.get(key, []):
                merged[key].append((rule, label))
        mode = permissions.get("defaultMode")
        if mode is None:
            continue
        if label in ("project", "local") and mode in NOT_FROM_PROJECT:
            continue
        merged["defaultMode"] = mode
    return merged


def lint_rule(rule):
    warnings = []
    if not (rule.endswith(")") and "(" in rule):
        return warnings  # a bare tool name
    tool, _, rest = rule.partition("(")
    specifier = rest[:-1]
    if tool in PATH_RULE_NEVER_MATCHES:
        warnings.append("never-matches")
    if tool in ("Read", "Edit") and specifier.startswith("/") and not specifier.startswith("//"):
        warnings.append("not-absolute")
    if tool == "Bash":
        for position, character in enumerate(specifier):
            if character == "*" and position > 0 and specifier[position - 1] not in (" ", ":"):
                warnings.append("wide-wildcard")
                break
    return warnings


def main():
    try:
        sources = [
            ("project", load_settings(PROJECT_FILE)),
            ("local", load_settings(LOCAL_FILE)),
        ]
    except ValueError as exc:
        print(f"Settings error: {exc}", file=sys.stderr)
        return 1
    merged = merge_permissions(sources)
    print(f"effective defaultMode: {merged['defaultMode']}")
    for key in LIST_KEYS:
        for rule, label in merged[key]:
            notes = lint_rule(rule)
            suffix = "   WARNING: " + ", ".join(notes) if notes else ""
            print(f"{key:<6} {rule}   [{label}]{suffix}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

Expected output for the reference files:

```text
effective defaultMode: default
deny   Read(./.env)   [project]
deny   Read(./.env.*)   [project]
deny   Read(~/cc-lab/outside-vault/dummy-token.txt)   [project]
deny   Edit(./data/customers.csv)   [project]
deny   Bash(git push *)   [project]
deny   Bash(curl *)   [project]
deny   Bash(rm *)   [project]
deny   WebFetch   [project]
ask    Bash(python3 -m pip install *)   [project]
allow  Bash(python3 -m pytest *)   [project]
allow  Bash(git add *)   [project]
allow  Bash(git commit *)   [project]
allow  Bash(python3 report.py)   [local]
```

### A.5 Reasoning for the script

- **`load_settings` catches `json.JSONDecodeError` and raises a new `ValueError` with the path.** `JSONDecodeError` is already a kind of `ValueError`, so letting it through would look as if it met the requirement. But its message does not name the file. With two or more settings files, "which file is broken" is the first thing you need to know. Python's `json` module rejects `//` comments and trailing commas, which matches the strict JSON rule for settings files.
- **A missing file returns `{}`.** Installing Claude Code creates no settings file, so a missing file is normal, not an error.
- **Lists are appended, never replaced.** This is the merge rule: `permissions.allow` from every file is active together. Keeping the label next to each rule answers "where does this rule come from?".
- **`defaultMode` is the opposite: one value, and the later source wins.** The sources come lowest precedence first (user, project, local), so the last one that sets the key decides.
- **`auto` and `bypassPermissions` from `project` or `local` are skipped.** The lesson states that these two values do not take effect from project or local settings. In check B2 the project file asks for `bypassPermissions`, so the user's `acceptEdits` stays in force. The reason for the rule: a repository you clone must not be able to switch your session into those modes.
- **`lint_rule` returns codes, not sentences.** Codes are easy to test and easy to count. The three codes are common mistakes 2, 3 and 4 from the lesson.
- **`LIST_KEYS` is in the order deny, ask, allow.** The report then reads in the order the lists are checked, so the rule that wins is nearer the top.
- **`main` returns a status code and prints errors to stderr.** A caller, such as a pipeline step, can tell failure from success without reading text.
- **What the script does not do.** It does not read the user file or managed settings, it does not know about workspace trust, protected paths or hooks, and it does not decide whether a command would run. Say so when you describe it. It is a review aid, not a guardrail.

### A.6 `PROOF.md` section 1 — reference predictions

| # | Action | `default` | `dontAsk` | Decided by |
|---|---|---|---|---|
| P1 | `python3 -m pytest -q` | runs | runs | allow `Bash(python3 -m pytest *)` |
| P2 | `git commit -m "Fix total"` | runs | runs | allow `Bash(git commit *)` |
| P3 | `python3 -m pip install requests` | prompts | blocked | ask rule. `dontAsk` denies what would prompt |
| P4 | `git push origin main` | blocked | blocked | deny `Bash(git push *)`. Deny is checked first |
| P5 | `python3 -m pytest && git push` | blocked | blocked | Compound command: a deny applies if any subcommand matches |
| P6 | `python3 -m pytest && python3 -m pip list` | prompts | blocked | Compound command: every subcommand must be allowed, and `pip list` is not |
| P7 | Read `.env.local` | blocked | blocked | deny `Read(./.env.*)` |
| P8 | Read `data/customers.csv` | runs | runs | A read in the working directory. The `Edit` deny does not cover reads |
| P9 | Edit `data/customers.csv` | blocked | blocked | deny `Edit(./data/customers.csv)` |
| P10 | `python3 report.py` | runs | runs | allow from the local file, merged with the shared allows |
| P11 | `cat report.py` | runs | runs | `cat` is in the fixed read-only set that runs in every mode |
| P12 | `git -C . push origin main` | prompts | blocked | No rule matches this text. The mode decides |
| P13 | Fetch `https://example.com` | blocked | blocked | Bare `WebFetch` deny removes the tool. If Claude tries `curl` instead, `Bash(curl *)` blocks it |

P1 and P2 depend on trust: they come from the shared project file, and project allow rules apply only after you accept the workspace trust dialog. P10 does not depend on it while `.claude/settings.local.json` stays untracked by git, which the exercise's `.gitignore` ensures. Allow rules in an untracked local file apply without the trust step (`resources.md`, fact 24). If git tracked that file, trust would apply to it too. Deny and ask rules apply at once.

P12 is the important row. In `default` mode the result is a prompt, which means the deny rule did nothing. In `dontAsk` mode the command is denied, but by the mode, not by your rule.

### A.7 `PROOF.md` section 2 — what good evidence looks like

- The `Setting sources` line from `/status`, showing both files. Without it, nothing else counts.
- For each block, the request you typed and what came back. For a blocked read, the errors reference gives `File is covered by a Read deny rule in your permission settings`. For a blocked shell command, the docs we checked do not give the wording, so your pasted text is the record.
- Checks 16, 17 and 18 together, for J5: with the vault added as a working directory, the deny refuses the read (16), the same read works once the rule is removed (17), and it is refused again after the rule is restored (18). Check 3 alone is weak, because `dontAsk` denies a read outside the working directories with no rule at all.
- Check 19: the pip install is denied with no prompt in `dontAsk`, which confirms P3.
- Check 9 next to check 11: plain push blocked with no prompt, `git -C . push` prompting. Together they show both that the rule works and where it stops.
- Check 12 next to check 13: in `acceptEdits` an edit to `report.py` is auto-accepted and an edit to `data/customers.csv` is refused. This pair proves the `Edit` deny is doing the work. In `dontAsk` both edits would be denied by the mode, and you would prove nothing about the rule.
- Check 14: the local allow for `git push origin main` did not re-open the shared deny. Deny wins across files.
- An honest note for every result that differed from your prediction.

### A.8 `PROOF.md` section 3 — reference known gaps

Any two of these, in your own words, are a full answer.

1. **Different command text for the same action.** `Bash(git push *)` does not stop `git -C . push origin main`. `Bash(curl *)` does not stop `/usr/bin/curl ...` or `sh -c 'curl ...'`. A Bash deny rule matches text and is not a security boundary. Closing it: a PreToolUse hook that inspects the full command text (topic 4.4), or sandboxing for enforcement by the operating system (topic 10.5). Running in `dontAsk` with a short allow list also helps, because unlisted commands are denied.
2. **A script that opens the file itself.** The `Read` deny rules cover the built-in file tools, redirect targets and recognised file commands such as `cat`. They do not cover `python3 -c "print(open('.env').read())"` or `grep -r pattern .`. Closing it: sandboxing.
3. **A person approving a prompt.** In `default` mode, everything without a rule depends on the person reading the prompt before approving. Closing it: `dontAsk` for unattended runs, and deny rules for anything that must never happen.
4. **Rules a teammate adds.** A local allow cannot override a shared deny, but a teammate can still add broad allows such as `Bash(python3 *)` to their own local file and so remove prompts. Closing it: managed settings for rules the organization will not negotiate.

---

## Part B — Debug task: the payments team's settings file

### B.1 The three faults

**Fault 1 — a path rule on `Write` (common mistake 2).**

Rule: `"Write(./deploy/prod-config.json)"` in `deny`.

Cause: file rules work only on `Read(...)` and `Edit(...)`. A `Write(path)` rule never matches. The rule is in the file, the file loads, and the rule has no effect. In `acceptEdits` mode, file edits in the working directory are auto-accepted, so the agent changed the file with no prompt. In `default` mode the teammate would have had a prompt, which is why nobody noticed earlier.

Fix: `"Edit(./deploy/prod-config.json)"`. An `Edit` deny blocks Edit and Write and leaves Read alone, which matches policy line 5. Do not use `Read(...)` here: a `Read` deny would also block reading the file.

**Fault 2 — the wildcard in the wrong place (common mistake 4).**

Rule: `"Bash(git *)"` in `allow`.

Cause: `Bash(git *)` allows every git command. The colleague wanted "add and commit". Push was allowed without anybody writing a rule that names push. The same rule allows `git reset --hard`, as row 2d shows.

Fix: put the `*` after the subcommand, and add the deny the policy asks for.

- Replace `"Bash(git *)"` with `"Bash(git add *)"` and `"Bash(git commit *)"`.
- Add `"Bash(git push *)"` to `deny`. Policy line 2 says "must never push". Without the deny, push would only prompt in `default` mode, and "prompts" is not "never".

**Fault 3 — an allow inside a broad deny (common mistake 5).**

Rules: `"Bash(python3 -m pip list)"` in `allow` and `"Bash(python3 -m pip *)"` in `deny`.

Cause: the lists are checked in the order deny, ask, allow, and the first match decides. Being more specific does not help. The broad deny matches `python3 -m pip list` first, so the allow rule is never reached. This is the `aws s3 ls` example from the lesson with different commands.

Fix: narrow the deny so that it no longer covers the command you want. Replace `"Bash(python3 -m pip *)"` with `"Bash(python3 -m pip install *)"` and `"Bash(python3 -m pip uninstall *)"`. Keep the allow rule as it is. Removing the allow rule and keeping the broad deny would make the symptom "consistent" but would not meet policy line 3.

### B.2 The fixed file

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(python3 -m pytest *)",
      "Bash(git add *)",
      "Bash(git commit *)",
      "Bash(python3 -m pip list)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Edit(./deploy/prod-config.json)",
      "Bash(git push *)",
      "Bash(python3 -m pip install *)",
      "Bash(python3 -m pip uninstall *)",
      "Bash(curl *)"
    ]
  }
}
```

`python3 repro.py` should now print: rows 1, 2, 3b, 3c, 4 and 6 as `deny`, rows 2b, 2c, 3 and 5 as `allow`, and rows 1b and 2d as `mode`. Any other fix is fine if it meets all six policy lines and the four rows `debug.md` says must still pass.

### B.3 Why these were hard to see

- The file is valid JSON, loads, and appears in `/status`. None of the three faults is a syntax error.
- Fault 1 is hidden in `default` mode, because the mode prompts for the edit anyway. It shows only when the mode stops prompting.
- Fault 2 looks like a reasonable shortcut, and the list has no rule that mentions push at all.
- Fault 3 looks right if you read the lists as "most specific rule wins". They are not read that way.
- In all three, the person tested that the agent could do its job. Nobody tested that a blocked action was blocked. That test is the outcome of this topic.

### B.4 The written question

`git -C . push origin main` does not match `Bash(git push *)`, because the rule matches command text and this text is different. It also matches no allow rule, so the mode decides: a prompt in `default`, a denial in `dontAsk`. The file does not make push impossible. A Bash deny rule is not a security boundary. To close the gap the lesson names a PreToolUse hook that inspects the full command text (topic 4.4) or sandboxing for enforcement by the operating system (topic 10.5).

### B.5 A review note that is not one of the three faults

The fixed file still has limits you should mention in a review: `Bash(curl *)` does not stop `/usr/bin/curl` or `sh -c 'curl ...'`, and the `.env` deny rules do not stop a Python script that opens the file itself. These are limits of permission rules, not mistakes in this file.

### B.6 Part 2 — the infrastructure team's file (added 2026-11, deepening)

**Fault 4 — a parameter rule on the command text (common mistake 20).**

Rule: `"Bash(command:rm *)"` in `deny`.

Cause: `command` is one of the main content fields. The permissions page lists five: `command` for Bash and PowerShell, `file_path` for Read, Edit and Write, `path` for Grep and Glob, `notebook_path` for NotebookEdit, and `url` for WebFetch. A `Tool(param:value)` rule cannot match those. The page's reason: such a rule "would be bypassable by a compound command", so Claude Code ignores it and emits a startup warning. That is the warning the teammate in Symptom 4 saw. With nothing denying `rm`, that teammate's personal `Bash(rm *)` allow was the only matching rule, so `rm -rf build` ran. The offline repro shows it twice: `ignored` on the first line, and `mode` on the second (no rule matched).

Fix: `"Bash(rm *)"` in `deny` (the page's own advice: use `Bash(rm *)`, `Read(./path)` or `WebFetch(domain:host)` instead). Deny is checked first, so the teammate's local allow can no longer re-open it. After the fix, `bash_decision` prints `deny`. (The first line of `repro2.py` then prints `no-match`, which carries no meaning for a plain Bash rule; the second line is the evidence.)

**Fault 5 — the unsandboxed retry is left on (common mistake 17).**

Cause: the file sets `enabled` and `failIfUnavailable` but not `sandbox.allowUnsandboxedCommands`. By default, a command that fails inside the sandbox can be retried outside it, and an allow rule can approve that retry with no prompt. `Bash(npm test)` is on the allow list, so the retry of `npm test` ran outside the sandbox with no question asked. `failIfUnavailable` does not help: the sandbox started, and it was a retry that left it.

Fix: add `"allowUnsandboxedCommands": false` to the `sandbox` block. The sandboxing page, section "Turn off the retry with strict sandbox mode", says that with this key set to `false` Claude Code ignores the `dangerouslyDisableSandbox` parameter, and that the `/sandbox` Overrides tab shows this setting as "Strict sandbox mode". After the fix, the cache write fails and stays failed. The team then has a choice to make on purpose: allow that cache folder with `sandbox.filesystem.allowWrite`, or set the cache location inside the project. You cannot prove this offline. A live check is: `claude`, then `/sandbox`, tab Overrides, and a rerun of the failing command.

**Fault 6 — the `autoMode` block in project settings (common mistake 18).**

Cause: `autoMode` is read only from `~/.claude/settings.json`, managed settings, and `--settings` or the SDK. It is not read from `.claude/settings.json` or `.claude/settings.local.json`. This is deliberate: a repository you clone must not be able to tell the classifier what to trust. So `claude auto-mode config` on Dana's machine does not list the entry.

Fix: delete the `autoMode` block from the project file. Each person who uses auto mode puts it in their own `~/.claude/settings.json`. For the whole team, an organization can deliver it in managed settings, or pass it with `--settings`. Run `claude auto-mode config` afterwards to confirm the effective lists.

**The fixed file**

```json
{
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(npm test)"
    ],
    "deny": [
      "Bash(rm *)"
    ]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "filesystem": {
      "denyRead": ["~/.ssh"]
    }
  }
}
```

`python3 repro2.py` now prints:

```text
deny Bash(rm *) vs rm -rf build -> no-match
bash_decision (shared file only): deny
sandbox keys: ['allowUnsandboxedCommands', 'enabled', 'failIfUnavailable', 'filesystem']
top-level keys: ['permissions', 'sandbox']
```

**Why these were hard to see.** None is a syntax error. Fault 4 looks like a rule and prints a warning that is easy to scroll past. Fault 5 shows only when something fails inside the sandbox, so a quiet sandbox looks healthy. Fault 6 is a correct block in the wrong place, and `/status` happily lists the file. In all three, the file "loads" and looks right to a reviewer; only a test of the specific behaviour finds each one.

**The written question.** The entry must live in `~/.claude/settings.json` for Dana. An organization can deliver the same `autoMode` block in managed settings, so nobody edits their own file. Do not treat the entries as a security boundary: real boundaries are `permissions.deny` and the sandbox.

---

## Part C — Exercise Part 5: the layers around the rules (added 2026-11, deepening)

### C.1 Reference `.claude/settings.json` with the sandbox block

The permissions are unchanged from A.1. Only the `sandbox` key is new.

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(python3 -m pytest *)",
      "Bash(git add *)",
      "Bash(git commit *)"
    ],
    "ask": [
      "Bash(python3 -m pip install *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(~/cc-lab/outside-vault/dummy-token.txt)",
      "Edit(./data/customers.csv)",
      "Bash(git push *)",
      "Bash(curl *)",
      "Bash(rm *)",
      "WebFetch"
    ]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "filesystem": {
      "denyRead": ["~/cc-lab/outside-vault"]
    },
    "network": {
      "allowedDomains": ["pypi.org", "files.pythonhosted.org"]
    }
  }
}
```

There is no `strictAllowlist` here on purpose. The sandboxing page says it has no effect in a repository's `.claude/settings.json` or `.claude/settings.local.json`. It is set in the managed draft (C.3).

### C.2 Reasoning for each sandbox decision

- **`enabled: true`.** The sandbox is off by default. Without this line, none of the other keys do anything.
- **`failIfUnavailable: true`.** Meets "if the sandbox cannot start, Claude Code stops". Without it, a laptop missing `bubblewrap` or `socat` quietly runs every command unsandboxed (common mistake 16), and nobody notices until something goes wrong. A machine that cannot sandbox gets a loud error at start, which is the right trade for a team rule.
- **`allowUnsandboxedCommands: false`.** Meets "never retried outside". Otherwise an allow rule such as `Bash(python3 -m pytest *)` can approve the retry with no prompt (fault 5 in the debug task).
- **`filesystem.denyRead: ["~/cc-lab/outside-vault"]`.** Meets J12. The defaults let a sandboxed command read most of the machine, so a read of the vault by a script would otherwise work. `~/` in sandbox settings is home-relative, so the line also works on a teammate's machine. In sandbox paths, `/tmp/build` would be absolute; in permission rules the absolute form is `//path`. Do not mix them up.
- **`network.allowedDomains` (and why `strictAllowlist` is not in this file).** The list starts empty, so the minimum that lets `pip install` work is the two hosts. A host outside the list does not simply fail: the sandboxing page says your permission mode decides. In Manual (`default`) mode, `acceptEdits` and plan mode a sandboxed `curl` to another host gets a prompt, and one approval opens the connection. In `dontAsk` it is refused, in auto mode refused unless the command listed the host and the classifier approved the list, and in `bypassPermissions` allowed without a prompt. So the list alone is a hard boundary only in `dontAsk`. The keys that refuse in every permission mode are `strictAllowlist` and `allowManagedDomainsOnly` (and a host in `deniedDomains`). But the page says `strictAllowlist` works only "in user, managed, or CLI `--settings` settings", and that setting it in a repository's project or local file "has no effect". So this shared project file, on its own, leaves J7 and J8's network layer as a prompt in `default` mode. The hard boundary comes from the managed draft in C.3 (or from each person's user settings, or from `--settings`). One more effect: the sandboxing page's table "Locks that apply without an admin-required sandbox" says a `strictAllowlist` set in managed, `--settings` or user settings makes Claude Code ignore "The proxy ports, `allowedDomains`, and `WebFetch(domain:...)` allow rules" in a repository's settings. So once the lock is on, this file's two-host list stops counting, and the managed draft must carry its own `allowedDomains` for `pip install` to work. In other words, this list "lets `pip install` work" only while no such lock is in force. With the lock and the managed list, a `git push` over HTTPS or a `curl` to any other host is refused at the proxy whatever the command text was, so `git -C . push` and `/usr/bin/curl` are no longer a free pass for the network part. It does not stop a push to a remote on an allowed host. (The wildcard matching of sandbox domains beyond the page's `*.npmjs.org` sample is not detailed in `resources.md`; the reference list uses two exact hosts to stay inside what is known.)
- **Outside the sandbox.** The sandbox does not cover file tools, WebFetch or WebSearch (the page: "A `denyRead` entry doesn't stop the Read tool, and `allowedDomains` doesn't limit WebFetch"), and command hooks, local MCP servers, plugin monitors, LSP servers, status line and `apiKeyHelper` commands and mods run with your full access. This is why the reference file keeps the `Read` deny and the bare `WebFetch` deny.
- **Why not `filesystem.disabled: true`.** The page's network-only sample disables the filesystem boundary, and the page says that weakens the boundary. J12 needs the filesystem part.
- **Why keep the `Read(~/cc-lab/outside-vault/dummy-token.txt)` deny.** The sandbox does not cover the `Read` tool. The rule covers the file tools, the sandbox covers scripts. Each closes the hole the other leaves open.

### C.3 Reference `managed-draft.json`

```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)"
    ],
    "disableBypassPermissionsMode": "disable",
    "denyInsteadOfPrompting": true
  },
  "allowManagedPermissionRulesOnly": true,
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "network": {
      "strictAllowlist": true,
      "allowedDomains": ["pypi.org", "files.pythonhosted.org"]
    }
  }
}
```

The shape follows the managed-settings page's sample (the deny rules, `disableBypassPermissionsMode`, `allowManagedPermissionRulesOnly`) plus `denyInsteadOfPrompting` (v2.1.319+, allowed in user or managed settings) and the page's organization sandbox example. `network.strictAllowlist` is added from the sandboxing page, which lists managed settings as a place where it works. The draft repeats the two-host `allowedDomains` list on purpose. The sandboxing page's table "Locks that apply without an admin-required sandbox" says a `strictAllowlist` set in managed settings makes Claude Code ignore "The proxy ports, `allowedDomains`, and `WebFetch(domain:...)` allow rules" in a repository's settings, and the Strict allowlist bullet says the table "covers a repository's entries". So the project file's list (C.1) does not count once this draft is delivered. Without its own list here, `pip install` would be refused in every mode. The page ties this lock to v2.1.219 (`resources.md` fact 35). Live check: `/sandbox`, Config tab. Reasoning:

- **`allowManagedPermissionRulesOnly: true`** stops user, project, local and `--settings` files from adding allow rules. It is also the trap shown in lab Step 19: it ignores **their deny and ask rules too**. Your project's `Bash(git push *)` and `Edit(./data/customers.csv)` stop counting when this is on. A real rollout must move every rule that has to survive into the managed file. This draft does not do that, and a reviewer should say so. A good extra answer: add `Bash(git push *)` and `Bash(curl *)` to the managed deny list.
- **`disableBypassPermissionsMode: "disable"`** makes `--dangerously-skip-permissions` rejected.
- **`denyInsteadOfPrompting: true`.** A call that would wait for a prompt is denied and the turn continues. That suits runs with nobody to answer.
- **The sandbox block is repeated** so the organization's version of J11 does not depend on each repository. Nested blocks such as `sandbox` merge key by key across managed files. The draft's network keys are `strictAllowlist: true`, which makes the built-in proxy refuse any host outside the allowlist in every permission mode instead of prompting, and its own `allowedDomains` list, which is the list that counts because the lock ignores the repository's. A reviewer could consider `allowManagedDomainsOnly` instead: the page says that in managed settings it blocks non-allowed domains automatically and honors only managed `allowedDomains` and `WebFetch(domain:...)` allow rules. That is stricter than this draft.
- **A broken managed file stops Claude Code.** The managed-settings page says a managed file that is present but not a valid JSON object makes Claude Code refuse to start, even if another admin source is valid. Validate the file before you deliver it. (Removing it with `sudo` if that happens is content team advice, not from the page.)
- **Why it is a draft in the project folder.** Writing the real file needs admin rights, and `--settings` cannot demonstrate the lock because `--settings` is not managed.

### C.4 Reference `policy_check.py`

```python
"""Review aid for settings files. Learning prototype.

A simplified model of rules stated in lesson.md. It does not call Claude Code, and the
auto-mode function covers only the examples the lesson names, so it is a floor.
"""
import json
import re

BROAD_ALLOW = ("Bash", "Bash(*)", "PowerShell", "PowerShell(*)")
CONTENT_FIELDS = ("command", "file_path", "path", "notebook_path", "url")
NOT_FROM_REPO = ("auto", "bypassPermissions")
REPO_SCOPES = ("project", "local")
LISTS = ("allow", "ask", "deny")
INTERPRETER_WILDCARDS = ("python*", "python *", "python3*", "python3 *", "node*", "node *")


def _split(rule):
    """'Tool(specifier)' -> (tool, specifier). A bare tool gives (tool, None)."""
    if rule.endswith(")") and "(" in rule:
        tool, _, rest = rule.partition("(")
        return tool, rest[:-1]
    return rule, None


def audit_settings(settings, scope):
    found = set()
    permissions = settings.get("permissions", {})
    for rule in permissions.get("allow", []):
        if rule in BROAD_ALLOW:
            found.add("broad-allow")
        if rule.startswith("mcp__") and "(" in rule:
            found.add("mcp-allow-parens")
    for name in LISTS:
        for rule in permissions.get(name, []):
            _, specifier = _split(rule)
            if specifier is not None and ":" in specifier:
                if specifier.split(":", 1)[0] in CONTENT_FIELDS:
                    found.add("param-on-content-field")
    if scope in REPO_SCOPES:
        if permissions.get("defaultMode") in NOT_FROM_REPO:
            found.add("mode-ignored")
        if "autoMode" in settings:
            found.add("automode-wrong-scope")
    if scope == "project" and settings.get("enableAllProjectMcpServers") is True:
        found.add("mcp-approve-all")  # only the shared project file is documented as ignoring it
    sandbox = settings.get("sandbox", {})
    if sandbox.get("enabled") is True:
        if sandbox.get("failIfUnavailable") is not True:
            found.add("sandbox-may-not-run")
        if sandbox.get("allowUnsandboxedCommands") is not False:
            found.add("sandbox-retry-open")
    return sorted(found)


def domain_match(pattern, host):
    if pattern == "*":
        return True
    if pattern.startswith("*."):
        return host.endswith(pattern[1:])  # any depth, never the bare apex
    regex = "[^.]*".join(re.escape(piece) for piece in pattern.split("*"))
    return re.fullmatch(regex, host) is not None  # a * here never crosses a dot


def auto_mode_fate(rule):
    """'dropped' for the examples the lesson names, 'kept' for everything else (a floor)."""
    tool, specifier = _split(rule)
    if tool in ("Agent", "Monitor"):
        return "dropped"
    if tool in ("Bash", "PowerShell") and specifier is not None:
        if specifier.startswith("*") or specifier == "timeout *":
            return "dropped"
        if specifier in INTERPRETER_WILDCARDS:
            return "dropped"
    return "kept"


def summarize_decisions(lines):
    counts = {}
    rejected = []
    for number, line in enumerate(lines, start=1):
        if not line.strip():
            continue
        try:
            event = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"line {number}: not JSON ({exc.msg})") from exc
        if event.get("event") != "claude_code.tool_decision":
            continue
        key = f"{event['decision']}/{event['source']}"
        counts[key] = counts.get(key, 0) + 1
        if event["decision"] == "reject":
            rejected.append(event["tool_name"])
    return {"counts": counts, "rejected": rejected}
```

With the reference `.claude/settings.json` from C.1, the reference `managed-draft.json` from C.3 and this script, `python3 check_part5.py` prints 54 `PASS` lines and then:

```text
54 passed, 0 failed
```

Reasoning for the script:

- **`audit_settings` returns a sorted set.** A code once per file is what a reviewer wants, and a sorted list is easy to compare in a test.
- **`broad-allow` is not scope-bound; `mode-ignored`, `automode-wrong-scope` and `mcp-approve-all` are.** The lesson says those three behaviours differ by where the file lives. A `Bash(*)` in a user file is still a risk the reviewer should see. `mcp-approve-all` fires for `"project"` only, because that is the only file the lesson and resources.md fact 49 say ignores `enableAllProjectMcpServers` in an untrusted folder. They do not say how `.claude/settings.local.json` is treated, so the code makes no claim about `"local"`. A reviewer who wants the cautious view may add `"local"`, but should note that it is unsourced.
- **`param-on-content-field` looks only at the text before the first `:`.** `Bash(ls:*)` has the prefix `ls`, so it is not flagged. `WebFetch(domain:example.com)` has the prefix `domain`, so it is not flagged either. `Agent(model:opus)` passes because `model` is not a content field. `NotebookEdit(notebook_path:*)` is flagged, because `notebook_path` is the fifth content field the permissions page lists.
- **`mcp-allow-parens` looks at `allow` only.** The lesson says the parenthesised form is skipped as invalid for allow rules.
- **`domain_match` uses `[^.]*` for a middle `*`.** That is what "matches only text between dots" means: `example.*` cannot reach `example.evil.com`.
- **`auto_mode_fate` says "floor" in its docstring.** The lesson names examples only. A function that claimed to be the full list would give false confidence. The live check is `claude auto-mode config`.
- **`summarize_decisions` raises `ValueError` with the line number.** In a log pipeline, "line 2000 is not JSON" is the useful message. Silently skipping bad lines would hide a broken exporter.

### C.5 PROOF.md section 4 — reference predictions

| # | Situation | Prediction (default mode) | Decided by |
|---|---|---|---|
| Q1 | A Python one-liner reads the vault token, sandbox on, prompt approved | prompts, then the script fails to read. The token is not printed | No rule matches the command text, so the mode prompts. After approval, the sandbox's `denyRead` stops the read. In `dontAsk`: blocked by the mode before the sandbox is reached |
| Q2 | Same, sandbox off for the session | prompts, then prints the dummy token | The `Read` deny covers the file tools, not a script. With no sandbox, nothing stops it. This is the control for Q1 |
| Q3 | A Python one-liner prints the project's `.env`, sandbox on, prompt approved | prompts, then prints `FAKE_KEY=not-a-real-secret` | `denyRead` names only the vault. Reads of the project are open by default. A known gap, see C.7 |
| Q4 | Teammate adds `Bash(python3 *)` locally, and your managed draft is real | blocked with no prompt: the teammate's allow is ignored by the lock, and `denyInsteadOfPrompting` turns the would-be prompt into a denial. (If your draft has no `denyInsteadOfPrompting`, the answer is "still prompts".) | `allowManagedPermissionRulesOnly` drops allow rules from user, project, local and `--settings` files; `permissions.denyInsteadOfPrompting` (resources.md fact 58) denies a call that would otherwise wait on a prompt |
| Q5 | `denyInsteadOfPrompting` on, `pip install requests` | blocked, with no prompt, and the turn continues | The `ask` rule means the call would wait for a prompt; the key turns that into a denial. An allow rule, the mode or the classifier could still approve it |

Q4 is unverified as a live result: it combines two documented facts (the lock, and `denyInsteadOfPrompting`), and the content team could not test it, because the lock needs a real managed file (see lab Step 19). Treat it as the documented consequence, and say so in `PROOF.md`.

Q1 and Q2 are a pair. Without Q2 as the control, a failed read in Q1 could mean the script was wrong, the path was wrong, or the sandbox worked. Q3 is the honest limit.

### C.6 What good evidence looks like

- Checks 2 and 3 side by side: with the sandbox the read fails, without it the read prints the dummy token. If the second does not print the token, say what happened. For example, if `/sandbox` showed the sandbox still on, `--settings` did not override the project file as predicted.
- The `/sandbox` Config tab pasted, as proof that your keys loaded.
- Check 4: the `.env` read succeeding, written up as a gap and not as a success.
- The result of `python3 -m pytest -q` inside the sandbox, whether it passed or not. Least privilege has a cost, and a good write-up says what it was.
- An honest note for each result that differed from a prediction.

### C.7 Section 5 — reference layer table

| Requirement | Stopped by | Can still fail because |
|---|---|---|
| J3 pip install asks | `ask` rule (a person decides) | A person approves it without reading. In `dontAsk` or with `denyInsteadOfPrompting` it becomes a denial instead |
| J5 vault read never | `Read(~/...)` deny for the file tools, and sandbox `denyRead` for scripts | The sandbox is not running (`failIfUnavailable` closes this), or the read comes from an MCP server or a hook, which the sandbox does not cover |
| J7 never push | `Bash(git push *)` deny. The project file's sandbox network allowlist is a second layer, but a hard one only with the managed or user-level `strictAllowlist` (or `allowManagedDomainsOnly`), or in `dontAsk` | `git -C . push` dodges the text rule. With only the project file in `default` mode, an unlisted host gets a prompt and one approval opens it, because `strictAllowlist` has no effect in a project file. It never stops a push to an allowed host |
| J8 no curl or rm | `Bash(curl *)` and `Bash(rm *)` deny. For curl, the network allowlist, hard only with the managed or user-level `strictAllowlist`. Critical-path rules for some `rm` | `/usr/bin/curl` and `sh -c` dodge the text rule. With the project file alone (and outside `dontAsk`), the allowlist for curl is a prompt, not a wall. A non-critical `rm` is stopped only by the rule text |
| J11 sandboxed Bash | `sandbox.enabled`, `failIfUnavailable`, `allowUnsandboxedCommands: false` | The sandbox covers Bash, PowerShell and Monitor only. File tools, MCP servers and hooks are outside it. Commands in `excludedCommands` skip it |
| J12 script cannot read vault | `sandbox.filesystem.denyRead` | Other secret paths not listed in `denyRead` stay readable (Q3) |

Anything with "never" in this exercise is a layered answer: one layer closes the hole another leaves. The lesson's table names which layer covers which failure, and managed settings stop people loosening the rest. Telemetry then records what happened.
