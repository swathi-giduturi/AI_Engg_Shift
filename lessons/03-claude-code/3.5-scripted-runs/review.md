# Review — 3.5 Scripted runs: running Claude Code with no person at the keyboard (Extended: scheduled runs, verifying work done with nobody watching)

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 2 (Blockers: 0)
- New problems from the fixes: One inconsistency became visible after the item 1 fix. It was not caused by an edit. The new scope note in solution.md F.2 (line 731) says that without `--mcp-config`, `--bare` loads no MCP server and `mcp_server_errors` 'would always be empty'. But the Part C fleet runner was not changed. exercise.md C2 (line 648) and the reference `build_command` in solution.md E.1 (lines 569-576) still pass `--bare --strict-mcp-config` with no `--mcp-config`. E.1 still gates on `mcp_server_errors` (line 618), and E.3 (line 679) still presents that gate as the way to catch a skipped MCP server. Read together with F.2, the Part C gate can never fire in a real run. Suggested fix (Should fix): add `--mcp-config` to C2 and E.1 (and to check 2a in exercise.md if it checks the command), or say in E.3 that the gate only matters when `--mcp-config` is passed. The headless page backs this: 'only servers supplied on the command line connect', and `mcp_server_errors` covers '`--mcp-config` entries skipped by config validation'. No other contradictions were found. Verified against the sources: (1) debug.md Part 3 `build_command` now has `--mcp-config ./mcp.json`, Symptom 7 and task step 2 match it, and solution F.2, F.3 (with the EXPECTED_SERVERS check on `mcp_servers`) and F.5 match the headless page, including 'Affected servers are absent from `mcp_servers`'. The fake prints `mcp_servers: []`, so setting EXPECTED_SERVERS=() offline is consistent. (2) The v2.1.265 and v2.1.268 notes in resources.md fact 83, lesson.md 3.14 (lines 359-360) and lab.md step 24 (lines 1045 and 1063) match the CLI reference section 'System prompt flags in resumed conversations' word for word. The '--system-prompt-snapshot requires v2.1.257' note also matches.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md: Section 5, Part 7b (line 878, 'This one allows the `Read` tool') and lab.md step 23c 'You should see': the example suggests the permission server is what approves Read. The headless page says calls that need no approval in Manual mode, 'such as file reads in your working directories', still run. So a read of auth.py probably never reaches the permission host, and the `if tool_name == "Read"` branch is never tested. Left alone on purpose because it is Minor. FIX: In Part 7b, add a note that reads inside the working directory usually need no approval and so never reach the host. In step 23c, have the learner log each call that `approve` receives, so they can see which requests actually reach it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md: Section 3.12, line 275: '`system/init` is normally the first event'. The headless page says it is first 'unless startup events precede it', and names two cases: `plugin_install` events when CLAUDE_CODE_SYNC_PLUGIN_INSTALL is set, and hook_started/hook_progress/hook_response events from a SessionStart or Setup hook. Left alone on purpose because it is Minor. FIX: Replace 'normally' with the two named cases and add them to resources.md fact 32. Keep the advice to find init by type and subtype.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 8 passed, 0 reported failures before fixes; not run: None of the 8 blocks were skipped. No LIVE blocks exist in scope. Step 19 and 20 bash pipes and the debug repro commands were run as extra checks but are not counted as Python blocks. One item is a fragment: solution.md Part F (F.3) is indented and cannot run as a standalone file, so it was applied to a copy of buggy_stream_report.py and checked there. Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/headless: matched. Checked the --bare wording 'that don't need hooks' and the v2.1.286 note, mcp_server_errors with 'exits cleanly' and 'a CI gate can fail on a non-empty array', the --permission-prompts none behaviour and permission_denials, the dontAsk exceptions, the 30-second drain cap and the partial-messages jq filter. https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result: matched, word for word: the return shapes, the updatedInput note for v2.1.86 to v2.1.206, the structuredContent and FastMCP rules, and the 40 KB note. https://code.claude.com/docs/en/cli-reference: matched for --restricted (including the hooks/plugins/MCP caveat), --agents, --permission-prompt-tool, --session-id, --strict-mcp-config, --input-format, --replay-user-messages, --max-turns with queued stream input, --verbose, and the replace/append guidance. It also has a v2.1.265 recording caveat for system prompt flags on resume that the lesson and lab leave out (item 2).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/debug.md — Part 3, `build_command` and Symptom 7; matching text in solution.md Part F (F.2 and the 'What was not a fault' paragraph in F.5): The scenario does not hold together. `build_command` passes `--bare --strict-mcp-config` but no `--mcp-config`, so under the docs no MCP server can load at all (headless: in bare mode 'only servers supplied on the command line connect'). Symptom 7 says the job 'relies on a tool from one of our MCP servers', yet the only fix taught is a gate on `mcp_server_errors`. The headless page says that field lists only '`--mcp-config` entries skipped by config validation', so with this command it would be empty and the fixed reader would still pass in a real run. Only the fake stream makes the fix look right. On top of that, solution F.5 says the flags 'are correct for this job', which conflicts with the symptom. FIX: Add `"--mcp-config", "./mcp.json"` to `build_command` in debug.md Part 3, and keep the instruction to leave it unchanged. In solution.md F.2 and F.5, say that the gate catches only entries passed with `--mcp-config`. Also add the documented second check: the headless page says 'Affected servers are absent from `mcp_servers`', so the job should also fail when its expected server is missing from `mcp_servers`.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lab.md — Step 24, 'You should see' (expects PINEAPPLE on the resumed run); also lesson.md section 3.14, 'The prompt is recorded once' bullet: The CLI reference section 'System prompt flags in resumed conversations' says: 'Before v2.1.265, passing any of the system prompt flags also turned recording off unless you passed `--system-prompt-snapshot on`.' Neither the lesson nor the lab gives this version gate. A learner on a version older than 2.1.265 will see BANANA on the second run and wrongly conclude that the lesson is wrong. The page also says that before v2.1.268, sessions on Bedrock, Vertex and Foundry rebuilt the prompt on every request. resources.md fact 83 has neither note. FIX: Add both version notes to resources.md fact 83 and to the bullet in lesson 3.14. In lab step 24, tell the learner to check `claude --version` first and say that BANANA is the expected result before v2.1.265.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 5, Part 7b (text before the code: 'This one allows the `Read` tool'); lab.md step 23c 'You should see': The example suggests the permission server is what approves `Read`. resources.md fact 123 (and the headless page) say that calls needing no approval in Manual mode, 'such as file reads in working directories', still run, so a read of auth.py in the working folder probably never reaches the permission host. The lab's expected result ('the Read call runs') is then true for a different reason, and the `if tool_name == "Read"` branch is never tested. FIX: In Part 7b, note that reads inside the working directory usually need no approval and so do not reach the host. In step 23c, have the learner log each call `approve` receives, so they can see which requests actually reached it (probably only the Bash call).
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 3.12, 'Reading a stream safely': '`system/init` is normally the first event': The headless page is more precise. `system/init` is first 'unless startup events precede it': `plugin_install` events (when `CLAUDE_CODE_SYNC_PLUGIN_INSTALL` is set) and `hook_started`/`hook_progress`/`hook_response` events from a `SessionStart` or `Setup` hook. The word 'normally' does not tell the learner why the init event might not be first. The lab readers find init by type, so they are not affected. FIX: Replace 'normally' with the two cases the page names, and add them to resources.md fact 32. Keep the advice to find init by `type` and `subtype`.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/resources.md. I added key facts 67-118, setup facts, five code samples (G-K), versions, nine resource rows, maturity and team advice. Every new heading is marked "(added 2026-11-27, deepening)". Existing content is unchanged except one outdated "could not verify" line about the GitHub trigger.

