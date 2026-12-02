# 13.4 Interview questions — Claude Code in a CI pipeline

Nine questions (five original, four senior-level questions added in 2026-11) an interviewer may ask for an agent engineering role. They map to JD lines R4 (integrate Claude Code into CI/CD pipelines for code review, test generation and more) and R5 (guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, least-privilege tool access).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Where you can, use your own lab: "in my practice repository, the first run ..." is stronger than a general statement. Remember the maturity: the action is **Emerging** and the test-proposal workflow is **Experimental**. Say so.

---

## Question 1 — Walk me through what happens from a developer opening a pull request to an inline comment appearing

**A strong answer contains**

- The `pull_request` event (opened, synchronize, ready_for_review, reopened) starts the workflow, GitHub starts a runner and applies the job's `permissions:` block.
- Checkout, then `anthropics/claude-code-action@v1` starts Claude Code with the `prompt` and `claude_args`.
- The action checks who triggered it. No write access, or a bot not on `allowed_bots`: the run fails. A fork pull request is skipped by default: the step succeeds without Claude's outputs and `structured_output` is empty.
- The `prompt` sets automation mode. The `code-review` skill decides if the pull request needs review at all (drafts, trivial and already-commented ones are skipped).
- The agent loop runs under `--max-turns` and the tool rules. Findings are posted through the inline-comment MCP server, which the action starts only because `--allowedTools` names the tool, and only with `--comment` in the prompt.
- A person reads the comments and decides. Nothing is merged by the agent.

**A common weak answer**

"A GitHub Action runs Claude and it comments on the code." This skips the permission layers, the skip conditions and the `--allowedTools` and `--comment` details. It does not show that the candidate has run one.

---

## Question 2 — How do you keep an agent in CI from spending too much?

**A strong answer contains**

- Several layers used together: `timeout-minutes`, `--max-turns` (no limit by default, print mode only), `--max-budget-usd` (print mode only, a client-side estimate), a `concurrency` group with `cancel-in-progress: true`, a concise `CLAUDE.md`, and specific requests. A spend alert in the Console and a separate low-limit API key for CI.
- What each one cannot do: the budget is an estimate and spend can pass it, so set it well below the real budget; turns do not bound the cost of one big turn; the timeout does not stop cheap but pointless runs.
- Keeping output short: top N findings, each with file and line.
- Honesty about unknowns: prices were not checked, the numbers are placeholders, and you would measure real runs.
- A concrete example: "I set a one-turn limit in my lab and wrote down what the run looked like."

**A common weak answer**

"I set a max budget." One flag, treated as exact. It misses the other layers and the fact that the cap is an estimate.

---

## Question 3 — The agent reads pull request text from people you do not fully trust. What can go wrong, and how is the pipeline set up to limit it?

**A strong answer contains**

- Prompt injection: pull request text and hidden content (HTML comments, invisible characters, image alt text) can carry instructions. The action sanitises much of it, but "bypasses may emerge", so it is reduced, not removed.
- Layer 1: read-only workflow permissions (`contents: read`, `pull-requests: read`, `issues: read`, plus `id-token: write` for authentication).
- Layer 2: an explicit permission mode and a tight allowlist, with `Bash`, `Edit` and `Write` removed when the job does not need them, and a push blocked with `--disallowedTools "Bash(git push:*)"`.
- Who can start a run: write access needed, bots rejected unless listed, fork pull requests skipped by default, secrets withheld from fork runs on public repositories. `restrict_untrusted_prs` is on by default.
- Base-branch files: `.claude/`, `.mcp.json` and `CLAUDE.md` come from the base branch on pull requests.
- Dangerous setups to avoid: `pull_request_target` or `workflow_run` with a plain checkout of an untrusted ref, `allowed_non_write_users`, broad rules such as `Write` or `Bash(git:*)`.
- A test: "I asked the agent to run a push in my lab and showed it was denied."

**A common weak answer**

"The model won't follow malicious instructions" or "auto mode handles it". Both rely on the model or a classifier as the boundary. The security guide says auto mode is "a review, not a boundary".

---

## Question 4 — Your team wants the agent to write tests in CI. How would you design it, and how would you know the tests are any good?

**A strong answer contains**

- Say plainly that there was no official test-generation workflow in the sources, so this is your own design from documented parts, and it is **Experimental**.
- The agent proposes and a person decides: output as a patch, a suggestion or a new branch, never edits to source files or existing tests in the same run. In the lesson's version the agent has only `Read`, `Glob` and `Grep`, and the proposals are printed to the log.
- Structured output with a schema, `--json-schema`, and a later step that reads `structured_output` with a `|| '{}'` fallback because it is a string and is empty on skipped runs.
- Treat the agent's output as untrusted: validate the file path, the size and the count before writing anything.
- Run the existing suite on the proposed tests.
- Quality: mutate the code on purpose and confirm the test fails. A test that passes no matter what proves nothing. Reviews and tests are AI output and may be wrong.
- Limits and what the design does not do: it does not run the tests, post comments, or prove usefulness.

