# 2.5 Streaming — Cheat Sheet

**What it is:** the API sends a response in small pieces (server-sent events) as the model writes it, so you can show text and tool progress live. It changes how the response is delivered, not what the model says.

**Maturity:** basic text streaming and the event model are **Established**. Fine-grained tool streaming is documented as stable but **Emerging** in practice (content team's judgement, not the docs'). Mid-stream recovery is a manual pattern that differs by model version, so check it each time.

**Run status:** the lesson's own code blocks were not run by the content team. Other offline checks (lab steps 13 to 19, the exercise checker against the reference relay, debug Part 2) were run on 2026-11-27; see `code-check.md`. The current Part 6 recovery helpers and the WebSocket sketch have no run record. You verify the code in the lab. Calling a model has a small cost (API key with credit needed).

---

## 1. Key terms

| Term | Meaning |
|---|---|
| Streaming | Response sent incrementally; on with `"stream": true`. |
| SSE (server-sent events) | One open HTTP response that pushes many small events. |
| Event | One small message with a type and data. |
| Delta | A small change to add to what you already have. |
| `index` | A content block's position in the final `content` list. |
| `text_delta` / `text` | Delta carrying a piece of text. |
| `input_json_delta` / `partial_json` | Delta carrying a fragment of a tool's input JSON. |
| `thinking_delta` / `signature_delta` | Thinking text; integrity signature sent just before a thinking block stops. |
| `ping` | Event with nothing you need. May appear any number of times. |
| `MessageStreamManager` | What `client.messages.stream()` returns; a context manager (`with`). |
| `MessageStream` | Object inside the `with`; iterable, accumulates the message. |
| `get_final_message()` | The complete `Message`, same as `create()` returns, with parsed tool `input`. |
| Fine-grained tool streaming | `eager_input_streaming: true` on a tool; skips server buffering and validation. |

## 2. How it works (one streamed tool turn)

1. Open `client.messages.stream(...)` in a `with`; same `model`, `max_tokens`, `tools`, `messages` as 2.2.
2. `message_start` arrives; `content` is empty.
3. Per block: `content_block_start`, any number of `content_block_delta`, `content_block_stop`. Print text deltas at once.
4. A `tool_use` block starts: `content_block_start` has `id` and `name`, `input` is an empty `{}` placeholder. Earliest moment to show "calling X...".
5. `input_json_delta` fragments arrive. Accumulate, parse only at `content_block_stop`.
6. `message_delta` carries `stop_reason` (`"tool_use"` or `"end_turn"`), then `message_stop`.
7. `stream.get_final_message()` gives the full message (inside the `with`, after reading the whole stream).
8. If `stop_reason == "tool_use"`: run tools, append assistant `content` + one user message of `tool_result` blocks, stream again. Else exit. The API never runs your tool.

```text
message_start
content_block_start  idx0 text      -> content_block_delta (text_delta) x N -> content_block_stop
content_block_start  idx1 tool_use  -> content_block_delta (input_json_delta) x N -> content_block_stop
message_delta (stop_reason, cumulative usage)
message_stop                         (ping may appear anywhere)
```

## 3. Syntax and commands

```python
with client.messages.stream(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello"}],
    model="claude-opus-5-5",
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)
```

Streamed 2.2 loop (core):

```python
with client.messages.stream(
    model=MODEL, max_tokens=1024, tools=tools, messages=messages
) as stream:
    for event in stream:
        if event.type == "text":
            print(event.text, end="", flush=True)
        elif (event.type == "content_block_start"
              and event.content_block.type == "tool_use"):
            print(f"\n[calling {event.content_block.name}...]", flush=True)
    response = stream.get_final_message()
```

Accumulation contract (by hand, keyed by `event.index`):

