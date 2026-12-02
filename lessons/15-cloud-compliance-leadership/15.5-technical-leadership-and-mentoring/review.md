# Review — 15.5 Technical leadership: documenting patterns, reviewing other people's agent designs, mentoring

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 6 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] solution.md: In the Fault 4 reference comment, the 'Optional (question)' line (line 253) says 'a short allow list would make the deny check easier to reason about'. The Required comment above it proposes a command, http or mcp_tool hook plus the strict sandbox, not a deny check, so the reference answer contradicts itself. FIX: Change 'the deny check' to 'the hook's path check', or add a deny rule to the Required comment.
2. [Minor] lesson.md: Several terms are used before they are defined. 5.5 step 2 uses pass@100, but pass@k is defined only in step 4. 'Capability evals' and 'regression evals' (3.12) are never defined. CI (section 6) and DORA (3.12) are never expanded. FIX: Move the pass@k/pass^k definition ahead of step 2, or add a short forward definition. Add a one-line definition of capability and regression evals from the evals page. Expand CI (continuous integration) and DORA (DevOps Research and Assessment) at first use.
3. [Minor] lesson.md: The 5.4 intro says 'every row's content comes from the source', but some 'Spot it by' cells are the content team's own wording (for example 'Steps never change', 'A long deny list', 'Long file, ignored lines'). FIX: Reword the intro: the Symptom quote and Documented fix columns come from the source, and the Spot it by column is partly the content team's advice.
4. [Minor] lesson.md: 5.3 says 'The whole plan is content team's advice.' It does not mention that the formative assessment checks are sourced in 3.13. FIX: Add a line saying the restate and try-a-question steps are formative assessment checks (see 3.13, Teach Tech Together) and the rest of the plan is the content team's advice.
5. [Minor] lab.md: The header (line 5) gives 'about 90 minutes' and 'they add about 45 minutes', so the total time is unclear. FIX: State: about 90 minutes for steps 0 to 5, plus about 45 minutes for steps 6 to 10 (about 2 hours 15 minutes in total).
6. [Minor] exercise.md: Part E item 1 says 'one positive, one about a behaviour that needs to change, each with an intent question for the second'. 'each' and 'for the second' contradict each other. FIX: Change to: 'one positive, and one about a behaviour that needs to change with an intent question (SBII).'

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 3 run, 3 passed, 0 reported failures before fixes; not run: Not run: solution.md Part D has 2 Python blocks (lines 265, 329) whose heading reads "(added 2026-11, deepening, learning prototype)", so they fall outside the literal heading rule and were excluded. 13 non-Python fences (json/text) under deepening headings were not run. Variant runs of the lab's described edits (3) also passed, counted separately from samplesRun. No py_compile-only items. Note: macOS has no timeout command, so the 60s limit was enforced via subprocess timeout.
- Links checked: https://github.com/rust-lang/rfcs/blob/master/README.md: matched. The FCP lasts ten calendar days and is open for at least 5 business days, the disposition is merge/close/postpone, all sub-team members sign off, the FCP is cancelled on substantial new arguments, 'consensus ... (which is usually impossible)' is on the page, and the page says not to squash. https://code.claude.com/docs/en/best-practices: matched for every quote and config the lesson uses ('non-deterministic', the prompt/agent hook not being deterministic, onFailure 'block', exit 2, eight stops and CLAUDE_CODE_STOP_HOOK_BLOCK_CAP, 'forty', 'Rules match tool calls, not intent', the auto mode classifier quote, 'skip style', the SPEC.md prompt, attention, IMPORTANT). The lesson leaves out the page's strict-sandbox and retry caveat (item 1). https://www.ccl.org/blog/feedback-you-can-fathom/: matched. The SBI step wordings, the SBII intent step and both intent questions, the impact examples, and the 'You interrupted me...' versus 'You were rude' contrast are all on the page.

### Open items

