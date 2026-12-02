Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.3 Guided lab — the calendar agent returns data, not a sentence

**What you build:** the 2.2 calendar agent, changed so that it returns a validated `StandupResult` object. Then you make it fail on purpose in four ways, so that you recognise each failure later: a schema the API rejects, an answer that breaks a business rule, a repair cap that runs out, and a cut-off answer.

**Time:** about 75 to 100 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 1, 2, 3 and 6 to 11 call the Claude API, and that costs money. Steps 4 and 5 are offline and free. The whole lab is roughly 20 to 30 short requests, each with a small prompt and at most 1024 output tokens. `resources.md` records these prices per million tokens: Claude Sonnet 5.5 at $2 input and $10 output, Claude Opus 5.5 at $4 input and $20 output. At those prices the lab should cost a few US cents, and well under one dollar. This is a rough estimate, not a measured figure. Prices change, so look at the pricing page linked from the official docs, and watch the usage page of your account. You need an Anthropic API account and a key with credit. No beta header is needed.

There is no mock route for the paid steps, because their purpose is to see real model responses. The exercise and the debug task do have a free offline route.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The `anthropic` package needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine. You can also reuse your 2.2 environment.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the two packages.

   ```bash
   pip install anthropic pydantic
   ```

   `resources.md` records `anthropic` version 2.14.0. It did not see the `pip install pydantic` command on the pages it read for this topic. You used that command in topic 1.2. If either command fails, check the official docs.

4. Set the environment variable `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Do not write the key into any file in this folder, and do not paste it into code.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, and `key set`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment. Nothing in this lab ever needs the key in a file.

**Model IDs.** Steps 1 to 3 use `claude-opus-5-5`, because the official samples for this feature use it. The agent steps use `claude-sonnet-5-5`, the same `MODEL` as your 2.2 lab. Both IDs are in `resources.md`. If the API says a model is unknown, pick a current ID from the docs.

**Things this lab checks for you.** The Python form `output_config={"format": {"type": "json_schema", "schema": ...}}` in `client.messages.create` is the one the structured-outputs page shows in its Python tab (steps 2 and 6). Two items are still open, because the docs page does not say. If one fails, it is not your mistake. Read the error, then check the structured-outputs page.

- An official sample that combines `output_config.format` with a tool loop (step 6).
- What `client.messages.parse()` does when the output breaks a rule such as `gt=20` (step 10). The page says the SDK validates the response, but not what happens on a failed rule.

---

## Step 1 — One call with the Pydantic helper

**Do this.** Create `extract_helper.py`.

```python
import anthropic
from pydantic import BaseModel

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment


class ContactInfo(BaseModel):
    name: str
    email: str
    plan_interest: str
    demo_requested: bool


EMAIL = ("Extract the key information from this email: John Smith "
         "(john@example.com) is interested in our Enterprise plan and wants "
         "to schedule a demo for next Tuesday at 2pm.")

response = client.messages.parse(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": EMAIL}],
    output_format=ContactInfo,
)
print("stop_reason:", response.stop_reason)
print("type:", type(response.parsed_output).__name__)
print(response.parsed_output)
```

Run it:

```bash
python extract_helper.py
```

**You should see:** a `stop_reason` line, then `type: ContactInfo`, then the four fields: the name John Smith, the email john@example.com, the plan Enterprise, and `demo_requested` as `True`. The first run with a new schema may be a little slower than later runs.

**Why:** `client.messages.parse()` is the SDK helper. You passed the class itself as `output_format`, and the helper set `output_config.format` for you. `response.parsed_output` is the result the helper returns. The 1.2 data model now does a second job: it describes the answer you want. The first request with a new schema pays a grammar compilation delay, and the compiled grammar is then cached for 24 hours from last use.

---

## Step 2 — The same request with a raw schema

**Do this.** Create `extract_raw.py`.

```python
import json

import anthropic

client = anthropic.Anthropic()

EMAIL = ("Extract the key information from this email: John Smith "
         "(john@example.com) is interested in our Enterprise plan and wants "
         "to schedule a demo for next Tuesday at 2pm.")

SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "email": {"type": "string"},
        "plan_interest": {"type": "string"},
        "demo_requested": {"type": "boolean"},
    },
    "required": ["name", "email", "plan_interest", "demo_requested"],
    "additionalProperties": False,
}

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": EMAIL}],
    output_config={"format": {"type": "json_schema", "schema": SCHEMA}},
)

