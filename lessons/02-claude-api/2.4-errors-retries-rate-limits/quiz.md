# 2.4 Quiz — errors, retries and rate limits

17 questions: 10 original, from easy to hard, and 7 added questions (11 to 17, added 2026-11, deepening). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences, and 5 out of the 7 added questions. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** An API call fails and the API sends back a JSON body. Which two fields does the `error` object always have? Which top-level field identifies the request, and what do you use it for?

**2. (easy)** For each status, say "retry" or "do not retry", using the lesson's rule: 400, 401, 404, 408, 429 (ordinary rate limit), 500, 529.

**3. (easy)** You create a client with `anthropic.Anthropic()` and no options. A request keeps failing with a 529. How many attempts does the SDK make in all before the error reaches your code? Which option changes that, and what value turns retries off?

**4. (easy)** Define backoff, cap and jitter in one sentence each. Then give the waits, without jitter, for attempts 0 to 5 with a base of 0.5 seconds and a cap of 8 seconds.

**5. (medium)** What is wrong with this code, and what happens when the monthly spend cap is reached?

```python
try:
    response = client.messages.create(**request)
except anthropic.RateLimitError:
    time.sleep(2)
    response = client.messages.create(**request)
except anthropic.EnforcedSpendLimitReachedError:
    raise SystemExit("Monthly spend cap reached. Not retrying.")
```

**6. (medium)** A colleague writes their own retry loop with 3 attempts around `client.messages.create`. The client was built with `anthropic.Anthropic()`. During an outage, what is the largest number of real requests one logical call can make? Why does their own log not show that number? Name the two ways to fix it.

**7. (medium)** Three different things arrive as HTTP 429. Name them. For each, say how you tell it apart and what you do.

**8. (medium)** Your limit is 60 requests per minute. A script sends 10 requests in the first second of a minute and some come back as 429. The script sent far fewer than 60. Explain why this happens and what to change.

**9. (hard)** The model calls `create_calendar_event` with a `title` only. The tool also needs `start` and `end`. Describe what the lesson's Part 3 loop does next. Explain why `call_with_retry` plays no part. Then say what stops the run if the model makes the same bad call every turn.

**10. (hard)** Using the lesson's `is_retryable`, say what it returns for each of these errors and why. Then say whether each result is the right behaviour.

- a) HTTP 400, with a message that starts `You have reached your specified API usage limits`.
- b) HTTP 500, with the response header `x-should-retry: false`.
- c) A client timeout (`APITimeoutError`).

### Added questions (added 2026-11, deepening)

**11. (medium)** A response carries `retry-after: 300`. What does the SDK do with it, and how does that differ from the lesson's Part 1 `wait_seconds` when the response carries only `retry-after-ms: 1500`? What must your total time budget allow for?

**12. (medium)** A `send_invoice` tool times out. Your loop retries the tool and the customer gets two invoices. Explain why this can happen, and give two changes that make the tool safe to repeat. Then say whether a retried `client.messages.create` is also "safe", and why.

**13. (medium)** Your limit is 4,000 requests per minute. You cap concurrency at 4 with a semaphore and still see 429s during bursts. Explain why, and name what to add.

**14. (hard)** A circuit breaker watches the primary model. Say, for each of these events, whether it should count as a breaker failure, and why: (a) a 400 "prompt is too long", (b) `RetriesExhausted` after four 529s, (c) a reply with `stop_reason: "refusal"`, (d) the spend-cap 429, (e) a timeout after all attempts.

**15. (hard)** You set `fallbacks` on a request. The primary model returns a 529 for ten minutes. Does the fallback help? What is the fallback for? What would you write yourself for the 529, and what would you check before trusting its answers?

**16. (hard)** Your loop gets a 400 whose message says "prompt is too long". A colleague proposes retrying with backoff. Say why that fails, how this differs from a 413, and name three ways to shrink the context without breaking the rules about `tool_use` and `tool_result`.

**17. (hard)** An async job calls the API through a wrapper with `timeout=60.0` on the client and four attempts. The job must finish in 120 seconds. Explain why the client timeout alone does not give that, what you add, and two mistakes that would make a cancelled job keep running or freeze other tasks.

---
---

## Answers

**1.** The `error` object always has `type` and `message`. The top-level `request_id` identifies the request. It is the same value as the `request-id` response header. You log it on every failure and include it when you contact support. In Python you read it as `e.request_id` on an error. — Lesson 3.1 and section 6.

