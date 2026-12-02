# Code check: 8.5 RAG pipeline

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **Packages in the venv:** `anthropic` 2.14.0, `pytest` 9.2.0. **`chromadb` is not installed.** It was not installed, because the run rules forbid installing packages.
- **Sources read:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md` (all in this folder).
- **Work folder (copies, nothing edited here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.5-rag-pipeline/`
- **No `ANTHROPIC_API_KEY` is set. No API call was made.**
- **LIVE samples were NOT executed.** They were only checked with `py_compile` and with import-name checks.

## Summary

| Result | Count |
|---|---|
| PASS (run as written, offline) | 3 |
| SKIPPED (needs `chromadb`, not installed) | 5 |
| SYNTAX OK (LIVE, not executed) | 11 |
| FAIL | 0 |

Total samples: 19. No sample failed.

Three of the five SKIPPED samples were also run with an **import-only stub**. The stub is an empty `chromadb/__init__.py` in `.../work/stubs/`, loaded only through `PYTHONPATH` for that run. It is not a real package. The stub results are reported in the notes below, but the counts above use the as-written result.

## Sample table

| # | Source file and section | OFFLINE or LIVE | Result | Notes |
|---|---|---|---|---|
| S01 | `exercise.md` section 1, `faq_docs.py` | OFFLINE | PASS | Imports cleanly. Document sizes: borrowing 319, rooms 288, membership 265 characters. `rooms.md` ends with `"\n\n   \n\n"` as the text says. |
| S02 | `exercise.md` section 3 Part A, `check_offline.py` | OFFLINE | SKIPPED | As written it imports the student's `faq_rag.py`, which is not in the folder, and the reference `faq_rag.py` needs `chromadb`. With the import-only stub and the reference `faq_rag.py` from `solution.md` Part 1: **24 PASS, 0 FAIL**. |
| S03 | `solution.md` Part 1, `faq_rag.py` (reference) | LIVE | SYNTAX OK | `__main__` creates a Chroma collection and calls the API, so it was not run. `SearchResultBlockParam` and `TextBlockParam` import from `anthropic.types`. Module import with the stub works (see S02). |
| S04 | `debug.md`, `debug_rag.py` as given | OFFLINE | PASS | Runs with exit 0. All three symptoms are reproduced (see below). |
| S05 | `solution.md` Part 2 fixes applied to a copy of `debug_rag.py` | OFFLINE | PASS | Runs with exit 0 and is clean. See below. |
| S06 | `lab.md` Step 1, `rag_lab.py` (scratch block) | OFFLINE | SKIPPED | As written: `ModuleNotFoundError: No module named 'chromadb'`. With the import-only stub the chunk output matches the lab text exactly: 2 chunks per file. `leave-policy.md#1` starts "10 working days before the first day off." and does not contain "Northwind leave policy". |
| S07 | `lab.md` Step 2, retrieve, index, query | OFFLINE (needs Chroma) | SKIPPED | Needs `chromadb`. Syntax OK. |
| S08 | `lab.md` Step 3, question loop | OFFLINE (needs Chroma) | SKIPPED | Needs `chromadb` and Step 2. Syntax OK. |
| S09 | `lab.md` Step 4, `SYSTEM` and `answer()` | LIVE | SYNTAX OK | Not run. |
| S10 | `lab.md` Step 4, first cited answer and response loop | LIVE | SYNTAX OK | Not run. |
| S11 | `lab.md` Step 5, `show()` and final loop | LIVE | SYNTAX OK | Not run. |
| S12 | `lab.md` Step 7, try/except wrapper | LIVE | SYNTAX OK | Not run. Depends on the earlier steps. |
| S13 | `lab.md` Step 10, wrong allowed list | LIVE | SYNTAX OK | Not run. |
| S14 | `lab.md` Step 11, `index()` with size and overlap | LIVE | SYNTAX OK | Not run. |
| S15 | `lab.md` Step 11, experiment loop | LIVE | SYNTAX OK | Not run. |
| S16 | `lesson.md` Part 1, chunk and index | OFFLINE (needs Chroma) | SKIPPED | As written: `ModuleNotFoundError: No module named 'chromadb'`. With the import-only stub it exits 0 and prints nothing, as the text says. |
| S17 | `lesson.md` Part 2, retrieve and answer | LIVE | SYNTAX OK | A fragment that depends on Part 1 names (`client`, `collection`). Not run. |
| S18 | `lesson.md` Part 3, `show()` and final loop | LIVE | SYNTAX OK | Makes API calls at run time. Not run. |
| S19 | `lesson.md` Parts 1 to 3 combined | LIVE | SYNTAX OK | Combined script. Not run. |

