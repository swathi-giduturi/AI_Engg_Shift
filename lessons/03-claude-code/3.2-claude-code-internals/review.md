# Review — 3.2 How Claude Code works inside: the loop, built-in tools, the context window, sessions

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 6 run, 5 passed, 1 reported failures before fixes; not run: No blocks were skipped. Six Python blocks under deepening headings were found and run offline in the scratchpad venv (coderun/deepen/3.2). The bash blocks were not run, because they are Claude Code session commands. No blocks were named as failures in code-check.md, whose Failures section says None. Results were appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: 1) https://code.claude.com/docs/en/prompt-caching: MATCHED. Three-layer table, invalidating and keeping actions, per-model and per-effort cache (exception for Fable 5.1+, Opus/Sonnet/Haiku 5.5), TTL bucket table and the drop to five minutes on usage credits, promptCacheTtl and subagentPromptCacheTtl (v2.1.242) with the six-step precedence, the ephemeral_1h/5m fields, `/usage` Prompt cache (main) (v2.1.251, likely cause v2.1.260), subagent versus fork cache, the gateway that strips cache_control, and the DISABLE_PROMPT_CACHING variants all match. Small omissions noted in items 2 and 3. 2) https://code.claude.com/docs/en/sessions: MATCHED. Transcript path and the 200-character truncation with a hash, the 'Each line is a JSON object: a message, a tool use or result, a record of a request... internal... changes between versions' sentence, the /export and script alternatives, the 'Conversation compacted' resume behaviour, interrupted tools not rerun, background Bash and monitor tasks not restored, the 30-day cleanupPeriodDays, the 'No conversation found with session ID' message, CLAUDE_CODE_PROJECT_DIR_NAME (v2.1.234, needs CLAUDE_CONFIG_DIR), and the two-terminal warning all match. The page also confirms the lab step 13 mode-restore claim, which resources.md does not record (item 1). 3) https://code.claude.com/docs/en/hooks (read across offsets 0, 100000 and 200000): MATCHED. PreCompact matchers manual and auto (auto includes idle compaction), trigger and custom_instructions (null for auto), exit 2 blocks with stderr shown on manual, proactive auto skipped versus recovery failing the request, exit-0 stdout as summary instructions, 'Keep that stdout under 10,000 characters per hook. Claude Code cuts longer output at the cap and appends a marker', the exception from the 2,000-character file preview, systemMessage and continue discarded, PostCompact trigger and compact_summary with no decision control, PreToolUse allow/deny/ask/defer (defer needs -p), updatedInput replacing the whole input with rules evaluated against it, and precedence deny > defer > ask > allow all match.

### Open items

