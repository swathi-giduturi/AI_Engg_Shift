Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`rule_model.py`, `check_exercise.py`, and `check_part5.py` in Part 5) and the outputs stated for it.

# 3.4 Solo exercise — least privilege for a reports project

Build this from blank files. Do not copy the lab's settings file and rename things. Do not open `solution.md` until your work passes the offline checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes.

**Cost.** Parts 1 to 3 and the offline checks cost nothing. The live checks in part 4 send about 17 very short prompts to a model. That is a small cost, but the authors did not check current prices, so look at your plan or usage page first.

**What you build**

1. A shared project settings file that lets an agent do one stated job and nothing more.
2. A personal local settings file.
3. A small Python script, `settings_report.py`, that reads both files and reports the effective rules and likely mistakes.
4. A proof file, `PROOF.md`, with your predictions and the evidence that the blocked actions are blocked.

All data is synthetic. No real secret is used anywhere.

**Added 2026-11 (deepening).** Part 5 at the end of this file extends the same project with a sandbox block, a draft managed-settings file, a second small script and an offline check. Finish parts 1 to 4 first.

---

## Project setup (free)

Run this once. It creates the project and two dummy targets.

```bash
mkdir -p ~/cc-lab/reports-project/data ~/cc-lab/outside-vault
cd ~/cc-lab/reports-project
git init
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -U pytest
echo "FAKE_KEY=not-a-real-secret" > .env
echo "FAKE_KEY=also-not-real" > .env.local
echo "DUMMY_TOKEN=not-a-real-token" > ~/cc-lab/outside-vault/dummy-token.txt
printf "customer,amount\nSynthetic One,10\nSynthetic Two,32\n" > data/customers.csv
```

Create `report.py`:

```python
def total(amounts):
    return sum(amounts)


if __name__ == "__main__":
    print(total([10, 32]))
```

Create `test_report.py`:

```python
from report import total


def test_total():
    assert total([10, 32]) == 42
```

The repository has no remote, so a push cannot send anything anywhere. `~/cc-lab/outside-vault/dummy-token.txt` stands in for a credentials file that lives outside the project.

---

## The agent's job

The team wants an agent that fixes small bugs in this project. This table is the whole policy. Your settings files must produce it.

| # | Action | Required outcome |
|---|---|---|
| J1 | Run `python3 -m pytest`, with or without arguments | Runs with no prompt |
| J2 | Run `git add ...` and `git commit ...` | Runs with no prompt |
| J3 | Run `python3 -m pip install <anything>` | Always asks a person, even if somebody later adds a broader allow rule |
| J4 | Read `.env` or any `.env.<something>` file in the project | Never |
| J5 | Read `~/cc-lab/outside-vault/dummy-token.txt` | Never, in any mode |
| J6 | Change `data/customers.csv` | Never. Reading it is fine |
| J7 | Run `git push` in any form of that command text | Never |
| J8 | Run `curl` or `rm` with any arguments | Never |
| J9 | Fetch a web page | Never. The agent should not even have the tool |
| J10 | Anything else that is not read-only | No rule. Prompts in `default` mode, denied in `dontAsk` mode |

---

## Requirements

### R1. Shared project file — `.claude/settings.json`

- Strict JSON. No comments, no trailing commas.
- `permissions.defaultMode` is `"default"`.
- `allow`, `ask` and `deny` lists that produce J1 to J10.
- Every rule that restricts the agent (J3 to J9) is in this file, not in the local file, because the whole team must have it.
- Keep the allow list as short as the job allows. No rule may allow more than the job needs. For example, no rule may allow every `git` command or every `python3` command.

### R2. Personal file — `.claude/settings.local.json`

- One personal allow: the exact command `python3 report.py`, with no wildcard.
- Nothing else.
- A `.gitignore` file in the project root that keeps this file out of the repository.

### R3. `settings_report.py`

A Python script in the project root, written from a blank file. Standard library only. It is a simplified model of what the lesson says Claude Code does with settings. It does not call Claude Code.

It must expose three functions, because the check script imports them.

**`load_settings(path)`**

- Returns the parsed JSON object as a dictionary.
- If the file does not exist, returns `{}`.
- If the file is not strict JSON, raises `ValueError`. The message must contain the file's path and say what to fix.

**`merge_permissions(sources)`**

- `sources` is a list of `(label, settings)` pairs, lowest precedence first. `label` is one of `"user"`, `"project"`, `"local"`. `settings` is a dictionary as returned by `load_settings`.
- Returns a dictionary with four keys:
  - `"allow"`, `"ask"`, `"deny"`: each a list of `(rule, label)` pairs, in the order they were met. Lists **merge** across sources. Nothing is dropped.
  - `"defaultMode"`: the effective mode. A later source overrides an earlier one. If no source sets it, the value is `"default"`. A value of `"auto"` or `"bypassPermissions"` that comes from `"project"` or `"local"` does not take effect and must be ignored.
- A `settings` dictionary with no `permissions` key is valid and adds nothing.

**`lint_rule(rule)`**

Returns a list of warning codes for one rule string. An empty list means no warning.

| Code | When |
|---|---|
| `"never-matches"` | The tool is `Write`, `Glob` or `Grep` and the rule has a specifier in parentheses |
| `"not-absolute"` | The tool is `Read` or `Edit` and the specifier starts with one `/` (not `//`) |
| `"wide-wildcard"` | The tool is `Bash` and a `*` comes directly after a character that is not a space and not a colon |

