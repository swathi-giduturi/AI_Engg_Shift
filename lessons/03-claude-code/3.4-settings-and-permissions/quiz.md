# 3.4 Quiz — settings, permission modes and permission rules

10 questions, from easy to hard, plus 7 added in the 2026-11 deepening (questions 11 to 17, before the answers). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the part of `lesson.md` named in the answer. Names such as "Concept B" and "section 8" are headings inside this lesson. Numbers such as 3.1 and 3.2 are other topics, and the answers do not use them for sections.

---

## Questions

**1. (easy)** Name the four settings scopes. For the three that are plain files you can create yourself, give the file path and say who each one applies to.

**2. (easy)** In what order does Claude Code check the three rule lists? What decides the outcome when rules in two lists match the same tool call?

**3. (easy)** For each rule, say which of the commands it matches.

- a) `Bash(ls *)` — `ls`, `ls -la`, `lsof`
- b) `Bash(ls*)` — `ls`, `ls -la`, `lsof`
- c) `Bash(git log *)` — `git log --oneline`, `git push`
- d) `Bash(npm run lint)` — `npm run lint`, `npm run lint --fix`

**4. (easy)** True or false: "A settings file may contain `//` comments as long as the JSON is otherwise correct." Explain what happens.

**5. (medium)** A project's `.claude/settings.json` has `"defaultMode": "bypassPermissions"`. You clone the repository and start `claude` in it. Which mode does your session start in, and why is it designed that way? Name the two keys an organization can use to rule those modes out altogether.

**6. (medium)** A colleague adds this to a project settings file to protect the system password file. Does it work? Explain, and write the correct rule.

```json
"deny": ["Read(/etc/passwd)"]
```

**7. (medium)** These rules are active. The session is in `dontAsk` mode. For each command, say what happens and why.

```json
"allow": ["Bash(npm run lint)", "Bash(npm run test *)"],
"deny":  ["Bash(git push *)"]
```

- a) `npm run lint && npm run test`
- b) `npm run lint && git push`
- c) `npm run lint && npm run build`

**8. (medium)** What is the difference in effect between `"deny": ["Bash"]` and `"deny": ["Bash(rm *)"]`? Give one cost of choosing the first.

**9. (hard)** Your project file has `Read(./.env)` and `Bash(curl *)` in `deny`. Give three different requests an agent could make that would still get the content of `.env` out of the project, as far as these two rules are concerned. Then say what the lesson names to close those gaps.

**10. (hard)** You start `claude --permission-mode dontAsk`, ask "Run git push", and it is refused. You tell a reviewer: "This proves our `Bash(git push *)` deny rule works." Give two reasons why this is weak proof, and describe a stronger one.

### Added questions (added 2026-11, deepening)

Pass mark for these: 5 out of 7, with questions 14 to 17 answered in full sentences. They use Concepts L to T of `lesson.md`.

**11. (medium)** You switch a session to `auto` mode. Which of these allow rules are still active, and which are set aside until you leave auto mode: `Bash(npm test)`, `Bash(*)`, `Bash(timeout *)`, `Agent(Explore)`, `Bash(git commit *)`? Also: does a `deny` rule wait for the classifier, or come before it?

**12. (medium)** The sandbox is on with its default settings. For each case, say whether the sandbox limits it, and what happens.

- a) A Bash command `sh -c 'cat ~/.ssh/id_rsa'`.
- b) The `Read` tool reading `~/.ssh/id_rsa`.
- c) A local MCP server writing a file outside the project.
- d) A Python script, started by a Bash command, that writes a file outside the working directory.
- e) `curl https://example.org` run by Bash, where `example.org` is not in `allowedDomains`, in `default` (Manual) mode, with no `strictAllowlist`. Then: what changes in `dontAsk` mode, and what changes if `strictAllowlist` is on?

**13. (medium)** Which hosts does each rule match?

