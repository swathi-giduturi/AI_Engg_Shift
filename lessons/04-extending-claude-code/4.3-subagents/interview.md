# 4.3 Interview questions — subagents

Five questions an interviewer may ask for an agent engineering role (plus four senior-level questions, 6 to 9, added 2026-11, deepening). They map to JD lines R1 (design agents and multi-agent workflows with Claude Code), R2 (build subagents) and R3 (write system instructions that give consistent behaviour).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my log analyst I ..." is stronger than a general statement.

---

## Question 1 — What is a subagent in Claude Code, and why would you use one?

**A strong answer contains**

- A definition: a specialized assistant that the main conversation hands a task to. It runs in its own context window, with its own system prompt, its own tool access and independent permissions.
- How it is made: a Markdown file with YAML frontmatter. `name` and `description` are required. The body is the system prompt. Project files go in `.claude/agents/`.
- The four uses: keep verbose output (search results, logs, file contents) out of the main conversation; enforce tool restrictions; reuse a configuration; route work to a cheaper model.
- The flow in one line: the parent calls the Agent tool with a delegation prompt, the subagent works, and only its final message comes back.
- One cost stated without being asked: each subagent makes its own API requests, and you see less of the work.
- A concrete example of your own, with the reason the split was worth it.

**A common weak answer**

"It's another agent that helps the main one, so things run in parallel and faster." This names no mechanism. It says nothing about the separate context window, the system prompt or the tool list, and it sells speed, which is not one of the stated uses. An interviewer hears someone who has read a headline.

---

## Question 2 — What exactly does a subagent know when it starts? How does that change the way you write for it?

*The interviewer may hand you a pen and ask for two columns.*

**A strong answer contains**

- **Starts with:** its own system prompt plus environment details (not the Claude Code system prompt); the delegation prompt; the CLAUDE.md files, unless `omitClaudeMd` is set; a git status snapshot (only in a git repository); the full content of skills listed in its `skills` field.
- **Does not see:** the conversation history; files the parent already read; skills already invoked in the main conversation; the parent's output style and auto memory.
- The rule that follows: the only content passed from parent to subagent is the delegation prompt, so file paths, error messages and decisions must be in it. Standing rules go in CLAUDE.md.
- What comes back: only the final message, which the parent may summarize. Intermediate tool calls stay in the subagent, and the transcript file holds them.
- The effect on the system prompt: say what input the subagent needs, and what to reply if it is missing. It cannot ask a question, because `AskUserQuestion` is removed from every subagent.
- Evidence from your own test: a fact stated in the conversation that the subagent did not know, and the same fact in CLAUDE.md that it did.
- A note that a fork is the exception: it inherits the whole conversation.

**A common weak answer**

"It shares the context with the main agent, just with fewer tools." This is the opposite of how a non-fork subagent works. A second weak answer gets the isolation right but stops there, and never says what does reach the subagent or how the candidate writes the delegation prompt because of it.

---

## Question 3 — How do you apply least privilege to a subagent? Where does that control stop working?

**A strong answer contains**

- The `tools` field is an allowlist. Give each subagent the smallest list that does its job. `disallowedTools` is a denylist and is applied first.
- The trap: with no `tools` field, a subagent inherits every tool available to subagents. So you always write the line.
- `Bash` defeats "read-only". The docs' `safe-researcher` example (`tools: Read, Grep, Glob, Bash`) "has no Edit, Write, or MCP tools but can still change files through Bash". A read-only subagent leaves `Bash` out.
- `tools` is all-or-nothing per tool. Allowing `Write` allows a write anywhere a write is permitted. Allowing `Bash` allows every command.
- What narrows it further: a hook scoped to the subagent that checks each call, and permission rules in settings. To stop a subagent being used at all: a deny rule such as `Agent(<name>)`.
- A sentence in the system prompt is not a control. It shapes what the model tries. It enforces nothing.
- Silent failure: an unrecognized frontmatter field is ignored, so `tool:` removes the limit with no error shown to you. (`claude --debug` logs unrecognized fields: search for `does not recognize or apply`.)
- The habit: prove the limit. Ask the subagent to do the thing it must not be able to do, and read the transcript. State honestly anything you have not verified, for example how general `Read(...)`-style deny rules apply inside a subagent.

**A common weak answer**

"I tell it in the prompt that it's read-only and must not modify files." This treats an instruction as a guardrail. A second weak answer is "I set `tools` to Read, Grep, Glob and Bash for safety", given without noticing that `Bash` can write.

---

## Question 4 — A subagent you wrote is never used, or it returns the wrong result. How do you investigate?

**A strong answer contains**

