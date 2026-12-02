# Review — 4.3 Subagents

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 10 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 11 run, 10 passed, 0 reported failures before fixes; not run: Nothing was skipped as a block. Not run because they need Claude Code or a model: the live halves of lab Steps 16 to 22, the /subtask fork check in Step 18, and debug.md symptom 4 with the solution.md Part B fixes (Markdown). Not run because the files are Markdown and were not written here: lint_agents.py against the Part 1 reference agents. Row 12 (exercise check_agents.py, run in an empty folder) ran and exited 1 as its own message says, but the text gives no expected output, so it is recorded as RAN, not PASS. No failures, no timeouts, no port used. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/sub-agents.md: MATCHED. It confirms the permissionMode combination rules (including the v2.1.267 bypassPermissions exception and the plan/dontAsk case), the memory scopes, the first 200 lines or 25KB of MEMORY.md, Read/Write/Edit enabled automatically, the foreground and background API-error text including 'Agent terminated early due to an API error', and the startup context list. It also gives the color meaning, the sibling roster and the auto-mode classifier review, which the lesson leaves out (items 4 to 6). https://code.claude.com/docs/en/worktrees.md: MATCHED. It confirms isolation: worktree and the refactorer example, baseRef fresh/head with no branch names allowed, the no-remote fallback to local HEAD, keep-or-remove-right-away cleanup, the periodic sweep, git worktree lock/unlock/remove --force, the four checks and the 'None of them tracks which files a shell command writes' sentence, PowerShell getting only the working-directory check, no worktree-root CLAUDE.md, .worktreeinclude, and no merge-back described. The page also says subagents in their own worktree carry the same checks and that gitignored files do not count as work; the lesson leaves both out (item 3). https://code.claude.com/docs/en/agent-teams.md: MATCHED. It confirms experimental and off by default, CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS, the token-cost table rows, teammates starting in the lead's mode or Manual if the lead is dontAsk, named subagents becoming teammates with no teammates in -p/SDK, the limits (no nested teams, one team per session, no resumption with in-process teammates), skills not applied, mcpServers only for split-pane teammates, and starting with 3-5 teammates. The lesson omits the fork and isolation exception and the in-process field list (item 7).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/solution_part2_tmp.md — whole file: The stray scratch file is still in the topic folder, even though the last review asked for it to be deleted. A learner sees it next to the nine real files. FIX: Delete solution_part2_tmp.md. No other file refers to it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Line 5 (Maturity), compared with section 3.10b's last bullet; also interview.md Q9 and resources.md section 6: Line 5 says forks have been on by default 'only since v2.1.302'. Section 3.10b quotes the page: on by default from v2.1.302, and in an interactive terminal session from v2.1.232. The old and new text disagree, and this was not fixed after the last review. FIX: In line 5, interview Q9 and resources.md section 6, write 'on by default from v2.1.302 (from v2.1.232 in an interactive terminal session; see 3.10b)'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.14, 'What is enforced' and 'Cleanup' bullets; lab.md Step 21 'Clean up by hand': The worktrees page (opened this round) says 'Subagents that run in their own worktree carry the same checks'. It also says gitignored files such as .env 'don't count, so copy out any you need' before a worktree is removed. The lesson only says the checks cover an isolated session's subagents, and leaves out the data-loss warning. Lab Step 21 then runs `git worktree remove --force` without that warning. FIX: In 3.14, add 'A subagent that runs in its own worktree carries the same checks.' To the Cleanup bullet, add 'Gitignored files such as .env (for example copied in by .worktreeinclude) do not count as work, so copy out any you need before removal.' Add the same warning before the `--force` command in lab Step 21, and add both facts to resources.md fact 48 or 50 with the worktrees.md URL.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.11, mode table rows `auto` and `dontAsk`; section 3.16 Output scanning: The sub-agents page (opened this round) says two things the lesson leaves out. First, under auto mode the classifier checks the subagent's tool calls against the main conversation's block and allow rules. Second, it reviews a finished subagent's work and final report before the report is delivered (not for agent-team teammates). The page also lists calls that dontAsk denies even when allowed: AskUserQuestion, MCP tools marked requiresUserInteraction, and reads from network paths. This is still open from the last review. FIX: Under the 3.11 table, add one bullet on the auto-mode classifier review, citing sub-agents 'Permission modes'. Add the dontAsk exceptions as one clause in the dontAsk row. Cross-reference the classifier review from 3.16. Add both to resources.md fact 34.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 6, the paragraph under 'Other fields you will meet' (line 737): `color` is named but not explained. This was the last field in the audit's 'Other fields' bullet with no explanation. The page states it: 'Display color for the subagent in the task list and transcript. Accepts red, blue, green, yellow, purple, orange, pink, or cyan'. FIX: Add one line giving this meaning and the eight accepted values, citing sub-agents. Add the same to resources.md fact 7.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.5 'A subagent starts with' list, and section 4's context-window text diagram: The sibling roster is missing, even though resources.md fact 9 has it and section 3.15 teaches SendMessage. The page says the roster is a system reminder listing `main` and every other named agent as a valid `to` value. It appears only when the subagent's tools include SendMessage and at least one other agent has a name. It is a snapshot taken at start, so agents named later do not appear. FIX: Add a sixth bullet with these conditions, citing sub-agents. Add a matching line to the diagram's subagent column.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.18, 'Side effect' bullet and the teammate-role bullet: Two statements are incomplete against agent-teams.md. (a) A named Agent call launches a teammate 'unless the call is a fork or passes isolation on the call itself'. The lesson leaves out this exception, and it bears on section 5c's advice to use worktrees for parallel writers. (b) For in-process teammates, the page also applies `disallowedTools`, `effort` and `autoCompactWindow`, and the body is appended to the default system prompt (it replaces the prompt only for split-pane teammates). The lesson lists only tools, model and body. FIX: Add the fork and isolation exception to the side-effect bullet. Extend the role bullet with the in-process versus split-pane differences, citing agent-teams.md. Update resources.md facts 64 and 65.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/resources.md — Section 8, last bullet ('Existing lesson.md for 4.1 and 3.4: no 4.x lesson files existed yet'): This note is out of date and contradicts section 2, which cites the 3.4 lesson lines and 4.1 facts 17 and 18. It has been open across two reviews. FIX: Replace it with 'Cross-checked 2026-11-26 against the 3.4 lesson and 4.1 resources.md facts 17 and 18.'
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lab.md — Step 3, '(topic 1.3)': The step cites topic 1.3 for JSON Lines, but 1.3 is not a listed prerequisite (the prerequisites are 4.1 and 3.4). This is still open from earlier reviews. FIX: Replace '(topic 1.3)' with 'JSON Lines: each line is one complete JSON object.'
10. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/review.md — '## History' / 'Notes from the team' sections: The older notes still say that permissionMode inheritance, memory and nested spawning were 'not read', with no sign that the 2026-11 deepening has since covered them. A learner reading review.md gets a mixed picture. FIX: Under the old 'Could not verify' notes, add a line saying they were superseded by the 2026-11-27 deepening (lesson sections 3.11 to 3.18), with nested spawning still only partly quoted.

