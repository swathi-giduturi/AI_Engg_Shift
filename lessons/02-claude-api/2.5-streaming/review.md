# Review — 2.5 Streaming

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 19 run, 13 passed, 2 reported failures before fixes; not run: 4 blocks, py_compile only: lesson.md L472 (FastAPI relay; fastapi not installed in venv, needs live API key), lesson.md L519 (TTFT fragment; undefined client/MODEL, live API), lesson.md L665 (tool runner stream; live API, claude-opus-5-5, calculate_sum undefined), lab.md L884 (Step 17 TTFT; five live requests on claude-haiku-5-5). Also: no failure-named blocks existed because code-check.md did not exist before this run; it was created at /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/code-check.md with the section "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.5/run-2026-11-27/. Two fix-applied copies also passed (solution L543 and L551 applied to buggy_relay copies), not counted in the 19.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/streaming: MATCHED. Checked: the four-step event flow; blocks that arrive with no deltas (redacted_thinking, web_search_tool_result, fallback); cumulative usage in message_delta; message_start usage with input_tokens and output_tokens; large max_tokens needing streaming to avoid HTTP timeouts; the recovery steps for 4.5 and earlier and for 4.6 and later, with the exact sample prompt; 'Tool use and thinking blocks cannot be partially recovered'. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals: MATCHED. Checked: stop_reason 'refusal' with stop_details on message_delta; category and explanation can be null; HTTP 200 not seen by error-rate monitoring; reset context or retry on another model; same-model resend usually refused again; reasoning_extraction exception; server-side fallback and fallback credit named; usage still provided and billing depends on timing and category. https://fastapi.tiangolo.com/advanced/websockets/: MATCHED. Checked: @app.websocket('/ws') with async def websocket_endpoint(websocket: WebSocket); accept, receive_text and send_text; receive_text raises WebSocketDisconnect, imported from fastapi; send_json not named; in-memory single-process list and the encode/broadcaster tip.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/solution.md — Part D, D.2, last sentence: The sentence 'the sse-starlette README says the same for its disconnect case' credits the README with a statement it does not make. resources.md fact 34 says the README's robust_stream example catches CancelledError and re-raises it, and that 'the README does not state this in prose'. So this is a page-attribution error. FIX: Reword to: 'and the sse-starlette README's disconnect example (robust_stream) catches CancelledError, cleans up and re-raises it.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/cheatsheet.md — Line 166 (sse-starlette) and line 159 (TTFT): Line 166 gives 'client disconnect raises asyncio.CancelledError in the generator' as documented library behaviour. Fact 34 sources it only to an example comment in the README. Line 159 says 'log `_request_id`' with no caveat, but lesson 3.10, Part 5 and fact 45 mark `_request_id` on a get_final_message() result as unverified. FIX: Line 166: 'the README's example catches CancelledError on disconnect, cleans up and re-raises'. Line 159: 'log the request ID (`_request_id` is documented on create() only; unverified on a streamed message, see lesson 3.10)'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/quiz.md — Answer 15, second sentence: The answer says 'modified or missing thinking is rejected with a 400'. resources.md fact 46 supports a 400 only for modified blocks. For dropped redacted_thinking it says only that it 'silently drops' the block and 'breaks the protocol'. The answer adds a claim the source does not make. FIX: Change to 'modified thinking blocks are rejected with a 400, and dropping redacted_thinking breaks the protocol (thinking page)'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lesson.md — Section 3.12, 'Two caveats' paragraph (also resources.md fact 41): Both caveats are still marked 'not re-read in this edit, so confirm them on the page'. This review opened the page and confirmed them word for word: 'Re-sending a refused request to the same model usually results in another refusal', and 'A reasoning_extraction refusal is an exception: change the prompt instead of retrying on another model'. The hedge is now out of date, which makes verified facts look shaky. The page also says that Claude Haiku 5.5 has no server-side fallback and that its refusals carry no fallback credit. This matters because the lab model is claude-haiku-5-5. FIX: Remove the 'not re-read' hedge in lesson 3.12 and fact 41, and quote the two sentences. Optionally add one line: Haiku 5.5 (the lab model) has no server-side fallback, so its retry must be built in the client.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/resources.md. I added key facts 30-68, setup facts, reference code D-G, versions, 7 resource rows, maturity, team advice and could-not-verify items, each marked "(added 2026-11, deepening)". Existing facts are kept. I corrected two "could not verify" lines that the new facts contradict. No code was run.

