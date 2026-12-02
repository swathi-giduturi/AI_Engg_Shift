# Review — 2.2 Tool use and the hand-written agent loop (Extended: strict tool use, tool choice, parallel tool calls, error results, writing tool descriptions the model picks correctly, the SDK tool runner)

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 1 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lab.md: Step 24b (b), lines 1434-1454: the compaction threshold is 50 input tokens. That is below the fixed overhead of every request (the hidden tool-use system prompt plus the tool definition). So after every turn that is not itself a compaction, compact_before_next_turn() fires again. The 'You should see' paragraph still describes one compaction line followed by end_turn, but a learner may see several compaction lines and more requests. This item was left alone on purpose because it is Minor. FIX: Add a sentence saying that because 50 tokens is below the per-request overhead, the check fires after every turn, so expect a compaction line after each tool turn, and that real code compares against a number near its input budget. Optionally guard the sample with a flag so it compacts only once.


## History

### lesson rewritten for teaching quality, 2026-12-02 (superseded)

- Status: USABLE (items open, no blockers)
- What changed: `lesson.md` was rewritten (mental model first, one idea at a time, source labels kept short and inline, deepening material woven in). The previous lesson is in Git history (commit 1a9ee15). The practice files were not rewritten; the lesson ends with a table that maps the old section and sample names they use to the new headings.
- Review: The second review said REPLACE with no blockers; the final small fixes were applied but not re-reviewed. Two independent reviews checked it against the original and the sources; every lost fact they listed was restored.
- Open items: the final fixes need one more check, and `lab.md`, `quiz.md`, `debug.md` and `solution.md` still use the old section names (the mapping table covers them).

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 2 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 26 run, 15 passed, 1 reported failures before fixes; not run: 10 of 26 blocks were not run. 5 need the live Claude API (lesson Parts 7 and 10, lab Step 23b and Step 24, debug Part 3 buggy file), syntax check only. 1 needs a complete triage_agent.py built from the whole lesson (exercise Part C check file), syntax check only. 4 are fragments or excerpts (lesson Part 8, Part 9 with NameError because client comes from Part 2, Part 11 MCP excerpt with top-level await that compiles inside an async def, exercise C-R3 dict shape example), syntax check only. Solution E.1 and F.3 are elided with '...' so the full fixed files were not built or verified. The cheatsheet block under '### Deepening additions (2026-11)' was out of scope because the heading lacks the exact marker. Results appended as '## Deepening run (2026-11-27)' to code-check.md. Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.2/
- Links checked: https://platform.claude.com/docs/en/build-with-claude/thinking: matched. Sonnet 5.5 and Haiku 5.5 use adaptive thinking with no thinking field, and budget_tokens returns 400. display defaults to "omitted". Sonnet 5.5 rejects "disabled" and has between_tools at effort high or below; the low/medium/high vs xhigh/max note is there. Toggling thinking mid-turn is not allowed. The keep-all-prior-turns list matches. Forced tool_choice works with adaptive thinking except on Opus 5.5, Sonnet 5.5, Fable/Mythos 5.2 and 5.1. The progress-update text 'This part of the response was interrupted before it finished.' appears under updates/summarized, with the continue rule. signature_delta and get_final_message() match. | https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand: matched. compact-2026-09-04 beta. stop_reason compaction with zero top-level usage and the cost in usage.iterations. Cannot be combined with context_management. stop_sequences, output_config.format and any/tool are rejected. 400 on a pending tool call. The runner's compact_before_next_turn, 'the runner doesn't add it', the Python 1.8.0 omission, one kind per runner, and the model_dump(exclude_none=True) code comment all match. The page also says max_tokens caps the summary call including thinking ('allow several thousand tokens'), which the runner samples do not follow (item 1). | https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/tools.md: matched. Stop-reason handling (tool_use / pause_turn+compaction / others stop). close() ends the runner and its OpenTelemetry span, and until_done resumes. ToolError import path, not logged, accepts content blocks; a plain exception's repr() is sent and logged. The 'not found' sentence. run_tools_eagerly/defer_tool_call/deferred_tool_calls, 'one at a time'. The compaction sample and 'doesn't count towards max_iterations'. No max_iterations default and no concurrency statement, as the lesson says.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lab.md — Step 24b (b) on-demand compaction sample (max_tokens=1024) and its 'You should see' paragraph; same pattern in lesson.md Part 10b (b) sample and bullets: The compaction-on-demand page (opened this round) says the summarization call uses the request's model, thinking settings and max_tokens, and that 'max_tokens caps the whole call, including any thinking ... so allow several thousand tokens'. Its samples use max_tokens=4096. Both runner samples set max_tokens=1024 on claude-sonnet-5-5, which thinks adaptively by default. The compaction turn can therefore stop on max_tokens with empty content. In that case the Python runner yields the message and stops ('on any other stop reason it stops after yielding'), so the run ends before end_turn. The lab's expected output ('a line with stop_reason: compaction ... ends with end_turn') would not appear, and a learner working alone would read that as a failed step. The Part 10b failure-mode bullets also leave out the page's missing-summary cases: a 200 with empty content and stop_reason max_tokens, model_context_window_exceeded, tool_use, refusal or end_turn. Resources C7 records these, but the lesson does not teach them. FIX: In lab Step 24b(b) and lesson Part 10b(b), raise max_tokens to 4096 (as in the docs' compaction samples) and cite the page's sentence that max_tokens caps the summary call including thinking. Add one bullet to Part 10b and one sentence to the Step 24b expected output. The bullet says that if the compaction turn comes back with stop_reason max_tokens (or tool_use, refusal, end_turn) and empty content, no summary was made, the runner stops, and the fix is the action in the page's table (for example, resend with a larger max_tokens). Source: resources C7.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lab.md — Step 24b (b), 'You should see' paragraph: The threshold is 50 input tokens. That is below the fixed overhead of every request: the hidden tool-use system prompt (286 tokens for Sonnet 5.5, overview page) plus the tool definition. So every non-compaction message after a compaction triggers compact_before_next_turn again. If the model asks about Paris and Rome in two separate turns, the learner sees two or more compaction lines and more requests than the single compaction the text describes. FIX: Add a sentence: because 50 tokens is below the per-request overhead, the check fires after every turn, so expect a compaction line after each tool turn. Real code compares against a number near its input budget. Optionally guard the sample with a flag so that it compacts only once.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md. Existing content kept. I appended sections 15-24 (headings marked "added 2026-11, deepening") and fixed two stale pointers in the old text.

