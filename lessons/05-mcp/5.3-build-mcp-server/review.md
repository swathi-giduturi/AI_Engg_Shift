# Review — 5.3 Build an MCP server

## Current status (fix round 6, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 4
- Open items: 5 (Blockers: 0)
- New problems from the fixes: 1) [Should fix] lab.md step 21, item 1 (line 819): the note in brackets still says 'Lesson Part 5 shows Image(path=...) and a tool named ticket_report. This lab uses data= and a tool named report'. The fix for item 2 changed lesson Part 5 (lines 759-775) to use Image(data=FAKE_PNG, format="png") and a tool named report, so the lab note now contradicts the lesson. FIX: change the note to say the lesson and the lab use the same data= call and the same tool name, and that path= is shown only in the lesson's code comment. 2) [Minor] lesson.md lines 134 (MCPError snippet) and 1051 (Part 10, TypeScript): each line still opens with 'Not run by the content team — you will run and verify it in the lab.' and then says 'No lab step runs this'. The two sentences contradict each other. FIX: replace the first sentence in each place with 'Not run by the content team; optional.' 3) [Minor] get_ticket_data timeout text differs: lesson Part 4 (line 738) says 'did not answer in 5 seconds. Try again shortly.' and lab step 20 (line 740) says 'did not answer within 5 seconds. Try again.' The except branches are also in the opposite order. FIX: use the same message and the same branch order in both files.

### Open items

1. [Minor] solution.md: A.6 step 2 tells the learner to copy the limiter from the lab rather than from lesson Part 8, because the lesson copy lacked the ToolError import. The lesson block now has that import, so the warning is out of date. Left alone on purpose. FIX: Delete the warning.
2. [Minor] code-check.md: The deepening run says lab steps 20-26 have no Python fences. Those steps now hold about ten scripts (plus the new step 27), and none has been run. Left alone on purpose. FIX: Re-run the code check on lab steps 20-27 and correct that line.
3. [Minor] lab.md step 19, interview.md Q7, resources.md fact 49: These cite DEBUG for 'the working directory will be where you run the command', but fact 49 does not record that quote. Left alone on purpose. FIX: Add the DEBUG quote to fact 49.
4. [Minor] lesson.md section 6, Debugging in practice (line 1114): 'This is the usual reason a server works by hand and in the Inspector but fails in Claude Code' is stated as fact with no source. Left alone on purpose. FIX: Label it as team advice or soften it to 'a common reason'.
5. [Minor] exercise.md Part B assertion 8 (line 311), rubric.md Q12: Both still treat the result of limit=21 as unknown, but lesson 3.5 settles it as a tool error. Left alone on purpose. FIX: State that the expected result is exit 5 / tool_is_error, and keep 'record what you get'.

## History

### fresh review after a misfiled record, 2026-12-02 (superseded)

- Status: NEEDS FIX (blockers open)
- Open items: 9 (Blockers: 1; Should fix: 3)
- Why this block exists: the review file of this topic had been overwritten on 2026-11-27 with the record of topic 11.4. A fresh read-only review of the current files was done on 2026-12-02. The misfiled record is kept below under History.
- Links checked: modelcontextprotocol.io tools spec, py.sdk.modelcontextprotocol.io handling-errors and index page: all matched

### Open items

