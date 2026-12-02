# Review — 11.2 Model selection: matching each step to the cheapest model that still passes

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 3
- Open items: 3 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lesson.md: Section 6, table 'What happens with thinking: {"type": "disabled"}', Sonnet 5.5 row reads 'Uses between_tools instead of "disabled"; 400 at xhigh / max', which implies 'disabled' works on Sonnet 5.5 below xhigh. The thinking page and lesson 3.11 say 'disabled' returns 400 on Sonnet 5.5 at every effort level. FIX: Change the cell to: 'Rejected with a 400 at every effort level. Use between_tools instead, which works at high effort or below and returns 400 at xhigh or max.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/solution.md: Part 3, stats.py Reasoning, bullet 'Identical lists give a zero-width interval' suggests 'wilson on the candidate's own pass rate' as a cross-check. Lesson Part 3 rejects a pooled-run Wilson fallback as optimistic (mistake 16). FIX: State that any Wilson check must use per-case outcomes (cases at 100% out of total cases), not pooled runs, and is a rough bound, never a pass. Or drop the Wilson suggestion and keep the rule of three and 'add hard cases'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/review.md: The review record still lists items that this round has closed (items 1-3 of the current block), so a later reader cannot tell what is open. FIX: Orchestrator updates review.md after this round: mark items 1-3 closed and carry forward the open Minor items.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 26 run, 15 passed, 3 reported failures before fixes; not run: Not executed (7 samples). Lesson Part 3 (interval.py): statsmodels not installed in the venv and installing is not allowed; py_compile OK. Lesson Parts 4 and 5: use the live Anthropic client; py_compile OK only. Lesson Part 6: fragment, py_compile SyntaxError ('return' outside function) by design. Solution Part 4 fragments: fault 4 and fault 6 py_compile OK, fault 5 IndentationError (indented fragment); counted as fragments. Named failure (debug.md Part 1 compare.py, code-check row 8) was run against an offline mock SDK and fails with the 400 'temperature' error debug.md describes, so it is a PASS as designed (mock only, live API not called). Counts: 26 samples = 14 offline PASS + 4 offline FAIL (lab 13, lab 14, solution stats.py and test_stats.py) + 1 named failure PASS as designed + 7 not run. The debug Part 2 fixed variant (three fixes assembled by me) matched the solution text. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/code-check.md under '## Deepening run (2026-11-27)'. Per-block run folders and results.json: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.2/.
- Links checked: 1) https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool: MATCHED on the tool type, beta header, parameters (max_uses, max_tokens minimum 1024, caching shape), the pairing rule, the Sonnet 5.5 executor's valid advisors, the list of executors that reject tool/any, non-streaming, the redacted results, usage.iterations billing and availability. One mismatch: the page also says 'Adaptive thinking supports forced tool use', which contradicts the topic's claim that this was 'not found' (item 3). The ~1,000-token definition overhead is confirmed on the optimizing page, not on this one. 2) https://platform.claude.com/docs/en/api/models/list: MATCHED on the query parameters (limit default 20, range 1 to 1000; lifecycle up to 3 values), the ModelInfo fields, 'line' with 'do not infer a line from the id', capabilities being 'ModelCapabilities or null', the capability keys, xhigh nullable, the disabled.supported wording and the curl headers (Bearer, 2026-10-21). 3) https://platform.claude.com/docs/en/build-with-claude/thinking: MATCHED on the per-model thinking table for Opus, Sonnet, Haiku 5.5 and Fable 5.2 including 'at high effort or below', thinking tokens billed as output and counting toward max_tokens, and display defaulting to omitted on Claude 5 models. Also opened the optimizing-for-cost page: MATCHED on the escalation table (about 97%, $0.17 / $0.24; 95.3%, $0.29), 1.7 points at 2.1x cost, Chartography 7 points below, 'Recheck at every model release' and the ~1,000-token advisor definition. The 400 to 700 output-token and three-call break-even figures were not in the first 100,000 characters of either page, so they are unconfirmed, not contradicted.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lab.md — Step 9b, paragraph 'Why the lab is stricter than the lesson's candidate_passes (se == 0)': The old and new parts contradict each other. This paragraph says the lesson's candidate_passes 'falls back to a pooled Wilson bound when se == 0, and so can return a pass', and tells the learner to change the lesson's function to return None. The current lesson.md Part 3 already returns None when se == 0. Lesson section 5 also says the lab's interval_verdict 'has the same se == 0 behaviour as candidate_passes'. A learner reading both files is told opposite things. FIX: Replace the paragraph with one sentence saying the lab's interval_verdict and the lesson's candidate_passes both refuse to give a verdict when se == 0: the lab prints NO VERDICT and the lesson returns None. Delete the instruction to edit the lesson's function.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lab.md — The two 'Adapting to your own step (added 2026-11, deepening)' blocks: one before Step 0, one after Step 12: The same adaptation is written twice, and the two copies disagree. The first assumes run_task returns an object with .output and .usages, and splits 30% held-out with seed 11 using split_cases(). The second assumes run_task returns a tuple (output_text, usages), splits 70/30 with seed 0, and points to step_cost 'from Step 20'. A learner who follows both gets two different DEV/HELD_OUT splits, which breaks the 'split once, never change it' rule both blocks state. FIX: Keep one block, the earlier one, because the text says to read it before step 3. Delete the later block, or reduce it to a pointer to the first. Use one stated return shape for run_task and one split rule (seed and share) everywhere.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lesson.md — Section 3.14, Haiku 5.5 bullet ('Whether any or tool works together with Haiku 5.5 thinking was not found') and the next bullet; echoed in section 10 'Not verified', resources.md fact 57 and section 8, cheatsheet.md line 128, interview.md line 130, solution.md lint reasoning, lab.md Step 18 'Two limits', exercise.md B3 hint: The topic says something is unknown when a page it already cites answers it. The advisor tool page (cited for fact 58) goes on: 'the API returns a 400 invalid_request_error if you enable both. Adaptive thinking supports forced tool use.' Haiku 5.5 thinking is adaptive by default (3.11 table). resources fact 92 (define-tools) also says forced tool_choice gives a response with no thinking block. So the 'not found' statement is wrong as written, and the lint and solution teach it as one of 'two things your lint cannot know'. FIX: In resources.md fact 58, add the advisor page's sentence 'Adaptive thinking supports forced tool use' and the 400 for forced tool use with thinking type enabled. In lesson 3.14, say that forced tool_choice is documented as compatible with adaptive thinking (advisor page) and that the response then starts with the tool call and has no thinking block (define-tools). Update the open-question lines in lesson section 10, resources section 8, the cheatsheet, the interview, the solution lint reasoning, lab Step 18 and the exercise B3 hint. Keep 'confirm with a real call on Haiku 5.5' as the remaining caveat.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lesson.md — Section 6, table 'What happens with thinking: {"type": "disabled"}', Sonnet 5.5 row: The row reads 'Uses between_tools instead of "disabled"; 400 at xhigh / max'. Under a column about sending 'disabled', this implies 'disabled' works on Sonnet 5.5 below xhigh. The thinking page table, and lesson 3.11, say 'disabled' returns 400 on Sonnet 5.5 at every effort level. The xhigh/max limit belongs to between_tools. FIX: Change the cell to: 'Rejected with a 400 at every effort level. Use between_tools instead, which works at high effort or below and returns 400 at xhigh or max.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/solution.md — Part 3, stats.py Reasoning, bullet 'Identical lists give a zero-width interval': The solution suggests using 'wilson on the candidate's own pass rate' as a cross-check. Lesson Part 3 now explicitly rejects a Wilson fallback on the candidate's pooled pass rate, because it pools runs as if they were independent and is optimistic (mistake 16). The two files give different advice. FIX: Add that the Wilson check must use per-case outcomes (for example, the number of cases at 100% out of the number of cases), not pooled runs, and that it is a rough bound, never a pass. Or drop the Wilson suggestion and keep the rule of three and 'add hard cases'.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/review.md — Open items 1 to 9: The review record lists items that the deepening has since closed. Examples: forced tool_choice is now sourced in 3.14, Step 8 now shows the stop_reason edit, and the max_tokens warning now covers every model. A learner or a later reviewer cannot tell what is still open. FIX: The orchestrator should update review.md after this round: mark the closed items as closed and add this round's items.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/resources.md. Facts 28-84 added in sections 1b-1j, plus setup, reference code D-F, versions, 12 resources, maturity and advice. Closed the old "forced tool use unverified" note in section 8.

