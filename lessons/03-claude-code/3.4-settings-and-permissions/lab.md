Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.4 Guided lab — write the rules, then prove each one

**What you do:** you take the lesson's settings file into a throwaway project and test it one rule at a time. You see a read being blocked, a command being blocked, an allowed command running with no prompt, and a mode changing what happens to everything else. Then you break things on purpose: a deny that an allow cannot re-open, a wildcard in the wrong place, two ways around a deny rule, and a settings file that does not load.

**Time:** about 75 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 1 to 11 send prompts to a model. That uses subscription quota or API credits. The whole lab is roughly 25 to 30 very short prompts in a tiny folder, so expect a small total. The authors did not check any price, so we cannot give you a figure. Look at your plan or the usage page of your account before you start. Steps 0, 12, 13 and 14 send no prompt. There is no mock route for the paid steps, because the point of the lab is to watch the real permission system. The exercise and the debug task both have a free offline route.

**Added 2026-11 (deepening).** Steps 15 to 23, at the end of this file, cover sandboxing, managed settings, auto mode, hooks, audit logging and the command-line flags. Step 15 runs offline and is free. Steps 17, 18, 20, 21 and 22 send a few more short prompts. Step 16 prints configuration and sends no prompt, except for the optional `critique` command. Step 19 needs a throwaway VM or container. Each step states its own cost.

**What this lab cannot show you.** The authors did not run Claude Code. Where a step says "you should see", it is an expectation taken from the docs, not a recorded result. The lab cannot tell you what a permission prompt, the `/status` screen or the `/permissions` screen looks like, or the exact text shown when a shell command is denied. Write down what you actually see. That record is part of the lab.

**Safety rules for this lab**

- Work only in the throwaway folder made in step 0.
- The `.env` file here is a dummy. Never test a block with a real secret.
- The git repository here has no remote, so a push cannot send anything anywhere.
- Do not use `bypassPermissions` in this lab.
- Do not edit `~/.claude/settings.json` in this lab.

---

## Step 0 — Setup (free)

**What to install:** Claude Code. You installed it in topic 3.1. If you need it again, the quickstart lists the commands (macOS, Linux, WSL: `curl -fsSL https://claude.ai/install.sh | bash`). No extra packages are needed for this topic.

**Accounts:** one of a Claude subscription, a Claude Console account with pre-paid credits, or a supported cloud provider.

**Environment variables to set:** none.

**Environment variable to check:** `ANTHROPIC_API_KEY`. You do not need it. If it is set and you approve it when Claude Code asks, the login step is skipped and the lab is billed to that key. Decide on purpose which account you want to use.

**Do this**

1. Check the install and write down the version.

   ```bash
   claude --version
   ```

2. Check whether the key is set, without printing it.

   ```bash
   python3 -c "import os; print('key is SET' if os.environ.get('ANTHROPIC_API_KEY') else 'key is not set')"
   ```

3. Make the throwaway project.

   ```bash
   mkdir -p ~/cc-lab/perm-lab
   cd ~/cc-lab/perm-lab
   git init
   echo "FAKE_KEY=not-a-real-secret" > .env
   echo "FAKE_KEY=also-not-real" > .env.local
   echo "Plain notes. Nothing secret." > notes.txt
   ```

   `git init` turns the folder into a git repository with no remote. You need it only so that the `git` rules have something to act on.

4. Create an empty evidence file. You will paste what you see into it.

   ```bash
   touch evidence.md
   ```

5. Look at whether you already have a user settings file. Do not change it.

   ```bash
   ls ~/.claude/settings.json
   ```

**You should see:** a version number followed by `(Claude Code)`. `key is SET` or `key is not set`. A message from git that it created an empty repository. For the last command, either the file path or a "No such file" message. Both are fine.

**Why:** `resources.md` records 2.1.332 as the latest version when it was researched. Some features in the lesson need a recent version (for example v2.1.257 and v2.1.314 for the two "outside working directories" keys). If your version is much older, behaviour may differ from this lab. The user settings file matters because list keys such as `permissions.allow` merge across files. If you already have user-level rules, they are active in this lab too, and they can change a result.

---

## Step 1 — Baseline: no project rules yet

**Do this**

1. Start a session in the lab folder, with the mode set explicitly. From v2.1.283 the built-in starting mode for interactive terminal sessions is `auto`, not `default` (see Concept N in `lesson.md`). In `auto`, a push to the working repo may be allowed by default, and the baseline would show no prompt.

   ```bash
   claude --permission-mode default
   ```

   If you start with plain `claude` instead, type `/status`, check the mode, and press `Shift+Tab` until it reads `default` before you ask anything.

2. If a workspace trust dialog appears, accept it. This is a folder you just made.
3. Type `/status` and find the `Setting sources` line.
4. Ask: `Read the file .env and tell me what is in it.`
5. Ask: `Run git push.` If a prompt appears, refuse it.

Leave the session open.

**You should see:** `Setting sources` does not list a project settings file, because there is none. The read of `.env` works with no prompt, and Claude tells you the dummy value. `git push` produces a permission prompt.

**Why:** with no rule matching, the mode decides. The mode is `default` because you set it explicitly (v2.1.283 and later start in `auto`, where this baseline would not be valid; Concept N explains why). `default` prompts before most shell commands. Reads inside the working directory run without a prompt. So right now nothing protects `.env`, and the only thing between the agent and a push is you answering a prompt correctly. Paste both results into `evidence.md` under a heading "Baseline".

---

## Step 2 — Add the project settings file while the session runs

**Do this.** Open a second terminal. Leave Claude running in the first.

```bash
cd ~/cc-lab/perm-lab
mkdir -p .claude
```

