# Review — 6.5 Choosing the architecture: fixed workflow, single agent or multi-agent

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 14 passed, 0 reported failures before fixes; not run: 0. Every block in this set is offline, so nothing was skipped. The two debug broken versions were run on purpose and reproduced their described symptoms, which counts as PASS. The DESIGNS dict and estimate.py have no stated expected output, so those runs check only exit code 0 and no output. Run folders are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.5/, and the results section was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/code-check.md.
- Links checked: 1) https://cognition.com/blog/dont-build-multi-agents: MATCHED, with one wording difference. These match the page: the date 2025-06-12, both principles word for word, 'by default rule out' architectures that break them, the Flappy Bird / Super Mario example and the mismatched merge. The difference: the page says 'a smaller model' (singular), not 'smaller models' (Minor item 1). 2) https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency: MATCHED, with one scope nuance. These match the page: the TTFT definition word for word, baseline latency, Haiku 5.5 'offers the fastest response times', `output_config={\"effort\": \"low\"}`, the advice to engineer a working prompt before reducing latency, the levers (shorter prompt and output, streaming), anthropic-version 2026-10-21, and no per-model speed figures. The nuance: 'main control for speed and cost' is said about Haiku 5.5 only (Minor item 2). 3) https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents: MATCHED. These match the page: the context-rot recall quote, 'performance gradient rather than a hard cliff', the compaction definition, just-in-time retrieval with 'lightweight identifiers (file paths, stored queries, web links, etc.)' and its trade-offs (slower, needs guidance), 'condensed, distilled summary of its work (often 1,000-2,000 tokens)', 'detailed search context remains isolated within sub-agents', and 'complex research and analysis where parallel exploration pays dividends'.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md — Section 7, 'The industry counterpoint', bullet 'Its simple option' (line 706); also resources.md fact 37 (line 56): Both files say 'Cognition fine-tuned smaller models' (plural). The Cognition page, opened in this review, uses the singular: 'fine-tuning a smaller model', and says Cognition has done this. So the page does not support the plural. This was raised in the last round and is still there. FIX: In both places, change the text to '(Cognition fine-tuned a smaller model for it)'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md — Section 4, 'Estimating cost and latency before you build', Latency method paragraph (line 362); same wording in resources.md fact 47 and cheatsheet.md line 135: The lesson presents `effort` as a general lever that 'the page calls its main control for speed and cost'. On the reducing-latency page, the sentence 'Effort is its main control for speed and cost' sits inside the Claude Haiku 5.5 paragraph, where 'its' means Haiku 5.5. The page's example also uses Haiku 5.5 at low effort. A learner could read the lesson as saying effort is the main speed control for every model, which the page does not say. FIX: Reword to: 'for Claude Haiku 5.5 the page calls `effort` its main control for speed and cost (example: `output_config={"effort": "low"}` on `claude-haiku-5-5`)'. Make the same change in resources.md fact 47 and in the cheatsheet latency line.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/debug.md — Part A, Symptom 2 (line 83): Symptom 2 reads like recorded output ('One vendor is described twice ... Running again changes which vendor is duplicated'). The file's own 'not run' line says nothing was run. Symptom 1 hedges ('the symptom may not appear every time'), but Symptom 2 does not. This was raised in the last round and is still there. FIX: Start Symptom 2 with 'You may see:' and add one sentence saying these are the expected symptoms of the planted fault, not output recorded from a run.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/review.md — 'Open items' under History (lines 65-72): The older open-items list still shows items that are now fixed: debug fault 1 now uses async_launched, lab step 13 now says 'this checklist', step 15 now names work/rung4/, fact 19 now includes 'fable', lesson 3.5 now has the note on where Anthropic files orchestrator-workers, and the lab now has 'check your answer' gating. A learner who opens review.md could think these are still open. FIX: Mark the old items 1 and 3 to 6 as closed, with the date. Record this round's result in the current-status block.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/resources.md. I added key facts 27-56 in seven subsections, plus setup, reference code D, versions, resources, maturity, team advice and could-not-verify additions. All are marked "(added 2026-11, deepening)". I also corrected the old setup line that said no prices or model IDs existed.

