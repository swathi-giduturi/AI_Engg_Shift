# Review — 8.8 Agent-driven retrieval: giving the agent a search tool instead of a fixed pipeline

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 5 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md: Section 4, step 8 (line 349) still says the run ends in one of only two ways: success or a cap. It leaves out error_during_execution and the connection or process failure that ends with an exception and no ResultMessage, which section 3.7 and the agent-loop page both describe. FIX: Reword step 8 to list success, the caps (error_max_turns, error_max_budget_usd), error_during_execution, and an exception with no ResultMessage on a connection or process failure (see 3.7). Cite agent-loop.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lab.md: Step 1 GOLDEN set and Step 5: every 'multi' question is a compound question that independent searches can answer. The learner never sees a real two-hop chain, where the answer to search 1 is needed to write query 2, or the typical failure of stopping after hop 1. FIX: Add one two-hop item, for example the chunk 'Order 4411 contained the Model X laptop' with a warranty question about order 4411. In step 5, have the learner check in SEARCH_LOG whether query 2 used a fact from result 1.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md: Section 3.10, 'Clarify' bullet: it does not say how to keep only the AskUserQuestion built-in (tools=["AskUserQuestion"], fact 27). It also does not say that how a headless single-shot query() run answers the question was not verified. FIX: Add one sentence on tools=["AskUserQuestion"] (fact 27), and say that clarify is a design to test, not a recipe, because headless answer delivery was not verified.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/solution.md: Part 1, '`run_once` and the row (R3)', third bullet (line 215) still hedges with 'If your SDK version does that...'. Lesson 3.7 now cites the agent-loop page, which documents that a single-shot query() yields the error result and then raises. FIX: Say that the agent-loop page documents that a single-shot query() yields the error ResultMessage and then raises (for example 'Reached maximum number of turns'), and tell the learner to confirm this on their installed version.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md: Section 3.7, agent-loop paragraph: it leaves out the page's caveat that after a session crash the final error_during_execution result may have zeroed cost fields and a null stop_reason. A learner could then average those zero costs as real. FIX: Add: 'After a session crash the final error_during_execution result may carry zeroed cost fields and stop_reason null (agent-loop), so do not average those costs as real.'

## History

