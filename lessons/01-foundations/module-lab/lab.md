Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 1 milestones

Read `README.md` first. It has the setup, the environment variables and the cost notes.

Each milestone gives you requirements, hints and a check. The hints point to a topic. They do not give the answer. Every "expected" result below is reasoned from the lessons. It has not been run. If your result differs, that is a finding. Investigate it. Do not assume you are wrong, and do not assume the lab is wrong.

Naming used below (you may choose other names, but keep the checks working):

| File | Holds |
|---|---|
| `config.py` | key loading, constants |
| `schema.py` | the JSON schema, `ReplyError`, `parse_reply` |
| `models.py` | the typed data model |
| `mock_server.py` | the fake model server (provided in `starter.md`, or write your own) |
| `backend.py` | `ModelReply`, `BackendError`, `MockBackend`, `SdkBackend` |
| `prompts.py` | the system prompt and the prompt template |
| `runner.py` | the async code |
| `cli.py` | the command line |
| `test_*.py` | the tests |

---

## Milestone 0: project set-up and a first test (topic 1.1)

**Requirements**

- The folder, the virtual environment, `.gitignore` and `requirements.txt` from `README.md` exist.
- One file `test_smoke.py` with one passing test. It can check anything simple.

**Hints**

- Topic 1.1, sections 5 and 8. Run `python -m pytest`, not bare `pytest`.
- Test file names must match `test_*.py`.

**Check it works**

1. `which python` ends with `.venv/bin/python`.
2. `python -m pytest` shows one passed test. Then `echo $?` prints `0`.
3. Probe: rename the file to `smoke_check.py` and run again. Expect exit code 5 (no tests collected). Rename it back.
4. `cat requirements.txt` lists `anthropic`, `httpx`, `pydantic`, `jsonschema` and `pytest` among other lines.

Why: you must trust the test run before you build on it. Code 5 is not a pass.

---

## Milestone 1: the key, loaded safely (topics 1.6, 1.2)

**Requirements**

Write `config.py` with:

- `KEY_NAME = "ANTHROPIC_API_KEY"`.
- A class `MissingSecretError`.
- `load_api_key(env=None)`:
  - It reads the variable. With `env=None` it reads the real process environment. With a dict it reads that dict.
  - Not set, empty and blank all raise `MissingSecretError`.
  - The error text names the variable. It never contains a value.
- The constants the later milestones need: `DEFAULT_MODEL = "claude-sonnet-5-5"`, `MAX_TOKENS = 1024`, `MAX_CALLS = 10`, `MARGIN = 0.10`, and a `WINDOW` table (model ID to window size). Put three entries in it: `claude-sonnet-5-5` and `claude-haiku-5-5` (1,000,000 each) and `mock-small` (5,000, a made-up model for tests).
- A way to read the optional `LAB_MODEL` variable, with the default.

Write `test_config.py`: missing, empty, blank, and a good key.

**Hints**

- Topic 1.6, section 5. The `env` argument is there so a test can pass `{}` for "missing". The lessons do not show how to delete a variable from `os.environ`, so do not try.
- Build the message from `KEY_NAME`, never from the key.

**Check it works**

1. `python -m pytest` passes.
2. In a terminal where `ANTHROPIC_API_KEY` was never set, run a one-line script that calls `load_api_key()`. The last line of the traceback names `ANTHROPIC_API_KEY` and shows no key.
3. Probe: `export ANTHROPIC_API_KEY=""` then run it again. Expect the same error.

Why: this is "fail clearly". One check, at start-up, before any network call.

---

## Milestone 2: the reply contract, a schema and a model (topics 1.2, 1.3)

The model must reply with one JSON object like this:

```json
{"label": "billing", "priority": 2, "reason": "Duplicate charge reported."}
```

**Requirements**

Write the rules twice, on purpose.

1. `schema.py`: a hand-written JSON schema (draft 2020-12). It says:
   - `label` is one of `billing`, `technical`, `other`.
   - `priority` is an integer from 1 to 3.
   - `reason` is a string with at least one non-space character and at most 200 characters.
   - All three are required. Extra keys are not allowed.
   - The schema itself is checked once, at import.
