Run status — if a step fails, check the current official docs listed in resources.md. Run offline on 2026-11-27 (Python 3.12.13, anthropic 2.14.0): the offline deepening blocks, lab steps 13 to 19 (see `code-check.md` for the exact list). Not run: every step that calls the live API (for example the Step 17 TTFT measurement) and the code the lab shares with the original lesson; their outputs are described, not observed.

# 2.5 Guided lab — watch a stream, then stream the calendar agent

**What you build:** first you look at a stream event by event, so that you know what arrives and in what order. Then you turn the 2.2 calendar agent into a streamed agent that prints text as it is written and a status line for every tool call. Last, you run two streams at the same time with async code and a timeout.

**Time:** about 75 to 100 minutes for steps 1 to 12. (added 2026-11, deepening) Steps 13 to 20 add about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 1 to 12 call the Claude API, and that costs money. Each run is 1 to 4 short requests with a small prompt and a small `max_tokens`. Steps 1 to 12 are roughly 30 to 40 such requests, so expect a very small total. The content team did not check current prices, so we cannot give you a figure. Look at the pricing page linked from the official docs before you start, and watch the usage page of your account. There is no local or mock route for steps 1 to 12, because their purpose is to see a real stream. The exercise and the debug task do have a free offline route.

(added 2026-11, deepening) **Steps 13 to 19 run offline and are free.** They use a scripted stand-in for the stream (`lab_fake.py`, made in step 14) and synthetic events, so no API key is needed for them. Two exceptions, both small: step 17 part 2 makes 5 short requests, and step 20 (optional) makes 1 to 2 short requests on `claude-haiku-5-5`. Both say so again where they start.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. This lab needs Python 3.11 or later: the `anthropic` package needs 3.10, and `asyncio.timeout` from topic 1.4 (used in step 11) is read as needing 3.11. (The asyncio docs carry "Added in version 3.11" notes next to the timeout classes, not on the `asyncio.timeout(delay)` entry itself, so this is our reading of that page: https://docs.python.org/3/library/asyncio-task.html.)

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK.

   ```bash
   pip install anthropic
   ```

   The brief for this topic records package version 2.14.0.

4. Set the environment variable `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Do not write the key into any file in this folder, and do not paste it into code.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version of 3.11 or higher, an install that finishes without errors, and `key set`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment. Nothing in this lab ever needs the key in a file.

**Model ID.** The lab uses `claude-sonnet-5-5`, the same ID as your 2.2 script. The docs' own streaming samples use `claude-opus-5-5`. Both are in the docs' supported-model list, but the content team did not confirm they are still current. If the API says the model is unknown, pick a current ID from the docs and change the `MODEL` line in each file.

---

## Step 1 — Stream plain text

**Do this.** Create `stream_text.py`.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"

with client.messages.stream(
    max_tokens=300,
    messages=[{"role": "user", "content": "Explain in about 100 words what a standup meeting is."}],
    model=MODEL,
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)

print()
```

Run it:

```bash
python stream_text.py
```

**You should see:** the answer appears a few words at a time, not all at once. It ends with a normal prompt on a new line.

**Why:** `client.messages.stream(...)` takes the same arguments as `client.messages.create(...)` but opens a stream. `stream.text_stream` gives you only the text pieces, as plain strings. `end=""` stops `print` putting each piece on its own line. `flush=True` pushes each piece to the screen at once.

**Now see the two small settings matter.** Make each change, run, then undo it.

- Remove `end=""`. **You should see** each piece on its own line, so the text is broken up every few words.
- Put `end=""` back and remove `flush=True`. **You should see** the same text, but it may arrive in lumps or all at the end. How bad it looks depends on your terminal. If you see no difference, pipe the output through another program, which usually makes the buffering visible: `python stream_text.py | cat`.

Restore both before you go on.

---

## Step 2 — Count the events

**Do this.** In `stream_text.py`, replace the `with` block and the last `print()` with this.

```python
counts = {}
with client.messages.stream(
    max_tokens=300,
    messages=[{"role": "user", "content": "Explain in about 100 words what a standup meeting is."}],
    model=MODEL,
) as stream:
    for event in stream:
        counts[event.type] = counts.get(event.type, 0) + 1
        if event.type == "message_delta":
            print("stop_reason:", event.delta.stop_reason)

for event_type, count in counts.items():
    print(f"{count:4d}  {event_type}")
```

Run it.

**You should see:** `stop_reason: end_turn`, then a small table. Expect one `message_start`, one `content_block_start`, many `content_block_delta`, a number of `text` events that is expected to match the number of text deltas (confirm in your output), one `content_block_stop`, one or more `message_delta`, and one `message_stop`. The dictionary keeps the order in which each type first appeared, so the table also shows you the flow. You may see `ping` or other types too. That is fine.

**Why:** this is the event flow from lesson section 3.2. `for event in stream` gives you every event: the raw ones the API sent, plus the helper's own `text` events. Each `text` event is expected to match one `content_block_delta` that carried a `text_delta` (the content team's inference, not a docs statement: compare the two counts in your own output). If they match, a program that prints both would show every piece twice. Your loop did nothing special for the types it did not care about. Ignoring them is the correct handling for `ping` and for any type added later.

---

