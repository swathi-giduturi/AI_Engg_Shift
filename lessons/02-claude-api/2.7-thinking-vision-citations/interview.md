# 2.7 Interview questions — thinking, images, PDFs and citations

Five core questions an interviewer may ask for an agent engineering role, plus four senior-level questions added in the 2026-11 deepening (Questions 6 to 9). They map to JD lines R1 (build with the Claude API), R7 (optimise cost, performance and model selection) and P3 (measure and report results).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Where you can, use your own lab and exercise numbers: "in my experiment, ON used N thinking tokens on average" is stronger than a general claim.

---

## Question 1 — How would you decide whether to turn extended thinking on for a task?

**A strong answer contains**

- Treat thinking as a cost and latency dial, not a default. Thinking tokens are billed as output tokens.
- Run an experiment, as the docs advise: a sample with and without thinking, comparing how often thinking triggers, output tokens, latency and answer quality.
- Pick a task with 10 or more multi-step items and known right answers, or adaptive mode may skip thinking and the two conditions will look the same.
- Repeat each condition. One run proves little. Record input, output and thinking tokens, seconds, correctness and dollars per run.
- Write the accept rule before looking at the numbers, for example a minimum accuracy gain for a maximum extra cost.
- Your own numbers from the lab, and an honest note on the limits (small sample, one model, one task type).

**A common weak answer**

"Thinking makes the model smarter, so I'd turn it on for anything important." This has no measurement, ignores cost and latency, and does not know that adaptive thinking may do nothing on easy tasks.

---

## Question 2 — How do you turn thinking off, and what changes if you switch models?

**A strong answer contains**

- The off switch is model specific. On Sonnet 5.5, `"disabled"` returns a 400, and you send `{"type": "between_tools"}`. On Haiku 4.5, omit `thinking`. On Opus 5.5, you cannot turn it off. Sonnet 5 accepts `"disabled"`.
- The old manual mode, `enabled` with `budget_tokens`, is deprecated, and Claude 4.7 and later reject it with a 400. Use `adaptive` and `output_config.effort`.
- Effort is a soft hint set at `output_config.effort`, not inside `thinking`. `max_tokens` is the only hard cap.
- Do not assume a thinking block exists, because adaptive mode can skip thinking and a forced `tool_choice` gives none.
- A maturity note: this configuration is moving fast, so you re-read the model table and the troubleshooting page before relying on a setting.

**A common weak answer**

"Set `thinking` to `disabled`." This is true for one model and a 400 for another. It also hides that the settings change between model generations.

---

## Question 3 — How do you measure what thinking cost you, and what could mislead you?

**A strong answer contains**

- Read `usage.output_tokens_details.thinking_tokens`. It is at most `output_tokens`, and `output_tokens` is the billing total, so cost is computed from `input_tokens` and `output_tokens` without adding thinking again.
- With streaming, the field appears only on the final `message_delta` event.
- `display` of `omitted` hides the summary and reduces latency but does not reduce the bill. An empty summary does not mean no thinking.
- Pitfalls: `max_tokens` too low cuts off thinking runs (`stop_reason` of `max_tokens`); changing the thinking mode or effort between turns can invalidate cache breakpoints; tokenizers differ between model generations, so costs are not directly comparable across them.
- A spend counter in the script and a limit in the Console, because thinking length is not under your control.

**A common weak answer**

"I'd look at the response time." This misses the token count and the cost, and it treats a hidden summary as proof of no thinking.

---

## Question 4 — A user asks questions about a long PDF and you must show where each answer came from. How do you build it, and how do you know the citations are right?

**A strong answer contains**

- A `document` block (base64, url or file) with `citations: {"enabled": true}`, placed before the question. All documents in a request must have citations on, or all off.
- The answer comes back as several `text` blocks, and a claim block has a `citations` list. For a PDF each is a `page_location` with `cited_text`, `start_page_number` and `end_page_number` (1-indexed, end exclusive), `document_index` and `document_title`.
- Verification in code: the quote must appear on the page the citation names, and each needed field must have a value and a citation. The API does not guarantee that. Treat citations as evidence, not proof.
- Limits: the PDF needs extractable text (a scan cannot be cited), and the PDF costs input tokens for each page (text plus page image), so you count tokens first and consider caching the document block for many questions.
- Your own example, such as an off-by-one page fault you hit.

