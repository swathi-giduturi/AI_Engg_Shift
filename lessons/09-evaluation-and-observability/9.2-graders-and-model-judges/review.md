# Review — 9.2 Graders: code checks, a model as judge, human review. *Built early, before 7.1*

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 28 run, 11 passed, 0 reported failures before fixes; not run: 17 blocks not executed. 6 need scikit-learn, which is not in the venv and was not installed (02, 07, 08, 16, 19, 25). 8 need a live API, the Batch API or a model download (01, 03, 04, 05, 12, 13, 15, 27). 3 are fragments that use names defined elsewhere (06, 09, 28). All 28 blocks passed py_compile. Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.2/ and the section is appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/code-check.md.
- Links checked: 1) https://platform.claude.com/docs/en/build-with-claude/batch-processing: MATCHED for the 50 percent price, the 29-day results, the custom_id regex ^[a-zA-Z0-9_-]{1,64}$, the stream, speed and max_tokens 0 exclusions, the not-ZDR-eligible status and the large-scale-evaluations use case. MISMATCH 1: the page states 'Batch results can be returned in any order', but resources.md and the lesson call this unverified. MISMATCH 2: the page also lists `fallbacks` as unsupported and calls cache hits in batches 'best-effort', and the topic leaves both out (items 1 and 2). 2) https://arxiv.org/html/2306.05685: MATCHED. Swap-order mitigation with inconsistent verdicts treated as a tie; repetitive-list attack failure rates of 91.3% for Claude-v1 and GPT-3.5 and 8.7% for GPT-4; self-enhancement figures of +10% for GPT-4 and +25% for Claude-v1, with the caveat 'cannot determine'; chain-of-thought and reference-guided mitigations; definitions of the pairwise, single-answer and reference-guided judges. 3) https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost: MATCHED. Effort set at output_config.effort, not inside thinking; levels max, xhigh, high (default on most models) and medium (default on Opus 5.5 and Haiku 5.5); 'No level guarantees a thinking block on every request'; max_tokens as a hard cap covering thinking plus response text; usage.output_tokens_details.thinking_tokens; do not assume a thinking block; an effort change can invalidate the cache, and setting effort to the model's default does not. The page has no example that combines effort with output_config.format, which agrees with the lesson's 'not tested' note.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/resources.md — Fact 71; section 8 item (f). Also lesson.md section 5 Part 8 (first 'What each important part does' bullet), lesson.md section 10 'Not verified' item (f), and the 'Why' paragraph of lab.md step 21: All of these say the sources 'did not say' or were 'not read' on whether batch results come back in request order. The batch-processing page does say it: 'Batch results can be returned in any order, and might not match the ordering of requests when the batch was created ... always use the custom_id field.' The advice to match on custom_id is correct, but a documented fact is labelled unverified, which misreports the source. The previous review raised this and it is still open. FIX: In fact 71, quote that sentence and cite the batch-processing page. Delete item (f) from resources.md section 8 and from lesson.md section 10. Reword the lesson Part 8 bullet and the lab step 21 'Why' to say the docs state that results can come back in any order, so match on custom_id.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md — Section 6 'Cost: Batch API and prompt caching' (Limits bullet and Batch-plus-caching bullet); section 5 Part 8 bullets; resources.md facts 70 and 74: The list of parameters not allowed in a batch gives stream, speed and max_tokens 0. The page's FAQ and its 'What can be batched' table also list `fallbacks`. The page's FAQ also says that in batches 'cache hits are provided on a best-effort basis' because requests run concurrently and in any order. The lesson recommends the 1-hour cache without this caveat, so a learner may expect guaranteed cache savings. The previous review raised this and it is still open. FIX: Add `fallbacks` to the disallowed list in fact 70, section 6 and Part 8. Add one sentence, cited to the batch-processing page, quoting that cache hits in batches are best-effort.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lab.md — Step 21, the fake-result mapping loop and the ok() helper: Lesson Part 8 sends a succeeded batch result with stop_reason 'refusal' or 'max_tokens' to 'unparseable'. The lab's loop leaves that check out, and the fake ok() results carry no stop_reason. So the lab and the lesson show two different versions of the same mapping, and a learner who copies the lab loop into a live run loses the safeguard. The previous review raised this and it is still open. FIX: Add `if outcome.message.stop_reason in ("refusal", "max_tokens"): v = ""` to the lab loop. Give ok() a stop_reason argument that defaults to 'end_turn'. Add one fake max_tokens result whose text is 'pass', and extend the expected output with that item as 'unparseable'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lab.md — Step 17 'Why' paragraph, 'reply 5 should fail on 4 points but passes on 7': The data rows are 0-indexed. The row that leaks is index 5, where the human's (1,0,0) scores 4 and the judge's (1,0,1) scores 7. A learner who counts from 1 will look at row index 4, (1,0,1), which scores 7 for both the human and the judge, and will not find the leak. FIX: Reword it to: 'the last row (index 5): the human's answers (1, 0, 0) score 4 and fail, the judge's (1, 0, 1) score 7 and pass'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/resources.md. Added facts 27-75 (sections 1A-1I, each headed "(added 2026-11, deepening)"), setup facts, reference code samples D-G, versions, 6 resources, maturity, team advice and could-not-verify items. Corrected two older items: temperature is removed in API version 2026-10-21, and thinking counts toward max_tokens. Sonnet 5.5 and Opus 5.5 reject forced tool_choice, so structured judge output must use output_config.format. Not run: no code was executed. Paper numbers came from summarised fetches, not direct reads of the tables.

