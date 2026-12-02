# 2.5 Streaming

**Outcome:** you can stream a response that includes tool calls and show progress to a user.

**Maturity:** basic text streaming and the event model in this lesson are **Established**. The docs mark the streaming page `stable`, and streaming is available on every model. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) **Fine-grained tool streaming** (section 7) is documented as stable, but its output can be invalid JSON, so the content team treats it as **Emerging** in practice. That label is our judgement, not the docs'. Recovery after a failure in the middle of a stream is a manual pattern whose steps differ by model version, so check it each time. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**Maturity of the added production material (added 2026-11, deepening):** SSE as a browser transport is **Established** (MDN, FastAPI docs). Relaying a Claude stream through your own endpoint is a common pattern, but Anthropic's docs do not describe it, so the relay design in this lesson is the content team's judgement. Thinking `display: "updates"` and `between_tools` are **Experimental to Emerging** (beta header, few models). The tool runner is marked `beta` on its docs page. Billing for a cancelled stream is not documented on any page we read. ([resources.md](resources.md))

**Run status of the code in this lesson:** the code blocks in this lesson were not run by the content team in their current form. `code-check.md` records an offline run on 2026-11-27 (Python 3.12.13, anthropic 2.14.0) of other files' blocks (lab steps 13 to 19, the exercise check against the reference relay, debug Part 2). It also holds a record for an older version of the Part 6 sketch, which has since been rewritten. The current Part 6 helpers (`recovery_action`, `with_continue`) and the section 4 WebSocket sketch have no run record. The `recovery_action` function is pure and could be run offline, but it was not run in this edit. Part 4, Part 5 and the tool runner block need the live API or the `fastapi` package. You run and verify all of them in the lab.

**Cost note:** this topic calls a model, so running the lab has a small cost. You need an Anthropic API key with credit.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." An agent that a person watches must show what it is doing while it works. Streaming is how the Claude API lets you do that.

**In real systems**

In topic 2.2 your loop called the model and waited. Nothing appeared until the whole response was ready. With several tool rounds, the user stares at a blank screen for the whole run.

Streaming changes how the response arrives. You receive it in small pieces as the model generates it. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) So you can print text as it is written, and print a status line such as "calling list_calendar_events..." the moment the model starts a tool call.

There is a second, less visible reason. For requests with a large `max_tokens`, the SDK requires streaming, to avoid HTTP timeouts. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) The thinking page states the threshold: the SDK requires streaming when `max_tokens` is greater than 21,333. This is a check inside the SDK, not a rule of the API. The SDK also raises `ValueError` for a non-streaming request that it expects to take longer than about 10 minutes. Using `stream=True`, or overriding `timeout`, removes that error. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

(added 2026-11, deepening) Production streaming has more to it than printing text. This lesson now also covers: relaying a stream to a web browser, cancelling when the client leaves, measuring time to first token, streaming thinking and citations inside the tool loop, starting tools early, buffering, timeouts, and recovery. Sections 3.8 to 3.12 explain the ideas. Sections 5 (Parts 4 to 6) and 6 show them in code.

The module lab for this module (Lab 2) asks for "streamed progress" on your own loop. This lesson gives you that piece.

---

## 2. Prerequisites

You need two earlier topics.

- **2.2 Tool use and the hand-written agent loop.** You must know what `tool_use` and `tool_result` blocks are, what a content block is, and how the loop repeats while `stop_reason` is `"tool_use"`. This lesson changes that loop. It reuses the 2.2 script: `client`, `MODEL`, `tools` and `run_tool`.
- **1.4 Async code.** You must be able to write `async def`, use `await`, and run several slow calls at the same time with a timeout. Parts 1 to 3 are synchronous. Async from 1.4 (tasks, `task.cancel`, `CancelledError`, `asyncio.timeout`, async generators) is needed for section 6, the section 4 WebSocket sketch, Parts 4 and 6, lab steps 11 and 14 to 18, and exercise Part B.

Nothing else is assumed beyond basic Python. (added 2026-11, deepening) Part 4, the WebSocket sketch in section 4 and lab step 20 assume no web framework knowledge beyond the short "Terms used from here on" block placed before 3.8.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What streaming is

**Streaming** means the API sends the response incrementally, in pieces, instead of all at once at the end. You turn it on by setting `"stream": true` on the request. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

The pieces travel as **server-sent events**, shortened to **SSE**. This is a way for a server to keep one HTTP response open and push a series of small messages down it. Each small message is called an **event**. Each event has a type (a name) and some data. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

Streaming does not change what the model says. It changes only how the response is delivered. At the end you can still get the complete `Message`, identical to what `client.messages.create()` returns. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

### 3.2 The events, in order

Every streamed response follows the same flow. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

1. `message_start` — one event. It holds a `Message` whose `content` is still empty.
2. For each content block, a group of three kinds of event:
   - `content_block_start` — the block begins.
   - `content_block_delta` — zero or more of these. Each carries one small piece of the block.
   - `content_block_stop` — the block is finished.
3. `message_delta` — one or more events with changes to the top level of the message, such as `stop_reason`.
4. `message_stop` — the response is over.

A **delta** is a small change to add to what you already have. A text delta is the next few characters of the text.

Each content block event carries an `index`. The index is the block's position in the final `content` list. A streamed tool-use response may have a `text` block at index 0 and a `tool_use` block at index 1. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

Two more things can appear.

- `ping` events may appear any number of times. They carry nothing you need.
- New event types may be added later. Your code must handle an event type it does not know without crashing. In practice: ignore it. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

### 3.3 The kinds of delta

A `content_block_delta` event holds a `delta` with its own `type`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

| Delta type | Field | What it updates |
|---|---|---|
| `text_delta` | `text` | A `text` block. |
| `input_json_delta` | `partial_json` | The `input` of a `tool_use` block. |
| `thinking_delta` | `thinking` | A thinking block (see the note below). |
| `signature_delta` | `signature` | Sent just before the `content_block_stop` of a thinking block. It verifies the thinking's integrity. |

Source for the table: [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming).

Note on thinking: extended thinking is a request setting that lets the model reason before it answers. A later topic covers it. You only need to know here that those two delta types exist, so that your code does not treat them as text.

### 3.4 How a tool call looks in a stream

This is the new part compared with 2.2.

In 2.2, a `tool_use` block arrived whole: `id`, `name` and a complete `input`. In a stream it arrives in three stages. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))

1. `content_block_start` carries the block with its `id` and `name`, but `input` is an empty object: `{"type":"tool_use","id":"toolu_...","name":"get_weather","input":{}}`. The empty `input` is only a placeholder.
2. `input_json_delta` events follow. Each has a `partial_json` field holding a fragment of a JSON string.
3. `content_block_stop` ends the block.

A fragment is not valid JSON on its own. It might be `{"ci` and the next might be `ty": "Paris"}`. So the rule is: **accumulate, then parse**. Join the fragment strings together, and parse the result only when `content_block_stop` arrives. The final `tool_use.input` is always an object. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

The docs state the rule as a three-step contract. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))

- On `content_block_start` with `type: "tool_use"`: set `input_json = ""`.
- On each `input_json_delta`: do `input_json += event.delta.partial_json`.
- On `content_block_stop`: parse. Guard the parse, meaning wrap it in `try` / `except`.

By default the API buffers each key and each value of `input` until it is complete. So there can be pauses between events while the model generates a value. This is normal. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

### 3.5 How a streamed turn ends

A turn that wants tools ends with a `message_delta` event whose `delta.stop_reason` is `"tool_use"`, followed by `message_stop`. A text-only turn ends with `"end_turn"`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

The `usage` token counts in `message_delta` are cumulative. They are running totals, not amounts to add up. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

### 3.6 The SDK helper does the bookkeeping

You do not have to track all of this by hand. The Python SDK has a helper, `client.messages.stream(...)`. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))

- It returns a `MessageStreamManager`. This is a **context manager**: an object you use with Python's `with` statement, which sets something up on entry and cleans it up on exit.
- Inside the `with` block you get a `MessageStream`. You can loop over it to receive events. It also accumulates the message for you as events arrive.
- When the `with` block exits, the stream is cancelled. `stream.close()` closes it early.

The helper gives you four useful things. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

| Helper | What it gives you |
|---|---|
| `stream.text_stream` | Just the text pieces, one string at a time. |
| `for event in stream` | Every event. Besides the raw events it adds helper events: `text` (with `event.text` and `event.snapshot`), `input_json` (with `event.partial_json` and `event.snapshot`), `content_block_stop` (with `event.content_block`, a fully accumulated block) and `message_stop` (with `event.message`). |
| `stream.get_final_message()` | The complete accumulated `Message`. |
| `stream.get_final_text()` | All `text` blocks joined into one string. |

The key one for this lesson is `get_final_message()`. Its `content` already holds complete `tool_use` blocks with parsed `input`. So your loop can show progress from the events, and then run tools from the final message exactly as in 2.2.

