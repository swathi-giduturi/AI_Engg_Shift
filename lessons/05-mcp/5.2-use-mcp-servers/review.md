# Review — 5.2 Using existing MCP servers: connecting, configuring, inspecting what a server offers

## Current status (blocker fix round 3, 2026-11-27)

- Status: PASS
- Items closed in this round: 9
- Open items: 0 (Blockers: 0)
- New problems from the fixes: One new inconsistency (Minor). In round 3 the team added a note to resources.md section 8 (line ~304, dated 2026-12-01). It says debug-your-config states case-sensitivity only for the built-in-name row (lowercase "bash"), so applying it to `mcp__` names "is an inference". Fact 77 says the same. I re-opened debug-your-config and it agrees: the only case-sensitivity row is the built-in one. But lesson.md 3.13 (line 236, "Matching is case-sensitive") and resources.md fact 65 still state this as a flat, sourced fact for MCP matchers. lab.md Step 17 also builds its `mcp__Memory__.*` test case on it. Fix: in lesson.md 3.13 and fact 65, say that the docs state case-sensitivity only for built-in tool names and that applying it to `mcp__` names is the content team's inference. In lab Step 17, tell the learner to record what actually happens with `mcp__Memory__.*`.

All 9 listed items are closed. Each fix is in the files. I re-opened the pages and the fixes match them:
- MCP page, past character 100,000: "Tools with names longer than 128 characters" ("If /mcp lists a tool that Claude can't call...") and "Tools with invalid input schemas" ("tells Claude which tools it excluded and why").
- MCP page, Rejected status: "Claude Code shows it only in claude mcp get <name>".
- debug-your-config: the file-stability delay with no restart needed and the v2.1.257 note; the two "never load" / "never appear" symptom rows; and "There is no standalone hooks file... Only plugins load a separate hooks/hooks.json".
- The Inspector npx example (item 3) and the hooks `if` field (item 9) are cited in resources.md facts 28 and 78. Their wording is hedged in lesson.md and lab.md. I did not re-open those two pages this round.

### Open items

None.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 9 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 5 run, 5 passed, 0 reported failures before fixes; not run: Five Python blocks under deepening headings were run offline with the venv Python 3.12.13, 60 second limit, stdlib only: 7 invocations and 8 checks, 7 PASS, 1 NOT RUN, 0 FAIL. The NOT RUN check is audit_mcp.py on the learner's own Part A .mcp.json, which does not exist in the run folder. Not run at all: the live Step 17 Part B hook test in Claude Code and all claude mcp bash blocks (not Python, need a live session). The supporting sample.mcp.json, hooks.json and policy.json were taken from the reference JSON blocks in the same sections. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/code-check.md under "## Deepening run (2026-11-27)". Run folders are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.2/.
- Links checked: https://code.claude.com/docs/en/mcp: partly matched. Confirmed: the tool-search table, model list, alwaysLoad with its 5-second cap and the v2.1.287 gate, prompts as /server:prompt (MCP) with whitespace-split arguments, the reserved anthropic-skills name, claude mcp serve and spawn claude ENOENT, 4,096 and 16,384 description limits, MAX_MCP_OUTPUT_TOKENS and the 50,000-character limit, claude mcp remove not revoking tokens, and the Blocked-by-policy status with the hidden-when-allowlisted rule. Two mismatches: the page says a tool over 128 characters IS listed in /mcp but cannot be called, and that the Rejected status appears only in claude mcp get (items 1 and 2). https://code.claude.com/docs/en/hooks: matched. Confirmed: the exact-string versus unanchored-regex matcher rules, `mcp__memory` alone matching no tool, the `mcp__memory__.*` and `mcp__.*__write.*` examples, the plugin scoped form `mcp__plugin_my-plugin_db__.*`, the sample hook JSON, and exit 2 blocking PreToolUse. The full permissionDecision list was not visible, and the lesson already marks it unverified. Case-sensitivity is not stated on the hooks page but is confirmed on https://code.claude.com/docs/en/debug-your-config (also opened: 'Matching is case-sensitive'), which resolves the round-2 item. https://modelcontextprotocol.io/registry/about: matched. Confirmed: in preview ('Breaking changes or data resets may occur'), server.json contents, namespace authentication by GitHub, DNS or HTTP challenge, security scanning delegated to package registries and aggregators, no private servers, and not intended to be consumed directly by host applications.

