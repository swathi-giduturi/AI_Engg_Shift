# 2.5 Quiz — streaming

15 questions (1 to 10 core, 11 to 15 added 2026-11), from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run. (added 2026-11, deepening) Questions 11 to 15 cover the production material and are medium to hard.

**Pass mark:** 8 out of 10 on questions 1 to 10, with questions 6 to 10 answered in full sentences. (added 2026-11, deepening) And 4 out of 5 on questions 11 to 15, answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What does streaming change about a response, and what does it not change? Name the Python SDK call that opens a stream with the helper.

**2. (easy)** Put these events in the order they arrive for a response that holds one `text` block: `content_block_stop`, `message_stop`, `content_block_delta`, `message_start`, `message_delta`, `content_block_start`. Which of them can appear more than once?

**3. (easy)** Name the delta type and the field that carry (a) a piece of text and (b) a piece of a tool's input.

**4. (easy)** True or false: "When a streamed response contains a tool call, the API runs the tool and streams the result." Explain.

**5. (medium)** A `tool_use` block starts in a stream. What does its `content_block_start` event already tell you, and what does it not tell you yet? What is that event useful for?

**6. (medium)** Describe the three-step rule for building a tool's input from a stream by hand. Why must the last step be guarded? What saves you from writing any of it?

**7. (medium)** What is wrong with this code, and how will the problem show up?

```python
with client.messages.stream(
    model=MODEL, max_tokens=1024, tools=tools, messages=messages
) as stream:
    for event in stream:
        if (event.type == "content_block_start"
                and event.content_block.type == "tool_use"):
            print(f"[calling {event.content_block.name}...]", flush=True)
            break
response = stream.get_final_message()
```

**8. (medium)** A turn sends three `message_delta` events. Their `usage` output token counts are 12, 30 and 47. How many output tokens did the turn use? A colleague's dashboard says 89. What did they do?

**9. (hard)** A streamed answer stops halfway. Your error handling has a branch for HTTP status 529 ("overloaded") with a retry, but the branch never runs. Explain why. Say what the code should check, who is responsible for any retry, and what should happen to the text already on screen.

**10. (hard)** For each situation, choose one of: `client.messages.create(...)`, the `client.messages.stream(...)` helper with an event loop, `stream.get_final_message()` with no event loop, or `client.messages.create(..., stream=True)`. Give the reason.

- a) A nightly batch job classifies short tickets. Nobody watches. `max_tokens` is small.
- b) A nightly job writes long reports. Nobody watches. `max_tokens` is large.
- c) A terminal agent with tools. A person watches it work.
- d) A service forwards text pieces to many browsers at once and never needs the complete message. Memory is tight.

**11. (medium) (added 2026-11, deepening)** Your server relays a Claude stream to a browser with `EventSource`. Which events do you send, and why not the raw Anthropic events? Which single event must end every stream, and what does `EventSource` do if the connection simply closes? Name two reasons the browser may see events in lumps instead of live.

**12. (hard) (added 2026-11, deepening)** A relay generator has `except asyncio.CancelledError:` that appends a log line and then falls out of the `except` with no further statement. The tab closes and the log line appears. What is wrong, what is the rule, and why does `except Exception` not help? Then say what the docs we read do and do not tell you about billing for the cancelled stream.

**13. (medium) (added 2026-11, deepening)** You must report the latency of a streamed turn. Which timestamp do you take first and why? Which event gives the first visible text? How do you get a tokens-per-second figure, and which caveats apply when thinking is on? What do you report instead of one run's number?

**14. (hard) (added 2026-11, deepening)** A teammate starts every tool call the moment its `content_block_stop` arrives, to save time. Which tools may start early, what must still happen before the next request, and what must never be run? Name two ways the turn can still end badly after the block has stopped.

**15. (hard) (added 2026-11, deepening)** An agent loop runs with thinking on and it keeps getting a 400 on the second request. The code builds the assistant message with `[b for b in response.content if b.type in ("text", "thinking", "tool_use")]`. Find the bug, give the fix, and explain why joining `thinking_delta` strings yourself is also wrong. Which `display` value makes a progress status line possible, and what must be true for it to work?