2. `models.py`: a Pydantic model `TicketLabel` with the same rules. Extra keys are forbidden. Use `Literal`, `Field(gt=0)`, `Field(max_length=...)` and one `field_validator` that raises `ValueError`.
3. In `schema.py`: a class `ReplyError` with a `kind` and a list of `problems`, and a function `parse_reply(text)` that:
   - Layer 1: `json.loads`. If the text is not JSON, raise `ReplyError` with kind `not_json`.
   - Layer 2: validate against the schema. If it fails, raise `ReplyError` with kind `bad_shape`. Report every error, with `json_path`, the failed keyword and the message.
   - Then load the dict into `TicketLabel`. If that fails, raise `ReplyError` with kind `bad_model`.
   - Return the `TicketLabel` on success.

Write `test_contract.py`: a table of at least 11 texts and the kind each should give (or "accepted"). Cover: a good reply; text cut off; single quotes; prose; `{}`; a label outside the list; priority 0; priority 4; priority as the string `"2"`; a blank reason; an extra key; `null` priority.

**Hints**

- Topic 1.3, sections 3.3, 4 and 5 (Sample 1). Keep the two failure layers apart.
- A `pattern` matches anywhere in the string. Think about what pattern means "contains a non-space character" without anchors.
- Topic 1.2, section 5 (Parts 2 and 3). Use `try` / `except` and `assert` in the test loop. You do not need `pytest.raises`.
- `bad_model` should never appear in your table. The schema should catch everything first. A `bad_model` in real use means the two rule sets drifted apart. That is why you write the test.

**Check it works**

1. `python -m pytest` passes with every kind as expected.
2. Probe, and write down what you see ("observed in lab, not from docs"):
   - `{"label": "other", "priority": true, "reason": "x"}`. Does the schema accept it? Does the model?
   - `{"label": "other", "priority": 1.0, "reason": "x"}`. The lessons predict both accept it. Confirm.
3. If a probe shows the schema accepts something the model rejects (or the other way round), decide which side is wrong. Fix it. Add the sample to your table.

Why: two layers of rules can drift. A test table is how you catch it.

---

## Milestone 3: a model client over HTTP, on a mock (topics 1.5, 1.6)

You need a fake model server. Two options:

- Write your own `handler(request)` in `mock_server.py`, in the style of topic 1.5 Part 1.
- Or copy `mock_server.py` from `starter.md`. It is synthetic test data, not the point of the lab.

The mock must offer two paths: `POST /v1/messages` and `POST /v1/messages/count_tokens`. It must reply in the shapes the lessons document: `content` as a list of blocks with a `type`, `stop_reason`, `usage` with `input_tokens` and `output_tokens`, and `{"input_tokens": N}` for counting.

**Requirements**

Write `backend.py` with:

- `ModelReply`: a Pydantic model with `text`, `stop_reason`, `input_tokens`, `output_tokens`.
- `BackendError(kind, action, status=None, retry_after=None)`.
- `MockBackend(api_key)` with `model = "mock-small"` and two methods:
  - `count(system, prompt)` returns an int.
  - `send(system, prompt)` returns a `ModelReply`.
- Inside, use `httpx.Client` with `MockTransport`, an explicit `timeout`, the key in the `x-api-key` header, and a `with` block.
- Classify every failure. Do not retry.

| What happens | `kind` | `action` |
|---|---|---|
| a timeout | `timeout` | `may retry` |
| 429 or 5xx | `status` | `may retry` |
| other 4xx (for example 401) | `status` | `fix request` |
| any other request failure | `network` | `report` |

- Read the text from blocks whose `type` is `"text"`. Never use `content[0].text`.
- Never put the key, the headers or the request body in an error.

Write `test_backend.py`: a good send; a timeout; a 429 with `retry_after`; a 500; a bad key (401); and the token count of a short known text.

**Hints**

- Topic 1.5, Part 2, and the section on the order of `except` blocks. `TimeoutException` comes before `RequestError`.
- Call `raise_for_status()` before you read the body.
- The starter mock triggers faults from words in the ticket, such as `SIMULATE_TIMEOUT`. Read its comments.
- Think about whether to build one client or a new client for each call. Topic 1.5 gives a habit. Topic 1.4 uses threads. The lessons do not settle it. Decide, and write down why. The solution discusses it under "Design decisions".

