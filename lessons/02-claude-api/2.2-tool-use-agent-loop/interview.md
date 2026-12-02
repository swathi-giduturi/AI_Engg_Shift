# 2.2 Interview questions — tool use and the agent loop

Five questions an interviewer may ask for an agent engineering role, plus two added in 2026-11 (questions 6 and 7) and four senior-level questions added in 2026-11, deepening (questions 8 to 11). They map to JD lines R1 (design and develop agents on the Claude API) and R2 (build custom tools).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my triage agent I ..." is stronger than a general statement.

---

## Question 1 — Walk me through what happens when a model "calls a tool"

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- The model does not run anything. It returns a structured request. Your code runs the function.
- The request side: you send `messages` plus a `tools` list. Each tool has `name`, `description` and `input_schema`.
- The response side: `stop_reason` is `tool_use`, and `content` has one or more `tool_use` blocks, each with `id`, `name` and `input`.
- Your side: run each tool, append the assistant message unchanged, then append one `user` message with one `tool_result` per `tool_use`, matched by `tool_use_id`. Resend the same tools.
- Repeat while `stop_reason` is `tool_use`. The model decides how many rounds there are.
- There are only `user` and `assistant` roles. There is no `tool` role.
- A sketch of the sequence, or of the `messages` list growing by two per round.

**A common weak answer**

"The model calls the function and gets the result back." This hides the fact that your code runs the tool. It skips the message structure and never mentions the loop. An interviewer hears someone who has used a framework and has not seen what it does underneath.

---

## Question 2 — You wrote the loop yourself. What can go wrong, and what did you add to protect against it?

**A strong answer contains**

- **No natural end.** The official tutorial loop has no iteration cap. You add a maximum number of turns as a hard stop, and you report when it is hit, so that a capped run does not look like a finished one.
- **Tool failures.** A tool that raises must still produce a `tool_result`, with `is_error` set to true. Otherwise the next request fails with a 400.
- **Retries.** The model may call a failed tool again, so you cap error retries. The error text says what went wrong and what to try next.
- **Stop reasons.** `end_turn` is the only finished answer. `max_tokens` may leave an incomplete tool call. `refusal` arrives as HTTP 200, not as an error. `model_context_window_exceeded` means the response was cut off because it filled the model's context window, so treat it as truncated. Each needs its own handling.
- **Cost growth.** The whole `messages` list is resent each turn, so tool results are kept small.
- A clear line between this and API errors (4xx and 5xx), which are exceptions and a separate concern.

**A common weak answer**

"I wrapped it in a try/except and added a max iterations." This is true but thin. It does not say what the `except` branch sends back, or what happens when the cap is hit. It ignores stop reasons other than `tool_use` and `end_turn`.

---

## Question 3 — The agent keeps picking the wrong tool, or does not use a tool when it should. How do you investigate?

**A strong answer contains**

- Start with the tool descriptions. The model sees only the definitions, never your code. The docs call the description by far the most important factor in tool performance.
- What a good description has: what the tool does, when to use it and when not to, what each parameter means, and caveats. At least 3 to 4 sentences.
- Look at the design of the tool set. Overlapping tools are hard to choose between, so consolidate related operations into fewer tools. Namespace the names so that it is clear which system each one belongs to.
- Look at the evidence, not at guesses: print the `tool_use` blocks per turn (name and input) and read what the model asked for.
- Do not fix it by parsing the model's text to guess what it meant. Decisions come from `stop_reason` and block `type`.
- A caveat on forcing a tool with `tool_choice` set to `any` or `tool`: it returns a 400 on some newer models, so check before relying on it.
- (Added 2026-11) A repeatable method: keep 5 to 10 test prompts per tool, including some where the tool should NOT be used, and re-run them after every description change. Also, other design levers from the docs: namespaced names, one tool with an `action` parameter instead of several tiny ones, and `input_examples` for complex inputs.

**A common weak answer**

"I'd add a line to the system prompt telling it to use the tool." This goes for the prompt first and leaves a one-line tool description untouched. A second weak answer is "I'd force the tool with `tool_choice`", given without knowing that forcing fails on some models and removes the model's choice to use no tool.

---

## Question 4 — What are the security concerns when you give a model tools?

**A strong answer contains**