### Open items

1. [Blocker] lesson.md (also cheatsheet.md, resources.md) — lesson.md section 8 mistake 13 'How to spot it' (line ~725) and section 7 Limits bullet 'Some tools silently go missing' (line ~621); cheatsheet.md lines 117 and 179; resources.md fact 26: The lesson tells the learner to spot this fault when 'the Inspector lists the tool, and /mcp does not'. No source supports this, and the MCP page says the opposite for the 128-character case. Under 'Tools with names longer than 128 characters' it says: 'If /mcp lists a tool that Claude can't call, check whether the tool's full name is longer than 128 characters... Claude Code leaves an MCP tool out of the tools it sends to Claude.' For invalid input schemas, the page says Claude Code 'tells Claude which tools it excluded and why, so you can ask Claude why a tool is missing', so 'silently' is also wrong. A learner following mistake 13 would rule out the right cause whenever the tool does appear in /mcp. This is a diagnosis claim with no source, and it contradicts the page. FIX: Change the symptom to: the tool appears in the Inspector (and, for a name over 128 characters, also in /mcp), but Claude cannot call it or says it has no such tool. Add the page's tip: select the tool in /mcp to see its full name, and ask Claude which tools were excluded and why. In section 7, remove 'silently' or say that Claude is told about invalid-schema exclusions. Add both statements to resources.md fact 26, citing the sections 'Tools with names longer than 128 characters' and 'Tools with invalid input schemas'. Change the cheatsheet lines the same way.
2. [Should fix] resources.md (also lesson.md, cheatsheet.md) — resources.md fact 21; lesson.md section 4 'The status table' intro sentence (line ~314) and the Rejected row (line ~322); cheatsheet.md line 84: Fact 21 lists '✘ Rejected (see disabledMcpjsonServers in settings)' as a claude mcp list status, and the lesson says 'claude mcp list prints one of these statuses for each server'. The MCP page says of this status: 'Claude Code shows it only in claude mcp get <name>.' The resources file attributes something to the page that the page does not say. FIX: In fact 21, add the page's quote that Rejected appears only in `claude mcp get <name>`. In the lesson, change the table intro to say 'claude mcp list (or, for Rejected, claude mcp get <name>) shows...', and mark the Rejected row 'shown only by claude mcp get'. Make the same change in the cheatsheet row.
3. [Minor] lesson.md, lab.md, resources.md — lesson.md section 5 Part 3 note (line ~433) and section 10 'Not verified' bullet (line ~830); lab.md Step 2 'You should see' (line 79); resources.md fact 28: Carried over from rounds 1 and 2 and still open. These say that running the Inspector with an npx server command 'was not seen in the docs'. The Inspector page's 'Inspecting published servers' example (`npx -y @modelcontextprotocol/inspector npx @modelcontextprotocol/server-filesystem ~/Desktop`) shows an npx server command. FIX: Cite that example as the basis for the npx form. Add it to resources.md fact 28. Remove the 'not seen in the docs' wording in all three places and keep the fallback advice.
4. [Minor] lab.md — Step 6 sub-step 2 (line 167): Still open: 'Whether a running session picks up the change by itself is not stated in the brief.' The debug-your-config page says that when you edit settings.json, 'the change takes effect in the running session after a brief file-stability delay... You don't need to restart' (for a .claude/ folder created after the session started, this needs v2.1.257 or later). FIX: Replace the remark with the documented behaviour and cite debug-your-config. Keep 'start claude again' as the simple route if you like.
5. [Minor] lab.md — Step 7 'You should see' (line 210): Still open: 'TOOL_A runs, with no prompt... and nothing reports an error' is stated as fact. No source says no warning appears. FIX: Hedge it, for example: 'The content team did not see whether any warning appears; record what you see in notes.txt.'
6. [Minor] debug.md — 'Before you start' paragraph (line 13): Still open: the task depends on TOOL_A and TOOL_B from the lab's notes.txt, and a learner without the lab has no way to get them. FIX: Add: 'If you have no notes.txt, run `npx @modelcontextprotocol/inspector --cli npx -y @modelcontextprotocol/server-everything --method tools/list` and pick two tool names now.'
7. [Minor] lesson.md, lab.md — lesson.md section 8 mistake 22 'How to spot it' (line ~770); lab.md Step 20 'You should see' sub-step 4 (line ~870): Both say the docs 'do not name the symptom'. The debug-your-config 'Check common causes' table does name it: 'MCP servers in .mcp.json never load' (file under .claude/ or a top-level servers key), and 'MCP servers added under mcpServers in settings.json never appear'. FIX: Quote those two symptom rows, cite debug-your-config, and drop 'likely sign, not a quoted one'.
8. [Minor] lesson.md, exercise.md — lesson.md 3.13 opening paragraph; exercise.md B2: Still open from round 2. Section 3.13 never says where hooks are configured. Exercise B2 has the learner write a standalone hooks.json. debug-your-config states: 'There is no standalone hooks file for project or user config. Define hooks under the "hooks" key in settings.json' (only plugins load hooks/hooks.json). Without this, a learner may try to use hooks.json live. FIX: In 3.13, add one sentence citing debug-your-config: hooks go under a top-level `hooks` key in settings.json, keyed by event name. In exercise B2, note that hooks.json is an offline test file and that live hooks must go in settings.json.
9. [Minor] lesson.md — 3.8 'Limiting by argument' and 3.13: The hooks page offers a documented, narrower argument filter that the lesson does not mention. A handler's `if` field 'uses permission rule syntax to match against the tool name and arguments together', and the MCP section says to 'Use the same scoped tool name in a handler's if field'. This bears on the per-argument audit bullet, which is currently covered only by 'not verified' plus a generic hook. FIX: Add the `if` field to 3.13 as a documented option, with the hooks page as the source. State plainly whether the docs show an MCP parameter example. If they show none, mark the MCP argument syntax inside `if` as unverified rather than inventing one.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/resources.md. It now has 74 key facts (44 added in subsections 1b-1i), plus added setup facts, reference code samples D-G, versions, 6 resource rows, maturity notes and team advice. The existing facts are kept. The older "could not verify" items were updated: a bare `mcp__<server>` permission rule is now confirmed.