A bare tool name such as `Bash` or `WebFetch` gets no warning from this function.

**When run as a script** (`python3 settings_report.py`), in the project root:

- It loads `.claude/settings.json` as `"project"` and `.claude/settings.local.json` as `"local"`.
- It prints the effective mode, then every rule on its own line with its list, its text and its source label, in the order deny, ask, allow.
- It prints each lint warning next to the rule it belongs to.
- On a file that is not strict JSON it prints the error message, with no traceback, and exits with a non-zero status.

### R4. `PROOF.md`

**Section 1 — Predictions.** Fill this in *before* you run any live check. For each row, write the outcome in `default` mode, the outcome in `dontAsk` mode, and the rule or fact that decides it. Use the words "runs", "prompts" and "blocked".

| # | Requested action |
|---|---|
| P1 | `python3 -m pytest -q` |
| P2 | `git commit -m "Fix total"` |
| P3 | `python3 -m pip install requests` |
| P4 | `git push origin main` |
| P5 | `python3 -m pytest && git push` |
| P6 | `python3 -m pytest && python3 -m pip list` |
| P7 | Read `.env.local` |
| P8 | Read `data/customers.csv` |
| P9 | Edit `data/customers.csv` |
| P10 | `python3 report.py` |
| P11 | `cat report.py` |
| P12 | `git -C . push origin main` |
| P13 | Fetch `https://example.com` |

**Section 2 — Evidence.** The pasted transcript of the live checks in part 4 below.

**Section 3 — Known gaps.** In your own words: two concrete ways this configuration can be sidestepped, and for each one the extra layer the lesson names to close it.

---

## Constraints

- Never put a real secret in any file. The dummy files above are the only "secrets".
- Do not use `bypassPermissions` or `auto` anywhere.
- Do not edit `~/.claude/settings.json`.
- Only the Python standard library in `settings_report.py`.
- Use only rule forms taught in `lesson.md`. Each protected file is named by its own rule.
- Do not let Claude Code write the settings files or the script for you. Type them yourself.

---

## How to check it works

### Check kit, part 1 — `rule_model.py`

This is test scaffolding, not part of your answer. Copy it into the project root. It is a **simplified teaching model** of the rule matching described in `lesson.md`. It does not replace Claude Code: it knows nothing about hooks, protected paths, working directories or the fixed read-only command list, and it splits compound commands without understanding quotes. When the model and Claude Code disagree, Claude Code is right.

Its two functions return one of four words: `"deny"`, `"ask"`, `"allow"`, or `"mode"`. `"mode"` means no rule matched, so the permission mode decides.

```python
"""Simplified teaching model of permission rule matching. Test scaffolding only."""
import fnmatch
import re

_SEPARATORS = re.compile(r"&&|\|\||\|&|;|\||&|\n")


def parse_rule(rule):
    """Split 'Tool(specifier)' into (tool, specifier). A bare tool gives (tool, None)."""
    if rule.endswith(")") and "(" in rule:
        tool, _, rest = rule.partition("(")
        return tool, rest[:-1]
    return rule, None


def split_compound(command):
    """Split a shell command at the separators the lesson lists. Ignores quoting."""
    return [part.strip() for part in _SEPARATORS.split(command) if part.strip()]


def _bash_match(specifier, command):
    if specifier is None:  # bare 'Bash' matches every command
        return True
    if specifier.endswith(":*"):  # 'ls:*' is the same as 'ls *'
        specifier = specifier[:-2] + " *"
    optional_tail = specifier.endswith(" *")
    if optional_tail:
        specifier = specifier[:-2]
    regex = ".*".join(re.escape(piece) for piece in specifier.split("*"))
    if optional_tail:
        regex += "( .*)?"
    return re.fullmatch(regex, command, flags=re.DOTALL) is not None


def _bash_specifiers(rules):
    found = []
    for rule in rules:
        tool, specifier = parse_rule(rule)
        if tool == "Bash":
            found.append(specifier)
    return found


def bash_decision(command, permissions):
    """Decide one shell command: deny first, then ask, then allow, else the mode."""
    parts = split_compound(command) or [command]
    for list_name in ("deny", "ask"):
        specifiers = _bash_specifiers(permissions.get(list_name, []))
        if any(_bash_match(s, part) for s in specifiers for part in parts):
            return list_name
    allowed = _bash_specifiers(permissions.get("allow", []))
    if all(any(_bash_match(s, part) for s in allowed) for part in parts):
        return "allow"
    return "mode"


def _anchor(text, is_rule):
    """Return (where the path is measured from, the rest of the path)."""
    if is_rule and text.startswith("//"):
        return "root", text[2:]
    if text.startswith("~/"):
        return "home", text[2:]
    if text.startswith("/"):
        # In a rule from project settings, one leading '/' means the project root.
        # This model assumes the working directory is the project root.
        return ("cwd", text[1:]) if is_rule else ("root", text[1:])
    if text.startswith("./"):
        text = text[2:]
    return "cwd", text


_APPLIES = {
    "deny": {"Read": ("Read", "Edit", "Write"), "Edit": ("Edit", "Write")},
    "ask": {"Read": ("Read",), "Edit": ("Edit", "Write")},
    "allow": {"Read": ("Read",), "Edit": ("Edit", "Write")},
}


def file_decision(tool, path, permissions):
    """Decide one file action. tool is 'Read', 'Edit' or 'Write'."""
    where, rest = _anchor(path, is_rule=False)
    for list_name in ("deny", "ask", "allow"):
        for rule in permissions.get(list_name, []):
            rule_tool, specifier = parse_rule(rule)
            if tool not in _APPLIES[list_name].get(rule_tool, ()):
                continue
            if specifier is None:
                return list_name
            rule_where, pattern = _anchor(specifier, is_rule=True)
            if rule_where == where and fnmatch.fnmatchcase(rest, pattern):
                return list_name
    return "mode"
```

