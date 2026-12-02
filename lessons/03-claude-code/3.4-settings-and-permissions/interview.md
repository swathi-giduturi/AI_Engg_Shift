# 3.4 Interview questions — settings, permission modes and permission rules

Five questions an interviewer may ask for an agent engineering role, plus four senior-level questions (6 to 9) added in the 2026-11 deepening. They map to JD line R5: implement guardrails, including permission models, human-in-the-loop approvals and least-privilege tool access.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my reports project I ..." is stronger than a general statement.

---

## Question 1 — How does Claude Code decide whether a tool call is allowed to run?

*The interviewer may ask you to draw it.*

**A strong answer contains**

- The model only requests a tool call. Claude Code decides and executes. The rules are enforced by Claude Code, not by the model.
- Rules are strings of the form `Tool` or `Tool(specifier)`, in three lists: `allow`, `ask`, `deny`.
- The fixed order: deny, then ask, then allow. The first match decides. Specificity does not change the order.
- If no rule matches, the permission mode decides. `default` prompts, `dontAsk` denies, `acceptEdits` accepts file edits in the working directory. Some read-only commands and reads in the working directory run in every mode.
- Rules come from several settings files (user, shared project, project local, managed). List keys merge across files, and a deny from any scope wins.
- One detail that shows depth: project allow rules apply only after the workspace trust dialog is accepted, while deny and ask rules apply at once.
- A sketch of the decision flow.

**A common weak answer**

"It asks you before it does anything dangerous, and you can allow-list commands." This describes the prompt and nothing else. It does not mention deny rules, the order of the lists, modes or where the rules are stored. It also suggests the model judges what is dangerous.

---

## Question 2 — You are setting up Claude Code for a team repository. Walk me through the permission configuration you would commit.

**A strong answer contains**

- Start from the job: list what the agent must do (for example run tests, commit) and what it must never do (read secrets, push).
- Shared rules go in `.claude/settings.json`, which is committed. Personal allows go in `.claude/settings.local.json`, which is not.
- A short allow list of exact commands, with wildcards placed after the subcommand: `Bash(git commit *)`, not `Bash(git *)`.
- Deny rules for what must never happen: `Read(./.env)`, `Read(./.env.*)`, `Bash(git push *)`.
- `defaultMode` left at `default`, so anything unlisted prompts. Widen only when the same prompt keeps repeating.
- Then a test: check `/status`, attempt each blocked action on a harmless target, and keep the transcript.
- What the file does not cover, and the next layer: hooks and sandboxing. Managed settings for rules the organization will not negotiate.

**A common weak answer**

"I'd allow the usual commands so it doesn't keep asking, and tell it in `CLAUDE.md` not to touch secrets." The allow list is chosen for comfort and not from the job, and the only protection for secrets is an instruction. Instructions shape what Claude tries. They are not enforced.

---

## Question 3 — We deny `Bash(curl *)` and `Read(./.env)`. Is our `.env` safe from the agent?

**A strong answer contains**

- No, and a clear reason: a Bash deny rule matches command text. It is not a security boundary.
- Concrete sidesteps: `/usr/bin/curl ...` and `sh -c 'curl ...'` do not match `Bash(curl *)`.
- The file-rule gap: Read deny rules cover the built-in file tools, redirect targets and recognised file commands such as `cat`. They do not cover a Python or Node script that opens the file itself, or `grep -r pattern .`.
- What still helps: in `default` mode those commands prompt, and in `dontAsk` mode they are denied unless allow-listed. A short allow list matters more than a long deny list.
- What closes the gap: sandboxing for enforcement by the operating system, and a PreToolUse hook to inspect the full command text.
- A check for `.env.local` and similar files, which `Read(./.env)` alone does not cover.
- Evidence from your own testing: you tried a bypass form on a dummy file and saw it reach a prompt and not a block.

**A common weak answer**

"Yes, deny rules always win, so it can't read the file or send it anywhere." The first half is true. The conclusion does not follow, because it assumes the rule matches every way of doing the action.

---

## Question 4 — How would you run Claude Code with nobody at the keyboard, and what changes about permissions?

