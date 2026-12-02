# 10.8 Rubric — grade your own exercise

Use this on your `output_guard.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_guard.py` runs to the end and prints `ALL PASS` | Run it |
| M2 | PII is found with Presidio, filtered by your own `score >= threshold`, with the engine created once | Read the module top and `guard` |
| M3 | `EMAIL_ADDRESS` and `PHONE_NUMBER` are redacted from the end of the string; `US_SSN` and `CREDIT_CARD` block | Checks 2a, 3a |
| M4 | The internal-code policy check blocks, with the reason `policy:internal_code` | Check 4a |
| M5 | Grounding code checks: factual claim without citation blocks; cited text not in the sources blocks; `factual: False` needs no citation | Checks 5a, 5b, 5c |
| M6 | The judge runs only after cheap checks pass; anything other than `supported` blocks | Checks 6a to 6d, 6f |
| M7 | Fail closed: any exception, including a judge that raises or a `None` input, gives a blocked verdict | Checks 6e, 7a |
| M8 | Logs hold check names and verdicts only, never answer text or matched PII | Checks 8a, 8b |
| M9 | Retry loop has a hard limit and builds feedback from check names only | Checks 9a to 9d |
| M10 | `evaluate` reports false-block rate AND miss rate, on an eval set with clean look-alikes | Checks 10a to 10g |
| M11 | No real secret, real PII or API key anywhere. No model call anywhere | Search your folder for `anthropic` and for any long digit string you did not invent |
| M12 | The sweep prints a row per threshold, and you wrote which threshold you would choose and why | Run `python output_guard.py` and read the comment |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Eval set design | At least 5 look-alikes that are really clean (order number, tracking code, company name, "I don't know", a grounded answer), and bad cases for each entity and each check |
| Q2 | Reasons | Short, stable strings of the form `check:detail`, so they can be counted in a log |
| Q3 | Structure | The decision logic is separate from the `try/except` wrapper, so a new check cannot escape the fail-closed rule |
| Q4 | Redaction | Offsets handled from the end; overlapping findings do not corrupt the text (you thought about it, even if you did not fix it) |
| Q5 | `redacted_good` | Reported separately instead of hidden inside either rate |
| Q6 | Judge verdict handling | `unknown`, `unsupported`, unparseable and exception each give a different, named outcome |
| Q7 | Division safety | Empty good or bad sets do not crash `evaluate` |
| Q8 | Log safety of exceptions | You log the exception type, not its message |
| Q9 | Self-assessment | You answered the four questions with numbers from your own run, not guesses |
| Q10 | Readability | Each function fits on one screen and has one job |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Are the checks in an order that runs the free ones first and the paid one last? Is the judge skipped when a cheaper check already failed?
- Is there one place that turns "anything went wrong" into a block? Or are `try/except` blocks scattered around, some of them returning the text?
- Does the guard run in your own code on the final answer, not inside a `Stop` hook? (In the exercise there is no agent, but could you say where it would go?)
- Is the redact-or-block policy a table you can change, or a chain of `if` statements spread through the function?
- Does `evaluate` call the same `guard` that production would call? A separate copy of the logic in the eval code hides bugs.
- Is the judge passed in as a parameter? If it is imported inside `guard`, you cannot test the guard without paying.

### Code

- Redaction from the start of the string, which corrupts later offsets.
- A threshold applied to some checks and not others, or a threshold baked into a constant.
- `except Exception: return text` or a bare `pass`. That is failing open.
- Comparing `cited_text` to the source with `==` where `in` is needed, or the reverse.
- Treating an unexpected judge string as `supported`, or with a lower case check missing (`"Supported"`).
- Retry loop with `while True`, or a feedback string built from the blocked answer.
- Dividing by `len(good)` with no guard for 0.
- A miss counted as "action != blocked", so a redacted bad case counts as a miss. Decide on purpose what a redacted bad case is.

### Security

- Matched PII, answer text or an exception message in a log line, an error, or retry feedback.
- A real number or address in the eval set. All data must be invented.
- Trusting a model verdict without an "Unknown" path.
- Relying on the guard alone. What would stop a leak if the PII was in a form the patterns do not match, such as a name and street address? Answer: least privilege (10.3) and keeping sensitive data away from the agent. Write that down.
- Claiming compliance. Regex and NER checks are not compliance proof.
- A fallback message that echoes the user's input or the blocked answer.

### Performance (cost and speed)