## Step 3 — Watch a tool call arrive

**Do this.** Create `stream_events.py`.

```python
import json
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"

weather_tool = {
    "name": "get_weather",
    "description": "Get current weather for a city",
    "input_schema": {"type": "object",
                     "properties": {"city": {"type": "string"}},
                     "required": ["city"]},
}

with client.messages.stream(
    model=MODEL,
    max_tokens=1024,
    tools=[weather_tool],
    messages=[{"role": "user", "content": "Weather in Paris?"}],
) as stream:
    for event in stream:
        if event.type == "content_block_start":
            block = event.content_block
            if block.type == "tool_use":
                print(f"START index={event.index} tool_use id={block.id} "
                      f"name={block.name} input={block.input}")
            else:
                print(f"START index={event.index} {block.type}")
        elif event.type == "content_block_delta":
            if event.delta.type == "text_delta":
                print(f"  DELTA index={event.index} text {event.delta.text!r}")
            elif event.delta.type == "input_json_delta":
                print(f"  DELTA index={event.index} json {event.delta.partial_json!r}")
        elif event.type == "content_block_stop":
            print(f"STOP  index={event.index}")
        elif event.type == "message_delta":
            print("stop_reason:", event.delta.stop_reason)
```

Run it.

**You should see:** something of this shape. The text block may be missing, and the number and size of the fragments will differ.

```text
START index=0 text
  DELTA index=0 text "I'll check"
  DELTA index=0 text ' the weather in Paris.'
STOP  index=0
START index=1 tool_use id=toolu_... name=get_weather input={}
  DELTA index=1 json ''
  DELTA index=1 json '{"city": "Paris"}'
STOP  index=1
stop_reason: tool_use
```

Look for four things:

1. The `START` line of the tool block already has the `id` and the `name`.
2. Its `input` is `{}`. That is a placeholder, not the real input.
3. The real input arrives afterwards as `json` fragments. Joined together they make one JSON object.
4. The last line is `stop_reason: tool_use`. No weather was fetched.

**Why:** in a stream a `tool_use` block arrives in three stages: start (name known, input empty), `input_json_delta` fragments, stop. The start event is the earliest moment you can tell a user which tool is being called. The API did not run the tool. It stopped with `tool_use`, which means "your move", exactly as in 2.2.

If you see `stop_reason: end_turn` and no tool block, the model answered in text. Run again once.

The fragments may be few and large. By default the API buffers each key and each value until it is complete. Step 12 shows the setting that changes this.

---

## Step 4 — Join the fragments yourself

**Do this.** In `stream_events.py`, replace the whole `with` block with the accumulation code from lesson section 5, Part 3.

```python
tool_inputs: dict[int, str] = {}  # index -> accumulated JSON string

with client.messages.stream(
    model=MODEL,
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
    final = stream.get_final_message()

for block in final.content:
    if block.type == "tool_use":
        print("Helper says:", block.name, block.input)
```

Run it.

**You should see:**

```text
Tool input: {'city': 'Paris'}
Helper says: get_weather {'city': 'Paris'}
```

**Why:** the first line is your own work: start an empty string when the block starts, add every fragment, parse once when the block stops, and guard the parse. The second line is what `get_final_message()` built for you from the same events. They match. That is the point of the helper: in a normal loop you do not write the accumulation yourself. The dictionary is keyed by `event.index` because one response can hold several `tool_use` blocks.

**Now break it on purpose.** Change the second `case` so that it parses each fragment as it arrives:

```python
            case "content_block_delta" if event.delta.type == "input_json_delta":
                print("Parsed fragment:", json.loads(event.delta.partial_json))
                tool_inputs[event.index] += event.delta.partial_json
```

Run it.

**You should see:** most likely a traceback ending in `json.JSONDecodeError`, on the first or second fragment. If the whole input happened to arrive in one fragment, the line prints and nothing fails. In that case the code only worked by luck.

**Why:** a fragment is a piece of a JSON string, not JSON. This is common mistake 1. **Then remove** the `print` line you added.

---

## Step 5 — The 2.2 loop, streamed, with progress

**Do this.** Create `stream_agent.py`. The top part is Part 1 of your 2.2 script. If you still have `calendar_agent.py`, you can copy its top part. If not, use this.

```python
import json
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"

tools = [
    {
        "name": "create_calendar_event",
        "description": "Create a calendar event with a title, a start and an end.",
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "start": {"type": "string", "format": "date-time"},
                "end": {"type": "string", "format": "date-time"},
            },
            "required": ["title", "start", "end"],
        },
    },
    {
        "name": "list_calendar_events",
        "description": "List existing calendar events.",
        "input_schema": {"type": "object", "properties": {}},
    },
]


def run_tool(name, tool_input):
    if name == "create_calendar_event":
        return {"event_id": "evt_123", "status": "created", "title": tool_input["title"]}
    if name == "list_calendar_events":
        return {"events": [{"title": "Existing meeting", "start": "14:00", "end": "15:00"}]}
    raise ValueError(f"Unknown tool: {name}")
```

Below it, add the streamed loop from lesson section 5, Part 2.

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

Run it:

```bash
python stream_agent.py
```

**You should see:** something close to this. The wording and the number of turns can differ.

