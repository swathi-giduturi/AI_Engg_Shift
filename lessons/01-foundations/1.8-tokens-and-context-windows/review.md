# Review — 1.8 Tokens and context windows

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 5 (Blockers: 0)
- New problems from the fixes: none. Item 1 (Should fix) is closed. In resources.md fact 43 the 1,024 group is now 'Opus 4.8, Sonnet 5, Sonnet 4.6', with a note that the page gives no minimum for Sonnet 4.5 (its pricing row says 'retired, except on Amazon Bedrock'). lesson.md section 3.13 (line 251) matches. I re-opened https://platform.claude.com/docs/en/build-with-claude/prompt-caching and it matched: 1,024 tokens for Opus 4.8, Sonnet 5, Sonnet 4.6, Opus 4.1, Opus 4 and Sonnet 4; 512, 2,048 and 4,096 groups as the files state; Sonnet 4.5 only in the pricing table. No other file repeats the old Sonnet 4.5 / 1,024 claim (the cheatsheet has none).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md: Section 5, line 399, still says 'Three short scripts... All three read the key from the environment'. Section 5 has eight examples, and Examples 5 to 7 run offline with no key. This was left alone on purpose because it is Minor. FIX: Replace it with: 'Eight short scripts. Each one stands alone. Examples 1 to 4 and 8 call the API and read the key from the environment, as in 1.6, and never print it. Examples 5 to 7 are offline arithmetic and need no key.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md: Section 6, line 756, still says 'Not verified: exactly what the model sees in place of cleared content'. The context-editing page says cleared results are replaced with placeholder text. resources.md fact 60 also leaves out the clear_at_least and exclude_tools defaults (None) and the rule for the clear_thinking keep default. Left alone on purpose because it is Minor. FIX: Add the placeholder-text statement and those defaults to fact 60, with the URL. Change the lesson bullet to: 'Cleared tool results are replaced with placeholder text telling Claude they were removed (the page does not give the exact text).'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/quiz.md: Line 3 still says '10 questions, from easy to hard'. The quiz has 17 questions in two blocks. Left alone on purpose because it is Minor. FIX: Change it to: '17 questions in two blocks: questions 1 to 10 (pass mark 8 of 10) and the added questions 11 to 17 (pass mark 5 of 7).'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md: Five cited pages have no row in the Section 5 Resources table: prompt-caching, prompting best practices (long context), reduce-latency, the glossary and the tiktoken README. Left alone on purpose because it is Minor. FIX: Add a row for each page with link, what it covers, prerequisites, time and an Essential/Optional label (prompt-caching: Essential, 20 min; the other four: Optional).
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/review.md: The review record is out of date. The current block does not mark the earlier round-3 items 1, 3 and 4 as closed. After this round it also still lists item 1 (Sonnet 4.5 minimum) as open, but that item is now fixed. Left alone on purpose because it is Minor. FIX: Mark the earlier items and this round's item 1 as closed, and update the counts ('Open items: 5, all Minor').

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 23 run, 14 passed, 0 reported failures before fixes; not run: 9 of 23 blocks were not run, and each got a py_compile check, which passed for all 9. 7 are LIVE (they call the Claude API or need a key): lesson.md 533, 637, 708, 748; lab.md 560, 851, 886. 2 are NOT RUN because tiktoken is not installed and its encoding needs a network download: lesson.md 185, lab.md 594. One extra run, the debug repro against the fixed code (solution.md 497), also passed, for 15 runs in total. The exercise checker (exercise.md 499) ran against the reference context_tools from solution.md Part C, which the learner would normally write. Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/code-check.md under "## Deepening run (2026-11-27)". Staged copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.8/.
- Links checked: (1) https://platform.claude.com/docs/en/build-with-claude/compaction: MATCHED. I checked the opening definition sentence, 'Use on-demand compaction wherever it is available', the two beta kinds, header compact-2026-09-04 for on-demand, 'each kind has its own beta header', and the 'Choose it when', background and keep-recent-turns rows. (2) https://platform.claude.com/docs/en/build-with-claude/context-editing: MATCHED. I checked beta header context-management-2025-06-27, clear_tool_uses_20250919 (trigger default 100,000, input_tokens or tool_uses; keep default 3; clear_tool_inputs default false), clear_thinking_20251015 (keep default thinking_turns 1, or 'all'), clear_thinking listed first, applied_edits with cleared_tool_uses, cleared_thinking_turns and cleared_input_tokens, compaction as 'the primary strategy', and the beta status. The page also says cleared results are replaced by placeholder text, which the lesson lists as unverified (item 3). (3) https://platform.claude.com/docs/en/build-with-claude/prompt-caching: PARTLY MATCHED. These match: the 1.25x / 2x / 0.1x multipliers, 0.05x for Opus 5.5 and Sonnet 5.5, 0.025x for Fable and Mythos 5.2/5.1, the 5-minute default refreshed at no cost, short prompts processed without caching and no error, automatic top-level cache_control, and the total_input_tokens formula. This does not match: the page does not list Sonnet 4.5 at 1,024 tokens (item 1).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md — Section 1b, fact 43 ('Minimum cacheable length varies: ... 1,024 (e.g. Sonnet 5, Sonnet 4.5)'); the same claim is repeated in lesson.md section 3.13, line 251 ('1,024 on others (Sonnet 5, Sonnet 4.5)'): The claim is credited to the prompt-caching page, but the page does not say it. I re-opened the page on 2026-12-01. Its list of minimum cacheable lengths gives 512 for Fable 5.2/5.1/5, Mythos 5.2/5.1/5, Opus 5.5, Opus 5, Sonnet 5.5 and Haiku 5.5. It gives 1,024 for Opus 4.8, Sonnet 5, Sonnet 4.6, Opus 4.1, Opus 4 and Sonnet 4. It gives 2,048 for Mythos Preview and Opus 4.7, and 4,096 for Opus 4.6, Opus 4.5 and Haiku 4.5. Sonnet 4.5 is not in the list at all. The only place the page names it is the pricing table, where it is marked 'retired, except on Amazon Bedrock'. FIX: In fact 43, change '1,024 (e.g. Sonnet 5, Sonnet 4.5)' to '1,024 (e.g. Opus 4.8, Sonnet 5, Sonnet 4.6)'. Add a note that the page lists no minimum for Sonnet 4.5, which is retired except on Bedrock. Make the same change in lesson.md section 3.13: '1,024 on others (for example Opus 4.8, Sonnet 5, Sonnet 4.6)'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md — Section 5 opening paragraph, line 399 ('Three short scripts. Each one stands alone. All three read the key from the environment'): The text is out of date and contradicts the added material. Section 5 now has eight examples. Examples 5, 6 and 7 are offline arithmetic and read no key. The previous review raised this and it is still open. FIX: Replace it with: 'Eight short scripts. Each one stands alone. Examples 1 to 4 and 8 call the API and read the key from the environment, as in 1.6, and never print it. Examples 5 to 7 are offline arithmetic and need no key.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md — Section 6, 'Limits and failure modes of context editing', last bullet ('Not verified: exactly what the model sees in place of cleared content'); resources.md fact 60: The context-editing page answers this. It says the API 'replaces each cleared result with placeholder text indicating to Claude that it was removed' and does not give the exact string. It also gives the defaults left out here: `clear_at_least` and `exclude_tools` default to None. A `clear_thinking_20251015` strategy sent without `keep` gets the value 1 on every model, and a request without that strategy gets the per-model default. The 'not verified' caveat is now weaker than it needs to be. FIX: Add these points to fact 60 with the page URL. Then change the lesson bullet to: 'Cleared tool results are replaced with placeholder text telling Claude they were removed (the page does not give the exact text). The page's code sample was not copied here; copy it from the page in the lab.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/quiz.md — Line 3 ('10 questions, from easy to hard'): The quiz now has 17 questions. Questions 11 to 17 were added later with their own pass mark, so the intro miscounts. FIX: Change it to: '17 questions in two blocks: questions 1 to 10 (pass mark 8 of 10) and the added questions 11 to 17 (pass mark 5 of 7).'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md — Section 5 Resources table: CLAUDE.md section 3 asks for a link, coverage, prerequisites, time and an Essential/Optional label for every resource. Five pages are cited in lesson section 10 and in the facts but have no row in the table: the prompt-caching page, the prompting best practices page (long context), the reduce-latency page, the glossary and the tiktoken README. FIX: Add a row for each one. Suggested labels: prompt-caching (Essential, 20 min), prompting best practices long-context section (Optional, 10 min), reduce-latency (Optional, 10 min), glossary (Optional, 5 min), tiktoken README (Optional, 10 min).
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/review.md — 'Current status' and 'Open items' (items 1 and 3): The record is out of date. Item 1 (lesson section 10, line 995 caveat) is fixed: line 1001 now covers only the `trigger` placement. Item 3 (interview Q6 attribution) is fixed: Q6 now credits the context-windows and context-editing pages. The record still lists both as open. FIX: Mark items 1, 3 and 4 as closed. Replace the open-items list with the items from this round 4 review.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md (existing content kept; fact 22 edited because compaction now has two beta kinds). Added section 1b (facts 30-62), setup facts, samples D-F, versions, 7 resources, maturity, team advice and could-not-verify items, all marked "(added 2026-11, deepening)".

