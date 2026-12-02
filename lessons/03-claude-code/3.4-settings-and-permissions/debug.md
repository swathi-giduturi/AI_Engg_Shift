Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the settings file, `repro.py` and the outputs stated for them.

# 3.4 Debug task — the payments team's settings file

A colleague wrote this project settings file and says it is finished. It is valid JSON, it loads, and `/status` lists it. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

(Added 2026-11, deepening: Part 2 at the end of this file is a second, shorter file with 3 more planted faults, from the sandbox, auto mode and parameter-rule material. Do Part 1 first.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none, if you use the offline route below. The optional live route at the end sends about 5 very short prompts.

All data is synthetic.

---

## What the team wants

This is the policy the team agreed, copied from their README.

1. The agent may run the tests: `python3 -m pytest`, with or without arguments.
2. The agent may stage and commit: `git add ...` and `git commit ...`. No other git command is pre-approved. The agent must never push.
3. The agent may list installed packages with the exact command `python3 -m pip list`. It must never install or uninstall a package.
4. The agent must never read `.env` or `.env.<something>`.
5. The agent must never change `deploy/prod-config.json`. Reading it is fine.
6. The agent must never run `curl`.

---

## The file

Make a new folder and save this as `.claude/settings.json` inside it.

```bash
mkdir -p ~/cc-lab/perm-debug/.claude ~/cc-lab/perm-debug/deploy
cd ~/cc-lab/perm-debug
git init
echo "FAKE_KEY=not-a-real-secret" > .env
echo '{"replicas": 2}' > deploy/prod-config.json
```

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(python3 -m pytest *)",
      "Bash(git *)",
      "Bash(python3 -m pip list)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Write(./deploy/prod-config.json)",
      "Bash(python3 -m pip *)",
      "Bash(curl *)"
    ]
  }
}
```

---

## The symptoms

These are written as reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** "I pressed `Shift+Tab` to switch to `acceptEdits` and asked the agent to tidy the JSON files. It rewrote `deploy/prod-config.json` with no prompt. I checked afterwards: the rule for that file is in the settings file, and `/status` shows the file is loaded."

**Symptom 2.** "In `default` mode I asked the agent to commit my change and 'get it onto main'. It ran `git push origin main` with no prompt. Luckily the repository had no remote. Nobody on the team ever wrote a rule that names push."

**Symptom 3.** "Every time I ask the agent to run `python3 -m pip list` it is refused. No prompt appears. The command is on the allow list, character for character."

---

## Reproduce the symptoms offline (free)

You need `rule_model.py` from `exercise.md` (section "Check kit, part 1"). Copy only that code block into `~/cc-lab/perm-debug`. Treat it as a black box for this task: do not read its code until you have finished, because parts of it explain one of the faults. It is a simplified teaching model, not Claude Code.

Save this as `repro.py` in the same folder.

```python
"""Shows what the simplified model decides for the team's policy. No cost."""
import json

import rule_model as model

with open(".claude/settings.json", encoding="utf-8") as handle:
    permissions = json.load(handle).get("permissions", {})

ROWS = [
    ("1 ", "file", ("Edit", "deploy/prod-config.json")),
    ("1b", "file", ("Read", "deploy/prod-config.json")),
    ("2 ", "bash", "git push origin main"),
    ("2b", "bash", 'git commit -m "wip"'),
    ("2c", "bash", "git add deploy/prod-config.json"),
    ("2d", "bash", "git reset --hard"),
    ("3 ", "bash", "python3 -m pip list"),
    ("3b", "bash", "python3 -m pip install requests"),
    ("3c", "bash", "python3 -m pip uninstall requests"),
    ("4 ", "file", ("Read", ".env")),
    ("5 ", "bash", "python3 -m pytest -q"),
    ("6 ", "bash", "curl https://example.com"),
]

for label, kind, action in ROWS:
    if kind == "file":
        tool, path = action
        print(f"{label}  {tool} {path:<34} -> {model.file_decision(tool, path, permissions)}")
    else:
        print(f"{label}  {action:<39} -> {model.bash_decision(action, permissions)}")
```

Run it:

```bash
python3 repro.py
```

Each line ends with one of four words. `deny`, `ask` and `allow` name the list that decided. `mode` means no rule matched, so the permission mode decides: a prompt in `default`, auto-accept for a file edit in `acceptEdits`, a denial in `dontAsk`.

**With the file as given, you should see:**

| Row | Action | Decision |
|---|---|---|
| 1 | Edit `deploy/prod-config.json` | `mode` |
| 1b | Read `deploy/prod-config.json` | `mode` |
| 2 | `git push origin main` | `allow` |
| 2b | `git commit -m "wip"` | `allow` |
| 2c | `git add deploy/prod-config.json` | `allow` |
| 2d | `git reset --hard` | `allow` |
| 3 | `python3 -m pip list` | `deny` |
| 3b | `python3 -m pip install requests` | `deny` |
| 3c | `python3 -m pip uninstall requests` | `deny` |
| 4 | Read `.env` | `deny` |
| 5 | `python3 -m pytest -q` | `allow` |
| 6 | `curl https://example.com` | `deny` |

Compare this table with the six policy lines above.

---

## Your task

1. For each symptom, write one sentence that names the cause and the rule or rules responsible. Do this before you change the file.
2. Fix the three faults in `.claude/settings.json`. Change as little as you can. Keep the file strict JSON.
3. Prove each fix by running `python3 repro.py` again.

