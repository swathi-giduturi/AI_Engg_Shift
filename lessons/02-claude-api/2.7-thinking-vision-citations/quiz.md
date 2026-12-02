# 2.7 Quiz — thinking, images, PDFs and citations

Ten core questions, easy to hard, followed by seven added in the 2026-11 deepening (Q11 to Q17, on tool loops, streaming, images, the Files API, search results and effort sweeps). Write your answer before you look at the end. Where a question depends on a model, assume `claude-sonnet-5-5`.

---

**Q1 (easy).** In a response with thinking, which content block types appear, and in which order?

**Q2 (easy).** How are thinking tokens billed, and do they count toward `max_tokens`?

**Q3 (easy).** What do you send on Sonnet 5.5 to turn thinking off? What does it return if you send `{"type": "disabled"}`?

**Q4.** Which usage field gives the number of thinking tokens? Your cost function uses `input_tokens` and `output_tokens`. Should it add the thinking tokens? Why or why not?

**Q5.** `display` is `"omitted"` (the default on Sonnet 5.5). A teammate says "so the thinking is free". Reply in two sentences.

**Q6.** A PDF document has citations enabled. The model's claim is on page 3. What does the `page_location` citation contain for the page fields, and what two facts about the numbering matter?

**Q7.** Name two request setups that the API rejects when citations are involved.

**Q8.** An image is 840 by 420 pixels. Using the lesson's formula, how many image tokens is it on the standard tier? Is it under the cap? (Show the calculation.)

**Q9 (scenario).** You want to decide if thinking is worth it for a task that turns messy order notes into a total. You run one prompt once with thinking ON and once OFF. ON is correct and OFF is wrong, so you ship ON. List four problems with this experiment and say how to fix each.

**Q10 (scenario).** A support assistant answers questions about a policy PDF with citations on. A manager says the citations prove each answer is right. Another day, a scanned PDF (page images, no text layer) is uploaded and no citations come back. In one short paragraph: explain why the manager is wrong, why the scan gives no citations, and what your code should do in each case.

---

### Added questions (added 2026-11, deepening)

**Q11.** In a tool loop on Sonnet 5.5 you write `kept = [b for b in response.content if b.type in ("thinking", "tool_use")]` and send `kept` back as the assistant turn. Some runs then fail with a 400 "cannot be modified". What is the cause, and what do you send instead?

**Q12.** Your code switches from adaptive thinking to `between_tools` on Sonnet 5.5 for the continuation request that carries a `tool_result`. What does the API do, how would you notice, and when is it safe to change the setting?

**Q13.** You stream a response and compare `display: "summarized"` with `display: "omitted"`. What events does the thinking block send in each case, what changes in latency, what does not change in billing, and on which event do you read `thinking_tokens`?

**Q14.** An image is 1920 by 1080. What does the raw formula give? Which tier does it fit under, and what do the docs say happens on the standard tier? At $4 per million input tokens, what does one image cost at the raw count?

**Q15 (scenario).** A multi-user app lets users upload PDFs to the Files API and then ask questions. The browser sends `file_id` in the request body and the server puts it straight into the `document` block. What is wrong, and what do you change?

**Q16.** You must cite chunks from your own database and map each citation to a row. Compare a plain text `document`, a custom content `document` and a `search_result` block: which citation type does each give, and which would you choose and why?

**Q17 (scenario).** In an effort sweep, one `default` run has `stop_reason` of `max_tokens` and an incorrect answer. A teammate counts it as a wrong answer for default effort. What do you say and do?

---

## Answers

**A1.** `thinking` blocks come first, then `text` blocks. A `thinking` block carries a summary and a `signature`. Adaptive mode may skip thinking, so there may be no `thinking` block at all. Never assume one.

**A2.** Thinking tokens are billed as output tokens, even when the text is not returned, and they count toward `max_tokens`. `max_tokens` is a hard cap on thinking plus text.

**A3.** Send `thinking: {"type": "between_tools"}`. `{"type": "disabled"}` returns a 400 at every effort level, with a message that says to send `between_tools` instead. With no tools, the response contains only text.

**A4.** `usage.output_tokens_details.thinking_tokens`. No, do not add it. `output_tokens` is already the billing total and includes thinking, and `thinking_tokens` is at most `output_tokens`. Adding it would count thinking twice. Use the field to report how much of the bill was thinking.

**A5.** Omitting only hides the summary text, and it reduces latency. You are billed for the full thinking either way, so it is not free. Read `thinking_tokens` to see the real size.

**A6.** `start_page_number` is 3 and `end_page_number` is 4. Pages are 1-indexed, and the end is exclusive. So a claim on one page 3 reads `3 to 4`. Using `PAGES[3]` in a 0-indexed Python list gives page 4, not page 3.

