# 4.3 Quiz — subagents

10 questions, from easy to hard, plus 7 added questions (11 to 17) further down. Write your answers down before you look at the answer section at the end. Nothing needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** A subagent is defined as a Markdown file. Name the two required frontmatter fields and say what each is for. What is the text below the frontmatter?

**2. (easy)** Where does a subagent file go so that it applies to the current project only? Where does it go so that it applies to all your projects? If both places hold a subagent with the same `name`, which one is used?

**3. (easy)** A subagent file has no `tools` line. Which tools does the subagent have? Then say what `tools` and `disallowedTools` each do, and which is applied first.

**4. (easy)** True or false: "A subagent can read back through my conversation to find out which file I meant." Explain, and name the two places a fact can be put so that a subagent does have it.

**5. (medium)** The main conversation runs on an Opus model. `debugger.md` has no `model` field. Your shell has `CLAUDE_CODE_SUBAGENT_MODEL` set to a Haiku model. Which model does the debugger use? You then add `model: sonnet` to the file. Which model now? Give the full order.

**6. (medium)** A reviewer subagent reads thirty files and produces a long report. What exactly arrives in the main conversation? Why might the text you read differ from what the subagent wrote? Where is the full record, and for how long by default?

**7. (medium)** What does this subagent do when asked to delete a file, and what error does Claude Code show for the frontmatter?

```markdown
---
name: auditor
description: Read-only auditor. Use to audit config files. Do not use to change files.
tool: Read, Grep, Glob
---

You audit config files and report problems.
```

**8. (medium)** A colleague's subagent has `tools: Read, Grep, Glob, Bash` and a description that begins "Read-only". Is it read-only? Give the reason, and two ways to make the claim true.

**9. (hard)** You have spent 40 minutes in a session agreeing a migration plan. You now want a helper to carry out one part and report back, without filling your context window with its work. Compare a custom subagent with a fork for this job: what each one starts with, what comes back, and one thing you give up with the fork. Which do you choose?

**10. (hard)** You ask your `code-reviewer` subagent (`tools: Read, Grep, Glob`) to add a comment to a file. A minute later the comment is in the file. Give three different explanations, and say how you would find out which one is true.

### Added questions (added 2026-11, deepening)

Questions 11 to 17 cover the added lesson sections. Pass mark for these: 5 out of 7.

**11. (medium)** Your main session runs in `acceptEdits`. A subagent file says `permissionMode: dontAsk`. In which mode does the subagent run? Then give the parent mode in which the `dontAsk` setting would take effect, and say what happens under a parent in `plan` mode.

**12. (medium)** `reviewer.md` has `tools: Read, Grep, Glob` and `memory: project`. Can this subagent write files? Where do they go? Name the other two memory scopes and their folders. What happens if auto memory is switched off?

**13. (medium)** A subagent has `skills: [api-conventions]`. A colleague says "so it cannot use any other skill". Is that right? What does the field do, and how do you actually stop a subagent using skills?

**14. (hard)** A subagent with `isolation: worktree` reports it finished a refactor. Your working folder shows no change. Explain why, where the work is, how you bring it in, and what happens to the worktree if the subagent changed nothing. Name one limit of the isolation that the docs state.

**15. (hard)** You used the built-in `Explore` subagent and now want to continue its work with a follow-up. Claude says it has no way to resume it. Explain. Then say how resume works for a custom subagent, what the resumed instance keeps, and how `maxTurns` relates to it.

**16. (hard)** A `SubagentStart` hook in `settings.json` exits with code 2 and prints a message to stderr. Does the subagent start? Does Claude see the message? You want to inject context into the subagent at start, and separately into the parent session after a subagent finishes. Name the mechanism for each.

**17. (hard)** A subagent's final report arrives with a first line starting `[harness: subagent output matched instruction-shaped pattern(s):`. Explain exactly what Claude Code did and did not do, and why this does not make the report safe to act on. Then compare, in one sentence each, a subagent, an agent team and separate sessions for a job that needs three reviewers who only report back.

---
---

## Answers

**1.** `name` and `description`. `name` is the unique identifier (up to 256 characters, no `:`). `description` says when Claude should delegate to this subagent. The Markdown text below the frontmatter is the subagent's system prompt. — Lesson 3.2.

