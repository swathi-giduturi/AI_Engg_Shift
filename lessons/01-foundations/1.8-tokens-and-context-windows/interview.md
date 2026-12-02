# 1.8 Interview questions — tokens and context windows

Five questions an interviewer may ask for an agent engineering role. They map to JD line R7 (optimise token usage, context management, caching and model selection for cost and performance). This topic supports R7: it gives you the measurement that the later optimisation topics build on.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my budget checker I ..." or "when I measured it, the ratio was ..." is stronger than a general statement.

---

## Question 1 — What is a context window, and what counts toward it?

*The interviewer may ask you to draw it.*

**A strong answer contains**

- A definition: all the text a model can refer to when it generates a response, including the response itself. It is the model's working memory, and it is separate from the training data.
- With standard API behaviour your program must re-send earlier turns, so what the model sees is what you put in this request (the context-windows page says the input holds all previous history).
- What counts on the input side: the system prompt, every message in `messages` (including tool results, images and documents), and tool definitions.
- What counts on the output side: the text generated for this turn, including extended thinking.
- The budget in one line: input tokens plus output tokens must be less than or equal to the window.
- Sizes differ by model: 1,000,000 tokens on the current large models, 200,000 on others such as Haiku 4.5. You look the size up for the model you use.
- A sketch of the window as one bar: system prompt, tool definitions, earlier turns, the new message, then the room for the output.

**A common weak answer**

"It is how much text you can send to the model." This leaves out the output, which shares the same window. It leaves out the system prompt and tool definitions, which cost tokens on every request. It also gives no unit: the limit is in tokens, not in words or characters.

---

## Question 2 — How do you know whether a request will fit before you send it? How far do you trust that check?

**A strong answer contains**

- Count with the API: `count_tokens` takes the same inputs as a real message and returns the input tokens. It generates no answer and is free, with its own rate limit.
- Count against the model you will send to. The count uses that model's tokenizer.
- Count the whole request: system prompt, full history, tool definitions.
- Add the room for the answer: compare input plus `max_tokens` with the window, and keep a margin on the input.
- The limits of the check, stated plainly. The count is an estimate and can differ from the real input by a small amount. It counts input only, so it cannot tell you how long the answer will be. It needs the network and a key. It rejects some inputs, such as server tools and images given by URL.
- What you do after sending: read `usage` for what was really consumed, and `stop_reason` for how the reply ended.
- When you would not count: a short, fixed prompt far below the window. Measure it once during development.

**A common weak answer**

"I estimate about four characters per token and compare that with the limit." This uses a rule of thumb for a decision near a limit, ignores that the count depends on the model, and forgets the room for the answer. A second weak answer is "I just send it and catch the error", which does nothing for the case where the request is accepted and the answer is cut short.

---

## Question 3 — A request does not fit the context window. What exactly happens?

**A strong answer contains**

- There are two different cases, and the answer keeps them apart.
- **Case 1: the input alone is over the window.** The API returns a 400 `invalid_request_error` ("prompt is too long"), on every model. Nothing is generated. A 400 means the request itself is wrong, so sending it again unchanged fails again. The code must make the request smaller.
- **Case 2: the input fits, but input plus `max_tokens` does not.** On Claude 4.5 models and newer the request is accepted. If generation reaches the window limit, it stops with `stop_reason` set to `model_context_window_exceeded`. The response is valid but truncated. On earlier models the API returns a validation error instead.
- The second case arrives as a normal response, not as an error. Only a check of `stop_reason` catches it. `max_tokens` as a stop reason means the same kind of thing: an incomplete answer.
- Something you saw yourself: the exception in lab step 9, or the fake-client scenarios in the debug task where turn 7 was cut off one turn before turn 8 was rejected.

**A common weak answer**

"You get an error saying the context is too long." This describes only case 1. It misses the more dangerous case, where there is no error at all and a truncated answer is stored or shown as if it were complete.

---

## Question 4 — Our agent's cost per request keeps rising during a long task. Why, and how would you investigate?

**A strong answer contains**

