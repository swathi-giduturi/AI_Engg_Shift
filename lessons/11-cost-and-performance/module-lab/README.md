Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 11: An optimisation report for the Lab 6 agent

## Goal

Take the Lab 6 support-triage agent. Measure it. Make three changes, one at a time. Measure each change. End with a one-page optimisation report that shows what each change did to accuracy, cost and latency.

A change only counts if you can show it with your own numbers. A change that fails its pass rule is still a result. Write it down.

## What this lab combines

| Topic | What you use from it | Source files |
|---|---|---|
| 11.1 Measuring cost and latency per task | Task, trial and step rows. Median and p95. Dated prices. The saved baseline file. Agent SDK cost fields and their limits. | `../11.1-measuring-cost-and-latency/lesson.md`, `../11.1-measuring-cost-and-latency/resources.md` |
| 11.2 Model selection | One step or agent moves to a cheaper model. Pass rule written first. Effort held fixed. Model ID in one config value. | `../11.2-model-selection/lesson.md`, `../11.2-model-selection/resources.md` |
| 11.3 Cutting tokens and latency | Measure, change one thing, measure again. Trim at the source. Caching evidence. Parallel and batch work as options. | `../11.3-token-and-latency-optimisation/lesson.md`, `../11.3-token-and-latency-optimisation/resources.md` |
| 11.4 Accuracy and reliability | Read transcripts. Check the failure is fair. One hypothesis. Tool descriptions. Counted fallbacks. No cost surprise. | `../11.4-accuracy-and-reliability/lesson.md`, `../11.4-accuracy-and-reliability/resources.md` |
| Lab 6 (module 6 lab) | The agent you optimise. | `../../06-agent-sdk/module-lab/README.md`. Fallback in `starter.md`. |
| Lab 9 (module 9 lab) | The task set, the code grader, the run harness, the trajectory recorder. | `../../09-evaluation-and-observability/module-lab/README.md`. Fallback in `starter.md`. |

Topics 11.1 to 11.4 sit on 9.3, 9.4, 2.6 and 8.1. The lab uses what those teach through the 11.x files above. It adds nothing new.

## Extension from the gap analysis

`curriculum/GAP_ANALYSIS.md`, section 8, Step 6 ("Extend module labs") lists extensions for Labs 2, 4, 5, 10 and 13 only. It lists none for Lab 11. So this lab has no extension. The build and the hours match the Lab 11 row in `curriculum/TOPICS.md`.

## Prerequisites

- Topics 11.1 to 11.4 done, with their exercises.
- Lab 6 and Lab 9 finished. If not, use the fallbacks in `starter.md`. The lab does not need your earlier work to be perfect.
- Python 3.10 or later and a virtual environment. (`../11.1-measuring-cost-and-latency/resources.md`, section 2.)
- Async basics (`async def`, `await`, `asyncio.run`).
- Your 11.1 `cost_of` idea and dated price table. `starter.md` has a copy.

## Setup

1. Make a folder outside any project that has a `CLAUDE.md`. Example: `~/lab11`. (Lab 6 advises this so a project file cannot change your numbers: `../../06-agent-sdk/module-lab/README.md`.)
2. Create and activate a virtual environment. Install the SDK. The SDK is a 0.x package, so write down the version you get.

   ```text
   python3 -m venv .venv
   source .venv/bin/activate
   pip install claude-agent-sdk
   pip freeze | grep -i claude-agent-sdk
   ```

   The 11.1 brief checked version 0.2.189 on 2026-11-25. (`../11.1-measuring-cost-and-latency/resources.md`, section 4.) Install `anthropic` too, only if you try the optional batch change in milestone 5: `pip install anthropic`.
3. Set your key in the shell. Never write it in a file.

   ```text
   export ANTHROPIC_API_KEY=your-api-key
   export LAB11_BUDGET_USD=12
   ```

   The SDK does not load `.env` files, so do not make one for the key. Do not paste the key into code, notes, logs or the report.
4. Make a `.gitignore` now. Run files can hold prompts and tool output.

   ```text
   .venv/
   runs/
   results/
   spend.jsonl
   *.jsonl
   ```
