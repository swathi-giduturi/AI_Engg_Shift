# Resource brief: 13.10 Evaluation gates in CI

Outcome: a pipeline job that runs the 9.3 harness on a sample, compares with the stored baseline and blocks a planted regression, within a spending limit. Prerequisites: 13.2 (GitHub Actions basics; lesson.md exists, tool is GitHub Actions) and 9.3 (harness; `harness.py` with `TASKS`, `TRIALS`, `TOTAL_BUDGET_USD`, `run_trial`, `report`, records with `passed`, `subtype`, `cost_usd`, `latency_s`). JD: R4, R6, R8. Brief built 2026-11-26.

Reading note: pages were read through WebFetch (processed summaries, not raw text). The workflow-syntax page is 237,191 characters; I read characters 0 to 200,000 in several reads, the last 37,191 not read. The job-level `timeout-minutes` section was not found in any read part (see section 8).

TOPICS.md notes applied to 13.10: (a) "Topics that reuse earlier work": 13.10 uses the 9.3 harness; give a fallback starter in case the learner's 9.3 code is not usable (section 7). (b) "Topics that may cost money": 13.10 (eval runs on every pipeline change) must warn about cost at the top of the lab and set a spending limit. (c) "Anything that leaves the workspace": 13.10 involves pushing; the learner approves before anything is pushed or a secret is created; offer a local-only route.

## 1. Key facts

1. Anthropic says automated evals are useful "in CI/CD, running on each agent change and model upgrade as the first line of defense against quality problems." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. Regression evals ask whether the agent still handles tasks it used to, and "should have a nearly 100% pass rate"; they "protect against backsliding, as a decline in score signals that something is broken". Capability evals "should start at a low pass rate"; high-pass capability evals can "graduate" to a regression suite. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
3. "Once evals exist, you get baselines and regression tests for free"; latency, token usage, cost per task and error rates "can be tracked on a static bank of tasks." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
4. Noise: "agent behavior varies between runs, which makes evaluation results harder to interpret"; a task that passed on one run might fail on the next; without evals teams "can't distinguish real regressions from noise." The page does not use the word "gating"; gating a build on eval results is this course's own framing (section 7). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
5. A step fails the job through its exit code: "The runner will report the status of the step as fail/succeed based on this exit code." For bash/sh "fail-fast behavior is enforced using `set -e`"; the default Linux shell when none is given is `bash -e {0}`. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
6. Python: `sys.exit(arg)`: integer 0 is "successful termination", any nonzero integer is "abnormal termination"; `None` equals 0; any other object (for example a string) is printed to `stderr` and gives exit code 1. "`sys.exit("some error message")` is a quick way to exit a program when an error occurs." https://docs.python.org/3/library/sys.html
7. `continue-on-error` at step level "Prevents a job from failing when a step fails"; at job level it lets the run pass when the job fails (13.2 brief). Do not set it on the gate step: it defeats the block. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
8. `jobs.<job_id>.needs` runs jobs in order: "To run jobs sequentially, you can define dependencies on other jobs using the `jobs.<job_id>.needs` keyword." Use it so the cheap test job must pass before the paid eval job starts. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
9. Step-level `timeout-minutes`: "The maximum number of minutes to run the step before killing the process. Maximum: 360 for both GitHub-hosted and self-hosted runners." It "must be a positive integer" (no fractions). https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
10. `jobs.<job_id>.if`: "You can use the `jobs.<job_id>.if` conditional to prevent a job from running unless a condition is met." `jobs.<job_id>.env` is "A `map` of variables that are available to all steps in the job." https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
11. Concurrency: "there can be at most one running job or workflow in a concurrency group at any time." The docs example is `group: ${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true`. A new push cancels the older run, which stops paying for a stale eval. https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
12. `pull_request` runs by default only for activity types `opened`, `synchronize`, `reopened`. Each pushed commit to the PR branch (`synchronize`) therefore starts a run, and so starts an eval bill. `paths` / `paths-ignore` filters can restrict a workflow to runs where specific files changed. `workflow_dispatch` makes a workflow manually triggerable. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
13. Fork PRs: "secrets are not passed to the runner when a workflow is triggered from a forked repository"; "The `GITHUB_TOKEN` has read-only permissions in pull requests from forked repositories." So a paid eval on a fork PR gets no API key and cannot spend. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
14. "Running untrusted code on the `pull_request_target` trigger may lead to security vulnerabilities." Do not use it to run eval code from a PR. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
15. Repository secret: Settings, Secrets and variables, Actions, Secrets, "New repository secret"; CLI `gh secret set SECRET_NAME`. Use in a workflow as `env:` entry, example form `super_secret: ${{ secrets.SuperSecret }}`. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
16. A failing check blocks a merge only when "Require status checks to pass before merging" is on and the check is required: "all required status checks must pass before collaborators can merge". Required checks must be successful, skipped or neutral. A job skipped by a conditional reports Success; a path-skipped workflow stays Pending and blocks (see CORRECTION below). "make sure that job names are unique across all workflows." https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
   CORRECTION (2026-11-27, deepening): "skipped does not block" holds only for a JOB skipped by a conditional (`jobs.<job_id>.if`), which "reports Success". A WORKFLOW skipped by `paths` filtering leaves its checks "Pending", which "block merging" (page text: "Waiting for status to be reported"). See key facts 28 to 30 below. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