Not counted, because they are one-line fragments that do not form a module: `lab.md` Step 7 (`del content[1]["citations"]`), `lab.md` Step 9 (`SYSTEM = ...` replacement), and `solution.md` Part 2 fault 1 (`"source": chunk_id,`). Fault 1 was applied to the copy in S05 by text replacement. `exercise.md` section 2 (`faq_rag.py`) and Parts B and C have no code block, so they were not counted either.

## Debug task results (S04 and S05)

**S04, as written.** Output:

```
Q: How many days of paid leave do full-time staff get?
Fact from leave-policy.md: Northwind leave policy. Full-time staff ...  [leave-policy.md]
  stop_reason: end_turn

Q: What is the office dress code?
Staff must wear a blue jacket.
  stop_reason: end_turn
```

- Symptom 1 is confirmed: the label is a bare file name.
- Symptom 2 is confirmed: `show()` prints only `response.content[0]`. The "That is all." block and the second cited block are missing.
- Symptom 3 is confirmed: the invented jacket rule is printed with no `CHECK` line.

**S05, with the fixes from `solution.md` Part 2 applied** (`"source": chunk_id`, and the new `show()`). Output:

```
Q: How many days of paid leave do full-time staff get?
Fact from leave-policy.md: Northwind leave policy. Full-time staff ...  [leave-policy.md#0]Fact from expenses-policy.md: Northwind expenses policy. Staff claim t...  [expenses-policy.md#0]That is all.
  stop_reason: end_turn

Q: What is the office dress code?
Staff must wear a blue jacket.
  stop_reason: end_turn
  CHECK: no citations in this answer.
```

The fixed output has both chunk-id labels and "That is all.". The dress-code answer is flagged with `CHECK`. The `FAIL` line for an unretrieved source was not triggered in this run. Its code path was not exercised.

## Failures

None. No sample failed.

## Skipped samples: the real error and the likely cause

These are environment skips, not code failures. `chromadb` is not in the venv, and the run rules forbid installing it.

Command (S06, and the same error for S16):

```
cd .../work/lessons_08-context-memory-rag_8.5-rag-pipeline/lab && /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python rag_lab.py
```

Real error:

```
  File ".../lab/rag_lab.py", line 2, in <module>
    import chromadb
ModuleNotFoundError: No module named 'chromadb'
```

Likely cause: `chromadb` is not installed in this venv. The lab's own setup step (`pip install anthropic chromadb`) would fix it on a learner's machine. S02 (`check_offline.py`) and S16 (`lesson.md` Part 1) fail the same way at their `import chromadb` line. S07 and S08 need `chromadb` at run time.

## Documentation notes (not failures)