New content: 17 thinking facts (T1-T17), 11 tool_result/max_tokens/unknown-tool facts (R1-R11), 11 parallel/measurement facts (P1-P11), 11 tool-runner facts (S1-S11), 7 MCP facts (M1-M7). Also reference code G-J, setup, maturity, team advice, a could-not-verify list and 7 new resources. The anthropic package on PyPI is 2.14.0 (checked 2026-11-27).

Audit bullets:
- Thinking blocks in loop, signatures, adaptive default on Sonnet/Haiku 5.5: VERIFIED
- tool_result content as list of blocks: VERIFIED
- Recovering tool_use cut off by max_tokens: VERIFIED. Docs say retry with higher max_tokens. The stop-reasons page was read to char 100,000 of 124,071.
- Working asyncio.gather for read-only tools: PARTLY VERIFIED. Docs name gather but give no code. The sample is my own, unrun, and labelled as team advice.
- Hallucinated/unknown tool names with strict off: PARTLY VERIFIED. Strict guarantees a valid name. The Python SDK runner returns a "not found" error for unknown tools. Non-strict behaviour on the raw API is undocumented.
- Measuring tool selection accuracy: PARTLY VERIFIED. Metrics from Anthropic's "Writing effective tools" post plus the docs' parallel-calls measuring snippet. No official selection-accuracy metric exists; mine is labelled as team advice.
- Runner streaming and compaction: VERIFIED. Two pages name different compaction betas (compact-2026-01-12 vs compact-2026-09-04).
- MCP tools feeding the loop: VERIFIED, from the MCP docs client tutorial and the SDK helpers page.
- Runner parallel handling and max_iterations default: NOT VERIFIED. Neither is stated on the docs pages I read, and the eager-streaming mode is documented as sequential.
- Security: input validation and prompt injection: PARTLY VERIFIED. Docs say to keep untrusted content inside tool_result and to validate input. The linked guardrails page was not opened, and the concrete defences are team advice.

No code was run.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/. I did not run any code.

All audit bullets for 2.2 are closed. New sections 3.13–3.19 and Parts 6–11 cover:
- thinking blocks in the loop
- `tool_result` content blocks
- `max_tokens` recovery
- `asyncio.gather` for parallel read-only tools
- unknown tool names
- measuring tool selection
- runner streaming, eager mode, `ToolError`, `close()` and compaction
- MCP tools in the loop

I also added two flows in section 4, mistakes 19–27, explain-it-back prompts 7–9, the security rules, and sources.

