# Review — 6.4 Workflow and agent patterns: fixed chains, routing, parallel steps, a checker that reviews a writer, and the free-running agent (Extended: planning and reflection patterns)

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 6 of the 22 deepening Python blocks were py_compile only, not executed: lesson.md:782, 841, 889 and 935 (live Client SDK calls), lab.md:1471 (live timeout probe) and cheatsheet.md:102 (skeleton using an undefined client). The offline runs cover lab Steps 14 to 19, lesson.md:978, the exercise Part 3 check kit against the solution reference (31 of 31 passed), and the debug Part B scenarios as given and after the solution fixes. No live API call was made and no port was bound. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/code-check.md under "## Deepening run (2026-11-27)". Sample copies are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.4/runs/.
- Links checked: https://code.claude.com/docs/en/agent-sdk/custom-tools: matched. Checked: the `@tool(name, description, input_schema)` signature; `create_sdk_mcp_server(name=\"weather\", version=\"1.0.0\")`; the `mcp__{server_name}__{tool_name}` naming and the `mcp__weather__*` wildcard; schema options (dict, Annotated, full JSON Schema needed for enums, ranges and optional fields; the dict form requires every key); annotation defaults (readOnlyHint false and controls parallel calls, destructiveHint true, idempotentHint false, openWorldHint true; 'metadata, not enforcement'); an uncaught exception becomes an error result and the loop continues; `is_error` True; tool search on by default, and with it off 'every tool in this array consumes context window space on every turn'. The page also documents `tools: []` and the handler return shape, which the lesson still marks as unverified (Minor items 1 and 4). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency: matched. Checked: the baseline latency and TTFT definitions ('particularly relevant when you're using streaming'); Haiku 5.5 for speed; `output_config={\"effort\": \"low\"}` as 'the cheapest and fastest level' with room left in `max_tokens` for thinking; `max_tokens` cuts the reply 'perhaps mid-sentence'; sentence or paragraph limits work better than word counts. https://www.anthropic.com/engineering/building-effective-agents: matched. Checked: 'aggregated programmatically'; 'requiring different vote thresholds to balance false positives and negatives'; the guardrail example where 'one model instance processes user queries while another screens them'; routing to Claude Haiku 4.5 and Sonnet 4.5; 'only when it demonstrably improves outcomes'; ACI and poka-yoke, with the absolute-filepaths example; the words 'ReAct' and 'reflection' do not appear, as the lesson says.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md — Section 4 'One honest caveat' (line 372), section 5 'What this prototype does not do' (line 574), section 10 'Not verified' (line 1372); also lab.md step 2 'Check the turns' paragraph (line 274): These lines say giving an Agent SDK step no tools (`tools=[]`) is untested and that the brief does not show how. The custom-tools page, which resources.md already cites (facts 71-74), has a table that says `tools: []` means 'All built-ins are removed. Claude can only use your MCP tools.' It also says `tools: ["Read", "Grep"]` keeps only the listed built-ins. So the lesson calls a documented point unverified. It also misses the easy way to make the query() workflow steps leaner. FIX: Add a fact to resources.md section 1E with that table row and the custom-tools URL. Then in lesson section 4, section 5 and section 10, and in lab step 2, say that the docs describe `tools=[]` as removing all built-ins, that the content team has not run it, and that the learner can try it on the workflow steps and compare num_turns.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md — Section 10, 'Not verified for planning and reflection', last-but-one bullet (line 1391): It ends with 'Model IDs are not verified.' Section 3.10 (added in the deepening) gives the verified IDs and prices from the models overview. The old note now contradicts the new section. FIX: Change the sentence to '(Updated 2026-11-27) Model IDs are now verified in 3.10; which newer models have task tools by default was not checked.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/debug.md — Part B intro paragraph (line 198): 'each matching a common mistake from lesson.md section 8 (mistakes 20 to 22)': Naming mistakes 20 to 22 tells the learner the three fault types (routes[key], tie voting, fail-open guardrail) before they read the code. That partly gives away the answers. Part A does not name its mistake numbers. FIX: Drop '(mistakes 20 to 22)' and keep 'each matching a common mistake from lesson.md section 8', as Part A does. Task item 4 already asks the learner to name the mistakes.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md — Section 3.15 and section 5 'A custom tool for the agent arm' (lines 1034, 1045); lab.md step 19 intro (line 1604); resources.md fact 73: The lesson says the handler return shape 'was not in the brief; copy it from the page' and leaves `...` in the handler. The custom-tools page gives the shape: `content` (required, a list of blocks such as `{"type": "text", "text": ...}`) and an optional `is_error` (Python). It also says the Python `@tool` forwards only `content` and `is_error`. The fragment is therefore less complete than the sources allow. FIX: Add the return shape to resources.md fact 73, with the custom-tools URL. Fill in the fragment's handler so it returns `{"content": [{"type": "text", "text": ...}]}` on success and adds `"is_error": True` on a miss. Remove the 'not in the brief' caveat from the lesson and from lab step 19.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/cheatsheet.md — Decision rules first bullet (line 128) and Interview one-liners first bullet (line 183): Both say add complexity only if it 'measurably' improves the outcome. The article says 'demonstrably', and the lesson, resources and interview were corrected to that word in round 2. The cheatsheet still uses the old paraphrase. FIX: Replace 'measurably improves' and 'measurably helps' with 'demonstrably improves', to match building-effective-agents.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/interview.md — Q9 third bullet (line 159); also rubric.md Q14 row (line 60) and Gap bullet (line 146); lesson.md section 6 'Latency' bullet (line 1102) and mistake 27 fix (line 1306): These lines still say 'time to first token only where measured (streamed workflow steps)'. Lesson 3.18 says the streamed measure is time to first visible text, not time to first event, and tells the learner to label which one they report. The older wording blurs the two measures the deepening separated. FIX: Change each line to 'time to first visible text (labelled as such) only where measured on streamed workflow steps'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/resources.md. I added 41 key facts (42-82), plus setup facts, 3 code samples (F-H), versions, 8 resources, maturity, team advice and could-not-verify items. Every addition is headed "(added 2026-11, deepening)". I did not run any code.