Audit bullets:
- How tokenizers work (BPE, vocabulary): PARTLY VERIFIED. BPE is from the Hugging Face course and the glossary. Claude's own tokenizer details are not documented. The claim that numbers, code, whitespace and non-English text tokenize less efficiently is not stated in any source opened.
- Image and PDF token cost: VERIFIED.
- Quadratic cumulative cost of a growing conversation: PARTLY VERIFIED. The docs confirm the full history is re-sent each turn and give the cache pricing. "Quadratic" is our own arithmetic.
- Token-based rate limits: VERIFIED.
- "Lost in the middle": PARTLY VERIFIED. Only the arXiv abstract was opened, plus Anthropic's long-context prompting advice. Nothing says whether current Claude models show the effect.
- Concrete trimming strategies: PARTLY VERIFIED. Compaction, context editing and tool search are verified. Client-side trimming has no official source.
- Latency of input vs output size: PARTLY VERIFIED. The docs say fewer tokens is faster but give no numbers or relative weights.
- Local tokenizers (tiktoken): PARTLY VERIFIED. The tiktoken README says it is for OpenAI models. How far it mis-estimates Claude is unmeasured.
- Shallow section 6, compaction, context editing and tool search: VERIFIED. The compaction-threshold, context-editing and prompt-caching pages were cut off, and two code samples came via fetch summaries.
- Shallow section 3.2, tokens-vs-words table with no mechanism: PARTLY VERIFIED, same limits as the tokenizer bullet.
- Lesson Builder: Edited lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/. Every audit bullet is closed.

