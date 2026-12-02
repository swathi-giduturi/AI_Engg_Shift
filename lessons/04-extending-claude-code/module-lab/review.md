# Review — Lab 4 (2026-11)

- Status: PASS with minor items
- Rounds: 1
- Open items: 3 (Blockers: 0)

## Open items

1. [Minor] lessons/04-extending-claude-code/module-lab/lab.md: Milestone 6, step 9: the four-point before and after check (skill, command, subagents, hook) never says how to prove the subagents in fresh-repo. The bullets cover the slash list, /plugin, plugin list, details and the hook, but not a subagent run. solution.md section 8, item 3 has it. FIX: Add a bullet to step 9: 'Subagents: run /lab4-kit:review-change src/notes.py and confirm both lab4-kit:explorer and lab4-kit:reviewer transcripts exist.'
2. [Minor] lessons/04-extending-claude-code/module-lab/solution.md: Section 8, clean-up: the plugin was installed with --scope local from fresh-repo, but the uninstall command has no scope and no note about which folder to run it from. If you run it from lab4-work, it may not find the local-scope install. FIX: Say to run `claude plugin uninstall` from inside fresh-repo. Pass the matching scope flag if 4.5-plugins/resources.md says one is needed. Otherwise add a 'check it' note.
3. [Minor] lessons/04-extending-claude-code/module-lab/lab.md: Milestone 5, step 3: after the case fix, the word-count test still fails, so the check hook exits 2 on that edit too. The learner may think the fix failed. This is only explained later, under 'Check it works'. FIX: Add a hint to Milestone 5: 'The post-edit check will still report a failure while the word-count test fails. Read which test failed.'

## Builder notes

Wrote Lab 4 (module lab) in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/module-lab/: README.md, lab.md, starter.md, solution.md, rubric.md. Milestones are 0 to 6; milestone 6 is the Step 6 extension (ship as plugin, install in a fresh repo with --scope local, before and after test, clean-up).

Gaps:
- Lab 3's module-lab folder does not exist yet, so starter.md has a fallback notes-repo, plus the 4.5 devkit as a fallback kit.
- Nothing was run.
- Open questions are marked "check it": hook output from subagents, short agent names after packaging, git diff HEAD in a repo with no commits.
- The cost figure is a rough estimate.
