# 9.4 Rubric — grade your own exercise

Grade `trajectory_report.py` and `findings.md` against this list. Be strict. Compare with `solution.md` only after you have scored yourself. Mark each item yes or no. Do not give half marks.

## Must-have (all required to pass)

- [ ] **M1.** The tool runs as `python trajectory_report.py before after` with no traceback on the provided data.
- [ ] **M2.** Passed counts are 12 and 15. Mean steps are 5.80 and 3.20. Runs over budget are 4 and 0.
- [ ] **M3.** The budget is 10, computed from the `before` folder only and reused for `after`.
- [ ] **M4.** Category counts match the table in `exercise.md` for both folders. Every run has exactly one category, in the stated priority order.
- [ ] **M5.** Pair totals are 60 and 8 before, and 0 and 8 after.
- [ ] **M6.** Unknown values are left out of the means, and the count left out is printed next to each mean. Mean cost is about 0.0221 and 0.0163, mean input tokens about 6305 and 1632.
- [ ] **M7.** Pass or fail comes only from `grades.json`. No rule changes it.
- [ ] **M8.** The change table prints numbers and differences, with no word like "improved".
- [ ] **M9.** The leftover list contains exactly `t2-4.jsonl`.
- [ ] **M10.** The three extra checks behave as stated: no crash on a call without a result, no crash on `usage: null`, one clear error naming the file for a missing grade.
- [ ] **M11.** `findings.md` names the earliest wrong step (not the last) for all four runs.

- [ ] **M12.** Part 3 is done on real runs: same task set and same repeat count (at least 2 tasks and at least 3 trials per task, so at least 6 runs per side) before and after, one written change, a filled before/after table with your own numbers (accuracy with counts, pass^k, steps, input tokens, cost estimate with unknowns shown), `max_turns` and `max_budget_usd` on every run, and a total-spend stop in the runner.

## Quality items (aim for all)

- [ ] **Q1.** Reading, deciding and printing are separate functions.
- [ ] **Q2.** The budget factor and the category order each live in one named place.
- [ ] **Q3.** No number from the checks is hard-coded.
- [ ] **Q4.** The decision about a call with no result is written as a comment.
- [ ] **Q5.** The tool handles an empty folder or a folder with no passed runs with a clear message, not a crash.
- [ ] **Q6.** `findings.md` says what a rule would need to know to catch `t2-4`, and says that this belongs in the grader.
- [ ] **Q7.** `findings.md` says why 20 generated runs are not proof and names the changes (same task set, more repeats, `pass^k`).
- [ ] **Q8.** Your report prints `pass^k`-style information, or you can say why `tasks with all five trials passed` is 0 even though 15 of 20 pass.

## Gaps to look for

### Architecture

- Category logic mixed into the printing code, so it cannot be tested alone.
- The budget recomputed from `after`, so the target moves with the fix.
- Pass or fail derived from the category or the rules (the mistake the debug task plants).
- Categories that overlap, so a run is counted twice and the counts sum to more than 20.
- A run with no summary silently dropped instead of reported as its own category.

### Code

- A `KeyError` on a missing grade, instead of one clear message.
- `json.loads("")` crashing on a blank line.
- `None` treated as `0`, or `None` left in a list passed to `sum`.
- Dividing by the number of runs when some values are unknown.
- Comparing a `call` to the next `call` without checking the next one's tool, so different tools with equal inputs count as repeats.
- Counting `grades.json` as a run because the glob is too wide.
- The median taken over all runs, not passed runs only.

### Security

- Trajectory files or `grades.json` committed to version control. Check for a `.gitignore`.
- Real tool results printed by the report. The tool prints only numbers, so it should not need to print content. If you added content, you added exposure.
- In the stretch task: secrets saved in recorded files, or redaction applied after truncation instead of before. No key in any source file, only in the environment.

### Performance

- Reading every file more than once. Once per file is enough.
- Recomputing the median or the category inside a loop for each run.
- In the stretch task: no `max_turns` or `max_budget_usd` on recorded runs, so cost is open-ended.
- Judging a fix from one run before and one after, with no repeats.

## Scoring

- Any must-have missing: not done yet. Fix it and re-grade.
- All must-haves and at least 5 of 8 quality items: done. (Part 4, added 2026-11, is scored separately at the end of this file.)
- Write each gap you found on this list into your revision notes.

---

## Part 4: tool-call, router and multi-turn checks (added 2026-11)

