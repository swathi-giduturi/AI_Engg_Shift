# Code check: 13.5 CI refactor and docs migration

- **Date:** 2026-11-27
- **Python:** 3.12.13 (run from the scratchpad virtual environment)
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.5-ci-refactor-docs-migration/`
- **Scope:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`

**LIVE samples were not executed.** This lesson has no LIVE Python samples, so none were run. No Claude API, Docker, cloud or other paid call was made, and no package was installed.

## Sample table

| Source file and section | Kind | Result | Notes |
|---|---|---|---|
| `exercise.md`, "Part A: the checker" (`check_gate.py`, lines 104-275) | OFFLINE | PASS | Ran `check_gate.py`: 9 of 9 scenarios PASS. It drives the reference `gate.py` from `solution.md`, not a learner's gate. |
| `solution.md`, "Part 1: gate.py" (lines 13-140) | OFFLINE | PASS | Compiles. Exercised through `check_gate.py` (9 of 9). Also checked: no `shell=True` in the file. Extra cases: `--run-json` pointing at an empty file and at `[]` both exit 0 with the body reporting "Run cost: unknown". |
| `exercise.md`, "Part B" and `solution.md`, "Part 2: migrate.yml" (YAML, not Python) | Not Python | Parsed OK (Ruby YAML) | Not counted as a Python sample. Parse only; no GitHub Actions run. Top-level keys are `name`, `on`, `concurrency`, `jobs`. The `on` key shows as `true` under YAML 1.1, which is a parser quirk, not a file error. |
| `debug.md`, broken `weekly-migration.yml` (YAML, not Python) | Not Python | Parsed OK (Ruby YAML) | The three stated symptoms were NOT reproduced. They depend on GitHub's scheduler, runner and usage page, and cannot run offline. The claim that `cron: "@weekly"` never fires was not checked against GitHub's docs here (no web access in this check). |
| `exercise.md` text block (lines 36-39), `solution.md` fenced YAML sample inside prose | Fragment / not Python | Skipped | Illustration only. |
| `lab.md`, `lesson.md` | Bash and YAML only | No Python samples | Nothing to run as Python. |

**Counts:** Python samples found: 2. OFFLINE: 2. LIVE: 0. Ran: 2. PASS: 2. FAIL: 0. SYNTAX OK only: 0. SKIPPED: 0.

## Commands run

Files were extracted from the lesson with `sed` (lines 14-140 of `solution.md` into `gate.py`; lines 105-274 of `exercise.md` into `check_gate.py`). Both were compiled, then the checker was run:

```
/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -m py_compile gate.py check_gate.py
perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python check_gate.py
```

Output (all lines):

```
PASS  good change, cost known
PASS  good change, no run.json
PASS  good change, run.json not JSON
PASS  no changes
PASS  tests fail
PASS  tests file edited
PASS  new file outside src/
PASS  too many lines
PASS  too many files

9 of 9 scenarios passed
```

Extra gate check on the odd `--run-json` inputs (empty file, and `[]`): both runs exit 0 and the body says the cost is unknown, so the gate did not crash.

The macOS shell has no `timeout` command, so the 60 second limit was applied with `perl -e 'alarm 60; exec @ARGV'`. Every command finished well inside the limit.

## Failures

None.

## Not verified

- The lesson's `check_gate.py` was run against the reference `gate.py` in `solution.md`. A learner's own `gate.py` was not available, so it was not checked.
- The GitHub Actions workflows (`migrate.yml`, the broken `weekly-migration.yml`) were parsed as YAML only. They were not run on GitHub. The `peter-evans/create-pull-request@v8`, `anthropics/claude-code-action@v1` and `actions/checkout@v6` references were not checked against their current docs here.
- The debug task's symptoms and the claim about `@weekly` cron were not reproduced.

## Deepening run (2026-11-27)

- **Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. `cheatsheet.md` uses the heading "Added in the 2026-11 deepening" (line 132), which has no Python block, so it contributes 0.
- **Python:** 3.12.13 from the scratchpad virtual environment. Offline only. No package was installed, no paid or live API was called, and no Docker or cloud CLI was used. No code bound a port.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.5/`
- **Named failure blocks:** none. The Failures section above says "None", so no block was named as a failure.

**Counts:** Python samples found: 2. OFFLINE: 2. LIVE: 0. Ran: 2. PASS: 2. FAIL: 0. SYNTAX OK only: 0. SKIPPED: 0. Not run: 0.

| Source file and section | Kind | Result | Notes |
|---|---|---|---|
| `exercise.md`, "Part C: the checker (added 2026-11, deepening)" (lines 352-461, `check_golden.py`) | OFFLINE | PASS | 6 of 6 scenarios passed, exit 0. Run next to the reference `golden.py` copied from `solution.md`, because the checker loads `golden.py` from its own folder. |
| `solution.md`, "Part 2A — Exercise Part C: `golden.py` (added 2026-11, deepening)" (lines 248-309, `golden.py`) | OFFLINE | PASS | Run with no arguments: prints the usage line and exits 2, as its docstring says. The block has no other expected output in the text, so the checker above is the functional test. |

**Failures:** none.

**Not in the count:** 7 `bash` blocks and 1 `text` block under deepening headings (`lab.md` lines 522, 588, 632, 672, 687, 714, 743 and 886) contain Python-looking lines, such as `python3 - <<'PY'` heredocs. They are not tagged `python`, so they were not extracted or run. They are candidates for a follow-up run.

## Commands run

```
/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -I -m py_compile golden.py check_golden.py
perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -I check_golden.py
perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -I golden.py
```

Output of the checker (all lines):

```
PASS  record then same
PASS  changed output
PASS  check with no recording
PASS  record a failing command
PASS  check a failing command
PASS  bad command line

6 of 6 scenarios passed
```

Output of `golden.py` with no arguments: `usage: golden.py record|check OUTFILE -- CMD [ARG ...]`, exit 2.

The blocks were extracted by a script that reads each fenced block and its heading path. Each block was copied into its own folder under `deepen/13.5/`. The checker's folder also holds a copy of the reference `golden.py`, so the checker can run as the lesson describes. Both runs stayed well inside the 60 second limit.

## Not verified

- The checker and `golden.py` were run only against each other. The learner's own `golden.py` was not available, so it was not checked.
- The bash and text blocks listed above were not run.
- The `check_golden.py` header says the checker "has not been run", and the reference `golden.py` "has not been run against `check_golden.py`". This run is the first result for both, and it is the only evidence for them.
