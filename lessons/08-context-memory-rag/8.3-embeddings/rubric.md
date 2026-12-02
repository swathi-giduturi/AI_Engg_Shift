# 8.3 Rubric — grade your own exercise

Use this on your `faq_ranker.py`, `real_embedder.py` and `explanation.md` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_ranker.py` runs to the end and all 26 lines start with `PASS` | Run it |
| M2 | Documents are embedded with the role `"document"` and the question with the role `"query"` | Read every `embed` call; check 3a |
| M3 | The question goes in as a one-item list and the single vector is taken out | Read the query `embed` line; no `TypeError` from the fake |
| M4 | Results are sorted highest score first, and every row is returned, not only the winner | Checks 2a, 2b |
| M5 | Each row carries its score and its gap to the row above | Checks 2d, 2e |
| M6 | Vectors of different dimensions are refused with an error. No score is returned for them | Checks 1b, 4b |
| M7 | Document vectors are embedded once and reused from disk on later runs | Check 3e; second run of check 6 |
| M8 | The cache stores the model ID, and a different model ID or a different text list causes re-embedding | Checks 3d, 3g, 3h |
| M9 | Vectors are normalized before they are stored or scored | Checks 1c, 4a |
| M10 | `explain` gives the score and both gaps, and never gives a reason | Checks 5a to 5e |
| M11 | The key is read from the environment only. It is in no file, print, cache file or error text | Search your folder for the text `VOYAGE_API_KEY` and for any string passed to `Client(...)`. Open `faq_cache.json`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M12 | `explanation.md` exists and explains two ranks with the table, the gaps and a reading marked as your own | Read it against lesson section 3.7 |
| M13 (added 2026-11, deepening) | `check_ops.py` runs to the end and all 23 lines start with `PASS` | Run it (exercise part B) |
| M14 (added 2026-11, deepening) | `embed_all` refuses an over-length text, naming its index, before any `embed_batch` call | Checks 3e; read the order of the code |
| M15 (added 2026-11, deepening) | Only `RateLimitError` is retried, with a random wait up to `min(60, 2 ** n)`, a bounded number of attempts, and no wait after the last one | Checks 3c, 3d, 3f |
| M16 (added 2026-11, deepening) | Batches respect both the text cap and the token cap, keep order, and `estimate` returns the larger of the two request counts | Checks 1a, 1b, 2a to 2d |
| M17 (added 2026-11, deepening) | Stored vectors carry model ID, dimension and `input_type`, and a mismatch raises before any score is computed. A shared embedding space is accepted only when you pass it in | Checks 4a to 4e |
| M18 (added 2026-11, deepening) | `calibrate_cutoff` and `hit_rate_at_k` work as specified, and `calibrate_cutoff` refuses overlapping classes | Checks 5a to 5c, 6a to 6c |
| M19 (added 2026-11, deepening) | `model_choice.md` answers all three questions with numbers from your lab runs and states what you did not verify | Read it against lesson 3.10, 3.11 and 3.16 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 28 (Q1 to Q10 are part A, Q11 to Q14 were added 2026-11 for part B).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Embedder injected | No function in `faq_ranker.py` creates a client or loads a model. The real embedder is imported only inside the `__main__` block |
| Q2 | Error messages | Every `ValueError` says what went wrong and what to do next. None is just "invalid" |
| Q3 | Inputs left alone | `rank` and `normalize` return new lists and do not change the lists they were given (check 2f) |
| Q4 | One call for all documents | The documents go to `embed` in one call, not one call per text |
| Q5 | Cheap checks first | An empty question is refused before any `embed` call (check 4c) |
| Q6 | Cache robustness | A cache file that is damaged or not JSON leads to re-embedding, not a crash |
| Q7 | Missing key | On the hosted route, a missing key gives one clear line that names the variable. No traceback, no key. (Local route: score 2 if no key is used anywhere) |
| Q8 | The table | The script prints the query, every row, each score to 4 decimal places and each gap |
| Q9 | Honest wording | `explanation.md` uses real scores from your runs, names both neighbours, and never says a text ranked "because it contains" a word |
| Q10 | Readability | The maths, the cache, the flow and the report are separate functions, and each fits on one screen |
| Q11 (added 2026-11, deepening) | Caps as parameters | The 1,000-text, 128-batch and 320K-token numbers are parameters with defaults, not buried in the code, because they differ by model |
| Q12 (added 2026-11, deepening) | Injected slow parts | `sleep` and `embed_batch` are passed in, so no test waits or calls a service |
| Q13 (added 2026-11, deepening) | Useful errors in part B | Each `ValueError` names the index, model or numbers involved and says what to do next |
| Q14 (added 2026-11, deepening) | Honest decision note | `model_choice.md` says what k, how many questions and which model facts it relies on, and marks team advice as team advice |

**Reading your score:** 22 to 28 with all must-haves is a strong answer. 15 to 21: fix the zeros and re-run the checks. 14 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client or the model created inside `search` or `load_or_embed`? Then the ranking cannot be tested without a service or a model download.
- Does `faq_ranker.py` import `voyageai` or `sentence_transformers` at the top? Then the free checks need those packages.
- Is the model ID a string typed in two places, once for documents and once for the question? Two places can drift apart. One embedder object with one `model_id` cannot.
- Is the model ID stored with the vectors? Without it, nobody can tell which model a cache file belongs to.
- Is scoring mixed into printing? Then the ranked rows cannot be reused by other code, such as `explain`.
- Does `explain` compute scores again, or does it read them from the rows? There should be one place where a score is computed.
- Would the code still work if the embedder returned vectors that are not length 1? If not, it depends on a property of one provider.
- (added 2026-11, deepening) Is there one place that decides how a long text is handled, or do callers each hope the service truncates? Silent truncation is a design gap, not only a bug.
- (added 2026-11, deepening) Is the model ID, dimension and `input_type` stored with every vector, so that a model switch can be done as a build-beside-and-compare migration? Without them, a mixed index cannot be detected.
- (added 2026-11, deepening) Is the relevance cutoff tied to the model that produced the scores, or a global constant? A global constant breaks on the next model change.
- (added 2026-11, deepening) Does model choice rest on a leaderboard number alone, or on hit rate at k on your own questions, with an adversarial set?

### Code

- The roles are swapped, or `"document"` is used for both. This runs with a real service and gives no error.
- The question passed as a bare string, or the list of vectors used as if it were one vector.
- A `zip`-based `dot` with no length check. It returns a number for vectors of different dimensions.
- Sorted lowest first, or only the top row returned.
- `texts.sort()` or `doc_vecs.sort()` used, which changes the caller's lists and breaks the link between text `i` and vector `i`.
- `gap_above` computed as "this minus the one above", which gives negative gaps.
- The cache checked for the model ID but not for the texts, or the other way round.
- The cache written before normalizing and read without normalizing, so a cached run and a fresh run score differently.
- `explain` fails at position 1 or at the last position, where one neighbour is missing.
- `normalize` divides by zero for a vector of length 0.
- Numbers from a local model written to JSON without converting them to plain floats first.
- (added 2026-11, deepening) Retrying every exception, so that a bad input is retried six times. Only a 429 is a "try again" error.
- (added 2026-11, deepening) Sleeping after the last failed attempt, or retrying with no random part so that many clients retry together.
- (added 2026-11, deepening) Batching by text count only, so that long texts break the token cap, or by token count only, so that short texts break the 1,000-text cap.
- (added 2026-11, deepening) Rounding down in the request count (use a ceiling), or reporting a cost with no stated price and date.
- (added 2026-11, deepening) A cutoff function that returns a number when the relevant and irrelevant scores overlap.
- (added 2026-11, deepening) A hit rate that divides by zero on an empty set, or counts a missing right id as a hit.

### Security

- The key in a file, a print, the cache file, a trace line or an error message.
- `voyageai.Client(api_key="...")` with a key typed into the code. Use `voyageai.Client()` and the environment variable.
- A missing key that produces a long traceback. Read it: does any line show a secret or a full request?
- The cache file holds the document texts in plain form. Here they are synthetic. Ask yourself: if these were real internal documents, who can read that file, and is it kept out of any shared folder?
- On the hosted route, every text you embed is sent to an outside service. That is fine for synthetic FAQ entries. Note it as a question to ask before embedding real customer data.
- The question is user input. Is it checked for being empty before it is sent anywhere? Is it ever written to a log? A customer's question can contain personal details.
- (added 2026-11, deepening) Does a failed or retried request log the request body? Retry logs can copy document text or headers into log files. Log counts and status codes, not texts and not the `Authorization` header.
- (added 2026-11, deepening) A relevance cutoff is a security-relevant control when it decides which documents a user may see passed to a model. A cutoff that silently loosens after a model switch can let in documents that should not be shown. Ask who reviews a cutoff change.
- (added 2026-11, deepening) A mixed index (vectors from two models) fails silently. Treat the stored model ID as an integrity check, not a label.
- (added 2026-11, deepening) Evaluation sets built from real customer questions are personal data. Use synthetic or cleared examples, as this exercise does.

### Performance (cost and speed)

- Documents embedded on every run. On the hosted route each run is billed for texts that did not change.
- One `embed` call per document, where one call takes the whole list.
- The question embedded before the input checks, so a bad question still costs a request.
- The cache thrown away when it did not need to be, for example because the comparison of texts fails on something unimportant.
- A pure-Python dot product is fine for six texts. Say at what point you would switch to `np.dot` over all document vectors at once, as the official quickstart does.
- Six vectors of 1024 numbers in a JSON file is small. What would a million be? Name the two settings from the lesson that cut storage (`output_dimension` and `output_dtype`), and what each gives up.
- No record of tokens used. The raw HTTP response reports `usage.total_tokens`. Say where you would log it.
- (added 2026-11, deepening) For 50,000 chunks of 300 tokens, can you say the token total, the cost at a stated price, the fewest requests and which cap sets that number? (15 million tokens, $0.90 at $0.06 per million, 50 requests set by the text cap.)
- (added 2026-11, deepening) Which limit binds for your job: requests per minute or tokens per minute? A greedy token-capped batch can send tokens faster than the per-minute token limit allows even when requests are few.
- (added 2026-11, deepening) Is a text cache keyed by a hash of (model, text), so that unchanged text is never paid for twice, including after a partial failure of a bulk job?
- (added 2026-11, deepening) Is the evaluation set big enough to tell two models apart? Four questions cannot. Name how many you would use and why.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_ranker.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
