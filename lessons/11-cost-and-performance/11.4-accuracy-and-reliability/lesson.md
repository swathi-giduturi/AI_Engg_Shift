# 11.4 Improving accuracy and reliability from evaluation results

**Outcome:** you can take a failing evaluation result, find the cause, change one thing, and show the measured improvement without a cost surprise.

**Maturity:** the core method is **Established**: read transcripts, change one thing, re-run the evaluation, compare. Tool-description work, SDK retries and `is_error` results are documented, stable API features. **Model fallback on refusal** is documented, but the server-side `fallbacks` option is labelled beta, so treat it as **Emerging**. A hand-written retry on another model is plain client code. Fallbacks for other failures (overload, wrong answers) have no Anthropic page; section 3.7b uses the circuit-breaker pattern from Microsoft's architecture guide and the retry guidance from AWS, both long-standing patterns (**Established**), and marks the agent-specific parts as team advice (**Emerging**). The Agent SDK `fallback_model` option and LLM-as-judge graders are **Emerging**. **Prompt fixes** are now covered in section 3.5b from Anthropic's prompting best-practices page (**Established**, but the page itself says model-specific techniques must be re-checked against your own evals). Model names, prices and the API version change often, so re-check them before you run. (Maturity as stated in this topic's `resources.md`; sources: [evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools), [errors](https://platform.claude.com/docs/en/api/errors), [refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**Cost note:** this topic calls a model. Every evaluation run calls the model, and repeated trials multiply the cost: trials x tasks x turns. A before-and-after comparison is at least two full runs. Check the numbers on the pricing page before a run. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Fallback starter:** this topic reuses your evaluation set from 9.4 (or the Lab 9 kit) and your agent. If neither is in a usable state, the lab gives a small starter: about 10 tasks for a two-tool agent with one planted bad tool description. (The lesson author's plan, not from the docs.)

---

## 1. Why this matters

**In the job description**

- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." Topics 9.3 and 11.1 gave you the numbers. This lesson is the "iterate based on results" part: turning a bad number into one tested change.
- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." Continuous improvement is this same cycle, repeated: find a failure, find its cause, fix it, prove the fix.

**In real systems**

An evaluation result such as "18 of 30 trials passed" is a symptom. It does not say what to change. Teams that guess often change the prompt, the tools and the model all at once. Then the score moves and nobody can say why. (Team advice.)

There is a second trap. A fix that raises accuracy can also raise the bill. Tool descriptions count as input tokens on every request, so a longer description costs more every time. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) Retries multiply cost and latency. (Team advice; our arithmetic: attempts x timeout.) So an improvement is only finished when accuracy, cost and latency sit in the same table.

Lab 11 asks you for three measured changes to one agent. The method in this lesson is how you make each one.

---

## 2. Prerequisites

You need two earlier topics.

- **9.4 Trajectory analysis.** You must be able to record and read a **transcript** (also called a trajectory: the complete record of one trial), label failures, and count them by **failure category**. You must know the words **task** (one test with inputs and pass criteria), **trial** (one attempt at a task) and **grader** (code or a model that scores a trial). You must know pass@k and pass^k; section 3.3 recaps them. Through 9.4 you also have a harness (9.3) that runs an agent many times, and the hand-written agent loop (2.2) with `tools`, `tool_use`, `tool_result` and `is_error`.
- **11.1 Measuring cost and latency per task.** You must be able to produce a cost and latency report per task, read `usage` on a response, and turn tokens into dollars with the price table. Through 11.1 you also have prompt caching and token counting (2.6).

One thing the prerequisites do not teach: API retries. Topic 2.4 covers them, but it is not a listed prerequisite here. So section 3.6 explains retries from zero.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Accuracy and reliability are two different problems

- **Accuracy** asks: when a trial finishes, is the answer right?
- **Reliability** asks: does the agent behave the same way every time, and does the trial finish at all?

They have different causes and different fixes. A wrong tool call is an accuracy problem. A trial that dies because the API was overloaded is a reliability problem. This lesson gives you three kinds of fix and tells you which problem each one can move.

| Fix | What it changes | What it can improve |
|---|---|---|
| Tool description or prompt | What the model is told | Accuracy, and consistency between trials |
| Retry | Whether a failed call is tried again | Reliability only |
| Fallback | What happens when the main path fails | Reliability, and how a failure looks to the user |

The right-hand column is team advice. One line of it matters most: **a retry cannot fix a wrong answer. It only fixes a failed call.** (Team advice.)

### 3.2 Diagnose before you change anything

The first step is always to read. Anthropic's words: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

When you read a failed trial, ask one question first: **is this failure fair?** A fair failure is one where it is clear what the agent got wrong and why. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A low score does not always mean a weak agent. It can come from three other places. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- A **grading bug**: the grader marks a correct answer as wrong.
- An **agent harness constraint**: the code around the agent stops it from succeeding. For example, a turn limit that is too low.
- **Ambiguity**: the task text can be read in two ways.

A strong warning sign is a task that fails every time. A 0% pass rate across many trials is "most often a signal of a broken task, not an incapable agent." Fix the task or the grader first. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Two checks help here.

- A **reference solution** is a known-good answer that passes all the graders. If you can write one, the task is solvable and the graders are set up correctly. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Grade the outcome, not the path. Checks that demand one exact sequence of steps are described as "overly brittle". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### 3.3 Why you need many trials, and which number to report

Model output varies between runs, so you run several trials per task. Two measures summarise them. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- **pass@k** is the probability of at least one correct solution in k attempts. It rises as k rises. Use it where one success is enough.
- **pass^k** is the probability that all k trials succeed. It falls as k rises. Use it where consistency is essential.

The article's example: an agent that succeeds 75% of the time per trial passes all 3 of 3 trials only about 42% of the time (0.75 x 0.75 x 0.75). ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) So "75% accurate" and "reliable" are far apart. pass^k is your reliability number.

One caution. If several trials fail because of the same shared environment limit, they are not independent, and the results become unreliable. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) For example, ten trials that all fail in the same minute because of one rate limit tell you about the rate limit, not about the agent. (The example is ours.)

### 3.4 One change per experiment

An **experiment** here means: one hypothesis, one change, one before-and-after measurement.

A **hypothesis** is a sentence you can prove wrong. For example: "Trials fail because the description of `get_stock_price` does not say the input must be a ticker symbol. If I add that, invalid-input errors will drop."

The rules below are team advice, not from the docs.

- **Change one thing.** If the prompt, a description and the model all change together, you cannot say which one helped.
- **Freeze the evaluation set and the grader** before the experiment. Use the same tasks and the same number of trials before and after.
- **Distrust small differences.** With few trials, a difference of a few points can be noise. Show the per-task results and repeat the run before you claim an improvement.
- **Keep a log.** One row per change: hypothesis, change, pass rate before and after, cost per task before and after, latency.

### 3.5 Fix 1: tool descriptions and tool design

The model never sees your tool's code. It sees only the tool definition. So when a transcript shows the model misusing a tool, the definition is the first suspect.

