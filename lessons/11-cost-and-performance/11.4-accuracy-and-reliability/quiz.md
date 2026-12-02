# 11.4 Quiz — self-check

Ten questions, from easy to hard, then six more added 2026-11 (deepening) that cover the extra lesson sections. Answer on paper first, then check the answers at the end. Do not open `lesson.md` while you answer.

---

**1.** A 0% pass rate on one task across many trials usually points to what first?

**2.** What is the difference between accuracy and reliability, in one sentence each? Which of the three fixes (description or prompt, retry, fallback) can improve accuracy?

**3.** An agent succeeds on 75% of trials. About how often will it pass all 3 of 3 trials, and what is the name of that measure?

**4.** Name the four things a good tool description says, and the minimum length the docs suggest.

**5.** The trace shows lots of tool errors for invalid parameters. Name two things you may add or improve, in the order the lesson recommends.

**6.** A colleague changes the prompt, one tool description and the model in one go, and the pass rate rises. What is wrong with that result?

**7.** You rewrote a tool description. Pass rate went from 60% to 90%. Name two other numbers that must be in the same table before you call it finished, and say where the extra cost of a longer description comes from.

**8.** The SDK's defaults for retries: how many retries, which failures does it retry, and how long does it wait?

**9.** A run of 30 trials prints `Monthly spend cap reached` on trial 1 and keeps going, and every later trial fails. Which error class should you have caught before `RateLimitError`, why can retrying not help, and what should the run do?

**10.** After a fix, your pass rate is higher, but a task that passed 3 of 3 now passes 1 of 3, and your mean cost per trial rose by 35%. What do you decide, and what would you check before deciding?

**Added 2026-11, deepening**

**11.** A call returns HTTP 200 with empty `content` and `stop_reason: "refusal"`. Will an `except` block catch it? What do you do with it, and is it free?

**12.** You stream a reply and your handler is `except anthropic.RateLimitError`. An overloaded error arrives in the middle of the stream and escapes your handler. Why, what should you check instead, and does the SDK retry it? Name a second way a stream can fail with no error event at all.

**13.** A tool that creates orders times out. Your loop retries it and two orders exist. Explain how, what an idempotency key is, who makes it and when, and what the tool stores. What could not be verified about the Messages API?

**14.** Name the three states of a circuit breaker and what each does. What should your code do while the breaker is open, and why is a breaker different from a retry budget?

**15.** On 10 tasks x 3 trials, your fix took passes from 19 to 27 of 30. A paired comparison gives a mean difference of 0.80 passes per task with a 95% interval of (0.23, 1.37). In plain words, what does that say, and why is a second case with interval (-0.10, 0.30) not a win? Which formula rule comes from the Anthropic article, and which part is the lesson's own application?

**16.** You use a model to grade answers (an LLM judge) and you also have a prompt that ends with a prefilled assistant turn. Give two things you must do before you trust the judge for a before-and-after claim, and say what happens to the prefill on Claude 4.6 and later and what to use instead.

---

## Answers

**1.** A broken task or grader, not a weak agent. Check the grader against a reference solution, check for harness limits (such as a turn cap that is too low) and check for an ambiguous task before you touch the agent.

**2.** Accuracy: when a trial finishes, is the answer right? Reliability: does the agent behave the same way every time, and does the trial finish at all? A description or prompt fix can improve accuracy (and consistency). A retry cannot fix a wrong answer, only a failed call. A fallback changes what happens when the main path fails. It does not raise accuracy of the main path.

**3.** About 42% (0.75 x 0.75 x 0.75). It is pass^k with k = 3, the probability that all k trials succeed. It is the reliability number, and it falls as k rises.

**4.** What the tool does; when to use it and when not to; what each parameter means; caveats or limits. At least 3 to 4 sentences per tool.