print("stop_reason:", response.stop_reason)
print("block types:", [block.type for block in response.content])
raw = next(block.text for block in response.content if block.type == "text")
print("raw text:", raw)
data = json.loads(raw)
print("parsed:", type(data).__name__, data["demo_requested"])
```

Run it.

**You should see:**

```text
stop_reason: end_turn
block types: ['text']
raw text: {"name": "John Smith", "email": "john@example.com", "plan_interest": "Enterprise", "demo_requested": true}
parsed: dict True
```

The raw text line is the output the docs show for this request. Spacing may differ.

**Why:** the answer still arrives as a `text` block, the same block type you read in 2.2. The difference is that the text is now a JSON object that follows your schema. With a raw schema you parse the text block yourself. Note what you got: a plain `dict`. `json.loads` checks that the text is JSON. It checks nothing about your rules. That gap is what step 4 fills.

This is the form the docs show in the Python tab under "Using a raw JSON schema". If Python raises a `TypeError` about `output_config`, your installed SDK may be older or newer than the docs. Check the structured-outputs page for the current Python call.

---

## Step 3 — Send two schemas the API rejects

**Do this.** In `extract_raw.py`, delete the line `"additionalProperties": False,` and run it.

**You should see:** something you record, not something you predict. The docs say `additionalProperties` "must be set to false for objects", but they do not say what the API does when it is missing. Write down which happened: an exception reporting HTTP 400, or a normal success.

**Why:** the docs require the property, but the response to leaving it out is not documented, and a missing key is not listed as an unsupported feature. So this is an experiment. If you get a 400, it is an API error, so it arrives as an exception, not as a `stop_reason`.

**Then restore** the line. Now change one property to add a length rule:

```python
        "name": {"type": "string", "maxLength": 50},
```

Run it.

**You should see:** another 400 with details.

**Why:** the grammar supports only a subset of JSON Schema. String length constraints (`minLength`, `maxLength`) and numeric constraints (`minimum`, `maximum`, `multipleOf`) are not supported, and an unsupported feature in a raw schema returns a 400. So the grammar cannot enforce "at most 50 characters" or "greater than zero". Something else has to.

**Then restore** the line to `"name": {"type": "string"},` and run once more to confirm it works.

---

## Step 4 — Your own check, offline (free)

**Do this.** Create `standup_model.py`. This is the data model the agent must return. It lives in its own file so that every later step imports the same definition.

```python
from pydantic import BaseModel, Field


class StandupResult(BaseModel):
    created: bool
    title: str
    start: str
    duration_minutes: int = Field(gt=0)   # a business rule (topic 1.2)
    reason: str
```

Create `validate_only.py`.

```python
from pydantic import ValidationError

from standup_model import StandupResult

GOOD = ('{"created": true, "title": "Standup", "start": "2026-11-26T09:00:00", '
        '"duration_minutes": 15, "reason": "No clash at 9am."}')
ZERO = GOOD.replace('"duration_minutes": 15', '"duration_minutes": 0')
TWO_FAULTS = '{"created": true, "title": "Standup", "duration_minutes": 0, "reason": "ok"}'
CUT_OFF = GOOD[:60]

result = StandupResult.model_validate_json(GOOD)
print("good:", type(result).__name__, result.created, result.duration_minutes)

for label, text in [("zero", ZERO), ("two faults", TWO_FAULTS), ("cut off", CUT_OFF)]:
    print("---", label)
    try:
        StandupResult.model_validate_json(text)
        print("accepted")
    except ValidationError as e:
        print(e)
        print("locations:", [error["loc"] for error in e.errors()])
    except Exception as other:
        print("a different exception:", type(other).__name__, other)
```

Run it:

```bash
python validate_only.py
```

**You should see**

- `good: StandupResult True 15`. `result.created` is a real boolean, not the text "true".
- `zero`: one validation error that names `duration_minutes` and says the input should be greater than 0. The locations line is `[('duration_minutes',)]`.
- `two faults`: **one** exception that reports **two** faults, `start` (missing) and `duration_minutes`. The locations line has two tuples.
- `cut off`: the string is not complete JSON, so it is not accepted. `resources.md` does not record which exception this raises or what the message says. Write down what you see: is it the `ValidationError` branch or the "different exception" branch?

**Why:** `Model.model_validate_json(json_str)` validates a JSON string directly. A failure raises `pydantic.ValidationError`. There is one exception per call, and it describes every failing field. The Pydantic models page reads `e['loc']` for each item of `err.errors()` and prints the locations as tuples; it does not describe the return type of `errors()`, so treat the exact type as something you observe in this step. This one call checks the shape and the `gt=0` rule together. The error text is specific enough to send back to the model, which is what the repair loop does in step 7.

The cut-off case matters for step 9. A cut-off answer is not a wrong answer that the model can "fix". It needs a different branch.

---

## Step 5 — See what the helper would really send (free)

**Do this.** Create `peek_schema.py`.

```python
import json

