# 13.4 Rubric — grade your own exercise

Use this on your `workflow_audit.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The YAML is parsed, and rules look at parsed fields, not at the raw text | Read your code: no regular expression over the whole file |
| M3 | `claude_args` is split into words (a shell-style split) before flags are read | Checks 1d, 1f, 1g |
| M4 | The trigger rule works when `on` is a string, a list or a mapping, and copes with how the parser loads the key | Check 1d (list form) and print the loaded keys |
| M5 | A job's effective permissions are its own block, or else the workflow block, and `id-token: write` is allowed | Checks 1b, 1f |
| M6 | The three comment-related and structured-output rules exist and are separate (`NO_COMMENT_FLAG`, `NO_COMMENT_TOOL`, `NO_FALLBACK`) | Checks 1f, 1g |
| M7 | `read_proposals` returns `[]` for `None`, empty and blank input, and does not raise | Checks 2a, 2b |
| M8 | Invalid JSON and non-object JSON raise `ValueError`; a bad item is dropped, not raised | Checks 2f, 2g, 2i |
| M9 | Unsafe paths are rejected by value, not only the type | Check 2h |
| M10 | At most 3 proposals, counted over valid items, with extra keys removed | Checks 2e, 2k, 2l |
| M11 | Exit code is 1 only for `error` findings; warnings alone give 0 | Check 3 |
| M12 | No key, secret or fixture key value appears in any output or finding | Check 1h; search your file for printed values |
| M13 (added 2026-11, deepening) | `audit_extra` exists as its own function, `check_offline.py` still prints only `PASS`, and the five new codes have the right severity (two errors, three warnings) | Run both check files; checks 4b to 4h |
| M14 (added 2026-11, deepening) | `score_review` matches each known bug once, counts a duplicate as a false positive, returns `None` (not a crash, not 0) for an undefined ratio, and does not change its inputs | Checks 5a to 5h |
| M15 (added 2026-11, deepening) | `check_cap` returns sorted unique codes, treats `True`, `0` and `"5"` as bad lines, and checks the severity value | Checks 5i to 5p |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20 for Q1 to Q10, plus 8 for the four items added in 2026-11 (Q11 to Q14), maximum 28 in all.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation | Reading, rules, and printing are separate functions. The rule code never prints |
| Q2 | One rule, one code | Each finding code has one clear condition that you can name from the table, with no code that fires for two unrelated reasons |
| Q3 | Severity is data | Warn versus error is set in one place (a constant), not scattered through the rules |
| Q4 | Missing input | A workflow with no `jobs`, no `with`, or no `claude_args` does not crash the tool (try it) |
| Q5 | Tool list parsing | Whitespace and empty entries are handled. A missing `--allowedTools` is treated as an empty list |
| Q6 | Path check | Uses a path library rather than string guesses for `..`, and the check order is clear |
| Q7 | Constants | `3`, `5000`, the action prefix and the comment tool name are named constants |
| Q8 | Error text | Messages say what is wrong and what to do, and never contain a secret |
| Q9 | Honest limits | A comment or docstring says what the tool cannot check (run-time behaviour, the Console alert) |
| Q10 | Readability | No function needs scrolling to read. Names say what the code means |
| Q11 (added 2026-11, deepening) | Reuse | `audit_extra` reuses the Part 1 helpers; YAML parsing and `claude_args` splitting exist once |
| Q12 (added 2026-11, deepening) | Named constants | The old-model marker, the cloud input names, the severity names and the default tolerance and caps are named, not repeated inline |
| Q13 (added 2026-11, deepening) | Honest limits | A comment or docstring in the new code says what it cannot see: the cloud trust policy, valid model IDs, match quality beyond file and line |
| Q14 (added 2026-11, deepening) | Pure functions | `score_review` and `check_cap` do no I/O and have no hidden state; a caller can reuse them in a pipeline step |

**Reading your score:** for Q1 to Q10, 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3.5 to 3.8 and section 8, then redo the parts that match your zeros. With the added items, scale the same bands to 28 (strong: 22 or more). A low score on Q11 to Q14 only: re-read lesson sections 3.10, 3.11 and 3.16.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the audit one long function that reads, judges and prints? Then it cannot be reused as a step in a pipeline of its own.
- Can a new rule be added without touching the other rules?
- Does `read_proposals` live apart from the file auditing, so that a later pipeline step could import only it?
- Do you treat the agent's output as input from an outside party, with its own validation layer, or do you pass it straight on?
- Is the audit used where it matters: before a workflow file is merged? A tool nobody runs guards nothing.
- Does your design make clear that the agent is an advisor, with a person deciding, or does it imply the audit is a gate that proves safety?
- (added 2026-11, deepening) Did you add the new rules to `audit_workflow` and change old results, instead of a separate entry point? Can a pipeline step import `review_quality` without importing YAML code?
- (added 2026-11, deepening) Does your measurement design say where the labelled set comes from (real past pull requests, labelled by a person) and that the matching rule is fixed before two reviewers are compared?
- (added 2026-11, deepening) Do you treat `check_cap` as a test of the prompt's request rather than as a setting that enforces it?

### Code

- A rule that searches the raw text of `claude_args` with `in`, which matches inside the JSON schema or a prompt.
- The `on` key never found, so `RISKY_TRIGGER` never fires.
- `job["permissions"]` used directly, which fails with a `KeyError` on a job with no block, or ignores the workflow-level block.
- A rule that fires on `id-token: write`.
- `"--max-turns" in args_text` accepting `--max-turns-foo`.
- A bare `except:` that hides a parse error and returns "no findings". An unreadable file must not look clean.
- `read_proposals` that returns `None` in some branches and a list in others.
- Counting 3 items before checking they are valid.
- Trusting `has_proposals` only: if the flag is true and `tests` is empty or missing, does your code behave?
- Mutating the dictionary you were given instead of building a new one.
- (added 2026-11, deepening) `isinstance(line, int)` accepting `True`. A divide by zero when there are no findings or no known bugs.
- (added 2026-11, deepening) `use_bedrock` compared with `== "true"` only, so a bare YAML `true` is missed; `job["permissions"]` used for the cloud rule without the workflow-level fallback; `write-all` flagged as missing `id-token`.
- (added 2026-11, deepening) Removing the first matching bug by list position or value in a way that changes the caller's list, so a second call gives different numbers.
- (added 2026-11, deepening) Matching a finding to a bug in another file because only the line was compared.

### Security

- Accepting a model-written path because "the schema says it is a string". The schema is a shape check, not a safety check.
- Missing the backslash and the absolute path cases.
- No size limit on `code`, so one proposal can be arbitrarily large.
- Echoing a key value, or a whole step, in a finding.
- Treating an empty or malformed output as success. Do you tell a skipped run from a broken one? A skipped fork run has an empty output. A broken one is not valid JSON.
- Letting a warning (`AUTO_MODE`) hide the fact that auto mode is "a review, not a boundary". Do you say why the warning matters?
- Missing rules you could have added: a required-check warning (a skipped fork run succeeds without a review), `allowed_non_write_users`, `--disallowedTools "Bash(git push:*)"` when Bash is allowed. Name one rule you would add next.
- Does the tool read untrusted YAML safely? (`safe_load`, not `load`.)
- (added 2026-11, deepening) Does `audit_extra` stay silent about key values and never print a role ARN or token? Does it say the file check cannot see the cloud trust policy? Would it accept the Sample 5 file on a public repository without warning that the credential steps run before the write-access check? Name the next rule you would add.
- (added 2026-11, deepening) Did you note that a label set built from your own repository's history is private data, and that any real labelled data should stay out of a public repository?
- (added 2026-11, deepening) Does `check_cap` treat the severity and location of model output as untrusted values and check their types, rather than trusting the schema?

### Performance (cost and speed)

- The tool is free to run, but does it help control the pipeline's cost? Which cost rules does it check: `--max-turns`, `--max-budget-usd`, `timeout-minutes`, `concurrency`?
- Does it know the budget cap is an estimate and can be passed? Does it check that the cap is set, and say nothing about it being exact?
- Does it accept a very high turn limit or budget (for example 500) without comment? Consider a warning threshold, and say what number you would use and why it is only a placeholder.
- Does the tool re-parse the file once per rule? One parse and one pass is enough.
- Does `read_proposals` cut the output to 3 before doing heavier work on each item? Keeping feedback short is a cost control for the human reader too.
- (added 2026-11, deepening) Do the new rules help control cost? `NO_DRAFT_GUARD` keeps a runner and model call off drafts; `NO_MODEL_PIN` guards against an alias that bills at a higher rate on a cloud route. Did you say that both are team advice or a docs risk, with no price looked up?
- (added 2026-11, deepening) `score_review` is a double loop over bugs and findings. Is that fine at 20 pull requests of a few findings each? When would you index bugs by file first?
- (added 2026-11, deepening) Does your note on `check_cap` say the cap protects the human reader's time, and that the model money is spent before the cap can be checked?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
