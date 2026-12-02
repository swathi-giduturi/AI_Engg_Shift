# Lab 2 rubric: grade your own research-notes assistant

Grade after you finish. Be strict. For each item, say yes or no, and point to the line or the test that proves it. "I think so" is a no.

Facts in this rubric come from the `resources.md` and `lesson.md` files of topics 2.1 to 2.8 under `lessons/02-claude-api/`.

## Must-have

All of these must be yes. One no means the lab is not finished.

| # | Item | Proof |
|---|---|---|
| 1 | The loop is hand-written. No framework and no SDK tool runner. | Read your code |
| 2 | Three client tools, each with a namespaced name, a description of 3 to 4 sentences or more, and an `input_schema`. | Read the definitions |
| 3 | Read-only calls in one turn run together. Writes run one at a time. | A test that times three reads |
| 4 | Every `tool_use` block gets a `tool_result`, in one user message, with the results first and no text. Failures and skipped calls use `is_error`. | Fake-client tests |
| 5 | One server-side tool (web search with `max_uses`, or tool search) is in the request. A `server_tool_use` block never gets a `tool_result`. | A mixed-turn test |
| 6 | `pause_turn` is handled. The response is appended, the same tools are sent again, and it counts toward the turn cap. | A test |
| 7 | Every other stop reason stops the run with a clear named error. Nothing except `end_turn` reaches the validator. | A `max_tokens` test |
| 8 | The final answer is validated against a Pydantic model. A bad answer is repaired at most twice, with the error text sent back. | Repair tests |
| 9 | `max_retries=0`. Retries use `retry-after` or a doubling wait with a cap and jitter. Permanent errors and the spend cap are never retried. There is a hard limit on attempts. | Retry tests |
| 10 | Hard stops exist for turns, total seconds and total dollars. The same tool failing three times in a row also stops the run. Each raises a named exception. | Tests |
| 11 | Progress shows tool names and a web-search line while the run goes on. Raw JSON fragments are never shown. | A `capsys` test and one live run |
| 12 | Caching is on with an explicit breakpoint on a stable prefix of more than 512 tokens. You checked that with `count_tokens`. | Your number |
| 13 | A cost line ends every run. It prices four token buckets and searches. | One live run and a `cost_of` test |
| 14 | You measured before and after caching, on the same question, with at least 3 runs each, and wrote down the usage fields and the cost. | Your table |
| 15 | The key comes from the environment only. It is never in code, logs or error text. A missing key gives a clear message. | `grep` for the key; run with the key unset |
| 16 | `pytest` passes with the key unset. | Run it |

## Quality items

Aim for most of these. Give yourself one point for each. 10 or more of 12 is strong.

1. Tool descriptions say what the tool does, when to use it, when not to, what each parameter means and what it does not return.
2. `strict: true` is on, and the code still checks values (the tag list, note ids).
3. The tools list and the system text are built once and are identical on every call.
4. The assistant message is appended unchanged, on every branch.
5. The text for validation is taken from the right blocks. You looked at the real block types once.
6. `kind` and `confidence` are compared without caring about capital letters.
7. The error text sent to the model says what was wrong and what to fix.
8. The retry log has attempt, status and request ID, and never the key or the prompt.
9. Each request gets a copy of the message list.
10. The final output is a readable note, then one cost line with calls and searches.
11. `RESULTS.md` says what you chose for structured output (plain JSON or `output_config.format`) and why.
12. `RESULTS.md` says what is still weak, and the weakness is a real one from the list below.

## Gaps to look for

Use these as a checklist of things a reviewer would find. Fix what you can. Write down what you leave.

### Architecture

- The retry wraps only the call and not the stream, so a stream that fails in the middle is not retried.
- Two retry layers exist at once (SDK retries and your own), so attempts multiply. 2.4 mistake 1.
- The loop has no single place that decides what each stop reason means.
- Parsing, tool running and cost are mixed in one long function, so none of them can be tested alone.
- The server-tool choice is hard-wired. There is no clear fallback when web search is disabled.
- Forced `tool_choice` was used. It fails on Sonnet 5.5. 2.2 mistake 13.
- The cache marker moves between calls, or `tool_choice` changes mid-run, so the cache is rebuilt. 2.6 mistake 5.
- State lives in a module-level dictionary with no reset, so tests affect each other.

### Code

- `input_tokens` is used as the total input.
- A result is built for every block that has an `id`, including `server_tool_use`.
- Only the first `tool_use` block is handled.
- The assistant message is rebuilt from text instead of using `response.content`.
- `pause_turn` is treated as the end of the run.
- Streamed `partial_json` is parsed fragment by fragment, or the tool input is read from `content_block_start`. 2.5 mistakes 1 and 2.
- `usage` from `message_delta` events is added up. It is cumulative. 2.5 mistake 10.
- The check for "is this retryable" misses the case of a missing status on a stream error, and raises `TypeError`.
- The spend-cap 429 is checked after the general 429, so it is retried. 2.4 mistake 3.
- `except Exception` retries everything, including a bug in your own code.
- Thinking tokens are added to `output_tokens` a second time.
- The turn cap runs out and the program still prints an answer-like result.
- Tests need the network or a key.
- The SDK-class branches of `is_retryable` have no test, and the write-up does not say so.

### Security

- A key, or a part of one, appears in a file, a log line, an error message or a test.
- Tool input is trusted because `strict` is on. Values are not checked (tags, note ids). 2.2 mistake 14.
- Note ids or tool input are used to open a file, a path or a command. If they are, path traversal is a risk (2.8, memory tool).
- Web search results are treated as instructions. They are untrusted input and may carry injected text. The lab only passes them back unchanged and never acts on them. 2.2 section 6 and 2.8 section 6.
- Web fetch or other tools are added to a conversation that also holds private data. 2.8 mistake 14.
- The `web` source `ref` is shown to the user as a fact without a human look.
- Real notes or real data were put in the lab data. The lab must use only synthetic data.
- A retry log prints full prompts or full responses.

### Performance

- Reads run one after another, so three reads take three times as long.
- The cached prefix is under 512 tokens, so nothing is cached and there is no error. 2.6 mistake 2.
- Nothing in the prefix is stable: a timestamp or an id sits near the start.
- Tool results are large and are resent on every turn. They should be small and high-signal. 2.2 section 6.
- `max_tokens` is too small for a model that thinks by default, so turns end with `max_tokens`. 2.1 mistake 9.
- `max_uses` is not set, or the dollar cap is missing, so a bad run can spend a lot. 2.8 mistake 6.
- The run is judged on one measurement. One run proves little. Use at least 3 on each side.
- Every repair or retry resends the whole list, and the cap is large.
- Latency was never measured, so you cannot say whether parallel reads helped.

## How to score

- All 16 must-haves yes, and 10 or more quality points: the lab is done well. Move on to topic 3.1.
- All 16 yes, fewer than 10 quality points: done. Fix three gaps from the list and re-grade.
- Any must-have no: fix it, run the tests again, and re-grade. Do not move on.

Whatever your score, write the top three gaps you found into your `RESULTS.md` and your revision list.