**Check it works**

1. `python -m pytest` passes.
2. Probe: add a second assert that no error text contains your fake key.
3. Probe from topic 1.5: what exception does `r.json()` raise on invalid JSON? The lessons do not say. Try it in a scratch script with a mock that returns `httpx.Response(200, text="not json")`. Write down the type.

Why: this is the HTTP layer. It turns every way a call can go wrong into one clear record.

---

## Milestone 4: the async runner (topic 1.4)

**Requirements**

Write `prompts.py` with a placeholder first: `CLEAR_SYSTEM = "You are a support ticket router."` and a function `build_prompt(ticket)` that wraps the ticket in `<ticket>` tags at the end of the prompt. You write the real prompt in milestone 6.

Write `runner.py` with:

- `async run_one(backend, ticket, limit)`: counts, sends, checks and returns one **record** (a dict). It never raises for an expected failure. Blocking calls go through `asyncio.to_thread`. The whole ticket has an `asyncio.timeout(limit)`. A timeout gives kind `deadline`.
- `async run_all(backend, tickets, limit=20.0, concurrency=3)`: runs all tickets at the same time, at most `concurrency` at once. Results come back in the order of the tickets. Each record has an `index` that starts at 1. A surprise exception in one ticket must not lose the others.
- For now, `run_one` does the send and returns `{"ok": True, "raw": reply.text, ...}`. Milestones 5 and 6 add the rest.

Write `test_runner.py`:

- Three good tickets: all ok, order kept.
- Three tickets where the middle one is `SIMULATE_TIMEOUT`: the others still succeed, and the middle one has kind `timeout`.
- Three tickets that start with `SLOW`, `concurrency=3`: total time under 2 seconds.
- The same with `concurrency=1`: total time at least 2.8 seconds.
- One `SLOW` ticket with `limit=0.2`: kind `deadline`.

**Hints**

- Topic 1.4, Sample C (`safe_call`) and section 6 (semaphore). Choose between `TaskGroup` and `gather(return_exceptions=True)` and be ready to defend it. Which one gives you partial results?
- `except TimeoutError` goes outside the `async with asyncio.timeout(...)`.
- Do not call `time.sleep` in a coroutine. The mock sleeps inside a thread, which is fine.
- Tests can call `asyncio.run(...)` from an ordinary test function.
- The `httpx` timeout (milestone 3) limits one phase. The `asyncio.timeout` limits the whole ticket. You need both. Topic 1.5 section 7 says why.

**Check it works**

1. `python -m pytest` passes. The two timing tests take about 1 s and 3 s.
2. Probe: replace `to_thread` with a plain blocking call. What happens to the timing test? Put it back.

Why: three 1-second calls should take about 1 second, not 3.

---

## Milestone 5: token counts and the fit check (topic 1.8)

**Requirements**

- In `runner.py`, write `fits(model, counted, max_tokens=MAX_TOKENS)`. It returns `(needed, ok)`. `needed` is the counted input plus the margin plus `max_tokens`. `ok` compares it with `WINDOW[model]`.
- In `run_one`, count first. If the prompt does not fit, return a record with kind `too_big` and do not send.
- If the reply's `stop_reason` is not `end_turn`, return kind `stopped_early` with the stop reason in the detail. Do not try to parse it.
- Parse with `parse_reply`. Map a `ReplyError` to a record with the same kind and the problems as the detail. Keep the raw reply text in every record that has one.
- A successful record carries `label`, `priority`, `reason`, the counted tokens, the `usage` tokens, the stop reason and the elapsed time.
- Write `render(results)` (in `cli.py`) that turns records into printable lines, one per ticket plus a summary line. Each ok line shows the counted tokens and the `usage` tokens. Each failed line shows the kind.

Add tests:

- A ticket with 3,000 words on `mock-small`: kind `too_big`, and `send` was never called. (Use a small subclass of `MockBackend` that counts sends.)
- `SIMULATE_NOT_JSON`: kind `not_json`.
- `SIMULATE_BAD_SHAPE`: kind `bad_shape`.
- `SIMULATE_MAX_TOKENS`: kind `stopped_early`.