- The cause: with standard API behaviour the whole conversation is re-sent on every request, and earlier turns are kept completely. So the input of each turn includes everything before it. Both the window use and the input cost of a turn rise as the conversation grows.
- The API does not trim old messages for you. Chat apps may do that. Your code must.
- How to investigate with evidence: log `usage` on every call and look at input tokens per turn. Compare with a `count_tokens` of the whole request. If a logged count stays flat while `usage` climbs, the code is counting only the newest message.
- Turn tokens into money: tokens divided by one million, times the price per MTok, with input and output priced separately.
- Where the tokens go: the system prompt and tool definitions are paid on every request, and large results kept in the history are paid again on every later turn.
- A quality point as well as a cost point: accuracy and recall get worse as the token count grows (context rot), so a long context is not only expensive.
- What can be done, by name only if you have not built it yet: keep the context small on purpose, and the documented techniques such as compaction, context editing and prompt caching. Note that a cached prefix is cheaper but still occupies the window.

**A common weak answer**

"The user is probably sending longer messages" or "the model is writing longer answers". Both guess at the cause without measuring, and both miss that the growth comes from re-sending the history even when every new message is one short line.

---

## Question 5 — We are moving this service to a newer model with a 1M-token window. What changes for tokens and context, and what would you re-check?

**A strong answer contains**

- **Recount everything.** Claude Opus 4.7 and later models use a newer tokenizer. The same text gives roughly 30 percent more tokens than on earlier models. Stored counts and hard-coded token budgets from the old model are wrong.
- **Cost follows the count.** More tokens for the same text, at the new model's own input and output prices. Recompute cost per request from measured counts, not from the old numbers.
- **Look up the limits for the new model.** The window size, and the maximum output for one request. Do not carry a 200,000 constant over. The Models API reports the limits per model.
- **A bigger window is not a reason to fill it.** Accuracy and recall degrade as the token count grows, and every extra token is paid again on each turn. Send what the task needs.
- **Other limits can come first.** A request can hit limits on the number of images or PDF pages, or request size limits, before the token limit.
- **Behaviour at the edge.** On Claude 4.5 and newer, input plus `max_tokens` over the window is accepted and may end with `model_context_window_exceeded`, so the code must read `stop_reason`.
- **What the model knows.** Only Sonnet 4.5 and Haiku 4.5 are told their remaining budget. Other models do not know how full the window is, so the code must track it.
- A measured example: the ratio you saw in the lab between the two models for the same text.

**A common weak answer**

"Nothing really changes, we just get five times more room, so we can stop worrying about context." This misses the tokenizer change, the cost change and the quality loss from long contexts. It treats the window size as the only number that matters.

---

## Senior-level questions (added 2026-11, deepening)

Five more questions at the level a senior or lead interviewer asks. They still map to R7. Same method: answer aloud in under three minutes, then compare. Where a point is the team's reasoning and not a documented fact, a strong answer says so.

---

## Question 6 — Design the context management for an agent that runs for hundreds of turns. What do you build, in what order, and what does each step lose?

**A strong answer contains**