Audit bullets:
- Judge biases with mitigations: PARTLY VERIFIED (position, verbosity and self-preference from the MT-Bench and self-preference papers; leniency NOT VERIFIED)
- Pairwise judging: VERIFIED
- Reference-based vs reference-free: VERIFIED
- Structured judge output via tool use/JSON: VERIFIED
- Reason-then-verdict design: VERIFIED
- Confusion matrix / TPR/TNR / asymmetric costs: PARTLY VERIFIED (asymmetric-cost reasoning is team advice only)
- Weighted kappa and multi-rater agreement: VERIFIED
- Rubric decomposition into checklists: PARTLY VERIFIED (no template in the sources; the pattern is team advice)
- Semantic-similarity code graders and limits: PARTLY VERIFIED (limits are team advice)
- Judge drift and re-calibration: PARTLY VERIFIED (no source on a fixed model ID drifting)
- Prompt-injection defences for the judge: PARTLY VERIFIED (general docs only, no judge-specific recipe)
- Section 7 biases: VERIFIED
- 3.6 rule 4 reason first: VERIFIED
- Cost, Batch API and caching: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/. Every audit bullet is closed and every added heading is marked "(added 2026-11, deepening)". The audit work list was in DEPTH_AUDIT.md.

Added to the lesson:
- Sections 3.9–3.17: judge designs, biases, structured output, thinking and sampling, confusion matrix and kappa variants, checklist rubrics, similarity graders, drift, injection defences.
- A new internals diagram and flow in section 4.
- Parts 4–8 in section 5: structured judge, confusion matrix with TPR/TNR, position swap, similarity grader, Batch with cached rubric.
- New material in sections 6, 7, 8, 9 and 10.

Edits to existing text:
- The old "not covered" and "not verified" statements were replaced where resources.md now has the facts.
- The Maturity header and the Sources "Not verified" list were updated.

Not verified, stated in the lesson:
- Leniency bias has no source.
- No judge-specific injection recipe exists.
- Whether a fixed model ID is a frozen snapshot.
- The `output_config=` keyword form for `client.messages.create`.
- `outcome.message.content` on batch results and `aggregate_raters`.
- The MT-Bench numbers came through a summarising fetch.

I did not read CODE_CHECK.md. code-check.md lists no failures for this topic, so I made no code fixes.
- Practice Builder: Extended the 9.2 practice set. lesson.md and resources.md already held the deepening content, so I did not touch them.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/:
- lab.md: steps 13-21, mostly offline, with hand-computed expected outputs.
- exercise.md: Part 2, with a new offline check.
- debug.md: Part B, a 4th planted fault where the confusion matrix class order is reversed.
- solution.md: Parts 3-4.
- rubric.md: M15-M20, Q11-Q13, new gap bullets under all four headings.
- quiz.md: Q11-Q16.
- interview.md: Q6-Q9.