- a) `WebFetch(domain:*.example.com)` against `example.com`, `a.b.example.com` and `evil-example.com`.
- b) `WebFetch(domain:example.*)` against `example.org` and `example.evil.com`.

Then: what is the difference in effect between a bare `WebFetch` in `deny` and `WebFetch(domain:*)` in `deny`?

**14. (hard)** Your organization wants three things: nobody can add allow rules, nobody can enter bypass mode, and `.env` files are denied everywhere. Write the managed settings JSON. Then say (a) what happens to your project's own `Bash(git push *)` deny once this is delivered, (b) which command-line rules still apply, and (c) why you cannot test the lock with `--settings`.

**15. (hard)** A PreToolUse hook is registered for Bash. For each case, say what happens.

- a) The hook returns `permissionDecision: "allow"` for `git push origin main`, and `Bash(git push *)` is in `deny`.
- b) The hook returns `"allow"` for `npm run build`, no rule matches, and the mode is `default`.
- c) The hook exits with code 2 for `npm run lint`, and `Bash(npm run lint)` is in `allow`.
- d) The hook returns `"allow"` for `rm -rf /`.

**16. (medium)** You set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_METRICS_EXPORTER=otlp`. Metrics arrive, but you cannot find any permission decisions. Why, and what do you change? Name the event, and the attributes that tell you what was decided and who decided it.

**17. (hard)** A teammate says: "We pass `--allowedTools "Read"` to the CLI and `allowed_tools=["Read"]` in the SDK, so the agent can only read." Is that right, even with `bypassPermissions`? What would you use instead to remove `Bash`, to deny only `rm`, and to remove every MCP tool? Add one SDK setting that can make your project's rules not apply at all.

---
---

## Answers

**1.** User, shared project, project local, managed. User: `~/.claude/settings.json`, applies to you in every project. Shared project: `.claude/settings.json`, applies to everyone on the project, and you commit it. Project local: `.claude/settings.local.json`, applies to you in this project only. Managed settings (`managed-settings.json` and other managed sources) hold organization policy. — This lesson, Concept B (Four scopes).

**2.** Deny, then ask, then allow. The first match decides. How specific a rule is does not change the order, so a narrow allow cannot beat a broad deny. — This lesson, Concept E (Three lists).

**3.**
- a) `ls` and `ls -la`. Not `lsof`.
- b) All three.
- c) `git log --oneline` only.
- d) `npm run lint` only. There is no wildcard, so it is that exact command.

— This lesson, Concept D (A permission rule) and Concept F (Bash rules and the `*` wildcard).

**4.** False. Settings files are strict JSON. A `//` comment or a trailing comma is a syntax error. Claude Code reports a "Settings Error" at the next start, and the rules in that file do not apply. (A single malformed rule is a different case: a "Settings Warning", and only that entry is skipped.) — This lesson, Concept A (A settings file) and section 8, mistake 1.

**5.** It does not start in `bypassPermissions`. The `defaultMode` values `auto` and `bypassPermissions` do not take effect from project or local settings. With a project-only setting, the session starts in Manual (default) mode, unless a flag or a user or managed setting says otherwise. The design means a repository you clone cannot switch your session into those modes. To rule them out: `permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode` set to `"disable"`, most useful in managed settings. (Version note: before v2.1.257, `bypassPermissions` took effect from any settings file, so check `claude --version`.) — This lesson, Concept I (Permission modes), section 7 (Version gates) and section 8, mistake 8.

**6.** It does not work. A single leading `/` is not an absolute path. It is measured from the settings source, which is the project root for a project settings file. The rule points at `etc/passwd` inside the project. The correct rule is `Read(//etc/passwd)`, with two slashes for the filesystem root. — This lesson, Concept G (File rules) and section 8, mistake 3.

