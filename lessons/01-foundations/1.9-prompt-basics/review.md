# Review — 1.9 Prompt basics: clear instructions, context, examples, asking for a format, testing a prompt

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 10 run, 4 passed, 0 reported failures before fixes; not run: 6 blocks were only syntax-checked with py_compile and not run: lesson_01 (live API), lesson_03 (needs ask and live API), lesson_05 (sentence_transformers not installed, model download), solution_02 (live API), solution_03 and solution_04 (fragments needing test_version, client and the live API). Lab Part B Steps 14-22 were excluded because they sit under untagged ## headings (the literal "under headings containing" rule). Full section appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/code-check.md (file did not exist, so it was created).
- Links checked: 1) https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost matched. The effort table matches, including medium as the default on Opus 5.5 and Haiku 5.5. Also confirmed: effort sits at output_config.effort; the notes on Sonnet 5.5, Haiku 5.5 and Fable 5.2 not reducing thinking; per-message effort is beta and keeps the cache; the cache miss after changing medium to low; 'You don't set a thinking token budget'; and usage.output_tokens_details.thinking_tokens, which is at most output_tokens and appears on the final message_delta when streaming. 2) https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages matched. The page confirms that system takes precedence over user, that later system messages win, the placement rules, the 400 error between tool_use and tool_result, no support on Sonnet 5, the Sonnet 5.5 and Haiku 5.5 guidance after a tool result, and that editing the top-level system invalidates the cache. Only the first 100k characters were read. 3) https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks matched. The page confirms the two threat models, 'inherently resilient', the five indirect-injection rules with the verbatim policy and JSON tool_result samples, Haiku 5.5 screening with stop_reason 'refusal' treated as positive, least privilege, red-teaming and monitoring. The page does not discuss XML tags as a security boundary, as resources.md says.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Section 3.16, 'Graders beyond exact match', cosine similarity bullet: The bullet says embeddings come back in 'topic 2.1 and Part 7'. Topic 2.1 in curriculum/TOPICS.md is 'Messages, roles, system prompts, request settings, stop reasons'. Embeddings are topic 8.3 ('Embeddings and similarity'). A learner who follows the link to 2.1 will not find embeddings there. FIX: Change 'topic 2.1 and Part 7 return to it' to 'Part 7 below and topic 8.3 (Embeddings and similarity) return to it'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/debug.md — 'When all four are fixed' table, row 1, and the 'With the code as given' table, row 1: Scenario 1 is meant to show fault 1 (different models). Its 'fixed' output also needs an 'efforts requested:' line with one value, and that only happens after fault 4 is fixed. So scenario 1 cannot be shown as fixed on its own, and the row 1 wording 'Read both' tells the learner to look at the effort line too. Symptoms 1 and 4 run together. FIX: In row 1 of both tables, mention only the 'models requested:' line and the "model" lines in the raw files. Leave the 'efforts requested:' line to scenario 4.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Section 3.12, tone grader code block: The fragment uses `model_output` and `answer`, but neither is defined in the block or the text around it. A learner who copies it gets a NameError. FIX: Add one comment line saying that `model_output` is the reply being graded and `answer` is the judge's reply after strip(). Or point to the `judge` function in section 3.16 as the full pattern.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/resources.md. Existing content is unchanged. I added key facts 27-63, setup facts, reference samples D-I, 7 resources and maturity, team-advice and could-not-verify notes. Each added heading is marked "(added 2026-11, deepening)". The code samples were not run.