### deepening pass, 2026-11-27 (superseded)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 13 run, 9 passed, 0 reported failures before fixes; not run: 4 blocks were only py_compiled, not run. Two are live or paid (lesson.md:529 Part 4 trajectory snippet, lab.md:757 Step 13 Part B poison run) and were not executed. Two are fragments that depend on names from other snippets (lesson.md:492, lab.md:695), which the lab marks "Not run here". debug.md has no Python block under a tagged heading (Symptom 4 is prose), so it contributed no block. Support files were supplied from untagged lab Step 1 (corpus.py) and the tagged solution Part 3 reference (harness_b.py). Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/code-check.md under "## Deepening run (2026-11-27)". Scratch copies and results are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.8/.
- Links checked: https://code.claude.com/docs/en/agent-sdk/agent-loop: matched. The page confirms the turn definition and the 'count each turn with tool calls, plus one for the final text-only response' rule. It confirms that a single-shot query() yields the result and then raises with 'Reached maximum number of turns', and that connection failures yield no result. It also confirms the error_during_execution meaning, the budget headroom rule, readOnlyHint parallelism, that tool search defers MCP schemas, 'Every tool definition takes context space', AskUserQuestion, the stop_reason values and the advice to use model_usage for whole-tree accounting. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools: matched. The page confirms the four tool_choice options and that `any`/`tool` return a 400 on Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1 and Mythos 5.1. It confirms that manual extended thinking rejects any/tool, that there is no natural-language lead-in, that a forced call skips thinking, and that changing tool_choice invalidates the cache. It also confirms 'extremely detailed descriptions' with 3-4 sentences, consolidating with an action parameter, namespacing, the input_examples 400 error and its ~100/~200 token cost, and the name regex. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks: matched. The page confirms the indirect-injection definition, putting untrusted content only in tool results, the untrusted_content_policy text, JSON-encoding ('cannot close a quote or tag'), not putting your own instructions in tool results, least privilege, screening with Claude Haiku 5.5 using output_config json_schema with injection_suspected and additionalProperties false, treating a refusal as a flag, and red-teaming.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/solution.md — Part 2, Fault 1, 'Proof.' paragraph: The expected output for the half-fixed state is wrong. It says that with only the success filter removed, 'the raise reaches the batch loop, so `n` is 2 and `capped` is 0'. In repro.py scenario 1 the batch loop always appends a row: on an exception it appends a new_row placeholder. So the agent group still has 3 rows. `n` is 3, `capped` is 0 and `cost_usd` is 0.02, the mean of the two successful runs, because the placeholder's cost is None. A learner who checks their intermediate state against this line will get a contradiction. FIX: Change it to: 'With only the filter removed, `python repro.py 1` still loses the capped row: `n` is 3, but the capped run is a `no_result` placeholder, so `capped` is 0 and `cost_usd` is 0.02.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md — Section 4, 'Step by step', step 8 ('The run ends in one of two ways'): This contradicts the added section 3.7 and the agent-loop page. A run can also end with `error_during_execution`, and a connection or process failure ends it with no ResultMessage at all (only an exception). The old step 8 still names only success and the two caps. FIX: Reword it as: 'The run ends in one of several ways: `success`; a cap (`error_max_turns`, `error_max_budget_usd`); `error_during_execution`; or, on a connection or process failure, an exception with no ResultMessage (3.7).' Cite agent-loop.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lab.md — Step 1 GOLDEN set; Step 5: The deepened lesson (3.12, section 4 'Inside the loop', and the production concern 'Test set design') teaches true two-hop questions, where the answer of search 1 is needed to write query 2. But every lab and exercise 'multi' question is a compound question that one or two independent searches can answer. So the learner never sees a multi-hop chain or its typical failure, where the agent stops after hop 1. Lab step 11 only simulates the turn count. FIX: Add one real two-hop item to the lab data, for example a chunk 'Order 4411 contained the Model X laptop' plus a question 'Is the laptop in order 4411 under warranty after water damage?'. In step 5, ask the learner to check in SEARCH_LOG whether query 2 used a fact from result 1.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md — Section 3.10, 'Clarify' bullet: It says `AskUserQuestion` is the clarify route, and that `tools=[]` removes it. It does not say how a learner would keep only that built-in, which resources fact 27 documents (`tools=[...]` with only the listed built-ins). It also does not say that how a headless `query()` run answers the question was not verified. The clarify route stays one line with no example or failure mode, although the gap is honestly flagged ('We found no official page...'). FIX: Add one sentence: `tools=["AskUserQuestion"]` keeps only that built-in alongside your MCP tool (fact 27). How a single-shot `query()` with no user delivers the answer was not verified, so treat clarify as a design to test, not a recipe.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/solution.md — Part 1 reasoning, '`run_once` and the row (R3)', third bullet: This bullet still hedges: 'The custom-tools page says ... If your SDK version does that on error_max_turns or error_max_budget_usd'. The deepened lesson (3.7) now cites the agent-loop page, which documents that a single-shot query() yields the result and then raises on an error result. This is an old/new inconsistency in tone, not a factual error. FIX: Change it to: 'The agent-loop page documents that a single-shot query() yields the error ResultMessage and then raises (for example "Reached maximum number of turns"); confirm on your installed version.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md — Section 3.7, added agent-loop paragraph: The paragraph says every subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`, so cost can be recorded for a capped run. It leaves out the agent-loop page's caveat: after a session crash, the final `error_during_execution` result may have zeroed cost fields and a null `stop_reason`. A learner could then average a zero as a real cost. FIX: Add: 'After a session crash the final `error_during_execution` result may carry zeroed cost fields and `stop_reason` null (agent-loop), so do not average those costs as real.'

### Audit gaps still open

None.

### Notes

- Researcher: resources.md for 8.8 updated (path: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/resources.md). Added section 1A (about 60 facts A1-J9), setup, samples F-H, resources, advice and could-not-verify. All headings are marked "(added 2026-11, deepening)". One existing fact (29) was corrected.