- **The input is model-written.** The `input` in a `tool_use` block conforms to the schema's shape. That does not make its values safe. Validate values before you act: known IDs, ranges, lengths. Never run model-supplied input without validating it.
- **Tool results can carry untrusted content**, such as web pages, emails or customer notes. Text in them may try to instruct the model. This is indirect prompt injection. Keep such content inside `tool_result` blocks, and return only the high-signal fields the task needs.
- **State-changing tools need more care than read-only tools.** An example from your own work: a quarantine or refund tool that refuses a repeat call and checks its preconditions itself, so that it does not rely on the model having checked.
- **Do not expose a function as a tool if you cannot validate what it will do** with model-supplied input.
- **Bound the damage.** A turn cap and an error-retry cap limit how many actions one run can take.
- **Secrets.** The API key comes from the environment. Error text is sent to the model, so it must never contain a secret.

**A common weak answer**

"The schema validates the input, so it's safe." This treats a shape check as a safety check. A second weak answer talks only about protecting the API key and never mentions that the tool inputs and tool results are themselves the attack surface.

---

## Question 5 — The SDK has a tool runner that does this loop for you. Why write it by hand, and when would you not?

**A strong answer contains**

- The tool runner runs the same loop: call, check `stop_reason`, run the tools, send the results, repeat.
- Why by hand: you see and control every step. That means the cap, how errors go back, what is logged per turn, and what each stop reason does. When a run fails, you know where to look, because you know what every framework is doing underneath.
- Why not by hand: when the loop is not the thing you need to learn or control, the runner gives the same result with less code and fewer places to make the mistakes above.
- The trade-off stated plainly: less code against less visibility into each step.
- A maturity note: the core pattern (tool definitions, `tool_use` and `tool_result`, a loop on `stop_reason`) is established. `strict` tool use is now documented as stable (updated 2026-11). The tool runner is still marked `beta`, so its names may change. Check their current state before relying on them.
- (Added 2026-11) The runner in concrete terms: in Python you decorate functions with `@beta_tool`, the type hints and docstring become the schema, and you iterate `client.beta.messages.tool_runner(...)` or call `until_done()`. It catches a raising tool and sends `is_error: true`. You set `max_iterations` yourself. The docs say to use the manual loop for human-in-the-loop approval, custom logging or conditional execution.
- A concrete example of a decision you made in your own loop that you would want to keep control of.

**A common weak answer**

"Frameworks are bloated, I always write my own." Or the opposite: "I'd never hand-write it, the SDK does that." Both give a preference with no trade-off, and neither shows that the candidate knows what the loop does.

---

## Question 6 (added 2026-11) — What does `strict: true` on a tool give you, and would you force the model to call a tool?

**A strong answer contains**

- `strict: true` is a top-level property of the tool definition. The API guarantees the tool `input` matches the schema and the tool name is valid, using grammar-constrained sampling. No `"2"` where `2` is needed, no missing required field.
- It guarantees shape only. Values (ranges, IDs, permissions) are still checked in your own code. An example from your own tool is ideal.
- Limits: a JSON Schema subset, so check the limitations page. Schemas are cached up to 24 hours, so no sensitive data in property names, `enum`, `const` or `pattern`. Computer use and browser use tools reject it.
- `tool_choice` has four values: `auto`, `any`, `tool` and `none`. Forcing (`any` or `tool`) returns a 400 on several newer models, including Sonnet 5.5 and Opus 5.5, and under manual extended thinking. It also removes text before the call.
- The substitute: `auto` plus `strict`, or structured outputs for a fixed response shape. Where forcing works, `any` plus `strict` guarantees both a call and a valid input.
- Changing `tool_choice` mid-conversation invalidates cached message blocks.

**A common weak answer**

"Strict makes tool calls safe, and I would just force the tool with `tool_choice` so it always runs." This treats shape as safety and does not know that forcing fails on some models.

---

## Question 7 (added 2026-11) — The model returns three tool calls in one turn and one of them fails. What does your loop do?

**A strong answer contains**

- Process every `tool_use` block, not just the first. The API sets no execution order: run read-only, independent calls together (for example with `asyncio.gather`), and run writes one at a time.
- Return one `tool_result` per `tool_use`, all in the next single user message, matched by `tool_use_id`, before any text.
- The failed call gets `is_error: true` and a message that says what went wrong and what to try next. A call you chose not to run still gets a result: `is_error: true` and "Not executed: ...". Skipping it gives a 400.
- Cap retries, since the model may call the failed tool again.
- Controlling parallelism: `disable_parallel_tool_use: true` goes inside `tool_choice`. With `auto` it means at most one call per turn. A system-prompt line can raise the chance of parallel calls.
- A trade-off line on the SDK tool runner: it formats multiple results for you, and you use the manual loop for direct control over batching, ordering and error handling.