1. [Blocker] lesson.md Part 8 (~line 908), interview.md Q10 (line 178), resources.md section 7 rate-limiting bullet: all three say to test the limiter by calling a tool in a loop with the Inspector CLI and watching for exit code 5. That can never trip the limiter: each CLI run starts a new server process, so the in-memory count restarts every time (lab.md step 18 and solution.md A.5 reasoning 6 already say this). FIX: change the advice in all three places to a loop of calls in one process with `Client(mcp)`, like lab step 22, or to calls one after another in one web-Inspector session.
2. [Should fix] lesson.md Part 8b `require()` and `trim_ticket` (~954), Part 9 pytest test (~1002), Part 10 TypeScript (~1046), section 3.5 `MCPError` snippet (~134), Part 5 vs lab step 21: these blocks say "you will run and verify it in the lab", but no lab step does (the lab never runs pytest). Part 5 uses `Image(path=...)` and `ticket_report`, lab step 21 uses `data=` and a tool named `report`. FIX: add a lab step 27 that runs the Part 9 test with `uv run pytest` and calls a `require()`-guarded tool through `Client(mcp)` to show it is always denied; for TypeScript and `MCPError` say "Not run; optional" or point to exercise Part C or topic 5.6; reconcile Part 5 and lab step 21.
3. [Should fix] debug.md, solution.md B.5b, code-check.md: debug.md says the `print()` may stop the Inspector from working and solution.md marks the unfixed runs "cannot connect until fix 1", but code-check.md found with mcp 2.3.0 that the SDK client logged a parse error but still connected and listed tools. Lesson mistake 1 and the cheat sheet already say so. FIX: fill the "code as given" column with the likely values (`get_order` exits 0 with `Error: no order…`; `delivery_estimate` exits 5 with only the bare "Error executing tool" text) and tell the learner to record whether it connected.
4. [Should fix] lesson.md Part 4 (lines 735-739), lab.md step 20: `get_ticket_data` claims "Same lookup rules as get_ticket" but has no `except asyncio.TimeoutError` branch, so a timeout becomes a crash with only the bare error text (lesson mistake 3). FIX: add the timeout branch that raises `ToolError` in both files.
5. [Minor] solution.md A.6 step 2: warns to copy the limiter from the lab, not from lesson Part 8, because the lesson copy lacks the `ToolError` import; the lesson block now has it (line 880). FIX: delete the warning.
6. [Minor] code-check.md (deepening run): says lab steps 20-26 "have no Python fences"; they now hold about ten scripts and none has been run, and several expected outputs depend on them. FIX: re-run the code check on lab steps 20-26 and correct that line.
7. [Minor] lab.md step 19, interview.md Q7, resources.md fact 49: cite DEBUG for "the working directory will be where you run the command" but fact 49 does not record that quote. FIX: add it to fact 49.
8. [Minor] lesson.md line ~1109: "This is the usual reason a server works by hand…" is stated as fact with no source. FIX: label it as team advice or say "a common reason".
9. [Minor] exercise.md Part B assertion 8, rubric.md Q12: still treat the result of `limit=21` as unknown, but lesson 3.5 settles it as a tool error and the code check saw `is_error` True for `limit=500`. FIX: say the expected result is exit 5 / `tool_is_error` and keep "record what you get".


