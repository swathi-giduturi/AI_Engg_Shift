# Review — 1.7 How large language models work: training, predicting the next token, sampling, why a model can state false things

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 5 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lesson.md: Section 3.18 'Prior thinking blocks' (also resources.md fact 70, interview.md Q9) says earlier models 'strip' prior thinking blocks. The Steering thinking page says prior-turn blocks stay in context and are billed as input: 'all turns by default on keep-all models, only the last turn elsewhere'. The lesson does not say that the last turn's blocks are kept on the other models. FIX: Add: 'On other models only the last assistant turn's thinking is kept (billed as input); earlier turns' blocks are stripped.' Cite the Steering thinking page and the context-windows page, and say which half comes from which page.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lab.md: The Step 29 Cost line (line 913) says 'about 0.1 US cent in total'. The cost list at line 14 says 'at most about 0.3 US cent' for the same step. FIX: Change line 913 to 'at most about 0.3 US cent in total (six calls; see the cost list at the top)'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/exercise.md: The E2 spec's cache_read_multiplier bullet (line ~163) prices only 'tokens that were already sent in earlier turns' at the cache rate. The solution and check 2b (0.0187) also charge the previous reply at the cache rate, so a learner who follows the spec literally fails 2b. FIX: Reword it as: 'on every later turn, all of the history (system prompt, earlier user messages and earlier replies) costs in_price * multiplier, and only the new user message costs full price.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/debug.md: The intro bullets for 'The fake model' (lines ~19-24) list the four behaviours behind the four planted faults, which largely gives away the diagnoses. FIX: Shorten the intro to 'It stands in for the Claude client and behaves like it in the ways this lesson teaches. Read its code if you need to.' Keep the simplifications paragraph.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/review.md: History open item 1 still lists a 'Should fix' for check 4j that is itself wrong. P(cap at 3) = 0.34, so 'about 34%' and 'about 680' in exercise.md are correct. FIX: Close History item 1 as 'not a defect (0.34 verified)'. Leave exercise.md 4j unchanged.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 19 run, 12 passed, 1 reported failures before fixes; not run: Three deepening blocks are NOT RUN and passed py_compile only: lesson.md Sample 3 (needs torch, not installed), lesson.md Sample 5 and Sample 6 (need torch and transformers, not installed, and download a model; offline rule). Two live-API blocks, lesson.md Sample 7 and lab.md Step 29, passed py_compile only and were not executed (no key, no paid calls). No package was installed and no port was bound. No unexpected FAIL. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/code-check.md under "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.7/ (results in _results.json there).
- Links checked: https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost: matched. It confirms the effort levels and defaults (medium default on Opus 5.5 and Haiku 5.5), output_config.effort, soft guidance, max_tokens as the hard cap on thinking plus text, 'usually the better first lever', the Sonnet 5.5 and Haiku 5.5 prompt-steering note, the 348/312 example, the cache_creation_input_tokens=3546 example, and 'Don't build application logic that assumes every assistant turn starts with one'. It also adds 'only the last turn elsewhere' on prior thinking blocks (item 3). https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/: matched every quote and number (floating-point non-associativity, 'not entirely wrong ... full picture', atomic adds 'completely uninvolved', load and batch-size variation, about 20% versus cuBLAS, Qwen-3-8B with 1000 sequences at 26/55/42 s, 'performance is not disastrous'). https://platform.claude.com/docs/en/about-claude/pricing: matched the input/output prices, the Haiku 5.5 tier above 100k, the 1M window at standard pricing with the 900k/9k example, fast mode 'up to 2.5x' at $8/$40 for Opus 5.5, and that no reason is given for output costing more. It partly does not match the cache-read rule: Fable 5.2 is 0.025x, not 0.1x (item 2).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lab.md — Step 12, 'A note before you run' (line ~415), and step 14 'You should see': This text was written before the deepening and now contradicts it. It hedges: 'Check the models overview and the current docs for how thinking is counted ... thinking tokens may count toward max_tokens and output_tokens.' But lesson 3.18 and Sample 2 now state, with a source, that max_tokens is 'a hard cap on total output for the request, thinking and response text combined' and that thinking is billed as output inside output_tokens. I confirmed both on the Steering thinking page. The note also credits 'Thinking: Adaptive' to 'the models overview page', but resources.md fact 29 credits it to the Sonnet 5.5 overview page. FIX: Rewrite the note to match lesson 3.18: max_tokens caps thinking plus text, and thinking tokens are billed inside output_tokens (cite Steering thinking). Change 'models overview page' to 'Claude Sonnet 5.5 overview page'. Keep only the honest caveat that Python attribute access was not run.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lesson.md — Section 3.17, the sentence after the price table (line ~267). The same claim is in resources.md fact 52 and cheatsheet.md line ~211: The text says cache reads cost '0.1 times on most other models'. The lesson's own price table includes Fable 5.2, and the pricing page I opened prices Fable 5.2 (and Mythos 5.2, Fable 5.1, Mythos 5.1) cache hits at 0.025x base input ($0.20/MTok). A learner who costs a cached Fable 5.2 call from the lesson would be off by a factor of 4. resources.md leaves out a rule the page states. FIX: In all three files, write: 'Cache reads cost 0.05x base input on Sonnet 5.5 and Opus 5.5, 0.025x on Fable 5.2 (and Mythos 5.2, Fable/Mythos 5.1), and 0.1x on all other models.' Cite the pricing page.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lesson.md — Section 3.18 'Prior thinking blocks' (line ~293), resources.md fact 70, interview.md Q9 'Side effects': The lesson says earlier models 'strip' prior thinking blocks. The Steering thinking page I opened says prior-turn thinking blocks stay in context and are billed as input 'all turns by default on keep-all models, only the last turn elsewhere'. These two can be read as saying different things. The lesson also does not mention that on the other models the last turn's blocks are kept. FIX: Add the Steering thinking wording next to the context-windows claim: 'On other models only the last assistant turn's thinking is kept (billed as input); earlier turns' blocks are stripped.' Cite both pages, or say which page each half comes from.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lab.md — Step 29 'Cost' line (line ~913) compared with the cost list at the top (line ~14): Step 29 says 'about 0.1 US cent in total (see the cost list at the top)'. The cost list says 'at most about 0.3 US cent'. The two figures disagree. FIX: Change step 29 to 'at most about 0.3 US cent in total (six calls; see the cost list at the top)'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/exercise.md — E2 spec, cache_read_multiplier bullet (line ~163): The spec says 'the tokens that were already sent in earlier turns' are priced at the cache rate. The previous reply was never sent as input before; it was output. Yet the solution and check 2b (0.0187) charge everything except the new user message at the cache rate, previous reply included. A learner who follows the spec literally and charges the reply at full price gets a different number and fails check 2b. FIX: Reword it as: 'on every later turn, all of the history (system prompt, earlier user messages and earlier replies) costs in_price * multiplier, and only the new user message costs full price.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/debug.md — 'The fake model' intro bullets (lines ~19-24), especially the fourth bullet added in the deepening: The bullets describe the four behaviours that cause the four faults: it rejects temperature, wording varies, it stops at max_tokens, and a non-text block comes first about one call in three. That largely gives away the diagnoses, which the file says are only in solution.md. FIX: Shorten the intro to 'It stands in for the Claude client and behaves like it in the ways this lesson teaches. Read its code if you need to.' Keep the simplifications paragraph, because it states limits rather than answers.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/review.md — Open item 1: The tracking record still lists a 'Should fix' that is itself wrong. It claims check 4j should expect 0.36 (about 720 runs). With the NEXT table and the loop order in R3, P(cap at 3) = 0.4×0.6 + 0.3×0.2 + 0.2×0.2 = 0.34, so 'about 34%' and 'about 680' in exercise.md are correct. The range 600-760 is about ±3.8 standard deviations. FIX: Close item 1 as 'not a defect (0.34 verified)'. Leave exercise.md 4j unchanged.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/resources.md. Existing content was kept, and every new heading carries "(added 2026-11, deepening)". I added key facts 31-85 in sections 1A-1G, setup facts, reference code C-E, versions, 11 resources, maturity, team advice, and could-not-verify notes. I did not run any code. The pages were read through WebFetch summaries, and some were cut off.