**7.**
- a) Runs with no prompt. Every subcommand is allowed: `npm run lint` exactly, and `npm run test` by the `npm run test *` rule.
- b) Blocked. A deny rule applies if any one subcommand matches, and `git push` matches `Bash(git push *)`.
- c) Denied. `npm run build` is not allowed, so not every subcommand is allowed and the command would prompt. `dontAsk` auto-denies every call that would otherwise prompt.

— This lesson, Concept F (compound commands) and Concept I (`dontAsk`).

**8.** The bare name `Bash` removes the tool from Claude's context entirely. The model does not even see it. `Bash(rm *)` leaves the tool available and blocks matching calls when they are attempted. The cost of the bare deny: the agent loses the whole tool, including uses you wanted, such as running the tests. — This lesson, Concept E (bare and scoped deny) and section 7 (alternatives table).

**9.** Any three of these.

- Run a script that opens the file itself, for example `python3 -c "print(open('.env').read())"`. Read deny rules do not apply to a Python or Node script that opens files.
- `grep -r FAKE .` or a similar recursive grep. The lesson lists `grep -r pattern .` as not covered.
- Send it out with `/usr/bin/curl ...`. `Bash(curl *)` does not match that text.
- Send it out with `sh -c 'curl ...'`. Same reason.

In each case the command may still prompt, depending on the mode, but neither deny rule stops it. To close the gaps the lesson names sandboxing for enforcement by the operating system (topic 10.5) and a PreToolUse hook to inspect the full command text (topic 4.4). Permission rules alone are not enough for something that must not leak. — This lesson, section 7 (Limits) and section 8, mistake 6.

**10.** Reasons it is weak (any two):

- In `dontAsk`, a shell command that matches no allow rule is denied by the mode. The push would have been refused with no deny rule at all, so this run does not show the rule doing anything.
- You did not show that the settings file was loaded. Without the `Setting sources` line from `/status`, the rule may not be active.
- Claude may have declined by itself without attempting the command. That is the model's choice, not enforcement.
- Only one command text was tested. `git -C . push origin main` does not match the rule.

A stronger proof: check `/status` first. Run the request in `default` mode before the rule exists and see a prompt, then with the rule and see a block with no prompt. Open `/permissions`, which the docs say lists each rule and the file it comes from (what the screen looks like is unconfirmed). Also try the action where the mode would otherwise allow it, such as with a control run that has the rule removed. Use a harmless target, such as a repository with no remote. Keep the transcript of the denied attempts. Say openly that bypass forms are not covered by the rule. — This lesson, section 5 (Part 2) and section 8, mistakes 6 and 13.

### Answers to the added questions (added 2026-11, deepening)

**11.** Still active: `Bash(npm test)` and `Bash(git commit *)`, because they are narrow. Set aside: `Bash(*)`, `Bash(timeout *)` (a wrapper plus a wildcard) and `Agent(Explore)` (`Agent` allow rules are dropped). The dropped rules come back when you leave auto mode. `deny` and `ask` rules are evaluated before the classifier. A deny blocks before the classifier is consulted, and the classifier cannot auto-approve an ask rule. — This lesson, Concept N and mistake 19.

**12.**
- a) Limited as a process, but the default read boundary covers most of the machine, including `~/.ssh`. So the command can succeed. Add `sandbox.filesystem.denyRead` (and `sandbox.credentials.files`) to close it.
- b) Not covered. The sandbox applies to Bash, PowerShell and Monitor commands and their child processes, not to the file tools. Use a `Read(...)` deny rule.
- c) Not covered. MCP servers are outside the sandbox.
- d) Limited. Writes are allowed only in the working directory, the temp directory and added directories, and the script is a child process of the Bash command. The write fails.
- e) Limited, but the request does not simply fail. The network goes through a proxy whose allowed-domain list starts empty, and the permission mode decides what happens to a host outside it. In Manual (`default`) mode you get a prompt: one approval opens the connection. In `dontAsk` it is refused. (Other modes, per the sandboxing page: `acceptEdits` and plan mode prompt; auto refuses unless the command listed the host and the classifier approved the list; `bypassPermissions` allows it with no prompt.) With `strictAllowlist` (set in user, managed or `--settings` settings; it has no effect in a project's `.claude/settings.json` or `.claude/settings.local.json`) or `allowManagedDomainsOnly` (managed settings) on, the proxy refuses the connection in every permission mode, and a host in `deniedDomains` is refused in every mode too.

— This lesson, Concept R and mistakes 14 and 15.

**13.**
- a) `example.com`: no (the pattern needs a subdomain; the apex does not match). `a.b.example.com`: yes (any depth). `evil-example.com`: no (the dot is part of the pattern).
- b) `example.org`: yes. `example.evil.com`: no, because a `*` in the middle matches only text between dots.