Audit bullets:
- Non-functional criteria: PARTLY VERIFIED. Anthropic's quotes on compounding errors, checkpoints, stopping and testing are sourced. The p^n arithmetic is labelled as my own.
- Quantitative cost and latency estimation: VERIFIED. Prices, tool overhead, token counting and TTFT are sourced. The worked estimate is my own arithmetic.
- Cognition counterpoint: VERIFIED.
- Autonomy levels, reversibility, hybrid designs: PARTLY VERIFIED. Approval before high-stakes steps and combining patterns are sourced. No source defines autonomy levels or reversibility. The dynamic-workflows blog was not opened.
- Context engineering as a reason to split: VERIFIED.
- Choosing the surface (link to 6.7): VERIFIED.
- Section 6 production concerns (shallow): PARTLY VERIFIED. This rests on team advice plus sourced facts.
- MADR and Y-statements (shallow): VERIFIED. The MADR minimal and bare templates were not opened.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md and cheatsheet.md. I closed every audit bullet for 6.5 with sourced material. Added sections are marked "(added 2026-11, deepening)".

New teaching:
- Non-functional criteria, hybrid designs, and context engineering as a reason to split.
- Surface choice, with Managed Agents.
- Y-statement and MADR formats.
- Cost and latency estimation, a criteria table, and a cost-estimator sample.
- Cognition counterpoint, plus new mistakes, explain-it-back prompts and sources.

Replaced the old "no price" and "not read" statements.

Could not verify, and said so in the lesson: autonomy levels, a compounding-error study, TTFT figures, MADR minimal/bare templates.

I could not Grep, so I did not read CODE_CHECK.md. code-check.md reports no failures, so I made no code fixes.
- Practice Builder: Deepening for 6.5 was already in lesson.md, resources.md, lab.md (steps 16-24) and exercise.md (part 4) from an earlier run. This run finished the rest of the practice set. I could not run any code, and Grep was disabled, so I used Read.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/:
- debug.md: added Part C, a hybrid whose cut-off runs are reported as `ok`. This is the new planted fault. Lab step 20 already referred to it, and nothing had defined it.
- solution.md: added `estimate.py`, `test_estimate.py` (all 20 cases) and reference answers for the part 4 writing tasks. Also added fixes for debug Parts B and C.
- rubric.md: added must-haves M15-M24, quality items Q11-Q14 and gaps in all four headings.
- quiz.md: added questions 11-17 with answers.
- interview.md: added four senior questions (6-9) with strong and weak notes.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 14 passed, 0 reported failures before fixes; not run: 0. Every block in this set is offline, so nothing was skipped. The two debug broken versions were run on purpose and reproduced their described symptoms, which counts as PASS. The DESIGNS dict and estimate.py have no stated expected output, so those runs check only exit code 0 and no output. Run folders are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.5/, and the results section was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/code-check.md.
- Links checked: 1) https://platform.claude.com/docs/en/about-claude/pricing — MATCHED. These all match the page: Sonnet 5.5 $2/$10, Opus 5.5 $4/$20, Haiku 5.5 $0.10/$0.50 up to 100k tokens and $0.50/$2.50 above, Haiku 4.5 $1/$5, Opus 5 $5/$25, Sonnet 4.6 $3/$15; cache reads 0.1x on most models and 0.05x on Opus 5.5 and Sonnet 5.5 ($0.10 for Sonnet 5.5); cache writes 1.25x and 2x; Batch 50%; the tokenizer about 30% more tokens on Claude 4.7 and later; 286-token tool-use system prompt; bash tool 325 tokens; web search $10 per 1,000; web fetch page sizes; fast mode 'up to 2.5x' at Opus 5.5 $8/$40 and not with Batch; Managed Agents $0.08 per session-hour, metered only while 'running', worked example $0.58; the token-counting sentence. 2) https://cognition.com/blog/dont-build-multi-agents — MATCHED, with one wording nuance. These match: dated 2025-06-12, the two principles verbatim, rule out architectures that break them by default, the Flappy Bird / Super Mario example, the context-sharing version still mismatched, the single-threaded linear agent, the compression model, no addenda. The nuance: the page says 'a smaller model', not 'smaller models' (Minor item 1). 3) https://platform.claude.com/docs/en/managed-agents/overview — MATCHED. These match: beta status, the managed-agents-2026-04-01 header set by the SDK, the 'Pre-built, configurable agent harness' wording, the four concepts, the /v1/agents, /v1/sessions and /v1/environments endpoints, not eligible for ZDR (except self-hosted) or HIPAA BAA, the workload list, Messages API 'Best for: Custom agent loops and fine-grained control', enabled by default for all API accounts, and model IDs including claude-sonnet-5-5 and claude-haiku-4-5-20251001.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/resources.md — Fact 37, and lesson.md section 7 'Its simple option' bullet: Both files say 'Cognition fine-tuned smaller models' (plural) for history compression. The page says Cognition fine-tuned a smaller model (singular), so the page does not support the plural. FIX: In both places, change the wording to 'Cognition fine-tuned a smaller model for it'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/debug.md — Part A, Symptom 2: Symptom 2 reads like a recorded result ('One vendor is described twice ... Running again changes which vendor is duplicated'). The file's 'not run' line says nothing was run. Symptom 1 already hedges ('the symptom may not appear every time'); Symptom 2 does not. FIX: Start Symptom 2 with 'You may see:' and add one sentence saying these are expected symptoms of the planted fault, not output recorded from a run.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/review.md — Open items 1-6: The review record is from before the deepening. It lists open items that are now fixed: debug fault 1 is now the documented async_launched/wait fault, lab step 13 says 'this checklist', step 15 names work/rung4/, fact 19 includes 'fable', and lesson 3.5 notes that Anthropic files orchestrator-workers under workflows. A learner reading it would think these problems are still open. FIX: Update review.md for this round: close items 1, 3, 4, 5 and 6, and record the deepening review result.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/resources.md. I added key facts 27-56 in seven subsections, plus setup, reference code D, versions, resources, maturity, team advice and could-not-verify additions. All are marked "(added 2026-11, deepening)". I also corrected the old setup line that said no prices or model IDs existed.

