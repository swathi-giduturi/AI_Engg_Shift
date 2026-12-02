# Code check: 16.4 Public proof

**Date:** 2026-11-27
**Python:** 3.12.13 (`/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
**Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_16-interviews-and-public-proof_16.4-public-proof/`
**Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md. No other file in this folder was edited.

**Counts:** 4 Python samples found. OFFLINE: 4 (4 PASS, 0 FAIL). LIVE: 0. SKIPPED: 0. Syntax-only (LIVE): 0.

**LIVE samples were not executed.** This folder has no LIVE Python sample. Nothing in it calls the Claude API, another paid API, a cloud account, Docker or Claude Code.

## Sample table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 2, `greeter.py` | OFFLINE | PASS | Imported by sample 2. No `__main__` block, so it has no standalone output. |
| 2 | lab.md, Step 2, `test_greeter.py` | OFFLINE | PASS | Run from `demo-greeter/`. Output `1 passed`, matching the lab's "You should see". |
| 3 | exercise.md, Part A setup, `make_fixtures.py` | OFFLINE | PASS | Output `fixtures written`, exit 0. Created `fixtures/good_project` and `fixtures/bad_project`. |
| 4 | solution.md, Part A, `publish_check.py` | OFFLINE | PASS | `py_compile` OK. Behaviour checked against the exercise's "How to check it works" steps, listed below. |

### Sample 4 detail: exercise's "How to check it works" steps (all run from `exercise/`)

| Step | Command | Expected (from text) | Real result | Result |
|---|---|---|---|---|
| 1a | good project, `echo approve \|` | 10 PASS, file list, prompt, exit 0 | 10 PASS, file list, "Approval recorded...", exit 0 | PASS |
| 1b | good project, `echo yes \|` | exit 2 | exit 2 | PASS |
| 1c | good project, `< /dev/null` | exit 2 | exit 2 | PASS |
| 2 | bad project | exit 1, no prompt, only readme_exists PASS, 9 FAIL | exit 1, no prompt, readme_exists PASS, 9 FAIL (readme_sections, readme_placeholders, readme_relative_links, licence, env_not_present, env_example, secret_pattern, blocklist_terms, scan_report) | PASS |
| 2 (detail) | bad project, secret_pattern line | `.env:1` and `config.py:1` | `FAIL secret_pattern: secret-like value at .env:1, config.py:1` | PASS |
| 3 | bad project output piped to `grep FAKEKEY` | no output | no output | PASS |
| 4a | mutant: empty `.env` | fails env_not_present only | exit 1, only `FAIL env_not_present` | PASS |
| 4b | mutant: no LICENSE.txt | fails licence only | exit 1, only `FAIL licence` | PASS |
| 4c | mutant: `AcmeCorp` in app.py | fails blocklist_terms only | exit 1, only `FAIL blocklist_terms: app.py:2 (acmecorp)` | PASS |
| 4d | mutant: README link starts with own URL | fails readme_relative_links only | exit 1, only `FAIL readme_relative_links` | PASS |
| 4e | mutant: README moved into docs/ | still passes readme_exists | `PASS readme_exists`. Exit was 2, not 1, because all checks passed and the prompt got no approval (`< /dev/null`). | PASS |
| 5 | grep for `subprocess`, `os.system`, `--public` in publish_check.py | none | none | PASS |

## Non-Python samples (not counted above)

These are shell or YAML, so they are not in the OFFLINE/LIVE counts. They were checked as a supplement.

| Source | Type | Result | Notes |
|---|---|---|---|
| debug.md, `prepare_publish.sh` (broken) | bash | Symptoms confirmed | Dry run (`DRY_RUN=1`) with a stub `gitleaks` that exits 1, in a throwaway folder. Step 3 printed "gitleaks found 1 leak, minor, carrying on" and exit was 0. Step 4 printed `gh repo create ... --public`. Line 34 contains `--public`. Step 2 uses `git add .`, which was confirmed by reading the dry-run output. The `.env` leak itself was not reproduced with real git. |
| solution.md, debug fixes and corrected script | bash | `bash -n` OK | Fixed step 3 block with a stub exit 1 printed "gitleaks exit code 1: leaks or an error. Stopping." and exited 1, as the text says. |
| lab.md, shell blocks (git, gitleaks, gh, pre-commit) | bash / yaml | Not run | These need git, gitleaks, gh or pre-commit, and some change git state. Not run. |
| lesson.md, code blocks | mermaid, bash, yaml, markdown | Not run | No Python block in lesson.md. |

## Failures

None. Every OFFLINE Python sample ran and matched the text.

## Notes

- `exercise.md` Part B and `lab.md` Parts 9 to 13 ask the learner to run git, gitleaks, gh and pre-commit on their own machine. No Python is involved and none of it was run here.
- No packages were installed, and nothing was published, pushed or sent to any external host.

## Deepening run (2026-11-27)

**Scope:** Python blocks under headings containing "deepening" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. The heading match was "deepening" anywhere in the heading, so lab Parts and the "Part 5" heading (which has "added 2026-11, deepening; learning prototype") are included. code-check.md itself has no block named as a failure, so none were added from it.
**Copies and runs:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.4/`, run with the venv Python (`.../coderun/.venv/bin/python`) in place of `python3`. 60 second limit per run. No file was installed, no network call was made, and no port was bound.

**Counts:** 7 Python blocks found in deepening sections. OFFLINE: 7 (7 run, 7 PASS, 0 FAIL). LIVE: 0. SKIPPED: 0. Syntax-only (LIVE): 0. Checks compared against printed output: 8 (one block, `repro_check.py`, is checked on two fixtures; one lab block is only compiled, see notes).

| Source | Block | How it was run | Expected source | Result |
|---|---|---|---|---|
| lesson.md, Part 5 (line 448) | mock client and call cap, pytest tests | `pytest -q` on `test_mock_client.py` | No output given (the text says it is not run by the content team). Pass = exit 0 | PASS (2 passed) |
| lab.md, Step 16 (line 464) | `client.py` | `py_compile` only (module, no output) | Compiles | PASS |
| lab.md, Step 16 (line 502) | `check_client.py` | `check_client.py` next to `client.py` | lab.md line 541, 5 lines | PASS |
| lab.md, Step 19 (line 657) | `talk_budget.py` | `bad.txt` and `good.txt` (from lab.md lines 703 and 715), each followed by its exit code | lab.md line 728, 6 lines | PASS |
| lab.md, Step 20 (line 749) | `spend_errors.py` | `spend_errors.py` | lab.md line 781, 4 lines | PASS |
| exercise.md, Part C (line 192) | `make_fixtures_c.py` | `make_fixtures_c.py` in its own folder | `fixtures written`, exit 0 | PASS |
| solution.md, Part C (line 249) | reference `repro_check.py` on the good fixture | `repro_check.py` on `fixtures_c/good_repro` | Ten `PASS` lines in table order, then `All reproducibility checks passed.`, exit 0 (from exercise.md Part C, C1 and C3) | PASS |
| solution.md, Part C (line 249) | reference `repro_check.py` on the bad fixture | `repro_check.py` on `fixtures_c/bad_repro` | solution.md line 419, 11 lines, exit 1 | PASS |

## Failures

| # | Source | Block | Expected | Got | Cause |
|---|---|---|---|---|---|
| — | — | None | — | — | No deepening Python block failed. |

## Notes

- The lesson Part 5 pytest run printed a `PytestDeprecationWarning` about the asyncio fixture loop scope. It comes from the installed pytest version, not from the code, and it does not change the result (2 passed).
- Only the lab Step 16 `client.py` block was compiled, not run on its own. It has no output of its own and is checked through `check_client.py`.
- The lab's `talk_budget` plan files (`bad.txt`, `good.txt`) were written from the lab's own text blocks at lab.md lines 703 and 715, copied as shown. No file in the lessons folder was edited other than this one.
- Shell and YAML blocks in the deepening sections (lesson Parts 4, 6, 7, lab Steps 14, 15, 17, 18, debug CI file, solution Fault 4) were not run. They are outside this run's Python scope.
- Several lab "Commit" and `uv`/`git` commands are outside this run. Nothing was installed.
