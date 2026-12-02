Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 2 milestones: build the research-notes assistant

Read `README.md` first. It has the setup, the cost warning and the spending limits.

You build this on your own. Each milestone gives you requirements, hints and a check. The hints point at the lesson that teaches the idea. They do not give you the code. If you are stuck for more than 20 minutes, use the fallback in `starter.md`. Read `solution.md` only when you have finished.

**Cost warning.** Live runs are paid. Web search is paid on top. Stay inside the live-run budget at the end of each milestone. The budgets add up to 15 live runs in total (3 + 2 + 1 + 0 + 6 + 3).

Name your program `notes_assistant.py`. Name your tests `test_notes.py`. Run it as:

```bash
python notes_assistant.py "What is the pilot's total budget and how is it split?"
```

Source paths for the hints (all under `lessons/02-claude-api/`):

- 2.1 `2.1-messages-and-system-prompts/lesson.md`
- 2.2 `2.2-tool-use-agent-loop/lesson.md`
- 2.3 `2.3-structured-output/lesson.md`
- 2.4 `2.4-errors-retries-rate-limits/lesson.md`
- 2.5 `2.5-streaming/lesson.md`
- 2.6 `2.6-prompt-caching-and-token-counting/lesson.md`
- 2.8 `2.8-server-and-built-in-tools/lesson.md`

---

## Milestone 0: setup (5 minutes)

Do the setup in `README.md`. Copy `data.py` and `fake_claude.py` from `starter.md`.

**Check:** `python -c "import data; print(len(data.NOTES))"` prints `8`. `echo ${ANTHROPIC_API_KEY:+set}` prints `set`. It must not print the key.

---

## Milestone 1: three tools, run in parallel where safe (0.75 hours)

**Requirements**

1. Define three client tools:
   - `notes_search`: find notes by keywords. Read-only.
   - `notes_get`: return one note by id. Read-only.
   - `notes_tag`: add a tag to a note. A write. Only the tags in `ALLOWED_TAGS` are allowed.
2. Each tool has a namespaced name, a description of at least 3 to 4 sentences, and an `input_schema`. Turn on `strict: true` for all three.
3. Write one async dispatcher, `run_tool(name, tool_input)`, that routes by name and raises a clear error on an unknown name.
4. Write `check_input(name, tool_input)`. It validates the input against the tool's schema with `jsonschema`. The error text must say what to fix.
5. Write `run_batch(blocks)`. It takes the `tool_use` blocks of one turn and returns one `tool_result` per block, in the same order.
   - Read-only calls run together.
   - Write calls run one at a time, in order.
   - If a write fails, each later write is not run. It still gets a result, with `is_error` set and a reason.
   - A failing tool never crashes the batch. It gives an `is_error` result with a message that says what went wrong and what to try next.
6. Make the read tools take a short while on purpose (about 0.2 seconds), so you can see the effect of running them together.

**Hints**

- A tool definition has `name`, `description`, `input_schema`, and `strict` at the top level. 2.2 section 3.7 and 3.11.
- The docs' own strict examples put `additionalProperties` set to false in the schema. 2.2 section 3.7.
- Strict guarantees the shape, not the values. Your code still checks the values. 2.2 section 3.7.
- Parallel reads, sequential writes. 2.2 section 3.9 and mistake 16.
- A skipped call still gets a `tool_result` with `is_error`. 2.2 section 3.9.
- `Draft202012Validator(schema).iter_errors(instance)` gives every error. 2.4 section 3.8 and its `resources.md` fact 29.
- Do not mix up a missing note id with a crash. Raise an error that names how to find valid ids.

**Check it works** (no API call needed)

Write these tests with fake `NS(type="tool_use", id=..., name=..., input=...)` blocks.

1. Three read calls finish in well under 0.6 seconds in total. (If they ran one after another, they would take about 0.6 seconds.)
2. The results come back in the same order as the blocks, each with the right `tool_use_id`.
3. A call with a missing required key gives `is_error: True` and a message that names the key.
4. A call to an unknown tool gives `is_error: True`, not an exception.
5. Two writes where the first has an unknown tag: the first gives an error, the second says "Not executed", and both have results.
6. A tag that is not in the allowed list is refused.