```text
I'll check your calendar for tomorrow first.
[calling list_calendar_events...]
[list_calendar_events done]
No clash at 9am, so I'll add the standup.
[calling create_calendar_event...]
[create_calendar_event done]
Your standup is on the calendar for tomorrow, 9:00 to 9:15.
```

Watch the timing, not only the text. Each sentence should grow on the screen. Each `[calling ...]` line should appear before its `[... done]` line. The final answer is never printed in one block at the end, because it was already printed as it streamed.

**Why:** compared with 2.2, one thing changed in how the model is called: `client.messages.create(...)` became `with client.messages.stream(...) as stream`. The `text` event gives the new piece of text. The `content_block_start` event of a `tool_use` block gives the tool name early. `stream.get_final_message()` returns the complete `Message`, with full parsed tool inputs. From `if response.stop_reason != "tool_use"` down, the code is the 2.2 loop. The API still did not run your tools.

This step also checks something the lesson could not: Part 2 mixes the helper's `text` event and the raw `content_block_start` event in one loop. No docs sample shows the two together. If the status lines never appear, print `event.type` for each event as in step 2 and look at what your SDK version sends.

---

## Step 6 — Check that the conversation is the same as in 2.2

**Do this.** Add this to the end of `stream_agent.py` and run it.

```python
print("--- messages ---")
for message in messages:
    if isinstance(message["content"], str):
        print(message["role"], "-> plain text")
    else:
        kinds = [b["type"] if isinstance(b, dict) else b.type for b in message["content"]]
        print(message["role"], "->", kinds)
```

**You should see:** the same alternating pattern as in 2.2, step 4.

```text
--- messages ---
user -> plain text
assistant -> ['text', 'tool_use']
user -> ['tool_result']
assistant -> ['text', 'tool_use']
user -> ['tool_result']
```

**Why:** streaming changes how a response is delivered. It does not change what the response is, or what you must send back. The assistant message is `get_final_message().content`, unchanged, and each `tool_use` still gets one `tool_result` in one user message.

---

## Step 7 — Leave the `with` block too early

**Do this.** In the loop, add a `break` right after the status line, and move the `get_final_message()` line so that it sits outside the `with` block.

```python
            elif (event.type == "content_block_start"
                  and event.content_block.type == "tool_use"):
                print(f"\n[calling {event.content_block.name}...]", flush=True)
                break
    response = stream.get_final_message()
```

Run it.

**You should see:** the run goes wrong at the first tool call. The lesson describes the result as "a missing or incomplete message". The content team has not run this, so the exact form is for you to record: it may be an exception, a message whose tool input is empty or cut short, or a 400 error on the next request. Write down what you got.

**Why:** the stream is cancelled when the `with` block exits. You left before the tool input had arrived, so there was nothing complete to return. This is common mistake 7. The rule: read the whole stream inside the block, or call `get_final_message()` inside the block. You may call it outside only if the entire stream was consumed inside.

**Then restore** both lines to the step 5 version and run once to confirm the agent works again.

---

## Step 8 — A failing tool, as the user sees it

**Do this.** In `run_tool`, change the `list_calendar_events` branch so that it fails:

```python
    if name == "list_calendar_events":
        raise RuntimeError(
            "Calendar service is unavailable (HTTP 500). Try once more. "
            "If it fails again, tell the user you could not check for clashes."
        )
```

Run it.

**You should see:** `[calling list_calendar_events...]` followed by `[list_calendar_events failed]`, perhaps twice. Then a streamed answer saying that the calendar could not be checked. No traceback.

**Why:** the progress lines report what really happened, not what was hoped for. A user who sees only "calling..." and then silence cannot tell a slow tool from a broken one. The failure still went back to the model as a `tool_result` with `is_error`, as in 2.2.

**Then restore** the original `list_calendar_events` branch.

---

## Step 9 — Add the handler for an error in the middle of a stream

You cannot make the API fail on demand, so this step has two parts: check that your SDK version has the exception name, then add the handler and check that a normal run still works.

**Do this.**

1. The lesson uses `anthropic.APIStatusError`. The handle-errors sample uses the same name, so the import path is confirmed there. Version check: confirm your installed SDK exposes it.

   ```bash
   python -c "import anthropic; print(anthropic.APIStatusError)"
   ```

2. In `stream_agent.py`, wrap the `with` block in a `try`.

   ```python
       try:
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
       except anthropic.APIStatusError as e:
           if e.type == "overloaded_error":
               print(f"\n[stream interrupted: {e.api_message}]", flush=True)
               raise SystemExit(1)
           raise
   ```

3. Run it.

**You should see:** in part 1, a line that names a class, such as `<class 'anthropic.APIStatusError'>`. If you get `AttributeError`, the name is wrong for your SDK version: look it up on the handle-errors page in resources.md and use that name here and in the exercise. In part 3, the same output as step 5.

**Why:** once a stream has started, the API has already answered with HTTP status 200. A failure after that reaches your code as an exception whose status is 200 or missing. So the handler checks `e.type`, not a status code. The SDK does not retry a request after its stream has started. Here the script only reports the interruption and exits. The text already printed stays on the screen. The exercise simulates this failure offline, so you will see the handler fire there.

---

## Step 10 — Stream without watching

**Do this.** Create `stream_quiet.py`.

