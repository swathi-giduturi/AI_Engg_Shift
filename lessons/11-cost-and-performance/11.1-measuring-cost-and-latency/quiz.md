# 11.1 Quiz — measuring cost and latency per task

Ten questions, easy to hard. Answer on paper before you look at the answers at the end. Prices are Sonnet 5.5 at $2 input, $2.50 5-minute cache write, $0.10 cache read and $10 output per million tokens, as read on 2026-11-25. Where a question needs another price, it gives it.

**Q1 (easy).** In this lesson, what is a "step", and how does it differ from the Agent SDK's meaning of the word?

**Q2 (easy).** A response has `input_tokens` 200, `cache_creation_input_tokens` 0, `cache_read_input_tokens` 5,000 and `output_tokens` 100. How many input tokens did the request have in total?

**Q3 (easy).** Using the prices above, what did that response in Q2 cost? Show the sum.

**Q4.** A step shows low latency and low cost, and its `stop_reason` is `max_tokens`. Is it a good step? Why does the report store the stop reason on every row?

**Q5.** You run each task 3 times. What is the p95 of the three latencies, and what should the report print beside it?

**Q6.** What is time to first token, and what do you need to do differently in code to measure it, compared with timing a normal `client.messages.create` call?

**Q7.** On the Agent SDK, one turn has three parallel tool calls and you count three step rows for it. What went wrong, and what is the fix?

**Q8.** On the Agent SDK, you add up the `output_tokens` from every `AssistantMessage` and the total is far below the result's figure. Why, and where should you read output tokens?

**Q9 (hard).** One Haiku 5.5 request has `input_tokens` 20,000, `cache_creation_input_tokens` 0, `cache_read_input_tokens` 90,000 and `output_tokens` 2,000. Haiku 5.5 prices: prompt up to 100,000 tokens, $0.10 input, $0.125 write, $0.01 read, $0.50 output; over 100,000, $0.50 input, $0.625 write, $0.05 read, $2.50 output (per million). What did it cost?

**Q10 (hard).** Session S has two calls. Call 1 reported `total_cost_usd` of $0.10. Call 2 resumed S and reported $0.25. A separate, independent `query()` call T reported $0.05. What is the total spend, in the SDK's own estimate? Then name one reason you would still not send that number to a customer as a bill.

**Added 2026-11, deepening: questions 11 to 16.** Same Sonnet 5.5 prices unless a question says otherwise.

**Q11 (easy, added 2026-11, deepening).** A Sonnet 5.5 response has `input_tokens` 25, `output_tokens` 348 and `output_tokens_details.thinking_tokens` 312. What does it cost, and what do you do with the 312?

**Q12 (added 2026-11, deepening).** You call `count_tokens` on a prompt that has a 40,000-token cached prefix and it returns `input_tokens` of 45,000. Does that mean 40,000 tokens will be cache reads? Name two more things the count cannot do.

**Q13 (added 2026-11, deepening).** What does fast mode improve, what does it not improve, and which two things do you record on every step so a fast-mode step is priced and read correctly?

**Q14 (hard, added 2026-11, deepening).** A nightly run of 10 tasks cost $0.50 in total, and 4 tasks passed. What are the cost per attempt and the cost per successful task? Why must the 6 failed runs be in the total?

**Q15 (added 2026-11, deepening).** You have 12 latency measurements for a task. A colleague asks for the p95. What do you report, and what is the status of the "50 runs" rule you use?

**Q16 (hard, added 2026-11, deepening).** A Sonnet 5.5 step has `input_tokens` 3,000, `output_tokens` 200 and `server_tool_use.web_search_requests` 2. Compute the cost. Then say what changes if one of the two searches failed with a `web_search_tool_result_error`, and why a status-code check would not have told you.

---

## Answers

