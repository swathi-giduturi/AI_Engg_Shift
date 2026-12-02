# 13.10 Quiz — evaluation gates in CI

Ten questions, easy to hard. Answer in writing before you look at the answers at the end. Questions 1 to 4 are easy, 5 to 8 medium, 9 and 10 hard. Questions 11 to 16 were added 2026-11 (deepening) and are medium to hard.

---

**1.** What exit code does a program return when it succeeds, and what does the runner do when a step returns a non-zero code?

**2.** `sys.exit("EVAL GATE FAILED")` is called with a string. Where does the string go, and what is the exit code?

**3.** What is a baseline, and where does the lesson advise you to keep it? Name two things to store in it besides the per-task numbers.

**4.** A pull request is pushed to a branch. Name the event type that starts the workflow run for each new push, and name one setting that stops a docs-only push from starting a paid run.

**5.** The gate step is red in the run, but the job and the pull request check are green. Name the most likely cause. Then say what else must be true, besides a non-zero exit, for a red check to block a merge.

**6.** Your gate fails on the unchanged agent about one run in five. Give the reason, and say what you would change. Why can you not take the right value from the Anthropic article?

**7.** Why does `gate.py` compute the expected number of records from the baseline and not from the results file? Give an example of a run that would wrongly pass otherwise.

**8.** List the five spend-limit layers in the lesson. Which one is the real hard stop, and why are the others not?

**9.** Every trial of your CI eval fails in the same run, and the error text says `You have reached your specified API usage limits`. What happened, is it a regression, and will rerunning the job help? What would you see at the tier cap instead?

**10.** A teammate proposes using `pull_request_target` so that fork pull requests can get the API key and run the paid eval. What is wrong with that, what happens on a normal `pull_request` from a fork, and what would you do instead? Also say why the same pull request should not both change the agent and regenerate `baseline.json`.

**11.** *(added 2026-11, deepening)* Task `a` was 3 of 3 in the baseline and is now 2 of 3, while the total passed count is inside tolerance. Define pass@k and pass^k. Which view does a regression gate need for this task, and what is the weakness of the generous view?

**12.** *(added 2026-11, deepening)* A pull request that changes only a docs file is stuck on "Waiting for status to be reported" with the `eval` check required. Why? What is different when a job is skipped by `if`? Write the fix in one sentence and say how you test it.

**13.** *(added 2026-11, deepening)* Your sample gives 6 passes out of 6 trials. A colleague says "the agent is 100 percent reliable". What do you answer? Which method gives a better interval than 1.96 x SEM for so few trials, and what does the lower bound of about 0.54 tell you?

**14.** *(added 2026-11, deepening)* A trial ends with `subtype` `error_max_turns`. What does a single-shot `query()` do, what must your harness do, and what must your gate do with that record? What if the connection fails before any result message?

**15.** *(added 2026-11, deepening)* You add a cache keyed on task, trial, model, system prompt and tools so that gate tests cost nothing. Why must a cache hit never feed the real gate, how does the gate defend itself, and why may an in-process HTTP recorder such as VCR.py not see the Agent SDK's traffic?

**16.** *(added 2026-11, deepening)* Which part of an eval could use the Batch API and which could not? Name the two reasons. When results come back, how do you match them to your inputs, and how do you treat `expired`? Separately: a scheduled drift workflow stops producing artifacts after a quiet spell. Why?

---

## Answers

**1.** Zero means success. For a non-zero code the runner reports the step as failed, and with the default `bash -e` shell the step stops on the first failing command. The job then fails, unless something such as `continue-on-error` lets it pass.

**2.** The string is printed to `stderr`, and the exit code is 1. `sys.exit(0)` or `sys.exit(None)` means success. Any other non-zero integer means abnormal termination.

**3.** A baseline is a stored result from a known-good run. Keep it as `baseline.json` committed in the repository, so changing it is a reviewed change. Store the model ID, the task-set version and the date. Any two of those three is a full answer.

**4.** The event type is `synchronize` (the default `pull_request` types are `opened`, `synchronize` and `reopened`). A cheap `changes` job plus a job-level `if` on the eval job makes a docs-only push skip the paid work. (Corrected 2026-11: the first version of this answer said a `paths` filter on the trigger. That is unsafe with a required check, because a path-skipped workflow leaves the check Pending and blocks the merge. See question 12.) A concurrency group is a second answer, for cancelling stale runs.

**5.** Most likely `continue-on-error: true` on the gate step, which prevents the job from failing when the step fails. Besides a non-zero exit, the check must be a required status check, with "Require status checks to pass before merging" turned on in branch protection. The block is the exit code plus the required check.

**6.** Agent behavior varies between runs, and a gate on exact equality will fail by chance. Use a tolerance (allow a small drop in passed trials), run several trials per task, and tune the value by running the unchanged agent several times and watching how much the score moves. The Anthropic article recommends evals in CI and says results are noisy, but it names no threshold method, so the tolerance is a team choice.

**7.** If the expected count comes from the results, a run that stopped early reports a count that matches itself. Example: the total budget stopped the harness after the first task, so only 3 `order-number` trials exist and all passed. A gate that derives "expected" from the tasks it can see says 3 of 3 and passes, though the `status` task was never measured. A run that could not finish measuring must not pass.