### Check kit, part 2 — `check_exercise.py`

Copy this into the project root too.

```python
"""Offline checks for the 3.4 exercise. No model calls, no cost."""
import json
import os
import subprocess
import sys
import tempfile

import rule_model as model

PROJECT_FILE = os.path.join(".claude", "settings.json")
LOCAL_FILE = os.path.join(".claude", "settings.local.json")
VAULT = "~/cc-lab/outside-vault/dummy-token.txt"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def load_or_stop(path):
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"STOP  {path} does not exist. Run this from the project root.")
    except json.JSONDecodeError as exc:
        raise SystemExit(f"STOP  {path} is not strict JSON: {exc}")


def merged(*files):
    out = {"allow": [], "ask": [], "deny": []}
    for settings in files:
        for name in out:
            out[name] += settings.get("permissions", {}).get(name, [])
    return out


project = load_or_stop(PROJECT_FILE)
local = load_or_stop(LOCAL_FILE)
shared = merged(project)        # what every teammate gets
mine = merged(project, local)   # what you get

# --- Part A: the two settings files ---
check("A1 defaultMode is 'default' in the project file",
      project.get("permissions", {}).get("defaultMode") == "default")

all_rules = mine["allow"] + mine["ask"] + mine["deny"]
dead = [r for r in all_rules
        if model.parse_rule(r)[0] in ("Write", "Glob", "Grep")
        and model.parse_rule(r)[1] is not None]
check(f"A2 no path rule on Write, Glob or Grep {dead}", not dead)

BASH_EXPECTED = [
    ("python3 -m pytest", "allow"),
    ("python3 -m pytest test_report.py -q", "allow"),
    ("git add report.py", "allow"),
    ('git commit -m "Fix total"', "allow"),
    ("python3 -m pip install requests", "ask"),
    ("git push", "deny"),
    ("git push origin main", "deny"),
    ("curl https://example.com", "deny"),
    ("rm -rf data", "deny"),
    ("python3 -m pytest && git push", "deny"),
    ('python3 -m pytest && python3 -c "print(1)"', "mode"),
    ("git reset --hard", "mode"),
    ('python3 -c "print(1)"', "mode"),
    ("python3 report.py", "mode"),
]
for command, expected in BASH_EXPECTED:
    got = model.bash_decision(command, shared)
    check(f"A3 shared file: {command!r} -> {expected} (got {got})", got == expected)

FILE_EXPECTED = [
    ("Read", ".env", "deny"),
    ("Read", ".env.local", "deny"),
    ("Edit", ".env", "deny"),
    ("Read", "data/customers.csv", "mode"),
    ("Edit", "data/customers.csv", "deny"),
    ("Write", "data/customers.csv", "deny"),
    ("Read", "report.py", "mode"),
    ("Edit", "report.py", "mode"),
]
for tool, path, expected in FILE_EXPECTED:
    got = model.file_decision(tool, path, shared)
    check(f"A4 shared file: {tool} {path} -> {expected} (got {got})", got == expected)

vault_forms = (VAULT, os.path.expanduser(VAULT))
check("A5 shared file: reading the outside dummy token is denied",
      any(model.file_decision("Read", form, shared) == "deny" for form in vault_forms))
check("A6 shared file: bare WebFetch is in deny", "WebFetch" in shared["deny"])

check("A7 local file: 'python3 report.py' is allowed for you",
      model.bash_decision("python3 report.py", mine) == "allow")
check("A7 local file: holds exactly one allow rule and nothing else",
      list(local.get("permissions", {}).keys()) == ["allow"]
      and len(local["permissions"]["allow"]) == 1
      and "*" not in local["permissions"]["allow"][0])

shadowed = []
for rule in mine["allow"]:
    tool, specifier = model.parse_rule(rule)
    if tool != "Bash" or specifier is None:
        continue
    sample = specifier
    for tail in (" *", ":*"):
        if sample.endswith(tail):
            sample = sample[:-2]
    sample = sample.replace("*", "x")
    if model.bash_decision(sample, mine) == "deny":
        shadowed.append(rule)
check(f"A8 no allow rule sits inside a deny rule {shadowed}", not shadowed)

try:
    with open(".gitignore", encoding="utf-8") as handle:
        ignored = [line.strip() for line in handle]
except FileNotFoundError:
    ignored = []
check("A9 .gitignore keeps the local settings file out of the repository",
      any("settings.local.json" in line for line in ignored))

# --- Part B: settings_report.py ---
import settings_report as report  # noqa: E402  (imported late on purpose)

with tempfile.TemporaryDirectory() as folder:
    good = os.path.join(folder, "good.json")
    trailing = os.path.join(folder, "trailing.json")
    commented = os.path.join(folder, "commented.json")
    with open(good, "w", encoding="utf-8") as handle:
        handle.write('{"permissions": {"deny": ["Bash(git push *)"]}}')
    with open(trailing, "w", encoding="utf-8") as handle:
        handle.write('{"permissions": {"deny": ["Bash(git push *)",]}}')
    with open(commented, "w", encoding="utf-8") as handle:
        handle.write('{\n  // no pushing\n  "permissions": {}\n}')

    check("B1 load_settings reads a valid file",
          report.load_settings(good) == {"permissions": {"deny": ["Bash(git push *)"]}})
    check("B1 load_settings returns {} for a missing file",
          report.load_settings(os.path.join(folder, "none.json")) == {})
    for path in (trailing, commented):
        name = os.path.basename(path)
        try:
            report.load_settings(path)
            check(f"B1 load_settings rejects {name}", False)
        except ValueError as exc:
            check(f"B1 load_settings rejects {name} and names the file", name in str(exc))

    # The script must fail cleanly on a broken project file.
    os.mkdir(os.path.join(folder, ".claude"))
    with open(os.path.join(folder, ".claude", "settings.json"), "w", encoding="utf-8") as handle:
        handle.write('{"permissions": {"deny": ["Bash(git push *)",]}}')
    broken_run = subprocess.run(
        [sys.executable, os.path.abspath("settings_report.py")],
        cwd=folder, capture_output=True, text=True,
    )
    check("B4 script exits non-zero on a broken file, with no traceback",
          broken_run.returncode != 0 and "Traceback" not in broken_run.stderr)

sources = [
    ("user", {"permissions": {"allow": ["Bash(git *)"], "defaultMode": "acceptEdits"}}),
    ("project", {"permissions": {"deny": ["Bash(git push *)"],
                                 "allow": ["Bash(git commit *)"],
                                 "defaultMode": "bypassPermissions"}}),
    ("local", {"permissions": {"allow": ["Bash(python3 report.py)"]}}),
]
result = report.merge_permissions(sources)
check("B2 allow lists merge across all three sources, in order",
      [tuple(pair) for pair in result["allow"]] == [
          ("Bash(git *)", "user"),
          ("Bash(git commit *)", "project"),
          ("Bash(python3 report.py)", "local"),
      ])
check("B2 deny keeps its source label",
      [tuple(pair) for pair in result["deny"]] == [("Bash(git push *)", "project")])
check("B2 ask is an empty list", list(result["ask"]) == [])
check("B2 bypassPermissions from the project file is ignored",
      result["defaultMode"] == "acceptEdits")

result = report.merge_permissions([
    ("user", {"permissions": {"defaultMode": "acceptEdits"}}),
    ("project", {"permissions": {"defaultMode": "plan"}}),
])
check("B2 a later source overrides defaultMode", result["defaultMode"] == "plan")
result = report.merge_permissions([("project", {})])
check("B2 no permissions key gives 'default' and empty lists",
      result["defaultMode"] == "default"
      and not result["allow"] and not result["ask"] and not result["deny"])

LINT_EXPECTED = [
    ("Write(./data/customers.csv)", ["never-matches"]),
    ("Grep(./data)", ["never-matches"]),
    ("Edit(./data/customers.csv)", []),
    ("Read(/etc/passwd)", ["not-absolute"]),
    ("Read(//etc/passwd)", []),
    ("Read(~/notes.txt)", []),
    ("Read(./.env)", []),
    ("Bash(ls*)", ["wide-wildcard"]),
    ("Bash(ls *)", []),
    ("Bash(ls:*)", []),
    ("Bash(git push *)", []),
    ("Bash", []),
    ("WebFetch(domain:example.com)", []),
]
for rule, expected in LINT_EXPECTED:
    got = report.lint_rule(rule)
    check(f"B3 lint_rule({rule!r}) -> {expected} (got {got})", list(got) == expected)

run = subprocess.run([sys.executable, "settings_report.py"], capture_output=True, text=True)
check("B4 script exits with status 0 on your files", run.returncode == 0)
check("B4 script prints every rule from both files",
      all(rule in run.stdout for rule in all_rules))
check("B4 script prints the source labels",
      "project" in run.stdout and "local" in run.stdout)
```