Code-check fix: Part 4 now says exactly where its fragment goes. I did not read CODE_CHECK.md; code-check.md reported no failures.

Still unverified, stated in the lesson:
- the runner's `max_iterations` default
- whether the default runner runs parallel calls at the same time
- raw API behaviour for undefined tool names
- a docs metric for tool selection
- which compaction beta string is current

Several samples are our own sketches or excerpts.
- Practice Builder: Deepened the 2.2 practice set. Nothing was run, and I did not touch lesson.md or resources.md. Grep was disabled, so I read the files instead. DEPTH_AUDIT.md has no "#### 2.2" heading; I used its medium-priority row (line 688) plus the lesson's already-added deepening sections.

All files are in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/.

- **lab.md:** steps 18 to 25 are new. They cover thinking blocks, list-form `tool_result` content, `max_tokens` retry, `asyncio.gather`, unknown tool names, a selection scorer, the runner with `ToolError`, `close()` and `max_iterations`, and MCP tools in the loop. All use a shared offline stand-in file, `kit.py`, except step 24, which calls the live API. The expected output is shown for each.
- **exercise.md:** new Part C (truncation retry, a hand-written schema check, a turn log, a selection scorer) with a 20-line offline check script.
- **debug.md:** Part 3 has three new planted faults (dropped thinking block, unguarded `gather`, running a truncated call), with an offline reproduction script.
- **solution.md:** new Parts E and F with code and reasoning.
- **rubric.md:** must-have, quality and gap sections for Part C.
- **quiz.md:** questions 14 to 21 added.
- **interview.md:** four senior-level questions (8 to 11) added.

**CODE_CHECK fix.** code-check.md and the CODE_CHECK.md rows for 2.2 show no failures. The one cosmetic defect, a doubled full stop in lab step 15, is fixed.

**Could not verify.** The runner's `max_iterations` default, whether the default runner runs parallel calls concurrently, and what the API does with an unknown tool name when strict is off. The lab states these as unverified and has the learner observe the first two.


## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 26 run, 15 passed, 1 reported failures before fixes; not run: 10 of 26 blocks were not run. 5 need the live Claude API (lesson Parts 7 and 10, lab Step 23b and Step 24, debug Part 3 buggy file), syntax check only. 1 needs a complete triage_agent.py built from the whole lesson (exercise Part C check file), syntax check only. 4 are fragments or excerpts (lesson Part 8, Part 9 with NameError because client comes from Part 2, Part 11 MCP excerpt with top-level await that compiles inside an async def, exercise C-R3 dict shape example), syntax check only. Solution E.1 and F.3 are elided with '...' so the full fixed files were not built or verified. The cheatsheet block under '### Deepening additions (2026-11)' was out of scope because the heading lacks the exact marker. Results appended as '## Deepening run (2026-11-27)' to code-check.md. Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.2/
- Links checked: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner: matched. Status beta on all platforms. Loop stops on no tool use or at `max_iterations` 'if you set it', with no default stated. TS MAX_TOKEN_CEILING = 8192 with setMessagesParams. Two compaction kinds: `compact_20260112` edit plus the `compact-2026-01-12` beta 'because the runner doesn't add it', `compact_before_next_turn()`, one kind per runner. stream=True yields BetaMessageStream with get_final_message. PHP has no streaming. 'The input generated by Claude is not validated at runtime.' Nothing on default-runner concurrency. | https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting: matched. Exact 400 text for modified thinking blocks, including that the mismatch can be in any assistant turn. Sonnet 5.5 rejects 'disabled' at every effort level; between_tools is accepted at effort high or below, and the exact error text matches. 'Invalid `signature` ... bound to a different conversation' on Opus/Sonnet/Haiku 5.5, and retrying the same body does not clear it. An empty thinking field with a signature is a complete block. max_tokens stops can come from thinking. | https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/tools.md (blob/main/tools.md): matched. close() ends the runner and its OpenTelemetry span. Leaving the loop does not end the runner; until_done resumes it. ToolError: import path, not logged, accepts content blocks; a plain exception sends its repr() and is logged. Stop-reason handling: tool_use, pause_turn/compaction, others. `compact-2026-09-04` beta, which the runner does not add. 'yielded like any other message and doesn't count towards max_iterations'. usage.iterations. run_tools_eagerly / defer_tool_call / deferred_tool_calls, 'one at a time'. Unknown-tool 'not found' result. No max_iterations default and no concurrency statement.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/quiz.md — Answer 14 (added 2026-11, deepening), the sentence 'If you keep dicts, store the SDK blocks or their `model_dump()`': The answer tells the learner a plain `model_dump()` is fine. lesson.md 3.14, solution.md F.4, cheatsheet.md line 130 and lab Step 24b all say to never use a plain `model_dump()`. Resources C9 says a plain `model_dump()` adds `citations: null` / `text: null` and the API rejects the request with a 400. An old answer contradicts the new material, and following it causes 400 errors. FIX: Replace the sentence with: 'If you keep dicts, store the SDK blocks, or `block.to_dict()` / `model_dump(exclude_none=True)`, never a plain `model_dump()` and never a filtered copy.'
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/interview.md — Line 140, bullet 'The fix and the habit: ... store SDK blocks or their `model_dump()`, not a filtered copy': This is the same contradiction as quiz answer 14. The model answer recommends a plain `model_dump()`, but the lesson and resources C9 say the API rejects it. FIX: Change it to 'store SDK blocks, or `to_dict()` / `model_dump(exclude_none=True)` (never a plain `model_dump()`), not a filtered copy'.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md — Section 6 'Security', second bullet (line 1036). Also section 7 'Limits', third bullet (line 1137): The old text says 'The docs pages in this brief do not say this. Their only security text is the warning about untrusted content in tool results.' That is no longer true. The deepening added the tool-runner sentence 'The input generated by Claude is not validated at runtime. Perform validation inside the `run` function if needed.' (resources R10, cited in Security item 2 of the same section). It also added the mitigate-jailbreaks guide (least privilege, screening; resources I1-I11). So the old bullet contradicts the new 'Security: a fuller picture' and 'Prompt injection' blocks a few lines below it. FIX: Reword line 1036: 'Validate model-supplied input before acting on it. The tool runner page says Claude's input "is not validated at runtime" and to validate inside the tool (R10); the mitigate-jailbreaks guide adds least privilege (I7). Range/ID/permission checks are content team advice.' Adjust line 1137 the same way, naming the R10 sentence as the related docs text.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md — Section 3.14, last paragraph ('Content team's own advice ... A plain `model_dump()` adds null fields ... the API rejects them with a 400. ([compaction-on-demand])'): The citation makes it look as if the compaction-on-demand page states a general rule for all content blocks, including thinking blocks. Resources C9 records the warning as a code comment in that page's compaction loop, with the example error on a `compaction` block (`messages.0.content.0.compaction.citations`). Applying it to thinking and other blocks is the team's extrapolation, not what the page says. FIX: Say: 'The compaction-on-demand page warns that a plain `model_dump()` adds `citations: null` / `text: null` and is rejected (its example is a compaction block); we apply the same rule to every block you store.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/debug.md — Part 3, 'Your task' step 3 table, scenario 9 row: 'max_tokens sent: [1024, 2048, 1024]': The expected output gives away the fix for fault 9: retry with a doubled `max_tokens`, then reset on the next turn. The learner sees this before task 1 asks them to name the cause. An earlier review flagged the same kind of leak for Part 1 scenario 3. FIX: Describe only the behaviour: 'Paris is 18C, clear.', `requests made: 3`, `tool calls run: [{'city': 'Paris'}]` (the cut-off call is never run). Drop the `max_tokens sent` list from this row, or show it only in solution.md F.5.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/exercise.md — Part C, requirement C-R4 (selection scorer): `score_selection(cases, first_tool, repeats=3)` and `avg_tools_per_message(responses)` are specified with exactly the signature and behaviour that lab Step 23 already prints in full. This part of the exercise can be done by copying, so it does not test real code beyond the lab. FIX: Change C-R4 so it needs code the lab does not give. For example, return per-case hit rates plus a confusion count `{(expected, got): n}`, and flag any case below a `min_rate` argument. Or require `first_tool` to be built from the learner's own `TOOLS` with a scripted client.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md — Section 3.14 ('accepted at effort `high` or below'), section 3.18 and section 6 Observability ('OpenTelemetry span'): 'Effort' (`output_config.effort`) and 'OpenTelemetry span' are used without definition, and neither is in prerequisites 2.1 or 1.3. That breaks the from-zero rule for a learner working alone. FIX: Add a one-line definition at first use. Effort: 'a request setting that controls how much the model thinks; topic 2.7'. OpenTelemetry span: 'a timed record of one operation in a tracing system; later observability topic'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md. Existing content kept. I appended sections 15-24 (headings marked "added 2026-11, deepening") and fixed two stale pointers in the old text.