```python
for event in stream:
    match event.type:
        case "content_block_start" if event.content_block.type == "tool_use":
            tool_inputs[event.index] = ""
        case "content_block_delta" if event.delta.type == "input_json_delta":
            tool_inputs[event.index] += event.delta.partial_json
        case "content_block_stop" if event.index in tool_inputs:
            raw_input = tool_inputs[event.index]
            try:
                parsed = json.loads(raw_input)   # guard the parse
            except json.JSONDecodeError:
                print(f"Invalid tool input: {raw_input}")
            else:
                print(f"Tool input: {parsed}")
```

Mid-stream error (check `type`, not status). The handle-errors page sample uses `anthropic.APIStatusError`, `e.type` and `e.api_message` (add `import anthropic`).

```python
except anthropic.APIStatusError as e:
    if e.type == "overloaded_error":
        print(f"\n[stream interrupted: {e.api_message}]", flush=True)
    else:
        raise
```

Other names:
- Async: `from anthropic import AsyncAnthropic`; `async with client.messages.stream(...)`, `async for event in stream`, `await stream.get_final_message()`.
- Helper events: `text` (`event.text`, `event.snapshot`), `input_json` (`event.partial_json`, `event.snapshot`), `content_block_stop` (`event.content_block`), `message_stop` (`event.message`).
- Stream methods: `close()`, `until_done()`, `get_final_message()`, `get_final_text()`.
- Raw events: `client.messages.create(..., stream=True)`.
- Fine-grained: add `"eager_input_streaming": True` to a user-defined tool.
- Invalid-JSON reply: `tool_result` with `is_error: true`, content = `json.dumps({"INVALID_JSON": "<input received>"})`.
- Install: `pip install anthropic`. CLI: `ant messages create --stream --format jsonl`.

## 4. Decision rules

- Use `client.messages.create(...)` when nobody watches and `max_tokens` is small; not when a person needs progress or `max_tokens` is large.
- Use the `messages.stream(...)` helper with an event loop when a person watches an agent with tools; not when you never need the final message and memory is tight.
- Use `stream.get_final_message()` with no event loop when nobody watches but `max_tokens` is large (SDK requires streaming to avoid HTTP timeouts).
- Use `create(..., stream=True)` when you only forward text and memory is tight; not when you need helper events or `get_final_message()` (you accumulate yourself).
- Use fine-grained tool streaming only when a tool has a large parameter and the wait hurts; not by default (invalid or cut-off JSON becomes your job).
- Use async when a UI must stay responsive or several streams run at once; not for a simple command-line script (sync is enough).
- Show the tool name only; not the raw `partial_json`.

## 5. Common mistakes

- Parse each `partial_json` as it arrives → accumulate, parse at `content_block_stop`, or use `get_final_message()`.
- Read tool input from `content_block_start` → it is an empty placeholder; take `name` there, input from the final message.
- Assume the stream ran the tool → run it, send `tool_result`, stream again.
- Rebuild the assistant message from printed text → append `get_final_message().content` unchanged.
- One accumulator for all tool calls → key strings by `event.index`.
- Crash on unknown event types (`ping`) → check `event.type`, ignore the rest.
- `break` out of the loop, then `get_final_message()` after the `with` → read the whole stream inside the `with`.
- Output arrives in lumps → `print(..., end="", flush=True)`.
- Check HTTP 529 mid-stream → status is already 200; check `e.type == "overloaded_error"`.
- Sum `usage` across `message_delta` events → counts are cumulative; use the latest.
- Drop the turn cap → keep `MAX_TURNS` and report when hit.
- Print raw partial JSON → print the tool name and a "done" or "failed" line.

## 6. Numbers and limits