Audit bullets:
- Query decomposition / multi-hop: PARTLY VERIFIED. The loop mechanism is documented. No official page teaches decomposition.
- Corrective RAG, Self-RAG: PARTLY VERIFIED. Abstracts only; the full papers were not read.
- Adaptive routing (answer / search / clarify): PARTLY VERIFIED. Adaptive-RAG abstract, plus the web-search "when Claude searches" list and `AskUserQuestion`.
- Multiple tools and agent-chosen filters: VERIFIED for tool-definition rules. The filter mapping is my suggestion.
- Hosted web_search / web_fetch and search_result blocks: VERIFIED. The Agent SDK cannot return `search_result` blocks (my inference from the documented handler block types).
- Forcing tool use: VERIFIED. `tool_choice` any/tool returns 400 on Sonnet 5.5 and Opus 5.5. No Agent SDK equivalent was found.
- Trajectory evaluation: VERIFIED (Anthropic eval article).
- Prompt injection via retrieved content: VERIFIED.
- Shallow: "turn" definition: VERIFIED.
- Shallow: capped runs raise: VERIFIED. Single-shot `query()` yields the result, then raises.
- Shallow: SDK `system_prompt` option: VERIFIED.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md and cheatsheet.md. Nothing has been run.

Closed all audit items (sections 3.6-3.16, flow steps, Part 4 code, mistakes 14-22, explain-it-back prompts 4-6, sources). The old "not verified" statements are replaced: turn definition and cap arithmetic, capped runs raise, system_prompt.

Not found in the brief, stated plainly in the lesson:
- No way to force a tool in the Agent SDK.
- No official page on decomposition or "clarify" routing.
- CRAG, Self-RAG and Adaptive-RAG: abstracts only.
- The AssistantMessage and ToolUseBlock imports in Part 4.
- Whether ToolSearch uses a turn.

code-check.md and CODE_CHECK.md: I read only code-check.md, which lists no failures, so I made no fixes. I did not read the CODE_CHECK.md rows (Grep was disabled).
- Practice Builder: Extended the 8.8 practice files for the deepening, in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/. No code was run.

- **lab.md:** steps 11-14 cover cap arithmetic, trajectory metrics, the enum filter, the poisoned chunk and the same-setting rule for `search_result` blocks. Steps 11, 12, 14 and 13A run offline with expected output shown. 13B is optional and costs about $3 at the cap.
- **exercise.md:** Part B (`harness_b.py`, `check_part_b.py`).
- **debug.md and solution.md:** fault 4, an off-by-one `max_turns`. The debug task now has 4 planted faults.
- **rubric.md, quiz.md, interview.md:** rubric items M14-M18 and Q11-Q14, quiz questions 11-16, interview questions 6-9.

`code-check.md` listed no failures, so nothing was fixed. The audit section was not read because Grep was disabled. I took the work list from the already-deepened lesson.md and resources.md.

lesson.md Part 4 uses topics like `"shipping"` with `startswith` on `ship-01` chunk ids. That never matches. I did not edit lesson.md; the lab works around it.


## Current status (deepening pass, 2026-11-27)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 13 run, 9 passed, 0 reported failures before fixes; not run: 4 blocks were only py_compiled, not run. Two are live or paid (lesson.md:529 Part 4 trajectory snippet, lab.md:757 Step 13 Part B poison run) and were not executed. Two are fragments that depend on names from other snippets (lesson.md:492, lab.md:695), which the lab marks "Not run here". debug.md has no Python block under a tagged heading (Symptom 4 is prose), so it contributed no block. Support files were supplied from untagged lab Step 1 (corpus.py) and the tagged solution Part 3 reference (harness_b.py). Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/code-check.md under "## Deepening run (2026-11-27)". Scratch copies and results are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.8/.
- Links checked: none

### Open items

None.

### Audit gaps still open

None.

### Notes

- Researcher: resources.md for 8.8 updated (path: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/resources.md). Added section 1A (about 60 facts A1-J9), setup, samples F-H, resources, advice and could-not-verify. All headings are marked "(added 2026-11, deepening)". One existing fact (29) was corrected.