### Misfiled record (belongs to topic 11.4; written here by mistake on 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 15 run, 9 passed, 0 reported failures before fixes; not run: 6 blocks were py_compile only and not executed: lesson.md 6c (live anthropic ladder), 6d (live stream error), 6e (max_tokens fragment with undefined names), 6f (live Pydantic structured output), lab.md Step 20 paired_from_runs.py (needs run files from live Steps 3 and 6), and exercise.md Part B usage fragment (undefined fn_a, fn_b, clock_fn). Passed count of 9 covers 16 invocations: lesson 6a, 6b, 6g, 6h; lab reliability.py (8 subcommands plus usage line); exercise check_ladder.py (run against the reference ladder.py from solution Part 3); debug broken debug_idem.py; solution Part 4 fix assembled into the debug file. cheatsheet.md had no Python block in scope, and its heading lacks the exact marker. code-check.md has the "## Deepening run (2026-11-27)" section appended at /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/code-check.md.
- Links checked: https://platform.claude.com/docs/en/api/handle-errors: matched. It confirms the catch order, the APIConnectionError comment, that a mid-stream error arrives as APIStatusError with status 200 or missing and is not retried, the e.type check, that an error event can carry error_code, and the 'might not catch' wording that lab Step 22 quotes. https://platform.claude.com/docs/en/api/rate-limits: matched on the token bucket, the 60 RPM example, cache-aware ITPM, max_tokens not counting toward OTPM, ramp_limit_exceeded with its three pieces of advice, the Batches exemption, the spend caps ($500, $1,000, $200,000), the pause until 00:00 UTC, the self-set limit 400 message and the retry-after header note. One partial mismatch: the lesson says the page does not define the step, but the page defines the ramp limit as recent peak per-minute token usage plus a step and says the error message usually states the step (item 2). https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices: matched. Confirmed the colleague test, the ellipses/text-to-speech example and 'Claude can generalize from the explanation', '3–5 examples', 'up to 30 percent', the default_to_action and do_not_act_before_instructions blocks, the Opus 4.5/4.6 over-triggering sentence with 'soften any aggressive language', the prefill removal from Claude 4.6 and Mythos Preview with 400 error and migration advice, 'especially if implemented with retries', the 'names a specific model' sentence and the Prompting Claude Sonnet 5.5 page.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — Section 6, paragraph 'Layered reliability (added 2026-11, deepening)' (about line 1118); same problem in interview.md Question 6, first bullet of the strong answer: This text stacks 'SDK retries with backoff and retry-after' and 'a retry budget' as two separate layers. That contradicts the newer material: section 4b step 2 says 'Use one retry layer only ... Never both'. Sample 6c sets max_retries=0 for this reason, and failure mode 5 in 3.6b says to set max_retries=0 so there is only one layer. A learner who reads section 6 or the interview notes will build two nested retry layers, which the lesson itself says multiplies load. FIX: Reword both places to say there is one retry layer: either the SDK's max_retries, or call_with_budget with max_retries=0, and the retry budget attaches to that one layer. Example: 'a per-model breaker, then ONE retry layer (SDK max_retries, or call_with_budget with a RetryBudget and max_retries=0), then a stop_reason check, ...'.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — 3.6b 'Client-side throttling of evaluation traffic' (about line 266) and Sample 6i notes; resources.md fact 56: The lesson says 'The page does not define how big a step is.' The rate-limits page does explain the mechanism. Your ramp limit is your organization's highest recent per-minute usage of the model plus a step. Input tokens and output tokens are counted separately. Tokens read from the cache do not count. 'A burst of requests within a few seconds can also count as a sharp increase.' 'The step and the starting amount vary by model and can change. The error message usually states your current ramp limit, the step, and your rate limit.' So the statement misreports the page. It also leaves out that ramp limits are measured in tokens, while RampedLimiter counts trials in flight. FIX: Add these sentences to fact 56 and to 3.6b, with a citation to the rate-limits page. Say that RampedLimiter is a concurrency stand-in for token-usage growth. Advise reading the step and the current ramp limit from the ramp_limit_exceeded error message. Add a failure mode: trials with very different token sizes can break the ramp even when the in-flight count rises slowly.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md — Section K, fact 80: lab.md Step 22 quotes the handle-errors page: the connection branch 'might not catch' a mid-stream connection drop. The page does say this (verified), but resources.md does not record it. Fact 80 attributes only the httpx2.TransportError and PHP message_stop statements. FIX: Add to fact 80: handle-errors says 'No error event arrives, and the connection branch in Catch errors by kind might not catch the error. To find what does, see SDK error types.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/code-check.md — 'Deepening run (2026-11-27)' section: The record is out of date. It reports 8 reliability.py subcommands, but the file now has 'budget' (Step 21) and 'stream' (Step 22, added later). Lesson Sample 6i (RetryBudget and RampedLimiter) and the 6c dependency on it are not listed. Those blocks have never been run. Their expected outputs match the reviewer's hand arithmetic (Step 21 A to E, the capacity=5 answer [4, 3, 1, 1], and the Step 22 lines), but that is not an execution. FIX: Re-run the code check on reliability.py budget and stream, on lesson 6i, and on lesson 6a with the budget argument. Then update the counts table.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — 3.6b subheadings '#### Idempotency: when a retry is not safe', '#### Retrying on invalid model output', '#### Stop reasons are successes, not errors', '#### Streaming error handling'; cheatsheet.md heading '## 8b. Added 2026-11, deepening: key new facts': These added headings do not carry the exact marker '(added 2026-11, deepening)' that the task requires. code-check.md already notes that the cheatsheet heading fell outside its scope for this reason. FIX: Append '(added 2026-11, deepening)' to each of the four lesson subheadings and to the cheatsheet 8b heading.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — 3.6b, 504 bullet (about line 200): 'For long requests, use streaming.': The word streaming is used here before it is defined. The first definition is about 140 lines later, under 'Streaming error handling' and in 3.7. FIX: Add a short gloss at this first use: 'streaming (the reply arrives in pieces while it is generated; see Streaming error handling below)'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lab.md — Step 7b, item 1: 'Put the thin ORDER_TOOL back, exactly as in Step 9': This points forward to Step 9, which the learner has not done yet. The original thin definition is in the Step 0 kit.py. FIX: Change it to 'exactly as in the Step 0 kit.py (description "Gets the status of an order.", no description on order_id)'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md. Added key facts 41-94 (subsections F-O), setup facts, reference Samples 4-6, versions, 11 resource rows, maturity and team-advice notes, and could-not-verify items. Existing facts unchanged. Nothing was run. No existing fact was found to be wrong.

