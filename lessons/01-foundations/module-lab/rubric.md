# Lab 1 rubric: grade your own work

Grade after you finish all milestones you chose to do. Be strict. Mark an item as met only if you ran the check and saw the result. If you used a starter for a milestone, say so in your notes. A starter you copied unchanged does not count as your own work for that item.

How to score:

- Must-have: every item must be met. One miss means the lab is not done. Fix it first.
- Quality: score each item 0 (missing), 1 (partly) or 2 (met). The total is out of 24.
- Gaps: read each list and check your own code against it. Write down every gap you find, even if you leave it.

Milestones 6 and 8 have a real route. If you took the local route, mark the real-route items "local route used" and grade the rest as usual.

## Must-have

| # | Item | How to check |
|---|---|---|
| M1 | The project has a virtual environment, a `.gitignore` that lists `.venv/`, `.env`, `myapp.log` and `raw_outputs.jsonl`, and a current `requirements.txt`. | `which python`; open the files |
| M2 | `python -m pytest` passes with exit code 0 and collects tests from at least five test files. | run it; `echo $?` |
| M3 | The key is read from `ANTHROPIC_API_KEY`. A missing, empty or blank key stops the program before any call, with an error that names the variable and exit code 2. | unset the variable and run |
| M4 | The model call is made through async code with an overall timeout and a limit on how many calls run at once. | read `runner.py`; run the timing tests |
| M5 | Three calls of one second each take about one second in total, not three. A test shows it. | the concurrency test |
| M6 | One failing ticket does not stop the others. The failed ticket has a record with a kind. | the partial-failure test |
| M7 | The reply is checked in this order: valid JSON, then your hand-written JSON schema, then the typed model. Each failure has its own kind. | the contract table |
| M8 | The schema is a hand-written draft 2020-12 schema with `$schema`, `required` and `additionalProperties` set, and it is checked once at start-up. | read `schema.py` |
| M9 | The model rejects extra keys and bad values, with `ValueError` in its validator. | read `models.py` |
| M10 | The program counts input tokens before it sends, refuses a prompt that does not fit, and prints the counted tokens and the `usage` tokens. | the too-big test; run it |
| M11 | A reply whose `stop_reason` is not `end_turn` is treated as a failure and is not parsed. | the `SIMULATE_MAX_TOKENS` test |
| M12 | Text is read from blocks of type `"text"`, not `content[0].text`. No `temperature`, `top_p` or `top_k` is sent. | read `backend.py` |
| M13 | A test using a fake key proves the key is not in the log, not in the printed lines and not in the result records. The same test proves the log is not empty. | read and run it |
| M14 | The tests never call the real API. | run the tests with no real key set; they still pass |
| M15 | A hard cap on the number of calls exists in code and is checked before the first call. | read `cli.py`; run with 11 tickets |
| M16 | The exit codes are 0 (all ok), 1 (some failed) and 2 (refused before any call), and tests prove each one. | the CLI tests |
| M17 | No real secret appears in any file. | `grep -r "sk-ant-" .` skipping `.venv`; only the fake key shows |
| M18 | The prompt is kept in constants, uses a role, context, numbered instructions, an exact output format and varied examples. | read `prompts.py` |

## Quality

Score each 0, 1 or 2.

| # | Item | What a 2 looks like |
|---|---|---|
| Q1 | Separation | Parsing and checking contain no network code. The runner does not know which backend it has. |
| Q2 | Error records | Every expected failure becomes a record with a `kind` and a short `detail`. Nothing expected is a bare exception. |
| Q3 | Test table | The contract test is a table with a case for each rule: missing, wrong type, wrong value, extra key, out of range, blank, cut-off text, not JSON. |
| Q4 | Probes written down | You ran the probes (`true`, `1.0`, `r.json()` on bad JSON) and wrote what you saw. You labelled it "observed in lab, not from docs". |
| Q5 | Honest tests | Timing tests have loose limits. The no-leak test also proves the log is not empty. |
| Q6 | Reasoning | You wrote down why you chose `gather` or `TaskGroup`, and why one client or a client per call. |
| Q7 | Clear messages | Every refusal and failure says what happened and what to do next, without any secret. |
| Q8 | Names and size | Functions are short, with one job each. Names say what they do. |
| Q9 | Evidence on the prompt | You changed one thing at a time in the prompt, ran again and wrote down the effect. |
| Q10 | Measured, not felt | Milestone 8 reports valid rate, agreement and correct labels, and you explain why the three differ. |
| Q11 | Marked as a prototype | The notes say what is a learning prototype and what a production version would add. |
| Q12 | Cost awareness | You wrote down the worst-case cost of your real run, ran it, then checked the Console usage page (or said you took the local route). |

