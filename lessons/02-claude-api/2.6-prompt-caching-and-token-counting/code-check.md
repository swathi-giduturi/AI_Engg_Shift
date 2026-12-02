# Code check: 2.6 Prompt caching and token counting

- **Date:** 2026-11-27
- **Python:** 3.12.13 (virtual environment in the scratchpad coderun folder)
- **anthropic SDK:** 2.14.0 (import check only)
- **Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md
- **Work folder (all runs happened here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.6-prompt-caching-and-token-counting/`
- **No API key was set.** No API call was made. Nothing in this folder was edited except this file.

**LIVE samples were not executed.** They need the Claude API and a paid key. Only their syntax was checked (`py_compile`), plus the names they import from `anthropic`.

## Results

Totals: 20 samples. 10 OFFLINE, all run: 9 PASS, 1 FAIL. 10 LIVE: 9 SYNTAX OK, 1 SKIPPED (fragment). 0 LIVE samples were run.

| # | Source (file, section) | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 `common.py` plus Step 3 cost function appended | OFFLINE | PASS | `python common.py` printed `cost_of check passed`. |
| 2 | lab.md, Step 3 break test (copy of common.py with `"read": 1.00`) | OFFLINE | PASS | Raised `AssertionError` at the `assert` line, as the lab says. Run on a copy only. |
| 3 | debug.md, "The code" (`buggy_report.py`) | OFFLINE | PASS | Imports cleanly. Its `__main__` block (live calls) was not run. |
| 4 | debug.md, "Reproduce the symptoms offline" (`repro.py` with `fake_cache_client.py`) | OFFLINE | PASS | All three symptoms reproduced. See the numbers below. |
| 5 | solution.md, B.3 fixed code (fixes applied to `buggy_report.py`, see below) | OFFLINE | PASS | `repro_fixed.py` shows the expected "when all three are fixed" behaviour. |
| 6 | exercise.md, "Check kit, part 1" (`fake_cache_client.py`) | OFFLINE | PASS | Imported and used by the check kit with no errors. |
| 7 | exercise.md, "Check kit, part 2" (`check_offline.py`) run against the reference solution | OFFLINE | PASS | 32 of 32 lines `PASS`, 0 `FAIL`, matching solution.md A.2. |
| 8 | solution.md, A.1 reference `cost_meter.py` | OFFLINE | PASS | Imported and used by check 7. Its `__main__` block (live calls) was not run. |
| 9 | exercise.md, "Starter data" | OFFLINE | PASS | Runs with no output and no error. Data only. |
| 10 | lesson.md, Part 2 cost function, run as written in its own file | OFFLINE | FAIL | `NameError: name 'MODEL' is not defined`. See failure 1. |
| 11 | lab.md, Step 1 `count.py` plus Step 2 `count_blocks` appended | LIVE | SYNTAX OK | Not run. |
| 12 | lab.md, Step 4 `one_call.py` | LIVE | SYNTAX OK | Not run. |
| 13 | lab.md, Step 5 `measure.py` | LIVE | SYNTAX OK | Not run. |
| 14 | lab.md, Step 7 edits to `measure.py` (three fragments) | LIVE | SKIPPED | Line-level edits, not a standalone file. Not compiled. |
| 15 | lab.md, Step 8 `auto.py` | LIVE | SYNTAX OK | Not run. Top-level `cache_control` is valid in the lab text. The SDK signature was not confirmed at run time. |
| 16 | lab.md, Step 9a `agent_cost.py` | LIVE | SYNTAX OK | Not run. |
| 17 | lab.md, Step 9b `agent_cost.py` with the HOUSE_RULES block and `system=` added to both calls | LIVE | SYNTAX OK | Not run. Built by inserting the lab's snippet. |
| 18 | lesson.md, Part 1 count script | LIVE | SYNTAX OK | Not run. |
| 19 | lesson.md, Part 3 `ask` and loop | LIVE | SYNTAX OK | Not run. Needs `client`, `MODEL` and the other names from Part 1. |
| 20 | lesson.md, Part 4 loop fragment | LIVE | SYNTAX OK | Not run. Fragment that depends on the 2.2 agent script. |

Import and name check (LIVE packages, no API calls): `anthropic.Anthropic` exists. `anthropic.resources.messages.Messages` has `create` and `count_tokens`. The names imported from the local `common` module used by the LIVE files (`MODEL`, `POLICY`, `QUESTION`, `SYSTEM_INTRO`, `client`, `PRICES`, `cost_of`) all exist. No `mcp`, `claude_agent_sdk` or `pydantic` import was used by these samples.

## Observed numbers (offline, from the fake client)

**Debug task, buggy code (`repro.py`):**

- Symptom 1: AFTER call 1 writes 2742 tokens and every later call also shows a write of 2742. Cache read is 0 on all three calls. Confirmed.
- Symptom 2: AFTER "total input" is 9, 12 and 10. The metered totals for the same calls are 2751, 2754 and 2752. Saving line: 92.9 percent. Confirmed.
- Symptom 3: BEFORE call 1 cost is 0.002951 USD. Input 2751 at $1 and output 40 at $5 per million gives 0.002951. Sonnet 5.5 prices ($2 and $10) would give 0.005902. The ratio is exactly 2. Confirmed.

**Debug task, fixed code (`fixed_report.py`, `repro_fixed.py`):**

- BEFORE: cache write 0 and cache read 0 on all calls. "total input" 2739, 2742, 2740 equals the metered line.
- AFTER call 1: write 2730, read 0. Calls 2 and 3: write 0, read 2730.
- AFTER call 1 cost (0.007243) is higher than BEFORE call 1 cost (0.005878).
- Saving: 51.1 percent. The solution says "about 50 percent". Consistent.

**Reference exercise (`check_offline.py` against solution A.1):** 32 PASS, 0 FAIL.

## Failures

### Failure 1: lesson.md, Part 2 cost function, run as a standalone file (OFFLINE)

- **Command** (run in the work folder):
  `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python lesson_part2_standalone.py`
- **Real error (full output, 5 lines):**
  ```
  Traceback (most recent call last):
    File ".../work/lessons_02-claude-api_2.6-prompt-caching-and-token-counting/lesson_part2_standalone.py", line 23, in <module>
      assert abs(cost_of(fake, PRICES[MODEL]) - 0.00254) < 1e-9
                                      ^^^^^
  NameError: name 'MODEL' is not defined
  ```
- **Likely cause:** the snippet uses `MODEL`, which is defined in Part 1 (and in the lab's `common.py`), but the Part 2 block does not define it. The lab itself is not broken: `common.py` defines `MODEL`, and with `MODEL = "claude-sonnet-5-5"` added above the block the same assert passes (no output, exit 0). Suggested doc fix: add the `MODEL = "claude-sonnet-5-5"` line to the Part 2 block, or say that it depends on Part 1.

## Notes on method and limits

- Step 3 of the lab appends a function to `common.py`. The two blocks were concatenated to build `common.py`, as the lab asks.
- The debug task's "fixed version" in solution.md is given as three fragments, not a full file. The fragments were applied to a copy of `buggy_report.py` by replacing the price line, the `build_request` / `cost_of` / `measure` block, and removing `import uuid`. The result compiles and is the file tested as `fixed_report.py`.
- The lab's Step 7 edits and the Step 9b `HOUSE_RULES` snippet are shown as fragments. Step 9b was checked by inserting the snippet into the 9a file, as the lab describes.
- The fake client is a stand-in with rough token counts. Only the structure of the output was compared with the text, not the exact digits.
- Live behaviour (real `usage` values, cache TTL, the top-level `cache_control` argument on the real SDK, model IDs and prices) was not checked, because the LIVE samples were not executed.