**2.** `.claude/agents/` inside the project for the current project. `~/.claude/agents/` for all your projects. The project one is used, because it is higher in the priority list (managed settings, then the `--agents` flag, then `.claude/agents/`, then `~/.claude/agents/`, then a plugin's `agents/` directory). Identity comes from the `name` field, not the file name. — Lesson 3.3.

**3.** It inherits every tool available to subagents. So a missing line is the widest setting, not a safe default. `tools` is an allowlist: only the tools named are available. `disallowedTools` is a denylist: the tools named are removed. `disallowedTools` is applied first. A few tools, such as `AskUserQuestion`, are removed from every subagent even if listed. — Lesson 3.4.

**4.** False. A non-fork subagent starts with a fresh context and does not see your conversation history, the files Claude already read, or the skills already invoked. The only content passed from parent to subagent is the delegation prompt. A fact reaches the subagent if it is in the delegation prompt, or in CLAUDE.md. — Lesson 3.5.

**5.** First: the Haiku model, from the environment variable. After adding `model: sonnet`: Sonnet, because the file's `model` field comes before the variable. The order, first match wins: a per-invocation `model` parameter; the `model` field in the file; `CLAUDE_CODE_SUBAGENT_MODEL`; the main conversation's model. — Lesson section 4, step 5.

**6.** Only the subagent's final message. The thirty file reads and their results stay inside the subagent. The parent "may summarize it in its own response", so you may be reading the parent's summary and not the subagent's exact words. The full record is the transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl`, deleted after `cleanupPeriodDays`, which is 30 by default. — Lesson 3.6 and section 4, step 10.

**7.** It shows no error to you. `tool` is not a field, and unrecognized frontmatter fields are ignored. (Only the `claude --debug` log reports them: search it for `does not recognize or apply`, Claude Code v2.1.296 or later.) The file therefore has no `tools` field, so the subagent inherits every tool available to subagents, including Bash, Edit and Write. Asked to delete a file, it has the tools to try, and only a permission prompt or a permission rule stands in the way. The fix is `tools:`. — Lesson 3.2, 3.4 and common mistakes 2 and 4.

**8.** No. `tools` is all-or-nothing per tool, and allowing `Bash` allows every command, including ones that write or delete. The docs say of their `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) that it "has no Edit, Write, or MCP tools but can still change files through Bash". The description is text for the delegation decision and enforces nothing. Two fixes: remove `Bash` from `tools`; or keep it and add a hook scoped to the subagent that blocks write commands (topic 4.4), with the system prompt telling it to refuse writes as well. — Lesson 3.4, section 6 and common mistake 1.

**9.** A custom (non-fork) subagent starts with its own system prompt, the delegation prompt, CLAUDE.md and, in a git repository, a git status snapshot. It has none of the 40 minutes, so you would have to repeat the whole plan in the delegation prompt. A fork (`/subtask`) inherits the entire conversation: the same system prompt, tools, model and history. With both, only the final result comes back, so both keep the work out of your context window. What you give up with the fork: separate instructions and a separate tool limit, because it has the parent's system prompt and tools. Also, forks are Emerging and change often. For this job the fork fits better, because the task depends on a lot of what was already said. If the part needed a hard tool limit, you would choose the custom subagent and pay for it with a long, careful delegation prompt. — Lesson 3.10 and section 7.

**10.** Three explanations:

- The parent made the edit. The reviewer returned without editing, and the main conversation, which has its own tools, did it afterwards.
- The reviewer's limit is not in force. The `tools` line is misspelt or missing, or `Bash` was added, so the reviewer had a tool that can write.
- A different definition ran. Another file with `name: code-reviewer` exists in a subfolder, in `~/.claude/agents/` or in a higher-priority location, with wider tools.

How to find out: open the subagent's transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl` and see whether an edit or a shell command appears among its tool calls. If not, the parent did it. If it does, read the frontmatter for spelling and for `Bash`, then search every agents location for a second file with the same `name`. Permission prompts are a second clue: a background subagent's prompt names the subagent. — Lesson section 5 (prompt 2) and common mistakes 2, 4, 5 and 9.

### Answers to the added questions (added 2026-11, deepening)

**11.** `acceptEdits`. When the parent runs in `bypassPermissions`, `acceptEdits` or auto mode, the subagent runs in the parent's mode and the `permissionMode` you set is ignored. `dontAsk` takes effect when the parent is in `default` or `dontAsk`. Under a parent in `plan`, the subagent stays in plan mode whatever you set. If you set `dontAsk`, the subagent does not prompt: an action that plan mode would ask about is denied. Exceptions to remember: a subagent that sets `bypassPermissions` keeps the parent's mode under a `default` or `dontAsk` parent (needs v2.1.267+), and so does one that sets `auto` when auto mode is not available to it. — Lesson 3.11, common mistake 12.

**12.** Yes. When memory is on, Read, Write and Edit are enabled automatically, so the `tools` allowlist does not stop writes. With `project` scope the files go to `.claude/agent-memory/<name-of-agent>/`. The other scopes: `user` is `~/.claude/agent-memory/<name-of-agent>/` and `local` is `.claude/agent-memory-local/<name-of-agent>/`. The system prompt also includes the first 200 lines or 25KB of `MEMORY.md`, whichever comes first. If auto memory is off (the `autoMemoryEnabled` setting or `CLAUDE_CODE_DISABLE_AUTO_MEMORY`), the `memory` field has no effect, and the subagent launches without the memory instructions or tool access. — Lesson 3.13, common mistake 13.

**13.** Not right. `skills` controls what is preloaded, not what is accessible. The full content of each listed skill (up to the first 32 distinct names) is injected at start. Without the field, a subagent can still find and invoke project, user and plugin skills with the Skill tool. To stop skill use, leave `Skill` out of `tools` or add it to `disallowedTools`. A skill with `disable-model-invocation: true` cannot be preloaded, and a missing or disabled skill is skipped with a warning in the debug log. — Lesson 3.12, common mistake 14.

**14.** The subagent worked in its own git worktree, a separate checked-out copy on its own branch, so your folder was never touched. The work is on the worktree's branch and in its folder. Nothing merges it back: the docs describe no automatic merge, so you integrate it with ordinary git. Claude Code keeps the worktree if git shows changed files, untracked files or new commits, and can remove it right away if there is nothing. A limit: Edit, Write and NotebookEdit into the main checkout are blocked, but the isolation checks do not track which files a shell command writes (for example `cp`, a shell redirect), so such a command into the main checkout is not refused by them. PowerShell gets only the working-directory check. Also by default (`worktree.baseRef` is `"fresh"`) it branches from the repository's default branch, so unpushed work is missing unless you set `"head"`. — Lesson 3.14, common mistake 15.

**15.** The docs say the built-in Explore and Plan can finish without giving Claude an agent ID to resume them with. Use `general-purpose` or a custom subagent for work you will continue. For a custom subagent, each invocation creates a new instance, and Claude receives an agent ID when it completes. You ask Claude to resume it, and Claude uses `SendMessage` with the ID or name as `to`. This does not need agent teams. The resumed instance keeps its full conversation history: tool calls, results and reasoning. At `maxTurns` the output is marked partial (v2.1.246+), and Claude can resume it. — Lesson 3.15, common mistake 16.

**16.** The subagent starts anyway. `SubagentStart` hooks cannot block creation, and exit code 2 only shows stderr as a hook error notice: Claude does not see it. To inject context into the subagent at start, return `hookSpecificOutput` with `hookEventName: "SubagentStart"` and `additionalContext`. To inject context into the parent session, use a `PostToolUse` hook on the `Agent` tool. (A `SubagentStop` hook is the one that can keep a subagent running: `decision: "block"` with a `reason`, or exit code 2.) — Lesson 4 (hook table) and 5d.

**17.** Claude Code scans each final report before Claude reads it. It never removes or rewords text. It may insert a backslash into text that imitates Claude Code output (a `<system-reminder>` tag, or lines starting `Human:` or `Assistant:`), and it may prepend that marker line. It does not judge whether the text is malicious and does not change what an instruction can do. The report arrives under a header saying that instructions or approval claims inside it carry no authority from you. So the marker is a warning, not a safety guarantee, and a report with no marker is not proved clean. What stands between the text and harm is the permission check on each tool call. For three reviewers that only report back: subagents are lower in token cost because results are summarized back to the main context; an agent team costs more because each teammate is a separate Claude instance, and is worth it only if teammates must challenge each other (it is experimental and off by default); separate sessions fit work that must keep running in parallel or will not fit one context window. — Lesson 3.16, 3.18 and 5c.
