# Code check: 1.7 How LLMs work

**Date:** 2026-11-27
**Python:** 3.12.13 (the project virtual environment at `scratchpad/coderun/.venv`)
**Files read:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`. No file in this folder was edited. Samples were run from copies under `scratchpad/coderun/work/lessons_01-foundations_1.7-how-llms-work/`.

**LIVE samples were not executed.** Both samples that call the Claude API were checked by syntax and by name lookup only. No API key is set and no request was sent.

## Summary

| Measure | Count |
|---|---|
| Samples found | 12 (10 OFFLINE, 2 LIVE) |
| OFFLINE run | 10 |
| OFFLINE PASS | 8 |
| OFFLINE failure as the text describes (deliberate teaching failure) | 2 |
| OFFLINE unexpected FAIL | 0 |
| LIVE syntax OK | 2 |
| LIVE executed | 0 |
| SKIPPED | 0 |

## Sample table

| # | Source (file and section) | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `lab.md` Part A, Step 2 (`sampler.py`, run alone) | OFFLINE | PASS | Prints one token (`cat`). |
| 2 | `lab.md` Part A, Steps 3-5 (cumulative checkpoint) | OFFLINE | PASS | Temperature output matches the text: T=0.5 `cat` 0.685, T=2.0 `cat` 0.379. |
| 3 | `lab.md` Part A, Step 6 (`show("T=0", ...)`, before the fix) | OFFLINE | FAIL (as described) | `ZeroDivisionError` as the text says. See Failures. |
| 4 | `lab.md` Part A, Steps 6-9 (final `sampler.py`, cumulative) | OFFLINE | PASS | Every printed line matches the text's values within sampling noise, e.g. top-k=2 `cat` 641 vs about 625, top-p=0.9 `cat` 515 vs about 526. The lab's cumulative edits were applied in order by script. |
| 5 | `lesson.md` Sample 1 (toy sampler) | OFFLINE | PASS | Runs and prints one Counter. |
| 6 | `exercise.md` Starter data (`toy_generate.py` top) | OFFLINE | PASS | Data only, no output expected. |
| 7 | `solution.md` A.1 reference `toy_generate.py` | OFFLINE | PASS | Prints six labelled blocks, as the text says. Greedy gives `very` x12 and stop reason `max_tokens`. |
| 8 | `exercise.md` Check script `check_toy.py` (against #7) | OFFLINE | PASS | 40 of 40 check lines print PASS. No FAIL. |
| 9 | `debug.md` broken `capital_check.py` (with `fake_model.py`) | OFFLINE | FAIL (as described) | Symptom 1 reproduced: `RuntimeError: Simulated 400 error`. See Failures. |
| 10 | `solution.md` B.3 fixed `capital_check.py` (with `fake_model.py`), 10 runs | OFFLINE | PASS | 10 of 10 runs: no traceback, `Self-test: 5/5 ...`, `Self-test: PASS`. |
| 11 | `lesson.md` Sample 2 (`ask_lesson.py`, real Claude call) | LIVE | SYNTAX OK | Not executed. |
| 12 | `lab.md` Part B, Step 12 (`ask.py`, real Claude call) | LIVE | SYNTAX OK | Not executed. Same names as #11. |

## Extra checks (not separate samples)

- **Debug symptoms 2 and 3.** The text's broken code stops at the symptom 1 error, so symptoms 2 and 3 cannot be seen in it. A scratch copy with only the `temperature=0,` line removed was run 6 times (`work/debug_symptom_variant/`). This copy was made for the check. It is not the file in `debug.md`.
  - Symptom 2 is reproduced: `max_tokens=12` cuts 2 of 6 answers, and they are printed as "Complete answer" (for example `... the river Seine runs through`). The text says about two runs in three. Six runs are too few to confirm that rate. The cause is confirmed: the output is cut at the cap and `stop_reason` is never read.
  - Symptom 3 is reproduced: the self-test printed FAIL in 6 of 6 runs. The text says about one run in three passes. Six runs are too few to confirm that rate. The cause is confirmed: the self-test compares one exact string.
- **Live imports.** `anthropic` 2.14.0 is installed. `anthropic.Anthropic` exists, and `messages` is on the class. `Messages.create` accepts `model`, `max_tokens` and `messages`, and does not accept `temperature`. The check used `inspect` and created no client and made no request. The attribute names `message.usage.input_tokens` and `stop_reason` were not checked, because they are only read at runtime.
- **Not counted as samples.** `lab.md` Steps 14-17 and the `exercise.md` `predictions.md` and `explain.md` parts are prompt strings or written answers, not runnable scripts.

## Failures

Neither of these is a defect in the lesson. Each one is the failure the text asks the reader to produce.

### Failure A: `lab.md` Part A, Step 6 (`ZeroDivisionError`)

- **Command:** `cd .../work/lab_partA_checkpoints && /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python step6_broken_T0.py`
- **Error text (last lines):**
  ```
      scaled = {tok: s / temperature for tok, s in scores.items()}
                   ~~^~~~~~~~~~~~~
  ZeroDivisionError: float division by zero
  ```
- **Likely cause:** `softmax` divides each score by the temperature, and the temperature is 0. The lab expects this failure and then adds a greedy branch in `sample()`.

### Failure B: `debug.md` broken `capital_check.py` (symptom 1)

- **Command:** `cd .../work/debug_broken && /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python capital_check.py`
- **Error text (last lines):**
  ```
    File ".../debug_broken/fake_model.py", line 19, in create
      raise RuntimeError(
  RuntimeError: Simulated 400 error: the request parameter 'temperature' is not accepted.
  ```
- **Likely cause:** `ask()` passes `temperature=0`. The fake client rejects that parameter, as the current Claude API does. The fix is to remove the parameter (`solution.md` B.4).

## Notes

- The 10 runs of the fixed debug script were printed with a shell pipeline. The output was checked by eye: no traceback and PASS on each run. The recorded exit code for those runs is the pipe's exit code, not Python's.
- Random output means exact counts differ between runs. The checks in `check_toy.py` all passed on this run.
- Work folder for the copies: `scratchpad/coderun/work/lessons_01-foundations_1.7-how-llms-work/`.

## Deepening run (2026-11-27)

**Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus the two blocks named as failures in the earlier part of this file. `cheatsheet.md` has no deepening headings. Each block was copied to its own folder under `scratchpad/coderun/deepen/1.7/` and run with `scratchpad/coderun/.venv/bin/python` (Python 3.12) with a 60 second limit. The index of extracted blocks is `scratchpad/coderun/deepen/all_blocks.json`, and the run results are in `scratchpad/coderun/deepen/1.7/_results.json`. No lesson file was edited.

**Offline only.** `ANTHROPIC_API_KEY` is not set, so no live call was made. No package was installed. No port was bound.

### Counts

| Measure | Count |
|---|---|
| Blocks in scope | 19 (17 deepening blocks, 2 named failures) |
| Deepening blocks: lesson.md Samples 3 to 8 | 6 |
| Deepening blocks: lab.md Part D, Steps 20 to 27 and 29 | 9 |
| Deepening blocks: exercise.md `check_extras.py`, solution.md A2.1 `toy_extras.py` | 2 |
| Named failure blocks: lab.md Step 6 broken `T=0`, debug.md broken `capital_check.py` | 2 |
| Run offline | 14 |
| Run offline, PASS (output matches the text) | 12 |
| Run offline, failure as the text describes (expected) | 2 |
| Unexpected FAIL | 0 |
| Syntax only, `py_compile` OK (live API, not executed) | 2 |
| NOT RUN (`py_compile` OK; missing package or needs a model download) | 3 |
| SKIPPED | 0 |

### Run table

| # | Block | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `lesson.md` Sample 4, causal-mask attention | OFFLINE | PASS | Rows `[1.0, 0.0, 0.0]`, `[0.33, 0.67, 0.0]`, `[0.248, 0.248, 0.503]`, each sum 1.0. Matches the text. |
| 2 | `lesson.md` Sample 8, toy dot-product retrieval | OFFLINE | PASS | Prints `shipping times`, as predicted in the text. |
| 3 | `lab.md` Step 20, float addition order | OFFLINE | PASS | `0.6000000000000001 0.6 False`. |
| 4 | `lab.md` Step 21, logits and log-probabilities | OFFLINE | PASS | Four log-probabilities and `sum of exp(logit): 1.0`. |
| 5 | `lab.md` Step 22, attention with causal mask | OFFLINE | PASS | Same three rows as the text. |
| 6 | `lab.md` Step 23, text to token IDs | OFFLINE | PASS | Four lines, including the `' zebra'` error line. |
| 7 | `lab.md` Step 24, chat cost and attention growth | OFFLINE | PASS | Five turns, total input 8500, cost `$0.0320`, three context lines. |
| 8 | `lab.md` Step 25, min-p | OFFLINE | PASS | Four lines, matching the text. |
| 9 | `lab.md` Step 26, thinking block | OFFLINE | PASS | `content[0] failed`, `loop: Paris.`, `thinking share: 0.897`, `output cost $ 0.00348`. |
| 10 | `lab.md` Step 27, toy dot-product retrieval | OFFLINE | PASS | `shipping times`, `refund policy`. |
| 11 | `solution.md` A2.1 `toy_extras.py` | OFFLINE | PASS | Module only. It runs with exit code 0 and prints nothing. The text gives no expected output. |
| 12 | `exercise.md` Part 2 `check_extras.py`, with `toy_extras.py` | OFFLINE | PASS | 26 check lines, all starting with `PASS`. No `FAIL`. |
| 13 | Failure A: `lab.md` Step 6 broken `T=0` (Steps 2, 4 and 6 code, cumulative) | OFFLINE | FAIL as described (expected) | `ZeroDivisionError: float division by zero` in `softmax`. |
| 14 | Failure B: `debug.md` broken `capital_check.py` with `fake_model.py` | OFFLINE | FAIL as described (expected) | Symptom 1 reproduced: `RuntimeError: Simulated 400 error: the request parameter 'temperature' is not accepted.` One run only. Symptom 4 (intermittent `AttributeError`) was not sampled. |
| 15 | `lesson.md` Sample 7, effort as cost lever | LIVE | SYNTAX OK | Calls the Claude API. Not executed. |
| 16 | `lab.md` Step 29, effort low versus high | LIVE | SYNTAX OK | Calls the Claude API. Not executed. |
| 17 | `lesson.md` Sample 3, decoding loop | NOT RUN | SYNTAX OK | Needs `torch`, which is not installed in the venv. Not installed here. |
| 18 | `lesson.md` Sample 5, open-model sampling | NOT RUN | SYNTAX OK | Needs `torch` and `transformers`, which are not installed. It also downloads a gated model. Offline rule. |
| 19 | `lesson.md` Sample 6, chat template tokens | NOT RUN | SYNTAX OK | Needs `torch` and `transformers`, which are not installed. It also downloads a 7B model. Offline rule. |

### Failures table

| Block | Expected or unexpected | Error | Likely cause |
|---|---|---|---|
| `lab.md` Step 6 broken `T=0` | Expected (the lab asks for this failure) | `ZeroDivisionError` in `softmax` | Temperature 0 divides by zero. The lab fixes it with a greedy branch. |
| `debug.md` broken `capital_check.py` | Expected (the debug task asks for this failure) | `RuntimeError: Simulated 400 error` on `temperature` | The `temperature=0` argument is not accepted. Remove it (`solution.md` B.4). |
| Unexpected failures | None | None | None |

### Notes

- Outputs were compared with the text's "You should see" blocks and the hand-worked predictions. No mismatch was found. Step 22's text allows a last-digit difference, and none occurred.
- The deepening runs are deterministic, with one exception. Failure A's first line is a `random.choices` pick (`car` in this run), which the text does not fix. It is not compared.
- The three NOT RUN blocks cannot be run here without installing `torch` and `transformers` and downloading a model. Both are against this run's rules. They should be run by the learner in a local environment.
- Live blocks (Sample 7 and Step 29) need an `ANTHROPIC_API_KEY`. They should be run by the learner with a test key.