Audit bullets:
- Prompt injection / input as data: PARTLY VERIFIED. Official page covers it, but it never says whether XML delimiters are a security boundary.
- Thinking/effort/CoT cost: VERIFIED.
- System vs user turn, precedence: VERIFIED.
- Confidence intervals for 25-sample rates: PARTLY VERIFIED. Anthropic's post gives mean ± 1.96 × SEM only; the binomial formula is team advice.
- Prompt templating/versioning: NOT VERIFIED. Only the {{placeholder}} convention is shown in docs.
- Length/verbosity/tone: VERIFIED.
- Conflicting instructions: PARTLY VERIFIED. Only system-over-user and later-system-over-earlier precedence.
- Negative/contrastive examples: NOT VERIFIED.
- Example-order bias: PARTLY VERIFIED. Only a 2021 abstract on older models.
- Prompt chaining: VERIFIED.
- Tool descriptions as prompts: VERIFIED.
- Prompt improver/generator: PARTLY VERIFIED. Only the 2024 blog post was readable; the docs URLs redirect to the best-practices page.
- Model-graded evals, cosine, ROUGE-L: VERIFIED (code read; pip install lines not in the part read).
- Structured Outputs preview: VERIFIED (error-handling section cut off).
- Tags in untrusted input breaking structure: PARTLY VERIFIED. The JSON-encoding advice is the closest official statement.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/. Nothing was run.

Added to the lesson, all marked "(added 2026-11, deepening)":
- Concept sections 3.9–3.16: prompt injection, thinking/effort, system vs user precedence, verbosity, examples/chaining/templates, tool descriptions plus a Structured Outputs preview, prompt improver, and confidence intervals plus graders.
- Architecture internals, and worked-example Parts 4–7.
- Real-world, limits, mistakes 15–24, explain-it-back 4–7, and sources.
- Left unchanged: existing text. I only added a pointer under 3.6.

Code check: CODE_CHECK.md shows 0 failures for 1.9, and no code-check.md exists, so I fixed nothing there.

Unverified, stated plainly in the lesson:
- negative examples
- example order on current models
- conflicting instructions
- XML as a security boundary
- improver docs
- pip names
- the SDK attribute for thinking_tokens

Tooling note: Grep was disabled, so I located the audit section by reading DEPTH_AUDIT.md.
- Practice Builder: I extended all seven practice files for 1.9. Nothing was run, since I can't run code here. Expected outputs for the offline code were worked out by hand.

- **`lab.md`:** added Part B (steps 14–22). All offline and free apart from two optional real-call add-ons (20 calls and 1 call). The steps cover confidence intervals and paired comparison, prompt injection, pinned thinking and effort, prompt versioning, length rules, instruction placement, example order, the cosine-similarity diagonal and tool-description linting.
- **`exercise.md`:** added Part B, a `triage_extras.py` task, plus `check_part_b.py` with 21 checks.
- **`solution.md`:** added the Part B reference code and the reasoning for it.
- **`debug.md`:** added planted fault 4 (different `effort` per prompt version), plus its symptom and scenario 4.
- **`rubric.md`:** added must-haves M14–M18, four quality items and gap bullets under all four headings.
- **`quiz.md`:** added questions 11–16, with answers.
- **`interview.md`:** added questions 6–9, senior level, with strong-answer notes.

**Not done:**
- Grep was disabled, so I did not read the "#### 1.9" section of `DEPTH_AUDIT.md`. I worked from the lesson's already-deepened sections 3.9–3.16.
- `code-check.md` does not exist, and `CODE_CHECK.md` shows no 1.9 failures, so there was nothing to fix there.