Audit bullets:
- Query decomposition / multi-hop: PARTLY VERIFIED. The loop mechanism is documented. No official page teaches decomposition.
- Corrective RAG, Self-RAG: PARTLY VERIFIED. Abstracts only; the full papers were not read.
- Adaptive routing (answer / search / clarify): PARTLY VERIFIED. Adaptive-RAG abstract, plus the web-search "when Claude searches" list and `AskUserQuestion`.
- Multiple tools and agent-chosen filters: VERIFIED for tool-definition rules. The filter mapping is my suggestion.
- Hosted web_search / web_fetch and search_result blocks: VERIFIED. The Agent SDK cannot return `search_result` blocks (my inference from the documented handler block types).
- Forcing tool use: VERIFIED. `tool_choice` any/tool returns 400 on Sonnet 5.5 and Opus 5.5. No Agent SDK equivalent was found.
- Trajectory evaluation: VERIFIED (Anthropic eval article).
- Prompt injection via retrieved content: VERIFIED.
- Shallow: "turn" definition: VERIFIED.
- Shallow: capped runs raise: VERIFIED. Single-shot `query()` yields the result, then raises.
- Shallow: SDK `system_prompt` option: VERIFIED.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md and cheatsheet.md. Nothing has been run.

Closed all audit items (sections 3.6-3.16, flow steps, Part 4 code, mistakes 14-22, explain-it-back prompts 4-6, sources). The old "not verified" statements are replaced: turn definition and cap arithmetic, capped runs raise, system_prompt.

Not found in the brief, stated plainly in the lesson:
- No way to force a tool in the Agent SDK.
- No official page on decomposition or "clarify" routing.
- CRAG, Self-RAG and Adaptive-RAG: abstracts only.
- The AssistantMessage and ToolUseBlock imports in Part 4.
- Whether ToolSearch uses a turn.

code-check.md and CODE_CHECK.md: I read only code-check.md, which lists no failures, so I made no fixes. I did not read the CODE_CHECK.md rows (Grep was disabled).
- Practice Builder: Extended the 8.8 practice files for the deepening, in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/. No code was run.

- **lab.md:** steps 11-14 cover cap arithmetic, trajectory metrics, the enum filter, the poisoned chunk and the same-setting rule for `search_result` blocks. Steps 11, 12, 14 and 13A run offline with expected output shown. 13B is optional and costs about $3 at the cap.
- **exercise.md:** Part B (`harness_b.py`, `check_part_b.py`).
- **debug.md and solution.md:** fault 4, an off-by-one `max_turns`. The debug task now has 4 planted faults.
- **rubric.md, quiz.md, interview.md:** rubric items M14-M18 and Q11-Q14, quiz questions 11-16, interview questions 6-9.

`code-check.md` listed no failures, so nothing was fixed. The audit section was not read because Grep was disabled. I took the work list from the already-deepened lesson.md and resources.md.

