# 2.5 Interview questions — streaming

Five questions an interviewer may ask for an agent engineering role. They map to JD line R1 (design and develop agents on the Claude API). (added 2026-11, deepening) Four senior-level questions (6 to 9) follow question 5.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my release-check agent I ..." is stronger than a general statement.

---

## Question 1 — Walk me through what your code receives when it streams a response that contains a tool call

*The interviewer may ask you to write the events on a whiteboard.*

**A strong answer contains**

- The response arrives as server-sent events, in a fixed flow: `message_start`, then for each content block a start, some deltas and a stop, then `message_delta` with the `stop_reason`, then `message_stop`.
- Each block event has an `index`, the block's position in the final `content` list. A typical tool turn is a `text` block at index 0 and a `tool_use` block at index 1.
- The `tool_use` block arrives in three stages. The start event has the `id` and the `name`, and an empty `input` placeholder. Then `input_json_delta` events carry `partial_json` string fragments. Then the block stops.
- A fragment is not valid JSON on its own. You accumulate the strings and parse once at `content_block_stop`, with the parse guarded. Or you let the SDK helper do it and read `get_final_message()`.
- The turn ends with `stop_reason` `"tool_use"`. Nothing has been run.
- `ping` events and unknown event types may appear, and the code ignores them.

**A common weak answer**

"You get the tokens one at a time and then the tool call at the end." This treats the stream as text only. It misses that the tool call is itself streamed in fragments, that its name is known early, and that the input cannot be parsed until the block stops.

---

## Question 2 — You already had a working agent loop. What changed when you made it stream, and what stayed the same?

**A strong answer contains**

- What changed: the call. `client.messages.create(...)` became `with client.messages.stream(...) as stream`, with a loop over events for display, and `stream.get_final_message()` for the complete response.
- What stayed the same: everything after that. If `stop_reason` is `"tool_use"`, your code runs each tool, appends the assistant content unchanged, appends one user message of `tool_result` blocks, and streams the next turn. The API does not run tools because the response was streamed.
- The assistant message comes from the final message's `content`, not from the text you printed. Rebuilding it from printed text loses the `tool_use` blocks and the next request fails.
- The turn cap stays. Streaming does not make a loop end.
- What got harder: a stream can fail halfway, after part of the answer is on screen. A non-streamed call either returns or raises.
- A concrete detail from your own code, such as where `get_final_message()` is called and why it is inside the `with` block.

**A common weak answer**

"I set stream to true and printed the chunks." It says nothing about tool calls, the final message or the history. It suggests a chat demo, not an agent.

---

## Question 3 — A stream dies halfway through an answer. What does your code do?

**A strong answer contains**

- Three different failures: before the stream starts (normal errors), an error event after it starts, and a dropped connection with no error event at all.
- The trap in the second case: the API has already returned 200, so the exception is an `APIStatusError` with a status of 200 or none. You decide from the error's `type`, such as `overloaded_error`, not from the status code.
- The SDK does not retry after a stream has started. Any retry is your code, and it needs a limit.
- The recovery pattern: capture the partial text, send a new request that contains it with an instruction to continue, and resume streaming. For Claude 4.6 and later the partial text goes in a user message. For 4.5 and earlier it goes in an assistant message. So you check which model you run.
- The limit that matters for agents: tool use and thinking blocks cannot be partially recovered. You can resume only from the most recent text block. An interrupted tool call is requested again.
- The user's side: the text already shown stays on screen, and a status line says the stream was interrupted.

**A common weak answer**

"I'd wrap it in a try/except and retry on 529." The status check never matches in the middle of a stream. The answer also retries the whole turn without thinking about the half-answer the user has already read, or about a tool call that was cut off.

---

## Question 4 — When would you not stream? And when you do, which form do you pick?

**A strong answer contains**

