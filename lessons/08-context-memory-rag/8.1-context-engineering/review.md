# Review record — 8.1 Context engineering: budgeting, compaction, loading information only when needed, trimming tool results

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents: partly matched. The page confirms no formal harness definition, feature_list.json with one stray tests.json, the JSON-over-Markdown reason, and the git-logs-and-progress-file read, but it also lists a feature-list read that fact 34 omits. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand: matched on header, parameter, tool-call-pending 400, the stop_reason table, the 16,384 limit, usage.iterations, and the supported-model list. https://platform.claude.com/docs/en/build-with-claude/context-editing: matched on header, clear_tool_uses parameters and defaults, clear_thinking default, applied_edits, cache invalidation, and the compaction_control deprecation (the last 2,146 characters were not read). Also checked: https://platform.claude.com/docs/en/build-with-claude/context-windows matched on context rot, model sizes, overflow, and context awareness (Sonnet 4.5 and Haiku 4.5 only). https://code.claude.com/docs/en/agent-sdk/agent-loop.md matched on context sources, compaction controls and limits, but its note that ResultMessage.usage covers only the main loop is missing from resources.md.

## Open items

1. [Should fix] resources.md (and lesson.md line 710, lab.md lines 558, 570, 919, 942) — No key fact covers ResultMessage.usage; lesson Part 5 bullet 'message.usage is your measurement for the whole run'; lab step 14 'Do not assume the usage from the sub run covers the subagent's own requests': The code prints `message.usage` and the lesson makes claims about it, but resources.md has no fact for it. The agent-loop page says: 'The `usage` field covers only the main agent loop. Use `modelUsage`, or `model_usage` in Python, for whole-tree token and cost accounting.' It also says every result carries `total_cost_usd`, `usage`, `num_turns` and `session_id`, and that in Python these are typed optional. So 'whole run' is wrong whenever a subagent is used, and the lab's 'do not assume' is weaker than what the page states. The step 14 comparison of `direct`, `sub` and `sub-vague` by `usage` would show the subagent run as cheaper, which teaches the wrong lesson about cost. FIX: Add a key fact to resources.md from agent-loop.md: ResultMessage carries `usage`, `total_cost_usd`, `num_turns` and `session_id`; `usage` covers only the main loop; `model_usage` gives whole-tree accounting; Python fields are optional, so check for None. In lesson Part 5 change 'whole run' to 'the main agent loop'. In lab step 14 print `getattr(message, 'model_usage', None)` and `total_cost_usd`, and say the plain `usage` excludes subagent requests. Update the step 15 question 3 to compare `model_usage` or `total_cost_usd`.
2. [Minor] resources.md — Key fact 34 (and lesson.md 3.15, section 4 'Step by step: notes across sessions' step 3, quiz.md answer 12, interview.md Q6, lesson section 8 mistake 17): The harness page (opened this round) lists three start-of-session steps: run `pwd`, 'Read the git logs and progress files', then 'Read the features list file and choose the highest-priority feature that's not yet done'. Fact 34 and the dependent text say a session starts by reading git history and the progress file, and leave out the feature-list read. The exact command `git log --oneline -20` was not in the page text I received, so it should be shown as an example. A round 2 item asked for this correction and it is still open. FIX: Reword fact 34 to: 'Each coding session starts by running pwd, reading the git logs and progress files, then reading the feature list and choosing the highest-priority unfinished feature. The sample session uses `git log --oneline -20`.' Align lesson 3.15, section 4 step 3, quiz answer 12, interview Q6 and mistake 17 so the feature list is read too.
3. [Minor] lesson.md — 3.16 'Defining a subagent' ('The fields are:') and the bullet 'So rules you keep in CLAUDE.md still reach it': The AgentDefinition table reads as the full field list, but resources.md fact 38 and the subagents page list more fields (`mcpServers`, `permissionMode`, `initialPrompt`, `autoCompactWindow`, `omitClaudeMd`). The CLAUDE.md bullet leaves out the `omitClaudeMd` exception that fact 38 records. Both were round 2 items and are still open. FIX: Change 'The fields are:' to 'Fields used in this lesson include:' and add a line that the page lists more. Add '(unless the agent sets `omitClaudeMd`, a TypeScript-only field)' to the CLAUDE.md bullet.
4. [Minor] lab.md — Cost section, bullet 'Added 2026-11, steps 11 to 15': It says Step 11's 'largest prompts are on the order of 100,000 input tokens each'. The code's default `SIZES = (50, 800)` gives prompts of roughly 25k tokens at most. About 100k appears only if the learner adds 2500 lines. The cost note does not match the code as given. This was round 2 item 4 and is still open. FIX: Say the default sizes stay under about 30k input tokens per request, and that adding 2500 lines raises each request to roughly 75k to 100k.
5. [Minor] solution.md — Part C heading 'how the three faults relate to the lab': The heading says three faults but the table has four rows, and debug.md says 3 + 1 faults. This was round 2 item 3 and is still open. FIX: Rename the heading to 'how the four faults relate to the lab'.
6. [Minor] resources.md — Key fact 10 (Agent SDK context sources, tool definitions row) and lesson.md 3.2 table 'MCP tool definitions' row: The page says tool definitions load on demand for 'MCP tools and other built-in tools, which tool search defers by default', and that every schema loads upfront in some configurations (when tool search is off or has fallen back). The fact and the lesson table cover only MCP tools and give no exception. This is a small overstatement. FIX: Reword to 'on demand for MCP tools and other built-in tools through tool search; upfront if tool search is off or has fallen back'.
7. [Minor] resources.md — Section 2 'Setup facts', bullets on `ANTHROPIC_API_KEY` and `anthropic-version: 2026-10-21`: Both are attributed to the context-editing page. I could not confirm them there, because the fetched text I read has no cURL sample. Both are confirmed on the compaction-on-demand page, whose cURL shows `x-api-key: $ANTHROPIC_API_KEY` and `anthropic-version: 2026-10-21`. The attribution may be wrong. FIX: Cite the compaction-on-demand page for both, as section 4 already does for the version header.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.1-context-engineering/resources.md with all 8 sections and 29 key facts. TOPICS.md has no note naming 8.1.

