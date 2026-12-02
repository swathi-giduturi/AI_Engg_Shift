# 2.6 Quiz — prompt caching and token counting

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run. Questions 5, 7 and 10 need a calculator.

Use these prices for Claude Sonnet 5.5 where a question needs them (USD per million tokens, read on 2026-11-25): input $2, 5-minute cache write $2.50, 1-hour cache write $4, cache read $0.10, output $10.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences or with the working shown. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** You call `client.messages.count_tokens(...)`. What does the reply contain, what does it not contain, and what does the call cost?

**2. (easy)** Name the four fields of `response.usage` used in this lesson. Write the formula for total input.

**3. (easy)** What value of `cache_control` turns caching on? How long does a cache entry last by default, and what happens to that time when the entry is used?

**4. (easy)** In what order does the cache see the three parts of a request? What follows from that about where to put content that changes?

**5. (medium)** A call on Claude Sonnet 5.5 returns this usage: `input_tokens` 30, `cache_creation_input_tokens` 0, `cache_read_input_tokens` 8,000, `output_tokens` 300. What was the total input, and what did the call cost?

**6. (medium)** You put `cache_control` on a system block and send the same request twice, 10 seconds apart. Both times `cache_creation_input_tokens` and `cache_read_input_tokens` are 0. There is no error. What is the most likely cause, and how do you confirm it without spending money?

**7. (medium)** A stable prefix is 4,000 tokens on Claude Sonnet 5.5. Looking at the cost of those 4,000 tokens only:

- a) What do three calls cost without caching?
- b) What do three calls cost with a 5-minute cache, all sent within a minute?
- c) What does a single call cost with caching, compared with a single call without?

**8. (medium)** A colleague adds `cache_control` to a `count_tokens` request "to see how many tokens caching saves". The number is the same as before. They conclude that caching is not working. What do you tell them?

**9. (hard)** An agent loop uses caching. The log shows this on every turn after the first: `read=0`, and `write` equal to the whole conversation so far. Turns are a few seconds apart. Give three different causes that fit, and say what you would compare to find which one it is.

**10. (hard)** A 10,000-token prefix on Claude Sonnet 5.5 is used by three calls, at minute 0, minute 20 and minute 40. Looking at the cost of the prefix only, work out the cost of three options: no caching, a 5-minute cache, and a 1-hour cache. Which is cheapest, and which is the most expensive? What does this tell you about the break-even rule for the 1-hour cache?

---
---

## Answers

**1.** The reply holds one number, `input_tokens`, for example `{ "input_tokens": 14 }`. It is an estimate of the input for that request on that model, and the real count may differ by a small amount. It does not contain output tokens, which are known only after a real call. It also says nothing about caching. The call is free, but it has its own requests-per-minute limit, separate from the limit on message calls. — Lesson 3.2.

**2.** `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` and `output_tokens`. Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. `input_tokens` alone is only the tokens after the last cache breakpoint. — Lesson 3.3.

**3.** `{"type": "ephemeral"}`. `ephemeral` is the only cache type. The default lifetime (TTL) is 5 minutes. Each time the entry is used, the 5 minutes start again, at no cost. A 1-hour lifetime is available with `{"type": "ephemeral", "ttl": "1h"}`. — Lesson 3.4.

**4.** `tools` first, then `system`, then `messages`. A hit needs an exact match of everything up to the breakpoint, and a change at one level invalidates that level and every level after it. So put content that never changes first and content that changes last. — Lesson 3.6.

**5.** Total input = 8,000 + 0 + 30 = 8,030 tokens. Cost: 30 x 2 = 60. 8,000 x 0.10 = 800. 300 x 10 = 3,000. Sum 3,860. Divided by 1,000,000 = **$0.00386**. Notice that the 300 output tokens cost more than the 8,000 cached input tokens. — Lesson 3.3 and 3.8.

**6.** The most likely cause is that the prefix up to the breakpoint is below the minimum cacheable length for the model (512 tokens for Sonnet 5.5, up to 4,096 for some models). Below the minimum the prompt is processed without caching and no error is returned. Confirm it for free by counting the request with `count_tokens` against the same model ID and comparing with that model's minimum. (A prefix that changes between calls is a different symptom: it shows a write on every call, not zeros.) — Lesson 3.7, mistakes 2 and 3.

**7.** — Lesson 3.8, mistake 7.

- a) 3 x 4,000 x $2 / 1M = **$0.024**.
- b) One write and two reads: 4,000 x $2.50 / 1M + 2 x 4,000 x $0.10 / 1M = $0.010 + $0.0008 = **$0.0108**.
- c) With caching, one call is a write: **$0.010**. Without: 4,000 x $2 / 1M = **$0.008**. The single cached call costs more. A 5-minute cache pays for itself after one read.

**8.** The result is correct, and it says nothing about whether caching works. Token counting does not use caching. You may include `cache_control` in a count request, but caching only occurs during actual message creation. Caching also does not reduce the number of tokens. It changes the price of some of them. To see it working, send a real request twice within 5 minutes and read `cache_creation_input_tokens` on the first response and `cache_read_input_tokens` on the second. — Lesson 3.2 point 4, mistake 8.

**9.** A write of everything on every turn with no read means the prefix never matches from its very start. The gap between turns is seconds, so expiry is not the cause. Three causes that fit:

- The tool definitions are not identical between turns: for example they are sorted, or their JSON is rebuilt with a different key order on each turn. Tools come first, so this invalidates tools, system and messages.
- Something at the start of the system prompt changes on every call, such as a timestamp or a request ID.
- The breakpoint sits on a block that changes every turn (for example a block that holds a per-turn note), so the prefix up to the breakpoint is new each time and never matches an earlier entry.

Contrast, not a third cause: if `tool_choice` changes between turns (or images are added or removed), only the messages level is invalidated. Tools and system still match, so you would see a partial read for those parts and a write for the conversation, not `read=0`. (The same holds if the gap between turns exceeded the TTL, but here the turns are seconds apart.)

To find which: capture the request of two consecutive turns and compare them from the top, in cache order: first `tools`, then `system`, then `tool_choice` and the messages. The first difference you meet is the cause. The fix is to build `tools` and `system` once and pass the same objects on every call, and to move anything that changes after the breakpoint. — Lesson 3.6, mistakes 3, 4 and 5.

**10.** — Lesson 3.8, section 7 ("When not to use caching"), mistake 6.

- No caching: 3 x 10,000 x $2 / 1M = **$0.060**.
- 5-minute cache: the calls are 20 minutes apart, so each one arrives after the entry has expired. All three are writes: 3 x 10,000 x $2.50 / 1M = **$0.075**.
- 1-hour cache: one write and two reads: 10,000 x $4 / 1M + 2 x 10,000 x $0.10 / 1M = $0.040 + $0.002 = **$0.042**.

The 1-hour cache is cheapest. The 5-minute cache is the most expensive, worse than no caching at all, because every call pays the write price and none gets a read. The break-even rule holds: after the first read the 1-hour option has cost $0.041 against $0.040 for two uncached calls, so it has not yet paid for itself. After the second read it is $0.042 against $0.060. A 1-hour cache needs two reads inside the hour.