1. [Should fix] lesson.md, solution.md, quiz.md, interview.md, resources.md — lesson.md 5.4 table row 'Must-never rule only in a prompt' and the 'What each part does' paragraph; solution.md Fault 4 fix block ('Also turn on the sandbox (/sandbox) as the OS-level layer for shell deletions'); quiz.md answer 13; interview.md Q7 bullet 4; resources.md block D note: The sandbox is presented as a hard OS-level guarantee. The best-practices page (opened in this review) also says: 'By default Claude can still ask to retry a blocked command outside the sandbox, and that request goes through the normal permission flow. Strict sandbox mode, in the /sandbox Overrides tab, turns that retry off.' Its deterministic-vs-non-deterministic table lists 'the sandbox in strict mode' as the deterministic control, not the plain sandbox. Debug Fault 4 is about an agent deleting under /data/prod, and its reference fix leaves the learner thinking /sandbox alone stops the deletion. resources.md block D leaves out the same sentence. FIX: Add one sentence wherever /sandbox is recommended: by default Claude can ask to retry a blocked command outside the sandbox through the normal permission flow, and strict sandbox mode (the /sandbox Overrides tab) turns that retry off. For a never-rule, say to use strict mode. Add the page sentence to resources.md block D as a sourced fact.
2. [Minor] solution.md — Fault 4 reference comment, the 'Optional (question)' line: It says 'a short allow list would make the deny check easier to reason about', but the Required comment just above proposes a command/http/mcp_tool hook plus the sandbox, not a deny check. The reference answer contradicts itself. FIX: Change 'the deny check' to 'the hook's path check', or add a deny rule to the Required comment so the reference is consistent.
3. [Minor] lesson.md — 5.5 step 2 (uses 'pass@100') and 3.12 ('capability evals', 'regression evals'); section 6 ('CI'); 3.12 ('DORA'): Terms are used before they are defined. pass@100 appears in step 2, but pass@k is only defined in step 4. Capability and regression evals are never defined. CI and DORA are never expanded. FIX: Move the pass@k/pass^k definition (step 4) ahead of step 2, or add a short forward definition. Add one-line definitions: a capability eval measures what the agent cannot yet do reliably, and a regression eval guards what already works (from the evals page). Expand CI (continuous integration) and DORA (DevOps Research and Assessment) on first use.
4. [Minor] lesson.md — 5.4 intro sentence 'every row's content comes from the source': Some 'Spot it by' cells are the content team's own wording, not page text. Examples: 'Steps never change', 'A long deny list', 'Long file, ignored lines'. The intro says every row's content comes from the source. FIX: Reword the intro to: 'The Symptom quote and Documented fix columns come from the source; the Spot it by column is partly content team's advice.'
5. [Minor] lesson.md — 5.3 'The whole plan is content team's advice.': The audit item 'teaching session has no teaching-method source' is now closed in 3.13 (formative assessment). But 5.3 itself still presents the plan as entirely unsourced and does not point to 3.13. FIX: Add one line under 5.3: 'The restate and try-a-question steps are formative assessment checks (see 3.13, Teach Tech Together); the rest of the plan is content team's advice.'
6. [Minor] lab.md — Header line 5 ('about 90 minutes' ... 'they add about 45 minutes'): The total time is unclear. A reader cannot tell whether 90 minutes includes the 45 minutes for steps 6 to 10. FIX: State: 'about 90 minutes for steps 0 to 5, plus about 45 minutes for steps 6 to 10 (about 2 hours 15 minutes total).'
7. [Minor] exercise.md — Part E item 1: The sentence 'one positive, one about a behaviour that needs to change, each with an intent question for the second' contradicts itself ('each' versus 'for the second'). FIX: Change to: 'one positive, and one about a behaviour that needs to change with an intent question (SBII).'

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/resources.md. I added 29 key facts (28-56) in subsections 1A-1H, each headed "(added 2026-11, deepening)". I also added setup facts, three code samples (SBI template, deny rules plus Stop hook, spec-review prompt), resources, maturity, team advice and could-not-verify entries. Existing content was left unchanged.

Audit bullets:
- Mentoring beyond code review: PARTLY VERIFIED. 1:1s, GROW goal setting, coaching vs directing, SBI and sponsorship are sourced. Office hours and mentorship defined on its own were not found.
- Design docs and RFC processes: VERIFIED.
- Influencing without authority and cross-team disagreement: PARTLY VERIFIED. staffeng and Larson's "Socializing strategy" are sourced, but staffeng does not address disagreement directly.
- Blameless postmortems: VERIFIED.
- Community of practice: PARTLY VERIFIED. Golden paths and InnerSource are sourced. No official source on talks or office hours.
- Measuring leadership impact: PARTLY VERIFIED. Only DORA metrics and one staffeng quote; nothing official measures mentoring.
- Agent anti-pattern catalogue: VERIFIED. Assembled from three Anthropic pages; no cross-vendor standard.
- Reviewing agent code and prompts: PARTLY VERIFIED. Anthropic's evals article and the promptfoo action are sourced; the workflow YAML is missing and no source describes the review routine itself.
- STAR for R9: VERIFIED. Source is the MIT career-centre page, not an official standard.
- Shallow, 3.6 mentoring: PARTLY VERIFIED, closed by the mentoring facts above.
- Shallow, 5.3 teaching method: PARTLY VERIFIED. Teach Tech Together's chapter bodies on live coding and peer instruction were cut off.
- Shallow, pattern vocabulary repeats 15.4 / 6.4: NOT VERIFIED. This is not a documentation claim, and I did not open the 15.4 or 6.4 lessons to compare.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/.

