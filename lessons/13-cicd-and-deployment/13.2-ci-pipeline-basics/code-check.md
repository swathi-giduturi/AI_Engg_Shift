# 13.2 Code check

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`), pytest 9.2.0
- **Scope:** `lab.md`, `exercise.md`, `solution.md`, `debug.md`, `lesson.md` in this folder. Read-only check. Nothing in the lesson folder was edited.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.2-ci-pipeline-basics/`

## Summary

- Python code blocks found: 6 (`lab.md`, `exercise.md`, `solution.md`, `debug.md`). `lesson.md` has no Python blocks.
- OFFLINE: 6. LIVE: 0.
- Ran: 6. PASS: 6. FAIL: 0. SYNTAX OK: 0. SKIPPED: 0.
- **LIVE samples were not executed.** None exist in these files: every Python block is pure Python, a fake client, a test, or a stdlib file check.
- Four YAML blocks (`lab.md` Step 4, `debug.md` bad-ci.yml, `solution.md` Part 1 ci.yml, `solution.md` fixed file) are not Python. They were used as input files for the check scripts, not sampled as code.

## Results

| # | Source file and section | Sample | Mode | Result | What was run and observed |
|---|---|---|---|---|---|
| 1 | `lab.md`, Step 1 (line 70) | `pricing.py` | OFFLINE | PASS | Compiles. Imported by sample 2 with no error. |
| 2 | `lab.md`, Step 1 (line 81) | `test_pricing.py` | OFFLINE | PASS | `pytest`: `3 passed`, exit 0. Matches "You should see: `3 passed`". |
| 3 | `exercise.md`, "Workflow check kit" (line 89) | `check_workflow.py` | OFFLINE | PASS | Run against the solution's `.github/workflows/ci.yml` (`solution.md` line 112): `24 of 24 checks passed`, exit 0. Its input is the learner's own file, so this only shows the checker works on a known-good file. |
| 4 | `solution.md`, Part 1, `triage.py` (line 15) | `triage.py` | OFFLINE | PASS | Compiles. Imports cleanly (`import ok`). No real client is created, so no API call. |
| 5 | `solution.md`, Part 1, `test_triage.py` (line 45) | `test_triage.py` | OFFLINE | PASS | `pytest`: `11 passed`, exit 0. Text says 6 test functions as 11 cases. Confirmed: 6 functions, 11 collected cases. |
| 6 | `debug.md`, "Offline proof" (line 80), run on the broken file | `debug_check.py` vs `bad-ci.yml` (`debug.md` line 21) | OFFLINE | PASS | Shows the stated symptoms: `FAIL` symptom 1, `FAIL` symptom 2, `FAIL` symptom 3, `PASS` triggers, `PASS` runs pytest. Exit 1. Matches "three FAIL lines and two PASS lines". |
| 7 | `debug.md`, "Offline proof" (line 80), run on the fixed file | `debug_check.py` vs `solution.md` fixed file (line 194) | OFFLINE | PASS | All five lines `PASS`, exit 0. Matches "five PASS lines". |

Sample 6 and sample 7 are the same Python block (`debug.md` line 80) run against two inputs. They count as one sample in the summary above.

## Notes on the non-sample checks

- **Lab Step 3** (bash, not Python): run on a copy of the lab folder, not on the original. Changing `30.0` to `31.0` gave `1 failed, 2 passed` and exit 1, as stated. An empty directory given to `pytest` gave exit 5, as stated. The `rmdir` cleanup was not needed in the scratch copy.
- **Lab Step 2** (`echo $?` after a passing run): exit 0, as stated.
- The `exercise.md` bash block (pytest runs) was not run as a separate sample. Its commands are the same `pytest` runs covered by samples 2 and 5.

## Failures

None. No sample failed.

## Not verified