- Split the problem in two: was the subagent found and chosen, and did it then have what it needed?
- **Not found:** a brand-new `agents` directory needs a session restart. Check that the frontmatter is valid. Check for a duplicate `name` in a subfolder, in `~/.claude/agents/` or in a plugin: identity comes from `name`, not the file name, and the higher-priority location wins.
- **Not chosen:** delegation is driven by the `description`. Say when to use it, add "use proactively" if you want it used unasked, and say when not to use it so that two subagents do not compete. While testing, name the subagent explicitly, because automatic delegation is not guaranteed.
- **Wrong result:** first suspect the delegation prompt. The subagent has no history, so a thin prompt gives a poor result. Put the paths, errors and decisions in the request.
- **Look at evidence:** the parent's reply may be a summary. Open the transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl` to see the task it received and the tool calls it made.
- **Works in the foreground, fails in the background:** a background subagent keeps a reduced set of built-in tools.
- **Stops early:** check `maxTurns`. At the limit it returns partial output.

**A common weak answer**

"I'd rewrite the system prompt to be more detailed." This goes straight to the one thing that is least often the cause. It does not check whether the subagent ran at all, what it was sent, or what it actually did.

---

## Question 5 — When would you not use a subagent? What would you use, and how do you keep the cost under control when you do use one?

**A strong answer contains**

- **Not when the task depends on a lot of what was already said.** You would have to repeat it all in the delegation prompt. A fork inherits the full history and still returns only the result, at the price of having no separate instructions or tool limit. Forks are newer and change often.
- **Not when you need to watch and steer each step.** The intermediate work does not come back. Stay in the main conversation.
- **Not when the task is small.** The extra API requests cost more than the context you save.
- **Not when you would end up with several overlapping subagents.** They compete, and delegation becomes unpredictable.
- Other alternatives: a built-in subagent such as Explore for plain read-only exploration; a skill when you want to add instructions to the main conversation and not a separate worker.
- Cost controls: `maxTurns` on each subagent; the `model` field to route simple work to a cheaper model; short descriptions, because they are always in context; limits on nesting depth and on concurrent subagents; a spend cap in the Agent SDK.
- The trade-off said plainly: a smaller main context and enforced limits, against extra requests and less visibility.

**A common weak answer**

"Subagents are always better because each one has a fresh context." Or the opposite: "I avoid them, they just burn tokens." Both state a preference with no trade-off. Neither names a case, an alternative or a control.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for a senior or lead interview. They test judgement, not recall. Use your lab and exercise Part 2 as the evidence.

---

## Question 6 — You must guarantee that a subagent cannot modify files, in a team where people run Claude Code in different permission modes. Walk me through the layers, and say where each one fails.

**A strong answer contains**

- Start from the failure of the obvious answer: `permissionMode` is a request, not a guarantee. Under a parent in `bypassPermissions`, `acceptEdits` or auto mode the subagent runs in the parent's mode and the field is ignored. Under `plan` the subagent stays in plan mode. Only under `default` or `dontAsk` does the setting apply. So a restriction that depends on the mode is not a restriction.
- Layer 1, the `tools` allowlist, with no `Bash` (the `safe-researcher` example "can still change files through Bash") and no Write or Edit. Always write the line: no `tools` field means every tool available to subagents. `disallowedTools` is applied first.
- The trap inside layer 1: `memory` enables Read, Write and Edit automatically, so a reviewer with a `memory` line can write. A misspelt field (`tool:`) is ignored silently and removes the limit. Name the check that catches it: `claude --debug` and `does not recognize or apply`, or a lint like the one in exercise Part 2.
- Layer 2, permission rules in settings, with the honest gap: how general `Read(...)`-style rules apply inside a subagent was not confirmed by the pages you read, so you test it. `Agent(<name>)` deny rules block a subagent by name.
- Layer 3, a hook scoped to the subagent (`PreToolUse`, exit code 2 to block) for the case where it truly needs `Bash`. Say plainly that a pattern list is a backstop. Your lab's `sed -i` slipped through.
- Layer 4, a human check: permission prompts. They are the last layer, not the plan.
- Proof, not trust: ask the subagent to do the forbidden thing and read its transcript. State who did the edit, the subagent or the parent.
- The parent still has its own tools. "The subagent cannot edit" is not "nothing is edited".

**A common weak answer**

"I set `permissionMode: plan` on the subagent and put 'do not edit files' in the prompt." That relies on a field the parent's mode can override and on a sentence that enforces nothing. It never mentions `tools`, `Bash`, memory or testing the limit.

---

## Question 7 — Design a parallel code review and refactor of a large repository with subagents. How do you split the work, keep the results mergeable, bound the cost, and bring the changes in?

**A strong answer contains**

