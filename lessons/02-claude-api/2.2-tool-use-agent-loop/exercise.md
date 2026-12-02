Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_client.py`, `check_offline.py`) and the outputs stated for it.

# 2.2 Solo exercise — a flaky-test triage agent

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes for Part A (everything below up to "Then grade yourself"). Part B (added 2026-11) is about 45 more minutes. Part C (added 2026-11, deepening) is about 60 more minutes.

**Cost.** Checks 1 and 2 use a scripted fake client and cost nothing. Check 3 makes three real runs, each 1 to 4 short requests. That is a very small cost, but the content team did not check current prices, so look at the pricing page in the official docs.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `triage_agent.py` imports `anthropic` at the top, so the package must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

A team's test suite has flaky tests. A flaky test is one that sometimes passes and sometimes fails with no code change. You will write an agent that looks at recent test runs and quarantines the bad ones. To quarantine a test means to mark it so that its failures stop blocking the team.

The agent has two tools and a hand-written loop. All data is synthetic and lives in memory. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `triage_agent.py`.

```python
def _runs(results):
    """Build synthetic run records, newest first."""
    return [
        {"run_id": 500 - i, "result": r, "duration_ms": 1200 + 10 * i,
         "log": "synthetic log line " * 40}
        for i, r in enumerate(results)
    ]


TEST_RUNS = {
    "test_checkout_total": _runs(["fail", "pass", "fail", "fail", "pass", "pass", "pass", "pass"]),
    "test_login_redirect": _runs(["pass"] * 8),
    "test_search_filters": _runs(["pass", "fail", "pass", "pass", "pass", "pass", "fail", "pass"]),
}

QUARANTINED = []  # the quarantine tool appends {"test_name": ..., "reason": ...} here
```

Each test has 8 run records, newest first. Each record carries a long `log` field on purpose.

---

## Requirements

### R1. Module layout

`triage_agent.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `TEST_RUNS`, `QUARANTINED` | The starter data. Change `QUARANTINED` in place (`append`). Never reassign it. |
| `TOOLS` | The list of two tool definitions. |
| `run_tool(name, tool_input)` | The dispatcher. Returns a dictionary on success. Raises an exception on any failure. |
| `MAX_TURNS`, `MAX_TOOL_ERRORS` | Two integer limits. Use 8 and 3. |
| `run_agent(task, client)` | Runs the loop for one task and returns a string. `client` is passed in. Do not create the client inside this function. |

When the file is run as a script, it creates `anthropic.Anthropic()`, takes the task from the first command-line argument, prints the string returned by `run_agent`, then prints `QUARANTINED`.

### R2. Two tool definitions

| Tool name | Inputs | Returns on success |
|---|---|---|
| `testlab_get_recent_runs` | `test_name` (string), `limit` (integer, 1 to 8) | `{"test_name": ..., "runs_checked": ..., "failed": ..., "results": [...]}` where `results` is a list of `"pass"` / `"fail"` strings, newest first, and `failed` is how many of them are `"fail"` |
| `testlab_quarantine_test` | `test_name` (string), `reason` (string, 1 to 200 characters) | `{"test_name": ..., "status": "quarantined"}` |

- Each definition has `name`, `description` and `input_schema`.
- Write each `input_schema` by hand as a JSON Schema object, with `required` listing every input (topic 1.3).
- Each `description` has at least 3 to 4 sentences: what the tool does, when to use it and when not to, what each parameter means, and at least one caveat.

### R3. Tool functions that do not trust their input

The `input` of a `tool_use` block was written by the model. Check the values before you act on them.

- An unknown `test_name`, a `limit` that is not an integer from 1 to 8, an empty or over-long `reason`, a missing input, a test that is already quarantined, and an unknown tool name must each raise an exception.
- Each exception message says what went wrong and what to try next. "failed" or "invalid input" is not enough.
- `testlab_get_recent_runs` returns only the fields in the table. No `log`, no `duration_ms`, no `run_id`.

### R4. The loop

- Written by hand. No framework, and no SDK tool runner.
- Send `TOOLS` on every request.
- Handle every `tool_use` block in a response, not just the first.
- Send exactly one `tool_result` per `tool_use` block, all in one `user` message, straight after the assistant message. A failed tool gets a `tool_result` with `is_error` set to true and the exception message as content.
- Append the assistant message with `response.content` unchanged.
- Decide what to do from `stop_reason` and block `type` only. Never from the wording of a text block.
- Print one trace line per tool call: the turn number, the tool name and the input.