```python
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"

with client.messages.stream(
    max_tokens=300,
    messages=[{"role": "user", "content": "Explain in about 100 words what a standup meeting is."}],
    model=MODEL,
) as stream:
    message = stream.get_final_message()

print("stop_reason:", message.stop_reason)
print(message.content[0].text)
```

Run it.

**You should see:** a pause, then `stop_reason: end_turn` and the whole answer at once.

**Why:** you never looped over the events. `get_final_message()` used streaming internally and returned the complete `Message`, identical to what `client.messages.create()` returns. This is the form to use when nobody is watching but `max_tokens` is large, because the SDK requires streaming for such requests to avoid HTTP timeouts.

---

## Step 11 — Two streams at once, with a timeout (async, topic 1.4)

**Do this.** Create `stream_async.py`.

```python
import asyncio

from anthropic import AsyncAnthropic

client = AsyncAnthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"


async def stream_one(label, prompt):
    async with client.messages.stream(
        max_tokens=300,
        messages=[{"role": "user", "content": prompt}],
        model=MODEL,
    ) as stream:
        async for event in stream:
            if event.type == "text":
                print(f"[{label}] {event.text!r}", flush=True)

    # allowed outside the block, because the whole stream was consumed inside it
    accumulated = await stream.get_final_message()
    return label, accumulated.stop_reason


async def main():
    try:
        async with asyncio.timeout(60):
            results = await asyncio.gather(
                stream_one("A", "Describe a standup meeting in about 60 words."),
                stream_one("B", "Describe a retrospective meeting in about 60 words."),
            )
        print(results)
    except TimeoutError:
        print("Timed out before both streams finished.")


asyncio.run(main())
```

Run it.

**You should see:** lines starting `[A]` and `[B]` mixed together, each showing one piece of text in quotes. At the end: `[('A', 'end_turn'), ('B', 'end_turn')]`.

**Why:** the mixed lines are the proof that both streams were open at the same time. The differences from the sync code are `AsyncAnthropic`, `async with`, `async for` and `await`. Each piece is printed on its own line with a label, because two streams writing to one line would be unreadable. `asyncio.gather` returns the results in the order you passed the calls, as you learned in 1.4.

**Now make the timeout fire.** Change `asyncio.timeout(60)` to `asyncio.timeout(0.5)` and run it.

**You should see:** perhaps a few `[A]` and `[B]` lines, then `Timed out before both streams finished.` No traceback. The content team expects this from the 1.4 rules but has not run it. The brief has no sample of a timeout around a stream, so record what you see.

**Why:** the `except TimeoutError` sits outside the `async with asyncio.timeout(...)`, which is the only place it can be caught. A stream that stalls would otherwise hold your program forever. **Then restore** the limit to 60.

For a command-line script the sync helper is enough. Use the async form when an interface must stay responsive or several streams run at once.

---

## Step 12 (optional) — Fine-grained tool streaming

**Do this.** In `stream_events.py`, put the step 3 `with` block back (the one that prints `START`, `DELTA` and `STOP`). Run it once and count the `json` lines. Then add one line to `weather_tool`:

```python
    "eager_input_streaming": True,
```

Run it again.

**You should see:** the same joined input, `{"city": "Paris"}`. The fragments may be more numerous and smaller, and the first one may arrive sooner. With an input this short the difference can be too small to see.

**Why:** this setting skips the server-side buffering and JSON validation, which cuts the time to the first fragment of a large parameter. The price is that you may receive partial or invalid JSON, and `max_tokens` can cut a parameter off midway. That is why the parse in step 4 is guarded. The content team treats this feature as Emerging in practice. Remove the line when you are done.

Do not experiment with `tool_choice` set to `any` or `tool` here. The streaming page's own example forces a tool, but the 2.2 lesson notes that forced tool use returns a 400 on some newer models.

---

## Step 13 — Read an SSE message as raw text (added 2026-11, deepening)

**Cost:** none. No API key needed. This and steps 14 to 16 and 18 to 19 are plain Python. Use the same virtual environment (Python 3.11 or later).

Before you relay a stream to a browser (lesson section 4, "Relaying a stream to a web browser"), look at what a browser actually receives.

**Do this.** Create `sse_demo.py`.

```python
import json


def sse(event, data):
    # one message: an event line, one data line, then a blank line
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def parse(raw):
    """A tiny version of what EventSource does with the bytes."""
    events = []
    for block in raw.split("\n\n"):
        if not block:
            continue
        name, data = "message", []
        for line in block.split("\n"):
            if line.startswith(":"):      # a comment line is ignored
                continue
            field, _, value = line.partition(":")
            value = value.removeprefix(" ")
            if field == "event":
                name = value
            elif field == "data":
                data.append(value)
        if data:                          # a block with no data line dispatches nothing
            events.append((name, "\n".join(data)))
    return events


print(repr(sse("text", {"t": "Hello"})))
print(repr(": ping\n\n"))
print(repr(sse("text", {"t": "line1\nline2"})))

wire = sse("text", {"t": "Hello"}) + ": ping\n\n" + sse("done", {"ok": True})
print(parse(wire))
```

Run it: `python sse_demo.py`

**You should see:**