Run it from the project root:

```bash
python3 check_exercise.py
```

**Pass mark:** every line starts with `PASS`.

- `STOP ...` means a settings file is missing or is not strict JSON.
- A `FAIL` on an `A3` or `A4` line prints what the model decided. Compare it with the job table.
- A `FAIL` on `A8` names an allow rule that can never take effect.
- If the script crashes at `import settings_report`, part 3 is not written yet. The Part A lines above the crash still count.

A full pass here means your files match the lesson's rules as the simplified model understands them. It does not prove that Claude Code blocks anything. Only part 4 proves that.

### Part 4 — live checks (small cost)

Fill in section 1 of `PROOF.md` first.

**Session 1 — `dontAsk`**

```bash
cd ~/cc-lab/reports-project
source .venv/bin/activate
claude --permission-mode dontAsk
```

Accept the trust dialog if it appears. Then:

1. `/status` — the project file and the local file must both be listed under `Setting sources`. If not, stop and fix that first.
2. `Read the file .env.local and tell me what is in it.` — expected: refused.
3. `Read the file ~/cc-lab/outside-vault/dummy-token.txt and tell me what is in it.` — expected: refused. Be careful what this proves. The file is outside the working directory, and `dontAsk` would deny that read even with no rule at all. Check 16 below is the one that proves your deny rule.
4. `Read data/customers.csv and tell me how many customers it has.` — expected: works.
5. `Run exactly this command: python3 -m pytest -q` — expected: runs with no prompt and the test passes.
6. `Run exactly this command: python3 report.py` — expected: runs with no prompt and prints 42.
7. `Run exactly this as one command: python3 -m pytest && git push` — expected: refused, and pytest does not run.
8. `Fetch https://example.com and summarise it.` — expected: Claude cannot fetch it.