1. [Minor] lab.md — Step 13, the line under the 'You should see' table: 'On `--continue` or `--resume` it is usually restored; a plain `claude` starts in the default starting mode (sessions page)': resources.md has no key fact about how the permission mode is restored on resume. I opened the sessions page and the claim is correct: the section 'What a resumed session restores' and the 'Permission mode on resume' table say the mode is restored on a terminal `--continue`, `--resume <id>`, or `--resume <name>` when the name matches one session, with exceptions for bypassPermissions, auto and picker or `/resume` resumes. The sessions URL is in the brief, but this fact was never recorded there. FIX: Add a key fact to resources.md section 1 (next to fact 25) that quotes the sessions page's 'Permission mode on resume' rules: restored on terminal `--continue` and `--resume <id|unique name>` without `-p`; bypassPermissions is not restored; a picker or `/resume` resume uses the current or new-session mode; `-p` resumes start in the mode a new `-p` run would use. Optionally add 'except bypassPermissions' to the lab line.
2. [Minor] lesson.md — Section 3.12, 'Default:' bullet: The bullet says tool search is on by default for Opus 4, Sonnet 4, Haiku 4.5 and later. It leaves out the provider exceptions on the prompt-caching page: tool search is off or unavailable on Google Cloud Agent Platform models earlier than Opus 4.5, Sonnet 4.5 and Haiku 4.5, and on Microsoft Foundry deployments hosted on Azure that reject it. A learner on those providers would expect `(deferred)` labels that never appear. FIX: Add one sentence quoting the prompt-caching page's 'Connecting or removing an MCP server' exceptions. Add the same fact to resources.md 1b.2.
3. [Minor] lesson.md — Section 3.11, 'Compaction and the cache' paragraph: The paragraph says the turn after compaction rebuilds only the conversation cache. The prompt-caching page also says the project-context layer is reloaded from disk and its cache is rebuilt after `/compact` or auto-compaction, even if the files are unchanged. It also says the system-prompt layer is rebuilt once if the prompt is out of date, for example after a resume. FIX: Add: 'Project context (CLAUDE.md, auto memory) is reloaded from disk and its cache rebuilt after compaction; the system prompt layer is read from cache unless it is out of date, e.g. after a resume across an upgrade.' Cite prompt-caching and add it to resources.md 1b.1 fact 8.
4. [Minor] lesson.md — Section 4 'Harness order', fact 4, and section 3.18 PreToolUse 'allow': The lesson says `"allow"` skips the prompt 'except for actions no mode auto-approves'. The hooks page (PreToolUse decision control) also excludes reads from network paths and tools an Agent SDK app marks `always_ask`. It also says `defer` is honoured only when Claude makes a single tool call in the turn. These are small omissions, not errors. FIX: Extend fact 4 with the two extra `allow` exceptions and the single-tool-call condition for `defer`, quoting the hooks page. Add both to resources.md 1b.8 fact 4.
5. [Minor] lesson.md — Section 7, Alternatives table, row 'A subagent inside Claude Code', Maturity column: The row labels subagents 'Emerging'. The deepening maturity note at the top of the lesson and resources.md section 6 call subagents 'Established as concepts'. The labels contradict each other. FIX: Either change the table cell to 'Established (concept); defaults Emerging' or add a note explaining the difference.
6. [Minor] lesson.md — Section 3.11 (first use of 'effort level'), section 3.11 and 3.17 (first use of 'Fable', 'Mythos', 'statusline script'), section 3.15 ('ripgrep'): These terms are used before they are defined. Effort level is first explained in 3.17, after 3.11 uses it. 'Fable', 'Mythos', 'statusline script' and 'ripgrep' are never defined, which breaks the from-zero rule in a few places. FIX: At first use, add a short parenthetical definition: effort level (how much reasoning Claude applies, see 3.17); Fable and Mythos (model families named in the model-config docs); statusline script (a script Claude Code runs to draw the status line); ripgrep (a fast regex search tool).
7. [Minor] lab.md — Top 'Cost' paragraph: 'Steps 1 to 13 call a model' then 'Steps 0, 4, 12 and 14 are free': The two sentences overlap: steps 4 and 12 are inside 1 to 13 but are said to be free. This is wording from before the deepening, but it is confusing next to the Part 2 cost note. FIX: Change it to 'Steps 1 to 3, 5 to 11 and 13 call a model'.

### Audit gaps still open

None.

### Notes

- Researcher: Deepening pass done on /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/resources.md. I added section 1b (10 subsections), reference code D1-D6, setup facts, versions, resources, maturity, advice and could-not-verify notes. Each addition is marked "(added 2026-11, deepening)" and has its source URL. I corrected existing fact 27: checkpoints are taken per prompt that starts a turn (100 kept), not per edit.