Audit bullets:
- @-mention resources and MCP prompts as slash commands: VERIFIED
- Tool search / deferred loading and context cost: VERIFIED
- Managed MCP policy: VERIFIED
- OAuth login flow, user side: VERIFIED
- Other hosts' config shapes and `claude mcp serve`: VERIFIED
- Vetting third-party servers (Registry, publisher verification, version pinning): PARTLY VERIFIED. The Registry and publisher verification are confirmed. Version pinning has no official source, so it is in the team-advice section only.
- PreToolUse matchers on `mcp__` tools: PARTLY VERIFIED. Matcher rules are confirmed. The hooks page was read only to about 100,000 of 301,722 characters, so the full `permissionDecision` value list is unconfirmed.
- "Trust" section shallow: PARTLY VERIFIED. The security warnings are sourced, but the Security page has no tool-poisoning or rug-pull guidance.
- Per-argument restriction via `--disallowedTools` shown: PARTLY VERIFIED. The built-in `Tool(param:value)` form is confirmed. The docs give no worked example for an MCP tool, so the exact syntax is NOT VERIFIED.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/lesson.md and cheatsheet.md. All seven missing subtopics and both shallow items from the audit are now covered with sources. Added sections: 3.8-3.14, Parts 4-6 in section 5, vetting and managed policy in section 6, added limits in section 7, mistakes 16-25, explain-it-back 4-6. Replaced the "not covered/not verified" statements for the bare `mcp__server` rule, log location and managed policy. Still unverified and stated as such in the lesson: an MCP per-argument rule example, full hook output schema, tool-poisoning guidance, `--mcp-debug`. Unsure: stdio behaviour under a URL-only allowlist. No code-check failures for 5.2, so nothing to fix there. Nothing was run.
- Practice Builder: I extended the 5.2 practice set for the new material, but I could not run any of it. Python, `claude` commands and hooks are all untested.