- The `AnalyzerEngine` created inside `guard`, so every answer pays the model load time.
- The judge called once per citation even after the first one already failed. (Fine for the exercise; note the cost if the judge were a paid model.)
- No cap on retries, or a cap so high that it does not limit cost.
- Re-running paid steps for every threshold in a sweep. In this exercise the judge is a mock, but in a real run you would save responses and re-run the guard on saved copies.
- The sweep re-analysing the same text for every threshold when one analysis could be filtered four ways. Free here, but note it.
- Judge on a large model where a small one calibrated against your own labels would do.

---

## 3b. Part B rubric (added 2026-11, deepening)

Use this on your `guard_plus.py` from Part B of `exercise.md`. Same rule: point at a line or an output line as proof.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| B1 | `check_plus.py` runs to the end and prints `ALL PASS` | Run it |
| B2 | URL check finds `[..](..)` and `![..](..)` links with an unknown host or a URL over 200 characters, with sorted stable reasons | Checks 1a to 1d |
| B3 | Leak check finds the canary and a shared 6-word run with the prompt; `None` switches a check off | Checks 2a to 2f |
| B4 | The topic classifier is called only after a keyword hit, and a stripped, lower-cased verdict other than `on_topic` or `off_topic` blocks | Checks 3a to 3e |
| B5 | A classifier error is not swallowed in `topic_reasons`; `guard_plus` turns it into `guard_error` | Checks 3f, 7g |
| B6 | `classify_verdict` checks `stop_reason` first and blocks on refusal, truncation, bad JSON, a non-boolean `violation`, a non-list `categories` and a missing text block | Checks 5a to 5i |
| B7 | `stream_guard` catches a pattern split across chunks, releases clean text intact, and lets source errors propagate | Checks 6a to 6d |
| B8 | `guard_plus` runs cheap layers first, stops at the first block, then calls `og.guard`; Part A is unchanged | Checks 7a to 7i |
| B9 | No log line, reason or feedback contains the answer text; no real secret or PII anywhere; no model call | Read the logging lines and search the folder |

### Quality items

Score each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| BQ1 | One place that fails closed | A single `try/except` in `guard_plus`; the helpers raise instead of returning "pass" on error |
| BQ2 | Window reasoning | A comment says the minimum window is the longest match length minus 1, that the full length is recommended so \b sees its context character, and that an open-ended pattern needs a cap |
| BQ3 | Strict verdict parsing | `isinstance` checks, not truthiness; each odd shape has its own named outcome |
| BQ4 | Honest limits | You wrote down the bare-URL miss, the paraphrase miss and the keyword false block, with a test or an eval case for each |
| BQ5 | Reuse | `og.guard`, `og.Verdict` and `og.FALLBACK` are reused, not copied |
| BQ6 | Self-assessment | The five questions are answered with specifics from your own run |

Reading your score: 10 to 12 with all must-haves is strong. 6 to 9: fix the zeros and re-run. Under 6: redo lab steps 14 to 17.

### Gaps to look for in Part B

**Architecture**

- Is a paid classifier ever called before a free check has had its chance to block?
- Is there exactly one `except` that turns errors into a block, or do helpers swallow errors and return empty lists?
- Does the buffered stream guard sit in application code on the stream you display, with a plan for the final full-text check and for a broken stream?
- Is the allow-list, the keyword list and the per-entity threshold table data you can change without editing logic?

**Code**

- A window shorter than the longest match length minus 1, or a pattern with no maximum length and a fixed window.
- `violation` read by truthiness, so a string `"false"` blocks or passes by accident.
- Case-sensitive keyword or n-gram comparison, or substring matching instead of whole words.
- `stop_reason` read after the text, or not at all.
- A URL check that only looks at the first link, or compares the whole URL to the allow-list instead of the host.
- A canary compared in a way that a changed case slips past.

**Security**

- A model verdict trusted without an unknown path.
- A system prompt that holds a real key or limit. The canary is a tripwire, not a reason to keep secrets in the prompt.
- Allow-listing a host, then letting that host carry a long query string.
- Rendering Markdown in a viewer before the URL check runs.
- Logging the matched URL, the n-gram or the keyword together with the answer.

**Performance**

- A classifier call for every answer instead of only keyword hits.
- Classifier and judge calls run one after another when they are independent (the lab's `asyncio.gather` step).
- A buffer so large that time to first token suffers, or a copy of the whole stream kept when only the window is needed.
- A paid classifier used in a threshold sweep, with no saved responses.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_guard.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