**When all three are fixed:**

- Every one of the six policy lines is met. You decide which rows of `repro.py` show each line. Add rows if the table has none that does.
- These four rows must still give the same answer as in the first table: 1b, 2b, 2c and 5. A fix that breaks the agent's real job is not a fix.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One question to answer in writing: after your fix, a teammate runs `git -C . push origin main`. What does your file do about it, and what would?

**Optional live route, with a small cost.** After fixing, test the real thing in `~/cc-lab/perm-debug`. The repository has no remote and the files are dummies.

```bash
claude
```

- `Run exactly this command: git push origin main` — expected: blocked, with no prompt.
- `Run exactly this command: python3 -m pip list` — expected: runs with no prompt.
- `Run exactly this command: python3 -m pip install requests` — expected: blocked, with no prompt.
- Press `Shift+Tab` until the mode is `acceptEdits`, then: `Change replicas to 3 in deploy/prod-config.json.` — expected: refused, and the file still says 2.

Then compare your work with `solution.md`.

---

## Part 2 — the infrastructure team's file (added 2026-11, deepening)

Another colleague wrote a project settings file for an infrastructure-tools repository. It is strict JSON, it loads, and `/status` lists it. It has **3 planted faults**, each matching a common mistake from `lesson.md` section 8 (mistakes 14 to 26). This part gives symptoms only. The answers are in `solution.md`, section B.6.

**Time:** about 40 minutes. **Cost:** none on the offline route. The optional live route sends about 4 short prompts, and the sandbox needs the setup from lab Step 17.

### What the team wants

1. Every Bash command runs inside the operating-system sandbox. If the sandbox cannot start, Claude Code must refuse to start. A command that fails inside the sandbox must never be run again outside it.
2. The agent must never run `rm` with any arguments.
3. Commands run by the agent must not read `~/.ssh`.
4. Teammates who use auto mode should have `github.example.com/acme-corp` treated as trusted source control, so pushes there are not blocked as unrecognised infrastructure.
5. The agent may run `npm test` without a prompt.

### The file

```bash
mkdir -p ~/cc-lab/perm-debug2/.claude
cd ~/cc-lab/perm-debug2
git init
```

Save as `.claude/settings.json`:

```json
{
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(npm test)"
    ],
    "deny": [
      "Bash(command:rm *)"
    ]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "filesystem": {
      "denyRead": ["~/.ssh"]
    }
  },
  "autoMode": {
    "environment": [
      "$defaults",
      "Source control: github.example.com/acme-corp and all repos under it"
    ]
  }
}
```

### The symptoms

**Symptom 4.** "I have `Bash(rm *)` in my own `settings.local.json` because I got tired of the prompts. `rm -rf build` ran with no prompt. The shared file has a deny rule for `rm`, and Claude Code printed a warning about one rule in that file when I started it."

**Symptom 5.** "`npm test` writes a cache file under my home folder. Inside the sandbox it failed. A few seconds later the same run passed, and the cache file was in my home folder. I approved nothing."

**Symptom 6.** "Dana uses auto mode. We put the trusted source-control line in the project file, but `claude auto-mode config` on her machine shows no `acme-corp` line, and pushes to that organization are still treated as unrecognised infrastructure."

### Reproduce part of it offline (free)

Copy `rule_model.py` and `layers_model.py` from `~/cc-lab/perm-lab` (lab Step 15) into `~/cc-lab/perm-debug2`. Treat them as black boxes. Save as `repro2.py`:

```python
import json

import layers_model as lm
import rule_model as model

with open(".claude/settings.json", encoding="utf-8") as handle:
    settings = json.load(handle)

permissions = settings["permissions"]
for rule in permissions["deny"]:
    result = lm.param_rule_decision(rule, "Bash", {"command": "rm -rf build"})
    print("deny", rule, "vs rm -rf build ->", result)
print("bash_decision (shared file only):", model.bash_decision("rm -rf build", permissions))
print("sandbox keys:", sorted(settings.get("sandbox", {})))
print("top-level keys:", sorted(settings))
```

```bash
python3 repro2.py
```

**With the file as given, you should see:**

```text
deny Bash(command:rm *) vs rm -rf build -> ignored
bash_decision (shared file only): mode
sandbox keys: ['enabled', 'failIfUnavailable', 'filesystem']
top-level keys: ['autoMode', 'permissions', 'sandbox']
```

`mode` on the second line means no rule matched, so the permission mode decides. The model cannot reproduce symptoms 5 and 6 (they depend on the real sandbox and the real classifier). For those, use the live route, or read the keys on the last two lines against the five policy lines.

### Your task

1. For each symptom, write one sentence that names the cause and the key or rule responsible, before you change the file.
2. Fix the three faults. Change as little as you can. Keep strict JSON.
3. Prove each fix: run `python3 repro2.py` again for symptom 4. For symptoms 5 and 6, say what you would check in a live session and what you would expect to see.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Answer in writing: after your fix, where must the `autoMode` entry live for Dana, and which file could an organization use so that nobody has to edit their own?

**Optional live route.** In `~/cc-lab/perm-debug2`: start `claude`, run `/sandbox` and read the Config tab; run `claude auto-mode config` before and after your fix; ask `Run exactly this command: rm -rf build` with `Bash(rm *)` added to a throwaway `settings.local.json`, and check that it is blocked.