**A strong answer contains**

- Nobody can answer a prompt, so the mode must not depend on prompts. `dontAsk` auto-denies every call that would otherwise prompt.
- In `dontAsk`, the allow list defines everything the agent can do beyond reading in the working directory. It must cover the whole job, or the run fails partway.
- Deny rules stay in place for the things that must never happen.
- Workspace trust: a non-interactive `claude -p` run shows no trust dialog. In a workspace that has not been trusted it does not use the project's allow rules and prints a `this workspace has not been trusted` warning to stderr. Deny rules still apply.
- Why not `bypassPermissions`: it skips prompts and is meant only for containers or VMs. An organization can switch it off with `permissions.disableBypassPermissionsMode`.
- Protected paths such as `.git` and `.claude`: writes to them are denied in `dontAsk`, and allow rules do not pre-approve them.
- An honest limit: scripted runs are the next topic for you, so say which parts you have tested and which you know from the docs.

**A common weak answer**

"I'd turn on bypass mode so it doesn't get stuck on prompts." This removes the human check and puts nothing in its place. It also ignores that the docs restrict that mode to containers and VMs.

---

## Question 5 — A teammate says "I added a rule and it does nothing." How do you debug it?

**A strong answer contains**

- First, is the file loaded? `/status` shows the `Setting sources`. A wrong file name or folder, or a JSON syntax error, means none of the rules apply.
- Read the startup messages. "Settings Error" means the whole file failed, often a comment or trailing comma. A warning such as `matches no tool · check for typos` means one rule was skipped. `claude doctor` lists rejected entries.
- Then the rule itself, against the known mistakes:
  - a path rule on `Write`, `Glob` or `Grep`, which never matches;
  - a single leading `/` meant as an absolute path;
  - a wildcard with the space in the wrong place;
  - an allow rule sitting inside a broader deny.
- Then the other files. Lists merge across scopes and a deny in any scope wins, so the cause may be in the user file or managed settings.
- Then the mode and special cases: allow rules need workspace trust, protected paths are not pre-approved by allow rules, and `auto` or `bypassPermissions` as `defaultMode` is ignored in project settings.
- Finish by reproducing with a harmless target and the exact command text.

**A common weak answer**

"I'd restart Claude Code and try again, and if that fails I'd make the rule broader." Restarting is rarely the issue, because most permission edits apply to the running session. Making the rule broader hides the cause and usually allows more than intended.

---

## Question 6 — Design the controls for a coding agent that runs unattended in CI and must not leak secrets or push code (added 2026-11, deepening)

*Senior level. The interviewer will push on each layer: "and if that fails?"*

**A strong answer contains**