### Audit gaps still open

None.

### Notes

- Researcher: File updated (edited in place, not rewritten): /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/resources.md. Added key facts 30-67 (sections 1b A-H), 3 new reference-code groups (D, E, F), plus setup, versions, 4 resources, maturity, team advice 7b, could-not-verify additions. One existing section 7 line and one section 8 line were amended because permissionMode rules are now confirmed.

Audit bullets:
- permissionMode combination with parent mode: VERIFIED. Deny rules inside a subagent: NOT VERIFIED (not on pages read).
- memory mechanics: VERIFIED
- skills/mcpServers/hooks frontmatter with examples: VERIFIED
- isolation: worktree: PARTLY VERIFIED (no merge-back documented)
- resume: VERIFIED
- delegation prompts/output contracts: PARTLY VERIFIED (no dedicated doc guide)
- parallel fan-out/merging: PARTLY VERIFIED (merging is team advice)
- SubagentStart/Stop hooks: VERIFIED
- agent teams: VERIFIED
- failure modes (API errors, maxTurns partial): VERIFIED
- /agents UI: VERIFIED
- forks, other fields: VERIFIED
- cost comparison: PARTLY VERIFIED (no official worked comparison; docs give only qualitative statements and the roughly 7x figure for plan-mode agent teams)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/. Closed every audit bullet from resources.md.

Added: permissionMode vs parent mode table; memory; skills/mcpServers/hooks; worktree isolation; resume; failure modes and output scanning; /agents; forks; agent teams; cost; delegation prompt template; fan-out and chaining; SubagentStart/Stop; mistakes 12-19; explain-it-back prompts 4-7. Replaced the "not verified" statements the brief now covers.

Still unverified: how general Read(...) deny rules apply inside a subagent, worktree merge-back, official delegation-prompt guidance, hooks exit-code table.

code-check.md and CODE_CHECK.md: I could not read CODE_CHECK.md (Grep disabled). code-check.md showed no defects in these files, so I made no fixes.

