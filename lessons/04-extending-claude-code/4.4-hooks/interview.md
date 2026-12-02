# 4.4 Interview questions — hooks

Five core questions (plus four senior-level questions, 6 to 9, added 2026-11, deepening) an interviewer may ask for an agent engineering role. They map to JD lines R2 (build custom tools, subagents, skills, slash commands, hooks and MCP servers) and R5 (implement guardrails: permission models, approvals, audit logging, least-privilege tool access).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my guard kit I ..." is stronger than a general statement.

---

## Question 1 — You need Claude Code to never touch a certain folder. You could write it in CLAUDE.md, add a permission rule, or write a hook. How do you choose?

**A strong answer contains**

- Who enforces each one. A `CLAUDE.md` line asks the model, and nothing enforces it. A permission rule and a hook are both enforced by Claude Code, not by the model.
- A hard rule does not belong in prose: "hooks enforce, CLAUDE.md asks".
- A `permissions.deny` rule is the first choice when a fixed pattern expresses the rule. There is no script to own, and the guide points to the permission system for a hard allow or deny.
- A hook is the choice when you need your own logic, a log, or a reason that tells Claude what to do instead.
- In practice, both together. An `Edit|Write` hook does not see shell commands, so it is one layer, not the whole guard.
- How they interact: a `PreToolUse` deny holds in every permission mode, including `bypassPermissions`. A hook `allow` cannot override a deny rule.

**A common weak answer**

"I'd put it in CLAUDE.md in capital letters." This treats a request to the model as a control. A second weak answer is "always a hook, it's the strongest", which ignores that a deny rule is less code and that a hook has blind spots.

---

## Question 2 — Walk me through what happens when Claude tries to run a command that one of your hooks blocks.

*The interviewer may ask you to draw it.*

**A strong answer contains**

- Claude decides on a tool call, for example `Bash` with a command.
- Claude Code collects the `PreToolUse` matcher groups from every settings level, merged, and compares each matcher with the tool name. Matchers are case-sensitive.
- Every matching handler runs, in parallel, and each receives the event as JSON on stdin: `tool_name`, `tool_input` and common fields such as `session_id` and `cwd`.
- The script reads the field it needs, for example `tool_input.command`, and decides.
- It answers in one of two ways: exit 2 with the reason on stderr, or exit 0 with a JSON object that has `permissionDecision: "deny"` inside `hookSpecificOutput`.
- Results are combined and the most restrictive wins. The tool does not run. Claude receives the reason and can try something else.
- If no hook blocks, the call still goes through the normal permission flow. Exit 0 is "no decision", not approval.
- This happens before any permission-mode check.

**A common weak answer**

"The hook sees the command and returns false to cancel it." There is no boolean. This answer skips stdin, the exit codes and the fact that Claude reads the reason. It usually also assumes exit 1 blocks.

---

## Question 3 — We want a record of every tool call the agent makes. How would you build that with hooks, and what would you watch out for?

**A strong answer contains**

- A `PreToolUse` group with no matcher, so that it matches every tool, with a command handler that appends to a file.
- It runs in parallel with any blocking hook, so a blocked call is still logged.
- `PreToolUse` records attempts. `PostToolUse` fires only after success and carries `tool_response`; `PostToolUseFailure` covers failures. Logging more than one event tells you what happened to each call.
- Log only the fields you need. Whole tool inputs can contain keys, tokens and file contents.
- Keep the log outside the repository, or gitignored.
- The logger must be fast and must exit 0 always. It runs on every call, and an observer must never change an outcome.
- Honesty about the limit: a tool name per line is a first step, not an audit log. A real one needs who, when and what, and care with personal data.

**A common weak answer**

"I'd dump the whole hook input to a file so we have everything." This creates a file full of secrets, often inside the repository. A second weak answer logs only `Bash` calls, because the example it was copied from had a `Bash` matcher, and calls that "every tool call".

---

## Question 4 — A teammate says "my blocking hook doesn't work". How do you find out why?

**A strong answer contains**