- LIVE samples: none existed, none were executed.
- The GitHub Actions behaviour (triggers, required checks, branch protection, `continue-on-error` in a real run, secrets) was not and cannot be checked offline. The YAML files were only checked as text by `check_workflow.py` and `debug_check.py`. Those scripts are text checks, not a workflow run.
- `actions/checkout@v6` and `actions/setup-python@v5` were not checked against the live GitHub Marketplace. The lesson's own note says to check current tags in official docs.

## Deepening run (2026-11-27)

- **Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `cheatsheet.md`. No block in `code-check.md` is named as a failure, so none was added.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.2/run_2026_11_27_b/`
- **Python:** 3.12.13, pytest 9.2.0 (venv in the scratchpad). Every run had a 60 second limit. Nothing was installed. No API, Docker, cloud CLI or port was used.
- **Found:** 5 Python blocks. `lesson.md`, `debug.md` and `cheatsheet.md` have no Python blocks in deepening sections. The deepening YAML and bash blocks were not run as code.
- **OFFLINE:** 5. **LIVE:** 0.
- **Ran:** 5. **PASS:** 4. **FAIL:** 0. **notRun:** 1 (checks not exercised, see below).

### Counts

| Source | Blocks | PASS | FAIL | notRun |
|---|---|---|---|---|
| `lab.md` Step B1 | 1 | 1 | 0 | 0 |
| `lab.md` Step B2 | 1 | 1 | 0 | 0 |
| `lab.md` Step B3 | 1 | 1 | 0 | 0 |
| `exercise.md` B3 | 1 | 0 | 0 | 1 |
| `solution.md` Exercise Part B | 1 | 1 | 0 | 0 |
| **Total** | **5** | **4** | **0** | **1** |

### Results

| # | Source and section | Sample | Result | What was run and observed |
|---|---|---|---|---|
| 1 | `lab.md`, Step B1 (line 339) | `required_check_sim.py` | PASS | Output matches the four "You should see" lines exactly. Exit 0. |
| 2 | `lab.md`, Step B2 (line 413) | `parse_output.py` | PASS | Two inputs from the text. Output `{'code': 'true', 'report': 'line one'}` (the `line three` loss is shown) and `{'report': 'line one\nEOF\nline three'}`. Both match. The bash lines that write the files were run too, and the `GITHUB_ENV` sequence printed `same step: []` then `next step: [test]`, as stated. |
| 3 | `lab.md`, Step B3 (line 464) | `injection_demo.py` | PASS | Output matches the expected block, including the injected `INJECTED` line in the unsafe run and the unchanged title in the safe run. Exit 0. Offline: the injected text only prints. |
| 4 | `exercise.md`, Part B3 (line 212) | `check_gate.py` | notRun | Compiles (py_compile OK). Run in a folder with no `.github/workflows/pr-gate.yml`. It printed `FAIL  .github/workflows/pr-gate.yml does not exist` and exited 1. That is the designed output for a missing file, but it means none of its checks ran against a workflow. The workflow is the learner's own file (exercise B2), and no copy exists in the lesson folder, so the 21 checks were not exercised. |
| 5 | `solution.md`, Exercise Part B (line 166) | `gate_model.py` | PASS | Compiles and imports. Checked against the eight table rows of exercise B1 (`rows` in the exercise table): 8 rows, 0 mismatches. |

### Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| — | — | None. No sample failed. | — |

### Not run and not verified

- `check_gate.py` (row 4): its checks were not run against a real `pr-gate.yml`, because none exists in the lesson folder. Re-run it after the learner writes that file.
- `solution.md` `### \`test_gate_model.py\`` (line 188) is a Python block, but its heading has no "(added 2026-11, deepening)" marker, so it is outside the scope rule and was not run. Its `gate_model.py` behaviour was covered by row 5.
- GitHub behaviour (required checks, the paths-filter trap, `merge_group`, runner output, `GITHUB_OUTPUT` parsing by the real runner): not checked. The lab's B4 and B5 need GitHub and were not run. The `parse_output.py` reader is the lesson's model, not the runner's code.
- The YAML blocks (`lesson.md` Samples 4 to 8, `solution.md` `pr-gate.yml`) were not validated as workflows.