Audit bullets:
1. --input-format stream-json, --include-partial-messages, --verbose: PARTLY VERIFIED. The CLI stdin line format is not documented anywhere official. --verbose semantics are only a one-line description.
2. --mcp-config, --strict-mcp-config, --agents: PARTLY VERIFIED. The --agents field list lives on the sub-agents page, which I did not open.
3. --system-prompt-file, --append-system-prompt-file, --session-id: VERIFIED.
4. Implementing --permission-prompt-tool: PARTLY VERIFIED. The tool's return contract was not found. The SDK canUseTool shapes are given as the nearest evidence.
5. Prompt injection, least-privilege tokens, egress limits: VERIFIED.
6. Fleet observability (OpenTelemetry, cost and turn aggregation, alerting): PARTLY VERIFIED. Alerting recipes are not documented, so I put them in team advice.
7. Concurrency and rate limits across many -p jobs: PARTLY VERIFIED. Only the org-level token and request rate-limit table and the hosting sizing guidance were found.
8. CLI JSON keys: PARTLY VERIFIED. The SDK result fields are confirmed for the stream result message. The plain `--output-format json` envelope is still unconfirmed.
9. GitHub trigger section of the routines page: PARTLY VERIFIED. Events, filters and setup were read. The numeric hourly caps were not found.
10. OS cron/launchd behaviour: NOT VERIFIED. No official page covers it. Only credential-storage and environment facts are given.
- Lesson Builder: I deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/. Nothing was run.