from anthropic import transform_schema

from standup_model import StandupResult

print("--- Pydantic's own schema ---")
print(json.dumps(StandupResult.model_json_schema(), indent=2))

print("--- what the SDK would send ---")
print(json.dumps(transform_schema(StandupResult), indent=2))
```

Run it.

**You should see:** two JSON schemas. Compare the `duration_minutes` entry in each.

- In the first, it carries a numeric constraint key for the `gt=0` rule. Write down the key's name (it may be `exclusiveMinimum`; the docs page does not name it).
- In the second, the docs say unsupported constraints are removed and moved into the description. Check whether the key you wrote down is gone, and whether the rule now appears as words in the field's `description`. Also check whether the object has `additionalProperties` set to `false`. Record what you actually see.

**Why:** `Model.model_json_schema()` returns the model's JSON Schema as a dictionary. `transform_schema()` returns the transformed schema without sending a request. The SDK removes unsupported constraints, adds each removed constraint to the field's description, and sets `additionalProperties: false` on all objects. So a model with `Field(gt=0)` is accepted by the helper, but the grammar does not enforce the rule. The rule becomes a hint. Only the Pydantic check afterwards enforces it.

The docs page says `transform_schema()` comes from `anthropic`, accepts a Pydantic model, and returns the transformed schema instead of sending it. If the import fails or the call rejects the class, check the structured-outputs page. If you cannot make it work, read the first schema only and move on. The rest of the lab does not depend on this step.

---

## Step 6 — The loop returns a `StandupResult`

**Do this.** Create `standup_agent.py`. The top part is the starter from 2.2 (client, model, two tools, dispatcher). It is given here in full so that the lab works even if your 2.2 file is not to hand. The rest is the lesson's Parts 2 and 3, with trace lines added.

```python
import json

import anthropic
from pydantic import ValidationError

from standup_model import StandupResult

# ----- from 2.2: client, model, tools, dispatcher -----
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


# ----- new in 2.3: the schema, a tool helper, the loop -----
SCHEMA = {
    "type": "object",
    "properties": {
        "created": {"type": "boolean"},
        "title": {"type": "string"},
        "start": {"type": "string"},
        "duration_minutes": {"type": "integer"},
        "reason": {"type": "string"},
    },
    "required": ["created", "title", "start", "duration_minutes", "reason"],
    "additionalProperties": False,
}
OUTPUT_CONFIG = {"format": {"type": "json_schema", "schema": SCHEMA}}

MAX_TURNS = 10     # hard stop on model calls, as in 2.2
MAX_REPAIRS = 2    # hard stop on repair attempts
MAX_TOKENS = 1024


def run_all_tools(response):
    results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                out = json.dumps(run_tool(block.name, block.input))
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": out})
                print(f"  ran {block.name}({block.input}) -> ok")
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
                print(f"  ran {block.name}({block.input}) -> ERROR: {exc}")
    return results


def run_agent(task):
    messages = [{"role": "user", "content": task}]
    repairs = 0
    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, tools=tools,
            messages=messages, output_config=OUTPUT_CONFIG,
        )
        print(f"turn {turn}: stop_reason={response.stop_reason}")
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "tool_use":
            messages.append({"role": "user", "content": run_all_tools(response)})
            continue
        if response.stop_reason != "end_turn":
            raise RuntimeError(f"No usable answer: stop_reason={response.stop_reason}")
        text = next((b.text for b in response.content if b.type == "text"), "")
        print("  final text:", text)
        try:
            return StandupResult.model_validate_json(text)
        except ValidationError as exc:
            repairs += 1
            print(f"  validation failed, repair {repairs} of {MAX_REPAIRS}")
            if repairs > MAX_REPAIRS:
                raise RuntimeError(f"Still invalid after {MAX_REPAIRS} repairs") from exc
            messages.append({"role": "user", "content":
                f"Your answer failed validation:\n{exc}\n"
                "Return a corrected JSON object only."})
    raise RuntimeError(f"Stopped after {MAX_TURNS} turns without a valid answer.")


result = run_agent("Today is 2026-11-25. Add a 15-minute standup at 9am "
                   "tomorrow unless I have a clash.")