- **`lab.md`:** steps 16–22 added. They cover `@` resources, `/` prompts and `/context`; hook matchers; a managed-policy model; `--disallowedTools`; `add-json`; and the OAuth flags. Two new offline scripts, `matcher_demo.py` and `policy_check.py`, come with hand-traced expected output.
- **`exercise.md`:** Part B added. The learner writes `audit_mcp.py`, `hooks.json`, `check_hooks.py`, `policy.json` and `try_policy.py` from blank, with exact expected output.
- **`debug.md`:** fault 4 added, a hook matcher `mcp__everything` with no `.*`.
- **`solution.md` and `rubric.md`:** fault-4 answer, a Part C reference answer, and a Part B rubric section.
- **`quiz.md`:** questions 11–15.
- **`interview.md`:** questions 6–9, at senior level.

`code-check.md` and the `CODE_CHECK.md` row for 5.2 showed no failures, so I changed nothing for them.

Not verified: the syntax of a per-argument rule on an MCP tool, and what the docs say about stdio servers when the allowlist holds only URL entries. I stated both as unverified rather than inventing them.


## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 5 run, 5 passed, 0 reported failures before fixes; not run: Five Python blocks under deepening headings were run offline with the venv Python 3.12.13, 60 second limit, stdlib only: 7 invocations and 8 checks, 7 PASS, 1 NOT RUN, 0 FAIL. The NOT RUN check is audit_mcp.py on the learner's own Part A .mcp.json, which does not exist in the run folder. Not run at all: the live Step 17 Part B hook test in Claude Code and all claude mcp bash blocks (not Python, need a live session). The supporting sample.mcp.json, hooks.json and policy.json were taken from the reference JSON blocks in the same sections. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/code-check.md under "## Deepening run (2026-11-27)". Run folders are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.2/.
- Links checked: https://code.claude.com/docs/en/permissions matched. Confirmed on the page: a bare `mcp__puppeteer` rule covers the whole server; `.` and spaces become `_`; the `reports__v2` deny/ask edge case; an allow rule with a specifier matches no call; settings files skip `mcp__` rules with parentheses; the `--disallowedTools` route for MCP parameters, with no worked MCP example; a hook that exits with code 2 stops the call before permission rules are evaluated; PreToolUse hook decisions do not bypass deny or ask rules. https://code.claude.com/docs/en/managed-mcp matched. Confirmed: the three mechanisms, the file paths, the 'How a server is evaluated' table, the URL-only allowlist row 'Stdio server with any command | Blocked: no name or command entries to match', the port rules, allowManagedMcpServersOnly, the user-facing messages, OTEL_LOG_TOOL_DETAILS, and 'Nothing overrides a denylist match'. https://code.claude.com/docs/en/hooks partly matched. The first 100,000 of about 300,000 characters were read. Confirmed: the matcher rules (exact string vs unanchored JavaScript regex), the `mcp__memory__.*` and `mcp__.*__write.*` examples, the plugin form `mcp__plugin_my-plugin_db__.*`, the warning that `mcp__memory` alone matches nothing, the sample hook JSON (identical), and the mcp_tool handler with onFailure. Not seen in the part read: case-sensitivity and the full permissionDecision list. The lesson already marks the permissionDecision list as unverified.

### Open items

