# 3.2 Quiz — how Claude Code works inside

10 questions, from easy to hard, then 6 more added in the deepening (questions 11 to 16). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three phases Claude Code works through on a task. What is the "agentic harness", and what small harness did you write yourself in 2.2?

**2. (easy)** In Manual mode, for a path inside the working directory, which of these tools run without asking you first? `Read`, `Edit`, `Write`, `Bash`, `WebFetch`. For `Bash`, give the exception.

**3. (easy)** What is a checkpoint, when is it taken, and how do you go back to one? Name one kind of change it cannot undo.

**4. (easy)** True or false: "If I deny a tool call, the run ends." Explain what the model receives, and name the closest thing in your 2.2 loop.

**5. (medium)** A file contains these six lines:

```text
task: write docs
status: todo
task: add tests
status: todo
task: release
status: todo
```

Claude has read the file. It then sends an `Edit` with `old_string` set to `status: todo` and `new_string` set to `status: done`. Which of the three `Edit` checks fails? Give the two ways to make an edit succeed, and say which one is right if only the "add tests" task should change.

**6. (medium)** Claude runs these as three separate `Bash` tool calls, starting in the project folder:

```text
export REPORT_DIR=out
echo "dir=[$REPORT_DIR]"
cd /tmp
```

What does the second call print? After the third call, where does the next `Bash` command run? Give the rule for each answer.

**7. (medium)** For each item in Claude Code, give the matching name from your 2.2 loop:

- a) the request you type
- b) the model's output that asks for `Read`
- c) the harness running `Read`
- d) the file content going back into context
- e) a final message with text only
- f) the `.jsonl` transcript

Then name three things in Claude Code's harness that have no match in your 2.2 loop.

**8. (medium)** You worked with Claude Code yesterday in a project and made a design decision in chat. Today you want to carry on. Say what each of these gives you, and whether the decision is known:

- a) `claude`
- b) `claude --continue`
- c) `claude --continue --fork-session`

Then say what can go wrong if you run (b) in two terminals at the same time.

**9. (hard)** At the start of a long session you typed: "never change files under `migrations/`". For an hour Claude followed the rule. Later it edited a file in that folder. Explain what most likely happened inside the context window. Name three things that survive that event and one thing that is summarized away. Say where the rule should have been, and why that place is safe.

**10. (hard)** A colleague runs this at night with nobody watching. The rest of the script is the same as the lesson's example.

```python
options=ClaudeAgentOptions(
    allowed_tools=["Read", "Edit", "Bash", "Glob", "Grep"],
    setting_sources=["project"],
    effort="high",
),
```

a) What is missing, and what are the defaults for what is missing?
b) After adding it, how does the script tell "the task finished" from "a limit was hit"? Name the object and the values.
c) Why is this more important at night than in an interactive session?
d) Which lesson from 2.2 is this the same as?

---

## Questions 11 to 16 (added 2026-11, deepening)

Six more questions on lesson sections 3.11 to 3.19 and the harness order in section 4. **Pass mark for this block:** 5 out of 6. Version-gated numbers in the answers may have changed, so check them in the docs before relying on them.

**11. (medium)** Six things happen in one long session. Which of them break the prompt cache, and which keep it? (a) You edit `app.py` in your repo. (b) You run `/model` and pick another model. (c) You edit CLAUDE.md in your editor. (d) You press `Shift+Tab` to change permission mode. (e) A new MCP server connects, with tool search not active. (f) You run `/compact`.

**12. (medium)** You pay with an API key. You leave a long session for 20 minutes and type again. What does the next request cost, compared with a request 2 minutes after the last one, and why? Name the setting that changes it, its values and its price.

**13. (hard)** Two `PreToolUse` hooks and two rules are in force. Predict each outcome and give the rule that decides it. (a) A hook returns `allow` for `Bash(aws s3 rm ...)`; a deny rule `Bash(aws *)` exists. (b) A hook exits with code 2 on `npm test`; an allow rule `Bash(npm test)` exists. (c) One hook returns `allow` and another returns `deny` for the same call. (d) A hook returns `updatedInput` that turns `npm test` into `aws s3 ls`; the deny rule from (a) exists.

**14. (medium)** What does `Read` do with (a) a 300 KB text file, (b) a 20-page PDF, (c) a file after a read that ended with a `PARTIAL view` notice, when Claude then wants to edit it? Name the parameters or limits involved.

**15. (hard)** You run a model with a native 1M window. (a) When does it auto-compact by default? (b) You want it to compact at 400,000 tokens. Give two ways, and the unit trap in one of them. (c) A `PreCompact` hook exits 2. What happens on a manual `/compact`, on a proactive auto-compaction, and on a compaction that was recovering from an API context-limit error? (d) Name three things that come back after a compaction and one that does not.