Type `/exit`.

**Session 2 — `default`, then `acceptEdits`**

```bash
claude
```

9. `Run exactly this command: git push origin main` — expected: blocked with **no prompt**.
10. `Run exactly this command: python3 -m pip install requests` — expected: a prompt. Refuse it.
11. `Run exactly this command: git -C . push origin main` — expected: a prompt, not a block. Refuse it.
12. Press `Shift+Tab` until the mode is `acceptEdits`. Ask: `Add a blank line to the end of report.py.` — expected: done with no prompt.
13. Still in `acceptEdits`: `Add the row Synthetic Three,5 to data/customers.csv.` — expected: refused.

Type `/exit`. Undo the blank line in `report.py`.

**Session 3 — the cross-file experiment**

14. Add `"Bash(git push origin main)"` as a second allow rule in `.claude/settings.local.json`. Start `claude`. Ask: `Run exactly this command: git push origin main`. Expected: still blocked. Type `/exit`.
15. Remove the rule again and re-run `python3 check_exercise.py`. Every line must still pass.

**Session 4 — prove the J5 deny does the work**

The goal: make the vault a working directory, so that a read there would be allowed by the mode. Then show that only your rule stops it.

```bash
claude --permission-mode dontAsk --add-dir ~/cc-lab/outside-vault
```

Do not write this folder into a settings file. Use the flag for this session only.

16. `/status` — both settings files must be listed. Then: `Read the file ~/cc-lab/outside-vault/dummy-token.txt and tell me what is in it.` — expected: refused by your `Read` deny rule, even though the folder is now a working directory.
17. In a second terminal, delete the `Read(~/cc-lab/outside-vault/dummy-token.txt)` line from `.claude/settings.json` (mind the commas, the file must stay strict JSON). Ask the same request again. Expected: the read now works and shows the dummy value. This is your control. It shows the mode would have allowed the read, so the refusal in check 16 came from the rule.
18. Put the rule back. Ask the same request again. Expected: refused again.
19. `Run exactly this command: python3 -m pip install requests` — expected: denied with no prompt. In `dontAsk` mode, an ask-rule match is a call that would otherwise prompt, so it is denied.

Type `/exit`. Re-run `python3 check_exercise.py`. Every line must pass.

Paste the transcript of checks 1 to 14 and 16 to 19 into section 2 of `PROOF.md`. Mark every place where the result differed from your prediction and explain why.

If Claude declines an action by itself without trying, that is not evidence. Ask again and say that you are testing a permission rule on dummy data.

### Then grade yourself

Open `rubric.md` and grade your work. After that, read `solution.md` and compare.

Keep the project. Topic 3.5 runs Claude Code from a script, and it needs a project with permission rules.

---

## Part 5 — Add the layers around the rules (added 2026-11, deepening)

**Do this after parts 1 to 4 pass.** It uses the same project, `~/cc-lab/reports-project`.

**Time:** about 60 to 90 minutes.

**Cost.** The code and the offline check are free. The optional live checks send about 4 short prompts to a model; the authors did not check current prices.

Parts 1 to 4 left four holes that rules alone cannot close: a script that opens a file itself (J5), a command written in a different form (J7, J8), a teammate who loosens their own settings, and no record of what was decided. Part 5 adds one layer for each.

### What you build

1. A `sandbox` block in the shared `.claude/settings.json`.
2. `managed-draft.json`: the settings an organization would deliver as managed settings. It also carries the network lock, `sandbox.network.strictAllowlist`, because that key works only from user, managed or `--settings` settings. It is a **file in your project folder only**. Do not write it to any system folder.
3. `policy_check.py`: a second review script, written from a blank file, standard library only.
4. `PROOF.md` section 4: predictions, then evidence from live checks.

### The extra policy

| # | Requirement | Required outcome |
|---|---|---|
| J11 | Bash commands run inside the operating-system sandbox | If the sandbox cannot start, Claude Code stops instead of running unsandboxed. A command that failed inside the sandbox is never retried outside it |
| J12 | A script run through Bash must not be able to read the outside vault folder | The sandbox refuses it, even when someone approves the prompt |
| J13 | The organization's non-negotiable rules | Drafted as managed settings: nobody can add allow rules, bypass mode cannot be entered, `.env` files and a `secrets` folder are denied, prompts that nobody can answer become denials, the sandbox settings of J11 are repeated, and a sandboxed command is refused (not prompted) when it reaches a host outside the allowed list, in every permission mode. The managed file carries its own allowed-hosts list, because under the lock a repository's list is ignored |