Caveat: Grep was disabled, so I did not read the DEPTH_AUDIT "#### 15.5" section or the CODE_CHECK.md rows. I worked from resources.md sections 1A-1H, which appear to be built from that audit. Please confirm no audit bullet was missed.

Added, each heading marked "(added 2026-11, deepening)":
- Concept 3.7-3.13: 1:1s, GROW, SBI, sponsorship, design docs/RFCs, influence, postmortems, community of practice, metrics, teaching technique.
- Stage 5 in the flow.
- Examples 5.4-5.7: anti-pattern catalogue, settings and hooks JSON, prompt-diff review, STAR, SBI.
- Real-world, limits, mistakes 13-23, explain-it-back prompts 4-6, sources.

Contradicting "not covered" lines were replaced. code-check.md reports no code and no failures, so I made no code fixes.

Not verifiable from the brief:
- office-hours format
- a definition of mentorship
- mentoring metrics beyond DORA
- the promptfoo workflow YAML
- Teach Tech Together chapters on live coding, peer instruction and giving feedback
- Practice Builder: Practice set for 15.5 extended, in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/.

Edited: lab.md (steps 6-10), exercise.md (Parts D and E), debug.md (fourth fault in a new Document 3), solution.md, rubric.md (M15-M17, Q13-Q15), quiz.md (Q11-17), interview.md (Q6-9).

The lab and the solution include three offline Python scripts, with expected output worked out by hand. Nothing was run.

lesson.md and resources.md were already deepened, so I did not change them. code-check.md found no code.

I could not open the DEPTH_AUDIT 15.5 section because Grep was disabled, so I worked from the lesson's deepened content instead. The Claude Code deny-rule syntax and hook fields are not in resources.md, so the answers give no full configs.


## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 3 run, 3 passed, 0 reported failures before fixes; not run: Not run: solution.md Part D has 2 Python blocks (lines 265, 329) whose heading reads "(added 2026-11, deepening, learning prototype)", so they fall outside the literal heading rule and were excluded. 13 non-Python fences (json/text) under deepening headings were not run. Variant runs of the lab's described edits (3) also passed, counted separately from samplesRun. No py_compile-only items. Note: macOS has no timeout command, so the 60s limit was enforced via subprocess timeout.
- Links checked: https://code.claude.com/docs/en/best-practices: matched. 'Non-deterministic: ... your prompt, CLAUDE.md, or a skill'; 'A prompt alone can't guarantee either of those'; a prompt/agent hook 'asks another model to decide'; command/http/mcp_tool hooks and onFailure 'block'; the Stop hook 'pnpm tsc --noEmit 1>&2 || exit 2'; eight blocked stops and CLAUDE_CODE_STOP_HOOK_BLOCK_CAP; the allow/ask/deny block; deny holds in every permission mode; 'forty of them'; 'takes a little of Claude's attention'; IMPORTANT; 'will always find something'; the SPEC.md review prompt; the auto mode classifier quote. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents: matched. The 0% pass@100 'broken task, not an incapable agent' quote; the pass@k/pass^k definitions; 'At k=1, they're identical'; 'tools where one success matters' and 'customer-facing agents ... every time'; '20-50 simple tasks drawn from real failures'; capability evals start low and regression evals near 100%, with graduation; 'Failures should seem fair'; the rounding-precision grader example; outcome as 'the final state in the environment'. https://www.promptfoo.dev/docs/integrations/github-action/: matched. promptfoo/promptfoo-action@v1; inputs github-token/prompts/config required and openai-api-key/cache-path optional; pull-requests: write; Node.js 22.22.0 or later (24 LTS recommended); posts a before/after comparison and a web viewer link; trigger on prompts/**; no Anthropic key input on the page. Extra: https://github.com/rust-lang/rfcs/blob/master/README.md matched (substantial changes, minor std additions via ACP, the template-copy steps, PR number becomes the RFC number, FCP of ten calendar days and at least 5 business days, consensus among all not required, cancelled on substantial new arguments).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/lesson.md — Section 5.2, the model review's FYI line (about line 336): The FYI says 'A published figure puts multi-agent token use at about 15x chat.' It does not say 'not ours'. The lesson's own mistake 3, exercise Part B requirement 5, rubric M9 and the solution's FYI all require published figures to be marked 'not ours'. The worked example breaks the rule the learner is graded on. This was raised in round 2 and has not been fixed. FIX: Change the line to: 'FYI: Published, not ours: multi-agent systems use about 15x the tokens of chat (Anthropic's own data, multi-agent research system). Worth measuring your own number.'
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/quiz.md — Answer 7: The answer says 'With one serious flaw, the answer is "not ready"' and adds a 'no flaw that makes it unsafe or worse' test. Google's standard says only 'definitely improves the overall code health'. The unsafe/one-serious-flaw rule is the content team's own, but the closing note marks only the 'not ready' wording as advice. This was raised in round 2 and is still open. FIX: Mark the whole 'unsafe or serious flaw means not ready' rule as content team's advice. For example: '(Google's test is "definitely improves". Treating one unsafe flaw as "not ready" is the content team's advice.)'
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/cheatsheet.md — Section 8 Limits, bullet 'No source on teaching technique outside code review; the teaching method is content team's advice.': This contradicts the deepened lesson. Lesson 3.7 now sources mentoring outside review (re:Work, CCL, Hogan, staffeng), and 3.13 sources teaching technique from Teach Tech Together. Section 8A of the cheatsheet also lists these sources. FIX: Change it to: 'Mentoring outside review is sourced (re:Work, CCL, Hogan, staffeng). Teaching technique is partly sourced (Teach Tech Together, formative assessment). The session plan itself is content team's advice, and the TTT chapters on live coding, peer instruction and feedback could not be read.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/lesson.md — Cost note, line 12: The sentence 'Lab steps 7 to 9 and exercise Part D need Python 3 (standard library only, offline, no key, no cost)' appears twice in the same paragraph. The note also opens with 'this topic needs no install' and then lists Python 3 as needed. FIX: Delete the repeated final sentence. Change the opening to 'needs no install beyond Python 3 for lab steps 7 to 9 and exercise Part D'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/lab.md — Header line 5 ('You need no install'): The header says no install is needed, but steps 7 to 9 need Python 3. The same line later says Python 3 is needed, so the header contradicts itself. FIX: Change it to 'No packages, no API key and no model call. Steps 7 to 9 need Python 3 (standard library only).'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/rubric.md — M12: The outcome is 'teach one pattern to another person', but M12 is met with a model stand-in, or even an empty chair (lab step 4). A learner can pass every must-have without teaching a person. This was carried over from round 2. FIX: Add to M12: 'The outcome is fully met only with a real person. If you used a stand-in, record it as a gap or revision item and repeat the session with a person later.'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/exercise.md — Part A, requirement 3: The requirement says the guide opens with 'a short section of two items'. The reference solution opens with four bullets. This was carried over from round 2. FIX: Change it to 'a short opening section that includes at least these two items'.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/lesson.md — Section 2 (first use of 'ADR' and 'MADR'): 'ADR' is used in section 2 before it is defined in 3.4, and 'MADR' is never defined. This was carried over from round 2. FIX: Gloss both at first use: 'ADR (architectural decision record, defined in 3.4)' and 'MADR (the Markdown decision-record template your 15.4 records use)'.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/solution.md — trial_stats.py, stats(): If the JSON top level is a list rather than an object, trials.values() raises AttributeError. main() catches only OSError and ValueError, so the learner gets a traceback. Exercise D2 and rubric Q13 require bad input to produce a one-line error with no traceback. FIX: At the start of stats(), add: if not isinstance(trials, dict): raise ValueError("top level must be a JSON object").

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/resources.md. I added 29 key facts (28-56) in subsections 1A-1H, each headed "(added 2026-11, deepening)". I also added setup facts, three code samples (SBI template, deny rules plus Stop hook, spec-review prompt), resources, maturity, team advice and could-not-verify entries. Existing content was left unchanged.

