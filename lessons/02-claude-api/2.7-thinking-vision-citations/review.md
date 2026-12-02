# Review — 2.7 **New.** Extended thinking, images, PDFs and citations

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 18 run, 10 passed, 0 reported failures before fixes; not run: 8 live blocks were syntax-checked only, not run, because they call the Claude API: D01 (lesson.md Part 3b), D02 (lesson.md Part 4), D03 (lesson.md Part 5), D04 (lesson.md Part 6), D05 (lesson.md Part 7), D08 (lab.md Step 13), D10 (lab.md Step 14), D15 (lab.md Step 19). Offline blocks ran with ANTHROPIC_API_KEY unset and ANTHROPIC_BASE_URL on a dead local port. D06 is a stub with no expected output (prints None). No failures.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/thinking - MATCHED. Checked: toggling mid-turn silently turns thinking off; the required, recommended and allowed rules for passing blocks back; that `redacted_thinking` must be passed back and that filtering on `type == "thinking"` drops it; the list of models with interleaved thinking; the progress-update models, at most one per tool call, and the display table; `between_tools` at effort high or below, with no other field; keep-all versus last-turn-only models; the sampling-parameter model list, top_p default 0.99, and the 2026-10-21 rule; forced tool use rejected on Opus 5.5, Sonnet 5.5 and Fable/Mythos 5.2/5.1; streaming required above 21,333; batch recommended above about 32k. https://platform.claude.com/docs/en/build-with-claude/files - MATCHED. Checked: out of beta and header optional; client.files namespace; upload response fields; 500 MB per file and 1 TB per organization; expires_in_seconds 3,600 to 7,776,000 and what happens after expiry (404, failure before inference, metadata kept 30 days); limit default 20 and max 1,000, ids[] up to 100; error codes 404, 400 and 413; operations free; not ZDR-eligible; workspace scope, never accept file_id from users, one workspace per tenant; about 500 requests per minute. https://platform.claude.com/docs/en/build-with-claude/search-results - MATCHED. Checked: two ways to supply; citations off by default and all-or-nothing; search_result_index counted across the whole request; end_block_index exclusive; whole blocks, not substrings; the tool_result mixing rule gives a validation error; blocks only in user messages; return 'No results found.' as text; a JSON-only prompt can give few or no citations. Extra checks: vision page MATCHED (computer-use and browser-use images rejected rather than downscaled; both oversized-image spellings appear on the page, which the lesson honestly marks as unverified; 1456x819; $1.30, $5.18, $19.14). Prompt-caching page MATCHED (0.05x read on Opus 5.5 and Sonnet 5.5; 512, 1,024 and 4,096 minimums).

### Open items