Audit bullets:
- Workflow steps as plain Client SDK calls: VERIFIED (SDK page, models page, cost-tracking page).
- Voting aggregation and ties: PARTLY VERIFIED. Only the pattern descriptions are in docs. Tie and threshold rules are in section 7 as advice.
- Routing robustness: PARTLY VERIFIED. Cookbook `route` and enum structured output are verified. No official fallback or low-confidence rule exists.
- Parallel guardrails: PARTLY VERIFIED. Only the one-line description is in docs.
- ACI/tool design and ReAct: VERIFIED. Anthropic's page does not use the word ReAct; the term comes from the arXiv paper.
- Retries, backoff and per-step timeouts: VERIFIED for the Client SDK. The Agent SDK has no per-step timeout.
- Statistical rigour: PARTLY VERIFIED. One arXiv paper read through summaries; no official Anthropic source.
- Latency, TTFT vs wall clock: PARTLY VERIFIED. TTFT is defined and streaming events are verified. No Agent SDK TTFT field was found.
- Three patterns "fragments, shape only": VERIFIED. Cookbook code was read via a summarising tool, so quoted lines are not checked against the raw cells.
- Section 7 cookbook code unreadable: VERIFIED (now read, same caveat).

Other unconfirmed points: the Agent SDK `model` option with full IDs, the `claude-agent-sdk` version (not re-checked today), and the last 12,853 characters of the structured-outputs page.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/.

I closed every 6.4 audit bullet from resources.md facts 42-82:
- Client SDK workflow arm and a three-arm cost comparison
- Cookbook chain, parallel and route code
- Voting and ties, routing fallback, parallel guardrail
- Tool design (ACI) and ReAct
- Retries, timeouts and errors
- Statistics
- TTFT versus wall clock

New sections are 3.10-3.18, section 4 flow, six section 5 samples, and real-world, limits, mistakes 19-28, prompts 5-7 and sources. I replaced the "not covered" statements. code-check.md had no failures, so I made no code fixes.