Audit bullets:
- Mentoring beyond code review: PARTLY VERIFIED. 1:1s, GROW goal setting, coaching vs directing, SBI and sponsorship are sourced. Office hours and mentorship defined on its own were not found.
- Design docs and RFC processes: VERIFIED.
- Influencing without authority and cross-team disagreement: PARTLY VERIFIED. staffeng and Larson's "Socializing strategy" are sourced, but staffeng does not address disagreement directly.
- Blameless postmortems: VERIFIED.
- Community of practice: PARTLY VERIFIED. Golden paths and InnerSource are sourced. No official source on talks or office hours.
- Measuring leadership impact: PARTLY VERIFIED. Only DORA metrics and one staffeng quote; nothing official measures mentoring.
- Agent anti-pattern catalogue: VERIFIED. Assembled from three Anthropic pages; no cross-vendor standard.
- Reviewing agent code and prompts: PARTLY VERIFIED. Anthropic's evals article and the promptfoo action are sourced; the workflow YAML is missing and no source describes the review routine itself.
- STAR for R9: VERIFIED. Source is the MIT career-centre page, not an official standard.
- Shallow, 3.6 mentoring: PARTLY VERIFIED, closed by the mentoring facts above.
- Shallow, 5.3 teaching method: PARTLY VERIFIED. Teach Tech Together's chapter bodies on live coding and peer instruction were cut off.
- Shallow, pattern vocabulary repeats 15.4 / 6.4: NOT VERIFIED. This is not a documentation claim, and I did not open the 15.4 or 6.4 lessons to compare.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/.

Caveat: Grep was disabled, so I did not read the DEPTH_AUDIT "#### 15.5" section or the CODE_CHECK.md rows. I worked from resources.md sections 1A-1H, which appear to be built from that audit. Please confirm no audit bullet was missed.

Added, each heading marked "(added 2026-11, deepening)":
- Concept 3.7-3.13: 1:1s, GROW, SBI, sponsorship, design docs/RFCs, influence, postmortems, community of practice, metrics, teaching technique.
- Stage 5 in the flow.
- Examples 5.4-5.7: anti-pattern catalogue, settings and hooks JSON, prompt-diff review, STAR, SBI.
- Real-world, limits, mistakes 13-23, explain-it-back prompts 4-6, sources.

Contradicting "not covered" lines were replaced. code-check.md reports no code and no failures, so I made no code fixes.

Not verifiable from the brief:
- office-hours format
- a definition of mentorship
- mentoring metrics beyond DORA
- the promptfoo workflow YAML
- Teach Tech Together chapters on live coding, peer instruction and giving feedback
- Practice Builder: Practice set for 15.5 extended, in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/.

Edited: lab.md (steps 6-10), exercise.md (Parts D and E), debug.md (fourth fault in a new Document 3), solution.md, rubric.md (M15-M17, Q13-Q15), quiz.md (Q11-17), interview.md (Q6-9).

The lab and the solution include three offline Python scripts, with expected output worked out by hand. Nothing was run.

lesson.md and resources.md were already deepened, so I did not change them. code-check.md found no code.

I could not open the DEPTH_AUDIT 15.5 section because Grep was disabled, so I worked from the lesson's deepened content instead. The Claude Code deny-rule syntax and hook fields are not in resources.md, so the answers give no full configs.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://www.anthropic.com/engineering/multi-agent-research-system matched (4x and 15x tokens, 'not a good fit' for shared context or many dependencies, coding has fewer parallelizable tasks, 1 agent with 3-10 calls and 2-4 subagents with 10-15, about 20 queries, rainbow deployments, subagent objective/format/tools/boundaries). https://google.github.io/eng-practices/review/reviewer/comments.html matched (severity labels, secondary goal, reinforcement, developer's responsibility, explanations only in the review tool 'not helpful to future code readers'). https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions matched (five parts, 'one or two pages long', value-neutral Context, 'We will', Status values, all consequences). I also opened https://google.github.io/eng-practices/review/reviewer/standard.html. It matched on approve-when-definitely-improves, no perfect code, facts over preferences, consensus then meeting then escalation, 'don't let a CL sit', and educational comments prefixed (Nit). The comments page does not make the educational-Nit claim, but resources.md item 27 cites both pages, so no fix is needed.

## Open items