**A common weak answer**

"Let the agent write the tests and commit them if they pass." This lets the agent edit the repository unattended and equates a green test with a good test.

---

## Question 5 — Would you make the agent's review a required check before merge? Why, or why not, and what are the alternatives to your own pipeline?

**A strong answer contains**

- No, not on its own. A skipped fork run succeeds without Claude's outputs, so a required check that only runs the action can pass without a review. The review skill also skips drafts, trivial and already-commented pull requests, so a green job can mean no review; the docs do not state the job result for those, so say you would observe it. (A user without write access or an unlisted bot makes the run fail, not skip.) The review is AI output and can miss bugs. The agent is an advisor, findings go to humans as comments, and nobody auto-merges on its word.
- If a check is wanted, test for an empty output explicitly instead of trusting green.
- The alternatives with trade-offs: the action with the `code-review` plugin (open to any API key, you own limits and security); managed Code Review (Team and Enterprise, GitHub only, runs on Anthropic infrastructure, read-only, posts a check run, focused on correctness, not missing test coverage); a headless `claude -p` script in any CI (same flags, but `--bare` skips CLAUDE.md, plugins and MCP servers, and you write the posting step); interactive `@claude` (not every change gets reviewed).
- A statement about maturity: the action has a stable `@v1` tag but defaults and model IDs in the docs change, so pin the model with `--model` and verify the ID.

**A common weak answer**

"Yes, so no bad code gets merged." This treats the agent as a gate and ignores that a skipped fork run passes without a review. A second weak answer lists the options with no trade-offs.

---

## Senior-level questions added 2026-11 (deepening)

Questions 6 to 9 are at senior level. They need the lesson's sections 3.10 to 3.17. Say what is verified and what is team design. A senior answer separates the two.

## Question 6 — You run an AI reviewer on every pull request. How do you know it is any good, and how do you stop it from becoming noise? (added 2026-11, deepening)

**A strong answer contains**

- The honest starting point: the docs give no precision, recall or acceptance-rate method for the action. They say reviews "may miss bugs, security vulnerabilities, or other issues". Measurement tools such as the dashboard and the severity-count line in the check run exist for managed Code Review only, so you build your own.
- A labelled set: 10 to 20 past pull requests with known bugs plus some clean ones. Run the reviewer on each. Count true findings, false positives and misses. Precision = true findings / all findings; recall = bugs found / known bugs. Say the sample is small and the numbers are rough. Fix the matching rule (for example file plus a line tolerance) before you compare two prompts, and re-run after every prompt change.
- A cheap production proxy: a finding thread resolved after a pushed fix versus resolved with no change. Log both. The managed dashboard's "auto-resolved" count is the same idea.
- Levers against noise that are verified: the plugin's confidence filter (0 to 100, drops below 80, edit `commands/code-review.md` to change it); what the plugin does not report (pre-existing issues, linter-catchable issues, pedantic nits). Levers that are team design: a cap and Important/Nit labels written into your own prompt and tested after the fact, a short `CLAUDE.md`, skipping paths CI already enforces.
- A trap they know: `REVIEW.md` is documented for managed Code Review, not for the action.

**A common weak answer**

"We read the comments and fix the prompt if they are bad." No measurement, no baseline, no way to compare two prompts. Another weak answer quotes the managed dashboard as if it covered a self-hosted action, or cites a precision number with no sample behind it.

---

## Question 7 — A 3,000-line pull request comes back with a green job and no comments. Diagnose it and design the pipeline so it cannot happen silently. (added 2026-11, deepening)

**A strong answer contains**

- What is verified: a green job is not a review. For the fork skip the docs say the step succeeds without Claude's outputs. For drafts and trivial pull requests the job result is not stated in any page read. The action pages say nothing about large diffs.
- What is one user's report, not official guidance: issue #25662 (older plugin version, closed as a duplicate, locked, not re-tested): a diff of about 41K tokens, output over the tool limit saved to a file, a `Read` failure over a 25,000-token limit, subagents out of turns, `--max-turns` applied only to the main agent, exit code 0 with no subagent result in the log (the reported workflow had no `--comment`, so the absence of comments alone proves nothing). In the model answer, first check the prompt has `--comment`, then read the log for subagent results. Say current behaviour is unknown and you would reproduce it on a synthetic big diff.
- Design: a job-level draft guard; a pre-step measuring the diff bytes with a placeholder threshold chosen from your own runs, with a visible warning and a "please split" path above it; a post-check that fails or warns when a non-trivial diff produces no findings and no summary; optionally review per directory in a matrix job, each with its own `--max-budget-usd`. Never a required check on its own.
- Cost: no official per-pull-request figure for the action. Measure `total_cost_usd` from the JSON result (an estimate) and the Console. `--max-budget-usd` and `--max-turns` are CLI flags; whether the action honours the budget flag is unconfirmed until tested.
- The GitHub limits that matter if you fetch the diff yourself: the files list is capped at 3,000 files and commits at 250.

