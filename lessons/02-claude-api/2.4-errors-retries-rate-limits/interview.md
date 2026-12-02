# 2.4 Interview questions — errors, retries and rate limits

Nine questions an interviewer may ask for an agent engineering role. Questions 1 to 5 are the original set. Questions 6 to 9 are senior level (added 2026-11, deepening). They map to JD lines R1 (design and develop agents on the Claude API) and R8 (monitor agents in production and debug failures).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my reorder agent I ..." is stronger than a general statement.

---

## Question 1 — An API call in your agent fails. How do you decide whether to retry it?

**A strong answer contains**

- The split between errors that may go away by themselves (transient) and errors that fail the same way every time (permanent).
- The retry list: connection errors, timeouts, and statuses 408, 409, 429 and 5xx. The never-retry list: 400, 401, 403, 404, 413.
- Two exceptions to the simple status rule. A 429 for the monthly spend cap is never retried, and it must be tested before the general 429 rule because it is the same status. A 500 is retried only if the `x-should-retry` header is not `false`.
- How the error reaches the code: SDK exception classes, in two families. An `APIStatusError` means the API answered. An `APIConnectionError` means no response arrived, so there is no status and no request ID.
- An unknown error is treated as permanent, because the set of error codes can grow.
- Bugs in your own code are not retried. The retry code catches SDK errors, not `Exception`.

**A common weak answer**

"I wrap the call in try/except and retry three times." This retries a revoked key and a typing mistake as readily as an overload. It shows no idea of which failures a retry can fix.

---

## Question 2 — Describe the retry policy you would write. How long do you wait, and when do you stop?

*The interviewer may ask you to write the delay formula.*

**A strong answer contains**

- Exponential backoff with a cap: `delay = min(cap, base * 2**attempt)`. For example a base of 0.5 seconds and a cap of 8.
- Jitter, and the reason for it: without a random part, many clients that failed at the same moment all retry at the same moment.
- `retry-after` takes priority. When the response has that header, wait that many seconds. The formula is the fallback, because not every 429 carries the header.
- A maximum number of attempts, and a named exception when it is reached, with the last real error attached so that the status and request ID are not lost.
- The reason for backing off at all: hitting an overloaded API again at once makes things worse.
- The cost stated plainly: retries add delay. With these values one call can wait several seconds before it gives up.
- How it is tested: a fake client that raises a chosen error a set number of times, and an injected `sleep` so that tests do not really wait.

**A common weak answer**

"Exponential backoff." Said as a single phrase, with no cap, no jitter, no `retry-after` and no limit. A second weak answer is `time.sleep(1)` in a `while True` loop: a fixed wait and no way out.

---

## Question 3 — The SDK already retries failed requests. When would you write your own retry logic, and what do you watch out for?

**A strong answer contains**

- What the SDK does by default: up to two retries, three attempts in all. It follows `x-should-retry`, waits as long as `retry-after` says, and otherwise uses exponential backoff.
- An error reaches your code only after the SDK's own retries have failed.
- The trap: your own retry loop on top of the SDK's multiplies the attempts. Four of yours times three of the SDK's is up to twelve real requests for one logical call, and your own log shows only four.
- The choice, made clearly. Either set `max_retries=0` and own the policy, or keep the SDK's retries and write none of your own.
- The trade-off. Owning the policy gives a log line per attempt and your own rules per error, at the price of more code to write and test, and you must follow `x-should-retry` and `retry-after` yourself. Keeping the SDK's policy is less code, already written and maintained.
- A judgement the candidate should justify (team advice, not from the docs): outside a learning exercise, keep the SDK's retries, and write your own only when you need something they do not give you. A candidate who picks the other design and defends it with the trade-offs above is also strong.
- In both designs you still add the loop-level hard stops. The SDK bounds one call. It does not bound your loop.
- One more fact: the SDK does not retry an error that arrives inside a stream.

**A common weak answer**

"I always write my own so I have control." Given with no mention that the SDK is already retrying underneath. The candidate has built stacked retries and has not noticed.

---

## Question 4 — Your agent in production has started getting 429 errors. How do you investigate?

**A strong answer contains**