**2.** Do not retry: 400, 401, 404. Retry: 408, 429 (ordinary rate limit), 500, 529. One condition on the 500: retry only if the `x-should-retry` header is not `false`. — Lesson 3.2 and 3.3.

**3.** Three attempts in all: the first one and two retries. The option is `max_retries`, set on the client or for one request with `client.with_options(max_retries=...)`. The value `0` turns retries off. An error reaches your code only after the SDK's own retries have failed. — Lesson 3.6.

**4.** Backoff is waiting before a retry, and exponential backoff doubles the wait each time. A cap is the longest wait you allow. Jitter is a small random amount added to each wait, so that many clients that failed together do not all retry together. The waits are 0.5, 1, 2, 4, 8, 8 seconds. Attempt 5 would be 16 without the cap. — Lesson 3.5.

**5.** The `except` lines are in the wrong order. `EnforcedSpendLimitReachedError` is a subclass of `RateLimitError`, and a class also catches its subclasses. The first line catches the spend-cap error, so the second line can never run. When the cap is reached, the code sleeps 2 seconds and sends the request again. That fails too, because a spend-cap 429 fails until access resumes, and this second error is not caught at all. The fix is to put the narrower class first. — Lesson 3.4 and mistakes 3 and 4.

**6.** Up to 9 real requests: 3 attempts of their own, each of which is up to 3 attempts inside the SDK (the first plus two retries). Their log does not show it because an error reaches their code only after the SDK's own retries have failed. They see 3 failures. The two fixes are: set `max_retries=0` on the client and own the policy (Design A), or delete their own retry loop and keep the SDK's, adding only loop-level hard stops (Design B). — Lesson section 4 and mistake 1.

**7.** — Lesson 3.7.

- **Ordinary rate limit** (RPM, ITPM or OTPM). The message says which limit. Wait, then retry. Use `retry-after` when it is present.
- **Ramp limit.** `error.details.error_code` is `ramp_limit_exceeded`. It comes from a sharp increase in usage. Wait at least `retry-after`, hold traffic at a level where requests succeed, and increase by at most one step per minute.
- **Monthly spend cap.** `error.details.error_code` is `enforced_spend_limit_reached`, the class is `EnforcedSpendLimitReachedError`, there is no `retry-after` header, and the message starts "You have reached your API usage limits". Do not retry. It fails until access resumes.

**8.** The limit is not a counter that resets each minute. The API uses a token bucket, which refills continuously up to its maximum. A limit of 60 requests per minute may be enforced as 1 request per second, so a burst of 10 in one second can get a 429 although the minute's total is small. The change is to spread requests evenly, and to wait and retry on a 429, using `retry-after` when it is present. — Lesson 3.7 and mistake 8.

**9.** The API call succeeded, so no exception was raised and `call_with_retry` simply returned the response. Its job is failed API calls, and this is not one. In the loop, `check_input` finds that `start` and `end` are missing and raises `ValueError` before the tool runs. The `except` branch builds a `tool_result` with `is_error` set to true and the message "Missing input ['start', 'end']. create_calendar_event needs ['title', 'start', 'end']." It adds 1 to `failures`. The loop appends the assistant message and the user message with the result, and the next turn starts. The model reads the error and can correct its call. If it repeats the bad call, `failures` reaches `MAX_TOOL_FAILURES` (3) and the loop raises `LoopBudgetExceeded`. If that cap did not exist, `MAX_TURNS` and then the time budget would stop it. — Lesson 3.8, 3.9 and section 5, Part 3.

**10.** — Lesson 3.3, 3.7, section 5 Part 1, and mistake 9.

- a) `False`. It is an `APIStatusError` with status 400, which is not 408, 409, 429 or 5xx. This is right. A spend limit you set yourself returns 400 `invalid_request_error`, not 429, and retrying cannot help. You raise the limit or wait. The trap is to read it as a malformed request and go looking for a bug in the request.
- b) `False`. The header check comes before the status check, so the function returns before it sees that 500 is on the retry list. This is right: the docs say to retry a 500 only if `x-should-retry` is not `false`.
- c) `True`. `APITimeoutError` is a kind of `APIConnectionError`, which covers every failure before a response, and that check returns `True`. This is right: a timeout is transient. Two things to remember. There is no status and no request ID to log. And each timed-out attempt may already have used the full client `timeout`, so the total time can be large.