---
---

## Answers

**1.** Streaming changes how the response is delivered: in small pieces, as server-sent events, while the model generates it. It does not change what the model says, and at the end you can still get the complete `Message`, identical to what `client.messages.create()` returns. The helper call is `client.messages.stream(...)`, used in a `with` statement. — Lesson 3.1 and 3.6.

**2.** `message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta`, `message_stop`. `content_block_delta` appears any number of times. `message_delta` appears one or more times. (`ping` events may also appear anywhere, any number of times.) — Lesson 3.2.

**3.** (a) `text_delta`, field `text`. (b) `input_json_delta`, field `partial_json`. — Lesson 3.3.

**4.** False. A streamed tool call is the same request as in 2.2, received in a different way. The stream ends with `stop_reason` `"tool_use"`. Your code must run the tool, send a `tool_result`, and stream the next turn. — Lesson 3.7 and mistake 3.

**5.** It carries the block's `id` and `name`. Its `input` is an empty object, which is only a placeholder. The real input arrives afterwards as `input_json_delta` fragments. The event is the earliest moment you can tell the user which tool is being called, so it is where the "calling ..." status line is printed. — Lesson 3.4 and mistake 2.

**6.** On `content_block_start` with type `tool_use`, set an empty string. On each `input_json_delta`, add `event.delta.partial_json` to it. On `content_block_stop`, parse the joined string. The parse is wrapped in `try` / `except` because the accumulated string is not guaranteed to be valid JSON, for example with fine-grained tool streaming or when `max_tokens` cuts a parameter off. Keep one string per block, keyed by `event.index`, because a response can hold several tool calls. `stream.get_final_message()` saves you all of it: its `tool_use` blocks have complete, parsed `input`. — Lesson 3.4, 3.6, Part 3 and mistakes 1 and 5.

**7.** The loop leaves with `break` as soon as a tool call starts, so the stream has not been read to the end. The `with` block then exits, which cancels the stream. `get_final_message()` is called after that, so the message is missing or incomplete: the tool input never arrived. The rule is to read the whole stream inside the block, or to call `get_final_message()` inside the block. Remove the `break` and move the call inside. — Mistake 7.

**8.** 47. The `usage` counts in `message_delta` are cumulative: each one is a running total. Use the latest value. The colleague added the three values together (12 + 30 + 47 = 89). — Lesson 3.5 and mistake 10.

**9.** Once a stream has started, the API has already returned HTTP status 200. An error that arrives afterwards reaches the code as an `APIStatusError` whose status is 200 or missing, so a check for 529 can never match. The code should check the error's `type`, for example `e.type == "overloaded_error"`, and can read `e.api_message`. The SDK does not retry a request after its stream has started, so any retry or continuation is yours to write. The text already shown should stay on screen. Then retry, or continue from the most recent text block. A tool call that was cut off cannot be partially recovered and must be requested again. — Lesson section 6 and mistake 9.

**10.** — Lesson sections 6 and 7.

- a) `client.messages.create(...)`. Nobody benefits from progress, and a non-streamed call either returns or raises, which is simpler to handle.
- b) `stream.get_final_message()` with no event loop. For a large `max_tokens` the SDK requires streaming to avoid HTTP timeouts. This uses streaming internally and still hands you one complete `Message`.
- c) The `client.messages.stream(...)` helper with an event loop. You need the events to print text and tool status as they happen, and the accumulated final message to run the tools and extend `messages`.
- d) `client.messages.create(..., stream=True)`. It returns raw events and uses less memory because it does not accumulate a final message. The cost is no helper events and no `get_final_message()`.

