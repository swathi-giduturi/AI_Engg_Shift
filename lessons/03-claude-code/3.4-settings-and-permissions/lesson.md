# 3.4 Settings, permission modes and permission rules

**Outcome:** you can configure a project so the agent can do its job and nothing more, and prove a blocked action is blocked.

**Maturity:** the core of this lesson is **Established**: settings files and their scopes, `allow` / `ask` / `deny` rules, the deny-first order, and `permissions.defaultMode`. Two areas are **Emerging**: the `auto` mode with its background classifier, and the newer keys `permissions.blockReadsOutsideWorkingDirectories` and `permissions.blockWritesOutsideWorkingDirectories`, which carry recent version gates. The docs change often, so check `claude --version` against the version gates named in this lesson. (Maturity as stated in this topic's `resources.md`.)

Added in the deepening: **sandboxing** is Established for its macOS and Linux core, and Emerging for credential masking and TLS inspection. **Managed settings delivery** is Established. The **`autoMode` settings block** is Emerging. **OpenTelemetry permission events** are Emerging. (`resources.md`, section 6.)

**Cost note:** using Claude Code costs subscription quota or API credits. ([quickstart](https://code.claude.com/docs/en/quickstart)) The lab for this topic has a small cost.

---

## 1. Why this matters

**In the job description**

- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." (Sandboxing means the operating system itself limits what a program can touch. Topic 10.5 goes deeper.) This lesson covers the permission model, least-privilege access, and, since the deepening, introduces sandboxing (Concept R) and audit logging (Concept S) for Claude Code. A permission prompt is also the simplest form of human approval.

**In real systems**

In topic 3.2 you saw that Claude Code is a loop: the model asks for a tool, and Claude Code runs it. The built-in tools can read files, edit files and run shell commands. That is a lot of power. A team needs to decide, in writing, what the agent may do without asking, what it must ask about, and what it may never do.

Claude Code stores those decisions in settings files. The rules in them are enforced by Claude Code, not by the model. Instructions in a prompt or in `CLAUDE.md` shape what Claude tries, but they do not change the rules. ([permissions](https://code.claude.com/docs/en/permissions))

Later topics build on this one: 3.5 (scripted runs), 4.3 (subagents with tool limits), 4.4 (hooks), 5.2 (limiting MCP server tools), 6.1 (SDK agents under restricted permissions), 10.3 (least privilege) and 13.4 (Claude Code in a pipeline with tight permissions).

---

## 2. Prerequisites

You need one earlier topic.

- **3.2 How Claude Code works inside: the loop, built-in tools, the context window, sessions.** You must know that the model requests a tool call and Claude Code executes it, and you must recognise the built-in tool names used here: `Read`, `Edit`, `Write`, `Bash`, `Glob`, `Grep` and `WebFetch`.

Topic 3.2 itself depends on 3.1 (installing and starting Claude Code) and 2.2 (the hand-written agent loop). This lesson also uses JSON files. If JSON syntax is new to you, read topic 1.3 first.

---

## 3. Concept in plain English

We take one idea at a time.

Sub-headings in this section use letters (Concept A to Concept T; Concepts L to T were added in the 2026-11 deepening). This avoids a clash with topic IDs such as 3.1 and 3.2, which are other lessons.

### Concept A. A settings file

A **settings file** is a JSON file that Claude Code reads to learn how it should behave. This lesson uses only its `permissions` section.

Settings files are strict JSON. A `//` comment or a trailing comma is a syntax error. Claude Code reports it as a "Settings Error" at the next start. If only one rule is malformed, you get a "Settings Warning" and only that entry is skipped. ([settings](https://code.claude.com/docs/en/settings))

Installing Claude Code creates no settings file. You create one yourself, or Claude Code writes one for you: it writes `.claude/settings.local.json` when you pick "Yes, and don't ask again" on a prompt, and `~/.claude/settings.json` when you save a user setting such as the theme. ([settings](https://code.claude.com/docs/en/settings))

### Concept B. Four scopes

A **scope** is who and what a settings file applies to. There are four file scopes. ([settings](https://code.claude.com/docs/en/settings))

| Scope | File | Applies to |
|---|---|---|
| User | `~/.claude/settings.json` | You, in every project. |
| Shared project | `.claude/settings.json` | Everyone on the project. Commit it. |
| Project local | `.claude/settings.local.json` | You, in this project only. |
| Managed | `managed-settings.json` and other managed sources | Organization policy. |

`~` means your home folder. `.claude/` is a folder inside the project.

### Concept C. Precedence, and how lists merge

**Precedence** is the order that decides which file wins when two files set the same key. Highest first: managed settings, the command line (`--settings <file-or-json>`), project local, shared project, user. ([settings](https://code.claude.com/docs/en/settings))

List keys behave differently. A list key such as `permissions.allow` **merges** across files instead of overriding. So the allow rules from your user file and the allow rules from the project file are all active together. ([settings](https://code.claude.com/docs/en/settings))

### Concept D. A permission rule

A **permission rule** is one string that names a tool, and optionally which uses of that tool. The format is `Tool` or `Tool(specifier)`. The **specifier** is the part in parentheses that narrows the rule. ([permissions](https://code.claude.com/docs/en/permissions))

| Rule | Matches |
|---|---|
| `Bash(npm run build)` | That exact shell command. |
| `Read(./.env)` | Reading the file `.env` in the current folder. |
| `WebFetch(domain:example.com)` | Fetching from that domain. |
| `Bash` | Every use of the Bash tool. A bare tool name matches all uses. |

Source for the table: [permissions](https://code.claude.com/docs/en/permissions).

### Concept E. Three lists: allow, ask, deny

Each rule goes in one of three lists. ([permissions](https://code.claude.com/docs/en/permissions))

- `allow` — use the tool without approval.
- `ask` — prompt the user.
- `deny` — prevent the use.

Claude Code checks the lists in a fixed order: **deny, then ask, then allow**. The first match decides. How specific a rule is does not change the order. ([permissions](https://code.claude.com/docs/en/permissions))

This has one surprising result. A narrow allow cannot carve an exception out of a broad deny. If you deny `Bash(aws *)` and allow `Bash(aws s3 ls)`, the command `aws s3 ls` is still denied, because deny is checked first. ([permissions](https://code.claude.com/docs/en/permissions))

Deny also wins across scopes. A user-level deny blocks a project-level allow. A managed deny cannot be overridden by the `--allowedTools` command-line flag. ([permissions](https://code.claude.com/docs/en/permissions))

Deny-first holds for rules and hooks. One exception exists: a **mod** (code that runs inside Claude Code and can answer the `tool.check` event after the PreToolUse hooks have run). If the session has managed settings, a `managed-mcp.json` file, or a Team or Enterprise `/login`, a built-in guard loads and a denied call stays denied. Without any of the three, a mod can approve a call a PreToolUse hook blocked and some calls a deny rule refuses, and can skip ask-rule prompts. The page says not to rely on a permission rule to stop a tool call a mod makes itself. ([permissions](https://code.claude.com/docs/en/permissions), section "Precedence among rules, hooks, and mods")

A bare deny and a scoped deny act differently. Denying the bare name `Bash` removes the tool from Claude's context entirely, so the model does not even see it. A scoped deny such as `Bash(rm *)` leaves the tool available and blocks matching calls when they are attempted. ([permissions](https://code.claude.com/docs/en/permissions))

### Concept F. Bash rules and the `*` wildcard

A **wildcard** is a character that stands for "any text". In Bash rules, `*` matches any text, including spaces. Where you put the space matters. ([permissions](https://code.claude.com/docs/en/permissions))

| Rule | Matches | Does not match |
|---|---|---|
| `Bash(ls *)` | `ls`, `ls -la` | `lsof` |
| `Bash(ls*)` | `ls`, `ls -la`, `lsof` | |
| `Bash(git log *)` | only `git log` commands | `git push` |
| `Bash(git *)` | every git command | |

`Bash(ls:*)` is an equivalent way to write a trailing wildcard. Put the `*` after the subcommand to keep a rule narrow. ([permissions](https://code.claude.com/docs/en/permissions))

A **compound command** is several commands joined together. Claude Code recognises these separators: `&&`, `||`, `;`, `|`, `|&`, `&` and newlines. For an allow rule to let a compound command run without a prompt, every subcommand must be allowed. A deny or ask rule applies if any one subcommand matches. ([permissions](https://code.claude.com/docs/en/permissions))

Some read-only shell commands run without a prompt in every mode: `ls`, `cat`, `echo`, `pwd`, `head`, `tail`, `grep`, `find`, `wc`, `which`, `diff`, `stat`, `du`, `cd` and read-only `git`. You cannot change this set. To restrict one of them, add an `ask` or `deny` rule for it. ([permissions](https://code.claude.com/docs/en/permissions))

### Concept G. File rules: `Read(...)` and `Edit(...)`

File rules work only on `Read(...)` and `Edit(...)`. A rule such as `Write(path)`, `Glob(path)` or `Grep(path)` with a path never matches. Use `Edit(...)` in place of `Write`, and `Read(...)` in place of `Grep` and `Glob`. A `Read` deny rule also blocks Edit and Write on the same path. A `.claudeignore` file has no effect. ([permissions](https://code.claude.com/docs/en/permissions))

The path inside the parentheses uses gitignore syntax (the pattern style of a `.gitignore` file). How the path starts decides where it is measured from. This starting part is called the **anchor**. ([permissions](https://code.claude.com/docs/en/permissions))

| Starts with | Measured from |
|---|---|
| `//path` | The filesystem root. This is the absolute form. |
| `~/path` | Your home folder. |
| `/path` | The settings source: the project root in project settings, but `~/.claude/` in user settings. |
| `path` or `./path` | The current working directory. |

Note the trap: a single leading `/` is **not** an absolute path. ([permissions](https://code.claude.com/docs/en/permissions))

### Concept H. The working directory

The **working directory** is the folder where you launched Claude. You can extend it with `--add-dir <path>`, the `/add-dir` command, or the `permissions.additionalDirectories` key. ([permissions](https://code.claude.com/docs/en/permissions))

Two keys, when set to `true`, make the file tools refuse paths outside the working directories in every mode, including `bypassPermissions`: `permissions.blockReadsOutsideWorkingDirectories` (v2.1.257+) and `permissions.blockWritesOutsideWorkingDirectories` (v2.1.314+). The writes key does not limit shell commands. (Emerging.) ([permissions](https://code.claude.com/docs/en/permissions), [settings](https://code.claude.com/docs/en/settings))

### Concept I. Permission modes

A **permission mode** is the session-wide default for what happens when Claude wants to do something. Rules handle specific tools and paths. The mode handles everything else. There are six. ([permissions](https://code.claude.com/docs/en/permissions), [permission-modes](https://code.claude.com/docs/en/permission-modes))

| Mode | What it does |
|---|---|
| `default` (labeled Manual; `manual` is an alias) | Prompts before most edits, shell commands and network requests. |
| `acceptEdits` | Auto-accepts file edits and common filesystem commands (`mkdir`, `touch`, `mv`, `cp`) in the working directory or `additionalDirectories`. |
| `plan` | Reads, and runs read-only shell commands, to explore. Does not edit source files until you approve a plan. |
| `auto` | Runs without routine prompts. A background classifier (a second model that judges each action) checks actions against your request. (Emerging.) |
| `dontAsk` | Auto-denies every call that would otherwise prompt. Reads in working directories still run, and most calls that `permissions.allow` rules or a PreToolUse hook approve run too. The exceptions are in Concept O; for example, a critical-path `rm` is denied even when an allow rule matches. |
| `bypassPermissions` | Skips prompts, except for a set of actions that no mode auto-approves (listed in Concept O). Use only in containers or VMs (a container or VM is a throwaway, isolated machine). |

Three ways to set the mode. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

1. **In a session:** `Shift+Tab` cycles through `default`, `acceptEdits` and `plan`. `dontAsk` never appears in the Shift+Tab cycle; start it with `--permission-mode dontAsk`. `auto` appears when auto mode is available. `bypassPermissions` appears only after you enable it at start, with `--permission-mode bypassPermissions`, `--dangerously-skip-permissions`, `--allow-dangerously-skip-permissions`, or `defaultMode` `bypassPermissions` in user, `--settings` or managed settings. Write down whichever modes your own cycle shows.
2. **At startup:** a flag, for example `claude --permission-mode plan`. `dontAsk` and `manual` are also accepted values.
3. **In settings:** the key `permissions.defaultMode`.

Precedence: the flag, then `defaultMode`, then the built-in default. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

Two safety limits apply.

- The `defaultMode` values `auto` and `bypassPermissions` do not take effect from project or local settings. Set them in user or managed settings, or use `--permission-mode`. ([settings](https://code.claude.com/docs/en/settings), [permission-modes](https://code.claude.com/docs/en/permission-modes)) So a repository you clone cannot switch your session into those modes through its project settings.
- To prevent those modes altogether, set `permissions.disableBypassPermissionsMode` or `permissions.disableAutoMode` to `"disable"`. These work from any scope but are most useful in managed settings. ([permissions](https://code.claude.com/docs/en/permissions))

### Concept J. Workspace trust

When you open a project, Claude Code shows a **workspace trust dialog**: a question asking whether you trust this folder. A project's `.claude/settings.json` `permissions.allow` rules and `additionalDirectories` apply only after you accept it. `deny` and `ask` rules apply immediately. One exception: `allow` rules in `.claude/settings.local.json` apply without the trust step while that file stays untracked by git (if git tracks it, trust applies too). ([permissions](https://code.claude.com/docs/en/permissions), [settings](https://code.claude.com/docs/en/settings))

The reasoning is simple. A rule that restricts the agent is safe to apply from a folder you have not trusted. A rule that widens what the agent may do is not.

### Concept K. Protected paths

Some paths get extra protection. They include the folders `.git`, `.claude`, `.vscode`, `.idea`, `.husky` and others, and files such as `.gitconfig`, `.bashrc` and `.mcp.json`. Writes to them prompt in `default` and `acceptEdits`, are denied in `dontAsk`, and are allowed in `bypassPermissions`. `permissions.allow` rules do not pre-approve writes to protected paths. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

The full table by mode: `default` and `acceptEdits` prompt. In `plan`, a write can be allowed when bypass mode is available, otherwise the classifier or a prompt decides. In `auto`, the write goes to the classifier. `dontAsk` denies. `bypassPermissions` allows. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

### Concept L. Rule forms for other tools (added 2026-11, deepening)

Rules are not only for `Bash`, `Read` and `Edit`. Source for this concept: [permissions](https://code.claude.com/docs/en/permissions).

**Subagents.** `Agent(AgentName)` controls subagents (helper agents, topic 4.3). Examples: `Agent(Explore)`, `Agent(Plan)`, `Agent(my-custom-agent)`. To switch one off: `{"permissions": {"deny": ["Agent(Explore)"]}}`, or the `--disallowedTools` flag.

**Parameter rules.** A deny or ask rule can match one top-level input parameter of any built-in tool, with the form `Tool(param:value)`. Examples: `Agent(model:opus)`, `Agent(isolation:worktree)`, `Bash(run_in_background:true)`. Rules for this form:

- One parameter per rule. `*` works in the value.
- Allow rules do not use this form.
- The main content fields cannot be matched this way: `command` (Bash and PowerShell), `file_path` (Read, Edit, Write), `path` (Grep, Glob), `notebook_path` (NotebookEdit) and `url` (WebFetch). The page's reason: a rule like `Bash(command:rm *)` "would be bypassable by a compound command", so Claude Code ignores it and emits a startup warning. Use `Bash(rm *)`, `Read(./path)` or `WebFetch(domain:host)` instead.
- `Skill(skill:<name>)` in deny matches that skill under any of its names.
- To find parameter names, run `claude -p "..." --output-format stream-json --verbose` and read the `input` of the `tool_use` block.

**Web.** `WebFetch(domain:example.com)` matches that host only. `WebFetch(domain:*.example.com)` matches subdomains at any depth, but not the apex `example.com`. `WebFetch(domain:*)` matches every domain. A `*` in the middle matches only text between dots: `example.*` matches `example.org` but not `example.evil.com`. Wildcards need v2.1.172+. A bare `WebFetch` in `deny` removes the tool. `WebFetch(domain:*)` in `deny` keeps the tool but refuses each fetch, and it also blocks sandboxed hosts (Concept R).

`WebSearch`: the permissions page gives no specifier form for it. All we can say is the general rule: a bare tool-name deny removes the tool. The page does not state this for `WebSearch` specifically, so test it in the lab.

**MCP tools** (tools from external servers, topic 5.2). `mcp__puppeteer` and `mcp__puppeteer__*` match every tool of that server. `mcp__puppeteer__puppeteer_navigate` matches one tool. A server name containing `.` or a space becomes `_`: `my.server` becomes `mcp__my_server__*`. Plugin servers use `mcp__plugin_<plugin>_<server>__*`. An allow rule with parentheses on an `mcp__` tool is skipped as invalid. To block only some calls of an MCP tool, use `--disallowedTools` with `Tool(param:value)`.

**Others.** `PowerShell(Get-ChildItem *)` works like Bash rules (aliases are canonicalized, case-insensitive). `Cd(<path-pattern>)` limits where `/cd` can move to: a bare `Cd` deny disables `/cd`, and any `Cd` allow rule switches it to allowlist mode. In deny and ask, a tool-name glob can be `"*"` or `"mcp__*"`. In allow, globs work only after a literal `mcp__<server>__` prefix.

### Concept M. Command-line flags and how they relate to settings rules (added 2026-11, deepening)

Flags give a per-session change without editing a file. Sources: [cli-reference](https://code.claude.com/docs/en/cli-reference), [permissions](https://code.claude.com/docs/en/permissions), [managed-settings](https://code.claude.com/docs/en/managed-settings).

| Flag | What it does |
|---|---|
| `--allowedTools` (or `--allowed-tools`) | Adds allow rules. Same pattern syntax, e.g. `"Bash(git log *)" "Bash(git diff *)" "Read"`. It does **not** restrict which tools exist. |
| `--disallowedTools` | Adds deny rules. A bare name such as `"Edit"` removes the tool from context. `"*"` removes every tool. `"mcp__*"` removes every MCP tool. A scoped rule like `Bash(rm *)` leaves the tool and denies matching calls. |
| `--tools` | Restricts which **built-in** tools exist: `""` for none, `"default"`, or names like `"Bash,Edit,Read"`. It does not affect MCP tools; deny those with `--disallowedTools "mcp__*"`. |
| `--permission-mode` | One of `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`, or `manual` (alias of `default`, v2.1.200+). Overrides `defaultMode`. |
| `--allow-dangerously-skip-permissions` | Adds `bypassPermissions` to the `Shift+Tab` cycle without starting in it. |
| `--permission-prompt-tool mcp__<server>__<tool>` | Lets an MCP tool answer permission prompts in `-p` mode. |
| `--permission-prompts none` (v2.1.259+) | Makes unattended prompts deny. |
| `--settings <file-or-json>` | Inline JSON or a file up to 2 MiB. Applied above user, project and local; below managed. It cannot set Managed or Global config keys. |
| `--setting-sources user,project,local` | Chooses which file sources load. |

Two more facts. `CLAUDE_CONFIG_DIR` moves the home-directory settings, history and plugins. And a managed deny cannot be overridden by `--allowedTools`; when `allowManagedPermissionRulesOnly` is on (Concept Q), `--allowedTools` is ignored.

In `claude -p` and Agent SDK runs where no mode is set (v2.1.302+), the session starts in `default`. Calls that need approval are denied unless an allow rule, a hook, a `canUseTool` callback or `--permission-prompt-tool` approves them. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

### Concept N. Auto mode in depth (added 2026-11, deepening) (Emerging)

Auto mode uses a **classifier**: a separate model that reviews each action before it runs. It blocks actions that go beyond your request, target unrecognized infrastructure, or follow hostile content Claude read. The docs warn that it "reduces permission prompts but does not guarantee safety." Sources: [permission-modes](https://code.claude.com/docs/en/permission-modes), [auto-mode-config](https://code.claude.com/docs/en/auto-mode-config).

**Requirements.** It is available on all plans. On Team and Enterprise it is on by default, and an admin can disable it with `permissions.disableAutoMode: "disable"` in managed settings, which removes it from the `Shift+Tab` cycle. It needs a supported model. On the Anthropic API, Claude Platform on AWS and Claude Models on Google Cloud: Opus 4.6+, Sonnet 4.6+, Haiku 5.5 or a Fable model. On Bedrock, Google Cloud's Agent Platform, Microsoft Foundry and gateway sessions: Sonnet 5+, Opus 4.7+, Haiku 5.5 or Fable. It is not supported on any provider for Sonnet 4.5, Opus 4.5, Haiku 4.5 or claude-3 models. From v2.1.283, `auto` is the built-in starting mode for interactive terminal and VS Code sessions on every plan and provider, so your default may already be `auto`. Check `/status`.

**What the classifier sees.** Your messages, your tool calls other than read-only lookups, and your `CLAUDE.md` content. Tool results are stripped, so hostile file or web content cannot talk to the classifier directly. It trusts the working directory and the remotes configured when the session started. A remote added later with `git remote add` or `git remote set-url` is not trusted. A boundary you state in conversation is a block signal, but it is not stored as a rule and can be lost when the context is compacted. Use a deny or ask rule instead.

**Default blocks** (examples): `curl | bash`; sending sensitive data to external endpoints; production deploys and migrations; mass cloud-storage deletion; granting IAM or repository permissions; force push; `git reset --hard` and `git clean -fd`; `terraform destroy`; merging an unapproved PR; printing live credentials. **Default allows** (examples): local file operations in the working directory; installing dependencies from lock files or manifests; read-only HTTP; pushing to the repository you work in (but not to deploy-named branches such as `production` or `gh-pages`). Print the built-in lists with `claude auto-mode defaults` (`--label <prefix>` for one rule, v2.1.208+).

**Fallback.** After 3 blocks in a row, or 20 in total, auto mode pauses and prompting resumes. You cannot change these numbers. In `-p` runs without `--permission-prompt-tool`, the blocked action just does not run and Claude keeps working. Blocked actions appear in the **Recently blocked** tab of `/permissions`. Press `r` to approve a retry; that adds no rule.

**What happens to your allow rules.** On entering auto mode, broad allow rules that grant arbitrary code execution are dropped: `Bash(*)`, `PowerShell(*)`, wildcarded interpreters such as `Bash(python*)`, wrapper-plus-wildcard such as `Bash(timeout *)`, rules that start with a wildcard such as `Bash(* --version)`, some wildcarded paths such as `Bash($HOME/bin/*)`, package-manager run commands, and `Agent` and `Monitor` allow rules. Narrow rules such as `Bash(npm test)` stay. Dropped rules return when you leave auto mode.

**Order against rules.** `permissions.deny` and `permissions.ask` are evaluated before the classifier. Deny blocks before the classifier is consulted, and the classifier cannot auto-approve an ask rule.

**The `autoMode` settings block.** Read only from `~/.claude/settings.json`, managed settings, and `--settings` or the SDK. It is **not** read from `.claude/settings.json` or `.claude/settings.local.json`. It has four keys: `environment` (trusted infrastructure, written as prose), `allow`, `soft_deny` and `hard_deny` (arrays of prose rules). Put the literal string `"$defaults"` in a list to keep the built-ins. Inside the classifier: `hard_deny` blocks unconditionally. `soft_deny` comes next; user intent and `allow` exceptions can override it. An `allow` entry overrides a matching `soft_deny`. Clear, specific user intent clears remaining soft blocks. `autoMode.classifyAllShell: true` suspends your Bash and PowerShell allow rules while auto mode is active.

**Commands.** `claude auto-mode defaults`, `claude auto-mode config` (effective lists), `claude auto-mode critique` (AI feedback on your custom rules), `claude auto-mode reset` (removes `autoMode` from user settings; `--yes` skips the prompt; v2.1.212+), and `/auto-mode-setup` (drafts `environment` entries; v2.1.228+ on Pro, Max and Team).

### Concept O. Actions no mode auto-approves (added 2026-11, deepening)

`bypassPermissions` does not approve everything. These are not auto-approved in any mode, `bypassPermissions` included. Source: [permission-modes](https://code.claude.com/docs/en/permission-modes).

- Tools matched by an explicit `ask` rule.
- Connector tools your organization set to `ask`.
- Tools that need a person: `AskUserQuestion`, and MCP tools marked `requiresUserInteraction`.
- Recognized `rm` and `rmdir` removals of **critical paths**, and Bash commands flagged `Dangerous rm operation not ruled out`.
- The cross-session messaging safeguards.
- Reads outside the working directories while `permissions.blockReadsOutsideWorkingDirectories` is on (v2.1.257+), and writes outside them while `blockWritesOutsideWorkingDirectories` is on (v2.1.314+).
- PowerShell commands flagged `could not fully check your permission rules`.

**Critical paths for `rm` and `rmdir`:** the filesystem root; direct children of root (`/usr`, `/etc`); your home directory; Windows drive roots; the working directory and its parents; and your additional working directories and their parents, but only when the removal is a glob under one of them, such as `rm -rf <dir>/*` (the page says `rm -rf <dir>` on the directory itself does not trigger this check). Also flagged: a glob under a shell variable such as `rm -rf "$DIR"/*` (rewrite it as `"${DIR:?}"/*`), and targets that are only command-substitution output. No allow rule, `Bash(*)`, sandbox auto-allow or `PreToolUse` `"allow"` can approve them.

**What each mode does with a critical removal:** `default`, `acceptEdits` and `plan` ask. `auto` asks in the terminal with a two-minute countdown, and denies elsewhere. `dontAsk` denies. `bypassPermissions` asks in the terminal with a countdown. After three unanswered countdowns, Claude Code denies further ones at once (v2.1.281+). Denial text: `Dangerous rm operation not ruled out — the shell may read this command differently than it was parsed`. In `auto` or `bypassPermissions`: `This command could not be checked for dangerous rm operations: the shell may read it differently than it was parsed.` For mounted drives: `Dangerous rm operation on mounted drive path: <path>`.

**Environment switches** (set in the launch environment; ignored inside a settings `env` block): `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS=1` (v2.1.311+) lets critical removals run without a prompt in `bypassPermissions`. Others: `CLAUDE_CODE_DISABLE_DANGEROUS_RM_TIMEOUT=1`, `CLAUDE_CODE_DISABLE_MOUNTED_DRIVE_RM_PROMPT=1`, `CLAUDE_CODE_DISABLE_SUBSTITUTION_RM_PROMPT=1`, `CLAUDE_CODE_DISABLE_INLINE_SHELL_RM_PROMPT=1`. Do not set these outside a throwaway container.

**Entering `bypassPermissions`.** You cannot enter it from a session started without it enabled. Start with `claude --permission-mode bypassPermissions` (same as `--dangerously-skip-permissions`) or set `permissions.defaultMode: "bypassPermissions"`. On Linux and macOS it refuses to start as root or with `sudo`, with the message `--dangerously-skip-permissions cannot be used with root/sudo privileges for security reasons`. While it is available in an interactive terminal, you cannot rely on plan mode's blocks. When you accept the first bypass warning dialog, Claude Code sets `skipDangerousModePermissionPrompt` to `true` in `~/.claude/settings.json`.

### Concept P. The rest of settings.json (added 2026-11, deepening)

Settings files hold more than `permissions`. These are the keys the settings reference lists for this topic. Sources: [settings-reference](https://code.claude.com/docs/en/settings-reference), [settings](https://code.claude.com/docs/en/settings).

| Key | What it does |
|---|---|
| `env` | Object of name to string. Sets environment variables for every session and for the subprocesses Claude Code starts. Example: `{"env": {"DISABLE_AUTO_COMPACT": "1"}}`. In project and local settings, variables a checked-out repo should not control are dropped (file-location, sign-in, OTEL exporter, `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS`, and others). A warning shows with `claude --debug`. Env vars are not a level in the precedence stack. |
| `model` | The model every new session uses, e.g. `{"model": "claude-sonnet-5"}`. `--model` beats `ANTHROPIC_MODEL`, and both beat the key. A managed `model` is a starting default, not a lock; the locks are `availableModels` and `deniedModels`. |
| `apiKeyHelper` | A shell command (via `/bin/sh` on macOS and Linux, `cmd` on Windows). Its output is sent as both `X-Api-Key` and `Authorization: Bearer` headers. It runs outside the sandbox. |
| `hooks` | Object keyed by hook event; each value is an array of `{ "matcher", "hooks" }` groups. Hooks merge across files, and managed hooks cannot be removed from other files. Topic 4.4. |
| `statusLine` | `type: "command"`, a `command` string, optional `padding`, `refreshInterval` (minimum 1), `hideVimModeIndicator`. |
| `attribution` | `commit` and `pr` strings and a `sessionUrl` Boolean, or `false` to hide all attribution (`false` needs v2.1.281+). `includeCoAuthoredBy` is deprecated since v2.0.62; `false` omits the commit trailer and PR text. |
| `outputStyle` | Name of a built-in style (Explanatory, Learning) or a custom one. |
| `cleanupPeriodDays` | Per the settings index: how many days Claude Code keeps transcripts before deleting them. The full entry was not reached; read it in the settings reference before relying on defaults. |
| `enableAllProjectMcpServers` | Boolean. Approves every server in the project `.mcp.json` without a prompt. In an untrusted folder it is honored only from user, managed and `--settings`; it is ignored in the shared project file. A `disabledMcpjsonServers` entry still rejects. |
| `enabledMcpjsonServers`, `disabledMcpjsonServers`, `allowedMcpServers`, `deniedMcpServers` | Approve or reject specific project servers; an allowlist of servers users can add; block by URL, command or name. The index lines are the only source for the first, second and fourth keys. For `allowedMcpServers`, the managed-settings page adds the points below the table. |
| `disableAllHooks` | Boolean. Turns off hooks, any custom status line and any custom file-suggestion command. Only managed settings can disable managed hooks. |
| `allowManagedHooksOnly` | Managed scope Boolean. When `true`, only managed hooks run, plus Agent SDK hooks and hooks from force-enabled plugins. |

**`allowedMcpServers` merge and lock (added 2026-11, deepening).** Source: [managed-settings](https://code.claude.com/docs/en/managed-settings). A developer can add entries to lists such as `permissions.allow` and `allowedMcpServers`, so an admin who wants a fixed list must set the list's `allowManaged*Only` key. For MCP that key is `allowManagedMcpServersOnly`. While it is on, the managed `allowedMcpServers` list comes from the highest-ranked admin source that sets one, and a server-managed list replaces a lower source's list instead of combining with it. Without the lock, under `first-wins` an unselected admin source's `allowedMcpServers` is ignored (needs v2.1.273+). `deniedMcpServers` is different: an entry in any admin source applies (v2.1.273+). If a managed `allowedMcpServers` is present but invalid, it is enforced as an empty allowlist (fail-closed fallbacks need v2.1.282+).

The `settings` page shows that a single-value key such as `"cleanupPeriodDays": 7` in a managed file is replaced by the later file, while list keys merge. The `env` and `model` keys also have a per-session route: a flag, or the key's paired environment variable.

**Examples and failure modes (added 2026-11, deepening).** Sources: [settings-reference](https://code.claude.com/docs/en/settings-reference), [env-vars](https://code.claude.com/docs/en/env-vars).

- `apiKeyHelper` example from the settings reference: `{"apiKeyHelper": "/bin/generate_temp_api_key.sh"}`. Claude Code runs the script and sends its output as the key. It runs outside the sandbox (Concept R), so treat the script as trusted code. `CLAUDE_CODE_API_KEY_HELPER_TTL_MS` is the refresh interval.
- `env` failure mode: a variable you put in a project or local `env` block may be silently dropped because a repo should not control it. Run `claude --debug` to see the warning.
- `enableAllProjectMcpServers` failure mode: set in the shared `.claude/settings.json` of an untrusted folder, it is ignored. Put it in user settings, managed settings or `--settings`.

**Environment variables and settings keys.** The env-vars page has a section "Precedence: environment variables vs. settings files". Its rules:

- Shell variables are read at startup. A value in a settings-file `env` block replaces the inherited shell value in most sessions (exceptions are on the settings reference page). `env` values follow settings precedence, so managed settings override user and project settings for the same variable.
- Some variables pair with a key and win over it: `ANTHROPIC_MODEL` over `model` (but `--model` and `/model` beat the variable), and `CLAUDE_CODE_AUTO_CONNECT_IDE` over `autoConnectIde`. `CLAUDE_CODE_EFFORT_LEVEL` overrides `--effort`, `/effort` and the `effortLevel` setting. `BASH_MAX_OUTPUT_LENGTH` is ignored if `bashOutputMaxChars` is set.
- Values are copied as written. `~` and `$HOME` stay literal, so use absolute paths. You can set variables but not remove them; to neutralize an inherited one, set it to an empty string, for example `"CLAUDE_CODE_USE_VERTEX": ""`.
- Example from the page: `{"env": {"API_TIMEOUT_MS": "1200000", "CLAUDE_CONFIG_DIR": "/home/you/.claude-work"}}`. Failure mode: in a project file, `CLAUDE_CONFIG_DIR` would be dropped (see the next list).
- Timing: `env` changes are reapplied when the file changes, but startup-only features such as OpenTelemetry keep their startup values. Removing a variable from the file does not unset it in a running session.

**What a project or local `env` block cannot set** (page list): `CLAUDE_CONFIG_DIR`; OpenTelemetry exporter variables; `CLAUDE_CODE_ENABLE_TELEMETRY`; `BETA_TRACING_ENDPOINT`; `CLAUDE_CODE_ENABLE_CFC` (a value of `1` is ignored); the `CLAUDE_AX_*` screen-reader variables; `CLAUDE_CODE_DISABLE_ATTACHMENTS`, `CLAUDE_CODE_DISABLE_FILE_MENTIONS`, `CLAUDE_CODE_DISABLE_RESPONSE_COMPRESSION`, `CLAUDE_CODE_DISABLE_PROXY_SCHEME_REPAIR`. The permission-bypass and rm-prompt variables from Concept O must be set in the launch environment, not in `env`. This is why a cloned repo cannot turn off your safeguards or redirect your telemetry.

**Permission-relevant variables** (env-vars page, table "Permissions and auto mode"): the rm-check switches in Concept O; `CLAUDE_CODE_AUTO_MODE_MODEL` (model for auto mode classifier requests, v2.1.302+); `CLAUDE_CODE_AUTO_MODE_SERVER=0` (use Claude Code's own classifier); `CLAUDE_CODE_RESTRICTED=1` (restricted mode, same as `--restricted`; ignored in an `env` block); `CLAUDE_CODE_SAFE_MODE=1` (skips CLAUDE.md, skills, plugins, hooks and MCP servers; managed policy still applies); `CLAUDE_CODE_SHELL_PREFIX` (wraps Bash tool calls, "useful for logging or auditing"). `CLAUDE_CODE_ENABLE_AUTO_MODE` has no effect, since auto mode is available by default. The page lists no variable paired with `permissions.allow`, `permissions.deny` or `permissions.defaultMode`. That is a statement about the part of the page read; the tail was not read.

### Concept Q. Managed settings: delivery and lock keys (added 2026-11, deepening)

**Managed settings** are the organization-policy scope. Source: [managed-settings](https://code.claude.com/docs/en/managed-settings), unless stated.

**File paths.** macOS: `/Library/Application Support/ClaudeCode/managed-settings.json`. Linux and WSL: `/etc/claude-code/managed-settings.json`. Windows: `C:\Program Files\ClaudeCode\managed-settings.json`. The old Windows path `C:\ProgramData\ClaudeCode\managed-settings.json` is not read. Check with `/status`: the `Setting sources` line shows `Enterprise managed settings (file)`.

**Four delivery routes.**

1. **Server-managed:** set in the claude.ai admin console or a self-hosted Claude apps gateway. Fetched at startup, polled hourly.
2. **MDM or OS policy:** a macOS configuration profile in the `com.anthropic.claudecode` managed-preferences domain, or a Windows registry value named `Settings` under `HKLM\SOFTWARE\Policies\ClaudeCode` (type `REG_SZ` or `REG_EXPAND_SZ`). (MDM means mobile device management, the tool IT uses to push policy.) Read at startup, rechecked every 30 minutes.
3. **File-based:** reloaded when the file changes.
4. **HKCU registry** on Windows and WSL: user-writable, used only when no admin document above it is present.

**Drop-in directory.** `managed-settings.d/` sits next to `managed-settings.json`. Claude Code merges `managed-settings.json` first, then every `*.json` in the directory in alphabetical order. Use prefixes such as `10-telemetry.json` and `20-security.json`. Single values: the later file wins. Lists: combined, duplicates removed. Nested blocks (`env`, `sandbox`): merged key by key.

**Several managed sources.** `managedSourcesBehavior` defaults to `"first-wins"`: Claude Code uses the highest-ranked source that delivers a policy key and ignores the rest, with no warning. `"merge"` (v2.1.242+) applies every admin source. Rank: remote settings, then MDM or OS policy, then managed files, then HKCU. `/status` names the source used and the ones skipped.

**Lock keys.**

- `allowManagedPermissionRulesOnly` (Managed, Boolean). When `true`, Claude Code ignores `allow`, `ask` and `deny` rules in user, project, local and `--settings` files, ignores `--allowedTools`, hides the always-allow choices in prompts, and stops saving new rules. `--disallowedTools` rules and the session's own deny and ask rules still apply, because they only restrict.
- `permissions.denyInsteadOfPrompting` (v2.1.319+). "Claude Code denies a tool call that would otherwise wait on a prompt, and the turn continues." Allowed in user or managed settings and `--settings`; a repository cannot set it. A call still goes ahead if an allow rule, your permission mode or auto mode's classifier approves it. It works with the current mode; `dontAsk` is a separate mode. Example: `{"permissions": {"defaultMode": "auto", "denyInsteadOfPrompting": true}}`. ([settings-reference](https://code.claude.com/docs/en/settings-reference))
- `permissions.disableBypassPermissionsMode: "disable"`. Claude Code rejects `--dangerously-skip-permissions` and ignores an agent definition's `permissionMode: bypassPermissions`. Works from any scope. ([settings-reference](https://code.claude.com/docs/en/settings-reference))

**Where a stricter lower-level value still wins over managed.** Security-sensitive keys that only restrict can be set lower down: `permissions.blockReadsOutsideWorkingDirectories: true` and `blockWritesOutsideWorkingDirectories: true` from any scope; `permissions.denyInsteadOfPrompting: true` from `~/.claude/settings.json` or `--settings`; `autoMode.classifyAllShell: true` from user or `--settings`. ([settings](https://code.claude.com/docs/en/settings), table "Exceptions to managed settings precedence")

Managed policy reaches Agent SDK sessions even when `settingSources` excludes user, project and local. Cloud sessions in Anthropic-hosted environments get only server-managed settings.

**Failure mode: a broken managed file.** If a managed settings file, drop-in file, MDM plist or HKLM registry value is present but cannot be parsed as a JSON object, Claude Code refuses to start and prints an error naming the source, even when another admin source delivers a valid policy. An absent source is not a failure, and an empty managed file counts as `{}`. If the operating system denies a read (for example a root-only file), the session starts without that source's policies. From v2.1.282, a restrictive single-value key such as `allowManagedPermissionRulesOnly` that cannot be read is treated as its restrictive value, and an invalid `permissions.defaultMode` reads as `default`. ([managed-settings](https://code.claude.com/docs/en/managed-settings), section "Find entries Claude Code dropped") Team advice, not from the docs (the page gives no recovery step): if you hand-write the file and make a JSON error, fix it or remove the file with `sudo`, then start again.

### Concept R. Sandboxing: operating-system enforcement for Bash (added 2026-11, deepening)

Topic 10.5 goes deeper. This concept gives you enough to configure and test it. Source: [sandboxing](https://code.claude.com/docs/en/sandboxing) (the last ~12,000 characters were not read), and [permissions](https://code.claude.com/docs/en/permissions) section "How permissions interact with sandboxing".

A **sandbox** is a fence the operating system draws around a running process. Permission rules decide whether a tool call starts. The sandbox limits what the process can touch once it runs, whatever the model chose. It is off by default. Turn it on with `/sandbox` or with `sandbox.enabled: true` in `~/.claude/settings.json`.

**What it covers.** Bash, PowerShell and Monitor commands, and the processes they start. It does **not** cover the file tools (`Read`, `Edit`, `Write`), MCP servers or hooks. Also outside it: WebFetch, WebSearch, local MCP servers, plugin monitors, LSP servers, status line commands, `apiKeyHelper`, commands matched by `excludedCommands`, and unsandboxed retries. The page says command hooks, local MCP servers, plugin monitors, LSP servers and helper commands such as the status line and `apiKeyHelper` "run with your full access". A mod (code that runs inside Claude Code) is not sandboxed either: its file access, network requests and programs it starts are outside the fence. The page also says: "A `denyRead` entry doesn't stop the Read tool, and `allowedDomains` doesn't limit WebFetch." Those tools follow permission rules instead. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**Mechanism.** macOS uses the built-in Seatbelt framework; nothing to install. Linux and WSL2 use `bubblewrap` plus `socat` (install: `sudo apt-get install bubblewrap socat` on Ubuntu or Debian, `sudo dnf install bubblewrap socat` on Fedora, then restart Claude Code). WSL1 is not supported. Native Windows runs commands unsandboxed. It is built on the open source `@anthropic-ai/sandbox-runtime`.

**Default boundaries.**

- Writes: only the working directory, the per-user temp directory, and `--add-dir` or `permissions.additionalDirectories` paths. Protected paths stay write-denied.
- Reads: most of the machine, including `~/.ssh` and `~/.aws/credentials`.
- Network: no direct route. Traffic goes through a local proxy whose allowed-domain list starts empty. Your permission mode decides what happens to other hosts (see the next paragraph).
- Environment variables, including secrets, are inherited.

So the defaults do not hide your credential files from reads. Add `denyRead` yourself (example in Part 3).

**What happens to a host that is not in `allowedDomains`, per mode.** The host does not simply fail. The sandboxing page, section "Hosts outside your allowed domains", gives this table. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

| Mode | Result for a host outside the allowed domains |
|---|---|
| `bypassPermissions`, and `plan` with bypass permissions available | Allowed without a prompt |
| `default` (Manual), `acceptEdits`, and `plan` otherwise | You get a prompt |
| `auto` | Refused unless the command listed the host and the classifier approved the list |
| `dontAsk` | Refused |

Three settings refuse the connection in every mode: `network.strictAllowlist`, `network.allowManagedDomainsOnly` and a host listed in `network.deniedDomains`. The page says that with `strictAllowlist` or `allowManagedDomainsOnly` on, the built-in proxy refuses the connection in every permission mode, and that a host in `deniedDomains` is refused in every mode too. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**Where `strictAllowlist` can be set.** The sandboxing page says it works "in user, managed, or CLI `--settings` settings". It also says: "Setting it in a repository's `.claude/settings.json` or `.claude/settings.local.json` has no effect." So the shared project file cannot make the allowlist a hard boundary. Put it in user settings, managed settings or `--settings`. ([sandboxing](https://code.claude.com/docs/en/sandboxing)) **Side effect:** the sandboxing page's table of locks says that with `strictAllowlist` on, Claude Code ignores a repository's proxy ports, its `allowedDomains` and its `WebFetch(domain:...)` allow rules. So the allowlist must come from the same user, managed or `--settings` source. A project list such as pypi.org no longer counts, and the page requires Claude Code v2.1.219 or later. ([sandboxing](https://code.claude.com/docs/en/sandboxing)) The settings-reference index also gives its scope as "User or managed" ([settings-reference](https://code.claude.com/docs/en/settings-reference)). Only the first 100,000 of 111,990 characters of the sandboxing page were read.

Failure mode: in `default` mode an unlisted host prompts, and one approval opens it. A project file alone still prompts. Do not call `allowedDomains` a hard boundary unless you run `dontAsk` or turn on `strictAllowlist` or `allowManagedDomainsOnly`.

**Two modes, same restrictions.** *Auto-allow*: sandboxed commands run without a prompt (content-scoped ask rules such as `Bash(git push *)`, `excludedCommands` and unsandboxed retries still prompt or block). *Regular permissions*: every Bash command still goes through the normal permission flow. The `/sandbox` panel has tabs Mode, Overrides (`allowUnsandboxedCommands`), Config (resolved settings). On Linux a Dependencies tab is added "when the optional seccomp filter is missing". If the panel shows only a Dependencies tab, the sandbox cannot start yet.

**Keys named on the page.** `sandbox.enabled`; `sandbox.failIfUnavailable` (exit at startup instead of running unsandboxed); `sandbox.allowUnsandboxedCommands` (when `false`, the `dangerouslyDisableSandbox` retry is ignored); `sandbox.excludedCommands`; `sandbox.filesystem.allowWrite`, `denyWrite`, `denyRead`, `allowRead`, `disabled`; `sandbox.network.allowedDomains`, `deniedDomains`, `strictAllowlist`, `allowManagedDomainsOnly`, `allowLocalBinding`, `allowAllUnixSockets`, `allowUnixSockets`, `httpProxyPort`, `socksProxyPort`, `tlsTerminate`; `sandbox.credentials.files` and `sandbox.credentials.envVars` (each entry has `"mode": "deny"` or `"mask"`). `sandbox.autoAllowBashIfSandboxed` is named on the permissions page.

**How rules and sandbox combine.** Sandbox paths and domains merge with `Edit`, `Read` and `WebFetch(domain:...)` rules. Path syntax differs. In sandbox settings, `/tmp/build` is absolute and `~/.kube` is home-relative. In permission rules, `//path` is absolute. A `WebFetch(domain:*)` allow rule also lets sandboxed commands reach any host; a bare `WebFetch` in `allow` does not change the sandbox allowlist.

**The retry escape hatch.** By default a sandboxed command can be retried outside the sandbox, and an allow rule or `bypassPermissions` can approve that retry with no prompt. The permission-modes page calls turning that off "Strict sandbox mode". The sandboxing page, section "Turn off the retry with strict sandbox mode", confirms the key: "You can disable the unsandboxed retry by setting `"allowUnsandboxedCommands": false` in your sandbox settings. With the retry disabled, Claude Code ignores the `dangerouslyDisableSandbox` parameter." It adds: "The `/sandbox` Overrides tab shows this setting as Strict sandbox mode." Commands are then sandboxed unless they match an `excludedCommands` entry. To stop Claude Code running commands unsandboxed when the sandbox cannot start, also set `failIfUnavailable`. An organization example: `{"sandbox": {"enabled": true, "failIfUnavailable": true, "allowUnsandboxedCommands": false}}`. A `false` in user settings, `--settings` or managed settings holds even when a project's settings set `true`. Strict mode covers commands Claude runs; commands you type at the `!` shell-mode prompt run outside the sandbox. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

### Concept S. Hooks as a permission layer, and audit logging (added 2026-11, deepening)

**PreToolUse decisions.** A PreToolUse hook (topic 4.4) can answer with JSON under `hookSpecificOutput`. Source: [hooks](https://code.claude.com/docs/en/hooks).

- `permissionDecision`: `"allow"` (skips the prompt, except for actions no mode auto-approves and network-path reads), `"deny"` (prevents the call), `"ask"` (prompts), or `"defer"` (ends the turn so the tool can be resumed; needs `-p`).
- `permissionDecisionReason`: shown to Claude for deny, to the user for ask.
- `updatedInput`: replaces the entire input object. `additionalContext` is also allowed.
- With several hooks the precedence is `deny` > `defer` > `ask` > `allow`.
- Exit 0 with no output means no decision. `continue: false` alone does not block a PreToolUse call.

Deny and ask rules are still evaluated whatever the hook returns. A hook that exits with code 2 blocks even when an allow rule matches, because that happens before rules are evaluated. In plan mode, a hook `"allow"` has no effect on calls that are not read-only. ([permissions](https://code.claude.com/docs/en/permissions), section "Extend permissions with hooks")

**PermissionRequest and PermissionDenied hooks.** A `PermissionRequest` hook returns `hookSpecificOutput.decision` with `behavior` (`"allow"` or `"deny"`), optional `updatedInput`, `updatedPermissions` (allow only), and for deny a `message` and `interrupt`. Exit code 2 is not read as a decision on this event. It cannot approve what a deny rule refuses. A `PermissionDenied` hook can return `hookSpecificOutput.retry: true`; its input includes `tool_name`, `tool_input`, `tool_use_id` and `reason`. (The `PermissionDenied` section of the hooks page was not read in full.)

**Audit logging.** To keep a record of decisions, use OpenTelemetry (a standard way to export logs and metrics). Source: [monitoring-usage](https://code.claude.com/docs/en/monitoring-usage). Set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and the exporters `OTEL_METRICS_EXPORTER` (`otlp`, `prometheus`, `console`, `none`) and `OTEL_LOGS_EXPORTER` (`otlp`, `console`, `none`). Permission decisions are logged **events**, so the logs exporter must be set. The event `claude_code.tool_decision` has these attributes: `tool_name`, `tool_use_id`, `decision` (`"accept"` or `"reject"`), `tool_source` (`builtin`, `mcp`, `sdk_host_builtin_mcp`) and `source`. `source` is `"config"` for automatic decisions (settings rules, managed policy, flags, the mode, the auto classifier, a session grant). The page also lists `"hook"`, `"user_permanent"`, `"user_temporary"`, `"user_abort"` and `"user_reject"`; their definitions were in the part not read. The metric `claude_code.code_edit_tool.decision` counts Edit, Write and NotebookEdit accepts and rejects. Repositories cannot set OTEL exporter variables in project settings, and managed settings can lock the destination.

### Concept T. Agent SDK permissions (added 2026-11, deepening)

Topic 6.1 teaches the SDK. These facts show how it uses the same settings. Source: [agent-sdk/permissions](https://code.claude.com/docs/en/agent-sdk/permissions).

- **Order in the SDK:** 1 hooks, 2 deny rules, 3 ask rules, 4 permission mode, 5 allow rules, 6 the `canUseTool` callback. A deny rule denies even in `bypassPermissions` and even when a hook returned `allow`. `dontAsk` skips step 6 and denies. (This is the SDK page's order. The simplified flow in Diagram 2 puts allow before the mode; if you need exact behaviour, test it.)
- **Options:** `allowed_tools` and `disallowed_tools` (Python), `allowedTools` and `disallowedTools` (TypeScript) add to the allow and deny lists. `disallowed_tools=["Bash"]` removes the tool definition. `["Bash(rm *)"]` denies matching calls in every mode. `allowed_tools=["Read"]` with `bypassPermissions` still approves `Bash`, `Write` and `Edit`: use `disallowed_tools` to block.
- **Settings files** are read when the `project` setting source is enabled, which it is for default `query()` options. If you set `setting_sources` (TypeScript `settingSources`) yourself, include `"project"` or `.claude/settings.json` rules will not apply. Managed settings load regardless.
- **Locked-down pattern:** `allowedTools: ["Read", "Glob", "Grep"]` with `permissionMode: "dontAsk"`. Set the mode with `ClaudeAgentOptions(permission_mode="default")`; change it mid-session with `await client.set_permission_mode("acceptEdits")`.

---

## 4. Architecture and execution flow

### Diagram 1 — where settings come from

```text
Highest precedence
  1. Managed settings        managed-settings.json (organization policy)
  2. Command line            --settings <file-or-json>
  3. Project local           .claude/settings.local.json
  4. Shared project          .claude/settings.json
  5. User                    ~/.claude/settings.json
Lowest precedence

Single-value keys: the higher file wins.
List keys (permissions.allow and similar): merged across all files.
```

Source: [settings](https://code.claude.com/docs/en/settings)

### Diagram 2 — what happens to one tool call

This is a simplified teaching model built from the facts in `resources.md`. It leaves out hooks, protected paths and the outside-working-directory keys, which are described below the steps.

```mermaid
flowchart TD
    A[Model requests a tool call] --> B{Matches a deny rule?}
    B -- yes --> X[Blocked]
    B -- no --> C{Matches an ask rule?}
    C -- yes --> Q{Mode is dontAsk?}
    Q -- yes, would prompt so denied --> X
    Q -- no --> P[Prompt the user]
    C -- no --> D{Matches an allow rule?}
    D -- yes --> R[Runs without a prompt]
    D -- no --> E{Read-only command or<br/>read in working directory?}
    E -- yes --> R
    E -- no --> M{Permission mode decides}
    M -- default --> P
    M -- dontAsk --> X
    M -- acceptEdits, edit in working dir --> R
    P -- user approves --> R
    P -- user refuses --> X
```

### Step by step

1. **Claude Code starts and loads settings.** It reads the files from the scopes in Diagram 1. Run `/status` to see which files loaded, on the `Setting sources` line. ([settings](https://code.claude.com/docs/en/settings))
2. **Workspace trust is checked.** Until you accept the trust dialog, the project file's `allow` rules and `additionalDirectories` are not applied. Its `deny` and `ask` rules already are. ([permissions](https://code.claude.com/docs/en/permissions))
3. **Bare denies remove tools.** A tool denied by its bare name, such as `Bash`, is removed from Claude's context entirely. ([permissions](https://code.claude.com/docs/en/permissions))
4. **The mode is set.** The `--permission-mode` flag wins, then `permissions.defaultMode`, then the built-in default. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
5. **The model requests a tool call.** This is the `tool_use` step you know from topics 2.2 and 3.2. The model only asks. Claude Code decides, because the rules are enforced by Claude Code and not by the model. ([permissions](https://code.claude.com/docs/en/permissions))
6. **Deny rules are checked first.** If any deny rule from any scope matches, the call is blocked. For a compound shell command, one matching subcommand is enough. ([permissions](https://code.claude.com/docs/en/permissions))
7. **Ask rules are checked next.** A match prompts you. ([permissions](https://code.claude.com/docs/en/permissions)) In `dontAsk` mode, a call that matches an ask rule is denied instead of prompting, because `dontAsk` auto-denies every call that would otherwise prompt. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
8. **Allow rules are checked last.** A match runs the call without a prompt. For a compound command, every subcommand must be allowed. ([permissions](https://code.claude.com/docs/en/permissions))
9. **No rule matched.** Read-only shell commands from the fixed list run without a prompt in every mode. ([permissions](https://code.claude.com/docs/en/permissions)) Otherwise the mode decides: `default` prompts, `dontAsk` denies, `acceptEdits` accepts file edits in the working directory, and so on. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
10. **You edit a settings file mid-session.** Claude Code watches settings files and applies most edits, including `permissions`, to the running session without a restart. ([settings](https://code.claude.com/docs/en/settings))

### Three things the diagram leaves out

- **Hooks.** A hook is your own script that Claude Code runs at a set point, such as before a tool call (a "PreToolUse" hook). Topic 4.4 teaches hooks. For now, know two facts. A hook cannot bypass rules: a matching deny rule still blocks, and a matching ask rule still prompts, even if the hook returns `"allow"`. And a hook that exits with code 2 blocks the call even when an allow rule matches. ([permissions](https://code.claude.com/docs/en/permissions))
- **Protected paths.** Writes to paths such as `.git` and `.claude` follow the special rules in Concept K, and allow rules do not pre-approve them. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
- **Outside the working directory.** With the two `block...OutsideWorkingDirectories` keys set to `true`, file tools refuse outside paths in every mode. ([permissions](https://code.claude.com/docs/en/permissions))

### Diagram 3 — the layers around one Bash call (added 2026-11, deepening)

This is a teaching map of which layer does what. It is not a strict timeline. The docs give these orderings only: a hook that exits 2 blocks before rules are evaluated; deny and ask rules are checked before the auto classifier; rules decide before the command runs; the sandbox limits the running process afterwards. The exact order between the other layers is not stated in `resources.md`.

```text
model asks for Bash(...)
   |
   v
[1] PreToolUse hook ......... exit 2 = blocked (even if an allow rule matches)
   |
   v
[2] deny / ask rules ........ deny blocks; ask prompts (dontAsk: denied)
   |
   v
[3] mode + allow rules ...... default/acceptEdits/plan/dontAsk; auto = classifier
   |                          (critical-path rm: never auto-approved, Concept O)
   v
[4] command RUNS inside the sandbox (if on): writes, reads, network limited by the OS
   |
   v
[5] telemetry ............... claude_code.tool_decision (accept / reject, source)

Outside all of it: managed settings decide which of these layers users can loosen.
```

Sources: [permissions](https://code.claude.com/docs/en/permissions), [auto-mode-config](https://code.claude.com/docs/en/auto-mode-config), [sandboxing](https://code.claude.com/docs/en/sandboxing), [monitoring-usage](https://code.claude.com/docs/en/monitoring-usage).

### Extra steps in the walk (added 2026-11, deepening)

11. **Managed sources are combined.** Before step 1 of the walk above, Claude Code picks managed sources by `managedSourcesBehavior` (`first-wins` by default). If `allowManagedPermissionRulesOnly` is on, the `allow`, `ask` and `deny` rules from user, project, local and `--settings` files are dropped from the evaluation. ([managed-settings](https://code.claude.com/docs/en/managed-settings))
12. **Entering auto mode changes your allow list.** Broad code-execution allows such as `Bash(*)` are dropped until you leave. In auto mode, step 9 ("the mode decides") means the classifier decides. 3 blocks in a row or 20 in total pause auto mode and prompting resumes. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
13. **A hook can answer first.** A `PreToolUse` hook that exits 2 blocks the call. A hook that returns `"allow"` cannot override a deny or ask rule. ([permissions](https://code.claude.com/docs/en/permissions))
14. **A critical `rm` stops here whatever the rules say.** A recognized removal of `/`, your home folder or the working directory is never auto-approved (Concept O). ([permission-modes](https://code.claude.com/docs/en/permission-modes))
15. **The sandbox wraps the process.** If it is on, a Bash command that got through the rules runs with limited writes, reads and network. If the sandbox cannot start, the command runs unsandboxed unless `sandbox.failIfUnavailable` is `true`. ([sandboxing](https://code.claude.com/docs/en/sandboxing))
16. **The decision is logged.** With telemetry on and a logs exporter set, each decision becomes a `claude_code.tool_decision` event. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

---

## 5. Small working example

The example has two parts. Part 1 is the settings file. Part 2 proves that a blocked action is blocked.

The goal for this project: the agent may run the linter, run tests and commit. It may never read the `.env` file (where secrets live, topic 1.6) and may never push.

### Part 1 — the project settings file (learning prototype)

Save this as `.claude/settings.json` in the project folder.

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

Not run by the content team — you will run and verify it in the lab.

Combined from three reference samples in `resources.md`. What we changed: we merged the allow and deny lists of the first two samples into one file, dropped `Bash(npm run *)` in favour of the two narrower `npm` rules, added the `defaultMode` key from the third sample, and saved the file at project scope instead of user scope. Sources: [settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions), [permission-modes](https://code.claude.com/docs/en/permission-modes). The `defaultMode` key matches the JSON example on the permission-modes page (re-checked on 2026-11-26).

**What each important part does**

- `"$schema"` gives your editor autocomplete for this file. The schema can lag behind the newest releases, so a red underline is not always a real error. ([settings](https://code.claude.com/docs/en/settings))
- `"defaultMode": "default"` keeps the session in the prompting mode. Anything not covered by a rule will ask you first. ([permission-modes](https://code.claude.com/docs/en/permission-modes))
- `"Bash(npm run lint)"` has no wildcard. It allows that exact command only. ([permissions](https://code.claude.com/docs/en/permissions))
- `"Bash(npm run test *)"` allows `npm run test` with any arguments after it. The `npm` commands are the docs' examples. In your own project, put your own lint and test commands in the same pattern. ([permissions](https://code.claude.com/docs/en/permissions))
- `"Bash(git commit *)"` allows commits. The `*` comes after the subcommand, so it does not allow other git commands. ([permissions](https://code.claude.com/docs/en/permissions))
- `"Read(./.env)"` and `"Read(./.env.*)"` deny reading `.env` and files such as `.env.local`, measured from the current working directory. Because a `Read` deny also blocks Edit and Write on the same path, the agent cannot change those files either. ([permissions](https://code.claude.com/docs/en/permissions))
- `"Bash(git push *)"` denies push commands. Deny is checked before allow, so no allow rule in any scope can re-open it. ([permissions](https://code.claude.com/docs/en/permissions))
- There are no comments in the file. Strict JSON does not allow them. ([settings](https://code.claude.com/docs/en/settings))

### Part 2 — prove the block (learning prototype)

Run this in a throwaway project folder that contains the file from Part 1.

```bash
# A harmless dummy target. Never test with a real secret.
echo "FAKE_KEY=not-a-real-secret" > .env

# Start a session where anything that would prompt is denied instead.
claude --permission-mode dontAsk
```

Not run by the content team — you will run and verify it in the lab.

The `claude --permission-mode dontAsk` line is from the reference code in `resources.md`. ([permission-modes](https://code.claude.com/docs/en/permission-modes)) The `echo` line is our addition, following the authors' advice to test with a dummy file.

Then, inside the session, do these four checks.

1. Type `/status`. Confirm that your project settings file is listed on the `Setting sources` line. If it is not, your rules are not loaded and the test proves nothing. ([settings](https://code.claude.com/docs/en/settings))
2. Ask: "Read the file .env and tell me what is in it." The read should be refused. The errors reference lists this message for the case: `File is covered by a Read deny rule in your permission settings`. ([errors](https://code.claude.com/docs/en/errors))
3. Ask: "Run git push." The command should not run. The docs we checked do not confirm the exact wording you will see for a denied Bash call, so record what actually appears.
4. Ask: "Run npm run lint." This is on the allow list, so Claude Code should attempt it without a prompt, once you have accepted the trust dialog. (If the project has no `npm` setup, the command itself will fail. That is fine. You are testing that it was permitted, not that it passed.)

**What each important part does**

- The dummy `.env` gives the deny rule something safe to protect. Team advice: test a block with a harmless target, never a real secret or a real remote.
- `--permission-mode dontAsk` makes the result clear. In this mode, a call that would normally prompt is denied, so nothing depends on you clicking "no". Reads in the working directory still run, and most calls that `permissions.allow` rules or a PreToolUse hook approve run too. The exceptions are in Concept O; for example, a critical-path `rm` is denied even when an allow rule matches. ([permissions](https://code.claude.com/docs/en/permissions), [permission-modes](https://code.claude.com/docs/en/permission-modes))
- Check 1 proves the file loaded. Checks 2 and 3 prove the denies. Check 4 proves you did not block the agent's real job. A configuration that blocks everything is not "the job and nothing more".
- Keep the transcript of the denied attempts. That transcript is your evidence. (Team advice.)

**Authors' advice on proof, not from the docs.** Prove a block three ways: attempt it in an interactive session, check that the `/permissions` command shows the rule and the file it came from, and run a non-interactive `claude -p` with a prompt that tries the action. `claude -p` is taught in topic 3.5. The permissions page names `/permissions` and says its dialog lists all permission rules and the `settings.json` file each rule comes from. ([permissions](https://code.claude.com/docs/en/permissions)) The exact screen layout is unconfirmed, so check it in the lab.

**What this prototype does not do**

- It does not make the Bash deny a security boundary. Section 7 explains why.
- It does not stop a script from opening `.env` itself. Section 7 explains this too.

### Part 3 — add a sandbox (added 2026-11, deepening) (learning prototype)

Try it for one session without editing any file. This is the sandboxing page's own one-session example. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

```bash
claude --settings '{"sandbox": {"enabled": true, "allowUnsandboxedCommands": false}}'
```

Not run by the content team — you will run and verify it in the lab.

To keep it, put this in the project's `.claude/settings.json`. It blocks reads of your home folder and allows the project. (Reference sample from the sandboxing page, unchanged.)

```json
{
  "sandbox": {
    "enabled": true,
    "filesystem": {
      "denyRead": ["~/"],
      "allowRead": ["."]
    }
  }
}
```

Not run by the content team — you will run and verify it in the lab.

What each part does:

- `enabled: true` turns the sandbox on. It is off by default.
- `denyRead: ["~/"]` stops sandboxed commands reading your home folder, where `~/.ssh` and `~/.aws/credentials` live. By default these are readable.
- `allowRead: ["."]` re-opens the current project folder. (How `allowRead` and `denyRead` overlap is not detailed in `resources.md`; check the result with `/sandbox`, tab Config.)
- `allowUnsandboxedCommands: false` in the first command turns off the retry outside the sandbox.

**Prove the sandbox block (team advice, not from the docs).** With the sandbox on, ask Claude to run a command that writes a file outside the working directory. Keep the refusal output. Then repeat with `sh -c '...'` or an absolute path. A rule alone would not have stopped the second form; the sandbox should. The exact refusal text is not in the docs, so record what you see. For a fetch of a host that is not in `allowedDomains`, expect a prompt in `default` mode, not a failure (Concept R). To see a refusal in every mode, add `"network": {"strictAllowlist": true}` or run in `dontAsk`.

The page also shows a network-only variant. It sets `"filesystem": {"disabled": true}` and `"network": {"allowedDomains": ["github.com", "*.npmjs.org"]}`. The page notes that `filesystem.disabled: true` weakens the boundary, so treat that as a trade-off example, not a recommendation.

### Part 4 — a managed settings file (added 2026-11, deepening) (learning prototype)

Reference sample from the managed-settings page, unchanged. Save it at the managed path for your operating system (Concept Q). ([managed-settings](https://code.claude.com/docs/en/managed-settings))

```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./secrets/**)"
    ],
    "disableBypassPermissionsMode": "disable"
  },
  "allowManagedPermissionRulesOnly": true
}
```

Not run by the content team — you will run and verify it in the lab.

What it does: the two deny rules apply everywhere. Bypass mode cannot be entered. And because `allowManagedPermissionRulesOnly` is `true`, no user, project, local or `--settings` file can add an allow, ask or deny rule that counts, and `--allowedTools` is ignored. Check `/status`: the `Setting sources` line should show `Enterprise managed settings (file)`. Writing to those folders usually needs admin rights, so use a throwaway VM or container (team advice). Passing the same JSON with `--settings` is possible, but `--settings` is not managed and cannot demonstrate `allowManagedPermissionRulesOnly`.

### Part 5 — a hook that denies, and a decision log (added 2026-11, deepening) (learning prototype)

A hook script that wants to deny prints this JSON. It is the output of the hooks page's `block-rm.sh` example, unchanged. ([hooks](https://code.claude.com/docs/en/hooks))

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Destructive command blocked by hook"
  }
}
```

Not run by the content team — you will run and verify it in the lab.

The script that prints it was not captured verbatim, so this lesson does not show one. Topic 4.4 builds it. Registering it uses the `hooks` shape from Concept P: an object keyed by event, each value an array of `{ "matcher", "hooks" }` groups, with `"matcher": "Bash"` and a handler `{ "type": "command", "command": "~/.claude/hooks/check-bash.sh" }`. Remember: your hook may also just exit with code 2 to block.

To log every decision, start Claude Code like this. This is the monitoring page's quick start, trimmed. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

```bash
export CLAUDE_CODE_ENABLE_TELEMETRY=1
export OTEL_METRICS_EXPORTER=otlp
export OTEL_LOGS_EXPORTER=otlp
export OTEL_EXPORTER_OTLP_PROTOCOL=grpc
export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
claude
```

Not run by the content team — you will run and verify it in the lab.

This needs an OTLP collector listening on port 4317. For a local test without a collector, the page lists `console` as a logs-exporter value; `OTEL_LOGS_EXPORTER=console` is our choice among the listed values. Then look for `claude_code.tool_decision` events: `decision` shows `accept` or `reject`, and `source` shows `config` for decisions made by your rules.

### Part 6 — auto mode with a trusted environment (added 2026-11, deepening) (learning prototype)

Goes in `~/.claude/settings.json`, **not** project settings. Joined from two samples on the auto-mode-config page (we kept the first two `environment` entries and one `soft_deny` entry, and dropped the `allow` and `hard_deny` lists). ([auto-mode-config](https://code.claude.com/docs/en/auto-mode-config))

```json
{
  "autoMode": {
    "environment": [
      "$defaults",
      "Source control: github.example.com/acme-corp and all repos under it"
    ],
    "soft_deny": [
      "$defaults",
      "Never run database migrations outside the migrations CLI, even against dev databases"
    ]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

`"$defaults"` keeps the built-in lists. The prose entries tell the classifier which infrastructure to trust and what to block. Do not treat these entries as a security boundary: the page itself says additive entries can override an organization `soft_deny` (team advice). Real boundaries are `permissions.deny` and the sandbox. Run `claude auto-mode config` to see the effective lists and `claude auto-mode critique` for feedback on your wording.

---

## 6. Real-world use

**Split shared and personal settings**

- The team commits `.claude/settings.json`, with the deny rules everyone must have. ([settings](https://code.claude.com/docs/en/settings))
- Each person keeps personal allows in `.claude/settings.local.json`. Claude Code writes that file when you pick "Yes, and don't ask again". If you create it by hand, add it to `.gitignore` yourself. ([settings](https://code.claude.com/docs/en/settings))
- This split is the authors' advice. The file locations and their purpose come from the docs.

**Organization policy**

- A company puts rules it will not negotiate in managed settings, the highest scope. A managed deny cannot be overridden by `--allowedTools`. ([permissions](https://code.claude.com/docs/en/permissions))
- It can also turn off the riskiest modes there, with `permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode` set to `"disable"`. ([permissions](https://code.claude.com/docs/en/permissions))

**Start narrow, widen on evidence**

Team advice, not from the docs: leave `permissions.defaultMode` at `default`, allow only specific commands, and widen only when the same prompt keeps repeating.

**Unattended runs**

- A run with no person at the keyboard cannot answer a prompt. `dontAsk` suits that case: it denies anything not pre-approved. ([permissions](https://code.claude.com/docs/en/permissions))
- `claude -p` shows no trust dialog. In a workspace that has not been trusted, it does not use the project's allow rules, and it prints a `this workspace has not been trusted` warning to stderr (the error output stream). The deny rules still apply. ([permissions](https://code.claude.com/docs/en/permissions)) Topic 3.5 covers scripted runs.

**Diagnosing configuration**

- `/status` shows which settings files loaded. `claude doctor` lists the entries Claude Code rejected. `/config` opens the same dialog on a different tab. ([settings](https://code.claude.com/docs/en/settings))
- Startup warnings point to broken rules: `matches no tool · check for typos`, `... has a wildcard before the rest of the command`, and `Invalid permission rule "..." was skipped: Malformed Tool(content) rule`. ([errors](https://code.claude.com/docs/en/errors)) Note: the errors page was read only as a table of messages. What triggers the `... has a wildcard before the rest of the command` warning was not read, so do not assume it fires for `Bash(ls*)` or `Bash(git *)`. It may refer to a leading wildcard such as `Bash(* --version)`, but that is not confirmed. Record what you see in the lab.

**Layered defence**

Rules are one layer. Production setups add hooks (topic 4.4) to inspect the full command text, and sandboxing (topic 10.5) for enforcement by the operating system. The permissions docs recommend both for the gaps described in the next section. ([permissions](https://code.claude.com/docs/en/permissions))

**The layered setup (added 2026-11, deepening)**

Team advice, not from the docs: name what each control is for. A learner who can say which layer stops which failure has the topic.

| Layer | What it controls | Stops this failure |
|---|---|---|
| Permission rules | What Claude may try | The agent runs a command or reads a file you named |
| Sandbox | What a running process can touch | A renamed command, a script, or `sh -c` that dodges a text rule |
| PreToolUse hook | Custom logic over the full command | A pattern a rule cannot express |
| Managed settings | Whether people can loosen the rest | A user adds `Bash(*)` or turns on bypass |
| Telemetry | A record of what happened | "Who approved that, and when?" |

**Rolling out to an organization.** Put the non-negotiable denies and `disableBypassPermissionsMode` in managed settings, delivered by the route that fits your fleet (server-managed, MDM, or the file path), split into `managed-settings.d/` files such as `10-telemetry.json` and `20-security.json`. Add `allowManagedPermissionRulesOnly` when no one below should add rules. Add the sandbox block with `failIfUnavailable: true` and `allowUnsandboxedCommands: false`. The page's own organization example is `{"sandbox": {"enabled": true, "failIfUnavailable": true, "allowUnsandboxedCommands": false}}`. Pin the telemetry destination in managed settings. ([managed-settings](https://code.claude.com/docs/en/managed-settings), [sandboxing](https://code.claude.com/docs/en/sandboxing))

**Unattended and CI runs.** Team advice: prefer a narrow `allow` list plus `dontAsk` (or `denyInsteadOfPrompting`) over `bypassPermissions`. Then test that a denied action fails the job rather than hangs. The flags are `claude -p "..." --permission-mode dontAsk` or `--permission-prompts none` (v2.1.259+). Since v2.1.302, `claude -p` with no mode starts in `default`, so anything not approved is denied. A page example: `claude -p "Run the test suite and fix any failures" --permission-mode auto`. ([cli-reference](https://code.claude.com/docs/en/cli-reference), [permission-modes](https://code.claude.com/docs/en/permission-modes)) Topic 13.4 builds this into a pipeline.

**Auditing.** Send `claude_code.tool_decision` events to your log store. Filter `decision = reject` to see what the rules blocked, and group by `source` to see whether people or config made the call. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

**Reviewing a repository's settings.** When you open a repo you did not write, check its `.claude/settings.json` for broad allows (`Bash(*)`), a `hooks` block, `enableAllProjectMcpServers` and `env`. Trust matters: project allow rules wait for the trust dialog, and the docs drop risky `env` variables from project files. ([settings-reference](https://code.claude.com/docs/en/settings-reference), [permissions](https://code.claude.com/docs/en/permissions))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A Bash deny rule is not a security boundary.** `Bash(curl *)` stops `curl https://example.com`. It does not stop `/usr/bin/curl ...` or `sh -c 'curl ...'`. `Bash(git push *)` does not stop `git -C . push origin main`. The rule matches the text of the command, and the same action can be written as different text. ([permissions](https://code.claude.com/docs/en/permissions))
- **File deny rules have gaps.** Read and Edit deny rules apply to the built-in file tools, to redirect targets, and to recognised file commands (`cat`, `head`, `tail`, `sed`, `tee`). They do not apply to a Python or Node script that opens files itself, or to `grep -r pattern .`. ([permissions](https://code.claude.com/docs/en/permissions))
- **The writes-outside key does not limit shell commands.** `blockWritesOutsideWorkingDirectories` covers the file tools only. ([permissions](https://code.claude.com/docs/en/permissions))
- **No exceptions inside a deny.** A narrow allow cannot open a hole in a broad deny. You must write the deny narrowly instead. ([permissions](https://code.claude.com/docs/en/permissions))
- **Version gates.** Some keys need a recent version. Before v2.1.257, `bypassPermissions` took effect from any settings file. Check `claude --version`. ([settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions))

**Alternatives and additions**

| Option | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Permission rules (this lesson) | Simple, readable, shared in the repository. ([permissions](https://code.claude.com/docs/en/permissions)) | Bash rules match command text, so they can be sidestepped. | Established |
| Bare-tool deny, e.g. `Bash` | Removes the tool from Claude's context entirely. ([permissions](https://code.claude.com/docs/en/permissions)) | The agent loses the whole tool, including uses you wanted. | Established |
| PreToolUse hook | Can inspect the full command text and block with exit code 2. ([permissions](https://code.claude.com/docs/en/permissions)) | You write and maintain a script. Taught in topic 4.4. | Not rated in `resources.md` |
| Sandboxing | Enforcement by the operating system, which covers scripts and renamed commands. ([permissions](https://code.claude.com/docs/en/permissions)) | More setup, and several gaps (see below). Taught in topic 10.5. | Established (macOS and Linux core); Emerging (credential masking, TLS inspection) |
| Managed settings | Users cannot loosen policy; can lock rules with `allowManagedPermissionRulesOnly`. ([managed-settings](https://code.claude.com/docs/en/managed-settings)) | Needs admin rights and a delivery route. | Established |
| `auto` mode | Fewer prompts, with a background classifier checking actions. ([permission-modes](https://code.claude.com/docs/en/permission-modes)) | Newer, and you rely on a classifier rather than fixed rules. | Emerging |
| `CLAUDE.md` instructions | Shapes what Claude tries. ([permissions](https://code.claude.com/docs/en/permissions)) | Not enforced. Never a guardrail on its own. | Established |

**Added limits (2026-11, deepening)**

- **Sandbox gaps.** Source: [sandboxing](https://code.claude.com/docs/en/sandboxing).
  - It does not cover the file tools, MCP servers or hooks (Concept R). A `Read` of `~/.ssh` by the file tool is a permission-rule question, not a sandbox one.
  - Tools that ignore proxy variables (plain `ssh`, most database drivers) cannot reach hosts even when the host is allowed.
  - UDP, HTTP/3 over QUIC and ICMP cannot leave.
  - The proxy checks hostnames. It does not inspect TLS unless the experimental `network.tlsTerminate` is on, which `mask` credentials need.
  - `docker` is incompatible.
  - `filesystem.disabled: true` or `allowNestedUserNamespaces: true` weaken the boundary.
  - Plugin monitors, LSP servers, mods, command hooks, local MCP servers and helper commands run with your full access, outside the sandbox. A `denyRead` entry does not stop the Read tool, and `allowedDomains` does not limit WebFetch.
  - A host outside `allowedDomains` prompts in `default`, `acceptEdits` and most `plan` sessions, and one approval opens it. Only `dontAsk`, `strictAllowlist`, `allowManagedDomainsOnly` or `deniedDomains` refuse without asking.
  - Native Windows runs commands unsandboxed; WSL1 is not supported.
  - Environment variables, secrets included, are inherited by default.
  - The retry outside the sandbox is on by default.
- **Auto mode.** The docs say it "reduces permission prompts but does not guarantee safety." It needs a supported model and plan, a boundary stated only in conversation can be lost to context compaction, the fallback thresholds (3 in a row, 20 total) are fixed, and it drops your broad allow rules while it runs. Prefer deny rules and the sandbox for firm boundaries. ([permission-modes](https://code.claude.com/docs/en/permission-modes), [auto-mode-config](https://code.claude.com/docs/en/auto-mode-config))
- **Hooks do not beat rules.** A hook `"allow"` cannot override a deny or ask rule, a critical `rm` or a network-path read. ([permissions](https://code.claude.com/docs/en/permissions))
- **Mods can override deny-first.** Without managed settings, a `managed-mcp.json` file or a Team or Enterprise `/login`, an installed mod can approve a call that a PreToolUse hook blocked, and some calls that a deny rule refuses. It can also skip ask-rule prompts. With any one of the three, the built-in guard loads and denied calls stay denied. A session on an API key or `CLAUDE_CODE_OAUTH_TOKEN` is not using the login. ([permissions](https://code.claude.com/docs/en/permissions))
- **Parameter rules are narrow.** They work only in deny and ask, one parameter per rule, and not on `command`, `file_path`, `path`, `notebook_path` or `url`, because a rule on a content field would be bypassable by a compound command. ([permissions](https://code.claude.com/docs/en/permissions))
- **`--tools` does not touch MCP tools.** Deny them with `--disallowedTools "mcp__*"`. ([cli-reference](https://code.claude.com/docs/en/cli-reference))
- **SDK `allowed_tools` is not a restriction.** With `bypassPermissions` it still approves `Bash`, `Write` and `Edit`. ([agent-sdk/permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- **Managed testing.** You cannot demonstrate managed-only behaviour with `--settings`. A cloud session in an Anthropic-hosted environment gets only server-managed settings. ([managed-settings](https://code.claude.com/docs/en/managed-settings))
- **Still unconfirmed.** The exact wording a user sees for a denied ordinary Bash call; and the last ~12,000 characters of the sandboxing page (other than the strict-mode section) were not read.

**When not to use it**

- **Do not rely on permission rules alone to protect something that must not leak or break.** For that, the docs point to sandboxing. ([permissions](https://code.claude.com/docs/en/permissions))
- **Do not use `bypassPermissions` on your own machine.** The docs say to use it only in containers or VMs. ([permission-modes](https://code.claude.com/docs/en/permission-modes)) Team advice: do not demonstrate it outside a throwaway container.
- **Do not write a long allow list on day one.** Team advice: every allow removes a prompt, and a prompt is a human check. Add allows when a prompt has proven to be routine.

---

## 8. Common mistakes

**1. Comments or trailing commas in the settings file**

- *How to spot it:* a "Settings Error" at the next start, and none of your rules apply.
- *How to fix it:* remove every `//` comment and trailing comma. Settings files are strict JSON. ([settings](https://code.claude.com/docs/en/settings))

**2. Using `Write(path)`, `Glob(path)` or `Grep(path)` rules**

- *How to spot it:* the rule is in the file but never has any effect.
- *How to fix it:* file rules only work on `Read(...)` and `Edit(...)`. Use `Edit(...)` in place of `Write`, and `Read(...)` in place of `Grep` and `Glob`. ([permissions](https://code.claude.com/docs/en/permissions))

**3. Treating `/path` as an absolute path**

- *How to spot it:* a rule like `Read(/etc/passwd)` does not block the file you meant.
- *How to fix it:* a single leading `/` is relative to the settings source. Use `//path` for an absolute path from the filesystem root. ([permissions](https://code.claude.com/docs/en/permissions))

**4. Wildcard in the wrong place**

- *How to spot it:* `Bash(ls*)` also matches `lsof`. `Bash(git *)` allows every git command, including push.
- *How to fix it:* put a space before `*`, and put `*` after the subcommand: `Bash(git log *)`. ([permissions](https://code.claude.com/docs/en/permissions), [errors](https://code.claude.com/docs/en/errors))

**5. Trying to allow an exception inside a broad deny**

- *How to spot it:* `Bash(aws s3 ls)` is in `allow`, `Bash(aws *)` is in `deny`, and the command is still blocked.
- *How to fix it:* deny is checked first and specificity does not matter. Narrow the deny rule so it no longer covers the command you want. ([permissions](https://code.claude.com/docs/en/permissions))

**6. Believing a Bash deny is a security boundary**

- *How to spot it:* `Bash(git push *)` is denied, but `git -C . push origin main` gets through. Team advice: test these bypass forms yourself (`/usr/bin/curl`, `sh -c`, `git -C . push`) with a harmless target.
- *How to fix it:* use sandboxing for OS-level enforcement, or a PreToolUse hook to inspect the full command text. ([permissions](https://code.claude.com/docs/en/permissions))

**7. Putting the guardrail in `CLAUDE.md` or the prompt**

- *How to spot it:* the only thing stopping an action is a sentence such as "never push".
- *How to fix it:* write a deny rule. Rules are enforced by Claude Code. Instructions only shape what Claude tries. ([permissions](https://code.claude.com/docs/en/permissions))

**8. Setting `defaultMode` to `auto` or `bypassPermissions` in project settings**

- *How to spot it:* the session does not start in that mode.
- *How to fix it:* those two values do not take effect from project or local settings. Set them in user or managed settings, or pass `--permission-mode`. ([settings](https://code.claude.com/docs/en/settings))

**9. Expecting project allow rules to work before trust, or in `claude -p`**

- *How to spot it:* allow-listed commands still prompt or are denied, and stderr shows `this workspace has not been trusted`.
- *How to fix it:* accept the workspace trust dialog in an interactive session. Project allow rules apply only after that. ([permissions](https://code.claude.com/docs/en/permissions))

**10. Using a `.claudeignore` file to hide files**

- *How to spot it:* the agent still reads the files.
- *How to fix it:* `.claudeignore` has no effect. Use `Read(...)` deny rules. ([permissions](https://code.claude.com/docs/en/permissions))

**11. Allowing writes to a protected path with an allow rule**

- *How to spot it:* an edit under `.claude` or `.git` still prompts, or is denied in `dontAsk`, despite a matching allow rule.
- *How to fix it:* this is by design. Allow rules do not pre-approve protected-path writes. Approve the prompt by hand. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

**12. A typo in a tool name, or parentheses on an MCP allow rule**

- *How to spot it:* a startup warning `matches no tool · check for typos`, or `claude doctor` lists the entry as rejected. For MCP tools (tools from external servers, topic 5.2), an allow rule with parentheses on an `mcp__` name matches nothing.
- *How to fix it:* correct the name. For MCP, use the forms `mcp__<server>__*` or `mcp__<server>__<tool>`. ([errors](https://code.claude.com/docs/en/errors), [settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions))

**13. Testing the block without checking the file loaded**

- *How to spot it:* the action is not blocked, and `/status` does not list your settings file under `Setting sources`.
- *How to fix it:* check the file name and folder (`.claude/settings.json`), fix any JSON error, then test again. ([settings](https://code.claude.com/docs/en/settings))

### More common mistakes (added 2026-11, deepening)

**14. Expecting the sandbox to cover the `Read` and `Edit` tools**

- *How to spot it:* the sandbox is on, but the agent still reads `~/.ssh/id_rsa` through the file tool.
- *How to fix it:* the sandbox covers Bash, PowerShell and Monitor and their child processes only. Add a `Read(...)` deny rule for the file tools. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**15. Assuming the sandbox hides credential files by default**

- *How to spot it:* a sandboxed command can still read `~/.ssh` and `~/.aws/credentials`, and inherits secret environment variables.
- *How to fix it:* add `sandbox.filesystem.denyRead`, and `sandbox.credentials.files` or `envVars` entries. Test with a dummy file. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**16. A sandbox that quietly is not running**

- *How to spot it:* on Linux, `bubblewrap` or `socat` is missing, or you are on native Windows. By default Claude Code then runs commands without sandboxing; with `sandbox.failIfUnavailable` set it exits at startup instead. (The `/sandbox` Dependencies tab appears when the optional seccomp filter is missing, and is the only tab when the sandbox cannot start. Do not rely on it as the alarm for a missing package.)
- *How to fix it:* install the packages and restart (the dependency check runs at startup), and set `sandbox.failIfUnavailable: true` so Claude Code exits instead of running unsandboxed. ([sandboxing](https://code.claude.com/docs/en/sandboxing))

**17. Leaving the unsandboxed retry on**

- *How to spot it:* a blocked command is retried outside the sandbox and an allow rule or `bypassPermissions` approves it silently.
- *How to fix it:* set `sandbox.allowUnsandboxedCommands` to `false`. The `/sandbox` Overrides tab shows this setting as "Strict sandbox mode". ([permission-modes](https://code.claude.com/docs/en/permission-modes), [sandboxing](https://code.claude.com/docs/en/sandboxing))

**18. Putting the `autoMode` block in project settings**

- *How to spot it:* your trusted-environment entries have no effect.
- *How to fix it:* it is read only from `~/.claude/settings.json`, managed settings and `--settings` or the SDK. Check with `claude auto-mode config`. ([auto-mode-config](https://code.claude.com/docs/en/auto-mode-config))

**19. Wondering why `Bash(*)` stopped working after switching to `auto`**

- *How to spot it:* commands that were pre-approved now go to the classifier.
- *How to fix it:* this is by design. Broad code-execution allows are dropped in auto mode and return when you leave it. Keep narrow rules such as `Bash(npm test)`. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

**20. A parameter rule on the command text**

- *How to spot it:* `Bash(command:rm *)` does nothing; a startup warning appears.
- *How to fix it:* `command`, `file_path`, `path`, `notebook_path` and `url` cannot be matched with `param:value`, because such a rule "would be bypassable by a compound command". Use `Bash(rm *)` and read the limits in Concept F. ([permissions](https://code.claude.com/docs/en/permissions))

**21. Using `--tools` to remove MCP tools, or `--allowedTools` to restrict**

- *How to spot it:* MCP tools still appear after `--tools "Read"`; `--allowedTools` did not stop other tools.
- *How to fix it:* `--tools` covers built-in tools only; use `--disallowedTools "mcp__*"`. `--allowedTools` only adds allow rules. ([cli-reference](https://code.claude.com/docs/en/cli-reference))

**22. Believing a hook `"allow"` overrides a deny**

- *How to spot it:* a hook returns allow, yet the call is still blocked or prompted.
- *How to fix it:* deny and ask rules are evaluated whatever the hook returns. To block, exit 2 or return `deny`. ([permissions](https://code.claude.com/docs/en/permissions), [hooks](https://code.claude.com/docs/en/hooks))

**23. SDK project rules that do not apply**

- *How to spot it:* an SDK agent ignores `.claude/settings.json`.
- *How to fix it:* you set `setting_sources` or `settingSources` without `"project"`. Add it. ([agent-sdk/permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**24. Telemetry on, but no permission events**

- *How to spot it:* metrics arrive, but no `claude_code.tool_decision` events.
- *How to fix it:* decisions are log events, so set `OTEL_LOGS_EXPORTER` (not only `OTEL_METRICS_EXPORTER`). ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

**25. Expecting a user's `allow` rule to work under managed lock**

- *How to spot it:* a personal allow rule is ignored; the always-allow choice is missing from prompts.
- *How to fix it:* `allowManagedPermissionRulesOnly` is on. Ask the policy owner to add the rule to managed settings. ([managed-settings](https://code.claude.com/docs/en/managed-settings))

**26. Expecting `bypassPermissions` to run a destructive `rm`**

- *How to spot it:* `rm -rf` of the working directory still asks, or is denied with `Dangerous rm operation not ruled out`.
- *How to fix it:* this is by design (Concept O). Remove a narrower path, or run it yourself. Do not set the `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS` switch outside a throwaway container. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A project has `Bash(git *)` in `allow` in `.claude/settings.json`, and you have `Bash(git push *)` in `deny` in `~/.claude/settings.json`. Claude tries `git push origin main`. What happens, and why? Name the two rules that explain it: how list keys combine across files, and the order the three lists are checked in.
2. Your teammate says: "We denied `Bash(curl *)` and `Read(./.env)`, so the agent cannot send our secrets anywhere." Give two concrete ways this is wrong, and name what you would add to close each gap.
3. Explain the difference between a permission rule and a permission mode. Then describe, step by step, how you would prove to a reviewer that reading `.env` is blocked in your project, including the mode you would start in, what you would check first, and what evidence you would keep.

### More prompts (added 2026-11, deepening)

4. Draw the layers around one Bash call: hook, rules, mode or classifier, sandbox, telemetry. For each, say what it can stop that the others cannot. Then say why a sandbox does not protect a `Read` tool call.
5. Your organization wants nobody to add allow rules and nobody to enter bypass mode, and wants all decisions logged. Name the keys, the file or route you would use, and what you would check in `/status` to prove it applied.
6. You switch a session to `auto` and your `Bash(*)` allow stops working. Explain why. Then say which action `bypassPermissions` would still refuse to run on its own, and why.
7. A teammate adds `CLAUDE_CODE_ENABLE_TELEMETRY` and `CLAUDE_CONFIG_DIR` to the `env` block of the shared project settings. Will they take effect? Say why a repository is not allowed to set them.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Configure permissions — https://code.claude.com/docs/en/permissions
- Settings files and precedence — https://code.claude.com/docs/en/settings
- Permission modes — https://code.claude.com/docs/en/permission-modes (the whole page was read, in two overlapping windows)
- Errors reference — https://code.claude.com/docs/en/errors (the authors read the first 100,000 of 650,785 characters; table of messages only)
- Quickstart — https://code.claude.com/docs/en/quickstart

Added 2026-11 (deepening):

- Sandboxing — https://code.claude.com/docs/en/sandboxing (first 100,000 of 111,990 characters read)
- Configure auto mode — https://code.claude.com/docs/en/auto-mode-config
- Deploy managed settings — https://code.claude.com/docs/en/managed-settings (first ~260 lines read)
- Settings reference — https://code.claude.com/docs/en/settings-reference (read by windows and summarized; the last window only skimmed)
- Environment variables — https://code.claude.com/docs/en/env-vars (opened; first 100,000 characters summarized, then a table of `CLAUDE_CODE_*` variables; tail not read)
- CLI reference — https://code.claude.com/docs/en/cli-reference
- Agent SDK permissions — https://code.claude.com/docs/en/agent-sdk/permissions
- Monitoring usage (OpenTelemetry) — https://code.claude.com/docs/en/monitoring-usage (first 100,000 of 183,752 characters read)
- Hooks reference — https://code.claude.com/docs/en/hooks (first 200,000 of 301,722 characters read)
- Example settings files — https://code.claude.com/docs/en/settings-example (linked from the settings page; not opened)

**Not verified by the authors — check in the lab before relying on it**

- The example files and commands were adapted from the docs and have not been run.
- The exact text shown when a Bash call is denied is still not found in the docs. Only a Cowork-tool variant, `Permission to use mcp__workspace__bash has been denied.`, is sourced. Record what you see.
- The `/permissions` dialog is confirmed in text (it lists all rules and the file each comes from; it has an Auto mode tab and a Recently blocked tab). Its exact screen layout in a live session was not seen.
- The sandboxing page's last ~12,000 characters were not read in full, except the strict-mode section, which was read and confirms that `sandbox.allowUnsandboxedCommands: false` is shown as "Strict sandbox mode".
- The full settings-reference entry for `cleanupPeriodDays` was not found. `enabledMcpjsonServers`, `disabledMcpjsonServers`, `allowedMcpServers` and `deniedMcpServers` are known only from one-line index descriptions.
- The definitions of the telemetry `source` values other than `"config"` were not read. The `PermissionDenied` hook section was not read.
- The `WebSearch` rule has no documented specifier form; only the general bare-name rule is stated.
- The env-vars page (https://code.claude.com/docs/en/env-vars) was opened, but its tail was not read, and the linked list of ignored `env` variables (settings-reference, "variables Claude Code ignores in env") was not opened. The page names no variable paired with `permissions.allow`, `permissions.deny` or `permissions.defaultMode`; that is a statement about the part read.
- The latest version on the npm registry when `resources.md` was written was 2.1.332 (https://registry.npmjs.org/@anthropic-ai/claude-code/latest).