The audit's 1.8 section was not directly searchable, because Grep is disabled. I read DEPTH_AUDIT.md in chunks and used the 1.8 entry in section 2b.

Added to lesson.md:
- BPE toy example, and a clear statement that Anthropic's tokenizer is undocumented.
- tiktoken, image and PDF token cost, quadratic cost growth, caching, and ITPM/OTPM rate limits.
- Lost in the middle, latency, and trimming.
- Compaction (on-demand and threshold), context editing and tool search, with parameters and failure modes.
- Examples 4 to 8, mistakes 11 to 17, explain-it-back prompts 4 to 7, and updated sources.

Could not verify, and said so in the lesson:
- Where `trigger` sits inside the threshold compaction edit.
- The message shape for putting a compaction block back into `messages`.
- The tiktoken install line.
- How much tiktoken differs from Claude's count.
- Any official source for the "less efficient text" explanation or the quadratic growth.

I checked code-check.md. It had no failures in lesson.md, so I changed no code. The one finding, a lab.md indentation problem, is in another file.
- Practice Builder: Deepened the 1.8 practice set. I edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/. Nothing was run.

- **Lab:** Part B, steps 11-20. They cover toy BPE, a tokenizer probe with optional tiktoken, quadratic cost, image and PDF estimates, whole-turn trimming, compaction rules with an optional live call, tool-definition cost, a token-bucket and ITPM model, a needle test and a latency probe. Offline steps show hand-computed expected output.
- **Exercise:** Part 2, `context_tools.py` with a 41-line offline check script.
- **Debug:** Part 2 with 3 more faults.
- **Solution:** Parts C and D.
- **Rubric:** Part 2 section.
- **Quiz:** questions 11-17.
- **Interview:** questions 6-10.
- **Code-check fix:** the `common.py` block in lab Step 0 is now outside the list, so copying it gives no `IndentationError`. I also added a note to debug.md that the `...` in the scenario 1 traceback is abbreviated.

