Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 13: Ship the ticket server and the triage agent

## Goal

Take the Lab 5 ticket server and a Lab 6 style agent from "works on my laptop" to "shipped". You build a repository, a pipeline that runs tests, an agent review and an eval gate, containers that start with one command, a release you can roll back, alerts, and a planted failure that you diagnose from traces.

Almost everything runs on your own machine. The paid parts and the cloud parts are optional, and each has a free route.

## What this lab combines

| Topic | What you use from it | Source files |
|---|---|---|
| 13.1 Git and pull requests | Repository, branch, conflict, revert, a pull request | `../13.1-git-and-pull-requests/lesson.md`, `../13.1-git-and-pull-requests/resources.md` |
| 13.2 CI pipeline basics | A workflow that runs tests, required check, secrets, exit codes | `../13.2-ci-pipeline-basics/lesson.md`, `../13.2-ci-pipeline-basics/resources.md` |
| 13.3 Packaging agent services | Two containers, Compose, healthcheck, settings from the environment | `../13.3-containerise-agent-services/lesson.md`, `../13.3-containerise-agent-services/resources.md` |
| 13.4 Claude Code in CI: review and tests | An agent review job with tight tools and limits | `../13.4-ci-code-review-and-tests/lesson.md`, `../13.4-ci-code-review-and-tests/resources.md` |
| 13.6 Cloud basics | A least-privilege identity and a spending alert, written as files | `../13.6-cloud-basics/lesson.md`, `../13.6-cloud-basics/resources.md` |
| 13.7 Deploying an agent service | Config, secrets, health checks, release and rollback | `../13.7-deploy-agent-service/lesson.md`, `../13.7-deploy-agent-service/resources.md` |
| 13.8 Production monitoring | Metrics, alert rules, one alert firing | `../13.8-production-monitoring/lesson.md`, `../13.8-production-monitoring/resources.md` |
| 13.9 Production debugging | Diagnose from traces, runbook, review, evaluation task | `../13.9-production-debugging/lesson.md`, `../13.9-production-debugging/resources.md` |
| 13.10 Evaluation gates in CI | Baseline, gate, planted regression, spending limit | `../13.10-eval-gates-in-ci/lesson.md`, `../13.10-eval-gates-in-ci/resources.md` |
| Lab 5 (module 5 lab) | The ticket MCP server | `../../05-mcp/module-lab/starter.md` |
| Lab 6 (module 6 lab) | The triage agent | `../../06-agent-sdk/module-lab/starter.md` |
| Lab 9 / topic 9.3 | The evaluation harness | `../../09-evaluation-and-observability/9.3-agent-evaluation-harness/lesson.md` |

Topic 13.5 (refactor, docs and migration jobs) is not needed and not used here.

## Extension from the gap analysis

`curriculum/GAP_ANALYSIS.md`, section 8, Step 6 ("Extend module labs") lists for Lab 13: "eval gate, +0.5 h". That extension is Milestone 5. It adds an eval gate to the pipeline: a baseline file, a gate program, a planted regression that is blocked, and a spending limit. The hours below already include it, and match the Lab 13 row in `curriculum/TOPICS.md` (5.5 hours).

## Prerequisites

- Topics 13.1 to 13.4 and 13.6 to 13.10 done, with the exercises.
- Lab 5 and Lab 6 are helpful. If either is not usable, use the fallbacks in `starter.md`. The lab does not need them to finish.
- Topic 9.3 (the harness). If your harness is not usable, `starter.md` has a fake one with no model calls.
- Python 3.10 or later, Docker with Compose, and Git. A Unix-style shell (Terminal, or Git Bash on Windows).

## Setup

1. Make a folder, for example `~/lab13`. Outside any other project.
2. Create a virtual environment and install what the host needs. The containers install their own packages.

   ```text
   python3 -m venv .venv
   source .venv/bin/activate
   pip install pytest prometheus-client
   ```

3. Set Git up for this repository only (Milestone 1 does it): name, email and `main` as the first branch.
4. Download Prometheus for Milestone 8 (`../13.8-production-monitoring/lesson.md`, section 2).
5. Get the files marked "plumbing" from `starter.md`, Part A. Everything else you write yourself.
6. Environment variables. The free route needs none. For the optional paid parts, set the key in your shell. Never write it in a file.

   ```text
   export ANTHROPIC_API_KEY=your-api-key
   ```

   Leave `TICKETS_API_KEY` unset. Do not create a `.env` file for any key. A `.env` file may hold non-secret settings only, and must be in `.gitignore` and `.dockerignore`.