17. Job summary: append GitHub-flavored Markdown with `echo "{markdown content}" >> $GITHUB_STEP_SUMMARY`; each step has its own summary file, combined per job; each step's summary is limited to 1 MiB. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
18. Error annotation: `::error file={name},line={line},endLine={endLine},title={title}::{message}`; `file` defaults to `.github`, `line` and `endLine` default to `1`. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
19. Artifacts: `actions/upload-artifact@v7` with `name`, `path`, `if-no-files-found` (`warn` default, `error`, `ignore`) and `retention-days` (1 to 90). Use it to keep the run's results JSON for later comparison. https://github.com/actions/upload-artifact
20. Per-run cap in the Agent SDK: `max_budget_usd` (`float | None`, default `None`): "Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom." It counts only the call's own spend. `max_turns` (`int | None`, default `None`) caps agentic turns. https://code.claude.com/docs/en/agent-sdk/python
21. `ResultMessage` carries `subtype`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `session_id`, `stop_reason`, `total_cost_usd: float | None`. `subtype` is one of `"success"`, `"error_during_execution"`, `"error_max_turns"`, `"error_max_budget_usd"`, `"error_max_structured_output_retries"`. https://code.claude.com/docs/en/agent-sdk/python
22. `total_cost_usd` is a client-side estimate, "not authoritative billing data"; it can drift when pricing changes, the SDK does not recognize a model, or billing rules apply that the client cannot model. "Don't bill end users or trigger financial decisions from these fields." Both success and error results carry it; on `error_max_budget_usd`, `usage` leaves out the crossing response while `total_cost_usd` includes it. https://code.claude.com/docs/en/agent-sdk/cost-tracking
23. A single-shot `query()` raises after yielding an error result; connection or process failures yield no result message. Each independent `query()` result covers only its own call, so the harness adds totals itself. https://code.claude.com/docs/en/agent-sdk/cost-tracking
24. Hard spend limit outside the code: Console "Spend limits" lets you set a monthly limit below your tier's cap (cannot exceed the cap). Tier caps: Start $500, Build $1,000, Scale $200,000 USD per month. At your own limit, requests return HTTP 400, `invalid_request_error`, message starting `You have reached your specified API usage limits` (or `...specified workspace API usage limits`). At the tier cap, HTTP 429 with `error.details.error_code` of `enforced_spend_limit_reached` and no `retry-after`; "Retrying, including the SDK's automatic retries, fails until access resumes." https://platform.claude.com/docs/en/api/rate-limits
25. Workspace limits: you can set custom spend and rate limits per workspace to protect others from overuse; "If not set, workspace limits match the organization's limit." A separate workspace and key for CI would cap CI spend on its own (the page documents workspace limits; the suggestion to use one for CI is section 7). https://platform.claude.com/docs/en/api/rate-limits
26. Current prices per million tokens (input / output): Claude Haiku 5.5 from $0.10 / $0.50 (prompts up to 100,000 tokens; $0.50 / $2.50 above), Claude Sonnet 5.5 $2 / $10, Claude Opus 5.5 $4 / $20. Batch API is 50 percent off. https://platform.claude.com/docs/en/about-claude/pricing
27. GitHub-hosted runner time is billed separately from model spend (13.2 brief; billing page not reopened in this run, see section 8).

### 1b. Required check stuck Pending, and job timeout (added 2026-11, deepening)

28. Troubleshooting table: when "A workflow is skipped by path filtering", "Associated checks stay in a "Pending" state and block merging." In the page's example a PR that changes only a root file does not trigger a path-filtered workflow, so a required `build` check blocks the PR with "Waiting for status to be reported." https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
29. The page's fix for path-skipped checks is "Avoid requiring workflows that can be skipped." https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
30. For "A job is skipped by a conditional", the same table says "The job reports "Success"." Also: "If a check and a commit status have the same name, both must pass when that name is required." Together with fact 10 (`jobs.<job_id>.if`), this means: always trigger the workflow (no `paths` on the trigger), and skip the expensive work inside it with a job or step condition. The page states the two behaviours; the pattern built from them is section 7b. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
31. `jobs.<job_id>.timeout-minutes`: "The maximum number of minutes to let a job run before GitHub automatically cancels it. Default: 360". (Read from characters 200000 onward of the workflow-syntax page.) Six hours of default is a long time to leave a paid eval running; set a smaller value. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
30b. (added 2026-11-27, re-opened this run) The same troubleshooting table has a third row. Cause: "A job depends on a failed job". Result: "The dependent job is skipped and may not block merging". Fix: "Use `always()` with `needs` for required checks that depend on other jobs." So if the required `eval` job has `needs: unit-tests` and `unit-tests` fails, `eval` is skipped and the merge may not be blocked; the documented fix is `always()` with `needs` on the required check (a `gate-status` job with `needs: [unit-tests, eval]` and `if: always()` is one way to apply it, see 7b; the page does not name `gate-status`). https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
32. `permissions`: scopes include `contents` and `pull-requests`, each `read`, `write` or `none`. `pull-requests: write` is the example for adding a label. "If you specify the access for any of these permissions, all of those that are not specified are set to `none`." A job that comments on a PR therefore needs `pull-requests: write` (and `contents: read` to check out). https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax (first 100,000 characters read; permissions section only)

### 1c. Statistics for the gate: pass@k, pass^k, error bars, sample size (added 2026-11, deepening)

