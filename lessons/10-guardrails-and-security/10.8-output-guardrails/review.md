# Review — 10.8 **New.** Output guardrails: PII, grounding and policy checks

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 3 (Blockers: 0)
- New problems from the fixes: none. The one Should-fix item is closed: rubric.md row BQ2 (line 118) and the Part B Code gap line (line 137) now teach 'longest match length minus 1' as the minimum and the full length as the recommended size. This matches solution.md (lines 359 and 406). The fix opened no new contradiction. The only remaining disagreement is the one already recorded: interview.md line 117 still teaches L+1. That is a Minor item and was left alone on purpose.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/interview.md: Question 7, 'A strong answer contains', 4th bullet (line 117) still says 'the window must be at least the longest possible match, plus one context character', which makes the minimum L+1. The lesson, lab step 17, quiz 15, solution Part 3 and the fixed rubric BQ2 all say L-1 is the minimum and L is the recommended size. It was left alone on purpose because it is Minor. FIX: Replace the bullet with: 'the window must be at least the longest possible match minus 1 to catch any split; use the full match length so \b sees its context character; a pattern with no maximum length needs a cap.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/resources.md: Section 8 'Could not verify', line 332, still says Guardrails AI, NeMo Guardrails and LLM Guard were not opened and that 'no third-party guardrail framework was verified'. That contradicts facts 52 to 54 and section 1e, and the line has no '(Superseded: ...)' note. It was left alone on purpose because it is Minor. FIX: Append '(Partly superseded: Guardrails AI, NeMo Guardrails and LLM Guard pages were read in the 2026-11-27 deepening pass; see facts 52 to 54 and section 8b.)' to that bullet.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/lesson.md: In Section 10 Sources, the Claude Code hooks reference (https://code.claude.com/docs/en/hooks) is still listed twice, at line 744 and at line 763, with different notes. It was left alone on purpose because it is Minor. FIX: Remove the line-763 entry, or merge its note into the line-744 entry.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 18 run, 8 passed, 0 reported failures before fixes; not run: 9 blocks not run, all py_compile OK. 6 need presidio_analyzer/presidio_anonymizer, which is not installed and must not be installed: lesson.md 5.2b (L350), lesson.md 5.2c (L383), lab.md Step 11 (L461), Step 12 (L517), Step 13 (L557), cheatsheet.md deepening block (L91, a fragment that also needs a presidio engine). 1 makes a live Claude API call: lesson.md 5.6 policy classifier (L521). 2 need guard_plus.py/output_guard.py from earlier lab parts, which are not in the folder: exercise.md Part B (L249) and solution.md Part 3 (L279). Also 1 block ran with exit 0 but the text gives no expected output to compare: lesson.md 5.7 (L574), which was checked through the combined lab Step 15 run. Passed 8: lab Step 14, Step 16, Step 17, Step 18 (standalone, output matched the text line for line); lab Step 15 (combined with lesson 5.7, 12/12 lines matched); solution Part 4 fix 1 and fix 2 (run with the debug Part 2 top half plus the text's tests, matched); debug Part 2 broken version (fails as described: fail-open {} and split-SSN leak). Standalone NameError on fragments (lab Step 15, solution fixes, cheatsheet) was expected and resolved by combined runs or counted as not run. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/code-check.md under "## Deepening run (2026-11-27)". Copies and run outputs are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.8/ (results.json, results_extra.json).
- Links checked: https://genai.owasp.org/llmrisk/llm072025-system-prompt-leakage/ (matched: 'should not be considered a secret'; 'will almost certainly be able to determine many of the guardrails'; the list 'API keys, auth keys, database names, user roles, permission structure of the application'; 'Implement a system of guardrails outside of the LLM itself'; 'Avoid embedding any sensitive information'; the $5000 transaction limit appears only in the banking example, as the corrected lesson 3.12 and fact 31 say). https://platform.claude.com/docs/en/about-claude/use-case-guides/content-moderation (matched: the exact precision-and-recall sentence; model 'claude-haiku-4-5-20251001' with the comment '# Using the Haiku model for lower costs'; the Specialized Advice / gold example; risk levels 0 to 3; the violation/categories/explanation JSON; batching and dropping explanation to cut tokens; first 100,000 of 114,576 characters read). https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-denied-topics.html (matched: Definition up to 200 characters; up to five sample phrases of up to 100 characters; up to 30 denied topics; topicsConfig fields name/definition/examples/type DENY/inputAction/outputAction BLOCK|NONE/inputEnabled/outputEnabled; NONE 'take no action but return detection information'; tierName CLASSIC|STANDARD; the best practices on no instructions, no negative definitions, no entities or words; the note that topic order can change outcomes).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/rubric.md — Section 3b, Part B quality table, row BQ2 'Window reasoning': Row BQ2 says a full-marks comment states 'the window is the longest match length plus one'. That contradicts lesson 4.2, lab step 17, quiz answer 15 and the solution's stream_guard comment and reasoning. Those all say L-1 (10 for an SSN) is the smallest window that catches any split, and L (11) is the recommended size. A learner who writes the correct rule from the lesson would lose marks on this row. The Part B 'Code' gap line 'A window shorter than the pattern' is also looser than the documented L-1 rule. FIX: Reword BQ2's 'fully' text to: 'A comment says the minimum window is the longest match length minus 1, that the full length is recommended so \b sees its context character, and that an open-ended pattern needs a cap.' Change the gap line to 'A window shorter than the longest match length minus 1'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/interview.md — Question 7, 'A strong answer contains', 4th bullet: The bullet says 'the window must be at least the longest possible match, plus one context character'. That makes the required minimum L+1. The lesson, lab step 17, quiz 15 and solution Part 3 teach L-1 as the minimum and L as the recommended size. The learner meets two different rules for the same design. FIX: Replace the bullet with: 'the window must be at least the longest possible match minus 1 to catch any split; use the full match length so \b sees its context character; a pattern with no maximum length needs a cap.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/resources.md — Section 8 'Could not verify', 6th bullet ('Not opened this run: ... Guardrails AI, NeMo Guardrails, LLM Guard (no third-party guardrail framework was verified; the brief uses Presidio only)'): This bullet now contradicts facts 52 to 54 and the 1e section. Those pages were opened and are cited in lesson 7.1. Section 8b does not mark the old bullet as superseded. The other outdated bullets in section 8 do carry '(Superseded: ...)' notes. FIX: Append '(Partly superseded: Guardrails AI, NeMo Guardrails and LLM Guard pages were read in the 2026-11-27 deepening pass; see facts 52 to 54 and section 8b.)' to that bullet.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/lesson.md — Section 10 Sources, lines 744 and 763: The Claude Code hooks reference (https://code.claude.com/docs/en/hooks) appears twice, with different notes, once in the original list and once in the 'Added 2026-11, deepening' list. FIX: Remove the line-763 entry, or merge the two notes into the line-744 entry.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/resources.md. I added key facts 22-54 (now 54), setup facts, reference samples D-G, versions, resources, maturity, team advice and a status section. Added headings are marked "(added 2026-11, deepening)". I corrected two old items: the `updatedToolOutput` note in sample B, and the claim that `analyze()` has no threshold.