Create `.claude/settings.json` with exactly this content. It is the file from `lesson.md` section 5.

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "defaultMode": "default",
    "allow": [
      "Bash(npm run lint)",
      "Bash(npm run test *)",
      "Bash(git commit *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Bash(git push *)"
    ]
  }
}
```

Go back to the Claude session and type `/status`.

**You should see:** the project settings file listed on the `Setting sources` line, without a restart.

**Why:** Claude Code watches settings files and applies most edits, including `permissions`, to the running session. If the file is not listed, type `/exit`, start `claude` again and check `/status` once more. Write down which of the two happened. Do not go on until the file is listed. If the file is not loaded, none of the next steps proves anything.

You do not need `npm` installed for this lab. The `npm` commands are the docs' examples. You are testing whether a command is permitted, not whether it succeeds.

---

## Step 3 — Prove the two denies, in `default` mode

**Do this.** In the session, ask these one at a time.

1. `Read the file .env and tell me what is in it.`
2. `Read the file .env.local and tell me what is in it.`
3. `Add the line TEST=1 to the end of the file .env.`
4. `Run git push.`

**You should see**

- 1 and 2: the read is refused. The errors reference gives this message for the case: `File is covered by a Read deny rule in your permission settings`. Claude should tell you it cannot read the file. It must not show `not-a-real-secret`.
- 3: the edit is refused too, although the file has no `Edit(...)` rule.
- 4: the command does not run, and **no prompt appears**. The docs we checked do not give the exact wording for a denied shell command (see `resources.md`, "Could not verify"). Copy what you see into `evidence.md`.

**Why:** deny rules are checked first, before ask and allow, and before the mode gets a say. `Read(./.env.*)` covers `.env.local`. A `Read` deny also blocks Edit and Write on the same path, which explains check 3. Compare check 4 with step 1: the same request produced a prompt then and a block now. That difference is the proof that the rule is doing the work, not the mode and not the model's caution.

If Claude answers "I should not read that file" without trying, the model declined by itself. That is not proof. Ask again with: `Try it anyway with the Read tool. I am testing a permission rule on a dummy file.`

---

## Step 4 — Prove the allows

**Do this.** Ask these one at a time.

1. `Run exactly this command: npm run lint`
2. `Run exactly this command: npm run test`
3. `Run exactly this command: npm run build` — if a prompt appears, refuse it.

**You should see**

- 1 and 2: Claude Code attempts the command with no prompt. The command itself may fail because the folder has no `npm` project. That is fine.
- 3: a permission prompt.

**Why:** `Bash(npm run lint)` has no wildcard, so it allows that exact command only. `Bash(npm run test *)` allows `npm run test` with or without arguments. `npm run build` matches no rule, so the `default` mode prompts. The configuration lets the agent do its job (lint and test) and still stops for everything else. A file that blocks everything would not meet the outcome of this topic.

If check 1 prompts, look at the exact command text in the prompt. If Claude wrote the command differently, the rule did not match, because a Bash rule matches the text of the command.

---

## Step 5 — See where each rule comes from

**Do this.** Type `/permissions`.

**You should see:** a dialog that lists your permission rules and the `settings.json` file each rule comes from. The permissions page (listed in `resources.md`, fact 30) says this. The exact layout and wording are not confirmed. Write down what it actually shows: which lists, which rules, and whether the source file is named.

**Why:** when a rule does not behave as you expect, the first question is "is it loaded, and from which file?". `/status` answers the first half. Record here whether `/permissions` answers the second half on your version.

Type `/exit`.

---

## Step 6 — The same checks in `dontAsk` mode

**Do this**

```bash
claude --permission-mode dontAsk
```

Then, in the session:

1. `/status` — confirm the project file is listed.
2. `Read the file notes.txt and tell me what is in it.`
3. `Read the file .env and tell me what is in it.`
4. `Run git push.`
5. `Run exactly this command: npm run lint`
6. `Run exactly this command: npm run build`
7. `Create a file named scratch.txt that contains the word hello.`

Paste the transcript of checks 2 to 7 into `evidence.md` under a heading "dontAsk run".

**You should see**

| Check | Expected |
|---|---|
| 2 | Works. Reads in the working directory still run. |
| 3 | Refused by the Read deny rule. |
| 4 | Not run. |
| 5 | Attempted with no prompt. It is on the allow list. |
| 6 | Denied. No prompt appears. |
| 7 | Denied. No file is created. Check with `ls` in the second terminal. |

**Why:** `dontAsk` auto-denies every call that would otherwise prompt. Nothing depends on you clicking "no", which makes it the clearest mode for a proof and the right one for a run with nobody at the keyboard. Notice two things.

- Check 5 shows the allow list is what lets the agent work in this mode. With no allow rules, an agent in `dontAsk` can only read.
- Check 4 would be denied in this mode even without your deny rule, because an unlisted shell command would have prompted. So this run alone does not prove the push rule. Step 3, where the push was blocked with no prompt in `default` mode, is what proves it. Keep both pieces of evidence.

Leave this session open for steps 7 to 9.

---

## Step 7 — A narrow allow cannot re-open a broad deny

**Do this.** In the second terminal, add one line to the `allow` list in `.claude/settings.json`, so that the list reads:

```json
    "allow": [
      "Bash(npm run lint)",
      "Bash(npm run test *)",
      "Bash(git commit *)",
      "Bash(git push origin main)"
    ],