### 3.7 The API still does not run your tool

A streamed tool call is the same request as in 2.2, received in a different way. Your code still has to run the tool, send the `tool_result`, and then stream the next turn. The streaming page does not state this as a sentence. It is the content team's reading of the 2.2 loop rules together with the stream: the stream ends with `stop_reason` `"tool_use"`, which in 2.2 means "your move". ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

### Terms used from here on (added 2026-11, deepening)

Short definitions for words that sections 3.8 onward, Parts 4 to 6 and lab step 20 use. They are plain-language explanations, not quotes, except where a source is named.

- **Adaptive thinking and effort**: request settings that let the model decide how much to think, and how hard. The thinking topic covers them. (First used in 3.8.)
- **Keep-all models**: models that keep earlier turns' thinking in context, so it is billed as input. (First used in 3.8.)
- **`server_tool_use`**: a server tool call block whose `id` starts with `srvtoolu_`. It is run by Anthropic, not by your code. (First used in 3.8; section 6 has more.)
- **WebSocket**: a two-way connection between a browser and a server, where either side can send messages at any time (MDN: "a two-way interactive communication session between the user's browser and a server"). ([mdn-websockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API))
- **FastAPI**: a Python web framework. You write an `async def` function and mark it with a decorator such as `@app.get("/chat")`, which tells FastAPI to call that function when an HTTP request arrives for that path. A decorator is a line starting with `@` placed above a function to register or change it. ([fastapi-sse](https://fastapi.tiangolo.com/tutorial/server-sent-events/))
- **ASGI server, uvicorn**: FastAPI does not listen on a network port by itself. An ASGI server runs the app and does that. `uvicorn` is one such server. The choice of uvicorn is the team's: the FastAPI SSE page does not say which server to use (lab step 20).
- **Idempotent**: safe to run twice with the same effect as running once. Reading a calendar is idempotent. Sending an email is not.
- **p95**: the value that 95% of your measured runs are at or under. With 20 runs it is about the 19th fastest. It shows the slow tail that a median hides.
- **EventSource**: the browser's built-in JavaScript object that opens an SSE connection and fires an event per message. (It is first used in the section 4 relay diagram.) ([mdn-sse](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events))
- **Proxy and Nginx**: a proxy is a server between the browser and your app. It may buffer responses, which makes a live stream arrive in lumps. Nginx is one such server. (First used in 3.12.)

### 3.8 Thinking inside the tool loop (added 2026-11, deepening)

Extended thinking is covered in a later topic, but a streamed tool loop meets it at once, so the rules that matter here are below. This section uses terms (adaptive thinking, effort, keep-all models, `server_tool_use`) that the "Terms used from here on" block just above defines in one line each.

**Pass thinking back unchanged.** In a tool loop, every `thinking` block and every `redacted_thinking` block from the assistant turn must be sent back complete and unmodified together with the `tool_use` block. Modified thinking blocks are rejected with a 400 error. If you filter blocks with `block.type == "thinking"` only, you silently drop `redacted_thinking` blocks and break the protocol. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Do not rebuild thinking from deltas.** The thinking page tells you to use the SDK accumulation helper (`stream.get_final_message()`) "instead of concatenating deltas yourself". With `display: "summarized"`, the `thinking_delta` text is a summary, while the signature covers the full thinking. So text you join from deltas is not the block the API expects back. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Signature timing.** `signature_delta` arrives inside a `content_block_delta` just before `content_block_stop`. The `signature` field is opaque. Do not parse it. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**The `thinking.display` values.** ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

| Value | What streams |
|---|---|
| `"summarized"` | Summary text streams as `thinking_delta`. |
| `"omitted"` | Empty `thinking`: one empty `thinking_delta`, then one `signature_delta`. |
| `"updates"` (beta) | Reasoning blocks stay empty. Only progress-update blocks carry text. Needs the beta header `thinking-display-updates-2026-08-18`. Without it you get a 400 `invalid_request_error`. |

**Progress updates.** On the models the thinking page lists (Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1, Opus 5.5, Sonnet 5.5, Fable 5), the model can write a note for the person watching the agent. It comes back as its own `thinking` block with its own `signature`. It sits immediately before the `tool_use` or `server_tool_use` block it introduces. There is at most one per tool call, and the model may skip any. While streaming, "expect a pause of several seconds before a progress-update block opens". Under `"updates"`, treat a block as a progress update once a `thinking_delta` carries non-empty text. Render nothing for empty blocks. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

On Sonnet 5.5 only, `thinking: {type: "between_tools"}` turns off up-front thinking and returns progress updates with summary text. It is accepted only at effort `high` or below (400 at `xhigh` or `max`). It takes no `display`, `budget_tokens` or `block_binding` (400 if you send them). ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Progress-update text is a summary, normally a sentence or two, and the full update counts toward `usage.output_tokens`. If a response stops on `max_tokens`, `model_context_window_exceeded` or `stop_sequence` soon after a tool call, the last block can be a progress-update block whose text is exactly `This part of the response was interrupted before it finished.` (empty under `"omitted"`). To continue, pass the assistant turn back unchanged and append a new `user` message with a `tool_result` for each `tool_use`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Interleaved thinking and cost.** Interleaved thinking is automatic with adaptive thinking on supported models: thinking blocks appear between tool calls inside one turn. The whole tool loop is one assistant turn and runs in one thinking mode. Toggling thinking in the middle of that turn silently disables thinking for that request. On keep-all models (Opus 4.5 and later Opus, Sonnet 4.6 and later, Haiku 5.5, Fable and Mythos models) the thinking of earlier turns stays in context and is billed as input. On last-turn-only models the API strips older blocks. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Content team's advice: show users `text` deltas and, if the model supports it and you want a status line, `"updates"` progress text. Do not show raw thinking text by default. Build the assistant turn from `get_final_message().content`. ([resources.md](resources.md))

### 3.9 Citations in a stream (added 2026-11, deepening)

When a request uses citations, they arrive as a delta type too. The citations page says: "For streaming responses, citations arrive as a `citations_delta` delta type inside `content_block_delta` events. Each delta contains a single citation to add to the `citations` list on the current `text` content block." ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

The shape is:

```json
{"type": "content_block_delta", "index": 0,
 "delta": {"type": "citations_delta",
           "citation": {"type": "char_location", "cited_text": "...", "document_index": 0}}}
```

(Fields after `document_index` are cut here. This is the page's own example shape, shortened.) The citation types read on that page were `char_location` (plain text: `cited_text`, `document_index`, `document_title`, `start_char_index`, `end_char_index`) and `content_block_location` (custom content: `start_block_index`, `end_block_index`). Claude cannot cite images, so a scanned PDF with no extractable text cannot be cited. The PDF page-location shape was not read, and the SDK helpers page does not list a `citations` helper event. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

So this adds a fifth delta kind to the table in 3.3. Content team's advice: append each citation to the current text block's list, or let `get_final_message()` do it, and show citations after the block closes, because one delta carries only one citation. ([resources.md](resources.md))

### 3.10 Time to first token and tokens per second (added 2026-11, deepening)

Anthropic's definition: "Time to first token (TTFT): ... the time it takes for the model to generate the first token of the response, from when the prompt was sent." The latency page says it is "particularly relevant when you're using streaming", and that streaming "can significantly improve the perceived responsiveness". "Baseline latency" is a separate term on that page. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

The docs give no tokens-per-second formula and no SDK timing field. What a stream does expose: `message_start` carries `usage` with `input_tokens` and a small `output_tokens`. `message_delta.usage.output_tokens` is cumulative. The final `Message` from `get_final_message()` has `usage`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) So you build the measurement from a clock plus the final `usage.output_tokens`. That method is the content team's, not the docs'. Section 5 Part 5 shows it.

Why a single number misleads. With thinking on, "text sometimes arrives in larger chunks alternating with smaller, token-by-token delivery", because the system "processes content in batches". So gaps between chunks are not a clean speed measure. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Log the request ID with each measurement. The Python SDK page says object responses provide a `_request_id` property, added from the `request-id` response header, and its example is a non-streamed `messages.create()` result. **Unverified:** the page does not say whether the `Message` returned by `stream.get_final_message()` carries `_request_id`. If it prints `None`, record that and check the Python SDK page. For the `request-id` header, the Python SDK page shows `.with_streaming_response.create(...)` with `response.headers.get("request-id")`. That route streams the raw HTTP body (read with `iter_lines`), not the `messages.stream` helper events, so it is a separate route and does not give `get_final_message()`. The page also shows `.with_raw_response`, which reads the whole body at once. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### 3.11 Starting a tool at content_block_stop (added 2026-11, deepening)

What the docs support: each content block ends with its own `content_block_stop`. The `input_json_delta` fragments are accumulated and parsed at that event. The stream then continues with `message_delta` (which holds `stop_reason`) and `message_stop`. The Python helper event `content_block_stop` carries `event.content_block`, the full accumulated block. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))