lesson.md Part 4 uses topics like `"shipping"` with `startswith` on `ship-01` chunk ids. That never matches. I did not edit lesson.md; the lab works around it.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/agent-sdk/custom-tools - matched (tools=[], tool search default, readOnlyHint, single-shot query() raises, handler errors, in-process server). https://www.anthropic.com/engineering/multi-agent-research-system - matched (static RAG, 4x and 15x, 'burn through tokens fast', short broad queries, overly long queries, scaling rules, 3-10 calls). https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents - matched (pre-inference retrieval, lightweight identifiers, runtime exploration slower, dead-ends, hybrid, decision boundary). Also opened and matched: building-effective-agents, writing-tools-for-agents, the tool-use overview (Sonnet 5.5 at 286 tokens), PyPI (0.2.189, 2026-11-25) and the Python reference, which matched except for the omitted 'prefer model_usage' sentence in item 1.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/resources.md (fact 31) and lesson.md section 3.7; also lab.md step 4 (fill_row) and exercise.md R3 — resources.md fact 31; lesson.md 3.7 bullet on model_usage; lab.md Step 4 `tokens=sum(usage...)`; exercise.md R3: The Python reference page says of `usage`: 'covers the main agent loop only and excludes subagent and other nested or auxiliary model calls ... Prefer `model_usage` for token and cost accounting.' Resources and lesson quote the first half and the 'estimate' warning but leave out the page's advice to prefer `model_usage` for accounting. The lab and exercise then build the 'Total tokens' column, a headline measure of the comparison, from `usage` alone. The lab asks the learner to look up what `model_usage` means, but never says the docs recommend it for token counts. The lesson also never says that tool-search or other internal calls might be missing from `usage`. FIX: Add the page's 'Prefer model_usage for token and cost accounting' sentence to resources fact 31 and lesson 3.7. In lab step 4, also record the sum of `model_usage` token counts, or at least print `model_usage`, and tell the learner to report which of the two they used. Compare `usage` with `model_usage` in step 3 or 10. Do the same in exercise R3, or state clearly that the exercise deliberately uses `usage`.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/debug.md — `buggy_compare.py`, `ask_agent` and `ask_pipeline`: The task says there are exactly 3 faults, but the code has an unplanted fourth defect. The agent loop has no `try/except` around `async for`, although lesson section 3.7 and the custom-tools page say a single-shot `query()` can raise after an error result. `ask_pipeline` also has no `max_turns`, which is fine. The agent and pipeline prompts differ: the pipeline prompt lacks 'If the documents do not contain the answer, say so'. `fill_row` divides `duration_ms` with no None guard. A careful learner may count these as extra faults, and solution.md does not mention them. FIX: Either add `try/except Exception` to the buggy `ask_agent` so the code matches the lab, or add a line in solution.md saying that the missing try/except is a known, unplanted simplification and that the fix is covered in lab step 4.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/debug.md — intro line 'Each one matches a common mistake covered in lesson.md', and the expected-output table row for scenario 2: The intro tells the learner the faults map to lesson mistakes, and the expected-output table gives 'cost_usd of about 0.0433' and 'matches a tool the server really exposes'. This points fairly directly at the answers, though it does not give them away. FIX: Remove the sentence linking the faults to lesson section 8, since task step 4 already asks for that mapping afterwards. Soften the scenario 2 row to 'allowed_tools is correct for this server'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md — section 3.6: It says 'you set two caps', then lists `max_turns`, then a long paragraph about turns, then `max_budget_usd`. The second bullet looks detached from the first, so the list reads as one cap. FIX: Move the paragraph about what a turn means below both bullets, so the two caps sit together.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/review.md — header and notes: The record is stale. It says status NOT REVIEWED, 1 review round, and that resources.md has 28 key facts, but resources.md now has 32. It also says `ToolAnnotations` was 'described, not coded', while the lesson now codes it. FIX: Update the status, round count and fact count when the topic is marked reviewed.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/resources.md with all 8 sections and 28 key facts.

Could not verify:
- The 8.7 lesson.md did not exist, so its names are unconfirmed.
- The last 65,705 characters of the Agent SDK Python reference page were not read.
- No benchmark of agentic retrieval against a fixed pipeline was found.
- The Sonnet 5.5 price was not opened.
- `pip install anthropic` and the `ANTHROPIC_API_KEY` behaviour were carried over from the 2.2 brief, not re-opened.
- How the Agent SDK authenticates is unconfirmed.
- The code samples were copied, not run.
- WebFetch returns summaries, so quoted phrases may differ slightly from the page wording.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md

Missing from brief (listed in the lesson, not filled from memory):
- 8.7 function names; `retrieve` is a placeholder with a built-in fallback corpus.
- How to read tokens/cost for the fixed pipeline's direct model call.
- SDK system-prompt option, so instructions sit in the prompt.
- `ToolAnnotations` import/call form; described, not coded.
- Meanings of `duration_api_ms`, `model_usage`, a "turn", and `result` on error subtypes.
- SDK authentication.

Unsure: `max_turns=8` and `max_budget_usd=0.50` are our own starting values; maturity labels on the alternatives table rows are our reading.
- Practice Builder: Wrote rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.8-agentic-retrieval/. lab.md, exercise.md, debug.md and solution.md were already there. I read them and found they match lesson.md and resources.md, so I kept them unchanged. Nothing was run. Open gaps are the ones the lesson already lists:
  - 8.7 function names are unconfirmed, so the lab uses a fallback corpus and a keyword `retrieve`.
  - Model prices were not opened, so cost is given as a ceiling.
  - Agent SDK authentication was not confirmed, so the lab defers to the 6.2 setup.
