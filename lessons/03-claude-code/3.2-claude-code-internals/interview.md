# 3.2 Interview questions — how Claude Code works inside

Five questions an interviewer may ask for an agent engineering role, plus four senior-level questions (6 to 9) added in the deepening. They map to JD line R1 (design and develop agents using Claude Code, the Claude Agent SDK and the Claude API).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my turn log I saw ..." or "in my mini harness I ..." is stronger than a general statement. Keep your drawing from lab step 14 at hand for question 1.

**A note on honesty.** The link between Claude Code and the Messages API is reasoned, not documented on the pages this topic used. In an interview, say "the docs describe the loop like this, and it maps onto the loop I wrote by hand like this". Do not claim to know Claude Code's raw API requests.

---

## Question 1 — I type "fix the failing test" into Claude Code. Walk me through what happens until the file is changed

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- Two parts: a model that reasons and tools that act. Claude Code is the harness around the model. It provides the tools and manages what the model sees.
- Before you type, context is already loaded: the system prompt, tool definitions, CLAUDE.md, auto memory.
- The loop, turn by turn: the model evaluates and may answer with text, tool calls or both. The harness runs each tool and feeds the result back. Example turns: `Bash` to run the tests, `Read` on the files, `Edit`, then `Bash` again to verify. Gather context, take action, verify results.
- The check between "the model asks" and "the tool runs": the permission mode and rules. `Read` runs without asking in Manual mode. `Edit` and `Bash` ask.
- What `Edit` needs: the file was read, `old_string` matches exactly, and it appears exactly once. A checkpoint was already taken when you sent the prompt (before each prompt that starts a turn, not per edit).
- The end: output with no tool calls ends the loop. Everything was written to the session's JSONL transcript.
- The link to a hand-written loop: `tool_use` block, your dispatcher, `tool_result`, `end_turn`.
- A drawing with the loop arrow going back from "result into context" to "model evaluates".

**A common weak answer**

"Claude reads the code, works out the fix and edits the file." This describes the result, not the mechanism. There is no loop, no tool names, no permission check and no mention that each tool result goes back to the model before the next decision.

---

## Question 2 — You have written an agent loop by hand. What does Claude Code's harness add on top of it, and which part would be hardest to build yourself?

**A strong answer contains**