Limits:
- Nothing was run; every expected output was worked out by hand.
- I could not find the audit's 9.2 section (Grep was disabled), so I worked from lesson.md's deepening content.
- code-check.md listed no failures, so no defect fixes.
- lesson Part 4 omits `TypeError` in its `except`; my code adds it. I did not edit lesson.md.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 28 run, 11 passed, 0 reported failures before fixes; not run: 17 blocks not executed. 6 need scikit-learn, which is not in the venv and was not installed (02, 07, 08, 16, 19, 25). 8 need a live API, the Batch API or a model download (01, 03, 04, 05, 12, 13, 15, 27). 3 are fragments that use names defined elsewhere (06, 09, 28). All 28 blocks passed py_compile. Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.2/ and the section is appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/code-check.md.
- Links checked: 1) https://platform.claude.com/docs/en/build-with-claude/structured-outputs: MATCHED. Read in two parts, including the final ~12,800 characters at offset 100000. Confirmed: output_config.format with json_schema; the Python raw-schema example using client.messages.create(output_config=...); unsupported oneOf, minimum, minLength and recursive schemas, with a 400 error; 'required properties appear first'; the refusal stop_reason (HTTP 200, billed) and the max_tokens stop_reason; the reasoning_extraction warning ('Ask for a short explanation instead'); enum casing ('Compare enum values case-insensitively'); the output_format TypeError in Python SDK v1.0+; incompatibility with citations and prefilling; grammars cached 24 hours from last use; batch use 'with a 50 percent discount'. 2) https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks: MATCHED. Confirmed: the indirect-injection definition; tool_result blocks, 'never in system prompts or plain user text blocks'; 'appropriate skepticism'; JSON-encode, 'wrap third-party strings in a JSON object', 'cannot close a quote or tag'; the inbound-email tool_result example with the same tool_use_id; no instructions in tool results; least privilege; the Haiku 5.5 screen with the injection_suspected boolean and refusal treated as a finding; 'Red-team your own agent'. 3) https://platform.claude.com/docs/en/build-with-claude/batch-processing: MATCHED, with the minor gaps listed in items 1 and 3. Confirmed: 50 percent of standard prices; Sonnet 5.5 $1/$5, Haiku 5.5 $0.05/$0.25, Opus 5.5 $2/$10; 100,000 requests or 256 MB; most batches within 1 hour; 24-hour expiry; 29-day results; the custom_id regex; max_tokens of at least 1, with speed and max_tokens 0 disallowed; errored, canceled and expired not billed; asynchronous validation, so verify the request shape first; the 1-hour cache advice; not ZDR-eligible. The page also states that results can come back in any order, which the lesson wrongly lists as unverified (item 1).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md — Section 5 Part 8, 'What each important part does' first bullet; also Part 8 source note; section 10 'Not verified' item (f); resources.md fact 71 and section 8 item (f); lab.md step 21 'Why' paragraph: The lesson says the sources 'did not say whether results arrive in request order'. The batch-processing page does say it: 'Batch results can be returned in any order, and might not match the ordering of requests when the batch was created ... always use the custom_id field.' The advice (match on custom_id) is right, but the topic still calls a documented fact unverified. FIX: Replace the 'not read / not said' wording with the documented statement and quote it, cited to the batch-processing page. Remove item (f) from the 'Not verified' lists in lesson.md section 10 and resources.md section 8.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lab.md — Step 21, fake-result mapping loop: Lesson Part 8 sends a succeeded batch result whose stop_reason is 'refusal' or 'max_tokens' to unparseable. The lab's offline mapping leaves that check out, and its fake `ok()` results carry no stop_reason. A learner who copies the lab loop into a live run loses that safeguard, so the lab and the lesson give two different versions of the same mapping. FIX: Add `if outcome.message.stop_reason in ("refusal", "max_tokens"): v = ""` to the lab loop. Give `ok()` a stop_reason argument, add one fake `max_tokens` result, and extend the expected output to match.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md — Section 5 Part 8 bullets and section 6 'Cost: Batch API and prompt caching'; resources.md facts 70 and 74: The disallowed batch parameters are listed as stream, speed and max_tokens 0. The page's FAQ also lists `fallbacks`. Separately, the page says prompt-cache hits in batches are 'provided on a best-effort basis' because requests run concurrently and in any order. The lesson's 1-hour-cache advice does not mention this, so a learner may expect guaranteed cache savings. FIX: Add `fallbacks` to the list of disallowed parameters. Add one sentence quoting that cache hits in batches are best-effort, cited to the batch-processing page.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lab.md — Step 17 'Why' paragraph, 'reply 5 should fail on 4 points but passes on 7': The rows are 0-indexed in the code, but 'reply 5' is meant 1-based in one place and 0-based in another. Row index 4 (1,0,1) scores 7 for the human too. The row that leaks is index 5, (1,0,0) for the human versus (1,0,1) for the judge. A learner counting from 1 will look at the wrong row. FIX: Write 'the last row (index 5): the human answers (1, 0, 0) score 4 and fail, the judge's (1, 0, 1) score 7 and pass'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/resources.md. Added facts 27-75 (sections 1A-1I, each headed "(added 2026-11, deepening)"), setup facts, reference code samples D-G, versions, 6 resources, maturity, team advice and could-not-verify items. Corrected two older items: temperature is removed in API version 2026-10-21, and thinking counts toward max_tokens. Sonnet 5.5 and Opus 5.5 reject forced tool_choice, so structured judge output must use output_config.format. Not run: no code was executed. Paper numbers came from summarised fetches, not direct reads of the tables.