- Tool-input values are buffered by default, so pauses between events are normal (streaming docs).
- The SDK does not retry after a stream has started (handle-errors docs).
- Tool use and thinking blocks cannot be partially recovered; resume only from the latest text block (streaming docs).
- Recovery: Claude 4.6 and later put the partial text in a user message; 4.5 and earlier use an assistant message (streaming docs).
- No deltas for `redacted_thinking`, `web_search_tool_result`, `fallback` blocks; they arrive whole. Server tool ids start `srvtoolu_` (streaming docs).
- Thinking `display: "omitted"` streams one empty `thinking_delta` then one `signature_delta`; `"summarized"` streams a summary (streaming docs).
- Bedrock's `bedrock-runtime` endpoint does not stream plain SSE (streaming docs).
- Versions checked 2026-11-25: `anthropic` 2.14.0 (Python 3.10 or later); API header `anthropic-version: 2026-10-21` (resources.md).
- SDK requires streaming when `max_tokens` > 21,333 (client-side check, thinking page); non-streaming requests expected to take over about 10 min raise `ValueError`. Default request timeout 10 min; `APITimeoutError` subclasses `APIConnectionError`; default `max_retries=2`, none after a stream starts (python-sdk, handle-errors).
- Not verified: pricing or rate-limit effects of streaming; billing for cancelled streams; `Last-Event-ID` on EventSource reconnect (resources.md).
- Check model IDs (`claude-opus-5-5`, `claude-sonnet-5-5`) are current before running.

### Production streaming (added 2026-11, deepening)

- **Thinking in the loop:** send back every `thinking` and `redacted_thinking` block unmodified (400 otherwise). Use `get_final_message().content`; never rebuild from `thinking_delta`. `signature_delta` comes just before `content_block_stop`; do not parse it.
- **`thinking.display`:** `"summarized"` streams a summary; `"omitted"` gives one empty `thinking_delta` then `signature_delta`; `"updates"` (beta, header `thinking-display-updates-2026-08-18`, else 400) leaves reasoning blocks empty and streams only progress-update text. `between_tools` is Sonnet 5.5 only, effort `high` or below.
- **Progress updates:** their own `thinking` block with a signature, placed before the `tool_use` it introduces; model may skip; expect a pause of several seconds before one opens. Forced `tool_choice` gives 400 on Opus 5.5, Sonnet 5.5 and the Fable/Mythos 5.x models listed in the lesson; use `auto`.
- **Citations:** `citations_delta` inside `content_block_delta`, one citation per delta, added to the current `text` block's `citations` list.
- **Refusal in a stream:** HTTP 200, `stop_reason: "refusal"`, `stop_details` (`category`, `explanation`) on `message_delta`. Error-rate monitoring will not see it. Never recover after a refusal. Reported by the content review, to confirm on the handle-streaming-refusals page: an unchanged retry on the same model usually refuses again; for a `reasoning_extraction` refusal change the prompt instead of switching model.
- **TTFT:** time from prompt sent to first token (latency docs). No docs formula for tokens/s. Our method: `t0 = time.perf_counter()`; ttft at first `text` event; `tps = final.usage.output_tokens / (total - ttft)`. Thinking tokens count; chunks are bursty; repeat runs, report median and p95; log `_request_id`.
- **Early tool start (our reading, not docs):** at `content_block_stop` the input is parsed. Start only read-only, idempotent tools, never on unparsed input, and still wait for `message_delta` before the next request.
- **Tool runner (beta):** `client.beta.messages.tool_runner(..., stream=True)`; iterate `BetaMessageStream` per turn; `runner.until_done()`. Use the manual loop for human approval or custom logging.
- **Async client:** `AsyncAnthropic`; `async with client.messages.stream(...)`, `await stream.get_final_message()`; raw: `await client.messages.create(..., stream=True)`. Wrap in `async def` + `asyncio.run`. `anthropic[aiohttp]` + `DefaultAioHttpClient()` for faster async; default backend `httpx2`.
- **Timeout:** `asyncio.timeout(n)` raises `TimeoutError`, caught outside the `async with`. SDK `timeout=httpx2.Timeout(60.0, read=5.0, ...)`. Dropped connection: no error event; `APIConnectionError` may miss it.
- **Recovery:** 4.6+ user message with partial text plus "Continue from where you left off."; 4.5 and earlier use an assistant message. `tool_use` and `thinking` blocks cannot be partially recovered. Our rule: continue only when a `text` block was open and text was shown; otherwise retry the whole turn.
- **SSE relay to a browser:** MIME `text/event-stream`; UTF-8; blank line ends a message; fields `event`, `data`, `id`, `retry`; a line starting `:` is a comment (use as keep-alive about every 15 s). `EventSource` reconnects on close, so send a `done` event and call `.close()`. Max 6 SSE connections per domain without HTTP/2.
- **FastAPI (0.135.0+):** `from fastapi.sse import EventSourceResponse, ServerSentEvent`; `response_class=EventSourceResponse`; auto 15 s ping, `Cache-Control: no-cache`, `X-Accel-Buffering: no`. **sse-starlette:** `pip install sse-starlette` (Python 3.11+); client disconnect raises `asyncio.CancelledError` in the generator: clean up, re-raise.
- **Cancel:** leaving `async with` cancels the stream; `stream.close()` aborts. Billing for a cancelled stream is undocumented; measure in Console.
- **WebSocket vs SSE:** SSE for one-way output; WebSocket only if the browser must send during a run; WebSocket has no backpressure (MDN).
- **Backpressure:** not documented for API-to-SDK. `create(stream=True)` uses less memory than accumulating. Do slow work off the read loop (bounded `asyncio.Queue`); coalesce 20 to 50 ms of text per SSE message (our advice).