Unsure: step placement of the new hook features is labelled as our reading.
- Practice Builder: Deepened the 4.3 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/. I edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md. Nothing was run, and I changed no existing text except to update counts.

- **lab.md:** new steps 16-23.
  - Steps 16-17 are offline Python with expected output.
  - Steps 18-22 are live and cost a small amount: fork, memory, `maxTurns` and resume, worktree, scoped and `SubagentStart` hooks.
  - Step 22 has offline hook tests.
  - Step 23 is a record table.
- **exercise.md:** Part 2, offline. The learner writes `lint_agents.py` and `merge_reports.py` against synthetic fixtures with exact expected output, then answers five written questions.
- **debug.md:** fault 4, a "read-only" subagent with `memory`. The task now has four faults.
- **solution.md, rubric.md:** matching reference code, answers and items.
- **quiz.md:** 7 new questions (11-17).
- **interview.md:** 4 new senior questions (6-9).

code-check.md and CODE_CHECK.md showed no failures, so I fixed nothing there.

Two things to check:
- I mistakenly created `solution_part2_tmp.md` and cannot delete it. I overwrote it with a "safe to delete" note. Please remove it.
- Several live-step results are marked unverified: hook working directory, whether a resume appends to the same transcript, and the memory file name.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 11 run, 10 passed, 0 reported failures before fixes; not run: Nothing was skipped as a block. Not run because they need Claude Code or a model: the live halves of lab Steps 16 to 22, the /subtask fork check in Step 18, and debug.md symptom 4 with the solution.md Part B fixes (Markdown). Not run because the files are Markdown and were not written here: lint_agents.py against the Part 1 reference agents. Row 12 (exercise check_agents.py, run in an empty folder) ran and exited 1 as its own message says, but the text gives no expected output, so it is recorded as RAN, not PASS. No failures, no timeouts, no port used. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/sub-agents (opened as sub-agents.md): matched. The permissionMode combination rules, including the v2.1.267 exception and the plan/dontAsk case, the memory scopes, the 200 lines / 25KB rule, Read/Write/Edit enabled automatically, the auto-memory dependency, resume via SendMessage, Explore/Plan without an ID, maxTurns partial output (v2.1.246), and the /agents reminder versus the wizard on v2.1.197 and earlier. The plain URL returned only a summary. https://code.claude.com/docs/en/worktrees.md: matched. isolation: worktree, refactorer example, cleanup and periodic sweep, git worktree lock/unlock/remove, baseRef fresh/head with the no-remote fallback, the four enforcement checks, the 'none of them tracks which files a shell command writes' sentence, PowerShell working-directory only, worktree-root CLAUDE.md not loaded, .worktreeinclude, 'Can only use --worktree in a git repository', and no merge-back described. https://code.claude.com/docs/en/costs.md: matched. 'The subagent's own requests still draw on your usage', model: haiku, run every subagent on one model, /usage attribution to skills, subagents, plugins and MCP servers, Prompt cache (main) covering the main conversation only, agent teams 'approximately 7x more tokens' in plan mode, use Sonnet for teammates, and no worked numeric comparison of subagent versus inline work.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/solution_part2_tmp.md — whole file: A stray scratch file is in the topic folder. Its only content is 'Unused scratch file created by mistake during the 2026-11 deepening. Safe to delete.' A learner who opens the folder will see it next to the nine real files. FIX: Delete solution_part2_tmp.md. No other file refers to it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Line 5 (Maturity) compared with section 3.10b, last bullet: Line 5 says forks are 'on by default only since v2.1.302'. Section 3.10b, quoting the sub-agents page, says fork mode is on by default from v2.1.302, and in an interactive terminal session from v2.1.232. The two version statements do not agree. FIX: In line 5, write 'on by default from v2.1.302 (from v2.1.232 in an interactive terminal session; see 3.10b)'. Make the same change to resources.md section 6.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.14, 'What is enforced' bullet: The lesson says the four checks apply 'while a session is isolated, including every subagent it spawns'. It does not say what the worktrees page also states: 'Subagents that run in their own worktree carry the same checks.' That sentence is the one that applies to `isolation: worktree`, which is the case this section teaches. The section also leaves out the page's warning that gitignored files (such as .env) do not count as work, so they can be lost when a worktree is removed. FIX: Add one sentence citing worktrees.md: 'A subagent that runs in its own worktree carries the same checks.' Add one sentence to the Cleanup bullet: 'Gitignored files such as .env do not count as work, so copy out any you need before a worktree is removed.' Add both facts to resources.md fact 48 or 50.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.11, table rows for auto and dontAsk; section 3.16: The page says that under auto mode the classifier uses the main conversation's rules for the subagent's tool calls, and that it reviews a finished subagent's work and final report before the report is delivered. The lesson leaves this out. This is a second check on reports, alongside the output scanning in 3.16. The dontAsk row also leaves out the page's list of calls that are denied even when allowed (AskUserQuestion, MCP tools marked requiresUserInteraction, reads from network paths). FIX: Add one bullet under the 3.11 mode table, citing the sub-agents 'Permission modes' section, for the auto-mode classifier review. Add the dontAsk exceptions in one clause. Add both to resources.md fact 31 or 34.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 6, 'Other fields' table and the paragraph below it (line 737): `color` is named but never explained. The audit called this table shallow. Every other field now points to a deeper section, or (for `effort`) says plainly what the pages do not state. `color` does neither. FIX: Add one line that gives what the sub-agents page says `color` does. If the page was not read for this field, say it was not verified.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/resources.md — Section 8, last bullet ('Existing lesson.md for 4.1 and 3.4: no 4.x lesson files existed yet'): This note is stale. The 3.4 and 4.1 lessons exist, and an earlier review cross-checked the borrowed facts against them. The item was already open in review.md and is still not fixed. FIX: Replace the bullet with 'Cross-checked 2026-11-26 against the 3.4 lesson and 4.1 resources.md facts 17 and 18.'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lab.md — Step 3, '(topic 1.3)': The step cites topic 1.3 for JSON Lines. 1.3 is not a listed prerequisite of 4.3 (the prerequisites are 4.1 and 3.4). This item was open before and is still not fixed. FIX: Replace '(topic 1.3)' with a one-line definition: 'JSON Lines: each line is one complete JSON object.'
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/review.md — Header and 'Notes from the team': The review record does not mention the 2026-11 deepening. It still lists the pre-deepening open items and says the permissionMode inheritance, nested spawning and memory sections were 'not read'. These are now covered in lesson sections 3.11 to 3.18. FIX: Update the status, round count and open items to match this round. Remove or annotate the notes that the deepening has since resolved.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md — Section 3.5, 'A subagent starts with' list: resources.md fact 9 says a subagent with SendMessage also starts with a sibling roster. The lesson's list leaves this out, although section 3.15 teaches SendMessage. FIX: Add a sixth bullet citing the sub-agents page: 'A roster of sibling agents, if it has the SendMessage tool.'