**Live-run budget:** 0.

---

## Milestone 2: the loop and one server-side tool (0.75 hours)

**Requirements**

1. Write the loop with no framework. Start with `client.messages.create` (you make it stream in milestone 4).
2. Send your three client tools and one server tool: web search with `max_uses` of 2. Build the `tools` list once, and send the same list on every call.
3. Write a system prompt. It must tell the model its job and ask it to call independent tools in the same turn.
4. Handle every stop reason on purpose:
   - `end_turn`: leave the loop.
   - `tool_use`: run the client tools, then send one user message with only the `tool_result` blocks.
   - `pause_turn`: append the response as an assistant message and call again. Add no user message.
   - anything else (`max_tokens`, `refusal`, and so on): stop with a clear error.
5. Build results only for blocks of type `tool_use`. A `server_tool_use` block never gets a `tool_result`.
6. Append `response.content` unchanged as the assistant message.
7. Keep a hard cap on turns. `pause_turn` continuations count too. When the cap runs out, raise a named error. Do not print a normal-looking answer.
8. Print one log line per call: the stop reason and the number of `tool_use` blocks.

**Hints**

- The loop skeleton and the ordering rules: 2.2 section 4.
- `server_tool_use`, `pause_turn` and mixed turns: 2.8 sections 3.2 to 3.4 and 4.
- `tool_choice` stays at its default. Do not force a tool. 2.2 section 3.8.
- For the parallel line in the system prompt, the docs give one sentence. 2.2 section 3.9 quotes it.
- Text before a tool call is ordinary generated text. Decide from `stop_reason` and block types only. 2.2 mistake 10.
- If a web search error comes back, it is inside the result block with HTTP 200, not an exception. 2.8 mistake 8.

**Check it works**

1. With the fake client, script one `tool_use` turn with two blocks and then an `end_turn`. The second request must end with a user message holding two `tool_result` blocks and nothing else.
2. With the fake client, script a `pause_turn` response followed by `end_turn`. The second request must have no new user message after the paused assistant message.
3. With the fake client, script a response holding a `server_tool_use` block and a `tool_use` block, with stop reason `tool_use`. You get exactly one result, for the `tool_use` block.
4. With the fake client, script 11 `tool_use` turns in a row. Your named error is raised.
5. Live: run the `notes_only` question from `starter.md`. Look at your log lines. At least one turn should show two or more `tool_use` blocks. This is up to the model and is not guaranteed. If it never happens, strengthen the system prompt and try once more.
6. Live: run the `web_and_notes` question. The log should show the web search happening, and the run should end with `end_turn`.

**Live-run budget:** 3 runs. Use `notes_only` once or twice. Use `web_and_notes` once.

---

## Milestone 3: a validated structured result (0.5 hours)

**Requirements**

1. Write a Pydantic model `ResearchNote` with these fields: the question, the answer, a list of sources, and a confidence value of `low`, `medium` or `high`.
   - Each source has a kind (`note` or `web`) and a `ref` (a note id or a web address).
   - There must be at least one source.
   - Every source of kind `note` must name a note id that exists in `NOTES`.
   - Compare `kind` and `confidence` without caring about capital letters.
2. The model's final answer is JSON that matches `ResearchNote`. Tell the model in the system prompt: one JSON object, nothing else.
3. Check `stop_reason` before you parse. Only `end_turn` may reach the validator.
4. Take the answer text from the right blocks. When web search is used, the final message can hold text before the search blocks and text after them. Work out which text holds the JSON. Print the block types once, live, to see them.
5. On a `ValidationError`, keep the model's answer in `messages`, add a user message with the error text, and ask for a corrected object. Cap repairs at 2. After the cap, raise a clear error with the original error attached.
6. The program prints the validated note in a readable form, not raw JSON.

**Hints**