I could not run any code. Grep was disabled, so I read DEPTH_AUDIT.md in full instead. lesson.md and resources.md already covered every 1.8 audit bullet, so I changed only the practice files. The real compaction block shape and the `tiktoken` install and network behaviour are not in the sources, so those steps use stand-ins and say so.

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 23 run, 14 passed, 0 reported failures before fixes; not run: 9 of 23 blocks were not run, and each got a py_compile check, which passed for all 9. 7 are LIVE (they call the Claude API or need a key): lesson.md 533, 637, 708, 748; lab.md 560, 851, 886. 2 are NOT RUN because tiktoken is not installed and its encoding needs a network download: lesson.md 185, lab.md 594. One extra run, the debug repro against the fixed code (solution.md 497), also passed, for 15 runs in total. The exercise checker (exercise.md 499) ran against the reference context_tools from solution.md Part C, which the learner would normally write. Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/code-check.md under "## Deepening run (2026-11-27)". Staged copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.8/.
- Links checked: (1) https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand: matched. Checked the beta header compact-2026-09-04; the model list (opus-5-5, sonnet-5-5, haiku-5-5 and sonnet-4-6 included, haiku-4-5 absent); the swap `history = [{"role": "assistant", "content": summary.content}]` after the stop_reason check; the to_dict / model_dump(exclude_none=True) note; the exact placement sentence; instructions up to 16,384 characters; the empty-content stop_reason table; the 400 compaction_block_misplaced, signature_invalid and content_mismatch errors and the 529 compaction_unavailable error; the two silent mistakes; usage.iterations; no combining with context_management; images, documents and URLs lost; the token counting endpoint ignoring compaction; the tool-call rejection; and 'compact before you outgrow it'. (2) https://platform.claude.com/docs/en/build-with-claude/vision: matched. Checked the ⌈w/28⌉×⌈h/28⌉ formula; both tiers (2,576 px / 4,784 tokens and 1,568 px / 1,568 tokens); every example row (64, 1,296, 1,521, 1,560/2,691, 1,564/3,888, 1,560/4,784 with the resize sizes); 'roughly three times'; 8000x8000 px; 10 MB; the 100/600 images; the more-than-20-images rule with 3,000 px; 128 MB; and the base64 'every turn' sentence. (3) https://platform.claude.com/docs/en/api/rate-limits: matched. Checked RPM/ITPM/OTPM; the token bucket sentence and the 60 RPM = 1 per second example; the cache-aware ITPM fields; the 2M ITPM at 80 percent = 10M example; the OTPM/max_tokens sentence; the Sonnet 5.5 rows for Start, Build and Scale (4,000/2M/400k, 10,000/5M/1M, 13,000/10M/2M); Haiku 4.5 Start (1,000/2M/400k); ramp_limit_exceeded (cache reads excluded, Batches exempt); enforced_spend_limit_reached with no retry-after; and the anthropic-ratelimit-* headers with RFC 3339 reset times and remaining values rounded to the nearest thousand. Every audit bullet is closed: BPE and vocabulary, with the 'less efficient text' part labelled as judgement; image and PDF cost; quadratic cost, labelled as arithmetic; rate limits; lost in the middle; trimming; latency, with no documented numbers stated as such; tiktoken; and the shallow Section 6 and 3.2 items. Fake-client, BPE, growth, image, trim, compaction-rule and token-bucket outputs were hand-checked and are correct.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md — Section 10, 'Not verified in the brief' list, line 995: This line still says the message shape for putting a compaction block back into `messages` was 'not shown in the brief'. Example 8, Diagram 3 step 4, lab Step 16a and resources fact 56 now quote the documented swap: `history = [{"role": "assistant", "content": summary.content}]`, plus the placement rule. The compaction-on-demand page, re-opened in this review, shows both. So the old caveat contradicts the new material. FIX: Shorten the bullet to cover only the part that is still unverified: where `trigger` goes inside the threshold `compact_20260112` edit. Remove 'and the message shape for placing a compaction block back into `messages`'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md — Section 5 opening line (line 397): The text says 'Three short scripts ... All three read the key from the environment'. Section 5 now has eight examples. Examples 5, 6 and 7 are offline and read no key, and Examples 4 to 8 were added later. FIX: Change it to: 'Eight short scripts. Examples 1 to 4 and 8 call the API and read the key from the environment, as in 1.6. Examples 5 to 7 are offline arithmetic and need no key.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/interview.md — Question 6, 'Context editing as a finer tool' bullet: It credits 'the compaction page' with calling compaction the primary strategy for long conversations. resources.md gives that statement to the context-windows page (fact 22) and the context-editing page (fact 60), not to a compaction page. FIX: Change 'the compaction page calls compaction the primary strategy' to 'the context-windows and context-editing pages call compaction the primary strategy'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/review.md — Line 6 'Open items': The record says lab.md Step 4 'Why', Step 16a and Step 17 are 'still to be checked' against the two-samples wording and the documented swap shape. All three now match: Step 4 and Step 17 say the samples are not a controlled pair, and Step 16a quotes the documented swap and the placement rule. The record is out of date. FIX: Mark those three lab items as closed in round 3, and list the Minor items from this review as the open items.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md (existing content kept; fact 22 edited because compaction now has two beta kinds). Added section 1b (facts 30-62), setup facts, samples D-F, versions, 7 resources, maturity, team advice and could-not-verify items, all marked "(added 2026-11, deepening)".

