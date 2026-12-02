# 8.4 Vector databases: code check

**Date:** 2026-11-27
**Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
**Installed in the venv:** numpy 2.5.5, pytest 9.2.0. **chromadb is NOT installed**, so no Chroma sample could run.
**Work folder (extracted samples):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.4-vector-databases/`

**Summary:** 10 samples found. 1 ran and passed. 9 were skipped because `chromadb` is not installed in the venv (syntax-checked only). 0 failed. 0 LIVE samples exist in this folder. LIVE samples were not executed (none were found). Nothing has been verified against Chroma's real behaviour, so none of the lesson's Chroma claims (distance direction, recall numbers, filter behaviour, `get()` listing everything) are confirmed.

## Sample table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md Steps 1, 1b, 2, 3, 4, 5 (assembled into `lab.py`) | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | Default embedding model is cached at `~/.cache/chroma/onnx_models/all-MiniLM-L6-v2`. |
| 2 | lab.md Step 6 `persist.py` | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | Would write `./chroma_data` inside the work folder. |
| 3 | lab.md Step 7 `config.py` | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | |
| 4 | lab.md Steps 8 and 9 `recall.py` | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | The `weak` settings may be rejected by Chroma; unverified. |
| 5 | lesson.md Section 5 Parts 1, 2 and 3 (assembled into `lesson_example.py`) | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | |
| 6 | exercise.md "The given helper" `embed` (`helper_embed.py`) | OFFLINE | PASS | Ran with exit 0. Returned a 256-length vector with norm 1.0 (checked by a separate one-line import). |
| 7 | exercise.md `check_sync.py` (the checker) | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | Needs `kbsync.py`. The checker was not run against any student file. |
| 8 | solution.md Part 1 reference `kbsync.py` | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | The reference was run only as a syntax check. `check_sync.py` was not run against it. |
| 9 | debug.md `policy_tool.py` (broken version) | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | The three symptoms A, B and C were NOT confirmed. |
| 10 | solution.md Part 2 fixed version (`policy_tool_fixed.py`) | OFFLINE | SKIPPED (chromadb missing); SYNTAX OK | Assembled by applying the three fixes from solution.md (Fault A `[0]` on ids and documents; Fault B `update` changed to `upsert`; Fault C `$lte` changed to `$lt` with a preview). The solution gives fragments, not a whole file. |

Totals: samples found 10. Ran 1. Passed 1. Failed 0. Syntax-only 9. Skipped 9 (same nine as syntax-only rows 1 to 5 and 7 to 10). LIVE 0.

## Skipped samples: environment cause

Every skipped sample stops on the same import. Exact command, for example:

```
/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python lab.py
```

Error text (first lines):

```
Traceback (most recent call last):
  File ".../lab.py", line 1, in <module>
    import chromadb
ModuleNotFoundError: No module named 'chromadb'
```

Likely cause: `chromadb` is not installed in the venv. Installing it was out of scope for this run, so it was not done. To run these samples, install `chromadb` into the venv in a separate step, then rerun this check. The output expectations in lab.md, lesson.md and debug.md remain unverified until that is done.

## Other notes

- **Stray file outside the work folder:** one command in this run redirected output to `/tmp/unused_do_not_use` by mistake. It holds only a Python import traceback. It was left in place, because the run rules forbid deleting files outside the work folder. It can be deleted by hand.
- **Assembled files:** lab.md, lesson.md and debug.md give fragments that depend on each other. Those fragments were joined in the order the text gives. The joined files are the work folder copies, not the lesson's own files, and no lesson file was edited.
- **Not checked:** no `from anthropic`, `mcp`, `claude_agent_sdk` or `pydantic` imports appear in this folder, so no import-name check was needed.
- **Expected outputs not checked:** the lab's predicted outputs (for example, which way `distances` reads, the `$contains` case rule, and recall figures) and the debug symptoms were not compared with real output, because Chroma did not run.

## Deepening run (2026-11-27)

**Scope:** Python blocks under headings containing "added 2026-11, deepening" in lesson.md, lab.md, exercise.md, debug.md and solution.md (cheatsheet.md has no Python block under its deepening heading). code-check.md has no Python block named as a failure: its fenced blocks are a shell command and a traceback, neither is runnable source.

**Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.4/` (one folder per block, `bNN/`). Interpreter: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (Python 3.12.13, numpy 2.5.5, pytest 9.2.0). Every run had a 60 second limit. No block binds a port. chromadb and qdrant_client are NOT installed in the venv, and nothing was installed.