Audit bullets:
- Non-functional criteria: PARTLY VERIFIED. Anthropic's quotes on compounding errors, checkpoints, stopping and testing are sourced. The p^n arithmetic is labelled as my own.
- Quantitative cost and latency estimation: VERIFIED. Prices, tool overhead, token counting and TTFT are sourced. The worked estimate is my own arithmetic.
- Cognition counterpoint: VERIFIED.
- Autonomy levels, reversibility, hybrid designs: PARTLY VERIFIED. Approval before high-stakes steps and combining patterns are sourced. No source defines autonomy levels or reversibility. The dynamic-workflows blog was not opened.
- Context engineering as a reason to split: VERIFIED.
- Choosing the surface (link to 6.7): VERIFIED.
- Section 6 production concerns (shallow): PARTLY VERIFIED. This rests on team advice plus sourced facts.
- MADR and Y-statements (shallow): VERIFIED. The MADR minimal and bare templates were not opened.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md and cheatsheet.md. I closed every audit bullet for 6.5 with sourced material. Added sections are marked "(added 2026-11, deepening)".

New teaching:
- Non-functional criteria, hybrid designs, and context engineering as a reason to split.
- Surface choice, with Managed Agents.
- Y-statement and MADR formats.
- Cost and latency estimation, a criteria table, and a cost-estimator sample.
- Cognition counterpoint, plus new mistakes, explain-it-back prompts and sources.

Replaced the old "no price" and "not read" statements.

Could not verify, and said so in the lesson: autonomy levels, a compounding-error study, TTFT figures, MADR minimal/bare templates.

