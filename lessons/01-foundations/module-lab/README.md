Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 1: a prompt-to-checked-answer command-line program

## Goal

You build one command-line program. It does this:

1. Takes support tickets (short texts) from the command line or a file.
2. Reads the API key from an environment variable.
3. Counts the input tokens of each prompt and refuses a prompt that does not fit.
4. Sends the prompt to a model over HTTP, using async code, with a timeout.
5. Checks the reply against a JSON schema you wrote by hand.
6. Loads the checked reply into a typed data model.
7. Prints the token counts.
8. Has automated tests that never call the real API.

The model's job is simple. It sorts a ticket into `billing`, `technical` or `other`, gives a priority from 1 to 3, and gives a short reason. The answer can be checked by code. That is why we chose it (topic 1.9, section 5).

## What it combines

| Topic | What you use in this lab |
|---|---|
| 1.1 Python environment | A virtual environment, `requirements.txt`, `.gitignore`, `python -m pytest`, exit codes |
| 1.2 Type hints and data models | A Pydantic model that rejects bad replies |
| 1.3 JSON and JSON schemas | A hand-written schema, `check_schema`, `iter_errors`, `JSONDecodeError` |
| 1.4 Async code | `asyncio.run`, `asyncio.timeout`, `gather(return_exceptions=True)`, a semaphore, `to_thread` |
| 1.5 Calling HTTP APIs | `httpx` with `MockTransport`, status codes, `Retry-After`, timeouts |
| 1.6 Environment variables and secrets | `load_api_key`, `MissingSecretError`, a fake key, a no-leak test |
| 1.7 How LLMs work | Why replies vary, and why you cannot set `temperature` on current Claude models |
| 1.8 Tokens and context windows | `count_tokens`, a "does it fit" check, `usage`, `stop_reason` |
| 1.9 Prompt basics | A clear prompt kept in a constant, raw outputs saved, repeated runs |

Sources (read these files if you need a refresher):

- `lessons/01-foundations/1.1-python-environment/lesson.md` and `resources.md`
- `lessons/01-foundations/1.2-type-hints-data-models/lesson.md` and `resources.md`
- `lessons/01-foundations/1.3-json-and-json-schemas/lesson.md` and `resources.md`
- `lessons/01-foundations/1.4-async-python/lesson.md` and `resources.md`
- `lessons/01-foundations/1.5-calling-http-apis/lesson.md` and `resources.md`
- `lessons/01-foundations/1.6-env-vars-and-secrets/lesson.md` and `resources.md`
- `lessons/01-foundations/1.7-how-llms-work/lesson.md` and `resources.md`
- `lessons/01-foundations/1.8-tokens-and-context-windows/lesson.md` and `resources.md`
- `lessons/01-foundations/1.9-prompt-basics/lesson.md` and `resources.md`

## Extension from the gap analysis

`curriculum/GAP_ANALYSIS.md`, section 8, step 6 ("Extend module labs") lists extensions for Labs 2, 4, 5, 10 and 13 only. It lists none for Lab 1. So this lab has no extra milestone from the gap analysis.

## Prerequisites

- Topics 1.1 to 1.9, or the fallback starters in `starter.md`. Every earlier piece this lab reuses has a starter there. Use a starter if your own earlier work is missing or broken.
- Python 3.11 or newer. (1.4 needs 3.11 for `asyncio.timeout`.)
- A terminal. The commands below are for macOS and Linux (zsh or bash). Windows lines are given where they differ.

## Files in this folder

| File | What it is |
|---|---|
| `README.md` | This file |
| `lab.md` | The milestones. You build each one yourself. |
| `starter.md` | Synthetic data, a mock model server, and fallback starters for earlier topics |
| `solution.md` | A reference design and key code. Read it after you try. |
| `rubric.md` | How to grade your own work |

## Setup

Make a new empty folder for your code. Do not put it inside the curriculum folder. Keep notes and code apart.

```bash
mkdir lab1-triage
cd lab1-triage
python3 -m venv .venv
source .venv/bin/activate
which python
python3 --version
python3 -m pip install anthropic httpx pydantic jsonschema pytest
python3 -m pip freeze > requirements.txt
```

- Windows: create with `py -m venv .venv`. Activate with `.venv\Scripts\activate.bat` (cmd.exe) or `.venv\Scripts\Activate.ps1` (PowerShell). Check with `where python`.
- `which python` must print a path ending in `.venv/bin/python`. If not, activate again before you install anything.
- `python3 --version` must print 3.11 or newer.

Create the file `.gitignore` in the project folder with these lines:

```text
.venv/
.env
myapp.log
raw_outputs.jsonl
__pycache__/
```

### Environment variables

| Variable | When | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | Always. The program stops if it is missing. | For mock runs and tests: a fake value such as `sk-ant-FAKE-1234`. For the real route (milestone 6 and 8 only): your real key, typed into the terminal. |
| `LAB_MODEL` | Optional. Real route only. | A model ID. Default is `claude-sonnet-5-5`. |

Set the fake key in each new terminal:

```bash
export ANTHROPIC_API_KEY="sk-ant-FAKE-1234"
```

Rules:

- Never write a real key in any file, test, note or chat message.
- Never print `os.environ`.
- The tests and the mock route never touch the network. A real key in your shell does no harm to them, but you do not need one.

## Time

About 4 hours.

| Milestone | Hours |
|---|---|
| 0. Project set-up and first test | 0.3 |
| 1. The key, loaded safely | 0.4 |
| 2. The reply contract: schema and model | 0.6 |
| 3. A model client over HTTP (mock) | 0.6 |
| 4. The async runner | 0.5 |
| 5. Token counts and the fit check | 0.4 |
| 6. The prompt and the real route (paid, optional) | 0.4 |
| 7. The command line, exit codes and the leak proof | 0.5 |
| 8. Measure repeated runs (stretch) | 0.3 |

## Cost

- Milestones 0 to 5 and 7 use a mock model that runs inside your own Python process. They cost nothing and need no account.
- Milestones 6 and 8 have a real route. It needs a Claude Console account and an API key. Every real message call is billed. Counting tokens is free but rate-limited.
- Local route: do every milestone on the mock route. Milestone 8 has a local stub in `starter.md`. You lose only the real-model evidence.

Spending limit for the real route. These are your own caps, set in code:

- `MAX_CALLS = 10` tickets per run. `max_tokens` is 1024 per reply.
- The SDK is told not to retry, so the call count equals the ticket count.
- Worst case, milestone 6 (3 tickets): 3 x 1,024 output tokens is about 3,100 tokens. At $10 per million output tokens that is about $0.03. Add under $0.01 for input.
- Worst case, milestone 8 (4 tickets x 3 runs = 12 calls): about 12,300 output tokens, about $0.12, plus about $0.02 input.
- Total for the whole lab on the real route: well under $0.25 for `claude-sonnet-5-5`. Real use is usually far less, because most replies are short.
- Prices come from `lessons/01-foundations/1.8-tokens-and-context-windows/resources.md` (fact 25) and have not been re-checked. Look up current prices before you run.
- Cheaper option: set `LAB_MODEL=claude-haiku-5-5`. Its price is "from $0.10 / $0.50 per MTok" in `lessons/01-foundations/1.7-how-llms-work/resources.md`.
- After a real run, open the Console usage page and check what you were billed.

## How to work

1. Read a milestone in `lab.md`.
2. Build it yourself. Use the hints, not the solution.
3. Run the check. Fix until it passes.
4. Move on. Keep every test. They all run at the end.
5. When you finish, grade yourself with `rubric.md`. Then read `solution.md`.

Mark the code you write as a learning prototype. It is not production-ready.