print("type:", type(result).__name__)
print(result.created, result.start, result.duration_minutes)
print(result.model_dump())
```

Run it:

```bash
python standup_agent.py
```

**You should see:** something close to this. The number of turns and the wording of `reason` can differ.

```text
turn 1: stop_reason=tool_use
  ran list_calendar_events({}) -> ok
turn 2: stop_reason=tool_use
  ran create_calendar_event({'title': 'Standup', 'start': '2026-11-26T09:00:00', 'end': '2026-11-26T09:15:00'}) -> ok
turn 3: stop_reason=end_turn
  final text: {"created": true, "title": "Standup", "start": "2026-11-26T09:00:00", "duration_minutes": 15, "reason": "..."}
type: StandupResult
True 2026-11-26T09:00:00 15
{'created': True, 'title': 'Standup', 'start': '2026-11-26T09:00:00', 'duration_minutes': 15, 'reason': '...'}
```

**Why:** compare with 2.2. The tool rounds are the same. The grammar applies only to Claude's direct output, not to tool use calls, so the `tool_use` turns behave as before. Only the last turn changed: its text block holds JSON that follows `SCHEMA`, and `run_agent` returns a `StandupResult`, not a string. The caller reads `result.created` as a real boolean. The model did not have to be told "answer in JSON" in the task text. `output_config.format` did that.

Look at the order inside the loop. The assistant message is appended once, straight after the call, because every branch below needs it. Then `stop_reason` is checked **before** anything is parsed.

If you get a 400 here but step 2 worked, read the details. The docs page has no official sample that combines `output_config.format` with a tool loop.

---

## Step 7 — Force a repair

A real model with a constrained output rarely breaks the schema. To see the repair path, add a business rule the model cannot guess.

**Do this.** In `standup_model.py`, change one line. Do not change `SCHEMA`.

```python
    duration_minutes: int = Field(gt=20)   # temporary, for step 7 and 8
```

Run `standup_agent.py`.

**You should see:** the tool turns as before, then a final text with `"duration_minutes": 15`, then `validation failed, repair 1 of 2`, then at least one more turn. After that, one of two endings:

- **The repair works.** A later final text has a duration above 20, and the script prints a `StandupResult`.
- **The repair does not work.** The model keeps 15, because the task said 15 minutes. You see `repair 2 of 2`, then `repair 3 of 2`, then a traceback ending in `RuntimeError: Still invalid after 2 repairs`.

Both endings mean the step worked. You may also see a `tool_use` turn during the repair, for example the model creating a second, longer event. The loop handles that with the same tool branch.

**Why:** the schema says only `"type": "integer"`, so 15 is a perfectly valid answer for the grammar. The `gt=20` rule lives only in the Pydantic model. `model_validate_json` raised `ValidationError`. The loop kept the bad answer in `messages`, appended a user message with the error text, and called again. The model then saw its own answer and the exact reason it failed.

Now think about the first ending. The stub created a 15-minute event, and the returned object says more than 20. **A valid shape is not a true answer.** Validation proved the data fits the model. It did not prove the data is true. Also note the possible extra tool call: a repair can make the model act again, not just reword its answer.

Do not restore yet. Step 8 uses the same rule.

---

## Step 8 — Hit the repair cap

**Do this.** In `standup_agent.py`, change `MAX_REPAIRS = 2` to `MAX_REPAIRS = 0`. Run it.

**You should see:**

```text
turn 1: stop_reason=tool_use
  ...
turn 3: stop_reason=end_turn
  final text: {... "duration_minutes": 15 ...}
  validation failed, repair 1 of 0
Traceback (most recent call last):
  ...
