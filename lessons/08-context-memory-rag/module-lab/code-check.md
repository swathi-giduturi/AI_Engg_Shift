# Code check: Lab 8 (08-context-memory-rag / module-lab)

- Date: 2026-11-27
- Python: 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- Sources read: `lab.md`, `starter.md`, `solution.md` (`README.md`, `rubric.md`, `review.md` not code sources). No `exercise.md`, `debug.md` or `lesson.md` exist in this folder.
- Extracted files were written to `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_module-lab/`. Nothing in this folder was edited.
- No API key was set (`ANTHROPIC_API_KEY` unset). No API calls were made. No packages were installed.

**LIVE samples were not executed.** They needed the Claude API, and they were only checked with `py_compile` and import-name checks.

## Environment limits

- `chromadb` is not installed in the venv. `sentence_transformers` is not installed either. Every sample that imports `rag_core` (directly or through `hybrid`, `offline_checks`, `eval_run`) was therefore SKIPPED, not run.
- Supplementary runs (not counted in the table): I put an empty `chromadb` stub on `PYTHONPATH`, inside the work folder only, so that the import would succeed. Results with the stub: `hybrid.rrf([['a','b'],['b','c']])` returned `['b', 'a', 'c']` (as the text says). `offline_checks.py` printed `offline checks passed`. `rag_core.load_chunks()` returned `24 leave-policy.md#0`. The stub does not exercise Chroma, so the vector-store parts are still unverified.
- Anthropic import names checked against installed `anthropic` 2.14.0: `from anthropic.types import SearchResultBlockParam, TextBlockParam` resolves. The `config.py` names used by other modules (`ANSWER_MODEL`, `GRADER_MODEL`, `BETA_COMPACT`, `cost_usd`, `total_usage`, `SpendGuard`) are defined.
- Model IDs in `config.py` (`claude-haiku-5-5`, `claude-sonnet-5-5`) and the beta header `compact-2026-09-04` were not checked against the live API. They are unverified.

## Results

| # | Sample (file, source section) | Type | Result | Command / note |
|---|---|---|---|---|
| 1 | `corpus.py` (starter §1) | OFFLINE | PASS | `python -c "from corpus import DOCS; print(len(DOCS))"` printed `6` |
| 2 | `config.py` (starter §3) | OFFLINE | PASS | `python -c "import config"` ran with no key set |
| 3 | `scorer.py` (starter §4) | OFFLINE | PASS | hand check printed `0.5 1.0 0.5` |
| 4 | `memory_handler.py` (starter §7) | OFFLINE | PASS | quick check on a fresh store printed the error tuple `(..., True)` and `File created successfully at: /memories/a.txt', False`. Re-running without deleting `tmp_mem` gave `already exists`, as expected. Folder cleaned up. |
| 5 | `memory_write_allowed.py` + assertions (solution §7) | OFFLINE | PASS | 3 asserts passed; printed `memory write rule asserts passed` |
| 6 | `hybrid.py` (starter §5) | OFFLINE | SKIPPED | needs `chromadb` (via `rag_core`); `rrf` check also needs it. Reranker needs `sentence_transformers`. Stub run: rrf PASS (see above). |
| 7 | `offline_checks.py` (starter §9) | OFFLINE | SKIPPED | needs `chromadb` via `rag_core`. Stub run: PASS. |
| 8 | `rag_core.py` load check (starter §1 bash line; module §3) | LIVE | SKIPPED for run, SYNTAX OK | `chromadb` missing. Stub run: 24 chunks, first id `leave-policy.md#0`. |
| 9 | `eval_run.py` (solution §3) | OFFLINE (no key) | SKIPPED, SYNTAX OK | needs `rag_core` / `chromadb` |
| 10 | `sol_explain.py` (solution §4) | OFFLINE (no key) | SKIPPED, SYNTAX OK | fragment; needs `rag_core` / `chromadb` |
| 11 | `agent_core.py` (starter §6) | LIVE | SYNTAX OK | |
| 12 | `poison.py` (starter §8) | LIVE (fixture) | SYNTAX OK | data fixture only |
| 13 | `sol_groundedness.py` (solution §3) | LIVE | SYNTAX OK | fragment appended to `eval_run.py` |
| 14 | `compare.py` (solution §5) | LIVE | SYNTAX OK | |
| 15 | `session.py` (solution §6) | LIVE | SYNTAX OK | |
| 16 | `sol_check_write.py` (solution §7) | fragment (method body) | SYNTAX OK | meant to sit inside `MemoryHandler`; not run |
| 17 | `sol_system_extra.py` (solution §7) | LIVE fragment | SYNTAX OK | |
| 18 | `memory_test.py` (solution §7) | LIVE skeleton | SYNTAX OK | placeholder path `/absolute/path/to/memory_store`; agent calls commented out |
| 19 | `sol_agent_ask_fragment.py` (solution §7) | fragment | SKIPPED | `return` inside `Agent.ask`; standalone SyntaxError is expected for a fragment, not a failure |

Not counted as code samples: the `solution.md` report template (§8, plain text) and the pip/bash lines in `starter.md` that are only the one-line checks above.

## Counts

- Samples: 19
- OFFLINE PASS: 5 (samples 1 to 5 in the table above, counting `memory_handler` and `memory_write_allowed`)
- FAIL: 0
- SYNTAX OK: 9 (LIVE or fragment)
- SKIPPED: 5 (`chromadb` missing x4, fragment x1)

## Failures

None. No sample ran and failed. No import or syntax error was found in the samples that were checked. The SKIPPED items are missing packages (`chromadb`, `sentence_transformers`), not code errors.

## What is still unverified

- All LIVE samples: nothing called the API, so the request shapes, the citation handling, the compaction call and the memory tool are untested.
- Chroma retrieval (`rag_core` add/query/upsert, `hybrid` search and reranker): needs `chromadb` and `sentence_transformers` installed, plus the local embedding and cross-encoder downloads.
- The `solution.md` §10 "Not verified" list stands as written.