New content: 17 thinking facts (T1-T17), 11 tool_result/max_tokens/unknown-tool facts (R1-R11), 11 parallel/measurement facts (P1-P11), 11 tool-runner facts (S1-S11), 7 MCP facts (M1-M7). Also reference code G-J, setup, maturity, team advice, a could-not-verify list and 7 new resources. The anthropic package on PyPI is 2.14.0 (checked 2026-11-27).

Audit bullets:
- Thinking blocks in loop, signatures, adaptive default on Sonnet/Haiku 5.5: VERIFIED
- tool_result content as list of blocks: VERIFIED
- Recovering tool_use cut off by max_tokens: VERIFIED. Docs say retry with higher max_tokens. The stop-reasons page was read to char 100,000 of 124,071.
- Working asyncio.gather for read-only tools: PARTLY VERIFIED. Docs name gather but give no code. The sample is my own, unrun, and labelled as team advice.
- Hallucinated/unknown tool names with strict off: PARTLY VERIFIED. Strict guarantees a valid name. The Python SDK runner returns a "not found" error for unknown tools. Non-strict behaviour on the raw API is undocumented.
- Measuring tool selection accuracy: PARTLY VERIFIED. Metrics from Anthropic's "Writing effective tools" post plus the docs' parallel-calls measuring snippet. No official selection-accuracy metric exists; mine is labelled as team advice.
- Runner streaming and compaction: VERIFIED. Two pages name different compaction betas (compact-2026-01-12 vs compact-2026-09-04).
- MCP tools feeding the loop: VERIFIED, from the MCP docs client tutorial and the SDK helpers page.
- Runner parallel handling and max_iterations default: NOT VERIFIED. Neither is stated on the docs pages I read, and the eager-streaming mode is documented as sequential.
- Security: input validation and prompt injection: PARTLY VERIFIED. Docs say to keep untrusted content inside tool_result and to validate input. The linked guardrails page was not opened, and the concrete defences are team advice.

No code was run.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/. I did not run any code.

All audit bullets for 2.2 are closed. New sections 3.13–3.19 and Parts 6–11 cover:
- thinking blocks in the loop
- `tool_result` content blocks
- `max_tokens` recovery
- `asyncio.gather` for parallel read-only tools
- unknown tool names
- measuring tool selection
- runner streaming, eager mode, `ToolError`, `close()` and compaction
- MCP tools in the loop

I also added two flows in section 4, mistakes 19–27, explain-it-back prompts 7–9, the security rules, and sources.

Code-check fix: Part 4 now says exactly where its fragment goes. I did not read CODE_CHECK.md; code-check.md reported no failures.

Still unverified, stated in the lesson:
- the runner's `max_iterations` default
- whether the default runner runs parallel calls at the same time
- raw API behaviour for undefined tool names
- a docs metric for tool selection
- which compaction beta string is current

Several samples are our own sketches or excerpts.
- Practice Builder: Deepened the 2.2 practice set. Nothing was run, and I did not touch lesson.md or resources.md. Grep was disabled, so I read the files instead. DEPTH_AUDIT.md has no "#### 2.2" heading; I used its medium-priority row (line 688) plus the lesson's already-added deepening sections.

All files are in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/.

- **lab.md:** steps 18 to 25 are new. They cover thinking blocks, list-form `tool_result` content, `max_tokens` retry, `asyncio.gather`, unknown tool names, a selection scorer, the runner with `ToolError`, `close()` and `max_iterations`, and MCP tools in the loop. All use a shared offline stand-in file, `kit.py`, except step 24, which calls the live API. The expected output is shown for each.
- **exercise.md:** new Part C (truncation retry, a hand-written schema check, a turn log, a selection scorer) with a 20-line offline check script.
- **debug.md:** Part 3 has three new planted faults (dropped thinking block, unguarded `gather`, running a truncated call), with an offline reproduction script.
- **solution.md:** new Parts E and F with code and reasoning.
- **rubric.md:** must-have, quality and gap sections for Part C.
- **quiz.md:** questions 14 to 21 added.
- **interview.md:** four senior-level questions (8 to 11) added.

**CODE_CHECK fix.** code-check.md and the CODE_CHECK.md rows for 2.2 show no failures. The one cosmetic defect, a doubled full stop in lab step 15, is fixed.

**Could not verify.** The runner's `max_iterations` default, whether the default runner runs parallel calls concurrently, and what the API does with an unknown tool name when strict is off. The lab states these as unverified and has the learner observe the first two.