### R5. Stopping, and saying why

`run_agent` returns a string. The start of the string tells the caller how the run ended.

| How the run ended | Returned string |
|---|---|
| `end_turn` | The model's final text, nothing added |
| Reached `MAX_TURNS` requests while the model still wanted tools | Starts with `[stopped` |
| More than `MAX_TOOL_ERRORS` error results in one run | Starts with `[stopped`. Return as soon as the count passes the limit, without making another request |
| `max_tokens` | Starts with `[cut off` |
| `refusal` | Starts with `[refused` |
| Any other stop reason | Starts with `[stopped` and names the stop reason |

`MAX_TURNS` counts requests to the model. With `MAX_TURNS = 8`, one run never makes more than 8 requests.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- Use `tool_choice` at its default. Do not force a tool. (Updated 2026-11: Part B adds one exception. When `allow_parallel` is false, you send `tool_choice` as `auto` with `disable_parallel_tool_use`. You still never force a tool with `any` or `tool`.)
- No real test system, no files, no network calls other than the Claude API.
- Use the model ID from the lab.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It is a scripted stand-in for the Anthropic client. It returns the responses you give it, in order, and it copies one API rule: every `tool_use` block must be answered by a `tool_result` block in the next message. It checks less than the real API does.

```python
"""Scripted stand-in for the Anthropic client. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace


def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks))


class FakeMessages:
    def __init__(self, script, repeat_last):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.calls = 0
        self.tools_sent = []
        self.last_messages = None

    def create(self, **kwargs):
        if self.calls >= 50:
            raise RuntimeError(
                "Simulated runaway: 50 model calls in one run. "
                "With the real API this would still be spending money."
            )
        messages = kwargs["messages"]
        self._check_tool_results(messages)
        self.tools_sent.append(bool(kwargs.get("tools")))
        self.last_messages = list(messages)  # a snapshot, so later appends do not change it
        index = self.calls
        if self.repeat_last:
            index = min(index, len(self.script) - 1)
        self.calls += 1
        return self.script[index]

    def _check_tool_results(self, messages):
        for position, message in enumerate(messages):
            if message["role"] not in ("user", "assistant"):
                raise RuntimeError(f"Simulated 400: there is no role {message['role']!r}")
            if message["role"] != "assistant" or isinstance(message["content"], str):
                continue
            wanted = [b.id for b in message["content"]
                      if getattr(b, "type", None) == "tool_use"]
            if not wanted:
                continue
            answered = []
            if position + 1 < len(messages):
                following = messages[position + 1]["content"]
                if not isinstance(following, str):
                    answered = [b.get("tool_use_id") for b in following
                                if isinstance(b, dict) and b.get("type") == "tool_result"]
            missing = [i for i in wanted if i not in answered]
            if missing:
                raise RuntimeError(
                    "Simulated 400: tool_use ids were found without tool_result "
                    "blocks immediately after: " + ", ".join(missing)
                )


class FakeClient:
    def __init__(self, script, repeat_last=False):
        self.messages = FakeMessages(script, repeat_last)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for triage_agent.py. No API calls, no cost."""
import json

import triage_agent as agent
from fake_client import FakeClient, call, reply, text

GET = "testlab_get_recent_runs"
QUARANTINE = "testlab_quarantine_test"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


# --- Check 1: tool definitions and tool functions ---
check("1a two tools with the required names",
      sorted(t["name"] for t in agent.TOOLS) == [GET, QUARANTINE])
check("1b each description has several sentences (rough count of full stops)",
      all(t["description"].count(".") >= 3 for t in agent.TOOLS))
check("1c each input_schema is an object with a required list",
      all(t["input_schema"]["type"] == "object" and t["input_schema"].get("required")
          for t in agent.TOOLS))

out = agent.run_tool(GET, {"test_name": "test_checkout_total", "limit": 5})
check("1d counts 3 failures in the last 5 runs", out.get("failed") == 3)
check("1e result is small: no logs", len(json.dumps(out)) < 300)

bad_inputs = [
    (GET, {"test_name": "nope", "limit": 5}),
    (GET, {"test_name": "test_checkout_total", "limit": 0}),
    (GET, {"test_name": "test_checkout_total", "limit": "5"}),
    (GET, {"limit": 5}),
    (QUARANTINE, {"test_name": "test_checkout_total", "reason": ""}),
    ("testlab_delete_test", {"test_name": "test_checkout_total"}),
]
for name, bad in bad_inputs:
    try:
        agent.run_tool(name, bad)
        check(f"1f rejects {name} {bad}", False)
    except Exception as exc:
        check(f"1f rejects {name} {bad} with a useful message", len(str(exc)) > 20)
check("1g bad input changed nothing", agent.QUARANTINED == [])

# --- Check 2: the loop, against scripted responses ---
# 2a: two calls in one turn, then a quarantine, then the answer
agent.QUARANTINED.clear()
fake = FakeClient([
    reply("tool_use", text("Checking both."),
          call("toolu_1", GET, test_name="test_checkout_total", limit=5),
          call("toolu_2", GET, test_name="test_login_redirect", limit=5)),
    reply("tool_use",
          call("toolu_3", QUARANTINE, test_name="test_checkout_total",
               reason="3 of the last 5 runs failed")),
    reply("end_turn", text("Quarantined test_checkout_total.")),
])
answer = agent.run_agent("scripted task", fake)
check("2a returns the final text", "Quarantined test_checkout_total." in answer)
check("2a made exactly 3 requests", fake.messages.calls == 3)
check("2a sent tools on every request", fake.messages.tools_sent == [True, True, True])
check("2a two tool_use blocks got two tool_results in one message",
      len(fake.messages.last_messages) == 5
      and len(fake.messages.last_messages[2]["content"]) == 2)
check("2a quarantined exactly one test",
      [q["test_name"] for q in agent.QUARANTINED] == ["test_checkout_total"])

# 2b: a tool call that fails
agent.QUARANTINED.clear()
fake = FakeClient([
    reply("tool_use", call("toolu_1", GET, test_name="test_does_not_exist", limit=5)),
    reply("end_turn", text("There is no test with that name.")),
])
answer = agent.run_agent("scripted task", fake)
result_block = fake.messages.last_messages[2]["content"][0]
check("2b the loop survived and returned the final text",
      "There is no test with that name." in answer)
check("2b the failure went back as is_error with the right id",
      result_block.get("is_error") is True and result_block.get("tool_use_id") == "toolu_1")

# 2c: a model that never stops asking for tools
fake = FakeClient([
    reply("tool_use", call("toolu_1", GET, test_name="test_login_redirect", limit=5)),
], repeat_last=True)
answer = agent.run_agent("scripted task", fake)
check("2c stopped at MAX_TURNS requests", fake.messages.calls == agent.MAX_TURNS)
check("2c says it stopped", answer.startswith("[stopped"))

# 2d: a tool that fails every time
fake = FakeClient([
    reply("tool_use", call("toolu_1", GET, test_name="test_does_not_exist", limit=5)),
], repeat_last=True)
answer = agent.run_agent("scripted task", fake)
check("2d stopped after MAX_TOOL_ERRORS + 1 requests",
      fake.messages.calls == agent.MAX_TOOL_ERRORS + 1)
check("2d says it stopped", answer.startswith("[stopped"))

# 2e and 2f: stop reasons that are not a finished answer
answer = agent.run_agent("scripted task", FakeClient([reply("max_tokens", text("The test is"))]))
check("2e max_tokens is reported as cut off", answer.startswith("[cut off"))
answer = agent.run_agent("scripted task", FakeClient([reply("refusal")]))
check("2f refusal is reported", answer.startswith("[refused"))
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the error:

- `Simulated 400: tool_use ids were found without tool_result blocks ...` means a `tool_use` block did not get its `tool_result`.
- `Simulated runaway: 50 model calls ...` means nothing stopped your loop.
- A traceback from inside `run_tool` means an exception escaped your loop.

### Check 3 — three real runs (small cost)

Run each command and compare with the expected result. The model's wording will differ from run to run. The facts should not.

```bash
python triage_agent.py "Check test_checkout_total and test_login_redirect. Quarantine any test that failed 2 or more of its last 5 runs. Then tell me what you did."
```

Expected: trace lines for two `testlab_get_recent_runs` calls and one `testlab_quarantine_test` call. The answer says `test_checkout_total` was quarantined (3 of 5 failed) and `test_login_redirect` was not. The last line shows exactly one entry in `QUARANTINED`, for `test_checkout_total`.

```bash
python triage_agent.py "How flaky is test_payment_retry over its last 5 runs?"
```

Expected: one or two trace lines. No crash. The answer says the test does not exist, and may list the known tests. `QUARANTINED` is `[]`.

```bash
python triage_agent.py "In one sentence, what does it mean to quarantine a flaky test?"
```

Expected: no trace lines, a one-sentence answer, and `QUARANTINED` is `[]`.

If run 1 quarantines the wrong tests or none, look at your tool descriptions before you look at your loop.

---

## Part B (added 2026-11) — strict schemas, parallel batches and skipped calls

Do this only after Part A passes all its checks. You change your own `triage_agent.py`. Keep a copy of the Part A version first. Every Part A check must still pass at the end.

**Cost.** Checks B1 to B5 use the scripted fake client and cost nothing. The optional real run is one short run, a very small cost.

### Requirements

**B-R1. Strict schemas.** Both tool definitions get `"strict": True` at the top level, and `"additionalProperties": False` inside `input_schema`. Keep every value check from R3 in `run_tool`. Do not rely on range keywords in the schema. The strict page points to a JSON Schema subset, and this exercise does not ask you to check which keywords it allows.

**B-R2. A batch runner.** Add a function `run_batch(blocks)` to the file. `blocks` is the list of `tool_use` blocks of one response. It returns a tuple `(tool_results, error_count)`.

- `tool_results` holds exactly one `tool_result` dictionary per block, in the same order as `blocks`, each with the matching `tool_use_id`.
- Read-only calls run at the same time as each other. Add a module-level set `READ_ONLY_TOOLS` that contains `testlab_get_recent_runs`. Use any standard-library way to overlap them (`asyncio`, or `concurrent.futures`).
- Every other call, including an unknown tool name, runs afterwards, one at a time, in the order the model gave them.
- If a call in that second group fails, each later call in the group is not run. Each still gets a `tool_result` with `is_error` true and a content string that starts with `Not executed`.
- `error_count` counts real failures only. A `Not executed` result is not counted.
- Tool calls must go through the module-level function `run_tool`, because the check script replaces it.

**B-R3. Use it in the loop.** `run_agent` gets a third parameter, `allow_parallel=True`. It calls `run_batch` for each response, and adds the returned error count to its running count. The `MAX_TURNS` and `MAX_TOOL_ERRORS` rules from R5 do not change. Keep the trace line per tool call.

**B-R4. Parallel switch.** When `allow_parallel` is true, the request has no `tool_choice` argument. When it is false, the request carries `tool_choice` as `auto` with `disable_parallel_tool_use` set to true, inside the `tool_choice` object and nowhere else.

### Constraints

Same as Part A. Do not force a tool. Do not use the SDK tool runner for Part B either, because the point is to control batching, ordering and errors yourself.

### How to check it works

Copy this into `check_offline_b.py`, in the same folder as `fake_client.py` and your file. It reuses `fake_client.py` from Part A.

```python
"""Offline checks for Part B. No API calls, no cost."""
import time