### Audit gaps still open

None.

### Notes

- Researcher: File updated (edited in place, not rewritten): /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/resources.md. Added key facts 30-67 (sections 1b A-H), 3 new reference-code groups (D, E, F), plus setup, versions, 4 resources, maturity, team advice 7b, could-not-verify additions. One existing section 7 line and one section 8 line were amended because permissionMode rules are now confirmed.

Audit bullets:
- permissionMode combination with parent mode: VERIFIED. Deny rules inside a subagent: NOT VERIFIED (not on pages read).
- memory mechanics: VERIFIED
- skills/mcpServers/hooks frontmatter with examples: VERIFIED
- isolation: worktree: PARTLY VERIFIED (no merge-back documented)
- resume: VERIFIED
- delegation prompts/output contracts: PARTLY VERIFIED (no dedicated doc guide)
- parallel fan-out/merging: PARTLY VERIFIED (merging is team advice)
- SubagentStart/Stop hooks: VERIFIED
- agent teams: VERIFIED
- failure modes (API errors, maxTurns partial): VERIFIED
- /agents UI: VERIFIED
- forks, other fields: VERIFIED
- cost comparison: PARTLY VERIFIED (no official worked comparison; docs give only qualitative statements and the roughly 7x figure for plan-mode agent teams)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/. Closed every audit bullet from resources.md.

Added: permissionMode vs parent mode table; memory; skills/mcpServers/hooks; worktree isolation; resume; failure modes and output scanning; /agents; forks; agent teams; cost; delegation prompt template; fan-out and chaining; SubagentStart/Stop; mistakes 12-19; explain-it-back prompts 4-7. Replaced the "not verified" statements the brief now covers.

Still unverified: how general Read(...) deny rules apply inside a subagent, worktree merge-back, official delegation-prompt guidance, hooks exit-code table.

code-check.md and CODE_CHECK.md: I could not read CODE_CHECK.md (Grep disabled). code-check.md showed no defects in these files, so I made no fixes.

Unsure: step placement of the new hook features is labelled as our reading.
- Practice Builder: Deepened the 4.3 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/. I edited lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md. Nothing was run, and I changed no existing text except to update counts.