Not verifiable, stated in the lesson:
- no official rule for vote ties or router thresholds
- agent TTFT, and the meaning of `duration_ms` versus `duration_api_ms`
- `messages.parse` behaviour on a validation failure
- whether a Pydantic `Literal` becomes `enum` in the schema
- the `@tool` handler return shape
- the Agent SDK `model` option with full IDs

None of the new code was run.

Grep was disabled, so I read DEPTH_AUDIT.md by line ranges.
- Practice Builder: Extended all seven 6.4 practice files. Nothing was run, and the new expected outputs were worked out by hand. lesson.md and resources.md were not edited.

- **State of the lesson:** it already covered every audit bullet (sections 3.10 to 3.18), so I added no teaching text. I practised those sections instead.
- **lab.md:** steps 14 to 19, offline with stand-ins. They cover the Client SDK router with cost from tokens, voting and parallel-guardrail failures, timeout and catch order, a deadline, idempotency, pass rates and paired gaps, time to first token, and tool testing. Each has optional live cost notes.
- **exercise.md:** Part 3 (`robust_router.py`) with a 31-check offline kit.
- **debug.md:** Part B, three planted faults.
- **solution.md:** Parts 4 and 5.
- **rubric.md:** M19 to M25, Q13 and Q14, and gap bullets under all four headings.
- **quiz.md:** Q14 to Q19.
- **interview.md:** Q8 to Q12, senior level.

**Not done:**
- Grep was disabled, so I did not read the 6.4 rows of `CODE_CHECK.md`. The folder's `code-check.md` reports no failures, so I made no fixes.
- `messages.parse` failure behaviour and the SDK `pattern` constraint stay unverified.