- Take Claude Code out of the picture first. Pipe sample JSON into the script by hand and print `$?`. This shows `exit 1` where 2 was meant, a missing `jq`, or a script that is not executable.
- Check it is loaded: `/hooks` lists configured hooks and their source files. If it is missing, suspect invalid JSON in the settings file, such as a trailing comma or a comment.
- If it is listed but never fires, suspect the matcher: wrong case (`bash`) or a wrong tool name.
- If it fires but does not block: `exit 1` (a hook error notice with `Failed with non-blocking status code:`), or the hook is on `PostToolUse`, where nothing can be stopped.
- If it uses JSON output and is silently ignored: fields at the top level, not inside `hookSpecificOutput`, or stdout that does not start with `{`. The debug log (`claude --debug-file <path>`) has `Hook JSON output had unrecognized keys` or `Hook output does not start with {`.
- `Ctrl+O` opens the transcript view to see a hook's outcome.
- An order of work: the cheapest check first, one change at a time.

**A common weak answer**

"I'd add some echo statements to the script and try again in Claude Code." Extra output on stdout can itself break a JSON decision, and testing only inside a live session is slow and uses quota. The answer also shows no model of the different ways a hook can fail.

---

## Question 5 — What are the limits and risks of using hooks as guardrails?

**A strong answer contains**

- **Coverage.** A hook sees only the tool calls its matcher matches. An `Edit|Write` hook misses a file changed by a shell command. Options: a `Stop` hook that scans the working tree, or also matching `Bash|PowerShell`.
- **Pattern quality.** A text match is only as good as its pattern. A check for the literal text `rm -rf` misses `rm -r -f`.
- **Timing.** `PostToolUse` cannot undo. Prevention must be on `PreToolUse`.
- **Hooks are code with your full user permissions.** They need review like any script: validate input, quote variables, use absolute paths.
- **Committed hooks run in pipelines.** In `-p` and SDK sessions the folder is treated as trusted, so whatever hooks the repository contains will run. In an interactive session they wait for the trust dialog.
- **They cannot loosen.** A hook `allow` cannot override a deny rule.
- **Cost of running them.** They run on every matching call. The default command timeout is 600 seconds, so set a lower one.
- **Stop hooks can loop.** Read `stop_hook_active` and exit 0 early when it is true.
- A conclusion: hooks are one layer. Pair them with permission rules.
- A maturity note: command hooks on `PreToolUse`, `PostToolUse` and `Stop` are established. Prompt and http hooks are emerging, and `agent` hooks are documented as experimental.

**A common weak answer**

"Hooks are deterministic, so once the hook is there the action is impossible." Deterministic means the hook always runs. It does not mean the pattern catches every form of the action or that every route goes through that tool. A second weak answer names only performance and never mentions that the hook itself is code that runs with the user's permissions.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for a senior or lead interview. They assume you have done the deepening steps of the lab and Part 2 of the exercise.

---

## Question 6 — You must roll out a set of policy hooks to 200 engineers. How do you make sure they cannot silently fail, and how do you know they work?

**A strong answer contains**

