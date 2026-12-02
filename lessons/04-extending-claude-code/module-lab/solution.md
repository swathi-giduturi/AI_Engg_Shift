Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

This is a reference design, not the only right answer. Compare it with your own. Where your design differs, ask whether yours is still correct, not whether it is the same.

All code is a learning prototype, not production-ready. Facts come from the lesson.md and resources.md files in `lessons/04-extending-claude-code/4.1-skills` to `4.5-plugins`. Where a behaviour was not in those files, it is marked "check it".

---

## 1. The design in one picture

```text
You type /review-change src/notes.py          (command, manual only)
   |
   v
main conversation
   |-- delegation prompt with the path ---> explorer  (Read, Grep, Glob; cheap model)
   |<-- final message: callers
   |-- delegation prompt with path + callers -> reviewer (Read, Grep, Glob)
   |<-- final message: review
   v
summary to you; you ask for a fix; main conversation edits
   |
   v
"write a report of what changed"  --> skill change-report (diff injected, checklist.md read on demand)

Around everything:
  PreToolUse  (all tools)  -> log-tool.sh        (tool name only)
  PreToolUse  (Bash)       -> block-rm-rf.sh     (exit 2)
  PostToolUse (Edit|Write) -> check-edit.sh      (log path, run tests, exit 2 on failure)
  permissions.deny         -> Read(./.env.*)     (from Lab 3)
```

Why this split:

- The **command** is the entry point. You choose when the review starts (`4.2-slash-commands/lesson.md`, section 3.6). It has no side effects by itself, but it starts paid subagent work, so it is manual.
- The **subagents** keep the file reading out of the main conversation and carry a hard tool limit (`4.3-subagents/lesson.md`, section 1 and 3.4).
- The **skill** is a repeatable procedure that is needed only sometimes. Its description is what makes it load (`4.1-skills/lesson.md`, section 3.2).
- The **hooks** hold the rules that must hold every time. A skill or CLAUDE.md only asks the model. A hook runs whether or not the model follows the text (`4.4-hooks/lesson.md`, section 3.1).

---

## 2. Milestone 0: the starting point

If you used Part A of `starter.md`, two tests fail on purpose. If you see a read of `.env.example` succeed, the `deny` rule is wrong. The rule `Read(./.env.*)` comes from the 3.4 lesson, as noted in `4.3-subagents/resources.md`, section 2. Check it in your settings.

---

## 3. Milestone 1: the skill

`.claude/skills/change-report/SKILL.md`:

```markdown
---
description: Summarizes uncommitted changes and lists risks. Use when the user asks what changed, wants a commit message, or asks to review their diff.
---

## Current changes

!`git diff HEAD || true`

## Instructions

Summarize the changes above in two or three bullets. Then list the risks. Read [checklist.md](checklist.md) first and use its checks.

If the changes above are empty, or show a git error, say there are no uncommitted changes to report, and stop.

## Additional resources

- Risk checks: [checklist.md](checklist.md)
```

`.claude/skills/change-report/checklist.md`:

```markdown
# Risk checks

- Missing error handling on new code paths
- Hardcoded values (paths, names, limits)
- Input that is not validated
- Tests that need updating or are missing
- Secrets or private data in the change
```

Reasoning:

- **First line is `---`.** Claude Code reads frontmatter only if the opening `---` is the file's first line (`4.1-skills/resources.md`, fact 8).
- **Description.** Third person, says what it does, then when to use it, key use first. This is adapted from the docs' `summarize-changes` sample (`4.1-skills/resources.md`, reference code A). Words like "what changed", "commit message" and "diff" are the keywords a user would naturally say (fact 11).
- **No `disable-model-invocation`.** This skill must trigger from a description. With that field set to `true`, the description is not even in context (fact 12).
- **`|| true`.** A failed injected command aborts the whole invocation, and Claude never sees the skill (fact 15a). `git diff` is on the exit-1 carve-out list, but exit 2 or higher still fails, and the docs advise `|| true` for commands you expect to exit non-zero (fact 15). In a repo with no commits, `git diff HEAD` may fail. We have not verified its exit code there. The `|| true` makes the skill robust either way. The cost: a git error message can end up in the skill text, because stderr is merged into stdout (fact 15b). The last instruction line covers that case.
- **Multi-file.** The body is short. The detail sits in `checklist.md`, one level deep, linked under "Additional resources" (`4.1-skills/resources.md`, facts 37 and 39). A file that is only read when needed costs nothing until accessed (fact 31).
- **`/context` check.** Before invoking, the Skills row should show only the listing cost (level 1: name and description). After invoking, the body is in the conversation and the row should be larger (facts 31 and 36). The exact numbers depend on your session. Compare yours.