Audit bullets:
- Relay to web front-end (SSE endpoint, WebSockets): PARTLY VERIFIED. MDN, FastAPI and the sse-starlette README are covered, but plain FastAPI `StreamingResponse` is not. Anthropic documents no relay pattern, so the relay design is team advice.
- Cancel on client disconnect: PARTLY VERIFIED. `stream.close()`, context-manager exit and asyncio cancellation are verified. Billing for cancelled streams is NOT VERIFIED.
- Measuring TTFT and tokens/sec: PARTLY VERIFIED. The TTFT definition is verified; there is no official tokens/sec method.
- Streaming thinking within the loop: VERIFIED.
- `citations_delta`: VERIFIED. Only the `char_location` and `content_block_location` shapes were read.
- Start tool execution at `content_block_stop`: PARTLY VERIFIED. The event mechanics are verified; "run early" is team advice.
- Backpressure and buffering: PARTLY VERIFIED. Proxy buffering and WebSocket no-backpressure are verified; API-to-SDK backpressure is NOT VERIFIED.
- Async section depth: VERIFIED.
- Stream timeout without code: VERIFIED for the SDK timeouts, retries and `asyncio.timeout`; the combined stream-timeout code is untested team advice.
- Interrupted-stream recovery in steps only: PARTLY VERIFIED. The official steps are confirmed; the docs give no code, so the recovery code is untested team advice.
- Lesson Builder: Deepened 2.5 streaming. Files edited: lessons/02-claude-api/2.5-streaming/lesson.md and cheatsheet.md (absolute paths under /Users/coschool/Documents/Agentic_AI_engg/).

All 6 missing subtopics and both shallow items are covered. Added: sections 3.8-3.12, a relay diagram, Parts 4-6 code, a tool-runner section, mistakes 13-20 and explain-it-back prompts 4-6. Replaced "not verified" notes where resources.md now has the answer.

Code-check fix: the async snippet (flagged in CODE_CHECK.md) is now wrapped in `async def main()` with `asyncio.run`. code-check.md does not exist. Grep was disabled, so I read the audit and CODE_CHECK.md by line ranges.