- The whole pattern: 2.3 section 3.9 and section 5, Part 3.
- Grammar-constrained output cannot enforce number or length rules. Your own check enforces them. 2.3 section 3.5.
- Two ways to shape the answer. Option one is plain JSON from the prompt, checked by Pydantic. Option two is `output_config.format`. The 2.3 notes say citations clash with `output_config.format` on document blocks. The notes do not say whether web search's always-on citations clash with it. If you try option two, test with one call. If you get a 400, record it and use option one. Either choice is fine. Explain it in your write-up.
- Enum casing is not guaranteed. 2.3 section 3.7 and mistake 6.
- A `before` validator runs before Pydantic's own parsing. A `field_validator` can check the whole `sources` list. 2.3 `resources.md` facts 24a to 24c.
- `ConfigDict(extra="forbid")` rejects extra fields. 2.3 `resources.md` fact 24c.
- Do not ask for the model's reasoning as a field. Keep any explanation short. 2.3 mistake 11.

**Check it works**

1. With the fake client, script a final answer that has `"kind": "Note"` (capital N). It passes.
2. With the fake client, script a final answer with a note id that does not exist. The first answer fails. A second scripted answer with a valid id passes. Your test checks that the second request contains the error text.
3. With the fake client, script three bad answers in a row. After two repairs your clear error is raised, and the original error is attached.
4. With the fake client, script a response with stop reason `max_tokens`. It never reaches the validator and never triggers a repair.
5. With the fake client, script a final message with text, then a `server_tool_use` block, then the JSON text. Only the JSON is parsed.
6. Live: run `web_and_notes` again. The note validates. The sources include `N-001` and one web source.

**Live-run budget:** 2 runs.

---

## Milestone 4: streamed progress (0.5 hours)

**Requirements**

1. Change the model call to `client.messages.stream(...)` inside a `with` block. Read the events. Keep `get_final_message()` as the response that the rest of your loop uses.
2. Show progress to the user:
   - a line when a client tool call starts, with the tool name;
   - a line when each tool finishes or fails;
   - a line when the server-side web search starts;
   - one line when the model starts writing its answer.
3. Never print raw JSON fragments. Never print the final JSON as it streams. Print the formatted note at the end.
4. Flush every progress line so it appears at once.
5. Ignore event types you do not know.
6. Send a copy of the message list in each request, so that later changes to your list cannot change a request you already sent (this also makes your tests easier to write).
7. Decide what happens when a stream fails in the middle (milestone 5 finishes this). Do not erase text already shown.

**Hints**

- The streamed loop and the event list: 2.5 section 4 and section 5, Part 2.
- `content_block_start` already carries the block type and, for a client tool, the name. The `input` there is an empty placeholder. 2.5 mistake 2.
- A server tool shows up as a `server_tool_use` block. Its result block arrives whole. 2.5 section 6, last part.
- Do not add up `usage` from `message_delta` events. Use the final message. 2.5 mistake 10.
- Use `print(..., flush=True)`. 2.5 mistake 8.
- Your fake client already produces the same kinds of events. Use it for tests.

**Check it works**

1. With the fake client, capture printed output with pytest's `capsys`. A `notes_get` call prints a line with `notes_get`. A final answer does not print the raw JSON.
2. With the fake client, an unknown event type in the stream does not crash the program.
3. Live: run `notes_only`. You see progress lines appear while the run goes on, not all at the end.

**Live-run budget:** 1 run.

---

## Milestone 5: retries and hard stops (0.75 hours)

**Requirements**

1. Build the client with `max_retries=0` and a timeout. You own the retry policy. Choose this design on purpose, and write one sentence in your README about why you did.
2. Write `is_retryable(exc)`:
   - never retry the monthly spend-cap 429;
   - retry connection errors and timeouts;
   - for an error response, follow the `x-should-retry` header if it says `false`;
   - retry 408, 409, 429 and 5xx;
   - a stream error event can have a status of 200 or no status. Decide it from its `type`, for example `overloaded_error`;
   - everything else, including an unknown error, is permanent.