What the docs do not say: no page we opened says "you may run a tool before the message ends". That an early start is allowed is the content team's reading of the event model. The risks follow from it. The final `stop_reason` and any `max_tokens` cut-off are not known until `message_delta`. With fine-grained streaming, a parameter can be cut off or invalid, so never run a tool on input that failed to parse. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))

Content team's rules, untested:

1. Start early only for read-only, idempotent tools. For example, start the call with `asyncio.create_task` while the model finishes other blocks.
2. Still wait for `message_delta` before you send the next request. Collect all tool results, then check `stop_reason == "tool_use"`.
3. Never start a write tool early. A `max_tokens` cut-off or a refusal can still end the turn.
4. If the input does not parse, do not run the tool. Send the `INVALID_JSON` `tool_result` from section 7.

Lab step 18 runs this offline with a fake model and compares early and late start; exercise Part B R11 codes the gate.

([resources.md](resources.md))

### 3.12 Refusals, buffering and backpressure (added 2026-11, deepening)

**Refusals in a stream.** After a mid-stream refusal, the stream ends with `stop_reason: "refusal"`. A `stop_details` object (`category`, `explanation`; either can be `null`) arrives on the `message_delta` event. A refusal is an HTTP 200, so error-rate monitoring will not see it. Reset context (remove or rephrase the triggering turn) before you continue, or retry on another model. Never run recovery after a refusal (content team's advice). ([handle-streaming-refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals))

Two caveats, as reported to us from the same page by the content review (not re-read in this edit, so confirm them on the page): (1) re-sending a refused request unchanged to the same model usually gets refused again, so a plain same-model retry is not a fix; (2) a `reasoning_extraction` refusal is an exception to "retry on another model": change the prompt instead. The page also names server-side fallback and fallback credit. This lesson did not read those two features, so it does not explain them. ([handle-streaming-refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals))

**Backpressure** means a slow reader holding back a fast writer. The docs do not describe backpressure between the API and the SDK. The only verified items: SDK message accumulation (`get_final_message`) holds events in memory, while `create(..., stream=True)` "uses less memory (it doesn't build up a final message object for you)". ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) Content team's reading, not stated by the SDK docs: a slow consumer reading from an async generator naturally slows reading from the HTTP stream. Do slow work (database writes, UI rendering) outside the read loop, for example through a bounded `asyncio.Queue`. Drop or coalesce text chunks if the UI cannot keep up. Joining 20 to 50 ms of text into one SSE message cuts the event count. ([resources.md](resources.md))