**Counts**

| Measure | Count |
|---|---|
| Python blocks found | 18 |
| Ran | 8 |
| Ran and matched the expected output in the text | 6 |
| Ran with exit 0 and no printed output (no expected output to compare) | 2 |
| Failures | 0 |
| Not run (syntax check only, see below) | 10 |

**Failures table**

No failures. No block ran and printed output that differed from the text.

**Not run**

| Block | Source | Why not run | Check |
|---|---|---|---|
| b01 | lesson.md, Part 4 (recall vs exact) | Imports chromadb (not installed) | py_compile OK |
| b02 | lesson.md, Part 5 (rare filter) | Fragment: uses `client` from earlier Chroma setup; a standalone run gives NameError | py_compile OK |
| b03 | lesson.md, Part 6 (tenant filter) | Fragment: uses `collection` and the earlier Chroma setup; standalone NameError | py_compile OK |
| b04 | lesson.md, hybrid search | Imports chromadb | py_compile OK |
| b05 | lesson.md, hybrid search (Qdrant) | Fragment: uses `client` from earlier Qdrant setup; qdrant_client not installed | py_compile OK |
| b09 | lab.md, Step 14 (tenant leak test) | Imports chromadb | py_compile OK |
| b12 | lab.md, Step 17 (embedding migration) | Imports chromadb | py_compile OK |
| b14 | debug.md, Part 2 (tenant search, the broken version) | Imports chromadb; the fault cannot be confirmed without it | py_compile OK |
| b15 | solution.md, Fault D (fragment 1) | Two-line fragment; `user_id` is undefined on its own | py_compile OK |
| b17 | solution.md, Fault D (fragment 3, leak check) | Needs `search_for_user` and `col` (Chroma) | py_compile OK |

**Ran and matched**

| Block | Source | Result |
|---|---|---|
| b06 | lab.md, Step 11 (proximity graph by hand) | Exact match, 5 lines |
| b07 | lab.md, Step 12 (memory arithmetic) | Exact match, 5 lines |
| b08 | lab.md, Step 13 (post-filter, pre-filter, iterative) | Exact match, 6 lines |
| b10 | lab.md, Step 15 (binary quantization) | Structure matches (see note 2). Not an exact match because the text has placeholders |
| b11 | lab.md, Step 16 (latency percentiles) | Exact match, 2 lines |
| b13 | exercise.md, "How to check it works" (check_index.py) | 17 of 17 lines start with PASS, run against the reference indexlab.py from solution.md Part 3 (b18) |

**Ran, no printed output:** b16 (solution.md, Fault D search function definition, exit 0) and b18 (solution.md, Part 3 reference `indexlab.py`, exit 0; it is a module, so it prints nothing).

**Notes**

1. The check_index.py run tests the checker against the reference solution. No student `indexlab.py` was available, so this is not a check of a student's code.
2. Step 15 expected output uses placeholders such as "(your number)". Values printed: binary only 0.106, rescored from 10 = 0.106, from 20 = 0.194, from 50 = 0.340, from 100 = 0.504, from 200 = 0.666, from 2000 = 1.000. These follow the rules in the text (the 10-candidate value equals the binary-only value, and the values never decrease).
3. The chromadb claims (distance direction, recall numbers, filter behaviour, the leak test output in Step 14, the migration steps in Step 17) remain unverified. They need `pip install chromadb` in the venv, which was out of scope for this run.
4. The fragments b02, b03, b05, b15 and b17 can run only when they are placed after the earlier parts they depend on. Assembling them was not attempted because that needs chromadb or qdrant_client.
5. Earlier in this run a `sed -i` command failed because of macOS sed syntax. It only touched a scratchpad file, and no file under lessons/ was changed except this one.