Audit bullets:
- Judge biases with mitigations: PARTLY VERIFIED (position, verbosity and self-preference from the MT-Bench and self-preference papers; leniency NOT VERIFIED)
- Pairwise judging: VERIFIED
- Reference-based vs reference-free: VERIFIED
- Structured judge output via tool use/JSON: VERIFIED
- Reason-then-verdict design: VERIFIED
- Confusion matrix / TPR/TNR / asymmetric costs: PARTLY VERIFIED (asymmetric-cost reasoning is team advice only)
- Weighted kappa and multi-rater agreement: VERIFIED
- Rubric decomposition into checklists: PARTLY VERIFIED (no template in the sources; the pattern is team advice)
- Semantic-similarity code graders and limits: PARTLY VERIFIED (limits are team advice)
- Judge drift and re-calibration: PARTLY VERIFIED (no source on a fixed model ID drifting)
- Prompt-injection defences for the judge: PARTLY VERIFIED (general docs only, no judge-specific recipe)
- Section 7 biases: VERIFIED
- 3.6 rule 4 reason first: VERIFIED
- Cost, Batch API and caching: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/. Every audit bullet is closed and every added heading is marked "(added 2026-11, deepening)". The audit work list was in DEPTH_AUDIT.md.

Added to the lesson:
- Sections 3.9–3.17: judge designs, biases, structured output, thinking and sampling, confusion matrix and kappa variants, checklist rubrics, similarity graders, drift, injection defences.
- A new internals diagram and flow in section 4.
- Parts 4–8 in section 5: structured judge, confusion matrix with TPR/TNR, position swap, similarity grader, Batch with cached rubric.
- New material in sections 6, 7, 8, 9 and 10.

Edits to existing text:
- The old "not covered" and "not verified" statements were replaced where resources.md now has the facts.
- The Maturity header and the Sources "Not verified" list were updated.

Not verified, stated in the lesson:
- Leniency bias has no source.
- No judge-specific injection recipe exists.
- Whether a fixed model ID is a frozen snapshot.
- The `output_config=` keyword form for `client.messages.create`.
- `outcome.message.content` on batch results and `aggregate_raters`.
- The MT-Bench numbers came through a summarising fetch.

I did not read CODE_CHECK.md. code-check.md lists no failures for this topic, so I made no code fixes.
- Practice Builder: Extended the 9.2 practice set. lesson.md and resources.md already held the deepening content, so I did not touch them.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/:
- lab.md: steps 13-21, mostly offline, with hand-computed expected outputs.
- exercise.md: Part 2, with a new offline check.
- debug.md: Part B, a 4th planted fault where the confusion matrix class order is reversed.
- solution.md: Parts 3-4.
- rubric.md: M15-M20, Q11-Q13, new gap bullets under all four headings.
- quiz.md: Q11-Q16.
- interview.md: Q6-Q9.