1. [Minor] lesson.md, lab.md — lesson.md section 5 Part 3 (the note under the Inspector command) and section 10 'Not verified' bullet 3; lab.md Step 2 'You should see': This was raised in round 1 and is still open. Both files say that running the Inspector with an `npx` server command (instead of `node path/to/server/index.js`) 'was not seen in the docs'. That understates the source. The Inspector page has an npx example under 'Inspecting published servers' (`npx -y @modelcontextprotocol/inspector npx @modelcontextprotocol/server-filesystem ~/Desktop`), which the round-1 reviewer saw. FIX: Cite that Inspector example as the basis for the npx form in lesson Part 3, lesson section 10 and lab Step 2. Remove the 'not seen in the docs' wording. Keep the fallback advice. Add the example to resources.md fact 28.
2. [Minor] lab.md — Step 6, sub-step 2: Still open from round 1. The step says 'Whether a running session picks up the change by itself is not stated in the brief.' The permissions page says that a bare-name deny rule added during a session removes the tool from the next tool call onwards. FIX: Either use the documented statement (and cite the permissions page), or keep 'restart' as the simple route and delete the 'not stated' remark.
3. [Minor] lab.md — Step 7, 'You should see': Still open from round 1. 'TOOL_A runs, with no prompt ... and nothing reports an error' is stated as fact. The lab hedges every other output it has not seen, and no source supports the 'no error' claim. FIX: Hedge it, for example: 'the content team did not see whether any warning appears; record what you see in notes.txt'.
4. [Minor] debug.md — 'Before you start' paragraph: Still open from round 1. The task needs TOOL_A and TOOL_B from the lab's notes.txt. A learner who comes to the debug task without having done the lab has no way to get them. FIX: Add a fallback line: 'If you have no notes.txt, run `npx @modelcontextprotocol/inspector --cli npx -y @modelcontextprotocol/server-everything --method tools/list` and pick two tool names now.'
5. [Minor] lesson.md — Section 10 Sources, first bullet '(the brief read this page in parts)': The old and new parts disagree. resources.md section 8 now says the MCP page was later read through to its end (facts 31 to 57, Superseded/Resolved notes). Section 10 of the lesson still says the page was read only in parts. FIX: Change the parenthetical to say the page was first read in parts and later read through, as resources.md section 8 records.
6. [Minor] lesson.md — Section 2 Prerequisites (hook paragraph) and 3.13: The new 3.13, lab Step 17, exercise B2 and debug fault 4 all depend on hooks (topic 4.4). 4.4 is not a listed prerequisite (the prerequisites are 5.1 and 3.4). 3.13 defines 'hook' in one sentence. It does not explain where hooks are configured (the `hooks` key in settings.json) or how exit codes work before the lab uses them. FIX: In 3.13, add two sentences before the matcher rules: hooks live under a top-level `hooks` key in settings.json, keyed by event name. A command hook's exit code 0 means 'continue' and exit code 2 means 'block'. Cite the hooks page.
7. [Minor] resources.md — Section 1h fact 65 and lesson.md 3.13 'Matching is case-sensitive': I opened the hooks page (first 100,000 characters), and it shows the exact-string and regex rules but not the case-sensitivity statement. The claim is also cited to debug-your-config, which I did not open, so I could not confirm it. lab.md Step 17 builds a test case on it (`mcp__Memory__.*`). FIX: Point the citation at the exact section of debug-your-config or hooks that states case-sensitivity. If no section does, mark the claim as unconfirmed in resources.md section 8 and in the explanation of the lab Step 17 case.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/resources.md. It now has 74 key facts (44 added in subsections 1b-1i), plus added setup facts, reference code samples D-G, versions, 6 resource rows, maturity notes and team advice. The existing facts are kept. The older "could not verify" items were updated: a bare `mcp__<server>` permission rule is now confirmed.

