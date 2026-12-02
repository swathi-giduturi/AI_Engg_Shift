# Resource brief: 2.5 Streaming

Outcome: stream a response that includes tool calls and show progress to a user. Prerequisites: 2.2, 1.4. JD: R1. Brief built 2026-11-25.

Reading note: pages were read through the WebFetch tool (processed output). The streaming page, fine-grained page and handle-errors page were returned in full. The Python helpers page was returned as a summary with quoted parts. No notes in "Notes for the content team" name topic 2.5; the general note applies: any topic that calls a model has a small cost (say so at the top of the lab).

## 1. Key facts

1. Set `"stream": true` when creating a Message to receive the response incrementally as server-sent events (SSE). https://platform.claude.com/docs/en/build-with-claude/streaming
2. Python SDK helper: `with client.messages.stream(max_tokens=..., messages=[...], model=...) as stream:` then `for text in stream.text_stream: print(text, end="", flush=True)`. The Python SDK supports sync and async streams. https://platform.claude.com/docs/en/build-with-claude/streaming
3. `client.messages.stream()` returns a `MessageStreamManager` (a context manager) that yields a `MessageStream`, which is iterable, emits events and accumulates messages. The stream is cancelled when the context manager exits. `stream.close()` closes it early. https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
4. Alternative: `client.messages.create(..., stream=True)` returns an iterable of raw events and uses less memory (it does not accumulate a final message). https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
5. `stream.get_final_message()` uses streaming internally and returns the complete `Message`, identical to what `client.messages.create()` returns. Useful for large `max_tokens`, where the SDK requires streaming to avoid HTTP timeouts. https://platform.claude.com/docs/en/build-with-claude/streaming
6. Event flow: (1) `message_start` holds a `Message` with empty `content`; (2) per content block: `content_block_start`, any number of `content_block_delta`, `content_block_stop`; (3) one or more `message_delta` events with top-level changes; (4) `message_stop`. https://platform.claude.com/docs/en/build-with-claude/streaming
7. Each content block has an `index` matching its position in the final `content` array. Some blocks arrive whole with no deltas: `redacted_thinking`, server tool results such as `web_search_tool_result`, and the `fallback` block. https://platform.claude.com/docs/en/build-with-claude/streaming
8. `ping` events may appear any number of times. New event types may be added (versioning policy), so code must handle unknown event types gracefully. https://platform.claude.com/docs/en/build-with-claude/streaming
9. `usage` token counts in `message_delta` are cumulative. https://platform.claude.com/docs/en/build-with-claude/streaming
10. Delta types in `content_block_delta`: `text_delta` (field `text`, updates a `text` block), `input_json_delta` (field `partial_json`, updates a `tool_use` block's `input`), `thinking_delta` (field `thinking`), `signature_delta` (field `signature`, sent just before `content_block_stop` of a thinking block, verifies thinking integrity). https://platform.claude.com/docs/en/build-with-claude/streaming
11. Tool call in a stream: `content_block_start` carries `{"type":"tool_use","id":"toolu_...","name":"get_weather","input":{}}`. The `input` is an empty object placeholder. Then `input_json_delta` events carry `partial_json` string fragments. https://platform.claude.com/docs/en/build-with-claude/streaming and https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
12. `partial_json` fragments are partial JSON strings. The final `tool_use.input` is always an object. Accumulate the strings and parse once `content_block_stop` arrives, or use SDK helpers (Python and TypeScript helpers also expose the parsed input incrementally). https://platform.claude.com/docs/en/build-with-claude/streaming
13. Accumulation contract: on `content_block_start` with `type: "tool_use"` set `input_json = ""`; on each `input_json_delta` do `input_json += event.delta.partial_json`; on `content_block_stop` parse. Guard the parse. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
14. By default the API buffers each key and value in `input` until complete, so there can be pauses between events while the model generates a value. https://platform.claude.com/docs/en/build-with-claude/streaming
15. A tool-use turn ends with `message_delta` whose `delta.stop_reason` is `"tool_use"`, then `message_stop`. A text-only turn ends with `"end_turn"`. A streamed tool-use response may start with `text` blocks (index 0) before the `tool_use` block (index 1). https://platform.claude.com/docs/en/build-with-claude/streaming
16. Python SDK event helpers beyond raw events: `text` (has `event.text` delta and `event.snapshot`), `input_json` (has `event.partial_json` and `event.snapshot`), `content_block_stop` (has `event.content_block`, a full accumulated block), `message_stop` (has `event.message`). https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
17. Stream methods in the Python helper: `close()` aborts the request, `until_done()` blocks until the stream is read to completion, `get_final_message()` returns the accumulated `Message`, `get_final_text()` returns all `text` blocks concatenated. After the context manager exits you can still call `get_final_message()` if the whole stream was consumed inside it. https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
18. Fine-grained tool streaming: set `eager_input_streaming: true` on a user-defined tool and enable streaming on the request. It skips server-side buffering and JSON validation, which cuts time to the first fragment of a large parameter. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
19. With fine-grained streaming you may receive partial or invalid JSON, and `max_tokens` can cut a parameter off midway. Guard the parse, check `stop_reason`, then retry with a higher `max_tokens` or repair the input. Docs say accumulation applies with or without `eager_input_streaming`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
20. Invalid-JSON reply to Claude: send a `tool_result` with `is_error: true` and `content` = serialized `{"INVALID_JSON": "<the unparseable input you received>"}`. Build it with a JSON library, not string concatenation. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
21. Error event format: `event: error` with data `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`. `overloaded_error` normally corresponds to HTTP 529 in a non-streaming context. https://platform.claude.com/docs/en/build-with-claude/streaming
22. Page wording: "After a stream starts, the API has already returned a 200, so it sends an error as an error event. The SDK doesn't retry the request." "Every error event reaches you as `APIStatusError`... Its HTTP status is the stream's 200 or is missing." So check `e.type` (for example `e.type == "overloaded_error"`) and `e.api_message`. The page does not say the event is hidden or that the SDK ends the stream. https://platform.claude.com/docs/en/api/handle-errors
23. Two other stream failures: a request that fails before the stream starts raises the normal errors; a connection that drops mid-stream gives no error event and may not be caught by `APIConnectionError`. https://platform.claude.com/docs/en/api/handle-errors
24. Error recovery for Claude 4.6 and later: capture the partial response, send a new request with a user message containing the partial text and an instruction to continue (docs sample: "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off."), then resume streaming. For 4.5 and earlier, the partial response goes in an assistant message instead. https://platform.claude.com/docs/en/build-with-claude/streaming
25. Tool use and thinking blocks cannot be partially recovered. You can resume from the most recent text block. https://platform.claude.com/docs/en/build-with-claude/streaming
26. Streaming with thinking: `thinking_delta` events carry the text. With `display: "omitted"` no thinking text streams (one empty `thinking_delta` then one `signature_delta`). `display: "summarized"` streams a condensed summary. https://platform.claude.com/docs/en/build-with-claude/streaming
27. The streamed tool call is not run by the API. The client still has to run the tool and send `tool_result`, then stream again. This is our reading of the earlier 2.2 brief plus the stream, not a stated sentence on the streaming page: see section 7. (The 2.2 loop rules are in `lessons/02-claude-api/2.2-tool-use-agent-loop/resources.md`.)
28. Server-tool streaming: server tools (for example `web_search`) appear as a `server_tool_use` block (id prefix `srvtoolu_`) whose input also streams as `input_json_delta`, followed by a `web_search_tool_result` block that arrives whole. The final `message_delta` usage can include `server_tool_use.web_search_requests`. https://platform.claude.com/docs/en/build-with-claude/streaming
29. Message streaming is available on every model. Amazon Bedrock's `bedrock-runtime` endpoint does not stream plain server-sent events. https://platform.claude.com/docs/en/build-with-claude/streaming

## 1b. Key facts: production streaming (added 2026-11, deepening)

Research date 2026-11-27. Each fact comes from a page opened in this run. Audit work list: DEPTH_AUDIT.md section "2.5 Streaming".

### Relaying a stream to a web front-end: SSE endpoint and WebSockets (added 2026-11, deepening)

30. SSE wire format (MDN): the server must respond with MIME type `text/event-stream`; the stream is UTF-8 text; messages are separated by a pair of newline characters (a blank line); each line is `field: value`. https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
31. SSE fields (MDN): `event` (names the event type; if absent the browser calls `onmessage`), `data` (several consecutive `data:` lines are joined with a newline), `id` (sets the EventSource last event ID), `retry` (reconnect delay in integer milliseconds; non-integer is ignored). Other field names are ignored. A line that starts with a colon is a comment and is ignored; a server can send one periodically to stop the connection timing out. https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
32. EventSource reconnects by default if the connection closes; `.close()` ends it. Without HTTP/2, browsers limit SSE to 6 open connections per browser and domain; with HTTP/2 the stream limit is negotiated (default 100). (The page does not say that `Last-Event-ID` is sent on reconnect, and does not say EventSource is GET-only.) https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
33. FastAPI (version 0.135.0 or later, per its page): `from fastapi.sse import EventSourceResponse, ServerSentEvent`; use `yield` in an async path operation with `response_class=EventSourceResponse`. `ServerSentEvent(data=..., event="item_update", id=str(i + 1), retry=5000)` or `ServerSentEvent(comment=...)`. Page statement: "The `data` field is always encoded as JSON. You can pass any value that can be serialized as JSON, including Pydantic models." For text without JSON encoding use `raw_data` instead of `data` (page: useful for "pre-formatted text, log lines, or special 'sentinel' values like `[DONE]`"); `data` and `raw_data` are mutually exclusive on one `ServerSentEvent`. FastAPI sends a keep-alive `ping` comment every 15 seconds when idle, sets `Cache-Control: no-cache`, and sets `X-Accel-Buffering: no` to stop buffering in proxies such as Nginx. https://fastapi.tiangolo.com/tutorial/server-sent-events/
34. sse-starlette (maintainer README): `pip install sse-starlette`; `EventSourceResponse(generate_events())`; ping interval default 15 seconds (`0` disables); the README's error-handling example (`robust_stream`) catches `asyncio.CancelledError` with the comment "Client disconnected - perform cleanup" and re-raises it (the README does not state this in prose); `request.is_disconnected()` can be checked in loops; Nginx buffers by default (README: delays events until about 16KB) and its fix is "Add the `X-Accel-Buffering: no` header." (the README does not say the library sets it; you add it yourself). https://raw.githubusercontent.com/sysid/sse-starlette/main/README.md
35. WebSockets (MDN): a two-way interactive session between browser and server. The `WebSocket` interface does not support backpressure: if messages arrive faster than the app can process them it buffers them (memory), or becomes unresponsive at 100% CPU, or both. MDN points to the WebTransport API for backpressure and calls `WebSocketStream` non-standard and less supported. https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
36. Which events to forward to a browser is not specified by Anthropic docs. What the docs do give: the raw stream is already SSE (`event: <type>` plus `data: {json}`), `ping` events can appear anywhere, new event types may be added, and `error` events can arrive after a 200 (facts 8 and 21). See section 7 for the relay design (our advice). https://platform.claude.com/docs/en/build-with-claude/streaming

35b. FastAPI WebSockets page (opened 2026-12-01): `@app.websocket("/ws")` on `async def websocket_endpoint(websocket: WebSocket)`; call `await websocket.accept()`, then `await websocket.receive_text()` and `await websocket.send_text(...)` in a loop. When the connection closes, `receive_text()` raises `WebSocketDisconnect` (import from `fastapi`); the page's example catches it and removes the client from a `ConnectionManager`. The page keeps connections in an in-memory list (single process only) and suggests encode/broadcaster for more. The page has no Claude, Stop-message or task-cancel example: a relay that cancels an upstream stream on Stop is our design (section 7). https://fastapi.tiangolo.com/advanced/websockets/

### Cancelling on client disconnect, and billing for cancelled streams (added 2026-11, deepening)

37. Closing the Python helper stream: "The stream will be cancelled when the context manager exits but you can also close it prematurely by calling `stream.close()`." `.close()` "Aborts the request." https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
38. Python SDK page: `with client.messages.with_streaming_response.create(...) as response:` requires a context manager "so that the response is reliably closed"; `AsyncAnthropic` and the sync client share the same interface. `with Anthropic() as client:` closes HTTP resources on exit. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
39. asyncio cancellation (Python docs): coroutines should use `try/finally` for clean-up; if `asyncio.CancelledError` is caught it should generally be re-raised after clean-up; it subclasses `BaseException`. https://docs.python.org/3/library/asyncio-task.html
40. Billing for a stream the client cancels or drops: NOT stated on any official Anthropic page opened. The streaming page, Python SDK page and handle-errors page say nothing about it. The only official billing statement found is for refusals: the refusal page says usage metrics are still provided, and whether a refused request is billed depends on when the refusal arrives and its category (see its "How refusals are billed" link, not opened). (Third-party billing claims are not repeated here: those posts were never opened; see section 8.) Treat the safe reading as: you may be billed for work done before the cancel; check the Console usage page. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals
41. After a mid-stream refusal the stream ends with `stop_reason: "refusal"`; `stop_details` (`category`, `explanation`, either can be `null`) arrives on the `message_delta` event. A refusal is an HTTP 200, so error-rate monitoring will not see it. Reset context (remove or rephrase the triggering turn) before continuing, or retry on another model. Caveats reported by the content review (2026-12-01) from the same page, not re-opened in this edit: re-sending a refused request to the same model usually gets refused again; a `reasoning_extraction` refusal is an exception, so change the prompt instead of retrying on another model; the page also names server-side fallback and fallback credit (not read). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals

### Measuring TTFT and tokens per second (added 2026-11, deepening)

42. Anthropic's definition: "Time to first token (TTFT): ... the time it takes for the model to generate the first token of the response, from when the prompt was sent." It is "particularly relevant when you're using streaming". "Baseline latency" is a separate term. Streaming "can significantly improve the perceived responsiveness". https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
43. The docs give no tokens-per-second formula or SDK timing field. What a stream does expose: `message_start` carries `usage` with `input_tokens` and a small `output_tokens`; `message_delta.usage.output_tokens` is cumulative (fact 9). The final `Message` from `get_final_message()` has `usage`. So a measurement can be built from a clock plus final `usage.output_tokens` (our method, section 7). https://platform.claude.com/docs/en/build-with-claude/streaming
44. Streamed thinking arrives in bursts: with thinking on, "text sometimes arrives in larger chunks alternating with smaller, token-by-token delivery"; the system "processes content in batches". So inter-chunk gaps are not a clean speed measure. https://platform.claude.com/docs/en/build-with-claude/thinking
45. Request IDs (Python SDK page): "All object responses in the SDK provide a `_request_id` property, which is added from the `request-id` response header so that you can log failing requests and report them back to Anthropic." The page's example is a non-streamed `client.messages.create(...)` result (`print(message._request_id)`). `_request_id` is public despite the `_` prefix. The page does NOT say whether the `Message` returned by `stream.get_final_message()` carries `_request_id` (unverified; test it in the lab). For the request-id header, the page shows `.with_streaming_response.create(...)` with `response.headers.get("request-id")`. That route streams the raw HTTP body (read with `iter_lines`), not the `messages.stream` helper events, so it is a separate route and does not give `get_final_message()`. The page also shows `.with_raw_response`, which reads the whole body at once. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### Streaming thinking inside the tool loop, and citations_delta (added 2026-11, deepening)

46. In a tool loop, every `thinking` block (and `redacted_thinking` block) from the assistant turn must be passed back complete and unmodified with the `tool_use` block. Modified thinking blocks are rejected with a 400. Filtering on `block.type == "thinking"` alone silently drops `redacted_thinking` and breaks the protocol. https://platform.claude.com/docs/en/build-with-claude/thinking
47. Do not rebuild thinking blocks from `thinking_delta` text. The thinking page says to use the SDK accumulation helper (`stream.get_final_message()`) "instead of concatenating deltas yourself". With `display: "summarized"` the delta text is a summary, while the signature covers the full thinking. https://platform.claude.com/docs/en/build-with-claude/thinking
48. Signature timing: `signature_delta` arrives inside a `content_block_delta` just before `content_block_stop`. The `signature` field is opaque; do not parse it. https://platform.claude.com/docs/en/build-with-claude/thinking
49. `thinking.display` values: `"summarized"` (summary text streams), `"omitted"` (empty `thinking`, one empty `thinking_delta` then one `signature_delta`), `"updates"` (beta, header `thinking-display-updates-2026-08-18`: reasoning blocks stay empty, only progress-update blocks carry text). Without the beta header, `"updates"` gets a 400 `invalid_request_error`. https://platform.claude.com/docs/en/build-with-claude/thinking
50. Progress updates (Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1, Opus 5.5, Sonnet 5.5, Fable 5 per the page): a note written for the person watching the agent, returned as its own `thinking` block with its own `signature`, placed immediately before the `tool_use` or `server_tool_use` block it introduces; at most one per tool call and the model may skip any. When streaming, "expect a pause of several seconds before a progress-update block opens". Under `"updates"` treat a block as a progress update once a `thinking_delta` carries non-empty text; render nothing for empty blocks. https://platform.claude.com/docs/en/build-with-claude/thinking
51. Sonnet 5.5 only: `thinking: {type: "between_tools"}` turns off up-front thinking and returns progress updates with summary text. Accepted only at effort `high` or below (400 at `xhigh` or `max`); takes no `display`, `budget_tokens` or `block_binding` (400 if sent). https://platform.claude.com/docs/en/build-with-claude/thinking
52. Progress-update text is a summary (normally a sentence or two); the full update counts toward `usage.output_tokens`. If a response stops on `max_tokens`, `model_context_window_exceeded` or `stop_sequence` soon after a tool call, the last block can be a progress-update block whose text is exactly `This part of the response was interrupted before it finished.` (empty under `"omitted"`). To continue: pass the assistant turn back unchanged and append a new `user` message with a `tool_result` for each `tool_use`. https://platform.claude.com/docs/en/build-with-claude/thinking
53. Interleaved thinking is automatic with adaptive thinking on supported models (thinking blocks appear between tool calls in one turn). The whole tool loop is one assistant turn and runs in one thinking mode; toggling thinking mid-turn silently disables thinking for that request. https://platform.claude.com/docs/en/build-with-claude/thinking
54. Cost of kept thinking: on keep-all models (Opus 4.5 and later Opus, Sonnet 4.6 and later, Haiku 5.5, Fable and Mythos models) earlier turns' thinking stays in context and is billed as input; on last-turn-only models the API strips older blocks. https://platform.claude.com/docs/en/build-with-claude/thinking
55. `citations_delta`: "For streaming responses, citations arrive as a `citations_delta` delta type inside `content_block_delta` events. Each delta contains a single citation to add to the `citations` list on the current `text` content block." Shape: `{"type": "content_block_delta", "index": 0, "delta": {"type": "citations_delta", "citation": {"type": "char_location", "cited_text": "...", "document_index": 0, ...}}}`. The citation types read on that page were `char_location` (plain text; fields `cited_text`, `document_index`, `document_title`, `start_char_index`, `end_char_index`) and `content_block_location` (custom content; `start_block_index`, `end_block_index`). The page also says Claude cannot cite images, so a scanned PDF with no extractable text cannot be cited. The PDF page-location shape was not read. https://platform.claude.com/docs/en/build-with-claude/citations
56. Tool runner with streaming (beta): `client.beta.messages.tool_runner(..., stream=True)`; each iteration yields a `BetaMessageStream`; iterate it for events and call `message_stream.get_final_message()`; `runner.until_done()` returns the final message. The runner loops until a message has no tool use or until `max_iterations` if set. If a tool raises, the runner sends a `tool_result` with `is_error: true`. Docs note: use the manual loop for human-in-the-loop approval, custom logging or conditional execution. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner

### Starting tool execution at content_block_stop (added 2026-11, deepening)

57. What the docs support: each content block ends with its own `content_block_stop`; `input_json_delta` fragments are accumulated and parsed at that event (facts 12 and 13); the stream then continues with `message_delta` (`stop_reason`) and `message_stop`. The Python helper event `content_block_stop` carries `event.content_block`, the full accumulated block. https://platform.claude.com/docs/en/build-with-claude/streaming and https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
58. No page opened says "you may run a tool before the message ends". That an early start is allowed is our reading of the event model; see section 7 for the risks (the final `stop_reason` and `max_tokens` cut-off are not known until `message_delta`). With fine-grained streaming, a parameter can be cut off or invalid (facts 18 to 20), so never run a tool on input that failed to parse. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming

### Backpressure and buffering (added 2026-11, deepening)

59. The docs do not describe backpressure between the API and the SDK. The only verified items: SDK message accumulation (`get_final_message`) holds events in memory, while `create(..., stream=True)` "uses less memory (it doesn't build up a final message object for you)". https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
60. Proxy and browser buffering is documented in the SSE sources above: Nginx buffering needs `X-Accel-Buffering: no` (facts 33 and 34), idle proxies may close quiet connections so send comment/ping lines every 15 seconds (facts 31 and 33), WebSocket has no backpressure (fact 35). Python-side: `print(..., flush=True)` (fact 2). https://fastapi.tiangolo.com/tutorial/server-sent-events/

### Async streaming, timeouts and recovery in detail (added 2026-11, deepening)

61. Async client: `from anthropic import AsyncAnthropic`; `async with client.messages.stream(...) as stream: async for text in stream.text_stream: ...; message = await stream.get_final_message()`. The async client "uses the exact same interface" for `create(..., stream=True)`: `stream = await client.messages.create(..., stream=True)` then `async for event in stream`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
62. `pip install "anthropic[aiohttp]"` plus `AsyncAnthropic(http_client=DefaultAioHttpClient())` (used inside `async with`) gives "improved async performance" over the default HTTP backend. The default backend is `httpx2` (an API-compatible fork of httpx); a client from the separate `httpx` package passed as `http_client` raises `TypeError`; use `DefaultHttpxClient` or `DefaultAsyncHttpxClient`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
63. SDK timeouts: default request timeout is 10 minutes. `Anthropic(timeout=20.0)` or `timeout=httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0)`; per request `client.with_options(timeout=5.0).messages.create(...)`. On timeout the SDK raises `APITimeoutError` (a subclass of `APIConnectionError`). Timed-out requests are retried twice by default. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
64. Retries: default `max_retries=2` (three attempts); retries connection errors, timeouts, 408, 409, 429 and 5xx; follows an `x-should-retry` header; waits as long as `retry-after` says, else a short exponential backoff. Per request: `client.with_options(max_retries=5)`. Per handle-errors, the SDK does not retry after a stream has started. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://platform.claude.com/docs/en/api/handle-errors
65. Long requests: the SDK raises `ValueError` if a non-streaming request is expected to take longer than about 10 minutes; `stream=True` (or overriding `timeout`) removes that error. The thinking page states the SDK requires streaming when `max_tokens` is greater than 21,333 (a client-side validation, not an API restriction). The SDK sets a TCP keep-alive option to reduce idle-connection drops. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://platform.claude.com/docs/en/build-with-claude/thinking
66. The SDK pages read give no stream-specific timeout rule: they document `timeout` (a float or `httpx2.Timeout` with `read`, `write`, `connect`) for requests in general. `asyncio.timeout(delay)` is a separate, total-time guard: on expiry it cancels the current task and raises `TimeoutError`, which can only be caught outside the `async with asyncio.timeout(...)` block. https://docs.python.org/3/library/asyncio-task.html
67. Interrupted-stream recovery, exact steps. Claude 4.5 and earlier: (1) capture the partial response; (2) send a new request with the partial text as the start of a new assistant message; (3) resume streaming. Claude 4.6 and later: step 2 is a user message containing the partial response and an instruction, sample: `Your previous response was interrupted and ended with [previous_response]. Continue from where you left off.` Best practice: use the SDK's accumulation; `tool_use` and `thinking` blocks cannot be partially recovered, resume from the most recent text block. The docs give no code for this; a sketch is in section 7. https://platform.claude.com/docs/en/build-with-claude/streaming
68. What a dropped connection looks like: no error event arrives, and the connection branch (`APIConnectionError`) "might not" catch it; the SDK page says `APIConnectionError` is raised when the SDK can't reach the API or the request times out, with the underlying exception in `__cause__`. https://platform.claude.com/docs/en/api/handle-errors and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

## 2. Setup facts

- Install: `pip install anthropic` (PyPI page). Python 3.10 or later. https://pypi.org/project/anthropic/
- Client: `anthropic.Anthropic()` (sync) or `anthropic.AsyncAnthropic()` (async; used in the helpers page with `from anthropic import AsyncAnthropic`). The docs samples read the key from `ANTHROPIC_API_KEY` (shown as `-H "x-api-key: $ANTHROPIC_API_KEY"` in cURL). https://platform.claude.com/docs/en/build-with-claude/streaming and https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
- Model IDs: the Python helpers page uses `claude-sonnet-5-5`. The streaming page uses `claude-opus-5-5` and `claude-opus-5`. All appear in the page's supported-model list, along with `claude-sonnet-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`. https://platform.claude.com/docs/en/build-with-claude/streaming
- Cost: an Anthropic API account and key with credit is needed. Streaming itself adds no stated fee on the pages read; pricing page not opened.
- Raw HTTP requires headers `anthropic-version: 2026-10-21`, `content-type: application/json`, `x-api-key`. https://platform.claude.com/docs/en/build-with-claude/streaming
- The `ant` CLI has `ant messages create --stream --format jsonl`. https://platform.claude.com/docs/en/build-with-claude/streaming

### Setup facts: production streaming (added 2026-11, deepening)

- Web relay packages (only if the lesson builds the SSE endpoint): `pip install "fastapi>=0.135.0"` for `fastapi.sse` (FastAPI page says "Added in FastAPI 0.135.0"; an ASGI server such as uvicorn is also needed, not checked on that page). Alternative: `pip install sse-starlette` (PyPI 3.7.1, requires Python >= 3.11, checked 2026-11-27). https://fastapi.tiangolo.com/tutorial/server-sent-events/ and https://pypi.org/pypi/sse-starlette/json
- `asyncio.timeout` and Python version (re-opened 2026-12-01): the asyncio-task page's "Added in version 3.11." notes sit after `class asyncio.Timeout(when)` and after `asyncio.timeout_at(when)`. The `asyncio.timeout(delay)` entry itself carries no version note, so "3.11 for `asyncio.timeout`" is a reading of the page, not a quote. https://docs.python.org/3/library/asyncio-task.html
- Python version note: `anthropic` needs Python >= 3.10; sse-starlette 3.7.1 needs >= 3.11. https://pypi.org/pypi/anthropic/json
- Async performance extra: `pip install "anthropic[aiohttp]"`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Debug logging for streams: `export ANTHROPIC_LOG=debug` (or `info`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Thinking `display: "updates"` needs the beta header `thinking-display-updates-2026-08-18`. Models with progress updates are listed in fact 50. Tool runner is beta (`client.beta.messages.tool_runner`). https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner
- Cost: every run calls the API (small cost). Use a small model such as `claude-haiku-5-5` for labs; the latency page's sample uses it with `output_config={"effort": "low"}`. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Forced tool use (`tool_choice` any/tool) is rejected with 400 on Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1; use `auto`. https://platform.claude.com/docs/en/build-with-claude/thinking

## 3. Reference code

### A. Basic text streaming (Python)

Source: https://platform.claude.com/docs/en/build-with-claude/streaming

```python
client = anthropic.Anthropic()

with client.messages.stream(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello"}],
    model="claude-opus-5-5",
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)
```

Unchanged. (The page snippet omits `import anthropic`; the learner must add it.)

### B. Accumulating tool-input fragments manually (Python)

Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming

```python
client = anthropic.Anthropic()

tool_inputs: dict[int, str] = {}  # index -> accumulated JSON string

with client.messages.stream(
    model="claude-opus-5-5",
    max_tokens=1024,
    tools=[
        {
            "name": "get_weather",
            "description": "Get current weather for a city",
            "eager_input_streaming": True,
            "input_schema": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
        }
    ],
    messages=[{"role": "user", "content": "Weather in Paris?"}],
) as stream:
    for event in stream:
        match event.type:
            case "content_block_start" if event.content_block.type == "tool_use":
                tool_inputs[event.index] = ""
            case "content_block_delta" if event.delta.type == "input_json_delta":
                tool_inputs[event.index] += event.delta.partial_json
            case "content_block_stop" if event.index in tool_inputs:
                raw_input = tool_inputs[event.index]
                try:
                    parsed = json.loads(raw_input)
                except json.JSONDecodeError:
                    # The accumulated string is not guaranteed to be valid JSON.
                    # See "Handling invalid JSON in tool responses" on this page.
                    print(f"Invalid tool input: {raw_input}")
                else:
                    print(f"Tool input: {parsed}")
```

Unchanged. (The snippet uses `json` and `anthropic` without importing them; the learner must add `import json` and `import anthropic`. `match` needs Python 3.10+.)

### C. Async stream with events and final message (Python SDK helpers)

Source: https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md

```python
from anthropic import AsyncAnthropic

client = AsyncAnthropic()

async with client.messages.stream(
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": "Say hello there!",
        }
    ],
    model="claude-sonnet-5-5",
) as stream:
    async for event in stream:
        if event.type == "text":
            print(event.text, end="", flush=True)
        elif event.type == 'content_block_stop':
            print('\n\ncontent block finished accumulating:', event.content_block)

    print()

# you can still get the accumulated final message outside of
# the context manager, as long as the entire stream was consumed
# inside of the context manager
accumulated = await stream.get_final_message()
print("accumulated message: ", accumulated.to_json())
```

Unchanged (as returned by the fetch tool's quoted extract). Not run in this job.

### D. FastAPI server-sent events endpoint (added 2026-11, deepening)

Source: https://fastapi.tiangolo.com/tutorial/server-sent-events/ (the `ServerSentEvent` section of the page; the `Item` model and `items` list come from the page's first example)

```python
from collections.abc import AsyncIterable
from fastapi import FastAPI
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pydantic import BaseModel

app = FastAPI()


class Item(BaseModel):
    name: str
    price: float


items = [
    Item(name="Plumbus", price=32.99),
    Item(name="Portal Gun", price=999.99),
    Item(name="Meeseeks Box", price=49.99),
]


@app.get("/items/stream", response_class=EventSourceResponse)
async def stream_items() -> AsyncIterable[ServerSentEvent]:
    yield ServerSentEvent(comment="stream of item updates")
    for i, item in enumerate(items):
        yield ServerSentEvent(data=item, event="item_update", id=str(i + 1), retry=5000)
```

Unchanged (the fetch tool reformatted line breaks; content as returned). Not run in this job. It shows the endpoint shape only; it does not call Claude.

### E. asyncio total-time guard and clean-up on cancel (added 2026-11, deepening)

Source: https://docs.python.org/3/library/asyncio-task.html (two separate snippets joined)

```python
async def main():
    try:
        async with asyncio.timeout(10):
            await long_running_task()
    except TimeoutError:
        print("The long operation timed out, but we've handled it.")

    print("This statement will run regardless.")


async def cancel_me():
    print('cancel_me(): before sleep')

    try:
        # Wait for 1 hour
        await asyncio.sleep(3600)
    except asyncio.CancelledError:
        print('cancel_me(): cancel sleep')
        raise
    finally:
        print('cancel_me(): after sleep')
```

Changed: joined two page snippets into one block; `long_running_task` is a placeholder from the page and must be defined; `import asyncio` is not shown. Not run.

### F. Tool runner with streaming (Python, beta) (added 2026-11, deepening)

Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner (Streaming section)

```python
client = anthropic.Anthropic()
# ...
runner = client.beta.messages.tool_runner(
    model="claude-opus-5-5",
    max_tokens=1024,
    tools=[calculate_sum],
    messages=[{"role": "user", "content": "What is 15 + 27?"}],
    stream=True,
)

# When streaming, the runner returns BetaMessageStream
for message_stream in runner:
    for event in message_stream:
        print("event:", event)
    print("message:", message_stream.get_final_message())

print(runner.until_done())
```

Unchanged. `calculate_sum` is defined earlier on the docs page (the `# ...` line); learner must define it (for example with `@beta_tool`, shown on the Python SDK page) and add `import anthropic`. Not run.

### G. Handle an error in a stream (Python) (added 2026-11, deepening)

Source: https://platform.claude.com/docs/en/api/handle-errors

```python
client = anthropic.Anthropic()

try:
    with client.messages.stream(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)
except anthropic.APIStatusError as e:
    if e.type == "overloaded_error":
        # One error.type: overloaded_error
        print("\nOverloaded:", e.api_message)
    else:
        raise
```

Unchanged (add `import anthropic`). Not run.

## 4. Versions (checked 2026-11-25)

- Python package `anthropic`: 2.14.0, released November 24, 2026, Python >= 3.10. https://pypi.org/project/anthropic/ (read via summary)
- API version in docs cURL samples: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/streaming
- Models in docs samples: `claude-opus-5-5`, `claude-opus-5`; Python helpers page: `claude-sonnet-5-5`. Streaming page metadata: `status: stable`.

### Versions added 2026-11-27 (deepening)

- `anthropic` on PyPI: 2.14.0, requires Python >= 3.10 (re-checked 2026-11-27). https://pypi.org/pypi/anthropic/json
- Python SDK page: version 2.0.0 is the first to use API version `2026-10-21`; the SDK's HTTP backend is `httpx2`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- `sse-starlette` 3.7.1 (Python >= 3.11). https://pypi.org/pypi/sse-starlette/json
- FastAPI: SSE support needs 0.135.0 or later (page statement). https://fastapi.tiangolo.com/tutorial/server-sent-events/
- Docs page status: streaming `stable`; tool runner `beta`; thinking `display: "updates"` beta.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Streaming messages | https://platform.claude.com/docs/en/build-with-claude/streaming | SSE event flow, delta types, tool-use stream, errors, recovery | 2.2 | 30 min | Essential |
| Fine-grained tool streaming | https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming | `eager_input_streaming`, accumulating `partial_json`, invalid JSON handling | 2.2 | 20 min | Essential |
| Handle errors (see "Handle an error in a stream") | https://platform.claude.com/docs/en/api/handle-errors | Error events inside a stream, `e.type == "overloaded_error"` | 2.2 | 15 min | Essential |
| anthropic-sdk-python helpers | https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md | `messages.stream`, `text_stream`, events, `get_final_message` | 1.4 | 15 min | Essential |
| PyPI: anthropic | https://pypi.org/project/anthropic/ | Version and install | none | 2 min | Optional |
| (added 2026-11, deepening) Python SDK page | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | AsyncAnthropic, streaming helpers, timeouts, retries, long requests, request IDs, ANTHROPIC_LOG | 1.4 | 20 min | Essential |
| (added 2026-11, deepening) Thinking (Streaming thinking, Progress updates, Preserving thinking blocks) | https://platform.claude.com/docs/en/build-with-claude/thinking | thinking_delta/signature_delta, display values, progress updates, round-tripping blocks in the tool loop | 2.2 | 30 min | Essential |
| (added 2026-11, deepening) Tool runner (Streaming section) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner | stream=True runner, BetaMessageStream per turn | 2.2 | 15 min | Optional |
| (added 2026-11, deepening) Citations (Streaming support) | https://platform.claude.com/docs/en/build-with-claude/citations | citations_delta shape | 2.1 | 10 min | Optional |
| (added 2026-11, deepening) Using server-sent events (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events | SSE wire format, fields, comments, reconnection, connection limits | none | 15 min | Essential |
| (added 2026-11, deepening) FastAPI server-sent events | https://fastapi.tiangolo.com/tutorial/server-sent-events/ | EventSourceResponse, ServerSentEvent, keep-alive, proxy headers | 1.4 | 15 min | Optional |
| (added 2026-11, deepening) FastAPI WebSockets | https://fastapi.tiangolo.com/advanced/websockets/ | `@app.websocket`, `accept`, `receive_text`, `send_text`, `WebSocketDisconnect` | 1.4 | 15 min | Optional |
| (added 2026-12, fix pass) Handle streaming refusals | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals | `stop_reason: "refusal"`, `stop_details` on `message_delta`, resetting context (fact 41) | 2.2 | 10 min | Optional |
| (added 2026-12, fix pass) WebSockets API (MDN) | https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API | Two-way sessions; no backpressure in `WebSocket` (fact 35) | none | 10 min | Optional |
| (added 2026-12, fix pass) sse-starlette README | https://raw.githubusercontent.com/sysid/sse-starlette/main/README.md | `EventSourceResponse`, `ping` default 15, disconnect example, `X-Accel-Buffering: no` (fact 34) | 1.4 | 15 min | Optional |
| (added 2026-12, fix pass) Python asyncio Coroutines and Tasks | https://docs.python.org/3/library/asyncio-task.html | `asyncio.timeout`, task cancel, `CancelledError` re-raise (facts 39, 66) | 1.4 | 25 min | Essential |
| (added 2026-11, deepening) Reducing latency | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency | TTFT and baseline latency definitions, streaming | none | 10 min | Optional |

## 6. Maturity

Established for basic text streaming and the SSE event model (docs status `stable`, available on every model). Fine-grained tool streaming is documented as `stable` but its output can be invalid JSON, so treat it with care (Emerging in practice, our judgement). Mid-stream error recovery is a manual pattern, with different steps for Claude 4.5 and earlier versus 4.6 and later.

Maturity addition (added 2026-11, deepening): SSE as a browser transport is Established (MDN, FastAPI). Relaying Claude streams through your own endpoint is a common pattern but Anthropic docs do not describe it, so the design is our judgement. Thinking `display: "updates"` and `between_tools` are Experimental to Emerging (beta header, few models). The tool runner is `beta` on the docs page. Billing behaviour for cancelled streams is undocumented in the pages read.

## 7. Team advice, not from the docs

- A streamed tool call is only a different way to receive the same response. After `stop_reason == "tool_use"` the loop still runs the tools, appends the assistant `content` (use `get_final_message().content`) and a user `tool_result` message, and streams the next turn. Lesson: replace `client.messages.create` in the 2.2 loop with `with client.messages.stream(...) as stream` plus `stream.get_final_message()`.
- Show progress by printing text deltas, and print a status line such as "calling get_weather..." on `content_block_start` of a `tool_use` block and "done" after the tool returns. Show the tool name only; do not echo raw partial JSON to end users.
- Flush output (`flush=True`) or progress will look buffered. Do not print inside a lock-held section of async code.
- Keep the 2.2 max-turns cap in the streaming loop.
- The streaming page's tool example uses `tool_choice={"type": "any"}` with `claude-opus-5`. The 2.2 brief notes forced tool use can return 400 on some newer models (including Sonnet 5.5). Use the default `auto` in the lesson code.
- Async (1.4) matters when a UI must stay responsive or several streams run at once; for a command-line script the sync helper is enough. A timeout around the stream is worth adding.
- A mid-stream failure should not discard the partial text already shown; keep the printed text, then retry or continue.

### Team advice added 2026-11 (deepening). None of this is stated by the docs; the code sketches are untested.

- Relay design (SSE endpoint). Keep the API key on the server. Do not forward raw Anthropic events to the browser; map them to a small event set you own, for example `text` (the delta), `tool_start` (tool name), `tool_done`, `progress` (a progress-update text), `error`, `done`. Send each as one SSE message (`event:` plus one-line JSON `data:`). Emit a comment ping about every 15 seconds while a tool runs, because the model is silent during tool execution. Send `X-Accel-Buffering: no` behind Nginx. Send a final `done` event so the browser can tell a finished stream from a dropped one (EventSource reconnects by default on close, which would re-run the request: close it in the `done` handler).
- WebSocket versus SSE: for one-way token output SSE is simpler (plain HTTP, built-in reconnect). Pick WebSocket only when the browser must send messages during a run (for example a Stop button without a second HTTP call). MDN says WebSocket has no backpressure.
- WebSocket relay (sketch, untested, our design; the FastAPI page shows only accept/receive_text/send_text/`WebSocketDisconnect`): accept the socket, start the Claude stream as an `asyncio.Task` that sends JSON messages (same event set as the SSE relay) with `send_json`/`send_text`, and in the main loop `await websocket.receive_text()` for a client message such as `{"type": "stop"}`; on stop, call `task.cancel()`; on `WebSocketDisconnect`, cancel the task in the `except`/`finally`. Await the cancelled task (the lesson sketch does this in a `cancel_and_wait` helper with `contextlib.suppress(asyncio.CancelledError)`) and re-raise `CancelledError` inside the stream task so `async with` closes the upstream stream. Reset the stored task to `None` once it is done, or a second `start` on the same socket is ignored. Because `receive_text()` blocks, run the stream and the receive loop concurrently (task plus loop). `send_json` is not confirmed by the page opened (only `send_text`); use `send_text(json.dumps(...))` if unsure. WebSocket relay code beyond the page examples was not verified.
- Cancel on disconnect (sketch, untested):

```python
async def relay(client, request_messages):
    try:
        async with client.messages.stream(max_tokens=1024, model="claude-haiku-5-5",
                                          messages=request_messages) as stream:
            async for text in stream.text_stream:
                yield ServerSentEvent(data={"t": text}, event="text")
    except asyncio.CancelledError:
        # client went away; leaving 'async with' cancels the upstream stream
        raise
```

  Rely on `async with` exit to close the upstream stream (helpers page: cancelled on exit); always re-raise `CancelledError`. Test it: start a long answer, close the browser tab, confirm the generator is cancelled (log in `finally`) and compare Console token usage. Do not promise users a refund or a saving until you have measured it, because cancel billing is undocumented here.
- Measuring TTFT and tokens per second (sketch, untested): `t0 = time.perf_counter()` before the request; set `ttft = time.perf_counter() - t0` at the first `text` chunk; after the stream `total = time.perf_counter() - t0`; `final = stream.get_final_message()`; `tps = final.usage.output_tokens / (total - ttft)`. Caveats: with thinking on, first token of text arrives after thinking, so also record time to first `content_block_start` of any type; output tokens include thinking tokens; chunk gaps are bursty (fact 44); a tool-loop turn has several TTFTs, so log per turn and sum. Run each prompt several times and report median and p95, not one number. Log a request ID with each measurement: `_request_id` is documented on a `create()` response; for the header, the Python SDK page shows `.with_streaming_response.create(...)` with `response.headers.get("request-id")`; that route streams the raw HTTP body (read with `iter_lines`), not the `messages.stream` helper events, so it is a separate route and does not give `get_final_message()` (fact 45). The page also shows `.with_raw_response`, which reads the whole body at once. Check in the lab whether `get_final_message()._request_id` is set.
- Start tools early: only for read-only, idempotent tools. At `content_block_stop` of a `tool_use` block the input is complete and parsed; you can start the call (for example with `asyncio.create_task`) while the model finishes other blocks. Still wait for `message_delta` before sending the next request: collect all tool results, then check `stop_reason == "tool_use"`. Never start a write tool early, because a `max_tokens` cut-off or a refusal (fact 41) may still end the turn. If the input fails to parse, do not run the tool; send the `INVALID_JSON` tool_result (fact 20).
- Thinking in the loop: use `stream.get_final_message().content` for the assistant turn, so `thinking`, `redacted_thinking` and `tool_use` blocks are all kept with signatures. Show users only `text` deltas and, if the model supports it and you want a status line, `display: "updates"` progress text; do not show raw thinking text by default.
- Citations in a stream: handle `citations_delta` by appending the citation to the current text block's list, or let `get_final_message()` do it; show citations after the block closes, because a delta carries one citation at a time.
- Backpressure: a slow consumer reading from an async generator naturally slows reading from the HTTP stream (our reading of how async iteration works, not stated by the SDK docs). Do slow work (database writes, UI rendering) outside the read loop, for example via a bounded `asyncio.Queue`, and drop or coalesce text chunks if the UI cannot keep up; coalescing 20 to 50 ms of text per SSE message cuts event count.
- Stream timeout (sketch, untested): wrap the whole turn in `async with asyncio.timeout(120):` and set a short `read` timeout in `httpx2.Timeout` so a stalled connection fails fast; on `TimeoutError` or `APIConnectionError` keep the text already shown and go to recovery. Choose numbers from measured p95, not from this note.
- Recovery sketch (untested; the docs give steps only): keep a `partial` string of text deltas; after a failure, if the last open block was `tool_use` or `thinking`, discard it and retry the whole turn from the start; if it was text, send a new request with a user message built from the docs' sample prompt (Claude 4.6 and later) and append the continuation to what the user already saw. Limit recovery to 1 or 2 tries, and never recover after a refusal.

## 8. Could not verify

- No code in this brief was run in this job.
- The Python helpers page was read as a summary with quoted extracts, not raw. `current_message_snapshot` is not on that page.
- Pricing and rate-limit effects of streaming were not checked. (Updated 2026-11-27: the large-`max_tokens` rule is now verified: the SDK requires streaming above 21,333 `max_tokens`, and raises `ValueError` for non-streaming requests expected to take over about 10 minutes; see facts 65.)
- (Updated 2026-11-27) `AsyncAnthropic` is now confirmed on the Python SDK page (fact 61), which also confirms `pip install anthropic`.
- The "Claude 4.5 and earlier" assistant-prefill recovery sample code was not read in detail (page text had only steps).
- The 2.2 and 1.4 lesson.md files were not read (only the 2.2 resources.md).

Could not verify, added 2026-12-01 (fix pass):
- Whether `get_final_message()` returns a `Message` with `_request_id` set: the Python SDK page shows it only on a `create()` result.
- A runnable WebSocket relay to Claude with Stop and cancel handling: no official page shows it; only the FastAPI basic and disconnect examples were opened.
- Fix-list items 2, 3, 5, 6 and 8 (lesson.md, lab.md, quiz.md edits) were outside this file and not made in this pass.
- (2026-12-01, second fix pass) Only resources.md items were fixed (facts 34, 40, 45, section 7 TTFT bullet, section 5 rows). Third-party cancel-billing posts were never opened. lesson.md, quiz.md and interview.md edits were not made.

Could not verify, added 2026-11-27 (deepening):
- Billing for streams that the client cancels or drops: no official page opened states it (fact 40). Third-party posts surfaced in a search were not opened. How refusals are billed (a link on the refusal page) was not opened.
- Whether an Anthropic stream may be safely abandoned server-side, or any server-side cancel primitive: not documented in the pages read.
- Starlette/ASGI disconnect behaviour: the Starlette responses page says nothing on it (www.starlette.dev opened; www.starlette.io did not resolve). The CancelledError-on-disconnect behaviour is documented only in the sse-starlette README for that library. Plain FastAPI `StreamingResponse` behaviour was not verified.
- Whether EventSource sends `Last-Event-ID` on reconnect and whether it is GET-only: the MDN page does not say.
- Tokens-per-second: no Anthropic formula or SDK field found; the method in section 7 is ours. The first-page "Reduce latency" glossary link was not opened.
- The PDF page-location citation shape in `citations_delta` was not read; the helpers page does not list a `citations` helper event.
- Running tools at `content_block_stop`: no official statement; our reading only (fact 58).
- Backpressure between the API socket and the SDK: not documented in pages read.
- Not run: no code in this deepening was executed. Docs sample models (`claude-opus-5-5`) are costly; the lab should substitute a small model.
- The GitHub README of anthropic-sdk-python returned a stub or 503; the SDK facts come from the platform.claude.com Python SDK page instead.