Limits:
- Nothing was run; every expected output was worked out by hand.
- I could not find the audit's 9.2 section (Grep was disabled), so I worked from lesson.md's deepening content.
- code-check.md listed no failures, so no defect fixes.
- lesson Part 4 omits `TypeError` in its `except`; my code adds it. I did not edit lesson.md.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: 1) https://platform.claude.com/docs/en/test-and-evaluate/develop-tests: matched. The three grading methods and quotes ('Avoid if possible', 'Test to ensure reliability first, then scale'), the rubric, empirical and thinking tips, the different-model comment, the exact-match and Likert samples, and 'prioritize volume over quality' all match resources.md and the lesson. 2) https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents: matched. The grader-type strengths and weaknesses, calibration quotes, 'Unknown' way out, isolated judge per dimension, outcome over path, weighted/binary/hybrid, 'read the transcripts' and the llm_rubric config all match. 3) https://platform.claude.com/docs/en/about-claude/models/overview: matched. Model IDs, prices, the Thinking row, the adaptive-thinking definition, the Sonnet 5.5 disabled=false statement, the Haiku description and Batch 50% off all match. Also confirmed the scikit-learn kappa page (signature, formula, 0.6875, 'Added in version 1.9') and the PyPI page (anthropic 2.14.0, 2026-11-24, Python 3.10+).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/resources.md — line 4 and section 8, first bullet: Both say 9.1 has no lesson.md. 9.1-evaluation-fundamentals/lesson.md now exists. Its names fit this topic (task set, pass criteria, grader, 'In this lesson you are the grader'), so the lesson's 9.1 references are consistent. The stale note tells the learner the example is unmatched to 9.1. FIX: Update the note to say 9.1's lesson was read on the review date and the terms match. Drop the 'No 9.1 lesson existed' bullet from lesson.md section 10, or reword it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md — 3.6 rule 4 ('The brief does not record how to tune thinking...'), section 10 ('the brief read...'): The learner-facing lesson uses internal workflow wording ('the brief', 'content team'). A solo learner does not know what 'the brief' is. FIX: Reword to 'this lesson does not cover how to tune thinking; see the thinking and effort pages linked from the models overview'. Say 'the sources' in place of 'the brief'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md — section 5 Part 2 vs lab.md step 6: Small inconsistency. The lesson's judge prompt is indented inside the f-string and parses inline with ALLOWED. The lab's prompt is not indented and calls a separate parse_verdict. The behaviour is the same, but the learner meets two shapes of the same function. FIX: Add one line in the lab's step 6 saying 'this is Part 2 of the lesson with the parse moved into parse_verdict from step 5'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/resources.md — section 2, 'Optional for kappa' and sklearn install: The sklearn page makes no install statement. resources.md and the lab already say the install command was not checked, so this is honest. The page does not support 'pip install scikit-learn'. That is a package name from general knowledge. FIX: Keep the caveat. Optionally cite scikit-learn's install page, once opened, for the command.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/resources.md with all 8 sections and 25 key facts.

Could not verify:
- No 9.1 lesson.md exists yet, so names could not be matched to it.
- The last ~1.3k characters of the develop-tests page were not read.
- The Anthropic engineering article's quotes came from a summarising fetch that trims quotes, so the wording may differ slightly from the original.
- The scikit-learn install command and current release version were not opened.
- Judge sampling parameters on current models were not checked.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md

Missing from brief (left out, listed in the lesson's "Not verified"): how to enable thinking on the judge; sampling/temperature support; scikit-learn install command and version; 9.1 lesson names (9.1 has no lesson.md, so the refund-reply example is my own).

Unsure: the p_e method and the expected code-grader result (4/5, kappa ~0.55) are my arithmetic, labelled as such; the method reproduces the docs' 0.6875. Judge model set to claude-sonnet-5-5 by my choice. Article quotes may be trimmed.
- Practice Builder: All seven practice files now exist in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/. Nothing could be run, so none of it is run-tested.

lab.md, exercise.md, debug.md, solution.md and rubric.md were already there from an earlier pass. I read them against lesson.md and resources.md and left them unchanged. I did hand-check the debug task's symptoms and the kappa figures in solution.md, and they come out as stated.

I wrote interview.md (5 questions with strong-answer notes and a weak answer each). I also fixed a confusing "5 items ... this is 4 items" line in the quiz.md Q6 wording.

I did not read the "Notes for the content team" section of curriculum/TOPICS.md, so I applied no topic-specific notes. I read only the first 40 lines of that file.