- **lab.md:** new steps 16-23.
  - Steps 16-17 are offline Python with expected output.
  - Steps 18-22 are live and cost a small amount: fork, memory, `maxTurns` and resume, worktree, scoped and `SubagentStart` hooks.
  - Step 22 has offline hook tests.
  - Step 23 is a record table.
- **exercise.md:** Part 2, offline. The learner writes `lint_agents.py` and `merge_reports.py` against synthetic fixtures with exact expected output, then answers five written questions.
- **debug.md:** fault 4, a "read-only" subagent with `memory`. The task now has four faults.
- **solution.md, rubric.md:** matching reference code, answers and items.
- **quiz.md:** 7 new questions (11-17).
- **interview.md:** 4 new senior questions (6-9).

code-check.md and CODE_CHECK.md showed no failures, so I fixed nothing there.

Two things to check:
- I mistakenly created `solution_part2_tmp.md` and cannot delete it. I overwrote it with a "safe to delete" note. Please remove it.
- Several live-step results are marked unverified: hook working directory, whether a resume appends to the same transcript, and the memory file name.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/sub-agents (matched: start/not-see lists, safe-researcher Bash sentence, tools-omitted inheritance, priority table, debug-log 'does not recognize or apply' with v2.1.296, fork table and /subtask /fork caveat, depth/concurrency defaults); https://code.claude.com/docs/en/agent-sdk/subagents (matched: 'only content you pass' sentence, receives/doesn't-receive table, final message and summarize note, new agents directory restart, Budget limit reached); https://code.claude.com/docs/en/skills (matched: context: fork has no conversation history, allowed-tools does not restrict). Also confirmed changelog lists 2.1.332 dated 2026-11-25.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/review.md — lines 3, 14, 29-30: Stale record: says NOT REVIEWED, 28 key facts (resources.md has 29), and that 4.1 and 3.4 lesson.md do not exist. FIX: Update the status, round count and notes to match this review; 3.4 and 4.1 now exist and were cross-checked.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/resources.md — section 8, last bullet: Says no 4.x lesson files existed so naming was not cross-checked. The 3.4 and 4.1 files now exist, and the borrowed facts (Read(./.env.*), /status Setting sources, Read deny blocks Edit/Write) are at 3.4 lesson lines 220, 260-261, 279; 4.1 resources facts 17-18 also match. FIX: Replace the 'could not verify' note with 'cross-checked 2026-11-26 against the 3.4 lesson and 4.1 resources.md'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/exercise.md — check_agents.py checks L2, W2; also debug.md task items 2-3: The static check exposes the exact allowed tool sets, and debug.md hints which fault needs a prompt rewrite and which needs a call change. This is a mild answer leak before the learner solves it. FIX: Loosen the check labels so they do not name the sets, or accept this as deliberate scaffolding.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lab.md — Step 3 and Step 0: Cites topic 1.3 for JSON Lines, which is not a listed prerequisite of 4.3. Python 3 and a terminal are assumed without being listed. FIX: Add a one-line explanation of one JSON object per line, and list Python 3 and a terminal as setup needs.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/rubric.md — top of file: No 'not run' line. The file has no code, so this is optional. FIX: Optional: add the one-line 'not run' note for consistency.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/resources.md with all 8 sections and 28 key facts. Sources opened: the Claude Code sub-agents page, the Agent SDK subagents page and the changelog top (Claude Code 2.1.332, 2026-11-25).

Could not verify:
- The middle of the sub-agents page was only read as a summary: model-order detail, nested spawning, skill preloading, memory, and permissionMode inheritance. That inheritance rule is flagged.
- Claude Code and SDK install commands and the current SDK package versions.
- The Opus 5 prompting guide.
- Whether the 4.1 and 3.4 lessons exist (no 4.x lesson files yet).
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/lesson.md

Missing from brief (flagged in the lesson, not filled in):
- How subagent `permissionMode` combines with parent mode and deny rules.
- Middle sections of the sub-agents page (nested spawning, skills preload, memory).
- Install steps; SDK install commands.

Unsure:
- 4.1 and 3.4 lesson.md do not exist yet, so names and the skill-vs-subagent comparison were not cross-checked.
- Reviewer file adapted (Bash removed, step 1 reworded, checklist shortened); SDK reference code C described in prose only, since it exceeds 40 lines.
- No TOPICS.md note names 4.3.
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/04-extending-claude-code/4.3-subagents/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- Nothing was run, including the check scripts (`make_logs.py`, `check_note.py`, `check_agents.py`); expected outputs were worked out by hand.
- Which file wins when two share a `name` in one location, and whether a `Read(./.env)` deny rule holds inside a subagent, are not in the inputs; both are "record what you see" steps.
- No prices given.
- The debug task has no offline route.