- First find out which kind of 429 it is, because three different things share that status. An ordinary rate limit, where the message says which of RPM, ITPM or OTPM was hit. A ramp limit, with error code `ramp_limit_exceeded`, caused by a sharp increase in usage. The monthly spend cap, with error code `enforced_spend_limit_reached` and no `retry-after` header.
- The evidence to read: the log line for each failure, with status, request ID, attempt number and delay. Add the error code if the log does not have it.
- The reaction differs. Ordinary limit: wait, honour `retry-after`, retry. Ramp limit: hold traffic where requests succeed and increase by at most one step per minute. Spend cap: stop retrying, because it fails until access resumes.
- The token bucket. The limit refills continuously and does not reset each minute, so a burst can get a 429 while the per-minute total is under the limit. Spread requests evenly.
- The rate-limit response headers (`anthropic-ratelimit-*-remaining` and `-reset`) show how close you are before you hit the limit.
- A check on your own code: are retries stacked, so that each failure turns into several requests and adds to the pressure?
- The related trap: a spend limit you set yourself arrives as a 400, not as a 429.
- The request ID is what you give to support.

**A common weak answer**

"I'd add more retries, or ask for a higher limit." This treats every 429 as the same thing and reaches for a fix before reading the error. More retries against a spend cap or a ramp limit make the situation worse.

---

## Question 5 — How do you make sure an agent loop cannot run forever or spend without limit?

**A strong answer contains**

- Retries and error results both mean "try again". Without a limit, "try again" can run forever and keep costing money.
- Three separate hard stops: a maximum number of attempts per API call, a maximum number of loop turns, and a total time or token budget for the whole task.
- A named exception for each, so that a caller cannot mistake a stopped run for a finished one, and can tell which limit was hit.
- Bad tool input as a separate failure path. It is not an API error, so the API call is not retried. The input is checked against the tool's schema before the tool runs. A failure goes back as a `tool_result` with `is_error` set to true and a message that says what to fix. Failures in a row are capped, best counted per tool.
- A client timeout shorter than the default of 10 minutes, so that one stuck call cannot hold the loop.
- Honest limits of the design: a time budget checked only between turns does not bound a single call, and retry waits must be counted against it too.
- An example from your own work of a stop that tripped, and what the output said.

**A common weak answer**

"I set max iterations to 10." One limit, and nothing about retries inside each iteration, the time one call can take, or what the caller sees when the limit is hit. A second weak answer is to catch every exception and return a friendly message, which hides permanent errors that a person needs to see.

---

# Senior-level questions (added 2026-11, deepening)

These expect trade-offs, failure modes and honesty about what is documented and what is your own design. Keep the lines straight between what the official docs say and what is team advice.

## Question 6 — You run 50 workers that share one API key. Design the resilience layer so that an outage does not turn into a retry storm or a bill.

**A strong answer contains**

