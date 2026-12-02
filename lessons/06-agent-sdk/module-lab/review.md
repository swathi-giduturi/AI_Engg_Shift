# Review — Lab 6 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 5 (Blockers: 0)

## Open items

1. [Should fix] lessons/06-agent-sdk/module-lab/solution.md: Section 6, lead_options() sets no max_turns. This breaks the lab's own rule. README 'Your limits' says 'Every run has max_turns and max_budget_usd', and rubric M3 says the same. Milestone 6 requirement 4 also leaves max_turns out of its options list. FIX: Add max_turns (for example 30) to lead_options() in solution.md, and add 'max_turns' to the options list in lab.md Milestone 6 requirement 4.
2. [Minor] lessons/06-agent-sdk/module-lab/solution.md: Section 6, lead_options() pre-approves Read, Grep and Glob for the lead and sets no `tools` restriction. The lead can therefore read the ticket files itself. That goes against the lab rule 'not read the files itself' and the rubric gap 'Tickets re-read by the lead'. The only control is the prompt. FIX: Add a sentence after the reasoning bullet: the lead can still read the files, and the learner should check the audit log for Read calls with no parent_tool_use_id. Or set `tools=["Agent", ...]` on the lead and say whether the workers' pre-approval still works. Mark that as something to check, not a known fact.
3. [Minor] lessons/06-agent-sdk/module-lab/starter.md: Part B gives only a stdio config for the Lab 5 server. In TOPICS.md, Lab 5 runs 'remotely over Streamable HTTP with authentication', so a learner's Lab 5 server may only be reachable over HTTP. FIX: Add the HTTP/remote mcp_servers config shape (type, url, headers taken from an env var) as cited in the 6.2 resources.md. If 6.2 does not have it, add one line telling the learner to start the Lab 5 server in stdio mode or use the desk fallback.
4. [Minor] lessons/06-agent-sdk/module-lab/starter.md: In tests_free.py, `import grader` comes before `make_data.build()`, and grader reads private/expected.json when it is imported. On a clean folder, or after private/ is deleted, the import fails with FileNotFoundError before the data is built. FIX: Move `make_data.build()` above `import grader` (and above `import desk_tools`), or make grader load EXPECTED inside grade().
5. [Minor] lessons/06-agent-sdk/module-lab/README.md: The 5 h total matches TOPICS.md. But Milestone 4 (0.75 h) holds two stop tests, a resume, a third run, a kill test and notes, and every run is paid. A learner working alone may go over. FIX: Add one line under Time saying the estimate assumes the topic exercises are done and that Milestone 4 and Milestone 6 are the most likely to run over.

## Builder notes

Wrote five files in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/module-lab/: README.md, lab.md, starter.md, solution.md, rubric.md. Nothing was run.

- **Gap analysis:** Step 6 lists no Lab 6 extension, so I added none. The README says so.
- **Lab 5:** the Lab 5 folder doesn't exist yet. The fallback is an in-process mock ticket server, and Milestone 2 lets the learner skip the real server.
- **Open points:** the SDK docs left several details unverified. The files flag each one as a check for the learner:
  - hooks under `query()`
  - the session-ID key
  - what a worker returns when it fails
  - whether the workers actually run in parallel
- **Spending:** the lab runs a ledger with a `LAB_BUDGET_USD` cap, default $10. That default is my own figure, not from the topic files.
- **Missing files:** rubric.md has no "Not run" line, since it has no code or steps.