import triage_agent as agent
from fake_client import FakeClient, FakeMessages, call, reply, text

GET = "testlab_get_recent_runs"
QUARANTINE = "testlab_quarantine_test"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


class RecordingMessages(FakeMessages):
    def __init__(self, script, repeat_last):
        super().__init__(script, repeat_last)
        self.kwargs_seen = []

    def create(self, **kwargs):
        self.kwargs_seen.append(kwargs)
        return super().create(**kwargs)


def recording_client(script):
    client = FakeClient(script)
    client.messages = RecordingMessages(script, False)
    return client


# --- B1: strict ---
check("B1a strict is true on both tools", all(t.get("strict") is True for t in agent.TOOLS))
check("B1b additionalProperties is false on both schemas",
      all(t["input_schema"].get("additionalProperties") is False for t in agent.TOOLS))
try:
    agent.run_tool(GET, {"test_name": "test_checkout_total", "limit": 99})
    check("B1c strict did not replace the value checks", False)
except Exception:
    check("B1c strict did not replace the value checks", True)

# --- B2: read-only calls overlap, results keep their order ---
original = agent.run_tool


def slow(name, tool_input):
    if name == GET:
        time.sleep(0.3)
    return original(name, tool_input)


agent.run_tool = slow
fake = FakeClient([
    reply("tool_use",
          call("toolu_1", GET, test_name="test_checkout_total", limit=5),
          call("toolu_2", GET, test_name="test_login_redirect", limit=5),
          call("toolu_3", GET, test_name="test_search_filters", limit=5)),
    reply("end_turn", text("done")),
])
started = time.time()
agent.run_agent("scripted task", fake)
elapsed = time.time() - started
agent.run_tool = original
check("B2a three 0.3 s read-only calls overlapped (under 0.7 s in total)", elapsed < 0.7)
results = fake.messages.last_messages[2]["content"]
check("B2b one result per call, in the original order",
      [r["tool_use_id"] for r in results] == ["toolu_1", "toolu_2", "toolu_3"])