Audit bullets:
- How tokenizers work (BPE, vocabulary): PARTLY VERIFIED. BPE is from the Hugging Face course and the glossary. Claude's own tokenizer details are not documented. The claim that numbers, code, whitespace and non-English text tokenize less efficiently is not stated in any source opened.
- Image and PDF token cost: VERIFIED.
- Quadratic cumulative cost of a growing conversation: PARTLY VERIFIED. The docs confirm the full history is re-sent each turn and give the cache pricing. "Quadratic" is our own arithmetic.
- Token-based rate limits: VERIFIED.
- "Lost in the middle": PARTLY VERIFIED. Only the arXiv abstract was opened, plus Anthropic's long-context prompting advice. Nothing says whether current Claude models show the effect.
- Concrete trimming strategies: PARTLY VERIFIED. Compaction, context editing and tool search are verified. Client-side trimming has no official source.
- Latency of input vs output size: PARTLY VERIFIED. The docs say fewer tokens is faster but give no numbers or relative weights.
- Local tokenizers (tiktoken): PARTLY VERIFIED. The tiktoken README says it is for OpenAI models. How far it mis-estimates Claude is unmeasured.
- Shallow section 6, compaction, context editing and tool search: VERIFIED. The compaction-threshold, context-editing and prompt-caching pages were cut off, and two code samples came via fetch summaries.
- Shallow section 3.2, tokens-vs-words table with no mechanism: PARTLY VERIFIED, same limits as the tokenizer bullet.
- Lesson Builder: Edited lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/. Every audit bullet is closed.

