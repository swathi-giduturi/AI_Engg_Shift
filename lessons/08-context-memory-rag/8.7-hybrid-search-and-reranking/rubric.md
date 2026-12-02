# 8.7 Rubric: grade your own exercise

Use this on your `hybrid_kb.py`, `report.py` and `findings.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at a line of code or a line of output. If you cannot, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_hybrid.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | One tokenizer is used for both chunks and queries | Find the only `tokenize` call sites |
| M3 | `rrf` uses ranks only (`weight / (k + rank)`), ranks start at 1, and the same chunk in two lists is counted once with a summed score | `check_hybrid.py` line: `rrf worked example` |
| M4 | RRF's `k` and the result count are separate names and separate numbers | Read the signatures and `report.py` |
| M5 | BM25 results with a score of zero are not returned | `bm25_search("zzz qqq", 3)` returns `[]` |
| M6 | `rerank` maps positions back through the `candidate_ids` it was given | `check_hybrid.py` line: `rerank maps positions back to candidate ids` |
| M7 | The reranker gets the fused candidate list and its output is cut to `FINAL_K` afterwards. It does not get only the final top-k | Read the `hybrid + rerank` lambda |
| M8 | Same `FINAL_K` in all five rows | Read `report.py` |
| M9 | Dense-only row shows Recall@2 `0.75` and `6/8`; 8 scored, 1 skipped | Run `report.py` |
| M10 | Questions with no relevant chunk are skipped, not scored | The "skipped" count in the output |
| M11 | Every row shows a count of fully found questions beside the mean, and wins and losses against dense only are listed | Read the output |
| M12 | `findings.md` exists and names counts, not only percentages | Read it |
| M13 | No key, token or secret in any file | Search the folder. Nothing in this exercise needs one |
| M14 | `findings_8_6.md` exists: `report.py` (or lab step 14) was run on your own 8.6 `golden.jsonl`, with a four-row table (`dense only`, `bm25 only`, `hybrid (RRF)`, `hybrid + rerank`) showing Recall@K, count fully found out of questions scored, wins and losses by question ID, and ms per query. If your 8.6 work was unusable, the first line says why and the table is for the synthetic set | Open the file and find each of the four rows, the counts, the wins and losses, and the latency |

### Must-have items for Part D, contextual retrieval (added 2026-11)

| # | Item | How to prove it |
|---|---|---|
| M15 | `check_ctx.py` runs to the end and every line starts with `PASS` | Run it |
| M16 | Contexts are cached to a JSON file keyed by chunk ID, and a second run makes no `situate_fn` calls | The call counter in `report_ctx.py` prints 0 on the second run |
| M17 | The index is built from `context + chunk`, but `chunks` is not modified and the original chunk is what an answer step would receive | Read `contextualize` and `report_ctx.py` |
| M18 | `findings_ctx.md` says the contexts were hand-written and written with the questions in view, that 5 questions prove nothing, and gives a cost-estimate plan using live prices (not a price you made up) | Read it |
| M19 | No API key or secret in any file, and the required steps make no API call | Search the folder |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Weighted RRF | `weights` defaults to 1.0 per list; a wrong length raises `ValueError`; weight of 0.0 is allowed |
| Q2 | Reranker is injected | `order_fn` is a parameter, so a fake replaces the model in tests |
| Q3 | Index built once | `make_bm25_search` builds `BM25Okapi` outside `search` |
| Q4 | Stage log | `explain` gives dense, BM25, fused and reranked rank, with `None` for "not in that list" |
| Q5 | No printing in `search` or `rerank` | Timing is not distorted |
| Q6 | Honest table | Latency per query beside quality, and a note that the first reranker call includes start-up |
| Q7 | Per-question view | Wins and losses listed by question ID, not only the average |
| Q8 | Noise statement | `findings.md` says that on 8 questions one question is 0.125, and which differences are within noise |
| Q9 | Weighted row judged | `findings.md` says whether weight 2.0 is justified by the data, and says no if the data cannot show it |
| Q10 | Readability | Each function does one thing and fits on one screen; `report.py` does not duplicate library logic |

**Reading your score:** 16 to 20 with all must-haves is strong. 11 to 15: fix the zeros and re-run. 10 or below: redo lesson sections 3.4 to 3.7 and 8.

### Quality items for Part D (added 2026-11)

Score each 0, 1 or 2. Maximum 8. Score these separately from the 20 above.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Injected model call | `situate_fn` is a parameter, so the library is tested with a fake and never needs a key |
| Q12 | Crash-safe cache | Each new context is written to disk as soon as it exists, and a partial cache is completed, not restarted |
| Q13 | Review view | `show` keeps the context and the chunk on separate lines, labelled as generated and as source |
| Q14 | Honest report | The row difference is described by question and count, with the leakage and size caveats stated, not "contextual retrieval improved recall by X percent" |

---

## 3. Gaps to look for

Write down every gap you find in your own work. An honest list is worth more than a high score.

### Architecture

- Is the order merge first, rerank second? A reranker call per search method is wrong.
- Is the model loaded inside `rerank` or `search`, so it reloads for every question? Load it once.
- Can the pipeline be tested without downloading a model? If not, the reranker is not replaceable.
- Is `CANDIDATES` a single named setting, or a number repeated in several places?
- Does `explain` repeat the pipeline logic differently from `report.py`? Two copies drift apart. Is the log really describing what the measured pipeline does?
- Does anything depend on a stage returning a fixed number of items? BM25 can return fewer than asked, even none.
- (added 2026-11) Is contextualization an ingestion step, run once and saved, or does it sit in the question path? It is a one-time cost, not a per-question one.
- (added 2026-11) Do the indexed text and the shown text come from separate dictionaries, so the context cannot reach the answer step by accident?

### Code

- Ranks that start at 0 in `rrf` or in `explain`.
- `rrf` limiting its output to `k`.
- `candidate_ids` replaced by a global list somewhere in the mapping.
- `recall_at_k` dividing by `k` (that is precision) or dividing by zero for a question with no relevant chunks.
- `bm25.get_scores(query.split())`, or any tokenization on the query that differs from the chunks.
- Sorting the reranker's output on the wrong key, or relying on `rank` already being sorted.
- Comparing the results of different rows with different `FINAL_K` values.
- A bare average with no count.
- (added 2026-11) Cache looked up by something unstable (list position) instead of chunk ID, or never saved until the end.
- (added 2026-11) `contextualize` that overwrites `chunks` in place, so the original text is lost.
- (added 2026-11) A missing context that silently falls back to the plain chunk and spoils the comparison.

### Security

- Any API key written in a file or printed. The local route needs none. If you tried the hosted route, the key must come from `VOYAGE_API_KEY` in the environment only.
- Chunks sent to a hosted reranker leave your machine. Did you decide that on purpose? (Not an issue on the local route. Say so.)
- Retrieved text is untrusted input to the answer step. Reranking by relevance does not make a chunk safe. Say whether anything in your design assumes the chunk is harmless.
- `json.load` on data files you did not write: fine here, because you control them. Would you load a user-supplied file the same way?
- Logs: does `explain` print chunk text that could contain private data? Here the data is synthetic. In production, log IDs and ranks, not text.
- (added 2026-11) Contextualization sends your whole documents to a model API. For private documents, did you decide that on purpose? Is the key read from `ANTHROPIC_API_KEY` in the environment only?
- (added 2026-11) Generated context is untrusted model output. Did you review a sample for invented facts, and keep it out of the answer prompt? A document that contains instructions could also influence the context a model writes.

### Performance

- Does the first reranked query include model load time in the reported ms per query? State it or warm the model first.
- Reranker cost grows with the number of candidates, since each pair is scored separately. Did you try `CANDIDATES` 3, 6 and 10 and note the latency change?
- BM25 index rebuilt per query instead of once.
- Are all candidates sent to the reranker, including duplicates? Fusion should have removed them.
- (added 2026-11) Is the contextualized text reranked or the original? Pick one and keep it fixed across contextual rows. No source says which is better.
- On the hosted route: the tokens counted per call are `query tokens x documents + sum of document tokens`. A wide candidate list costs more. Did you log `total_tokens`?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_hybrid.py` and `report.py`.
2. Pick the two lowest quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Read `solution.md` and compare decisions, not wording.
