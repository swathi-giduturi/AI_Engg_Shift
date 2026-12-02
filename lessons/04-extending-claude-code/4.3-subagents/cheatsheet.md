# 4.3 Subagents — Cheat Sheet

**What it is:** a subagent is a specialized assistant, defined as a Markdown file, that the main conversation hands a task to. It runs in its own context window with its own system prompt, tool access and permissions, and only its final message comes back.

**Maturity:** core feature (files in `.claude/agents/`, `tools` allowlist, separate context) is **Established**. Forks (`/subtask`), nested subagents, background-by-default and `/agents` are **Emerging**. (Labels are the content team's reading, not the docs'.) Written against Claude Code 2.1.332 (checked 2026-11-25).

## 1. Key terms

| Term | Meaning |
|---|---|
| Subagent | Specialized assistant with its own context window, system prompt, tools, permissions |
| Parent / main conversation | The session you type into |
| Delegate | Parent hands a task to a subagent |
| Delegation prompt | The task message the parent writes; the only content passed down |
| Agent tool | Built-in tool the parent calls to start a subagent |
| Frontmatter | `key: value` block between two `---` lines; the body below is the system prompt |
| `tools` | Allowlist: only these tools are available |
| `disallowedTools` | Denylist: these tools are removed; applied before `tools` |
| Fork | Subagent that inherits the whole conversation (Emerging) |
| Foreground / background | Foreground blocks the main chat; background runs alongside it |
| Transcript | Saved record of a subagent's full work |

## 2. How it works

1. Claude Code loads definitions from five locations; higher priority wins on a `name` clash.
2. A task matches a `description`, or you name the subagent.
3. Parent calls the Agent tool; the prompt string is the delegation prompt.
4. A new instance starts with a fresh context.
5. Model chosen: per-invocation `model` param, then file `model` field, then `CLAUDE_CODE_SUBAGENT_MODEL`, then main model.
6. Tool set fixed: `disallowedTools`, then `tools`; always-removed tools taken out.
7. Subagent works; permission prompts reach you (named, if background).
8. Only the final message returns; intermediate tool calls stay inside.
9. Parent answers you, and may summarize.
10. Transcript saved; deleted after `cleanupPeriodDays` (default 30).