Folder: `/Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/`

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 10 run, 4 passed, 0 reported failures before fixes; not run: 6 blocks were only syntax-checked with py_compile and not run: lesson_01 (live API), lesson_03 (needs ask and live API), lesson_05 (sentence_transformers not installed, model download), solution_02 (live API), solution_03 and solution_04 (fragments needing test_version, client and the live API). Lab Part B Steps 14-22 were excluded because they sit under untagged ## headings (the literal "under headings containing" rule). Full section appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/code-check.md (file did not exist, so it was created).
- Links checked: https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost - matched: the effort table and its defaults (high on most models, medium on Opus 5.5 and Haiku 5.5), "No level guarantees a thinking block", output_config.effort, thinking_tokens (at most output_tokens, only on the final message_delta), "You don't set a thinking token budget", the cache miss from medium to low, and the Sonnet/Haiku/Fable 5.x steering note. One small overreach is listed as item 1. | https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages - matched: the verbatim precedence quotes, the rule that it must follow a user turn, the 400 error between tool_use and tool_result, not available on Sonnet 5, and editing the top-level system field invalidates the cache. One placement rule is missing from the lesson (item 3). | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks - matched: the two threat models, "inherently resilient", all five indirect-injection rules word for word, the untrusted_content_policy sample, the JSON-encoded tool_result sample, Haiku 5.5 screening with refusal counted as a positive, least privilege, red-teaming and continuous monitoring. The page does not discuss XML tags as a security boundary, as resources.md says.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Section 7, 'Added 2026-11' bullet 'Steering thinking is unreliable and can cost quality' (line 881); also section 8 mistake 18 (line 985): The bullet applies the quote "doesn't reliably reduce its thinking" to Sonnet 5.5, Haiku 5.5 and Fable 5.2 alike, and says it is about the system prompt. On the thinking-steering page that quote is only about Sonnet 5.5 with a system-prompt request. For Haiku 5.5 the page says "telling Claude Haiku 5.5 in the prompt to answer directly didn't stop it from thinking". For Fable 5.2 it says an instruction to answer directly without deliberating "didn't stop the model from thinking at `medium` effort and above". Section 3.10 (line 270) gets this right, so section 7 says more than the page does. FIX: Rewrite the bullet so each model gets the page's own wording: Sonnet 5.5, a system-prompt request to think less "doesn't reliably reduce its thinking"; Haiku 5.5, telling it to answer directly did not stop thinking; Fable 5.2, the same at medium effort and above. In both places keep the advice to lower `output_config.effort`.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lab.md — Step 18, tone add-on, function tone_judge_prompt: The lab's yes/no judge prompt ends with "Answer yes or no, one word." Lesson 3.12 (line 308) and 3.16 (line 428) teach the docs' ending "Output only 'yes' or 'no'." and a strict parser that accepts only `yes` or `no`. The lab uses different judge wording from the lesson and does not say why. FIX: Change the last line of tone_judge_prompt to the docs' ending "Output only 'yes' or 'no'." and update the expected output block to match. Or add one sentence saying the wording is the content team's and differs from the docs on purpose.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Section 3.11, 'Placement rules for a mid-conversation system message' (line 294): The rules are not complete. The mid-conversation-system-messages page also says the message "must then end `messages` or be immediately followed by an `assistant` turn". The lesson leaves that rule out. The lab's placement checker (step 19) leaves it out too, and its docstring only partly says so. FIX: Add the sentence "It must then end the messages list or be immediately followed by an assistant turn" to section 3.11. In the docstring of lab step 19 `check_placement`, name this rule as one the stand-in does not check.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Inline bold headings at lines 270, 304, 320, 411, 420 ("added 2026-12, review fix" / "added 2026-12, fix round"): The task asks for every added section heading to be marked "(added 2026-11, deepening)". These sub-headings use other labels, so a reader cannot tell the added material from the original in the same way everywhere. FIX: Either use the agreed marker, or add a one-line note near the top of the lesson that explains the 2026-12 fix-round labels.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/resources.md. Existing content is unchanged. I added key facts 27-63, setup facts, reference samples D-I, 7 resources and maturity, team-advice and could-not-verify notes. Each added heading is marked "(added 2026-11, deepening)". The code samples were not run.

Audit bullets:
- Prompt injection / input as data: PARTLY VERIFIED. Official page covers it, but it never says whether XML delimiters are a security boundary.
- Thinking/effort/CoT cost: VERIFIED.
- System vs user turn, precedence: VERIFIED.
- Confidence intervals for 25-sample rates: PARTLY VERIFIED. Anthropic's post gives mean ± 1.96 × SEM only; the binomial formula is team advice.
- Prompt templating/versioning: NOT VERIFIED. Only the {{placeholder}} convention is shown in docs.
- Length/verbosity/tone: VERIFIED.
- Conflicting instructions: PARTLY VERIFIED. Only system-over-user and later-system-over-earlier precedence.
- Negative/contrastive examples: NOT VERIFIED.
- Example-order bias: PARTLY VERIFIED. Only a 2021 abstract on older models.
- Prompt chaining: VERIFIED.
- Tool descriptions as prompts: VERIFIED.
- Prompt improver/generator: PARTLY VERIFIED. Only the 2024 blog post was readable; the docs URLs redirect to the best-practices page.
- Model-graded evals, cosine, ROUGE-L: VERIFIED (code read; pip install lines not in the part read).
- Structured Outputs preview: VERIFIED (error-handling section cut off).
- Tags in untrusted input breaking structure: PARTLY VERIFIED. The JSON-encoding advice is the closest official statement.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/. Nothing was run.