The audit's 1.8 section was not directly searchable, because Grep is disabled. I read DEPTH_AUDIT.md in chunks and used the 1.8 entry in section 2b.

Added to lesson.md:
- BPE toy example, and a clear statement that Anthropic's tokenizer is undocumented.
- tiktoken, image and PDF token cost, quadratic cost growth, caching, and ITPM/OTPM rate limits.
- Lost in the middle, latency, and trimming.
- Compaction (on-demand and threshold), context editing and tool search, with parameters and failure modes.
- Examples 4 to 8, mistakes 11 to 17, explain-it-back prompts 4 to 7, and updated sources.

Could not verify, and said so in the lesson:
- Where `trigger` sits inside the threshold compaction edit.
- The message shape for putting a compaction block back into `messages`.
- The tiktoken install line.
- How much tiktoken differs from Claude's count.
- Any official source for the "less efficient text" explanation or the quadratic growth.

I checked code-check.md. It had no failures in lesson.md, so I changed no code. The one finding, a lab.md indentation problem, is in another file.
- Practice Builder: Deepened the 1.8 practice set. I edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/. Nothing was run.

- **Lab:** Part B, steps 11-20. They cover toy BPE, a tokenizer probe with optional tiktoken, quadratic cost, image and PDF estimates, whole-turn trimming, compaction rules with an optional live call, tool-definition cost, a token-bucket and ITPM model, a needle test and a latency probe. Offline steps show hand-computed expected output.
- **Exercise:** Part 2, `context_tools.py` with a 41-line offline check script.
- **Debug:** Part 2 with 3 more faults.
- **Solution:** Parts C and D.
- **Rubric:** Part 2 section.
- **Quiz:** questions 11-17.
- **Interview:** questions 6-10.
- **Code-check fix:** the `common.py` block in lab Step 0 is now outside the list, so copying it gives no `IndentationError`. I also added a note to debug.md that the `...` in the scenario 1 traceback is abbreviated.

I could not run any code. Grep was disabled, so I read DEPTH_AUDIT.md in full instead. lesson.md and resources.md already covered every 1.8 audit bullet, so I changed only the practice files. The real compaction block shape and the `tiktoken` install and network behaviour are not in the sources, so those steps use stand-ins and say so.