- The default is fail open: a hook that fails to start, times out, exits with a code other than 0 or 2, or prints invalid JSON lets the action proceed, with only a notice. A wrong script path therefore protects nothing.
- `onFailure: "block"` on policy hooks makes the failure act like exit 2. It needs v2.1.295+ (v2.1.328+ for `mcp_tool` hooks), so the rollout needs a minimum version check. It has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle` or async hooks, so those need a different control.
- Test the failure path on purpose: point a copy at a missing script and see the call refused.
- Distribution: project hooks in committed `.claude/settings.json`, organisation rules in managed settings; `allowManagedHooksOnly` restricts to managed hooks. Settings merge across levels. `disableAllHooks` is read after precedence, so a project file can override a user value, and managed hooks still run unless it is set in managed settings.
- Know where hooks do not run: `--bare` reads no hooks (or skills, subagents, plugins) from the project; hooks in project subagent frontmatter are not used until the folder is trusted; hooks in settings files do run in `-p` mode even for an untrusted folder.
- Layers around the hooks: `permissions.deny`, sandboxing, least privilege. Hooks run with the user's full permissions, so review them as code.
- Honest gap: the docs say nothing on audit-grade logging or log rotation; say that and defer to a proper audit design.

**A common weak answer**

"Put them in everyone's settings and trust that they run." It misses that a broken hook is invisible by default, and that one version gate, one managed-settings choice or one `-p` run can change what runs.

---

## Question 7 — Explain why a regex on the command text is not a security boundary for a Bash guard. What would you build instead?

**A strong answer contains**

- The hook receives the raw `tool_input.command` string. It gets none of the parsing that permission rules get (compound commands split on `&&`, `||`, `;`, `|`, wrapper stripping, leading `VAR=value`).
- Even permission rules are best-effort for arguments. The docs' own examples: `Bash(rm *)` misses `/bin/rm -rf build/` and `bash -c 'rm -rf build/'`; `Bash(git push *)` misses `git -C . push origin main`; a deny rule "isn't a security boundary around the program".
- A hook regex has the same problem: `rm -r -f`, `rm -fr`, `sh -c "..."`, `$(...)`, variables, and non-`rm` routes such as `find -delete`.
- What to do: enforce outside the command text with sandboxing; use a `PreToolUse` hook for your own logic as one layer; add `permissions.deny` for what a fixed pattern can express; apply least privilege so the dangerous tool is not available.
- Make the hook fail closed (`onFailure: "block"`) and make its messages tell Claude what to do instead.
- Mention that the docs do not discuss hook-script regexes specifically: the reasoning is an extension of the permissions page, and you should say so.

**A common weak answer**

"Make the regex more complete." This starts an arms race the guard cannot win, and it treats a text filter as the control rather than as one layer.

---

## Question 8 — Choose handler types for three jobs: reject a prompt containing a credential, check that Claude really finished the task, and run a slow test suite after each edit. Justify command, prompt, agent, http, async and asyncRewake.

**A strong answer contains**

- Credential in a prompt: a `command` hook on `UserPromptSubmit`. It is deterministic, free and fast; a regex is the right tool for a known key shape. It exits 0 with `decision: "block"` (or exit 2). Say the prompt can still reach the transcript and prompt history, so it is not a way to keep a secret off disk.
- "Did Claude finish?": a `prompt` hook on `Stop` can judge it, returning `{"ok": false, "reason": "..."}` so Claude keeps working (`impossible: true` lets it stop). It uses a model, so it costs usage and is not deterministic. An `agent` hook can use tools for up to 50 turns but is documented as experimental; the guide says to prefer command hooks in production. A command hook with `git status --porcelain` and a `stop_hook_active` guard is often enough.
- Slow tests: not synchronous on `PostToolUse`, because it delays every edit. Use `async: true` (cannot block or control Claude; its `additionalContext` arrives on the next turn) or `asyncRewake: true`, which wakes Claude when the hook exits with code 2 so Claude can react to a failing run. `timeout` is not enforced for `async` but is for `asyncRewake`.
- `http` handlers for central logging or policy: POST the event, and any non-2xx or failed request is non-blocking unless `onFailure: "block"`; header variables resolve only if listed in `allowedEnvVars`.
- Maturity: command is Established, prompt and http are Emerging, agent is Experimental.

**A common weak answer**

"Use a prompt or agent hook for everything, since the model is smarter than a script." It ignores cost, non-determinism, the experimental label, and that a regex or a git command is a better fit for a known pattern.

---

## Question 9 — A Stop hook is making Claude loop. Explain what is happening, how you fix it, and how the exit-2 behaviour differs across events.

**A strong answer contains**

- `Stop` fires whenever Claude finishes responding, not only at the end of a task. Exit 2 prevents stopping, so a hook that always finds something to complain about blocks again and again.
- Claude Code overrides a Stop hook after it blocks eight times in a row with no tool call in between. `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` raises the cap. The cap is a safety net, not the design.
- The fix: read `stop_hook_active` from stdin and exit 0 early when it is `true`; make the check change when Claude acts (for example `git status --porcelain` is empty after a commit).
- On `Stop` and `SubagentStop`, `continue: false` wins over exit 2 and ends the turn.
- Exit 2 differs by event: it blocks on `PreToolUse`, `UserPromptSubmit`, `Stop`, `SubagentStop`, `TaskCreated`, `TaskCompleted`, `PreCompact` and others; it does not block on `PostToolUse` (stderr goes to Claude), `Notification` (ignored) and `PermissionRequest` (use a `decision` object). Put the logic on the event that can act.
- A subagent `Stop` hook is converted to `SubagentStop`.
- A prompt-based `Stop` hook is another route, with `impossible: true` as its escape.

**A common weak answer**

"Raise the cap so it stops looping." That hides the bug and makes the loop longer. A second weak answer assumes exit 2 blocks on every event.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own hooks.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
