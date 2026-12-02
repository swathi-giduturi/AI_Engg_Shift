# 2.6 Interview questions — prompt caching and token counting

Five questions an interviewer may ask for an agent engineering role. They map to JD line R7 (optimise token usage, context management, caching and model selection for cost and performance).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my cost meter I measured ..." is stronger than a general statement. Quote your own numbers from `results.md`, and say they are yours.

---

## Question 1 — How do you know what one agent run costs?

*The interviewer may follow up with: "and before you send it?"*

**A strong answer contains**

- Two different numbers from two places. Before sending: the token-counting endpoint gives an estimate of input tokens for a request. After the call: `response.usage` reports what was actually used.
- The four usage fields: `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`. Total input is the three input fields added together.
- The cost formula: each field times its own price, divided by one million. Prices kept in one table per model, with the date they were read.
- A run is several model calls, so cost per run is the sum over every call in the loop, not the last call.
- Limits of the count: input only, an estimate that may differ by a small amount, free but rate-limited, model-specific, and it ignores caching.
- What tool use adds to the input: tool definitions, `tool_use` and `tool_result` blocks, and a hidden tool-use system prompt.
- An example from your own code: a cost function with a small test, and a cost-per-run line at the end of the loop.

**A common weak answer**

"I look at the usage dashboard at the end of the month." That gives a bill, not a cost per run, and it cannot tell you which change made the cost move. A second weak answer is "I count the tokens and multiply by the price", which forgets output tokens, forgets that a run is many calls, and uses an estimate where the real `usage` is available.

---

## Question 2 — Explain prompt caching. When does it not help?

**A strong answer contains**

- What it is: reuse of a processed prompt prefix across requests. The first request with a breakpoint writes the prefix. A later request that starts with exactly the same prefix reads it.
- How it is turned on: `cache_control` of type `ephemeral`, either on individual blocks (explicit, up to 4) or once at the top level (automatic).
- The prices as multipliers of base input: a 5-minute write is 1.25 times, a 1-hour write 2 times, and a read 0.1 times on most models (less on some). So the first call costs more, and the saving comes from reads.
- Break-even: one read for a 5-minute cache, two reads for a 1-hour cache.
- The lifetime: 5 minutes by default, restarted at no cost on each use, or 1 hour.
- When it does not help: the prefix is sent once; calls are further apart than the lifetime; the start of the prompt changes on every request; the prefix is below the model's minimum, in which case it is skipped with no error.
- What it does not change: the number of tokens, and the price of output.

**A common weak answer**

"It caches the response so you don't call the model again." That describes a response cache, which is a different thing. Prompt caching still calls the model and still generates a new answer. A second weak answer is "it makes everything 90 percent cheaper", which ignores the write price, the output tokens and every case where there is no read.

---

## Question 3 — You turned caching on and the bill did not go down. How do you investigate?

**A strong answer contains**

- Start from evidence: log the three input fields per call, and read the pattern before guessing.
- Pattern "both cache fields are 0, no error": the prefix is below the model's minimum. Count it with `count_tokens` against the same model ID and compare with that model's minimum.
- Pattern "a write on every call, never a read": the prefix does not match. Compare two consecutive requests from the top, in cache order: tools, then system, then messages. Look for a timestamp or request ID near the start, tools that are sorted or rebuilt with a different key order, or a `tool_choice` that changes (that one invalidates only the messages level, so tools and system would still be read).
- Pattern "a write where a read was expected, after a pause": the calls are further apart than the lifetime. Send them closer together, or use the 1-hour lifetime and accept the higher write price.
- Pattern "reads are there, but cost barely moved": check the measurement. Is the cost function pricing all four fields? Is the price row for the right model? Is output the larger share of the cost, which caching does not touch?
- Check that "before" and "after" used the same prompt, model and number of calls.
- An example from your own lab or debug task of one of these patterns.

**A common weak answer**

"I'd check that `cache_control` is set, and maybe increase the TTL." This checks the one thing that is probably already true and then changes a setting without evidence. It never looks at `usage`, which is the only place the API tells you what happened.

---

## Question 4 — How would you lay out the prompt of a long-running tool-using agent so that caching works?

**A strong answer contains**

- The cache order is fixed: tools, then system, then messages. So stable content goes first and changing content last.
- Tool definitions are built once and passed unchanged on every turn. Any change to them invalidates everything after them.
- The system prompt holds only stable instructions and reference text. Per-request data such as timestamps and request IDs stays out of the start of the prefix.
- The conversation grows each turn, so the breakpoint must move forward: either mark the final block of the final message on each turn, or use automatic caching, which does that for you. On later turns you expect a large read (the conversation so far), a small write (the new turns) and a tiny `input_tokens`.
- The choice between the two forms, with the trade-off: explicit breakpoints give you control of up to 4 positions and work on Amazon Bedrock; automatic caching is one line, is the pricing page's recommended starting point, and is not supported on Bedrock. (Team label: we mark automatic caching Emerging because we could not confirm SDK type support. That is our judgement, not a docs statement.)
- Keep `tool_choice` (and the presence of images) the same across the run: a change invalidates the messages level, so the conversation is rewritten, although tools and system still match.
- Check the result per turn in `usage`, and remember the minimum length: a small agent prompt may not cache on its first turns.

**A common weak answer**

"I'd put `cache_control` on the system prompt." That caches one fixed piece and leaves the growing conversation, which is where most of the repeated tokens of an agent run are, at full price every turn. It also says nothing about what would break the match.

---

## Question 5 — A teammate shows a slide: "Caching cut our cost by 90 percent." What do you ask before you believe it?

**A strong answer contains**

- How was the cost worked out? If it used `input_tokens` alone, the number is wrong: that field is only the tokens after the breakpoint.
- Does 90 percent refer to the price of cached input tokens, or to the whole cost of a run? A read is priced at about a tenth of normal input, but writes cost extra and output is unchanged, so the whole-run saving is smaller.
- How many runs, and was the cache cold or warm? The first cached call is a write and costs more than an uncached call. A warm-cache run looks better than a cold one.
- Were "before" and "after" the same prompt, the same model and the same number of calls?
- Were the prices and the token counts for the model actually in use?
- Does the traffic pattern in production match the test? Calls further apart than the lifetime turn every call into a write.
- How you would present it instead: a table with the usage fields and the computed cost for both cases, over several runs, with the model, the date and the price date. Use your own `results.md` as the example.
- The tone: these are questions to make the result trustworthy, not to dismiss it.

**A common weak answer**

"That sounds right, the docs say cache reads are 90 percent cheaper." This repeats a price multiplier as if it were a measured result. A second weak answer is "one run is never enough" with nothing more: true, but it does not say what to measure or how to present it.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example or number from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