- Status: PASS with minor items
- Review rounds: 1 (extension review 2026-11; the base review ran 3 rounds, see History)
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use: matched (strict at the top level, grammar-constrained sampling, the passengers example, both guarantees, the 24-hour schema cache and the PHI warning, computer/browser toolsets rejecting strict, status stable, additionalProperties false in the examples). https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use: matched (no prescribed execution order, asyncio.gather, the 'Not executed: the preceding write_file call failed.' example, disable_parallel_tool_use inside tool_choice and not top-level, auto means at most one call and any/tool means exactly one, Claude 4+ parallel by default, the system-prompt line, the Tool Runner recommended for most applications). https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner: matched (status beta on all platforms, use the manual loop for human-in-the-loop approval, custom logging or conditional execution, @beta_tool and @beta_async_tool, max_iterations, until_done, errors sent as is_error with type and message and no stack trace, Python logging, ANTHROPIC_LOG in Python, TypeScript and Java, generate_tool_call_response, append_messages and set_messages_params). One nuance: the docs also require you to append the assistant message and tool result yourself after append_messages (item 2). (Extension review 2026-11; the base-review list is under History.)

## Open items

From the extension review (2026-11):

1. [Minor] lesson.md — Line 3, the **Outcome** line: The outcome still reads 'define two tools and write the loop ... with no framework'. The TOPICS.md row now adds 'handle parallel calls and tool errors', and the extended material teaches that, but the stated outcome does not mention it. FIX: Append '; handle parallel tool calls and tool errors (is_error results)' to the outcome line and tag the change (updated 2026-11).
2. [Minor] lesson.md — Section 3.12, paragraph on runner.append_messages(...): The lesson says append_messages makes the runner skip its automatic append. It leaves out the docs' condition that you must then append the assistant message and the tool result yourself to keep the conversation valid. A learner who follows only the lesson could produce an invalid history. FIX: Add one sentence based on the tool-runner page: 'When you take over, include the assistant message and the tool result in what you append, or the conversation becomes invalid.'
3. [Minor] lab.md — Step 11, 'You should see' paragraph: 'The first request with a new schema may be a little slower, because the API compiles a grammar for it' states a latency effect. The strict-tool-use page says only that schemas are compiled into grammars and cached for 24 hours. It says nothing about latency. FIX: Label the slowdown as the content team's expectation, not a docs claim, or remove the latency clause and keep only the compile-and-cache fact.
4. [Minor] debug.md — Part 2 intro: 'matching lesson section 8 mistakes added in 2026-11': This tells the learner that the faults are among mistakes 12 to 18. It narrows the search and partly gives away the diagnosis. FIX: Change it to 'matching common mistakes from lesson.md section 8' with no date qualifier.
5. [Minor] resources.md — Section 5 Maturity, line 152 ('Emerging: `strict` tool use ...'): The original text still lists strict tool use as Emerging. Section 12 says this is out of date, but a reader of section 5 alone gets the old status. The strict-tool-use page shows status: stable. FIX: Edit line 152 so that strict is no longer listed as Emerging, and add '(updated 2026-11, see section 12)'.