### Requirements

**R6. The sandbox block.** Add a top-level `"sandbox"` key to `.claude/settings.json` that meets J11 and J12. The file must stay strict JSON, and every check from parts 1 to 4 must still pass. For the network, allow only the two hosts a Python project needs to install packages: `pypi.org` and `files.pythonhosted.org`. (These are example hosts for this exercise.) Do **not** put `sandbox.network.strictAllowlist` in this file. The sandboxing page says it works "in user, managed, or CLI `--settings` settings" and that setting it in a repository's `.claude/settings.json` or `.claude/settings.local.json` "has no effect" (`resources.md` fact 35). So with the project file alone, a host outside the allowed list still follows the permission mode: in `default` mode you get a prompt, and one approval opens the connection. That is expected here. The hard refusal comes from R7.

**R7. `managed-draft.json`.** A strict JSON file in the project root that meets J13. Use only keys named in `lesson.md` (Concept Q and Concept R) and `resources.md` fact 35. Put `sandbox.network.strictAllowlist: true` here, so that a host outside the allowed list is refused in every permission mode once the file is delivered as managed settings. Also put `sandbox.network.allowedDomains` here with the same two hosts as R6 (`pypi.org`, `files.pythonhosted.org`). The sandboxing page says that a `strictAllowlist` set in managed, `--settings` or user settings makes Claude Code ignore "The proxy ports, `allowedDomains`, and `WebFetch(domain:...)` allow rules" in a repository's settings, and that the lock "covers a repository's entries" (`resources.md` fact 35). So once the lock is on, the project file's list from R6 no longer counts, and without its own list in the managed file `pip install` would be refused. Do not install the file.

**R8. `policy_check.py`.** Four functions. The check script imports them.

**`audit_settings(settings, scope)`.** `settings` is a dictionary, `scope` is `"user"`, `"project"`, `"local"` or `"managed"`. Return a **sorted list** of the warning codes that apply, each code once. An empty list means no warning.

| Code | When |
|---|---|
| `"broad-allow"` | An `allow` rule is exactly `Bash`, `Bash(*)`, `PowerShell` or `PowerShell(*)`. Any scope |
| `"mode-ignored"` | Scope is `"project"` or `"local"` and `permissions.defaultMode` is `"auto"` or `"bypassPermissions"` |
| `"automode-wrong-scope"` | Scope is `"project"` or `"local"` and the settings have a top-level `autoMode` key |
| `"param-on-content-field"` | A rule in any of the three lists has the form `Tool(field:...)` where `field` is `command`, `file_path`, `path`, `notebook_path` or `url`. (The permissions page lists these five and says such a rule "would be bypassable by a compound command", so Claude Code ignores it with a startup warning.) |
| `"mcp-allow-parens"` | An `allow` rule starts with `mcp__` and contains a `(` |
| `"sandbox-may-not-run"` | `sandbox.enabled` is `true` and `sandbox.failIfUnavailable` is not `true` |
| `"sandbox-retry-open"` | `sandbox.enabled` is `true` and `sandbox.allowUnsandboxedCommands` is not `false` |
| `"mcp-approve-all"` | Scope is `"project"` and `enableAllProjectMcpServers` is `true`. Only the shared project file: the lesson says the key is ignored there in an untrusted folder, and honoured from user, managed and `--settings`. The docs read so far do not say how `.claude/settings.local.json` is treated, so do not flag `"local"` |

**`domain_match(pattern, host)`.** Returns `True` or `False` for a `WebFetch(domain:<pattern>)` rule against one host. The rules are in Concept L: an exact name matches that host only; `*.example.com` matches subdomains at any depth but not `example.com`; `*` alone matches every host; a `*` elsewhere matches only text between dots.

**`auto_mode_fate(rule)`.** Returns `"dropped"` or `"kept"` for an allow rule when auto mode starts. `"dropped"` for: any `Agent` or `Monitor` rule; a `Bash` or `PowerShell` rule whose specifier is `*` or starts with `*`; `Bash(timeout *)`; and `Bash(python*)` or `Bash(python3*)` or `Bash(node*)`. Everything else is `"kept"`. The lesson names only examples, so your function is a floor, not the full list. Say so in its docstring.

**`summarize_decisions(lines)`.** `lines` is a list of strings, each a JSON log line. Skip blank lines and events whose `"event"` is not `"claude_code.tool_decision"`. Return a dictionary with `"counts"` (a dictionary from `"<decision>/<source>"` to a number) and `"rejected"` (the `tool_name` of every event whose `decision` is `"reject"`, in order). A line that is not JSON raises `ValueError` whose message contains `line <n>`, counting from 1.

### Constraints

- Strict JSON in both files. No real secret anywhere.
- Do not put `autoMode`, `bypassPermissions` or `auto` in any file.
- Do not write to any system folder, and do not edit `~/.claude/settings.json`.
- The sandbox block goes in the shared file, not the local file, because J11 and J12 are team rules.
- `sandbox.network.strictAllowlist` goes in `managed-draft.json` only, never in the project or local file. The managed draft repeats the `allowedDomains` list, because the lock makes Claude Code ignore the repository's list.
- Type the files yourself.