**A1.** In this lesson a step is one model call plus the tool executions that follow it (the content team's own definition, so tool time has a place in the report). The Agent SDK docs define a step as one request/response cycle inside a `query()` call, with no tool time attached. Both agree on the core: one request to the model and its response.

**A2.** 200 + 0 + 5,000 = 5,200 input tokens. `input_tokens` alone (200) is not the total, because it only counts tokens after the last cache breakpoint.

**A3.** 200 x $2 = 400, plus 5,000 x $0.10 = 500, plus 100 x $10 = 1,000. The sum is 1,900. Divide by 1,000,000: **$0.001900**.

**A4.** No. At `max_tokens` the API cuts the response off, perhaps mid-sentence, so the step was fast and cheap because it stopped early, and its answer is likely wrong. The row stores the stop reason so latency and cost are always read together with how the step ended.

**A5.** With 3 values, `ceil(0.95 x 3) - 1` is index 2, so the p95 is the largest value. The report should print the trial count (and the finished count) beside it, because a p95 over 3 trials is just the worst trial.

**A6.** TTFT is the time from sending the prompt to the first token of the response. To measure it you stream: use `client.messages.stream(...)`, read the clock when the first text arrives from `stream.text_stream`, and read the clock again at the end for total latency. Without streaming you can only time the whole call. Get the usage from `stream.get_final_message()`.

**A7.** Messages from one turn share the same `message_id` and carry identical usage, so each was counted as its own step. Deduplicate by `message_id`: keep the first message for each ID and skip repeats.

**A8.** Per step, `output_tokens` on an assistant message is a placeholder (the count at the start of the message), not the final count. Read output tokens from the `ResultMessage`'s `usage`, or from `model_usage` when subagents ran, because `usage` leaves subagent activity out.

**A9.** The prompt length is 20,000 + 0 + 90,000 = 110,000, which is over 100,000, so the high row applies to every field of this request. 20,000 x $0.50 = 10,000. 90,000 x $0.05 = 4,500. 2,000 x $2.50 = 5,000. Sum 19,500. Divide by 1,000,000: **$0.019500**. The common error is to pick the row from `input_tokens` alone (20,000), which gives the low row: 20,000 x $0.10 = 2,000, plus 90,000 x $0.01 = 900, plus 2,000 x $0.50 = 1,000, so 3,900, or $0.003900. That is one fifth of the right figure.

**A10.** Calls that resume the same session already include the session's earlier spend, so read the latest result for S: $0.25. T is independent, so add it: $0.25 + $0.05 = **$0.30**. Summing all three would give $0.40 and double-count call 1. Reasons not to bill from it: the SDK's cost fields are client-side estimates from a price table bundled at build time. They can drift when prices change or the SDK does not recognise a model, and the docs say not to bill end users or trigger financial decisions from them. (Restored session totals also need Claude Code v2.1.277 or later. Earlier versions started at zero.)

**A11 (added 2026-11, deepening).** Price from `output_tokens` only: 25 x $2 = 50, plus 348 x $10 = 3,480, sum 3,530, divide by 1,000,000: **$0.003530**. The 312 thinking tokens are already inside the 348, because `output_tokens` is the inclusive, authoritative billed total. Keep the 312 as a column to explain why output is large, and never add it. Adding it (660 output tokens) would give $0.006650, nearly twice the right figure.

**A12 (added 2026-11, deepening).** No. Counting does not use prompt caching, even when `cache_control` blocks are present, so the 45,000 is an estimate of all input and cannot predict cache reads. Treat it as an upper bound for the input of a cached prompt. It also cannot count a request that uses server tools (web search, web fetch, code execution, tool search), which returns `invalid_request_error`, and it uses the tokenizer of the model you pass, so it cannot be reused for another model. (Also acceptable: it is an estimate that may differ by a small amount, and it says nothing about the output side.)

**A13 (added 2026-11, deepening).** Fast mode (`speed: "fast"`) gives up to 2.5x higher output tokens per second, at a higher price (Opus 5.5: $8 input and $40 output per MTok against $4 and $20). It does not improve time to first token, and it does not change the model. Record `usage.speed` on every step so each row uses the right price, and record the model. (Also acceptable: record the effort setting, and note that falling back to standard speed misses the prompt cache because requests at different speeds do not share cached prefixes.)

**A14 (added 2026-11, deepening).** Per attempt: $0.50 / 10 = **$0.05**. Per successful task: $0.50 / 4 = **$0.125**. The failed runs cost money, so they belong in the numerator. Leaving them out (only the passing runs' cost) would understate the cost of a success. Report both numbers, with the count of 10 runs beside them.

**A15 (added 2026-11, deepening).** Report the p50 and the max with n=12, and say that a p95 is not meaningful at this size. At n below 20 the p95 is just the maximum. The "50 runs" rule is the content team's own arithmetic (the top 5 percent of runs sets the p95), not an official rule and not from the docs. It is why n is written beside every percentile.

**A16 (added 2026-11, deepening).** Tokens: 3,000 x $2 = 6,000 plus 200 x $10 = 2,000, sum 8,000, divide by 1,000,000 = $0.008000. Searches: 2 x $10 / 1,000 = $0.02. Total **$0.028000**. A failed search is not billed, so with one failure the search charge is $0.01 and the total is $0.018000. Web search errors come back as HTTP 200 with a `web_search_tool_result_error` block, so the status code looks fine and you must inspect the result block. (Whether the failed search still appears in `web_search_requests` is not stated in the lesson, so check on a real response.)