Carried over from the base review (round 3). The extension review did not re-check these; on 2026-11-26 the text each item names was still present in resources.md:

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md — Section 1, key fact 17 (line 25): The fact says "The docs say to add your own limit. Add a max-iterations counter". Neither the tutorial page nor the stop-reasons page says this in the part that could be read; handle-tool-calls only says "limit how many retries your loop allows". lesson.md sections 5, 7 and 8 (mistake 6) correctly say the docs do not ask for a cap, so the lesson contradicts the brief it claims to be taken from (lesson.md line 485). This is a false attribution to the docs in a file the learner is told to consult. FIX: Reword fact 17 to: the tutorial loop is `while response.stop_reason == "tool_use":` with no cap and no instruction to add one in the part read; the turn cap is the content team's own safeguard; the only related docs advice is to limit retries after a tool error (handle-tool-calls).
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md — Section 2A, "Adaptations" sentence (line 35): The brief says the adaptations were "a second tool added" and "an unknown tool raises an error". The tutorial page already defines both `create_calendar_event` and `list_calendar_events` (Ring 3) and already raises `ValueError(f"Unknown tool: {name}")` in Ring 4. lesson.md line 269 states the true differences (no `date` input on `list_calendar_events`; `attendees` and `recurrence` removed), but none of that is in the brief, so the lesson's claims about the tutorial have no backing in resources.md and contradict it. FIX: Replace the adaptations sentence with the real ones: `list_calendar_events` has its required `date` input removed; `attendees` and `recurrence` are removed from `create_calendar_event`; the turn cap is added. Note that Rings 2 and 3 return `{"error": ...}` for an unknown tool and Ring 4 raises.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md — Section 1, key fact 20 (line 28): "Never run model-supplied input without validating it" is attributed to the handle-tool-calls page. That page's only security text is the warning about untrusted content in tool results (indirect prompt injection). lesson.md sections 6 and 7 correctly label the validation advice as the content team's own, so the brief and the lesson disagree about the source. FIX: Split fact 20: keep the untrusted-content / indirect prompt injection sentence with the handle-tool-calls URL, and move the input-validation sentence to a line marked "content team's own engineering advice, not from the docs".
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md — Section 1, key fact 16 (line 24): The fact lists `model_context_window_exceeded`, `stop_sequence` and `pause_turn` by name only. The lesson's stop-reason table gives meanings and actions ("cut off because it filled the model's context window", "Treat the response as truncated") that are not in the brief. The stop-reasons page does confirm them, so the lesson is right but unbacked by the brief. FIX: Add the one-line meaning of each stop reason from the page's quick-reference table to fact 16, for example `model_context_window_exceeded`: "The response filled the model's context window", action "Treat the response as truncated".


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NEEDS FIX
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent - matched lesson.md (both tools present, `while response.stop_reason == "tool_use":`, no cap, Ring 4 raises, all results in one user message; first 100,000 characters only), but does not match resources.md line 35. | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls - matched lesson.md (block fields, verbatim JSON shapes, ordering rules and 400 text, `is_error`, "limit how many retries", no `tool` role, tool runner, untrusted content); does not contain the input-validation sentence that resources.md fact 20 attributes to it. | https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools - matched (name regex, "by far the most important factor", 3-4 sentences, consolidation, `github_list_prs`, high-signal responses, four `tool_choice` options, 400 on forced tool use for Claude Sonnet 5.5 and Opus 5.5, `claude-sonnet-5-5` in the supported list, `anthropic-version: 2026-10-21`). | Also opened: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons - matched the lesson's stop-reason table (first 100,000 characters only). | https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview - matched (client vs server tools, 286 tokens for Claude Sonnet 5.5 with auto, `disable_parallel_tool_use` syntax, `next(...)` minimal example).

#### Open items

(Items 1, 2, 3, 4 are still open and moved to the Open items list at the top of this file.)
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lab.md — Step 9, "You should see" (line 366): It says "No tool ran" for `max_tokens=20`. The first call, `list_calendar_events` with input `{}`, is short and may fit in 20 tokens. In that case turn 1 is `tool_use`, a tool does run, and the cut-off appears on a later turn. A learner alone could read that as a failed step. FIX: Change the expected result to: `stop_reason=max_tokens` on turn 1 or a later turn, followed by the `Cut off by max_tokens.` line; a tool may have run before the cut-off.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/debug.md — "When all three are fixed, you should see" table, scenario 3 row (line 213): The row says the run is "stopped by your own limit" and that `requests made:` equals that limit. This names the fix for fault 3 before task 1 asks the learner to state the cause. Separately, the crash guide in exerc.md's check kit section (exercise.md lines 313-314), which the debug task sends the learner to for `fake_client.py`, explains what the `Simulated 400` and `Simulated runaway` errors mean. FIX: Reword the scenario 3 row to describe behaviour only, for example "The run ends by itself with a message that says why, well before 50 requests. No traceback." Optionally tell the learner in debug.md to copy only the `fake_client.py` code block from exercise.md.

#### Notes from the team

- Researcher: I wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md. It has 21 key facts, 3 code samples, a versions section (anthropic 2.14.0 on PyPI, API version 2026-10-21), 5 resources, a maturity rating (Established) and a could-not-verify list.

Could not verify:
- The tail of the tutorial page and the stop-reasons page, because the fetch tool read only the first 100,000 characters. The tutorial page showed no iteration cap in what I read.
- `pip install anthropic` was not shown on the pages I read.
- The adapted loop was not run.
- I did not open the model pricing or model list pages, or the parallel-tool-use and how-tool-use-works pages.
- The PyPI version came from a summary of the page.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md

Missing from brief (flagged in the lesson, not filled in):
- Install command for `anthropic`.
- Confirmed model ID and pricing.
- Tails of the tutorial and stop-reasons pages.
- No 2.1 lesson.md exists; prerequisites assumed from its TOPICS.md row.

