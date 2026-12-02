Run status — if a step fails, check the current official docs listed in resources.md. Not run: the Part A check kit code below (`fake_stream.py`, `check_offline.py`) and the outputs stated for it (`fake_stream.py` was only copied for the Part B runs). Run offline on 2026-11-27 (Python 3.12.13, anthropic 2.14.0): the Part B check kit and `check_relay.py` against the reference `relay.py` (32 PASS lines). That checks the checker, not your answer. See `code-check.md`. The `recovery_action` helper (R12) was not part of that run.

# 2.5 Solo exercise — a release-readiness assistant with streamed progress

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Checks 1 and 2 use a scripted fake client and cost nothing. Check 3 makes three real runs, each 1 to 4 short requests. That is a very small cost, but the content team did not check current prices, so look at the pricing page in the official docs.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `release_check.py` and the check kit both import `anthropic`, so the package must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

A team wants to ask one question before a release: "Can we ship these services today?" You will write an agent that looks up each service's build and its open incidents, and answers.

The person asking watches a terminal. They must see the answer being written, and they must see which lookup is running and whether it worked. A blank screen followed by a block of text is a failed exercise, even if the answer is right.

The agent has two read-only tools and a hand-written streamed loop. All data is synthetic and lives in memory. No real system is touched.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `release_check.py`.

```python
SERVICES = {  # synthetic data
    "checkout": {"build": "passed", "failed_tests": 0, "open_incidents": 0},
    "search": {"build": "failed", "failed_tests": 4, "open_incidents": 1},
    "profile": {"build": "passed", "failed_tests": 0, "open_incidents": 2},
}
```

---

## Requirements

### R1. Module layout