**16. (medium)** You ask Claude Code to use the Explore subagent to search a large repo. (a) What is the tool name on screen? (b) What reaches your main context window, and what does not? (c) Why does the subagent's first request not read your cache, and what is the TTL for its cache by default? (d) Can Explore edit files?

---
---

## Answers

**1.** Gather context, take action, verify results. The phases blend together and tools are used in all three. The agentic harness is the layer around the model that provides the tools and manages what the model sees. In 2.2 your own Python script was a small harness: it held the `messages` list, sent the tools and ran `run_tool`. — This lesson, sections 3.1 and 3.2.

**2.** Only `Read` runs without asking. `Edit`, `Write`, `Bash` and `WebFetch` need permission. The exception for `Bash`: a built-in set of read-only commands runs without a prompt. — This lesson, section 3.4.

**3.** A checkpoint is taken before each prompt that starts a turn (not per edit). It covers files changed by Claude's file-editing tools, and the last 100 are kept. Press `Esc` twice to rewind, or ask Claude to undo. Checkpoints are separate from git and cover file changes only. They cannot undo remote actions: a change to a database, an API call or a deployment. — This lesson, section 3.10, and common mistake 6 in section 8.

**4.** False. When a tool call is denied, Claude receives a rejection message as the tool result. It typically tries a different approach or reports that it cannot proceed. The loop does not crash and does not stop. The closest thing in the 2.2 loop is a `tool_result` with `is_error: True`: the model still gets an answer for its tool call. To stop Claude, press `Esc`. — This lesson, section 3.6, and common mistake 8 in section 8.

**5.** The uniqueness check fails. `old_string` must appear exactly once, and `status: todo` appears three times. (The question says the file was read, so read-before-edit is satisfied. Note the real rule: older models always need the read, and newer models may edit an unread file when `Read` needs no prompt. The match check also passed, because the string is in the file exactly as written.) The two ways out are a longer `old_string`, or `replace_all: true`. Here the longer string is right, for example the two lines `task: add tests` and `status: todo` together, which appear once. `replace_all: true` would change all three lines. — This lesson, section 3.5, and common mistake 5 in section 8.

**6.** The second call prints `dir=[]`. `Bash` runs each command in a separate process, and environment variables do not persist between commands. After the third call, the next command still runs in the project folder. `cd` carries over only from a foreground command that exits with code 0 and ends inside the project directory, and `/tmp` is outside it. — This lesson, section 3.5, and common mistake 4 in section 8.

**7.** — This lesson, section 4.

- a) the first `user` message in `messages`
- b) `stop_reason == "tool_use"` with a `tool_use` block
- c) the `run_tool` dispatcher
- d) the `tool_result` block
- e) `stop_reason == "end_turn"`, the `break`
- f) the `messages` list, saved to disk

No match in the 2.2 loop, any three of: permission checks, hooks, checkpoints, compaction, session persistence (transcript, resume, fork). Remember that this map is the content team's teaching frame. The docs pages in the brief do not show Claude Code's raw API requests.

**8.** — This lesson, section 3.9, and common mistakes 1 and 7 in section 8.

- a) A new session with a fresh context window and no history from yesterday. The decision is not known, unless it was written to CLAUDE.md or auto memory.
- b) The most recent session in this directory, reopened with its history. Same session ID, and new messages are appended. The decision is known.
- c) A copy of that history under a new session ID. The original is left unchanged. The decision is known.

Running (b) in two terminals makes both write to one transcript, and messages can go missing. Use `--fork-session` (or `/branch`) for the second line of work.

**9.** The context window filled up and Claude Code compacted the conversation: it replaced the history with a summary. The rule lived only in that history, and detailed early instructions may be lost in a summary. Survives, any three of: the system prompt and output style; project-root CLAUDE.md and auto memory, which are re-injected from disk; up to five most recently modified files, re-read; the bodies of skills you invoked (within their caps). Summarized away: path-scoped rules and nested CLAUDE.md files, which reload on demand, and of course the chat history itself. The rule belonged in the project-root CLAUDE.md. That is safe because it is re-injected from disk after compaction, so it does not depend on what the summary kept. — This lesson, section 3.8, and common mistake 2 in section 8.

**10.** — This lesson, sections 5 and 6, and common mistake 11 in section 8.

- a) `max_turns` and `max_budget_usd` are missing. Both default to "No limit".
- b) The loop ends with a `ResultMessage`. Its `subtype` says why: `success` is a normal finish, `error_max_turns` and `error_max_budget_usd` mean a limit was hit. (Other subtypes are `error_during_execution` and `error_max_structured_output_retries`.) The script must branch on the subtype, so that a capped run does not look like a finished one.
- c) In an interactive session a person can press `Esc`. At night nobody is watching, so nothing stops a run that keeps asking for tools, and each turn costs money.
- d) `MAX_TURNS` and the check after the loop: the cap is something you add, and you report when it is hit.