- A layered design with a reason for each layer, not one big deny list:
  - **Rules:** a short `allow` list for the job (test and lint commands, exact or with `*` after the subcommand), `deny` for what must never happen (`Read(./.env)`, `Bash(git push *)`), and a mode that does not need a person: `dontAsk`, or `denyInsteadOfPrompting`. Not `bypassPermissions`.
  - **Sandbox:** `sandbox.enabled`, `failIfUnavailable: true`, `allowUnsandboxedCommands: false`, `filesystem.denyRead` for credential paths, a short `network.allowedDomains` list with `strictAllowlist` (set in user, managed or `--settings` settings, not in a repository's project file, where it has no effect; without it, the permission mode decides what happens to an unlisted host: a prompt in Manual mode, and one approval opens it; with it, or `allowManagedDomainsOnly`, the proxy refuses in every mode; unattended `dontAsk` also refuses). It stops what a text rule cannot: `git -C . push`, `/usr/bin/curl`, a script that opens a file itself.
  - **Hook:** a PreToolUse hook for logic a rule cannot express. Exit 2 blocks even an allowed command.
  - **Managed settings:** so nobody on the team can loosen the rest, with the lock key and the bypass disable.
  - **Telemetry:** `claude_code.tool_decision` events through the logs exporter, so "who approved that?" has an answer.
- The honest gaps: the sandbox does not cover the file tools, WebFetch, WebSearch, local MCP servers, command hooks, plugin monitors, LSP servers, helper commands or mods, so `Read` deny rules (and a `WebFetch` rule) are still needed. Environment variables, secrets included, are inherited unless you configure credentials. Native Windows runs commands unsandboxed. The retry outside the sandbox is on by default.
- Workspace trust in `claude -p`: no dialog, and project allow rules are not used in an untrusted workspace, so the allow list must be delivered from somewhere the run trusts (or the flags). Deny rules still apply.
- A test, not a belief: attempt each blocked action on a dummy target, confirm the job **fails** instead of hanging, keep the evidence, and run a control with the layer removed to show the layer did the work.
- The honest alternative for a hard boundary: a container or VM around the whole run (the docs restrict bypass mode to those), noting the sandbox is incompatible with `docker`.

**A common weak answer**

"Run it in bypass mode in a container so it never gets stuck, and add deny rules for `rm`, `curl` and `git push`." Bypass removes the human check and puts nothing in its place, and the deny rules match text, so the same action in different text gets through. There is no test, no record of decisions and no policy for what a teammate can change.

---

## Question 7 — When would you use auto mode, and when would you not? (added 2026-11, deepening)

*Senior level. The interviewer wants to hear that you know what it is and what it is not.*

**A strong answer contains**

- What it is: a separate classifier model reviews each action before it runs, against your request. It blocks actions that go beyond the request, target unrecognised infrastructure, or follow hostile content the agent read. The docs say it "reduces permission prompts but does not guarantee safety". It is Emerging.
- What it sees: your messages, tool calls other than read-only lookups, and `CLAUDE.md`. Tool results are stripped, so hostile content in a file or web page cannot address the classifier directly.
- What it does to your configuration: it drops broad code-execution allow rules on entry (`Bash(*)`, `Bash(python*)`, wrapper-plus-wildcard such as `Bash(timeout *)`, `Agent` and `Monitor` allows) and restores them on exit. Narrow rules stay.
- Order against rules: `deny` and `ask` rules come before the classifier, and it cannot auto-approve an ask rule. So firm boundaries belong in `permissions.deny`, not in the classifier.
- Fallback: three blocks in a row, or twenty in total, pause auto mode and prompting resumes. Neither number can be changed. In `-p` runs without a prompt tool, a blocked action just does not run.
- Where its settings live: the `autoMode` block is read only from user settings, managed settings and `--settings`, never from the repository, so a clone cannot widen the classifier's trust. And its entries are prose, not a boundary.
- When yes: an interactive session on a supported model where the repeated prompts are noise and the dangerous actions are already denied by rules and fenced by a sandbox. When no: unattended runs where a pause cannot be answered, anything that must never happen (use deny), or an unsupported model or plan.
- A boundary stated only in conversation can be lost to context compaction, so write it as a rule.

**A common weak answer**

"Auto mode is safe because an AI checks every command, so I would use it everywhere instead of writing rules." This treats a classifier as a guarantee, ignores the fallback, the dropped allow rules and the order against deny rules, and gives nothing to prove a block.

---

## Question 8 — You must roll out one permission policy to 200 developers and prove it applied. How? (added 2026-11, deepening)

*Senior level. Expect follow-ups about what happens when two policy sources disagree.*

**A strong answer contains**

- Managed settings are the highest scope. Delivery routes: server-managed (admin console or a self-hosted gateway, fetched at startup and polled hourly), MDM or OS policy (a macOS profile in the `com.anthropic.claudecode` domain, or the Windows registry), or a file at the OS path (`/etc/claude-code/managed-settings.json` on Linux, `/Library/Application Support/ClaudeCode/` on macOS, `C:\Program Files\ClaudeCode\` on Windows). A `managed-settings.d/` folder merges alphabetically, so teams own separate files such as `10-telemetry.json` and `20-security.json`.
- Several managed sources: the default `managedSourcesBehavior` is `first-wins`, so the highest-ranked source delivering a key is used and the rest are ignored, with no warning. `merge` applies every source. Know which one you configured.
- The lock keys and what they cost: `allowManagedPermissionRulesOnly` stops anyone adding allow rules and also drops their deny and ask rules, so every rule that must survive must move into the managed file. `disableBypassPermissionsMode` rejects `--dangerously-skip-permissions`. `denyInsteadOfPrompting` for unattended runs.
- What a lower level can still tighten: `blockReadsOutsideWorkingDirectories` and `blockWritesOutsideWorkingDirectories` from any scope, `denyInsteadOfPrompting` from user settings, `classifyAllShell` from user settings. Restricting keys can be set below; loosening cannot.
- Reach: managed policy applies to Agent SDK sessions even when their setting sources exclude the rest; cloud sessions in Anthropic-hosted environments get only server-managed settings.
- Proof: `/status` shows `Enterprise managed settings (file)` (or the route) and names the sources used and skipped; a test user tries to add an allow rule and a bypass flag and fails; decision events go to a log store whose destination is pinned in managed settings, and `decision = reject` volume is watched.
- Testing: needs admin rights, so use a VM. `--settings` cannot demonstrate the lock, because it is not managed.
- Failure mode: a managed file, drop-in, MDM plist or registry value that is present but cannot be parsed as a JSON object makes Claude Code refuse to start, even if another admin source is valid. Validate before delivery. (Recovery by fixing or removing the file with sudo is team advice, not from the docs.) Mods: without managed settings, a `managed-mcp.json` file or a Team or Enterprise login, a mod's approval can override hook blocks and some deny rules; managed settings load the built-in guard.
- Rollout care: pilot first, because the lock changes behaviour for everyone, and the first complaint will be "my project deny stopped working".

**A common weak answer**

"Commit a `.claude/settings.json` to every repo and tell people not to change it." Project settings are the wrong scope: a user can add allows in their local file, loosen modes in user settings, and a repo can be cloned without the file. It offers no proof and no way to stop loosening.

---

## Question 9 — Where would you put the rule "never run `terraform apply` against production": a rule, a hook, the sandbox or something else? (added 2026-11, deepening)

*Senior level. There is no single right answer; the interviewer is listening to your reasoning about precedence and failure.*

**A strong answer contains**

- Start from the failure: what text forms can this action take, and what else does it need? A `terraform apply` needs the network and credentials.
- **Rule:** `Bash(terraform apply *)` in `deny` is cheap, readable and shared. It is checked first and nothing narrower can re-open it. It matches text only: a wrapper, `sh -c`, or a path form can dodge it.
- **Hook:** a PreToolUse hook sees the full command and can parse it, deny with `permissionDecision: "deny"` and a reason, or exit 2. It can rewrite input with `updatedInput`. You write and maintain it. A hook that returns `allow` cannot override a deny rule, a critical-path `rm` or a network-path read. (Rules and hooks follow deny-first; an installed mod that handles `tool.check` can override it unless managed settings, `managed-mcp.json` or a Team or Enterprise login loaded the built-in guard.)
- **Sandbox:** the strongest layer here is to keep credentials out of reach (`denyRead`, `credentials.files`, `credentials.envVars`) and the network off (`allowedDomains` without the provider), so a renamed command cannot succeed.
- **Auto mode classifier:** `terraform destroy` and production deploys are blocked by default in auto mode, but a classifier is not the boundary.
- **Programmatic approval:** in the Agent SDK the order is hooks, deny rules, ask rules, mode, allow rules, then the `canUseTool` callback. A deny rule denies even in `bypassPermissions` and even when a hook returned allow. `dontAsk` skips the callback and denies.
- The answer: rule plus sandbox as the base, a hook where text rules are not expressive enough, managed settings so no one can remove them, and telemetry to see attempts. Then a test with a dummy workspace, including a bypass form.
- One more point: do not use a hook `allow` to remove prompts you do not understand; it skips the prompt.

**A common weak answer**

"Use a hook, because hooks override everything." A hook cannot override deny or ask rules, and a hook that fails open (exits 0 with no output means no decision) leaves the normal flow in place. It also ignores that a text-matching hook has the same sidestep problem as a text-matching rule unless it parses the command properly.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab or exercise.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