`release_check.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `SERVICES` | The starter data. |
| `TOOLS` | The list of two tool definitions. |
| `run_tool(name, tool_input)` | The dispatcher. Returns a dictionary on success. Raises an exception on any failure. |
| `MAX_TURNS` | An integer limit on requests per run. Use 6. |
| `run_agent(task, client, out)` | Runs the streamed loop for one task and returns a dictionary (R6). `client` is passed in. Do not create the client inside this function. |

`out` is a function that takes one string and shows it to the user. **Everything the user sees goes through `out`.** `run_agent` and the code it calls never call `print` directly. Give `out` a default that prints the string with no added newline and flushes at once.

When the file is run as a script, it creates `anthropic.Anthropic()`, takes the task from the first command-line argument, calls `run_agent`, and then prints the returned `outcome` and `requests` on a new line.

### R2. Two tools

| Tool name | Input | Returns on success |
|---|---|---|
| `relcheck_get_build` | `service` (string) | `{"service": ..., "build": "passed" or "failed", "failed_tests": ...}` |
| `relcheck_get_incidents` | `service` (string) | `{"service": ..., "open_incidents": ...}` |

- Each definition has `name`, `description` and `input_schema`, written to the 2.2 standard: a description of at least 3 to 4 sentences, and a hand-written schema with `required`.
- The tool functions do not trust their input. An unknown service, a missing or non-string `service`, and an unknown tool name each raise an exception whose message says what went wrong and what to try next.

### R3. A streamed loop

- Call the model with `client.messages.stream(...)` in a `with` statement. Do not use `client.messages.create(...)`.
- Send `TOOLS` on every request. Leave `tool_choice` at its default.
- Take the complete response from `stream.get_final_message()`. Run the tools from that message, not from anything you collected yourself.
- Append the assistant message as the final message's `content`, unchanged. Then append one `user` message with one `tool_result` per `tool_use` block. A failed tool gets a `tool_result` with `is_error` set to true. These are the 2.2 rules. Streaming does not change them.
- Ignore every event type you do not handle. The check kit sends `ping` events and an event type that does not exist yet.

### R4. Progress the user can read

| When | What goes to `out` |
|---|---|
| A piece of the model's text arrives | That piece, unchanged, at once. Each piece exactly once. |
| A `tool_use` block starts | A line containing `[calling NAME...]`, where NAME is the tool name. It must be written while the stream is still open, not after it has ended. |
| A tool has returned | A line containing `[NAME done]` |
| A tool has raised | A line containing `[NAME failed]` |

Never send a `partial_json` fragment, or any tool input, to `out`. Show the tool name only.

### R5. A stream that fails in the middle

Wrap the stream so that an error arriving after it has started is handled.

- Catch `anthropic.APIStatusError`. Decide what happened from the error's `type`, never from an HTTP status code.
- If the type is `"overloaded_error"`: write a line containing `[stream interrupted: MESSAGE]` to `out`, where MESSAGE is the error's `api_message`. Then stop the run and return (R6). Make no further request. Retrying is topic 2.4.
- The text the user has already seen stays seen. Return it too, so the caller can keep it.
- Any other error type is re-raised unchanged.

### R6. Stopping, and saying why

`run_agent` returns a dictionary with exactly these keys:

| Key | Value |
|---|---|
| `outcome` | One of the strings in the table below |
| `answer` | The model's text from the last turn of the run, joined into one string. For an interrupted run, the part that arrived before the failure. May be empty |
| `requests` | How many requests the run made |

| How the run ended | `outcome` | Also written to `out` |
|---|---|---|
| `end_turn` | `"done"` | Nothing more |
| Reached `MAX_TURNS` requests while the model still wanted tools | `"stopped"` | A line starting with `[stopped` |
| `max_tokens` | `"cut_off"` | A line starting with `[cut off` |
| `refusal` | `"refused"` | A line starting with `[refused` |
| Any other stop reason | `"stopped"` | A line starting with `[stopped` that names the stop reason |
| Mid-stream `overloaded_error` | `"interrupted"` | The line from R5 |

`MAX_TURNS` counts requests to the model. With `MAX_TURNS = 6`, one run never makes more than 6 requests.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in anything sent to `out`, or in an error message.
- Synchronous code. An async version is not asked for here.
- No real build system, no files, no network calls other than the Claude API.
- Use the model ID from the lab.
- Decide what to do from `stop_reason`, block `type` and event `type` only. Never from the wording of the model's text.

---

## How to check it works

### Check kit, part 1 — `fake_stream.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It is a scripted stand-in for `client.messages.stream(...)`. You give it a list of responses. It plays each one back as a series of events, in the order lesson section 3.2 describes, and hands back the complete message from `get_final_message()`.

What it copies from the real thing, as the lesson describes it:

- Raw events (`message_start`, `content_block_start`, `content_block_delta`, `content_block_stop`, `message_delta`, `message_stop`) and the helper's `text` and `input_json` events arrive in the same loop.
- Text and tool input are cut into 5-character pieces, so a tool-input fragment is not valid JSON on its own.
- The `tool_use` block in `content_block_start` has an empty `input`.
- The stream is closed when the `with` block exits.
- A simulated mid-stream error is a subclass of `anthropic.APIStatusError` with `type`, `api_message` and a status code of 200.
- Two history rules: every `tool_use` block must be answered by a `tool_result` in the next message, and every `tool_result` must match a `tool_use` in the message before it.

What it does not copy: it checks far less than the real API, its `message_delta` carries no `usage`, its `input_json` event has no `snapshot`, and its events are plain objects with only the fields listed above. It relies on the lesson's assumption that the error class is `anthropic.APIStatusError`. You confirmed that name in lab step 9. If your SDK uses another name, change it in this file and in your own code.

```python
"""Scripted stand-in for client.messages.stream(...). Costs nothing. Test scaffolding only."""
import json
from types import SimpleNamespace

import anthropic


class SimulatedStreamError(anthropic.APIStatusError):
    """Stands in for an error that arrives after a stream has started."""
    type = None
    api_message = None
    message = None
    status_code = 200  # the stream had already started, so the status is no help

    def __init__(self, error_type, message):
        Exception.__init__(self, message)
        self.type = error_type
        self.api_message = message
        self.message = message


def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks), error=None)


def broken_reply(*blocks, error_type="overloaded_error", message="Overloaded"):
    """A response whose stream fails in the middle of its last block."""
    return SimpleNamespace(stop_reason=None, content=list(blocks),
                           error=(error_type, message))


def _pieces(value, size=5):
    return [value[i:i + size] for i in range(0, len(value), size)]


def _event(event_type, **fields):
    return SimpleNamespace(type=event_type, **fields)


def _events(message, extra_events):
    yield _event("message_start", message=SimpleNamespace(content=[]))
    if extra_events:
        yield _event("ping")
    last = len(message.content) - 1
    for index, block in enumerate(message.content):
        if block.type == "text":
            yield _event("content_block_start", index=index,
                         content_block=SimpleNamespace(type="text", text=""))
            snapshot = ""
            for piece in _pieces(block.text):
                snapshot += piece
                yield _event("content_block_delta", index=index,
                             delta=SimpleNamespace(type="text_delta", text=piece))
                yield _event("text", text=piece, snapshot=snapshot)
        else:
            yield _event("content_block_start", index=index,
                         content_block=SimpleNamespace(type="tool_use", id=block.id,
                                                       name=block.name, input={}))
            for piece in _pieces(json.dumps(block.input)):
                yield _event("content_block_delta", index=index,
                             delta=SimpleNamespace(type="input_json_delta",
                                                   partial_json=piece))
                yield _event("input_json", partial_json=piece)
        if message.error and index == last:
            raise SimulatedStreamError(*message.error)
        yield _event("content_block_stop", index=index, content_block=block)
        if extra_events:
            yield _event("some_future_event")
    if message.error:
        raise SimulatedStreamError(*message.error)
    yield _event("message_delta", delta=SimpleNamespace(stop_reason=message.stop_reason))
    yield _event("message_stop", message=message)


class FakeStream:
    def __init__(self, message, extra_events):
        self._message = message
        self._events = _events(message, extra_events)
        self._finished = False  # True once the stream was read to the end
        self._closed = False

    def __iter__(self):
        return self

    def __next__(self):
        if self._closed:
            raise StopIteration
        try:
            return next(self._events)
        except StopIteration:
            self._finished = True
            raise
        except SimulatedStreamError:
            self._closed = True
            raise

    @property
    def text_stream(self):
        for event in self:
            if event.type == "text":
                yield event.text

    def get_final_message(self):
        if not self._finished and not self._closed:
            for _ in self:
                pass
        if not self._finished:
            raise RuntimeError(
                "Simulated: the stream was closed before it was read to the end, "
                "so there is no complete message."
            )
        return self._message

    def get_final_text(self):
        return "".join(b.text for b in self.get_final_message().content
                       if b.type == "text")

    def close(self):
        self._closed = True


class FakeStreamManager:
    def __init__(self, owner, stream):
        self._owner = owner
        self._stream = stream

    def __enter__(self):
        self._owner.stream_open = True
        return self._stream

    def __exit__(self, *exc_info):
        self._owner.stream_open = False
        self._stream.close()
        return False


def _field(block, name):
    return block.get(name) if isinstance(block, dict) else getattr(block, name, None)


def _ids(content, block_type, id_field):
    if isinstance(content, str):
        return []
    return [_field(b, id_field) for b in content if _field(b, "type") == block_type]


class FakeMessages:
    def __init__(self, script, repeat_last, extra_events):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.extra_events = extra_events
        self.calls = 0
        self.tools_sent = []
        self.last_messages = None
        self.stream_open = False

    def create(self, **kwargs):
        raise RuntimeError(
            "This kit only fakes client.messages.stream(...). "
            "The task asks for a streamed call."
        )

    def stream(self, **kwargs):
        if self.calls >= 50:
            raise RuntimeError(
                "Simulated runaway: 50 model calls in one run. "
                "With the real API this would still be spending money."
            )
        messages = kwargs["messages"]
        self._check_history(messages)
        self.tools_sent.append(bool(kwargs.get("tools")))
        self.last_messages = list(messages)  # a snapshot, so later appends do not change it
        index = self.calls
        if self.repeat_last:
            index = min(index, len(self.script) - 1)
        self.calls += 1
        return FakeStreamManager(self, FakeStream(self.script[index], self.extra_events))

    def _check_history(self, messages):
        for position, message in enumerate(messages):
            if message["role"] not in ("user", "assistant"):
                raise RuntimeError(f"Simulated 400: there is no role {message['role']!r}")
            if message["role"] == "assistant":
                wanted = _ids(message["content"], "tool_use", "id")
                answered = []
                if position + 1 < len(messages):
                    answered = _ids(messages[position + 1]["content"],
                                    "tool_result", "tool_use_id")
                missing = [i for i in wanted if i not in answered]
                if missing:
                    raise RuntimeError(
                        "Simulated 400: tool_use ids were found without tool_result "
                        "blocks immediately after: " + ", ".join(missing)
                    )
            else:
                given = _ids(message["content"], "tool_result", "tool_use_id")
                known = []
                if position > 0:
                    known = _ids(messages[position - 1]["content"], "tool_use", "id")
                unknown = [i for i in given if i not in known]
                if unknown:
                    raise RuntimeError(
                        "Simulated 400: tool_result blocks were found with no matching "
                        "tool_use block in the previous message: " + ", ".join(unknown)
                    )


class FakeClient:
    def __init__(self, script, repeat_last=False, extra_events=False):
        self.messages = FakeMessages(script, repeat_last, extra_events)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for release_check.py. No API calls, no cost."""
import release_check as agent
from fake_stream import FakeClient, SimulatedStreamError, broken_reply, call, reply, text

BUILD = "relcheck_get_build"
INCIDENTS = "relcheck_get_incidents"


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(script, **options):
    """Run the agent against a script. Returns (result, fake, chunks, shown)."""
    fake = FakeClient(script, **options)
    chunks = []  # (piece, was the stream open when it was written?)

    def out(piece):
        chunks.append((piece, fake.messages.stream_open))

    result = agent.run_agent("scripted task", fake, out)
    return result, fake, chunks, "".join(piece for piece, _ in chunks)


# --- Check 1: tool definitions and tool functions ---
check("1a two tools with the required names",
      sorted(t["name"] for t in agent.TOOLS) == [BUILD, INCIDENTS])
check("1b each description has several sentences (rough count of full stops)",
      all(t["description"].count(".") >= 3 for t in agent.TOOLS))
got = agent.run_tool(BUILD, {"service": "search"})
check("1c build lookup returns the build and the failed test count",
      got.get("build") == "failed" and got.get("failed_tests") == 4)
check("1d incident lookup returns the open incident count",
      agent.run_tool(INCIDENTS, {"service": "profile"}).get("open_incidents") == 2)

bad_inputs = [
    (BUILD, {"service": "billing"}),
    (BUILD, {}),
    (INCIDENTS, {"service": 7}),
    ("relcheck_deploy", {"service": "checkout"}),
]
for name, bad in bad_inputs:
    try:
        agent.run_tool(name, bad)
        check(f"1e rejects {name} {bad}", False)
    except Exception as exc:
        check(f"1e rejects {name} {bad} with a useful message", len(str(exc)) > 20)

# --- Check 2: the streamed loop, against scripted responses ---
# 2a: text, then two tool calls in one turn, then the answer.
#     ping events and an unknown event type are mixed in.
FIRST = "Checking both services."
FINAL = "checkout is ready. search is not: its build failed."
result, fake, chunks, shown = run([
    reply("tool_use", text(FIRST),
          call("toolu_1", BUILD, service="checkout"),
          call("toolu_2", BUILD, service="search")),
    reply("end_turn", text(FINAL)),
], extra_events=True)
calling = f"[calling {BUILD}...]"
done = f"[{BUILD} done]"
check("2a outcome is done", result["outcome"] == "done")
check("2a answer is the text of the last turn", result["answer"] == FINAL)
check("2a made 2 requests and reports 2",
      fake.messages.calls == 2 and result["requests"] == 2)
check("2a sent tools on every request", fake.messages.tools_sent == [True, True])
check("2a each text is shown once, not doubled",
      shown.count(FIRST) == 1 and shown.count(FINAL) == 1)
check("2a text is shown piece by piece while the stream is open",
      ("Check", True) in chunks)
check("2a one calling line per tool call, written while the stream is open",
      [is_open for piece, is_open in chunks if calling in piece] == [True, True])
check("2a a done line for each call, after the calling lines",
      shown.count(done) == 2 and shown.rindex(calling) < shown.index(done))
check("2a no tool input is shown", '{"' not in shown and '"service"' not in shown)
check("2a assistant content kept whole, two results in one user message",
      len(fake.messages.last_messages) == 3
      and len(fake.messages.last_messages[1]["content"]) == 3
      and len(fake.messages.last_messages[2]["content"]) == 2)

# 2b: a tool call that fails
result, fake, chunks, shown = run([
    reply("tool_use", call("toolu_1", BUILD, service="billing")),
    reply("end_turn", text("There is no service named billing.")),
])
result_block = fake.messages.last_messages[2]["content"][0]
check("2b the loop survived and finished", result["outcome"] == "done")
check("2b the user sees that the tool failed", f"[{BUILD} failed]" in shown)
check("2b the failure went back as is_error with the right id",
      result_block.get("is_error") is True and result_block.get("tool_use_id") == "toolu_1")

# 2c: a model that never stops asking for tools
result, fake, chunks, shown = run([
    reply("tool_use", call("toolu_1", BUILD, service="checkout")),
], repeat_last=True)
check("2c stopped at MAX_TURNS requests", fake.messages.calls == agent.MAX_TURNS)
check("2c outcome is stopped", result["outcome"] == "stopped")
check("2c the user is told", "[stopped" in shown)

# 2d: stop reasons that are not a finished answer
result, fake, chunks, shown = run([reply("max_tokens", text("The checkout build"))])
check("2d max_tokens gives cut_off and keeps the partial text",
      result["outcome"] == "cut_off" and result["answer"] == "The checkout build")
check("2d the user is told about the cut-off", "[cut off" in shown)
result, fake, chunks, shown = run([reply("refusal")])
check("2d refusal is reported", result["outcome"] == "refused" and "[refused" in shown)

# 2e: the stream fails in the middle with an overloaded error
PARTIAL = "The checkout build pas"
result, fake, chunks, shown = run([broken_reply(text(PARTIAL))])
check("2e outcome is interrupted", result["outcome"] == "interrupted")
check("2e the partial text is returned", result["answer"] == PARTIAL)
check("2e the partial text was shown and the interruption is reported",
      PARTIAL in shown and "[stream interrupted: Overloaded]" in shown)
check("2e no further request was made", fake.messages.calls == 1)

# 2f: a mid-stream error of another type must not be swallowed
try:
    run([broken_reply(text("Half an ans"), error_type="some_other_error",
                      message="Something else")])
    check("2f an error of another type is re-raised", False)
except SimulatedStreamError as exc:
    check("2f an error of another type is re-raised", exc.type == "some_other_error")
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the error:

- `Simulated 400: tool_use ids were found without tool_result blocks ...` means a `tool_use` block did not get its `tool_result`.
- `Simulated 400: tool_result blocks were found with no matching tool_use block ...` means the assistant message you appended has lost its `tool_use` blocks.
- `Simulated runaway: 50 model calls ...` means nothing stopped your loop.
- `Simulated: the stream was closed before it was read to the end ...` means you asked for the final message after leaving the `with` block without reading the whole stream.
- `This kit only fakes client.messages.stream(...)` means your loop still calls `create`.
- `AttributeError` on an event, during check 2a, means your event handling reads a field from an event type that does not have it.
- `SimulatedStreamError` as an uncaught traceback during check 2e means your `except` does not catch the mid-stream error.

### Check 3 — three real runs (small cost)

Run each command and compare with the expected result. The model's wording will differ from run to run. The facts should not. In all three, watch the screen while it runs: the text must grow piece by piece.

```bash
python release_check.py "Can we release checkout and search today? A service is ready only if its build passed and it has no open incidents."
```

Expected: `[calling ...]` and `[... done]` lines for four lookups (two per service), in one turn or several. A streamed answer saying checkout is ready, and search is not ready (failed build, 4 failed tests, 1 open incident). Last line: `done` and a request count of 2 to 4.

```bash
python release_check.py "Is the billing service ready to release?"
```

Expected: at least one `[relcheck_get_build failed]` or `[relcheck_get_incidents failed]` line. No traceback. The answer says there is no service named billing, and may list the known ones. Last line: `done`.

```bash
python release_check.py "In one sentence, what is a release checklist?"
```

Expected: no status lines, a one-sentence streamed answer, and `done 1`.

If run 1 gives a wrong verdict, look at your tool descriptions before you look at your loop.

### Optional stretch (no check provided)

After an interrupted run, continue the answer once, using the pattern from lesson section 6 for Claude 4.6 and later: send a new request whose user message contains the partial text and an instruction to continue, and stream the new response. Do this only when the interrupted turn had started no tool call, because a tool call cannot be partially recovered. Compare your approach with the notes in `solution.md`.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `release_check.py`. The module lab asks for streamed progress on your own loop.

---

## Part B — the relay, the clock and the recovery rules (added 2026-11, deepening)

Part A built the loop a person watches in a terminal. Part B builds the pieces that sit between a stream and a browser, plus the arithmetic and decision rules of lesson sections 3.9 to 3.12 and 5 (Parts 4 to 6). It is a second file, `relay.py`, written from a blank file. Do not copy lab files.

**Time:** about 60 to 75 minutes.

**Cost:** none. Every check is offline, with a scripted stand-in. No API key and no network. It needs Python 3.11 or later (the lab's version) and the `fake_stream.py` file from Part A, because the checks reuse its simulated mid-stream error.

### Part B requirements

`relay.py` must expose these names. Everything is synthetic, nothing calls Claude. Each item says what the check expects.

**R7. `sse(event=None, data=None, comment=None)` returns one SSE message as a string.**

- With `comment` given, return a comment message: a line that starts with a colon, then a blank line. `sse(comment="ping")` returns `": ping\n\n"`.
- Otherwise return an `event: NAME` line (only when `event` is not `None`), then one `data:` line holding `data` as JSON, then a blank line. `sse("text", {"t": "hi"})` returns `'event: text\ndata: {"t": "hi"}\n\n'`.
- The data must stay on one line even when the text contains a newline.

**R8. `async def relay(stream, log)` is an async generator that yields SSE strings.**

`stream` is an async context manager. Use it as `async with stream as s:` and read events with `async for event in s:`. A real `client.messages.stream(...)` from `AsyncAnthropic` has this shape, and the helper's `text` events appear in the same loop, as in lesson section 6. `log` is a list your code appends strings to. Map events like this. Everything else is ignored.

| Event | What is yielded |
|---|---|
| `text` | `sse("text", {"t": event.text})`, once per piece |
| `content_block_start` with `content_block.type == "tool_use"` | `sse("tool_start", {"name": NAME})`. The name only. Never any input |
| `message_delta` | Nothing yet. Remember `event.delta.stop_reason` |

When the stream has ended, yield exactly one terminal event:

| How it ended | Terminal event |
|---|---|
| Any stop reason except `"refusal"` | `sse("done", {"stop_reason": REASON})` |
| `"refusal"` | `sse("error", {"type": "refusal"})` and no `done`. Do not try to recover |

Failures and clean-up:

- An `anthropic.APIStatusError` whose `type` is `"overloaded_error"`: yield `sse("error", {"type": exc.type})` and stop, with no `done`. Decide from `type`, never a status code. Any other error type is re-raised unchanged.
- On `asyncio.CancelledError`: append `"cancelled"` to `log`, then re-raise.
- In every case, when the relay ends, append `"closed"` to `log` (use `finally`).
- The relay never calls `print`.

**R9. `measure_turn(events, clock, output_tokens)` returns a dictionary.**

`events` is a list of event objects with a `.type`. `clock` is a function returning seconds as a float. Read the clock exactly once before the loop (this is `t0`), once per event (so the time of an event is `clock() - t0`), and once after the loop (so `total` is `clock() - t0`). Return these keys:

| Key | Value |
|---|---|
| `first_block` | Time of the first `content_block_start` event, or `None` |
| `ttft` | Time of the first `text` event, or `None` |
| `total` | Total time |
| `tokens_per_s` | `output_tokens / (total - ttft)`, or `None` when there was no text event or `total` is not greater than `ttft` |

**R10. `summarize(values)` returns `{"median": ..., "p95": ...}`.**

Use `statistics.median` for the median. For the 95th percentile use the nearest-rank rule: sort, take rank `ceil(95 * n / 100)`, and return the value at that rank, counting from 1. Use integer arithmetic for the rank: `-(-95 * n // 100)`. An empty list raises `ValueError`.

**R11. `can_start_early(name, raw_input)` returns `True` or `False` (a real `bool`).**

True only when both hold: the tool is in a module-level `READ_ONLY_TOOLS` set that holds only your two lookup tools, and `raw_input` (the accumulated JSON string at `content_block_stop`) parses with a guarded `json.loads` into an object (a `dict`). Everything else is `False`: an unknown or write tool name, input that does not parse, and JSON that is not an object. This is lesson 3.11, rules 1 and 4.

**R12. `recovery_action(last_open_block, partial_text, refused)` returns one of three strings.**

| Situation | Return |
|---|---|
| `refused` is true (never recover after a refusal) | `"none"` |
| The last open block was `"text"` and `partial_text` is not empty | `"continue"` |
| Anything else, including an open `tool_use` or `thinking` block, or no text shown | `"retry_turn"` |

Lesson Part 6 has a two-argument `recovery_action` with no refusal input, and it uses the same rule for continuing (only an open text block with shown text). R12 adds the refusal gate as a third argument.

**R13. `coalesce(chunks, window)` joins text pieces that arrive close together.**

`chunks` is a list of `(time_in_seconds, text)` pairs in time order. A group starts at its first piece. A later piece joins the current group if its time minus the group's start time is less than `window`. Otherwise it starts a new group. Return the list of joined strings. This is the "20 to 50 ms per SSE message" idea of lesson 3.12.

### Part B constraints

- Only the standard library and `anthropic`.
- `relay` takes no key and no client. It never builds a request.
- No `print` in `relay.py` except, if you like, under `if __name__ == "__main__":`.
- Decide only from event `type`, block `type`, `stop_reason` and the error `type`.

### Part B check kit

Copy these two files into the folder that has `fake_stream.py`.

**`fake_async.py`** is test scaffolding: a scripted async stream. It plays your list of events, sleeping `delay` seconds before each one. When `error` is given, it raises it after the last event, which is how a mid-stream error looks. Leaving the `async with` marks it closed.

```python
"""Scripted async stand-in for `async with client.messages.stream(...)`. Test scaffolding only."""
import asyncio
from types import SimpleNamespace


def ev(event_type, **fields):
    return SimpleNamespace(type=event_type, **fields)


def text_ev(piece):
    return ev("text", text=piece)


def tool_start_ev(index, name):
    return ev("content_block_start", index=index,
              content_block=SimpleNamespace(type="tool_use", id="toolu_x", name=name, input={}))


def stop_ev(reason):
    return ev("message_delta", delta=SimpleNamespace(stop_reason=reason))


class FakeAsyncStream:
    def __init__(self, events, delay=0.0, error=None):
        self.events = list(events)
        self.delay = delay
        self.error = error
        self.closed = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc_info):
        self.closed = True
        return False

    def __aiter__(self):
        return self._run()

    async def _run(self):
        for event in self.events:
            await asyncio.sleep(self.delay)
            yield event
        if self.error is not None:
            raise self.error
```

**`check_relay.py`**

```python
"""Offline checks for relay.py (exercise Part B). No API calls, no cost."""
import asyncio

import relay as r
from fake_async import FakeAsyncStream, ev, stop_ev, text_ev, tool_start_ev
from fake_stream import SimulatedStreamError


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


async def collect(stream, log):
    return [item async for item in r.relay(stream, log)]


def play(stream):
    log = []
    return asyncio.run(collect(stream, log)), log


# --- Check 4: the wire format ---
check("4a event line, data line, blank line",
      r.sse("text", {"t": "hi"}) == 'event: text\ndata: {"t": "hi"}\n\n')
check("4b a comment message", r.sse(comment="ping") == ": ping\n\n")
check("4c a newline inside the text stays on one data line",
      r.sse("text", {"t": "a\nb"}).count("\n") == 3)

# --- Check 5: the relay ---
stream = FakeAsyncStream([
    ev("message_start"), ev("ping"), text_ev("Hel"), text_ev("lo"),
    tool_start_ev(1, "relcheck_get_build"),
    ev("input_json", partial_json='{"ser'),
    ev("some_future_event"), stop_ev("tool_use"), ev("message_stop"),
])
out, log = play(stream)
joined = "".join(out)
check("5a text, tool_start and done, in order, nothing else", out == [
    'event: text\ndata: {"t": "Hel"}\n\n',
    'event: text\ndata: {"t": "lo"}\n\n',
    'event: tool_start\ndata: {"name": "relcheck_get_build"}\n\n',
    'event: done\ndata: {"stop_reason": "tool_use"}\n\n',
])
check("5b no tool input fragment reaches the browser", '{"ser' not in joined)
check("5c the stream was closed and the log says closed",
      stream.closed and log == ["closed"])
terminal = [o for o in out if o.startswith(("event: done", "event: error"))]
check("5d exactly one terminal event, and it is last",
      len(terminal) == 1 and out[-1] == terminal[0])

stream = FakeAsyncStream([text_ev("I can't"), stop_ev("refusal")])
out, log = play(stream)
check("5e a refusal ends with an error event and no done event",
      out[-1] == 'event: error\ndata: {"type": "refusal"}\n\n'
      and not any(o.startswith("event: done") for o in out))

stream = FakeAsyncStream([text_ev("The check")],
                         error=SimulatedStreamError("overloaded_error", "Overloaded"))
out, log = play(stream)
check("5f overloaded mid-stream: the partial text, then an error event, no done",
      out == ['event: text\ndata: {"t": "The check"}\n\n',
              'event: error\ndata: {"type": "overloaded_error"}\n\n'])
check("5g the failed stream was closed too", stream.closed and log == ["closed"])

try:
    play(FakeAsyncStream([text_ev("x")],
                         error=SimulatedStreamError("some_other_error", "x")))
    check("5h an error of another type is re-raised", False)
except SimulatedStreamError as exc:
    check("5h an error of another type is re-raised", exc.type == "some_other_error")


async def cancel_run():
    log, got = [], []
    stream = FakeAsyncStream([text_ev(c) for c in "abcdef"], delay=0.1)

    async def consume():
        async for item in r.relay(stream, log):
            got.append(item)

    task = asyncio.create_task(consume())
    await asyncio.sleep(0.35)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    return task, got, log, stream


task, got, log, stream = asyncio.run(cancel_run())
check("5i the cancellation reaches the caller (task.cancelled())", task.cancelled())
check("5j some text was relayed, but not all of it", 0 < len(got) < 6)
check("5k the log says cancelled then closed, and the stream was closed",
      log == ["cancelled", "closed"] and stream.closed)


# --- Check 6: the clock ---
def ticker(values):
    state = {"calls": 0}
    it = iter(values)

    def clock():
        state["calls"] += 1
        return next(it)
    return clock, state


clock, state = ticker([0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0])
got = r.measure_turn([ev("message_start"), ev("content_block_start"),
                      ev("text"), ev("text"), ev("message_stop")], clock, 30)
check("6a first block, first text, total and tokens per second",
      got == {"first_block": 2.0, "ttft": 3.0, "total": 6.0, "tokens_per_s": 10.0})
check("6b the clock was read once before, once per event and once after",
      state["calls"] == 7)
clock, state = ticker([0.0, 1.0, 2.0, 3.0, 4.0])
got = r.measure_turn([ev("message_start"), ev("content_block_start"),
                      ev("message_stop")], clock, 12)
check("6c a turn with no text has no ttft and no rate",
      got["ttft"] is None and got["tokens_per_s"] is None and got["first_block"] == 2.0)

# --- Check 7: median and p95 ---
check("7a median and p95 of 20 values, given out of order",
      r.summarize(list(range(20, 0, -1))) == {"median": 10.5, "p95": 19})
check("7b one value", r.summarize([5.0]) == {"median": 5.0, "p95": 5.0})
try:
    r.summarize([])
    check("7c an empty list raises ValueError", False)
except ValueError:
    check("7c an empty list raises ValueError", True)

# --- Check 8: starting a tool early ---
for name, raw, want in [
    ("relcheck_get_build", '{"service": "search"}', True),
    ("relcheck_get_build", '{"serv', False),
    ("relcheck_get_build", '["search"]', False),
    ("relcheck_deploy", '{"service": "search"}', False),
]:
    check(f"8 can_start_early({name!r}, {raw!r}) is {want}",
          r.can_start_early(name, raw) is want)

# --- Check 9: recovery ---
for args, want in [
    (("text", "The checkout build", False), "continue"),
    (("text", "", False), "retry_turn"),
    (("tool_use", "Checking.", False), "retry_turn"),
    (("thinking", "Checking.", False), "retry_turn"),
    (("text", "The checkout build", True), "none"),
]:
    check(f"9 recovery_action{args} is {want!r}", r.recovery_action(*args) == want)

# --- Check 10: coalescing ---
check("10a pieces inside the window are joined",
      r.coalesce([(0.00, "a"), (0.01, "b"), (0.04, "c"), (0.06, "d"), (0.20, "e")],
                 0.05) == ["abc", "d", "e"])
check("10b empty input gives an empty list", r.coalesce([], 0.05) == [])
check("10c a window of 0 joins nothing",
      r.coalesce([(0.0, "a"), (0.0, "b")], 0.0) == ["a", "b"])
```

Run it from the folder that holds `relay.py`, `fake_async.py`, `fake_stream.py` and `check_relay.py`:

```bash
python check_relay.py
```

**Pass mark:** every line starts with `PASS`. There should be 32 lines: 4a to 4c (3), 5a to 5k (11), 6a to 6c (3), 7a to 7c (3), four lines for check 8, five for check 9 and three for check 10. If the script crashes instead, read the error:

- `AttributeError` on `content_block` or `delta`, in check 5a, means your event handling reads a field before it has checked `event.type`.
- `StopIteration` in check 6 means `measure_turn` read the clock more times than R9 allows.
- A hang in check 5 means the relay waits on something that never ends. The stand-in stops by itself, so look for an `await` on your side.
- `5i` fails and `5k` shows only `["closed"]` or an empty log: your relay did not catch `CancelledError`, or caught it without re-raising.
- `5f` shows `done` after `error`: only one terminal event is allowed.

### Part B — what to write down

Answer in two or three lines each, before you open `solution.md`.

1. Why does the relay forward `{"name": ...}` for a tool but never its input?
2. If a browser used `EventSource` and your relay sent only `error` with no way to close, what would the browser do, and who closes it?
3. `can_start_early` is only half of the early-start rules. Name the one rule that is not in the function.
4. A coworker says: "cancelling the stream saves us the cost of the rest of the answer." What do the docs say, and what would you do before agreeing?

Then grade Part B with section 4 of `rubric.md`, and compare with Part C of `solution.md`.
