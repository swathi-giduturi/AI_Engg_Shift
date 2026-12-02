# Lab 9: An evaluation and tracing kit for the Lab 6 agent

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

## Goal

Build a kit that measures one agent and shows why it fails. At the end you hold a task set, two graders, repeated runs, a trajectory review, a followed trace, and a one-page results report.

The agent under test is the support-triage agent from Lab 6. If your Lab 6 agent is not usable, `starter.md` has a small stand-in. A stand-in also has a free offline mode.

This lab has no extension from `curriculum/GAP_ANALYSIS.md` step 6. That step lists extensions for Labs 2, 4, 5, 10 and 13 only. The tool-call, router and multi-turn material in 9.4 and the GenAI mapping in 9.5 are part of those topics, so the lab uses them as written there.

## What it combines

| Part of the lab | Topic | What you reuse |
|---|---|---|
| Task set, pass criteria, reference solutions, four measures | 9.1 | `lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md` |
| Code grader, model judge, human labels, agreement | 9.2 | `lessons/09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md` |
| Harness: trials, clean folder, limits, report | 9.3 | `lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/lesson.md` |
| Trajectories, wasteful paths, tool-call and router checks | 9.4 | `lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md` |
| Traces, spans, parent span, request to cause | 9.5 | `lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md` |
| The agent under test | Lab 6 | Your support-triage agent. Fallback in `starter.md`. |

Each topic also has a `resources.md` in its folder. Those files hold the facts and links this lab relies on.

## Prerequisites

- Topics 9.1 to 9.5 finished, with their code kept.
- Lab 6 finished, or the stand-in agent from `starter.md`.
- Python 3.10 or later. (`claude-agent-sdk` needs it. 9.3 resources.md.)
- An Anthropic API key. Paid calls. See the cost section.
- Docker, for the local trace collector in milestone 5. If you cannot use Docker, milestone 5 gives a fallback.
- Optional: a Langfuse project, for one stretch step. It may need an account.

## Setup

Make a new folder and a virtual environment.

```text
mkdir lab9 && cd lab9
python3 -m venv .venv && source .venv/bin/activate
pip install claude-agent-sdk==0.2.189 anthropic scikit-learn
pip install opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp-proto-http
```

The pin `0.2.189` is the version recorded in the 9.3 lesson. The SDK is a 0.x package. If that exact version is gone, install the current one and write the version in your report.

Set your key in the terminal. Do not write it in any file.

```text
export ANTHROPIC_API_KEY="<your key>"
```

The SDK does not load `.env` files, so the variable must be in the process environment. (9.3 lesson, section 5.)

Optional variables, only for the Langfuse stretch step:

```text
export LANGFUSE_PUBLIC_KEY="<your public key>"
export LANGFUSE_SECRET_KEY="<your secret key>"
```

Other variables the lab uses. None is a secret.

| Variable | Meaning |
|---|---|
| `LAB9_MOCK=1` | Use the offline mock agent and skip judge calls. Free. |
| `LAB9_FAIL_LOOKUP=1` | The stand-in agent's order tool always fails. Used in milestone 5. |

Make a `.gitignore` now, so trajectories and results never reach a repository.

```text
.venv/
runs/
results/
*.jsonl
```

Trajectory files can hold prompts and tool output. Treat them as sensitive. (9.4 lesson, section 6.) All data in this lab is synthetic.

## Time

About 4 hours.

| Milestone | Hours |
|---|---|
| 0. The agent behind one door | 0.25 |
| 1. Task set and pass criteria | 0.75 |
| 2. Two graders and a judge check | 0.75 |
| 3. Harness and baseline | 0.75 |
| 4. Trajectory review and one fix | 0.75 |
| 5. Follow a failure in a trace | 0.5 |
| 6. One-page report | 0.25 |

## Cost

This lab calls a paid model. Nothing here is free except the offline mode.

- Agent runs. Milestones 3 and 4 each run 8 tasks x 3 trials = 24 agent runs. Milestone 5 runs 1 to 3 more.
- Per-run cap: `max_budget_usd=0.25` and `max_turns=8`. The budget is a client-side estimate and can pass the value, so the cap is approximate. (9.3 resources.md, fact 17.)
- Per-harness-run cap: `TOTAL_BUDGET_USD = 3.00`. The harness stops when it is used up.
- Worst case for the lab: about $7 in agent runs, from two capped harness runs plus a few traced runs. The content team has measured no real run and our notes confirm no per-run price. You will measure it with `total_cost_usd`.
- Judge calls. Milestone 2 makes about 40 calls (20 items, twice). Milestones 3 and 4 make about 24 each. By the 9.2 arithmetic, 50 short judge calls cost well under a dollar at any listed price. Expect about the same here. (9.2 lesson, section 6.)
- Judge model: `claude-haiku-5-5`, the cheaper option. Prices per million tokens, input then output: Haiku 5.5 from $0.10 / $0.50, Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20. (9.1 resources.md, fact 24.)
- Check your Console usage after each milestone that calls the model. Stop if the total passes your own limit.

Local route. Set `LAB9_MOCK=1` and use the mock agent from `starter.md`. It makes no model calls and costs nothing. You can build and test the graders' plumbing, the harness, the analyser and the report this way. Its numbers say nothing about Claude. Judge calls are skipped in mock mode, so milestone 2's judge needs a real key and the small cost above.

Milestone 5 needs Docker for its collector. A hosted trace backend is the fallback and may need an account. Read its pricing first. Our notes did not check Langfuse pricing. (9.5 resources.md, section 8.)

## Files in this folder

| File | Use |
|---|---|
| `README.md` | This file. |
| `lab.md` | The milestones. You build on your own. |
| `starter.md` | Fallback agent, offline mock, synthetic data, trace helpers. |
| `solution.md` | Reference design and key code. Read it after you try. |
| `rubric.md` | Grade your own lab. |

## Rules for this lab

- Secrets only in environment variables. Never in a file, a log or the report.
- Synthetic data only. Do not point the agent at real customer tickets.
- Leave the content-logging flags unset (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_RAW_API_BODIES`). In milestone 5 you may set one, with synthetic data only. (9.5 lesson, section 6.)
- Do not push or publish anything. Nothing in this lab leaves your machine.