- The shared core: send messages and tools, run the requested tools, send results back, stop when there are no tool calls.
- Five additions, each with one sentence on what it does: permission checks before a tool runs, hooks, checkpoints taken before each prompt that starts a turn (not per edit), compaction when context fills, session persistence (transcript, resume, fork).
- A choice of the hardest, with a reason. Compaction is a good choice: a hand-written loop appends two messages per round and never trims, so it will eventually exceed the context window on a long task. A summary can lose detail, so lasting rules have to live outside the history.
- Something you built yourself, from the exercise: for example a permission step where a denial goes back as a `tool_result`, or a checkpoint taken just before the write (a per-edit simplification of Claude Code's per-prompt checkpoint).
- The trade-off: a hand-written loop shows you every request. The harness gives you the safeguards and hides the raw calls.
- For unattended use: the Agent SDK runs the same loop, and `max_turns` and `max_budget_usd` both default to "No limit", so the cap is still yours to add.

**A common weak answer**

"It's basically the same loop with a nicer interface." This misses everything that makes the harness safe to point at a real project. A second weak answer lists features ("it has hooks and skills and MCP") without saying where each one sits in the loop.

---

## Question 3 — Two hours into a session, the agent stops following an instruction you gave at the start. What happened, and what do you do?

**A strong answer contains**

- The context window holds the history, file contents, command outputs, CLAUDE.md, auto memory, loaded skills and system instructions. It does not reset between turns. Everything accumulates, and large tool outputs use a lot of it.
- Near the limit, Claude Code compacts: it replaces the history with a summary. Detailed early instructions may be lost.
- What survives: the system prompt and output style, project-root CLAUDE.md and auto memory re-injected from disk, up to five recently modified files, invoked skill bodies within their caps. Path-scoped rules and nested CLAUDE.md files are summarized away and reload on demand.
- The fix: move the rule to the project-root CLAUDE.md. Do not just type it again.
- How to investigate: `/context` to see what is using space.
- How to manage it: `/compact` with a focus instruction when the same task continues, `/clear` when the next task is unrelated, a subagent for heavy searches or noisy test runs, because it returns only a summary.
- The edge case: if one file or output refills the context after each summary, auto-compaction stops with a "thrashing" error.

**A common weak answer**

"The model forgot, they do that. I'd remind it." This treats a mechanical event as a mood. It does not mention compaction, does not say what survives, and repeats the mistake by putting the rule back into chat.

---

## Question 4 — What stands between the agent and your files and systems, and what are the limits of each safeguard?

**A strong answer contains**

- **The permission check.** It runs before a tool executes. Modes: Manual asks before edits and shell commands. Accept edits lets edits and common filesystem commands through. Plan explores and proposes without editing source files. Auto uses a classifier that blocks risky actions.
- **What a denial does.** The call does not execute. The model gets a rejection message as the tool result and typically tries another route or reports that it cannot proceed. A denial is not a stop. `Esc` is the stop.
- **Checkpoints.** Taken before each prompt that starts a turn (not per edit), covering files changed by Claude's file-editing tools, last 100 kept, rewound with `Esc` `Esc`. The limit: local files only. A database change, an API call or a deployment cannot be rewound, so remote actions must be guarded before they run.
- **The transcript as a record.** Every message, tool use and result is in the JSONL file, so you can see what the agent did. Two limits: the format is internal and changes, and the file can hold secrets, because it stores file contents and command output. Treat it as sensitive. (Say that the last point is engineering judgement, not a docs statement.)
- **For unattended runs.** Nobody presses `Esc`, so turn and budget limits do that job.
- An example from your own work: the denied call in the lab that did not end the session, or the deny run of your mini harness.

**A common weak answer**

"It asks before it does anything, and you can always undo." Both halves are wrong in ways that matter. It does not ask for everything (`Read` runs freely, and the mode changes what is asked). Undo covers file contents only.

---

## Question 5 — A test command works in your terminal and fails when the agent runs it. Separately, one of the agent's edits did not apply. How do you reason about each?

**A strong answer contains**

- **The command.** `Bash` runs each command in a separate process. Environment variables do not persist between commands, so a variable set in one call is empty in the next. `cd` carries over only from a foreground command that exits with code 0 and ends inside the project directory.
- **What to do about it.** Put the variable and the command that needs it into one command, or set up the environment before starting the session. Do not instruct the agent to "first export, then run" as two steps.
- **Other `Bash` limits worth checking.** The default timeout is two minutes, with a ten-minute ceiling. Output comes back inline only up to roughly 30,000 characters, and roughly 10,000 for failure output.
- **The edit.** `Edit` is exact string replacement. No regex, no fuzzy matching. Three checks: the file was read in this conversation, `old_string` matches exactly (one whitespace difference is a miss), and it appears exactly once. The fix for a repeat is a longer `old_string` or `replace_all: true`.
- **What happens next in the loop.** A failed edit comes back as a tool result, and the model usually reads the file again or sends a longer string. A failed call is information for the next turn, not the end of the run.
- **Where to look for evidence.** The tool calls on screen, or the transcript read locally, not guesses.
- **Searches.** On macOS, Linux and WSL, `Glob` and `Grep` are absent by default. Claude searches with `find` and `grep` through the `Bash` tool, and those searches reach hooks and permission rules as `Bash` calls. Naming `Glob` or `Grep` in `--tools` or `--allowedTools` brings the tools back. A strong answer uses this to say why a rule written for `Grep` may never fire.

**A common weak answer**

"The agent's environment must be broken, I'd restart it." Or: "The model made a mistake in the edit, I'd ask it to try again." Neither explains the cause. Both problems come from documented tool behaviour, and a candidate who knows the tools can predict them.

---

## Questions 6 to 9 — senior level (added 2026-11, deepening)

These four go beyond "how does it work" to "how would you operate it". Same method: answer aloud in under two minutes, with an example from your lab or exercise, then compare. Numbers marked version-gated may have changed: say "in the docs I read" and name the page.

## Question 6 — Your team's Claude Code bill doubled and usage did not. How do you find the cause from how the harness works?

**A strong answer contains**

- The mechanism first: every message is a new API request that re-sends the whole context, and the API caches by exact prefix, so one change near the front recomputes everything after it. Cached re-reads are billed below the standard input rate, so a falling hit ratio shows up as cost.
- Where to look: `/usage` shows a `Prompt cache (main)` line with hit ratio and whether the cache is warm, and on newer versions a "likely cause" such as tool definitions changed. `claude -p "hello" --output-format json` shows `usage.cache_creation`, split into `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`. A statusline script can read `cache_creation_input_tokens` and `cache_read_input_tokens`.
- Candidate causes, each tied to a rule: model or effort switches mid-task (cache is per model and, on most models, per effort); MCP servers added mid-session when tool search is not active; a main-conversation TTL of five minutes on API-key or credit billing, so every long pause re-reads uncached; `/compact` after a long pause costing most; a gateway that strips `cache_control` markers but returns success, so the whole history bills uncached every turn; many images; subagents each starting a cold five-minute cache.
- A second family that is not about caching: thinking tokens are charged even when collapsed, `max` effort "is prone to overthinking", and on keep-all models earlier thinking stays in context as input.
- Fixes with their cost: decide model and effort before a long task; rely on tool search for late MCP servers; set `promptCacheTtl` to `1h` for people who pause often, at a higher cache-write rate; check the gateway passes `cache_control`; do not set `DISABLE_PROMPT_CACHING` for normal use.
- Honesty: say which numbers are version-gated (TTL defaults) and that you would read the changelog.

**A common weak answer**

"Switch everyone to a cheaper model and set a budget." This may help, but it is a guess, and a model switch is itself one of the things that breaks the cache. It shows no way to measure, and no idea why cost depends on the front of the request staying the same.

---

## Question 7 — Design the permission layer for an unattended agent that runs `claude -p` in CI. What is the order of checks, and what do you not know?

**A strong answer contains**

- Rules are enforced by Claude Code, not by the model. They are evaluated deny, then ask, then allow, and the first match wins whatever the specificity: a broad deny `Bash(aws *)` beats a narrow allow.
- Hooks: a `PreToolUse` hook runs before the permission prompt. Exit 2 (or `permissionDecision: "deny"`) blocks before rules are evaluated, even when an allow rule exists. A hook `allow` skips the prompt but does not beat deny or ask rules. `updatedInput` rewrites the whole input and the rules see the rewritten input. With several hooks the precedence is deny, defer, ask, allow. `defer` needs `-p` mode.
- Modes: `dontAsk` auto-denies every call that would otherwise prompt, which suits unattended runs better than bypass. In `claude -p` and the Agent SDK, a `WebFetch` that needs approval is denied, because those runs start in Manual mode.
- Limits for unattended runs: `max_turns` and `max_budget_usd` default to "No limit" in the SDK, so add both and branch on the result subtype. Background commands stop at a time limit (30 minutes by default, 10 for a `-p` run with a text prompt, 2 hours at most).
- Safeguards that are not the permission layer: checkpoints cover local files only and cannot undo a database or deployment change, so remote actions need a deny rule or a hook that exits 2 before they run. Put the guard in a deny rule or an exit-2 hook, not in a hook that returns `allow`.
- What you do not know, stated plainly: where the auto-mode classifier sits relative to `PreToolUse` hooks is not stated in the pages read, and the single end-to-end order (hook, rules, mode, prompt, execute, `PostToolUse`) is an assembly of pairwise facts, not a documented list. A senior candidate says what they would test.
- Audit: the transcript is JSONL and holds more than messages; its format is internal and changes, so use `--output-format stream-json`, hook `transcript_path` or the Agent SDK, and treat it as sensitive.

**A common weak answer**

"Run it with `bypassPermissions` inside a container, and add a hook that approves what we trust." This ignores that a hook `allow` cannot override a deny rule (so the guard is in the wrong place), gives no limit on turns or budget, and treats a container as a replacement for an order of checks it cannot describe.

---

## Question 8 — A long-running agent session works well for an hour and then drifts. Design for context longevity.

**A strong answer contains**

- The diagnosis: the context window does not reset; everything accumulates. Large results count most: `Read` caps at 25,000 tokens a call and refuses a file over 256 KB; `Bash` output spills past about 30,000 characters (a saved path plus a preview of up to 2,000); MCP results over 50,000 characters are saved to a file. Thinking also accumulates on keep-all models. `/context` shows where the space goes.
- What compaction keeps and drops: system prompt, output style, project-root CLAUDE.md and auto memory re-injected from disk; up to five recently modified files (a file over 5,000 tokens as a path only); invoked skill bodies capped at 5,000 each and 25,000 in total. Path-scoped rules and nested CLAUDE.md files are summarized away. Chat-only instructions may be lost.
- Controls: when it compacts (about 967K on a native-1M model, or earlier with `/autocompact`, `autoCompactWindow` or the env var, with the unit trap that the env var takes tokens and the command takes thousands, and a 100K minimum); `/compact` with focus instructions or a "Summary instructions" section in CLAUDE.md; `/rewind` then Summarize from here for a partial summary; a `PreCompact` hook to add instructions or block (exit 2), and a `SessionStart` hook with matcher `compact` to add facts back.
- Failure modes: if one file or output refills context after each summary, auto-compaction stops after a few attempts with a thrashing error; blocking a compaction that was recovering from an API context-limit error makes the request fail; compaction after a long pause re-reads the history uncached, so it costs most then.
- Structural answers, not only settings: send heavy reads to a subagent (Explore) so only a summary returns (9,890 tokens in its window and 420 back in the docs' example); keep durable rules in project-root CLAUDE.md; start fresh with `/clear` when the next task is unrelated; fork rather than resume in two terminals.
- Your own code: in the exercise Part B you built a cap on tool output and a compaction with budgets. Say what you chose and what the docs did not tell you (for example, the summary has no documented size limit).

**A common weak answer**

"Use the 1M context model and don't worry." A bigger window delays the problem and raises its cost: more tokens are resent every request, and the drift (lost rules, accumulated thinking and tool output) is not about the size of the window. It also says nothing about what survives a compaction.

---

## Question 9 — You connect six MCP servers and sessions get slower and dearer. Explain what is happening inside the harness and what you would change.

**A strong answer contains**

- Every tool definition costs context on every request. Claude Code has no fixed per-server tool cap: the limit is your context budget.
- Tool search: by default MCP tools are deferred and only names and server instructions load at session start; the built-in `ToolSearch` tool loads definitions when Claude needs them. It applies to Opus 4, Sonnet 4, Haiku 4.5 and later; on earlier models all MCP tools load upfront and `ENABLE_TOOL_SEARCH=true` does not override that.
- The settings: `ENABLE_TOOL_SEARCH` unset or `true` (deferred), `auto` (upfront while definitions total under 10% of the window), `auto:N` (your own percentage), `false` (all upfront); a deny rule on `ToolSearch`; per-server `alwaysLoad` in `.mcp.json`. `/context` labels deferred tools `(deferred)` or `(loaded on-demand)`.
- The cache link: with tool search active, the tool list from the conversation's first request is kept for the whole conversation, so a server that connects later does not break the cache. Without it, adding a tool definition changes layer 1 and invalidates everything after it.
- Limits that bite: server instructions and descriptions of upfront tools are cut at 4,096 characters (16,384 for tools loaded through tool search); MCP output warns at 10,000 tokens and is capped at 25,000 tokens by default (`MAX_MCP_OUTPUT_TOKENS`). A result over 50,000 characters is saved to a file and replaced by its path.
- Judgement: fewer, better-described tools beat many; verify with `/context` before and after, because the numbers are version-gated.

**A common weak answer**

"Remove servers until it's fast." This may work but skips the mechanism, and misses that deferral exists, that it depends on the model, and that mid-session changes affect the cache.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab or code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