Unsure / deviations:
- Read curriculum/JD.md (not a listed input) to quote R1 and R2.
- Split reference code into two samples; shortened one tool description to match its schema; added a post-loop "cap hit" check.
- Per-stop-reason loop actions for `stop_sequence`, `refusal`, `model_context_window_exceeded` are my inference.
- "Not run" line also placed under the JSON shapes.
- Practice Builder: Written in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run, including the scripted fake client (`fake_client.py`, defined in exercise.md and reused by debug.md) that I added for free offline self-checks.
- Cost is stated as request counts only; resources.md has no pricing.
- `pip install anthropic` and model ID `claude-sonnet-5-5` are unverified in resources.md; both are flagged in lab.md.
- Exact 400 error wording and SDK exception class are not in resources.md, so they are described loosely.

---

### Extension review — 2.2 (2026-11)

Added: strict tool schemas, tool_choice, parallel tool calls, is_error results, writing good tool descriptions, the SDK tool runner

- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Links checked: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use: matched (strict at the top level, grammar-constrained sampling, the passengers example, both guarantees, the 24-hour schema cache and the PHI warning, computer/browser toolsets rejecting strict, status stable, additionalProperties false in the examples). https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use: matched (no prescribed execution order, asyncio.gather, the 'Not executed: the preceding write_file call failed.' example, disable_parallel_tool_use inside tool_choice and not top-level, auto means at most one call and any/tool means exactly one, Claude 4+ parallel by default, the system-prompt line, the Tool Runner recommended for most applications). https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner: matched (status beta on all platforms, use the manual loop for human-in-the-loop approval, custom logging or conditional execution, @beta_tool and @beta_async_tool, max_iterations, until_done, errors sent as is_error with type and message and no stack trace, Python logging, ANTHROPIC_LOG in Python, TypeScript and Java, generate_tool_call_response, append_messages and set_messages_params). One nuance: the docs also require you to append the assistant message and tool result yourself after append_messages (item 2).

#### Open items

(Items 1, 2, 3, 4, 5 are still open and moved to the Open items list at the top of this file.)

#### Notes

- Researcher: Extended /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md. I appended sections 7-14, each headed "(added 2026-11)", and left the existing facts unchanged. The extension has 27 new key facts (E1-E27), 3 reference code samples, 4 resources, setup facts and versions. The old section 5 still says strict is Emerging, but the docs now mark it stable; I noted this in the new Maturity subsection rather than editing it. Sources were opened this run: define-tools, strict-tool-use, parallel-tool-use and tool-runner. Could not verify: the structured-outputs schema-limits page and the API errors page were not opened; the tool-runner page tail (after about line 1300) was not read; the `max_iterations` default is unconfirmed; the code samples were not run; strict-mode cost is unknown; the PyPI version was not re-checked.
- Lesson Builder: Extended /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md using Edit. All existing content is kept.

Added, each marked "(added 2026-11)":
- Section 3: 3.7 to 3.12, covering strict schemas, tool_choice, parallel calls, is_error, descriptions and the tool runner.
- Section 4: a skipped-call flow and a tool runner diagram.
- Section 5: Parts 3 to 5, with samples D, E and F plus a skipped-call loop sketch.
- Section 6: production notes.
- Section 7: limits and trade-offs.
- Section 8: mistakes 12 to 18.
- Section 9: prompts 4 to 6.
- Section 10: sources and a list of unverified items.

Changed existing text in two places: the Maturity line (strict is now Established, per the docs' stable status) and the strict row in the alternatives table.

Unsure or missing:
- The Part 4 skipped-call loop is my own sketch of the docs rule. It is labelled that way in the lesson.
- The brief lacks the runner's `max_iterations` default, strict-mode cost figures and the JSON Schema subset limits.
- None of the code was run.
- Practice Builder: Extended practice for topic 2.2 is written in `/Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.2-tool-use-agent-loop/`. Nothing was run.

- **lab.md:** Steps 11 to 17 added, plus checklist items.
- **exercise.md:** Part B added with a `check_offline_b.py` that prints 13 PASS lines. I also edited the existing tool_choice constraint so it allows the `disable_parallel_tool_use` setting.
- **debug.md:** Part 2 added with 3 new planted faults, in `buggy_batch.py` and `repro_batch.py`.
- **solution.md:** Parts C and D added.
- **rubric.md:** Sections 1b, 2b and 3b added.
- **quiz.md:** Questions 11 to 13 added.
- **interview.md:** Questions 6 and 7 added, and existing Questions 3 and 5 extended.

Unverified from the inputs: whether strict mode accepts `format: date-time`, the tool runner's `max_iterations` argument, and how the SDK treats a top-level `disable_parallel_tool_use`.