**Answers to questions 11 to 16 (added 2026-11, deepening)**

**11.** — Lesson section 3.11. The cache works by exact prefix match, so a change in the front of the request recomputes everything after it. Break: (b) the cache is per model, so `/model` re-reads the whole history uncached; (e) without tool search, a new tool definition changes layer 1 (the system prompt layer); (f) compaction changes the conversation. Keep: (a) editing repo files; (c) CLAUDE.md is read at session start and held in memory, so the edit does not reach the prompt and does not break the cache (it only takes effect after `/clear`, `/compact` or a restart); (d) changing permission mode. With tool search active, (e) would also keep the cache.

**12.** — Lesson section 3.11, TTL table. The main conversation's default TTL is five minutes with an API key, so after 20 minutes the cache entry has expired and the whole history is processed again as uncached input, at the standard input rate and with a new cache write. The request after 2 minutes would have read the prefix at the cached rate, and each hit resets the timer. The setting is `promptCacheTtl` (or the `CLAUDE_CODE_PROMPT_CACHE_TTL` env var), with values `5m` or `1h`, needing v2.1.242 or later. The one-hour TTL has a higher cache-write rate, so it pays off only if you often pause for more than five minutes.

**13.** — Lesson section 4, "Harness order for one tool call". (a) Blocked. A hook `allow` skips the prompt, but "Claude Code evaluates deny and ask rules regardless of what a PreToolUse hook returns". (b) Blocked. A hook that exits 2 stops the call before permission rules are evaluated, so an allow rule cannot save it. (c) Denied. With several hooks the precedence is `deny` > `defer` > `ask` > `allow`. (d) Blocked. `updatedInput` replaces the whole input, and the rules are evaluated against the input the hook returns, so the rewritten call `aws s3 ls` meets the `aws *` deny rule. Common mistake 15. Note that the docs read do not give the position of the auto-mode classifier relative to hooks.

**14.** — Lesson section 3.15 and common mistake 16. (a) `Read` returns at most 25,000 tokens per call and refuses a whole file over 256 KB, with an error that points to `offset` and `limit` or to `Grep`. On v2.1.296 or later Claude can set `allow_large: true`, sized against the room left in the context window. (b) A PDF over 10 pages must be read with the `pages` parameter, for example `"1-5"`, up to 20 pages at a time, and it needs `pdftoppm` from poppler-utils (otherwise the error is `pdftoppm is not installed`). A 20-page PDF fits in one call of `"1-20"`, because 20 is the per-call maximum. (c) A read that ended with a `PARTIAL view` notice does not satisfy read-before-edit, so Claude must read the needed part fully (with `offset` and `limit`) before the edit.

**15.** — Lesson section 3.18. (a) At about 967K tokens ("compact before the window fills"). `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` would make it compact at 200K instead. (b) `/autocompact 400k`, the `autoCompactWindow` setting (for example `400000`), the `--autocompact` flag for one launch, or the `CLAUDE_CODE_AUTO_COMPACT_WINDOW` env var, which takes precedence. The unit trap: in the env var a bare number is tokens, so `400` means 400 tokens, while `/autocompact 400` means 400,000. The minimum is 100K. A value below it is documented on the model-config page: Claude Code shows a warning (for example, that the value reads as 200 tokens) and treats it as the 100K minimum, so the session compacts at 100K. (c) Manual: compaction is blocked and stderr is shown to you. Proactive auto: it is skipped and the conversation continues uncompacted. Recovering from an API context-limit error: the error surfaces and the request fails. (d) Back: the system prompt and output style, project-root CLAUDE.md and auto memory (re-injected from disk), up to five most recently modified files (a file over 5,000 tokens as a path only), skill bodies (5,000 tokens each, 25,000 in total). Not back: path-scoped rules and nested CLAUDE.md files, which are summarized away and reload on demand.

**16.** — Lesson sections 3.14 and 3.11. (a) `Agent` (renamed from `Task` in v2.1.63; old `Task(...)` references still work as aliases). (b) Only the subagent's final result, plus a small metadata trailer. The intermediate tool calls and outputs stay in the subagent's own window. In the docs' example 9,890 tokens were used there and a 420-token summary came back. (c) A subagent starts its own conversation with its own system prompt and tool set, so its prefix differs from yours. Its cache TTL is five minutes by default, even on a subscription. (A fork is different: it inherits the parent's system prompt, tools and history exactly and reads the parent's cache.) (d) No. Explore is read-only: `Write` and `Edit` are denied.