Audit bullets:
- Routing/cascades: PARTLY VERIFIED. Escalation by effort and the advisor pattern are verified. No measured model-to-model cascade was found.
- Statistics: VERIFIED. The "unworkable at 3x3" claim is my own arithmetic, in section 7.
- Latency: PARTLY VERIFIED. Relative labels, TTFT/OTPS definitions, a timing sample and fast mode are in. No per-model numbers exist in the docs.
- Per-model tool_choice: VERIFIED for Opus 5.5 and Sonnet 5.5, with the exact 400 message. Haiku 5.5 is only implied. Thinking combined with forced tool_choice on Haiku is unknown.
- Thinking as third lever: VERIFIED.
- Models API capabilities: VERIFIED.
- LLM-as-judge: PARTLY VERIFIED. Only the docs' grader patterns are confirmed. Bias and calibration are NOT VERIFIED.
- Fine-tuning/distillation/prompt optimisation: PARTLY VERIFIED. Bedrock distillation and Haiku 5.5 prompt fixes are confirmed. Fine-tuning current Claude 5.x models is NOT VERIFIED. The prompt improver page redirected and is NOT VERIFIED.
- Multi-provider/gateway: PARTLY VERIFIED. Platform model IDs and LiteLLM Router are confirmed. LiteLLM's fallback page was not opened.