1. [Should fix] lesson.md — Section 5.2, the FYI line in the sample review: The FYI reads 'A published figure puts multi-agent token use at about 15x chat.' It leaves out the 'not ours' marking. The lesson (mistake 3), the exercise (Part B req. 5) and the solution all require published figures to be marked 'not ours'. The model review breaks the lesson's own rule. FIX: Reword to 'Published, not ours: multi-agent systems use about 15x the tokens of chat (Anthropic's own data). Worth measuring your own number.'
2. [Should fix] quiz.md — Answer 7: It says to write 'not ready' if any serious flaw 'would make it worse or unsafe', and that 'with one serious flaw, the answer is not ready'. Google's standard (verified at standard.html) is only 'definitely improves the overall code health'. The 'unsafe' and 'one serious flaw' rule is the content team's own and is not clearly marked as such. The note covers only the 'not ready' wording. The question's stated scenario also conflicts with the lesson's 'better, not perfect' principle. FIX: Mark the whole 'unsafe or one serious flaw means not ready' rule as content team's advice. Or reword it so the sourced test is 'does it definitely improve on what exists, and is the serious flaw fixed first'.
3. [Minor] exercise.md — Part A, requirement 3: It says the guide opens with 'a short section of two items' (workflow/agent definitions and the simplicity rule). The reference solution's opening section has four bullets, adding the Emerging note and the 'not ours' marking. A learner who grades against the solution will see a mismatch. FIX: Change the exercise to 'at least these two items' or align the solution's opening to two items.
4. [Minor] lesson.md — Section 2 versus Sections 1 to 3: The lesson uses 'ADR' and 'decision record' in section 2 and 'MADR' throughout, but defines ADR only in 3.4 and never defines MADR. It also relies on 2.2, 6.4, 6.5, 10.6, 11.1, 13.9 and 1.7 although the only listed prerequisite is 15.4. The references are brief and mostly point to earlier topics, so the gap is small. FIX: Add a one-line gloss at first use: 'ADR (defined in 3.4)' and 'MADR, the decision-record template your 15.4 used'.
5. [Minor] lab.md / lesson.md — Lab step 4 (stand-in listener) and the outcome 'teach one pattern to another person': The outcome requires teaching another person. The lab, the rubric (M12) and the exercise let a model stand-in satisfy the practice, and the lab even suggests reading to an empty chair. A learner could finish with no human teaching and still pass the must-haves. FIX: In rubric M12 or the exercise, say the outcome is only fully met with a real person. Record a stand-in as a gap or revision item, per CLAUDE.md section 5.
6. [Minor] resources.md — Section 8, last bullet, and the 'Reading note': It says 15.4 lesson.md was read for the first 150 lines. review.md from earlier rounds says it did not exist then. It does exist now. The note on what was and was not read is stale, and the rest of 15.4 (lab, solution, rubric) is still unchecked against 15.5. FIX: Add a dated line in resources.md stating which 15.4 files were read on 2026-11-26 and that the MADR/Status/Confidence details were re-confirmed. Otherwise leave the 'not read' caveat.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/resources.md. It has all 8 sections and 27 key facts, drawn from 5 opened sources: two Anthropic engineering posts, Nygard's ADR post, adr.github.io, and two Google eng-practices review pages. Setup is "no code needed"; the TOPICS.md low-code note is applied. Could not verify: any mentoring or teaching source outside code review, MADR template sections, Anthropic article publication dates, or 15.4's lesson.md (it does not exist yet).
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/lesson.md

Missing from the brief:
- No source on teaching or mentoring technique outside code review; the teaching-session method is marked "content team's advice".
- "CL" is not defined.
- No fallback starter for unusable 15.4 work.
- No source for the iteration-cap, human-approval or bounded-cost review checks.

Unsure:
- Applying Google's code-review rules to design documents is our own transfer; flagged in the lesson.
- The "Required:" label is ours, not Google's.
- Examples are text templates, not code; I still added the "Not run" line under each.
- I read curriculum/JD.md to quote R9.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/15-cloud-compliance-leadership/15.5-technical-leadership-and-mentoring/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- The lab includes a synthetic "TicketBot" fallback starter, for use when the learner's 15.4 work isn't usable. All its numbers are marked as invented.
- The exercise is a guide, a review of a new flawed "Refund helper" design, and a teaching session. It has no code and costs nothing.
- The debug task is documents, not code. It has three faults: a published number passed off as the learner's own, a comment about the person, and a review with no verdict.
- I could not run or verify anything. Content about teaching technique is the content team's advice, as lesson.md says. I did not touch review.md.
