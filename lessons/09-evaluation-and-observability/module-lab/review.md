# Review — Lab 9 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 5 (Blockers: 0)

## Open items

1. [Minor] lessons/09-evaluation-and-observability/module-lab/lab.md: Milestone 5, requirement 7 says to leave the content flags unset. Hint 3 in the same milestone tells the learner to set OTEL_LOG_TOOL_DETAILS=1 to see the full error text. A learner working alone gets two opposite instructions. FIX: Change requirement 7 to: 'Leave the content flags unset, except OTEL_LOG_TOOL_DETAILS for one run on synthetic data, then unset it.' This matches README rule 3.
2. [Minor] lessons/09-evaluation-and-observability/module-lab/lab.md: Milestone 4, hint 'Practise the analyser on mock runs first'. In mock mode judge_reason returns 'skipped', so every mock trial has passed=False. The passing list is then empty, step_budget returns None, and the step-budget rule can never fire on mock data. The learner cannot practise that rule offline. FIX: Add a note: in mock mode, base the step budget on code_pass trials, or set a fixed budget. Or make the mock judge return 'pass' instead of 'skipped'.
3. [Minor] lessons/09-evaluation-and-observability/module-lab/README.md: The Time table gives milestone 3 (write the harness, a mock run, 24 real sequential agent runs, hand-score 8 trials) 0.75 h. It gives milestone 5 (Docker collector setup plus the trace walk-through) 0.5 h. Both look tight for a learner working alone, and the 4-hour total may be an underestimate. FIX: Raise milestone 3 to 1 h and milestone 5 to 0.75 h. Or note that the 4 h assumes the topic 9.3 and 9.5 code is reused as-is.
4. [Minor] lessons/09-evaluation-and-observability/module-lab/README.md: Cost section. The harness checks the budget guard before each trial, so a run can go past TOTAL_BUDGET_USD by one trial's cost. That trial can itself pass its $0.25 cap. The '$3.00 stops the run' wording suggests a hard ceiling. FIX: Add: 'The guard checks before each trial, so the total can pass $3.00 by about one trial's cost.'
5. [Minor] lessons/09-evaluation-and-observability/module-lab/starter.md: S4 and the mock route. tasks_fallback.py imports ORDERS from agent_under_test, which imports claude_agent_sdk. So the 'free offline' route still needs the SDK installed, or a manual edit. The file mentions this only after the code block. FIX: Put the ORDERS dict directly in tasks_fallback.py, or move the note above the code block and also mention it in README's 'Local route' paragraph.

## Builder notes

Lab 9 written in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/module-lab/: README.md, lab.md, starter.md, solution.md, rubric.md. All five files are done.

- Milestones 0-6 cover 9.1 to 9.5 plus the Lab 6 agent. The warning line is on all files with steps or code except rubric.md.
- Extension: GAP_ANALYSIS Step 6 lists none for Lab 9, so none was added. The README says this.
- Fallbacks: starter.md has a stand-in Lab 6 triage agent, a free offline mock agent, a task set, 20 synthetic judge items, a trajectory recorder and tracing setup.
- Cost: README gives per-run caps of $0.25 and $3.00 per harness run, and a worst case of about $7. Nothing was run, so no real price is confirmed.
- Unverified in starter.md and lab.md: the recorded MCP tool-name format, the collector Docker mount path, and the short-script span flush. These are flagged.
- Lab 6 and 6.x have no lab or notes to draw on, so the Lab 6 stand-in is built from 9.3 and 9.5 only.
