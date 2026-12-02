Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Project 2: Autonomous Developer Assistant

You build this project yourself. This brief gives the goal, the limits and hints. It gives no full solution.

## 1. The business problem

A small team ships code every day. Three things slip.

- Pull requests wait for a reviewer, and routine defects get through.
- New code arrives without enough tests.
- Docstrings and the README fall behind the code.

The team wants an assistant that helps with all three. It must not decide anything. People merge. The assistant advises and proposes.

This matches how the lessons describe the agent in a pipeline: an advisor that posts findings, never one that merges on its own word (13.4 lesson, section 6, "The agent is an advisor").

## 2. What you build

One assistant, three jobs, one set of guardrails. All code under review is synthetic. You write it.

| Job | What it does | Who decides |
|---|---|---|
| Review | Reads each pull request and posts the top findings as comments. | A person reads and acts. |
| Propose tests | Reads changed source and proposes a few tests. Writes nothing. | A person copies a test in, runs it, and decides. |
| Refresh docs | On a schedule or on demand, edits docstrings, proves it with tests, opens a pull request. | A person reviews and merges. |

The guardrails are hooks, an approval gate, narrow permissions and spending limits.

## 3. Scope

In scope:

- A small synthetic Python repository with tests, as the thing under review.
- A review job, a test-proposal job and a docs job in a pipeline (topics 13.4 and 13.5).
- Hooks that block, log and check (topic 4.4).
- An approval gate with refusal and no-reply paths (topic 10.6).
- A design with decision records (topic 6.5).
- An evaluation of review quality against planted defects (topic 9.3).
- A security review, a README and diagrams.

Out of scope:

- Real company code or real secrets. Never use them.
- Auto-merge. The assistant never merges.
- Fork pull requests from strangers. Start with same-repository pull requests only (13.4 resources, section 7).
- Production deployment. That is module 13, later topics.

## 4. What it proves for the job description

IDs are from `curriculum/JD.md`. The milestone IDs are from `curriculum/TOPICS.md`.

| JD ID | Line (short) | Where this project shows it |
|---|---|---|
| R1 | Design and develop agents and multi-agent workflows | 14.1 design with decision records, 14.2 build |
| R2 | Build custom tools, subagents, skills, slash commands, hooks, MCP servers | 14.2 hooks and the approval gate |
| R4 | Integrate Claude Code into CI/CD for review, test generation, refactoring, documentation, migration | 14.1 design, 14.2 pipeline jobs |
| R5 | Guardrails: permissions, sandboxing, human approvals, audit logging, least privilege | 14.2 hooks, gate, permissions; 14.3 security review |
| R6 | Evaluation harnesses for accuracy, reliability, latency, cost | 14.3 planted-defect evaluation |
| R9 | Document patterns, mentor engineers | 14.1 decision records, 14.3 README and diagrams |

Be careful with claims. This project does not by itself show R3, R7, R8 or any P line. Do not list them in your README as proven by this project.

Sandboxing and audit logging are named in R5. The lessons this project builds on teach only a simple log line (4.4) and a placeholder decision log (10.6). Say so honestly in your README. Do not call it an audit log.

## 5. Prerequisites

Finish these first. The IDs are in `curriculum/TOPICS.md`. Each row says what you need from the topic.

| Milestone | Topic | What you need from it |
|---|---|---|
| 14.1 | 13.4 CI code review and tests | The review workflow, the two permission layers, run limits, the fork-skip trap |
| 14.1 | 10.6 Human approvals | The approval gate, refusal, no reply, the six-step order |
| 14.1 | 6.5 Choosing the architecture | The four rungs, decision records |
| 14.2 | 14.1 | Your own design |
| 14.2 | 4.4 Hooks | Block, log, post-edit check, exit codes |
| 14.2 | 13.5 CI refactor, docs, migration | Scheduled job, tests outside the agent, pull request for a person |
| 14.3 | 14.2 | Your own build |
| 14.3 | 9.3 Evaluation harness | Tasks, trials, graders, four measures |

Topics that these depend on (from the lesson files): 13.2, 3.5, 3.4, 10.3, 6.4, 6.1, 9.2, 9.1, 1.3.

You also need a GitHub account for the pipeline parts (see section 7). The design and the evaluation can be done without one.

## 6. Sources used (all inside this repository)

This brief uses only facts from these files. Each brief cites them by the short keys below.

| Key | Path |
|---|---|
| L13.4 / R13.4 | `lessons/13-cicd-and-deployment/13.4-ci-code-review-and-tests/lesson.md` and `resources.md` |
| L13.5 / R13.5 | `lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md` and `resources.md` |
| L10.6 / R10.6 | `lessons/10-guardrails-and-security/10.6-human-approval/lesson.md` and `resources.md` |
| L6.5 / R6.5 | `lessons/06-agent-sdk/6.5-choosing-architecture/lesson.md` and `resources.md` |
| L4.4 / R4.4 | `lessons/04-extending-claude-code/4.4-hooks/lesson.md` and `resources.md` |
| L9.3 / R9.3 | `lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/lesson.md` and `resources.md` |