```text
'event: text\ndata: {"t": "Hello"}\n\n'
': ping\n\n'
'event: text\ndata: {"t": "line1\\nline2"}\n\n'
[('text', '{"t": "Hello"}'), ('done', '{"ok": true}')]
```

**Why:** the lines are the wire format from MDN: each line is `field: value`, a blank line ends a message, a line that starts with a colon is a comment and is ignored (a server can send one now and then to stop the connection timing out), and several `data:` lines in one message are joined with a newline. In the third line, `json.dumps` turned the real newline inside the text into the two characters backslash and `n`, so the whole payload stays on one `data:` line. A raw newline inside the data would split it into two lines of the wire format. The `parse` function is only a teaching sketch of the browser's job, not the real `EventSource` algorithm. The `repr` doubles the backslash in the third line, which is why you see `\\n`.

---

## Step 14 — A relay that stops when the client leaves (added 2026-11, deepening)

**Cost:** none. You will make a scripted stand-in for an async stream, so that you can cancel a relay without an API call.

**Do this.** Create `lab_fake.py`. This is test scaffolding.

```python
import asyncio


class FakeAsyncStream:
    """Offline stand-in for `async with client.messages.stream(...)`. Test scaffolding."""

    def __init__(self, pieces, delay=0.1):
        self.pieces = list(pieces)
        self.delay = delay
        self.closed = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc_info):
        self.closed = True      # like leaving the real `async with`: the stream is cancelled
        return False

    @property
    def text_stream(self):
        return self._pieces()

    async def _pieces(self):
        for piece in self.pieces:
            await asyncio.sleep(self.delay)
            yield piece
```

Create `relay_lab.py`. The `relay` function has the shape of lesson section 5, Part 4, with tuples instead of `ServerSentEvent` objects.

```python
import asyncio

from lab_fake import FakeAsyncStream


async def relay(stream, log):
    try:
        async with stream as s:
            async for text in s.text_stream:
                yield ("text", {"t": text})
        yield ("done", {"ok": True})
    except asyncio.CancelledError:
        log.append("cancelled")
        raise
    finally:
        log.append("relay finished")


async def consume(gen, got):
    async for event, data in gen:
        if event == "text":
            got.append(data["t"])


async def main():
    # 1. a normal run
    log = []
    events = [e async for e in relay(FakeAsyncStream(["x", "y"], delay=0.01), log)]
    print("normal run:", events)
    print("normal log:", log)

    # 2. the client leaves after about 0.35 s
    log, got = [], []
    stream = FakeAsyncStream(list("abcdef"), delay=0.1)
    task = asyncio.create_task(consume(relay(stream, log), got))
    await asyncio.sleep(0.35)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    print("task.cancelled():", task.cancelled())
    print("pieces seen:", got)
    print("log:", log)
    print("stream closed:", stream.closed)


asyncio.run(main())
```

Run it: `python relay_lab.py`

**You should see:**

```text
normal run: [('text', {'t': 'x'}), ('text', {'t': 'y'}), ('done', {'ok': True})]
normal log: ['relay finished']
task.cancelled(): True
pieces seen: ['a', 'b', 'c']
log: ['cancelled', 'relay finished']
stream closed: True
```

The number of pieces depends on timing. Expect three, and certainly fewer than six.

**Why:** `task.cancel()` throws `asyncio.CancelledError` into whatever the task is waiting on, here the `sleep` inside the fake stream. It travels up through `async with stream`, whose exit closes the stream (the real helper cancels the upstream stream when the context manager exits). Then your `except` logs it and re-raises, and `finally` runs. The caller sees a cancelled task. `CancelledError` subclasses `BaseException`, so `except Exception` would not have caught it. Your own code never had to know how to stop the model. Leaving the `async with` did that.

**Now break it on purpose.** Delete the `raise` line in the `except asyncio.CancelledError` branch. Run again.

**You should see:** `task.cancelled(): False`, the same pieces, the same log, and `stream closed: True`. Everything inside the relay still looks tidy, but the task finished as if nothing had happened.