Grade `eval_checks.py` and `eval_findings.md` here. These items are in addition to the lists above.

### Must-have (all required to pass Part 4)

- [ ] **M13.** `tools` mode runs with no traceback and matches the table in `exercise.md` for both folders: rule 1 breaks 8 and 4, rule 2 breaks 0 and 0, rule 3 breaks 4 and 5, any rule 8 and 5, disagreements 0 and 0.
- [ ] **M14.** `router` mode gives selection 8 of 12, positive 6 of 9, negative 2 of 3, arguments 4 of 6, and lists the four misses (`q05`, `q08`, `q10`, `q11`).
- [ ] **M15.** Arguments are scored only where the tool was right, and selection and arguments are printed as two separate numbers.
- [ ] **M16.** `sessions` mode gives outcome 5 of 6, no problems 2 of 6, clean pass 2 of 6, mean calls 3.83, problems by turn 1 / 2 / 1 (turn 2, turn 3, session budget), and says all trials were not a clean pass.
- [ ] **M17.** No rule changes a pass or fail from `grades.json`. There is no model call, no third-party package and no check on the order of tools.
- [ ] **M18.** The rules (required tools, limits, per-turn rules, the budget) each sit in one named place, and the check functions neither print nor open files.
- [ ] **M19.** The three robustness cases work: a missing router file, an untagged call row, a missing grade each give a clear result with no traceback.
- [ ] **M20.** `eval_findings.md` answers all four points, including: `t2-4` is caught by an argument rule that knows the task's ticket, `q11` and `s5` are treated as possible valid routes to read by hand, and `s4` shows a finding that the outcome check cannot see.

### Quality items (aim for all)

- [ ] **Q9.** Positive and negative router cases are reported separately, and you can say what the one overtrigger (`q08`) would have been hidden by.
- [ ] **Q10.** Selection misses are sorted by what you would fix (tool description, argument rule, or hand reading), and `q02` and `q04` are named as argument errors.
- [ ] **Q11.** You state what you would not add yet (a simulated user, an LLM judge) and what you would check before trusting a judge (hand-labelled cases, an "Unknown" answer).

### Gaps to look for

#### Architecture

- Rules written into the loop body, so a rule change means editing logic in three places.
- A single blended "tool accuracy" number, so a routing error and an argument error cannot be told apart.
- A router set with only positive cases, so overtriggering is invisible.
- Session score taken from the last turn only, with no per-turn rules and no session-level fields.
- A sequence rule (tool A then tool B) added as a pass or fail gate.

#### Code

- Arguments counted when the tool was wrong, or `all([])` read as a success for a negative case.
- Denominators set to the number of cases when only some cases have arguments to check.
- `KeyError` on a call row with no `turn`, or a crash on an empty `calls` list in the router.
- Selection compared to `None` incorrectly, so a case with no tool and no call is marked wrong.
- Letting a rule flag turn a passed run into a failed one in the harness numbers.

#### Security

- Printing request text or tool results from the files when only counts and names are needed.
- Putting real tool names, ticket text or secrets from your own agent into the fixtures instead of the synthetic data.
- Committing the new `router/` and `sessions/` folders. Add them to `.gitignore` if they ever hold real data.
- If you added an LLM judge or simulated user: a key written into a file instead of an environment variable.

#### Performance

- Re-reading each file once per rule instead of once per file.
- If you added a judge: calling it on every case when a code check already decides it. Code checks are free and a judge costs tokens.
- Claiming a conversation is reliable from one trial, with no `pass^k` style count over repeats.
- Adding a simulated user before the scripted version works, so cost and variance rise together.

### Scoring for Part 4

- Any of M13 to M20 missing: Part 4 is not done yet. Fix it and re-grade.
- All of M13 to M20 and at least 2 of Q9 to Q11: done.

---

## Part 5: subagent, judge, error-bar and first-failure checks (added 2026-11, deepening)

Grade `deep_checks.py` and `deep_findings.md` here. These items are in addition to the lists above.

### Must-have (all required to pass Part 5)