If a step fails, read the official docs listed in those `resources.md` files. The code in the lessons was not run by the content team. Nor was anything in this project.

## 7. Cost and accounts: read this before you start

Warning: this project calls a paid model. Every pipeline run uses GitHub Actions minutes plus API tokens (L13.4, "Cost note"). Repeated evaluation trials multiply the cost (L9.3, "Cost note"). No lesson file confirms a price.

Set a limit before you begin.

- Make a separate API key for this project, in a separate Console workspace if you can. Give it a low limit and set a spend alert. A leak or a runaway job is then bounded (R13.4, section 7, team advice).
- Suggested total for the whole project: USD 12. This number is the brief author's, not a price. No lesson file gives prices. Check your real usage after your first runs and change it.
- Suggested split: 14.1 costs nothing. 14.2 up to USD 4. 14.3 up to USD 8.
- The budget flag is an estimate and can be passed. Set every cap well below what you can afford (L13.4, section 3.8).

Accounts you may need:

- A GitHub account and one private throwaway repository, for the pipeline jobs.
- An Anthropic Console API key, for any model call.

Free or local routes:

- Do all of 14.1 with no account.
- In 14.2, the hooks and the approval gate can be tested with no model call. Pipe sample JSON into a hook script (L4.4, section 5, Part 2). Call the gate function directly with the fake approvers (L10.6, section 5, Part 2).
- In 14.3, write a fake `run_agent` that returns canned results. The harness, the grader and the report then run with no key. The mock is a wiring test. It proves nothing about review quality.
- The review and docs jobs can be tried on your own machine with `claude -p` before any pipeline (L13.4 Sample 3, L13.5 section 5.1). That still costs model tokens, but not Actions minutes.

## 8. Rules for the whole project

- Secrets only through environment variables locally, and GitHub Secrets in the pipeline. Never put a key in a file, a workflow, a log or a commit (L13.4, mistake 11).
- Synthetic data only. If you need something that looks like a secret in a test file, make an obviously fake string.
- Nothing is pushed, posted or published until you decide yes. Use a private throwaway repository. This is the rule in `curriculum/TOPICS.md` and in L13.4 and L13.5.
- Never write a result you did not produce. If you did not run it, say "not run".
- Keep your project in its own folder, outside `lessons/`.

## 9. Time

Estimate from `ROADMAP.md`, row 14: about 25.5 hours. That is 1 hour to learn, 18 to build, 4 to harden and fix, 2.5 for doubts and revision. These are estimates. Nobody has timed them.

A rough split by milestone (the brief author's, not from the roadmap):

| Milestone | Hours (estimate) |
|---|---|
| 14.1 Design | 4 |
| 14.2 Build | 13 |
| 14.3 Prove and document | 8.5 |

## 10. The three milestones

| Folder | What you hand in | Brief | Rubric |
|---|---|---|---|
| `14.1-design/` | Design document, decision records, diagrams, security model, evaluation plan | `brief.md` | `rubric.md` |
| `14.2-build/` | A working assistant in a pipeline, guarded by hooks and an approval gate | `brief.md` | `rubric.md` |
| `14.3-prove-and-document/` | Evaluation against planted defects, security review, README, diagrams | `brief.md` | `rubric.md` |

Also read `design-review.md`. It lists the questions a senior engineer would ask. Answer them in writing before 14.2 starts and again at the end of 14.3.

## 11. Fallback starters

Each brief has a fallback starter for every earlier lab or topic output it reuses. Use one if your earlier work is missing or broken.

| Reused work | Where the starter is |
|---|---|
| Decision record from 6.5 | `14.1-design/brief.md`, section 7 |
| Review workflow from 13.4 | `14.2-build/brief.md`, starter A |
| Test-proposal job from 13.4 | `14.2-build/brief.md`, starter B |
| Docs job from 13.5 | `14.2-build/brief.md`, starter C |
| Hook script and settings from 4.4 | `14.2-build/brief.md`, starter D |
| Approval gate from 10.6 | `14.2-build/brief.md`, starter E |
| Harness from 9.3 | `14.3-prove-and-document/brief.md`, starter F |

## 12. Open questions the lessons leave for you

The lesson files say these are not verified. Test each one and write down what you saw. Do not guess.

- Whether `--permission-mode dontAsk` works inside the action's `claude_args`. If not, use `--permission-mode default` (L13.4, section 5, Sample 2).
- Whether a `claude_args: |` block can hold several flags on one line (L13.4, section 10).
- What pull request context the action gives a plain-text prompt (L13.4, section 10).
- Whether hooks in `.claude/settings.json` run inside the action. The lessons say they run in `-p` and SDK sessions (L4.4, section 6). They do not say this for the action.
- The job result when the review skips a draft or trivial pull request (L13.4, section 3.6).
- Which branch a scheduled run commits to, and whether Claude's edits stay uncommitted for the later steps (L13.5, section 5.2).
- Whether the runner has a working `python` and `pip` with no setup step (L13.5, section 10).
- Valid model IDs. Pin the model with `--model` and verify the ID (L13.4, section 6).