RuntimeError: Still invalid after 0 repairs
```

Above the `RuntimeError` the traceback also shows the original `ValidationError`.

**Why:** each repair attempt is one more model call over the whole `messages` list. Without a cap, a rule the model cannot satisfy would keep the loop paying until `MAX_TURNS`. The cap turns that into a clear failure. `raise ... from exc` keeps the original error attached, which is why you see both. There are two caps because they bound two different things: `MAX_TURNS` bounds all model calls, and `MAX_REPAIRS` bounds the retries of one specific failure.

**Then restore both:** `MAX_REPAIRS = 2` in `standup_agent.py`, and `Field(gt=0)` in `standup_model.py`. Run once to confirm a normal finish.

---

## Step 9 — A cut-off answer is not a repair case

**Do this.** Change `MAX_TOKENS = 1024` to `MAX_TOKENS = 20`. Run it.

**You should see:** `stop_reason=max_tokens` on turn 1 or on a later turn, then a traceback ending in `RuntimeError: No usable answer: stop_reason=max_tokens`. A tool may have run before the cut-off. There is **no** `validation failed` line.

**Why:** `stop_reason: "max_tokens"` means the output might be incomplete and might not match the schema. In step 4 you saw what a cut-off string does to the validator. If the loop parsed first, that failure would go to the repair path. The loop would then ask the model to "fix the JSON" with the same 20-token limit, burn both repairs, and report "Still invalid", which hides the real cause. Checking `stop_reason` first gives the true reason after one call. The fix the docs give for this case is to retry with a higher `max_tokens`. This prototype only stops. You will add the retry in the exercise.

A `refusal` takes the same branch. It arrives as HTTP 200 with `stop_reason: "refusal"`, you are billed for the tokens generated, and the refusal message takes precedence over the schema. You cannot trigger one on demand, so the exercise tests it with a scripted client.

**Then restore** `MAX_TOKENS = 1024`.

---

## Step 10 — Test what `parse()` does with a broken rule

The docs say the SDK validates the response in `parse()`, but not what `client.messages.parse()` does when the output breaks the model's rules. You test it now, so that you know before you rely on it.

**Do this.** Create `parse_invalid.py`.

```python
import anthropic
from pydantic import BaseModel, Field

client = anthropic.Anthropic()


class Meeting(BaseModel):
    title: str
    duration_minutes: int = Field(gt=20)


try:
    response = client.messages.parse(
        model="claude-sonnet-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content":
                   "Describe this meeting as data: a 15-minute standup called Daily sync."}],
        output_format=Meeting,
    )
    print("returned:", response.parsed_output)
    print("stop_reason:", response.stop_reason)
except Exception as exc:
    print("raised:", type(exc).__name__)
    print(exc)
```

Run it two or three times.

**You should see:** one of three outcomes. Write down which.

| Outcome | What it tells you |
|---|---|
| `raised:` with a validation error | The helper validates against your original model and raises. You would catch that exception to start a repair. |
| `returned:` with `duration_minutes=15` | The helper returned data that breaks your rule. You must validate again yourself. |
| `returned:` with a duration above 20 | The model followed the hint that the SDK moved into the description. The test is inconclusive on this run. Run it again. |

**Why:** the SDK removes `gt=20` from the schema and adds it to the description, so the grammar cannot enforce it. The docs say the helper validates responses against the original schema "if the helper validates". That "if" is why you test. Until you have seen the first outcome with your own eyes on your installed version, do your own validation, as the loop in step 6 does.

---

## Step 11 (optional) — Strict tool use on the two tools

**Do this.** In `standup_agent.py`, add two things to **each** tool definition: `"strict": True` at the top level, next to `name`, and `"additionalProperties": False` inside `input_schema`. For example:

```python
    {
        "name": "list_calendar_events",
        "description": "List existing calendar events.",
        "strict": True,
        "input_schema": {"type": "object", "properties": {},
                         "additionalProperties": False},
    },
```

Run it.

**You should see:** the same behaviour as step 6. If you get a 400, read the details and compare your `input_schema` with the supported features table in lesson section 3.5.

**Why:** `output_config.format` shapes what Claude says. It does not shape tool inputs. `"strict": true` is a top-level property of the tool definition. With it, the tool `input` strictly follows `input_schema` and the tool `name` is always valid. Without it, Claude might return `"2"` where the schema says `2`, or omit a required field. Use both features together when you need both guarantees. Strict tools count toward the complexity limits, and changing the tool set invalidates the grammar cache, so the first run after this change may be slower.

You can keep or remove these lines.

---

## Finish

1. Keep `standup_model.py` and `standup_agent.py`.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.
4. Write your three findings in your notes: whether the Python `output_config` form worked with the tool loop, how you called `transform_schema()`, and what `parse()` did in step 10.

**Checklist — you have seen each of these with your own eyes**

- [ ] `parsed_output` as a Pydantic object from `client.messages.parse()`.
- [ ] A `text` block holding JSON from a raw schema, with `stop_reason` of `end_turn`.
- [ ] What happened without `additionalProperties: false` (recorded, not assumed), and a 400 for `maxLength`.
- [ ] One `ValidationError` describing two faults, with the `loc` of each.
- [ ] Whether the `gt=0` constraint key is missing from the schema the SDK would send.
- [ ] The loop returning a `StandupResult` after tool rounds.
- [ ] A repair: the bad answer, the error message sent back, and a second attempt.
- [ ] The repair cap firing with a clear error.
- [ ] A `max_tokens` stop reported as such, with no repair attempt.