- The cause first: the whole history is re-sent each request, so input grows with every turn and the cumulative input grows with N squared (about `t x N x (N + 1) / 2`; this is arithmetic from the re-send behaviour, not a documented figure). Output grows only in a straight line.
- Measure before you design: log `usage` per turn, count the whole request with `count_tokens` for the target model, and set a threshold below the window (the compaction page's advice is to compact before you outgrow it).
- A ladder, cheapest and most controllable first: (1) drop the oldest whole turns, (2) keep the system prompt and last N turns, (3) summarise old turns with your own call, (4) server-side compaction or context editing. Say what each loses: dropped facts, summary detail, and, for compaction, images and documents inside the summarised messages.
- Integrity rules: never split a `tool_use` from its `tool_result`; trim by turns, not by message pairs. Say that you did not rely on a specific API error for orphans and tested it.
- Compaction facts: beta; the two kinds use different beta headers (`compact-2026-09-04` for on-demand, `compact-2026-01-12` for threshold) and beta headers can change, so keep them in constants; two kinds (on-demand and at a token threshold); the summarising call is billed and rate-limited and its usage sits in `usage.iterations`; check `stop_reason` first because failure can be a 200 with empty content; the block goes first and unchanged; summarised messages must be removed (a silent mistake otherwise).
- Context editing as a finer tool (`clear_tool_uses_20250919`, `clear_thinking_20251015`) and tool search for tool-definition bloat; the context-windows and context-editing pages call compaction the primary strategy for long conversations.
- Caching: it changes price, not window use; a changed prefix breaks the cached part (our reasoning), so trim in larger, less frequent steps.
- Production stance: beta features are fine to try and need a manual trimming fallback and pinned header names. Ask what must survive (decisions, IDs, open tasks) and test that after compaction with an eval, not by eye.

**A common weak answer**

"Just summarise the old messages when it gets long." No threshold, no measurement, no mention of tool pairs, of what the summary loses, of cost, or of the fact that compaction is beta and has to fit the window itself.

---

## Question 7 — Under load we get 429 errors, yet every prompt is far below the context window. Diagnose it.

**A strong answer contains**

- Two separate ideas: the window is a size cap on one request; rate limits are throughput caps across requests per minute.
- The three measures: RPM, ITPM and OTPM per model class. The 429 message says which was exceeded, and `retry-after` (when present) says how long to wait.
- The token bucket: capacity is continuously replenished, not reset at fixed intervals, so a burst can be refused even when the minute's total looks fine (60 RPM may be enforced as 1 request per second).
- Cache-aware ITPM: only `input_tokens` and `cache_creation_input_tokens` count. `cache_read_input_tokens` do not. So prompt caching raises effective throughput (the page's example: 2,000,000 ITPM at an 80 percent hit rate handles 10,000,000 total input tokens per minute).
- OTPM counts only the tokens actually generated, and `max_tokens` does not factor in. So lowering `max_tokens` does not cut OTPM use by itself.
- Other 429 causes: a ramp limit after a sharp rise in usage (`error.details.error_code` is `ramp_limit_exceeded`; cache reads do not count; Batches API is exempt) and a spend cap (`enforced_spend_limit_reached`, no `retry-after`).
- Evidence to collect: the `anthropic-ratelimit-*` headers (requests, tokens, input-tokens, output-tokens, each with limit, remaining and reset), logged per call. Remaining token values are rounded to the nearest thousand.
- Fixes by cause: honour `retry-after` with backoff (topic 2.4), shape traffic with a client-side bucket or semaphore, raise the cache hit rate, ramp traffic up gradually, move non-urgent work to batch, ask for a higher tier. Never "fix" it by shortening prompts that already fit the window without evidence that ITPM was the limit.
- Numbers change; re-open the rate-limits page before quoting a tier. Do not try to trigger a 429 on a shared organisation.

**A common weak answer**

"We are over the context limit, so we should trim the prompts." This confuses the two limits. It also forgets to read the 429 text, and does not mention retry-after, caching or headers.

---

## Question 8 — A teammate wants to budget Claude requests with a local tokenizer such as tiktoken to avoid the extra API call. What do you say?

**A strong answer contains**

- What is documented: `count_tokens` is free, has its own rate limit, and counts under the tokenizer of the model you pass. Claude Opus 4.7 and later (and the Fable and Mythos models) use a newer tokenizer that yields roughly 30 percent more tokens for the same text than earlier models. The docs' instruction: "To get exact counts, use token counting with the model you plan to use."
- What tiktoken is: a fast BPE tokeniser "for use with OpenAI's models", with OpenAI encodings such as `o200k_base`. So it is at best a rough proxy for Claude. No source we read measured by how much, so say "I would measure on our own data" and do not quote a number.
- The mechanism, honestly labelled: a BPE vocabulary is built by repeatedly merging the most frequent pair, so vocabularies differ by training text and size, and so do counts. The explanation that numbers, code, whitespace and non-English text cost more tokens follows from BPE but is not documented for Claude, so I would measure those with `count_tokens` (the lab's chars-per-token table).
- A balanced decision: a local estimate is fine for a rough early filter, for example "obviously far below the window", but not for a decision near the limit, for cost, or after a model change. Keep a margin because even `count_tokens` is an estimate.
- Costs of the extra call: delay and a requests-per-minute limit, not money. Where I would skip counting: short fixed prompts far below the window, measured once in development.
- Limits of `count_tokens` that matter here: it rejects server tools, tool search, the MCP connector and image or document blocks given by `url` or `file`; it does not use caching; it counts input only.

**A common weak answer**

"tiktoken is accurate enough, and it saves a network call." No sources, no mention of different tokenizers across Claude generations, no margin, no plan for what happens after a model change.

---

## Question 9 — Design a pre-flight budget check for a service that answers questions about uploaded PDFs and images.

**A strong answer contains**

- Images: `ceil(width / 28) x ceil(height / 28)` visual tokens after downscaling, with two tiers (high-resolution for Claude 4.7 and later: long edge 2,576 px, up to 4,784 tokens; standard: 1,568 px, up to 1,568 tokens). High-resolution can cost about three times as much for the same large image, so downsample when detail is not needed. Limits: 8000 x 8000 px, 10 MB per image, 100 images per request on 200k-window models and 600 on others, stricter per-image size above 20 images, 128 MB request size.
- PDFs: each page is sent as text plus an image: 1,500 to 3,000 text tokens and at most 1,568 image tokens per page. So 100 dense pages is on the order of 450,000 tokens (our arithmetic): within the page limit and still too big for a 200k window. Page limit 600, or 100 when the window is under 1M tokens. Dense PDFs can fill the window before the page limit.
- The estimate is only a first filter. The real number comes from `count_tokens` with base64 blocks (it rejects `url` and `file` sources), against the model that will be called.
- Decisions by verdict: refuse, split the PDF, downsample the images, or use a larger-window model. Clear messages to the user.
- Payload size: base64 puts the full bytes in the request on every turn, and images from earlier turns count again. The Files API (`file_id`) keeps payloads small.
- Cost and rate: input tokens per minute (ITPM) matter for large documents; caching a document that several questions share helps, subject to the minimum cacheable length. A shared document should go at the top of the prompt, the question last.
- Quality: long inputs suffer context rot and position effects. Ask for quotes first, and consider retrieval instead of sending whole documents (topic 8.5).
- Security and data: PDFs and images are untrusted input (text inside them can carry instructions; topic 10.1). Log token counts and file IDs, never document content. Use synthetic files in tests.

**A common weak answer**

"Check the file size and the page count against the limits." Page count and file size say nothing about tokens, ignore the window, ignore rate limits, and give the user no action.

---

## Question 10 — How would you find out whether a "lost in the middle" problem affects our task, and what would you do about it?

**A strong answer contains**

- What the research says, with its limits: Liu et al. found on older models that performance is often highest when the relevant fact is at the beginning or end, and drops when it is in the middle, even for models built for long contexts. The abstract does not say how current Claude models behave. Treat it as a design caution, not a Claude benchmark.
- A test design: a needle test. One known fact among filler, placed at the start, middle and end; many runs per position (not five); several different needles and filler texts; report a rate per position with the number of runs; use your real task and real model if you can. Do not claim a model-wide result from a handful of runs. State what an all-pass result does not show (the test may simply be too easy).
- Control variables: prompt layout, because the docs recommend documents first and the query last, so a test that changes layout and position together proves nothing.
- Mitigations from the docs: long documents at the top, query at the end (the page says up to 30 percent better in tests on complex multi-document inputs), `<document>` tags with `<source>` and `<document_content>`, ask Claude to quote the relevant parts first. Plus: send less. Context rot means more text can mean worse recall.
- Design alternatives: retrieval to put only relevant chunks in the prompt (topic 8.5), ordering retrieved chunks deliberately, splitting a task across calls.
- Measurement discipline: count tokens first (free) so the test's length is known; budget the cost of the test (runs x positions x input tokens at the model's price).

**A common weak answer**

"Models forget the middle, so put important things at the start." This states an old finding as a fact about current models, offers no test, no sample size, and ignores that the layout advice also says to put the query last.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example or measured number from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