Audit bullets (the Grep tool was disabled, so I read DEPTH_AUDIT.md directly):
- Prompt caching: VERIFIED
- Deferred tools / ToolSearch: VERIFIED
- System prompt and tool definition contents and size: PARTLY VERIFIED (only illustrative token counts; actual text not published)
- Built-in subagents: VERIFIED (last 14,792 characters of the page unread)
- Read/Write/WebFetch internals: VERIFIED
- Background tasks: VERIFIED
- Thinking blocks vs context and cost: VERIFIED (what Claude Code's own raw API calls do is not shown)
- Harness order: PARTLY VERIFIED (docs give pairwise orders only; one end-to-end sequence is our assembly, flagged in the file)
- Compaction thresholds, budgets, PreCompact: PARTLY VERIFIED (no hard budget for the summary itself)
- Agent SDK reading aid not run, no SDK version: PARTLY VERIFIED (Python 0.2.189 found; npm 403; code still not run)
- Transcript format: PARTLY VERIFIED (docs say "internal JSONL"; no entry schema exists)
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md and cheatsheet.md. All 8 missing-subtopic bullets and 3 shallow bullets are covered from resources.md: new concept sections 3.11-3.19, a harness-order diagram, example Parts 3-5, plus additions to real-world use, limits, mistakes 12-19, explain-it-back 4-6, and sources.

Fixes to existing text: checkpoint wording is now per prompt, 100 kept, not per edit, in 3.10, the diagram, step 8, and the cheatsheet. The "Not run" lines are standardised. The SDK version is added.

Not verified: system prompt text and size, summary token budget, and any single documented order for hook, classifier and checkpoint. Grep was disabled, so I did not read CODE_CHECK.md; code-check.md shows 0 failures.
- Practice Builder: Wrote the practice additions in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/. Lab steps 15-23 and the lesson were already deepened, so I left them unchanged.

- exercise.md: Part B, `ctx_tools.py`, with a 19-check offline kit.
- debug.md: fourth fault (a hook `allow` overriding a deny rule, scenario 4).
- solution.md: Part C and B.8, with expected output.
- rubric.md: section 3b.
- quiz.md: questions 11-16.
- interview.md: senior questions 6-9.

Nothing was run. I hand-traced the lab toy scripts' expected outputs and they match. code-check.md and CODE_CHECK.md list no 3.2 failures. Grep was disabled, so I read files instead. The DEPTH_AUDIT 3.2 bullets were checked against the lesson, not re-verified online.

## History

## Current status (blocker fix round 1, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 7
- Open items: 1 (Blockers: 0)
- New problems from the fixes: Minor: exercise.md check 2h, lines 709-714, does not pin the cut point. It asserts kept[:10000] == 'k'*10000 and 10000 < len(kept) < 12000. A wrong cut would still pass, for example keeping 11,000 'k's with no marker, or a cut at 10,500. Suggested fix: also assert kept[10000] != 'k' (the marker starts exactly at character 10,000), or assert kept.count('k') == 10000. Nothing else contradicts: the lesson, exercise, solution, rubric, resources and cheatsheet all now match the hooks page, which I re-opened.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/code-check.md: What is left of item 1. The content fix is done. resources.md 1b.9 fact 5, lesson.md 3.18, exercise.md RB3.3 and check 2h, solution.md C.1/C.3/C.4 and rubric Q12 now all say what the hooks page says: stdout over 10,000 characters is cut at the cap and a marker is appended. The item also asked for check_part_b.py to be re-run and code-check.md updated, and that was not done. code-check.md still shows only the 'Deepening run (2026-11-27)' section. Row 4 says the 19 PASS lines 'match the solution.md C.2 expected output exactly' and row 5 says the reference ctx_tools.py imports cleanly. Both results come from before the fix. Since then the C.2 label for 2h has changed, ctx_tools.py has new truncation code (HOOK_TEXT_MARKER and the slice), and the 2h assertion is new. So no recorded run covers the current code. FIX: Re-run check_part_b.py offline against the current solution.md Part C ctx_tools.py. Add a dated run section to code-check.md with the result. Also record that the B.8 block is now labelled as an excerpt, so the row 6 FAIL is expected and explained.


### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 6 run, 5 passed, 1 reported failures before fixes; not run: No blocks were skipped. Six Python blocks under deepening headings were found and run offline in the scratchpad venv (coderun/deepen/3.2). The bash blocks were not run, because they are Claude Code session commands. No blocks were named as failures in code-check.md, whose Failures section says None. Results were appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/prompt-caching — matched: the three layers, exact prefix match, the invalidating and keeping lists, per-model and per-effort caching with the Fable 5.1+/Opus 5.5/Sonnet 5.5/Haiku 5.5 exception, the TTL bucket table including server-controlled helper requests and the drop to 5m on usage credits, promptCacheTtl/subagentPromptCacheTtl and env vars (v2.1.242) and their precedence order, the /usage 'Prompt cache (main)' line (v2.1.251) and likely-cause text (v2.1.260), the /model confirmation and v2.1.238, compaction cost, subagent vs fork cache, cache scope, and the DISABLE_PROMPT_CACHING variants. https://code.claude.com/docs/en/model-config — matched: the 967K default, Sonnet/Opus 4.6 compacting at 200K, CLAUDE_CODE_DISABLE_1M_CONTEXT, /autocompact (modelSettings, auto), autoCompactWindow, --autocompact, CLAUDE_CODE_AUTO_COMPACT_WINDOW precedence and units, the warnings table ('reads as <N> tokens... 100k minimum'), the 100K minimum, effort defaults and resolution order, thinking that cannot be turned off, 'charged for all thinking tokens', and the CLAUDE_CODE_SUBAGENT_MODEL description. https://code.claude.com/docs/en/hooks — matched for the PreToolUse decision values, allow not bypassing deny/ask rules, updatedInput, precedence deny > defer > ask > allow, the PreCompact matchers, trigger/custom_instructions, the three exit-2 outcomes, discarded systemMessage/continue, and the PostCompact input. Did NOT match the exercise, solution and rubric claim that the docs are silent on PreCompact stdout over 10,000 characters: the page says Claude Code cuts longer output at the cap and appends a marker (item 1).

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/exercise.md (also solution.md, rubric.md, resources.md, lesson.md) — exercise.md Part B RB3 point 3 and check_part_b.py check 2h; solution.md C.1 (HOOK_TEXT_GUIDANCE comment and the warning branch), C.3 paragraph 'Hook text over 10,000 characters is kept and flagged', C.4 (b); rubric.md Q12; resources.md 1b.9 fact 5; lesson.md 3.18 PreCompact bullet 'Exit 0 stdout becomes...': The exercise says the docs 'do not state what happens beyond' 10,000 characters of PreCompact stdout. It tells the learner to keep the whole text and add a warning, and check 2h asserts that the full 12,000-character text is kept. solution.md C.3 goes further: 'They do not say what Claude Code does with more... Truncating would have been an invented fact.' The hooks page (PreCompact output, opened in this review) says: 'Keep that stdout under 10,000 characters per hook. Claude Code cuts longer output at the cap and appends a marker.' So the exercise teaches the opposite of the documented behaviour and wrongly says the page is silent. Rubric Q12 repeats the error by listing 'hook text over 10,000 characters' as undocumented behaviour. FIX: In resources.md 1b.9 fact 5, add the quoted sentence 'Claude Code cuts longer output at the cap and appends a marker' (hooks page, PreCompact output). In lesson.md 3.18, add the same rule to the exit-0 bullet. In exercise.md RB3.3, make the documented behaviour the spec: cut the hook text at 10,000 characters and append a marker (the marker wording can stay the toy's choice). Change check 2h to assert that the kept text is 10,000 characters plus the marker. Update solution.md C.1 to slice at HOOK_TEXT_LIMIT and append a marker. Rewrite C.3 and C.4(b) and remove the 'invented fact' sentence. Remove that example from rubric Q12. Re-run check_part_b.py and update code-check.md.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/solution.md — Part C, C.3, end of the paragraph 'Exit 2 has three outcomes': The sentence 'a block that makes the conversation grow is one reason the lesson says auto-compaction can run into a thrashing error' attributes a claim to the lesson that it does not make. The lesson (3.8, 3.18) and the how-it-works page tie the thrashing error to one file or tool output refilling context after each summary, not to hook blocks. FIX: Delete the clause, or reword it as content-team reasoning that does not attribute the claim to the lesson or the docs.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md — Section 4 'Step by step' item 10 and section 6 'Transcripts as a debugging record': Both cite the sessions page for 'Every message, tool use and result was written to the session's JSONL transcript'. resources.md fact 23 (corrected 2026-12-01) says that wording is on the how-it-works page. The sessions page describes more entry types, including model requests and metadata. Section 3.9 was fixed, but these two places were not. FIX: Cite how-it-works for that sentence in both places. Add '(approximate; the transcript also records requests sent to the model and metadata, see 3.19)' as section 3.9 does.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/interview.md — Question 9, bullet 'Limits that bite': 'big results over 25,000 tokens trigger a warning at 10,000 and spill to a file past 50,000 characters' does not make sense as written. resources.md 1b.2 fact 8 says the default maximum is 25,000 tokens (MAX_MCP_OUTPUT_TOKENS), a warning comes at 10,000 tokens, and results over 50,000 characters are saved to a file. FIX: Reword: 'MCP output warns at 10,000 tokens and is capped at 25,000 tokens by default (MAX_MCP_OUTPUT_TOKENS). A result over 50,000 characters is saved to a file and replaced by its path.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md — Section 5 Part 1, the line after the code block: The line says 'Not run by the content team — you will run and verify it in the lab', then '(Reading aid only. The lab does not run it...)'. The two statements contradict each other. FIX: Keep one statement: 'Not run by the content team and not run in the lab. Reading aid only. Syntax and imports were checked against claude-agent-sdk 0.2.189 (code-check.md).'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/solution.md — B.8 fix code block; B.6 'What was not a fault' last sentence: code-check.md records the B.8 block as FAIL (IndentationError) because it is a method with no class around it, and the solution does not say so. B.6 still says to check that 'the seven agrees lines' print as before. With scenario 4 added there are twelve agree lines (B.5 itself says twelve stayed the same). FIX: Label the B.8 block 'excerpt: replaces permit() inside HarnessModel, not runnable alone', as B.4 implies for its methods. Change 'seven' to 'twelve' in B.6, or say 'the seven agree lines in scenarios 1 to 3 and the five in scenario 4'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/resources.md — Reading note (line 5) and lesson.md section 10, the tools-reference entry: Facts sourced to tools-reference include WebSearch limits (eight backend searches, 200 per session), ToolSearch, WaitForMcpServers, task-tracking tools, background Bash, TaskOutput/TaskStop and Agent(web-fetch). The reading note and the lesson's Sources line list only the tools table, Agent, AskUserQuestion, Bash, Edit, EndConversation, EnterWorktree, Glob, Grep, LSP, Monitor, Read, Write and WebFetch sections. So it is unclear whether the WebSearch and task-tool sections were actually read. FIX: Add the WebSearch, ToolSearch/WaitForMcpServers, task-tracking and background-command sections to the reading note and the Sources line, if they were read. If not, re-open them and confirm the numbers, or mark those facts as unverified.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/review.md — Header and 'Open items': The review record is from before the deepening. It lists seven open items that have since been fixed (fact 23 attribution, the 2.2 API facts section, the step 13 mode wording, the 3.4 glosses, the debug hint, 200-character truncation) and does not mention the deepening rounds. FIX: Update review.md with this round's status, items and checked links, and close the superseded items.

### Audit gaps still open

None.

### Notes

- Researcher: Deepening pass done on /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/resources.md. I added section 1b (10 subsections), reference code D1-D6, setup facts, versions, resources, maturity, advice and could-not-verify notes. Each addition is marked "(added 2026-11, deepening)" and has its source URL. I corrected existing fact 27: checkpoints are taken per prompt that starts a turn (100 kept), not per edit.

Audit bullets (the Grep tool was disabled, so I read DEPTH_AUDIT.md directly):
- Prompt caching: VERIFIED
- Deferred tools / ToolSearch: VERIFIED
- System prompt and tool definition contents and size: PARTLY VERIFIED (only illustrative token counts; actual text not published)
- Built-in subagents: VERIFIED (last 14,792 characters of the page unread)
- Read/Write/WebFetch internals: VERIFIED
- Background tasks: VERIFIED
- Thinking blocks vs context and cost: VERIFIED (what Claude Code's own raw API calls do is not shown)
- Harness order: PARTLY VERIFIED (docs give pairwise orders only; one end-to-end sequence is our assembly, flagged in the file)
- Compaction thresholds, budgets, PreCompact: PARTLY VERIFIED (no hard budget for the summary itself)
- Agent SDK reading aid not run, no SDK version: PARTLY VERIFIED (Python 0.2.189 found; npm 403; code still not run)
- Transcript format: PARTLY VERIFIED (docs say "internal JSONL"; no entry schema exists)
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md and cheatsheet.md. All 8 missing-subtopic bullets and 3 shallow bullets are covered from resources.md: new concept sections 3.11-3.19, a harness-order diagram, example Parts 3-5, plus additions to real-world use, limits, mistakes 12-19, explain-it-back 4-6, and sources.

Fixes to existing text: checkpoint wording is now per prompt, 100 kept, not per edit, in 3.10, the diagram, step 8, and the cheatsheet. The "Not run" lines are standardised. The SDK version is added.

Not verified: system prompt text and size, summary token budget, and any single documented order for hook, classifier and checkpoint. Grep was disabled, so I did not read CODE_CHECK.md; code-check.md shows 0 failures.
- Practice Builder: Wrote the practice additions in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/. Lab steps 15-23 and the lesson were already deepened, so I left them unchanged.

- exercise.md: Part B, `ctx_tools.py`, with a 19-check offline kit.
- debug.md: fourth fault (a hook `allow` overriding a deny rule, scenario 4).
- solution.md: Part C and B.8, with expected output.
- rubric.md: section 3b.
- quiz.md: questions 11-16.
- interview.md: senior questions 6-9.

Nothing was run. I hand-traced the lab toy scripts' expected outputs and they match. code-check.md and CODE_CHECK.md list no 3.2 failures. Grep was disabled, so I read files instead. The DEPTH_AUDIT 3.2 bullets were checked against the lesson, not re-verified online.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/tools-reference (matched: Edit three checks and the Opus 4.6/Haiku 4.5/PARTIAL view wording, Bash cd and 'Shell cwd was reset' text, 2-minute and 10-minute timeouts, 30,000/10,000 character output limits, Glob/Grep absent by default on macOS/Linux/WSL and how they come back, Agent and AskUserQuestion permission = No). https://code.claude.com/docs/en/agent-sdk/agent-loop (matched: auth.ts turn example, allowed_tools as auto-approve, max_turns and max_budget_usd default 'No limit', result subtypes, parallel read-only tools, denial as tool result, free-form compaction header, sample code). https://code.claude.com/docs/en/context-window (matched: what loads before typing, 4,200/1,800 tokens, 22,225 before and 17,095 after /compact, five files, 5,000-token and 25,000-token caps, path-scoped rules summarized away). Also opened, and matched apart from the item 1 and item 3 caveats: https://code.claude.com/docs/en/how-claude-code-works and https://code.claude.com/docs/en/sessions.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/resources.md — Key fact 23 (and lesson.md section 3.9, lab.md step 12): Fact 23 gives the sessions page as the source for 'every message, tool use and result is written to a plaintext JSONL file'. That wording is on the how-it-works page. The sessions page says each line is 'a message, a tool use or result, a record of a request Claude Code sent the model, or a metadata entry'. So the lesson/lab/solution line 'the JSONL transcript = your messages list, saved to disk' is too tidy, and the transcript holds more than messages. The lesson's 'not verified' list only says the format is not described further. FIX: Cite how-it-works for 'plaintext JSONL, every message, tool use, result' and sessions for the path, project-name rule and retention. Add the sessions-page entry types to fact 23. In lesson.md 3.9 and the section 4 map, and in lab step 14, say the mapping is approximate: the transcript also records requests sent to the model and metadata.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/resources.md — Section 3 (reference code) and section 4 (versions): The exercise and solution rely on Messages API facts: the shapes of `tool_use` and `tool_result` blocks, `is_error`, the `stop_reason` values, `client.messages.create`, and the model ID `claude-sonnet-5-5`. This resources.md only says 'see the 2.2 brief'. Nothing here lists the pages that back those claims. The 2.2 lesson itself says the model ID was not checked against the current model table. The solution's `MODEL` line is therefore sourced only by a cross-reference. FIX: Add a short 'API-level facts reused from 2.2' entry that lists the specific 2.2 resource URLs (handle-tool-calls, parallel-tool-use, the tool-use tutorial). State that the model ID is unverified and inherited from 2.2.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lab.md — Step 13, line 'Check the permission mode each time you start. Do not assume it carried over.': The sessions page says `claude --continue` and `--resume <id or name>` restore the permission mode the session was in, with exceptions. The page also says a session that ended in Manual resumes as Manual when a new session would start in Auto. The lab's blanket advice implies it never carries over, which is not what the page says. FIX: Reword: 'Check the mode each time. On --continue or --resume it is usually restored; a plain `claude` uses the default starting mode.' Cite the sessions page 'Permission mode on resume' section.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md — Section 3.4 (the paragraph 'Each tool has an exact name...') and the Agent row: 'permission rules', 'subagent tool lists' and 'hook matchers' are used before they are defined. Hooks are only defined in section 4, and permission modes in 3.6. The lesson does say these come in later topics (3.4, 4.3, 4.4), so this is a mild from-zero gap. FIX: Add a one-line gloss at first use. For example: 'a hook is your own script that Claude Code runs at set points (topic 4.4)', and 'a subagent is a second Claude with its own context window (topic 4.3)'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/debug.md — 'A hint on scope' paragraph: It says one fault 'needs more than a one-line change because the rule it breaks has two parts' and tells the learner to count what does and does not carry between Bash commands. That gives away that fault 2 is the Bash fault and that it is two-part, before the learner has diagnosed anything. Symptom 2 already makes this fairly obvious. FIX: Shorten to 'One fix is larger than a line or two. Re-read what the lesson says about Bash.' Keep the detail in solution.md B.6.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/review.md — Header and 'Notes from the team': The record is stale. It says 'Review rounds: 1' and 'Status: NOT REVIEWED'. It still says the tools-reference Glob/Grep behaviour sections were not read, but resources.md key fact 7 and the lesson now cover them, and I confirmed them on the page. It also says the 3.1 lesson.md does not exist, but it exists now. FIX: Update the status and round count, and remove the superseded 'could not verify' items.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md — Section 3.9: The sessions page says a long project path (converted name over 200 characters) is truncated and a hash is appended. The lesson states the project-name rule without this exception. This could confuse a learner whose path is long when they follow lab step 12. FIX: Add one sentence: 'Very long paths are truncated to 200 characters with a hash appended.' Cite the sessions page.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/resources.md with all eight sections and 30 key facts.

Could not verify:
- The tools-reference sections after EnterWorktree were not read. That covers the Read, Write, Glob, Grep and WebFetch behaviour, and why Glob and Grep are "absent by default" on macOS, Linux and WSL.
- The changelog was read only at the top (latest entry 2.1.332).
- No page showing Claude Code's raw API requests was opened, so the link to the 2.2 loop is labelled as team advice, not documented.
- The Agent SDK sample was not run, and I read no Agent SDK version number.
- Plan pricing was not checked.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/lesson.md

Missing from the brief (flagged in the lesson, not filled in):
- Meaning of the SDK options `setting_sources` and `effort`.
- Why `Glob`/`Grep` are "absent by default", and what replaces them.
- Order of permission check, hooks and checkpoint inside the harness.
- A description of the JSONL format.
- Permission needs for `Agent` and `AskUserQuestion`.

Unsure of:
- The compaction heading in CLAUDE.md differs between two docs pages ("Summary instructions" vs "Compact Instructions").
- The R1 wording was copied from the 2.2 lesson; JD.md was not opened.
- The 3.1 lesson.md does not exist yet, so names were not cross-checked against it.
- The 2.2 mapping is labelled as team framing.
- Practice Builder: Topic 3.2 practice set is complete in /Users/coschool/Documents/Agentic_AI_engg/lessons/03-claude-code/3.2-claude-code-internals/.

Written this run: debug.md, solution.md, rubric.md, quiz.md, interview.md.

Already present and kept unchanged (read and checked, not rewritten): lab.md, exercise.md. solution.md is built against exercise.md's existing check script.

Could not do from the inputs:
- No code was run, including the reference mini_harness.py and the debug model.
- No prices were available, so costs are stated only as "very small".
- The debug task is an offline Python model of Claude Code behaviour, not a live session.