**5.** Clearer descriptions first, then `input_examples` (the define-tools docs put descriptions before examples), then `strict: true` for the shape of inputs (the place of strict mode in this order is the lesson's own advice, not a docs ranking). Any two in that order is a correct answer. Also acceptable: make error messages actionable.

**6.** Three changes at once means nobody can say which one helped. The change may even have hurt in one part and helped in another. Revert to the baseline and change one thing per experiment, with a log row for each.

**7.** Cost per task (or per trial) and latency, and ideally the pass^k number or tasks passing all trials, plus per-task results. The extra cost comes from the `tools` parameter (names, descriptions, schemas), which counts as input tokens on every request. Also acceptable: you changed only one thing, so the gain can be tied to the change.

**8.** Two retries, so three attempts in all (`max_retries`, default 2, `0` turns it off). It retries connection errors, timeouts, and statuses 408, 409, 429 and 500 and above, unless an `x-should-retry` header says otherwise. It waits as long as a `retry-after` header says; otherwise it uses exponential backoff from 0.5 to 8 seconds.

**9.** `anthropic.EnforcedSpendLimitReachedError`, caught before the broader `anthropic.RateLimitError`. That 429 comes from the monthly spend cap, has no `retry-after` header and keeps failing, so a retry always fails again. The run should stop and say that the cap was reached.

**10.** Do not keep it yet. The cost rise is above any sensible limit (the exercise used 20%), and a task regressed, which an average hides. By the exercise rules the verdict is REVERT (cost first). Before deciding: read the transcripts of the regressed task, check the per-task results, repeat the run to see how large the noise is, and find where the extra cost comes from (longer description, more turns, more retries).

**Answers to the added questions (2026-11, deepening)**

**11.** No. Stop reasons arrive in successful responses (HTTP 200); only 4xx and 5xx become exceptions. You must check `stop_reason` yourself. Discard any partial output (a refusal can arrive before any output or mid-stream), read `stop_details` (`category`, `explanation`; the explanation text is not stable, so display it, do not parse it), and retry on another model, either by the server-side `fallbacks` option (beta, not on the Batches API, not for Haiku 5.5) or by your own retry. It is not always free: a mid-stream refusal, or one in a billed category (`bio`, `frontier_llm`, `reasoning_extraction`), is billed in addition to the fallback request, and any refusal counts against your rate limits. `reasoning_extraction` has no recommended fallback: change the prompt.

**12.** The API had already sent a 200 when the stream started, so it sends the error as an error event, and the SDK does not retry it. In Python it arrives as `anthropic.APIStatusError`, but its HTTP status is the stream's 200 or missing, so a branch on one status class such as `RateLimitError` does not match. Check `e.type` (for example `"overloaded_error"`), and retry in your own code. The second failure: the connection drops mid-stream with no error event; in Python that is `httpx2.TransportError`, which is not an `APIError`. Tool use and thinking blocks cannot be partially recovered, so restart a request that died inside a tool call.

**13.** The first attempt saved the row but the reply was lost, so the caller saw a timeout and retried, and the retry wrote again. An idempotency key is a client-made unique value (Stripe suggests a V4 UUID) sent with the request; the service stores the first result against it and returns the same result on a retry. The caller makes it once per tool call, before the retry loop, and reuses it on every retry. The tool stores the key and its first result. (This is Stripe's mechanism, shown as a pattern.) Not verified: no opened Anthropic page documents an idempotency-key header for the Messages API, so do not assume Claude calls are deduplicated.

**14.** Closed: requests go through and failures are counted; over a threshold in a period it opens. Open: calls fail at once with an exception, without touching the dependency. Half-open: a limited number of trial calls pass; success closes it and resets the count, failure re-opens it and restarts the timer. While open, do not retry: go to the fallback (a cheaper or different model, a cached or default answer with the user told, or a message and a human handoff). A retry budget (token bucket) limits how many retries are allowed overall so a sick dependency does not get a retry storm; a breaker stops calls to a dependency that keeps failing. They can be combined, and retries should stop when the breaker says the fault is not transient.

**15.** The same 10 tasks were run before and after, so the data is paired: subtract per task, then look at the differences. A mean gain of 0.8 passes (of 3) per task with an interval that excludes 0 says the gain looks real, but the interval is wide: about 8 to 46 points once divided by 3. The second interval includes 0, so a gain of that size is inside the noise and you cannot claim it. The article gives reporting the SEM, the 95% interval as mean plus or minus 1.96 x SEM, and the paired-differences idea. Using `stdev / sqrt(n)` on per-task differences of 10 tasks, and the advice for 10 x 3 data, are the lesson's own application; with 10 tasks the normal approximation is rough, so repeat the run.

**16.** Any two of: write a clear, structured rubric and grade each dimension with its own judge; allow an `Unknown` answer; grade 20 to 30 outputs by hand, run the judge on the same outputs and report the agreement rate; use a different model from the one under test; add the judge's cost to the cost table. Prefilled assistant turns on the last turn are not supported from Claude 4.6 and Claude Mythos Preview: the request returns a 400 error. For format control use structured outputs; to continue a cut-off reply, put the continuation in a user message ("Your previous response was interrupted and ended with ... Continue from where you left off."); and if it is error handling with no UX penalty, retry the request.
