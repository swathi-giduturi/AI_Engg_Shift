# 6.5 Rubric — grade your own exercise

Use this on your `architect.py`, `test_architect.py`, `problems.py` and your three records `adr_d.md`, `adr_e.md`, `adr_f.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python test_architect.py` runs to the end with no assertion error | Run it |
| M2 | All ten `choose_rung` cases from the exercise are in the tests and pass | Count them |
| M3 | `choose_rung` starts at the lowest rung: when both `single_call_ok` and `steps_known` are True, it returns `"single_call"` | Test case 8 |
| M4 | A missing key or a non-bool value raises `ValueError` that names the key | Test cases 9 and 10 |
| M5 | `lint_adr` returns an empty list for `GOOD` and a finding with the right code for each of the ten mutations | Run the tests |
| M6 | A record with two `Decision:` headings gives an L3 finding that names `Decision` | The extra test |
| M7 | `choose_rung` and `lint_adr` print nothing and read no file. Only `main()` does | Read the file |
| M8 | The command line gives exit code 0 for clean files, 1 for any finding, 2 for no arguments, and no traceback for a missing file | Checks 2 and 3 of the exercise |
| M9 | No model call, no network, no secret in any file | Search your folder for `anthropic`, `query(` and any key-like string. Do not type a real key into a search command |
| M10 | Three records, each with the five Nygard sections, a rejected-alternatives section naming all four rungs, and a `Reopen if:` line | Read them |
| M11 | Each record's chosen rung equals what `choose_rung` returns for its facts in `problems.py` | Check 5 of the exercise |
| M12 | Each record has at least one negative consequence and no invented dollar figure | Read them |
| M13 | Problem E's record rejects "one subagent per file" with a reason from the Context (shared context, dependencies) | Read the record |
| M14 | If a record chooses multi-agent, it names `max_budget_usd`, a spawn depth limit, a concurrency limit, and two failure modes with a mitigation each | Read the record |

### Must-have items for part 4 (added 2026-11, deepening)

Use these on `estimate.py`, `test_estimate.py` and the five writing files from exercise part 4.

| # | Item | How to prove it |
|---|---|---|
| M15 | `python test_estimate.py` runs to the end with no assertion error, and all twenty cases from the part 4 table are present | Run it and count |
| M16 | `cost_usd` matches the table (0.45 and 0.03) and carries the model and price date in its docstring or a comment | Cases 1 and 2, read the file |
| M17 | `chain_success` and `parallel_latency` raise `ValueError` for the listed bad inputs and do not return a default | Cases 5, 6 and 9 |
| M18 | `simplest` returns the first fitting design in the order given and does not sort | Cases 10 to 14, read the code |
| M19 | `fits` returns the failed criteria in the fixed order, and a value equal to the limit passes | Cases 15 and 16 |
| M20 | `check_y` finds a missing part and an out-of-order part, ignoring case | Cases 17 to 20 |
| M21 | `estimates.md` states the model, the price date, the invented token counts, the number of calls, and at least three things left out. It does not present 4x or 15x as the result | Read it |
| M22 | `human_gate.md` gives every action a level and a reason in terms of "can it be undone?". The write or delete steps are not act-then-report | Read it |
| M23 | `criteria_f.md` has all eight criteria, four columns, names the simplest column that satisfies every row, and says what to measure | Read it |
| M24 | `surface.md` decides the pattern first, and names at least one limit of Managed Agents (beta, no Zero Data Retention except self-hosted, no HIPAA BAA, or session-hour billing) | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Context is facts | Every Context line in the three records can be checked against the problem or a stated assumption. No opinion words, and none that your L7 list misses (for example "obviously", "clearly") |
| Q2 | Rejected alternatives use Context facts | Each rejection points at a fact in the Context, not at "it is more complex" |
| Q3 | Rung 1 is treated honestly | In D and F the record commits to measuring the lower rung first rather than claiming it fails without evidence |
| Q4 | Consequences are balanced | Negatives are specific (a named cost, failure mode or maintenance task), and each negative has a mitigation or an accepted-risk note |
| Q5 | Reopen triggers are measurable | Each trigger names evidence (a pass rate on a test set, a changed fact), not "if it does not work" |
| Q6 | Cost is relative and honest | The cost is stated against the simpler option in words. The 4x and 15x figures, if quoted, are marked as from one system |
| Q7 | Linter messages help | Each finding says what is wrong and where, not just "bad" |
| Q8 | Section splitting is one pass | A single loop tracks the current heading. No repeated `text.find` chains |
| Q9 | Tests are small and readable | A helper builds fact dictionaries, a helper extracts codes, and each mutation test is one line |
| Q10 | Records are short | Each is within about two pages and every line earns its place |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