5. Copy the plumbing from `starter.md`, Part A (`ledger.py`, `prices.py`, `tests_free.py`). Everything else you write yourself. The later parts of `starter.md` are fallbacks. Use one only if you are stuck or your earlier work is not usable.

## Time

About 3 hours (the Lab 11 estimate in `curriculum/TOPICS.md`).

| Milestone | Estimate |
|---|---|
| 0 Setup and one clean run | 0.25 h |
| 1 Freeze the test and write the pass rule | 0.25 h |
| 2 Measured baseline, twice | 0.5 h |
| 3 Read the baseline and choose three changes | 0.25 h |
| 4 Change 1: model selection | 0.4 h |
| 5 Change 2: fewer tokens or less latency | 0.4 h |
| 6 Change 3: accuracy or reliability | 0.4 h |
| 7 Combined run and held-out check | 0.25 h |
| 8 The optimisation report | 0.3 h |

Most of the wall-clock time is waiting for agent runs. Start a run, then read transcripts while it goes.

## Cost, accounts and spending limit

- **This lab calls a paid model.** Every agent run bills tokens to the account behind your `ANTHROPIC_API_KEY`. You need an Anthropic Console account with an API key and credit. No cloud-provider account is needed.
- **How many runs.** One variant is 8 tasks x 3 trials = 24 agent runs. You need two baselines, three changes and one combined run. That is 6 variants, or 144 runs. Fewer tasks or fewer trials cut this in a straight line.
- **Prices from the topics, read 2026-11-25:** Sonnet 5.5 is $2 in and $10 out per million tokens. Haiku 5.5 is $0.10 and $0.50 for prompts up to 100,000 tokens. Opus 5.5 is $4 and $20. (`../11.1-measuring-cost-and-latency/resources.md`, fact 6.) Prices change. Re-read them. The topics found no price for a typical run, so this lab promises none. You will measure it.
- **Your limits, set in code:**
  - Every run has `max_turns` and `max_budget_usd`. The stand-in agent in `starter.md` uses 8 turns and $0.25. The budget is a client-side estimate and "can pass this value, so leave headroom". (`../11.1-measuring-cost-and-latency/resources.md`, fact 26.)
  - `ledger.py` adds up every run's `total_cost_usd` in `spend.jsonl` and stops the lab when the total reaches `LAB11_BUDGET_USD`. The default of 12 is this lab's own cap. It is not from the docs. Lower it if you want a tighter limit.
  - `total_cost_usd` is an estimate, not a bill. The docs say: "Don't bill end users or trigger financial decisions from these fields." (`../11.1-measuring-cost-and-latency/resources.md`, fact 16.) Check your real usage in the Console after each milestone that calls the model.
- **Optional batch change.** Batch work is 50 percent cheaper but is not eligible for zero data retention. (`../11.3-token-and-latency-optimisation/resources.md`, facts 12 and 13, setup facts.) Do not use real data. It is paid too.
- **Local route, free.** Set `LAB11_MOCK=1` and use the offline mock in `starter.md`, Part G. It makes no model call. You can build and test the harness, the cost function, the report and the comparison with it. The numbers it makes are fake and say nothing about Claude. The cost function and the report code can also be tested on recorded `usage` numbers with no API call. (`../11.1-measuring-cost-and-latency/lesson.md`, section 5.) `tests_free.py` does this.
- **Data is synthetic.** No real customer data is used. Never put a real ticket into this lab.

## Files you will end with

```text
lab11/
  ledger.py prices.py tests_free.py                       (from starter.md, Part A)
  agent_under_test.py  tasks.py  graders.py               (your Lab 6 agent and Lab 9 kit, or fallbacks)
  measured_run.py run_variant.py report_tools.py          (you write; fallbacks in starter.md)
  PASS_RULE.md LOG.md REPORT.md NOTES.md                  (you write)
  results/   baseline_a.json baseline_b.json model_*.json ...   (one file per variant)
  runs/      trajectory files, if you record them
  spend.jsonl
```

## How to use the files

1. `lab.md`: the milestones. Build each one yourself.
2. `starter.md`: plumbing now. Fallbacks and templates if you get stuck.
3. `rubric.md`: grade yourself.
4. `solution.md`: read it last. Try the lab first.