Shallow-section bullets:
- 3.6 pass rule: VERIFIED.
- Forced tool use per model (section 6): VERIFIED.
- Pairings (section 7): PARTLY VERIFIED. Advisor tool parameters and sample are confirmed. Orchestrator code is not in the docs read.
- Multi-call tool step prototype (section 5): PARTLY VERIFIED. The timing sample is confirmed. Usage-iterations pricing for multi-call steps is in facts 35 and 38.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/. I did not run any code.

Added, each marked "(added 2026-11, deepening)":
- Concept sections 3.9–3.14: statistics (CIs, paired comparison, sample size), latency (TTFT, TTLT, OTPS, fast mode), thinking as a third lever, routing and escalation, LLM judge, per-model forced tool_choice.
- Architecture: Models API pre-flight check, plus the docs' shadow rollout method.
- Examples: Parts 3–7 (statistics, escalation, judge, timing, multi-call cost).
- Real-world: platform IDs, LiteLLM gateway, shadow rollout.
- Limits: advisor tool detail, prompt fixes, distillation.
- Common mistakes 14–23, explain-it-back prompts 4–6, and new sources.

Replaced the old "not covered" statements. The CODE_CHECK rows showed no real defects in my files.

Still not verified in the sources:
- Model-to-model cascades.
- Judge bias and calibration.
- Distillation of current Claude models.
- The fallback-config page for LiteLLM.

Two things I was unsure of:
- The LiteLLM snippet uses a placeholder model string, since resources.md gives no Claude format.
- The Part 6 timing code is a fragment, copied from the cookbook as given.
- Practice Builder: Extended the 11.2 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/ using Edit only. I did not run any code, so every expected output was worked out by hand.

- lab.md: steps 13-21, all offline, with expected output. They cover Wilson and paired intervals, a mock cascade, judge calibration, a capabilities check, a request lint, latency, multi-call and advisor cost, and a fallback allowlist. I also added a note on Step 1 and new checklist items.
- exercise.md: Part B, covering stats, cascade and lint.
- solution.md: Parts 3 and 4.
- debug.md: Part 2, an offline `decide.py` with 3 new faults (pooled runs, weak escalation checker, forced `tool_choice` carried up to Sonnet).
- rubric.md: Part B items.
- quiz.md: questions 11-17.
- interview.md: questions 6-10.