- Retry amplification: retries multiply across layers (yours, the SDK's, a gateway, a queue). The AWS Builders' Library warns of a 243x load when every layer retries. So count the layers and choose one place to own the policy (Design A with `max_retries=0`, or the SDK's).
- Exponential backoff with a cap and jitter, `retry-after` first, and a retry limit per call. The SDK shortens waits by up to 25 percent. Full jitter in your own wrapper spreads retries further, which is a choice and not a documented Anthropic recommendation.
- A retry budget: a shared token bucket that retries spend from and successes refill, so a bad hour cannot produce unlimited retries. The SDK has no such feature, so it is your own code.
- Client-side throttling: a token bucket for rate plus a semaphore for concurrency. A semaphore alone does not stop burst 429s. Separate buckets for requests and estimated tokens, below the tier limit with headroom, shrinking on a 429 and stepping back up slowly (ramp limits: at most one step per minute).
- Limits are token-bucket and per model class. Cache reads do not count toward ITPM, so caching raises real throughput.
- Per-process state is the catch: ten workers each with their own budget, bucket and breaker together still exceed limits. Sharing needs a shared store, or a single gateway process. Say so plainly. The lesson does not teach a shared design.
- Work that can wait goes to the Message Batches API: separate limits, 50 percent price, no throttle code, up to 24 hours, no streaming.
- Observability: structured log line per attempt (request ID, model, attempt, status, delay), counters for retries, 429s, 529s and breaker opens by model. Alert on trends.

**A common weak answer**

"Add exponential backoff and more retries." This is the cause of a retry storm, not the cure. There is no budget, no throttle, no mention that 50 workers retrying together multiply the load, and no plan for the spend cap, which no retry fixes.

---

## Question 7 — After a crash, your agent resumed from a saved transcript and a customer was charged twice. Walk through the cause and your fix.

**A strong answer contains**

- The model can ask for the same write tool twice: after an error, after a timeout, or after a resume. A timeout is the worst case, because the first call may have succeeded while you saw nothing.
- No idempotency key for `messages.create` is documented, and the SDK sends no such header by default. A retried model call is a new request, billed again if it completes. The duplicate charge came from the **tool**, not the model call.
- The fix, in layers: mark each tool read-only or write and auto-retry only read-only ones. For a write tool, use a business key built from every field that makes two writes different; the `tool_use` id only catches a replay of the same block, because a model re-issue arrives with a new id (the id alone is fine for read-only or harmless tools). Store results of completed calls and return the stored result on a repeat. Pass the key to the downstream service so it ignores repeats. Do not retry a write after a timeout unless it is idempotent.
- The replay rule: a `tool_use` with a stored `tool_result` must not run again. One with none is the only candidate for a re-run, and if it timed out, treat it as unknown and ask the service first.
- The trap in the key: a fresh random key per call defeats the whole mechanism. The key must be stable across repeats.
- Checkpoint design: write after every completed turn, as plain JSON, via a temporary file and rename so a crash never leaves half a file. State what is stored: messages, turn counter, token totals, and the done store of completed write results, keyed by `tool_key` (a business key for writes, the block id for other tools). The replay check is `tool_key(block) in done`, not `block.id in done`.
- A checkpoint cannot protect a side effect it did not record. Name that limit.
- Mention what you would add: an alert on the same `tool_use` id executed twice, and a test that replays a transcript.

**A common weak answer**

"I'd add a retry limit" or "check for duplicates in the database later". Neither explains why the first call may have succeeded, neither makes the tool safe to repeat, and "clean up later" leaves the customer charged twice.

---

## Question 8 — Your primary model is returning 529 for ten minutes. Describe what your system does, and what the platform's server-side fallback does and does not do.

**A strong answer contains**

- The sequence: retries with backoff and `retry-after` on each call, then `RetriesExhausted`, which counts as one failure on a per-model circuit breaker. After the threshold the breaker opens. Calls to that model fail fast. A trial call in Half-Open checks recovery. Logging every state change.
- What to count: retryable failures only (429 without the spend cap, 5xx, 529, timeouts), per model. Not 400, 401, 403, 404 or a refusal, which are request bugs or policy decisions. A breaker that counts the wrong errors blocks good traffic.
- The degraded path: a second model, a cached answer, a queue, or a human handoff. A fail-fast exception, named, so callers can tell. Alert on the fallback rate so that a quiet fallback does not hide an outage.
- Server-side `fallbacks` fires only on a safety-classifier decline (a refusal). The docs say a rate limit, overload or server error is returned as-is. So a fallback on a 529 is your own code. It is also beta (Emerging), with dated header names, not supported on Batches, and Claude Haiku 5.5 has no server-side fallback.
- A refusal is a normal 200 with `stop_reason: "refusal"`. The loop branches on it, never feeds it back as a tool result, discards partial output, and displays `stop_details` text instead of parsing it. Billing differs by category.
- The fallback model costs: its prompt cache is cold, behaviour differs, its limits are separate and every attempt counts against its own model's limits. Whether the answers are good enough is an evaluation question (module 9).
- Honesty: it was not confirmed whether the SDK middleware also handles 529. Say what you would check.

**A common weak answer**

"We set `fallbacks`, so it switches model automatically." That is wrong for overload: the 529 would reach the code unhandled. A second weak answer is "keep retrying until it comes back", which has no breaker, no degraded path and no limit.

---

## Question 9 — The monthly bill doubled, but traffic did not. How do you investigate?

**A strong answer contains**

- Start from the hypothesis that retries are billed. A retried `messages.create` that completes is a new generation request, and none is deduplicated.
- Check for stacked retries: your own loop on a client with the SDK default of two retries gives up to attempts times three. The `x-stainless-retry-count` header and `ANTHROPIC_LOG=debug` show hidden attempts. Your own log shows only your count.
- Check the retry classification: are permanent errors (401, 400, the spend-cap 429) being retried? Is a context overflow retried, with the same oversized request each time?
- Check the loop: is there a turn cap, a tool-failure cap per tool and a time budget? Each turn resends the whole `messages` list, so a loop that runs to the cap with large tool results is expensive.
- Check fallback and refusal traffic: a refusal before output on some categories is billed, and a fallback model starts with a cold cache and pays to write it again.
- Data needed: structured logs with request ID, model, attempt, status and tokens, plus counters by model. If the logs cannot answer, that is the first finding.
- Fixes, in order of value: stop retrying what cannot succeed, cut stacked retries to one owner, truncate tool results, add the caps, add a retry budget, move non-urgent work to the Batches API.
- Do not claim exact prices or figures that were not verified. Say where you would look.

**A common weak answer**

"Traffic must have grown, or prices changed." Or "ask for a discount". It does not consider that each failed and retried request is billed, and offers no way to find out from logs.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
