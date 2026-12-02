# Review — Lab 3 (2026-11)

- Status: PASS with minor items
- Rounds: 2
- Open items: 5 (Blockers: 0)

## Open items

1. [Should fix] lessons/03-claude-code/module-lab/solution.md: Milestone 4, settings.json reference and its reasoning: lab.md Milestone 4 requirement 1 says the agent's job includes 'edit code and tests'. The reference allow list only has pytest, git add and git commit, with no Edit rule. Under the dontAsk proof session that lab.md requires, every call that would prompt is denied (headless docs, 3.5 resources fact 24), so edits would be refused. The reference therefore blocks part of the agent's job and contradicts the claim 'The allow rules cover the agent's job: tests and commits'. The lab's 'allowed action' proof only tests pytest, so the learner never sees this. FIX: Add an Edit allow scoped to the code, for example "Edit(./src/**)" and "Edit(./tests/**)", with a citation to the 3.4 resources rule-syntax fact. Alternatively, state that edits stay on 'ask' on purpose and are refused in dontAsk mode. Then add 'ask Claude to make a one-line edit in src/' as a check in lab.md Milestone 4.
2. [Minor] lessons/03-claude-code/module-lab/solution.md: Milestone 3 reasoning says 'Whether the heading must match exactly is not stated in the docs.' But 3.2 resources.md (line 110, agent-loop page) quotes the docs: 'The header name isn't special; use any clear label' and 'the section header is free-form'. The two topics' resources disagree, and the lab repeats the weaker one. FIX: Replace the sentence with: 'The agent-loop page says the header is free-form (3.2 resources.md); the how-it-works page uses the name Compact Instructions (3.3 resources.md fact 45).'
3. [Minor] lessons/03-claude-code/module-lab/README.md: Prerequisites list topic 1.9, but neither 'Earlier work reused' nor any milestone uses 1.9. The TOPICS.md row lists only 3.1–3.5 as prerequisites. A learner cannot tell why 1.9 is required. FIX: Remove 1.9, or name what from 1.9 is used and in which milestone.
4. [Minor] lessons/03-claude-code/module-lab/lab.md: Milestone 5 hint: '--permission-prompts none ... lists denials in permission_denials'. The headless docs say this list appears with --output-format stream-json, in the final result message. The lab's wrapper uses json, so a learner may expect a key that is not documented for json output. FIX: Add 'with --output-format stream-json (headless docs); not confirmed for json output'.
5. [Minor] lessons/03-claude-code/module-lab/starter.md: Starter E covers only the main prompt. The negative control that lab.md Milestone 3 requires (and that the 16-call cost cap in README assumes) is left for the learner to add, and the starter does not say so. FIX: Add a note under Starter E: 'Add the negative control loop yourself (3 runs per condition, graded with grep for 144); see Milestone 3 requirement 5.'

## Builder notes

Lab 3 is written: five files in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/module-lab/ (README.md, lab.md, starter.md, solution.md, rubric.md). Nothing was run.

- **Gap analysis:** GAP_ANALYSIS Step 6 lists no extension for Lab 3, so none was added. README says so.
- **Design:** seven milestones (0 to 6) on a synthetic `shop` repo outside the workspace: first session, internals map, CLAUDE.md before/after test, permission rules with a blocked action, scripted run with report, verifier and cron on a stub.
- **Cost:** every `claude -p` call is capped, with worst-case figures given. The budget numbers are my placeholders, not measured.
- **Gaps:**
  - JSON keys of the real `claude -p` output are unverified. The lab tells the learner to print one real run and check.
  - Cron scheduling is my own design, not from the docs. It runs on the stub only, so no key goes in a file.
- **Fallbacks:** starter.md has fallbacks for the 1.1 project, the 1.3 schema and the 2.2 loop, plus a stub for `claude`, a ground-truth helper and a before/after script.