**Buffering on the way to the screen.** Nginx buffering needs `X-Accel-Buffering: no`. Quiet connections can be closed by idle proxies, so send comment or ping lines about every 15 seconds. WebSocket has no backpressure. In Python, use `print(..., flush=True)`. ([fastapi-sse](https://fastapi.tiangolo.com/tutorial/server-sent-events/), [sse-starlette](https://raw.githubusercontent.com/sysid/sse-starlette/main/README.md), [mdn-websockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API))

---

## 4. Architecture and execution flow

### Diagram: one streamed tool round, then the final answer

```mermaid
sequenceDiagram
    participant P as Person at the terminal
    participant U as Your code (the loop)
    participant M as Claude API
    participant T as Your tool functions

    U->>M: messages + tools, as a stream
    M-->>U: message_start
    M-->>U: text deltas (block 0)
    U-->>P: print each text piece at once
    M-->>U: content_block_start (block 1, tool_use, name known)
    U-->>P: print "[calling list_calendar_events...]"
    M-->>U: input_json_delta fragments, then content_block_stop
    M-->>U: message_delta (stop_reason = "tool_use"), message_stop
    Note over U: get_final_message() gives the complete Message
    U->>T: run_tool(name, input)
    T-->>U: result or error
    U-->>P: print "[list_calendar_events done]"
    Note over U: append assistant message, then user tool_result message
    U->>M: longer messages + the same tools, as a new stream
    M-->>U: text deltas, then message_delta (stop_reason = "end_turn")
    U-->>P: print the final answer as it arrives
```

### The events of one tool-use turn, as a timeline

This outline was built by the content team from the event flow described in the docs. It is a schematic, not a copy of real output. The fragments shown are made up. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

```text
message_start          message with empty content
content_block_start    index 0, type "text"
content_block_delta    index 0, text_delta        "I'll check"
content_block_delta    index 0, text_delta        " your calendar."
content_block_stop     index 0
content_block_start    index 1, type "tool_use", id "toolu_...", name known, input {}
content_block_delta    index 1, input_json_delta  partial_json fragment
content_block_delta    index 1, input_json_delta  partial_json fragment
content_block_stop     index 1                    <- now the input can be parsed
message_delta          stop_reason "tool_use", cumulative usage
message_stop
(ping events may appear anywhere in between)
```

Not run by the content team — you will run and verify it in the lab.

### Step by step

1. **You open a stream.** You call `client.messages.stream(...)` in a `with` statement, with the same `model`, `max_tokens`, `tools` and `messages` as in 2.2. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
2. **`message_start` arrives.** The message exists but its `content` is empty. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
3. **Text arrives as deltas.** For each one, you print the piece immediately. The helper also adds it to the message it is building. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))
4. **A `tool_use` block starts.** `content_block_start` already carries the tool's `name`. This is the earliest moment you can tell the user which tool is being called. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
5. **The tool input arrives as fragments.** `input_json_delta` events carry `partial_json` strings. They are joined, by you or by the helper. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
6. **The block stops.** On `content_block_stop` the joined string is parsed into an object. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))
7. **The turn ends.** `message_delta` carries the `stop_reason`. Then `message_stop` arrives. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
8. **You take the final message.** `stream.get_final_message()` returns the complete `Message`. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))
9. **From here it is the 2.2 loop.** If `stop_reason` is `"tool_use"`, run each tool, append the assistant message and one user message of `tool_result` blocks, and go back to step 1 with a new stream. Otherwise, exit. (Content team's advice, built on the 2.2 loop.)

### Relaying a stream to a web browser (added 2026-11, deepening)

So far the "person" sat at a terminal. A web app has a browser in between. The browser must never hold your API key, so your server calls Claude and passes progress on. This is a **relay**.

```mermaid
sequenceDiagram
    participant B as Browser (EventSource)
    participant S as Your server (SSE endpoint)
    participant M as Claude API
    B->>S: GET /chat (opens one long response)
    S->>M: messages.stream(...)
    M-->>S: Anthropic events
    S-->>B: event: text / tool_start / tool_done / progress
    Note over S,B: comment line every ~15 s while a tool runs
    S-->>B: event: done
    B->>B: close() on done
    Note over B,S: if the tab closes, the server generator is cancelled
```

**The SSE wire format (MDN).** The server must answer with MIME type `text/event-stream`. The stream is UTF-8 text. Messages are separated by a blank line. Each line is `field: value`. The fields are `event` (the event name; if absent the browser calls `onmessage`), `data` (several `data:` lines in a row are joined with a newline), `id` (sets the last event ID) and `retry` (reconnect delay in integer milliseconds). Other field names are ignored. A line that starts with a colon is a comment and is ignored. A server can send one periodically to stop the connection timing out. ([mdn-sse](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events))

**Browser behaviour (MDN).** `EventSource` reconnects by default if the connection closes. `.close()` ends it. Without HTTP/2, browsers limit SSE to 6 open connections per browser and domain. With HTTP/2 the limit is negotiated (default 100). The MDN page does not say whether `Last-Event-ID` is sent on reconnect, and does not say whether `EventSource` is GET-only. We could not verify either, so test it before you rely on it. ([mdn-sse](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events))

**Which events to forward.** Anthropic's docs do not specify this. What they give: the raw stream is already SSE (`event: <type>` plus `data: {json}`), `ping` events can appear anywhere, new event types may be added, and `error` events can arrive after a 200. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) The relay design below is content team's advice, untested:

1. Keep the API key on the server.
2. Do not forward raw Anthropic events. Map them to a small set you own: `text` (the delta), `tool_start` (tool name), `tool_done`, `progress` (a progress-update text), `error`, `done`. Send each as one SSE message: `event:` plus one-line JSON `data:`.
3. Send a comment ping about every 15 seconds while a tool runs, because the model is silent during tool execution.
4. Send `X-Accel-Buffering: no` behind Nginx.
5. Send a final `done` event so the browser can tell a finished stream from a dropped one. `EventSource` reconnects when a connection closes, which would run the request again. Close it in the `done` handler.

**SSE or WebSocket?** For one-way output, SSE is simpler: plain HTTP and built-in reconnect. Choose WebSocket only when the browser must send messages during a run, for example a Stop button without a second HTTP call (content team's advice). MDN says the `WebSocket` interface has no backpressure: if messages arrive faster than the app can process them, the browser buffers them (memory), or becomes unresponsive at 100% CPU, or both. MDN points to the WebTransport API for backpressure and calls `WebSocketStream` non-standard and less supported. ([mdn-websockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API))

**WebSocket relay sketch with Stop and disconnect (added 2026-11, deepening)**

What the FastAPI WebSockets page shows: `@app.websocket("/ws")` on `async def websocket_endpoint(websocket: WebSocket)`; `await websocket.accept()`; then `await websocket.receive_text()` and `await websocket.send_text(...)` in a loop. When the connection closes, `receive_text()` raises `WebSocketDisconnect` (import from `fastapi`). The page has no Claude, Stop-message or task-cancel example. The sketch below is the content team's design and was not verified. Message shape (ours): the browser sends `{"type": "start", "q": "..."}` or `{"type": "stop"}`; the server sends `{"event": "text", "t": "..."}`, `{"event": "done"}` or `{"event": "error", "type": "..."}`. ([fastapi-ws](https://fastapi.tiangolo.com/advanced/websockets/))

```python
import asyncio, contextlib, json
import anthropic
from anthropic import AsyncAnthropic
from fastapi import FastAPI, WebSocket, WebSocketDisconnect

app = FastAPI()
client = AsyncAnthropic()

async def cancel_and_wait(task):
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError):
        await task                                    # lets pump's clean-up finish, logs nothing lost

async def pump(ws: WebSocket, q: str):
    try:
        async with client.messages.stream(
            max_tokens=1024, model="claude-haiku-5-5",
            messages=[{"role": "user", "content": q}],
        ) as stream:
            async for text in stream.text_stream:
                await ws.send_text(json.dumps({"event": "text", "t": text}))
        await ws.send_text(json.dumps({"event": "done"}))
    except anthropic.APIStatusError as e:
        await ws.send_text(json.dumps({"event": "error", "type": e.type}))

@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    task = None
    try:
        while True:                                   # receive loop runs beside the task
            msg = json.loads(await ws.receive_text())
            if task and task.done():
                task = None                           # finished run: allow a new "start"
            if msg["type"] == "start" and task is None:
                task = asyncio.create_task(pump(ws, msg["q"]))
            elif msg["type"] == "stop" and task:
                await cancel_and_wait(task)           # closes the upstream stream
                task = None
    except WebSocketDisconnect:
        pass                                          # tab closed
    finally:
        if task:
            await cancel_and_wait(task)               # always cancel on exit
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Why two pieces run at once: `receive_text()` blocks, so the stream runs as an `asyncio.Task` while the loop waits for the next browser message. `task.cancel()` throws `CancelledError` into the stream read, and leaving `async with` cancels the upstream stream (helpers page). We do not catch `CancelledError` inside `pump`, so it propagates. `cancel_and_wait` awaits the cancelled task and suppresses only `CancelledError`, so the clean-up inside `pump` finishes before the socket handler moves on. Before each message, a finished task is reset to `None`, so one socket can run several questions one after another (and only one at a time). ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md), [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) Failure modes: a `start` sent while a run is still going is silently ignored; an exception other than `APIStatusError` raised in `pump` (for example a send on a closed socket) is not caught there, and stays unseen until the task is awaited by `cancel_and_wait`, where it would propagate; awaiting inside `finally` is itself untested; the page keeps its connection list in memory, so this is single-process only; MDN says `WebSocket` has no backpressure, so a slow browser makes the browser buffer messages. `send_json` is not confirmed by the page we opened, so the sketch uses `send_text(json.dumps(...))`. Untested: what a cancelled stream is billed (section 6).

---

## 5. Small working example

Six parts. Part 1 streams plain text. Part 2 is the outcome of this lesson: the 2.2 loop, streamed, with progress lines. Part 3 shows what the helper does for you underneath. (added 2026-11, deepening) Parts 4 to 6 are the production additions: Part 4 relays a stream over SSE, Part 5 measures time to first token, Part 6 adds a timeout and a recovery path.

### Part 1 — stream plain text (learning prototype)

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment

with client.messages.stream(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello"}],
    model="claude-opus-5-5",
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)
```

Not run by the content team — you will run and verify it in the lab.

From the docs, with two changes: we added the `import anthropic` line, which the page's snippet leaves out, and the comment. Source: [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)

**What each important part does**

- `client.messages.stream(...)` takes the same arguments as `client.messages.create(...)`. It opens a stream instead of waiting for a whole response. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- `with ... as stream:` is the context manager. When the block ends, the stream is cancelled, so the connection is not left open. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))
- `stream.text_stream` yields only the text pieces, as plain strings.
- `end=""` stops `print` adding a new line after every piece. Without it, each few characters would sit on their own line.
- `flush=True` pushes each piece to the screen at once. Without it, output can sit in a buffer and appear in lumps, so the progress looks buffered. (Content team's advice.)
- The model ID here is the one in the docs sample. Part 2 uses the `MODEL` constant from your 2.2 script.

### Part 2 — the 2.2 loop, streamed, with progress (learning prototype)

This replaces Part 2 of your 2.2 script. Keep Part 1 of that script above it unchanged: the imports, `client`, `MODEL`, `tools` and `run_tool`.

```python
TASK = ("Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow "
        "unless I have a clash.")
messages = [{"role": "user", "content": TASK}]
MAX_TURNS = 10  # our safeguard, kept from 2.2

for _ in range(MAX_TURNS):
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
    if response.stop_reason != "tool_use":
        break
    tool_results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
                print(f"[{block.name} done]", flush=True)
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})
                print(f"[{block.name} failed]", flush=True)
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": tool_results})

print()
if response.stop_reason == "tool_use":
    print(f"Stopped after {MAX_TURNS} turns without a final answer.")
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's combination of three sources, and no docs page shows it in this exact form: the 2.2 loop, the `text` event from the SDK helpers sample ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md)), and the `content_block_start` check from the docs' accumulation sample ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming)). The progress lines and the turn cap are our additions.

**What each important part does**

- `client.messages.stream(...)` is the only change to how the model is called. In 2.2 this line was `client.messages.create(...)`. Everything the request contains is the same, and `tools` is still sent on every turn.
- `for event in stream:` receives every event, both raw events and the helper's extra ones. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))
- `event.type == "text"` is the helper's text event. `event.text` is the new piece only. We print it at once. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))
- `event.type == "content_block_start"` with `event.content_block.type == "tool_use"` is the moment a tool call begins. The block already has its `name`, so we print a status line. Its `input` is still an empty placeholder at this point, so we do not read it here. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- There is no `else` branch. Every other event type, including `ping` and any type added in future, is ignored. That is how this code "handles unknown event types gracefully". ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- We do not print the `partial_json` fragments. Show the user the tool name only. Raw half-finished JSON is noise to an end user. (Content team's advice.)
- `response = stream.get_final_message()` gives the complete `Message`, identical to what `create()` would have returned. Its `tool_use` blocks have full, parsed `input`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) It is called after the `for` loop has read the whole stream, and still inside the `with` block.
- From `if response.stop_reason != "tool_use"` down, the code is the 2.2 loop. The only additions are the two `print` lines that say whether each tool finished or failed.
- `messages.append({"role": "assistant", "content": response.content})` uses the final message's content, unchanged, as in 2.2. (Content team's advice: use `get_final_message().content`.)
- The final answer is not printed at the end. It was already printed, piece by piece, as it streamed. The last `print()` only ends the line.
- `MAX_TURNS` and the check after the loop are kept from 2.2. Streaming does not remove the need for a hard stop. (Content team's advice.)
- `tool_choice` is not set, so the default `auto` applies. The streaming page's own tool example forces a tool with `tool_choice={"type": "any"}`. The 2.2 lesson notes that forcing a tool returns a 400 error on some newer models, so we do not copy that. (Content team's advice.)

**What this prototype does not do**

- It does not handle an error that arrives in the middle of a stream. Section 6 shows the shape of that.
- Like the 2.2 prototype, it treats every stop reason except `tool_use` as "finished".
- It has no timeout around the stream.

### Part 3 — under the hood: joining the fragments yourself (learning prototype)

You will rarely need this, because `get_final_message()` does it. Read it to see the accumulation contract from section 3.4 as code. It needs `import json` and `import anthropic` at the top of the file, and Python 3.10 or later for `match`.

```python
client = anthropic.Anthropic()
tool_inputs: dict[int, str] = {}  # index -> accumulated JSON string
weather_tool = {
    "name": "get_weather",
    "description": "Get current weather for a city",
    "input_schema": {"type": "object",
                     "properties": {"city": {"type": "string"}},
                     "required": ["city"]},
}

with client.messages.stream(
    model="claude-opus-5-5",
    max_tokens=1024,
    tools=[weather_tool],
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
                    print(f"Invalid tool input: {raw_input}")
                else:
                    print(f"Tool input: {parsed}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs. What we changed: we moved the tool definition into a `weather_tool` variable, removed the line `"eager_input_streaming": True` (section 7 explains it), and removed two comments. The docs say the accumulation applies with or without that setting. Source: [fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming)

**What each important part does**

- `tool_inputs` is a dictionary keyed by block `index`. One response can hold several `tool_use` blocks, so one string variable is not enough. The index tells you which block a fragment belongs to. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- The first `case` starts an empty string when a `tool_use` block begins.
- The second `case` appends each `partial_json` fragment to the string for that index.
- The third `case` runs when a block stops, and only for indexes we were tracking. It skips `text` blocks.
- `json.loads` is inside `try` / `except`. This is the "guard the parse" rule. The accumulated string is not guaranteed to be valid JSON. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))
- A `match` with no matching `case` does nothing, so unknown event types are ignored here too.

### Part 4 — relay a stream to a browser over SSE (learning prototype) (added 2026-11, deepening)

The endpoint shape comes from the FastAPI SSE page (version 0.135.0 or later, plus an ASGI server such as uvicorn). The Claude part comes from the async stream in section 6 and the cancel-on-disconnect sketch in resources.md. It needs Python 3.10 or later.

```python
import asyncio
from collections.abc import AsyncIterable

import anthropic
from anthropic import AsyncAnthropic
from fastapi import FastAPI
from fastapi.sse import EventSourceResponse, ServerSentEvent

app = FastAPI()
client = AsyncAnthropic()  # key stays on the server


@app.get("/chat", response_class=EventSourceResponse)
async def chat(q: str) -> AsyncIterable[ServerSentEvent]:
    try:
        async with client.messages.stream(
            max_tokens=1024, model="claude-haiku-5-5",
            messages=[{"role": "user", "content": q}],
        ) as stream:
            async for text in stream.text_stream:
                yield ServerSentEvent(data={"t": text}, event="text")
        yield ServerSentEvent(data={"ok": True}, event="done")
    except anthropic.APIStatusError as e:
        yield ServerSentEvent(data={"type": e.type}, event="error")
    except asyncio.CancelledError:
        # the client went away; leaving "async with" cancels the upstream stream
        raise
    finally:
        print("relay finished")  # log here to prove cancel works
```

Not run by the content team — you will run and verify it in the lab.

What changed from the sources: the FastAPI sample streams items and never calls Claude; we replaced the loop with a Claude stream and mapped output to our own event names `text`, `done` and `error`. The `data={"t": text}` dict form follows the FastAPI page: "The `data` field is always encoded as JSON. You can pass any value that can be serialized as JSON, including Pydantic models." For text without JSON encoding the page documents `raw_data` instead (useful for "pre-formatted text, log lines, or special 'sentinel' values like `[DONE]`"); `data` and `raw_data` are mutually exclusive on one event. ([fastapi-sse](https://fastapi.tiangolo.com/tutorial/server-sent-events/)) The `error` branch is our addition from the handle-errors facts.

- `response_class=EventSourceResponse` and `yield` in an async path operation make FastAPI send `text/event-stream`. FastAPI sends a keep-alive `ping` comment every 15 seconds when idle, sets `Cache-Control: no-cache`, and sets `X-Accel-Buffering: no` so proxies such as Nginx do not buffer. ([fastapi-sse](https://fastapi.tiangolo.com/tutorial/server-sent-events/))
- The alternative package is `sse-starlette` (`pip install sse-starlette`, `EventSourceResponse(generate_events())`). Its ping interval defaults to 15 seconds (`0` disables). The README's error-handling example catches `asyncio.CancelledError` with the comment "Client disconnected - perform cleanup" and re-raises it (the README does not state this in prose). `request.is_disconnected()` can be checked in loops. Version 3.7.1 needs Python 3.11 or later. ([sse-starlette](https://raw.githubusercontent.com/sysid/sse-starlette/main/README.md))
- asyncio rules for cancellation: use `try/finally` for clean-up. If you catch `asyncio.CancelledError`, generally re-raise it after clean-up. It subclasses `BaseException`, so `except Exception` does not catch it. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- Leaving `async with client.messages.stream(...)` cancels the stream (helpers page: "The stream will be cancelled when the context manager exits"; `.close()` "Aborts the request"). ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))
- Test it: start a long answer, close the browser tab, confirm the generator is cancelled (the `finally` log), and compare Console token usage. Do not promise users a refund or a saving until you measure it, because billing for a cancelled stream is undocumented on the pages we read (section 7). ([resources.md](resources.md))
- Plain FastAPI `StreamingResponse` and Starlette disconnect behaviour were not verified. A `CancelledError` catch on disconnect appears only in the sse-starlette README's example.

### Part 5 — measure time to first token and tokens per second (learning prototype) (added 2026-11, deepening)

This is the content team's method from resources.md. The docs give no formula (section 3.10). It reuses `client` and `MODEL` from the 2.2 script.

```python
import time

t0 = time.perf_counter()
first_block = ttft = None
with client.messages.stream(
    model=MODEL, max_tokens=1024, messages=[{"role": "user", "content": "Hello"}]
) as stream:
    for event in stream:
        now = time.perf_counter() - t0
        if first_block is None and event.type == "content_block_start":
            first_block = now          # first block of any type
        if ttft is None and event.type == "text":
            ttft = now                 # first visible text
    final = stream.get_final_message()
total = time.perf_counter() - t0

print("request id:", getattr(final, "_request_id", None))  # unverified on a streamed message
first_block_s = f"{first_block:.2f}s" if first_block is not None else "none"
ttft_s = f"{ttft:.2f}s" if ttft is not None else "none"   # None if no text event arrived
print(f"first block {first_block_s}, first text {ttft_s}, total {total:.2f}s")
if ttft is not None and total > ttft:
    print("tokens/s:", final.usage.output_tokens / (total - ttft))
```

Not run by the content team — you will run and verify it in the lab.

- `time.perf_counter()` is a clock for timing short spans. We take `t0` before the request is sent, matching "from when the prompt was sent".
- Two timestamps because, with thinking on, the first text arrives after the thinking. `first_block` still tells you when the model started producing anything.
- `final.usage.output_tokens` includes thinking tokens, so with thinking on the rate is for all output, not only visible text.
- A tool-loop turn has several TTFTs. Log per turn and sum. Run each prompt several times and report the median and p95, not one number. ([resources.md](resources.md), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- The request-ID line is unverified. The SDK page shows `_request_id` only on a `create()` response, not on a message from `get_final_message()`. If it prints `None`, record that and check the Python SDK page. For the header, the SDK page shows `.with_streaming_response.create(...)` with `response.headers.get("request-id")`, a separate route that streams the raw HTTP body and gives no `get_final_message()` (see 3.10). ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### Part 6 — a stream with a timeout and a recovery path (learning prototype) (added 2026-11, deepening)

The docs give the recovery steps but no code, and the SDK pages give no stream-specific timeout rule. This sketch is the content team's, built from `asyncio.timeout` (Python docs) and the docs' recovery prompt. Choose the numbers from your own measured p95, not from this sketch.

```python
import asyncio
import anthropic

async def stream_turn(client, messages, shown: list[str], state: dict):
    """Return the final Message, or None if the stream failed.
    shown: text the user saw. state["block"]: type of the block still open."""
    try:
        async with asyncio.timeout(120):          # total-time guard
            async with client.messages.stream(
                model=MODEL, max_tokens=1024, tools=tools, messages=messages
            ) as stream:
                async for event in stream:
                    if event.type == "content_block_start":
                        state["block"] = event.content_block.type
                    elif event.type == "content_block_stop":
                        state["block"] = None     # nothing open any more
                    elif event.type == "text":
                        shown.append(event.text)  # keep what the user saw
                        print(event.text, end="", flush=True)
                return await stream.get_final_message()
    except (TimeoutError, anthropic.APIConnectionError):
        return None                               # caller decides: recover or retry
    except anthropic.APIStatusError as e:
        if e.type == "overloaded_error":          # same rule as section 6 and exercise R5
            return None
        raise                                     # e.g. a 400 invalid_request_error: do not retry

def recovery_action(open_block, partial: str) -> str:   # same continue rule as exercise R12
    # Continue only when a TEXT block was still open and some text was shown.
    # Open tool_use or thinking, no block open (None), or no text: retry the turn.
    return "continue" if (open_block == "text" and partial) else "retry_turn"

def with_continue(messages, partial: str):
    """Copy of messages with the continue prompt inside the LAST user message,
    so there are not two user messages in a row."""
    prompt = {"type": "text", "text": (
        f"Your previous response was interrupted and ended with {partial}. "
        "Continue from where you left off.")}
    last = messages[-1]
    blocks = ([{"type": "text", "text": last["content"]}]
              if isinstance(last["content"], str) else list(last["content"]))
    # UNVERIFIED layout (docs give no example): confirm it in the lab.
    return messages[:-1] + [{"role": "user", "content": blocks + [prompt]}]

async def turn_with_recovery(client, messages):
    """Return (partial, final): text shown before a failure, and the final Message
    (None if every attempt failed). Never call this after a refusal."""
    partial, request = "", messages
    for attempt in range(2):                      # limit recovery to 1 or 2 tries
        shown, state = [], {"block": None}        # reset for EVERY attempt
        final = await stream_turn(client, request, shown, state)
        if final is not None:
            return partial, final
        seen = "".join(shown)
        if recovery_action(state["block"], seen) == "continue":
            partial += seen                       # keep what the user already saw
            request = with_continue(messages, partial)
        else:
            partial, request = "", messages       # retry the whole turn
    return partial, None
```

Not run by the content team — you will run and verify it in the lab.

- `asyncio.timeout(delay)` is a total-time guard. On expiry it cancels the current task and raises `TimeoutError`, which can only be caught outside the `async with asyncio.timeout(...)` block, as the `try` above does. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- For a stalled connection, the SDK takes `timeout` as a float or `httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0)`. The default request timeout is 10 minutes. `client.with_options(timeout=5.0)` sets it per request. On timeout the SDK raises `APITimeoutError`, a subclass of `APIConnectionError`. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- A dropped connection gives no error event. The `APIConnectionError` branch "might not" catch it, so the total-time guard is your safety net. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- Recovery, exact steps from the docs. Claude 4.5 and earlier: (1) capture the partial response, (2) send a new request with the partial text as the start of a new assistant message, (3) resume streaming. Claude 4.6 and later: step 2 is a user message with the partial response and an instruction. The sample is `Your previous response was interrupted and ended with [previous_response]. Continue from where you left off.` Use the SDK's accumulation. `tool_use` and `thinking` blocks cannot be partially recovered. Resume from the most recent text block. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- The sketch above covers the 4.6-and-later form only. The exact layout of the `messages` list around that user message is not shown in the docs we read, so confirm it in the lab. The code for 4.5 and earlier was not read in detail.
- Content team rule: if the last open block was `tool_use` or `thinking`, discard it and retry the whole turn from the start. The sketch does that: `stream_turn` records the type of the block still open, and `recovery_action` returns `"continue"` only when a `text` block was open and some text was shown. Every other case returns `"retry_turn"`, including an open `tool_use` or `thinking` block and a failure between blocks (`open_block` is `None`). Never recover after a refusal; the sketch's two-argument `recovery_action` has no refusal input, so call it only when no refusal was seen. Exercise R12 uses the same continue rule and adds a third argument, `refused`, which returns `"none"` for a refusal. Use the R12 version when you need the refusal gate in the function itself. ([resources.md](resources.md))
- `print` inside the loop keeps the shown text on screen, as advised in section 6.
- What the corrected sketch fixes (our own review, still untested). (1) `shown` and `state` are reset at the start of each attempt, and `partial` carries the text already seen, so a second recovery prompt quotes the right text. (2) It returns `(partial, final)`, so the caller can show and store `partial` joined with the text of `final`; the user-visible answer is not lost. (3) The continue prompt goes inside the last user message, so the request does not contain two user messages in a row. The caller's own `messages` is never changed: for the next turn, store the user-visible text (the partial joined with the continuation) as one assistant message and drop the "interrupted" prompt from stored history. That storage layout is unverified, like the continue-prompt layout. A retried whole turn prints its text again after the earlier partial, so print a status line such as "[retrying]" first.

---

## 6. Real-world use

A production streaming loop keeps the skeleton of Part 2. The differences are below.

**Progress a person can read**

- Print text deltas as they arrive. Print a status line when a `tool_use` block starts, and another when the tool returns. Show the tool name, not the raw partial JSON. (Content team's advice.)
- The Python and TypeScript helpers also expose the tool input, parsed, as it builds up. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) In Python this is the `input_json` event with `event.snapshot`. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md)) Use it only when the user benefits from seeing a parameter early.

**Async, for a responsive interface or several streams at once**

This is where topic 1.4 comes in. The SDK supports both sync and async streams. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) For a command-line script the sync helper is enough. Use async when a user interface must stay responsive, or when several streams run at the same time. (Content team's advice.) The shape, as a learning prototype:

```python
import asyncio

from anthropic import AsyncAnthropic

client = AsyncAnthropic()


async def main():
    async with client.messages.stream(
        max_tokens=1024,
        messages=[{"role": "user", "content": "Say hello there!"}],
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


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

From the SDK helpers page, with the `messages` list put on one line. We added `import asyncio`, the `async def main()` wrapper (the page's sample is a fragment, and `async with` outside an async function is a `SyntaxError`) and `asyncio.run(main())`, as you learned in 1.4. Source: [helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md)

The differences from the sync version are `AsyncAnthropic`, `async with`, `async for` and `await`. The comment in the sample states a useful rule: you may call `get_final_message()` after the `with` block, but only if the whole stream was read inside it. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))

**More about the async client (added 2026-11, deepening)**

- The Python SDK page shows `async with client.messages.stream(...) as stream:` then `async for text in stream.text_stream:` and `message = await stream.get_final_message()`. The async client "uses the exact same interface" for raw streams: `stream = await client.messages.create(..., stream=True)` then `async for event in stream`. Note the `await` before `create`. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `pip install "anthropic[aiohttp]"` plus `AsyncAnthropic(http_client=DefaultAioHttpClient())` (used inside `async with`) gives "improved async performance" over the default HTTP backend. The default backend is `httpx2`, an API-compatible fork of httpx. A client from the separate `httpx` package passed as `http_client` raises `TypeError`. Use `DefaultHttpxClient` or `DefaultAsyncHttpxClient`. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `with_streaming_response.create(...)` must be used as a context manager "so that the response is reliably closed". `with Anthropic() as client:` closes HTTP resources on exit. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- For debugging a stream, set `ANTHROPIC_LOG=debug` (or `info`). ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Retries: the default is `max_retries=2` (three attempts). The SDK retries connection errors, timeouts, 408, 409, 429 and 5xx, follows an `x-should-retry` header, and waits as long as `retry-after` says, else a short exponential backoff. Per request: `client.with_options(max_retries=5)`. But the SDK does not retry after a stream has started. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- The SDK sets a TCP keep-alive option to reduce idle-connection drops. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

Two pieces of content team advice for async code: add a timeout around the stream (Part 6 above has a sketch), and do not print while holding a lock.

**Tool runner with streaming (beta) (added 2026-11, deepening)**

The SDK has a tool runner that runs the whole loop for you. With `stream=True`, each iteration yields a `BetaMessageStream`. You iterate it for events and call `message_stream.get_final_message()`. `runner.until_done()` returns the final message. The runner loops until a message has no tool use, or until `max_iterations` if you set it. If a tool raises, the runner sends a `tool_result` with `is_error: true`. The docs say to use the manual loop for human-in-the-loop approval, custom logging or conditional execution. The page is marked `beta`. ([tool-runner](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner))

```python
import anthropic

client = anthropic.Anthropic()
# calculate_sum is defined earlier on the docs page; define your own tool first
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

Not run by the content team — you will run and verify it in the lab.

Learning prototype from the tool runner page, unchanged except for `import anthropic` and the comment about `calculate_sum`. It cannot run until you define `calculate_sum` (for example with `@beta_tool`, shown on the Python SDK page). Our loop in Part 2 keeps the manual form so you can see each step.

**Errors in the middle of a stream**

A stream can fail in three different ways. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

1. **Before the stream starts.** The request fails and raises the normal errors.
2. **After the stream starts.** The API sends an error event, for example `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) With the SDK, every error event reaches you as `APIStatusError`. Its HTTP status is the stream's 200 or is missing, so check `e.type`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
3. **The connection drops.** There is no error event at all, and `APIConnectionError` may not catch it.

Case 2 has a trap. Once a stream has started, the API has already returned HTTP status 200. So the exception is an `APIStatusError` with a status of 200, or no status. You cannot tell what went wrong from the status code. Check `e.type` and `e.api_message` instead. And the SDK does not retry a request after its stream has started, so any retry is yours to write. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

```python
try:
    with client.messages.stream(
        model=MODEL, max_tokens=1024, tools=tools, messages=messages
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)
except anthropic.APIStatusError as e:
    if e.type == "overloaded_error":
        print(f"\n[stream interrupted: {e.api_message}]", flush=True)
    else:
        raise
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype, adapted from the handle-errors page sample. The page's own sample uses `anthropic.APIStatusError`, `e.type` and `e.api_message`, so the import path is confirmed (the page's snippet omits `import anthropic`, so add it). We swapped the model for `MODEL` and the `print` text. Source: [handle-errors](https://platform.claude.com/docs/en/api/handle-errors)

**Recovering after an interruption**

The docs give a manual pattern. For Claude 4.6 and later: ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

1. Capture the partial response you received before the failure.
2. Send a new request with a user message that contains the partial text and an instruction to continue. The docs sample reads: "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off."
3. Resume streaming from the new response.

For Claude 4.5 and earlier, the partial response goes in an assistant message instead. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

One limit matters for agents. Tool use blocks and thinking blocks cannot be partially recovered. You can resume only from the most recent text block. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) So a tool call that was cut off must be requested again from scratch.

Content team's advice: do not erase the partial text the user has already seen. Keep it on screen, then retry or continue. Topic 2.4 covers retries in general. Section 5 Part 6 turns these steps into a sketch with a timeout. (added 2026-11, deepening)

A fully worked, tested recovery is not in the docs. They give steps only, so treat the Part 6 code as untested.

**Cancelling when the client goes away (added 2026-11, deepening)**

When a browser tab closes, your server should stop reading from Claude. Leaving the `async with client.messages.stream(...)` block cancels the upstream stream, and `stream.close()` aborts the request. Always re-raise `asyncio.CancelledError` after clean-up. Part 4 shows the shape. What the docs do not say: whether an abandoned Anthropic stream can be cancelled with any server-side primitive, and what you are billed for a stream you cancel or drop. No official page we opened states the billing rule. The only official billing statement we found is for refusals: usage metrics are still provided, and whether a refused request is billed depends on when the refusal arrives and its category. The safe reading is that you may be billed for work done before the cancel. Check the Console usage page. ([handle-streaming-refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals), [resources.md](resources.md))

**Saving memory when you do not need the final message**

`client.messages.create(..., stream=True)` returns an iterable of raw events. It uses less memory because it does not accumulate a final message. The cost is that you get no helper events and no `get_final_message()`. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))

