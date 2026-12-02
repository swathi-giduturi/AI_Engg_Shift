# 15.1 Rubric — grade your own exercise

Use this on your `bedrock_preflight.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_exercise.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | A bearer token wins over AWS keys, and an empty variable counts as not set | Checks 1a, 1c |
| M3 | No error message or return value contains the value of an environment variable | Checks 1e, 1f; search your file for f-strings that use `env[...]` |
| M4 | The `ANTHROPIC_API_KEY` case gives a message saying the Bedrock clients do not use it | Check 1e |
| M5 | Region order is explicit argument, then `AWS_REGION`, then `AWS_DEFAULT_REGION`; none raises | Checks 2a to 2e |
| M6 | The model ID gets the `anthropic.` prefix once, and runtime profile IDs are rejected | Checks 3a to 3d |
| M7 | `audit_features` returns findings only for unsupported features, in input order, and raises on unknown names | Checks 4a, 4b, 4f, 4g |
| M8 | `is_allowed` is default deny, and an explicit deny beats an allow, including the condition case | Checks 5b, 5c, 5e |
| M9 | `build_client` fails before building the client when credentials or Region are missing, and passes only `aws_region` | Checks 6b, 6d, 6e |
| M10 | Standard library only, no network, no file access, no `os.environ` read of a real secret | Read your imports |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Error messages | Each says what is missing and what to set. None is only "invalid" or "error" |
| Q2 | Actions in findings | Different features have different actions. The ones for `web_search`, `web_fetch` and `fallbacks_parameter` match the lesson |
| Q3 | Single source of truth | Supported and unsupported feature names live in one data structure each, not in an `if` chain |
| Q4 | Pure functions | Every function takes its inputs as arguments. Nothing is read from global state |
| Q5 | Naming | Names say what they do (`resolve_...`, `audit_...`, `is_allowed`) and match the lesson's terms |
| Q6 | Order of checks | Credentials, then Region, then construction. The order is the same as the lesson's steps and is easy to see |
| Q7 | Prefix check | Uses `startswith` on the whole ID, not a substring search |
| Q8 | Extra tests | You added at least two checks of your own (for example a Region set to an empty string, a statement with two actions) |
| Q9 | Honest limits | You wrote down what the module cannot prove (model access, real IAM) |
| Q10 | Readability | Each function fits on one screen and has one job |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3.4 to 3.9 before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Does the module claim more than it can know? It checks setup. It cannot prove that model access is on in the console, or that IAM allows the call. Does your docstring or notes say so?
- Is the feature list a hidden rule inside code, or a table you can read and update when the docs change? The docs say the gaps are moving.
- Does `build_client` do its checks in an order that leaves no half-built client?
- Does the module depend on one route? The lesson names two endpoints. Which parts of your module (model ID, IAM action, client class) are mantle-only, and is that clear in the names?
- If the sources disagree (the lesson flags two places), does your module pick one silently? Say where it does.

### Code

- A bare `os.environ` read inside a function, which makes the tests need real variables.
- `env.get(name) is not None` where an empty string should count as unset.
- `"anthropic." in model_id` instead of `startswith`, which accepts `us.anthropic.x` as a mantle ID.
- Returning `[]` for an unknown feature name instead of raising.
- A `Deny` checked after an `Allow` has already returned `True`.
- Condition checked with `==` against `None` by accident, so a statement with a condition applies to requests that carry no token type.
- Mutating the `statements` list or the `env` dictionary that the caller passed in.
- Catching `Exception` and returning `False`, which hides a bug.

### Security

- Any exception text or log that includes a token, a key or a secret. This is the most important item. Re-read each `raise` and `f"..."`.
- Passing a token to the client constructor. The SDK finds credentials itself. Moving a secret through your own code adds a place for it to leak.
- A default that allows. `is_allowed` must return `False` when no statement applies.
- Treating a long-term bearer token like a short-term one. The lesson says long-term tokens are for exploration only and can be blocked by a Deny.
- Real secrets in your test data. All values in the check script are synthetic. Keep it that way.

### Performance

This module has little performance to tune, so look for reasoning about cost and limits instead.

- Is any check done by calling the model or the network? None should be. Each wasted call costs money.
- Does the module help you avoid a paid failed call, for example by catching a missing Region or a runtime-profile ID before the request?
- Does it help you plan quotas? The mantle default is 2 million input tokens per minute. For requests per minute the sources conflict: Anthropic's page says AWS enforces an RPM limit, while the AWS mantle quotas page says mantle enforces no RPM quota and throttles only on input and output tokens per minute. Check Service Quotas in your account. On mantle, input tokens plus `max_tokens` are also checked against input TPM at admission (the unused part is returned afterwards). Is that in your notes anywhere, even though the module does not use it?
- Do the feature findings let you see an expensive redesign early, before you build on Bedrock?

---

## 3B. Part B items and gaps (added 2026-11, deepening)

Use these on `bedrock_ops.py` from Part B of `exercise.md`.

**Must-have items.** All must be met.

| # | Item | How to prove it |
|---|---|---|
| M11 | `check_ops.py` runs to the end and every line starts with `PASS` | Run it |
| M12 | `quota_charge` reproduces AWS's worked example (36,000 start and 9,000 final at `max_tokens` 32,000, and 5,250 and 9,000 at 1,250), and cache reads never count | Checks 7a to 7c, 7e |
| M13 | `triage_error` decides from `Error.Code` only. The word "throttled" in the text of an `AccessDeniedException` does not make it a retry | Checks 9a, 9d, 9h |

**Quality items.** Score each 0, 1 or 2. Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Silent failures are visible | `cache_status` returns `"not_cached"` for a checkpoint that wrote and read nothing, not just "ok" |
| Q12 | Audit counts the right thing | `count_invocations` counts only `AwsApiCall` and takes the event source as an argument, so runtime and mantle both work |
| Q13 | Fail early with a useful message | `cache_control_for` and `quota_charge` raise `ValueError` with a message that says what to change |
| Q14 | Honest about what is assumed | A comment or note marks the reading of the burndown example, and the table of error codes is named as the lesson's list, not all of AWS |

**Gaps to look for, by heading**

*Architecture*

- Does any function assume one endpoint? The log counting and cache field names differ between runtime and mantle. Is the endpoint an argument, or hidden?
- Where do retries live? If your design has the SDK retrying and your own loop retrying, say which layer you would switch off.
- Does your design treat the quota pool, the log type and the Guardrails support as part of the endpoint choice, made once, up front?
- Where do you record items the sources leave open (mantle model-ARN format, cross-account access, automatic caching, RPM on mantle)?

*Code*

- `if "throttl" in str(error)`, or any use of `.Message` in a decision.
- Counting every event with a Bedrock source, which double counts streaming calls.
- Returning `"retry"` for unknown codes.
- Putting `ttl` in the dictionary for every model, or setting `ttl` to `"5m"` to be safe.
- Treating `inputTokens` as the total on Converse. With caching it excludes cached tokens.
- Integer division or rounding on burndown 2.5 that changes the result.

*Security*

- Logging whole error objects or request bodies. Invocation logs and error dumps can contain prompts. Log the code, status and `RequestId`.
- Any secret placed in a `metadata` field. On mantle it is logged verbatim in CloudTrail.
- Retrying a 403 in a loop, which hides a permission problem and can trigger alerts.
- A "retry" decision on `AccessDeniedException` because an expired temporary credential looks like a throttle. The right action is to check expiry first, then IAM and SCPs.

*Performance*

- Does your quota estimate use `max_tokens` at the start? Oversized `max_tokens` lowers concurrency without lowering your bill.
- Do you see that stacked retries multiply requests and reserve `max_tokens` again each time?
- Does your cache check let you notice a prefix under the minimum, which costs you the full input price for nothing?
- Did you note that cache reads do not count against the quota but cache writes do, and that cross-Region traffic can cause more writes?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_exercise.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