The lesson and resources already held the new content. I could not read DEPTH_AUDIT.md by search (Grep was disabled), but I read its 11.2 section. The existing code-check.md showed no real defects, so I made no fixes for it.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: Opened all of these, and every key claim checked matched. (1) https://platform.claude.com/docs/en/build-with-claude/effort: matched on defaults, levels, Haiku and Sonnet guidance, thinking-disabled rules, and cache invalidation. (2) https://platform.claude.com/docs/en/about-claude/pricing: matched on prices, the Haiku 5.5 100k tiers, cache multipliers, batch prices, the 286/406 tool-token table with blanks for Opus 5.5 and Sonnet 5.5, and the 30% tokenizer note. (3) https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence: matched on the pairing quotes, the 32% and 4 point figures, the defect-search benchmark, the dependent-chain statement, and the cost code. Also opened and matched: choosing-a-model (except forced tool_choice being only an Opus 5.5 warning), models/overview, api/versioning (temperature, top_p and top_k return 400), develop-tests (quotes and exact-match code), pypi anthropic 2.14.0 on Nov 24 2026 with Python 3.10+, and get-started (ANTHROPIC_API_KEY). The optimizing and develop-tests pages were only read in their first 100,000 characters. Hand arithmetic for all lab and exercise cost checks (0.007, 0.00035, 0.0775, 0.005, 0.0025, 0.0002, 0.07503) was verified correct.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/resources.md — Section 1, fact 19 (last two sentences); echoed in lesson.md section 6 ('Forced tool use ... also needs checking per model') and section 8 mistake 10: The text says forced tool use (tool_choice any or tool) needs checking per model and cites the choosing-a-model page. That page only raises it for Claude Opus 5.5, in its Breaking changes link. Fable 5.2 gets a different warning about system, tools and earlier messages. The page says nothing about Sonnet 5.5 or Haiku 5.5 forced tool use. The claim is widened beyond what the page says. FIX: Reword fact 19 and the lesson sentences. Say the choosing page flags forced tool_choice only for Opus 5.5 and links its breaking-changes page. Say that restrictions for Sonnet 5.5 and Haiku 5.5 were not found on that page. Tell the learner to read each candidate model's own page (the pricing table already shows differing token counts for any/tool) before swapping a step that forces a tool.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lab.md — Intro paragraph 'Use your own step if you can', and Steps 3-5: The roadmap outcome is to move one step of an agent, proven by your own evaluation set. The lab only builds a toy single-call ticket classifier with its own 10 cases. The 'use your own step' route has no instructions. run_config calls the API directly and does not call 11.1's run_task(task_id, trial, prompt) or load a 9.x eval set. A step with tools is never exercised, although the lesson says to sum cost over all calls of such a step. FIX: Add a short 'adapting to your own agent step' block to the lab. It should show how to replace the client.messages.create call in run_config with the learner's 11.1 run_task, how to sum cost_usd over every call in the step, and how to load the 9.x cases as DEV and HELD_OUT. Alternatively, add a small tool-using step to the exercise.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lab.md — Step 0 'Why' ('The brief records SDK version 2.14.0'); lesson.md section 7 ('The brief found no published accuracy'); lesson.md section 10 ('the brief read only the first part'): 'The brief' is internal workflow language. A solo learner does not know what it is, and the sentences read as if they cite a document the learner cannot see. FIX: Replace 'the brief' with 'resources.md' or 'at the time of writing (2026-11-25)'. For example: 'resources.md records SDK version 2.14.0 on PyPI.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lab.md — Step 8 'Empty failure text' paragraph: It tells the learner to 'keep the message in run_config and print message.stop_reason', but the Step 5 code does not keep the message. The failures list stores only (ticket, correct, text). A learner must work out the edit alone. FIX: Show the edit. Append message.stop_reason as a fourth element of the failures tuple in run_config, and print it in the Step 8 loop.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lesson.md — Section 5 Part 2 bullet on max_tokens; lab.md Step 8: The empty-text risk is attributed to Haiku 5.5 alone ('Haiku 5.5 has thinking on by default'). The effort page also says that on Sonnet 5.5 thinking counts toward max_tokens even when not returned. The overview lists Sonnet 5.5 thinking as Adaptive. The warning is incomplete for the baseline model. FIX: Say that thinking tokens count toward max_tokens on both models. Haiku 5.5's 'on by default' wording stays, but the empty-text check applies to every configuration.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lesson.md — Section 1 ('pass rule'), section 3.1 (forward reference to section 5 request_cost/PRICES), section 4 diagram ('held-out'), section 5 bullet naming Likert / ROUGE-L / cosine similarity: Several terms are used before they are defined: 'pass rule' in section 1, 'held-out' in the diagram, and a long parenthetical in 3.1 that names section 5's request_cost and tuple PRICES before the learner has seen them. The grading methods Likert, ROUGE-L and cosine similarity are named but never explained. cache read and usage object rely on 2.6, which is not in the listed prerequisites. FIX: Add one-line plain definitions at first use: held-out, pass rule, and 'Likert/ROUGE-L/cosine similarity are other ways to score text; only exact match is used here'. Move the 3.1 naming parenthetical to the start of section 5. List 2.6 as a needed background topic in section 2.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/debug.md — Symptoms 1-3: The symptoms nearly name the faults. They say 'HTTP 400 ... whichever model', quote the hand-arithmetic price gap, and say 'cannot tell which effort either model ran at'. The line 'Each matches one of the lesson's common mistakes' points the learner at the mistakes list. Little diagnosis is left. FIX: Drop the sentence about the lesson's common mistakes. Drop the explicit 'which effort ran' hint from symptom 3 and the hand-arithmetic figures from symptom 2. Let the learner compute these in task step 3.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/resources.md — Section 6 ('the advisor page notes "Recheck at every model release"'): The advisor guidance is not on a separate page. The quote 'Recheck at every model release, because releases move both the capability gap and the price ratio' is in the Advisor strategy section of the optimizing-for-cost-and-intelligence page. 'Advisor page' misdirects the reader. FIX: Change 'the advisor page' to 'the Advisor strategy section of the optimizing-for-cost-and-intelligence page'.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/review.md — Header (Status NOT REVIEWED, Review rounds: 1, Open items: 0, Links checked: none): The review record is stale. This is review round 3, and the file shows no review activity. FIX: The orchestrator should update the status, round count and open items after this review.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/resources.md with all 8 sections. It has 27 key facts, 3 code samples and 6 resources. TOPICS.md has no note naming 11.2.