Audit bullets:
- @-mention resources and MCP prompts as slash commands: VERIFIED
- Tool search / deferred loading and context cost: VERIFIED
- Managed MCP policy: VERIFIED
- OAuth login flow, user side: VERIFIED
- Other hosts' config shapes and `claude mcp serve`: VERIFIED
- Vetting third-party servers (Registry, publisher verification, version pinning): PARTLY VERIFIED. The Registry and publisher verification are confirmed. Version pinning has no official source, so it is in the team-advice section only.
- PreToolUse matchers on `mcp__` tools: PARTLY VERIFIED. Matcher rules are confirmed. The hooks page was read only to about 100,000 of 301,722 characters, so the full `permissionDecision` value list is unconfirmed.
- "Trust" section shallow: PARTLY VERIFIED. The security warnings are sourced, but the Security page has no tool-poisoning or rug-pull guidance.
- Per-argument restriction via `--disallowedTools` shown: PARTLY VERIFIED. The built-in `Tool(param:value)` form is confirmed. The docs give no worked example for an MCP tool, so the exact syntax is NOT VERIFIED.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/lesson.md and cheatsheet.md. All seven missing subtopics and both shallow items from the audit are now covered with sources. Added sections: 3.8-3.14, Parts 4-6 in section 5, vetting and managed policy in section 6, added limits in section 7, mistakes 16-25, explain-it-back 4-6. Replaced the "not covered/not verified" statements for the bare `mcp__server` rule, log location and managed policy. Still unverified and stated as such in the lesson: an MCP per-argument rule example, full hook output schema, tool-poisoning guidance, `--mcp-debug`. Unsure: stdio behaviour under a URL-only allowlist. No code-check failures for 5.2, so nothing to fix there. Nothing was run.
- Practice Builder: I extended the 5.2 practice set for the new material, but I could not run any of it. Python, `claude` commands and hooks are all untested.

- **`lab.md`:** steps 16–22 added. They cover `@` resources, `/` prompts and `/context`; hook matchers; a managed-policy model; `--disallowedTools`; `add-json`; and the OAuth flags. Two new offline scripts, `matcher_demo.py` and `policy_check.py`, come with hand-traced expected output.
- **`exercise.md`:** Part B added. The learner writes `audit_mcp.py`, `hooks.json`, `check_hooks.py`, `policy.json` and `try_policy.py` from blank, with exact expected output.
- **`debug.md`:** fault 4 added, a hook matcher `mcp__everything` with no `.*`.
- **`solution.md` and `rubric.md`:** fault-4 answer, a Part C reference answer, and a Part B rubric section.
- **`quiz.md`:** questions 11–15.
- **`interview.md`:** questions 6–9, at senior level.

`code-check.md` and the `CODE_CHECK.md` row for 5.2 showed no failures, so I changed nothing for them.

Not verified: the syntax of a per-argument rule on an MCP tool, and what the docs say about stdio servers when the allowlist holds only URL entries. I stated both as unverified rather than inventing them.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/mcp matched, within the first 100,000 characters (the rest was cut off). https://code.claude.com/docs/en/permissions matched. https://modelcontextprotocol.io/docs/tools/inspector matched.

## Open items