Trigger test, what a good result looks like: at least 4 of 5 should-trigger hits and no more than 1 false hit. If you missed, fix the description first. The troubleshooting checklist is in `4.1-skills/resources.md`, fact 21. A loaded skill stays in context, so test in fresh sessions (`4.1-skills/resources.md`, section 7).

Common faults seen in this milestone:

| Symptom | Likely cause |
|---|---|
| Skill listed but never triggers | Description too vague, or in the first person |
| Skill triggers but shows raw `---` lines | A blank line or text before the opening `---` |
| `Shell command failed for pattern ...` | An injected command exited non-zero and had no `|| true` |
| New skill not listed | Run `/reload-skills`; check `claude --debug` |

---

## 4. Milestone 2: the command

`.claude/commands/review-change.md`:

```markdown
---
description: Review one file with two helpers and report what they found
argument-hint: "[filename]"
disable-model-invocation: true
---

Review the file "$ARGUMENTS" in two steps. Do not edit any file.

1. Use the explorer subagent (its full name is `lab4-kit:explorer` when it comes from the plugin). In your delegation prompt, include the exact file path "$ARGUMENTS". Ask it to list every place in the repository that imports or calls the functions defined in that file.
2. Use the reviewer subagent (full name `lab4-kit:reviewer` from the plugin). In your delegation prompt, include the file path "$ARGUMENTS" and the list of callers from step 1. Ask for a review in three groups: critical issues, warnings, suggestions.

Then give me one short summary: the callers, the top three issues, and which test to run.
```

Reasoning:

- **No `name` field.** Command files do not support `name`. The file name gives `/review-change` (`4.2-slash-commands/resources.md`, facts 2 and 5).
- **`disable-model-invocation: true`.** Without it Claude can run a command file on its own (fact 3). The review spends model calls, so you decide when.
- **`$ARGUMENTS` in quotes.** A path with a space then stays together in the prompt text. Indexed arguments use shell-style quoting, but `$ARGUMENTS` is the full string as typed (fact 13), so the quotes in the body are for the reader of the prompt.
- **The path goes into each delegation prompt.** The only content that passes from parent to subagent is the Agent tool's prompt string (`4.3-subagents/resources.md`, fact 11). If the body does not tell Claude to include the path and the callers, the reviewer starts blind.
- **No argument.** An indexed placeholder with no argument would stay as literal text. `$ARGUMENTS` with nothing typed becomes empty text, which leaves the prompt with a gap. This body does not handle that. A stronger body would say "If no file name is given, ask me for one and stop." That is a quality improvement, not a must-have.
- **Subagent names.** In the standalone version the names are `explorer` and `reviewer`. In the plugin they become `lab4-kit:explorer` and `lab4-kit:reviewer` (`4.5-plugins/resources.md`, fact 7). Naming both in the body means the same command works in both places. If you wrote only the short names, you may have seen delegation fail or pick a different agent after packaging. Whether Claude still matches the short name is not stated in the docs. Check it.

---

## 5. Milestone 3: the subagents

`.claude/agents/explorer.md`:

```markdown
---
name: explorer
description: Finds where functions and classes are defined and used. Use when asked where something is called or imported. Do not use to review or change code.
tools: Read, Grep, Glob
model: haiku
maxTurns: 8
---

You find where functions and classes are defined and used.

When invoked:
1. Read the file path in the task.
2. Search the repository for imports and calls of the functions defined there.
3. Reply with a list: file path, line, and the line of code. Nothing else.

Never edit files.
```

`.claude/agents/reviewer.md`:

```markdown
---
name: reviewer
description: Reviews one code file for bugs, risks and missing tests. Use after the callers are known or after edits. Do not use to find usages or to change code.
tools: Read, Grep, Glob
model: inherit
maxTurns: 10
---

You are a careful code reviewer.

When invoked:
1. Read the file named in the task. Use the callers listed in the task.
2. Report in three groups: critical issues, warnings, suggestions.
3. For each issue, say the line and a short fix.

Never edit files.
```

Reasoning:

- **`tools` allowlist, no `Bash`.** With `Bash` a subagent "can still change files" (`4.3-subagents/resources.md`, fact 25). Without `tools` it inherits every tool (fact 6). So the allowlist is the control, and `Bash` is left out.
- **`model: haiku` on the explorer.** Finding usages is plain search. A cheaper model fits (fact 2 and 7). The reviewer inherits, because judgement work benefits from the main model. This is a cost choice. You should confirm the explorer's results are still good. If not, use `inherit`.
- **`maxTurns`.** Caps cost, and returns partial output when hit (fact 7). The numbers 8 and 10 are our guess. Change them if your runs end early.
- **Two descriptions that say when not to use them.** This stops the two agents competing (`4.3-subagents/resources.md`, section 7).
- **Neither agent uses `permissionMode`, `hooks` or `mcpServers`.** Those are ignored inside a plugin (`4.5-plugins/resources.md`, fact 14). Staying away from them means milestone 6 does not break the agents.

The three tests, with what to expect:

- **Limit test.** The reviewer has no tool that edits. If the file changed, the parent probably made the edit after the reviewer refused. The transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl` shows who did what (fact 27).
- **Isolation test.** The reviewer does not see your conversation history (fact 10). It knows the codename only if the delegation prompt carries it or CLAUDE.md contains it. CLAUDE.md does reach it (fact 9). Remove the codename again so it does not stay in your repo.
- **Delegation test.** The final summary should list `src/report.py` as a caller of `find_notes`. If the reviewer asked which file, the command did not pass the path.

Remember: automatic delegation is not guaranteed. Name the subagent in your prompt when testing.

---

## 6. Milestone 4: the hooks

`.claude/hooks/block-rm-rf.sh`:

```bash
#!/usr/bin/env bash
cmd=$(jq -r '.tool_input.command // empty')

if echo "$cmd" | grep -Eq 'rm[[:space:]]+(-[a-zA-Z]*[rR][a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*[rR]|-[rR][[:space:]]+-f|-f[[:space:]]+-[rR])'; then
  echo "Blocked: recursive forced delete is not allowed. Delete named files one at a time instead." >&2
  exit 2
fi

exit 0
```

`.claude/hooks/log-tool.sh`:

```bash
#!/usr/bin/env bash
jq -r '.tool_name' >> "${TMPDIR:-/tmp}/lab4-tools.log"
exit 0
```

`.claude/hooks/check-edit.sh`:

```bash
#!/usr/bin/env bash
input=$(cat)
f=$(echo "$input" | jq -r '.tool_input.file_path // empty')
dir=$(echo "$input" | jq -r '.cwd // empty')

echo "edited: $f" >> "${TMPDIR:-/tmp}/lab4-tools.log"

case "$f" in
  *.py) ;;
  *) exit 0 ;;
esac

cd "$dir" || exit 0

if ! out=$(python -m pytest -q 2>&1); then
  echo "Tests fail after editing $f. Last lines of output:" >&2
  echo "$out" | tail -n 15 >&2
  exit 2
fi