- Do not stream when nobody is watching and `max_tokens` is small. A batch job gains nothing from progress output, and the non-streamed call has simpler error handling.
- Stream even with nobody watching when `max_tokens` is large, because the SDK requires streaming for such requests to avoid HTTP timeouts. Then use `get_final_message()` alone and skip the event handling.
- The helper `client.messages.stream(...)`: events, helper events and an accumulated final message. The trade-off is that it holds the message in memory.
- `client.messages.create(..., stream=True)`: raw events and less memory. The trade-off is that you accumulate text and tool input yourself.
- Fine-grained tool streaming (`eager_input_streaming` on a tool): it cuts the wait for the first fragment of a large parameter by skipping server-side buffering and validation. The trade-off is that you may receive partial or invalid JSON, so you guard the parse, check `stop_reason`, and can reply with an `is_error` tool result that carries the invalid input.
- A maturity note: basic streaming is established. Fine-grained tool streaming is documented as stable, but its output can be invalid, so treat it with care and turn it on only where a large parameter makes the wait hurt.

**A common weak answer**

"Always stream, it's a better user experience." This ignores jobs with no user, the extra failure modes, and the fact that there is more than one way to stream. A second weak answer names fine-grained streaming as "faster" without the cost.

---

## Question 5 — Design the progress display for an agent that takes thirty seconds and several tool rounds. What does the user see, and what do you keep off the screen?

**A strong answer contains**

- Text deltas printed as they arrive, flushed at once, so the answer grows on the screen.
- A status line when a `tool_use` block starts, which is the earliest moment the name is known, and a second line when the tool returns: done or failed. A user who sees only "calling..." cannot tell a slow tool from a broken one.
- The tool name only. Raw `partial_json` fragments are noise to an end user. The parsed input as it builds up is available from the helper, and is worth showing only when the user gains from seeing a parameter early.
- Every ending is visible: finished, cut off by `max_tokens`, stopped by the turn cap, or interrupted. On screen a cut-off answer looks like a finished one unless you say so.
- Robustness: ignore `ping` and unknown event types. Do not assume every block has deltas, because some blocks arrive whole, such as server tool results.
- When async matters: a user interface that must stay responsive, or several streams at once. Then use the async client with `async with` and `async for`, put a timeout around the stream, and do not print while holding a lock. For a command-line script the sync helper is enough.
- An example from your own code, such as passing the output function into the loop so that progress can be tested.

**A common weak answer**

"I'd show a spinner while it works and then print the answer." That is the non-streamed experience with decoration. It uses none of what the stream tells you: the text as it is written, which tool is running, and whether it worked. The opposite weak answer is "I'd print every event", which fills the screen with JSON fragments.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are harder. Interviewers for a senior agent role ask them to see whether you have run streaming in production, not only in a demo. Where the docs say nothing, a strong answer says so plainly.

## Question 6 — Design the path from a Claude stream to a browser. What do you build, what do you refuse to do, and what do you not know?

**A strong answer contains**

- The key stays on the server. The browser calls your endpoint, which calls Claude and relays progress. Your own small event set (`text`, `tool_start`, `tool_done`, `progress`, `error`, `done`), not raw Anthropic events, so the browser does not depend on Anthropic's event names or see tool input.
- Why SSE for one-way output: plain HTTP, built-in reconnect. WebSocket only when the browser must send messages mid-run, such as a Stop button. WebSocket has no backpressure per MDN.
- The wire format: `text/event-stream`, `event:` and `data:` lines, a blank line between messages, comment lines starting with a colon as keep-alives (about every 15 seconds, while a tool runs and the model is silent). sse-starlette pings every 15 s by default (`ping=0` disables); its README says you must add `X-Accel-Buffering: no` yourself behind Nginx.
- Terminal event: always `done` (or `error`), because `EventSource` reconnects when a connection closes and would run the request again. Close in the handler.
- Cancel on disconnect: leave the `async with` to cancel the upstream stream, re-raise `CancelledError` after clean-up, and log in `finally` to prove it works.
- Connection limits: 6 per browser and domain without HTTP/2.
- What is not known, said plainly: billing for a cancelled stream is undocumented in the pages read, plain FastAPI `StreamingResponse` disconnect behaviour was not verified, and whether `EventSource` sends `Last-Event-ID` was not verified. The relay design is the content team's judgement, not an Anthropic recommendation.
- Backpressure: slow work outside the read loop through a bounded queue, and coalescing 20 to 50 ms of text per message when the UI cannot keep up.

**A common weak answer**

"I'd just pass Anthropic's events straight through a WebSocket." It leaks raw events, picks the transport with no reason, has no keep-alive, no terminal event, no cancel path, and no mention of buffering proxies.

---

## Question 7 — How do you measure and report the latency of a streaming agent?