All files are in `/Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/`.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 6 of the 22 deepening Python blocks were py_compile only, not executed: lesson.md:782, 841, 889 and 935 (live Client SDK calls), lab.md:1471 (live timeout probe) and cheatsheet.md:102 (skeleton using an undefined client). The offline runs cover lab Steps 14 to 19, lesson.md:978, the exercise Part 3 check kit against the solution reference (31 of 31 passed), and the debug Part B scenarios as given and after the solution fixes. No live API call was made and no port was bound. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/code-check.md under "## Deepening run (2026-11-27)". Sample copies are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.4/runs/.
- Links checked: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python: matched. Retries up to two times (three attempts) on connection errors, timeouts, 408, 409, 429 and 5xx; x-should-retry and retry-after; max_retries default 2; 10-minute default timeout; timeouts retried twice; httpx2.Timeout; APITimeoutError as a subclass of APIConnectionError, holding the cause in __cause__; APIStatusError status_code/response; public _request_id; ValueError for non-streaming requests over about 10 minutes; httpx2 client required (TypeError); Usage(input_tokens=25, output_tokens=13) and count_tokens; @beta_tool and tool_runner; ANTHROPIC_LOG; aiohttp extra; Python 3.10+. https://platform.claude.com/docs/en/models/overview: matched. IDs claude-fable-5-2, claude-opus-5-5, claude-sonnet-5-5 and claude-haiku-5-5 at $8/$40, $4/$20, $2/$10 and 'From $0.10'/'From $0.50'; latency Moderate/Moderate/Fast/Fastest; default effort high/medium/high/medium; thinking Adaptive; Batch API 50% off; cache reads 10% (2.5% Fable 5.2, 5% Opus 5.5 and Sonnet 5.5); Haiku 'classification, extraction, and routing'; 'depends on prompt length, output length, and thinking effort'. https://www.anthropic.com/engineering/building-effective-agents: matched. 'aggregated programmatically'; 'requiring different vote thresholds to balance false positives and negatives'; routing examples naming Claude Haiku 4.5 and Sonnet 4.5; the guardrail example where one instance processes queries while another screens them; poka-yoke, absolute filepaths, 'junior developer' docstring, 'enough tokens to think'; stopping conditions. 'ReAct' and 'reflection' do not appear, as the lesson says. One wording gap remains from round 1: the lesson's 'measurably' should be the page's 'demonstrably' (item 2).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lab.md — Step 1, 'If something else happens' list (lines 205-209): This item is still open from round 1. The list covers error_max_turns, auth errors and a structured_output that is not a dict. It does not cover error_max_budget_usd. Every workflow step is capped at 0.10 USD on query(), which runs a full Claude Code loop, and nobody has measured what one step costs. A learner working alone who hits a budget stop at step 1 gets no guidance. FIX: Add a bullet: 'subtype: error_max_budget_usd: the 0.10 cap was too low for your SDK version or setup. Raise max_budget_usd in STEP_LIMITS (and AGENT_LIMITS if agent runs stop the same way), then rerun. cost_of still reports what this result spent.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/resources.md — Key fact 8; repeated in lesson.md section 1 (line 23), section 6 (line 1068) and section 7 (line 1144): The lesson says the article advises adding complexity 'only when it measurably improves outcomes' and cites it. The article's word is 'demonstrably', so 'measurably' is a paraphrase placed next to a citation as if it were the page's own wording. Flagged in round 1 and still not fixed. FIX: Use the page's word 'demonstrably' in fact 8 and in the three lesson sentences, or mark 'measurably' as the content team's paraphrase.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lab.md — Step 18 code comments, printed 'ttft=' label and the 'Why' paragraph; also solution.md Part 4 'Stream timing' bullet and cheatsheet.md line 124: Lesson 3.18 (added in the deepening) separates two measures: 'time to first event' (the first content_block_delta, which can be a thinking delta) and 'time to first visible text' (the first text_stream chunk). It tells the learner to label which one they report. Lab step 18, the solution and the cheatsheet still call the text_stream measure plain 'TTFT' or 'time to first token'. The new material and the older practice files disagree. FIX: In step 18, change the comment and the print label to 'first visible text' (for example `first_text=`), and change the 'Why' sentence to match. Make the same wording change in the solution.md Part 4 'Stream timing' bullet and in cheatsheet.md line 124.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/exercise.md — Part 3 intro paragraph (line 705): 'The check file was checked by reading only, not run.': This contradicts code-check.md (deepening run: check_part3.py ran against the reference answer, 31 of 31 passed) and solution.md Part 4, which says it was run. FIX: Change it to: 'The check kit was run against the reference answer on 2026-11-27 (31 of 31 passed; see code-check.md).'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md — Section 5, 'Voting and a parallel guardrail' code (`ask` and `vote`) and the bullets under it: `ask` only strips and lower-cases the reply. A live voter that answers 'Yes.' or 'No.' (with a full stop) is counted as `invalid`, so live votes can come back `no_majority` for a formatting reason, not a real disagreement. The lesson does not warn about this. The router section already recommends an enum through structured output, but voting does not get the same advice. FIX: Add one bullet: a trailing full stop or extra words make a vote `invalid`. Either strip punctuation before the tally, or have voters answer through structured output with an enum `yes`/`no` (as in 3.13). Keep the guardrail strict on purpose, because it fails closed.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lab.md — Cost paragraph at the top ('Calls this small should cost far less than their caps') and the step 11 cost note ('Real cost should be far lower'): These lines claim the cost will be low, but nothing backs them: the lab was never run and the price table was not applied to these calls. Flagged in round 1 and still not fixed. FIX: Reword to: 'We do not know the per-call cost. Step 1 prints it, so check that number before you run step 6 and later steps.'

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/resources.md. I added 41 key facts (42-82), plus setup facts, 3 code samples (F-H), versions, 8 resources, maturity, team advice and could-not-verify items. Every addition is headed "(added 2026-11, deepening)". I did not run any code.

Audit bullets:
- Workflow steps as plain Client SDK calls: VERIFIED (SDK page, models page, cost-tracking page).
- Voting aggregation and ties: PARTLY VERIFIED. Only the pattern descriptions are in docs. Tie and threshold rules are in section 7 as advice.
- Routing robustness: PARTLY VERIFIED. Cookbook `route` and enum structured output are verified. No official fallback or low-confidence rule exists.
- Parallel guardrails: PARTLY VERIFIED. Only the one-line description is in docs.
- ACI/tool design and ReAct: VERIFIED. Anthropic's page does not use the word ReAct; the term comes from the arXiv paper.
- Retries, backoff and per-step timeouts: VERIFIED for the Client SDK. The Agent SDK has no per-step timeout.
- Statistical rigour: PARTLY VERIFIED. One arXiv paper read through summaries; no official Anthropic source.
- Latency, TTFT vs wall clock: PARTLY VERIFIED. TTFT is defined and streaming events are verified. No Agent SDK TTFT field was found.
- Three patterns "fragments, shape only": VERIFIED. Cookbook code was read via a summarising tool, so quoted lines are not checked against the raw cells.
- Section 7 cookbook code unreadable: VERIFIED (now read, same caveat).