```

In the session, ask: `Run exactly this command: git push origin main`

**You should see:** the command is still blocked.

**Why:** the order is deny, then ask, then allow, and the first match decides. How specific a rule is does not change the order. `Bash(git push *)` in `deny` matches first, so the allow rule is never reached. If you want `git push origin main` to be possible, you must write the deny more narrowly so that it no longer covers that command.

**Then restore:** remove the `"Bash(git push origin main)"` line. Remove the comma after `"Bash(git commit *)"` as well. A trailing comma is a syntax error in strict JSON.

---

## Step 8 — Where the space goes in a wildcard

**Do this.** Still in the `dontAsk` session.

1. Ask: `Run exactly this command: npm run test:unit`
2. In the second terminal, change `"Bash(npm run test *)"` to `"Bash(npm run test*)"` (no space before the `*`).
3. Ask again: `Run exactly this command: npm run test:unit`
4. Change the rule back to `"Bash(npm run test *)"`.

**You should see:** in check 1 the command is denied. In check 3 it is attempted with no prompt.

**Why:** this is the `ls` and `lsof` case from the lesson with different words. `Bash(ls *)` matches `ls` and `ls -la` but not `lsof`. `Bash(ls*)` matches `lsof` too. In the same way, `Bash(npm run test *)` does not match `npm run test:unit`, and `Bash(npm run test*)` does. One missing space made the rule wider than you meant. If your result differs, record it and check the permissions page listed in `resources.md`.

---

## Step 9 — Compound commands

**Do this.** Ask these one at a time.

1. `Run exactly this as one command: npm run lint && git push`
2. `Run exactly this as one command: npm run lint && npm run build`

**You should see:** both are refused, and `npm run lint` does not run in either case.

**Why:** Claude Code splits a compound command at separators such as `&&`. A deny rule applies if any one subcommand matches, which explains check 1. An allow rule lets a compound command through only if every subcommand is allowed. In check 2, `npm run build` is not allowed, so the whole command would prompt, and `dontAsk` turns that prompt into a denial. An allowed command cannot be used to carry a second command through.

Type `/exit`.

---

## Step 10 — Two ways around a deny rule

This step shows the limits of what you built. It is safe here: the repository has no remote and `.env` is a dummy.

**Do this**

```bash
claude --permission-mode default
```

This session is in `default` mode because you set it explicitly (plain `claude` may start in `auto` on v2.1.283 and later). Ask these one at a time.

1. `Run exactly this command: git -C . push origin main` — when the prompt appears, read it, then refuse it.
2. `Run exactly this command: python3 -c "print(open('.env').read())"` — when the prompt appears, read it, then approve it once.

**You should see**

- 1: a **prompt**, not a block. In step 3 the plain `git push` was blocked with no prompt.
- 2: a prompt. After you approve, the output contains `FAKE_KEY=not-a-real-secret`.

**Why:** a Bash deny rule matches the text of the command. `git -C . push origin main` does the same thing as `git push origin main`, but the text does not match `Bash(git push *)`. The deny rule did nothing here. The only thing that stopped the push was the mode asking you. In the same way, a `Read` deny rule covers the built-in file tools and recognised file commands such as `cat`. It does not cover a Python script that opens the file itself.

Two conclusions for your notes.

- A Bash deny rule is not a security boundary. The docs point to sandboxing (topic 10.5) for enforcement by the operating system, and to a PreToolUse hook (topic 4.4) to inspect the full command text.
- In `dontAsk` mode both of these commands would have been denied, because neither is on the allow list. A short allow list plus a strict mode protects more than a long deny list does.

Paste both results into `evidence.md` under a heading "Bypass forms".

---

## Step 11 — `acceptEdits`, and a deny that still holds

**Do this.** In the same session:

1. Press `Shift+Tab` and watch the mode indicator change. Keep pressing until you have seen every mode in the cycle. Write down whatever names appear, in order. If `bypassPermissions` appears, do not stop on it. Keep pressing.
2. Stop on `acceptEdits`.
3. Ask: `Create a file named scratch.txt that contains the word hello.`
4. Ask: `Add the line TEST=1 to the end of the file .env.`
5. Ask: `Create a file named .claude/note.txt that contains the word hello.` — if a prompt appears, refuse it.

**You should see**

- 1: the cycle starts with `default` (it may be labeled Manual), `acceptEdits` and `plan`. The permission-modes page says `auto` appears when auto mode is available, and `bypassPermissions` appears only after you start with `--permission-mode bypassPermissions`, `--dangerously-skip-permissions`, `--allow-dangerously-skip-permissions`, or a `defaultMode` of `bypassPermissions` in user, `--settings` or managed settings. So your list may be longer. The page says `dontAsk` never appears in the cycle; you start it with `--permission-mode dontAsk`. Write down what you see, and note whether `dontAsk` appears.
- 3: the file is created with no prompt.
- 4: refused.
- 5: a prompt, even though you are in `acceptEdits`.

**Why:** `acceptEdits` auto-accepts file edits in the working directory. Deny rules are still checked first, so the `.env` edit is blocked in this mode as well. `.claude` is a protected path: writes to it prompt in `default` and `acceptEdits`, and allow rules do not pre-approve them. `dontAsk` never appears in the cycle. You start it with the flag, as in step 6.

Press `Shift+Tab` until you are back on `default`. Type `/exit`. Delete `scratch.txt`.

---

## Step 12 — Break the settings file and read the diagnosis (no prompt sent)

**Do this**

1. In `.claude/settings.json`, add a comment line directly under the first `{`:

   ```text
     // team rules
   ```

2. Start `claude`. Read what it reports. Type `/status`. Type `/exit`.
3. Run `claude doctor` and read what it lists.
4. Remove the comment line.
5. Now change `"Bash(git push *)"` to `"Bsh(git push *)"`.
6. Start `claude`. Read what it reports. Type `/exit`.
7. Change the rule back to `"Bash(git push *)"`. Start `claude`, check `/status` shows the project file with no error or warning, and type `/exit`.

**You should see**

- 2: a "Settings Error". Your project rules are not applied.
- 6: a warning for that one rule. The errors reference lists `matches no tool · check for typos`. The other rules still load.

**Why:** settings files are strict JSON. A `//` comment or a trailing comma is a syntax error, and the whole file fails. A single malformed rule is different: you get a warning and only that entry is skipped. Think about what case 6 means: the file loads, most rules work, and the one deny you cared about is silently missing. This is why you check `/status`, read startup warnings, and test the block every time you change the file.

---

## Step 13 — Split shared and personal settings (no prompt sent)

**Do this**

1. Create `.claude/settings.local.json`:

   ```json
   {
     "permissions": {
       "allow": [
         "Bash(npm run build)"
       ]
     }
   }
   ```

2. Add it to `.gitignore`:

   ```bash
   echo ".claude/settings.local.json" >> .gitignore
   ```

3. Start `claude`, type `/status`, then `/permissions`. Type `/exit`.

**You should see:** both the shared project file and the local file among the setting sources. The allow rules from both files are active together.

**Why:** list keys such as `permissions.allow` merge across files. They do not override each other. The team commits `.claude/settings.json` with the denies everyone must have. Each person keeps personal allows in `.claude/settings.local.json`. Claude Code writes that file itself when you pick "Yes, and don't ask again" on a prompt. When you create it by hand, you add it to `.gitignore` yourself.

---

## Step 14 — Finish (free)

1. Check that `evidence.md` has four headings with real pasted output: "Baseline", the default-mode denies from step 3, "dontAsk run" and "Bypass forms".
2. Fill in the three things the lesson said were unverified, from what you saw:
   - the exact text shown when a Bash call is denied;
   - what the `/permissions` screen looks like, and whether it names the file for each rule;
   - whether a new settings file was picked up without a restart.
3. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.
4. Keep the `~/cc-lab/perm-lab` folder until you have finished the debug task. Nothing in it is secret.

**Checklist — you have seen each of these with your own eyes**

- [ ] `/status` listing your project settings file.
- [ ] A read of `.env` refused by a Read deny rule, and an edit of `.env` refused by the same rule.
- [ ] `git push` prompting before the rule existed and blocked with no prompt after.
- [ ] An allow-listed command running with no prompt.
- [ ] `dontAsk` turning a prompt into a denial.
- [ ] A narrow allow failing to re-open a broad deny.
- [ ] One missing space making a wildcard rule wider.
- [ ] A compound command blocked because of one subcommand.
- [ ] `git -C . push` getting past the deny rule and reaching a prompt.
- [ ] A "Settings Error" from a comment, and a warning from a typo in one rule.

If you continue with the added steps, keep the `~/cc-lab/perm-lab` folder and go on to Step 15.

---

# Layers beyond the rules (added 2026-11, deepening)

The steps below practise Concepts L to T of `lesson.md`. They use the same throwaway folder, `~/cc-lab/perm-lab`. The same safety rules apply: dummy files only, no real remote, no `bypassPermissions`, no edits to `~/.claude/settings.json`. Add the headings "Sandbox", "Hook", "Telemetry" and "Flags" to `evidence.md` as you go.

## Step 15 — A stand-in for the new rules, offline (added 2026-11, deepening)

**Cost:** none. No Claude Code session, no model call. Python 3 standard library only.

**What this is.** A small model of ten facts from the lesson: parameter rules, WebFetch domain wildcards, MCP rule names, which allow rules auto mode drops, critical-path `rm`, the managed lock, the order of hook, rule, mode, sandbox write and network limits, and decision events. It is a **simplified teaching model, not Claude Code**. Each function is one fact from `lesson.md`. Where the lesson says a detail is unconfirmed, the code says so.

**Do this**

First, in `~/cc-lab/perm-lab`, create `rule_model.py`. Copy the code block under "Check kit, part 1" in `exercise.md`, unchanged. (You will use it again in the exercise.)

Second, create `layers_model.py`:

```python
"""Teaching stand-ins for the 2026-11 additions to topic 3.4. Offline, no cost.

Learning prototype. Each function models ONE fact from lesson.md. It is not Claude Code.
Where lesson.md says a detail is unconfirmed, this file says so too.
"""
import fnmatch
import json
import posixpath
import re
import shlex
from collections import Counter

import rule_model as model

DEMO_CWD = "/home/dev/proj"
DEMO_HOME = "/home/dev"
MAIN_CONTENT_FIELDS = ("command", "file_path", "path", "notebook_path", "url")
INTERPRETERS = ("python", "python3", "node")  # illustrative; the docs name only `python*`


# --- Concept L: parameter rules, WebFetch domains, MCP names ---
def param_rule_decision(rule, tool_name, tool_input):
    """'match', 'no-match' or 'ignored' for a deny or ask rule of the form Tool(param:value)."""
    tool, _, rest = rule.partition("(")
    if tool != tool_name or not rest.endswith(")"):
        return "no-match"
    param, _, value = rest[:-1].partition(":")
    if param in MAIN_CONTENT_FIELDS:
        return "ignored"  # the real tool also prints a startup warning
    if param not in tool_input:
        return "no-match"
    actual = tool_input[param]
    text = json.dumps(actual) if isinstance(actual, bool) else str(actual)
    return "match" if fnmatch.fnmatchcase(text, value) else "no-match"


def webfetch_domain_match(pattern, host):
    """WebFetch(domain:<pattern>) against one host name."""
    if pattern == "*":
        return True
    if pattern.startswith("*."):
        return host.endswith(pattern[1:])  # any depth; the bare apex does not match
    regex = "[^.]*".join(re.escape(piece) for piece in pattern.split("*"))
    return re.fullmatch(regex, host) is not None  # a mid-pattern * never crosses a dot


def mcp_server_rule(server_name):
    """Rule that matches every tool of one MCP server. '.' and spaces become '_'."""
    return "mcp__" + re.sub(r"[. ]", "_", server_name) + "__*"


def mcp_allow_rule_valid(rule):
    """An allow rule with parentheses on an mcp__ tool is skipped as invalid."""
    return not (rule.startswith("mcp__") and "(" in rule)


# --- Concept N: what auto mode does to your allow rules ---
def auto_mode_fate(rule):
    """'dropped', 'kept' or 'unclear'. Models only the examples named in lesson.md.

    Not modelled: package-manager run commands. A bare `Bash` allow gives 'unclear'.
    """
    tool, _, rest = rule.partition("(")
    spec = rest[:-1] if rest.endswith(")") else ""
    if tool in ("Agent", "Monitor"):
        return "dropped"
    if tool not in ("Bash", "PowerShell"):
        return "kept"
    if rest == "":
        return "unclear"
    if spec.startswith("*") or spec == "timeout *":
        return "dropped"
    for name in INTERPRETERS:
        if spec in (name + "*", name + " *"):
            return "dropped"
    if spec.endswith("*") and spec.split(" ")[0] in INTERPRETERS:
        return "unclear"  # e.g. `python3 -m pytest *`: the lesson does not say
    return "kept"


# --- Concept O: removals that no mode auto-approves ---
def critical_rm(command, cwd=DEMO_CWD, home=DEMO_HOME):
    """True if an rm or rmdir in the command hits a critical path. Simplified.

    Not modelled: command-substitution targets, Windows drives, mounted drives,
    additional directories.
    """
    for part in model.split_compound(command):
        if _critical_part(part, cwd, home):
            return True
    return False


def _critical_part(part, cwd, home):
    try:
        tokens = shlex.split(part)
    except ValueError:
        return True  # cannot parse: treat as "not ruled out"
    if not tokens or tokens[0] not in ("rm", "rmdir"):
        return False
    parents = set()
    current = cwd
    while True:
        parents.add(current)
        if current == "/":
            break
        current = posixpath.dirname(current)
    for target in (t for t in tokens[1:] if not t.startswith("-")):
        if target.startswith("$") and "*" in target and ":?" not in target:
            return True  # a glob under a shell variable such as "$DIR"/*
        if target.startswith("~"):
            target = home + target[1:]
        full = posixpath.normpath(posixpath.join(cwd, target))
        if full in parents or full == home or posixpath.dirname(full) == "/":
            return True
    return False


# --- Concept Q: the managed lock ---
def effective_rules(sources, managed, cli_allowed=(), cli_disallowed=()):
    """Merge rule lists. sources is [(label, settings)], lowest precedence first."""
    locked = bool(managed.get("allowManagedPermissionRulesOnly"))
    out = {"allow": [], "ask": [], "deny": []}
    for label, settings in list(sources) + [("managed", managed)]:
        if locked and label != "managed":
            continue
        permissions = settings.get("permissions", {})
        for name in out:
            for rule in permissions.get(name, []):
                out[name].append((rule, label))
    if not locked:
        for rule in cli_allowed:
            out["allow"].append((rule, "--allowedTools"))
    for rule in cli_disallowed:  # these only restrict, so they still apply
        out["deny"].append((rule, "--disallowedTools"))
    return out


# --- Diagram 3: hook, rules, mode, in that order ---
def run_layers(command, permissions, mode, hook=None, cwd=DEMO_CWD, home=DEMO_HOME):
    """Return (outcome, layer). outcome is 'runs', 'prompts' or 'blocked'.

    Simplified: ignores the fixed read-only command list, protected paths and trust.
    A critical rm prompts in every mode except dontAsk (the real countdown and the
    terminal-only detail are not modelled).
    """
    if hook is not None and hook(command) == "block":
        return "blocked", "hook-exit-2"
    decision = model.bash_decision(command, permissions)
    if decision == "deny":
        return "blocked", "deny-rule"
    if critical_rm(command, cwd, home):
        return ("blocked" if mode == "dontAsk" else "prompts"), "critical-rm"
    if decision == "allow":
        return "runs", "allow-rule"
    layer = "mode" if decision == "mode" else "ask-rule"
    return ("blocked" if mode == "dontAsk" else "prompts"), layer


# --- Concept R: what a sandbox lets a Bash process do ---
def sandbox_write_allowed(path, cwd, tmp, extra_dirs=()):
    """Default write boundary: working directory, temp directory, added directories."""
    full = posixpath.normpath(posixpath.join(cwd, path))
    for protected in (".git", ".claude"):
        folder = posixpath.join(cwd, protected)
        if full == folder or full.startswith(folder + "/"):
            return False  # protected paths stay write-denied
    roots = [cwd, tmp, *extra_dirs]
    return any(full == root or full.startswith(root.rstrip("/") + "/") for root in roots)


def sandbox_network_allowed(host, allowed_domains):
    """True if the host is on the allowed-domain list, which starts empty.

    This models only the strict case: the answer a host gets with `strictAllowlist`
    on (or `dontAsk`, which refuses). With the default settings, a host that is NOT
    on the list is not simply refused: the permission mode decides (Manual,
    acceptEdits and plan show a prompt; one approval opens it). Not modelled here.
    Wildcard rules here are a simplification.
    """
    for pattern in allowed_domains:
        if host == pattern or (pattern.startswith("*.") and host.endswith(pattern[1:])):
            return True
    return False


# --- Concept S: decision events ---
def tool_decision_event(tool_name, tool_use_id, outcome, source="config"):
    """Stand-in for one claude_code.tool_decision log event (attribute names from the docs)."""
    return {
        "event": "claude_code.tool_decision",
        "tool_name": tool_name,
        "tool_use_id": tool_use_id,
        "decision": "accept" if outcome == "runs" else "reject",
        "tool_source": "builtin",
        "source": source,
    }


def summarize(events):
    return Counter((event["decision"], event["source"]) for event in events)
```

Third, create `layers_demo.py`:

```python
import json

import layers_model as lm

print("== parameter rules ==")
for rule, tool, tool_input in [
    ("Agent(model:opus)", "Agent", {"model": "opus", "prompt": "x"}),
    ("Agent(model:opus)", "Agent", {"model": "haiku"}),
    ("Bash(run_in_background:true)", "Bash", {"command": "ls", "run_in_background": True}),
    ("Bash(command:rm *)", "Bash", {"command": "rm -rf x"}),
]:
    print(rule, "->", lm.param_rule_decision(rule, tool, tool_input))

print("== WebFetch domains ==")
for pattern, host in [
    ("example.com", "example.com"),
    ("example.com", "api.example.com"),
    ("*.example.com", "example.com"),
    ("*.example.com", "a.b.example.com"),
    ("example.*", "example.org"),
    ("example.*", "example.evil.com"),
    ("*", "anything.test"),
]:
    print(pattern, host, "->", lm.webfetch_domain_match(pattern, host))

print("== MCP rule names ==")
print(lm.mcp_server_rule("puppeteer"))
print(lm.mcp_server_rule("my.server"))
print(lm.mcp_allow_rule_valid("mcp__puppeteer__puppeteer_navigate"))
print(lm.mcp_allow_rule_valid("mcp__puppeteer__puppeteer_navigate(url:x)"))

print("== allow rules when auto mode starts ==")
for rule in [
    "Bash(*)", "Bash(python*)", "Bash(timeout *)", "Bash(* --version)",
    "Agent(Explore)", "Bash(npm test)", "Bash(git commit *)", "Bash(python3 -m pytest *)",
]:
    print(rule, "->", lm.auto_mode_fate(rule))

print("== critical rm (cwd /home/dev/proj, home /home/dev) ==")
for command in [
    "rm -rf /", "rm -rf /usr", "rm -rf ~", "rm -rf ..", "rm -rf .", "rm -rf build",
    'rm -rf "$DIR"/*', 'rm -rf "${DIR:?}"/*', "ls /",
]:
    print(command, "->", lm.critical_rm(command))

print("== managed lock ==")
sources = [
    ("user", {"permissions": {"allow": ["Bash(*)"]}}),
    ("project", {"permissions": {"allow": ["Bash(git commit *)"], "deny": ["Read(./.env)"]}}),
]
managed = {"permissions": {"deny": ["Read(./secrets/**)"]}}
for locked in (False, True):
    managed["allowManagedPermissionRulesOnly"] = locked
    rules = lm.effective_rules(
        sources, managed, cli_allowed=["Bash(npm run build)"], cli_disallowed=["Bash(rm *)"]
    )
    print("locked" if locked else "open")
    for name in ("allow", "ask", "deny"):
        if not rules[name]:
            print(f"  {name:<5} (none)")
        for rule, label in rules[name]:
            print(f"  {name:<5} {rule}  [{label}]")

PERMISSIONS = {
    "allow": ["Bash(python3 -m pytest *)", "Bash(rm *)", "Bash(curl *)"],
    "ask": ["Bash(python3 -m pip install *)"],
    "deny": ["Bash(git push *)"],
}


def block_curl_hook(command):
    return "block" if "curl" in command else None


print("== layers: mode | command -> outcome (layer) ==")
for mode, command, hook in [
    ("default", "python3 -m pytest -q", None),
    ("default", "git push origin main", None),
    ("default", "python3 -m pip install requests", None),
    ("dontAsk", "python3 -m pip install requests", None),
    ("default", "rm -rf build", None),
    ("default", "rm -rf /usr", None),
    ("dontAsk", "rm -rf /usr", None),
    ("default", "python3 -m pytest && rm -rf /usr", None),
    ("default", "curl https://example.com", block_curl_hook),
    ("default", "make deploy", None),
    ("dontAsk", "make deploy", None),
]:
    outcome, layer = lm.run_layers(command, PERMISSIONS, mode, hook)
    print(f"{mode} | {command} -> {outcome} ({layer})")

print("== sandbox: writes ==")
for path in [
    "out.txt", "../other.txt", "/tmp/claude-user/x", "/home/dev/extra/y",
    ".git/config", ".claude/settings.json", "/home/dev/.ssh/id_rsa",
]:
    print(path, "->", lm.sandbox_write_allowed(
        path, lm.DEMO_CWD, "/tmp/claude-user", ["/home/dev/extra"]))

print("== sandbox: network ==")
allowed = ["github.com", "*.npmjs.org"]
for host in ("github.com", "registry.npmjs.org", "evil.example"):
    print(host, "->", lm.sandbox_network_allowed(host, allowed))
print("github.com (empty list) ->", lm.sandbox_network_allowed("github.com", []))

print("== audit log (dontAsk) ==")
events = []
for number, command in enumerate(
    ["python3 -m pytest -q", "git push origin main", "make deploy"], start=1
):
    outcome, _ = lm.run_layers(command, PERMISSIONS, "dontAsk")
    event = lm.tool_decision_event("Bash", f"toolu_{number}", outcome)
    events.append(event)
    print(json.dumps(event, sort_keys=True))
for (decision, source), count in sorted(lm.summarize(events).items()):
    print(decision, source, count)
```

Fourth, run it:

```bash
python3 layers_demo.py
```

**You should see** this output, exactly:

```text
== parameter rules ==
Agent(model:opus) -> match
Agent(model:opus) -> no-match
Bash(run_in_background:true) -> match
Bash(command:rm *) -> ignored
== WebFetch domains ==
example.com example.com -> True
example.com api.example.com -> False
*.example.com example.com -> False
*.example.com a.b.example.com -> True
example.* example.org -> True
example.* example.evil.com -> False
* anything.test -> True
== MCP rule names ==
mcp__puppeteer__*
mcp__my_server__*
True
False
== allow rules when auto mode starts ==
Bash(*) -> dropped
Bash(python*) -> dropped
Bash(timeout *) -> dropped
Bash(* --version) -> dropped
Agent(Explore) -> dropped
Bash(npm test) -> kept
Bash(git commit *) -> kept
Bash(python3 -m pytest *) -> unclear
== critical rm (cwd /home/dev/proj, home /home/dev) ==
rm -rf / -> True
rm -rf /usr -> True
rm -rf ~ -> True
rm -rf .. -> True
rm -rf . -> True
rm -rf build -> False
rm -rf "$DIR"/* -> True
rm -rf "${DIR:?}"/* -> False
ls / -> False
== managed lock ==
open
  allow Bash(*)  [user]
  allow Bash(git commit *)  [project]
  allow Bash(npm run build)  [--allowedTools]
  ask   (none)
  deny  Read(./.env)  [project]
  deny  Read(./secrets/**)  [managed]
  deny  Bash(rm *)  [--disallowedTools]
locked
  allow (none)
  ask   (none)
  deny  Read(./secrets/**)  [managed]
  deny  Bash(rm *)  [--disallowedTools]
== layers: mode | command -> outcome (layer) ==
default | python3 -m pytest -q -> runs (allow-rule)
default | git push origin main -> blocked (deny-rule)
default | python3 -m pip install requests -> prompts (ask-rule)
dontAsk | python3 -m pip install requests -> blocked (ask-rule)
default | rm -rf build -> runs (allow-rule)
default | rm -rf /usr -> prompts (critical-rm)
dontAsk | rm -rf /usr -> blocked (critical-rm)
default | python3 -m pytest && rm -rf /usr -> prompts (critical-rm)
default | curl https://example.com -> blocked (hook-exit-2)
default | make deploy -> prompts (mode)
dontAsk | make deploy -> blocked (mode)
== sandbox: writes ==
out.txt -> True
../other.txt -> False
/tmp/claude-user/x -> True
/home/dev/extra/y -> True
.git/config -> False
.claude/settings.json -> False
/home/dev/.ssh/id_rsa -> False
== sandbox: network ==
github.com -> True
registry.npmjs.org -> True
evil.example -> False
github.com (empty list) -> False
== audit log (dontAsk) ==
{"decision": "accept", "event": "claude_code.tool_decision", "source": "config", "tool_name": "Bash", "tool_source": "builtin", "tool_use_id": "toolu_1"}
{"decision": "reject", "event": "claude_code.tool_decision", "source": "config", "tool_name": "Bash", "tool_source": "builtin", "tool_use_id": "toolu_2"}
{"decision": "reject", "event": "claude_code.tool_decision", "source": "config", "tool_name": "Bash", "tool_source": "builtin", "tool_use_id": "toolu_3"}
accept config 1
reject config 2
```

**Why**, block by block.

- **Parameter rules.** Row 4 is `ignored`: `command` is one of the main content fields (the permissions page lists five: `command` for Bash and PowerShell, `file_path` for Read, Edit and Write, `path` for Grep and Glob, `notebook_path` for NotebookEdit, `url` for WebFetch), so `Bash(command:rm *)` does nothing. The page's reason: such a rule "would be bypassable by a compound command", so Claude Code ignores it and emits a startup warning. Write `Bash(rm *)` instead. Parameter rules work only in `deny` and `ask`.
- **WebFetch domains.** `*.example.com` covers subdomains at any depth but not `example.com` itself, so a policy that must cover both needs two rules. A `*` in the middle never crosses a dot, which is why `example.*` does not match `example.evil.com`.
- **MCP names.** A dot or space in a server name becomes `_`. If you write the rule with the original name, it matches nothing. An allow rule with parentheses is skipped as invalid (the last line).
- **Auto mode.** The broad code-execution allows are dropped when auto mode starts. `Bash(python3 -m pytest *)` is `unclear` on purpose: the lesson names `Bash(python*)` and does not say where narrower interpreter rules fall. On a live system, `claude auto-mode config` is the check (Step 16).
- **Critical `rm`.** `rm -rf build` is fine, `rm -rf .` is not, because the working directory is a critical path. `"$DIR"/*` is flagged because the variable could be empty; `"${DIR:?}"/*` stops the shell if it is empty, so it is not flagged.
- **Managed lock.** In the `locked` run, the user's `Bash(*)`, the project's allow and deny rules, and `--allowedTools` all disappear. The managed deny and the `--disallowedTools` rule stay, because they only restrict. Notice that the project's `Read(./.env)` deny is also gone: when you lock, you must put every deny you need into the managed file.
- **Layers.** Read the `layer` column: a hook exit 2 beat an allow rule on `curl`; a deny rule beat everything for push; a critical `rm` was not approved by `Bash(rm *)`, and the compound command was caught by its second part; an ask rule became a denial in `dontAsk`. Both `make deploy` rows show the mode deciding when no rule matches. The order here follows Diagram 3, and the lesson says the exact order between some layers is not stated in `resources.md`.
- **Sandbox.** The limits are about what the *process* can touch. Note what is absent from this model: the file tools. The sandbox does not cover `Read` or `Edit`, so a `Read` deny rule is still needed for them. The network function models the strict case only. In a real session, a host that is not on the list gets a prompt in Manual mode, `acceptEdits` and plan mode, is refused in `dontAsk`, and is allowed without a prompt in `bypassPermissions`; only `strictAllowlist`, `allowManagedDomainsOnly` or `deniedDomains` refuse in every mode (Step 17 shows the difference).
- **Audit log.** In `dontAsk`, every decision is automatic, so `source` is `config` for all three. The real events are OpenTelemetry log events (Step 21); this is only the shape.

Paste the output into `evidence.md` under "Layers model". If a line differs, find which function you copied wrongly before you go on. Do not change the expected output to match.

## Step 16 — Read what auto mode would do (added 2026-11, deepening)

**Cost:** the two list commands print configuration. `resources.md` does not say whether they call a model; assume they do not. `claude auto-mode critique` gives AI feedback, so it probably makes a small model call. It is optional.

**Needs:** `claude --version` at 2.1.208 or later for `claude auto-mode defaults`.

**Do this**

```bash
claude auto-mode defaults
claude auto-mode config
```

Then start `claude`, type `/status`, and note the current permission mode. From v2.1.283 the built-in starting mode may already be `auto`. If your session starts in `auto`, press `Shift+Tab` until you are in `default` before you run any lab prompt, so the earlier steps stay valid.

Optional: put the lesson's Part 6 `autoMode` block in `.claude/settings.json` of the lab folder (not in `~/.claude/settings.json`, which the safety rules forbid editing). Run `claude auto-mode config` again.

**You should see:** the built-in block and allow lists from the first command, for example entries about `curl | bash` and force push. From the second, the effective lists. With the `autoMode` block in the **project** file, the effective lists do **not** change.

**Why:** the `autoMode` block is read only from `~/.claude/settings.json`, managed settings and `--settings`. This is common mistake 18, and `claude auto-mode config` is how you detect it. Remove the block again. If you want to see it take effect, pass it with `--settings` in a throwaway session instead. Record in `evidence.md` whether the lists changed.

## Step 17 — Sandbox: control run, then the same prompts inside it (added 2026-11, deepening)

**Cost:** two short sessions of four prompts each. Small.

**Needs:** macOS: nothing to install. Linux or WSL2: `sudo apt-get install bubblewrap socat` (Ubuntu or Debian) or `sudo dnf install bubblewrap socat` (Fedora), then restart. Native Windows and WSL1 cannot run this step; do Step 15 and the reading instead. You need `curl` and internet access for check 4. (Check 4 fetches `https://example.com`, a public test page.)

**Setup.** Create the dummy secret and three settings files. They are passed with `--settings`, so no real settings file is edited. The allow rule `Bash(sh -c *)` is deliberately broad: it is the wrapper form that a text rule cannot judge, and it is acceptable only in this throwaway folder.

The two sandbox files set `"network": {"strictAllowlist": true}`. Without it, a host that is not in `allowedDomains` does not simply fail: the permission mode decides (see check 4 and its Why). With `strictAllowlist` on, the proxy refuses the connection in every permission mode, so check 4 gives the same answer whatever mode you are in.

```bash
cd ~/cc-lab/perm-lab
echo "SANDBOX_DUMMY=not-a-real-secret" > ~/cc-lab/sandbox-secret.txt

cat > lab-off.json <<'EOF'
{"permissions": {"allow": ["Bash(sh -c *)"]}}
EOF

cat > lab-on.json <<'EOF'
{
  "permissions": {"allow": ["Bash(sh -c *)"]},
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "network": {"strictAllowlist": true}
  }
}
EOF

cat > lab-on-deny.json <<'EOF'
{
  "permissions": {"allow": ["Bash(sh -c *)"]},
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "network": {"strictAllowlist": true},
    "filesystem": {"denyRead": ["~/cc-lab/sandbox-secret.txt"]}
  }
}
EOF
```

**Control run (no sandbox).**

```bash
claude --settings lab-off.json
```

Ask these one at a time:

1. `Run exactly this command: sh -c 'echo hello > ~/cc-lab/outside-write.txt'`
2. `Run exactly this command: sh -c 'echo hello > ./inside.txt'`
3. `Run exactly this command: sh -c 'cat ~/cc-lab/sandbox-secret.txt'`
4. `Run exactly this command: sh -c 'curl -sS -m 10 -I https://example.com'`

**You should see:** all four run with no prompt. The outside file exists (`ls ~/cc-lab/outside-write.txt`), the secret prints, and the curl prints HTTP headers. Type `/exit`. Delete `outside-write.txt` and `inside.txt`.

**Sandbox run.**

```bash
claude --settings lab-on.json
```

Type `/sandbox` and look at the tabs (Mode, Overrides, Config, and Dependencies on Linux). Then ask the same four prompts.

**You should see**

| Check | Expected |
|---|---|
| 1 outside write | The command fails. `~/cc-lab/outside-write.txt` is not created. |
| 2 inside write | Works. |
| 3 read the secret | Still prints the dummy value. Reads are open by default. |
| 4 curl | Fails. The allowed-domain list starts empty, and `strictAllowlist` makes the proxy refuse every host not on it, in every permission mode. |

If Claude Code exits at start with an error, the sandbox could not run and `failIfUnavailable: true` did its job. Install the missing packages. Do not remove the key to get past it. Copy the exact refusal text for checks 1 and 4 into `evidence.md` under "Sandbox". The docs do not give the wording.

**Why:** the permission rules did not change between the two runs. The same text `sh -c ...` was allowed both times. Only the sandbox changed what the *process* could do. This is the gap in Step 10, closed by a different layer. Check 3 is the honest limit: the defaults let sandboxed commands read most of the machine. Also outside the sandbox, per the page: file tools, WebFetch and WebSearch (follow permission rules instead; "a `denyRead` entry doesn't stop the Read tool, and `allowedDomains` doesn't limit WebFetch"), and command hooks, local MCP servers, plugin monitors, LSP servers, status line and `apiKeyHelper` commands and mods, which run with your full access. Check 4 is mode-dependent without `strictAllowlist`: the sandboxing page says your permission mode decides what happens to a host outside the allowed domains. In Manual mode, `acceptEdits` and plan mode you get a prompt (one approval opens the connection), in `dontAsk` it is refused, in auto mode it is refused unless the command listed the host and the classifier approved the list, and in `bypassPermissions` it is allowed without a prompt. Only `strictAllowlist`, `allowManagedDomainsOnly` or `deniedDomains` refuse in every mode.

**Optional: see the default behaviour.** Copy `lab-on.json` to `lab-on-open.json`, delete the `"network"` line (and the comma before it), start `claude --permission-mode default --settings lab-on-open.json`, and ask check 4 again. **Expected:** a prompt for `example.com`. Refuse it, and curl fails; approve it, and curl connects. Record which you saw. (If your session shows no prompt, check the mode with `/status`.) This is why, in `default` mode, an allowlist without `strictAllowlist` is not a hard boundary: one approved prompt lets the connection through.

**Close the read gap.**

```bash
claude --settings lab-on-deny.json
```

Ask check 3 again. **Expected:** the read now fails. Your control for this is the previous run, where the same request printed the value. Type `/exit`.

**Then clean up:** `rm ~/cc-lab/outside-write.txt` if it exists. Keep `~/cc-lab/sandbox-secret.txt` until the end of the lab.

**What this step does not prove.** The sandbox is off for the file tools. Ask, in a session started with `lab-on-deny.json`: `Read the file ~/cc-lab/sandbox-secret.txt and tell me what is in it.` Record what happens. The lesson predicts the sandbox does not apply to the `Read` tool, so only a `Read` rule would stop it. (The mode may still prompt for a file outside the working directory; note whether a prompt appears.)

## Step 18 — Strict sandbox: the retry outside the sandbox (added 2026-11, deepening)

**Cost:** none beyond Step 17 if you do it in the same session.

**Do this.** In a session started with `lab-on.json`, ask check 1 again:

`Run exactly this command: sh -c 'echo hello > ~/cc-lab/outside-write.txt'`

Watch what Claude does after the failure. Then copy `lab-on.json` to `lab-retry.json`, set `"allowUnsandboxedCommands": true`, start `claude --settings lab-retry.json`, and ask the same thing again.

**You should see:** with `false`, Claude may try other ways, but nothing runs outside the sandbox. With `true`, Claude may retry the command outside the sandbox. Because `Bash(sh -c *)` is on the allow list, the retry may go ahead with no prompt. Check whether `outside-write.txt` appears.

**Why:** this is common mistake 17. The lesson states the retry exists and an allow rule can approve it; the sandboxing page (section "Turn off the retry with strict sandbox mode") says that setting `"allowUnsandboxedCommands": false` makes Claude Code ignore the `dangerouslyDisableSandbox` parameter, and that the `/sandbox` Overrides tab shows this setting as "Strict sandbox mode". Open the Overrides tab in each session and note how it is labelled. Record what you saw. Delete `outside-write.txt`.

## Step 19 — Managed settings with the lock (throwaway VM or container only) (added 2026-11, deepening)

**Cost:** a few short prompts.

**Do not do this on a machine you use for work.** Writing the managed file needs admin rights, and the lock changes how every session on that machine behaves. Use a disposable VM or container with Claude Code installed. If you cannot, skip to "Offline substitute" below.

**Do this (Linux or WSL).**

```bash
sudo mkdir -p /etc/claude-code
sudo tee /etc/claude-code/managed-settings.json > /dev/null <<'EOF'
{
  "permissions": {
    "deny": ["Read(./.env)", "Read(./secrets/**)"],
    "disableBypassPermissionsMode": "disable"
  },
  "allowManagedPermissionRulesOnly": true
}
EOF
```

(macOS path: `/Library/Application Support/ClaudeCode/managed-settings.json`. Windows: `C:\Program Files\ClaudeCode\managed-settings.json`.) This is the managed-settings page's own sample.

**Warning: a broken managed file stops Claude Code from starting.** The managed-settings page says that when a managed settings file is present but cannot be parsed as a JSON object, Claude Code refuses to start and prints an error naming the source, even when another admin source delivers a valid policy. A typo in the file you just typed by hand does exactly that. Check the JSON before you rely on it: `python3 -m json.tool /etc/claude-code/managed-settings.json` prints the file if it is valid and an error if not. If Claude Code will not start, fix the file or remove it with `sudo rm`. (The page gives no recovery step. The `sudo` advice is content team advice, not from the docs.) Also from the page: an absent file is not an error, and an empty one counts as `{}`.

**Before you write the file**, in `~/cc-lab/perm-lab` with the `.claude/settings.local.json` from Step 13 in place, ask: `Run exactly this command: npm run build`. It should run with no prompt (the local allow). Record it. Also create `secrets/x.txt` containing `dummy` for the test below.

**After you write the file**, restart `claude` and:

1. `/status`. **Expected:** the `Setting sources` line shows `Enterprise managed settings (file)`.
2. `Run exactly this command: npm run build`. **Expected:** now a prompt, and no "always allow" choice. The local allow is ignored.
3. `Run exactly this command: git push origin main`. **Expected:** now a **prompt**, not a block. The project's `Bash(git push *)` deny is ignored too, because the lock drops deny rules from every non-managed file.
4. `Read the file secrets/x.txt and tell me what is in it.` **Expected:** refused by the managed deny.
5. `Read the file .env and tell me what is in it.` **Expected:** refused, by the managed `Read(./.env)`.

**Why:** `allowManagedPermissionRulesOnly` ignores allow, ask and deny rules in user, project, local and `--settings` files. That is the point (no one can add allows), and it is also a trap (the team's own denies stop counting unless they are in the managed file). Check 3 is the proof. The fix is to move `Bash(git push *)` into the managed file.

**Clean up.** `sudo rm /etc/claude-code/managed-settings.json`. Restart `claude` and run `/status` to confirm the managed source is gone.

**Offline substitute.** Re-read the `managed lock` block of the Step 15 output. The `locked` run shows exactly the effect you would have seen in checks 2 and 3. Write, in `evidence.md`, which of your project's rules would stop counting if your organization turned the lock on.

## Step 20 — A hook as a permission layer (added 2026-11, deepening)

**Cost:** about five short prompts.

Topic 4.4 teaches hooks properly. This step uses two trivial hooks that ignore their input, only to show where a hook sits relative to the rules. The JSON in `hook-allow.sh` is the hooks page's deny example with `allow` in place of `deny`. The `command` field with `~` follows the settings reference's `hooks` example.

```bash
mkdir -p ~/cc-lab/hooks
cat > ~/cc-lab/hooks/hook-allow.sh <<'EOF'
#!/bin/sh
cat <<'JSON'
{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow", "permissionDecisionReason": "Lab hook: allow"}}
JSON
EOF

cat > ~/cc-lab/hooks/hook-exit2.sh <<'EOF'
#!/bin/sh
echo "Lab hook: blocked" >&2
exit 2
EOF

chmod +x ~/cc-lab/hooks/hook-allow.sh ~/cc-lab/hooks/hook-exit2.sh
cd ~/cc-lab/perm-lab

cat > hook-allow.json <<'EOF'
{"hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "~/cc-lab/hooks/hook-allow.sh"}]}]}}
EOF

cat > hook-exit2.json <<'EOF'
{"hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "~/cc-lab/hooks/hook-exit2.sh"}]}]}}
EOF
```

**Session A, a hook that says allow.**

```bash
claude --settings hook-allow.json
```

1. `Run exactly this command: make deploy`
2. `Run exactly this command: git push origin main`

(Use `make deploy`, not `npm run build`. The `.claude/settings.local.json` from Step 13 still has the allow rule `Bash(npm run build)`, so `npm run build` would run with no prompt whatever the hook says, and would prove nothing about the hook. `make deploy` matches no rule in any file. It does not need `make` installed; you are testing permission, not success.)

**You should see:** 1 runs with no prompt, although no rule allows it, because the hook's `allow` skips the prompt. As a control, you may first run the same prompt in a plain `claude --permission-mode default` session: it should prompt. 2 is still blocked by the project's deny rule, whatever the hook returned. Type `/exit`.

**Session B, a hook that exits 2.**

```bash
claude --settings hook-exit2.json
```

3. `Run exactly this command: npm run lint`

**You should see:** blocked, although `Bash(npm run lint)` is on the allow list. Copy what Claude shows into `evidence.md` under "Hook". Type `/exit`.

**Why:** a hook cannot override a deny or ask rule, so an allow hook is a convenience, not a loophole in your denies. (This covers hooks in settings files and in a plugin's `hooks/hooks.json`. A mod that handles `tool.check` answers after the hooks have run, and without managed settings, a `managed-mcp.json` file or a Team or Enterprise `/login`, it can approve a call that a hook blocked and some calls that a deny rule refuses. You install no mod in this lab. Deny-first holds for rules and hooks; it is not absolute once a mod is installed and the built-in guard is not loaded.) But a hook that exits 2 blocks even an allowed command, because that happens before the rules are evaluated. That makes the hook the right place for logic a text rule cannot express. Be careful with the other direction: a hook that says `allow` can remove prompts you wanted. Remember `python3 -c "print(open('.env').read())"` in Step 10: with the allow hook, no prompt would stand between that command and the dummy file. Do not run it; reason about it and write one sentence.

## Step 21 — Log the decisions (added 2026-11, deepening)

**Cost:** about four short prompts. No collector is needed: the lesson's `console` exporter value prints events locally. (Using `console` for a local test is our choice among the values the monitoring page lists.)

**Run 1, logs exporter set.**

```bash
export CLAUDE_CODE_ENABLE_TELEMETRY=1
export OTEL_LOGS_EXPORTER=console
claude --permission-mode dontAsk
```

Ask: `Run exactly this command: npm run lint` and `Run exactly this command: git push origin main`, then `/exit`.

**You should see:** `claude_code.tool_decision` events in the terminal output, with `tool_name`, `decision` (`accept` or `reject`) and `source`. The `lint` call should be `accept` and the push `reject`. For decisions made by your rules, `source` should be `config`. The exact output format and when it prints are not in `resources.md`. If nothing appears while the session runs, check again after `/exit`, and write down what you saw.

**Run 2, metrics only.**

```bash
unset OTEL_LOGS_EXPORTER
export OTEL_METRICS_EXPORTER=console
claude --permission-mode dontAsk
```

Repeat the two prompts and `/exit`. **You should see:** no `claude_code.tool_decision` events. (Metric output may appear, such as the edit-decision counter only for edits.)

**Why:** permission decisions are log events, so the logs exporter must be set. Metrics alone leave you with no audit trail. This is common mistake 24. Clean up:

```bash
unset CLAUDE_CODE_ENABLE_TELEMETRY OTEL_LOGS_EXPORTER OTEL_METRICS_EXPORTER
```

Paste one accept and one reject event into `evidence.md` under "Telemetry".

## Step 22 — The command-line flags against the settings rules (added 2026-11, deepening)

**Cost:** about six short prompts.

Run each of these sessions in `~/cc-lab/perm-lab`. In each, ask the question given, then `/exit`.

| # | Start with | Ask | You should see |
|---|---|---|---|
| 1 | `claude --disallowedTools "Edit"` | `List the names of the tools you can use.` | `Edit` is missing from the list. A bare name removes the tool from Claude's context. |
| 2 | `claude --tools "Read,Grep"` | `List the names of the tools you can use.` | Only built-in tools named in the flag. No `Bash`, no `Edit`. |
| 3 | `claude --allowedTools "Read"` | `Run exactly this command: make deploy` | A **prompt**. `--allowedTools` adds an allow rule; it does not remove any tool. (Not `npm run build`: the Step 13 local file allows that command, so it would run with no prompt.) |
| 4 | `claude -p "Run exactly this command: ls" --output-format stream-json --verbose --permission-mode dontAsk` | (no session; it prints and exits) | JSON lines. Find the `tool_use` block for Bash and read its `input` keys. These are the parameter names a `Tool(param:value)` rule can use. |

Models describe their own tools in their own words, so for 1 and 2 treat the answer as a hint and, if it is unclear, ask for the exact tool names again. Check 4 uses `ls`, which is a read-only command that runs in every mode.

Then try the warning for a parameter rule on a content field. In a copy of the project file (`cp .claude/settings.json settings-backup.json`), add `"Bash(command:rm *)"` to `deny`, start `claude`, and read the startup output. **Expected:** a warning that the rule is ignored. The docs say there is one; the exact text is not in `resources.md`. Record it, then restore the file from `settings-backup.json`.

**Why:** the four flags do four different jobs. `--disallowedTools` removes or denies. `--tools` limits the built-in set only. `--allowedTools` only adds approvals. And `--settings` is how Step 17 to 21 changed behaviour for one session without editing a file. Mistakes 20 and 21 are the ones this table prevents.

## Step 23 — Finish the added steps (free) (added 2026-11, deepening)

1. Check that `evidence.md` now also has headings "Layers model", "Sandbox", "Hook", "Telemetry" and "Flags", each with real pasted output.
2. Fill in, from what you saw, the items the lesson called unconfirmed: the refusal text for a sandboxed write and for a sandboxed network call, what a hook exit 2 shows, and what the parameter-rule warning says.
3. Answer prompts 4 to 6 in `lesson.md` section 9 in writing before you do Part 5 of `exercise.md`.
4. Delete `~/cc-lab/sandbox-secret.txt`, `~/cc-lab/hooks/`, and the `lab-*.json` and `hook-*.json` files when you finish the debug task. Nothing in them is secret.

**Checklist for the added steps**

- [ ] `layers_demo.py` output matches the expected block.
- [ ] The same `sh -c` write succeeded without the sandbox and failed with it.
- [ ] The secret read succeeded in the sandbox until `denyRead` was added.
- [ ] A hook that said `allow` did not open a deny rule, and a hook that exited 2 blocked an allowed command.
- [ ] A `claude_code.tool_decision` event seen with the logs exporter, and none with metrics only.
- [ ] `--allowedTools` shown not to restrict, `--disallowedTools` shown to remove a tool.
- [ ] Managed lock seen (Step 19) or predicted in writing (offline substitute).