3. Write `wait_seconds(exc, attempt)`: use `retry-after` if present and readable, else double each time from 0.5 seconds, cap it at 8 seconds, and add a little random jitter.
4. Write `call_with_retry(fn, sleep=None)`. It runs `fn`, retries the retryable errors up to 4 attempts, and raises a named `RetriesExhausted` after that. A permanent error is raised at once, unchanged. It logs the attempt, the status, the request ID and the wait. It never logs the key or the prompt.
5. Wrap the whole "open the stream, read it, get the final message" step in `call_with_retry`. Text shown before a failure stays on screen. Print a short notice, and send the same request again from the start.
6. Add three hard stops to the loop. Each raises a named exception:
   - attempts per call (`RetriesExhausted`);
   - turns (from milestone 2);
   - a total budget: seconds for the whole run, and dollars for the whole run. The dollar cap uses the cost you compute in milestone 6, so wire it in there.
7. Add a cap on how many times the same tool may fail in a row.

**Hints**

- The whole design: 2.4 section 4 and section 5, Parts 1 to 3.
- Why `max_retries=0`: attempts multiply otherwise. 2.4 section 4 and mistake 1.
- Check the spend cap before the general 429 check. 2.4 mistake 3.
- A limit you set yourself is a 400. Do not retry it. 2.4 mistake 9.
- Stream errors are not retried by the SDK. Their status is 200 or missing. 2.4 mistake 12 and 2.5 mistake 9.
- Tool calls cannot be resumed after a stream failure. Only text can. So ask for the whole turn again. 2.5 section 6.
- Testing without waiting: pass in the `sleep` function, or replace `time.sleep` in a test. 2.4 section 5, Part 2.
- Building real SDK exceptions by hand needs an HTTP response object. Use a stand-in class of your own, and make the check for "is this retryable" something a test can pass in. 2.4 `resources.md`, section 7.
- A bug in your own code, such as a `TypeError`, must not be retried.

**Check it works**

1. A fake call that fails twice with your own `FakeTransient` error, then succeeds, takes exactly three attempts. The waits you recorded are increasing and never above the cap plus jitter.
2. A fake call that always fails gives `RetriesExhausted` after exactly 4 attempts. The last real error is attached.
3. A permanent error is raised on attempt 1, with no sleep.
4. A fake call with a `retry-after` stand-in header of 3 waits 3 seconds.
5. A fake stream that prints some text and then fails is retried. The text is not erased.
6. The same tool failing 3 times in a row stops the run with your named exception.
7. A run that goes over the time or dollar cap stops with your named exception. Check the dollar cap with the fake client and a large fake `usage`.
8. Everything in this milestone is checked with the fake client. Do not try to cause real failures on the live API.

**Live-run budget:** 0 runs.

---

## Milestone 6: caching and the cost line (0.75 hours)

**Requirements**

1. Put the long, fixed `GUIDELINES` text in the system prompt, in its own text block. Mark that block for caching with an explicit breakpoint. The tools come before the system prompt in the cache order, so one breakpoint covers both.
2. Keep the tools list and the system text byte-for-byte the same on every call. Put nothing that changes at the start of the prompt.
3. Before any live run, count the tokens of the stable prefix with `count_tokens` and check it is above 512 tokens (the minimum for this model). Count only your client tools. The count endpoint rejects server tools.
4. Write `cost_of(usage, prices)` for Sonnet 5.5. Price all four buckets: input, cache write, cache read, output. Add web search: searches times $10 per 1,000. Thinking tokens are already inside `output_tokens`. Do not add them again.
5. Print one line per model call: input, cache write, cache read, output, searches.
6. End each run with one line: `Cost of this run: $...`. Add the number of model calls and searches.
7. Add a `--no-cache` flag that removes the cache marker, so you can measure before and after.
8. Wire the cost into the dollar cap from milestone 5. Check the cap between turns.
9. Measure on the `notes_only` question, so no searches are billed. Run it 3 times with `--no-cache` and 3 times with caching. Put the 4 usage fields and the cost per run in a table.

**Hints**