Still unverified (listed in lesson): billing for cancelled streams, the message layout for recovery, `Last-Event-ID` on reconnect, tokens/sec formula, and the early tool start. No code was run.
- Practice Builder: Files changed in `/Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/`: `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `rubric.md`, `quiz.md`, `interview.md`. None of the new code was run.

- **Lab:** steps 13–20 are new. Steps 13–19 run offline. Step 20 is optional and costs very little.
- **Exercise:** Part B adds `relay.py` and a 32-check offline kit.
- **Debug:** a fourth fault, a relay that swallows `CancelledError`.
- **Solution and rubric:** new Parts C and D, and rubric section 4.
- **Quiz and interview:** 5 new quiz questions and 4 new senior interview questions.

I could not locate the "2.5" section of `DEPTH_AUDIT.md`, because Grep was disabled and I read only its first 250 lines. I worked from the already-deepened `lesson.md` instead. `code-check.md` does not exist. The one `CODE_CHECK.md` row for 2.5 concerns `lesson.md`, which I may not edit, and the lesson already has the wrapper.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 19 run, 13 passed, 2 reported failures before fixes; not run: 4 blocks, py_compile only: lesson.md L472 (FastAPI relay; fastapi not installed in venv, needs live API key), lesson.md L519 (TTFT fragment; undefined client/MODEL, live API), lesson.md L665 (tool runner stream; live API, claude-opus-5-5, calculate_sum undefined), lab.md L884 (Step 17 TTFT; five live requests on claude-haiku-5-5). Also: no failure-named blocks existed because code-check.md did not exist before this run; it was created at /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/code-check.md with the section "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.5/run-2026-11-27/. Two fix-applied copies also passed (solution L543 and L551 applied to buggy_relay copies), not counted in the 19.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/thinking: matched. Checked: display "updates" with beta header thinking-display-updates-2026-08-18; the progress-update model list (Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1, Opus 5.5, Sonnet 5.5, Fable 5); "expect a pause of several seconds"; the exact interrupted text; between_tools on Sonnet 5.5 only with a 400 at xhigh/max; the SDK requiring streaming above 21,333 max_tokens as a client-side check; use get_final_message "instead of concatenating deltas yourself"; the redacted_thinking filter warning; the keep-all model list; forced tool use rejected on Opus 5.5, Sonnet 5.5, Fable/Mythos 5.2 and 5.1. https://platform.claude.com/docs/en/build-with-claude/citations: matched. The citations_delta sentence is verbatim, content_block_location and page_location exist, and "Claude can't cite images, so it can't cite a PDF that is a scan". https://fastapi.tiangolo.com/tutorial/server-sent-events/: matched. Checked: "Added in FastAPI 0.135.0"; data always JSON-encoded; raw_data and mutual exclusivity; 15 s keep-alive ping; Cache-Control: no-cache; X-Accel-Buffering: no; ServerSentEvent example identical. Extra spot-check, https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python: matched (httpx2 backend, TypeError for an httpx client, 10-minute default timeout, httpx2.Timeout example, APITimeoutError, retries, _request_id on create() only, with_streaming_response with request-id, less memory with create(stream=True), ValueError over about 10 minutes, TCP keep-alive, ANTHROPIC_LOG, aiohttp).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lesson.md — Section 2 Prerequisites, 1.4 bullet: The old text says async (1.4) is needed 'only for the async version in section 6' and that 'the main example is ordinary (synchronous) code'. The added material contradicts this: the WebSocket sketch in section 4, Parts 4 and 6, lab steps 14 to 16 and 18, and all of exercise Part B are async (asyncio.Task, create_task, cancel, asyncio.timeout, async generators). FIX: Change the sentence to say that async from 1.4 (tasks, cancel, CancelledError, asyncio.timeout) is needed for section 6, the section 4 WebSocket sketch, Parts 4 and 6, lab steps 11 and 14 to 18, and exercise Part B, and that Parts 1 to 3 are synchronous.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lesson.md — Section 3.10 last paragraph and Part 5 last bullet: The lesson calls `with client.messages.with_streaming_response.create(...)` 'the documented way to see the ID on a streamed call'. The Python SDK page presents with_streaming_response as streaming the raw HTTP response body, read with iter_lines and similar methods. It is not the messages.stream helper and does not give helper events or get_final_message(). A learner could take it as a drop-in replacement for messages.stream. FIX: Reword: 'For the request-id header, the Python SDK page shows .with_streaming_response.create(...) with response.headers.get("request-id"). That streams the raw HTTP body (iter_lines), not the messages.stream helper events, so it is a separate route.' Make the same change to resources.md fact 45.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/quiz.md — Answer 13 (also interview.md Question 7, sixth bullet): Both say 'log the request ID (`_request_id`)' as if that is reliable. The lesson (3.10, Part 5) and resources.md fact 45 mark `_request_id` on the message returned by get_final_message() as unverified. FIX: Add 'documented on create() responses; unverified on a streamed message, see lesson 3.10' to both answers.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/interview.md — Question 6, third bullet: 'sse-starlette does the same with a default of 15 s' says sse-starlette also sets X-Accel-Buffering: no. resources.md fact 34 only says its README advises adding that header for Nginx. It does not say the library sets it. FIX: Change to 'sse-starlette pings every 15 s by default; its README says to add X-Accel-Buffering: no behind Nginx.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lesson.md — Section 3.8 (adaptive thinking, effort, keep-all) and sections 3.12/4 (EventSource, Nginx, proxy): Several terms are used without a definition: 'adaptive thinking', 'effort high/xhigh/max' and 'keep-all models' in 3.8, and 'EventSource' (first in the section 4 diagram) and 'Nginx'/'proxy' (first in 3.12). The 'Terms used from here on' block does not cover them, and thinking is said to be a later topic. FIX: Add one-line definitions to the Terms block or at first use. EventSource: the browser's built-in JavaScript object for reading an SSE stream. Proxy/Nginx: a server that sits between the browser and your app and may buffer responses. Adaptive thinking and effort: request settings that control how much the model thinks, covered in the thinking topic. Keep-all: models that keep earlier turns' thinking in context.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/resources.md. I added key facts 30-68, setup facts, reference code D-G, versions, 7 resource rows, maturity, team advice and could-not-verify items, each marked "(added 2026-11, deepening)". Existing facts are kept. I corrected two "could not verify" lines that the new facts contradict. No code was run.

Audit bullets:
- Relay to web front-end (SSE endpoint, WebSockets): PARTLY VERIFIED. MDN, FastAPI and the sse-starlette README are covered, but plain FastAPI `StreamingResponse` is not. Anthropic documents no relay pattern, so the relay design is team advice.
- Cancel on client disconnect: PARTLY VERIFIED. `stream.close()`, context-manager exit and asyncio cancellation are verified. Billing for cancelled streams is NOT VERIFIED.
- Measuring TTFT and tokens/sec: PARTLY VERIFIED. The TTFT definition is verified; there is no official tokens/sec method.
- Streaming thinking within the loop: VERIFIED.
- `citations_delta`: VERIFIED. Only the `char_location` and `content_block_location` shapes were read.
- Start tool execution at `content_block_stop`: PARTLY VERIFIED. The event mechanics are verified; "run early" is team advice.
- Backpressure and buffering: PARTLY VERIFIED. Proxy buffering and WebSocket no-backpressure are verified; API-to-SDK backpressure is NOT VERIFIED.
- Async section depth: VERIFIED.
- Stream timeout without code: VERIFIED for the SDK timeouts, retries and `asyncio.timeout`; the combined stream-timeout code is untested team advice.
- Interrupted-stream recovery in steps only: PARTLY VERIFIED. The official steps are confirmed; the docs give no code, so the recovery code is untested team advice.
- Lesson Builder: Deepened 2.5 streaming. Files edited: lessons/02-claude-api/2.5-streaming/lesson.md and cheatsheet.md (absolute paths under /Users/coschool/Documents/Agentic_AI_engg/).

All 6 missing subtopics and both shallow items are covered. Added: sections 3.8-3.12, a relay diagram, Parts 4-6 code, a tool-runner section, mistakes 13-20 and explain-it-back prompts 4-6. Replaced "not verified" notes where resources.md now has the answer.

Code-check fix: the async snippet (flagged in CODE_CHECK.md) is now wrapped in `async def main()` with `asyncio.run`. code-check.md does not exist. Grep was disabled, so I read the audit and CODE_CHECK.md by line ranges.

Still unverified (listed in lesson): billing for cancelled streams, the message layout for recovery, `Last-Event-ID` on reconnect, tokens/sec formula, and the early tool start. No code was run.
- Practice Builder: Files changed in `/Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/`: `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `rubric.md`, `quiz.md`, `interview.md`. None of the new code was run.

