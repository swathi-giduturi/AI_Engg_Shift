# 8.1 Interview questions — context engineering

Seven questions an interviewer may ask for an agent engineering role (questions 6 and 7 were added 2026-11). They map to JD lines R7 (optimise token usage and context management), R3 (instructions that give consistent behaviour) and P3 (context engineering techniques).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise numbers: "in my log agent the tokens per turn went from X to Y after I trimmed the tool" is stronger than a general statement.

---

## Question 1 — An agent works on short tasks but fails on long ones. What do you do?

**A strong answer contains**

- Measure first. Log `usage` every turn (input, cache read, cache creation, output) and `stop_reason`, before changing anything. Then change one thing at a time and record tokens per turn and whether the task finishes.
- Name the two failure modes: hitting the wall (a 400 "prompt is too long", or a cut-off with `model_context_window_exceeded`) and getting worse before the wall (context rot).
- Find what is filling the window. Large tool outputs usually are.
- Try the cheap fixes in order: trim tool results at the source, load by identifier on demand, clear old tool results, and compact last.
- Back it with a number from your own work.

**A common weak answer**

"Use a model with a bigger context window." This ignores context rot, and it ignores cost, because the whole history is resent and billed on every turn. A second weak answer is "add summarization" with no measurement and no mention of what a summary loses.

---

## Question 2 — Explain compaction. What can go wrong with it?

**A strong answer contains**

- Compaction replaces the older part of a conversation with a summary and continues from it. With the API's on-demand mode, you send a request with `compaction={"type": "summarize"}` and the beta header, and the response holds one compaction block with `stop_reason: "compaction"`.
- Check `stop_reason` first. Anything else means no summary, and the response is still HTTP 200 with empty `content`.
- Rebuild `messages` correctly: the returned block first, exactly as returned, with the summarized messages removed. The two silent mistakes are leaving the block out and leaving the old messages in.
- It is lossy: images, documents and fetched URLs are lost, and a summary can silently drop an ID or a constraint. Test by planting a fact and checking it survives.
- It costs a billed model call, which shows up in `usage.iterations`, and the top-level token fields are zero for that call.
- It cannot be combined with `context_management` on one request, and it is beta.

**A common weak answer**

"You summarize the conversation when it gets long." This is true and thin. It says nothing about the stop-reason check, the rebuild, the information loss or the cost, so it sounds like someone who has read about compaction and has not run it.

---

## Question 3 — Compare clearing old tool results with trimming them at the source

**A strong answer contains**

- Trimming: your tool returns only the needed lines or fields, capped, with a note of what was left out and how to get more. It is cheap, controllable and does not change the prefix, so it keeps the prompt cache.
- Clearing (context editing, beta): the server replaces the oldest tool results with placeholder text once input passes a `trigger`, keeping the most recent `keep` pairs. Your client keeps the full history.
- Clearing breaks the cached prefix, so use `clear_at_least` to make each clearing worth it. Verify it happened through `context_management.applied_edits` rather than assuming.
- Clearing loses the cleared results. Use `exclude_tools` or save the facts first if the agent must reread them.
- The order: trim first. Use clearing for the results that were already needed and are now dead weight.
- Evidence from your own run. If your lab run showed the model re-reading a file after clearing, use that as evidence.

**A common weak answer**

"Clearing and trimming are the same thing, both just shorten results." This misses where each acts (your code versus the server) and the cache difference, which is the main reason to prefer trimming.

---

## Question 4 — Where do you put a rule that must hold for a whole long agent run?

**A strong answer contains**

- Not in the first prompt. The first prompt is part of the history, and a summary may drop it. The lesson's docs say specific early instructions may be lost in compaction.
- In CLAUDE.md, loaded through `setting_sources`. It is re-injected on every request, so compaction cannot remove it. This is the R3 point: put the instruction where it survives.
- Summary instructions in CLAUDE.md that say what a summary must preserve (objective, files touched, test results, decisions).
- A way to detect the failure: watch for the `compact_boundary` system message, and treat a rule broken right after it as a lost rule.
- Honest limits: the lesson could not confirm whether a `PreCompact` hook can block compaction, so do not build on that. Facts that must never be lost can also go to notes outside the window (covered later in this module).