**A7.** Any two of: (1) mixing documents with citations on and off in one request (the docs say a request can't mix them; they do not name a status code, so do not assume one). (2) Citations on a `document` or `search_result` block plus `output_config.format` (or the deprecated `output_format`). The fix for (2) is to ask for `field: value` lines and parse them.

**A8.** `ceil(840 / 28) = 30` and `ceil(420 / 28) = 15`, so `30 x 15 = 450` tokens. The standard cap is 1,568 tokens (and 1,568 px on the long edge), so it is under the cap and is not resized.

**A9.** Any four of: (1) One item only, so use 10 or more items with known answers. (2) One run per condition, so repeat each several times, because one run proves little. (3) The task may be too easy or too hard for the difference to show, so pick multi-step items and check how often thinking actually triggered (`thinking_tokens` above 0). (4) No cost or latency measured, so record tokens, seconds and dollars per run. (5) No rule fixed before the run, so write the accept rule first. (6) `max_tokens` too low can cut off ON runs, so check `stop_reason`. (7) Correctness judged by eye, so use a code check against known answers.

**A10.** A citation tells you which text the model pointed at. It does not prove the claim is right: the API does not guarantee every claim has a citation, and a real quote may not support the answer. Your code should check that the quote is in the source on the cited page, that every needed field has a citation, and send unsupported answers to a person or label them unverified. Claude can cite text but not images, so a scan with no extractable text cannot be cited. The code should detect that case (no text layer, or no citations returned) and tell the user to upload a text PDF or run text extraction first, and not present an uncited answer as cited.

**A11.** The `kept` filter drops `redacted_thinking` blocks (opaque `data`, written when part of the reasoning is safety-redacted). The run of thinking blocks in the latest assistant message then does not match what the model produced, so the API returns the 400. It happens only on runs where the model wrote such a block, so it looks random. Send `{"role": "assistant", "content": response.content}`, whole and unchanged. Never rebuild the content by listing block types.

**A12.** The API does not raise an error. It silently turns thinking off for that request and may strip thinking blocks that would make an invalid turn. You notice only by checking that `thinking` blocks are present in the response (or that `thinking_tokens` is above 0). One tool loop is one assistant turn with one thinking mode. Change the setting between turns, not inside a turn. (Also remember that on Sonnet 5.5 `between_tools` is accepted only at effort `high` or below.)

**A13.** `summarized`: `content_block_start`, then `thinking_delta` events with the summary text, then one `signature_delta`, then the text block. `omitted`: one `thinking_delta` with an empty string, one `signature_delta`, then the block closes and the text starts at once, so time to first text is shorter. Billing is the same: you pay for the full thinking either way. Read `thinking_tokens` on the final `message_delta` event only, or from `stream.get_final_message()`.

**A14.** `ceil(1920 / 28) = 69` and `ceil(1080 / 28) = 39`, so `69 x 39 = 2,691` tokens raw. That is over the standard cap of 1,568 and under the high-resolution cap of 4,784 (and 1,920 px is under that tier's 2,576 px long edge). On the standard tier the image is downscaled with the aspect ratio kept (the docs give 1456x819, which is 1,560 tokens). At $4 per million, 2,691 tokens cost 2,691 x 4 / 1,000,000 = about $0.0108 per image.

**A15.** `file_id` values must never come from the client. Files belong to the workspace, not to a user, so any key in the workspace can use any file in it, and a user who guesses or copies another user's `file_id` could read that file. Keep a table `file_id -> user` in your own database, look the id up on the server for the logged-in user, and refuse anything else (lab step 17). In a multitenant app use one workspace per tenant. Also delete files or set an expiry (`expires_in_seconds`), and remember files are not eligible for zero data retention.

**A16.** Plain text document: the API chunks it into sentences, citation type `char_location` (0-indexed, end exclusive). Custom content document: your own chunks, each text block is one citable unit, citation type `content_block_location`. `search_result` block: your own `source` string, `title` and text blocks, citation type `search_result_location` (with `source`, `search_result_index`, block indexes). For mapping to rows, choose `search_result` (put your row key in `source`, for example `kb://article-1234`) or custom content with your own chunking. Then verify `cited_text` against your stored chunk in code. Remember `search_result` citations are whole blocks, not substrings, and citations must be on for all search results in a request or none.

**A17.** A run that stopped on `max_tokens` is a failed measurement, not a wrong answer: the answer was cut off by your own cap, so it says nothing about accuracy at that effort. Count it separately, leave it out of the averages, and re-run with a larger `max_tokens` for every condition (keep `max_tokens` equal across conditions). Also note it as a finding: default effort needed more tokens than the cap allowed, which is itself cost information.
