# Code check: 8.6 RAG evaluation

- **Date:** 2026-11-27
- **Python:** 3.12.13 (checker venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- **Installed packages used:** anthropic 2.14.0, pytest. Not installed: `openai`, `ragas`. No packages were installed.
- **Scope:** every runnable Python block in `lab.md`, `exercise.md`, `solution.md`, `debug.md`, `lesson.md`, `cheatsheet.md` and `resources.md`. Each sample was copied into a scratch work folder and run there. No file in this folder was edited except this report.
- **LIVE samples were not executed.** They needed the Claude API, OpenAI, Ragas, a local 8.5 pipeline, or the verdict files produced by a LIVE run. They were checked only with `py_compile` and an attribute check on the installed `anthropic` package. No API key was set and no API call was made.
- **Data files:** the lab's Step 2 golden file was run as written first, then the three empty labels (q04, q05, q06) were filled from the lab's own "Check your labels" answers. The exercise data (`golden.jsonl`, `run_output.jsonl`, `fake_judge.py`) was copied from `exercise.md`.

## Results by sample

| # | Source (section) | Sample | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md, Step 3 | check_golden.py | OFFLINE | PASS | As written, the Step 2 file reports `q04`, `q05`, `q06` as "answerable but no relevant chunks", as the lab predicts. After the labels are filled, it prints `dataset OK`. Changing `q02` to `leave-policy.md#9` reports `unknown chunk id`. |
| 2 | lab.md, Step 4 | make_run_output.py | OFFLINE | PASS | Printed `wrote 8 rows`. |
| 3 | lab.md, Step 6 | metrics.py | OFFLINE | PASS | Module. Imported by samples 4, 5 and 7's checks. |
| 4 | lab.md, Step 6 | test_metrics.py | OFFLINE | PASS | Printed `all metric tests passed`. |
| 5 | lab.md, Step 7 | lab_retrieval.py | OFFLINE | PASS | Per-question rows match the lab table. Final line: `Precision@3: 0.278  Recall@3: 0.667  MRR: 0.583`. |
| 6 | lab.md, Step 8a to 8c | Break edits, run in copies | Not counted | Matches the lab | 8a: `AssertionError` in test_metrics, and Precision equals Recall on each row. 8b: `ZeroDivisionError` in lab_retrieval. The test file fails first with `AssertionError`, so lab_retrieval was run for this break. 8c: `ZeroDivisionError` in `recall_at_k`. Originals were restored and re-run to 0.278 / 0.667 / 0.583. |
| 7 | lab.md, Step 10 | claims.py | OFFLINE | PASS | Module. |
| 8 | lab.md, Step 10 | try_claims.py | OFFLINE | PASS | Output matches the lab's expected lines exactly. |
| 9 | lab.md, Step 11 | grader.py | LIVE | SYNTAX OK | Not run. `anthropic.Anthropic` and `Messages.create` exist. |
| 10 | lab.md, Step 11 | try_grader.py | LIVE | SYNTAX OK | Not run. |
| 11 | lab.md, Step 12 | lab_grounded.py | LIVE | SYNTAX OK | Not run. Imports `claim_supported` and `GRADER_MODEL`, both defined in grader.py. |
| 12 | lab.md, Step 12b | list_claims.py | OFFLINE | PASS | Printed `10 claims to check`. |
| 13 | lab.md, Step 14 | compare.py | LIVE | SYNTAX OK | Not run. Needs `verdicts.jsonl` and `verdicts_run2.jsonl`, which come from the LIVE step. |
| 14 | lab.md, Step 15 | toy_retrieve.py | OFFLINE | PASS | Wrote `run_output_toy.jsonl`. The `q01` row matches the lab (P 0.333, R 1.000, RR 1.000). This run covers only the 8 starter questions. Scores on the learner's own questions will differ. |
| 15 | lab.md, Step 16 | make_my_run_output.py | LIVE | SYNTAX OK | Not run. Imports `rag_lab` from 8.5, which is not in this folder. |
| 16 | exercise.md, Check kit part 1 | fake_judge.py | OFFLINE | PASS | Returns True for a claim that appears in the context. |
| 17 | exercise.md, Check kit part 2 | check_exercise.py | OFFLINE | PASS | 45 of 45 checks passed, run against the solution.md reference `rag_eval.py`. No learner code was available, so this checks the checker, not a learner's solution. |
| 18 | solution.md, Reference rag_eval.py | rag_eval.py | OFFLINE | PASS | Values match the expected report: Recall@3 0.750, Precision@3 0.278, MRR 0.750, Supported 7 of 9, refused 1 of 2, grounded-but-missed g4. The MRR line has one extra space. |
| 19 | solution.md, Stretch | claude_judge.py | LIVE | SYNTAX OK | Not run. |
| 20 | solution.md, unknown_chunk_ids | unknown_chunk_ids_fragment.py | OFFLINE | PASS | Returns `[]` for the valid labels and `[('g12', 'loans#7')]` for the broken label. |
| 21 | solution.md, own check for fault 2 | debug_check_fault2.py | OFFLINE | PASS | Passes on the fixed copy. On the buggy copy it fails with `AssertionError`, as the text says. |
| 22 | solution.md, own check for fault 3 | debug_check_fault3.py | OFFLINE | PASS | Passes on the fixed copy after adding `mean_rr` there (the function from solution.md). On the buggy copy it fails with `ImportError`, because `mean_rr` is not defined there. |
| 23 | debug.md, buggy script | debug/buggy/buggy_eval.py | OFFLINE | PASS (symptoms reproduced) | Symptom 1: `Supported claims: 0 of 9`. Symptom 2: Recall@3 and Precision@3 both 0.750. Symptom 3: MRR 0.900 instead of 0.750. |
| 24 | solution.md, fixed version | debug/fixed/buggy_eval.py | OFFLINE | PASS | The three fixes from solution.md were applied to a copy, and the script prints Recall 0.750, Precision 0.278, MRR 0.750, Supported 7 of 9. The MRR line has one extra space. |
| 25 | lesson.md, Part 2 | retrieval_scorer.py | OFFLINE | SYNTAX OK | Not executed. It reads `run_output.jsonl`, which the lesson does not supply. Its functions match the lesson's hand example (P 0.5, R 1.0, RR 0.5). |
| 26 | lesson.md, Part 3 | grader_lesson.py | LIVE | SYNTAX OK | Not run. |
| 27 | lesson.md, section 6 (Ragas) | ragas_lesson.py | LIVE | FAIL | See failure 1. |
| 28 | cheatsheet.md, retrieval core | cheatsheet_metrics.py | OFFLINE | PASS | Imports. Pastry precision is 0.5. |
| 29 | cheatsheet.md, Ragas | cheatsheet_ragas.py | LIVE | FAIL | See failure 2. |
| 30 | resources.md, A. LLM grader | resources_likert.py | LIVE | SYNTAX OK | Not run. The sample uses `client`, which the page says is defined earlier and the sample does not define. |
| 31 | resources.md, B. Ragas | ragas_resources.py | LIVE | FAIL | See failure 3. |

Not counted as samples: `cheatsheet.md` Grader call (a fragment that starts with `client = ...` and ends with a bare `return`; it is not a script), and the one-line `rr.append(...)` fix in `solution.md`, which was applied inside the debug copy.

## Totals

- Samples found: 30 (19 OFFLINE, 11 LIVE). Step 8 edits and fragments are not counted.
- Ran (OFFLINE, executed): 18. Passed: 18.
- Syntax-only: 9 (1 OFFLINE sample that needs an input file the lesson does not supply, and 8 LIVE samples that compile).
- Failed: 3, all LIVE samples in the Ragas snippets.
- Skipped: 0 by count. The three Ragas samples also need `ragas` and `openai`, which are not installed, so their import checks could not run. Their syntax error stops them first.

## Failures

### Failure 1: lesson.md, section 6 (Ragas), saved as ragas_lesson.py

- **Command:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -m py_compile ragas_lesson.py` (run in `.../work/lessons_08-context-memory-rag_8.6-rag-evaluation/lesson/`)
- **Error:**
```
  File "ragas_lesson.py", line 9
    result = await scorer.ascore(
             
SyntaxError: 'await' outside function
```
- **Likely cause:** the sample uses top-level `await`, which is valid only in a notebook or inside an `async def`. The lesson's own note says this. As a plain script it cannot compile. Fix: wrap the call in `async def main()` and run `asyncio.run(main())`, or use the synchronous `scorer.score(...)`. Also needs `pip install ragas` and an OpenAI key.

### Failure 2: cheatsheet.md, Ragas snippet, saved as cheatsheet_ragas.py

- **Command:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -m py_compile cheatsheet_ragas.py` (run in `.../work/lessons_08-context-memory-rag_8.6-rag-evaluation/lesson/`)
- **Error:**
```
  File "cheatsheet_ragas.py", line 4
    result = await scorer.ascore(user_input=..., response=..., retrieved_contexts=[...])
             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
SyntaxError: 'await' outside function
```
- **Likely cause:** the same top-level `await` problem as failure 1. The snippet also uses placeholders (`...`) and an undefined `scorer` setup, so it is a sketch, not a script. Fix as in failure 1.

### Failure 3: resources.md, B. Ragas Faithfulness, saved as ragas_resources.py

- **Command:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -m py_compile ragas_resources.py` (run in `.../work/lessons_08-context-memory-rag_8.6-rag-evaluation/lesson/`)
- **Error:**
```
  File "ragas_resources.py", line 13
    result = await scorer.ascore(
             
SyntaxError: 'await' outside function
```
- **Likely cause:** this is the verbatim docs example with the same top-level `await`. The docs example needs an async context, and its long context string is a placeholder in this copy. Fix as in failure 1.

## Other notes

- The lab's Step 8b, read literally, is checked by `test_metrics.py`, which fails first with `AssertionError`. The `ZeroDivisionError` the lab describes appears when `lab_retrieval.py` is run.
- The toy retriever's averages (P 0.389, R 1.000, MRR 0.917) describe the 8 starter questions only. They are not comparable with the Step 7 numbers.
- `lesson.md` Part 2 needs a `run_output.jsonl` that the lesson does not provide, so it was not run end to end.
- `make_my_run_output.py` needs the 8.5 `rag_lab.py`, which is not in this folder.
- LIVE samples were not executed.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)": lesson.md (7 blocks), lab.md (10, Steps 18 to 26), exercise.md (1), solution.md (4, two of them combined into one run). debug.md has none. cheatsheet.md has a "## Added 2026-11 (deepening)" section, but it contains no Python blocks. The 3 blocks named as failures in the earlier check are also included: lesson.md section 6, cheatsheet.md Ragas, and resources.md B (resources.md is outside the six files, but the failure names it).
- **Units:** 24 (21 from the deepening blocks, 3 from the failure list). Blocks solution.md L576 and L583 run as one file, so 22 blocks make 21 deepening units.
- **Environment:** Python 3.12.13 venv. Installed: numpy, anthropic 2.14.0, pytest 9.2.0. Not installed: scipy, statsmodels, scikit-learn, transformers, ragas, openai. Nothing was installed. No API was called, no Docker or cloud CLI was used, and no port was bound. Every run had a 60 second limit. No run timed out.
- **Inputs:** each block was copied to its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.6/runs/`. Data and module files (golden.jsonl, run_output.jsonl, chunks.jsonl, metrics.py, claims.py, rag_eval.py, fake_judge.py) were copied from the earlier 8.6 check folder, not regenerated. `golden_starter.jsonl` is the first 8 lines of that golden.jsonl.

### Counts

| Group | Units | PASS | FAIL | Not run (syntax check only) |
|---|---|---|---|---|
| Deepening blocks | 21 | 11 | 1 | 9 |
| Failure-named blocks | 3 | 0 | 1 | 2 |
| **Total** | **24** | **11** | **2** | **11** |

### Failures

| # | Source | Block | Check | Error | Likely cause |
|---|---|---|---|---|---|
| 1 | solution.md, Fault 4, "Fix (statsmodels)" (line 513) | Deepening | py_compile | `IndentationError: unexpected indent` (line 3) | Excerpt with a bare `...` line followed by an indented line. It does not compile as written. It is meant to sit inside a function. Fix: show the full function, or mark the excerpt as a fragment. |
| 2 | resources.md, B. Ragas Faithfulness | Failure 3 (still open) | py_compile | `SyntaxError: 'await' outside function` (line 13) | Top-level `await`, as in the earlier failure 3. Fix: wrap in `async def` and call `asyncio.run`, or use the synchronous `scorer.score(...)`. |

Failures 1 and 2 from the earlier check no longer reproduce. The lesson.md section 6 block now wraps `await` in `async def main()`, and the cheatsheet Ragas block now has `await` only in a comment. Both compile. They still need openai and ragas, so they were not run.

### Passed (run offline, output compared with the text)

| Block | Expected (from the text) | Result |
|---|---|---|
| lesson.md, Part 3 (`split_claims`, L684) | Function definition only, no output | PASS |
| lesson.md, section 3.10 citation scores (L746) | `{'emitted': 1, 'in_gold': 1, 'citation_precision': 1.0, 'citation_recall': 0.5}` | PASS |
| lesson.md, section 3.15 outcome (L791) | `correct_refusal missed false_answer` | PASS |
| lab.md, Step 18 MAP and NDCG (L779) | Two worked lines, six question rows, `MAP@3: 0.556  NDCG@3: 0.592` | PASS |
| lab.md, Step 22 refusals (L1015) | Counts dict, refusal precision and recall 1 of 2, 0.800 and 0.667 | PASS |
| lab.md, Step 23 citations (L1072) | `{'emitted': 2, 'in_gold': 1, 'citation_precision': 0.5, ...}` | PASS |
| lab.md, Step 24 granularity (L1130) | `sentence split: 0 of 1 (0.00)`, `atomic split:   1 of 2 (0.50)` | PASS |
| lab.md, Step 25 hygiene (L1194) | Counts, leakage 0, personal-data 0. The version is any 12 hex characters (got `67b4d85010fe`). | PASS |
| lab.md, Step 25 break test (leak line appended to chunks.jsonl, in a copy) | `leakage: 1 ...` and `LEAK q03 in leak#0` | PASS |
| exercise.md, Part 2 check script (L311), run against the reference rag_trust.py | Every line PASS. The text gives no count for Part 2. | PASS, 41 of 41. This is the solution's reference file, not a learner's solution. |
| solution.md, Part 2 reference rag_trust.py (L261) | No output expected | PASS (runs, exit 0) |
| solution.md, Fault 4 own check (L576 and L583, buggy version) | First assertion fails, as the text says | PASS (`AssertionError` at the first assert) |

### Not run (syntax check only, counted under notRun)

| Block | Reason | py_compile |
|---|---|---|
| lesson.md, Part 4 intervals (L601) | scipy and statsmodels not installed | OK |
| lesson.md, Part 5 judge check (L647) | scikit-learn not installed | OK |
| lesson.md, Part 7 NLI checker (L714) | transformers not installed, and needs a model download with remote code | OK |
| lesson.md, Claude as the Ragas judge (L884) | Live: Anthropic API, ragas not installed | OK |
| lab.md, Step 19 interval (L852) | statsmodels not installed | OK |
| lab.md, Step 20 paired comparison (L893) | statsmodels and scipy not installed | OK |
| lab.md, Step 21 judge (L955) | scikit-learn not installed | OK |
| lab.md, Step 24 model splitter (L1166) | Live: Anthropic API through grader.py | OK |
| lab.md, Step 26 weekly interval (L1268) | statsmodels not installed | OK |
| lesson.md, section 6 Ragas (L849, earlier failure 1) | Live: openai and ragas not installed | OK |
| cheatsheet.md, Ragas (L87, earlier failure 2) | Live: ragas not installed | OK |

Not checked: the expected numbers for Steps 19, 20, 21 and 26 (kappa 0.737 and 0.6875 in the sklearn lines, the McNemar p-values, the bootstrap, and the Wilson intervals from statsmodels). The Part 2 check does test kappa 0.737 and the Wilson values, but through the reference functions, not through the library.

### Notes

- debug.md has no deepening Python blocks, so none were run from it.
- The earlier section above is unchanged. This section is added after it.