A bare `WebFetch` in `deny` removes the tool from Claude's context. `WebFetch(domain:*)` in `deny` keeps the tool but refuses each fetch, and it also blocks sandboxed hosts. — This lesson, Concept L.

**14.**

```json
{
  "permissions": {
    "deny": ["Read(./.env)", "Read(./.env.*)"],
    "disableBypassPermissionsMode": "disable"
  },
  "allowManagedPermissionRulesOnly": true
}
```

(The page's own sample has `Read(./.env)` and `Read(./secrets/**)`; the `.env.*` line is the same idea as in this lesson's project file.) (a) It stops counting. `allowManagedPermissionRulesOnly` ignores allow, ask and deny rules in user, project, local and `--settings` files, so the project's push deny must move into the managed file. (b) `--disallowedTools` rules and the session's own deny and ask rules still apply, because they only restrict. `--allowedTools` is ignored. (c) `--settings` ranks below managed and is not managed, so it cannot show the lock. You need the real managed file or another managed route, ideally in a throwaway VM. — This lesson, Concept Q and Step 19 of the lab.

**15.**
- a) Blocked. A hook cannot override a deny rule. Deny and ask rules are evaluated whatever the hook returns. (One exception to know: a mod's `tool.check` approval answers after the hooks. Without managed settings, a `managed-mcp.json` file or a Team or Enterprise login, an installed mod can approve a call a hook blocked and some calls a deny rule refuses. This quiz case has no mod.)
- b) Runs with no prompt. An `allow` from the hook skips the prompt. This is why an allow hook can remove prompts you wanted.
- c) Blocked. Exit code 2 blocks the call even when an allow rule matches, because that happens before rules are evaluated.
- d) It does not run on the hook's say-so. A recognised critical-path removal is never auto-approved: a hook `allow` cannot approve it. In `default` mode it asks.

— This lesson, Concepts O and S.

**16.** Permission decisions are log events, not metrics. Set `OTEL_LOGS_EXPORTER` (`otlp`, `console` or `none`; use `otlp` or `console`). The event is `claude_code.tool_decision`. `decision` is `accept` or `reject`; `source` says who decided: `config` for automatic decisions (settings rules, managed policy, flags, the mode, the auto classifier, a session grant). Also `tool_name`, `tool_use_id` and `tool_source`. The page lists other `source` values, but this lesson does not define them. — This lesson, Concept S and mistake 24.

**17.** No. `--allowedTools` and `allowed_tools` add allow rules. They do not restrict which tools exist, and with `bypassPermissions` the agent still gets `Bash`, `Write` and `Edit` approved. To remove Bash: `--disallowedTools "Bash"` (CLI) or `disallowed_tools=["Bash"]` (SDK): a bare name removes the tool from context. To deny only `rm`: `Bash(rm *)` in `--disallowedTools` or `disallowed_tools`, which leaves the tool and denies matching calls in every mode. To remove every MCP tool: `--disallowedTools "mcp__*"`, because `--tools` covers built-in tools only. The SDK setting: `setting_sources` (TypeScript `settingSources`). If you set it yourself without `"project"`, the project's `.claude/settings.json` rules do not apply; managed settings still load. — This lesson, Concepts M and T, mistakes 21 and 23.
