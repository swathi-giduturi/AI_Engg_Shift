# Code check: lessons/01-foundations/module-lab (Lab 1)

- Date: 2026-11-27
- Python: 3.12.13 (project venv in the scratchpad; `anthropic` 2.14.0, `httpx` 0.29.0, `pydantic` 2.14.4, `jsonschema` 4.26.0, `pytest` 9.2.0)
- Files read: `lab.md`, `starter.md`, `solution.md`, `README.md`. This folder has no `exercise.md`, `debug.md` or `lesson.md`, so there was no debug task to check.
- Work folder (outside this repo): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_module-lab/` (`main/`, `paste/`, `b1/` to `b6/`, `fragments/`)
- No API key was set. No package was installed. No network request was made.

**LIVE samples were not executed.** They were only compiled (`py_compile`) and had their imported names checked. The one `SdkBackend` constructor check built a client with a fake key and sent no request.

## Results

Result key: PASS = ran and output matched the text. FAIL = ran and did not work as written. SYNTAX OK = LIVE, compiled and names checked only. SKIPPED = package missing (none).

| # | Source (file, section) | Sample | Class | Result | Evidence |
|---|---|---|---|---|---|
| 1 | starter.md A4 | `mock_server.py` | OFFLINE | PASS | Imported by `backend.py`; exercised by the suite |
| 2 | starter.md A5 | `WobblyBackend` (in `measure.py`) | OFFLINE | PASS | Ran `measure()`: valid 8/12, agreement 9/12, correct 8/12. Random stub, not a model result |
| 3 | starter.md A3 | `CASES` and `PROBES` (fragment) | OFFLINE | PASS | Compiles. CASES pasted into row 25 run. PROBES: `priority: true` gives bad_shape from the schema; `priority: 1.0` is accepted (priority=1) |
| 4 | starter.md B1 | `app.py` + `test_app.py` | OFFLINE | PASS | 1 passed |
| 5 | starter.md B2 | Order model demo (`order_demo.py`, name mine) | OFFLINE | PASS | Prints a pydantic error: quantity "greater_than" 0 |
| 6 | starter.md B3 | schema check (`schema_check.py`, name mine) | OFFLINE | PASS | Valid input gives []. Bad input gives 3 messages with json_path. Broken JSON gives a not-JSON message |
| 7 | starter.md B4 | asyncio demo (`async_demo.py`, name mine) | OFFLINE | PASS | a: ok. b: error "b failed". c: "timed out after 2s" |
| 8 | starter.md B5 | httpx demo (`http_demo.py`, name mine) | OFFLINE | PASS | 201 ok; 422 fix request; 429 may retry with retry_after 2; 500 may retry; timeout; 404 fix request |
| 9 | starter.md B6 | `app.py` + `test_secrets.py` | OFFLINE | PASS | 2 passed |
| 10 | starter.md B8 | `fits()` with `count_tokens` | LIVE | SYNTAX OK | Not run. Needs a key, and `anthropic.Anthropic()` at module level needs one. Names checked |
| 11 | starter.md B9 | `ask()` and `CLEAR_PROMPT` | LIVE | SYNTAX OK | Not run. Calls `messages.create`. Names checked |
| 12 | solution.md §2 | `config.py` | OFFLINE | PASS | Used by the suite |
| 13 | solution.md §3 | `test_config.py` | OFFLINE | PASS | 3 passed |
| 14 | solution.md §2 | `models.py` | OFFLINE | PASS | Used by `schema.py` |
| 15 | solution.md §2 | `schema.py` | OFFLINE | PASS | `check_schema` runs at import. Exercised by the contract tests |
| 16 | solution.md §2 | `prompts.py` | OFFLINE | PASS | `build_prompt` used by runner |
| 17 | solution.md §2 | `backend.py`, `MockBackend` | OFFLINE | PASS | Used by tests |
| 18 | solution.md §3 | `test_backend.py` | OFFLINE | PASS | 6 passed |
| 19 | solution.md §2 | `backend.py`, `SdkBackend` | LIVE | SYNTAX OK | Methods not run. Constructor built with `max_retries=0, timeout=30.0` and a fake key, no request. `count_tokens` and `create` exist. `APIStatusError`, `APIConnectionError`, `APIError` import |
| 20 | solution.md §2 | `runner.py` | OFFLINE | PASS | Used by tests |
| 21 | solution.md §3 | `test_runner.py` | OFFLINE | PASS | 7 passed. Timing tests passed |
| 22 | solution.md §2 | `cli.py` | OFFLINE | PASS | CLI runs below |
| 23 | solution.md §3 | `test_cli.py` | OFFLINE | PASS | 5 passed, including the leak test |
| 24 | solution.md §3 | `test_contract.py`, as printed | OFFLINE | FAIL | Its `CASES = [...]` is a placeholder. See Failures |
| 25 | solution.md §3 + starter.md A3 | `test_contract.py` with CASES pasted | OFFLINE | PASS | 2 passed |
| 26 | solution.md §5 | `measure.py` sketch (+ A5 stub appended) | OFFLINE | PASS | MockBackend: valid 12/12, agreement 12/12, correct 12/12. Sketch has no `__main__` block |

Counts: 26 samples found. 23 OFFLINE (22 PASS, 1 FAIL). 3 LIVE (SYNTAX OK). 0 SKIPPED.

Full suite in the `main/` folder (the solution files as printed): 22 passed, 1 failed (row 24). Full suite in the `paste/` folder (CASES pasted): 23 passed.

CLI checks (lab milestone 7, run with `--mock`, fake key set):
- `tickets.txt` (starter A1): 6 ok, exit 0.
- `tickets_faults.txt` (starter A2): line 1 ok; line 2 timeout; line 3 status 429; line 4 status 500; line 5 not_json; line 6 bad_shape; line 7 stopped_early; line 8 ok after 1.0s. Exit 1. This matches the expected kinds in starter.md.
- `"SIMULATE_500"`: exit 1.
- `"hello"` with no key: message names ANTHROPIC_API_KEY, exit 2.
- The log and `raw_outputs.jsonl` contain no fake key. The log has entries, so the check is not empty.

## Failures

### 1. solution.md §3, `test_contract.py` as printed (row 24)

- Command: `cd <work>/main && python -m pytest -q` (only `test_contract.py::test_every_case_gives_the_expected_kind` fails)
- Real error:
```
    def test_every_case_gives_the_expected_kind():
>       for text, expected in CASES:
            ^^^^^^^^^^^^^^
E       TypeError: cannot unpack non-iterable ellipsis object

test_contract.py:7: TypeError
```
- Likely cause: The printed block has `CASES = [...]  # paste the CASES table from starter.md (A3) here`. The `[...]` is a placeholder, so the block fails until the table is pasted. The text does say to paste it, so this is a documentation gap, not a bug in the code under test. With the A3 table pasted (row 25), the test passes.

## Other observations (not failures)

- `true` as priority is rejected by the schema (bad_shape, "True is not of type 'integer'"). The model class was not checked for `true`, because the schema rejects it first.
- The pytest-asyncio plugin in the venv prints a deprecation warning. It does not affect results.
- `myapp.log` also records httpx request lines at INFO. They hold no key.