33. "pass@k measures the likelihood that an agent gets at least one correct solution in k attempts." "pass^k measures the probability that all k trials succeed." Each attempt at a task is a "trial". "Because model outputs vary between runs, we run multiple trials to produce more consistent results." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (the page gives definitions only; no formulas, no estimator, no CI method)
34. Anthropic's statistics paper, "A statistical approach to model evaluations", recommends five things. (1) Report the standard error of the mean (SEM, "derived from the Central Limit Theorem") with each score; "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 x SEM from the mean score." (2) "cluster standard errors on the unit of randomization"; clustered errors on popular evals "can be over three times as large as naive standard errors." (3) Reduce variance within questions by resampling answers from the same model several times. (4) Analyze paired differences: "Since the question list is shared across models, conducting a paired-differences test lets us eliminate the variance in question difficulty"; question-score correlations between frontier models are roughly 0.3 to 0.7. (5) Use power analysis: the relationship between observation count, statistical power and effect size, with the example "Model A outperforms Model B by 3 percentage points." The fetch did not return a binary-score SEM formula. https://www.anthropic.com/research/statistical-approach-to-model-evals (read through a summarising fetch tool; quotes are as returned)
35. SciPy: `scipy.stats.binomtest(k, n, p=0.5, alternative='two-sided')` returns a result with `k`, `n`, `alternative`, `statistic` ("The estimate of the proportion of successes") and `pvalue`; its `proportion_ci(confidence_level=0.95, method='exact')` method gives a confidence interval for the pass rate. The fetched page documented only `method='exact'`; I could not confirm `'wilson'` there. The page's example output shows the interval's field names: `ConfidenceInterval(low=0.05684686759024681, high=1.0)`, from `result.proportion_ci(confidence_level=0.95)`; so `.low` and `.high` are confirmed (re-opened 2026-11-27). https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html
36. Anthropic: "Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement." "An eval suite is a living artifact that needs ongoing attention and clear ownership to remain useful." Automated evals "Requires ongoing maintenance as product and model evolves to avoid drift." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### 1c-2. Bootstrap and sample size (added 2026-11-27, deepening; pages re-opened this run)