- Read first, write second. Fan out read-only reviewers with disjoint scopes (a module or file set each) and `tools: Read, Grep, Glob`. A pure reader needs no isolation.
- A delegation prompt with goal, exact paths, known decisions, constraints and an output contract. A standing contract goes in the subagent file body so every run has the same shape. The docs state no required format, so this is your design, and you say so.
- A merge step that is code or a fixed parent prompt: agreements, conflicts and gaps. Show you know what each means: a gap is not "clean", it may be "unlooked at". Overlap between scopes is a symptom.
- Parallel writers use `isolation: worktree`, one per subagent. There is no automatic merge-back, so you merge each branch with ordinary git and resolve conflicts by hand. Mention `worktree.baseRef` (`"fresh"` default, `"head"` for unpushed work), the `.claude/worktrees/` entry in `.gitignore`, and that the checks do not track which files a shell command writes (for example `cp`, a shell redirect).
- Cost and limits: each subagent spends its own tokens. Many detailed reports can consume significant context. Use `maxTurns`, a cheaper `model` for mechanical reading, a short output cap. Default limits are 20 concurrent subagents and 3 layers of nesting, with `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` to stop nesting. In the SDK, `max_budget_usd` counts subagent requests.
- Failure modes you plan for: a run cut off by an API error (partial output, or `Agent terminated early due to an API error`), a run at `maxTurns` (partial, resumable), a background subagent with a reduced tool set.
- When to leave the pattern: if reviewers must debate, an agent team (experimental, off by default, higher cost). If the work must keep running or will not fit one context window, separate sessions.
- Measure it: no official figure compares a subagent with inline work, so compare `/usage` before and after.

**A common weak answer**

"Spin up one subagent per file and let them all edit in parallel." No scoping, no contract, no merge, no cost limit, and parallel writers in one working tree. It also treats the speed-up as free.

---

## Question 8 — Subagent reports and subagent memory both feed text back into later model runs. What are the risks, and what do you do about them?

**A strong answer contains**

- Reports: only the final message returns, and the parent may summarize it. A report can contain instruction-shaped text, for example text copied from a file the subagent read. Claude Code scans it from v2.1.210: it never removes or rewords text, may insert a backslash into imitation `<system-reminder>` or `Human:` lines, and may prepend a `[harness: ...]` marker. It does not judge intent and does not change what an instruction can do. The report arrives under a header saying instructions in it carry no authority from the user.
- So the control is not the marker. It is least privilege on whoever acts next: the tool allowlist, permission rules and mode, and a human check for sensitive actions. A reviewer that reads untrusted files should have read-only tools, so poisoned text has nothing to drive.
- Constrain what travels on: an output contract that forbids pasting raw file text, which also protects the context window.
- Memory: the first 200 lines or 25KB of `MEMORY.md` come back in every later run's system prompt. With `project` scope the files can be committed and shared. That is the content team's reasoning, not a doc statement, but it follows: whatever lands in memory shapes later runs and other people's runs. So review memory files like code, and consider `local` scope for notes that should not be shared.
- Memory also gives write tools, so "read-only" claims need rechecking. If auto memory is off, `memory` does nothing.
- The honest limits: you cannot see the subagent's intermediate steps from the report. Read the transcript at `~/.claude/projects/{project}/{sessionId}/subagents/agent-{agentId}.jsonl` for anything that matters. Hook events (`SubagentStop` with `last_assistant_message`) let you log or check the final text, and a `SubagentStop` hook can block a stop with a reason.
- Avoid claiming more than the sources say: the pages do not describe a way to scope memory tools to the memory folder.

**A common weak answer**

"Claude Code scans the output for prompt injection, so it's safe." That misreads a marker as a defence. The scan changes nothing about what an instruction can do. A second weak answer ignores memory entirely.

---

## Question 9 — A team wants "multiple agents" for a big migration. When do you recommend subagents, forks, agent teams or separate sessions? What would change your mind?

**A strong answer contains**

- Choose by what the helper needs to know and who must talk to whom. Fresh context and enforced tool limits: a custom subagent. Needs the whole conversation but only the result back: a fork, which shares the parent's system prompt, tools, model, history and prompt cache, so it costs less than a fresh subagent for that task. You give up separate instructions and tool limits. Forks are Emerging (on by default from v2.1.302; `CLAUDE_CODE_FORK_SUBAGENT=0` turns them off).
- Agent teams: teammates are separate sessions with a shared task list and a mailbox, and they message each other. Use them when findings must be shared and challenged. Say the costs: higher tokens (the costs page says about 7 times a standard session for teammates in plan mode), experimental, off by default, one team per session, no nested teams. Mention the side effect: with teams enabled, a named subagent can launch as a teammate unasked (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=0` to stop it).
- Separate sessions: for work that must keep running in parallel or will not fit one context window, at the price of managing each yourself.
- The main conversation: frequent back-and-forth, shared context across phases, quick targeted changes, or latency-sensitive work. "A subagent that isn't a fork starts fresh and may need time to gather context."
- What changes your mind: a task needing a lot of earlier discussion (fork or main), teammates that must argue (team), runs that outgrow a context window (sessions), a small task (extra requests cost more than the context saved), overlapping descriptions (unpredictable delegation).
- Evidence-minded: start simple, with subagents. Teams are experimental. Measure with `/usage`, because no official comparison exists. Name what you have not verified.
- Governance: block what you do not want with `Agent(fork)` or `Agent(<name>)` deny rules, and keep the delegation prompt, tool lists and output contracts in version control with the agent files.

**A common weak answer**

"Agent teams are the newest, so use those for anything big." It ignores cost, the experimental label, and that most migrations only need workers that report back. The opposite weak answer is "just use one big session", which ignores context limits and parallelism.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own files.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