Audit bullets (Missing subtopics, then Shallow sections):
- Transformer internals: VERIFIED (positional encoding is only the 2017 sinusoidal scheme)
- Logits and log-probabilities: PARTLY VERIFIED (OpenAI `logprobs` only; Claude API not checked)
- Prefill vs decode, KV cache, TTFT, why output costs more, why long context costs more: PARTLY VERIFIED (no source gives a reason output costs more; the link is my inference)
- Attention cost growth and context rot: VERIFIED
- Post-training (SFT, RLAIF, DPO, reward hacking, sycophancy): VERIFIED (abstracts and one blog)
- Reasoning and extended thinking: VERIFIED
- In-context learning: PARTLY VERIFIED (evidence only, no mechanism)
- Other decoding (beam search, penalties, min-p, seeds): VERIFIED
- Non-determinism at temperature 0: VERIFIED (one research post)
- Hallucination taxonomy, calibration, RAG: PARTLY VERIFIED (survey read in part; the RAG abstract does not mention hallucination)
- Embeddings as a concept: VERIFIED
- Model families, size trade-offs, mixture of experts: PARTLY VERIFIED (no source says Claude uses MoE)
- Shallow: parameters and training updates: VERIFIED (the source teaches a small digit classifier, not an LLM)
- Shallow: token IDs and the tokenizer-to-model step: VERIFIED
- Shallow: RLHF in two bullets: VERIFIED
- Shallow: how the end-of-turn token is emitted: PARTLY VERIFIED (the mechanism is my reading, flagged in section 7)
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lesson.md and cheatsheet.md. Every item in the audit's 1.7 list is covered, including the shallow-section items. The audit's Missing subtopics list was not re-checked bullet by bullet. I took its content from resources.md, which already holds the verified facts.