- **Lab:** steps 13–20 are new. Steps 13–19 run offline. Step 20 is optional and costs very little.
- **Exercise:** Part B adds `relay.py` and a 32-check offline kit.
- **Debug:** a fourth fault, a relay that swallows `CancelledError`.
- **Solution and rubric:** new Parts C and D, and rubric section 4.
- **Quiz and interview:** 5 new quiz questions and 4 new senior interview questions.

I could not locate the "2.5" section of `DEPTH_AUDIT.md`, because Grep was disabled and I read only its first 250 lines. I worked from the already-deepened `lesson.md` instead. `code-check.md` does not exist. The one `CODE_CHECK.md` row for 2.5 concerns `lesson.md`, which I may not edit, and the lesson already has the wrapper.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/streaming matched (SSE flow, cumulative usage, large max_tokens needs streaming, 4.6 recovery wording, tool_use and thinking blocks not recoverable, ping, key and value buffering, model list). https://platform.claude.com/docs/en/api/handle-errors matched (200 already returned, SDK does not retry, APIStatusError with e.type and e.api_message, connection drop gives no error event and may not be caught). https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming matched (eager_input_streaming, accumulation contract, empty input placeholder, INVALID_JSON wrapper, max_tokens guidance, Python sample identical).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lesson.md — Section 6, 'Errors in the middle of a stream', case 2 (also resources.md fact 22): The lesson says 'With the SDK you do not see that event.' The handle-errors page says 'Every error event reaches you as APIStatusError'. The SDK turns the error event into an exception. The page does not say the event is invisible. The sentence attributes to the page something it does not say. FIX: Reword to 'The SDK raises the error event as an APIStatusError, so your reading code gets an exception rather than an event object.' Make the same change to resources.md fact 22.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lab.md — Step 0, item 1 (Python 3.11 needed for asyncio.timeout): The 3.11 requirement is not in this topic's resources.md. It is sourced only in the 1.4 lesson. Under the 'every claim has a source in resources.md' rule this is an unsourced claim here. FIX: Add a line to resources.md (Setup facts) citing the Python asyncio-task docs, as 1.4 does. Alternatively cite 'see the Python version note in topic 1.4' in the lab.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/exercise.md — R6 table (refusal, max_tokens stop reasons): The exercise requires handling the 'refusal' stop reason. resources.md for 2.5 never mentions 'refusal'. It is taught only in 2.2, and lesson.md section 7 has no pointer to it. FIX: Add one line to lesson.md section 7 or the exercise saying the stop reasons max_tokens and refusal come from 2.2 section 3 (stop reason table). Add the 2.2 source reference to resources.md.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lab.md — Step 2 'You should see' and 'Why' (text events equal content_block_delta count): The claim that the helper 'text' event count equals the raw text_delta count is the content team's inference, not stated in resources.md. It is stated as fact, and the exercise's 'no doubling' check relies on it. FIX: Label it 'expected, confirm in your output', or add a note to resources.md that it is unverified. The step already asks the learner to look at the counts.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/exercise.md — Check kit 'Pass mark' troubleshooting list: The list of error messages tells the learner the cause and fix for each common fault (for example 'means your except does not catch the mid-stream error'). This gives away some of the thinking the exercise should test. It is not a full answer leak. FIX: Keep the messages, but shorten each to the symptom and point to the lesson section. For example 'see lesson section 8, mistake 7' instead of explaining the cause.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/exercise.md — Check kit part 1, SimulatedStreamError: The fake error subclasses anthropic.APIStatusError and bypasses its __init__. The review record says it was not confirmed to construct cleanly on SDK 2.14.0. The lab and exercise state this and ask the learner to verify. Nothing was run, so the offline route is untested. FIX: Before release, run fake_stream.py, check_offline.py and repro.py 1/2/3 once against the current SDK. Then update the 'Not run' lines.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/resources.md with 29 key facts and all 8 sections. No notes in TOPICS.md name 2.5. Could not verify: no code was run. The Python helpers page and the PyPI page were read as summaries, not raw. Pricing, the SDK's streaming timeout threshold and the 4.5-and-earlier recovery code were not checked. I did not read the 2.2 or 1.4 lesson.md files. Fact 27 and the section 7 advice are my own conclusions, not docs statements.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/lesson.md

Missing from brief (left out or flagged, not filled from memory): timeout-around-stream code; exact max_tokens threshold that forces streaming; pricing; recovery sample for Claude 4.5 and earlier; 1.4 lesson.md does not exist yet, so names could not be matched.

Unsure:
- `anthropic.APIStatusError` import path is assumed (brief gives the class name only); flagged in the lesson.
- Part 2 mixes the helper `text` event with raw `content_block_start` in one loop; no single brief sample shows both together.
- No code run.
- Practice Builder: No files written. All seven practice files already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.5-streaming/ (lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md). I checked them by reading against lesson.md, resources.md and the 2.2 and 1.4 lessons, and traced the offline check kit and debug scenarios by hand. I found no defects, so I left them unchanged rather than overwrite existing work.

Could not do from inputs: run any code. Still unverified: the `anthropic.APIStatusError` import path, and whether the fake's subclass of it constructs cleanly on SDK 2.14.0.