I could not Grep, so I did not read CODE_CHECK.md. code-check.md reports no failures, so I made no code fixes.
- Practice Builder: Deepening for 6.5 was already in lesson.md, resources.md, lab.md (steps 16-24) and exercise.md (part 4) from an earlier run. This run finished the rest of the practice set. I could not run any code, and Grep was disabled, so I used Read.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/:
- debug.md: added Part C, a hybrid whose cut-off runs are reported as `ok`. This is the new planted fault. Lab step 20 already referred to it, and nothing had defined it.
- solution.md: added `estimate.py`, `test_estimate.py` (all 20 cases) and reference answers for the part 4 writing tasks. Also added fixes for debug Parts B and C.
- rubric.md: added must-haves M15-M24, quality items Q11-Q14 and gaps in all four headings.
- quiz.md: added questions 11-17 with answers.
- interview.md: added four senior questions (6-9) with strong and weak notes.

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/agent-sdk/subagents (matched: AgentDefinition fields, async_launched default, depth 3 / concurrency 20 / max_budget_usd caps, v0.2.127, Agent/Task naming, Auto-approve comment); https://www.anthropic.com/engineering/multi-agent-research-system (matched: 4x/15x tokens, 80% variance, 3-10 / 2-4 / more than 10 subagent scaling, share-the-same-context poor fit, coding fewer parallelizable, synchronous bottleneck, 'not yet great at coordinating'); https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions (matched: short-noun-phrase titles, proposed/accepted status, forces at play, value-neutral Context, full sentences in active voice, one or two pages). Also checked: https://code.claude.com/docs/en/sub-agents (matched the 'Claude can wait, on its own judgment or when you ask' sentence for claude -p and the Agent SDK)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/debug.md — Symptom 1 and the 'What to do' check list (item 4, third bullet): Fault 1 rests on an inference. The subagents page I opened does not say what happens when "Agent" is missing from allowed_tools. It also says Claude can use the built-in general-purpose subagent without any definition. The learner may see no difference after adding "Agent", so this may not be a fault they can reproduce. The text 'what a missing approval looks like' hints at the answer. The third check bullet ('spend cap, a nesting limit and a concurrency limit') states the fix for fault 3. FIX: Add a line saying fault 1 may not reproduce and that the outcome depends on the installed version and permission mode. Or swap fault 1 for a documented fault, for example no 'wait' instruction so the result stays async_launched and the table is incomplete. Reword the check bullets to be outcome-only, for example 'state the most this script can spend and how many agents can run at once'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/debug.md — Symptoms 1 and 2: Symptoms 1 and 2 describe outcomes as facts ('the numbers are right', 'one vendor is described twice') although the 'not run' line says nothing was run. They read as observed results. FIX: Rephrase as 'you may see' or 'typical symptoms', or add a sentence that the symptoms are expected, not recorded from a run.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lab.md — Steps 3, 8 and 11 ('You should see') versus lesson.md section 9: Lesson section 9 says 'No answers are given' for problems A to C. The lab then states the rung and the reasoning for each before the learner has decided. The exercise problems D, E and F map one-to-one onto A, B and C (single call, single agent with a tempting per-file subagent idea, multi-agent), so the exercise partly repeats the lab's answers. FIX: Either drop the 'No answers are given' sentence in lesson section 9, or move the lab's expected rungs behind a 'check your answer' line after the learner writes theirs. Make at least one exercise problem land on a different rung than its lab counterpart.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lab.md — Step 13 and Step 15: Step 13 refers to 'the lesson's checklist', but the lesson has no checklist. Step 15 says to create src/auth.py in a new folder and then sample_rung4.py, without saying where sample_rung4.py goes or which directory it runs from. The agent reads src/auth.py relative to its working directory. FIX: Step 13: say 'this checklist'. Step 15: name the folder (for example work/rung4/), put both files in it, and run python from that folder.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/resources.md — Intro line 3, and fact 19 (model aliases): The intro says the decision-record template is 'in fact 24', but the skeleton is in section 3C. Fact 19 lists the model aliases as 'sonnet', 'opus', 'haiku', 'inherit'. The subagents page I opened also lists 'fable' in that list. The omission is harmless because the text says 'such as'. FIX: Change 'fact 24' to 'section 3C'. Optionally add 'fable' to the alias list, or say the list is partial.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md — Section 3.5 ('This shape has a name: orchestrator-workers') versus the rung table in 3.3: Anthropic's article lists orchestrator-workers as a workflow pattern. The lesson maps it to rung 4 (multi-agent) while the rung 2 table covers only four patterns. A learner could be confused about whether orchestrator-workers is a fixed workflow. FIX: Add one sentence saying Anthropic files orchestrator-workers under workflows, and that this course places it on rung 4 because the model chooses the subtasks. Mark that placement as the content team's reading.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/resources.md with 8 sections and 25 key facts. The "little code, practical writing task" note for 6.5 is applied. I did not verify:
  - Nygard's original template page: the GitHub copy returned 503. The five ADR sections come from the Cognitect article instead.
  - The Agent SDK quickstart: `ANTHROPIC_API_KEY` is taken from the 6.1 brief, not re-opened.
  - Publication dates of the two Anthropic articles.
  - The TypeScript package version.
  - Any benchmark beyond Anthropic's 4x and 15x token figures.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md

Missing from brief: price figures and a full model ID; any cost benchmark beyond Anthropic's 4x/15x; Nygard's verbatim template; MADR content.

Unsure:
- 6.4 has no lesson.md yet, so pattern names follow its TOPICS row and brief.
- Subagents (4.3) is not a listed prerequisite, so I defined them in the lesson.
- The code sample merges reference A and B and trims to one subagent; changes are listed under it.
- The filled decision record and the three lab problems (invoice extraction, failing-test fix, twelve-vendor comparison) are my own.
- "Not run" line omitted under the document-only record.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.5-choosing-architecture/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md.

- The lab is three decision records, with an optional paid subagent step.
- The exercise is an offline Python `choose_rung` function plus a record linter (`lint_adr`).
- The debug task has three planted faults: no Agent tool, vague delegation, and no limits.

Gaps:
- Nothing was run.
- The optional lab step detects subagent calls with `getattr` on `name` ("Agent" or "Task"). The SDK's block class names aren't in resources.md.
- The linter's rules and word lists, and the 70-line limit, are my own design.
- lab.md and exercise.md already existed and were overwritten without being read first.
