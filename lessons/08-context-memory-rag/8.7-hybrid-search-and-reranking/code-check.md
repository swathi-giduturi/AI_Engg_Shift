# Code check: 8.7 Hybrid search and reranking

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project virtual environment in the scratchpad `coderun/.venv`)
- **Folder checked:** `lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/` (read-only, except this file)
- **Files written for the run:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.7-hybrid-search-and-reranking/`
- **No API key was set. No API call was made. LIVE samples were NOT executed.** Only `py_compile` and import-name checks were run on them.
- **Packages missing from the venv:** `sentence-transformers` and `voyageai`. Anything that needs them is SKIPPED. The cross-encoder model cache was also empty, so `HF_HUB_OFFLINE=1` was set for every run that loads a reranker.

## Summary

| Measure | Count |
|---|---|
| Python samples found | 22 (2 lesson fragments not counted, see below) |
| Ran offline and passed | 13 |
| Failed | 0 |
| LIVE, syntax and import names checked | 2 |
| Skipped (missing package) | 7 |

## Samples

Result key: **PASS** = ran and matched what the text says. **SYNTAX OK** = LIVE, not executed. **SKIPPED** = not run, reason given.

| # | Source (file, section) | Class | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 4 (`hybrid_lab.py` first version) | OFFLINE | PASS | Prints `['c06']`, `['c04','c03','c08']` (no c17), `['c05','c04','c12']` (no c11). Matches the lab's predictions. |
| 2 | lab.md, Step 5 (`rrf`) | OFFLINE | PASS | Prints `['c3','c2','c1','c4']`, the lab's worked example. |
| 3 | lab.md, Steps 6 to 8 and 11 (cumulative, reranker removed) | OFFLINE | PASS | 14 scored, 1 skipped. Dense `recall@3=0.68`, `9/14`. Fused top 1 for q01, q02, q03 is c06, c11, c13. BM25 alone `0.75` (10/14). Hybrid `0.86` (12/14). BM25 misses q06, q10 and q13, and half of q09. The lab predicted only q06 and q10. Observation, not a code fault. |
| 4 | lab.md, Steps 9, 10 and 12 (full `hybrid_lab.py` with CrossEncoder, `trace`) | OFFLINE (needs model) | SKIPPED | `ModuleNotFoundError: No module named 'sentence_transformers'`. Reranker rows, `trace` and the four-row table were not produced. |
| 5 | lab.md, Steps 17 and 18 (`ctx_lab.py`) | OFFLINE | PASS | Plain BM25 `2/5` at top-1 (x1 returns r1, x3 returns t3, x4 misses). Contextual BM25 `5/5`. Answer-step printouts match. The lab asked for no quoted numbers, and this result is the mechanism only. |
| 6 | lab.md, Step 15 (`voyage_lab_step15.py`, optional hosted reranker) | LIVE | SKIPPED | `py_compile` passed (syntax OK). The name check needs `voyageai`, which is not installed: `ModuleNotFoundError: No module named 'voyageai'`. Not executed. |
| 7 | lab.md, Step 19 (`ctx_real.py`, optional Claude calls) | LIVE | SYNTAX OK | Not executed. `py_compile` passed. `from anthropic import Anthropic` works. `Usage` has `cache_creation_input_tokens` and `cache_read_input_tokens`. |
| 8 | lesson.md, Part 1 (BM25 snippet) | OFFLINE | PASS | Prints `['c2']`. |
| 9 | lesson.md, Part 2 (RRF snippet) | OFFLINE | PASS | Prints `['c3','c2','c1','c4']`, as the comment says. |
| 10 | lesson.md, Part 3 (CrossEncoder reranker, with Parts 1 to 3 in one file) | OFFLINE (needs model) | SKIPPED | `ModuleNotFoundError: No module named 'sentence_transformers'`. |
| 11 | lesson.md, Part 3 optional (Voyage `rerank_voyage`) | LIVE | SKIPPED | `py_compile` passed. Name check not possible: `voyageai` not installed. Not executed. The code is identical to lab Step 15 (checked as a separate file). |
| 12 | lesson.md, Part 5 (`situate_context` cache, Claude call) | LIVE | SYNTAX OK | Not executed. `py_compile` passed. Anthropic names and Usage fields checked as in #7. |
| 13 | lesson.md, Part 4 (four-row harness) | FRAGMENT | not counted | Needs `dense_search`, `golden` and `rerank` defined earlier. Its logic is what lab Steps 7 to 10 run, and the rerank row there is blocked by the missing package (#4). |
| 14 | lesson.md, Part 5 use-contexts sketch | FRAGMENT | not counted | Needs `doc_of`, `chunks`, `tokenize` and `BM25Okapi` from elsewhere. |
| 15 | exercise.md, `check_hybrid.py` (run against solution.md `hybrid_kb.py`) | OFFLINE | PASS | 16 of 16 lines start with PASS. The solution module was used because the learner's own `hybrid_kb.py` does not exist in this folder. |
| 16 | exercise.md, `check_ctx.py` (run against solution.md `contextual_kb.py`) | OFFLINE | PASS | 11 of 11 lines start with PASS. |
| 17 | solution.md, Part A `hybrid_kb.py` (module) | OFFLINE | PASS | Imports cleanly. Exercised by #15 and #20. |
| 18 | solution.md, Part B `report.py` | OFFLINE (needs model) | SKIPPED | `ModuleNotFoundError: No module named 'sentence_transformers'` at `cross_encoder_order_fn()`. Sanity line checked with a fake reranker (see Notes): `dense only recall@2=0.75, full 6/8`, and `8 questions scored, 1 skipped`, both as the exercise states. The reranker rows from the fake are not meaningful. |
| 19 | solution.md, Part D `contextual_kb.py` (module) | OFFLINE | PASS | Imports cleanly. Exercised by #16 and #20. |
| 20 | solution.md, Part D `report_ctx.py` | OFFLINE | PASS | Run 1: `situate_fn calls this run: 5`. Run 2: `0`. Plain BM25 `recall@1=0.40`, `2/5` (found k3, k5). Contextual `1.00`, `5/5`. Matches the expected cache behaviour. |
| 21 | debug.md, `debug_hybrid.py` (as written, broken) | OFFLINE (needs model) | SKIPPED | `ModuleNotFoundError: No module named 'sentence_transformers'` on the real run. With a fake reranker (see Notes): symptom 1 reproduced (BM25 returns nothing for d1, recall 0.0). Symptom 2 reproduced (rerank row `0.25` against hybrid `0.75`). Symptom 3 could not be checked: the fake reranker's reversed order makes that row meaningless. |
| 22 | solution.md, Part 2 fixes applied (`debug_hybrid_fixed.py`) | OFFLINE (needs model) | SKIPPED | Same missing-package error on the real run. With a fake reranker: runs clean. `bm25_search("What does TS-999 mean?", 3)` returns `['c2']`. Every ID from the rerank path is in the candidate list (checked). |
| 23 | debug.md, extra fault, `debug_ctx.py` (as written, broken) | OFFLINE | PASS | Symptom 4 reproduced. The prompt contains `[t1] From section 4 of the travel policy, in force since 2024: ...`. |
| 24 | solution.md, extra fault fix, `debug_ctx_fixed.py` | OFFLINE | PASS | Prompt now contains `[t1] It must be submitted within 30 days.` and no "2024". |

## Failures

None. No sample failed a check. Every skipped sample was blocked by a missing package, not by a code error.

## Notes

- **Environment:** macOS has no `timeout` command. Each run used `perl -e 'alarm 60; exec @ARGV'`. All runs finished well inside 60 seconds.
- **Missing packages:** `sentence-transformers` (samples 4, 10, 18, 21, 22) and `voyageai` (samples 6, 11). The model cache was empty, so no reranker could run for real. Installing packages was not allowed, so these stay SKIPPED.
- **Fake reranker harness:** To check the debug and report logic without the real model, I ran the unmodified scripts through `stub_run.py`. It installs a fake `sentence_transformers` module that reverses the candidate order. Its numbers do not measure any cross-encoder. Only the non-rerank rows and the mechanical checks (symptom 1, symptom 2, the fix 1 and fix 2 checks, the candidate subset) are meaningful from it.
- **Lab predictions:** The lab's BM25 prediction was looser than the real output: BM25 also misses q09 (half credit) and q13. The lab gave no count for plain BM25 in Step 17, so 2/5 is only an observation. These are data observations, not code faults.
- **Fragments not counted:** lesson.md Part 4 and the Part 5 sketch depend on earlier definitions and cannot be run on their own.
- **Solution modules used:** exercise checks #15 and #16 were run against the reference modules in solution.md. A learner's own `hybrid_kb.py` and `contextual_kb.py` have not been checked.