- `debug.md` says the fixed output for the leave question should include a "remote-work chunk". The debug copy of `DOCS` has only the leave and expenses documents, so that chunk never appears. The real output matches the other statements in the text.
- `debug.md` fault 1 says the `cited - allowed` check fires for file-name labels. The buggy `show()` in `debug.md` has no such check. The check exists only in the `solution.md` version of `show()`.
- `exercise.md` has no code block for `faq_rag.py`. `check_offline.py` was therefore run against the reference version in `solution.md`, not against a learner's file.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings that contain "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus blocks named as failures in this file. The "Failures" section of this file names none, and this file has no Python blocks, so no extra blocks were added.
- **Environment:** the scratchpad venv (Python 3.12, `anthropic`, `pytest`). `chromadb` is not installed, and no package was installed. No API key was set and no live or paid call was made. Each run had a 60 second limit. No port was bound.
- **Copies:** one folder per block at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.5/D01` to `.../8.5/D19`, each with `block.py` and, where run, `output.txt`. Extraction script: `.../scratchpad/coderun/deepen/extract2.py`.
- **Chained runs:** lab steps build on each other (`deep_lab.py` grows step by step). Steps 14 to 20 were also run cumulatively in `.../scratchpad/coderun/deepen/8.5/chain_lab/<block>/chain.py`. Each step's own output was compared with the "You should see" text that follows it.

### Counts

| Result | Count | Blocks |
|---|---|---|
| Blocks found | 19 | lesson D01 to D05 (5), lab D06 to D16 (11), exercise D17 (1), solution D18 and D19 (2); debug 0; cheatsheet 0 |
| Ran offline | 13 | D03, D04, D06 to D13, D15, D16, D18 |
| Ran and matched the expected output | 10 | D06 to D13, D15, D16 (all PASS) |
| Ran, but the text gives no expected output | 3 | D03, D04, D18 (exit 0, no printed output) |
| Not run (LIVE, needs Chroma, or a fragment): py_compile OK | 6 | D01, D02, D05, D14, D17, D19 |
| Expected-output mismatches | 0 | none |
| Syntax errors | 0 | none |

### Failures

No expected-output mismatch and no crash in a chained run. The table lists the standalone runs that failed with `NameError`. Each block depends on code from earlier steps of the same file, and passed when run in order (the chained run above).

| Block | Source | Standalone result (as written, one file) | Cause | Chained result |
|---|---|---|---|---|
| D07 | lab Step 14, `QS` loop | NameError: `retrieve_rows` | Needs Step 13 store | PASS |
| D08 | lab Step 14, gate | NameError: `QS` | Needs D07 | PASS |
| D09 | lab Step 15, new leave file | NameError: `chunk` | Needs Step 13 | PASS |
| D10 | lab Step 15, `reindex_file` | NameError: `NEW_LEAVE` | Needs D09 | PASS |
| D11 | lab Step 16, paragraphs | NameError: `chunk` | Needs Step 13 | PASS |
| D15 | lab Step 19, cache report | NameError: `SimpleNamespace` | Needs the Step 13 import | PASS |

Blocks that could not run as written, and why they are not counted as failures:

| Block | Source | Reason |
|---|---|---|
| D01 | lesson Part 4 | Uses `QUESTIONS`, `collection`, `answer` and `show` from Parts 1 to 3 (Chroma and the live API). Standalone `NameError: QUESTIONS` before any call. |
| D02 | lesson Part 5 | Needs a Chroma `collection` and `DOCS`. `chromadb` is not installed. |
| D05 | lesson "Production detail" | Fragment of a live request. Standalone `NameError: long_document`. |
| D14 | lab Step 18, part B | LIVE: calls `answer()` (API). Standalone `NameError: SYSTEM` before any call. |
| D17 | exercise Part D, `check_deepening.py` | Imports the learner's `faq_rag` (Chroma, live API). Not in the folder. |
| D19 | solution Part 3, reference Part D | LIVE: uses `client.messages.create`. |

### Notes on the results

- **Lab Step 13 (D06).** Output matches the text: the six ids, in the same order.
- **Lab Step 14 (D07, D08).** The three "answerable / unanswerable" lines and the three `max_distance` blocks match exactly.
- **Lab Step 15 (D09, D10).** The stale `leave-policy.md#1` appears after the upsert, and is gone after `reindex_file`. The distances 0.2 and 0.7 match.
- **Lab Step 16 (D11).** The word-window and paragraph lengths match the text.
- **Lab Step 17 (D12).** Both orders match. `dedupe` drops `a#1`.
- **Lab Step 18 part A (D13).** Matches. Part B (D14) is live and was not run.
- **Lab Step 19 (D15).** The cache lines and the price line match (`$0.2400` and `$0.0149`).
- **Lab Step 20 (D16).** The collected text and the `cited ... all retrieved: True` line match.
- **Lesson Parts 4 to 7 (D03, D04).** The lesson gives no expected output ("not run by the content team"). Both ran with exit 0 and printed nothing. Both are definitions only.
- **Solution Fault 4 (D18).** Defines `reindex_file`, exit 0, no output. The "proof" output in the text needs the full debug run with Chroma, so it was not compared.
- **Scope interpretation.** The lesson "Added parts" section (lines 618 to 728) has unmarked sub-headings (Parts 4 to 7). They were counted because they sit under the marked section. The lesson's Part 1 (line 459) sits under an unmarked "## 5" and was not counted.
- **Not covered.** The `debug.md` fourth fault ("Ghost rule") is a list item, not a heading, and its code (`debug_rag.py`) sits under the unmarked "## The code" heading. It was not counted, so the fourth debug fault is not covered by a block in this run.
- **Packages.** `chromadb` is still not installed, so D02, D17 and the Chroma parts of the lesson stay not run.