Could not verify:
- The 11.1 lesson and the 9.x eval topics do not exist yet.
- The tails of the develop-tests and optimizing-for-cost pages were cut off by the fetch tool.
- I did not open the per-model pages or the Opus 5.5 breaking-changes page, so per-model `tool_choice` limits are only as stated in the effort and choosing-a-model pages.
- No source gives a measured Haiku 5.5 versus Sonnet 5.5 comparison on general agent steps.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/lesson.md

Missing from brief (not filled from memory): 11.1 lesson names and eval-set file names; per-model `tool_choice` restrictions; any measured Haiku-vs-Sonnet accuracy; whether a model swap affects an existing prompt cache; latency-measurement code (lesson defers to 11.1).

Unsure: prerequisites list only 11.1, but the lesson leans on 9.3 and 2.6 through it, and says so. Example step (ticket classification, three made-up cases) and the worked token counts are illustrative, labelled as such. No TOPICS.md note names 11.2. Code not run.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.2-model-selection/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Caveats:
- No code was run.
- resources.md gives no Haiku cache price for prompts over 100,000 tokens. The cost code raises an error in that case instead of guessing.
- Cost estimates ("a few cents") are my own arithmetic from the dated prices and are unverified.
- No 11.1 or 9.x file names exist, so the lab uses a self-contained ticket-classification fallback step.
- No TOPICS.md note names 11.2.