**11. (added 2026-11, deepening)** Keep the API key on the server and map the Anthropic events to a small set you own, for example `text`, `tool_start`, `tool_done`, `progress`, `error` and `done`, each sent as one SSE message (`event:` line plus a one-line JSON `data:` line). The docs do not say which events to forward, so this is the content team's design. You do not forward raw events because the browser would depend on Anthropic's event names, would see `ping` and unknown types, and could receive tool input you do not want it to see. Every stream ends with a final `done` event (or an `error` event the page also treats as the end). `EventSource` reconnects by default when the connection closes, so without a clear end the browser reconnects and the request runs again, doubling the cost. The page must call `.close()` in its `done` (and `error`) handler. Two reasons for lumps: a proxy such as Nginx buffers by default (send `X-Accel-Buffering: no`; FastAPI's `EventSourceResponse` sets it) and Python output that is not flushed (`flush=True`). Idle proxies may also close quiet connections, so send comment pings about every 15 seconds. — Lesson section 4 (relay), 3.12, mistakes 16 and 17.

**12. (added 2026-11, deepening)** The generator swallowed the cancellation. The caller asked for a cancel and sees a task that completed normally, so anything that depends on seeing it (a timeout, shutdown, a server's disconnect handling) is defeated. The rule from the Python docs: clean up in `try/finally`, and if you catch `asyncio.CancelledError`, re-raise it after the clean-up. `CancelledError` subclasses `BaseException`, so `except Exception` does not catch it (which is also why you would not "fix" this with a broader `except`: you would add `raise`). Billing: no official page opened states what you are billed for a stream you cancel or drop. The only billing statement found concerns refusals. So you may be billed for work done before the cancel. Check the Console usage page, and promise no refund or saving until you have measured. — Lesson section 6 (cancelling), 5 Part 4, mistake 15.

**13. (added 2026-11, deepening)** Take `t0` before the request is sent, because Anthropic's definition of time to first token runs from when the prompt was sent. The first visible text is the first `text` event (the helper's event for a text delta). Also record the time of the first `content_block_start` of any type, because with thinking on the first text comes after the thinking. The docs give no tokens-per-second formula or SDK timing field, so use your own clock: output tokens from `get_final_message().usage.output_tokens` divided by the time after the first text. Caveats: output tokens include thinking tokens; chunks with thinking on arrive in bursts, so gaps between chunks are not a clean speed measure; a tool loop has several first-token times, one per turn. Run each prompt several times and report the median and p95, and log the request ID with each measurement. `_request_id` is documented on create() responses. On a message from stream.get_final_message() it is unverified (lesson 3.10): check it in lab step 17, or read the request-id header through with_raw_response or with_streaming_response. — Lesson 3.10, Part 5, mistake 20.

**14. (added 2026-11, deepening)** Only read-only, idempotent tools. This is the content team's reading of the event model, because no page we opened says a tool may run before the message ends. Before the next request you must still wait for `message_delta`, collect all the results, and check `stop_reason == "tool_use"`. Never start a write tool early, and never run a tool on input that failed to parse (send the `INVALID_JSON` tool result instead). The turn can still end badly because the final `stop_reason` and a `max_tokens` cut-off are not known until `message_delta`, and because a refusal can end the turn. A started read-only task that turns out not to be needed is cancelled. — Lesson 3.11, mistake 18.

**15. (added 2026-11, deepening)** The list comprehension drops `redacted_thinking` blocks. In a tool loop every `thinking` and `redacted_thinking` block must go back complete and unmodified with the `tool_use` block, and modified or missing thinking is rejected with a 400. The fix is to append `stream.get_final_message().content` unchanged. Joining `thinking_delta` strings is wrong because, with `display: "summarized"`, the delta text is a summary while the signature covers the full thinking, so the rebuilt block is not what the API expects. The thinking page tells you to use the SDK accumulation helper instead. For a progress status line, `display: "updates"` (beta) on a listed model: it needs the beta header `thinking-display-updates-2026-08-18` (without it, a 400 `invalid_request_error`), reasoning blocks stay empty, and only progress-update blocks carry text. Treat a block as a progress update once a `thinking_delta` carries non-empty text, and render nothing for empty blocks. Remember "expect a pause of several seconds before a progress-update block opens". — Lesson 3.8, mistakes 13 and 14.