**What the transcript tells you.** Patterns of tool errors point to fixes. "Lots of tool errors for invalid parameters might suggest tools could use clearer descriptions or better examples." Redundant calls can point to pagination or token-limit settings. ([writing tools](https://www.anthropic.com/engineering/writing-tools-for-agents); the author checked the quoted sentence against the article, through a summarising fetch rather than the raw text.)

**Small wording changes can give large gains.** The article says: "Even small refinements to tool descriptions can yield dramatic improvements." Its example: Claude was needlessly appending `2025` to the `query` parameter of a web search tool, and the fix was a better tool description. The same article advises unambiguous parameter names, such as `user_id` rather than `user`. ([writing tools](https://www.anthropic.com/engineering/writing-tools-for-agents); same caveat.)

**What a good description contains.** The API docs say: "Provide extremely detailed descriptions. This is by far the most important factor in tool performance." A description should say four things. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

1. What the tool does.
2. When to use it, and when not to.
3. What each parameter means.
4. Caveats or limits.

Aim for at least 3 to 4 sentences per tool. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**Other tools in the same toolbox.**

- **`input_examples`** is an optional part of a tool definition: a list of example inputs. Each example must be valid against the tool's `input_schema`. Use it for complex or format-sensitive inputs, but write the description first. Each example adds about 100 input tokens for flat values, or about 200 for nested objects. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))
- **`strict: true`** on a tool definition guarantees that the model's inputs match the `input_schema`. Without it, a model might send `"2"` instead of `2`, or leave out a required field. The docs' example also puts `"additionalProperties": false` in the schema. ([strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)) Strict mode fixes the *shape* of an input. It cannot make a well-shaped but wrong value right. (That last sentence is our reasoning from the guarantee as stated.)
- **Actionable error messages.** When a tool fails, do not return `"failed"`. Say what went wrong and what to try next. The docs' example: `"Rate limit exceeded. Retry after 60 seconds."` ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- **Tool design.** Consolidate related operations into fewer tools with an `action` parameter. **Namespace** tool names by service, meaning give them a prefix such as `github_list_prs` or `slack_send_message`. Return only high-signal fields. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**About prompt fixes.** The topic title also names prompt fixes. Section 3.5b below gives the sourced menu. Whatever you pick, apply the same method: one prompt change per experiment, measured before and after. (Team advice.)

One sourced prompt fix: a tool parameter that asks for the model's thinking or step-by-step reasoning might lead to a `reasoning_extraction` refusal. Ask for a short explanation or supporting evidence instead. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

### 3.5b Prompt fixes in depth (added 2026-11, deepening)

A **prompt fix** is a change to the instructions text (system prompt or user message), not to the tool definitions. All the points below come from Anthropic's prompting best-practices page. ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)) Each one is a menu item. Pick the one that matches the failure in the transcript, and change only that.

| Transcript shows | Prompt fix to try | What the page says |
|---|---|---|
| The model misreads or half-follows the task | Be clear and direct. State output format and constraints. Use numbered steps when order or completeness matters. | Key test: show the prompt to a colleague with minimal context. "If they'd be confused, Claude will be too." |
| The model breaks a rule it was given | Give the reason behind the rule. | "NEVER use ellipses" works less well than "Your response will be read aloud by a text-to-speech engine, so never use ellipses since the text-to-speech engine will not know how to pronounce them." "Claude can generalize from the explanation." |
| Output varies in shape between trials | Add examples. Make them relevant, diverse (cover edge cases) and structured (wrap each in `<example>`, several inside `<examples>`). | "Include 3–5 examples for best results." |
| Instruction, context and data blur together | Use XML tags such as `<instructions>`, `<context>`, `<input>`. Keep tag names consistent and descriptive. Nest tags for hierarchy. | Tags separate instruction, context, examples and variable input. |
| Wrong output format (for example unwanted markdown) | Say what to do, not what not to do. Match the prompt's own style to the style you want. | Instead of "Do not use markdown", try "Your response should be composed of smoothly flowing prose paragraphs". |
| The model suggests a change but does not make it (or the reverse) | Reword the request as an action. | "Can you suggest some changes to improve this function?" makes Claude only suggest. "Change this function to improve its performance." makes it act. A `<default_to_action>` block in the system prompt makes it implement by default. A `<do_not_act_before_instructions>` block does the opposite. |
| A tool is now called too often | Soften aggressive wording. | Opus 4.5 and Opus 4.6 are "more responsive to the system prompt than previous models", so a prompt written to fix under-triggering can over-trigger. "The fix is to soften any aggressive language": replace "CRITICAL: You MUST use this tool when..." with "Use this tool when...". |
| A very long document is ignored | Put long documents (20k+ tokens) at the top and the question at the end. Ask Claude to quote the relevant parts first. | Query at the end "can improve response quality by up to 30 percent in tests". |

**Mini example (our own wording, built from the page's text-to-speech pair).** Say the failing trials show the model writing "..." and your voice layer reads it badly. Before: `Never use ellipses.` After: `Your answer is read aloud by a text-to-speech engine, so never use ellipses; the engine cannot pronounce them.` Same rule, plus the reason. That is one change. Re-run the frozen set and count how many trials still contain "...". (The check is ours.)

**Prefilled responses are gone on newer models.** An old trick was to start the assistant's reply for the model, for example with `{` to force JSON. From Claude 4.6 and Claude Mythos Preview, prefilled responses on the last assistant turn are not supported, and such a request returns a 400 error. The page's migration advice: for format control use structured outputs; for continuing a cut-off reply, move the continuation to the user message ("Your previous response was interrupted and ended with `[previous_response]`. Continue from where you left off."); and "If this is part of error-handling or incomplete-response-handling and there is no UX penalty, retry the request." ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))

**Model-specific advice goes stale.** The page says: "Where a technique names a specific model, treat it as measured on that model and re-check it against your own evals before applying it to another." Each current model has its own prompting page (for example Prompting Claude Sonnet 5.5) that lists what differs. ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)) That is the same method as the rest of this lesson: your frozen evaluation set is the judge.

**Cost of a prompt fix (our reasoning).** Examples and longer instructions are input tokens on every request, so measure input tokens before and after, as in section 5. The order to try fixes (clarity and reason, then examples, then format) is our suggestion, not the page's.

What was not read: the page was read to about the first third, so its sections on thinking, agentic systems and hallucination reduction are not covered here.

### 3.6 Fix 2: retries

A **retry** means sending the same request again after it failed. It helps only with a **transient** failure: one that is temporary and may succeed on a second attempt, such as a network drop or a busy server.

**What the SDK already does.** The Python SDK retries a failed request up to two times, so three attempts in all. You set this with `max_retries` on the client. `0` turns retries off. ([errors](https://platform.claude.com/docs/en/api/errors))

**Which failures it retries.** If the response has an `x-should-retry` header, the SDK follows it. Otherwise it retries connection errors, timeouts, and the HTTP statuses 408, 409, 429, and 500 and above. ([errors](https://platform.claude.com/docs/en/api/errors))

**How long it waits.** If the response has a `retry-after` header, the SDK waits that long. Otherwise it uses **exponential backoff**: each wait is longer than the one before, from 0.5 seconds up to 8 seconds. ([errors](https://platform.claude.com/docs/en/api/errors))

**The error types you will meet.** ([errors](https://platform.claude.com/docs/en/api/errors))

| Status | Type | Meaning | Retry? (team advice) |
|---|---|---|---|
| 400 | `invalid_request_error` | Bad request. Also a spend limit you set. | No. Fix the request. |
| 401 | `authentication_error` | Bad or missing key. | No. |
| 402 | `billing_error` | Billing problem. | The page gives a fix only: check payment details in the Claude Console. It is not in the SDK's retry list, so the SDK does not retry it (our reading of the list). |
| 403 | `permission_error` | Not allowed. | No. |
| 404 | `not_found_error` | Not found. | The page says "Check the endpoint path and any resource IDs". Not in the SDK's retry list. |
| 409 | `conflict_error` | Conflict. | The SDK retries it. The page says "Resolve the conflict, then retry the request." |
| 413 | `request_too_large` | Request too large. | Fix only: shrink the request. Limits: Messages API 128 MB, Token Counting API 128 MB, Batch API 256 MB, Files API 500 MB. Not in the SDK's retry list. |
| 429 | `rate_limit_error` | Rate limited. | Yes, when it has `retry-after`. |
| 500 | `api_error` | Server error. | Yes. |
| 504 | `timeout_error` | Timed out. | Yes. |
| 529 | `overloaded_error` | API temporarily overloaded. | Yes. |

**The 429 that retrying will never fix.** A 429 caused by your tier's monthly spend cap has no `retry-after` header and keeps failing. Its code is `enforced_spend_limit_reached`. In Python it is `anthropic.EnforcedSpendLimitReachedError`, and you must catch it *before* the broader `anthropic.RateLimitError`. ([errors](https://platform.claude.com/docs/en/api/errors), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**What reaches your code.** An error reaches your code only after the SDK's own retries have failed. There are two Python exception families. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

- `anthropic.APIConnectionError`: no response came back at all (handle-errors comment: "An error with no response, such as a network failure or a timeout"). It is raised when the request times out too, and `APITimeoutError` is the subclass for that case. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `anthropic.APIStatusError`: a response came back with an error status. It has `status_code`, `type` and `request_id`.

**Timeouts.** A **timeout** is the longest your code will wait for one request. The default is 10 minutes. You set it with `timeout=`. On a timeout the SDK raises `APITimeoutError`, and timed-out requests are retried twice by default. `timeout` accepts a float or an `httpx2.Timeout` object. The SDK page shows it set on the client, `Anthropic(timeout=20.0)`, and for one request, `client.with_options(timeout=5.0)`. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

Because every retry can wait a full timeout, a long timeout combined with retries makes the worst case slow and costly. Lower `timeout` and `max_retries` together, on purpose. (Team advice; our arithmetic: attempts x timeout.)

**A second kind of retry: the tool-level retry.** This one happens inside the agent loop, not inside the SDK. When your tool returns a `tool_result` with `is_error` set to `true`, the model "might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) Each such retry is a full extra model call.

### 3.6b Retry rules in more depth (added 2026-11, deepening)

**More notes on the error table.** ([errors](https://platform.claude.com/docs/en/api/errors))

- A 500 `api_error`: "Retry only if the response's `x-should-retry` header isn't `false`."
- A 504 `timeout_error` can also arrive with another status, "such as a 500 when a request reaches the server's time limit before the response starts". For long requests, use streaming.
- A 529 `overloaded_error` means "The API is temporarily overloaded" and "can occur when the API experiences high traffic across all users".
- On the first-party API, Cloudflare returns the 413 before the request reaches the API servers. So a 413 never reaches the model.

**Python exception classes by status.** Narrower classes first; a class also catches its subclasses. ([errors](https://platform.claude.com/docs/en/api/errors))

| Catch | Meaning |
|---|---|
| `BadRequestError` | 400 |
| `AuthenticationError` | 401 |
| `PermissionDeniedError` | 403 |
| `NotFoundError` | 404 |
| `ConflictError` | 409 |
| `ContentTooLargeError` | 413 |
| `UnprocessableEntityError` | 422 |
| `RateLimitError` | 429 (also catches `EnforcedSpendLimitReachedError`) |
| `GatewayTimeoutError` | 504 |
| `OverloadedError` | 529 |
| `InternalServerError` | every 5xx |
| `APIStatusError` | any error response |
| `APITimeoutError` | client timeout |
| `APIConnectionError` | connection failure before a response |

The table goes by status and code, not by `error.type`. The page's example: "A 503 with `overloaded_error` counts as a 5xx, not as a 529." For a status with no row, such as 402, "catch `APIStatusError` and compare its `status_code`." ([errors](https://platform.claude.com/docs/en/api/errors))

**The error body.** It has a top-level `type: "error"`, an `error` object with `type` and `message`, and a `request_id`. Some errors add `error.details.error_code`. "The set of codes can grow. If an error has no code or has a code that you don't recognize, handle it by its `type` or HTTP status." Two codes were seen on opened pages: `enforced_spend_limit_reached` and `ramp_limit_exceeded`. The full code list was not read. ([errors](https://platform.claude.com/docs/en/api/errors), [rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Rate limits: why a 429 can happen at a low average rate.** ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

- Limits are measured in RPM (requests per minute), ITPM (input tokens per minute) and OTPM (output tokens per minute), per model class.
- They use a **token bucket**: capacity is "continuously replenished ... rather than being reset at fixed intervals". So short bursts can trip a limit. The page's example: "a rate of 60 requests per minute (RPM) might be enforced as 1 request per second."
- Cached reads (`cache_read_input_tokens`) do not count toward ITPM. `input_tokens` and `cache_creation_input_tokens` do. `max_tokens` is not part of OTPM.
- "When the response has a `retry-after` header, wait that many seconds before retrying." Not every 429 carries it. The spend-cap 429 never does.
- Headers you can read: `retry-after`, `anthropic-ratelimit-requests-limit|remaining|reset`, `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`. Reset times are RFC 3339 timestamps.

**Ramp limits.** A sharp rise in usage can give a 429 even while you are under ITPM and OTPM. The `error.details.error_code` is `ramp_limit_exceeded`. The page's advice: wait at least `retry-after`; "Hold your traffic at a level where requests succeed, then increase it by at most one step per minute"; "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once." The Message Batches API "isn't subject to ramp limits". For an evaluation run, this means: do not fire all trials at once. Ramp up. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Spend caps are a cost-surprise guard.** Tier monthly caps: Start $500, Build $1,000, Scale $200,000 USD. At the cap, usage pauses until 00:00 UTC on the first day of the next month, and requests get a 429 with no `retry-after`. "Retrying, including the SDK's automatic retries, fails until access resumes." A limit you set yourself returns HTTP 400 `invalid_request_error` whose message starts "You have reached your specified API usage limits". Set your own monthly limit below your tier cap before a repeated-trial run. The Console pages for this were not opened. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Retries amplify overload.** AWS: "When failures are caused by overload, retries that increase load can make matters significantly worse." Retries nested across layers multiply: the article's example is three retries at each of five layers, about 243 times the load on a failing database (paraphrased from the fetch). So retry at one layer only. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**Backoff and jitter.** Exponential backoff raises the wait after each attempt and is capped at a maximum. "Jitter adds some amount of randomness to the backoff to spread the retries around in time." The AWS page gives no jitter formula; it points to another post that was not opened. The SDK already backs off for you (0.5 to 8 seconds). A hand-written version, with jitter and a total time budget, is in section 5 (team advice, our code). ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**A retry budget (token bucket for retries).** "We have found that we can mitigate this risk by limiting retries locally using a token bucket." The bucket "allows all calls to retry as long as there are tokens, and then retry at a fixed rate when the tokens are exhausted." In plain words: each retry spends a token. Tokens refill slowly. When the bucket is empty, you stop retrying, so a sick dependency does not get a retry storm. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

#### The retry budget as code, and client-side throttling (added 2026-11, deepening)

**Two different token buckets. Do not mix them up.** The rate-limits page describes a token bucket that runs on the *server*: it decides whether your request is allowed. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)) The AWS bucket runs in *your* code: it decides whether you may send a retry. Same shape, different owner. The AWS page gives the idea but no code and no numbers. The class in Sample 6i, its parameters and its numbers are our own team advice.

**How the retry budget works (our design from the AWS idea).**

- **`capacity`**: the most tokens the bucket can hold. This is the largest burst of retries you allow. It starts full.
- **`refill_per_s`**: tokens added per second, up to `capacity`. This is the steady retry rate once the bucket is empty. It matches the AWS wording "retry at a fixed rate when the tokens are exhausted".
- **`try_spend()`**: add the tokens earned since the last call, then take one token if there is one. It returns `True` (you may retry) or `False` (do not retry; raise the error and let the fallback ladder take over).
- Only a *retry* spends a token. The first attempt of every request is free.

**Why it works.** When a dependency is healthy, retries are rare and the bucket stays full. When it is sick, every request wants to retry. The bucket drains in a few seconds and your retry traffic falls to `refill_per_s`. Without it, retries multiply your load exactly when the dependency can least take it. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**Failure modes of a retry budget (team advice).**

1. **One bucket shared across models.** A sick model drains the bucket. The healthy model then gets no retries either. Keep one bucket per dependency, the same rule as for circuit breakers. Sample 6c does this.
2. **A refill rate above your rate limit.** If `refill_per_s` x 60 is near or above your RPM, the retries alone can trip the limit, and you cause the 429s you meant to avoid. Retries and normal traffic share the same RPM, ITPM and OTPM. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)) Set the refill rate well below your limit minus normal traffic.
3. **A bucket that is too big.** A large `capacity` allows a large burst of retries before the bucket does anything.
4. **An empty bucket that hides the error.** When `try_spend()` is `False` you must raise or fall back, and count it. Swallowing the error turns a reliability problem into a silent wrong result.
5. **Stacked retry layers.** Each retry the budget allows is a fresh SDK call, and the SDK may itself make up to three attempts. So worst-case attempts per request multiply. For one layer only, set `max_retries=0` on the client and let your own loop (6a) do the waiting. (Our arithmetic from the SDK default in the errors page.)

**Client-side throttling of evaluation traffic.** The rate-limits page gives the rules: a sharp rise in usage can give a 429 with `error_code` `ramp_limit_exceeded` even when you are under ITPM and OTPM. It says to "Hold your traffic at a level where requests succeed, then increase it by at most one step per minute" and to "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once." The Message Batches API "isn't subject to ramp limits". ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)) The page defines the mechanism: "A ramp limit caps how fast your organization's token usage on a model can grow." Your ramp limit is your organization's highest per-minute usage of the model in the recent past, plus a step. It stops rising at your rate limit, and it never drops below a starting amount. Input tokens and output tokens are counted separately. Tokens read from the cache do not count. "A burst of requests within a few seconds can also count as a sharp increase." "The step and the starting amount vary by model and can change. The error message usually states your current ramp limit, the step, and your rate limit." The page gives no numeric step, so read the step and the current ramp limit from the `ramp_limit_exceeded` error message. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)) The "step" in Sample 6i is our own choice.

Ramp limits are measured in tokens per minute. The tool in Sample 6i counts trials in flight, so it is only a concurrency stand-in for token-usage growth (our reading). Failure mode: trials with very different token sizes can break the ramp even when the in-flight count rises slowly, because a few large trials add many tokens at once.

The mechanism in Sample 6i is a counter of trials in flight (a semaphore in effect) whose ceiling rises by `step` once per minute, up to `maximum`. A trial may start only if the counter is below the ceiling. Its parameters:

- `start`: how many trials may run at once in the first minute.
- `step`: how much the ceiling rises each minute.
- `maximum`: the ceiling it stops rising at. Set it from your RPM, not from hope.
- `hold()`: on a `ramp_limit_exceeded` 429, wait at least `retry-after`, then drop the ceiling by one step and hold it for a minute. (The drop is our reading of "hold your traffic at a level where requests succeed".)

Failure modes: a `start` equal to `maximum` is no ramp at all; a ceiling that ignores `retry-after` keeps hitting the limit; and counting in-flight trials limits concurrency, not requests per minute, so very short trials can still exceed your RPM. If that happens, add a pacing bucket in front.

**Choosing a timeout from data.** The AWS article's method: choose "an acceptable rate of false timeouts (such as 0.1%)" and use the matching latency percentile (p99.9). That ties to the p95 and median from your 11.1 report. Do not pick 60 seconds from a hunch. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**Total time and cost caps in the Agent SDK.** `max_turns` (`int | None`) caps agentic turns. `max_budget_usd` (`float | None`, default `None`) says: "Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom." A result with `subtype` `"error_max_turns"` or `"error_max_budget_usd"` has `is_error` true. ([Agent SDK Python](https://code.claude.com/docs/en/agent-sdk/python)) These are hard stops in the spirit of section 6's "hard cap" advice. In a hand-written loop the cap is your own counter.

#### Idempotency: when a retry is not safe

A call is **idempotent** if doing it twice has the same effect as doing it once. A read is typically idempotent. A "create order" or "send email" call may not be. AWS: "In general, our view is that APIs with side effects aren't safe to retry unless they provide idempotency." ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

Where do retries come from in an agent? Two places. The SDK retries a failed request. And after a tool returns `is_error`, the model "might then call the tool again with a new `tool_use` block". ([errors](https://platform.claude.com/docs/en/api/errors), [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) A write tool that timed out may already have succeeded. A blind retry then writes twice.

The standard fix is an **idempotency key**. Stripe's API is the well-known example (it is not Anthropic's):

- You send an `Idempotency-Key` header. For API v1 "all `POST` requests accept idempotency keys". GET and DELETE are "idempotent by definition", so you do not send keys there.
- Stripe saves the status code and body of the first request with that key, "including `500` errors", and returns the same result on a retry.
- The client makes the key: "we suggest using V4 UUIDs, or another random string with enough entropy". Keys are up to 255 characters. Keep sensitive data out of them.
- Keys can be pruned once at least 24 hours old; a reused key then makes a new request. Incoming parameters are compared to the original, and an error is returned if they differ. Results are saved only after execution begins, so a request that failed validation, or conflicted with a concurrent one, can be retried.

([Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests))

**What this means for your tools (team advice).** Give every write tool a key that your loop makes once per tool call and reuses on retry. Have the tool store the first result against the key. A read-only tool needs none. Never let the loop retry a write tool after a timeout without a key.

**What could not be verified.** No opened Anthropic page documents an idempotency-key header for the Messages API. Do not assume Claude calls are deduplicated by a key. (A model call is not a side-effect tool, but a duplicated call still costs money.)

#### Retrying on invalid model output

**When the schema is enforced.** A **schema** is a description of the shape your data must have (which fields, which types). **Constrained decoding** means the model can only produce tokens that fit the schema. (The strict-tool-use page calls this grammar-constrained sampling; [strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use).) Structured outputs use constrained decoding (`output_config.format` with `type: "json_schema"`, or `strict: true` on tools). The page lists: "Always valid: No JSON parsing errors", "Type safe", "Reliable: No retries needed for schema violations". ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**But the same page lists "Invalid outputs" cases.** ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

- Refusal (`stop_reason: "refusal"`): HTTP 200, billed. "The output might not match your schema because the refusal message takes precedence over schema constraints."
- Token limit (`stop_reason: "max_tokens"`): "The output might be incomplete and not match your schema". Retry with a higher `max_tokens`.
- Enum casing: capitalization of `enum` and `const` strings is not guaranteed. "Compare enum values case-insensitively".

**Limits of strict schemas.** Unsupported features give "a 400 error with details": recursive schemas, `oneOf`, `not`, external `$ref`, numerical constraints such as `minimum`, string length constraints, and `additionalProperties` other than `false`. Regex support is partial. Limits: 20 strict tools per request, 24 optional parameters, 16 parameters with union types. Past internal limits you get "Schema is too complex for compilation"; compilation times out at 180 seconds. The first request with a new schema has extra latency; compiled grammars are cached "for 24 hours from last use". `output_format` is deprecated in favour of `output_config.format`. ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**The SDK helper.** **Pydantic** is a Python library that checks data against a class definition. (Our plain gloss; the structured-outputs page imports it and links https://docs.pydantic.dev/.) `client.messages.parse(..., output_format=PydanticModel)` validates the response and returns `parsed_output` (see section 5, Sample 6). It is incompatible with citations (400) and with message prefilling, and works with batch processing at a 50 percent discount. ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**Without enforcement.** The prompting page says newer models "can reliably match complex schemas when told to, especially if implemented with retries". It does not describe a validate-then-re-ask loop, its message format or a retry count. ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)) The design below is team advice:

1. Parse and validate the output (for example with Pydantic).
2. On failure, send one more turn that contains the validation error text.
3. Allow one or two re-asks. Then fall back.
4. Count every re-ask as a retry in the cost table. Each one is a paid call.
5. Where enforcement is available, prefer it, and keep re-asks for the cases listed above.

#### Stop reasons are successes, not errors

"Stop reasons appear in successful responses (HTTP 200). Failed requests return 4xx or 5xx status codes." So your `except` blocks never see them. Seven values. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

| `stop_reason` | What to do |
|---|---|
| `end_turn` | Finished. |
| `max_tokens` | Hit your limit. Raise it or continue. |
| `stop_sequence` | A stop sequence matched. |
| `tool_use` | Run the tool. |
| `pause_turn` | The server-tool loop hit its iteration limit (default 10 per request). Send the content back. (A **server tool** is a tool Anthropic runs on its side, such as web search; the loop is the repeated search-and-answer cycle it runs inside one request. Our plain gloss of the term, not the page's wording.) |
| `refusal` | Read `stop_details`. Retry on a fallback model. |
| `model_context_window_exceeded` | "Treat the response as truncated." |

A response cut off by `max_tokens` can end in an incomplete `tool_use` block. The docs say to retry with a higher `max_tokens` "to get the full tool use" (section 5, Sample 5). ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**Empty responses.** "Sometimes Claude returns an empty response (exactly 2–3 tokens with no content) with `stop_reason: "end_turn"`." Guidance: "Never add text blocks immediately after tool results" and "Don't retry empty responses without modification". So a plain retry of the same request is the wrong fix. Change the request. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

#### Streaming error handling

**Streaming** means the reply arrives in pieces while it is generated (3.7 defines it again). It fails in three ways.

1. **The request fails before the stream starts.** These are the normal errors above.
2. **An error event arrives mid-stream.** The API "has already returned a 200, so it sends an error as an error event. The SDK doesn't retry the request." In Python the event arrives as `anthropic.APIStatusError`, but its HTTP status "is the stream's 200 or is missing". So a branch on one status, or on one code's class such as `RateLimitError`, does not catch it. Check `e.type`, as in Sample 4. An error event can also carry an `error_code`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
3. **The connection drops mid-stream, and no error event arrives.** In Python a dropped or stalled stream is `httpx2.TransportError`, which is not an `APIError`. (In PHP, the stream just ends: "Check that a `message_stop` event arrived".) ([errors](https://platform.claude.com/docs/en/api/errors), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**Resume or restart.** ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

- Claude 4.5 and earlier: capture the partial response, send a new request with it as the start of an assistant message, and resume.
- Claude 4.6 and later: put the partial text in a user message: "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off."
- "Tool use and thinking blocks cannot be partially recovered. You can resume streaming from the most recent text block." Tool input arrives as `input_json_delta` events with a `partial_json` field; a half-received tool call is not usable. So if the stream died inside a tool call, restart the request.
- A stream that ends in a `refusal` must be discarded, not resumed.
- Rely on the SDK's message accumulation rather than stitching text yourself.

The streaming page's "Error events" section was not read.

### 3.7 Fix 3: fallbacks

A **fallback** is a second path the system takes when the main path fails. Examples: a cheaper or different model, a cached answer, or an honest "I could not do this" plus a handoff to a person. The general idea and the advice to measure it are team advice. One kind of fallback has an official page, covered next.

Three plain terms first. **Streaming** means the reply arrives in pieces while it is generated, so a refusal can come after some text has already been sent. A **safety classifier** is an automatic check that can decline a request. The **Message Batches API** is the API that runs many requests together, later.

**Refusals and model fallback (sourced).** Some models, including Sonnet 5.5, Opus 5.5 and Haiku 5.5, "include safety classifiers that can decline a request. When that happens, you receive a normal response, not an error, with `stop_reason: "refusal"`." You can usually still get an answer by sending the same request to another Claude model. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

- A refusal is an HTTP 200 response with empty `content` and a `stop_details` object holding `category`, `explanation` and `recommended_model`. So your `except` blocks will never see it. You must check `stop_reason` yourself. (The last sentence is our reasoning from "a normal response, not an error".) ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- A refusal can arrive before any output or mid-stream (while the reply is streaming). Treat partial output as incomplete and discard it. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- There are three ways to retry on another model: server-side fallback (`fallbacks` set to `"default"` with a beta header; beta on the Claude API), client-side fallback with SDK middleware, or a manual retry. Haiku 5.5 has no server-side fallback, and `fallbacks` is not supported on the Message Batches API. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- **Cost:** a refusal that arrives mid-stream, or in a billed category, is billed in addition to the fallback request. A refusal also counts against your rate limits. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- To tell whether a fallback served a response, the page's Python example checks `usage.iterations` for an entry with `type == "fallback_message"` and a `stop_reason` that is not `"refusal"`. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

This lesson did not read the page's sections on client-side middleware or manual retry, so it makes no claim about how to code them. For what a refusal's `category` means and whether it is billed, see the table below. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

| `stop_details.category` | Meaning | Billed if it arrives before output? |
|---|---|---|
| `"cyber"` | Could enable cyber harm | No |
| `"bio"` | Biological harm | Yes |
| `"frontier_llm"` | Helping develop competing AI models | Yes |
| `"reasoning_extraction"` | Asks the model to reproduce its internal reasoning in the response text | Yes. No recommended fallback, so change the prompt. |
| `"general_harms"` | Other usage-policy areas | No |

`explanation` is human-readable and "The text is not stable, so display it rather than parse it". `recommended_model` is set only on requests that set `fallbacks`. `category` and `explanation` are `null` when no named category applies, and `stop_details` is `null` for every other stop reason. A mid-stream refusal bills the input tokens and the output already streamed at normal rates. "Fallback credit" compensates for the fallback request's prompt-cache miss. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**A fallback has one danger: it can hide the main failure rate.** If 20% of trials quietly take the fallback, your dashboard may still look green. So count the fallback separately, never inside the main pass rate: (Team advice.)

- how often it triggers,
- its accuracy,
- its cost, including the billed refusal that triggered it.

For failures other than refusals (overload, timeouts, wrong answers), Anthropic's pages describe no automatic fallback. Section 3.7b uses general patterns instead.

### 3.7b Fallbacks for failures other than refusals (added 2026-11, deepening)

Which failures does a fallback make sense for? Here is the honest state of the sources. The refusals page documents fallback for refusals only. No opened page describes automatic model fallback on a 529 or a timeout. No opened page describes a human-handoff or cached-answer fallback for the Claude API. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) What does have a source is the **circuit breaker** pattern, from Microsoft's Azure Architecture Center. ([circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))

**Circuit breaker as a state machine.** A circuit breaker is a small piece of code that sits in front of a dependency (here, a model) and stops calling it when it keeps failing.

| State | What happens |
|---|---|
| **Closed** | Requests go through. The breaker counts recent failures. The count is time based and resets periodically. Over a threshold within a period, it moves to Open and starts a time-out timer. |
| **Open** | "The request from the application fails immediately and an exception is returned." |
| **Half-Open** | A limited number of requests pass. If they succeed, it goes back to Closed and resets the counter. If any fails, it returns to Open and restarts the timer. |

([circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))

**Retry versus breaker.** The Retry pattern expects eventual success. The breaker "prevents an application from performing an operation that's likely to fail". They can be combined, but "the retry logic should be sensitive to any exceptions that the circuit breaker returns and stop retry attempts if the circuit breaker indicates that a fault isn't transient." ([circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)) Plain meaning: when the breaker is open, do not retry. Go to the fallback.

**What to do while it is open.** The page lists: "temporarily degrade its functionality, invoke an alternative operation to try to perform the same task or obtain the same data, or report the exception to the user and ask them to try again later". The Open state "can return a default value that's meaningful to the application". Its worked example returns "default or cached responses" and tells users about the degradation. ([circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))

**More from the same page.** A failure response such as a 429 or 503 with a delay hint can trip the breaker at once ("accelerated circuit breaking"). Log and raise an event on state changes, and give "clear observability into both failed and successful requests". It may not suit message-driven systems that already use a dead letter queue (a holding queue where messages that could not be processed are set aside; our plain gloss), or cases where "Well-known retry algorithms are sufficient". ([circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)) AWS adds a warning: circuit breakers "introduce modal behavior into systems that can be difficult to test". ("Modal behavior" means the system acts in two different modes, normal and tripped, and the rarely seen mode is the hard one to test; our plain gloss.) So test the open state on purpose. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**The Agent SDK option.** `fallback_model: str | None = None` is described as "Fallback model to use if the primary model fails. Accepts a comma-separated list." The page does not say which failures trigger it, so do not assume it covers 529 or timeouts. Test it. ([Agent SDK Python](https://code.claude.com/docs/en/agent-sdk/python)) Its result message has `subtype` `"success"`, `"error_during_execution"`, `"error_max_turns"`, `"error_max_budget_usd"` or `"error_max_structured_output_retries"`; `is_error` is "Always `True` on the `error_*` subtypes". Count those subtypes in your evaluation results.

**A fallback ladder (team advice).** In order: (1) retry the same model, for transient errors only; (2) another model; (3) a cached or default answer, with the user told; (4) "I could not do this" plus a human handoff. Keep a breaker per dependency (per model). When it is open, jump straight to the next rung instead of waiting on timeouts. Count each rung separately. The handoff rung has no official source; it is a design choice.

**Wrong answers are not a fallback case.** A fallback fires on failure signals (errors, refusals, an open breaker). A wrong but well-formed answer raises none. For those, go back to the transcript and the grader. (Our reasoning.)

### 3.8 What a "cost surprise" is

A **cost surprise** is a rise in cost or latency that you did not measure before you shipped the change. Every fix in this lesson can cause one.

| Fix | Where the extra cost comes from |
|---|---|
| Longer description | The `tools` parameter (names, descriptions, schemas) counts as input tokens on every request. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) |
| `input_examples` | About 100 input tokens per flat example, about 200 per nested one, on every request. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) |
| Changing `tool_choice` | It invalidates cached message blocks, so the next request pays full input price for them. Recap of prompt caching (from 2.6 and 11.1): the API reuses an already-processed prefix of your request at a lower price. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) |
| SDK retries | Retries multiply cost and latency. (Team advice; our arithmetic: attempts x timeout.) |
| Model fallback | A billed refusal plus the fallback request. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) |
| Tool-level retries | Each one is another model call with the whole conversation as input. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |
| More trials | Run cost is trials x tasks x turns. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) |

Tool use also carries a fixed tool-use system prompt: 286 tokens for Sonnet 5.5 with `tool_choice` set to `auto` or `none`. `tool_use` and `tool_result` blocks count as input tokens too. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

The defence is simple: put cost and latency in the same table as accuracy, every time. (Team advice.)

### 3.9 Is the before-and-after difference real? (added 2026-11, deepening)

Section 3.4 said "distrust small differences". Here is how to put a number on that.

**Report an error bar with the score.** Anthropic's statistics article recommends reporting the **standard error of the mean** (SEM) with each eval score: "we encourage researchers to report the SEM ... alongside each calculated eval score". The SEM measures how much a mean would wobble if you drew a new sample of tasks. "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 × SEM from the mean score." ([statistics article](https://www.anthropic.com/research/statistical-approach-to-model-evals))

**Compare as pairs.** You run the same tasks before and after. So the data is **paired**: each task has a before result and an after result. The article: "conducting a paired-differences test lets us eliminate the variance in question difficulty". Report "mean differences, standard errors, confidence intervals, and correlations". ([statistics article](https://www.anthropic.com/research/statistical-approach-to-model-evals)) Plain meaning: subtract per task, then look at the differences. Easy tasks and hard tasks then stop adding noise.

**Other points from the article.** For related questions (several about one passage), "we recommend clustering standard errors on the unit of randomization". Resample the same question several times and use question-level averages. A power analysis tells you "the number of questions that an eval should have". The fetched text had no formulas; the paper has them. ([statistics article](https://www.anthropic.com/research/statistical-approach-to-model-evals)) The evals article adds that trials sharing an environment limit are not independent. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**What this means for 10 tasks x 3 trials (team advice).** The data is small. A confidence interval from it is usually wide enough to hide a difference of a few points. Say so in the report, and repeat the run before you claim a win. For a pass rate p over n independent trials, a rough SEM is sqrt(p(1-p)/n). The article gives the 1.96 multiplier; this formula for pass rates is our own application. Section 5 works a paired example with made-up numbers.

### 3.10 LLM-as-judge graders: how they fail, and how to calibrate (added 2026-11, deepening)

A **model-based grader** (an "LLM-as-judge") is a second model call that scores a trial's output. Use one when code cannot check the answer, for example open-ended text. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents); the author read it through a summarising fetch)

- **Strengths:** "Flexible", "Scalable", "Captures nuance", "Handles open-ended tasks".
- **Weaknesses:** "Non-deterministic", "More expensive than code", "Requires calibration with human graders for accuracy."
- "Vague rubrics produce inconsistent judgments". Use "clear, structured rubrics".

**How to reduce judge errors.** ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

1. Grade "each dimension with an isolated LLM-as-judge rather than using one to grade all dimensions".
2. Give the judge a way out, "like providing an instruction to return 'Unknown'".
3. "LLM-as-judge graders should be closely calibrated with human experts". Human review is used "to calibrate model-based graders" and can be occasional once the system is robust.

**Constrain the output and use another model.** The develop-tests page's grader samples ask for constrained output ("Output only the number." for a 1-5 rating; "Output only 'yes' or 'no'." for a binary check). Its code comment: "Generally best practice to evaluate with a different model from the one used to generate the evaluated output". The fetch reported that the page's own samples use one model ID for both roles, so apply the advice yourself. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**Calibration routine (team advice).** Grade 20 to 30 outputs by hand. Run the judge on the same outputs. Report the agreement rate before you trust the judge for a before-and-after claim. Never use the model under test as the judge. A judge is a grader, so a judge bug is a "grading bug" in the sense of 3.2: fix it before changing the agent. Judge calls also cost money; add them to the cost table.

### 3.11 Regression gating (added 2026-11, deepening)

A **regression eval** protects against backsliding. The evals article: regression evals "should have a nearly 100% pass rate" and "protect against backsliding". A capability eval that the agent now passes can "graduate" into a regression suite "run continuously to catch any drift". "Automated evals are especially useful pre-launch and in CI/CD, running on each agent change and model upgrade." Production monitoring "kicks in post-launch to detect distribution drift", but lacks ground truth. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**A gate (team advice).** Freeze a small suite. Record the baseline pass rate and cost per task. Fail the change if either moves past a tolerance you chose in advance. Record the cost, too: a change that keeps accuracy but doubles the bill should fail. The workflow files, required checks and thresholds belong to topic 13.10. No CI page was opened for this lesson, so it makes no claim about them.

### 3.12 Production reliability metrics (added 2026-11, deepening)

Three terms from the Google SRE book. ([SRE book](https://sre.google/sre-book/service-level-objectives/))

- **SLI** (service level indicator): "a carefully defined quantitative measure of some aspect of the level of service that is provided". Common ones: availability (fraction of well-formed requests that succeed), request latency, error rate (fraction of all requests).
- **SLO** (service level objective): "a target value or range of values for a service level that is measured by an SLI".
- **SLA** (service level agreement): "an explicit or implicit contract with your users that includes consequences of meeting (or missing) the SLOs".

Two cautions from the same page. "It's both unrealistic and undesirable to insist that SLOs will be met 100% of the time": allow "an error budget—a rate at which the SLOs can be missed—and track that on a daily or weekly basis". And "It's better to start with a loose target that you tighten than to choose an overly strict target that has to be relaxed." ([SRE book](https://sre.google/sre-book/service-level-objectives/))

**Metrics to track for this lesson's fixes (team advice).** Error rate by `error.type`; the share of 529 and 429; fallback rate; retries per request; p95 latency (p95 = the time that 95% of trials beat); cost per request; and the `request_id` of every failed call. The thresholds are a team choice. No opened source gives numbers.

**Signals the docs give.** For a fallback-rate metric: `usage.iterations` entries with `type == "fallback_message"`, and `stop_details.category` on refusals. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) No opened page defines an alert threshold; alert setup is topic 13.8 and was not opened.

**Request ID correlation.** Every API response has a `request-id` header (for example `req_018EeWyXxfu5pfWkrYcMdjWG`), repeated as `request_id` in error bodies. Python and TypeScript expose `_request_id` on responses. Read `e.request_id` from an SDK error. Include it when you contact support. ([errors](https://platform.claude.com/docs/en/api/errors)) Put it in your log row so a failed trial in your evaluation can be traced to one server-side request.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Failing evaluation result] --> B[Read transcripts and grades from many trials]
    B --> C{Is the failure fair?}
    C -- No: grader bug, broken task, harness limit --> D[Fix the task or grader, re-run the baseline]
    D --> B
    C -- Yes --> E[Label and count failure categories]
    E --> F[Pick the biggest category and write one hypothesis]
    F --> G{What kind of failure?}
    G -- Wrong or invalid tool call --> H[Change one description or prompt line]
    G -- Call failed: timeout, 429, 5xx --> I[Change retry or timeout settings]
    G -- Main path cannot succeed --> J[Add or adjust a fallback]
    H --> K[Re-run: same tasks, same trials, same grader]
    I --> K
    J --> K
    K --> L[Compare accuracy, pass^k, cost per task, latency]
    L --> M{Better, and cost acceptable?}
    M -- Yes --> N[Keep the change and log it]
    M -- No --> O[Revert the change and log it]
    N --> F
    O --> F
```

### Step by step

1. **Start from a saved baseline.** You need the pass rate per task, pass^k, cost per task and latency from *before* any change. Your 9.3 harness and 11.1 report give you these. Freeze the task set and the grader now. (Team advice.)
2. **Read the transcripts and grades from many trials.** Read failed trials and some passed ones. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
3. **Check that each failure is fair.** Look for grading bugs, harness constraints and ambiguous tasks. A task at 0% across many trials is most often broken. If you find one, fix the task or grader and re-run the baseline. Do not touch the agent yet. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
4. **Label and count.** Use the 9.4 method: one failure category per failed trial, then count each category.
5. **Write one hypothesis** for the biggest category. Name the cause and the number you expect to move. (Team advice.)
6. **Match the failure to a fix.** Use this table.

| What the transcript shows | Likely cause | Fix to try | Source |
|---|---|---|---|
| Many tool errors for invalid parameters | Unclear description, or no examples | Rewrite the description; then `input_examples` (the docs put description first); then `strict: true` (the place of `strict` in this order is team advice) | [writing tools](https://www.anthropic.com/engineering/writing-tools-for-agents), [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools), [strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use) |
| A required parameter is missing | Description too thin | "Try the request again with more-detailed `description` values" | [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls) |
| The wrong tool is chosen | No "when to use, when not to" line; ambiguous names | Add that line; namespace or rename | [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools); the link from symptom to fix is team advice |
| Redundant calls | Pagination or token-limit settings | Change those settings | [writing tools](https://www.anthropic.com/engineering/writing-tools-for-agents) |
| The model repeats a failed call unchanged | Error message says only "failed" | Make the error actionable; cap tool retries | [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls) |
| The trial died with a timeout, 429 or 5xx | Transient API failure | Retry and timeout settings | [errors](https://platform.claude.com/docs/en/api/errors) |
| Every call fails with a spend-cap 429 | Monthly spend cap reached | Stop. Retrying will not help | [errors](https://platform.claude.com/docs/en/api/errors) |
| The answer is right but graded wrong | Grader bug, or a path check that is too rigid | Fix the grader; grade the outcome | [evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) |

7. **Make the one change.** Nothing else moves: same model, same prompt, same other tools. (Team advice.)
8. **Re-run** the same tasks with the same number of trials and the same grader. (Team advice.)
9. **Compare four numbers side by side:** pass rate, pass^k, cost per task, latency. Look at per-task results, not only the average. (Team advice.)
10. **Decide.** Keep the change if the target number moved and the cost is acceptable. Otherwise revert it. Either way, write the log row. A reverted change is still a result. (Team advice.)
11. **Repeat** with the next biggest category.

### 4b. Inside one hardened model call (added 2026-11, deepening)

The flow above is the experiment loop. This second diagram is what happens inside one model call once you add the pieces from 3.6b and 3.7b. It is our design (team advice), built from the sourced parts.

```mermaid
flowchart TD
    A[Agent loop needs a model call] --> B{Breaker open?}
    B -- Yes --> L[Next rung of the fallback ladder]
    B -- No --> C[One attempt. One retry layer only: SDK max_retries OR call_with_budget]
    C --> D{Result}
    D -- 400 401 403 spend-cap 429 --> E[Raise: bug or cap, stop the run]
    D -- Transient error --> F[Retry layer: wait with jitter, honour retry-after, spend a budget token]
    F -- Token, attempts and time left --> C
    F -- Budget, attempts or time used up --> R[Record one failure in breaker]
    R --> L[Next rung of the fallback ladder]
    D -- HTTP 200 --> G{stop_reason}
    G -- refusal --> H[Discard output, use stop_details, fallback model]
    G -- max_tokens --> I[Retry with higher max_tokens, or treat as truncated]
    G -- end_turn or tool_use --> J[Validate output, check idempotency key on writes]
    J -- Invalid --> K[One re-ask with the error text, then fallback]
    J -- Valid --> M[Return, log request id, tokens, cost]
    H --> M
    L --> M
```

Steps:

1. Ask the breaker first. If it is open, skip the call and go to the next ladder rung. This saves waiting on timeouts.
2. Make one attempt. Use one retry layer only. Either leave the SDK's `max_retries` on (it does its own backoff and honours `retry-after`) or set `max_retries=0` and retry through `call_with_budget` (Samples 6a and 6c). Never both.
3. Non-retryable errors (400, 401, 403, spend-cap 429) are raised, not hidden.
4. A transient error goes to the retry layer. With `call_with_budget`, each retry waits with jitter (or the `retry-after` value) and spends a token from the retry budget (`RetryBudget.try_spend()`, Sample 6i). When tokens, attempts or time run out, the request counts as one breaker failure and goes to the next ladder rung. Evaluation traffic enters through the ramped limiter from the same sample.
5. A 200 response is not yet a success. Check `stop_reason`: discard a refusal, handle `max_tokens`.
6. Validate the output. One re-ask at most, then fall back.
7. Write tools carry an idempotency key, so a retry cannot write twice.
8. Always log the request ID, the tokens and the cost, and which rung served the answer.

---

## 5. Small working example

All numbers in this section are **made up for illustration**. Nobody ran this evaluation. You will produce real numbers in the lab.

The agent has two tools. One is the docs' `get_stock_price`. The evaluation has 10 tasks, 3 trials each, so 30 trials. The model is Sonnet 5.5 at $2 per MTok input and $10 per MTok output (MTok = million tokens). ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

### Step 1 — the baseline (made-up numbers)

| Measure | Baseline |
|---|---|
| Trials passed | 18 of 30 (60%), before the grader fix |
| Tasks that passed all 3 trials | 5 of 10 |
| Tool errors for invalid input | 14 |
| Mean input tokens per trial | 6,000 |
| Mean output tokens per trial | 400 |
| Mean cost per trial | $0.0160 |

The cost line is the 11.1 formula: (6,000 x $2 + 400 x $10) / 1,000,000 = $0.012 + $0.004 = $0.016.

### Step 2 — read, check fairness, count

You read the 12 failed trials. Suppose you find this:

- 9 trials: the model called `get_stock_price` with a company name such as "Apple" instead of a ticker. The tool returned an error.
- 2 trials: the trial died with an overloaded error (529).
- 1 trial: the answer was correct but the string-match grader rejected it. That is a grader bug, not an agent failure.

The grader bug comes first. You fix the grader and re-run the baseline before you change the agent. (Section 3.2.) With the fixed grader, that correct trial now passes, so the baseline becomes **19 of 30 (63%)**. All "before" numbers below use this corrected baseline.

The biggest category is the invalid input. Here is the tool definition as it stands.

### Step 3 — the one change: the tool description

**Before (learning prototype):**

```json
{
  "name": "get_stock_price",
  "description": "Gets the stock price for a ticker.",
  "input_schema": {
    "type": "object",
    "properties": { "ticker": { "type": "string" } },
    "required": ["ticker"]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs' "poor description" example, with the whitespace of `input_schema` compacted. Source: [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)

**After (learning prototype):**

```json
{
  "name": "get_stock_price",
  "description": "Retrieves the current stock price for a given ticker symbol. The ticker symbol must be a valid symbol for a publicly traded company on a major US stock exchange like NYSE or NASDAQ. The tool will return the latest trade price in USD. It should be used when the user asks about the current or most recent price of a specific stock. It will not provide any other information about the stock or company.",
  "input_schema": {
    "type": "object",
    "properties": {
      "ticker": { "type": "string", "description": "The stock ticker symbol, e.g. AAPL for Apple Inc." }
    },
    "required": ["ticker"]
  }
}
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs' "good description" example, same compaction. Source: [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)

**What each important part does**

- The name and the schema's shape are unchanged. Only words changed. That keeps this one experiment.
- Sentence 1 says **what the tool does**.
- Sentence 2 says what a valid input is: a ticker symbol on a major US exchange. This is the sentence aimed at our failure category.
- Sentence 3 says what comes back: the latest trade price in USD.
- Sentence 4 says **when to use it**.
- Sentence 5 says **what it will not do**, which is the "when not to use it" part.
- The parameter now has its own `description` with an example, `AAPL`. The four parts match the list in section 3.5. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**What the tool sends back when the input is still wrong.** The loop returns a `tool_result` with `is_error` set to `true`. The docs' example of the shape:

```json
{
  "role": "user",
  "content": [
    {
      "type": "tool_result",
      "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
      "content": "Error: Missing required 'location' parameter",
      "is_error": true
    }
  ]
}
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Message shape copied from the docs, not a script. Source: [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)

The `content` string names the exact problem. For our tool, an actionable message would say that the input was not a ticker symbol and that a symbol such as AAPL is expected. Say what went wrong and what to try next. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

### Step 4 — re-run and compare (made-up numbers)

Same 10 tasks, same 3 trials, same grader.

| Measure | Before | After | Change |
|---|---|---|---|
| Trials passed | 19 of 30 (63%) | 27 of 30 (90%) | +8 trials (about +27 points) |
| Tasks that passed all 3 trials | 5 of 10 | 8 of 10 | +3 tasks |
| Tool errors for invalid input | 14 | 2 | -12 |
| Mean input tokens per trial | 6,000 | 6,240 | +240 |
| Mean output tokens per trial | 400 | 400 | 0 |
| Mean cost per trial | $0.0160 | $0.01648 | +3% |
| Cost of the whole run (30 trials) | $0.48 | $0.4944 | +$0.0144 |

How to read it:

- The number named in the hypothesis moved: invalid-input errors fell from 14 to 2. That links the improvement to the change.
- The cost rose. In this made-up case the longer description added 80 input tokens, and it was sent on 3 requests per trial, so 240 more input tokens. (6,240 x $2 + 400 x $10) / 1,000,000 = $0.01648. The rise is small and you can state it. That is "no cost surprise".
- In a real run the cost could also fall, because fewer error turns mean fewer model calls. That is our reasoning from how the loop works. You cannot know which until you measure.
- 30 trials is few. Repeat the run before you claim the result. (Team advice.)

The log row (format is team advice):

```text
hypothesis : invalid ticker inputs come from the thin get_stock_price description
change     : description rewritten (1 sentence -> 5), parameter description added
pass rate  : 63% -> 90%        all-3-trials tasks: 5/10 -> 8/10
cost/trial : $0.0160 -> $0.01648 (+3%)
latency    : record your 11.1 median and p95 here (p95 = the time that 95% of trials beat)
decision   : keep; repeat run to confirm
```

### Step 5 — a second, separate experiment: the 2 trials that died

The 2 overloaded-error trials are a reliability problem. No description can fix them. This is a new experiment with its own before and after.

**Retry settings, an error handler and a counted fallback (learning prototype):**

```python
import anthropic

# SDK defaults: max_retries=2 (three attempts), timeout of 10 minutes.
client = anthropic.Anthropic(max_retries=2, timeout=60.0)
MODEL = "claude-sonnet-5-5"
counts = {"calls": 0, "fallbacks": 0}

def call_model(messages, tools):
    """Return a response, or None when the fallback path is taken."""
    counts["calls"] += 1
    try:
        return client.messages.create(
            model=MODEL, max_tokens=1024, tools=tools, messages=messages
        )
    except anthropic.EnforcedSpendLimitReachedError as e:
        print("Monthly spend cap reached:", e.api_message)
        raise  # retrying will not help: stop the whole run
    except anthropic.RateLimitError as e:
        print("Rate limited. Request ID:", e.request_id)
    except anthropic.APIConnectionError:
        print("Connection failed")  # includes timeouts
    except anthropic.APIStatusError as e:
        print(e.status_code, e.type, e.request_id)
        if e.status_code in (400, 401, 403):
            raise  # a bug or a bad key: fix it, do not hide it
    counts["fallbacks"] += 1
    return None  # the caller records "could not complete" for this trial
```

Not run by the content team — you will run and verify it in the lab.

Built from two docs samples: the `max_retries` client setting and the catch-by-kind error handler. Our additions: the `timeout=60.0` value, the `call_model` wrapper, the `counts` dictionary, the two `raise` lines and the `None` fallback. The SDK page shows `Anthropic(timeout=...)` on the client; only the value 60.0 is ours, so confirm in the lab that it works. Sources: [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors)

**What each important part does**

- `max_retries=2` is the SDK default, written out so the setting is visible. The SDK makes up to three attempts before any exception reaches your code. ([errors](https://platform.claude.com/docs/en/api/errors))
- `timeout=60.0` lowers the default 10-minute wait. Lower `timeout` and `max_retries` together and deliberately, because retries multiply cost and latency. (Team advice; our arithmetic: attempts x timeout.) The value 60 is our example, not a recommendation from the docs.
- The `except` blocks run in order, most specific first. `EnforcedSpendLimitReachedError` must come before `RateLimitError`, or the broader class would catch it first. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- The spend-cap handler re-raises. That 429 keeps failing, so the run should stop. ([errors](https://platform.claude.com/docs/en/api/errors))
- `e.request_id` is printed for failing requests. Log it; it identifies the request. Successful responses carry `_request_id`. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `APIConnectionError` means no response came back. It includes timeouts, because `APITimeoutError` is a subclass. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- The 400, 401 and 403 check re-raises. Those are not transient. Hiding them behind a fallback would hide a bug. (Team advice.)
- `counts["fallbacks"]` counts how often the second path is taken. Report it next to the pass rate so the fallback cannot hide the main failure rate. (Team advice.)
- Returning `None` is the simplest fallback: an honest "could not complete". Your loop must check for `None` and record the trial as not completed. (Team advice.)

**Capping tool-level retries in your 2.2 loop (learning prototype, fragment):**

```python
MAX_TOOL_ERRORS = 3   # our cap; choose your own
tool_errors = 0

# inside the loop, in the except branch that builds an is_error result:
#     tool_errors += 1
# after appending the tool results:
#     if tool_errors >= MAX_TOOL_ERRORS:
#         break   # then report "stopped: too many tool errors"
```

Not run by the content team — you will run and verify it in the lab.

This fragment is the lesson author's own addition to the 2.2 loop. The docs give the instruction, not the code: after an `is_error` result the model might call the tool again, "so limit how many retries your loop allows." ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**What to measure for this experiment.** The number that should move is "trials that died with an API error", from 2 towards 0. The accuracy of trials that *finished* should not move, because a retry cannot fix a wrong answer. If it does move, something else changed. (Team advice.)

### Step 6 — deeper examples (added 2026-11, deepening)

The `None` fallback in Step 5 is a placeholder. These samples close that gap. Samples 6a, 6b, 6c, 6g, 6h and 6i are our own code (team advice). Samples 6d, 6e and 6f are copied from official pages.

**6a. Hand-written retry with jitter and a total time budget (learning prototype, our code).** The SDK already backs off for you. Use this around non-SDK calls, or to cap total time.

```python
import random, time

class TransientError(Exception):
    def __init__(self, retry_after=None):
        self.retry_after = retry_after   # seconds, from a retry-after header

def call_with_budget(fn, max_attempts=4, total_budget_s=30.0, base=0.5, cap=8.0, budget=None):
    start = time.monotonic()
    for attempt in range(max_attempts):
        try:
            return fn()
        except TransientError as e:
            delay = e.retry_after or random.uniform(0, min(cap, base * 2 ** attempt))
            out_of_time = time.monotonic() - start + delay > total_budget_s
            if out_of_time or attempt == max_attempts - 1:
                raise
            if budget is not None and not budget.try_spend():
                raise                    # retry budget empty: stop retrying, let the caller fall back
            time.sleep(delay)
```

Not run by the content team — you will run and verify it in the lab.

- `random.uniform(0, min(cap, base * 2 ** attempt))` is exponential backoff with **full jitter**: a random wait between 0 and the capped exponential value. (The formula is our choice; the AWS page gives none.)
- A `retry-after` value, if present, wins. The errors and rate-limits pages say to honour it: the SDK waits as long as the header says, and without the SDK you follow `x-should-retry` and `retry-after` yourself. ([errors](https://platform.claude.com/docs/en/api/errors), [rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- Two stop rules: attempts and total time. Without the second, many short waits can still add up.
- The new `budget` argument (added 2026-11, deepening) is a `RetryBudget` from Sample 6i. It is checked last, so a token is spent only when a retry is really about to happen. `budget=None` keeps the old behaviour.
- You must raise `TransientError` only for transient failures (connection errors, 408, 429 with `retry-after`, 5xx, 529).

**6b. A tiny circuit breaker (learning prototype, our code).**

```python
import time

class Breaker:
    def __init__(self, threshold=3, open_s=30.0):
        self.threshold, self.open_s = threshold, open_s
        self.failures, self.opened_at = 0, None

    def allow(self):
        if self.opened_at is None:
            return True                                  # closed
        return time.monotonic() - self.opened_at >= self.open_s  # half-open once timer ends

    def record(self, ok):
        if ok:
            self.failures, self.opened_at = 0, None      # close and reset
        elif self.opened_at is not None or self.failures + 1 >= self.threshold:
            self.failures += 1
            self.opened_at = time.monotonic()            # open, or re-open, restart timer
        else:
            self.failures += 1
```

Not run by the content team — you will run and verify it in the lab.

- Closed, open and half-open follow the states in 3.7b. Simplifications: the failure count here never resets by time (the Azure page's counter does), and half-open lets every caller through until one result is recorded, not a limited number.
- Keep one `Breaker` per model.
- Test the open state explicitly (the AWS warning).

**6c. A fallback ladder with separate counts (learning prototype, our code).** It uses 6b and replaces the `None` placeholder. **Needs, defined earlier or below in this lesson:** `TransientError` and `call_with_budget` from 6a, `Breaker` from 6b, and `RetryBudget` from 6i. Paste 6a, 6b and 6i into your file first, or you get a `NameError`.

Design choice (added 2026-11, review fix): there is **one retry layer only**. The client is built with `max_retries=0`, so the SDK does not retry. The same-model retry is done by `call_with_budget` from 6a, which waits with jitter, honours `retry-after`, and spends one token from the per-model `RetryBudget` for each retry. Two layers would multiply attempts (see failure mode 5 in 3.6b).

```python
import anthropic
from collections import Counter

client = anthropic.Anthropic(max_retries=0, timeout=60.0)   # SDK retries OFF: call_with_budget is the only layer
LADDER = ["claude-sonnet-5-5", "claude-haiku-5-5"]   # Haiku is a different model: its own experiment
breakers = {m: Breaker() for m in LADDER}
budgets = {m: RetryBudget(capacity=5, refill_per_s=0.05) for m in LADDER}  # one per model (6i)
rungs = Counter()                                    # report next to the pass rate

def one_call(model, messages, tools):
    """One attempt. Turns transient SDK errors into TransientError, keeping retry-after."""
    rungs["attempts_" + model] += 1
    try:
        return client.messages.create(model=model, max_tokens=1024,
                                      tools=tools, messages=messages)
    except anthropic.EnforcedSpendLimitReachedError:
        raise                                         # retrying will not help
    except (anthropic.APIConnectionError, anthropic.InternalServerError,
            anthropic.RateLimitError) as e:
        retry_after = None
        if isinstance(e, anthropic.APIStatusError):   # a connection error has no response
            header = e.response.headers.get("retry-after")
            retry_after = float(header) if header else None   # assumes seconds
        raise TransientError(retry_after) from e

def answer(messages, tools):
    for model in LADDER:
        if not breakers[model].allow():
            rungs["skipped_" + model] += 1
            continue
        try:
            r = call_with_budget(lambda: one_call(model, messages, tools),
                                 budget=budgets[model])
        except TransientError:                        # attempts, time or retry budget used up
            breakers[model].record(False)             # one breaker failure per failed request
            rungs["gave_up_on_" + model] += 1
            continue                                  # next rung
        breakers[model].record(True)
        if r.stop_reason == "refusal":                # HTTP 200, not an error
            rungs["refusal_" + model] += 1
            continue
        rungs["served_" + model] += 1
        return r
    rungs["gave_up"] += 1
    return None   # last rung: record "could not complete" and hand off to a person
```

Not run by the content team — you will run and verify it in the lab.

- The exception names are from the class table in 3.6b. The order matters: the spend-cap class is first because it is a subclass of `RateLimitError`.
- `InternalServerError` already catches every 5xx, including 504 and 529 (`OverloadedError` is the narrower 529 class, so it is not listed separately). A 503 with `overloaded_error` counts as a 5xx. ([errors](https://platform.claude.com/docs/en/api/errors))
- (Added 2026-11, deepening; revised after review.) `budgets[model]` is the retry budget from Sample 6i, one bucket per model, so a sick model cannot use up a healthy one's retries. `call_with_budget` spends one token per retry (the first attempt is free), waits with full jitter, uses `retry-after` when the error carried it, and raises `TransientError` again when attempts, total time or the bucket run out. Then the breaker records one failure and the loop moves to the next rung. Because the client has `max_retries=0`, there is no second retry layer under this one. The `e.response.headers` access is the `response` field of `APIStatusError` on the [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python) page; reading `retry-after` as seconds follows the rate-limits page. `rungs["attempts_<model>"]` minus the number served shows how many retries were spent.
- A refusal is checked by `stop_reason`, because it is not an exception. For a real refusal, the page also offers server-side `fallbacks`; this sample uses a manual retry only so that each rung is counted.
- Whether `claude-haiku-5-5` is good enough is not known. Treat the rung as a separate experiment with its own accuracy and cost numbers.
- `rungs` is the report: how often each rung served, and how often the ladder gave up.

**6d. Handle an error that arrives inside a stream (copied from the docs; learning prototype).** Source: [handle-errors](https://platform.claude.com/docs/en/api/handle-errors)

```python
import anthropic

client = anthropic.Anthropic()

try:
    with client.messages.stream(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)
except anthropic.APIStatusError as e:
    if e.type == "overloaded_error":
        # One error.type: overloaded_error
        print("\nOverloaded:", e.api_message)
    else:
        raise
```

Not run by the content team — you will run and verify it in the lab.

It branches on `e.type`, not on a status class, because a mid-stream error's HTTP status is "the stream's 200 or is missing". The `import anthropic` line is added; the docs show only the body. The SDK does not retry here, so a retry is your code's job. Remember that a dropped connection with no error event is a different class (`httpx2.TransportError`).

**6e. Retry a response cut off by `max_tokens` inside a tool call (copied from the docs; learning prototype, fragment).** Source: [stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)

```python
if response.stop_reason == "max_tokens":
    last_block = response.content[-1]
    if last_block.type == "tool_use":
        response = client.messages.create(
            model="claude-opus-5-5",
            max_tokens=4096,  # Increased limit
            messages=messages,
            tools=tools,
        )
```

Not run by the content team — you will run and verify it in the lab.

`response`, `messages` and `tools` come from earlier code in your loop. The last block is an incomplete `tool_use`, so you cannot run it. You ask again with a higher limit. The retry is a full paid call, so count it.

**6f. A Pydantic-validated structured output (copied from the docs; learning prototype).** Source: [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

```python
from pydantic import BaseModel
from anthropic import Anthropic

class ContactInfo(BaseModel):
    name: str
    email: str
    plan_interest: str
    demo_requested: bool

client = Anthropic()

response = client.messages.parse(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Extract the key information from this email: ..."}],
    output_format=ContactInfo,
)

print(response.parsed_output)
```

Not run by the content team — you will run and verify it in the lab.

Put a real email body where the docs have `...`. The `from anthropic import Anthropic` line is added. The docs note that `output_format` is deprecated in favour of `output_config.format`, so check the page for the current form. Install `pydantic` first; the install command was not shown on the page. Remember the cases where output can still be invalid: refusal, `max_tokens`, enum casing.

**6g. Idempotency key for a write tool (learning prototype, our code).**

```python
import uuid

results = {}   # key -> first result. Use a database in production.

def create_order(args, key):
    if key in results:
        return results[key]          # a retry: return the stored result, do not write again
    order = {"id": "ord_" + key[:8], "item": args["item"]}   # the real write goes here
    results[key] = order
    return order

key = str(uuid.uuid4())              # made ONCE per tool call, reused on every retry
first = create_order({"item": "book"}, key)
again = create_order({"item": "book"}, key)   # simulated retry after a timeout
assert first is again
```

Not run by the content team — you will run and verify it in the lab.

This mimics Stripe's mechanism (store the first result against a client-made key). The key is a V4 UUID, as Stripe suggests. A real version must also compare parameters on reuse and prune old keys, as Stripe does.

**6h. Is the improvement real? A paired comparison with made-up data (learning prototype, our code).** Passes per task out of 3 trials, for the 10 tasks of the earlier example.

```python
import statistics as st

before = [3, 3, 3, 3, 3, 2, 1, 1, 0, 0]   # 19 of 30
after  = [3, 3, 3, 3, 3, 3, 3, 3, 2, 1]   # 27 of 30
diffs = [a - b for a, b in zip(after, before)]

mean = st.mean(diffs)                      # 0.8 passes per task
sem = st.stdev(diffs) / len(diffs) ** 0.5  # standard error of the mean difference
lo, hi = mean - 1.96 * sem, mean + 1.96 * sem
print(f"mean diff {mean:.2f}  SEM {sem:.3f}  95% CI ({lo:.2f}, {hi:.2f}) of 3")
```

Not run by the content team — you will run and verify it in the lab.

By our hand arithmetic the output is about `mean diff 0.80  SEM 0.291  95% CI (0.23, 1.37) of 3`; verify it in the lab. Divided by 3, that is a gain of about 27 points with an interval of about 8 to 46 points. The interval excludes zero, so this made-up improvement looks real, but it is wide. The article gives the 1.96 x SEM rule and the paired-difference idea; the use of `stdev / sqrt(n)` on per-task differences is our application. With only 10 tasks the normal approximation is rough, so repeat the run. ("Normal approximation" means we treat the average as if it followed the bell-curve shape that the 1.96 multiplier assumes. That is a good guess with many tasks and a rough one with few. This gloss is our plain-English explanation, not a quote.)

**6i. A retry budget and a ramped limiter (added 2026-11, deepening; learning prototype, our code).** `RetryBudget` is used by 6a and 6c. `RampedLimiter` throttles evaluation traffic. The numbers are made up.

```python
import threading, time

class RetryBudget:
    """Token bucket for retries. The first attempt of a request is free; only retries spend."""
    def __init__(self, capacity=10, refill_per_s=0.2, now=time.monotonic):
        self.capacity, self.refill_per_s, self.now = capacity, refill_per_s, now
        self.tokens, self.last = float(capacity), now()          # starts full

    def try_spend(self):
        t = self.now()
        self.tokens = min(self.capacity, self.tokens + (t - self.last) * self.refill_per_s)
        self.last = t
        if self.tokens < 1:
            return False                                          # empty: do not retry
        self.tokens -= 1
        return True

class RampedLimiter:
    """Caps trials in flight. The cap grows by `step` once per minute, up to `maximum`."""
    def __init__(self, start=2, step=2, maximum=16, now=time.monotonic):
        self.start, self.step, self.maximum, self.now = start, step, maximum, now
        self.t0, self.in_flight, self.lock = now(), 0, threading.Lock()

    def limit(self):
        minutes = int((self.now() - self.t0) // 60)
        return min(self.maximum, self.start + self.step * minutes)

    def try_acquire(self):
        with self.lock:
            if self.in_flight >= self.limit():
                return False
            self.in_flight += 1
            return True

    def release(self):
        with self.lock:
            self.in_flight -= 1

    def hold(self):                       # call after a ramp_limit_exceeded 429
        self.start, self.t0 = max(1, self.limit() - self.step), self.now()
```

Not run by the content team — you will run and verify it in the lab.

Usage around one evaluation trial:

```python
budget, limiter = RetryBudget(capacity=10, refill_per_s=0.2), RampedLimiter()

def run_limited(fn):
    while not limiter.try_acquire():
        time.sleep(0.5)               # wait for a free slot
    try:
        return call_with_budget(fn, budget=budget)
    finally:
        limiter.release()
```

Not run by the content team — you will run and verify it in the lab.

- `RetryBudget` follows the AWS idea of a local token bucket for retries (3.6b). `capacity=10` allows a burst of ten retries. `refill_per_s=0.2` is 12 retries a minute once the bucket is empty. Check that against your RPM (failure mode 2).
- `try_spend()` refills lazily from the clock, so no timer thread is needed. Passing `now=` lets the lab use a fake clock.
- `RampedLimiter.limit()` is `start + step x whole minutes elapsed`, capped at `maximum`. With the defaults: 2 trials at once in minute 0, 4 in minute 1, up to 16. That is "at most one step per minute" from the rate-limits page. The step size is ours.
- `hold()` drops one step and restarts the minute count. Call it after a `ramp_limit_exceeded` 429, once you have waited `retry-after`.
- The lab's `reliability.py` (Step 21) holds the same `RetryBudget` with smaller defaults, and a plain function `inflight_cap(elapsed_s)` in place of the `RampedLimiter` class. Run it there with a fake clock and watch the retries stop when the bucket empties.
- Both classes are per process. Several worker processes need a shared store, or each gets its own share of the limit.
- Not covered: pacing requests per second, and the page's own server-side bucket. The Batches API needs none of this ramp, because it is not subject to ramp limits ([rate limits](https://platform.claude.com/docs/en/api/rate-limits)).

---

## 6. Real-world use

**The improvement cycle is routine work.** A production team keeps the experiment log as a shared record. Each row is a hypothesis, one change, and before-and-after numbers for accuracy, cost and latency. (Team advice.)

**Evaluations change role over time.** A capability evaluation starts at a low pass rate. Once the agent passes it, it can "graduate" into a **regression suite**: a set of tasks you re-run to catch things that used to work and broke. When the agent passes all solvable tasks, the evaluation is **saturated** and needs harder tasks. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) So after a fix, the tasks that used to fail stay in the set as a guard.

**Evaluation design.** The docs' principles: be task-specific and include edge cases; automate grading where possible; prefer more questions with slightly lower-signal automated grading over fewer hand-graded ones; use specific, measurable criteria, for example "an F1 score of at least 0.85". ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) When a model does the grading, the page's code comment says it is generally best practice to use a different model from the one that generated the output. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**Tool responses are tuned for tokens.** One pattern is a response-format parameter with values such as `DETAILED` and `CONCISE`. In the article's example the concise response used about one-third of the tokens (72 versus 206). The same article says a namespacing prefix versus a suffix can have non-trivial effects on evaluations, so test which works for your model. ([writing tools](https://www.anthropic.com/engineering/writing-tools-for-agents); the author read this article through a summarising fetch, and its captions do not name the service, so treat "Slack" as the surrounding text's context, not a quote.)

**Retries are budgeted.** Production code retries only what is transient, adds **jitter** (a small random amount added to each wait, so many clients do not retry at the same instant), and sets a total time budget for the whole task. It also sets a hard cap on the loop's turns and on the retry count, so a bad change cannot cause a bill spike. (Team advice.) If you call the API without the SDK, you must follow `x-should-retry` and `retry-after` yourself, with backoff and a retry limit. ([errors](https://platform.claude.com/docs/en/api/errors))

**Streaming needs its own handling.** Streaming was defined in section 3.7. The SDK does not retry an error that arrives inside a stream. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) See "Streaming error handling" in 3.6b for the three failure modes and for resume versus restart.

**Layered reliability (added 2026-11, deepening).** A production call path stacks the pieces from section 3 in this order: a per-model circuit breaker, then ONE retry layer (either the SDK's `max_retries`, or `call_with_budget` with a `RetryBudget` and `max_retries=0`; the retry budget attaches to that one layer), then a stop-reason check, output validation, and a fallback ladder with a count per rung (diagram in 4b, code in 6a to 6c). Retry at one layer only; nested retries multiply load (3.6b). Ramp up bulk evaluation jobs instead of firing every trial at once, or you risk a `ramp_limit_exceeded` 429 (3.6b). Set your own spend limit below the tier cap before a repeated-trial run.

**Metrics and SLOs.** Teams turn the list in 3.12 into SLIs (error rate, latency, cost per request, fallback rate), set loose SLO targets first, and track an error budget weekly. The thresholds are a team choice. ([SRE book](https://sre.google/sre-book/service-level-objectives/))

**Regression gate.** The frozen suite from 3.11 runs on every prompt, tool or model change, and fails the change when pass rate or cost per task moves past a tolerance chosen in advance. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents); gate design is team advice; CI mechanics are 13.10.)

**Production judges.** Where an output cannot be checked by code, a calibrated judge (3.10) grades samples. Its agreement with human graders is itself a tracked number.

**Observability.** Log the request ID of every failing request. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) For local debugging, `export ANTHROPIC_LOG=debug` (or `info`) turns on SDK logging. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Forcing a tool is not a general fix.** `tool_choice` has four options: `auto` (the default when tools are given), `any`, `tool` and `none`. On several models, including Claude Sonnet 5.5 and Opus 5.5, `any` and `tool` return a 400 error (also with manual extended thinking). Use `auto` with strict tool use instead. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

---

## 7. Limits, alternatives and trade-offs

**Limits of the method**

- **Small evaluations are noisy.** With few trials, a few points of difference may be chance. (Team advice.)
- **One change at a time is slow.** Each experiment costs a full run. That is the price of knowing what worked. (Team advice.)
- **Trials may not be independent.** Failures from one shared environment limit distort the result. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **A score can be wrong.** Grading bugs, harness constraints and ambiguous tasks all lower a score without the agent being at fault. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Trade-offs of each fix**

| Fix | Gain | Price | When not to use it |
|---|---|---|---|
| Longer description | Often the largest gain in tool performance. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) | More input tokens on every request. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) | When the transcript shows the model already uses the tool correctly. (Team advice.) |
| `input_examples` | Helps with complex or format-sensitive inputs. | About 100 to 200 input tokens per example, every request. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) | Before you have improved the description. Descriptions come first. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) |
| `strict: true` | Inputs are guaranteed to match the schema. ([strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)) | It guarantees shape only. | When the failure is a wrong value in the right shape. (Our reasoning.) |
| More SDK retries | Fewer trials lost to transient errors. | Cost and latency multiply. (Team advice; our arithmetic: attempts x timeout.) | For 400, 401, 403 or a spend-cap 429. (Team advice; [errors](https://platform.claude.com/docs/en/api/errors)) |
| Tool-level retries | The model can correct its own bad call. | Each retry is a full model call. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) | Without a cap. |
| Fallback | The user gets something instead of a crash. | It can hide the main failure rate (team advice), and a billed refusal adds cost. ([refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) | When you cannot measure it separately. (Team advice.) |

**The worst case for retries, worked out.** With the defaults, one request can be attempted three times, and each attempt can wait up to the 10-minute default timeout. ([errors](https://platform.claude.com/docs/en/api/errors), [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) By our arithmetic (attempts x timeout) that is up to about 30 minutes for a single model call, plus the backoff waits. In an agent loop with several calls per task, that adds up. This is why you lower `timeout` and `max_retries` together and on purpose.

**Alternatives this lesson does not cover**

- **A different model.** That is topic 11.2. It is also a change, so it gets its own experiment.
- **Coding a model fallback for refusals.** Section 3.7 gives the sourced facts; the page's middleware and manual-retry sections were not read for this lesson. Sample 6c shows a hand-written ladder, which is our code.
- **Prompt-engineering techniques beyond section 3.5b.** The prompting page was read only to about its first third; thinking, agentic systems and hallucination reduction were not read.

**More limits (added 2026-11, deepening)**

- **A circuit breaker can hurt.** It adds modal behaviour that is hard to test (AWS). It may not suit message-driven systems that already use a dead letter queue, or cases where well-known retry algorithms are enough. ([circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker), [AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter)) Do not add one for a lone batch script with one model.
- **Retries can make an overload worse.** Retry at one layer; use a retry budget. (3.6b)
- **Structured outputs are not unlimited.** Unsupported schema features give a 400; there are caps on strict tools and union parameters; first use of a schema is slower. (3.6b)
- **Statistics need data.** Ten tasks x three trials gives a wide interval. A confidence interval cannot rescue a thin evaluation; add tasks or trials. (3.9)
- **An LLM judge is a grader that can be wrong.** It needs calibration against humans, and costs money. (3.10)
- **Prompt techniques are model-specific.** What worked on one model may not on the next; re-check against your own evals. (3.5b)
- **The Agent SDK `fallback_model` is unclear.** The page does not say which failures trigger it. (3.7b)
- **No Anthropic idempotency key was found.** Do not rely on one for the Messages API. (3.6b)

**When not to fix the agent at all**

- When the task is at 0% across many trials: suspect the task. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- When the failure is not fair: fix the grader. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- When the evaluation is saturated: write harder tasks. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

---

## 8. Common mistakes

**1. Changing several things at once**

- *How to spot it:* the log row lists more than one change, or there is no log. Nobody can say which change helped.
- *How to fix it:* revert to the baseline. Apply one change, measure, then the next. (Team advice.)

**2. Fixing the agent when the task or grader is broken**

- *How to spot it:* a task at 0% across many trials, or a transcript whose answer looks right but is marked wrong.
- *How to fix it:* fix the task or grader first. Write a reference solution that passes all the graders. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**3. Looking only at the score, never at the transcripts**

- *How to spot it:* the hypothesis names no specific step or tool call.
- *How to fix it:* read the transcripts and grades from many trials before you write the hypothesis. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**4. Comparing one run against one run**

- *How to spot it:* "it worked when I tried it" is the evidence.
- *How to fix it:* run multiple trials per task before and after. Report pass^k when consistency matters. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**5. Changing the task set or grader between before and after**

- *How to spot it:* the two runs have different task counts or trial counts.
- *How to fix it:* freeze both before the experiment. If a grader fix is needed, re-run the baseline with the fixed grader. (Team advice.)

**6. Expecting retries to raise accuracy**

- *How to spot it:* `max_retries` was raised, the pass rate of finished trials did not move, and the bill did.
- *How to fix it:* use retries only for failed calls. For wrong answers, go back to the transcript. (Team advice.)

**7. Retrying errors that will never succeed**

- *How to spot it:* logs show the same 400, 401, 403 or spend-cap 429 repeated.
- *How to fix it:* do not retry those. Catch `EnforcedSpendLimitReachedError` before `RateLimitError` and stop the run. ([errors](https://platform.claude.com/docs/en/api/errors), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors); the "do not retry" list is team advice.)

**8. Catching the broad exception first**

- *How to spot it:* `except anthropic.RateLimitError` appears above `except anthropic.EnforcedSpendLimitReachedError`, so the spend-cap branch never runs.
- *How to fix it:* order the `except` blocks from most specific to broadest. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**9. Reporting accuracy without cost**

- *How to spot it:* the results table has a pass-rate column and nothing else.
- *How to fix it:* add cost per task and latency from your 11.1 report to the same table. Compute cost from `message.usage` and the pricing page. (Team advice; [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**10. No cap on tool-level retries**

- *How to spot it:* a transcript shows the same tool called again and again after `is_error` results, and turns per trial climb.
- *How to fix it:* cap the number of tool errors per trial, and make the error message actionable so the model can correct itself. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**11. A fallback that hides the failure rate**

- *How to spot it:* the dashboard shows success, but there is no count of how often the fallback ran.
- *How to fix it:* count fallback triggers and report the fallback's accuracy and cost separately. (Team advice.)

**12. Leaving the default timeout in a loop**

- *How to spot it:* a single trial hangs for many minutes; latency p95 is far above the median.
- *How to fix it:* set `timeout` and `max_retries` together, on purpose. (Team advice; our arithmetic: attempts x timeout. The default timeout is 10 minutes per the [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python) page.)

**13. Forcing a tool with `tool_choice` to fix a wrong tool choice**

- *How to spot it:* a 400 error on Sonnet 5.5 or Opus 5.5 after setting `any` or `tool`; or cache reads on the message part of the prompt drop after a `tool_choice` change (tool definitions and the system prompt stay cached; [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)).
- *How to fix it:* use `auto` with a better description and strict tool use. Remember that changing `tool_choice` invalidates cached message blocks. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**Added 2026-11, deepening**

**14. Shouting in the prompt to fix under-triggering**

- *How to spot it:* a prompt line like "CRITICAL: You MUST use this tool", and now the tool is called when it should not be.
- *How to fix it:* soften it to "Use this tool when...". Newer models follow the system prompt more closely. ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))

**15. Using a prefilled assistant turn on a newer model**

- *How to spot it:* a 400 error after you end `messages` with an assistant turn, on Claude 4.6 or later.
- *How to fix it:* use structured outputs for format, or a user-message continuation. ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))

**16. Retrying a write tool without an idempotency key**

- *How to spot it:* duplicate orders, emails or rows after a timeout.
- *How to fix it:* a key made once per tool call, reused on retry, with the first result stored. (Team advice; [AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter), [Stripe](https://docs.stripe.com/api/idempotent_requests))

**17. Retries at every layer**

- *How to spot it:* one failure produces many calls in the logs, and an overload gets worse once clients retry.
- *How to fix it:* retry at one layer, add jitter and a retry budget. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**18. Catching only `RateLimitError` for a stream error**

- *How to spot it:* an overloaded error inside a stream escapes your handler.
- *How to fix it:* a mid-stream error carries the stream's 200 status or none, so check `e.type`. Also handle `httpx2.TransportError` for a silent drop. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**19. Resuming a stream that ended in a refusal, or inside a tool call**

- *How to spot it:* the resumed text is incoherent, or a tool call has broken JSON.
- *How to fix it:* discard a refused stream; restart a request that died inside a tool block, because tool use blocks cannot be partially recovered. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**20. Retrying an empty response unchanged**

- *How to spot it:* repeated 2 to 3 token answers with `end_turn`.
- *How to fix it:* change the request; do not add text blocks right after tool results. ([stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**21. Claiming a win from two overall percentages**

- *How to spot it:* "63% to 90%" with no error bar and no per-task view.
- *How to fix it:* compare per task as pairs, report the SEM and a 95% interval, and repeat the run. ([statistics article](https://www.anthropic.com/research/statistical-approach-to-model-evals); the use on 10 x 3 data is team advice.)

**22. An uncalibrated judge, or the model under test as judge**

- *How to spot it:* judge scores swing between runs, or nobody has compared them to human grades.
- *How to fix it:* a clear rubric, one dimension per judge, an "Unknown" option, a different model, and an agreement check on 20 to 30 hand-graded outputs. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**23. Firing every evaluation trial at once**

- *How to spot it:* a 429 with `error.details.error_code` equal to `ramp_limit_exceeded` while you are under your token limits.
- *How to fix it:* wait at least `retry-after`, start at a low rate, and raise it by at most one step per minute. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**24. Treating a `refusal` or `max_tokens` as a normal success**

- *How to spot it:* empty or cut-off output in a trial that no `except` block caught.
- *How to fix it:* check `stop_reason` on every response. (3.6b)

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your evaluation shows 60% of trials passing. Before you change the agent, what do you read, and what three causes other than "the agent is weak" must you rule out? What does a task at 0% across many trials usually mean?
2. A colleague raised `max_retries` from 2 to 5 to "improve accuracy". Explain what a retry can and cannot fix, which errors should never be retried and why, and what the change does to cost and latency in the worst case.
3. You rewrote one tool description and the pass rate rose. What else must be in your results table before you can call the change finished, where does the extra cost of a longer description come from, and why did you change only one thing?

**Added 2026-11, deepening**

4. A write tool timed out and your loop retried it. Explain how a double write can happen, what an idempotency key is, who makes it, and what the tool stores. Then say what could not be verified about the Messages API.
5. Describe the closed, open and half-open states of a circuit breaker, what you do while it is open, and how a retry budget differs from a breaker. Name one thing you must count so the fallback cannot hide the main failure rate.
6. Your change took the pass rate from 63% to 90% on 10 tasks x 3 trials. Explain what a paired comparison and a 95% interval add, why the interval may still be wide, and how you would check that an LLM judge, if you used one, can be trusted.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Demystifying evals for AI agents — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Writing tools for agents — https://www.anthropic.com/engineering/writing-tools-for-agents (read through a summarising fetch, not the raw text)
- Refusals and fallback — https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- Define tools — https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Handle tool calls — https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Strict tool use — https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Handle errors — https://platform.claude.com/docs/en/api/handle-errors
- Python SDK — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- Develop tests — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (only the first 100,000 of 151,306 characters were read)

Added 2026-11-27 (added 2026-11, deepening):

- Prompting best practices — https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices (read to about the first third)
- Rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Circuit Breaker pattern (Azure Architecture Center) — https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
- Timeouts, retries and backoff with jitter (AWS Builders' Library) — https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
- Idempotent requests (Stripe API docs, a pattern example, not Anthropic) — https://docs.stripe.com/api/idempotent_requests
- Adding error bars to evals (Anthropic Research) — https://www.anthropic.com/research/statistical-approach-to-model-evals (summarised fetch, no formulas)
- Structured outputs — https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Stop reason values — https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Streaming messages, Error recovery section — https://platform.claude.com/docs/en/build-with-claude/streaming
- Service Level Objectives (Google SRE book) — https://sre.google/sre-book/service-level-objectives/
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python (first 100,000 of 165,705 characters read)

**Not verified in this lesson's sources — check before relying on it**

- No code in this lesson has been run. All numbers in section 5 are made up for illustration.
- Refusals and fallback: the page's sections on client-side middleware, manual retry and naming your own fallback models were not read. No opened page describes automatic fallback on a 529 or timeout, or a human-handoff or cached-answer fallback for the Claude API; the circuit-breaker material is from Microsoft and AWS, and the ladder is team advice.
- The prompting page was read only to about its first third (thinking, agentic systems and hallucination reduction not read), and per-model prompting pages were not opened. The prompt-caching page was not opened.
- Which failures trigger the Agent SDK `fallback_model` option: not stated on the page.
- Whether the Messages API supports an idempotency key: not found on any opened page. The Stripe mechanics are Stripe's, shown as a pattern.
- The full `ErrorDetails` code list was not opened; only `enforced_spend_limit_reached` and `ramp_limit_exceeded` are confirmed. The Console pages for spend limits were not opened.
- The AWS article gives no jitter formula (it refers to another post that was not opened). Sample 6a's formula is our choice.
- Streaming: the "Error events" section and fine-grained tool streaming were not read.
- The statistics article was read as summarised sentences with no formulas. The `stdev / sqrt(n)` use in Sample 6h and the 10 x 3 advice are our application.
- The claim that the develop-tests samples use one model ID for both grader and generator comes from a fetch summary, not a raw read.
- CI gating mechanics (13.10) and alert configuration (13.8): no page opened. No source gives an alert threshold for fallback rate.
- Retry status of 402, 404 and 413: the pages give only fixes; "not retried by the SDK" is our reading of the SDK's retry list.
- The quotes and figures from "Writing tools for agents" were checked through a summarising fetch only. Its 72 and 206 token captions do not name Slack.
- The SDK page shows `Anthropic(timeout=...)`. Only the value 60.0 is the author's own choice; the lab checks that it works.
- The sources show `client.messages.count_tokens(model=..., messages=[...])` for counting tokens before sending. It does not show whether tool definitions can be included, so this lesson measures description cost from `message.usage` instead.
- Versions recorded on 2026-11-25: Python SDK `anthropic` 2.14.0, Python 3.10 or later, API version header `2026-10-21`. Prices are as shown on that date. Re-check all of them.