**A common weak answer**

"Repeat the rule in every user message" or "write 'IMPORTANT' in the first prompt". The first is wasteful and unreliable. The second is exactly what a summary can drop. Neither names CLAUDE.md or `setting_sources`.

---

## Question 5 — How would you decide the context budget for an agent, and how would you know it works?

**A strong answer contains**

- A budget is a number you choose below the model's real window, compared with consumption on each turn. It leaves room to act before the wall, and before context rot gets bad.
- The measurement: input tokens, plus cache read, plus cache creation, plus output, from the last response's `usage`. Mention the common mistake of reading `input_tokens` alone when caching is on. Use the token counting endpoint to estimate before a risky call.
- What happens at the budget: compact, or clear. Choose by what the task needs, and keep compaction last.
- Proof it works: a before and after table of tokens per turn and finish rate. Include the extra cost of a compaction call, and a check that a planted fact survives.
- When not to do any of this: on a short task that fits comfortably, measure first and do nothing if the numbers stay well under budget.
- A safety net: `max_turns` and `max_budget_usd` for an Agent SDK run.

**A common weak answer**

"Set it to 80% of the window." This gives a number with no reason, ignores context rot, and says nothing about how to measure or how to show that the budget helped. It also hides the cost of the action taken when the budget is reached.

---

## Question 6 — A task needs many sessions, and each starts with no memory. How do you design for it? (added 2026-11)

**A strong answer contains**

- Name the problem: each new session has an empty window, and compaction alone did not keep progress consistent across windows (the harness article's finding). Context rot is part of why you do not just keep one window growing.
- Define the harness in your own words: the code around the model that runs the loop, supplies tools, and decides what goes into each request. Say the term is loose, and that context engineering is one of its jobs.
- Describe the pattern: a first initializer session creates `init.sh`, a progress file, a JSON feature list and a git commit. Each later session reads git history and the progress file, does one feature, tests it, commits and updates the notes.
- Say why JSON and why only `passes` may change, and say you would enforce that in the tool handler and not only in the prompt.
- Name the limits: notes are only as good as the agent's discipline, the recipe rests on one Anthropic article, and notes do not fix a tool that returns too much. Trim at the source first.
- Match technique to task: compaction for long back-and-forth, note-taking for milestone work, subagents for research.
- Back it with your own work, for example the lab where a planted ticket ID came back in a fresh session, and failed when the notes file was emptied.

**A common weak answer**

"Use a bigger window" or "just keep compacting". The first ignores rot and cost. The second ignores that a new session has no history to compact. A third weak answer is "save the chat to a file and reload it all", which refills the window and loses the benefit.

---

## Question 7 — When would you use a subagent for context, and what are the downsides? (added 2026-11)

**A strong answer contains**

- The purpose: context isolation. The subagent has its own fresh window, its tool calls and results stay inside, and only its final message returns, so the main window grows by a report (often 1,000 to 2,000 tokens in the article's words).
- Use it for noisy or parallel work: large searches, many file reads, research. Do not use it for a small step: you pay for extra requests and a handoff for no gain.
- How the handoff works: a non-fork subagent gets no parent history or system prompt, only the prompt string of the `Agent` tool. So you put paths, errors and decisions in it.
- Control: `AgentDefinition` with a `description`, a `prompt` that says exactly what to report, and a narrow `tools` list. `"Agent"` must be in `allowed_tools`.
- Downsides: each subagent makes its own API requests so total cost can rise, the parent sees only the report so a vague report loses facts for good, and there are depth and concurrency limits and `max_budget_usd`. The feature is Emerging: the tool was renamed from `Task` to `Agent`, so match both.
- Measure it: compare main-window tokens with and without the subagent, and say what you would check about total spend.

**A common weak answer**

"Subagents make the agent cheaper because the context is smaller." This confuses a smaller main window with lower cost. It also ignores that the parent depends on the quality of the report.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