7. Optional accounts, only if you choose those routes: a GitHub account (pipeline runs, pull request), an Anthropic Console account (paid review and harness), an AWS account (simulate the identity), a Google Cloud project (hosted deploy stretch).

## Time

About 5.5 hours (the Lab 13 estimate in `curriculum/TOPICS.md`).

| Milestone | Estimate |
|---|---|
| 0 Setup and plumbing | 0.2 h |
| 1 Repository and history | 0.4 h |
| 2 Package the server and the agent | 0.8 h |
| 3 Pipeline that runs the tests | 0.4 h |
| 4 Agent review job | 0.5 h |
| 5 Eval gate (the extension) | 0.9 h |
| 6 Cloud identity and spending files | 0.3 h |
| 7 Release, bad releases, rollback | 0.6 h |
| 8 Alerts | 0.6 h |
| 9 Planted failure: diagnose, runbook, evaluation task | 0.6 h |
| Wrap-up: `RESULTS.md` | 0.2 h |

## Cost, accounts and spending limit

- **The free core costs nothing.** Milestones 1, 3, 5 (fake harness), 6 (files only), 7, 8 and 9 need no model, no cloud account and no money. Milestone 2 runs the agent container in its default `list` mode, which makes no model call.
- **Paid parts are optional, and marked PAID in `lab.md`:**
  - Milestone 2: the agent container in `model` mode (a few model calls).
  - Milestone 4: the review job on GitHub, or a local `claude -p` review (a few model calls, plus GitHub Actions minutes).
  - Milestone 5: the real 9.3 harness in the pipeline instead of the fake one.
- **Prices from the topics:** `claude-haiku-5-5` from $0.10 in / $0.50 out per million tokens, `claude-sonnet-5-5` $2 / $10. (`../13.10-eval-gates-in-ci/resources.md`, fact 26.) The docs give no price for a review run, so this lab does not promise one.
- **Lab spending cap: 5 US dollars across all paid parts.** The figure 5 is this lab's own, not from the docs. Write each paid run's `total_cost_usd` into `RESULTS.md`. Stop when the total reaches 5.
- **Limits in layers** (`../13.10-eval-gates-in-ci/lesson.md`, section 3.7): per run `--max-turns` and `--max-budget-usd` (this lab uses 1.00 for the review and 0.50 for a local try, placeholders from 13.4), a step `timeout-minutes`, a `concurrency` group, and a hard limit in the Anthropic Console. `total_cost_usd` is an estimate, not a bill. **Set a Console spend limit before you create any secret** (Milestone 4 or 5, paid route). Use a separate workspace and key for CI.
- **GitHub:** private repositories have an included monthly amount of runner minutes and are billed beyond it. Standard Linux is $0.006 per minute. Use a private throwaway repository. (`../13.2-ci-pipeline-basics/lesson.md`, cost note.)
- **Cloud (stretch only):** a hosted deploy needs a Google Cloud project and may cost money. Skip it and use the Compose route. If you do it, set a spending alert first, and delete the service afterwards. A budget alert is a warning, not a cap. (`../13.6-cloud-basics/lesson.md`, section 3.9.)
- **Approval rule.** Pushing, creating a secret, turning on branch protection, opening a pull request, and any hosted deploy leave your machine. Do each only after you decide yes. In a guided session, your tutor needs your approval first. Every such step is marked NEEDS YOUR APPROVAL.
- **Data is synthetic.** Six made-up tickets, fake token counts, a made-up bucket name. Never use a real ticket, address or key.

## Files you will end with

```text
lab13/
  README.md NOTES.md RESULTS.md .gitignore .env.example requirements.txt compose.yaml
  gate.py baseline.json fake_harness.py            (harness.py is your Lab 9 kit, if you use it)
  ticket_mcp/      ticket_api.py server.py Dockerfile requirements.txt .dockerignore
  triage_service/  service.py logic.py spans.py Dockerfile requirements.txt .dockerignore
  agent/           agent.py Dockerfile requirements.txt .dockerignore
  tests/           conftest.py test_ticket_api.py test_logic.py test_gate.py test_workflows.py test_policy.py
  .github/workflows/  tests.yml review.yml eval-gate.yml
  policy/          trust-policy.json permissions-policy.json budget.json notifications.json
  monitoring/      prometheus.yml agent_alerts.yml
  incident/        make_incident.py first_bad.py grade_inc.py runbook.md postmortem.md prod-inc-001.json
```

## How to use the files

1. `lab.md`: the milestones. Build each one yourself.
2. `starter.md`: plumbing now. Fallbacks if you get stuck or earlier work is missing.
3. `rubric.md`: grade yourself.
4. `solution.md`: read it last. Try the lab first.