**Streaming only to avoid timeouts**

Sometimes nobody is watching, but `max_tokens` is large. Open the stream and call `stream.get_final_message()` without looping over events. It uses streaming internally and returns the complete `Message`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**Server tools in a stream**

If a request uses a server tool such as `web_search` (2.2, section 3.1), the stream shows a `server_tool_use` block whose `id` starts with `srvtoolu_`. Its input streams as `input_json_delta`, like a client tool. Then a `web_search_tool_result` block arrives whole, with no deltas. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) Your code must not assume every block has deltas.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **More moving parts.** A non-streamed call either returns or raises. A stream can fail halfway, after part of the answer is on screen. You must decide what to do with the partial output. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- **No automatic retry mid-stream.** The SDK does not retry a request after the stream has started. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- **Tool calls cannot be resumed.** Only text can be continued after an interruption. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- **Tool input can pause.** By default each key and value is buffered until complete, so a long parameter shows nothing until it is finished. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- **Some blocks have no deltas.** `redacted_thinking`, server tool results such as `web_search_tool_result`, and the `fallback` block arrive whole. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- **Thinking may not stream as text.** With thinking `display` set to `"omitted"`, no thinking text streams: you get one empty `thinking_delta` and then one `signature_delta`. With `"summarized"`, a condensed summary streams. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- **Not every route streams the same way.** Amazon Bedrock's `bedrock-runtime` endpoint does not stream plain server-sent events. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) Topic 15.1 covers Bedrock.
- **(added 2026-11, deepening) Billing for cancelled streams is undocumented.** See section 6. Do not promise savings from cancelling until you have measured them.
- **(added 2026-11, deepening) Refusals look like success.** A mid-stream refusal is an HTTP 200 that ends with `stop_reason: "refusal"`, so error-rate dashboards will not show it. ([handle-streaming-refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals))
- **(added 2026-11, deepening) Browser limits.** Without HTTP/2, a browser allows 6 open SSE connections per domain. `WebSocket` has no backpressure. ([mdn-sse](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), [mdn-websockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API))
- **(added 2026-11, deepening) Progress updates are beta and model-limited.** `display: "updates"` needs a beta header and only the models listed in 3.8; `between_tools` is Sonnet 5.5 only and rejects `xhigh` and `max` effort. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- **(added 2026-11, deepening) Forced tool use.** Forcing a tool (`tool_choice` any or tool) is rejected with 400 on Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1. Use `auto`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- **(added 2026-11, deepening) Not documented.** Pricing and rate-limit effects of streaming, backpressure between the API socket and the SDK, and whether `EventSource` sends `Last-Event-ID` on reconnect were not verified.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| `client.messages.create(...)` with no streaming (the 2.2 loop) | The simplest code. One response or one exception. | Nothing is shown until the turn is done. Large `max_tokens` requests need streaming to avoid HTTP timeouts. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) | Established |
| `client.messages.stream(...)` helper (this lesson) | Events, helper events, and an accumulated final message. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md)) | Holds the accumulated message in memory. | Established |
| `client.messages.create(..., stream=True)` | Raw events with less memory use. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md)) | You accumulate text and tool input yourself, as in Part 3. | Established |
| (added 2026-11, deepening) `client.beta.messages.tool_runner(..., stream=True)` | Runs the loop for you; each turn is a `BetaMessageStream`. ([tool-runner](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner)) | Beta. The docs say use the manual loop for human approval, custom logging or conditional execution. | Beta (Emerging) |
| (added 2026-11, deepening) WebSocket instead of SSE for a browser relay | Two-way messages, e.g. a Stop button. ([mdn-websockets](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)) | No backpressure. SSE is simpler for one-way output (our advice). You must run the stream and the receive loop together and cancel on Stop or `WebSocketDisconnect`; see the sketch in section 4 (unverified). ([fastapi-ws](https://fastapi.tiangolo.com/advanced/websockets/)) | Established |
| Fine-grained tool streaming: `eager_input_streaming: true` on a user-defined tool | Skips server-side buffering and JSON validation. This cuts the time to the first fragment of a large parameter. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming)) | You may receive partial or invalid JSON, and `max_tokens` can cut a parameter off midway. | Documented as stable; Emerging in practice (our judgement) |