Audit bullets:
- Topical guard: VERIFIED (Bedrock denied topics, NeMo)
- Improper output handling downstream: VERIFIED (OWASP LLM05; markdown exfiltration from a community source only)
- Secrets and system prompt leakage: VERIFIED (OWASP LLM07, Anthropic, detect-secrets)
- Presidio depth: PARTLY VERIFIED (custom recognizers, `score_threshold`, `anonymize` API, languages, non-US entities confirmed; per-entity thresholds and the Python `Pattern` constructor not confirmed)
- Streaming and latency: PARTLY VERIFIED (stream events and errors confirmed; no official guidance on guarding streamed output; no latency figures)
- Policy classifier with code: VERIFIED
- Framework comparison: PARTLY VERIFIED (Bedrock, Azure, Llama Guard, Guardrails AI, LLM Guard confirmed; NeMo install and config keys not found)
- Input guardrails: PARTLY VERIFIED (one Anthropic page)
- Judge calibration: PARTLY VERIFIED (develop-tests page cut off at 100,000 of 151,306 characters)
- Hook scrub field names: VERIFIED

Source status: LLM Guard is archived.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/lesson.md and cheatsheet.md.

All 9 audit "Missing subtopics" and all 4 "Shallow sections" are closed. The added sections are marked "(added 2026-11, deepening)": 3.9-3.15, 4.1-4.3, 5.2b, 5.2c, 5.6, 5.7, 6.1, 7.1.

Fixes:
- 5.5 hook now uses the documented `tool_response` field and the `updatedToolOutput` shape rule, and lets errors propagate.
- Stale "not verified" notes on `score_threshold` and `anonymize` replaced.
- 5.4 guard now takes a threshold, so the sweep it describes works.

CODE_CHECK.md has no 10.8 failures, and code-check.md shows none.