1. [Minor] lesson.md — Section 2 Prerequisites; sections 3.12, 4 (streaming flow), 5 Part 5: The new streaming material uses `content_block_start`, `content_block_delta`, `message_delta`, `message_stop`, `.stream()` and `get_final_message()` but never defines them. Streaming is topic 2.5, which is not one of this topic's prerequisites (2.3 and 2.6 lead back to 2.2, not 2.5). Section 2 also never names tool use (2.2), although sections 3.9 and 3.10 depend on `tool_use`, `tool_result` and `tool_choice`. FIX: In section 2, add one line saying the learner should have done 2.2 (tool use, reached through 2.3) and either 2.5 (streaming) or the short definitions in 3.12. At the top of 3.12, add one sentence each defining a stream event, a content block delta and the final `message_delta`.
2. [Minor] interview.md — Question 2, 'A strong answer contains', 4th bullet: It says 'a forced `tool_choice` gives none' (no thinking block) and gives no model limit. Lesson 3.6 and 3.9 were corrected to say forced tool use is a 400 on Sonnet 5.5 and Opus 5.5 (the thinking page, 'Response prefill and forced tool use'). So the interview answer is now less precise than the lesson. FIX: Change it to: 'a forced `tool_choice` gives no thinking block where it is accepted; on Sonnet 5.5, Opus 5.5 and the Fable/Mythos 5.x models it is a 400, so use `auto`.'
3. [Minor] lesson.md — Section 10 Sources: Section 3.16b and section 6 cite and quote the token-counting page (https://platform.claude.com/docs/en/build-with-claude/token-counting), but section 10 does not list it. FIX: Add 'Token counting (added 2026-11): https://platform.claude.com/docs/en/build-with-claude/token-counting' to section 10.
4. [Minor] resources.md — Section 5 Resources table, row 'Thinking in tool and multi-turn workflows', Prerequisites column: The column reads 'Thinking page, 2.3 tool use'. In TOPICS.md, 2.3 is Structured output and tool use is 2.2. FIX: Change it to 'Thinking page, 2.2 tool use'. Make the same change in the 'Handle tool calls' row, which lists '2.3' as its prerequisite.
5. [Minor] lesson.md — Section 5 Part 1 code, `run()` return dict: `u.output_tokens_details.thinking_tokens` is read directly. The lab's `common.thinking_tokens()` reads the same field with `getattr`, because 'a run with no thinking may not fill it the way you expect'. The lesson sample can therefore raise AttributeError on the OFF (`between_tools`) run, where the lab code would not. Lesson and lab handle the same field differently. FIX: Use the lab's guarded read, `getattr(getattr(u, 'output_tokens_details', None), 'thinking_tokens', 0) or 0`, or note that the lab's helper is the safer version.
6. [Minor] lab.md — Step 11, 'Why' paragraph: It says 200 tokens is 'under the 1,568-token standard cap, so there is no resizing'. The lab model, Sonnet 5.5, is a Claude 4.7-or-later model, so it uses the high-resolution tier (4,784 tokens, 2,576 px), per the vision page. The conclusion is still right, but the wrong tier is named. FIX: Change it to 'under both caps (1,568 standard, 4,784 high-resolution, which applies to Sonnet 5.5), so there is no resizing'.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.7-thinking-vision-citations/resources.md. I added key facts 31-80 (sections 1b-1i), a symptom-to-fix table, setup facts, reference code D-H, 6 resources, maturity and team advice, and an expanded "Could not verify". Nothing was executed.

Corrections to existing text:
- Fact 16: forced tool_choice returns a 400 on Sonnet 5.5 and Opus 5.5.
- The reading note and the "Could not verify" bullet about the unread Thinking page.

Audit bullets:
1. Thinking with tool use: VERIFIED
2. Interleaved thinking and between_tools: VERIFIED
3. redacted_thinking: VERIFIED
4. Multi-turn thinking: VERIFIED
5. Streaming thinking: VERIFIED
6. Effort as a cost lever: VERIFIED
7. Images: PARTLY VERIFIED. Base64 and Files API code, several images, image in tool_result and preprocessing are verified. OCR vs vision is NOT VERIFIED, and the oversized-image parameter name is inconsistent on the vision page.
8. Files API: VERIFIED
9. Other citable sources: VERIFIED. Streaming `citations_delta` is only shown as an abbreviated event example.
10. PDF via url and file sources, splitting, caching: PARTLY VERIFIED. The PDF batches section was not opened, and the prompt caching page was only partly read.
11. Shallow Section 8 (symptom to fix): VERIFIED

Section 7 "legacy manual mode / Not covered list" was not separately re-verified.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.7-thinking-vision-citations/. Every new heading is marked "(added 2026-11, deepening)". All ten audit "Missing subtopics" and three "Shallow sections" bullets are closed from resources.md.

- **Concepts:** new 3.9 to 3.16.
- **Flows:** tool-loop and streaming flows added to section 4.
- **Samples:** Parts 3b to 8 added to section 5, each with the "Not run" line.
- **Sections 6 to 10:** extended. Section 8 now has a 22-row symptom-to-fix table.
- **Replaced "not covered" text:** the "Not covered" bullet in section 7 now points to the new sections. The OCR line was not rewritten into an OCR-vs-vision comparison, because resources.md could not verify one.
- **Contradiction fixed:** forced `tool_choice` is rejected on Sonnet 5.5 and Opus 5.5.
- **Code check:** code-check.md reports 0 failures, and I read no CODE_CHECK.md rows because Grep was disabled. No fixes were needed.
- **Unverified in resources.md:** OCR vs vision, the oversized-image control name, manual-mode interleaved thinking, full streaming-citation fields, and the preserved-thinking sub-pages. All are stated as unverified in the lesson.
- **Uncertain:** the `message_start` and `message_stop` lines in the stream diagram are not shown on the thinking page, and the lesson says so.
- Practice Builder: Extended all seven practice files for 2.7 in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.7-thinking-vision-citations/. Nothing was run, so every expected output was worked out by hand.

- **Audit not read directly.** Grep was disabled, so I read DEPTH_AUDIT.md in chunks. The 2.7 section I read ends at the Files API bullet. lesson.md and resources.md were already deepened, so the new practice follows their sections 3.9–3.16.
- **lab.md:** new Steps 12–19, marked "(added 2026-11, deepening)". They cover echoing `response.content`, a tool loop, a streaming mock, an effort-sweep table, image token math, a Files API mock, citation types, and PDF caching. Steps 12, 14, 15, 16, 17 and 18 run offline. Steps 13, 14b and 19 make small paid calls. The checklist is extended.
- **exercise.md:** Part B (`agent_extras.py`) with an offline check kit that prints 20 PASS lines.
- **debug.md:** Fault 4, where `redacted_thinking` is dropped by a type filter, with a harness scenario.
- **solution.md:** Fault 4 and Part B reference code.
- **rubric.md:** section 3b with must-have items, quality items and gaps under all four headings.
- **quiz.md:** Q11–Q17.
- **interview.md:** Q6–Q9.

**Code-check:** code-check.md reported no failures, so I fixed nothing from it. I did not read the CODE_CHECK.md rows.

**Could not verify:**
- The mock `message_delta` attribute path for `thinking_tokens` is an assumption, flagged in the lab.
- The SDK argument name for `expires_in_seconds` is not confirmed.
- The result of dropping thinking blocks inside a tool turn (lab 13b) depends on what the model produced.

## History

- Status: PASS with minor items
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting - matched (Sonnet 5.5 'disabled' error text, between_tools at effort high or below, Opus 5.5 always on, Sonnet 5 accepts disabled, enabled/adaptive 400 messages, forced tool_choice gives no thinking block); https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost - matched (effort levels and medium default on Opus 5.5/Haiku 5.5, output_config.effort, system prompt does not reliably reduce thinking on Sonnet 5.5, thinking_tokens <= output_tokens and only on final message_delta, max_tokens hard cap, cache example 3546/0, verify-on-workload advice, billing same for display settings); https://platform.claude.com/docs/en/build-with-claude/citations - matched (page numbers 1-indexed end exclusive, no mixing of cited and uncited documents, cited_text not counted as output or input, 400 with output_config.format/output_format, one line per field, 'only JSON' gives few or no citations, no guarantee of a value plus citation, cannot cite images or scans); the page also guarantees valid pointers, which the topic does not mention (Minor item).

## Open items

1. [Minor] resources.md — Section 1, facts 26-30, and section 7 (team advice on checking cited_text): The citations page says that, because the API extracts cited_text itself, "citations are guaranteed to contain valid pointers to the provided documents". resources.md leaves this out. Because of that gap, the lesson presents a quote missing from its cited page as a likely failure, when the docs say the API guarantees it. What the docs do not guarantee is that every field has a value and a citation. FIX: Add a fact quoting the guarantee about valid pointers, with the citations URL. Reword the team advice so the in-code check targets whitespace or extraction differences, bugs in your own pipeline (such as wrong page indexing) and whether the quote supports the claim. It should not suggest that the API returns quotes that are not in the document.
2. [Minor] lesson.md — Section 3.8, section 4 step 5 of the PDF walkthrough, section 8 row 'Trusting cited_text blindly': The lesson says to 'check that cited_text really appears in the PDF text' and gives the symptom 'Quote not on that page'. It never says the docs guarantee valid pointers, so a learner may think the API invents page references. The real risks are your own off-by-one errors, text-extraction differences, and a quote that is real but does not support the claim. FIX: Add one sentence with a link to the citations page saying the docs guarantee valid pointers to the provided documents. Explain that the code check guards against your own index bugs and whitespace differences, and that the bigger risk is a real quote that does not support the claim. Change the section 8 symptom to match.
3. [Minor] lab.md — Step 5, 'You should see' for the second variant: The troubleshooting page confirms that Sonnet 5.5 rejects "enabled". It does not say which message Sonnet 5.5 returns for it. The lab predicts that wording without a source, although it adds 'Your exact wording may differ'. FIX: Say only that a 400 is expected, because the troubleshooting table lists "enabled" as rejected on Sonnet 5.5. Drop the predicted wording, or mark it as the generic "thinking.type.enabled" message that is not confirmed for this model.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.7-thinking-vision-citations/resources.md with all 8 sections and 30 key facts.

Not verified:
- The rest of the Thinking page after the streaming section (tool use, preservation, caching, context window) was not read in full.
- The `thinking-tool-workflows` page and the Console spending-limit page were not opened.
- No code was run, and the sample PDF and image URLs were not downloaded.
- `claude-sonnet-5-5` comes from the docs' `supportedModels` lists and was not confirmed through the Models API.

Sonnet 5.5 rejects `thinking: {"type": "disabled"}`. To switch thinking off, use `between_tools`, as covered in the brief.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.7-thinking-vision-citations/lesson.md. All 10 sections are in, plus a cost warning and a spending-limit note, as the TOPICS.md note for 2.7 requires.

Missing from the brief:
- Console spend-limit steps.
- Thinking with tool use, and streaming thinking.
- Any measured numbers. No code was run.
- The image sample is only described in prose, with no full code.

Unsure about:
- Per-model thinking rules; the lesson labels them Emerging.
- The `claude-sonnet-5-5` alias, which was not confirmed.
- The 2.6 lesson was only partly read, so the 2.6 references may not match its names.
- I mentioned module 8 retrieval from memory, not from the brief.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.7-thinking-vision-citations/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Cost warnings and spend guards are in the lab, exercise and debug task. The synthetic PDF is built in pure Python and the PNG with the standard library only, so there are no extra dependencies.

Limits:
- Nothing was run. Spend totals are unmeasured.
- The Console spend-limit page is not in resources.md, so the learner must find it.
- The exercise uses plain checks, not a 2.3 data model, because 2.3's lesson was not read.
- Step 9 (the effort option in the lab) uses `output_config` as a kwarg, which is unverified against the SDK.