- Status: PASS with minor items
- Deepening pass (2026-11 to 2026-12-01): resources.md now has 62 key facts; lessons 1.6 and 1.7 exist. Latest fix round closed: fact 55 compaction-choice guidance, fact 22 and lesson section 6 tool-search split, section 3.4 and fact 16 two-samples wording, fact 29 glossary contradiction, Example 8 message shape (fact 56), Example 5 READ note for 0.05-multiplier models, and this record. Items 1 to 4 below are from earlier rounds and were closed by later fixes.
- Review rounds: 2 original rounds plus the deepening review rounds and the current fix round
- Open items: 0 known after this fix (Blockers: 0); lab.md Step 4 "Why", Step 16a and Step 17 still to be checked against the two-samples wording and the documented swap shape (not edited in this round)
- Links checked by reviewer: I opened all of these; every one matched what the lesson and resources.md say. (1) https://platform.claude.com/docs/en/build-with-claude/token-counting matched: the 14 and 403 samples, RPM 5,000/10,000/20,000, the roughly 30 percent newer-tokenizer note, the system-added tokens not billed, the invalid_request_error cases, no prompt caching, and header 2026-10-21. (2) https://platform.claude.com/docs/en/build-with-claude/context-windows matched: the 1M and 200k model lists, 128k output, the overflow cases, thinking retention, context awareness only on Sonnet 4.5 and Haiku 4.5, the cache fields, 600 and 100 images, and context rot. (3) https://platform.claude.com/docs/en/models/overview matched: model IDs, $2/$10 for Sonnet 5.5, $1/$5 for Haiku 4.5, 200K for Haiku 4.5, 555k/750k/150k words, and max_input_tokens in the Models API. Beyond the three required, I also opened and confirmed (4) the Python SDK page: count_tokens, Usage(25,13), the error classes, Python 3.10+, SDK 2.0.0 for 2026-10-21. (5) The handling-stop-reasons page: the stop_reason table and the model_context_window_exceeded sample. (6) The glossary page: the Tokens definition and 3.5 characters per token. I hand-checked the fake-client arithmetic in the exercise and debug scenarios and found no errors.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md — Fact 22; matching list in lesson.md section 6 ("Keep the context small on purpose"): Fact 22 and the lesson list the tool search tool among the docs' ways to manage context growth. The context-windows page mentions it only as a way to cut the context used by tool definitions ("defer tool definitions with the tool search tool"). Compaction and context editing are the pages' growth techniques. This is a small mis-attribution. FIX: Reword to: "the tool search tool defers tool definitions to reduce the context they use". List it separately from compaction and context editing in resources.md and lesson.md section 6.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lab.md — Step 4 "Why" (also resources.md fact 16 and lesson.md section 3.4): The text says "the same kind of request counted 14 tokens without a tool and 403 with one get_weather tool". On the token-counting page the two samples differ. The 14 sample has a system prompt and "Hello, Claude". The 403 sample has no system prompt and a longer user message ("What's the weather like in San Francisco?"). It is not a controlled comparison. The lesson's "same style" wording is also loose. FIX: Say that these are two separate documented samples, and that the 403-token sample includes a tool definition. Keep the conclusion "tool definitions cost tokens". Do not imply that the tool alone adds 389 tokens.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md — Fact 29; Section 8; lesson.md section 3.2 and section 10: These say the glossary page was not opened. I opened it. Its Tokens entry says tokens are "the smallest individual units of a language model", and a token is about 3.5 English characters on earlier models. It also says Claude 4.7 and later models give about 30 percent more tokens. The lesson's wording matches, so the "not verified" caveat is now stale. It is not a wrong claim. FIX: Mark the glossary as opened and confirmed in resources.md. Remove the "content team did not open the glossary" caveats from lesson.md sections 3.2 and 10.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/review.md — Status and Notes from the team: The record still says "Review rounds: 1", "NOT REVIEWED", "26 key facts", and that lessons 1.6 and 1.7 had no folders. resources.md now has 29 facts, and 1.6 and 1.7 exist. FIX: Update the review record to round 2 and the current fact count. Remove the stale 1.6 and 1.7 remark.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/resources.md with all eight sections and 26 key facts (now 62 after the deepening pass). Could not verify:
  - The current `anthropic` package version. The docs don't state it; it is only retrievable at runtime.
  - Whether a request rejected as "prompt is too long" is billed.
  - The full error JSON body.
  - The pricing page and the "Effective context engineering" article. I didn't open either.
  - The last ~24k characters of the handling-stop-reasons page.
  - (Stale, resolved: lessons 1.6 and 1.7 now exist.)
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md

  Missing from brief (flagged in the lesson, not filled from memory):
  - Sourced definition of "token"/"tokenizer" (relies on 1.7).
  - Exception class and error body for the 400; Example 3 catches `Exception`.
  - Whether `count_tokens` accepts over-window input; whether rejected requests are billed; request byte limits.
  - Models API call syntax (mentioned, no code).

  Unsure:
  - Example 3 repeat count (25,000) is a guess; script guards by counting first.
  - `fits` helper and 10% margin are team design, labelled so.
  - 1.6/1.7 lessons absent; names not aligned.
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.8-tokens-and-context-windows/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

  Could not do from the inputs:
  - No code was run. The stated outputs for the fake client, `check_offline.py` and `repro.py` were worked out by hand.
  - The SDK exception class for the 400 and whether a rejected request is billed are unknown; lab step 9 has the learner record both.
  - Lab steps 9 and 10 may cost about 25 cents each; flagged in the lab.
  - The debug code appends `response.content` unexplained (taught in 2.1), flagged as correct.