**Quality items for part 4 (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | An estimate a reader can redo | Anyone can recompute your Problem F figures from the stated prices, token counts and call counts, and get the same total |
| Q12 | Y-statements are not filler | Each names at least two neglected options and a drawback with an actual cost, not "nothing is perfect" |
| Q13 | The hybrid is justified by a failed row | You can point at the criterion that the plain workflow fails (steps known in advance) and say why the hybrid fixes it |
| Q14 | Honest about invented numbers | Every invented figure is labelled as invented, and the p^n and cost ratios are called warnings, not forecasts |

**Reading the combined score:** the maximum is now 28. Aim for 22 or more with all 24 must-haves.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find. An honest list of gaps is worth more than a high score.

### Architecture

- Is the choice of rung based on facts you stated, or on preference? Change one fact in a record (for example, say the sources are not independent in F). Does the rung change, and does your record say so?
- Does the record treat the ladder as the only options? Real systems mix rungs. Did you consider a fixed workflow with one agent step, or routing between a single call and an agent?
- Is there a path from one rung to the next? Did you say what measured failure would move the design up, as well as the trigger that moves it down?
- Does `choose_rung` hide a decision in code that the record should state? For example, "value justifies cost" is a judgement. Is the reasoning for it written in the record?
- Does any record choose multi-agent only because the work is "parallel", with no check that the parts are independent?
- Are the pieces of the checker separate: splitting, checks, command line? Or is it one long function?

### Code

- A default of False for a missing fact, so a forgotten fact gives a confident answer.
- `bool` check missing, so the string `"no"` counts as True.
- Section text taken by index (`lines[5:9]`) instead of by heading, so a reordered record breaks the checker.
- Case-sensitive checks where the exercise says to ignore case.
- Checks that run on a missing section and crash with a `KeyError` or `AttributeError`.
- A mutation test that only checks the list is non-empty. It must check the right code is present, or a second, unrelated finding hides a broken check.
- `except Exception` around file reading, which hides real bugs. Catch `OSError`.
- File opened without `encoding`, so behaviour differs between machines.
- A linter that decides whether the design is good. It must check structure only.

### Security

- A key or token written in any file, test, record or comment.
- Real company or customer data in a record or fixture. All data in this topic is synthetic.
- Records that skip the tool list of each agent. Each agent's tools are part of the design, and tool restriction is one of the four subagent benefits. Does the multi-agent record say what each subagent may use?
- A multi-agent record with no spend, depth or concurrency limit. These are safety settings, not options.
- A record that sends untrusted text between agents without saying so. Only the prompt string passes from parent to subagent, and the subagent's returned text goes into the lead's context. Did you note that what a subagent returns is data, not instructions? (Topic 10.1 covers this in depth.)
- A state-changing step (E rewrites files) with no human review of the result. Does the record include one?

### Performance (cost and speed)

- A record that quotes "15 times more tokens" as a forecast for your system.
- Multi-agent chosen for a small input (D) because "parallel is faster".
- A single agent chosen where a fixed workflow would do, paying for turns the task does not need.
- No turn cap or spend cap for the agent in E.
- Parallelism claimed as a benefit where the parts depend on each other (E).
- A record that ignores wait time. D's replies go out the next morning, so latency has no value. F has a human reviewer, so a longer run may be fine. Did you use the wait facts?
- The linter or tests doing slow work. They should be instant: no network, no model.

---

### Gaps to look for: part 4 (added 2026-11, deepening)

**Architecture**

- The hybrid is described but not bounded: no turn cap, no spend cap, and no status for a run that was cut off.
- The criteria table is filled with opinions ("good", "bad") and not facts or "fails" and "satisfies".
- The surface was chosen before the pattern, or the surface choice is used as the reason for the pattern (mistake 18).
- Splitting for context is proposed with no measured failure and no mention of compaction or just-in-time retrieval (mistake 15).

**Code**

- `simplest` sorts the designs, or sorts by cost, so the rule changes from "simplest" to "cheapest".
- `fits` uses `<` where the spec says equal passes, or returns a bool so the failed reasons are lost.
- `chain_success` accepts `p = 1.2` or `n = 2.5`, or lets `True` pass as `n`.
- `check_y` searches the whole text for each part, so swapped lines pass.
- Float prices written as literals in several places and not as arguments or one named constant.

**Security**

- A write, send or delete step is placed in the autonomous part, with no approval before it (lesson 3.7).
- Managed Agents is recommended for sensitive data with no mention that it is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage.
- Subagent reports are treated as trusted instructions. In F, each returned summary is data for the lead to check.

**Performance**

- An estimate with no assumptions, or one that uses the first turn's input size for every turn of an agent loop (the debug Part B fault).
- Parallel latency computed as a sum, not the slowest branch.
- A tokens-per-second or time-to-first-token figure presented as a fact. No page opened for this course gives one, so every such number must be labelled invented, and measured later.
- A stopped or capped run counted as a success in the report (the debug Part C fault).

---

## 4. After grading

1. Fix every must-have gap and re-run the tests and the command line.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