exit 0
```

`.claude/settings.json`:

```json
{
  "permissions": {
    "deny": ["Read(./.env.*)"]
  },
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/log-tool.sh" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/check-edit.sh" }
        ]
      }
    ]
  }
}
```

Then `chmod +x .claude/hooks/*.sh`.

Reasoning:

- **Block uses exit 2, never exit 1.** Exit 1 is a non-blocking error and the action goes ahead (`4.4-hooks/resources.md`, fact 16).
- **The message says what to do instead.** Claude reads stderr on a block (fact 15). A bare "no" invites a near copy of the command.
- **Wider pattern.** The 4.4 script matched only the literal text `rm -rf`. This one also catches `rm -r -f`, `rm -fr` and `rm -Rf`. It is still not complete: `rm --recursive --force`, `find ... -delete` or a Python one-liner get through, and it can fire on text that only mentions the command. A text match is only as good as its pattern (`4.4-hooks/lesson.md`, section 7). For a hard rule, pair it with a `permissions.deny` rule.
- **Logging has its own group with no matcher.** An omitted matcher matches every tool (fact 7), so this logs every tool call. Only the tool name is logged. Tool inputs can contain secrets, and the log sits outside the repository (`4.4-hooks/resources.md`, section 7).
- **Block and log can share `PreToolUse`.** Matching hooks run in parallel and every one runs to completion, so the log line is written even for a blocked call (fact 23).
- **The check reads `cwd` from the event JSON.** `cwd` is a common field (fact 12). We did not rely on `$CLAUDE_PROJECT_DIR` inside the script, because its presence in a script's environment is not stated in the files we use. The settings command string uses it, as the 4.4 guide shows (fact 27).
- **The check exits 2 on failure.** On `PostToolUse` the tool already ran, so nothing is undone. Stderr is shown to Claude, so it learns the check failed (fact 15). The 4.4 lesson says it has no reference code for this variant (section 3, "A note on the word check"). Check what you see.
- **Side effect to expect.** While a planted test still fails, every `.py` edit returns a failure notice. That is the intended feedback. It also means each Python edit runs the whole test suite, which is a cost for larger repos (see the rubric, performance).
- **What each hook cannot do** (the answers your evidence should hold):
  - block: sees only Bash calls that match its pattern; a different spelling gets through; it cannot stop edits made by other tools.
  - log: it only observes, records names only, and is not an audit log (that is topic 10.7).
  - check: runs after the edit and cannot undo it; sees only `Edit` and `Write`, so a file changed by a shell command is missed (`4.4-hooks/resources.md`, fact 25).

Hand tests (Part B of `starter.md`): `rm -rf build`, `rm -r -f build` and `rm -fr build` print the message and exit 2. `ls` exits 0 with no output. Check hook three by hand with a `.py` path and a `cwd` field: it exits 2 while a test fails and 0 when tests pass.

---

## 7. Milestone 5: the whole task

A good evidence table looks like this (your wording will differ):

| Part | Evidence |
|---|---|
| Permission rule | Read of `.env.example` refused (milestone 0), still in `settings.json` |
| Command | `/review-change src/notes.py` text visible in the transcript |
| Subagents | Two subagent transcript files; summary names `src/report.py` |
| Skill | Transcript shows the skill invoked after "write a report of what changed"; report quotes the diff |
| Hooks | Log has tool names, `edited:` lines, and a Bash line for the blocked `rm -rf`; block message shown in transcript |

The question "do subagent tool calls appear in the log" is open in our files. Neither 4.3 nor 4.4 says. Report what you saw and do not assume it holds on other versions.

What the kit does not cover (one of many): a file changed through a shell command skips hook three. The 4.4 guide suggests a `Stop` hook that scans the working tree, or matching `Bash` too and running `git status --porcelain` (`4.4-hooks/resources.md`, fact 25).

---

## 8. Milestone 6: the plugin

Layout:

```text
lab4-kit/
  .claude-plugin/plugin.json
  skills/change-report/SKILL.md
  skills/change-report/checklist.md
  commands/review-change.md
  agents/explorer.md
  agents/reviewer.md
  hooks/hooks.json
  scripts/block-rm-rf.sh
  scripts/log-tool.sh
  scripts/check-edit.sh
```

Build it:

```bash
cd lab4-work
mkdir -p lab4-kit/.claude-plugin lab4-kit/hooks lab4-kit/scripts
cp -r notes-repo/.claude/skills lab4-kit/
cp -r notes-repo/.claude/commands lab4-kit/
cp -r notes-repo/.claude/agents lab4-kit/
cp notes-repo/.claude/hooks/*.sh lab4-kit/scripts/
chmod +x lab4-kit/scripts/*.sh
```

`lab4-kit/.claude-plugin/plugin.json`:

```json
{
  "name": "lab4-kit",
  "description": "Lab 4 kit: skill, command, two subagents, three hooks",
  "version": "1.0.0",
  "author": { "name": "Your Name" }
}
```

`lab4-kit/hooks/hooks.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/log-tool.sh\"" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/block-rm-rf.sh\"" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/check-edit.sh\"" }
        ]
      }
    ]
  }
}
```

Validate and test while the originals are still in place:

```bash
claude plugin validate ./lab4-kit
claude plugin validate --strict ./lab4-kit
cd notes-repo
: > "${TMPDIR:-/tmp}/lab4-tools.log"
claude --plugin-dir ../lab4-kit
```

In the session, ask Claude to run `ls`, then exit and run `sort "${TMPDIR:-/tmp}/lab4-tools.log" | uniq -c`.

Expected: the `Bash` line appears twice per call. The same hook is registered in `.claude/settings.json` and in `hooks/hooks.json`. Hooks have no prefix, so the two do not collide, and both run (`4.5-plugins/resources.md`, fact 9). Skills, commands and agents do not double-run because the plugin copies have a prefix.

Delete the originals, but keep `permissions`:

```bash
rm -r .claude/skills .claude/commands .claude/agents .claude/hooks
```

Then edit `.claude/settings.json` to the single key:

```json
{
  "permissions": {
    "deny": ["Read(./.env.*)"]
  }
}
```

Run the same `ls` test. The log should now have one `Bash` line per call.

Make the marketplace and the fresh repository:

```bash
cd ..
mkdir -p lab4-marketplace/.claude-plugin lab4-marketplace/plugins
cp -r lab4-kit lab4-marketplace/plugins/
```

`lab4-marketplace/.claude-plugin/marketplace.json`:

```json
{
  "name": "lab4-marketplace",
  "owner": { "name": "Your Name" },
  "plugins": [
    {
      "name": "lab4-kit",
      "source": "./plugins/lab4-kit",
      "description": "Lab 4 kit"
    }
  ]
}
```

```bash
claude plugin validate ./lab4-marketplace
claude plugin marketplace add ./lab4-marketplace

mkdir fresh-repo && cd fresh-repo
git init
cp -r ../notes-repo/src ../notes-repo/tests ../notes-repo/CLAUDE.md .
git add .
git commit -m "init"
claude plugin install lab4-kit@lab4-marketplace --scope local
claude plugin list
claude plugin details lab4-kit
```

Edit a comment in `src/notes.py` so there is an uncommitted change, then run `claude`.

Reasoning:

- **Only the manifest goes in `.claude-plugin/`.** Components saved there do not load (`4.5-plugins/resources.md`, fact 6).
- **`hooks.json` has the top-level `hooks` key.** A file with only the event map fails to load (fact 10).
- **`${CLAUDE_PLUGIN_ROOT}`, quoted.** With a local-path marketplace the plugin is read in place, so a wrong absolute path might still pass in this lab. The variable is what keeps the paths right for a hosted, cached copy (fact 13 and 31). Treat the variable as a requirement even though the local test would not catch its absence.
- **The scripts do not depend on the plugin path.** They read `cwd` from the event JSON and write to a temp log. That is why they moved without edits.
- **`commands/` is the older form.** The docs say use `skills/` for new plugins (fact 5). The lab keeps a command because the Lab 4 row asks for one and 4.2 teaches it. In your own plugins you can write the command as a skill with `disable-model-invocation: true`, as the 4.5 `hello` sample does.
- **Name check.** `lab4-kit` does not start with `claude-`, `anthropic-`, `anthropics-` or `cc-plugin-` (fact 22).
- **`--scope local`.** The shell command defaults to user scope, which would put the plugin in every project on your machine (fact 23). Local scope keeps it to this repository and you.
- **Version.** `version` is set to `1.0.0`. For a local-path marketplace, edits take effect at the next session start or `/reload-plugins` with no version change (fact 26). If you later host it, bump the version for each release or omit it.
- **`fresh-repo` has an initial commit.** Without one, `git diff HEAD` has no `HEAD` to compare to. The skill's `|| true` keeps it from aborting, but the report would then say there is nothing to report.
- **Review step.** `claude plugin details lab4-kit` lists the components. That is your review of what you are about to trust (`4.5-plugins/resources.md`, fact 27). Hooks run as shell commands outside the sandbox. Skills, commands and agents enter context as instructions. The details output may also show an `Always-on` token figure for the descriptions that sit in context every turn (fact 28).

Before and after test:

1. Before: in a folder with no plugin, type `/`. The plugin command is not listed.
2. After: in `fresh-repo`, type `/`. You should see `/lab4-kit:review-change` and `/lab4-kit:change-report`. Open `/plugin` and check the Installed tab.
3. Run `/lab4-kit:review-change src/notes.py`. Both subagents run.
4. Ask Claude to run `rm -rf build`. The block message appears.
5. Check the log for the tool lines.

Clean up:

```bash
claude plugin uninstall lab4-kit@lab4-marketplace
claude plugin marketplace remove lab4-marketplace
claude plugin list
```

Do not push `lab4-kit` anywhere. Publishing is outside this lab and needs your own decision (`4.5-plugins/lesson.md`, section 6).

---

## 9. What to compare with your own design

- Did your skill description trigger from natural wording, and did you fix it in the description, not the body?
- Is your `|| true` (or other handling) in place so a failing command cannot abort the skill?
- Do your subagent `tools` lists leave out `Bash`, and can you say why?
- Does your command body pass the path and callers into each delegation prompt?
- Does your block hook use exit 2 and say what to do instead?
- Does your log record names only, outside the repository?
- Did you show the double-run before you deleted the originals?
- Did you do the before and after test in a repository that never had the originals?
- Did you clean up the marketplace?