**A common weak answer**

"I'd run them all with `asyncio.gather` and if one fails I'd stop and raise." This runs writes in parallel and leaves calls without results, so the next request fails.

---

## Question 8 (added 2026-11, deepening, senior level) — Extended thinking is on in your agent. After a refactor of how history is stored, tool-using requests start failing with 400s. How do you find the cause and stop it coming back?

**A strong answer contains**

- Recognise the error family: `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified, or `Invalid signature in thinking block ... bound to a different conversation`. Both point at the history, not at the tool.
- The rule: within a tool-use turn, every thinking block goes back complete and unmodified, next to its `tool_use` block. The run of consecutive thinking blocks must match what the model produced: no editing, reordering or partial dropping, and that includes `redacted_thinking`.
- The usual causes: the assistant turn rebuilt from `text` and `tool_use` only; blocks filtered because the text looks empty (on Claude 5 models `display` defaults to `"omitted"`, so an empty text with a `signature` is a complete block); stored dicts that lost a field; or `system`, `tools` or an earlier message edited mid-conversation, which fails the prefix check on preserved-thinking models. Retrying the same body does not clear the second error.
- The fix and the habit: append `response.content` untouched; keep the history append-only; store SDK blocks, or `to_dict()` / `model_dump(exclude_none=True)` (never a plain `model_dump()`), not a filtered copy; do not prune old thinking blocks yourself; toggle thinking between turns, never inside a tool loop (it does not error, it silently disables thinking for that request).
- Related costs and limits: thinking tokens are billed as output tokens and share `max_tokens`, so a `max_tokens` stop can come from long thinking. Retained blocks count as input tokens on later turns. Changing the thinking configuration invalidates prompt caching.
- Prevention: a test with a scripted client that rejects altered thinking blocks (as in the exercise's Part C check), and a per-turn log with the thinking block count.
- Honesty about maturity: per-model thinking rules are Emerging and change often, so check the model table.

**A common weak answer**

"Strip the thinking blocks out of the history to save tokens, or turn thinking off for tool calls." The first is the bug. The second misses that toggling mid-turn silently changes behaviour, and it does not know the error text or the prefix-check rule.

---

## Question 9 (added 2026-11, deepening, senior level) — You own the tool layer for an agent that will have 30 tools. How do you make sure the model picks the right one, and how do you keep the loop safe when it picks wrongly or sends a bad call?

**A strong answer contains**

- Description engineering first: what it does, when to use it and when not to, each parameter, caveats including what it does not return, at least 3 to 4 sentences. Unambiguous parameter names (`user_id`, not `user`). Namespaced names, and a test of prefix against suffix, since it can measurably affect results. Consolidate related actions into fewer tools with an `action` parameter. `input_examples` for complex inputs, each valid against the schema. High-signal results with stable identifiers.
- Measure, do not guess. The docs define no "tool selection accuracy" metric, so say that and describe your own: realistic labelled tasks with a verifiable outcome, including prompts where no tool should be used, several runs each, the first tool name recorded, and the wrong-tool cases listed. A held-out set against overfitting. Also collect runtime, number of calls, token use and tool errors. Redundant calls may mean pagination or token limits need tuning. Many invalid-parameter errors mean descriptions or examples need clarifying. Average tools per message should be above 1.0 if parallel calls work.
- The loop's defences: a dispatcher that looks names up in a dict and returns an `is_error` result listing the valid names (the docs describe no guaranteed behaviour for an unknown name with strict off, so the guard is yours); required-key and type checks; `strict: true` where bad input would hurt, with the clear note that it guarantees shape only; value checks in the tool; a cap on consecutive errors and on turns.
- Security as design: tool results are data, not instructions; keep an allowlist of tools and arguments in code; cap large results; human approval for write tools; keep untrusted content inside `tool_result` blocks.
- Scale cost: tool definitions count as input tokens on every request (and `input_examples` cost about 100 to 200 tokens each), which is a reason to keep descriptions dense and the tool set small. Deferred tool loading is a later topic.
- Do not rely on forcing a tool: `any` and `tool` return a 400 on several newer models, including Sonnet 5.5. Use `auto` plus strict.

**A common weak answer**

"I'd put all 30 tools in with short descriptions and add a line to the system prompt about which one to use first." This skips the description work, measures nothing, and has no answer for a bad call. Another weak answer claims "the schema guarantees the input is safe".

---

## Question 10 (added 2026-11, deepening, senior level) — Parallel tool execution caused an incident: one failing lookup made a whole batch error out. Walk me through how you design concurrency in the loop, and what you know and do not know about the SDK tool runner here.

**A strong answer contains**

- The API sets no execution order. Read-only, independent calls are usually safe to run together. Tools with side effects, shared state or ordering needs may be better run one at a time. So: reads together, writes in order.
- The rule that never bends: one `tool_result` per `tool_use` block, all in ONE user message straight after the assistant message, `tool_result` blocks before any text, matched by `tool_use_id`. A call you chose not to run still gets an `is_error` result such as "Not executed: ...". A separate user message per result is wrong, and it teaches the model to stop calling in parallel.
- `asyncio.gather` facts: results come back in the order of the awaitables. With the default `return_exceptions=False`, the first exception goes to the awaiting code and the other tasks are not cancelled, so their results are lost and ids go unanswered. Fixes: catch inside each task and return an `is_error` result (and use `asyncio.to_thread` for sync tools), or `return_exceptions=True` and convert afterwards. `TaskGroup` cancels the rest, which is the opposite of what a batch needs. `asyncio.run` fails inside a running loop.
- Stopping a batch: after a failed write, the later writes are not run, and each gets a `Not executed` result. Do not count skips as errors in the retry cap.
- Controls: `disable_parallel_tool_use: true` inside `tool_choice` (never top level): at most one call per turn with `auto`. A system-prompt line raises the chance of parallel calls. Measure it with the average-tools-per-message figure.
- What the runner does and does not say: it handles multiple calls and formats the results, but the docs do not state whether the default runner runs them concurrently or one by one (only eager streaming is documented as one at a time). The `max_iterations` default is not stated either, so set it. In eager mode a call that already ran cannot be taken back, so defer calls that are not safe to run twice. If order, concurrency or batching matters, write the loop by hand.
- Mention of what you would add next, without claiming it is covered here: idempotency for retried writes is a topic for later modules.

**A common weak answer**

"I'd wrap everything in `asyncio.gather` and let it raise if one fails." That runs writes in parallel, loses the other results, leaves calls without results, and makes the next request fail. A second weak answer states that the SDK runner "runs tools in parallel" as a fact.

---

## Question 11 (added 2026-11, deepening, senior level) — Your agent calls a tool and the response stops with `max_tokens`. Separately, you want to plug an MCP server's tools into the same loop. What does the loop need for each?

**A strong answer contains**

- Truncation: `stop_reason` of `max_tokens` with a `tool_use` as the last block means the call may be incomplete. Do not run it, do not answer it, do not append that response. Retry the same `messages` and `tools` with a larger `max_tokens`, with a ceiling and a retry cap, and report it if the cap is hit. The runner page's TypeScript example does the same with `setMessagesParams`, which makes the runner skip appending the truncated message. With thinking on, thinking shares `max_tokens`, so long thinking can be the cause. A truncated final block can be a progress-update thinking block with the text `This part of the response was interrupted before it finished.`
- Each other stop reason gets its own branch: `end_turn` exits, `refusal` is HTTP 200 and not an error, `model_context_window_exceeded` is truncated.
- MCP: an MCP tool becomes a Claude tool with three fields (`name`, `description`, `input_schema`), the name passes through unchanged, and `call_tool` replaces `run_tool`. A failed MCP call returns a result with `is_error`, which you forward in the `tool_result`. Keep the same turn cap. Non-text content needs handling, because the docs' sample drops it.
- Maturity and scope: the MCP Python client API is moving (SDK 2.0 `Client` against `ClientSession`), and the Anthropic SDK has MCP helpers under `anthropic[mcp]` for the runner. For a remote server that only needs tools, the SDK page says the Claude API `mcp_servers` parameter is the better fit. Multi-server routing and auth are topic 5.5.

**A common weak answer**

"Just retry the request, or run whatever tool call came back." The second part runs a possibly half-written call. For MCP, a weak answer says "the MCP client handles the loop for me" and cannot say what is copied, what is forwarded, or what is dropped.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