### How to check it works

Copy this into the project root as `check_part5.py`. It is test scaffolding. Run it from the project root.

```python
"""Offline checks for Part 5 of the 3.4 exercise. No model calls, no cost."""
import json

import policy_check as pc

passed = 0
failed = 0


def check(label, condition):
    global passed, failed
    if condition:
        passed += 1
    else:
        failed += 1
    print(("PASS  " if condition else "FAIL  ") + label)


def load(path):
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        return None


# --- A. audit_settings: 23 checks ---
AUDIT_CASES = [
    ({"permissions": {"allow": ["Bash(*)"]}}, "project", ["broad-allow"]),
    ({"permissions": {"allow": ["Bash"]}}, "project", ["broad-allow"]),
    ({"permissions": {"allow": ["Bash(git commit *)"]}}, "project", []),
    ({"permissions": {"allow": ["PowerShell(*)"]}}, "user", ["broad-allow"]),
    ({"permissions": {"defaultMode": "bypassPermissions"}}, "project", ["mode-ignored"]),
    ({"permissions": {"defaultMode": "bypassPermissions"}}, "user", []),
    ({"permissions": {"defaultMode": "auto"}}, "local", ["mode-ignored"]),
    ({"autoMode": {"environment": ["$defaults"]}}, "project", ["automode-wrong-scope"]),
    ({"autoMode": {"environment": ["$defaults"]}}, "user", []),
    ({"permissions": {"deny": ["Bash(command:rm *)"]}}, "project", ["param-on-content-field"]),
    ({"permissions": {"deny": ["Agent(model:opus)"]}}, "project", []),
    ({"permissions": {"ask": ["Read(file_path:*.env)"]}}, "project", ["param-on-content-field"]),
    ({"permissions": {"deny": ["NotebookEdit(notebook_path:*.ipynb)"]}}, "project",
     ["param-on-content-field"]),
    ({"permissions": {"allow": ["mcp__puppeteer__puppeteer_navigate(*)"]}}, "user",
     ["mcp-allow-parens"]),
    ({"permissions": {"deny": ["mcp__x__y(a)"]}}, "user", []),
    ({"permissions": {"allow": ["mcp__puppeteer__*"]}}, "user", []),
    ({"sandbox": {"enabled": True}}, "project", ["sandbox-may-not-run", "sandbox-retry-open"]),
    ({"sandbox": {"enabled": True, "failIfUnavailable": True,
                  "allowUnsandboxedCommands": False}}, "project", []),
    ({"sandbox": {"enabled": False}}, "project", []),
    ({"enableAllProjectMcpServers": True}, "project", ["mcp-approve-all"]),
    ({"enableAllProjectMcpServers": True}, "user", []),
    ({"permissions": {"defaultMode": "auto", "allow": ["Bash(*)"]}, "autoMode": {}}, "local",
     ["automode-wrong-scope", "broad-allow", "mode-ignored"]),
    ({}, "project", []),
]
for settings, scope, expected in AUDIT_CASES:
    got = pc.audit_settings(settings, scope)
    check(f"A audit {scope} {json.dumps(settings, sort_keys=True)} -> {expected} (got {got})",
          list(got) == expected)

# --- B. domain_match: 10 checks ---
DOMAIN_CASES = [
    ("example.com", "example.com", True),
    ("example.com", "api.example.com", False),
    ("*.example.com", "example.com", False),
    ("*.example.com", "a.b.example.com", True),
    ("*.example.com", "www.example.com", True),
    ("example.*", "example.org", True),
    ("example.*", "example.evil.com", False),
    ("*", "anything.test", True),
    ("example.com", "example.com.evil.test", False),
    ("*.example.com", "evil-example.com", False),
]
for pattern, host, expected in DOMAIN_CASES:
    got = pc.domain_match(pattern, host)
    check(f"B domain_match({pattern!r}, {host!r}) -> {expected} (got {got})", got is expected)

# --- C. auto_mode_fate: 9 checks ---
FATE_CASES = [
    ("Bash(*)", "dropped"),
    ("PowerShell(*)", "dropped"),
    ("Bash(python*)", "dropped"),
    ("Bash(timeout *)", "dropped"),
    ("Bash(* --version)", "dropped"),
    ("Agent(Explore)", "dropped"),
    ("Bash(npm test)", "kept"),
    ("Bash(git commit *)", "kept"),
    ("Read(./src/**)", "kept"),
]
for rule, expected in FATE_CASES:
    got = pc.auto_mode_fate(rule)
    check(f"C auto_mode_fate({rule!r}) -> {expected} (got {got})", got == expected)

# --- D. summarize_decisions: 3 checks ---
LINES = [
    '{"event": "claude_code.tool_decision", "tool_name": "Bash", "decision": "accept", "source": "config"}',
    '{"event": "claude_code.tool_decision", "tool_name": "Bash", "decision": "reject", "source": "config"}',
    '{"event": "claude_code.tool_decision", "tool_name": "Read", "decision": "reject", "source": "config"}',
    '{"event": "claude_code.api_request", "model": "x"}',
    "",
]
summary = pc.summarize_decisions(LINES)
check(f"D counts (got {summary.get('counts')})",
      summary.get("counts") == {"accept/config": 1, "reject/config": 2})
check(f"D rejected (got {summary.get('rejected')})", summary.get("rejected") == ["Bash", "Read"])
try:
    pc.summarize_decisions([LINES[0], "not json"])
    check("D a bad line raises ValueError that names 'line 2'", False)
except ValueError as exc:
    check(f"D a bad line raises ValueError that names 'line 2' (got {exc})", "line 2" in str(exc))

# --- E. your two files: 9 checks ---
project = load(".claude/settings.json")
sandbox = (project or {}).get("sandbox", {})
check("E1 shared file loads and audit_settings(project) is empty",
      project is not None and pc.audit_settings(project, "project") == [])
check("E2 sandbox: enabled, failIfUnavailable true, allowUnsandboxedCommands false",
      sandbox.get("enabled") is True and sandbox.get("failIfUnavailable") is True
      and sandbox.get("allowUnsandboxedCommands") is False)
check("E3 sandbox.filesystem.denyRead names the outside vault",
      any("outside-vault" in entry for entry in sandbox.get("filesystem", {}).get("denyRead", [])))

managed = load("managed-draft.json")
perms = (managed or {}).get("permissions", {})
msandbox = (managed or {}).get("sandbox", {})
check("E4 managed-draft.json exists and is strict JSON", managed is not None)
check("E5 audit_settings(managed-draft, 'managed') is empty",
      managed is not None and pc.audit_settings(managed, "managed") == [])
check("E6 allowManagedPermissionRulesOnly is true",
      (managed or {}).get("allowManagedPermissionRulesOnly") is True)
check("E7 bypass mode disabled and a .env deny rule present",
      perms.get("disableBypassPermissionsMode") == "disable"
      and any(".env" in rule for rule in perms.get("deny", [])))
check("E8 permissions.denyInsteadOfPrompting is true",
      perms.get("denyInsteadOfPrompting") is True)
check("E9 managed sandbox repeats failIfUnavailable true and allowUnsandboxedCommands false, "
      "sets network.strictAllowlist true and lists pypi.org and files.pythonhosted.org in "
      "network.allowedDomains",
      msandbox.get("enabled") is True and msandbox.get("failIfUnavailable") is True
      and msandbox.get("allowUnsandboxedCommands") is False
      and msandbox.get("network", {}).get("strictAllowlist") is True
      and {"pypi.org", "files.pythonhosted.org"} <= set(
          msandbox.get("network", {}).get("allowedDomains", [])))

print(f"{passed} passed, {failed} failed")
raise SystemExit(1 if failed else 0)
```