- Added lesson sections 3.11 to 3.23, Diagram 3 with a step-by-step walk, and Samples 3 to 8. They are also added to sections 6 to 10: real-world use, limits and trade-offs, mistakes 10 to 18, explain-it-back prompts 4 to 6, and sources. Each added heading is marked "(added 2026-11, deepening)".
- Removed the old "not covered" statements and rewrote the "not verified" list.
- Grep was disabled, so I did not read CODE_CHECK.md. The folder's code-check.md reported no real defects, and I made no code fixes.
- Still unverified, and stated as such in the lesson: why output tokens cost more, the LLM cost function, Claude logprobs, positional encoding in current models, and whether any Claude model is a mixture of experts.
- Samples 4 and 8 are my own design. The row-by-row softmax layout in Sample 4 is flagged for checking in the lab.
- Practice Builder: Extended the practice set for 1.7 using only lesson.md and resources.md. Nothing was run, so every new expected output is worked by hand.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/:
- lab.md: Part D, steps 20-29. Steps 20-28 are free and offline. Step 29 is an optional Haiku effort demo at about 0.1 US cent, with the cost stated.
- exercise.md: Part 2 (min-p, chat cost, reading replies that start with a thinking block) with its own check script.
- debug.md: fourth planted fault, `content[0].text`. I changed the fake model to sometimes return a thinking block.
- solution.md, rubric.md: matching answers, must-haves, quality items and gaps.
- quiz.md: 7 new questions with answers.
- interview.md: 4 senior questions with strong-answer notes and weak answers.

I could not use Grep, so I read DEPTH_AUDIT.md directly. I did not open CODE_CHECK.md; code-check.md showed no defects, so no fixes were made. The thinking block type name "thinking" is the fake's own.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/about-claude/glossary matched (temperature 0 not fully deterministic, pretraining, fine-tuning not offered, token size, context window). https://openai.com/index/why-language-models-hallucinate/ matched (definition, low-frequency facts, guessing rewarded, penalise confident errors, no true/false labels). https://platform.claude.com/docs/en/api/versioning matched (temperature, top_p, top_k removed in 2026-10-21 and a request returns 400; SDK sets the header). I also opened https://www.3blue1brown.com/lessons/gpt, which matched (T in the exponents, all weight to the maximum at T=0, the predict-sample-run-again loop).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/exercise.md — check_toy.py check 4j (lines ~287-290) and the note after 'Pass mark' (line ~315): The stated expectation is wrong. With the loop order in R3 and the NEXT table, a run reaches 3 generated tokens with probability 0.24 (very first) + 0.06 (hot, and, x) + 0.06 (cold, and, x) = 0.36, so about 720 of 2000 runs, not 'about 34%' or 'about 680'. The range 600 to 760 puts the upper bound only about 1.9 standard deviations above the mean (sd about 21), so a correct solution fails 4j on roughly 3% of runs. The diagnostic note 'near 440 where about 680 is expected' uses the same wrong numbers. FIX: Change the label to 'about 36% of runs hit the cap', widen the range to about 650 <= count <= 790, and change the note to 'near 720 expected'. Re-derive the '440' figure, or drop it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/review.md — Status and 'Links checked by reviewer' lines: The record still says 'NOT REVIEWED', 'Review rounds: 1' and 'Links checked: none'. This is stale for round 3, and the folder has a tenth file beyond the nine required. FIX: The orchestrator should update the status, round count and links-checked line to match this review. Keep review.md as the single tracking file.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/resources.md — Facts 24, 29-30 and Resources table row for models overview: The facts about the models overview (Jun 2026 knowledge cutoff, pricing) and the Sonnet 5.5 and thinking pages were not re-opened this round. All other statements I checked match their pages: glossary, OpenAI, versioning and 3Blue1Brown. No misattributed statement was found. FIX: No change required. Optionally re-verify the models overview and Sonnet 5.5 pages before release, because their dates and prices change fast.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/resources.md with all 8 sections and 28 key facts.

Main finding: the current Claude API (version 2026-10-21) and Claude Sonnet 5.5 return a 400 error for temperature, top_p and top_k. The brief therefore says to teach sampling with a toy Python sampler or an open model.

Could not verify:
- the Messages API reference text for those three parameters
- the API migration page
- release notes after 100,000 of 154,611 characters
- Hugging Face and Ollama install steps
- Python attribute access for stop_reason and usage (code was not run)
- the Karpathy video
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lesson.md

Missing from brief (not filled from memory): what "parameters" are and how training changes them; what a token ID is; how a model decides it has finished; Hugging Face/Ollama install steps; JD R1 wording (taken from the 2.2 reference lesson, JD.md not opened).

Unsure: the toy sampler is our own design from the brief's team advice, not reference code. Unbacked details are flagged in the lesson: temperature formula (score / T), top-k-before-top-p order, `random.choices` weight handling. The expected-probability table is hand arithmetic. Nothing was run.

- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run. All expected numbers are hand arithmetic, including the ranges in check_toy.py.
- Lab step 15: unverified whether sending `temperature` fails as an API 400 or inside the SDK.
- Python attribute access for `usage` is unverified, as in resources.md.
- The exercise's `<end>` token, cap ordering and the debug task's word-as-token fake model are toy devices of mine, labelled as such.
- Cost figures use resources.md prices only.
