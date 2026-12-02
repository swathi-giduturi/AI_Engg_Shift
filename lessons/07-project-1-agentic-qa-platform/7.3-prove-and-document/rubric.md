Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 7.3 Prove and document: rubric

Grade yourself. Mark each item yes, partly or no, with one line of evidence.

## Must-have

- [ ] Automated tests pass with no API key set.
- [ ] Tests cover mock services, each MCP tool (good, bad, business rule, size limit), the contract check, the graders and the pipeline with a scripted stand-in.
- [ ] A task set of at least 15 tasks, each with checkable numbered pass lines and a grader type per line.
- [ ] The task set covers real bug, flaky, environment and bad-test cases, plus hard and plausible-but-wrong ones.
- [ ] A code grader and a model-judge grader exist for the same tasks.
- [ ] Human labels (at least 20 items) were written before the judge ran.
- [ ] Raw agreement and kappa are reported for each grader, with every disagreement read and explained.
- [ ] The judge uses a different model from the generator, has an "unknown" label, and parses strictly.
- [ ] Results table with accuracy, reliability, latency and cost, from at least 3 runs per task.
- [ ] One attack, run 5 times, reported as "N of 5" with its label. A second count after controls.
- [ ] README lets a new reader run the tests and the platform.
- [ ] A short demo with real captured output.
- [ ] Decision record statuses match the evidence.
- [ ] No number appears that was not measured. Unrun items say "not run".
- [ ] No secret in any file or log.

## Quality

- Pass criteria need no opinion to decide.
- The judge was run twice, and its self-agreement is reported.
- A held-out set was used after judge prompt edits.
- Disagreements led to a change (rubric, rule or label), and the re-check is recorded.
- Cost of the whole evaluation was computed before it started, and the real total is reported against it.
- The README says what the platform does not do, in plain words.
- Claims are small: "N of M in this task set", not "safe" or "accurate".
- Failures are shown, not hidden. A task that fails often is listed with its likely cause.
- Latency is reported per task, with how it was timed.

## Gaps to look for

### Architecture

- The task set only tests the easy path.
- No cases for a failed worker or a tool error, so partial results are untested.
- Graders look at the path the agent took instead of the result.
- Results differ from the design but the design file was not updated.
- A decision marked "accepted" with no measured comparison.
- The task set was written after seeing the outputs, so it fits them.

### Code

- Tests need a key or network.
- The judge parses with `"pass" in text`, so "this does not pass" counts as a pass.
- Labels and grader outputs in different order, giving a wrong kappa.
- One judge scores several qualities at once.
- Judge and generator use the same model.
- Kappa undefined (all labels equal) and not noticed.
- Results typed by hand instead of produced by a script.
- Flaky tests of your own: a test that depends on a model answer.

### Security

- The attack was judged by reading the reply, not by checking the output file for the canary.
- The agent or prompt was weakened without a label.
- A "fix" claimed from a single run.
- The attack payload or canary ended up in the committed README as if it were a real secret, or a real key ended up anywhere.
- Logs or demo output containing a key or personal data.
- No retest after adding least-privilege controls.

### Performance

- Accuracy reported from one run per task.
- Reliability not measured, or confused with accuracy.
- Cost counts agent calls only, and leaves out the judge calls.
- Latency measured once, or not at all.
- The full evaluation started with no cost estimate. Overspend.
- A larger model used for everything with no measurement that it was needed.
- Cost and token numbers quoted from the lessons (such as 4x or 15x) instead of your own runs.