**Hints**

- Topic 1.8, Example 2 and section 4 (the flow diagram). Count is an estimate. That is what the margin is for.
- Topic 1.9, section 4, step 5: a cut-off reply is a failure even if its text looks valid.
- The mock counts tokens by its own made-up rule (see the starter). It is not the Claude tokenizer. Do not compare it with real counts.

**Check it works**

1. `python -m pytest` passes.
2. In a scratch script, run one good ticket and print `render(results)`. You see the counted number and the `usage` numbers side by side. On the mock they are the same rule, so they may match. On the real route (milestone 6) they will differ a little.

Why: counting is free and prevents a doomed request. Reading `stop_reason` prevents using a half answer.

---

## Milestone 6: the prompt and the real route (topics 1.9, 1.6, 1.8)

This milestone may cost money. The mock part is free.

**Requirements**

1. Replace the placeholder in `prompts.py` with a clear prompt, kept in constants, with:
   - a one-sentence role in `CLEAR_SYSTEM`;
   - a `<context>` block that says a program reads the reply and parses all of it as JSON;
   - numbered `<instructions>` that name the labels, the priority scale, the length limit for `reason` and the exact output format (one JSON object on one line, exactly three keys, nothing else);
   - three or four varied `<examples>`, including one edge case;
   - the ticket in `<ticket>` tags at the end.
2. Write `SdkBackend(api_key, model)` in `backend.py` with the same two methods as `MockBackend`. Use the Anthropic SDK.
   - Do not send `temperature`, `top_p` or `top_k`.
   - Use `max_tokens=1024`.
   - Read text from blocks of type `"text"`.
   - Tell the SDK not to retry, and set an explicit timeout. (Retries belong to topic 2.4. They also multiply your cost.)
   - Map SDK errors to `BackendError`: a status error to kind `status`, with `status_code`; a connection error to kind `network`; anything else from the SDK to kind `api`. Never put `str(exc)` into a record or a log. The lessons do not say whether SDK messages hide the key.
3. Run the mock route with your new prompt. Then run the real route.

**COST:** the real run sends 3 messages. Worst case is about $0.04 on `claude-sonnet-5-5`. See `README.md`. Counting is free. Skip the real run if you want a zero-cost lab. Do everything else on the mock.

**Hints**

- Topic 1.9, sections 3 and 5, and the "watch for" note about copied tags. Use `.replace` to insert the ticket, not `.format`. Your JSON examples contain braces, and `.format` treats braces as placeholders.
- Topic 1.7, section 5 (Sample 2): the first call you ever made. The SDK reads or takes the key; you pass it in on purpose so your check and the client use the same value.
- Topic 1.8, Example 1: `client.messages.count_tokens(model=..., system=..., messages=[...])`, then `.input_tokens`.
- Topic 1.6, sections 6 and 8: do not trust SDK debug logs until you have checked them.

**Check it works**

1. Mock route first. A scratch script that calls `run_all` with `MockBackend` and your prompt returns all-ok for the six normal starter tickets.
2. Real route, 3 tickets, with `ANTHROPIC_API_KEY` set to your real key in the terminal:
   - Expected: most replies are ok. Some may fail with `not_json` (prose around the JSON, or a code fence). That is a valid result. The lesson 1.9 says models often write working before JSON.
   - Open the raw text of any failure (milestone 7 saves it to `raw_outputs.jsonl`). Change one thing in the prompt. Run again. Write down what changed.
3. Check the Console usage page. Write down what you were billed.
4. Run `grep -r "sk-ant-" .` in the project folder (skip `.venv`). It must find only your fake key in test files. No real key anywhere.

Why: a prompt is tested like code. A format rule is a request, not a guarantee. That is why the code checks the reply.

---

## Milestone 7: the command line, exit codes and the leak proof (topics 1.1, 1.6)

**Requirements**

Write `cli.py` with `main(argv)` that returns an exit code. A bottom block calls `sys.exit(main(sys.argv[1:]))`.

Usage:

```text
python cli.py --mock "I was charged twice."
python cli.py --mock --file tickets.txt
python cli.py "I was charged twice."          (real route)
```

Behaviour, in this order:

1. Send logs to `myapp.log` (INFO level, `force=True`).
2. No tickets: print a usage line to stderr. Exit code 2.
3. More tickets than `MAX_CALLS`: refuse. Exit code 2. No call is made.
4. Load the key with `load_api_key`. If it fails: print the error to stderr, log that the key is missing (name only), exit code 2.
5. Choose `MockBackend` or `SdkBackend`. If the model is not in `WINDOW`, print a clear message and exit 2.
6. Run `run_all`. Log one line per ticket: index, ok or kind, elapsed. Log counts and kinds only. No prompts, no raw text, no headers, no key.
7. Append each raw reply to `raw_outputs.jsonl` (index and raw text).
8. Print `render(results)`.
9. Exit code 0 if every ticket is ok. Exit code 1 if any failed.

Write `test_cli.py`:

- Empty key: exit code 2.
- Good ticket on the mock: exit code 0.
- `SIMULATE_500`: exit code 1.
- `MAX_CALLS + 1` tickets: exit code 2.
- The leak proof from topic 1.6: set the fake key, run three tickets (one failing), then check that the fake key is not in `myapp.log`, not in the rendered lines, and not in the `str` of the result records. Also check that the log is not empty, so an empty log cannot pass.

Put the synthetic `tickets.txt` and `tickets_faults.txt` from `starter.md` in the project.

**Hints**

- Topic 1.6, Part 2. A test that proves "never in logs" must also prove something is in the logs.
- A test that changes `os.environ` changes it for the whole run. Each test should set what it needs.
- Topic 1.1, section 3.7: exit codes are how scripts and pipelines read your result.

**Check it works**

1. `python -m pytest` passes. All test files run together.
2. In a terminal with the fake key set:
   - `python cli.py --mock --file tickets.txt` prints one line per ticket and a summary. Then `echo $?` prints `0` (all six are ok).
   - `python cli.py --mock --file tickets_faults.txt` prints one line per ticket. Expect the kinds listed in `starter.md` (A2). `echo $?` prints `1`.
   - `python cli.py --mock "SIMULATE_500"` then `echo $?` prints `1`.
3. In a terminal where the variable is not set: `python cli.py --mock "hello"` stops with a message that names `ANTHROPIC_API_KEY`. `echo $?` prints `2`.
4. `grep -r "sk-ant-FAKE" .` (skip `.venv`) finds the fake key only where you planted it on purpose: your tests.

Why: a program that others run needs a clear result, a clear failure and proof that it keeps the key out.

---

## Milestone 8: measure repeated runs (stretch, topic 1.9)

**Requirements**

Write `measure.py`. It runs a fixed set of 4 tickets, 3 times each, through the same backend. It reports, for the valid-reply rate and for label agreement:

- the valid-reply rate (replies that pass `parse_reply`) as `n/total`;
- agreement: for each ticket, how many of its runs gave the most common label. Sum them and report `n/total`.
- a hard cap of 12 calls, checked before the first call.
- raw outputs saved to disk with the model ID.

Run it on the route you chose.

- Real route: **COST** about 12 messages, worst case about $0.14 on `claude-sonnet-5-5`. See `README.md`.
- Local route: use the `WobblyBackend` stub from `starter.md`. It returns varied canned strings. Its numbers are not a model result. Say so in your notes.

**Hints**

- Topic 1.9, section 3.8 and Part 3. Compare rates, never single outputs. Valid and consistent is not the same as correct. Add the expected label per ticket from `starter.md` and report how many labels were right.
- Reuse `run_all`. Do not rewrite the pipeline.

**Check it works**

1. The script refuses to start if the planned calls are over the cap.
2. It prints three numbers: valid-reply rate, agreement and correct labels.
3. The raw outputs file exists and has the model ID in it.
4. Write two sentences: did the rates support "the prompt is consistent"? What would you change first, and why only one thing?

Why: one run proves little. This is the evidence habit that topic 9.1 builds on.

---

## Finish

1. Run the whole suite: `python -m pytest`. Then `echo $?`.
2. Check `requirements.txt` is up to date: `python3 -m pip freeze` and compare.
3. Grade yourself with `rubric.md`.
4. Read `solution.md` and compare designs. Write down two decisions you made differently and say which is better.