Audit bullets (Grep was disabled, so I read the 11.4 section directly):
Missing subtopics
- Prompt fixes: VERIFIED (Claude prompting-best-practices page; only the first third was read)
- Idempotency and retry safety: PARTLY VERIFIED (Stripe and AWS pages; no Anthropic idempotency-key doc found; RFC 9110 not read)
- Fallbacks for 529, timeout, degraded mode, cached answers, human handoff: PARTLY VERIFIED (Azure circuit-breaker page, Agent SDK `fallback_model`; no official doc for 529 fallback or human handoff)
- Circuit breakers, token bucket, time and cost budgets, jitter: PARTLY VERIFIED (jitter formula not in the AWS article; the code is labelled as our own)
- Retry on invalid model output: PARTLY VERIFIED (the invalid-output cases are documented; no official re-ask loop)
- Streaming error handling: VERIFIED
- Statistical significance: PARTLY VERIFIED (Anthropic article gives SEM, ±1.96×SEM, paired tests, clustering; no formulas on the page)
- LLM-as-judge failures and calibration: VERIFIED
- Regression gating in CI: PARTLY VERIFIED (Anthropic's CI statements only; no CI mechanics)
- Retry status for 402, 404, 413: PARTLY VERIFIED (the errors page has no explicit retry rule; full error-code list not read)
- Production reliability metrics: PARTLY VERIFIED (SRE book, `request_id`; no fallback-rate alert source)

Shallow sections
- 3.5 prompt fixes: VERIFIED
- 3.7 fallbacks beyond refusal: PARTLY VERIFIED
- Step 5 fallback code returns None: VERIFIED (fallback ladder in team advice, not from docs)
- 6 jitter and time budget in prose only: PARTLY VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md and cheatsheet.md. All 11 audit gaps are closed from resources.md. New sections are marked "(added 2026-11, deepening)": 3.5b prompt fixes, 3.6b retry rules (status codes, rate and ramp limits, jitter, retry budget, idempotency, invalid output, stop reasons, streaming), 3.7b non-refusal fallbacks and circuit breaker, 3.9 to 3.12 (statistics, LLM judge, regression gate, SLO metrics), 4b flow diagram, samples 6a to 6h, mistakes 14 to 24, explain-it-back 4 to 6, new sources. Stale "not covered" statements are replaced.

Code check: code-check.md reports no failures, so nothing was fixed. I could not read CODE_CHECK.md (Grep was disabled).

Not verifiable and stated in the lesson:
- A Messages API idempotency key.
- Which failures trigger `fallback_model`.
- Anthropic fallback on 529 or timeout.
- Alert thresholds.
- The full error-code list.

My own code: samples 6a to 6c, 6g and 6h; the 6h arithmetic is by hand. None run.
- Practice Builder: Practice set for 11.4 extended. Nothing was run.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/:
- lab.md: Part B, Steps 11-20, offline and free. `reliability.py` with 8 demos and expected output shown.
- exercise.md: Part B, `ladder.py` plus `check_ladder.py`.
- debug.md: Part B, fault 4 (idempotency key made inside the retry loop).
- solution.md: Parts 3 and 4.
- rubric.md: M12-M17, Q11-Q14, plus gap bullets under all four headings.
- quiz.md: Q11-16.
- interview.md: Q6-9, senior level.

Expected outputs were worked out by hand.

Limits:
- Grep was disabled, so I did not find the DEPTH_AUDIT 11.4 section or the CODE_CHECK.md rows.
- I used lesson.md, which already has the deepening sections, as the source of the new material.
- code-check.md lists no failures, so I changed no existing code.
- I did not edit lesson.md or resources.md.


- Status: PASS with minor items
- Review rounds: 2 (extension review 2026-11)
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://modelcontextprotocol.io/docs/tools/inspector — matched (reference-tool quote, three clients and flags, Node 22.23.4+/24.22.1+/26.12.1+, the uvx PyPI example, at most one mode flag at the front with the exact error text, secrets.json warning, mcpdo). https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md — matched (one request per run, initialize probe fields, --tool-arg JSON parsing and schema conversion, mutual exclusivity with --tool-args-json, --format json with jq, exit codes 0-11 and 130 with 5 = isError or tool not found, single-line stderr envelope and its code names, tail -1 | jq, the branch-on-failure recipe copied unchanged). https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md — matched (Inspector 'should be your first stop', no stdout logging, undefined working directory such as / on macOS, absolute paths, limited inherited env vars passed via an env key, -32602/-32022/-32021, notifications/message deprecated as of 2026-07-28, dev cycle and restart after server code changes). (Extension review 2026-11; the base-review list is under History.)

## Open items

1. [Minor] lab.md — Step 19, item 2 (cd ~ then 2>err.txt): This step runs from the home folder and writes err.txt there. Nothing later tells the learner to delete it, so a stray file is left in ~. FIX: After `tail -1 err.txt`, add `rm ~/err.txt`. Or write the file to the project folder with an absolute path.
2. [Minor] lab.md — Step 19, end of 'You should see' (line ~688-689): There is no blank line between the 'You should see' paragraph and '**Why:**'. In Markdown the two paragraphs run together. FIX: Add an empty line before '**Why:**' and remove the trailing space after 'exit code `0`.'.
3. [Minor] lesson.md / lab.md / interview.md — lesson 6 'Working directory and environment'; lab Step 19 intro; interview Q7: The claim that the Inspector starts the server from your own shell, so it can hide path problems, is labelled as the content team's reading in the lesson. The lab and interview state it as fact. The DEBUG page does support it ('For testing servers directly via command line, the working directory will be where you run the command'), but resources.md does not record that line. FIX: Add the DEBUG quote to resources.md fact 49 and cite DEBUG where the claim appears in lab Step 19 and interview Q7.
4. [Minor] lesson.md — Section 6, 'Debugging in practice', working-directory bullet: 'This is the usual reason a server works by hand and in the Inspector but fails in Claude Code' is a judgement with no source and no team-advice label. FIX: Mark the sentence as the content team's advice, or soften it to 'a common reason'.


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Links checked by reviewer: none

#### Open items

None.

#### Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server/resources.md with all 8 sections and 30 key facts (the template asks for 15 to 30). Python SDK is mcp 2.3.0 (MCPServer, ToolError).

Could not verify:
- Python SDK Testing and Connect-to-a-real-host pages returned 404, so in-process testing is unsourced.
- The SDK error and structured-output pages were read through a summarising fetch, not verbatim.
- Claude Code permission-rule syntax for MCP tools was not located; I left it to topic 5.2.
- The Claude Code `claude mcp add` sample is adapted, not copied.
- No Claude Code "current version" line found.
- No code was run.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server/lesson.md

Missing from the brief:
- Exact absolute-path form of the `claude mcp add ... -- uv run` command (lesson uses bare `server.py`, flagged).
- `MCPError` import and sample (not shown).
- Default log level / logging setup.
- Real SDK-generated schema and `ToolError` result text (illustrations, labelled).
- `mcp__server__tool` permission syntax; in-process testing.

Unsure:
- The `asyncio.wait_for` timeout and the `TicketAPI` mock are our own code, from team advice.
- 5.1 and 5.2 have no lesson.md yet, so naming consistency is unchecked.
- I also read curriculum/JD.md for the R2 and P1 wording.
- Practice Builder: Written in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- Absolute-path `claude mcp add` form is not in resources.md; lab step 13 has the learner derive it from the quickstart.
- No sourced in-process test client, so tool checks are manual Inspector tables; only the mock API has a scripted check.
- Inspector layout, `claude mcp` output, most error strings, default log level and the effect of `print()` in Claude Code are unverified, so those expectations are hedged.
- No code was run.
---

### Extension review — 5.3 (2026-11)

Added: debugging servers with MCP Inspector

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Links checked: https://modelcontextprotocol.io/docs/tools/inspector — matched (reference-tool quote, three clients and flags, Node 22.23.4+/24.22.1+/26.12.1+, the uvx PyPI example, at most one mode flag at the front with the exact error text, secrets.json warning, mcpdo). https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md — matched (one request per run, initialize probe fields, --tool-arg JSON parsing and schema conversion, mutual exclusivity with --tool-args-json, --format json with jq, exit codes 0-11 and 130 with 5 = isError or tool not found, single-line stderr envelope and its code names, tail -1 | jq, the branch-on-failure recipe copied unchanged). https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md — matched (Inspector 'should be your first stop', no stdout logging, undefined working directory such as / on macOS, absolute paths, limited inherited env vars passed via an env key, -32602/-32022/-32021, notifications/message deprecated as of 2026-07-28, dev cycle and restart after server code changes).

#### Open items

(Items 1, 2, 3, 4 are still open and moved to the Open items list at the top of this file.)

#### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server/resources.md. Added subsection 1b (facts 31-52, MCP Inspector, marked "(added 2026-11)") with setup facts, reference code D, a version note, 4 resources, a maturity note, team advice and could-not-verify items. Existing content is unchanged. Not verified: the Inspector pages were read through a summarising fetch; no Inspector version number was shown; the Python `uv run server.py` command is adapted and not run; the Configuration and protocol-eras pages were not opened; `mcp dev` with SDK 2.x was not re-checked.
- Lesson Builder: Extended /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server/lesson.md with MCP Inspector debugging. All additions are marked "(added 2026-11)"; no existing text was changed.
  Added:
  - 3.7 Inspector concepts (clients, tabs, CLI exit codes, security).
  - Section 4: debugging diagram and 6 steps.
  - Section 5: Inspector code sample (adapted reference D, labelled learning prototype, with the not-run line) and a 5-step lab routine.
  - Section 6: debugging in practice.
  - Section 7: Inspector limits.
  - Section 8: mistakes 14-18.
  - Section 9: prompt 4. Section 9 now has four prompts instead of three.
  - Section 10: four new source URLs and unverified items.
  Not in the brief:
  - No Inspector version number.
  - Whether `mcp dev` works unchanged on SDK 2.x.
  - The CLI exit code for a protocol error.
  - What the Inspector shows after a `print()` in a stdio server.
  - The Inspector flag for passing env vars to the server.
  I did not read GAP_ANALYSIS.md.
- Practice Builder: Extension for 5.3 (MCP Inspector debugging) is written. All edits are in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server/, and nothing was run.
  - lab.md: new steps 15–19 (web client, Tools/Protocol/Console, `print()` break, CLI exit codes, relative-path failure), plus checklist and finish items. I changed "three" to "four" Explain-it-back questions to match lesson.md.
  - exercise.md: Part B, a `check_errors.sh` script with 8 assertions.
  - debug.md: no new fault, as no new common mistake fits the three-fault task. I added an optional Inspector CLI reproduction instead.
  - solution.md (reference script, B.5b), rubric.md (M14–M18, Q11–Q12, gaps), quiz.md (Q11–13), interview.md (Q6–7).
- Gaps:
  - The exit code for a protocol error and what the Inspector shows after a `print()` are not in resources.md, so the learner records them.
  - I could not read GAP_ANALYSIS.md (no shell or grep tool), so it was not checked.