**What I added to lesson.md.** The new sections are 3.12 to 3.19 and are all marked "(added 2026-11-27, deepening)". They cover:
- stream-json input and output, plus the result fields
- `--mcp-config` and `--strict-mcp-config`, the `system/init` CI gate, and `--agents`
- the system-prompt file flags and session IDs
- `--permission-prompt-tool`
- prompt injection, least privilege and egress
- OpenTelemetry, cost sources and alerts
- concurrency and rate limits
- the GitHub trigger

I also added a flow diagram, worked examples Parts 6 to 9, a production-fleet and OS-cron block, limits, mistakes 23 to 33, explain-it-back prompts 6 to 8, new sources and a not-verified list.

**Existing text I changed.**
- The "keys not confirmed" note now says the stream result type is documented.
- The exit-code note now lists the extra stated codes.
- The routines source line and one not-verified line now say the GitHub-trigger section was read.

**cheatsheet.md.** It now has the key new facts, plus decision rules, mistakes, limits, explain-it-back and links.

**code-check.md and CODE_CHECK.md.** code-check.md lists no failures, so I changed nothing for it. I did not open CODE_CHECK.md (Grep was disabled and I never read it), so its rows for this folder are unchecked.

**Could not verify from resources.md:**
- the stdin line shape for `--input-format stream-json`
- what `--verbose` changes for plain `json` output
- whether plain `--output-format json` returns the same object as the stream result message
- what a `--permission-prompt-tool` tool must return
- the full `--agents` field list
- official guidance on OS cron, alert thresholds or a cap on parallel jobs
- the numeric GitHub-event hourly caps

**Unsure about.** The new Python stream reader (Part 6) assumes `system/init` means type `"system"` and subtype `"init"`. The lesson says so and flags it.
- Practice Builder: I extended the 3.5 practice set for lesson sections 3.12 to 3.19. I could not run any of it, so the new code and its stated outputs are untested. Everything is in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/.

- **lab.md:** steps 19 to 26 added. Steps 19, 20, 25 and 26 are offline. Steps 21 to 24 are optional and make tiny capped real runs.
- **exercise.md:** Part C added, a fleet runner with a `fake_stream.py` stand-in and a 32-line `check_fleet.py`.
- **solution.md:** Parts E and F added (reference `fleet.py`, notes, debug fix).
- **debug.md:** Part 3 added, with 2 planted faults (the stream result read by position, and no `system/init` gate).
- **rubric.md:** Part C items added.
- **quiz.md:** questions 14 to 19 added.
- **interview.md:** senior questions 8 to 11 added.
- **lab.md typo:** I fixed a stray "today,." in step 18. `code-check.md` listed no failures, so I changed nothing else for it.

I did not touch lesson.md or resources.md. They already contain the deepening material, so I did not re-verify the DEPTH_AUDIT items against the docs.

Grep was disabled, so I found the 3.5 audit entry by reading DEPTH_AUDIT.md. It sits under the Medium list, not as a "#### 3.5" heading.

Unverified: the stdin line shape for `--input-format stream-json`, the return contract of the `--permission-prompt-tool` MCP tool, and the MCP config file layout. Lab steps 21 to 23 have the learner check what their own version does.


## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 8 run, 8 passed, 0 reported failures before fixes; not run: None of the 8 blocks were skipped. No LIVE blocks exist in scope. Step 19 and 20 bash pipes and the debug repro commands were run as extra checks but are not counted as Python blocks. One item is a fragment: solution.md Part F (F.3) is indented and cannot run as a standalone file, so it was applied to a copy of buggy_stream_report.py and checked there. Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/headless: MATCHED. Checked against the page: the '--bare ... for scripted and SDK calls that don't need hooks' wording, the v2.1.286 partial-limits note, the dontAsk exceptions (mod, AskUserQuestion, requiresUserInteraction, network paths), mcp_server_errors with 'so a CI gate can fail on a non-empty array', the --permission-prompts none and denyInsteadOfPrompting text including 'your run waits for that host', the 30-second drain cap, and the system/api_retry error list. | https://code.claude.com/docs/en/cli-reference: MATCHED. Checked against the page: the --restricted row (including the word-for-word caveat 'Hooks, plugins, and MCP servers you pass with flags can still run commands'), the --permission-prompt-tool row (MCP_TIMEOUT wait, user-interaction restriction from v2.1.199), --input-format, --include-partial-messages, --replay-user-messages, --strict-mcp-config, --session-id and --verbose, the system prompt flags text (combining a flag with its file form from v2.1.283; replacing drops tool guidance and safety instructions), and the style.md example. | https://code.claude.com/docs/en/errors.md#permission-prompt-tool-returned-an-invalid-result (read at characters 400,000 to 500,000): MATCHED fact 119 and lesson section 3.15. Checked: the exact error string, the one-text-block allow/deny JSON, updatedInput, the v2.1.86 to v2.1.206 note, the structured_output=False / output_schema=None / outputSchema guidance, and the 40 KB note. The page names no input argument names for the tool, which is consistent with the lesson marking them unverified.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/quiz.md — Answer 16 (line 105), the last two sentences: The answer still says the lesson could not verify what JSON the --permission-prompt-tool MCP tool must return, and that the pages opened do not say the MCP tool uses the canUseTool field names. That contradicts lesson section 3.15, cheatsheet line 106, and resources fact 119. Fact 119 documents the contract: one text block holding {"behavior":"allow"} or {"behavior":"deny","message":...}, an optional updatedInput, and no structuredContent. I re-opened errors.md at characters 400,000 to 500,000 and it says exactly this. A learner who grades against this answer would mark a correct answer wrong. FIX: Replace the 'Not verified' sentences with the documented contract: one text block, allow/deny JSON, updatedInput, the v2.1.86 to v2.1.206 `"updatedInput": {}` rule, and no structuredContent. Then name what is still unverified: the argument names Claude Code passes to the tool (lesson 3.15 'Not stated', lab step 23c).
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/interview.md — Question 10, 'Own the unknowns' bullet (line 196): The bullet says 'What a --permission-prompt-tool MCP tool must return is not in the pages read.' The errors page section on this tool documents the return (fact 119), and the lesson and cheatsheet teach it. This is a stale statement that contradicts the deepened material. FIX: Remove that clause, or change it to 'the argument names Claude Code passes to a --permission-prompt-tool tool are not documented in the pages read'.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/interview.md — Question 11, 'Limits' and 'Refusal' bullets (lines 216-217) and 'A common weak answer' (line 222): Three statements are stale: 'the field names for the MCP tool were not verified in the pages read', 'do not build it on an unverified contract', and 'builds on an unverified return format'. The return contract is now documented (errors.md#permission-prompt-tool-returned-an-invalid-result, fact 119). Only the input argument names are unverified. FIX: Make the Limits bullet state the documented contract and its version trap: an allow needed updatedInput:{} from v2.1.86 through v2.1.206, and a structuredContent added by the MCP library turns the answer into a deny. Change 'unverified contract/return format' to 'a contract that changed between versions, with undocumented input argument names'. Keep the advice to prefer rules plus dontAsk and to fail closed.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/rubric.md — Section 3 Architecture, line 127, and Security, line 172: Line 127 calls a --permission-prompt-tool server an 'undocumented interface'. Line 172 calls it 'a contract nobody verified'. Both contradict lesson 3.15 and resources fact 119, so a learner grading their own work would get wrong guidance. FIX: Line 127: say the return shape is documented but version-dependent, and that the input argument names are not documented. Line 172: change 'with a contract nobody verified' to 'with a contract that changed between versions and argument names you have not confirmed on your version'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 3.16, 'A hardened container' bullet (line 405): The cross-reference says the page's container sample is in 'section 5, Part 8'. Part 8 is 'system prompt files and inline subagents'. The docker run sample is in Part 9, and section 6 (line 1059) correctly says 'section 5, Part 9'. FIX: Change '(section 5, Part 8)' to '(section 5, Part 9)'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/resources.md. I added key facts 67-118, setup facts, five code samples (G-K), versions, nine resource rows, maturity and team advice. Every new heading is marked "(added 2026-11-27, deepening)". Existing content is unchanged except one outdated "could not verify" line about the GitHub trigger.

Audit bullets:
1. --input-format stream-json, --include-partial-messages, --verbose: PARTLY VERIFIED. The CLI stdin line format is not documented anywhere official. --verbose semantics are only a one-line description.
2. --mcp-config, --strict-mcp-config, --agents: PARTLY VERIFIED. The --agents field list lives on the sub-agents page, which I did not open.
3. --system-prompt-file, --append-system-prompt-file, --session-id: VERIFIED.
4. Implementing --permission-prompt-tool: PARTLY VERIFIED. The tool's return contract was not found. The SDK canUseTool shapes are given as the nearest evidence.
5. Prompt injection, least-privilege tokens, egress limits: VERIFIED.
6. Fleet observability (OpenTelemetry, cost and turn aggregation, alerting): PARTLY VERIFIED. Alerting recipes are not documented, so I put them in team advice.
7. Concurrency and rate limits across many -p jobs: PARTLY VERIFIED. Only the org-level token and request rate-limit table and the hosting sizing guidance were found.
8. CLI JSON keys: PARTLY VERIFIED. The SDK result fields are confirmed for the stream result message. The plain `--output-format json` envelope is still unconfirmed.
9. GitHub trigger section of the routines page: PARTLY VERIFIED. Events, filters and setup were read. The numeric hourly caps were not found.
10. OS cron/launchd behaviour: NOT VERIFIED. No official page covers it. Only credential-storage and environment facts are given.
- Lesson Builder: I deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/. Nothing was run.

**What I added to lesson.md.** The new sections are 3.12 to 3.19 and are all marked "(added 2026-11-27, deepening)". They cover:
- stream-json input and output, plus the result fields
- `--mcp-config` and `--strict-mcp-config`, the `system/init` CI gate, and `--agents`
- the system-prompt file flags and session IDs
- `--permission-prompt-tool`
- prompt injection, least privilege and egress
- OpenTelemetry, cost sources and alerts
- concurrency and rate limits
- the GitHub trigger

I also added a flow diagram, worked examples Parts 6 to 9, a production-fleet and OS-cron block, limits, mistakes 23 to 33, explain-it-back prompts 6 to 8, new sources and a not-verified list.

**Existing text I changed.**
- The "keys not confirmed" note now says the stream result type is documented.
- The exit-code note now lists the extra stated codes.
- The routines source line and one not-verified line now say the GitHub-trigger section was read.

**cheatsheet.md.** It now has the key new facts, plus decision rules, mistakes, limits, explain-it-back and links.

**code-check.md and CODE_CHECK.md.** code-check.md lists no failures, so I changed nothing for it. I did not open CODE_CHECK.md (Grep was disabled and I never read it), so its rows for this folder are unchecked.

**Could not verify from resources.md:**
- the stdin line shape for `--input-format stream-json`
- what `--verbose` changes for plain `json` output
- whether plain `--output-format json` returns the same object as the stream result message
- what a `--permission-prompt-tool` tool must return
- the full `--agents` field list
- official guidance on OS cron, alert thresholds or a cap on parallel jobs
- the numeric GitHub-event hourly caps

**Unsure about.** The new Python stream reader (Part 6) assumes `system/init` means type `"system"` and subtype `"init"`. The lesson says so and flags it.
- Practice Builder: I extended the 3.5 practice set for lesson sections 3.12 to 3.19. I could not run any of it, so the new code and its stated outputs are untested. Everything is in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/.

- **lab.md:** steps 19 to 26 added. Steps 19, 20, 25 and 26 are offline. Steps 21 to 24 are optional and make tiny capped real runs.
- **exercise.md:** Part C added, a fleet runner with a `fake_stream.py` stand-in and a 32-line `check_fleet.py`.
- **solution.md:** Parts E and F added (reference `fleet.py`, notes, debug fix).
- **debug.md:** Part 3 added, with 2 planted faults (the stream result read by position, and no `system/init` gate).
- **rubric.md:** Part C items added.
- **quiz.md:** questions 14 to 19 added.
- **interview.md:** senior questions 8 to 11 added.
- **lab.md typo:** I fixed a stray "today,." in step 18. `code-check.md` listed no failures, so I changed nothing else for it.

I did not touch lesson.md or resources.md. They already contain the deepening material, so I did not re-verify the DEPTH_AUDIT items against the docs.

Grep was disabled, so I found the 3.5 audit entry by reading DEPTH_AUDIT.md. It sits under the Medium list, not as a "#### 3.5" heading.

Unverified: the stdin line shape for `--input-format stream-json`, the return contract of the `--permission-prompt-tool` MCP tool, and the MCP config file layout. Lab steps 21 to 23 have the learner check what their own version does.


- Status: PASS with minor items
- Review rounds: 2 (extension review 2026-11; the base review also ran 2 rounds, see History)
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/routines.md: matched. Research preview, auto mode with repeated blocks leading to a prompt that waits, the 'keeps the permission mode it launched in' fallback, the History outcomes quote, the 72-hour GitHub skip, the 9:07 and CRON_TZ/UTC rules, and the 100/30 hourly limits with no overage all match. https://code.claude.com/docs/en/best-practices: matched. 'Claude stops when the work looks done', the evidence and 'only evidence you have' quote, the Stop hook cap of eight blocks with CLAUDE_CODE_STOP_HOOK_BLOCK_CAP, --bare skipping hooks including those passed with --settings, the batch loop with dontAsk and --max-turns 20, and the warnings to protect main and watch the first few runs all match. https://code.claude.com/docs/en/github-actions: matched. The Daily Report YAML matches resources.md code D exactly, along with default-branch-only scheduling, the 60-day pause in public repositories, the schedule exception to the write-access check, the bot check and allowed_bots, the cost controls (--max-turns, timeouts, concurrency), tool grants needed for a plain-text prompt, and results going to the workflow run log. (Extension review 2026-11; the base-review list is under History.)

## Open items

From the extension review (2026-11):

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lab.md — Step 18, 'You should have' paragraph, item (5): There is a stray-punctuation typo in the text: 'Also look for a branch pushed today,.' FIX: Change it to 'Also look for a `claude/` branch pushed today.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 3.10 (cloud scheduled tasks bullet), section 4 scheduled-run diagram, section 6 'Scheduled runs in production': Three terms in the added material are used without being defined first. 'Connectors' first appears in 3.10. 'Heartbeat' first appears in the section 4 diagram and is only explained in section 6. 'Worktree' appears in section 6. This breaks the from-zero rule for a learner studying alone. FIX: Define each term where it first appears, in one plain clause. Connectors: links to outside services that a cloud task can use. Heartbeat: a timestamped line written on every run, even a failed one. Worktree: a separate checkout of the same git repository in its own folder.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 3.10 comparison table, 'Minimum interval' row for Desktop: The Desktop value ('1 minute when Claude sets it, 1 hour in the forms') is cited only to scheduled-tasks.md. resources.md fact 38 says the full wording comes from the Desktop scheduled-tasks page. FIX: Add the citation [desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks) after the table, next to the scheduled-tasks citation.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 6, 'Mind the cloud limits' bullet: The bullet is accurate but leaves out what happens to a scheduled run over the hourly limit. The routines page says such a run waits until the limit resets, while Run now and API fires fail. The two behaviours differ, and a learner checking a late run needs to know this. FIX: Add one sentence: 'Over the limit, a scheduled run waits until the limit resets. Run now and API fires fail instead.' Cite routines.md, and add the same fact to resources.md fact 51.

Carried over from the base review (round 2). The extension review did not re-check these; on 2026-11-26 the text each item names was still present in the files:

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/resources.md — Section 2 Setup facts, last bullet ("Flags needing a minimum Claude Code version"): The bullet calls v2.1.302 a "`dontAsk`-style Manual default for `-p`". The permission-modes page says that from v2.1.302 `claude -p` with no mode set starts in Manual (`default`) mode. It is not dontAsk, and the page does not describe it as dontAsk-style. The label is a misstatement about what the page says. The lesson body itself words this correctly. FIX: Reword to: "v2.1.302: `claude -p` with no permission mode set starts in Manual (default) mode; calls needing approval are denied unless approved."
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/interview.md — Question 3, bullet on validation limits ("Validation is draft-07, so a schema that declares a newer draft is rejected"): The structured-outputs page states the draft-07 rejection for the Agent SDK only. The lesson, quiz Q9 and the lab flag it as unverified for the `--json-schema` CLI flag. The interview note states it as a plain fact about the CLI approach, which is inconsistent with the rest of the topic. FIX: Add "(documented for the Agent SDK; check the CLI flag on your version, as in lab step 4b)".
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lab.md — Cost paragraph at the top ("Steps 4a, 4b and 4c should cost nothing") versus Step 4b: Step 4b says that if the run is accepted it is a normal paid run, so "should cost nothing" for 4b contradicts it. The paragraph also says "about 14 short runs", but counting steps 1, 2, 3, 4b (possible), 5, 6a, 6b, 7 (twice), 8a, 8b, 7 again, 9, 10 (twice) and 11 gives about 16. FIX: Say that 4a and 4c cost nothing and 4b costs nothing only if rejected. Correct the run count to about 16.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/debug.md — "Your task" steps 4 and 5, and the intro line "Each one matches a common mistake from lesson.md section 8": The debug file points at the answers more than it should. Step 4 says to count turns "the way lesson section 3.6 counts them", which names fault 3's cause. The expected-output table for scenario 3 says to check the flag that was sent. Step 5 asks which section 8 mistake each fault matches, so the learner can just scan section 8 for matches. FIX: Keep step 5 but remove the section 3.6 pointer from step 4 and the "check the flag" hint. Leave those hints in solution.md.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md — Section 3.7, `--permission-mode dontAsk` bullet: The lesson says dontAsk "denies every call that would otherwise prompt". The docs page adds that a mod you installed can still approve some of those calls. It also adds that some calls are denied even when an allow rule matches, such as reads from network paths and AskUserQuestion. This is a small omission, not a wrong claim. FIX: Add one sentence: "A few calls, such as reads from network paths, are denied even if allowed (headless page)."


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/headless (matched: exit codes, stderr vs stdout, --bare, --permission-prompts, SIGTERM 143, format keyword, stdin 10MB); https://code.claude.com/docs/en/agent-sdk/agent-loop (matched: result subtypes, max_turns counting, budget headroom, stop_reason, query() raising); https://code.claude.com/docs/en/permission-modes (matched: v2.1.302 Manual default, dontAsk for CI, allowedTools in -p, auto mode; the last 21,905 characters were not read). Also opened and matched: https://code.claude.com/docs/en/agent-sdk/structured-outputs (draft-07, is_error on success, StructuredOutput tool) and https://code.claude.com/docs/en/cli-reference (--max-turns, --max-budget-usd resume caveat, --fallback-model, --no-session-persistence, --json-schema).

#### Open items

(Items 1, 3, 4, 6, 7 are still open and moved to the Open items list at the top of this file.)
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lab.md — Step 7, intro sentence and the run_claude.py code: The step says run_claude.py is lesson section 5 Part 2 "with one change". The lab version also drops the `if not isinstance(data, dict)` guard that the lesson has after `json.loads`. If stdout is valid JSON but not an object (a string or list), `data.get(...)` raises AttributeError and the wrapper crashes with a traceback. The lesson, the exercise (R5 row 2) and the rubric all treat this as a required check, so the lab and lesson are inconsistent. FIX: Restore the `isinstance(data, dict)` check with `sys.exit("FAIL: stdout is JSON but not an object")` in the lab code. Alternatively, change the sentence to say two changes were made and explain why.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/exercise.md — "Before you start" paragraph: It says to activate the venv "in your lab `work/` folder". The lab creates the folder `~/code/3.5-work` (an example path), so the name does not match. FIX: Write "in your lab working folder (`3.5-work/` in the lab)".

#### Notes from the team

- Researcher: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/resources.md (all 8 sections, 37 key facts, which is over the 15-30 target; core facts are marked).

Could not verify:
- The full JSON envelope that `claude -p --output-format json` prints.
- Exact exit codes per failure type. The docs say only "non-zero", plus 143 for SIGTERM.
- The TypeScript SDKResultMessage definition.
- The cut-off tails of the permission-modes and Python SDK pages.
- Python and TypeScript SDK package versions.
- The 3.4 lesson, which doesn't exist yet.

Latest Claude Code version found: 2.1.332 (npm registry).
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md (maturity: Emerging). No code was run.

Missing from the brief:
- Full key list of the CLI JSON result (`subtype`, `is_error` confirmed for the SDK only).
- Exit codes per failure type.
- Prices; the `0.50` budget is a placeholder.
- Whether Read needs an allow rule in `-p`.

Unsure:
- The Part 2 Python wrapper (`subprocess`, `sys.exit`) is my own glue with no reference code; flagged in the lesson.
- How `dontAsk` treats the `StructuredOutput` tool.
- 3.4 lesson did not exist, so its names are unchecked.
- I read curriculum/JD.md to quote R4.
- Practice Builder: Written in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Nothing was run. Could not do from the inputs:
- The offline stand-in (`fake_claude.py`) assumes the Agent SDK result key names and its own exit codes; neither is verified for the CLI.
- How `dontAsk` treats the `StructuredOutput` tool is unverified; lab and exercise carry a fallback.
- Draft-07 rejection of `$schema` is confirmed for the SDK only.
- No price was verified, so the 0.50 budget is a placeholder.
- The exercise uses `subprocess.run(input=...)`, given as a hint and not taught in lesson.md.

---

### Extension review — 3.5 (2026-11)

Added: scheduled/unattended runs, verifying unattended work

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Links checked: https://code.claude.com/docs/en/routines.md: matched. Research preview, auto mode with repeated blocks leading to a prompt that waits, the 'keeps the permission mode it launched in' fallback, the History outcomes quote, the 72-hour GitHub skip, the 9:07 and CRON_TZ/UTC rules, and the 100/30 hourly limits with no overage all match. https://code.claude.com/docs/en/best-practices: matched. 'Claude stops when the work looks done', the evidence and 'only evidence you have' quote, the Stop hook cap of eight blocks with CLAUDE_CODE_STOP_HOOK_BLOCK_CAP, --bare skipping hooks including those passed with --settings, the batch loop with dontAsk and --max-turns 20, and the warnings to protect main and watch the first few runs all match. https://code.claude.com/docs/en/github-actions: matched. The Daily Report YAML matches resources.md code D exactly, along with default-branch-only scheduling, the 60-day pause in public repositories, the schedule exception to the write-access check, the bot check and allowed_bots, the cost controls (--max-turns, timeouts, concurrency), tool grants needed for a plain-text prompt, and results going to the workflow run log.

#### Open items

(Items 1, 2, 3, 4 are still open and moved to the Open items list at the top of this file.)

#### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/resources.md. Existing content is unchanged. Each addition is a new subsection headed "(added 2026-11)".

- Added 29 key facts (38-66), 6 setup facts, 3 code samples (D, E, F), 6 resource rows, maturity (Emerging), team advice and could-not-verify notes.
- Covered: cloud scheduled tasks, /loop, Desktop tasks, GitHub Actions cron, the best-practices page's unattended-run checklist, and the Stop hook.

Not verified:
- Versions were not re-checked today.
- The GitHub-trigger section of the routines page was not read.
- The last 21,905 characters of the permission-modes page were not read.
- The Academy lessons and L05-#15 were not opened.
- OS cron/launchd behaviour is not covered by any doc I opened (team advice only).
- Lesson Builder: Extended /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/lesson.md using Edit only. No existing text was removed. The Outcome line got a short added clause.

Added, each marked "(added 2026-11)":
- Maturity note for scheduling.
- Why-this-matters subsection.
- Prerequisite bullet.
- Concept 3.10: scheduled runs, with a three-way comparison table.
- Concept 3.11: verifying unattended work.
- Architecture: flow diagram, steps, History checking and skipped-run causes.
- Example Parts 3 to 5: verifier script, GitHub Actions cron (with `--max-turns 10` added), Stop hook, batch loop, OS cron design.
- Real-world bullets.
- Limits, alternatives and "when not to" for scheduled runs.
- Mistakes 15 to 22.
- Explain-it-back prompts 4 and 5.
- Sources and a not-verified list.

Unsure or missing from the brief:
- The Python verifier and the OS cron route are my own glue and advice. They are flagged as unverified.
- Behaviour of `claude -p` under cron or launchd is not in the docs.
- `/schedule` results have no documented machine-readable format.
- Explain-it-back now has five prompts, not three.
- Practice Builder: Extended topic 3.5 in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.5-scripted-runs/. All additions are marked "(added 2026-11)". I edited only in place, with a few small wording fixes where existing text would now be wrong. Nothing was run.

- lab.md: steps 12-18 (stub run, verifier with fault injection, heartbeat and alert, cron, Stop hook, GitHub Actions audit, paper cloud task). Finish items updated.
- exercise.md: Part B (a `verify_scheduled.py` verifier) with 21 offline checks.
- debug.md: Part 2, two planted faults (a Stop hook used with `--bare`, and trusting Claude's "OK").
- solution.md: Parts C and D.
- rubric.md: must-haves M13-M20, quality items Q11-Q13, and gap bullets under all four headings.
- quiz.md: questions 11-13.
- interview.md: questions 6-7.

Could not do: the OS-cron time zone and `claude` behaviour under cron are not in resources.md, so they are flagged as unverified. I also did not check the new scripts or the 21-check count by running them.