**A strong answer contains**

- Definitions from Anthropic's latency page: time to first token runs from when the prompt was sent, and it matters most when streaming. Baseline latency is a separate term.
- The honest limit: the docs give no tokens-per-second formula and no SDK timing field. You build the measure from a clock (`time.perf_counter()` taken before the request) plus `usage.output_tokens` from the final message. Say it is your own method.
- Two timestamps: first `content_block_start` (anything produced) and first `text` (what the user sees). With thinking on these differ, and output tokens include thinking tokens.
- Chunks arrive in bursts with thinking on, so inter-chunk gaps are not a speed measure.
- A tool loop has several first-token times, one per turn: log per turn and sum.
- Report the median and p95 over many runs, never one number. A p95 from five runs is just the maximum. Log the request ID with each measurement so a slow run can be traced. `_request_id` is documented on create() responses. On a message from stream.get_final_message() it is unverified (lesson 3.10): check it in lab step 17, or read the request-id header through with_raw_response or with_streaming_response.
- Use the measured p95 to choose timeouts rather than guessing.
- An example from your own work: your fake-clock `measure_turn` in the exercise, with its expected numbers.

**A common weak answer**

"I print the time before and after and divide the tokens." It starts the clock at an unclear moment, ignores thinking and tool turns, reports one run, and never mentions that the formula is your own.

---

## Question 8 — A stream dies mid-turn in an agent that uses thinking and tools. Walk me through what happens and what you do.

**A strong answer contains**

- Three failures: before the stream starts (normal errors), an error event after it starts (HTTP 200 already sent, so an `APIStatusError` with status 200 or none, decided by `e.type`), and a dropped connection with no event, which `APIConnectionError` might not catch. A total-time guard (`asyncio.timeout`) is the safety net, and an SDK `read` timeout makes a stalled connection fail faster.
- The SDK does not retry after a stream has started, so the retry is yours, with a limit of one or two tries.
- Keep what the user saw. Decide the action from the last open block: text allows a continue prompt (user message with the partial text and the instruction for Claude 4.6 and later; assistant message for 4.5 and earlier); an open `tool_use` or `thinking` block cannot be partially recovered, so retry the whole turn. Never recover after a refusal: it arrives as `stop_reason: "refusal"` on a 200, so error-rate dashboards do not see it, and you reset context or use another model.
- The history rules: pass the assistant turn back with every `thinking` and `redacted_thinking` block whole. Use `get_final_message().content`, not a rebuilt list.
- If the stop was `max_tokens` or similar right after a tool call, the last block may be an interrupted progress-update block. Pass the turn back unchanged and add a `tool_result` for each `tool_use`.
- What is untested: the docs give steps but no code, and the exact message layout around the continue prompt was not confirmed. Say you would test it before relying on it.

**A common weak answer**

"Catch the error and retry the request." No distinction between the failure types, no limit, and no thought for half an answer on the screen, a cut-off tool call, thinking blocks or a refusal.

---

## Question 9 — Would you run a tool as soon as its block finishes streaming? Defend your answer.

**A strong answer contains**

- What the docs support: each block ends with `content_block_stop`, where the accumulated input is parsed. What they do not say: no page says you may run a tool before the message ends, so an early start is a judgement, not a documented feature.
- A conditional yes: only for read-only, idempotent tools, started with something like `asyncio.create_task`, while the model finishes other blocks. The saving is real: the turn ends when the slower of the model and the tool ends, not the sum.
- Still wait for `message_delta` before the next request: collect results and check `stop_reason == "tool_use"`.
- Never start a write tool early. A `max_tokens` cut-off or a refusal can still end the turn, and a side effect would come from a turn that never completed.
- Never run on input that failed to parse. With fine-grained tool streaming the input can be partial or invalid. Reply with the `INVALID_JSON` tool result.
- Cancel started tasks that turn out unused.
- Test it: compare end-to-end time with and without early start, using the median over many runs.
- Compare with the alternative: the tool runner (beta) runs the loop for you, but the docs say to use the manual loop for approval, custom logging or conditional execution, which is exactly this situation.

**A common weak answer**

"Yes, always, it is faster." No distinction between read and write tools, no wait for `message_delta`, no mention of invalid input, and presenting the early start as an official feature.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