- [ ] **M21.** `tree` mode runs with no traceback and gives: steps per file as in `exercise.md`, parent-only view 9 steps and 0 repeats, whole tree 18 steps and 3 repeats, steps by owner main 9, searcher 4, reviewer 2, writer 2, unknown 1, and `p3.jsonl` named as the file with an unknown owner.
- [ ] **M22.** Both spawn names (`Agent` and `Task`) are recognised, from one named place. `p2` (spawned with `Task`) has no `unknown` step.
- [ ] **M23.** A step whose `parent` matches no spawn is `unknown`, not guessed and not dropped. A row with no `parent` field is `main`.
- [ ] **M24.** `judge` mode gives the table in `exercise.md` (goal 0.80 / 1.00 / trusted, tone 0.60 / 0.60 / not trusted, drift 0.40 / 1.00 / not trusted), counts `unknown` separately, and never counts it as a match. A dimension with no human fails prints `n/a` and is not trusted, with no crash.
- [ ] **M25.** `compare` mode averages per task before taking the paired difference. It gives pass rate +0.17 with an interval of about -0.08 to +0.41 (not shown) and mean steps -1.50 with an interval of about -2.60 to -0.40 (shown). No output uses the words "improved" or "worse".
- [ ] **M26.** `firstfail` mode counts by the first bad step's tool (5, 2, 2), prints the last-tool count labelled as misleading (8, 1), and prints the matrix (5, 2, 2).
- [ ] **M27.** The spawn names, trust cut-offs, the 50-example hint and the 1.96 multiplier each sit in one named place. The deciding functions neither print nor open files. No model call, no third-party package.
- [ ] **M28.** `deep_findings.md` answers all five points, including: the whole-tree view shows 3 repeats that the parent-only view hides, `unknown` is flagged and checked on a real run and not guessed, `goal` is the only judge dimension to trust, 70% accuracy hides a TPR of 0.40, the pass-rate change is "not shown", `lookup_ticket` is the first fix, and an LLM's step guess is a hint to check.

### Quality items (aim for all)

- [ ] **Q12.** A trust verdict says why (which rate or count failed), not only yes or no.
- [ ] **Q13.** The one-line "rough sample" note appears when fewer than 50 human fails or passes are labelled, and the cut-offs are labelled as your own, not official.
- [ ] **Q14.** Repeats are counted per owner, so a call by another owner between two calls does not hide a repeat.
- [ ] **Q15.** The scenario text in point 5 has a goal, the facts the user knows, a stop rule, a turn cap and a stop token, and names `role: simulated_user` as the log tag.
- [ ] **Q16.** `findings` states the limit honestly: 6 tasks is a small set, and the 1,000-question advice from the error-bars paper is for new benchmarks.

### Gaps to look for

#### Architecture

- Owner logic mixed into the printing code, so it cannot be tested with a hand-made list.
- Only the parent's rows read, so subagent waste is invisible.
- Trust decided from overall accuracy alone, so a lenient judge looks good.
- Trials pooled into one sample, so 24 answers are treated as 24 questions (the paper says a pooled standard error across all KN answers "will be inconsistent"; averaging per task first is the content team's suggested handling).
- Counting the last failure instead of the first, so the hotspot points to the wrong tool.

#### Code

- Matching only `Agent`, so `Task` spawns leave their steps `unknown`.
- `KeyError` on a row with no `parent`, or on a spawn with no `subagent_type`. Also a spawn with no `subagent_type` stored as owner `None` instead of `general-purpose`.
- Dividing by zero on a dimension with no fails or no passes.
- Using `n` instead of `n - 1` in the variance, or forgetting the square root, so the interval is wrong.
- Calling the change "shown" because the mean is positive, with an interval that contains 0.
- Treating `unknown` as `pass` or as `fail` when computing a rate.
- Floating-point comparison of `0.8` written as a literal in several places instead of one constant.

#### Security

- Printing prompts or tool inputs from the tree files when only counts and names are needed.
- Real subagent prompts, ticket text or secrets in the fixtures instead of the synthetic data.
- Committing `tree/`, `judge.json`, `trials.json` or `failures.json` if they ever hold real data. Add them to `.gitignore`.
- A real simulated-user scenario containing real customer data, or a key written into a file instead of an environment variable.

#### Performance

- Reading each tree file more than once. Once per file is enough.
- Calling an LLM judge on cases a code check already decides.
- Running a simulated user before the scripted version is stable, so cost and variance rise together. A simulated user costs a second model call per user turn.
- Claiming a before-and-after change from one run per side.

### Scoring for Part 5

- Any of M21 to M28 missing: Part 5 is not done yet. Fix it and re-grade.
- All of M21 to M28 and at least 3 of Q12 to Q16: done.