**Starts with:** own system prompt (not Claude Code's) + env details, delegation prompt, CLAUDE.md (not for `omitClaudeMd: true`, nor the built-in Explore, Plan, web-fetch), git status snapshot (git repos only; Explore and Plan skip it), full content of `skills` listed.
**Does NOT see:** conversation history, skills already invoked, files already read, output style, auto memory.

## 3. Syntax and commands

Reviewer file, `.claude/agents/code-reviewer.md` (learning prototype, not run by the content team):

```markdown
---
name: code-reviewer
description: Expert code review specialist. ... Do not use to fix or change code.
tools: Read, Grep, Glob
model: inherit
---

You are a senior code reviewer ...
```

Locations (highest first): managed settings; `--agents` flag; `.claude/agents/`; `~/.claude/agents/`; plugin `agents/`.

Invoke:

```text
Use the code-reviewer subagent to review src/auth.py
@"code-reviewer (agent)"      or      @agent-<name>
claude --agent code-reviewer  (or "agent": "code-reviewer" in .claude/settings.json)
/subtask <task>               (fork)
```

Other optional fields: `permissionMode`, `skills`, `mcpServers`, `hooks`, `memory` (`user`/`project`/`local`), `background`, `omitClaudeMd`, `isolation: worktree`.

Block use, in `permissions.deny`: `"Agent(Explore)"`, `"Agent(fork)"`.

Debug a misspelt field and read the full record:

```text
claude --debug     # search ~/.claude/debug/<session-id>.txt for: does not recognize or apply
~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl
```

## 4. Decision rules

- Use a **subagent** when you want verbose output out of the main context, a hard tool limit, a reusable config or a cheaper model; not when the task depends on a lot already said, you need to steer each step, or the task is small.
- Use a **fork** when the helper needs the full history and only the result should return; not when you need separate instructions or tool limits (it has the parent's prompt and tools).
- Use a **built-in** (Explore, Plan, general-purpose) for plain exploration or planning; not when you need to control its prompt.
- Use a **skill** to add instructions to the main conversation; use a subagent file when you need a hard `tools` allowlist and a named worker.
- Use a **hook** scoped to the subagent when you need finer control than `tools` (e.g. block write commands for `Bash`); a prompt sentence alone enforces nothing.
- Say "use proactively" in `description` to encourage delegation; also say when not to use it, so subagents do not compete.

## 5. Common mistakes

- "Read-only" subagent with `Bash` → remove `Bash`, or add a hook that blocks writes.
- No `tools` line → add an allowlist; omitted means every tool.
- Expecting it to know the conversation → put paths, errors, decisions in the delegation prompt; standing rules in CLAUDE.md.
- Misspelt field (`tool:`) → ignored silently; check spelling, use `claude --debug`.
- Duplicate `name` → make names unique; filename does not set identity.
- New subagent not found → restart Claude Code (a brand-new `agents` directory needs it).
- Vague or overlapping description → say when to use and when not to; name it explicitly while testing.
- Long description → keep short; detail goes in the system prompt.
- Trusting only the parent's reply → open the transcript `.jsonl`.
- No turn or spend cap → set `maxTurns`; in the SDK set `max_budget_usd`.
- Odd built-in tools in a background subagent → stick to the reduced set (Read, Grep, Glob, Bash, Edit, Write ...).

## 6. Numbers and limits

| Fact | Value | Source |
|---|---|---|
| `name` length | up to 256 chars, no `:` | sub-agents docs |
| Transcript retention | `cleanupPeriodDays`, default 30 | sub-agents docs |
| Nesting depth | up to 3 layers below main; `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` stops nesting | sub-agents / SDK docs |
| Concurrent subagents | 20 default (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`); then `Concurrent subagent limit reached` | sub-agents / SDK docs |
| Description budget | combined > 15,000 tokens gives a startup warning; all still load | sub-agents docs |
| Spend cap (SDK) | `max_budget_usd`; at cap: `Budget limit reached` | SDK docs |
| Forks on by default | from v2.1.302 | sub-agents / SDK docs |
| Unrecognized-field log | needs Claude Code v2.1.296+ | sub-agents docs |
| Removed from every subagent | e.g. `AskUserQuestion`, `EnterPlanMode`, `Workflow` | sub-agents docs |

## 7. Interview one-liners

- **What is a subagent and why use one?** A Markdown-defined assistant with its own context, prompt, tools and permissions; use it to keep verbose output out, enforce tool limits, reuse config, or route to a cheaper model. Cost: extra API requests, less visibility.
- **What does it know at start?** Its own prompt, the delegation prompt, CLAUDE.md, git status, listed skills; not history, read files, or invoked skills. So put facts in the delegation prompt or CLAUDE.md.
- **How do you apply least privilege?** Write an explicit `tools` allowlist every time; omit `Bash` for read-only; add a scoped hook or deny rule to narrow further. A prompt sentence is not a control.
- **A subagent is never used or gives a wrong result?** Check it was found (restart, valid frontmatter, duplicate `name`), chosen (`description`), then what it was sent and did (delegation prompt, transcript, `maxTurns`).
- **When not to use one?** When the task needs lots of prior context, step-by-step steering, is small, or would overlap other subagents; use a fork, the main chat, or a built-in.

## 8. Limits, alternatives and trade-offs

**Limits**
- Starts with no history; a thin delegation prompt gives a poor result.
- You see less: only the final message returns (the parent may summarize); detail is in the transcript file.
- Cannot ask you questions: `AskUserQuestion` is removed from every subagent.
- Costs extra: every run is more API requests.
- Delegation depends on your `description`; do not rely on it happening every time (content team's advice).
- Descriptions have a budget: combined over 15,000 tokens gives a startup warning; all still load.

| Alternative | Trade-off |
|---|---|
| Main conversation | Verbose output stays in the main context |
| Fork (`/subtask`, Emerging) | Same prompt and tools as parent; no separate instructions or tool limits |
| Built-in (Explore, Plan, general-purpose) | You do not control its prompt |
| Skill (4.1) | Adds instructions to the main conversation; `allowed-tools` only pre-approves; use a subagent file for a hard `tools` allowlist |

## 8b. Added 2026-11, deepening

**Maturity:** `isolation: worktree`, `memory`, scoped hooks, resume = Emerging (our label). Agent teams = Experimental (docs: "experimental and disabled by default").

**`permissionMode` vs the parent's mode**

If the subagent's `permissionMode` is unset, it inherits the parent's mode. Otherwise, by parent's mode:

| Parent | Subagent runs in |
|---|---|
| `bypassPermissions`, `acceptEdits`, auto | parent's mode (your setting ignored) |
| `plan` | plan (set `dontAsk`: plan-mode asks are denied) |
| `default` / `dontAsk` | your setting; except `bypassPermissions` (v2.1.267+) or unavailable `auto` keep parent's |

Docs state: built-in subagents "inherit the parent conversation's permission rules"; a `Bash(git push *)` deny in `permissions.deny` "applies to the main conversation and to subagents"; "Managed-settings restrictions apply to every subagent regardless of how it is defined." Not verified: a `Read(...)` deny inside a custom subagent (test it).

**Fields**

| Field | Key fact |
|---|---|
| `memory` | `user` = `~/.claude/agent-memory/<name>/`; `project` = `.claude/agent-memory/<name>/`; `local` = `.claude/agent-memory-local/<name>/`. Adds first 200 lines or 25KB of `MEMORY.md`; auto-enables Read, Write, Edit; no effect if auto memory is off |
| `skills` | Preloads full content (first 32 names); does not restrict. Block with no `Skill` in `tools` |
| `mcpServers` | Inline = scoped to this subagent, keeps tool descriptions out of main context; string = shares parent connection |
| `hooks` | Only while active: `PreToolUse`, `PostToolUse`, `Stop` (becomes `SubagentStop`). Project-level needs workspace trust |
| `isolation: worktree` | Branches from default branch (`worktree.baseRef: "fresh"`) or `"head"`; kept if changes, else removed; no auto merge-back; write checks do not cover `cp`/redirects |
| `autoCompactWindow` | Integer >= 100000 (not `200k`); v2.1.296+ |

**Hooks in `settings.json`:** `SubagentStart` (cannot block; `additionalContext` injects) and `SubagentStop` (`decision: "block"` + `reason` keeps it running). Matcher = frontmatter `name`; anchor plugin names with `^...$`.

**Resume:** ask Claude; it uses `SendMessage` with the agent ID. Keeps full history. Explore and Plan may give no ID; use `general-purpose` or custom.

**Failures:** foreground API cut-off with text returns partial output; with none: `Agent terminated early due to an API error`. `maxTurns` returns partial output. Reports are scanned (marker `[harness: subagent output matched instruction-shaped pattern(s):`), never trusted: permissions still apply.

**Delegation prompt (our template, not docs):** goal, exact paths, known decisions, constraints, output contract. Put the standing output shape in the subagent body.

**Fan-out:** disjoint scopes, read-only tools, then ask for agreements, conflicts, gaps. Writers: `isolation: worktree`, merge with git. Chain: parent passes context between subagents.

**Fork vs subagent:** fork shares system prompt, tools, model, history and prompt cache (cheaper for same-context work); runs in background panel (Up/Down, Enter, `x`, Esc).

**Teams vs subagents:** teams (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`) = separate sessions that message each other; higher cost (about 7x tokens in plan mode); naming a subagent can spawn a teammate while on; set `0` to stop. Start with 3 to 5.

**Cost:** subagent requests draw on your usage; `model: haiku` or `CLAUDE_CODE_SUBAGENT_MODEL`; `/usage` shows subagent share. No official subagent-vs-inline number: measure it.

**`/agents`:** v2.1.197 and earlier = wizard (Running, Library); later = prints a reminder to edit `.claude/agents/`.

**Sources added:** worktrees.md, agent-teams.md, hooks.md, costs.md (all under https://code.claude.com/docs/en/).

## 9. Links

- Create custom subagents (Essential): https://code.claude.com/docs/en/sub-agents
- Subagents in the SDK (Essential: inheritance table, limits): https://code.claude.com/docs/en/agent-sdk/subagents
- Claude Code changelog (Optional, version check): https://code.claude.com/docs/en/changelog