**A common weak answer**

"I'd ask the model to say which page it used." This gives an unchecked claim in free text. It does not use the citations feature, and has no check against the source.

---

## Question 5 — You need structured data (fields) from a PDF with citations. What gets in the way, and how do you solve it?

**A strong answer contains**

- Citations plus `output_config.format` (or the deprecated `output_format`) returns a 400. This clashes with the structured output from topic 2.3.
- Asking for "only JSON" is not the answer. The response might contain few or no citations.
- The solution: ask for one `field: value` line per field (with `not stated` for missing ones), parse the lines, match each line to the citations of the text blocks that overlap it, and validate the values with a data model as in 2.3.
- Then verify in code: value present, citation present, quote on the page, and the number or text of the value supported by the quote.
- The trade-off: you lose the schema guarantee, so your code must do the checking. Say what you would test (a line split across blocks, a field not in the document, a citation on the wrong page).

**A common weak answer**

"Use structured output and citations together." This returns a 400. A second weak answer is parsing the model's JSON and trusting it with no citation check.

---

## Senior-level questions (added 2026-11, deepening)

### Question 6 — Design the agent loop for a tool-using assistant on Sonnet 5.5 with adaptive thinking. What must it do with thinking blocks, and what breaks in long conversations?

**A strong answer contains**

- A tool loop is one assistant turn with one thinking mode. Toggling inside it does not error: the API silently disables thinking for that request. So keep one config per turn and change it only between turns.
- Store `response.content` exactly as returned and append it as the assistant message. Never filter by `type == "thinking"`: that drops `redacted_thinking` and gives the 400 "cannot be modified". The `signature` and `data` are opaque, never parsed. An empty `thinking` field (`display: "omitted"`) is still a complete block.
- `tool_result` blocks first in the user message, one per `tool_use`, then any text. Repeat while `stop_reason` is `tool_use`, with a round cap.
- Across turns, pass everything back. On keep-all models (Sonnet 4.6 and later, Opus 4.5 and later, Haiku 5.5) earlier thinking counts as input on every later turn, so watch the window with token counting. Last-turn-only models strip older blocks automatically; do not prune by hand. The `clear_thinking_20251015` strategy is the override (named in the docs; we could not verify its details).
- Keep history append-only. Editing `system`, `tools` or an earlier message can fail the preserved-thinking prefix check (400 "bound to a different conversation"), and retrying the same body does not help. Add instructions as a mid-conversation system message. The documented escape is dropping the named block and later thinking blocks, or `block_binding` (beta header).
- Tests: replay a stored conversation unchanged; edit an earlier message on purpose; a scripted turn with a `redacted_thinking` block. Log `effort`, `max_tokens`, `stop_reason`, `thinking_tokens` and seconds per call.

**A common weak answer**

"Just keep the text of the thinking and send it back, or drop it to save tokens." This rebuilds blocks the API wants verbatim, loses signatures, and treats thinking as plain text. A second weak answer is to switch thinking off for the continuation request to save money.

### Question 7 — Thinking makes a workload too slow and expensive. Walk through the levers in the order you would use them, and how you would prove the change was safe.

**A strong answer contains**