Could not verify:
- The tails of the context-editing and compaction-threshold pages were cut off.
- Several related pages were not opened: keep-recent-turns, background compaction, task budgets and the Agent SDK quickstart.
- The exact `pip install claude-agent-sdk` command was not seen on an official page.
- Pricing was not opened.
- No code was run.
- Whether the `PreCompact` hook can block compaction rests only on conflicting third-party reports.
- The engineering article was read through a summary.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.1-context-engineering/lesson.md

Missing from the brief (listed in the lesson, not filled from memory):
- Reference code for trimming tool results. Part 2 is the team's own plain Python, labelled as such.
- A full Python call for context editing.
- Python access to `compact_boundary` subtype and `applied_edits` (`getattr` used).
- How to trim built-in tool output in an SDK agent.
- Pricing; compaction's effect on the cache.

Unsure: the Part 4 compaction sample is about 37 lines after condensing the reference; whether 2,500 tokens triggers on Sonnet 5.5 is untested. No TOPICS.md note names 8.1.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.1-context-engineering/. No TOPICS.md note names 8.1. Nothing was run.

Gaps from the inputs:
- The lesson never shows how to continue a tool loop after compaction. The exercise adds a "Continue the task from the summary." user message and labels it an assumption.
- Python access to `context_management` and the `compact_boundary` subtype is unconfirmed, so the lab prints `getattr` results and says so.
- The lab's clearing values are scaled down and may be rejected. It says to use the lesson's values then.
- No prices are given.
- `pip install claude-agent-sdk` is inferred from the package name.