61. SciPy bootstrap signature: `scipy.stats.bootstrap(data, statistic, *, n_resamples=9999, batch=None, vectorized=None, paired=False, axis=0, confidence_level=0.95, alternative='two-sided', method='BCa', bootstrap_result=None, rng=None, random_state=None)`. `confidence_level` default 0.95; `n_resamples` default 9999; `method` options listed: `'percentile'` (interval from the bootstrap distribution), `'basic'` ("reverse percentile"), `'bca'` (bias-corrected and accelerated; the default is written `'BCa'`, so check which spelling your SciPy accepts). `data` must be a sequence of samples, e.g. `data = (data,)`. Example: `res = bootstrap(data, np.std, confidence_level=0.9, rng=rng)`; `print(res.confidence_interval)` gives `ConfidenceInterval(low=..., high=...)`. The page gives no explicit small-sample guidance; it says the interval is approximate (the page's demo covered 88 and 93 of 100) and that with `'BCa'` a degenerate bootstrap distribution (for example all values identical) can raise `DegenerateDataWarning` and give NaN bounds. Why it is weak with 2 to 5 tasks is NOT stated by the page (section 7). https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html
62. statsmodels `NormalIndPower.solve_power(effect_size=None, nobs1=None, alpha=None, power=None, ratio=1.0, alternative='two-sided')`: set exactly the one you want solved to `None`; returns that value. `effect_size` is the "standardized effect size, difference between the two means divided by the standard deviation"; `nobs1` is observations in sample 1 (sample 2 has `nobs1 * ratio`); `alpha` is the type I error probability (e.g. 0.05); `power` is "one minus the probability of a type II error" (e.g. 0.8). The page has no code example. https://www.statsmodels.org/stable/generated/statsmodels.stats.power.NormalIndPower.solve_power.html
63. statsmodels `proportion_effectsize(prop1, prop2, method='normal')`: effect size for two proportions, defined as `2 * (arcsin(sqrt(prop1)) - arcsin(sqrt(prop2)))`; only `'normal'` is implemented. Example on the page: `sm.stats.proportion_effectsize(0.5, 0.4)` returns `0.20135792079033088`. The page does not use the name "Cohen's h". https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_effectsize.html

### 1d. Gating on cost and latency (added 2026-11, deepening)

37. The harness fields available to gate on: `ResultMessage.total_cost_usd` (`float | None`), `duration_ms`, `duration_api_ms`, `num_turns` (fact 21). Anthropic says latency, token usage, cost per task and error rates "can be tracked on a static bank of tasks" (fact 3). `total_cost_usd` is an estimate and must not drive "financial decisions" (fact 22), so a cost gate is a regression signal ("cost per task rose"), not a bill. https://code.claude.com/docs/en/agent-sdk/cost-tracking and https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
38. Hosting page: the Agent SDK "spawns and supervises a `claude` CLI subprocess"; "A minimally provisioned container runs roughly $0.05 per hour, while a single long agent session can spend dollars in tokens." "No top-level session timeout": bound turns with `max_turns`. https://code.claude.com/docs/en/agent-sdk/hosting
39. Hosting page: `max_turns=20` example; if the limit is hit, "the result message's `subtype` is `error_max_turns` and the `query()` call raises an error after yielding it, so wrap the loop in a try block". A gate must treat these as failures to measure, not as passes. https://code.claude.com/docs/en/agent-sdk/hosting

### 1e. LLM-as-judge graders in CI and grader drift (added 2026-11, deepening)

40. "LLM-as-judge graders should be closely calibrated with human experts." For research agents: "LLM-based rubrics should be frequently calibrated against expert human judgment." The page does not discuss grader drift by name; the nearest statement is the "ongoing maintenance ... to avoid drift" line in fact 36. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
41. Anthropic's develop-tests page: design principle "Automate when possible" (multiple-choice, string match, code-graded, LLM-graded); "Prioritize volume over quality". Its LLM-grader examples carry the comment "Generally best practice to evaluate with a different model from the one used to generate the evaluated output", and ask the grader for "Output only the number." (1 to 5) or "Output only 'yes' or 'no'." The examples' own code uses `claude-opus-5-5` for both. The grading-tips section (rubrics, reason first) is beyond the part I could read (see section 8). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
42. Model IDs are "pinned snapshot[s]" (fact in section 2, models overview). A pinned judge model ID is the documented way to keep a judge from changing under you; a rubric or judge-prompt edit still changes scores, so it needs a baseline refresh. (The first half is from the models page; the second half is section 7.) https://platform.claude.com/docs/en/models/overview

### 1f. Eval diffs as PR comments, scheduled runs (added 2026-11, deepening)

43. Comments on a PR use the issue-comments endpoint: `POST /repos/{owner}/{repo}/issues/{issue_number}/comments`; "Every pull request is an issue, but not every issue is a pull request." https://docs.github.com/en/rest/issues/comments?apiVersion=2022-11-28
44. `actions/github-script@v9`: example `github.rest.issues.createComment({ issue_number: context.issue.number, ... })`; "By default, github-script will use the token provided to your workflow." The workflow needs `pull-requests: write` (fact 32). https://github.com/actions/github-script
45. `schedule` event: example `- cron: "15 4,5 * * *"`; "The shortest interval you can run scheduled workflows is once every 5 minutes."; "Scheduled workflows run on the latest commit on the default branch."; can be delayed under load; "In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days." Use it for a nightly or weekly drift run. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
46. Job summary (fact 17) and artifacts (fact 19) are the other two ways to publish a diff table and keep each run's JSON for a history.

### 1g. Batch API for evals (added 2026-11, deepening)

47. Message Batches API: "cutting costs by 50 percent"; "All usage is charged at 50 percent of the standard API prices" (Sonnet 5.5 batch $1 / $5 per MTok; Haiku 5.5 up to 100,000 tokens $0.05 / $0.25; Opus 5.5 $2 / $10). Limits: 100,000 requests or 256 MB per batch; "most batches completing within 1 hour"; results accessible when all requests complete or after 24 hours; batches "expire if processing does not complete within 24 hours"; results downloadable for 29 days. https://platform.claude.com/docs/en/build-with-claude/batch-processing
48. Request shape: `requests` list of `{custom_id, params}`; `custom_id` must match `^[a-zA-Z0-9_-]{1,64}$`; `params` are standard Messages parameters. Python: `client.messages.batches.create(requests=[...])`, `client.messages.batches.retrieve(id)` (poll until `processing_status == "ended"`; starts as `in_progress`), `client.messages.batches.results(id)` (streams .jsonl). Result types: `succeeded`, `errored` (not billed), `canceled` (not billed), `expired` (not billed). `request_counts` has `processing`, `succeeded`, `errored`, `canceled`, `expired`. https://platform.claude.com/docs/en/build-with-claude/batch-processing
49. Not supported in batches: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`. Also: "batches might go slightly over the spend limit configured in the Claude Console for your Workspace." Params are validated asynchronously, so errors appear when the whole batch ends; the page advises testing the request shape with the Messages API first. https://platform.claude.com/docs/en/build-with-claude/batch-processing
50. Limit for a gate: the Batch API takes Messages requests. The Agent SDK runs an agent loop in a `claude` CLI subprocess (fact 38), and I found no page saying agent-SDK runs can be batched. So Batch suits single-call graders (such as an LLM judge) or single-turn tasks, not the full 9.3 agent trials (section 7). https://code.claude.com/docs/en/agent-sdk/hosting and https://platform.claude.com/docs/en/build-with-claude/batch-processing

### 1h. Record-and-replay and caching (added 2026-11, deepening)

51. VCR.py: `vcr.use_cassette(...)` records HTTP interactions on first run and replays them later. Record modes: `once` (default; replays, records only if no cassette file exists, new requests then raise an error), `new_episodes` (records new, replays saved), `none` (replays; any new request raises an error), `all` (records everything, never replays). The page did not cover `filter_headers`. https://vcrpy.readthedocs.io/en/latest/usage.html
52. Because the Agent SDK's HTTPS calls to `api.anthropic.com` come from the `claude` CLI subprocess, not from your Python process (fact 38), an in-process HTTP recorder in the test process would not see them. This is my inference from the hosting page; I did not test it (section 7).
53. Promptfoo: `--no-cache` is "Do not read or write results to disk cache"; the GitHub Action page says caching "saves cost and time because it stores LLM requests and outputs" (`actions/cache` on `~/.cache/promptfoo`). https://www.promptfoo.dev/docs/usage/command-line/ and https://www.promptfoo.dev/docs/integrations/github-action/

### 1i. Eval frameworks in CI (added 2026-11, deepening)

54. Promptfoo CLI: `--repeat <number>` "Number of times to run each test"; `-j, --max-concurrency`; `-o, --output <paths...>` (csv, txt, json, jsonl, yaml, yml, html, xml, junit.xml). Exit code `100` when there is "at least 1 test case failure" or the pass rate falls below the threshold; exit code `1` for other errors; override with `PROMPTFOO_FAILED_TEST_EXIT_CODE`. `PROMPTFOO_PASS_RATE_THRESHOLD`: "Set a minimum pass rate threshold (as a percentage). If not set, defaults to 100% (no failures allowed)". https://www.promptfoo.dev/docs/usage/command-line/
55. Promptfoo assertions: pass/fail is decided by the combined weighted score against a test-level `threshold`; "Omit the test-level threshold to require every nonzero-weight assertion to pass."; `weight: 0` "makes it pass and excludes its score from the aggregate." The page does not say how `llm-rubric` maps to pass/fail. https://www.promptfoo.dev/docs/configuration/expected-outputs/
56. Promptfoo GitHub Action: `promptfoo/promptfoo-action@v1`, inputs `github-token` (required), `prompts` (required, glob), `config` (required), `openai-api-key`, `cache-path`; needs `pull-requests: write`; posts results to the PR with a link to the web viewer's before-vs-after comparison; needs Node.js `>=22.22.0`. The article's example triggers on `pull_request` with `paths: - 'prompts/**'` (a path filter, so fact 28 applies if you make it required). https://www.promptfoo.dev/docs/integrations/github-action/
57. Inspect AI (UK AI Security Institute and Meridian Labs): `pip install inspect-ai`; `inspect eval <file.py> --model anthropic/claude-sonnet-5-5` with `ANTHROPIC_API_KEY` set; scorers include `model_graded_qa()` and `includes()`; `inspect view` shows results. https://inspect.aisi.org.uk/
58. Inspect options: `--limit` "Limit samples to evaluate by specifying a maximum (e.g. `10`) or range (e.g. `10-20`)"; `--epochs` "Number of times to repeat each sample (defaults to 1)"; `--max-samples`; `--fail-on-error` "Threshold of sample errors to tolerate (by default, evals fail when any error occurs)", a value between 0 and 1 is a proportion, above 1 a count; `--log-dir` (default `./logs`); `--sample-id`. The page documents no exit codes. https://inspect.aisi.org.uk/options.html
59. Braintrust: `braintrustdata/eval-action@v2`, with `api_key: ${{ secrets.BRAINTRUST_API_KEY }}`, `runtime` (`node`, `python` or `go`), optional `report_scores` and `report_metrics`; permissions `pull-requests: write` and `contents: read`; it "automatically posts a comment with results to the pull request." The action section does not document how a failing eval blocks a merge; `bt eval` "returns a non-zero exit code if any eval throws an exception"; the page suggests `--first N` or `--sample N` smoke runs on PRs and the full run on merges. https://docs.braintrust.dev/evaluate/run-in-ci
60. Anthropic's article describes Braintrust as "a platform that combines offline evaluation with production observability and experiment tracking" and Harbor as "designed for running agents in containerized environments"; it does not mention Promptfoo or Inspect. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

## 2. Setup facts

- Accounts: a GitHub repository (13.1/13.2) and an Anthropic API key with credits (pricing page: "New users receive free credits to test the API"). https://platform.claude.com/docs/en/about-claude/pricing
- Environment variable: `ANTHROPIC_API_KEY`, per the 9.3 lesson (SDK does not load `.env`). In CI, store as repository secret (name chosen by the learner; `ANTHROPIC_API_KEY` is the 9.3 lesson's name) and pass via `env:`. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
- Install: `pip install claude-agent-sdk` (Python 3.10 or later); use a venv. https://code.claude.com/docs/en/agent-sdk/python and https://pypi.org/project/claude-agent-sdk/
- Model IDs (Claude API ID = alias): `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-fable-5-2`. "Every Claude model ID is a pinned snapshot." The 9.3 harness uses the alias `"sonnet"`; for a stable baseline pin a full ID. https://platform.claude.com/docs/en/models/overview
- Cost control layers: (1) `max_budget_usd` and `max_turns` per trial, (2) harness total cap (`TOTAL_BUDGET_USD`), (3) step-level `timeout-minutes` and job-level `timeout-minutes` (default 360, fact 31), (4) Console monthly spend limit or a workspace limit. Sources in section 1.
- Workflow path: `.github/workflows/<name>.yml` (13.2 lesson/brief; page https://docs.github.com/en/actions/get-started/understand-github-actions not reopened here).
- Cost of GitHub runner minutes: see 13.2 brief; not reopened this run.

### Setup facts for the deepening topics (added 2026-11, deepening)

- Workflow permissions for PR comments: `permissions:` with `pull-requests: write` and `contents: read` (fact 32). https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- Statistics in Python: `scipy` (`scipy.stats.binomtest`); install `pip install scipy` (package name from the SciPy docs domain; the install command itself was not on the page I opened). https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html
- Batch API: same `anthropic` Python package and `ANTHROPIC_API_KEY`; the batch page shows header `anthropic-version: 2026-10-21`. Batches are scoped to a Console workspace. https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Optional frameworks (not needed for the lab): `pip install inspect-ai` (Inspect); `promptfoo/promptfoo-action@v1` needs Node.js `>=22.22.0` (Node 24 recommended by the article); Braintrust needs a `BRAINTRUST_API_KEY` secret and an account. Sources in key facts 56 to 59.
- Scheduled drift run: `on: schedule: - cron: "..."` runs on the default branch only (fact 45).
- Cost: Batch API halves the price (fact 47); every added grader call (LLM judge) is extra model spend inside the same spending limit.

## 3. Reference code

### A. Concurrency block (official)
Source: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
```yaml
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
```
Changes: Unchanged (three lines as quoted by the fetch tool; indentation as given).

### B. Upload artifact (official)
Source: https://github.com/actions/upload-artifact
```yaml
- uses: actions/upload-artifact@v7
  with:
    name: my-artifact
    path: path/to/artifact/
    if-no-files-found: error
    retention-days: 5
```
Changes: Unchanged.

### C. Reading cost safely from a result (official, Python)
Source: https://code.claude.com/docs/en/agent-sdk/cost-tracking
```python
from claude_agent_sdk import query, ResultMessage
import asyncio


async def main():
    total_spend = 0.0
    prompts = [
        "Read the files in src/ and summarize the architecture",
        "List all exported functions in src/auth.ts",
    ]
    for prompt in prompts:
        try:
            async for message in query(prompt=prompt):
                if isinstance(message, ResultMessage):
                    cost = message.total_cost_usd or 0
                    total_spend += cost
                    print(f"This call: ${cost}")
        except Exception as error:
            print(f"Call failed: {error}")

    print(f"Total spend: ${total_spend:.4f}")


asyncio.run(main())
```
Changes: removed the three comment blocks in the original (the explanations of raise-after-error-result); logic unchanged. Note the original treats `None` as 0; the 9.3 lesson treats it as unknown (section 7).

### D. Batch: poll and read results (official, Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/batch-processing
```python
import anthropic
import time

client = anthropic.Anthropic()

MESSAGE_BATCH_ID = "msgbatch_01HkcTjaV5uDC8jWR4ZsDV8d"

while True:
    message_batch = client.messages.batches.retrieve(MESSAGE_BATCH_ID)
    if message_batch.processing_status == "ended":
        break
    print(f"Batch {MESSAGE_BATCH_ID} is still processing...")
    time.sleep(60)

for result in client.messages.batches.results(MESSAGE_BATCH_ID):
    outcome = result.result
    match outcome.type:
        case "succeeded":
            print(f"Success! {result.custom_id}")
        case "errored":
            if outcome.error.error.type == "invalid_request_error":
                print(f"Validation error {result.custom_id}")
            else:
                print(f"Server error {result.custom_id}")
        case "expired":
            print(f"Request expired {result.custom_id}")
```
Changes: joined the page's two separate snippets (polling loop, results loop) into one file; added `import anthropic`; removed the original comments and the final `print(message_batch)`; the page's results loop has no `canceled` case, left as is.

### E. Comment on a PR from a workflow (official fragment, condensed) (added 2026-11, deepening)
Source: https://github.com/actions/github-script
```yaml
uses: actions/github-script@v9
...
github.rest.issues.createComment({
  issue_number: context.issue.number,
```
Changes: this is only the fragment the fetch tool returned, not a complete step. The `with: script:` wrapper, and the `owner`, `repo`, `body` fields, were not confirmed from the page (section 8); the lesson must fill them in from the page or the REST docs (fact 43).

### F. Promptfoo action usage (official, condensed from summary) (added 2026-11, deepening)
Source: https://www.promptfoo.dev/docs/integrations/github-action/
```yaml
on:
  pull_request:
    paths:
      - 'prompts/**'
permissions:
  pull-requests: write
steps:
  - uses: promptfoo/promptfoo-action@v1
    with:
      github-token: ${{ secrets.GITHUB_TOKEN }}
      prompts: 'prompts/**/*.json'
      config: 'prompts/promptfooconfig.yaml'
```
Changes: condensed from the fetch tool's summary of the article (the full YAML could not be quoted); the Node setup and cache steps and the `openai-api-key` and `cache-path` inputs were removed. Not a verbatim copy.

## 4. Versions (read 2026-11-26)

- `claude-agent-sdk` 0.2.189, released 2026-11-25, Python 3.10 or later. https://pypi.org/project/claude-agent-sdk/
- `actions/upload-artifact@v7` (major tag shown on the repo page). https://github.com/actions/upload-artifact (the 13.2 brief showed `@v4` from the GitHub Python guide; the repo page shows `v7`. Use `v7` and check.)
- Model IDs: `claude-haiku-5-5`, `claude-sonnet-5-5` (see section 2). https://platform.claude.com/docs/en/models/overview
- `actions/checkout` and `actions/setup-python` versions: not reopened this run; 13.2 brief says `@v6` and `@v5` from the GitHub Python guide (unverified now). Use whatever the learner's 13.2 workflow uses.

### Versions added 2026-11-27 (deepening)

- Anthropic API version header shown on the batch page: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/batch-processing
- `actions/github-script@v9`. https://github.com/actions/github-script
- `promptfoo/promptfoo-action@v1`; Node.js `>=22.22.0`. https://www.promptfoo.dev/docs/integrations/github-action/
- `braintrustdata/eval-action@v2`. https://docs.braintrust.dev/evaluate/run-in-ci
- `scipy.stats.binomtest` signature `binomtest(k, n, p=0.5, alternative='two-sided')` (SciPy version not shown in the fetch). https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html
- `inspect-ai` package version not shown on the page.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Demystifying evals for AI agents | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Regression vs capability evals, CI use, noise, baselines | 9.3 | 25 min | Essential |
| Track cost and usage (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/cost-tracking | `total_cost_usd` is an estimate, error-result costs, summing calls | 9.3 | 15 min | Essential |
| Rate limits: spend limits section | https://platform.claude.com/docs/en/api/rate-limits | Console spend limit, workspace limits, spend-cap errors | none | 15 min | Essential |
| Workflow commands (summary and annotations) | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands | `$GITHUB_STEP_SUMMARY`, `::error::` | 13.2 | 10 min | Optional |
| Events that trigger workflows | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows | pull_request types, paths filter, fork secrets, pull_request_target | 13.2 | 30 min | Optional |
| About protected branches | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches | Required status checks make the gate block | 13.2 | 20 min | Essential |
| Troubleshooting required status checks (added 2026-11, deepening) | https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks | Path-skipped workflow leaves check Pending; job skipped by `if` reports Success | 13.2 | 10 min | Essential |
| A statistical approach to model evaluations (added 2026-11, deepening) | https://www.anthropic.com/research/statistical-approach-to-model-evals | SEM, 95% CI, clustering, paired differences, power analysis | 9.3 | 25 min | Essential |
| Batch processing (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/batch-processing | 50 percent discount, limits, `custom_id`, result types, polling | 9.3 | 20 min | Optional |
| Promptfoo CLI and GitHub Action (added 2026-11, deepening) | https://www.promptfoo.dev/docs/usage/command-line/ and https://www.promptfoo.dev/docs/integrations/github-action/ | Exit code 100, pass-rate threshold, `--repeat`, PR comment action | 13.2 | 20 min | Optional |
| Inspect AI options (added 2026-11, deepening) | https://inspect.aisi.org.uk/options.html | `--limit`, `--epochs`, `--fail-on-error`, `--log-dir` | 9.3 | 15 min | Optional |
| Braintrust: run evals in CI (added 2026-11, deepening) | https://docs.braintrust.dev/evaluate/run-in-ci | `braintrustdata/eval-action@v2`, PR comment, smoke runs | 13.2 | 15 min | Optional |

## 6. Maturity

Gating CI on an evaluation score is Emerging as a practice for agents. CI itself and required checks are Established (13.2). The Anthropic article recommends running evals in CI/CD but names no threshold method or tool, and says agent results are noisy. The Agent SDK is 0.x (0.2.189) and its cost field is an estimate, so tooling is Emerging.

Added 2026-11-27 (deepening): confidence-interval and paired-comparison reporting is Established in statistics and is recommended by Anthropic's research post for model evals; applying it to a small CI sample is my judgement (Emerging). Eval-framework GitHub Actions (promptfoo, Braintrust) are vendor tools with moving versions: Emerging. Batch API is stable per its page (`featureMetadata.status: stable`). Replaying recorded agent-SDK runs is Experimental (nothing official found).

## 7. Team advice, not from the docs

### 7b. Deepening advice (added 2026-11, deepening; none of this is stated by a source)

- Required check plus path filter (the confirmed defect). Pattern built from facts 28 to 30: no `paths` on the `pull_request` trigger. First job `changes` computes whether eval-relevant files changed (for example `git diff --name-only origin/${{ github.base_ref }}...HEAD` matched against `agent/`, `prompts/`, `evals/`, `gate.py`, `baseline.json`) and outputs `run_eval=true|false`. The `eval` job has `needs: changes` and `if: needs.changes.outputs.run_eval == 'true'`; per fact 30 a conditionally skipped job reports Success. Require the check named by the `eval` job, and also `unit-tests` (or a final tiny `gate-status` job with `needs: [unit-tests, eval]` and `if: always()` that fails when either failed). The documented part is fact 30b: a dependent job skipped after a failed job "may not block merging", and the page's fix is "Use `always()` with `needs` for required checks that depend on other jobs." The job name `gate-status` and its exact script are my design. Learner must test it: open a docs-only PR and confirm the check goes green, not Pending. I did not run this.
- Per-task regression detection: store per-task `passes` and `trials` in baseline and results. Fail if any previously always-passing task now fails any trial ("pass^k"-style, strict, good for regression suites per fact 2), and report the aggregate pass rate with a binomial interval (fact 35). With 3 trials a pass rate has a very wide interval; say so in the PR comment instead of pretending precision.
- Tolerance method (replaces "a team choice"): run the unchanged agent N times (for example 10), measure the spread of the aggregate pass count, and set the tolerance just beyond it. Re-measure after any model, prompt or task change. For small samples prefer an exact test on paired per-task outcomes over a z-interval; the CLT-based 1.96 x SEM rule (fact 34) is weak at 5 tasks.
- pass@k vs pass^k for a gate: use pass^k ("all k trials succeed", fact 33) for tasks that must never break; use pass@k only for capability tracking, since it hides flakiness.
- Cost and latency gates: compare mean `cost_usd` per task and p50/p95 `latency_s` to baseline with a ratio tolerance (for example fail if mean cost per task rises more than 30 percent; value is a choice). Latency on shared CI runners is noisy and includes queueing; gate on `num_turns` and cost first, report latency without failing. Treat `total_cost_usd` of `None` as unknown (fact 22).
- Judge graders in CI: pin the judge model ID, keep the judge prompt in the repo, keep a small human-labelled calibration set (for example 20 cases) and run it in a nightly job; if judge agreement drops, treat it as grader drift and freeze the gate until recalibrated. The agreement metric (percent, kappa) is my suggestion; fact 40 only says to calibrate. Use deterministic code graders for the PR gate where possible, since they cost nothing and cannot drift.
- Baseline refresh workflow: refresh only via a separate workflow (`workflow_dispatch`) that regenerates `baseline.json` on `main`, opens a PR with the diff table, and needs a reviewer. Never refresh in the same PR that changes the agent. Record model ID, task-set hash, harness commit, date and N in the baseline.
- Drift tracking: a `schedule` workflow (fact 45) runs the same sample on `main` nightly or weekly, uploads `results.json` as an artifact (fact 19) with the date in the name, and appends a row to a committed CSV or posts the summary. Compare against the last N runs. Drift here means the same code scoring differently over time (provider-side change, unpinned alias, grader change), which a per-PR gate cannot see. Note that a scheduled workflow only runs on the default branch and may pause after 60 idle days in public repos (fact 45).
- PR comment of the diff: write the table to `$GITHUB_STEP_SUMMARY` first (always works, no extra permission); add a comment step only if the learner wants it, with `pull-requests: write`. Update one comment instead of posting a new one on every push (the update call was not verified).
- Cheap CI sample plus full nightly: small sample on PRs, full suite nightly on `main` (the Braintrust page suggests the same split, fact 59).
- Record-and-replay: a vcrpy-style cassette will not see the Agent SDK's traffic (fact 52, my inference), so cache at the harness level instead: key a JSON cache on (task id, trial index, model ID, hash of system prompt and tool definitions) and store the trial record. Use it to test the gate logic and PR-comment formatting for free. A cache hit must never be used for the real gate, since it would hide the regression the gate exists to catch. Cached cost is zero; do not add it to the spending total.
- Batch API fits an LLM-judge grader step (single Messages call per grade, 50 percent off, but results can take up to 24 hours per fact 47), so it suits the nightly run, not a blocking PR gate. Match results to inputs by `custom_id`, not by order (the page's statement on ordering was not read).
- Frameworks: for a first lesson keep the hand-written `gate.py`, then show one framework (Inspect `--epochs` and `--limit` map directly onto trials and sample size; Promptfoo exit code 100 and `PROMPTFOO_PASS_RATE_THRESHOLD` map directly onto a gate). Frameworks add their own dependencies, accounts and secrets; weigh that against the plain script.

- Worked sample size (my arithmetic, not run, not from a source; inputs and formula from facts 62 and 63). Detect a fall from 0.95 to 0.80 pass rate, alpha 0.05 two-sided, power 0.8. Effect size = 2 * (arcsin(sqrt(0.95)) - arcsin(sqrt(0.80))) = 2 * (1.3453 - 1.1071) = about 0.476. With the usual normal approximation n per group = (1.96 + 0.8416)^2 / 0.476^2 = about 35 trials per group. Learner should check with `NormalIndPower().solve_power(effect_size=es, alpha=0.05, power=0.8)`. This treats baseline and candidate as two independent groups of trials; tasks are clustered, so real need is larger (fact 34). A 5-task, 3-trial gate has 15 trials, under half of that. Cost: trials x mean cost per trial from the learner's own Sample 3 run; I do not have that figure.
- Bootstrap with few tasks (my judgement): a per-task resample of 2 to 5 tasks has only a handful of distinct resamples, and a resample can contain all-identical values (the page's `DegenerateDataWarning` case), so intervals are unreliable. Prefer the exact binomial interval (fact 35) and show counts.

### 7a. Original advice

- The gate is plain code: the 9.3 harness writes a results JSON; a small `gate.py` loads `baseline.json` and `results.json`, computes pass rate per task, and calls `sys.exit(1)` with a message when the drop exceeds a tolerance. The block comes from the non-zero exit plus a required check (facts 5, 6, 16).
- Because runs are noisy (fact 4), do not gate on exact equality. Use a tolerance (for example, fail if the pass rate drops more than one task) and several trials per task; show counts, not just rates. A tolerance value is a team choice; tune it by running the unchanged agent several times.
- Gate on failure to measure, too: if the budget cap stopped the run early, the sample is incomplete, so fail (or mark inconclusive) rather than pass. Treat `total_cost_usd` of `None` as unknown, per 9.3.
- Spending limit design: small sample (for example 3 to 5 tasks, 3 trials), cheap model (Haiku 5.5 is the cheapest in the pricing table, but a baseline must be recorded with the same model as the gate), `max_budget_usd` per trial, `TOTAL_BUDGET_USD` per run, concurrency group to cancel stale runs, `paths` filter so docs-only changes skip the eval (superseded, see CORRECTION below), and a separate Anthropic workspace and key with its own spend limit. Cost per run = tokens x prices in fact 26; the learner should compute an estimate before the first run.
- Run order: unit tests job first, eval job `needs` it (fact 8). Run the paid eval on `pull_request` from the same repo, and not on forks (no secrets, fact 13). Offer `workflow_dispatch` as a manual-only variant.
- CORRECTION (2026-11-27): the earlier advice above to use a `paths` filter "so docs-only changes skip the eval" is unsafe if the eval check is REQUIRED: a path-skipped workflow leaves the required check Pending and blocks the merge (facts 28 to 30). Use the always-run-then-skip-inside pattern in section 7b instead.
- Baseline: commit `baseline.json` to the repo, so changing it is a reviewed change. Regenerating the baseline should be a deliberate, separate step. Store the model ID, the task set version and the date in it.
- Planted regression: have the learner make a deliberate bad change (for example, break the agent's system prompt or tool description, or lower a grader's expected value), push it, see the red required check, then revert. Also prove no false block by running unchanged code.
- Local-only route (no push): run the 9.3 harness, then `gate.py`, and check `echo $?` is 0 then 1. Zero-cost route: a fake `run_agent` that returns canned results (and a planted regression flips one answer), so the gate logic can be tested with `pytest` without API calls. Fallback starter if 9.3 code is unusable: a stub results JSON and a baseline of the same shape.
- Approval gate: pushing, creating the secret and turning on the required check leave the workspace; the learner approves each.
- Learning prototype: not production-ready; pin action SHAs beyond a prototype (13.2 advice).
- Do not use the SDK `total_cost_usd` as billing truth (fact 22); the Console spend limit is the hard stop.

## 8. Could not verify

- RESOLVED 2026-11-27: job-level `timeout-minutes` found (fact 31). Earlier note "not found" is closed.
- Version tags of `actions/checkout` and `actions/setup-python`: not reopened.
- GitHub-hosted runner pricing: not reopened this run.
- A documented method for baseline comparison, statistical thresholds or significance in the Anthropic article: the article says nothing on gating thresholds; the tolerance advice is mine.
- Whether `max_budget_usd` is enforced exactly when `total_cost_usd` is `None` for a run: not found.
- Exact Console screen text for a workspace spend limit (not opened beyond the rate-limits page).
- No code in this brief was run.

### Could not verify (added 2026-11-27, deepening)

- Anthropic develop-tests page, LLM-based grading tips section (detailed rubrics, reason before verdict): the page is 151,306 characters; the fetch showed only the design principles and examples; the grading section was not reached.
- Resolved 2026-11-27: `.low` and `.high` interval field names (fact 35); bootstrap signature (fact 61); power parameters (facts 62, 63). Still unverified: no official page opened gives a worked "95 to 80 percent" sample-size figure, the 35-trials number is my arithmetic (section 7); no official page states bootstrap is weak at 2 to 5 tasks.
- Wilson interval: SciPy `binomtest.proportion_ci` page showed only `method='exact'`; no official source opened for the Wilson formula. The anthropic research post gave no binary-score SEM formula in the fetched text.
- Exact unbiased pass@k estimator: not in any page opened. Anthropic's article gives only the two definitions.
- Batch API: whether results come back in input order was not read (assume not; match on `custom_id`). Whether Agent SDK runs can be batched: no page says so; I found none.
- `actions/github-script` full step syntax (`script:` wrapper, `owner`, `repo`, `body`) and updating an existing comment: not confirmed.
- Promptfoo `llm-rubric` pass/fail mapping, `--fail-on-error`; Braintrust action's merge-blocking behaviour; Inspect exit codes: not documented on the pages opened.
- Promptfoo workflow YAML, Braintrust and github-script content came through a summarising fetch tool, not raw text.
- Workflow-level path filter behaviour for `pull_request` was read from the troubleshooting page; the exact `Expected` wording the GitHub UI shows was not seen.
- Whether a skipped job inside an always-triggered workflow satisfies a required check named by that job: the troubleshooting page says the job reports "Success"; I did not run it. (The dependency-skip case is NOT unknown: the page documents it, see fact 30b.) Still not run: the exact `gate-status` YAML; the page gives only the `always()` with `needs` advice.
- DEPTH_AUDIT item "Drift tracking (in the ROADMAP title)": no official page defines it for evals; only the scheduled-run mechanism is verified.