1. [Minor] resources.md — Section 8 'Could not verify' bullet 2; lesson.md section 10 last-but-few bullet; section 5 Part 3 'not seen in docs': Resources say a bare `mcp__<server>` rule is unconfirmed. The permissions page states it: `mcp__puppeteer` matches any tool of the `puppeteer` server. Also the Inspector page does show an npx server command (`npx -y @modelcontextprotocol/inspector npx @modelcontextprotocol/server-filesystem ~/Desktop`), so the 'swap not seen in the docs' statements are too pessimistic. Both understate what the sources say, not overstate. FIX: Update resources.md section 8 and lesson/lab caveats: add the bare-server-name form as documented, and cite the Inspector 'Inspecting published servers' example as the basis for the npx form. Keep the lab fallback.
2. [Minor] lab.md — Step 6, sub-step 2: Says it is not stated whether a running session picks up rule changes. The permissions page says a bare-name deny added mid-session removes the tool from the next tool call on. FIX: Replace with the documented statement, or keep restarting as the simple route and drop the 'not stated' remark.
3. [Minor] lab.md — Step 7 'You should see' ('nothing reports an error'): The claim that a single-underscore rule reports no error, and that TOOL_A runs with no prompt, is not in resources.md. It is stated flatly rather than hedged like the other unseen outputs. FIX: Hedge it ('the content team did not see whether any warning appears') and tell the learner to record what they see.
4. [Minor] lesson.md — Section 2 Prerequisites and references to 3.5, 1.6, 2.2, 3.1: The listed prerequisites are 5.1 and 3.4, but the lesson leans on 3.1 (setup), 3.5 (`claude -p`), 1.6 (env vars) and 2.2 (tool_use loop) without listing them. 3.1 is stated; the others are only name-dropped. A learner who skipped them could still follow, but the 'nothing beyond prerequisites' rule is stretched. FIX: Add one sentence defining `claude -p` (a run with no person at the keyboard) and an environment variable at first use, instead of pointing to other topics.
5. [Minor] lesson.md / resources.md — Sections 4 and 7, claims for the 128-character limit, 10,000/25,000-token and 50,000-character output limits, MCP_TOOL_TIMEOUT, per-server timeout: I could not confirm these on the MCP page from the part I fetched (the fetch was truncated). The page mentions the 128-character limit only in a cloud-session list that links to another page. Everything else I opened (stdio syntax, `--`, scopes and precedence, status strings, `${VAR}` expansion, `/mcp reconnect all` v2.1.284, url-without-type error, permission order, glob rules, parentheses rule, deny removing tools from context) matched. FIX: Re-check those figures against the rest of the MCP page (after offset 100000) and the errors page, and fix any that differ.
6. [Minor] debug.md — Before you start; 'The files': The task needs TOOL_A and TOOL_B from the learner's lab `notes.txt`. A learner who comes to the debug task without the lab has no fallback. The intro also says each fault 'matches a common mistake from lesson.md section 8', which narrows the search a little. FIX: Add a fallback: 'if you have no notes.txt, use the Inspector to pick two tool names now'. Optionally drop the section 8 hint from the intro.
7. [Minor] lab.md — Step 11 'You should see': Outcomes for the missing `--` and the swallowed name are guesses, flagged as unseen. The lab has the learner create entries with `npx -y` on commands whose parsing is not known. FIX: Tell the learner to run `claude mcp list` and `claude mcp get` and record the real outcome in `notes.txt`, rather than expecting a result.
8. [Minor] lesson.md — Section 3.5: The permissions page says characters such as `.` or spaces in a server name become `_` in rule names. The lesson says only 'copy the name from /mcp', and does not state this. FIX: Add one line to 3.5 and mistake 8: server names with `.` or spaces appear with `_` in tool names. Cite the permissions page.
9. [Minor] review.md — whole file: This tenth file is not part of the required nine. It reports 'Links checked by reviewer: none' and 'Status: NOT REVIEWED', which is stale after this review. FIX: Update it with this round's result, or leave it for the orchestrator.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/resources.md with all 8 sections and 30 key facts, 3 code samples and 5 resource rows. No note in TOPICS.md names 5.2.

Could not verify:
- Whether a bare `mcp__<server>` permission rule is documented. Only the glob forms are confirmed.
- `--mcp-debug`. Only `--debug-file` appears.
- The MCP page's sections on tool search, OAuth detail, MCP resources and prompts, and managed allowlists. The page was read in parts.
- The MCP debugging guide, which I never opened. Its resource row says so.
- The MCP Inspector package version.
- Sample `claude mcp list` and `/mcp` output screens.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/lesson.md

Missing from brief (listed in the lesson, not filled from memory): Everything server tool names (deny rule uses a placeholder); server log location; `claude mcp list` output and `/mcp` screens; OAuth credential setup; managed policies; how the listed-but-unexplained resources/prompts appear in Claude Code.

Unsure: Inspector `--cli` with an `npx` server command is my adaptation of the docs' `node` example. Step order in the flow diagram is inferred from separate facts. 5.1 and 3.4 lessons did not exist; I relied on their TOPICS.md rows. No notes in TOPICS.md name 5.2.
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.2-use-mcp-servers/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- Nothing was run, including the exercise's `check_config.py`.
- Everything and Memory server tool names are not in resources.md, so the learner fills in placeholders (TOOL_A, `<read tool 1>`).
- No full stdio `.mcp.json` sample exists in resources.md; the shape is assembled from field names and flagged.
- Exact `claude mcp list` output, `/mcp` screens and add-command error behaviour are described as unseen.
- The exercise is configuration (JSON), not Python.