## Gaps to look for

Read each list against your own code. A gap is not always a fault. Decide for each one and write down the decision.

### Architecture

- The runner calls `httpx` or the SDK directly, so it cannot be tested without a network.
- Validation rules exist in two places (schema and model) with no test that proves they agree.
- The backend decides what to do about a failure (retry, stop) instead of reporting it. Here you only classify (1.5). Retries are topic 2.4.
- Expected failures are exceptions that travel up to `main`, so one bad ticket ends the run.
- `TaskGroup` is used where partial results are wanted, so one failure cancels the rest.
- No upper bound on tickets or on concurrency.
- The mock is trusted as proof. A green run on the mock says nothing about the real model's replies, tokens or speed.
- Config (model, window, caps) is scattered across files, not in one place.

### Code

- `except TimeoutError` is inside the `async with asyncio.timeout(...)` block, so it never runs.
- A blocking call (`time.sleep`, a plain HTTP call) sits directly in a coroutine, so nothing runs at the same time.
- `except httpx.RequestError` comes before `except httpx.TimeoutException`, so timeouts are reported as network errors.
- `raise_for_status()` is never called, so a 500 is treated as data.
- `.format` is used on a prompt that contains JSON braces.
- `content[0].text` is read.
- The reply is parsed even though `stop_reason` is `max_tokens`.
- `assert` is used inside a validator instead of raising `ValueError`.
- `pattern` is used without thinking about anchors, or not used, so a blank reason passes.
- `json.loads` errors and schema errors are caught together, so you cannot tell "not JSON" from "wrong shape".
- A `gather` result is assumed to be a dict, but it can be an exception object (the net in `run_all`).
- Tests depend on each other or on the order they run in, through `os.environ` or the log file.
- Timing tests have tight limits and fail on a slow machine.
- The same 3,000-word filler is built with a count guess and no measurement.

### Security

- The key is in a file, a test (other than the fake key), a log line, an error message, a printed line, an f-string or a `repr`.
- `str(exc)` from the SDK is put into a record or a log. The lessons do not say whether it hides the key.
- Full request headers or bodies are logged. The `x-api-key` header holds the key.
- `os.environ` is printed to debug.
- `.env` is not in `.gitignore`, or `.env.example` holds a real value.
- `raw_outputs.jsonl` is committed. It holds model text.
- The fake key is not used in tests, so the no-leak test proves nothing.
- A real key is exported in a shell while you run tests or share your screen.
- The key is passed around as a plain string through many functions and objects. Fewer places means fewer chances to leak it.
- Anthropic's docs say to rotate a key you think has leaked. You have no plan for that, and you did not read the 1.6 steps.

### Performance

- No hard cap on calls, so a typo in a loop becomes a bill.
- SDK retries are left on, so the request count is up to three times the ticket count.
- `max_tokens` is far larger than a one-line reply needs. (Thinking tokens count toward it, so do not set it tiny either.)
- A very long prompt is sent without counting first.
- Concurrency is unlimited, so a real API may answer 429.
- One ticket after another is awaited in a loop, so the run is as slow as the sum of the calls.
- A new client for every call means no connection reuse. The cost is real. Did you write it down as a trade-off?
- The overall timeout is missing, and only the per-phase `httpx` timeout is relied on. A server that keeps trickling data can hold a call open for a long time (1.5).
- The count call doubles the number of round trips. For short fixed prompts far below the window, counting on every call may not be worth it (1.8). Did you decide on purpose?
- A repeated-run measurement is run with no cap, or with the whole set instead of a small one.

## After grading

1. Write down your score: must-haves met out of 18, quality out of 24.
2. List your three most important gaps and what you would change first.
3. Pick one gap and fix it. Run the tests again.
4. Record any weak area as a revision item (see the project's `CLAUDE.md`, section 5).
5. To count the lab as complete, you must also explain the program back in your own words. Cover: the path of one ticket from the command line to the printed line, why there are two timeouts, why the schema and the model both exist, and where the key is allowed to be.