## 7. Interview one-liners

1. **What arrives when a tool call streams?** `message_start`, then per block start/deltas/stop, `message_delta` with `stop_reason`, `message_stop`. The tool block gives `id` and `name` first, then `partial_json` fragments; parse at block stop.
2. **What changes in an agent loop when you stream?** Only the call: `create` becomes `with messages.stream(...)` plus `get_final_message()`. Tool running, history and turn cap stay the same.
3. **A stream dies halfway. What do you do?** Check `e.type` (status is 200), keep the shown text, retry or continue from the last text block; the SDK will not retry and cut-off tool calls are re-requested.
4. **When not to stream?** Small `max_tokens` and no watcher. With large `max_tokens`, stream anyway and use `get_final_message()` alone.
5. **What do you show the user?** Text as it arrives, a status line on tool start and finish, the tool name only, and a visible note when the stream is interrupted (`[stream interrupted: ...]`) or the turn cap is hit (`Stopped after N turns`).

### Added common mistakes (added 2026-11, deepening)

- Filter thinking by `type == "thinking"` only → also send `redacted_thinking`; use `get_final_message().content`.
- Swallow `CancelledError` in a relay → re-raise after clean-up.
- Proxy buffers events → `X-Accel-Buffering: no`.
- No `done` event → `EventSource` reconnects and re-runs; close it on `done`.
- Start a write tool at `content_block_stop` → read-only, idempotent tools only.
- Treat `stop_reason: "refusal"` as success → check `stop_details`; HTTP is 200.
- One TTFT number → repeat runs, median and p95.
- Async snippet with `async with` at top level → wrap in `async def` and `asyncio.run`.

## 8. Explain it back (self-check)

1. List the events of a streamed response with one `text` block and one `tool_use` block, say what your code learns from each, and mark the earliest event where you can show the tool name.
2. Why can you not parse a `partial_json` fragment on arrival? State the three-step accumulation contract, why the parse is guarded, and what `get_final_message()` saves you from writing.
3. A stream fails halfway: why is the HTTP status no help, what do you check instead, what can and cannot be recovered, and what happens to the text already shown?

## 9. Links

- (added 2026-11, deepening) Python SDK (https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), Thinking (https://platform.claude.com/docs/en/build-with-claude/thinking), MDN SSE (https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), FastAPI SSE (https://fastapi.tiangolo.com/tutorial/server-sent-events/), Tool runner (https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner)
- Streaming messages (Essential, 30 min): https://platform.claude.com/docs/en/build-with-claude/streaming
- Fine-grained tool streaming (Essential, 20 min): https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
- anthropic-sdk-python helpers (Essential, 15 min): https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md