**A common weak answer**

"Increase `--max-turns`." It treats a green job as a pass, cites no evidence, and ignores the silent-empty failure mode. Another weak answer claims the model has a documented diff limit; none was found in the sources.

---

## Question 8 — Your security team will not install the official Claude GitHub App and wants no static cloud keys. How do you run the review and the `@claude` mode? (added 2026-11, deepening)

**A strong answer contains**

- The official app asks for a large permission set (Actions, Checks, Contents, Issues, Pull requests, Workflows and more, read and write) and GitHub does not let you accept a subset. A custom GitHub App is the documented answer: Contents, Issues and Pull requests read and write, no account permissions, webhooks off; key as a secret (`APP_ID`, `APP_PRIVATE_KEY`), `actions/create-github-app-token@v2`, token passed as `github_token`. Limits: it covers the action only; managed Code Review and web auto-fix still need the official app. Not stated in the docs: whether those three permissions can post the review's inline comments, so you would test it.
- Cloud route: `use_bedrock`, `use_vertex` or `use_foundry` with OIDC: no Claude API key and no static cloud credentials in the repo. The workflow needs `id-token: write`. Bedrock: GitHub OIDC identity provider (`https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`), a role trusted as web identity, an invocation policy narrowed to specific inference profile ARNs, a trust subject scoped to the repository (and, as team advice, a branch or environment). Pin the model with an inference profile ID such as `us.`; an unpinned alias can resolve to Opus and bill at that rate. Vertex: workload identity pool with an attribute condition for your repo, a dedicated service account with only `roles/aiplatform.user`.
- Consequences: the cost and quota land on the cloud bill; managed Code Review is unavailable on these routes; common failures are an OIDC misconfiguration, the model ID prefix and region access.
- The docs' warning: on public repos the credential steps run before the write-access check, so add one before them. Keep `@claude` for trusted users: do not set `allowed_non_write_users`. Set a different `trigger_phrase` if managed Code Review is also on, and know that commits made with the default `GITHUB_TOKEN` do not trigger other workflows.
- Honesty: Vertex facts come from one page, Foundry pages were not read, prices were not looked up, and doc examples disagree on model IDs and action versions, so prefer the official page and check the cloud console.

**A common weak answer**

"Put the AWS keys in GitHub Secrets." That is the stored static credential the route exists to avoid. Another weak answer widens the trust policy to the whole organisation to make an auth error go away.

---

## Question 9 — Design a loop where an agent proposes tests and you can trust the tests it keeps. Where do humans sit, and what do you measure? (added 2026-11, deepening)

**A strong answer contains**

- Frame it: no official test-generation workflow was found in the sources, so this is team design and **Experimental**; the closest named examples (`ci-failure-auto-fix.yml`, `test-failure-analysis.yml`) were not read.
- Split the roles. The agent job is read-only with comment-only or read-only tools, or pushes to a `claude/` branch on request (the action does not open pull requests by default; a person clicks the link, which keeps branch protection). A normal CI job, the existing pipeline, runs the new tests. A shell that runs tests inside the agent job executes repository code in a job holding secrets, and `restrict_untrusted_prs` denies test runners to untrusted authors, so keep it out of `pull_request_target` flows.
- Judge the tests with two tools, not green: `diff-cover coverage.xml --fail-under=80` (changed-line coverage) and a mutation tool (`mutmut` for Python, Stryker for JavaScript, PIT for Java) whose surviving mutants are the gap list. Feed survivors back to the agent in a second run ("write a test that kills this mutant"); say plainly that this loop is team design and that coverage-guided generation as an agent technique was not sourced.
- Reject tests that only assert what the code does now; check one by mutating the code on purpose.
- Treat the agent's output as untrusted: validate path (relative, under `tests/`, `.py`, no `..`), size and count before writing anything; the schema checks shape, not safety.
- Humans: they approve each push and each pull request, and merge. Measure: mutation score on the changed code, changed-line coverage, proposal acceptance (kept versus discarded), cost per accepted test.

**A common weak answer**

"The agent writes tests and commits them if CI is green." It lets the agent edit the repository unattended and treats green as good. A second weak answer names coverage alone, which says lines ran and not that a wrong answer would be noticed.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
