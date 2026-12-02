# Review — 6.2 Custom tools, MCP servers and hooks inside an SDK agent (note: also show how skills load in an SDK agent; no extra hours)

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 3
- Open items: 8 (Blockers: 0)
- New problems from the fixes: 1) Should fix: lab.md step 13 part 3 defines deny_and_halt with a different body from lesson.md section 3.10. The two versions differ in systemMessage, stopReason, permissionDecisionReason and hookEventName. The lab also says it covers remind_user, but remind_user is never run on its own, while lesson.md lines 192 and 212 still promise that both run in the lab. 2) Minor: lesson.md Part 3 (line 741) and lab.md step 6 .mcp.json (line 420) still use the bare 'python' plus your_server.py placeholder, but lab Route A now uses the tickets/.venv/bin/python plus tickets/server.py form. lab.md line 249 mentions finding uv's full path even though the command does not use uv. Items 1-3 are otherwise closed. Item 3 was checked against the skills page (the /compact quote matches) and the hooks page (the receive_response quote matches; the page does not say the first message is init). Item 2: lab Route A, lesson.md lines 761 and 1418, and resources.md section 8 line 511 and section 7 line 503 now name server.py, stdio and the uv run registration from 5.3, and the 'same command' wording is gone. Item 1: lab step 13 parts 3 and 4 add the offline deny_and_halt test and the include_hook_events off/on live run with a Write|Edit matcher. The lab's v2.1.227/include_hook_events text matches the hooks page troubleshooting entry.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md: Item 4, left alone on purpose. Fact 86 and fact 87 still say the exact code of block_etc_writes was not copied or seen. lesson.md line 216 still says 'the docs page was not seen to show this exact sample', and line 1430 still lists 'the exact code of the docs' block_etc_writes sample' as open. The hooks page shows it in full: a top-level systemMessage plus a hookSpecificOutput deny with 'Writing to /etc is not allowed', checked under PreToolUse with a Write|Edit matcher. FIX: Add block_etc_writes as reference code G, citing the hooks page. Close the 'exact code' item in fact 86, in section 8 and in lesson.md line 1430. Keep the note that the continue_/stopReason part of deny_and_halt is the team's own assembly.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md: Item 5, left alone on purpose. The section 3.11 timeout table row 'Notification, PostModelSwitch' lists PostModelSwitch as if Python learners can use it. The hooks page marks PostModelSwitch 'No' for Python. FIX: Remove PostModelSwitch from that row. Add it, with its 30 s default, to the TypeScript-only sentence below the table.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md: Item 6, left alone on purpose. Section 3.14 'Reconnects' does not mention that a failed HTTP/SSE server keeps retrying in the background. Line 1420 still says the shape of the init mcp_servers entries 'was not recorded', but the mcp page's troubleshooting sample reads server['name'] and server['status']. FIX: In 3.14, add one sentence on background retries after a failed status. On line 1420, say that entries have name and status (mcp page, troubleshooting) and that other fields were not recorded.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/exercise.md: Item 7, left alone on purpose. Check 4 says 'no built-in tool was used' with tools=[]. Tool search is still on by default, so a ToolSearch call may appear, and no source says whether tools=[] keeps ToolSearch available. FIX: Add a sentence to Check 4 saying a ToolSearch call is expected and is not a failure. Ask the learner to record whether the MCP tools loaded. Name this gap in the 'not run' line.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/debug.md: Item 8, left alone on purpose. The intro maps the faults to lesson section 8, and task step 5 says exactly one fault needs a second protection. Together they give away part of the diagnosis for fault 2. FIX: Reword step 5 as a general question that applies to every fix. Ask for the section 8 mapping only in step 4, after the fixes.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md: Item 9, left alone on purpose. Step 0 item 2 lets the learner create work/ inside the topic folder, so the learner's code, .mcp.json and .claude/skills end up inside the lessons tree. FIX: Tell the learner to create the work folder outside the lessons tree, for example ~/projects/agent-sdk-6.2. Use that path in later references.
7. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md: NEW, from the item 1 fix. Step 13 part 3 (lines 904-917) defines deny_and_halt with a different body from lesson.md section 3.10 (lines 197-209). The lab version adds a systemMessage, uses a different stopReason ('Writes under /etc are not allowed; the run was stopped.' instead of 'Run stopped: tried to write to /etc.'), a different permissionDecisionReason ('Writing to /etc is not allowed' instead of 'System directories are protected.'), and a hard-coded hookEventName instead of input_data['hook_event_name']. The lab also says part 3 'covers the first two' (remind_user and deny_and_halt), but remind_user is never run on its own. lesson.md lines 192 and 212 still promise that both will be run in the lab. FIX: Use one body under one name in both files: either update lesson section 3.10 to match the lab (and say that it merges in remind_user's systemMessage), or give the lab function its own name. Change the part 3 text to say that remind_user's systemMessage is tested as part of deny_and_halt, or add a one-line offline call of remind_user.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md: NEW, from the item 2 fix. Part 3 (line 741) still uses {"command": "python", "args": ["/absolute/path/to/your_server.py"]}, but lab Route A now uses /absolute/path/to/tickets/.venv/bin/python with /absolute/path/to/tickets/server.py. Lab step 6 part 1 (.mcp.json, lines 419-422) also still shows "command": "python" while telling the learner to use the command from step 5. Lab line 249 mentions 'uv may need its full path' even though the Route A command does not use uv. FIX: Make lesson Part 3 and the lab step 6 .mcp.json use the same .venv Python and tickets/server.py placeholders as Route A. Reword line 249 so it refers to the .venv Python path, or explain when uv applies.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 28 run, 18 passed, 5 reported failures before fixes; not run: 5 blocks not run, all passed py_compile: lesson.md:743 and lesson.md:793 (live query() calls), lab.md:775 (live ClaudeSDKClient session), lab.md:965 (live query() variants), exercise.md:384 (needs the learner's fleet_agent.py, not in the lesson text). cheatsheet.md deepening section 8b has no Python blocks. code-check.md did not exist and was created with the "Deepening run (2026-11-27)" section.
- Links checked: https://code.claude.com/docs/en/agent-sdk/hooks: matched. Checked against the lesson: the 'systemMessage not appearing in output' entry with v2.1.227, SessionStart/Setup and include_hook_events; the updatedInput pairing rules and the 'failed schema validation' / 'the tool refused' errors; the per-event timeout outcomes; the Python vs TypeScript event table; on_failure needing Python 0.2.177; the deny>defer>ask>allow priority; the receive_response trigger. The page also shows the block_etc_writes code, which the brief calls unseen. https://code.claude.com/docs/en/agent-sdk/permissions: matched. Checked: the six-step order; a hook allow not skipping deny or ask rules; the bypassPermissions fall-through list; 'Auto-approved tools never reach canUseTool'; the allowed_tools-vs-bypassPermissions example; the v2.1.302 default mode; the mcp__* allow-glob rule; Edit(path) vs Write(path). https://code.claude.com/docs/en/agent-sdk/skills: matched. Checked: no programmatic registration API; discovery locations and add_dirs; the skills option values and including 'Skill' in an explicit tools list; the ValueError text and 0.2.129; the allowlist message; the init skills and slash_commands arrays and user-invocable:false; the unmatched /name behaviour (v2.1.274) and the /theme message; allowManagedPermissionRulesOnly; troubleshooting; MCP prompts as commands. Also opened https://code.claude.com/docs/en/agent-sdk/mcp: matched (Connection timing cases, named servers and v2.1.284, CLAUDE_CODE_MCP_STARTUP_WAIT_MS, the 5 s start-up cap, the .mcp.json filesystem args, OAuth and needs-auth, the streamable-http alias, reconnects, the 25,000 token and 50,000 character limits).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md — Steps 13-20 (no step covers it); the promise is in lesson.md section 3.10, lines 192, 212 and 227: Lesson 3.10 says three times that the learner 'will run and verify it in the lab': the `remind_user` systemMessage callback, the `deny_and_halt` continue_/stopReason+deny callback, and the include_hook_events / v2.1.227 visibility check ('Check both in the lab'). No lab step mentions systemMessage, continue_, stopReason, deny_and_halt or include_hook_events. The added material on top-level hook outputs has no practice, and the lesson's 'not run' lines point to a lab step that does not exist. FIX: Add a lab step, for example step 13 part 3. (a) Free: put `deny_and_halt` in hooks_more.py and call it with fake input. `/etc/hosts` should give continue_ False, a stopReason and a deny inside hookSpecificOutput. `/tmp/x` should give {}. (b) Small cost: register a block_etc_writes-style hook under PreToolUse with matcher Write|Edit. Ask the agent to write a file under /etc. Print every SystemMessage subtype and its data. Record whether the systemMessage surfaced, with include_hook_events off and then on. Confirm that no file was created. Or, if you drop the lab promise, reword lesson 3.10 so it does not make it.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md — Step 5 Route A (lines 241-248); also lesson.md line 761 and line 1419, and resources.md section 8 line 509: This item is still open from round 1. Route A says its command 'is the same command you registered with Claude Code in 5.3', but the code uses `"command": "python"` with a placeholder path. The 5.3 lesson registers `uv run server.py`. lesson.md still says the brief did not have the 5.3 server's file name or transport. resources.md section 8 still says the 5.3 lesson 'did not exist yet'. Both statements are out of date, and a learner who copies the sample will probably see `failed` at init. FIX: Name server.py and the stdio transport from 5.3. Show the .venv Python of the 5.3 project as the command, with the absolute path to server.py. Tell the learner to run that command in a terminal first. Remove the 'same command' wording, or show the real equivalent. Update lesson.md lines 761 and 1419 and resources.md section 8 to point to the 5.3 lesson.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md — Section 1h, facts 91 and 92 and the source note on line 124; used in lesson.md line 116 and line 231: Fact 92 gives the definition of 'compaction' as coming 'from the work list'. A review work list is not a source, and the two URLs cited for fact 92 (subagents, plugins) are not where the compaction wording comes from. Fact 91 is also marked as relayed from the work list and 'not re-opened'. In this review I opened the hooks page: its 'Session hooks not available in Python' section does say to 'use the first message from `client.receive_response()` as your trigger'. FIX: Source the compaction definition to https://code.claude.com/docs/en/agent-sdk/skills. That page says '/compact ... reduces the size of your conversation history by summarizing older messages'. Mark fact 91 as verified on the hooks page. Remove 'supplied by the review work list and not re-opened' from line 124 and from lesson.md line 1430.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md — Fact 86 and fact 87; lesson.md section 3.10 line 216 and the 'Still open' line 1431: Fact 86 says the exact code of `block_etc_writes` 'was not copied into this brief'. Fact 87 and the lesson say the docs page 'was not seen to show' a combined sample. The hooks page section 'Add context and block a tool' shows `block_etc_writes` in full. It returns a top-level `systemMessage` together with `hookSpecificOutput`, where `permissionDecision` is 'deny' and `permissionDecisionReason` is 'Writing to /etc is not allowed'. The page also says to verify it under PreToolUse with a Write|Edit matcher. So the item is not open. Note that the page's sample has no continue_/stopReason, so 'deny_and_halt' remains the team's own assembly. FIX: Add `block_etc_writes` to resources.md as reference code G, citing the hooks page. Close the 'exact code' item in fact 86, in section 8 and in lesson.md line 1431. Keep the note that deny_and_halt's continue_/stopReason part is the team's assembly.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md — Section 3.11, hook timeout table, row 'Notification, PostModelSwitch' (line 262): `PostModelSwitch` sits in a table that a Python learner reads as their events. The hooks page event table marks PostModelSwitch 'No' for the Python SDK. The sentence below the table names only PreModelSwitch, MessageDisplay and SessionEnd as TypeScript-only. FIX: Remove PostModelSwitch from that row and add it to the TypeScript-only sentence on line 265, with its 30 s default.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md — Section 3.14 'Reconnects' (line 388) and the 'Not verified' line 1421: The mcp page I opened adds two things the lesson leaves out. First, a `failed` HTTP/SSE server can return to `connected` on its own, because Claude Code keeps retrying in the background. Second, the init server entries carry a `name` field (the troubleshooting sample reads `server['name']`). The lesson still says the entry shape 'was not recorded'. That makes the lab's defensive status reading look more uncertain than it is. FIX: In 3.14, add a sentence on background retries after `failed` for HTTP/SSE servers. On line 1421, say that the entries have `name` and `status` (mcp page, troubleshooting), and that other fields were not recorded.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/exercise.md — R6 'no built-in tools', and the line at the end of Check 4 (line 310): This item is still open from round 1. With `tools=[]` (and `tools=["Skill"]` in Part B), tool search is still on by default and defers SDK MCP tools. Check 4 says 'no built-in tool was used', but a ToolSearch call may appear. No source in resources.md says whether `tools=[]` keeps ToolSearch available. FIX: Add one sentence to Check 4: a ToolSearch call is expected and is not a failure. Ask the learner to record whether the MCP tools still loaded with `tools=[]`. Name this gap in the 'not run' line.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/debug.md — Intro line 5 ('Each one matches a common mistake from lesson.md section 8') and task step 5 (line 272): This item is still open from round 1. Step 5 tells the learner that exactly one fault needs a second protection, and points to 'the protection the lesson names'. Together with the intro's mapping to section 8, this gives away part of the diagnosis for fault 2. FIX: Reword step 5 as a general question for every fix, without saying how many faults it applies to. Move the section 8 mapping so it is only asked for in step 4, after the fixes.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md — Step 0, item 2 (line 27): This item is still open from round 1. The lab says a `work/` folder inside the topic folder is fine. Code that later topics reuse would then live inside course content. In step 6b, the learner's `.mcp.json` and a `.claude/skills/` folder (step 16) would also sit inside the lessons tree. FIX: Tell the learner to create the work folder outside the lessons tree, for example ~/projects/agent-sdk-6.2, and use that path in later references (Finish step 1, exercise and debug 'Before you start').

### Audit gaps still open

None.

### Notes

- Researcher: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md. I added key facts 31-85 (subsections 1b-1g), setup facts, reference code D-F, version and resource rows, and team advice. Nothing was run. I changed one fact, 27: new fact 59 refines the 600 s default to 30 s for UserPromptSubmit.

Audit bullets:
- Skills in an SDK agent: VERIFIED
- updatedInput, additionalContext, systemMessage, continue/stopReason: VERIFIED
- Worked examples for UserPromptSubmit, Stop, SubagentStop, PreCompact, PermissionRequest: VERIFIED (field and JSON detail; code only for SubagentStop)
- Hook vs canUseTool vs rules, ask/defer: VERIFIED
- MCP over HTTP/SSE with auth and OAuth, needs-auth: VERIFIED
- Tool search: VERIFIED
- Tool design quality: PARTLY VERIFIED (no tool-count guidance for custom tools)
- MCP resources and prompts from an SDK agent: PARTLY VERIFIED (CLI syntax found; no SDK-specific resource docs)
- Input validation and SSRF in custom tools: NOT VERIFIED (docs say nothing; advice only)
- PostToolUse input contents: VERIFIED
- Hooks with query() vs ClaudeSDKClient: VERIFIED
- Shallow sections (hook events table, how a hook blocks, .mcp.json config): VERIFIED
- Hooks reference page: last 1,722 characters were not read.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/. Every new section heading is marked "(added 2026-11, deepening)".

Closed every audit bullet:
- Skills: how they load, `skills` and `setting_sources` options, plugins, `AgentDefinition.skills`.
- Hook outputs: `updatedInput`, `additionalContext`, `continue`/`stopReason`.
- Per-event details and timeouts for `PostToolUse`, `UserPromptSubmit`, `Stop`, `SubagentStop`, `PreCompact`, `PermissionRequest`.
- `ask` and `defer`; hook vs `can_use_tool` vs permission rules (six-step order).
- Remote MCP and OAuth; tool search; tool design.
- MCP resources and prompts; SSRF.
- Resolved: `PostToolUse` input has `tool_name`; hooks work with `query()` and `ClaudeSDKClient`.
- Added new code Parts 5-8, mistakes 14-27, and explain-it-back prompts 4-6. I added the extra prompts beyond the required three.

CODE_CHECK.md has no failures for 6.2, and there is no code-check.md, so I made no fixes there.

Still unverified, and stated as such in the lesson:
- Python `input_data` keys for the Part 8 event hooks. No Python sample exists, so Part 8 is our assembly.
- Whether MCP prompt arguments can be passed from `query()`.
- MCP resources for SDK agents beyond Claude Code's list/read tools.
- SSRF guidance. It is labelled team advice because no official source was found.
- Model ID and the TypeScript package version.
- Practice Builder: The practice set for 6.2 now covers the deepened lesson. Nothing was run. Grep was disabled, so I read `DEPTH_AUDIT.md` in part, but `lesson.md` and `resources.md` already held the deepened material.

**Changes**
- `lab.md`: steps 13 to 20 added, each with expected output. Most are offline; some real runs cost a very small amount.
- `exercise.md`: Part B added, with a `check_part_b.py` script.
- `debug.md`: fourth fault added in a new `leave_extras.py`, with a free repro and expected output.
- `solution.md`: Part C (exercise Part B) and Part D (debug fault 4).
- `rubric.md`: must-haves M13 to M20, quality items Q11 to Q16, and Part B gap bullets under all four headings.
- `quiz.md`: questions 11 to 17 with answers.
- `interview.md`: senior-level questions 6 to 9.

**Code check**
- `CODE_CHECK.md` has no failure rows for 6.2, and there is no `code-check.md`, so nothing needed fixing.

**Limits**
- The offline stand-ins (permission-order model, skill discovery, tool lint, URL guard) are labelled as our own code, not SDK behaviour.
- Prompt arguments sent from an SDK `query()`, and MCP resources from an SDK agent, are still undocumented. They are handled as an optional lab step to record, not as fact.
- I did not touch the earlier `review.md` items.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/agent-sdk/hooks - matched (matcher by tool name only, regex ^mcp__, deny>defer>ask>allow, on_failure="block" needs Python 0.2.177+, hook_callback_failed tag, 600 s default timeout, PreToolUse timeout blocks, async_, max_turns warning). https://code.claude.com/docs/en/agent-sdk/custom-tools - matched (four tool parts, in-process server, dict schema requires every key, is_error, tools=[] removes built-ins, annotation defaults, permission_policy TS only v0.3.301+, tool search deferral, uncaught exception becomes an error result). https://code.claude.com/docs/en/agent-sdk/mcp - matched (naming with . and spaces becoming _, status values, failed servers do not raise, 30 s MCP_TIMEOUT, 25,000 token limit, acceptEdits does not approve MCP, .mcp.json via project source). I also checked https://pypi.org/project/claude-agent-sdk/ - matched (0.2.189, released 2026-11-25, Python 3.10+).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md — Step 5 Route A; also lesson.md section 5 Part 3: The stdio example uses command "python" with a placeholder path. The 5.3 lesson (now present) registers its server as `claude mcp add --transport stdio tickets -- uv run server.py`, with server.py and ticket_api.py. The lab says this is 'the same command you registered with Claude Code in 5.3', but the example command does not match it. A learner whose 5.3 project depends on a uv environment will probably see 'failed' at init. Lesson Part 3 still says the 5.3 file name and transport were unknown, which is now out of date. FIX: Name server.py and the stdio transport from 5.3. Show a command that works from outside the project, for example the Python inside the 5.3 project's .venv, and tell the learner to check it by running it in a terminal first. Do not add uv flags that no source in resources.md confirms. Update the 'brief did not have your server's file name' text in lesson.md.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md — Section 5 Part 4, and the 'How to prove the block worked' bullet: Part 4 does not put Write in allowed_tools and sets no permission mode. A headless Write may be refused by the normal permission flow even without the hook, so 'no .env file exists' can be true with or without the hook. The control run that separates these cases appears only in lab step 8. FIX: Add a line to Part 4 saying a control write (for example notes.txt) must be run first, or add Write to allowed_tools in the sample as the lab does.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md — Section 4 step 9, and the Python note in section 7: The handler result block types are listed as text, image, audio, resource and resource_link. The custom-tools page says the Python SDK drops audio blocks (with a warning) and drops binary resource blobs. The lesson is Python-only, so a Python learner could read this as 'audio works'. FIX: Add 'in Python, audio blocks and binary resource blobs are dropped' with the custom-tools source. Also add this as a fact in resources.md.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/exercise.md — R6 'no built-in tools' with tools=[]; solution.md A.1; debug.md build_options: The exercise, solution and debug code all use tools=[] while tool search is on by default and defers SDK MCP tools (loaded through a ToolSearch call). No source in resources.md or on the pages opened says tools=[] leaves ToolSearch available. Check 4 also says 'no built-in tool was used', but a ToolSearch call may appear. The lesson never runs tools=[] in the lab, and the 'not run' header does not name this gap. FIX: Add a sentence to the 'not run' line and to check 4 saying that a ToolSearch call is expected and is not a failure, and that the learner should record whether tools=[] still lets the MCP tools load. Or run the check once and record the result.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/debug.md — Task step 5, and the intro line 'Each one matches a common mistake': Step 5 says 'For one of the three faults, fixing the function is not enough on its own ... add the protection the lesson names'. That tells the learner which fault has a second part and that the answer is on_failure="block". The intro also tells them the faults map to lesson section 8. Together they take away some of the diagnosis. FIX: Reword step 5 to the general question 'for each fix, say what happens to the user if the code gets a new bug', without naming the number of faults it applies to. Keep the section 8 mapping for after the fix, in step 4.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lab.md — Step 0, item 2: The lab tells the learner to create work/ inside the topic folder and keep their code there. Later topics (6.6, 9.5 and others) are told to reuse this code, and it ends up inside course content that other agents or reviewers read. FIX: Tell the learner to make the work folder outside the lessons tree, for example in a separate projects folder, and use that path in later references.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md — Section 8 'Could not verify', and fact 22/PostToolUse: Several 'could not verify' items are now settled or stale. The hooks page shows PostToolUseHookInput with a tool_name field, so the lesson's 'not confirmed' wording is over-cautious. The 5.3 server's name and launch command are now available. The notes also say the brief was built before 6.1 and 5.3 existed, but those lessons now exist and agree with the names used. FIX: Update section 8 and the matching 'Not verified' list in lesson.md. Cite the hooks page for PostToolUse tool_name, and reference the 5.3 lesson for the server name. Keep `.get` in the hook as defensive code.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/resources.md with all 8 sections and 30 key facts. It also has 3 code samples, 6 resources and the section 7 advice.

Could not verify:
- The npm version of @anthropic-ai/claude-agent-sdk (npm returned 403).
- Python reference page: only the first 100k of 165k characters were read, so the HookMatcher definition is taken from the hooks page.
- A current model ID (the pages opened name none).
- The 5.3 server's launch command (that lesson did not exist yet).
- No code was run.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/lesson.md

Missing from brief:
- 5.3 server file name/transport: Part 3 stdio command is a placeholder.
- No complete logging-hook sample: Part 4 `log_call` is assembled from documented pieces.
- No 6.1/4.4/5.3 lesson.md existed, so names are not aligned with them.

Unsure:
- Whether `PostToolUse` input has `tool_name` (used `.get`).
- Whether hooks work the same with `query()` as with `ClaudeSDKClient`.
- Shape of init `mcp_servers` entries.
- Samples slightly exceed 40 lines: Part 4 is about 43.
- R1/R2 quotes copied from the 2.2 lesson, not JD.md.
- Practice Builder: I wrote no files. All seven practice files already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.2-sdk-tools-mcp-hooks/, so I read them and left them as they were: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md.

I read them against the topic row, lesson.md and resources.md. They appear complete and consistent with the rules. I did not check every code sample line by line. Nothing was run.

- **Required lines:** the "Not run by the content team" line is at the top of lab.md and solution.md, and solution.md's first line is "Try the exercise and debug task before reading this."
- **Debug task:** debug.md has three faults and states symptoms only.
- **Cost:** cost is stated in lab.md and exercise.md.

Gaps from the inputs, as the files record them:
- The 5.3 server's launch command was not available, so lab.md has a path placeholder and an in-process fallback.
- Current prices were not given.
