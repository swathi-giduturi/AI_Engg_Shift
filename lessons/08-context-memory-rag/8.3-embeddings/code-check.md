# Code check: 8.3 Embeddings and similarity

- **Date:** 2026-11-27
- **Folder checked:** /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/
- **Python:** 3.12.13 (the ready virtual environment used for all runs)
- **Work folder (copies of the code, outside the lesson folder):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.3-embeddings/
- **Packages in the venv:** numpy 2.5.5 installed. `voyageai` and `sentence_transformers` are NOT installed, so their import-name checks were skipped. Nothing was installed.
- **Sources read:** lab.md, solution.md, exercise.md, debug.md, lesson.md

**LIVE samples were not executed.** They need the Claude or Voyage API, a model download, or a key. The runner set no API key and made no network calls. LIVE samples were only checked with `py_compile` (syntax).

## Sample results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md Step 1: `vecmath.py` (dot only) and `handmade.py` | OFFLINE | PASS | Four rows match the text: +1.0, +0.6, +0.0, -1.0 |
| 2 | lab.md Step 2: `vecmath.py` (full version) and `metrics.py` | OFFLINE | PASS | Table matches the text, including length 5.0 and euclidean 4.4721 for "long". Last line prints [0.6, 0.8] |
| 3 | lesson.md Example 1 (dot product by hand) | OFFLINE | PASS | Same four rows as lab Step 1 |
| 4 | solution.md A.1 `faq_ranker.py` with exercise.md check kit (`fake_embedder.py`, `check_ranker.py`) | OFFLINE | PASS | 26 of 26 check lines start with PASS. The reference solution was used because the exercise asks the learner to write this file |
| 5 | debug.md: `buggy_search.py`, `fake_voyage.py`, `repro.py` as given, scenarios 1, 2, 3 | OFFLINE | PASS | The broken code runs with no error and shows the three stated symptoms. Outputs match the text: scenario 1 delivery text first, scenario 2 largest distance first, scenario 3 6 requests and 15 texts |
| 6 | solution.md B.3 fixed `PolicySearch` (copy of the debug folder with the class replaced), `fake_voyage.py`, `repro.py`, scenarios 1, 2, 3 | OFFLINE | PASS | Outputs match the final table in debug.md: 0.9600 / 0.8000 / 0.2800 / 0.0000; 0.2828 / 0.6325 / 1.2000 / 1.4142; 4 requests and 7 texts |
| 7 | lab.md Step 3: `embedder.py`, Route A (Voyage) | LIVE | SYNTAX OK | Not run. `voyageai` names not checked (package not installed) |
| 8 | lab.md Step 3: `embedder.py`, Route B (sentence-transformers) | LIVE | SYNTAX OK | Not run. `sentence_transformers` names not checked (package not installed) |
| 9 | lab.md Steps 3 to 7: `rank.py`, assembled by the runner from the step 3 block, step 4 block, step 5 added texts, step 6 block and step 7 block | LIVE | SYNTAX OK | Not run. The optional Route A block at the end of Step 6 was not included |
| 10 | lesson.md Example 2 (Voyage AI embed and rank) | LIVE | SYNTAX OK | Not run. `voyageai` not checked |
| 11 | lesson.md Example 3 (sentence-transformers) | LIVE | SYNTAX OK | Not run. `sentence_transformers` not checked |
| 12 | solution.md A.2 `real_embedder.py` (both classes) | LIVE | SYNTAX OK | Not run. Imports are inside the classes, so they are not checked here |
| 13 | exercise.md Check 6: two runs of `python faq_ranker.py "..."` with a real embedder | LIVE | SKIPPED | Not run. Needs a Voyage key or a local model |
| 14 | lab.md Step 6, optional Route A block | LIVE | SKIPPED | Not run. It is a fragment to add to `rank.py`, and it needs a key |

## Totals

- Samples found: 15 (6 OFFLINE, 6 LIVE syntax-checked, 3 LIVE skipped)
- OFFLINE samples run: 6. PASS: 6. FAIL: 0
- LIVE samples: 6 SYNTAX OK, 3 SKIPPED, 0 executed
- Failures: none

## Failures

None. Every OFFLINE sample ran and matched the output the text states.

## Notes

- The bash command in lab.md Step 9 (`curl` to the Voyage endpoint) is shell, not Python. It was not run because it makes a live call and needs a key.
- Lab Step 1 writes `vecmath.py` twice, first with only `dot`, then with the full file, as the text describes.
- `timeout` is not available on this macOS machine, so each command ran under `perl -e 'alarm 60; exec @ARGV'`. All OFFLINE commands finished well under the limit.
- The four `anthropic`, `mcp`, `claude_agent_sdk` and `pydantic` import checks do not apply to this folder: none of its code imports those packages.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus blocks named as failures in this file (this file lists none, so none were added).
- **Found:** 12 deepening blocks. lesson.md 3 (Examples 4 to 6), lab.md 7 (Steps 10 to 16), exercise.md 1 (Check kit, `check_ops.py`), solution.md 1 (Part C, reference `embed_ops.py`). cheatsheet.md has no Python block under its deepening heading.
- **Work folder (copies, outside the lesson folder):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.3/
- **Python:** the ready virtual environment (3.12). Packages present: numpy, pytest. NOT installed and not installed by this run: voyageai, tenacity, sentence_transformers, datasets. Nothing was installed.
- **Limits:** offline only. Every run had a 60 second limit. No API key was set and no network call was made. No port was bound by any block.

### Counts

| Result | Count | Blocks |
|---|---|---|
| Ran offline, output matches the text | 5 | lab Steps 10, 11, 12, 13, 14 |
| Ran offline, all checks PASS | 1 | exercise `check_ops.py` (23 of 23 PASS) against the solution's reference `embed_ops.py` (solution Part C) |
| Compile only (py_compile), not run | 5 | lesson Examples 4, 5, 6; lab Step 15 (route B); lab Step 16 (route A) |
| FAIL | 0 | none |

Totals: 12 blocks found, 7 run and passed (5 lab blocks plus the exercise check kit, which needed the solution's Part C block as its `embed_ops.py`), 5 compile only, 0 failed. The 5 lab blocks matched their expected output line for line, and the exercise kit gave 23 PASS and 0 FAIL.

### Failures

| File and section | Block | Expected | Actual | Likely cause |
|---|---|---|---|---|
| None | - | - | - | - |

### Not run, and why

- lesson.md Examples 4, 5 and 6 (lines 416, 453, 480): need the Voyage API, a model download, or `voyageai`, `tenacity`, `sentence_transformers` and `datasets`, which are not installed. Syntax checked only.
- lab.md Step 15 (line 781): needs `sentence_transformers` and a model download. Syntax checked only.
- lab.md Step 16 (line 809): needs the Voyage API and `embedder.py` from Step 3. Syntax checked only.
- exercise.md Check kit: run against the solution's reference `embed_ops.py`, not a learner's file. The check kit tests the reference, so it shows the checks are consistent with the reference, not that a learner's version passes.

### Supplementary (not a deepening heading): debug.md Scenario 4

- debug.md's "Scenario 4 (added 2026-11, deepening)" is a plain label, not a heading, so its blocks were not in the strict set above. Run anyway: `repro.py 4` with the broken `buggy_search.py` (debug.md "The code") and `fake_voyage.py` gives `voyage-4-lite -> 1 relevant: ['Refunds']` and `voyage-4 -> 2 relevant: ['Standard', 'Refunds']`, the same as the text. Per the task rule, a broken version failing as its text describes is a PASS.