# --- B3: writes run in order; a failure skips the rest but answers every id ---
agent.QUARANTINED.clear()
fake = FakeClient([
    reply("tool_use",
          call("toolu_1", QUARANTINE, test_name="test_checkout_total", reason=""),
          call("toolu_2", QUARANTINE, test_name="test_search_filters", reason="2 of the last 8 runs failed")),
    reply("end_turn", text("done")),
])
agent.run_agent("scripted task", fake)
results = fake.messages.last_messages[2]["content"]
check("B3a the failing write is an is_error result", results[0].get("is_error") is True)
check("B3b the later write is answered with is_error and 'Not executed'",
      results[1].get("is_error") is True and str(results[1].get("content", "")).startswith("Not executed"))
check("B3c the skipped write changed nothing", agent.QUARANTINED == [])

agent.QUARANTINED.clear()
fake = FakeClient([
    reply("tool_use",
          call("toolu_1", QUARANTINE, test_name="test_checkout_total", reason="3 of the last 5 runs failed"),
          call("toolu_2", QUARANTINE, test_name="test_search_filters", reason="2 of the last 8 runs failed")),
    reply("end_turn", text("done")),
])
agent.run_agent("scripted task", fake)
check("B3d two good writes ran in the order given",
      [q["test_name"] for q in agent.QUARANTINED] == ["test_checkout_total", "test_search_filters"])