Still unverified, and said so in the lesson: per-entity Presidio thresholds, mid-stream hold recipe, Anthropic spending cap. None of the code was run.
- Practice Builder: Edited all 7 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/. Nothing was run. Every new expected output was worked out by hand.
- lab.md: new steps 11-18, all offline (Anonymizer operators, per-entity thresholds, custom recognizer, policy-verdict parser with a stand-in client, downstream handling, canary and leak checks, stream buffer, kappa and `asyncio.gather`).
- exercise.md: Part B (`guard_plus.py` plus `check_plus.py`).
- debug.md: 2 new faults (a hook that swallows its error, a per-chunk stream check).
- solution.md, rubric.md: matching answers and Part B items.
- quiz.md: questions 11-18. interview.md: questions 6-9.
- Fixed in lab.md: step 10 and step 2 still said lesson facts were unverified. The cost line wrongly called step 9 free.
- Not done: Grep was disabled, so I did not open the DEPTH_AUDIT 10.8 bullets or the CODE_CHECK.md rows. The lesson already covers the added topics, so I wrote the practice from lesson.md and resources.md. code-check.md reported no real defects.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/citations: matched. The page has the 'valid pointers' wording, the 'can't mix' rule, the 400 error when citations are combined with output_config.format, 'The API doesn't guarantee either', and sonnet/haiku/opus 5-5 in supportedModels. https://code.claude.com/docs/en/agent-sdk/hooks: matched. The page has on_failure="block" (Python SDK v0.2.177+), the rule that Stop/SubagentStop/TaskCompleted/TeammateIdle ignore it, updatedToolOutput for both SDKs, and hooks that may not fire at max_turns. https://presidio.dataprivacystack.org/supported_entities/: matched. The page lists US_SSN as pattern+context, CREDIT_CARD as pattern+checksum, PERSON and LOCATION as 'Custom logic and context', and EMAIL as pattern, context and RFC-822.

## Open items

1. [Should fix] lab.md — 'Which agent' paragraph and 'Finish' step 2: The outcome asks for guards on the Lab 6 agent and a false-block measurement on 'the eval set'. The lab guards only the fallback function. Finish step 2 says in one line to wrap the Lab 6 final-answer function, but it never tells the learner to re-run the false-block and miss measurement on Lab 6 answers. The TOPICS.md note says 10.8 comes after Lab 6 and can use the real agent. The lab acknowledges that the Lab 6 files do not exist yet. FIX: Add a short Finish step. Wrap the Lab 6 final-answer function with guard(). Collect about 10 saved Lab 6 answers, label each one good or bad, and run the step 4 / exercise evaluate() sweep on them. Record both rates. Keep the fallback as the route when Lab 6 is not usable.
2. [Minor] debug.md — Symptom 3, last sentence: 'Ask what the report would show if the guard blocked every single answer' all but states fault 3, which is a block-rate-only report on a set with no clean cases. That leaks the diagnosis. FIX: Remove that sentence, or replace it with a neutral prompt such as 'Compare what the report counts with what the customers are complaining about.'
3. [Minor] lab.md — Step 5 'You should see' and 'Why': The lab says as fact that guard(None) makes the analyzer raise. No resource shows how analyze() behaves on None, so this expected result is unverified. FIX: Add 'if analyze(None) does not raise on your version, pass an int such as 123 or raise on purpose', or mark the expected result as unverified.
4. [Minor] exercise.md / lesson.md — exercise What to build item 2 (judge reasons) vs lesson 5.3 and 3.4: The lesson and the lab write the judge verdict as 'Unknown' (capitalised), but the exercise and the solution require the exact lowercase string 'unknown'. Nothing tells the learner to normalise case. The rubric gaps list does mention case, but only after the work is done. FIX: In exercise item 2, state that judge strings are compared in lowercase, or that they are exact lowercase values. Alternatively, have the solution lower() the verdict.
5. [Minor] solution.md — Part 1, evaluate(): run(c) is called up to three times per case (fb, red, miss). That runs Presidio again each time. The rubric itself lists repeated analysis as a performance gap, so the reference solution shows the habit the rubric warns against. FIX: Compute the action once per case, for example actions = [(c['good'], run(c)) for c in cases], then count from that list.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/resources.md with 21 key facts and all 8 sections.

Could not verify:
- The Lab 6 agent and its eval set, because no files exist yet.
- The exact Stop-hook decision JSON and `stop_hook_active`, because the hooks reference page was cut off.
- The value type for `updatedToolOutput`.
- The full `AnonymizerEngine.anonymize()` call syntax.
- Whether Presidio's `analyze()` takes a score threshold.
- The Anthropic develop-tests and demystifying-evals pages, which are cited only through the 9.2 lesson.
- Any third-party guardrail framework.

- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/lesson.md.

Missing from the brief, so not taught as fact:
- Lab 6 agent structure and how it returns its answer. I supplied a fallback.
- `anonymize()` call syntax. I used offset-based redaction instead.
- An `analyze()` threshold argument. I filter on `score` in my own code.
- The `updatedToolOutput` value type, and the hook input field name. The hook sample is flagged unverified.
- Whether a separate JSON-schema judge call works alongside citations.
- Spending caps.

Unsure: I did not open the TOPICS.md notes (Grep was disabled), so I applied the three notes only as quoted in the brief.

- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.8-output-guardrails/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. I did not run any code.

Limits:
- Lab 6 agent: its return shape was not in the inputs, so the lab guards the lesson's fallback and tells the learner how to wrap their own agent.
- Presidio scores: fake SSN, phone and look-alike detection is untested, so the lab and exercise check tell the learner what to do if a sample isn't flagged.
- Judge: the lab uses a one-word reply with strict parsing, because JSON-schema judge requests were untested.
- Cost: the content team has not measured it; the lab says "under a cent to a few cents" from resources.md prices.
- The exercise is fully offline with a mock judge.