**8.** (1) Per trial: `max_budget_usd` and `max_turns`. (2) Per run: `TOTAL_BUDGET_USD` in the harness. (3) Per step: `timeout-minutes`. (4) Per pipeline: a concurrency group that cancels stale runs, plus `needs` and the `changes` job with the `if` condition. (Per job, a job-level `timeout-minutes` also sits here: the default is 360.) (5) Per account: a spend limit in the Anthropic Console, or a workspace limit. Layer 5 is the hard stop because it is enforced outside your code. The others are guard rails: `max_budget_usd` is a client-side estimate that "can pass this value", `total_cost_usd` is "not authoritative billing data", and a timeout limits time, not money.

**9.** You reached your own Console spend limit. Requests fail with HTTP 400, `invalid_request_error`. It is not a regression, so do not blame the agent. Rerunning will not help, because retries fail until access resumes, so raise or reset the limit on purpose first. At the tier cap you would see HTTP 429 with `error.details.error_code` of `enforced_spend_limit_reached` and no `retry-after`.

**10.** The docs warn that running untrusted code on `pull_request_target` "may lead to security vulnerabilities": it could let code from a fork run with access to secrets. On a normal `pull_request` from a fork, secrets are not passed to the runner and the `GITHUB_TOKEN` is read-only, so the paid job cannot spend (and would see an empty key and fail). Instead, run the paid eval on same-repo pull requests only, decide on purpose how fork pull requests are handled (a job skipped by `if` reports Success and does not block, while a path-skipped workflow stays Pending and does block), or use a scheduled or manual run. The same pull request should not change the agent and regenerate the baseline, because then the gate compares the new agent with a baseline made from it, and checks nothing. The baseline should be a reviewed file, changed in a separate, deliberate pull request.

**11.** *(added 2026-11, deepening)* pass@k "measures the likelihood that an agent gets at least one correct solution in k attempts." pass^k "measures the probability that all k trials succeed." A regression suite "should have a nearly 100% pass rate", so task `a` needs the strict pass^k view: 2 of 3 breaks it and should be reported, even though the total is inside tolerance. The generous view, pass@k, is satisfied by one lucky trial, so it hides flakiness. Use it to track capability, not to gate. (The page gives definitions only, with no formula or estimator.)

**12.** *(added 2026-11, deepening)* The workflow has a `paths` filter on its trigger, so for a docs-only change the whole workflow is skipped. The checks it would report stay "Pending" ("Waiting for status to be reported"), and a required check that is Pending blocks the merge. A job skipped by a conditional (`jobs.<job_id>.if`) is different: it "reports Success", so the check goes green. Fix: remove `paths` from the trigger, add a cheap `changes` job that publishes `run_eval`, and put `if: needs.changes.outputs.run_eval == 'true'` on the eval job. Test: open a docs-only pull request in a practice repository and confirm the check goes green and not Pending. The page's own advice is "Avoid requiring workflows that can be skipped."

**13.** Six of six is what you observed, not proof of 100 percent reliability. The exact method, `scipy.stats.binomtest(k, n).proportion_ci(confidence_level=0.95, method="exact")`, is better than 1.96 x SEM here, because the Central Limit Theorem rule is weak at a handful of observations. The lower bound of about 0.54 says the data cannot rule out a true pass rate of roughly 54 percent. Trials of one task are also not independent, so the true uncertainty is larger still (clustering). Report the counts and the interval and say the sample is small.

**14.** The `ResultMessage` has `subtype` `error_max_turns`, and the single-shot `query()` "raises an error after yielding" it, so the loop must be wrapped in a `try` block. The harness must catch the exception and still write a record (with the subtype and any cost). The gate must count that record as a failure to measure, never as a pass, even if a `passed` flag is true. If the connection or process fails, no result message arrives at all, so the harness needs its own marker (for example `no_result`) and the gate must flag it. Otherwise a missing record looks like a quiet success, or an incomplete run that is not counted.

**15.** A cache hit returns an old result, usually a good one, so a planted regression would not turn the gate red. The cache exists only to test the gate and the comment formatting for free. A replay sets cost to 0 and marks `from_cache: true`, the gate rejects records with that mark, and the cache is switched off in the CI eval job. The Agent SDK "spawns and supervises a `claude` CLI subprocess", so its HTTPS calls come from that subprocess and not from your Python process. An in-process recorder would probably not see them. That is an inference, not tested, and recording and replaying agent runs is Experimental.

**16.** The Batch API takes Messages requests at 50 percent of standard prices, so it fits single-call graders such as an LLM judge. It does not fit the full agent trials, because the Agent SDK runs an agent loop in a CLI subprocess and no page says those can be batched. And results can take up to 24 hours (most finish within 1 hour), so it suits a nightly run, not a blocking PR gate. Match results by `custom_id`, not by position, since the order was not confirmed. Treat `expired` (and `canceled`, `errored`) as not graded, never as a pass. A scheduled workflow in a public repository is automatically disabled when no repository activity has occurred in 60 days, so the artifacts stop. Check the Actions tab, or re-enable it.