- Everything about caching: 2.6 sections 3.3 to 3.8.
- `input_tokens` is not the total input. 2.6 section 3.3.
- Below the minimum, nothing is cached and there is no error. Both cache fields are 0. 2.6 mistake 2.
- A changed tool definition invalidates everything. 2.6 mistake 4.
- A cache write costs more than no caching. The saving shows from the second call. 2.6 mistake 7.
- Run the calls within 5 minutes, one after another. 2.6 mistake 6.
- Web search cost per search: 10 dollars divided by 1,000. 2.8 section 6.
- The usage field for searches is `usage.server_tool_use.web_search_requests`. Guard the lookup in case it is missing. 2.8 section 5, Example A.
- Whether `web_search_requests` repeats across the continuation calls of one turn is not stated in the notes. Compare your total with the Console and write down what you see.
- Automatic caching (one top-level `cache_control` field) is Emerging. The notes did not confirm that the streaming helper accepts it. Treat it as a stretch: try it once, and if you get a type error or a 400, drop it. 2.6 section 3.5 and Part 4.
- Test `cost_of` with the 2.6 numbers first: 5,000 read, 20 input and 200 output on Sonnet 5.5 is 0.00254 dollars.

**Check it works**

1. `cost_of` passes the 2.6 test. A second test adds 2 searches and expects 0.02 dollars more.
2. `count_tokens` on the stable prefix is above 512. Write the number down.
3. Live, with caching: the first run shows a cache write above 0 on its first call. Later calls in the same run, and later runs within 5 minutes, show a cache read above 0.
4. Live, with `--no-cache`: both cache fields are 0 on every call.
5. In your table, the total input (the three input fields added together) is about the same with and without caching for the same question. Compare it with your `count_tokens` number. The notes say they may differ by a small amount.
6. Your table shows the cost per run with and without caching. Say in one sentence whether caching saved money over 3 runs, and why the first cached run was not cheaper. Do not claim more than 6 runs prove.

**Live-run budget:** 6 runs (3 without caching, 3 with). Use the notes-only question.

---

## Milestone 7: end to end and write-up (0.5 hours)

**Requirements**

1. The key is read from the environment. If it is missing, the program exits with a clear message that does not print any key. Nothing secret appears in code, logs or error text.
2. Run all three questions from `starter.md`, live, one time each (3 runs). Save the output.
3. A short `RESULTS.md` with:
   - for each question: the validated note, the number of model calls, the number of parallel tool turns, and the cost line;
   - your caching table from milestone 6;
   - two things that surprised you;
   - one thing that is still weak in your program (see the gap list in `rubric.md`).
4. All your fake-client tests pass with `pytest`. They need no key.

**Hints**

- The `write` question should show sequential writes, and `notes_state` must hold the tags afterwards. Check it in a test, not by eye.
- Run `pytest` with `ANTHROPIC_API_KEY` unset to prove the tests need no key and no network.

**Check it works**

1. `ANTHROPIC_API_KEY= pytest -q` passes.
2. Each live run ends with the cost line.
3. The `web_and_notes` answer cites a note and a web source. You have checked that the note id exists. You have looked at the web source yourself and not taken it on trust.
4. Grade yourself with `rubric.md`.

**Live-run budget:** 3 runs.

---

## If something goes wrong

| Symptom | Look at |
|---|---|
| 400 "tool_use ids were found without tool_result blocks immediately after" | A missing result, text before the results, or a result for a skipped call. 2.2 mistakes 1, 2 and 15 |
| 400 about a `srvtoolu_` id found without a result block | You added text after the results in a mixed turn, or built a result for a server tool. 2.8 mistakes 1 and 3 |
| 400 about `encrypted_content` | You changed assistant content that holds search results. 2.8 mistake 5 |
| The run stops half-way with no answer | You treated `pause_turn` as the end. 2.8 mistake 2 |
| `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0 | The prefix is under 512 tokens, or something in it changes. 2.6 mistakes 2 and 3 |
| JSON parse error on a good-looking answer | Text before the search blocks, or fenced JSON. Check block types and the system prompt |
| 400 when you add `strict: true` | Check the schema against the JSON Schema limits for strict tools. 2.2 section 3.7 |
| A 429 that never goes away | It may be the spend cap. Do not retry. 2.4 section 3.7 |