Other unconfirmed points: the Agent SDK `model` option with full IDs, the `claude-agent-sdk` version (not re-checked today), and the last 12,853 characters of the structured-outputs page.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/.

I closed every 6.4 audit bullet from resources.md facts 42-82:
- Client SDK workflow arm and a three-arm cost comparison
- Cookbook chain, parallel and route code
- Voting and ties, routing fallback, parallel guardrail
- Tool design (ACI) and ReAct
- Retries, timeouts and errors
- Statistics
- TTFT versus wall clock

New sections are 3.10-3.18, section 4 flow, six section 5 samples, and real-world, limits, mistakes 19-28, prompts 5-7 and sources. I replaced the "not covered" statements. code-check.md had no failures, so I made no code fixes.

Not verifiable, stated in the lesson:
- no official rule for vote ties or router thresholds
- agent TTFT, and the meaning of `duration_ms` versus `duration_api_ms`
- `messages.parse` behaviour on a validation failure
- whether a Pydantic `Literal` becomes `enum` in the schema
- the `@tool` handler return shape
- the Agent SDK `model` option with full IDs

None of the new code was run.

Grep was disabled, so I read DEPTH_AUDIT.md by line ranges.
- Practice Builder: Extended all seven 6.4 practice files. Nothing was run, and the new expected outputs were worked out by hand. lesson.md and resources.md were not edited.

- **State of the lesson:** it already covered every audit bullet (sections 3.10 to 3.18), so I added no teaching text. I practised those sections instead.
- **lab.md:** steps 14 to 19, offline with stand-ins. They cover the Client SDK router with cost from tokens, voting and parallel-guardrail failures, timeout and catch order, a deadline, idempotency, pass rates and paired gaps, time to first token, and tool testing. Each has optional live cost notes.
- **exercise.md:** Part 3 (`robust_router.py`) with a 31-check offline kit.
- **debug.md:** Part B, three planted faults.
- **solution.md:** Parts 4 and 5.
- **rubric.md:** M19 to M25, Q13 and Q14, and gap bullets under all four headings.
- **quiz.md:** Q14 to Q19.
- **interview.md:** Q8 to Q12, senior level.

**Not done:**
- Grep was disabled, so I did not read the 6.4 rows of `CODE_CHECK.md`. The folder's `code-check.md` reports no failures, so I made no fixes.
- `messages.parse` failure behaviour and the SDK `pattern` constraint stay unverified.

All files are in `/Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/`.


- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://www.anthropic.com/engineering/building-effective-agents (matched; workflow and agent definitions, chaining trade-off, routing, evaluator-optimizer criteria, agent cost and compounding errors, single call with retrieval, all confirmed; only 'measurably' differs from the page's 'demonstrably'). https://code.claude.com/docs/en/agent-sdk/cost-tracking (matched; estimates not billing, usage vs total_cost_usd with subagents, None check, error results carry cost, independent calls add up, resumed sessions include earlier spend, automatic caching and cache keys, error_max_budget_usd usage omission). https://code.claude.com/docs/en/agent-sdk/structured-outputs (matched; failure is is_error true or structured_output absent even when subtype is success, StructuredOutput tool, draft-07, format not enforced, Pydantic model_json_schema, error_max_structured_output_retries). Also opened https://code.claude.com/docs/en/agent-sdk/python (matched; max_budget_usd, allowed_tools, new session per query, AgentDefinition camelCase TypeError, subtype values) and https://code.claude.com/docs/en/agent-sdk/quickstart (matched; tools vs allowedTools, .env not loaded, Not logged in text).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lab.md — Step 1, 'If something else happens' list: It handles error_max_turns, auth errors and a non-dict structured_output, but not error_max_budget_usd. Each workflow step is capped at 0.10 USD, and the lab admits the real cost of a step on query() was never measured. Each query() call runs the full Claude Code loop, so a budget stop on step 1 is plausible. A learner who hits it has no guidance. FIX: Add a bullet: if subtype is error_max_budget_usd, the cap was too low for this SDK version. Raise max_budget_usd in STEP_LIMITS (and AGENT_LIMITS), then rerun. Remind the learner that cost_of still reports the spend on that result.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/resources.md — Key fact 13 and section 8 ('permission_mode one-line meanings were not on the pages read'): The Python reference page does give a one-line comment for each permission_mode value (for example dontAsk = 'Deny calls that would otherwise prompt', auto = 'A model classifier reviews actions'). The note is stale, and lesson.md section 10 repeats it as 'not verified'. FIX: Record the meanings from the PermissionMode Literal on https://code.claude.com/docs/en/agent-sdk/python, or keep deferring to 6.1 and drop the claim that the page lacks them.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/resources.md — Key fact 8 (also lesson.md section 1 and section 7, and interview.md Q1): It says the article advises adding complexity 'only when it measurably improves outcomes'. The article's words are 'only when it demonstrably improves outcomes' and 'only increasing complexity when needed'. 'Measurably' is not on the page. It is a paraphrase placed next to a citation, and not marked as one. FIX: Use the article's wording ('demonstrably improves outcomes'), or mark 'measurably' as the content team's paraphrase.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md — Section 4, 'One honest caveat about this design': Both versions run on query(), so every 'fixed' step is a full Claude Code agent loop with its default system prompt and tools. Cost and speed differences may then reflect that overhead more than the pattern. The lesson admits this and tells the learner to read num_turns. It gives no way to run a leaner baseline, so the outcome 'compare on cost' rests on a confounded workflow. FIX: Add one sentence in the lab's Finish notes or lesson section 7 telling the learner to state this confound in the 6.5 decision record and not to generalise the result. Optionally point to the client-SDK route (2.2) as the clean baseline.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md — Section 2, Prerequisites (6.1 bullet): It says the learner 'must also know the permission modes from 6.1'. Nothing in the lesson, lab, exercise or debug task uses permission_mode, so this adds an unnecessary prerequisite. FIX: Remove the permission-modes sentence, or say that this topic does not set permission_mode.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lab.md — Cost paragraph: 'Calls this small should cost far less than their caps': The sentence is unsupported. No price table was checked and no run was made. The lab says so in the next clause, but the 'far less' framing can mislead. FIX: Reword to: 'We do not know the per-call cost; step 1 prints it, so check that number before running steps 6 and later.'

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/resources.md with all 8 sections and 26 key facts.

Could not verify:
- A full model ID for the Agent SDK. Only the alias "sonnet" appeared, and the pricing page was not opened.
- The last 65,705 characters of the Python SDK reference.
- The one-line meanings of the permission_mode values.
- The cookbook notebook code (chain, parallel, route). Only the directory listing was readable.
- The PyPI version (claude-agent-sdk 0.2.189) came from a tool summary, not the raw page.
- The anthropic package version was not re-checked.
- No code was run.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md

Missing from brief (not filled from memory): cookbook pattern code; full model ID and pricing; `permission_mode` meanings; exact form of `tools` and how to give a step zero tools; client-SDK workflow code.

Unsure: Parts 2-3 and the routing/parallel/checker fragments are team-written on reference code B/C, and several samples slightly exceed 40 lines. Turn count with `output_format` (`max_turns=3` is a guess), budget values, `structured_output` being a dict, and the agent's working directory for `ticket.txt` are unverified. Both versions use `query()`, so workflow steps still run the SDK loop.

- Practice Builder: Wrote exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/. lab.md already existed from an earlier pass. I kept it unchanged and did not re-check it.

The exercise and debug task run offline with a fake runner, so they cost nothing. The exercise has one optional real run that costs under 1 USD worst case.

Not done: nothing was run. The model ID, tool restriction and permission-mode details that resources.md could not verify are still unverified. review.md was left alone.
