Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 6: Support-triage agent (single agent, then lead and workers)

## Goal

Build one support-triage agent with the Agent SDK. Then decide in writing whether a multi-agent version is justified. Then build the lead-and-workers version. Then compare the two on correctness, cost and time, using numbers you measured.

The agent works on synthetic support tickets. It reads each ticket, picks a category, finds the policy rule that applies, and records the category in a mock ticket system.

## What this lab combines

| Topic | What you use from it | Source files |
|---|---|---|
| 6.1 Agent SDK basics | `query()`, options, restricted tools, `dontAsk`, limits, result subtypes | `../6.1-agent-sdk-basics/lesson.md`, `../6.1-agent-sdk-basics/resources.md` |
| 6.2 Custom tools, MCP servers and hooks | In-process tools, an external MCP server, a logging hook, a blocking hook | `../6.2-sdk-tools-mcp-hooks/lesson.md`, `../6.2-sdk-tools-mcp-hooks/resources.md` |
| 6.3 Sessions and state | Save the session ID, stop mid-task, resume after restart | `../6.3-sessions-and-state/lesson.md`, `../6.3-sessions-and-state/resources.md` |
| 6.4 Workflow and agent patterns | One measured comparison method, cost summed by you, structured output gate | `../6.4-workflow-and-agent-patterns/lesson.md`, `../6.4-workflow-and-agent-patterns/resources.md` |
| 6.5 Choosing the architecture | The decision record, the four rungs, the "reopen if" trigger | `../6.5-choosing-architecture/lesson.md`, `../6.5-choosing-architecture/resources.md` |
| 6.6 Multi-agent orchestration | Lead, two workers, a contract, one worker failing | `../6.6-multi-agent-orchestration/lesson.md`, `../6.6-multi-agent-orchestration/resources.md` |
| Lab 5 (module 5 lab) | Your MCP server for a mock ticketing system | Not in this folder. Fallback in `starter.md`. |

Topics 6.7 and 6.8 are not needed and not used here.

## Extension from the gap analysis

`curriculum/GAP_ANALYSIS.md`, section 8, Step 6 ("Extend module labs") lists extensions for Labs 2, 4, 5, 10 and 13 only. It lists none for Lab 6. So this lab has no extension. The build and hours match the Lab 6 row in `curriculum/TOPICS.md`.

## Prerequisites

- Topics 6.1 to 6.6 done, with the exercises.
- Python 3.10 or later and a virtual environment.
- Async basics (`async def`, `await`, `asyncio.run`). Pydantic models and `json` (topics 1.2, 1.3, 2.3).
- Lab 5 is helpful. If your Lab 5 server is not usable, use the fallback in `starter.md`. The lab does not need it to finish.

## Setup

1. Make a folder for the lab, outside any project that has a `CLAUDE.md`. Example: `~/lab6`. (6.4 advises this so a project `CLAUDE.md` cannot change your numbers.)
2. Create and activate a virtual environment, then install the SDK. Pin the version you get, because the package is 0.x.

   ```text
   python3 -m venv .venv
   source .venv/bin/activate
   pip install claude-agent-sdk pydantic
   pip freeze | grep -i claude-agent-sdk
   ```

   Write the printed version into a `NOTES.md` file in the lab folder. The topics checked version 0.2.189 on 2026-11-25.
3. Set your key in the shell, never in a file:

   ```text
   export ANTHROPIC_API_KEY=your-api-key
   export LAB_BUDGET_USD=10
   ```

   The SDK does not load `.env` files. Do not create one for the key. Do not paste the key into code, notes or logs.
4. Get `make_data.py`, `desk_tools.py`, `ledger.py`, `common.py`, `grader.py` and `tests_free.py` from `starter.md`. These are plumbing and data, not what the lab teaches. Everything else you write yourself.

Sources: `../6.1-agent-sdk-basics/resources.md` (setup facts, facts 16, 26), `../6.3-sessions-and-state/resources.md` (setup facts).

## Time

About 5 hours (the Lab 6 estimate in `curriculum/TOPICS.md`).

| Milestone | Estimate |
|---|---|
| 0 Setup and data | 0.25 h |
| 1 One agent, built-in tools, limits | 0.75 h |
| 2 Custom tools and the Lab 5 server | 0.5 h |
| 3 Hooks: log and block | 0.75 h |
| 4 Stop and resume | 0.75 h |
| 5 Decision record | 0.5 h |
| 6 Lead and two workers | 1 h |
| 7 Compare and conclude | 0.5 h |

## Cost, accounts and spending limit

- **This lab calls a paid model.** Every agent run bills tokens to the account behind your `ANTHROPIC_API_KEY`. You need an Anthropic Console account with an API key and credit. No cloud-provider account is needed.
- **Prices from the topics:** `claude-sonnet-5-5` is listed at $2 in / $10 out per million tokens, and `claude-haiku-5-5` from $0.10 / $0.50. (`../6.3-sessions-and-state/resources.md`, setup facts, from the models overview page.) The docs give no price for a typical run. So this lab does not promise one.
- **Multi-agent costs more.** Anthropic reports about 4 times the tokens of chat for agents and about 15 times for multi-agent. Treat these as a warning, not a forecast. (`../6.5-choosing-architecture/resources.md`, fact 12.)
- **Your limits, set in code:**
  - Every run has `max_turns` and `max_budget_usd`. The single agent uses 0.50. The lead run uses 1.00.
  - `ledger.py` adds up every run's `total_cost_usd` in `spend.jsonl` and stops the lab when the total reaches `LAB_BUDGET_USD` (10 in setup). The figure 10 is this lab's own cap, not from the docs.
  - `total_cost_usd` is a client-side estimate, not a bill. (`../6.1-agent-sdk-basics/resources.md`, section 2.) A budget can be passed by up to the cost of one response. Check the real usage in your Console.
- **Local or free route.** There is no local model route. But these parts need no model call and cost nothing: the tool handlers, the hook functions, the contract checker and the grader. `tests_free.py` in `starter.md` tests all of them with fake data. Do these first.
- **Data is synthetic.** No real customer data is used. Never put a real ticket into this lab.

## Files you will end with

```text
lab6/
  make_data.py desk_tools.py ledger.py common.py grader.py tests_free.py   (from starter.md)
  hooks.py triage_single.py triage_multi.py compare.py                      (you write)
  work/        tickets/ policies/        (the agent's working folder)
  private/     db.json expected.json     (the mock system and the answer key; the agent does not read these)
  state.json spend.jsonl audit.jsonl results.jsonl
  NOTES.md ADR-1.md RESULTS.md
```

## How to use the files

1. `lab.md`: the milestones. Build each one yourself.
2. `starter.md`: data and plumbing now. Fallbacks if you get stuck.
3. `rubric.md`: grade yourself.
4. `solution.md`: read it last. Try the lab first.
