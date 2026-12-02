# Code check: 13.6 Cloud basics for agent engineers

- **Date:** 2026-11-27
- **Python:** 3.12.13, from the check venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (pytest 9.2.0 was already in that venv; nothing was installed)
- **Files read:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`
- **Work folder (all runs happened here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.6-cloud-basics/`
- **LIVE samples were not executed.** This lesson has no LIVE Python samples. The AWS CLI commands in `lab.md` are bash, not Python, and were not run. No AWS account, network call, API key or cloud CLI was used.

## Sample table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `solution.md`, Part 1 "Reference code" (`iamcheck.py`) | OFFLINE | PASS | py_compile OK. Every expected row in the exercise table matches. Error paths exit 2 with one line on stderr. |
| 2 | `solution.md`, "A few tests" (`test_iamcheck.py`) | OFFLINE | PASS | `python test_iamcheck.py`: 5 tests, OK. `pytest -q`: 5 passed. The file name is my choice, because the text does not name it. |
| 3 | `debug.md`, "The code" (`make_files.py`, broken version) | OFFLINE | PASS (symptoms reproduced) | Runs with exit 0 and prints the two `aws` lines. Symptoms 1, 2 and 3 all reproduce (see below). |
| 4 | `solution.md`, "Fixed `make_files.py` (key parts)" | Fragment, not a standalone script | SKIPPED as a standalone block | It uses `trust` and `BUCKET_ARN` without defining them. I rebuilt the full fixed script (`fixed/make_files.py`) from the broken file plus those key parts. The rebuilt script runs clean and gives the expected decisions. |
| 5 | `exercise.md` | No Python blocks (spec only) | n/a | Its expected-result tables were checked against sample 1 through the command line. |
| 6 | `lab.md`, `lesson.md` | No Python blocks | n/a | Only bash, JSON and mermaid blocks. Not run. |