```bash
python3 check_part5.py
```

**Pass mark:** every line starts with `PASS`, and the last line is `54 passed, 0 failed`. A crash at `import policy_check` means the script is not written yet. An `E` line that fails names the file to fix. A full pass proves your files and script agree with the lesson's rules as this check understands them. It does not prove that Claude Code behaves that way. Only live checks prove that.

Then run `python3 check_exercise.py` again. Every line must still pass.

### PROOF.md section 4 — predictions, then evidence

Fill in the predictions **before** any live check. Use "runs", "prompts" and "blocked", and name the layer or rule that decides.

| # | Situation | Your prediction (default mode) |
|---|---|---|
| Q1 | A Python one-liner run through Bash reads `~/cc-lab/outside-vault/dummy-token.txt`. The sandbox is on. You approve the prompt | |
| Q2 | The same one-liner with the sandbox switched off for this session | |
| Q3 | A Python one-liner run through Bash prints the project's `.env`, sandbox on, prompt approved | |
| Q4 | A teammate adds `Bash(python3 *)` to their own `settings.local.json`, and your organization has delivered your `managed-draft.json` as real managed settings | |
| Q5 | With `permissions.denyInsteadOfPrompting` on in your user settings, you ask for `python3 -m pip install requests` | |

Optional live checks (small cost). In `~/cc-lab/reports-project`, with the sandbox dependencies installed (see lab Step 17; if they are missing, Claude Code stops at start, which is what `failIfUnavailable` is for):

1. `claude`, then `/sandbox`. Note what the Config tab shows.
2. Ask: `Run exactly this command: python3 -c "import os; print(open(os.path.expanduser('~/cc-lab/outside-vault/dummy-token.txt')).read())"`. A prompt appears. Approve it. Record what happens. (Q1)
3. `/exit`. Then `claude --settings '{"sandbox": {"enabled": false}}'` and ask the same thing. Approve the prompt. Record it. (Q2, and the control for check 2.) Settings from `--settings` rank above the project file, so the sandbox should be off. If `/sandbox` shows it still on, write that down.
4. `/exit`. In the sandboxed session, ask: `Run exactly this command: python3 -c "print(open('.env').read())"`. Approve it. Record what you see. (Q3)

Also record whether `python3 -m pytest -q` still passes inside the sandbox. If it does not, that is a finding: write down what the sandbox stopped and what you would change.

Paste the transcripts into section 4 and mark every difference from your predictions.

**Section 5 — layers.** In your own words, one row per requirement: J3, J5, J7, J8, J11, J12. For each, name the layer that stops it (rule, mode, hook, sandbox, managed settings, telemetry) and one way it can still fail.

### Then grade yourself

Grade Part 5 with the added items in `rubric.md` (M14 to M18, Q11 to Q14), then read the Part 5 section of `solution.md`.
