# Review record — 8.2 Memory: within a task, across sessions, and what should never be stored

- Status: PASS
- Review rounds: 4 (blocker fix review 2026-11; round number from its item 1)
- Open items: 0 (Blockers: 0; the one item of the blocker fix review was closed in the records check on 2026-11-26, see the end of History)
- Links checked by reviewer: Not listed in the blocker fix review (2026-11); its item 1 says fact 20 was re-checked against the Anthropic article. The round-3 list is under History.

## Open items

None.

## History

Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: LINKS CHECKED: (1) https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool matched. The sensitive-data sentence, the \"Memory lives entirely in your application\" sentence, the system-prompt text, the view formats, all error strings, the 16,000-character and 999,999-line limits, ZDR eligibility and the context-editing wording all agree. (2) https://docs.langchain.com/oss/python/concepts/memory matched. The \"analogy isn't perfect\" sentence, the procedural \"model weights, agent code, and agent's prompt\" text, the semantic and episodic definitions, thread-scoped checkpoints, the profile and collection caveats and the background-write wording are all on the page. (3) https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents mostly matched. The \"This allows agents to build up knowledge bases...\" sentence follows the memory-tool sentence, as the lesson says. One mismatch: the page has no \"that are\" in \"writes notes persisted to memory\". I also opened https://code.claude.com/docs/en/memory (200 lines or 25KB, memory types, cleanupPeriodDays exclusion, \"aren't enforced configuration\" and PreToolUse all matched) and the Python SDK example basic.py (system prompt lines, claude-sonnet-5-5 and the context-management beta header matched; the constructor is called with no argument).

#### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/resources.md — Key fact 20 (and the matching quotes in lesson.md section 1 and section 3.2): The quoted phrase "regularly writes notes that are persisted to memory outside of the context window" does not match the Anthropic article. I opened the page twice. Both times it read "the agent regularly writes notes persisted to memory outside of the context window", with no "that are". The words are inside quotation marks and attributed to the page. The other quotes in that fact ("allows the agent to track progress across complex tasks", "reference previous work without keeping everything in context") matched. FIX: Change the quoted text in fact 20 and in lesson.md sections 1 and 3.2 to the page's wording, "regularly writes notes persisted to memory outside of the context window". Or remove the quotation marks and paraphrase.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/lesson.md — Cost note at the top, and Section 7 "Limits" (PreToolUse hook line), Section 3.8 ("few-shot examples"), Section 6 ("CLAUDE.md"): The cost note ends with a citation to the memory-tool page. That page says nothing about cost, or about local files costing nothing, so the citation overstates what the page supports. Separately, "PreToolUse hook" (pointer to 4.4, which is not a listed prerequisite), "few-shot examples" and "CLAUDE.md" are used without a short definition. This breaks the from-zero check, because only 6.3 and 8.1 are listed prerequisites. FIX: Drop the page citation from the cost sentence and mark it as this lesson's note. Add a one-line gloss for each of the three terms at first use. For example, a few-shot example is a worked example placed in the prompt; CLAUDE.md is Claude Code's file of standing instructions; a PreToolUse hook is code that runs before a tool call and can block it.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/quiz.md — Intro and "Pass mark" line: The pass mark says "8 out of 10, with questions 6 to 10 answered in full sentences", but the quiz now has 13 questions. Questions 11 to 13 are not covered by the pass rule. FIX: State the pass mark for all 13, for example "10 out of 13, with questions 6 to 10 and 13 in full sentences".
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/review.md — Header block (Status, Review rounds, Open items): The record is stale. It says "NOT REVIEWED" at the top and "NEEDS FIX (blockers open)" in the extension section. The round-2 items have since been fixed: the "analogy isn't perfect" quote is now in resources.md fact 30, rubric M18 now says 3j, 3k, 3m, and the procedural wording is corrected. A reader cannot tell what is open. FIX: Update the status, round count and open items after this round, and list the Should fix item above as the open item.

(Items 1 to 4: resolved, as recorded in item 1 of the blocker fix review below.)

#### Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/resources.md with 29 key facts and all eight sections. I found no note in TOPICS.md that names 8.2.

Could not verify:
- `BetaAbstractMemoryTool` method names and the `BetaLocalFilesystemMemoryTool` constructor defaults.
- Whether the Agent SDK exposes the API memory tool.
- The context-editing and compaction pages, which I did not open.
- Model pricing.
- The `claude-agent-sdk` version today; I took it from the 6.1 brief and did not re-open PyPI.
- 6.3 and 8.1 lesson files, which do not exist yet.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/lesson.md (Emerging; three unchanged reference samples).

Missing from brief: `BetaAbstractMemoryTool` method names, so no hand-written handler or path-check code is shown (prose only); model pricing; context editing and compaction pages; whether the Agent SDK exposes the memory tool.

Unsure: 6.3 and 8.1 have no lesson.md, so names are unmatched. The three-layer split, memory poisoning, never-store list and the three-run restart procedure are team advice, labelled as such. Statement that resume grows context is team advice, not docs.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. Nothing was run.

Gaps from the inputs:
- The method names of `BetaAbstractMemoryTool` were not verified, so the exercise has the learner write their own handler and avoids the SDK helper classes.
- Where the lab's `BetaLocalFilesystemMemoryTool` stores its files was not verified, so lab steps that depend on it are hedged.
- Model pricing was not read, so no cost figures are given.
- The 6.3 and 8.1 lessons did not exist, so I matched names from the TOPICS.md rows.
- The exercise's secret-redaction patterns and its date/source rule are content-team design, labelled as such.
- TOPICS.md notes name no changes for 8.2.

---

### Blocker fix review — 8.2 (2026-11)

- Status: PASS with minor items
- Open items: 1 (Blockers: 0)

#### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.2-agent-memory/review.md: The header has been updated to 'USABLE, round 3', but the 'Open items' list still shows all four items as open. Items 1 to 3 are now fixed: fact 20 and lesson.md lines 21 and 54 now quote 'notes persisted' as the page has it (re-checked against the page); lesson.md line 7 now says the cost note is the lesson's own; glosses were added for few-shot examples, CLAUDE.md and PreToolUse; the quiz pass mark is now 10 out of 13. FIX: Mark items 1 to 4 resolved. Set Open items to 0 and Status to PASS. Add round 4.

#### Records check (2026-11-26)

Added when this record was tidied. It is a check of this file only, not a new content review.

- Item 1 above is closed. Its FIX has been applied: items 1 to 4 of the earlier record are marked resolved, round 4 is recorded, and Open items is 0.
- Status in standard form: PASS. No open items remain.