**Why:** the relay swallowed the cancellation. The caller asked for a cancel and was told the task completed normally. That is common mistake 15. Anything that relies on seeing the cancellation (a timeout, a shutdown, a server's disconnect handling) is silently defeated. How a particular web server reacts is not covered by this offline step. The lesson's source says to re-raise after clean-up, and `sse-starlette`'s README documents the `CancelledError` on disconnect. **Then restore** the `raise`.

---

## Step 15 — A timeout that closes a stalled stream (added 2026-11, deepening)

**Cost:** none.

**Do this.** Create `timeout_demo.py`.

```python
import asyncio

from lab_fake import FakeAsyncStream


async def main():
    seen = []
    stream = FakeAsyncStream(list("abcdefghij"), delay=0.2)
    try:
        async with asyncio.timeout(0.5):
            async with stream as s:
                async for text in s.text_stream:
                    seen.append(text)
    except TimeoutError:
        print("TimeoutError caught outside the timeout block")
    print("seen:", seen)
    print("stream closed:", stream.closed)


asyncio.run(main())
```

Run it.

**You should see:**

```text
TimeoutError caught outside the timeout block
seen: ['a', 'b']
stream closed: True
```

**Why:** `asyncio.timeout(0.5)` is a total-time guard. When it expires it cancels the current task, and `TimeoutError` can only be caught outside the `async with asyncio.timeout(...)` block. The inner `async with` closed the stream on the way out. The text that arrived before the guard fired (`a`, `b`) is still in `seen`: keep what the user already saw (lesson section 6, "Recovering after an interruption"). A guard like this covers a stalled connection and a dropped one alike, because a dropped connection gives no error event. Choose the real number from your measured p95 (step 17), not from this demo.

---

## Step 16 — See backpressure with a bounded queue (added 2026-11, deepening)

**Cost:** none.

Lesson section 3.12 says: do slow work outside the read loop, for example through a bounded `asyncio.Queue`. This step shows what "bounded" changes.

**Do this.** Create `queue_demo.py`.

```python
import asyncio


async def run(maxsize):
    q = asyncio.Queue(maxsize=maxsize)

    async def producer():          # stands in for the fast stream reader
        for i in range(5):
            await q.put(i)
            print("put", i)
        await q.put(None)          # a marker meaning "no more"

    async def consumer():          # stands in for a slow database write or UI update
        while (item := await q.get()) is not None:
            print("got", item)
            await asyncio.sleep(0.1)

    await asyncio.gather(producer(), consumer())


print("--- bounded, maxsize=2")
asyncio.run(run(2))
print("--- unbounded")
asyncio.run(run(0))
```

Run it.

**You should see:** (the exact interleaving may differ a little)

```text
--- bounded, maxsize=2
put 0
put 1
got 0
put 2
got 1
put 3
got 2
put 4
got 3
got 4
--- unbounded
put 0
put 1
put 2
put 3
put 4
got 0
got 1
got 2
got 3
got 4
```

**Why:** with `maxsize=2`, `put` waits when the queue is full, so the producer can never run more than two items ahead of the consumer. Read the first block: `put 2` only appears after `got 0` made room. With no limit (`maxsize=0`), the producer finishes at once and every item sits in memory. In a relay, the producer is the loop that reads from Claude. The lesson's rule is that a slow reader naturally slows the HTTP read, and a bounded queue makes that deliberate. The lesson also notes that this is the content team's reading of async iteration, not something the SDK docs state. When a UI cannot keep up, the other tool is to join pieces that arrive within 20 to 50 ms into one SSE message. You write that function in the exercise.

---

## Step 17 — Measure time to first token (added 2026-11, deepening)

**Part 1 is free. Part 2 makes 5 short requests (small cost).**

**Part 1 — why one number misleads.** No code. Open lesson section 3.10 and write down, in one sentence each: what TTFT is, why the docs give no tokens-per-second formula, and why gaps between chunks are not a speed measure when thinking is on.

**Part 2.** Create `ttft_runs.py`.

```python
import statistics
import time

import anthropic

client = anthropic.Anthropic()
MODEL = "claude-haiku-5-5"
PROMPT = "Explain in about 80 words what a standup meeting is."


def one_run():
    t0 = time.perf_counter()               # before the request is sent
    first_text = None
    with client.messages.stream(
        model=MODEL, max_tokens=200, messages=[{"role": "user", "content": PROMPT}]
    ) as stream:
        for event in stream:
            if first_text is None and event.type == "text":
                first_text = time.perf_counter() - t0
        final = stream.get_final_message()
    total = time.perf_counter() - t0
    return first_text, total, final.usage.output_tokens, getattr(final, "_request_id", None)


firsts = []
for n in range(5):
    first_text, total, tokens, request_id = one_run()
    firsts.append(first_text)
    rate = tokens / (total - first_text) if first_text and total > first_text else None
    first_s = f"{first_text:.2f}" if first_text is not None else "none"
    print(f"run {n}: first text {first_s}s, total {total:.2f}s, "
          f"tokens/s {rate if rate is None else round(rate)}, request {request_id}")

seen = [f for f in firsts if f is not None]
if seen:
    print(f"median first text: {statistics.median(seen):.2f}s over {len(seen)} runs")
```

Run it.

**You should see:** five lines of this shape, then one `median first text` line. The numbers will differ on your machine and from run to run. Do not compare them with anyone else's.

```text
run 0: first text 0.74s, total 2.31s, tokens/s 61, request req_...
...
median first text: 0.70s over 5 runs
```

(The numbers above are invented to show the format.) Your request ID is the value of `_request_id`. If it prints `None`, record that and check the Python SDK page in resources.md.

**Why:** the clock starts before the request, as in Anthropic's definition ("from when the prompt was sent"). The rate divides the output tokens from the final message by the time after the first text. The docs give no formula, so this is the content team's method. Five runs show how much one run varies. With five values, a 95th percentile is just the largest value, so it needs many more runs to mean anything. In a tool loop each turn has its own first-token time, so log them per turn. With thinking on, the first text arrives after the thinking, and the output tokens include thinking tokens. The exercise asks you to write the same arithmetic as a testable function with a fake clock.

**Optional.** Run `ANTHROPIC_LOG=debug python stream_text.py` once to see the SDK's own debug lines for a stream. The exact lines are not documented in resources.md, so just look at them. `ANTHROPIC_LOG=info` shows fewer.

---

## Step 18 — Start a read-only tool early (added 2026-11, deepening)

**Cost:** none.

Lesson section 3.11: at `content_block_stop` of a `tool_use` block the input is complete, so a read-only tool may be started while the model finishes the rest of the turn. No docs page says this is allowed. It is the content team's reading of the event model, and its rules are untested.

**Do this.** Create `early_tool.py`.

```python
import asyncio
import time

READ_ONLY = {"get_build"}   # only tools that change nothing may start early


async def get_build(service):
    await asyncio.sleep(0.3)    # a slow lookup
    return {"service": service, "build": "passed"}


async def fake_model():
    """One turn: a tool block closes first, then the model keeps writing."""
    script = [("block_stop", ("get_build", {"service": "checkout"})),
              ("text", "Checking "), ("text", "the build "), ("text", "now."),
              ("message_delta", "tool_use")]
    for item in script:
        await asyncio.sleep(0.1)
        yield item


async def run(early):
    t0 = time.perf_counter()
    started, waiting, stop_reason = [], [], None
    async for kind, value in fake_model():
        if kind == "block_stop":
            name, tool_input = value
            if early and name in READ_ONLY:
                started.append(asyncio.create_task(get_build(**tool_input)))
            else:
                waiting.append(tool_input)
        elif kind == "message_delta":
            stop_reason = value
    if stop_reason != "tool_use":          # e.g. max_tokens: nothing may be used
        for task in started:
            task.cancel()
        return [], time.perf_counter() - t0
    results = [await task for task in started]
    results += [await get_build(**tool_input) for tool_input in waiting]
    return results, time.perf_counter() - t0


async def main():
    for early in (False, True):
        results, elapsed = await run(early)
        print(f"early={early!s:5} -> {elapsed:.1f}s {results}")


asyncio.run(main())
```

Run it.

**You should see:**

```text
early=False -> 0.8s [{'service': 'checkout', 'build': 'passed'}]
early=True  -> 0.5s [{'service': 'checkout', 'build': 'passed'}]
```

**Why:** the model's turn takes 0.5 s. Started late, the tool adds 0.3 s after it (0.8 s). Started at the block's stop, the tool runs while the model is still writing, so the turn ends when the model does (0.5 s). Three rules from lesson 3.11 are in the code. Only read-only names are started early. The code still waits for `message_delta` before it uses any result, because the final `stop_reason` (and a `max_tokens` cut-off) is not known until then. And a task that was started but not needed is cancelled. The code does not show the fourth rule: never run a tool on input that failed to parse. Which of the lesson's rules would stop a write tool such as a refund from starting early? Write the answer down. You will code the gate in the exercise.

---

## Step 19 — Thinking blocks, progress text and citations on synthetic events (added 2026-11, deepening)

**Cost:** none. These are made-up events, shaped like the lesson's descriptions. The real events come from a model that supports thinking and citations, and the beta `"updates"` display needs a header and a listed model (lesson 3.8), so it is not run here.

**Do this.** Create `synthetic.py`.

```python
from types import SimpleNamespace as NS


def start(i, kind):
    return NS(type="content_block_start", index=i, content_block=NS(type=kind))


def delta(i, **fields):
    return NS(type="content_block_delta", index=i, delta=NS(**fields))


def stop(i):
    return NS(type="content_block_stop", index=i)


# --- Part A: pass thinking back whole ---
content = [
    NS(type="thinking", thinking="summary", signature="sig-1"),
    NS(type="redacted_thinking", data="opaque"),
    NS(type="tool_use", id="toolu_1", name="get_build", input={"service": "checkout"}),
]


def thinking_blocks(blocks):
    return [b for b in blocks if b.type in ("thinking", "redacted_thinking")]


filtered = [b for b in content if b.type in ("thinking", "tool_use")]
print("filter on type == 'thinking' only, all thinking kept:",
      thinking_blocks(filtered) == thinking_blocks(content))
print("content passed back unchanged, all thinking kept:",
      thinking_blocks(list(content)) == thinking_blocks(content))

# --- Part B: show progress text only when a block carries some ---
events = [
    start(0, "thinking"), delta(0, type="thinking_delta", thinking=""),
    delta(0, type="signature_delta", signature="s0"), stop(0),
    start(1, "thinking"), delta(1, type="thinking_delta", thinking="Checking the calendar"),
    delta(1, type="thinking_delta", thinking=" for clashes."),
    delta(1, type="signature_delta", signature="s1"), stop(1),
    start(2, "tool_use"), stop(2),
]
buffers = {}
for e in events:
    if e.type == "content_block_delta" and e.delta.type == "thinking_delta":
        buffers[e.index] = buffers.get(e.index, "") + e.delta.thinking
    elif e.type == "content_block_stop" and buffers.get(e.index):
        print("[progress]", buffers[e.index])

# --- Part C: citations arrive one per delta, on the current text block ---
events = [
    start(0, "text"), delta(0, type="text_delta", text="The build failed."),
    delta(0, type="citations_delta",
          citation=NS(type="char_location", cited_text="build: failed", document_index=0)),
    delta(0, type="citations_delta",
          citation=NS(type="char_location", cited_text="failed_tests: 4", document_index=0)),
    stop(0),
]
citations = {}
for e in events:
    if e.type == "content_block_delta" and e.delta.type == "citations_delta":
        citations.setdefault(e.index, []).append(e.delta.citation)
    elif e.type == "content_block_stop" and e.index in citations:
        print(f"block {e.index}: {len(citations[e.index])} citation(s)")
        for c in citations[e.index]:
            print(f"  {c.type} {c.cited_text!r} (document {c.document_index})")
```

Run it.

**You should see:**

```text
filter on type == 'thinking' only, all thinking kept: False
content passed back unchanged, all thinking kept: True
[progress] Checking the calendar for clashes.
block 0: 2 citation(s)
  char_location 'build: failed' (document 0)
  char_location 'failed_tests: 4' (document 0)
```

**Why:**

- Part A: filtering on `thinking` alone silently drops the `redacted_thinking` block. The real API rejects modified or missing thinking in a tool loop (common mistakes 13 and 14). The check function is ours, not the API's. The safe habit is the one in the main loop: append `get_final_message().content` unchanged.
- Part B: the empty thinking block (index 0) prints nothing, because under `"updates"` only a block whose `thinking_delta` carries non-empty text is a progress update. We print after the block closes, so the user sees whole sentences. Never show raw thinking text by default.
- Part C: each `citations_delta` carries one citation for the current text block, so the code collects them per index and shows them after the block stops. Real SDK objects may use attribute access like this or not. The docs show the JSON shape only, so check the object in a real run before relying on it. The SDK helpers page lists no `citations` helper event, and `get_final_message()` can do the collecting for you.

---

## Step 20 (optional) — Serve the relay to a real browser client (added 2026-11, deepening)

**Cost:** one or two short requests on `claude-haiku-5-5`, a very small cost. You need an API key and a second terminal. Skip this step if you have no credit. Steps 13 to 19 already cover the logic.

**Do this.**

1. Install the extra packages in your virtual environment. FastAPI must be 0.135.0 or later for `fastapi.sse`. `uvicorn` is an ASGI server (the FastAPI page does not say which to use, so this is our choice).

   ```bash
   pip install "fastapi>=0.135.0" uvicorn
   ```

2. Copy the code of lesson section 5, Part 4 into `relay_app.py`. Do not change it.

3. In terminal 1, with `ANTHROPIC_API_KEY` set in that shell, start the server on port 8765.

   ```bash
   uvicorn relay_app:app --port 8765
   ```

4. In terminal 2, call it with `curl`. The `-N` flag stops `curl` buffering, so you see events as they arrive.

   ```bash
   curl -N --get --data-urlencode "q=Say hello in about 30 words" http://127.0.0.1:8765/chat
   ```

5. Run it again with a longer answer, and press Ctrl-C in terminal 2 after one second.

   ```bash
   curl -N --get --data-urlencode "q=Write a 400 word story about a standup meeting" http://127.0.0.1:8765/chat
   ```

**You should see:** in step 4, a series of messages with `event: text` and a `data:` line holding JSON with the key `t`, then one message with `event: done`. The exact spacing inside the JSON was not verified. In step 5, after Ctrl-C, the `relay finished` line in terminal 1, soon after.

**Why:** `curl -N` reads the same bytes a browser's `EventSource` reads. The key stayed in terminal 1, which is the point of the relay. If `relay finished` does not appear soon after Ctrl-C, write that down: the lesson says that the disconnect behaviour of plain FastAPI was not verified, and that `CancelledError` on disconnect is documented only for `sse-starlette`. Also check the Console usage page later. Billing for a stream you cancel is not documented in the pages the lesson read, so do not claim a saving. Leave the server with Ctrl-C.

---

## Finish

1. Keep `stream_agent.py`. The module lab (Lab 2) asks for streamed progress on your own loop.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the "Explain it back" questions in `lesson.md` section 9 (six questions since the 2026-11 deepening), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] Text arriving in pieces, and what `end=""` and `flush=True` each change.
- [ ] The event flow: `message_start`, block start, deltas, block stop, `message_delta`, `message_stop`.
- [ ] A `tool_use` block that starts with its name and an empty `input`, then receives `partial_json` fragments.
- [ ] Your own accumulated input matching the one from `get_final_message()`.
- [ ] A fragment that cannot be parsed on its own.
- [ ] The streamed loop printing `[calling ...]` before `[... done]`, and a `[... failed]` line for a failing tool.
- [ ] The same `messages` structure as in 2.2.
- [ ] What happens when the `with` block is left before the stream is read.
- [ ] Two async streams interleaving, and a timeout that fires cleanly.
- [ ] (added 2026-11, deepening) An SSE message printed as raw text, with a comment line and an escaped newline.
- [ ] (added 2026-11, deepening) A cancelled relay task that logs, closes its stream and re-raises, and the same relay with the `raise` removed.
- [ ] (added 2026-11, deepening) A timeout that closes a stalled stream.
- [ ] (added 2026-11, deepening) A bounded queue that stops a fast producer, next to an unbounded one.
- [ ] (added 2026-11, deepening) Time to first token and total time from your own clock, with the request ID, repeated runs and a median.
- [ ] (added 2026-11, deepening) A read-only tool started early finishing sooner than the same tool started after the turn.
- [ ] (added 2026-11, deepening) Thinking blocks round-tripped whole, progress text shown only when non-empty, and citations collected per block.