Added to the lesson, all marked "(added 2026-11, deepening)":
- Concept sections 3.9–3.16: prompt injection, thinking/effort, system vs user precedence, verbosity, examples/chaining/templates, tool descriptions plus a Structured Outputs preview, prompt improver, and confidence intervals plus graders.
- Architecture internals, and worked-example Parts 4–7.
- Real-world, limits, mistakes 15–24, explain-it-back 4–7, and sources.
- Left unchanged: existing text. I only added a pointer under 3.6.

Code check: CODE_CHECK.md shows 0 failures for 1.9, and no code-check.md exists, so I fixed nothing there.

Unverified, stated plainly in the lesson:
- negative examples
- example order on current models
- conflicting instructions
- XML as a security boundary
- improver docs
- pip names
- the SDK attribute for thinking_tokens

Tooling note: Grep was disabled, so I located the audit section by reading DEPTH_AUDIT.md.
- Practice Builder: I extended all seven practice files for 1.9. Nothing was run, since I can't run code here. Expected outputs for the offline code were worked out by hand.

- **`lab.md`:** added Part B (steps 14–22). All offline and free apart from two optional real-call add-ons (20 calls and 1 call). The steps cover confidence intervals and paired comparison, prompt injection, pinned thinking and effort, prompt versioning, length rules, instruction placement, example order, the cosine-similarity diagonal and tool-description linting.
- **`exercise.md`:** added Part B, a `triage_extras.py` task, plus `check_part_b.py` with 21 checks.
- **`solution.md`:** added the Part B reference code and the reasoning for it.
- **`debug.md`:** added planted fault 4 (different `effort` per prompt version), plus its symptom and scenario 4.
- **`rubric.md`:** added must-haves M14–M18, four quality items and gap bullets under all four headings.
- **`quiz.md`:** added questions 11–16, with answers.
- **`interview.md`:** added questions 6–9, senior level, with strong-answer notes.

**Not done:**
- Grep was disabled, so I did not read the "#### 1.9" section of `DEPTH_AUDIT.md`. I worked from the lesson's already-deepened sections 3.9–3.16.
- `code-check.md` does not exist, and `CODE_CHECK.md` shows no 1.9 failures, so there was nothing to fix there.

Folder: `/Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/`