agent.QUARANTINED.clear()

# 'Not executed' results must not count as errors: one real failure per turn
fake = FakeClient([
    reply("tool_use",
          call("toolu_1", QUARANTINE, test_name="test_checkout_total", reason=""),
          call("toolu_2", QUARANTINE, test_name="test_search_filters", reason="2 of the last 8 runs failed")),
], repeat_last=True)
answer = agent.run_agent("scripted task", fake)
check("B3e skipped calls are not counted as errors",
      fake.messages.calls == agent.MAX_TOOL_ERRORS + 1 and answer.startswith("[stopped"))

# --- B4: the parallel switch ---
fake = recording_client([reply("end_turn", text("ok"))])
agent.run_agent("scripted task", fake)
sent = fake.messages.kwargs_seen[0]
check("B4a default request carries no disable flag",
      sent.get("tool_choice") in (None, {"type": "auto"}) and "disable_parallel_tool_use" not in sent)
fake = recording_client([reply("end_turn", text("ok"))])
agent.run_agent("scripted task", fake, allow_parallel=False)
sent = fake.messages.kwargs_seen[0]
check("B4b allow_parallel=False puts the flag inside tool_choice",
      sent.get("tool_choice") == {"type": "auto", "disable_parallel_tool_use": True})
check("B4c the flag is not a top-level argument", "disable_parallel_tool_use" not in sent)
```

Run `python check_offline_b.py`, then `python check_offline.py` again.

**Pass mark:** every line starts with `PASS` in both scripts. There are 13 lines in `check_offline_b.py`.

**Optional real run (very small cost):** repeat the first real command from check 3. The facts must be the same as in Part A: only `test_checkout_total` is quarantined.

## Part C (added 2026-11, deepening) — truncated calls, a schema guard, a turn log and a selection scorer

Do this only after Part B passes all its checks. It is about 60 minutes. You change your own `triage_agent.py` again. Keep a copy of the Part B version first. Every Part A and Part B check must still pass at the end.

**Cost.** Nothing. Every check in Part C uses the scripted fake client. There is no real run in Part C.

### Requirements

**C-R1. Recover from a truncated tool call.** Add module-level constants `START_MAX_TOKENS = 1024`, `MAX_TOKEN_CEILING = 8192` and `MAX_TRUNCATION_RETRIES = 2`, and use them in `run_agent`.

- Each request starts with `max_tokens=START_MAX_TOKENS`.
- If a response has `stop_reason` of `max_tokens` and its last block is a `tool_use`, the call may be incomplete. Do not run it. Do not append that response to `messages`. Send the same `messages` again with `max_tokens` doubled, never above `MAX_TOKEN_CEILING`.
- Retry at most `MAX_TRUNCATION_RETRIES` times for one turn. If the last block is still a truncated `tool_use` after that, return a string that starts with `[cut off`.
- Every request counts toward `MAX_TURNS`. If the requests run out in the middle of a retry, return a string that starts with `[cut off`.
- The doubled value applies only to the retry. The next turn starts again at `START_MAX_TOKENS`.
- A `max_tokens` response whose last block is not a `tool_use` is not retried. It returns the Part A string that starts with `[cut off`.

**C-R2. A schema guard.** Add `schema_check(tool_input, schema)`. It returns a list of problem strings. An empty list means the input fits.

- It reads `required`, `properties` (only the `type` of each property) and `additionalProperties` from the schema you wrote for the tool.
- Missing required keys: one problem per key, and the text names the key.
- If `additionalProperties` is `False`, every key that is not in `properties` is a problem, and the text names the key.
- Types: support `string`, `integer`, `number` and `boolean`. `True` and `False` are not integers or numbers. `5.0` is not an integer. A type you do not support is skipped.
- It never raises. If `tool_input` is not a dictionary, return one problem.
- Use no package other than the standard library. Do not import `jsonschema`.

Then change `run_tool` so that, before any value check:

- an unknown tool name raises an exception whose text names every valid tool, built from `TOOLS` and not typed by hand;
- a known tool whose input has any problem raises an exception that joins the problems and tells the model what to do next.

All the value checks from Part A stay.

**C-R3. A turn log.** Add a module-level list `TURN_LOG`. `run_agent` clears it in place at the start of each run (call `clear()`, never reassign it) and adds one dictionary per request to the model, in this exact shape:

```python
{"turn": 1, "stop_reason": "tool_use", "tools": ["testlab_get_recent_runs"], "errors": 0, "thinking_blocks": 1}
```

- `turn` counts requests, starting at 1. A retried request is its own entry.
- `tools` holds the names of the `tool_use` blocks in the response, in order, whether or not they were run.
- `errors` is the number of real tool failures that turn (not `Not executed` results). It is 0 for a response that ran no tools.
- `thinking_blocks` counts blocks of type `thinking` or `redacted_thinking` in the response.
- The assistant message you append must still be `response.content`, unchanged. The check script uses a fake that raises a simulated 400 if a thinking block is changed or dropped.

**C-R4. A selection scorer.** Add two plain functions. They call no model.

- `score_selection(cases, first_tool, repeats=3, min_rate=1.0)`. `cases` is a list of `(prompt, acceptable)` pairs, where `acceptable` is a set of tool names that may include `None` (no tool). For each case, call `first_tool(prompt)` exactly `repeats` times, one case after the other. Return a dictionary with these keys:
  - `"hits"` (int) and `"total"` (int).
  - `"wrong"`: `[(prompt, run_number, got), ...]`, with `run_number` starting at 1, in the order the wrong answers happened.
  - `"rates"`: `{prompt: hits_for_that_prompt / repeats}`, one float per case.
  - `"confusion"`: `{(expected, got): n}`, counting wrong answers only. `expected` is the case's `acceptable` set as a tuple sorted with `key=str`, for example `("testlab_get_recent_runs",)` or `(None,)`.
  - `"below"`: the prompts whose rate is lower than `min_rate`, in case order.

  The lab gives a simpler scorer. This one needs the three extra views, so write it yourself and do not copy the lab version.
- `avg_tools_per_message(responses)`. `responses` is a list of response objects. Count the `tool_use` blocks in each, ignore responses that have none, and return the average of the rest. Return `0.0` if no response has a tool call.

### Constraints

Same as Parts A and B. Standard library and `anthropic` only. Do not force a tool. Do not use the SDK tool runner. Do not validate input with a package.

### How to check it works

Copy this into `check_offline_c.py`, in the same folder as `fake_client.py` (from Part A) and your file.

```python
"""Offline checks for Part C. No API calls, no cost."""
from types import SimpleNamespace

import triage_agent as agent
from fake_client import FakeClient, FakeMessages, call, reply, text

GET = "testlab_get_recent_runs"
QUARANTINE = "testlab_quarantine_test"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def thinking(signature):
    return SimpleNamespace(type="thinking", thinking="", signature=signature)


class Smart(FakeMessages):
    """Records max_tokens and message counts, and rejects altered thinking blocks."""

    def __init__(self, script, repeat_last):
        super().__init__(script, repeat_last)
        self.seen = []       # (max_tokens, number of messages) per request
        self.previous = None

    def create(self, **kwargs):
        self.seen.append((kwargs["max_tokens"], len(kwargs["messages"])))
        self._check_thinking(kwargs["messages"])
        result = super().create(**kwargs)
        self.previous = result
        return result

    def _check_thinking(self, messages):
        if self.previous is None or self.previous.stop_reason != "tool_use":
            return
        assistant = [m for m in messages if m["role"] == "assistant"]
        latest = assistant[-1]["content"] if assistant else []
        if isinstance(latest, str):
            latest = []

        def signatures(blocks):
            out = []
            for b in blocks:
                kind = b["type"] if isinstance(b, dict) else b.type
                if kind in ("thinking", "redacted_thinking"):
                    out.append((kind, b.get("signature") if isinstance(b, dict) else b.signature))
            return out

        if signatures(latest) != signatures(self.previous.content):
            raise RuntimeError(
                "Simulated 400 invalid_request_error: `thinking` or `redacted_thinking` "
                "blocks in the latest assistant message cannot be modified"
            )


def smart_client(script, repeat_last=False):
    client = FakeClient(script, repeat_last)
    client.messages = Smart(script, repeat_last)
    return client


# --- C1: truncated tool calls ---
truncated = reply("max_tokens", text("Let me"), call("toolu_x", GET, test_name="test_checkout_total"))
fake = smart_client([
    truncated,
    reply("tool_use", call("toolu_1", GET, test_name="test_checkout_total", limit=5)),
    reply("end_turn", text("done")),
])
answer = agent.run_agent("scripted task", fake)
check("C1a max_tokens sent: 1024, then 2048 for the retry, then 1024 again",
      [m for m, _ in fake.messages.seen] == [1024, 2048, 1024])
check("C1a returns the final text", answer == "done")
check("C1a the truncated reply was never appended",
      len(fake.messages.last_messages) == 3
      and fake.messages.last_messages[1]["content"][0].id == "toolu_1")

fake = smart_client([truncated], repeat_last=True)
answer = agent.run_agent("scripted task", fake)
check("C1b stops after 1 + MAX_TRUNCATION_RETRIES requests, doubling each time",
      [m for m, _ in fake.messages.seen] == [1024, 2048, 4096]
      and fake.messages.calls == 1 + agent.MAX_TRUNCATION_RETRIES)
check("C1b says it was cut off, and nothing was appended",
      answer.startswith("[cut off") and all(n == 1 for _, n in fake.messages.seen))

fake = smart_client([reply("max_tokens", text("The test is"))])
answer = agent.run_agent("scripted task", fake)
check("C1c a truncated text answer is not retried",
      fake.messages.calls == 1 and answer.startswith("[cut off"))
check("C1d the constants exist",
      agent.MAX_TOKEN_CEILING == 8192 and agent.MAX_TRUNCATION_RETRIES == 2
      and agent.START_MAX_TOKENS == 1024)

# --- C2: the schema guard ---
get_schema = next(t for t in agent.TOOLS if t["name"] == GET)["input_schema"]
good = {"test_name": "test_checkout_total", "limit": 5}
check("C2a a valid input gives no problems", agent.schema_check(good, get_schema) == [])
problems = agent.schema_check({"test_name": "test_checkout_total"}, get_schema)
check("C2b a missing key is named", len(problems) == 1 and "limit" in problems[0])
problems = agent.schema_check({**good, "verbose": True}, get_schema)
check("C2c an extra key is named", len(problems) == 1 and "verbose" in problems[0])
check("C2d wrong types are problems: '5', True and 5.0 for an integer",
      all(len(agent.schema_check({**good, "limit": bad}, get_schema)) >= 1
          for bad in ("5", True, 5.0)))
try:
    agent.run_tool(GET, {**good, "verbose": True})
    check("C2e run_tool rejects an extra key", False)
except Exception:
    check("C2e run_tool rejects an extra key", True)
try:
    agent.run_tool("testlab_delete_test", {"test_name": "test_checkout_total"})
    check("C2f an unknown tool message names every valid tool", False)
except Exception as exc:
    check("C2f an unknown tool message names every valid tool",
          all(t["name"] in str(exc) for t in agent.TOOLS))

# --- C3: the turn log, and thinking blocks kept intact ---
script = [
    reply("tool_use", thinking("sig_1"), call("toolu_1", GET, test_name="test_checkout_total", limit=5)),
    reply("end_turn", text("done")),
]
fake = smart_client(script)
answer = agent.run_agent("scripted task", fake)
check("C3a the log has the exact entries",
      agent.TURN_LOG == [
          {"turn": 1, "stop_reason": "tool_use", "tools": [GET], "errors": 0, "thinking_blocks": 1},
          {"turn": 2, "stop_reason": "end_turn", "tools": [], "errors": 0, "thinking_blocks": 0},
      ])
check("C3b the thinking block went back unchanged (no simulated 400)", answer == "done")
agent.run_agent("scripted task", smart_client(script))
check("C3c the log is cleared at the start of each run", len(agent.TURN_LOG) == 2)
fake = smart_client([
    truncated,
    reply("tool_use", call("toolu_1", GET, test_name="test_checkout_total", limit=5)),
    reply("end_turn", text("done")),
])
agent.run_agent("scripted task", fake)
check("C3d a retried request is its own log entry",
      [e["stop_reason"] for e in agent.TURN_LOG] == ["max_tokens", "tool_use", "end_turn"]
      and [e["turn"] for e in agent.TURN_LOG] == [1, 2, 3])

# --- C4: the selection scorer ---
answers = iter([GET, GET, QUARANTINE, None, GET, None])
score = agent.score_selection([("p1", {GET}), ("p2", {None})], lambda prompt: next(answers), repeats=3)
check("C4a hits, total and the wrong cases in order",
      score["hits"] == 4 and score["total"] == 6
      and score["wrong"] == [("p1", 3, QUARANTINE), ("p2", 2, GET)])
check("C4a2 per-case rates and the confusion count",
      score["rates"] == {"p1": 2 / 3, "p2": 2 / 3}
      and score["confusion"] == {((GET,), QUARANTINE): 1, ((None,), GET): 1})
for min_rate, expected_below in ((0.7, ["p1", "p2"]), (0.6, []), (1.0, ["p1", "p2"])):
    answers = iter([GET, GET, QUARANTINE, None, GET, None])
    again = agent.score_selection([("p1", {GET}), ("p2", {None})], lambda prompt: next(answers),
                                  repeats=3, min_rate=min_rate)
    check(f"C4a3 below with min_rate={min_rate}", again["below"] == expected_below)
two_then_one = [
    reply("tool_use", call("a", GET, test_name="x", limit=1), call("b", GET, test_name="y", limit=1)),
    reply("tool_use", call("c", GET, test_name="z", limit=1)),
    reply("end_turn", text("x")),
]
check("C4b the average ignores messages with no tool call",
      agent.avg_tools_per_message(two_then_one) == 1.5)
check("C4c no tool calls gives 0.0", agent.avg_tools_per_message([reply("end_turn", text("x"))]) == 0.0)
```

Run `python check_offline_c.py`, then `python check_offline_b.py` and `python check_offline.py` again.

**Pass mark:** every line starts with `PASS` in all three scripts. There are 24 lines in `check_offline_c.py`. During the C3 checks you may also see `[turn N] ...` trace lines from your agent. That is expected.

### Then grade yourself

Open `rubric.md` and grade your file. Part B and Part C have their own sections in the rubric (marked added 2026-11). After that, read `solution.md` and compare.

Keep `triage_agent.py`. Later topics build on your loop.