**Totals:** Python samples found: 4 (3 runnable, 1 fragment). OFFLINE run: 3. PASS: 3. FAIL: 0. LIVE: 0. SKIPPED: 1 (fragment; its fix was verified through sample 3's rebuilt version). Nothing was skipped because of a missing package.

## Results in detail

### Sample 1: `iamcheck.py` (OFFLINE, PASS)

- `py_compile`: OK.
- `good.json` (the lesson's permissions policy with bucket `bucket-name`), `decide` results, all matching the exercise table:
  - `s3:GetObject` on `arn:aws:s3:::bucket-name/notes.txt`: `allowed`
  - `s3:ListBucket` on `arn:aws:s3:::bucket-name`: `allowed`
  - `s3:ListBucket` on `arn:aws:s3:::other-bucket`: `implicitDeny`
  - `s3:ListBucket` on `arn:aws:s3:::bucket-name/*`: `implicitDeny`
  - `s3:DeleteObject` on `arn:aws:s3:::bucket-name/notes.txt`: `allowed`
- Deny rows: with the `Deny` on `s3:DeleteObject` last or first, `decide` gives `explicitDeny` for delete and `allowed` for get, in both orders.
- Empty `Statement` list: `implicitDeny`.
- `audit permissions good.json`: `WILDCARD_GRANTS_DELETE AllObjectActions`, exit 1. Matches.
- `audit trust` on the lesson's single-object trust policy: `no findings`, exit 0. Matches.
- Error paths, each one line on stderr and exit 2: missing file, invalid JSON, no `Statement`, `NotAction` (raises and names the element), and a bad `kind` argument.
- Python API spot checks: `threshold_amount(200, 80 PERCENTAGE)` = 160.0; `would_alert` at 8.01 against a limit of 10 at 80 percent = True; `check_notifications` with no forecasted notification and no subscriber = `['NO_FORECASTED', 'NO_SUBSCRIBER']`.

Unittest and pytest both passed (see sample 2).

### Sample 2: `test_iamcheck.py` (OFFLINE, PASS)

- `python test_iamcheck.py`: `Ran 5 tests ... OK`, exit 0.
- `pytest -q test_iamcheck.py`: `5 passed`, exit 0. There is a pytest-asyncio deprecation warning from the venv. It is unrelated to this lesson.

### Sample 3: `debug.md` broken `make_files.py` (OFFLINE, PASS, symptoms reproduced)

Run with `python make_files.py` in the work folder. It exits 0 and writes `trust-policy.json` and `permissions-policy.json`.

- **Symptom 1 (EC2 cannot assume the role):** reproduced. `trust-policy.json` names `lambda.amazonaws.com`. Note that `audit trust trust-policy.json` returns `no findings`, so the checker does not catch a wrong service principal. The lesson says the trust file has to be read against the requirement.
- **Symptom 2 (list denied):** reproduced. `decide permissions-policy.json s3:ListBucket arn:aws:s3:::agent-notes-demo-12345` gives `implicitDeny`, because the resource is `.../*`.
- **Symptom 3 (delete allowed):** reproduced. `decide permissions-policy.json s3:DeleteObject arn:aws:s3:::agent-notes-demo-12345/notes.txt` gives `allowed`.

### Sample 4: fixed `make_files.py` (fragment, rebuilt and PASS)

The `solution.md` block is only key parts, so I made `fixed/make_files.py` by changing the broken file in three places:
- Principal `lambda.amazonaws.com` to `ec2.amazonaws.com`
- `ListObjectsInBucket` resource `f"{BUCKET_ARN}/*"` to `BUCKET_ARN`
- `AllObjectActions` action `s3:*Object` to `["s3:GetObject", "s3:PutObject"]`

The rebuilt script ran with exit 0 in `fixed/`. Results on the generated files:
- `s3:ListBucket` on the bucket ARN: `allowed`
- `s3:GetObject` and `s3:PutObject` on `notes.txt`: `allowed`
- `s3:DeleteObject` on `notes.txt`: `implicitDeny` (the lesson's Fix A)
- `s3:ListBucket` on another bucket: `implicitDeny`
- `audit trust` and `audit permissions` on the fixed files: `no findings`

Two small differences from the `solution.md` fragment: the rebuilt script keeps the Sid `AllObjectActions` (the fragment says `ReadWriteNotes`), and the fragment's `permissions` dict is not a full script. Neither changes any decision.

## Failures

None.

## Environment notes

- The `timeout` command is not on this Mac. Each command ran under `perl -e 'alarm 60; exec @ARGV'` instead, which gives the same 60 second limit.
- Helper fixtures I created in the work folder (not in the lesson folder): `good.json`, `deny_last.json`, `deny_first.json`, `empty.json`, `nostatement.json`, `notaction.json`, `badjson.json`, `trust_lesson.json`, plus the generated JSON files and two run logs. All follow the exercise text or are needed for its error paths.
- No file in `/Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.6-cloud-basics/` was changed, except this `code-check.md`.

## Deepening run (2026-11-27)

- **Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus blocks named as failures in this file (none were named; the earlier "Failures" section says None).
- **Python used:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (Python 3.12.13, pytest 9.2.0). Nothing installed. Each run had a 60 second limit (`perl alarm`, since `timeout` is not on this Mac). Offline only; no port was bound, no cloud or Docker call was made.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.6/`
- **Where the deepening blocks sit:** `lesson.md` has no Python blocks under deepening headings (its deepening blocks are JSON, YAML, bash and mermaid). `exercise.md` and `cheatsheet.md` have no Python blocks. `quiz.md`, `interview.md` and `rubric.md` are outside the named list and were not run.

**Counts:** Python blocks found: 5. Ran offline: 5 (4 PASS, 1 FAIL). PASS: 4. FAIL: 1. LIVE: 0. notRun: 0. Dependency block run (not counted): 1 (`iamcheck.py`, from `solution.md` Part 1, needed by `condcheck.py`).

| # | Source file and section | Folder / file in the work folder | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | `lab.md`, "Extension steps E1 to E6", E2 "Watch a Condition decide" | `lab_E2_condition/watch_condition.py` | OFFLINE | PASS | All 14 printed lines match the "You should see" block exactly, exit 0. |
| 2 | `debug.md`, "Part B", "The code" (broken `make_trust_files.py`) | `debug_partB_broken/make_trust_files.py` | OFFLINE | PASS | Writes `ci-trust.json`, `deploy-trust.json`, `vendor-trust.json`, exit 0, valid JSON. The text says it runs and writes valid JSON. Symptoms 4, 5 and 6 reproduced with `condcheck` (see note A). |
| 3 | `solution.md`, Part 3 "Reference code" (`condcheck.py`) | `solution_part3_condcheck/condcheck.py` | OFFLINE | PASS | `py_compile` OK. Imports `iamcheck`, so the Part 1 block was copied as a dependency (not a deepening block). |
| 4 | `solution.md`, Part 3 "Tests" (`test_condcheck.py`) | `solution_part3_condcheck/test_condcheck.py` | OFFLINE | PASS | `python -m unittest -v`: 7 tests, OK. `pytest -q`: 7 passed. Dots line matches the expected "......." with "Ran 7 tests ... OK". |
| 5 | `solution.md`, Part 4 "Fixed `make_trust_files.py` (key parts)" | `solution_part4_fixed_fragment/make_trust_files.py` | OFFLINE | FAIL (standalone) | Fragment only: `NameError: name 'ci_trust' is not defined`. It is a partial snippet by design. The full fixed script (note A) matches the expected results table in all 6 rows plus the audit. |

## Failures

| File and section | Block | Error | Likely cause |
|---|---|---|---|
| `solution.md`, Part 4, "Fixed `make_trust_files.py` (key parts)" | Standalone run of the 3-line fragment | `NameError: name 'ci_trust' is not defined`, exit 1 | Not a logic bug. The block is labelled "key parts" and expects the reader to paste it into the broken script. Suggest the lesson say "paste into the end of `make_trust_files.py`, before the loop" or show the full file. |

No other failures. No blocks failed on a missing package, port or network.

## Notes

- **A. Combined check of the Part 4 fix.** I built `debug_partB_symptoms_and_fixed/fixed_make_trust_files.py` by inserting the fragment into the broken script before the `for name, doc in` loop, then ran `check_decisions.py` (my helper, using `can_assume` and `audit_trust_conditions` from `condcheck.py`). Broken version: `ci` with `evil-org` token = `allowed` (symptom 4), `deploy` with main-branch token = `implicitDeny` (symptom 5), `vendor` with empty context = `allowed` (symptom 6). Audits: `OIDC_NO_SUB`, `OIDC_STRINGEQUALS_WILDCARD`, `EXTERNALID_MISSING`. Fixed version: `ci main` allowed, `ci evil` implicitDeny, `deploy main` allowed, `deploy PR` implicitDeny, `vendor empty` implicitDeny, `vendor ExternalId` allowed, all three audits `[]`. This matches the expected results table in `solution.md` exactly. This check is my assembly, not a block from the lesson.
- **B. Mixed-up interpreters.** None. All runs used the venv Python.
- **C. Lesson wording not checked.** I compared output with the expected text and did not change any lesson file. The only file I wrote is this `code-check.md`.
- **D. Files written in the work folder (not in the lesson folder):** `iamcheck.py` (dependency), generated `*-trust.json` and `*-policy.json`, `check_decisions.py`, `build_fixed.py`, and the `bfix/` and `broken/` sub-folders.