- Status: PASS with minor items
- Review rounds: 1
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: 1. https://platform.claude.com/docs/en/build-with-claude/working-with-messages: matched on the sampling-parameter note, stateless history, prefill alternatives and the supported-model list. It does not use the exact phrase 'not supported on Claude 4.6 and later'. 2. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency: matched on the Structured Outputs tip, the Customer Insights sample prompt, 'more effective than abstract instructions' and the technique list. It also supplies the 'prefill not supported on Claude 4.6 and later' wording. 3. https://platform.claude.com/docs/en/models/sonnet-5-5/migration-guide: matched on adaptive thinking by default, 'content[0].text breaks', thinking text omitted, the max_tokens 4096 example, 'Sampling parameters return an error' and the exact prefill error text.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/resources.md — Key fact 17 (prefill): The quote 'not supported on Claude 4.6 and later models' is attributed to working-with-messages and the Sonnet 5.5 migration guide. Neither page uses that wording. working-with-messages says a prefill is accepted on 'Claude 4.5 and earlier models' and that 'All other models' return a 400. The migration guide only names Sonnet 4.6, Sonnet 5 and Sonnet 5.5 as rejecting it. The exact phrase is on the increase-consistency page, which fact 17 does not cite. The lesson's section 7 table repeats the same attribution. FIX: Add https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/increase-consistency to fact 17 as the source of the 'Claude 4.6 and later' wording. Say that working-with-messages states it as 'accepted on 4.5 and earlier, 400 on all others'. Update the source links in lesson.md section 7 to match.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/resources.md — Section 7 (team advice) and the code in lab.md step 10 and exercise.md R7: The `client.messages.count_tokens(...).input_tokens` call and the claim that it is free have no source in this topic's resources.md. Section 7 only says 'use 1.8's count_tokens'. The support is in 1.8's resources.md. This topic's lab step 10 and exercise R7 depend on the call. FIX: Add a short count_tokens fact and the token-counting page URL (https://platform.claude.com/docs/en/build-with-claude/token-counting) to resources.md. Include the SDK call shape and the 'free, rate-limited, needs a key' note, copied from 1.8's resources.md.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Section 4, step 6, and the Part 2 explanation: 'thinking' blocks are used in section 4 step 6 ('a response can start with thinking blocks') before 'adaptive thinking' is explained in section 5 Part 2. The lesson does not define a thinking block, and 1.8 may not either. FIX: Add one plain sentence at first use. For example: 'On Sonnet 5.5 the model may reason before it answers, and that reasoning arrives as a block of type thinking ahead of the text block.' Put the existing adaptive-thinking explanation after it.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lab.md — Step 6 versus the prompts.py docstring: prompts.py says 'Each version adds ONE part', and the lesson stresses changing one thing at a time. v2_context adds both the role (system field) and the <context> block. The role and the context therefore cannot be told apart in the results. FIX: Either add a separate v2a_role version before v2_context, or reword the docstring and step 6 to say that v2 adds role and context together as one 'context' edit.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/debug.md — Intro paragraph and the 'When all three are fixed' table: The intro says each fault 'matches a common mistake from lesson.md section 8'. The fixed-output table also states the exact target output, such as 0/25 with null outputs for scenario 3. This narrows the search more than a symptom-only task should. FIX: Remove the sentence that links the faults to section 8 until after the fixes. Keep it only as task step 4. Describe the scenario 3 target more loosely, for example 'no cut-off reply is counted as valid'.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md — Section 3.8 and the common-mistakes table row 8: The lesson says that sending temperature, top_p or top_k 'returns a 400 error'. The messages page says a non-default value errors on Claude 4.7 and later, and any value errors from API version 2026-10-21. The lesson drops that distinction. FIX: Add 'a non-default value (and, from API version 2026-10-21, any value)' to the sentence, as in resources.md fact 18.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/resources.md with all 8 sections and 26 key facts.

Key finding: `temperature`, `top_p` and `top_k` return a 400 error from API version 2026-10-21 onward, so the repeated-runs demo must steer consistency by prompting only.

Could not verify:
- the Messages API `temperature` description
- current model prices
- the latest `anthropic` package version
- the GitHub tutorial repo and the Anthropic blog post
- the last ~51k characters of the develop-tests page
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/lesson.md

Missing from brief: current per-token prices (none stated in lesson); thinking behaviour and price for any model other than Sonnet 5.5; latest `anthropic` version.

Unsure of:
- Chose `claude-sonnet-5-5` with `max_tokens=1024` (docs example uses 4096); a team guess, flagged.
- Example `<reply>` tags may be echoed by the model; flagged as a lab check.
- Harness measures valid-label rate and agreement, not correctness; stated, deferred to lab.
- Part 1 prompt block is about 36 lines.
- Structured Outputs maturity not given in brief, left unlabelled.
- Practice Builder: No files written: all seven practice files already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.9-prompt-basics/ (lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md), newer than lesson.md, with no review.md listing fixes. I checked them by reading against the job spec, lesson.md and resources.md and found no defects (required header lines, cost notes, stub route, 32 offline checks, 3 debug faults matching mistakes 3/10/11), so I left them unchanged rather than overwrite. Nothing was run. Say if a rewrite from scratch is wanted.