**More on fine-grained tool streaming**

Turn it on only when a tool has a large parameter and the wait for it hurts. If you do, three things become your job. ([fine-grained](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))

1. Guard the parse, as in Part 3.
2. Check `stop_reason`. If the input was cut off, retry with a higher `max_tokens` or repair the input.
3. If the JSON is invalid and you want the model to try again, send a `tool_result` with `is_error: true` whose `content` is the serialized object `{"INVALID_JSON": "<the unparseable input you received>"}`. Build that string with a JSON library such as `json.dumps`, not by joining strings by hand.

**When not to stream**

- When no person or interface is watching and `max_tokens` is small. A batch job gains nothing from progress output, and the non-streamed call has simpler error handling. (Content team's judgement, based on the limits above.)
- When you only need the final result but the request is large. Then stream, but use `get_final_message()` alone and skip the event handling. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

---

## 8. Common mistakes

**1. Parsing each `partial_json` fragment as it arrives**

- *How to spot it:* `json.JSONDecodeError` on the first or second fragment. The code calls `json.loads(event.delta.partial_json)` inside the delta branch.
- *How to fix it:* accumulate the strings and parse once, when `content_block_stop` arrives. Or use `get_final_message()`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**2. Reading the tool input from `content_block_start`**

- *How to spot it:* the tool always runs with an empty input, `{}`, or fails with a missing key.
- *How to fix it:* the `input` in `content_block_start` is an empty placeholder. Take the name from that event for your progress line, and take the input from the final message or from your accumulated string. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**3. Thinking the stream ran the tool**

- *How to spot it:* the program prints "[calling ...]" and then ends, or the model's answer never uses real data. The code has no `tool_result` step after the stream.
- *How to fix it:* after a stream that ends with `stop_reason` `"tool_use"`, run the tools, append the assistant message and the `tool_result` user message, and stream again. This is the 2.2 loop. (Content team's reading; see section 3.7.)

**4. Rebuilding the assistant message from the pieces you printed**

- *How to spot it:* a 400 error on the next call, or the model forgets its own tool call. The code appends only the printed text as the assistant message.
- *How to fix it:* append `stream.get_final_message().content`, unchanged. (Content team's advice, following the 2.2 rule.)

**5. One accumulator for all tool calls**

- *How to spot it:* invalid JSON, or two inputs glued together, only when the model makes two tool calls in one response.
- *How to fix it:* key the accumulated strings by `event.index`, as in Part 3. Each block has its own index. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**6. Crashing on an event type you did not expect**

- *How to spot it:* an `AttributeError` such as reading `.delta` on a `ping` event, or an `else: raise` branch in the event handling.
- *How to fix it:* check `event.type` first and ignore every type you do not handle. `ping` events may appear at any time and new event types may be added. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**7. Calling `get_final_message()` after leaving the `with` block without reading the stream**

- *How to spot it:* a missing or incomplete message after you `break` out of the event loop early.
- *How to fix it:* the stream is cancelled when the `with` block exits. Read the whole stream inside the block, or call `get_final_message()` inside it. It may be called outside only if the entire stream was consumed inside. ([helpers](https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md))

**8. Output that arrives in lumps**

- *How to spot it:* the text appears all at once at the end, or in large chunks, although the code loops over deltas.
- *How to fix it:* use `print(text, end="", flush=True)`. (Content team's advice; the docs sample uses the same call. [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**9. Deciding what went wrong from the HTTP status of a mid-stream error**

- *How to spot it:* error handling that checks for status 529 never fires, although the service was overloaded.
- *How to fix it:* after a stream starts the status is already 200. Catch `APIStatusError` and check `e.type`, for example `e.type == "overloaded_error"`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**10. Adding up the `usage` numbers from every `message_delta`**

- *How to spot it:* token counts that are far too high.
- *How to fix it:* the counts in `message_delta` are cumulative. Use the latest value, not the sum. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**11. Dropping the turn cap because "it is streaming now"**

- *How to spot it:* a `while True:` around the stream with no counter.
- *How to fix it:* keep `MAX_TURNS` from 2.2 and report when it is hit. (Content team's advice.)

**12. Showing raw partial JSON to the user**

- *How to spot it:* the terminal fills with fragments such as `{"ti` and `tle": "Sta`.
- *How to fix it:* print the tool name on `content_block_start`, and a "done" line after the tool returns. (Content team's advice.)

**13. Filtering thinking blocks by `type == "thinking"` only (added 2026-11, deepening)**

- *How to spot it:* a 400 error on the next turn of a tool loop with thinking on, or thinking that silently stops working.
- *How to fix it:* `redacted_thinking` blocks must go back too. Append `get_final_message().content` unchanged, never a rebuilt list. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**14. Rebuilding a thinking block from `thinking_delta` text (added 2026-11, deepening)**

- *How to spot it:* a 400 about a modified thinking block. The code joins `thinking_delta` strings.
- *How to fix it:* with `"summarized"` the delta text is a summary while the signature covers the full thinking. Use the SDK accumulation. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**15. Not re-raising `asyncio.CancelledError` in a relay (added 2026-11, deepening)**

- *How to spot it:* after the browser closes, the server keeps running the stream, and the `finally` log shows late or never.
- *How to fix it:* catch it only to clean up, then `raise`. Rely on leaving `async with` to cancel the upstream stream. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**16. Letting a proxy buffer the stream (added 2026-11, deepening)**

- *How to spot it:* it works locally, but behind Nginx the browser sees events in lumps (sse-starlette's README says Nginx delays events until about 16KB).
- *How to fix it:* send `X-Accel-Buffering: no`. FastAPI's `EventSourceResponse` sets it for you. ([sse-starlette](https://raw.githubusercontent.com/sysid/sse-starlette/main/README.md), [fastapi-sse](https://fastapi.tiangolo.com/tutorial/server-sent-events/))

**17. No `done` event, so `EventSource` reconnects and re-runs the request (added 2026-11, deepening)**

- *How to spot it:* the same answer appears twice, or token use doubles, after a normal finish.
- *How to fix it:* send a final `done` event and call `.close()` in its handler. `EventSource` reconnects by default when a connection closes. ([mdn-sse](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events))

**18. Starting a write tool at `content_block_stop` (added 2026-11, deepening)**

- *How to spot it:* a side effect (email sent, record written) from a turn that later ended in `max_tokens` or a refusal.
- *How to fix it:* start only read-only, idempotent tools early, and never on input that failed to parse. Wait for `message_delta` before the next request. (Content team's advice, section 3.11.)

**19. Treating a refusal as a normal end (added 2026-11, deepening)**

- *How to spot it:* error-rate monitoring is flat but users see empty or cut-off answers. `stop_reason` is `"refusal"`.
- *How to fix it:* check `stop_reason` and `stop_details` on `message_delta`. Reset context or retry on another model. ([handle-streaming-refusals](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals))

**20. Quoting one TTFT or tokens-per-second number (added 2026-11, deepening)**

- *How to spot it:* a "speed" figure from one run, or from gaps between chunks.
- *How to fix it:* chunk gaps are bursty with thinking on. Repeat runs, report median and p95, and log the request ID. (Content team's advice, section 3.10.)

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A streamed response contains one `text` block and one `tool_use` block. List the events in the order they arrive, from first to last. For each event, say what your code learns from it, and mark the earliest event at which you can tell the user which tool is being called.
2. Why can you not parse a `partial_json` fragment as soon as it arrives? Describe the three-step accumulation contract, say why the parse must be guarded, and say what `get_final_message()` saves you from writing.
3. Your stream prints half an answer and then fails. Why is the HTTP status no help in finding the cause, and what do you check instead? What can be recovered and what cannot? What should happen to the text the user has already seen?
4. (added 2026-11, deepening) Your web app relays a Claude stream to a browser. Say which events you forward and why you do not forward the raw ones. Name two things that stop events arriving live (one in a proxy, one in the browser) and the fix for each. What must happen on the server when the tab closes, and what do you still not know about billing?
5. (added 2026-11, deepening) A tool loop runs with thinking on. Say which blocks you must send back and why you use `get_final_message().content`. Then describe how you would start a read-only tool at `content_block_stop`, and why you still wait for `message_delta`.
6. (added 2026-11, deepening) Explain how you would measure TTFT and tokens per second for one turn, and why one number is not enough. Then explain what your timeout and recovery code does for a dropped connection, and which blocks cannot be recovered.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Streaming messages — https://platform.claude.com/docs/en/build-with-claude/streaming
- FastAPI WebSockets — https://fastapi.tiangolo.com/advanced/websockets/ (added 2026-11, deepening)
- Fine-grained tool streaming — https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
- Handle errors (section "Handle an error in a stream") — https://platform.claude.com/docs/en/api/handle-errors
- anthropic-sdk-python helpers — https://github.com/anthropics/anthropic-sdk-python/blob/main/helpers.md (the brief read this page as a summary with quoted extracts, not the raw page)
- PyPI: anthropic — https://pypi.org/project/anthropic/ (version 2.14.0, Python 3.10 or later, install with `pip install anthropic`; read via a summary)

Added 2026-11 (deepening), also from resources.md:

- Python SDK page — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Thinking — https://platform.claude.com/docs/en/build-with-claude/thinking
- Tool runner — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-runner
- Citations — https://platform.claude.com/docs/en/build-with-claude/citations
- Handle streaming refusals — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/handle-streaming-refusals
- Reducing latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- MDN, Using server-sent events — https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
- MDN, WebSockets API — https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
- FastAPI server-sent events — https://fastapi.tiangolo.com/tutorial/server-sent-events/
- sse-starlette README — https://raw.githubusercontent.com/sysid/sse-starlette/main/README.md (version 3.7.1, Python 3.11 or later, per PyPI)
- Python asyncio tasks — https://docs.python.org/3/library/asyncio-task.html

**Not verified — check in the lab before relying on it**

- No code in this lesson has been run.
- Part 2 combines the helper `text` event and the raw `content_block_start` event in one loop. Each appears in a separate docs sample; the brief has no sample that uses both together.
- Pricing and any rate-limit effect of streaming were not checked.
- Billing for a stream the client cancels or drops: no official page we opened states it.
- Whether an Anthropic stream can be cancelled server-side by any primitive other than closing the connection: not documented in the pages read.
- The recovery code for Claude 4.5 and earlier was not read in detail. The docs give only the steps. The Part 6 sketch covers the 4.6-and-later form, and the layout of `messages` around the continue prompt is unconfirmed.
- Stream-specific timeouts: the SDK pages document `timeout` for requests in general. Numbers in Part 6 are placeholders; choose them from measured p95.
- Whether `EventSource` sends `Last-Event-ID` on reconnect, and whether it is GET-only: the MDN page does not say.
- Plain FastAPI `StreamingResponse` and Starlette disconnect behaviour: not verified.
- Whether the `Message` from `stream.get_final_message()` carries `_request_id`: the Python SDK page shows it only on a `create()` response. The documented route is `with_streaming_response.create(...)` plus `response.headers.get("request-id")`.
- A WebSocket relay to Claude with Stop and cancel handling: the FastAPI WebSockets page shows only accept, `receive_text`, `send_text` and `WebSocketDisconnect`. The relay sketch in section 4 is our design, not run and not on any page.
- Tokens per second: no Anthropic formula or SDK field found; our method only.
- Running a tool at `content_block_stop`: no official statement; our reading only.
- Backpressure between the API socket and the SDK: not documented in the pages read.
- The PDF page-location citation shape in `citations_delta` was not read.
- Model IDs (`claude-opus-5-5`, `claude-sonnet-5-5`) come from the docs samples. Confirm they are current before you run.
- The 1.4 lesson had not been written when this lesson was built, so its names and examples could not be matched.