- Measure first: `usage.output_tokens_details.thinking_tokens` (at most `output_tokens`, and `output_tokens` is the billing total), seconds and correctness, per call.
- Lower `output_config.effort` first. It affects all output tokens (text, tool calls and arguments, thinking), is a soft signal and not a budget, and is calibrated per model, so run a fresh sweep on your own evals (the docs' repeated advice). Asking in the system prompt to think less does not reliably work on Sonnet 5.5.
- `max_tokens` is the only hard ceiling and thinking counts toward it. A run that stops on `max_tokens` is a failed measurement: count it apart and re-run, with the same `max_tokens` in every condition.
- Thinking fully off is model specific: `between_tools` on Sonnet 5.5 (effort `high` or below), omit `thinking` on Haiku 4.5, not possible on Opus 5.5. `display: "omitted"` lowers latency and not cost.
- Side effects: changing effort or thinking mode between requests can invalidate cache breakpoints, so choose one level per cached conversation (or per-message effort on supported models). 5.5-era models reject `temperature`, `top_p` and `top_k`. Above roughly 32k thinking tokens per request the docs recommend batch. Streaming is required when `max_tokens` is above 21,333.
- Statistics honesty: small samples, repeated runs, a rule written before the run, and your own numbers.

**A common weak answer**

"Set a thinking budget and lower the temperature." There is no thinking budget in adaptive mode, and sampling parameters are rejected on those models. It also names no measurement.

### Question 8 — Design question answering over users' own PDFs for a multi-tenant product. Which source type do you use, how do you isolate tenants, and how do you control cost and trust the citations?

**A strong answer contains**

- Source choice: `url` for hosted PDFs, `base64` for local ones, Files API `file_id` for large or repeated use. Base64 is the only option on Bedrock and Google-managed platforms. Limits: 128 MB per request and 600 pages (100 when the context window is under 1M tokens); dense PDFs can fail earlier, so split and downsample.
- Isolation: files are scoped to the workspace, not to a user, so any key in the workspace can use any file. Never accept a `file_id` from the client; keep your own `file_id -> user` table; use one workspace per tenant; delete files or set `expires_in_seconds`. Files are not eligible for zero data retention, so a ZDR requirement rules the Files API out.
- Cost: PDF pages cost roughly 1,500 to 3,000 text tokens plus up to 1,568 image tokens each, with no extra PDF fee. Count tokens before big calls. Put `cache_control` on the `document` block only if the document is asked about more than once within the cache lifetime (5-minute default, 1-hour option; write 1.25x or 2x, read 0.1x, minimum length per model). Prove it with `cache_creation_input_tokens` then `cache_read_input_tokens`. Upload, list and delete calls are free.
- Citations: `citations: {"enabled": true}` on every document, `page_location` (1-indexed, end exclusive), verified in code against the page text. Scanned PDFs have no text to cite. Citations cannot be combined with `output_config.format`, so structured fields use `field: value` lines.
- Failure modes you would test: a `file_id` of another user, an expired file (the Messages request fails before inference), a missing citation, a quote on the wrong page.

**A common weak answer**

"Upload the PDF and pass the file ID from the browser; the model will say where the answer is." This has no tenant isolation, no verification and no cost control.

### Question 9 — Your RAG system must show which database row supports each sentence of an answer. Compare your options for feeding Claude the chunks, and say how citations behave when you stream.

**A strong answer contains**

- Three options: plain text `document` (API chunks it into sentences, `char_location`), custom content `document` (your chunks, one text block each, `content_block_location`), and `search_result` blocks (your `source` string, `title` and text blocks, `search_result_location`). The last two let you control granularity and put your own row key in `source` or in the chunk order.
- `search_result` rules: all-or-nothing citations in a request; allowed only in `user` messages or in a `tool_result` (in a `tool_result`, if any block is a `search_result` all must be); an empty search returns a plain text "No results found." block; citations are whole blocks, not substrings, so smaller blocks give finer citations; `search_result_index` counts across the whole request.
- A prompt that asks only for JSON can give few or no citations, and citations clash with `output_config.format`. For structured results use `field: value` lines and check in code.
- Verify in code: the source exists, the block range is valid, `cited_text` is inside your stored chunk. The API does not guarantee every claim has a citation.
- Streaming: `citations_delta` events carry one citation each; append them to the `citations` list of the current text block, collected per block index. We could not verify the full list of fields for every citation type in streaming, so test it. Using `stream.get_final_message()` rebuilds complete blocks.

**A common weak answer**

"Put all the chunks in the prompt and ask the model to write the row IDs in its answer." That is an unchecked claim in free text, not a citation, and it breaks as soon as the model paraphrases an ID.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab or exercise.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