### Answers to the added questions (added 2026-11, deepening)

**11.** The SDK reads `retry-after-ms` first, then `retry-after` (float seconds), then tries an HTTP date. When a header is present its value replaces the backoff formula. The only cap in the SDK code is a huge number (`min(retry_after, 4_294_967.0)`), not 60 seconds, so with `retry-after: 300` it is willing to wait 300 seconds. Part 1's `wait_seconds` reads only `retry-after` in plain seconds. With only `retry-after-ms: 1500` it sees no `retry-after`, so it uses the computed backoff (about 0.5 to 0.75 seconds on the first failure) and may come back too early. Your total deadline must be able to cover a long header value, or the code must give up when the wait would pass the deadline. — Lesson 3.10 and section 7. Lab step 17.

**12.** The first call may have succeeded in the service even though you saw only a timeout, so the retry ran a write that had already happened. Two changes: build an idempotency key from the `tool_use` block id or a business key such as an invoice number, store the result of each completed call, and return the stored result on a repeat; and pass the key to the service so it ignores repeats. Also mark write tools and do not auto-retry them after a timeout unless they are idempotent. A retried `messages.create` is not idempotent in any documented way: no idempotency key for it is documented, the SDK sends no such header by default, so a retry is a new generation request and is billed again if it completes. It changes nothing in your systems by itself, which is why the cost is money, not duplicates. — Lesson 3.11. Lab step 15.

**13.** A semaphore limits how many requests are in flight at once. It does not limit how fast they start. The API uses a token bucket that refills continuously, so a burst can be rejected even when the minute's total is under the limit, and 4,000 per minute may be enforced as a much smaller per-second rate. Add a client-side token bucket with a capacity and a refill rate, below your tier limit with headroom for other users of the key, and shrink the refill rate when a 429 arrives. Use separate buckets for requests and for estimated tokens. — Lesson 3.7 and 3.13. Lab step 18.

**14.** (a) No: it is a request bug, and the same messages fail again. (b) Yes: four 529s in a row, after retries, is a retryable failure and is the signal a breaker exists for. (c) No: a refusal is a normal 200 and a policy decision, not an outage. (d) No: the spend cap is permanent until access resumes, and it says nothing about the health of the model. (e) Yes: a timeout is a retryable failure. Count only retryable failures, per model. If you count the wrong ones, the breaker opens for a request bug and blocks good traffic. — Lesson 3.14 and mistake 16. Lab step 19.

**15.** No. Server-side fallback fires only on a safety-classifier decline (a refusal). The docs say that a rate limit, overload or server error on the requested model is returned as-is. So the 529 reaches your code. It is for refusals. For the 529 you write your own fallback: catch the error (after your retries), use a circuit breaker so you stop calling the failing model, and call a second model, ideally one with a separate rate-limit bucket. Check before trusting it: its prompt cache is cold, its behaviour differs, so answer quality on the fallback is an evaluation question. Log the model that served each response. — Lesson 3.15 and mistake 17. Lab step 19.

**16.** A context overflow is a 400, and the input is too big. Retrying the same messages fails the same way, so backoff only adds delay and cost. A 413 `request_too_large` is about bytes (the Messages API limit is 128 MB), not tokens. Ways to shrink: truncate each tool result at the tool before it enters `messages`; context editing, which clears old tool results on the server (beta); summarise older turns yourself; server-side compaction is named in the docs as the primary strategy for long conversations. Whatever you do, never drop a `tool_use` without its matching `tool_result`, or the reverse, or you get the formatting 400. Counting tokens first with `count_tokens` lets you shrink before sending. — Lesson 3.16 and 3.18. Lab step 20.

**17.** SDK timeouts are per attempt. Four attempts of up to 60 seconds, plus waits, can run far past 120 seconds, and a long `retry-after` adds more. Wrap the whole job in your own total deadline, for example `asyncio.timeout(120)`. Mistakes: using `time.sleep` in the retry wait freezes every task in the program, so use `asyncio.sleep`; and catching `Exception` or `BaseException` in a way that swallows `asyncio.CancelledError` keeps a cancelled job running, so catch `anthropic.APIError` and let the cancellation pass. — Lesson 3.17 and mistakes 20 and 21. Lab step 21.
