# 2.3 Structured output

**Outcome:** you can make the loop return data that passes validation against a data model, and recover when it does not.

**Maturity:** the core practice in this lesson is **Established**: validate the model's output against a typed data model, and retry when validation fails. The Anthropic API feature that constrains the output (`output_config.format`, `strict: true`) is **Emerging**. Its docs mark it stable and it needs no beta header, but it is new (it moved from a beta `output_format` parameter). Its schema limits, complexity limits and SDK helpers can change, so check them each time. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**Cost note:** this topic calls a model, so running the lab has a small cost. You need an Anthropic API account and a key with credit. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." An agent's answer is usually read by more code, not by a person. That code needs data in a known shape. This lesson makes your 2.2 loop return that data.

**In real systems**

Your 2.2 loop ends by printing a sentence. A sentence is fine for a person. It is a poor input for a program. The next step in a real system (save a record, call another service, hand over to another agent) needs named fields with known types.

Structured outputs solve the first half of that problem. They constrain Claude's response to a JSON schema, so the output is valid and parseable. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

They do not solve all of it. The docs say: "Although structured outputs guarantee schema compliance in most cases, there are scenarios where the output might not match your schema." ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) So you still check the output yourself, and you still need a plan for when the check fails. That plan is the second half of this lesson.

Later topics build on this one: 6.4 (workflow patterns pass structured data between steps) and 9.1 (evaluation needs output that code can check).

---

## 2. Prerequisites

You need two earlier topics.

- **2.2 Tool use and the hand-written agent loop.** You must have the loop from that lesson: the `tools` list, the `run_tool` dispatcher, the `MAX_TURNS` cap, `tool_result` blocks with `is_error`, and the exit on `stop_reason`. This lesson changes how that loop ends. (2.2 itself rests on 2.1 and 1.3, so you already know stop reasons and how to read a JSON schema.)
- **1.2 Type hints and data models.** You must be able to write a Pydantic model (a class that inherits from `BaseModel`), add a constraint with `Field(gt=0)`, and read a `ValidationError`.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What "structured output" means

**Structured output** means the model's answer is data in a fixed shape, not free text. Here the shape is a JSON object described by a JSON schema.

The API feature called **structured outputs** constrains Claude's response to a JSON schema, so the output is valid and parseable. It has two parts. You can use them independently or together. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

| Part | How you turn it on | What it shapes |
|---|---|---|
| **JSON outputs** | `output_config.format` in the request | What Claude says: its answer. |
| **Strict tool use** | `strict: true` on a tool definition | How Claude calls tools: the `input` of a `tool_use` block. |

Source: [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

This lesson is mostly about JSON outputs, because the outcome is about what the loop returns.

### 3.2 JSON outputs

It works in three steps. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

1. You define a schema.
2. You send it in `output_config.format` with `type: "json_schema"`.
3. You read the response. The valid JSON is in the response's `text` content block.

So the answer still arrives as a text block, the same block type you read in 2.2. The difference is that the text is now a JSON object that follows your schema.

The raw request shape is: ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

```json
"output_config": {"format": {"type": "json_schema", "schema": { ... }}}
```

Fragment of a request body, copied from the docs. Not a script.

Not run by the content team — you will run and verify it in the lab.

### 3.3 The grammar

To enforce the schema, the API compiles it into a **grammar**: a set of rules for which output is allowed next. Two facts about it matter to you.

- The grammar applies only to Claude's direct output. It does not apply to tool use calls, tool results or thinking tags. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) That is why `output_config.format` shapes the final answer and not the tool calls. To shape tool inputs you need `strict: true`.
- The first request with a new schema pays a compilation delay. Compiled grammars are cached for 24 hours from last use. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

### 3.4 Two ways to give the schema

**Way 1: a Pydantic model, through the SDK helper.** `client.messages.parse()` takes `output_format=Model`, where `Model` is a Pydantic model. It returns `response.parsed_output`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) This is where topic 1.2 comes back: the data model you learned to write there is the description of the answer you want.

**Way 2: a raw JSON schema.** You write the schema as a dictionary and send it in `output_config.format`. You then parse the text block yourself, for example with `json.loads`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

### 3.5 Not every schema feature is supported

The grammar supports a subset of JSON Schema. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

One term first: an **enum** is a field limited to a fixed list of allowed values, such as `"open"` or `"closed"`. A `const` is a field limited to one single value.

| Supported | Not supported |
|---|---|
| Types: object, array, string, integer, number, boolean, null | Recursive schemas |
| `enum` and `const` (strings, numbers, booleans, nulls only) | `oneOf` (use `anyOf`) and `not` |
| `anyOf`, `allOf` (with exceptions) | Numeric constraints: `minimum`, `maximum`, `multipleOf` |
| `$ref`, `$defs`, `definitions` | String length constraints: `minLength`, `maxLength` |
| `default`, `required` | Array constraints beyond `minItems` of 0 or 1 |
| `additionalProperties: false` (required on objects) | `additionalProperties` set to anything other than `false` |
| String formats such as `date-time`, `date`, `email`, `uri`, `uuid` | External `$ref` |

Source: [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs). The full list of supported string formats is `date-time`, `time`, `date`, `duration`, `email`, `hostname`, `uri`, `ipv4`, `ipv6`, `uuid`.

If you send an unsupported feature in a raw schema, the API returns a 400 error with details. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

The key point for this lesson: **the grammar cannot enforce "greater than zero" or "at most 50 characters".** Those are rules about values, and the schema subset has no numeric or length constraints.

### 3.6 What the SDK helper does to your model

When you pass a Pydantic model, the SDK transforms its schema before sending it. It does five things. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

1. Removes unsupported constraints, such as `minimum` and `maxLength`.
2. Adds each removed constraint to the field's description, so Claude can still read it as a hint.
3. Sets `additionalProperties: false` on all objects.
4. Filters string formats to the supported list.
5. Validates responses against the original schema, if the helper validates. (For `parse()`, the page says the SDK validates the response.)

The function `transform_schema()`, from the `anthropic` package, returns the transformed schema without sending a request. It also accepts a Pydantic model. Unlike `client.messages.parse()`, it returns the transformed schema rather than sending it. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) You will use it in the lab to see what is really sent.

Read steps 1 and 2 again. A model with `Field(gt=0)` is accepted by the helper, but the grammar does not enforce that rule. The rule becomes a hint in a description. Only a Pydantic check afterwards enforces it. (That last sentence is the lesson author's reading of steps 1 and 2, not a sentence from the docs.)

### 3.7 When the output does not match

The docs name three cases where the output might not match your schema. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

| Case | How it shows up | What the docs say to do |
|---|---|---|
| **Refusal** | `stop_reason: "refusal"`, HTTP 200. You are billed for the tokens generated. The refusal message takes precedence over the schema. | (Handle it as a refusal, not as data.) |
| **Token limit** | `stop_reason: "max_tokens"`. The output might be incomplete. | Retry with a higher `max_tokens`. |
| **Enum casing** | No error and no special `stop_reason`. The capitalization of string `enum` and `const` values is not guaranteed. For example `"Conversation Topic 3"` may come back for `"Conversation topic 3"`. | Compare enum values case-insensitively. Avoid enum values that differ only in capitalization. |

Source: [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs). The enum casing case applies to JSON outputs and to strict tool use.

There is a fourth case, which is the lesson author's own point and not from the docs: **business rules**. The output can match the schema perfectly and still break a rule the schema could not express, such as `duration_minutes` being greater than zero (see 3.5).

### 3.8 Validation: your own check

**Validation** means checking data against a data model and rejecting it if it does not fit. You learned this in 1.2. Two Pydantic facts carry this lesson. ([pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/))

- `Model.model_validate_json(json_str)` validates a JSON string or bytes directly.
- A failure raises `pydantic.ValidationError`. There is one exception per call, and it describes every failing field. The models page's example reads `e['loc']` for each item of `err.errors()`, and the printed locations are tuples. That page does not describe the return type of `errors()`. The ValidationError API page does: `errors()` returns a list of `ErrorDetails`, one per error. Each has `type`, `loc` (a tuple of strings and ints that says where the error occurred), `msg` and `input`. ([pydantic-core-api](https://pydantic.dev/docs/validation/latest/api/pydantic_core/))

So there are two layers. This framing is the lesson author's advice, not a statement from the docs.

1. **Constrained output** (`output_config.format`) makes a bad shape rare.
2. **Your own validation plus a repair loop** catches what is left: refusals, truncation, enum casing and business rules.

### 3.9 Recovery: the repair loop

**Recovery** means the program does something useful when validation fails, instead of crashing or passing bad data on.

The pattern is the lesson author's advice, not from the docs. It mirrors the way 2.2 handled a failed tool.

1. Catch the `ValidationError`.
2. Keep the assistant's bad answer in `messages`.
3. Append a user message that contains the error text and asks for a corrected object.
4. Call the model again.
5. Cap the number of repair attempts. After the cap, raise a clear error.

One rule comes first: **check `stop_reason` before you parse.** A `refusal` or a `max_tokens` stop is not an ordinary validation error. Asking the model to "fix the JSON" does not help with either. (Lesson author's advice. The two stop reasons and their meaning are from the [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) page.)

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Call the model: messages + tools + output_config.format] --> B{stop_reason?}
    B -- tool_use --> C[Run tools, append assistant message and tool_result message]
    C --> A
    B -- refusal or max_tokens --> D[Stop. Raise a clear error. Do not repair.]
    B -- end_turn --> E[Take the text block: it holds the JSON]
    E --> F{model_validate_json passes?}
    F -- yes --> G[Return the validated object]
    F -- no --> H{Repairs left?}
    H -- yes --> I[Append assistant message, then a user message with the error text]
    I --> A
    H -- no --> J[Stop. Raise a clear error.]
```

### How the `messages` list grows on a repair

```text
... tool rounds, as in 2.2 ...
  assistant: [ text: '{"created": true, "title": "Standup", "start": "...", "duration_minutes": 0, "reason": "..."}' ]
  user:      "Your answer failed validation: ... duration_minutes ... Return a corrected JSON object only."
  assistant: [ text: '{"created": true, ..., "duration_minutes": 15, ...}' ]   <- this one passes
```

### Step by step

1. **You send the request.** It holds `messages`, the `tools` list from 2.2, and now also `output_config.format` with your schema. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
2. **The API prepares the grammar.** On the first request with a new schema this adds compilation time. After that the compiled grammar is cached for 24 hours from last use. Claude also receives an extra system prompt that describes the format, which adds input tokens. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
3. **The model replies.** When both features are in play, Claude may return a `tool_use` block or a text block that contains JSON. So you check the block type. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
4. **If `stop_reason` is `tool_use`,** you run the tools and send the results back, exactly as in 2.2. The grammar does not apply to these tool calls. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
5. **If `stop_reason` is `refusal` or `max_tokens`,** you stop. The output might not match the schema. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
6. **Otherwise you take the text block.** It holds the JSON. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
7. **You validate it** with `Model.model_validate_json(text)`. ([pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/))
8. **If it passes,** you return the validated object. The loop is done.
9. **If it raises `ValidationError`,** you append the error text as a user message and go back to step 1, unless the repair cap is used up. (Lesson author's pattern.)

A small detail about what comes back: properties keep the order of your schema, except that required properties come first and optional ones after. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

---

## 5. Small working example

The example has three parts. Part 1 stands alone. Parts 2 and 3 extend your 2.2 script: put them below Part 1 of the 2.2 example, which already defines `client`, `MODEL`, `tools` and `run_tool`.

### Part 1 — one call with the Pydantic helper (learning prototype)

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
print(response.parsed_output)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official docs example. What we changed: we added the `anthropic` import and the `client = anthropic.Anthropic()` line. The docs write `client = Anthropic()`; we use `import anthropic` and `anthropic.Anthropic()` to match our other lessons. We replaced the docs' elided message text (`"..."`) with the email text from the docs' cURL example on the same page. Source: [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

**What each important part does**

- `ContactInfo` is a Pydantic model, as in 1.2. Here it does a second job: it describes the answer you want from the model.
- `client.messages.parse(...)` is the SDK helper. It takes `output_format=ContactInfo` and sets `output_config.format` for you. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `output_format=ContactInfo` passes the class itself, not an instance and not a dictionary. In Python SDK v1.0 and later, a schema dictionary passed as `output_format={...}` raises `TypeError`. A Pydantic model passed this way to `parse()` still works. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `response.parsed_output` is the result the helper returns. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- For the same email sent with a raw schema, the docs show this output: `{"name": "John Smith", "email": "john@example.com", "plan_interest": "Enterprise", "demo_requested": true}`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- The docs say `parse()` transforms the model's schema, sends it as `output_config.format`, validates the response, and returns the parsed model in `parsed_output`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **Not verified:** the page does not say what `parse()` does when a rule fails: whether it raises an error or returns a value. Test this in the lab before you rely on it. Because of this gap, Parts 2 and 3 do their own validation, where the behaviour is documented.

### Part 2 — the data model, the schema and a tool helper (learning prototype)

The task is the one from 2.2: "Today is 2026-11-25. Add a 15-minute standup at 9am tomorrow unless I have a clash." In 2.2 the loop printed a sentence. Now it must return a `StandupResult`.

```python
import json
from pydantic import BaseModel, Field, ValidationError

class StandupResult(BaseModel):
    created: bool
    title: str
    start: str
    duration_minutes: int = Field(gt=0)   # a business rule (topic 1.2)
    reason: str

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

def run_all_tools(response):
    results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                out = json.dumps(run_tool(block.name, block.input))
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": out})
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
    return results
```

Not run by the content team — you will run and verify it in the lab.

Adapted, not run. `SCHEMA` and `OUTPUT_CONFIG` follow the shape of the docs' cURL request body, with our own field names. `run_all_tools` is the inner part of the 2.2 loop moved into a function. `Field(gt=0)` comes from topic 1.2. Sources: [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/)

**What each important part does**

- `StandupResult` is the data model the loop must return.
- `duration_minutes: int = Field(gt=0)` is a business rule: the value must be greater than zero. The grammar cannot enforce it, because numeric constraints are not supported. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) Only the Pydantic check in Part 3 enforces it.
- `SCHEMA` is a hand-written JSON schema with the same five fields. It has `type: object`, `properties`, `required` and `additionalProperties: False`, like the docs' example schema. `additionalProperties: false` is required on objects. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `"duration_minutes": {"type": "integer"}` has no `minimum`. A `minimum` in a raw schema is an unsupported feature, and unsupported features return a 400 error. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `OUTPUT_CONFIG` is the value for the request's `output_config` setting. `type: "json_schema"` says the format is a JSON schema. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `run_all_tools` returns one `tool_result` per `tool_use` block, with `is_error` on failure. Nothing here is new. It is the 2.2 code in a function, so Part 3 stays short.
- **Known weakness, left in on purpose:** the model and the schema are written twice, so they can drift apart. Section 6 shows the production answer. We hand-write the schema here because it matches the shape of the docs example.

### Part 3 — the loop that validates and recovers (learning prototype)

```python
MAX_TURNS = 10    # hard stop on model calls, as in 2.2
MAX_REPAIRS = 2   # hard stop on repair attempts

def run_agent(task):
    messages = [{"role": "user", "content": task}]
    repairs = 0
    for _ in range(MAX_TURNS):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tools,
            messages=messages, output_config=OUTPUT_CONFIG,
        )
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "tool_use":
            messages.append({"role": "user", "content": run_all_tools(response)})
            continue
        if response.stop_reason != "end_turn":
            raise RuntimeError(f"No usable answer: stop_reason={response.stop_reason}")
        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            return StandupResult.model_validate_json(text)
        except ValidationError as exc:
            repairs += 1
            if repairs > MAX_REPAIRS:
                raise RuntimeError(f"Still invalid after {MAX_REPAIRS} repairs") from exc
            messages.append({"role": "user", "content":
                f"Your answer failed validation:\n{exc}\n"
                "Return a corrected JSON object only."})
    raise RuntimeError(f"Stopped after {MAX_TURNS} turns without a valid answer.")

result = run_agent("Today is 2026-11-25. Add a 15-minute standup at 9am "
                   "tomorrow unless I have a clash.")
print(result.created, result.start, result.duration_minutes)
```

Not run by the content team — you will run and verify it in the lab.

Adapted, not run. The loop skeleton is from 2.2. The repair path is the lesson author's own pattern. The Python form `output_config={"format": {"type": "json_schema", "schema": {...}}}` in `client.messages.create` is shown on the docs page under "Using a raw JSON schema"; we pass it as the variable `OUTPUT_CONFIG`. One thing was **not found in the docs** when this lesson was written and must be confirmed in the lab: an official sample that combines `output_config.format` with a tool loop. The docs say only that Claude may return a `tool_use` block or a text block containing JSON. Sources: [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/)

**What each important part does**

- `MAX_REPAIRS = 2` is the cap on repair attempts. It mirrors `MAX_TURNS` from 2.2. Both caps are the lesson author's safeguards.
- `output_config=OUTPUT_CONFIG` asks the API to constrain the answer to `SCHEMA`. `tools=tools` is still sent on every call, as in 2.2.
- `messages.append({"role": "assistant", ...})` happens once, straight after the call. Every branch below needs the assistant message in the list: the tool branch (as in 2.2) and the repair branch.
- `if response.stop_reason == "tool_use":` is the 2.2 branch. Run the tools, send the results, call again.
- `if response.stop_reason != "end_turn": raise ...` is the check before parsing. A `refusal` or `max_tokens` stop might not match the schema, so it never reaches the validator and never reaches the repair path. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `text = next(...)` takes the first text block. The valid JSON is in the response's text content block. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `StandupResult.model_validate_json(text)` validates the JSON string directly and returns a `StandupResult`. ([pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/)) This one line checks both the shape and the `gt=0` rule.
- `except ValidationError as exc:` catches the one exception that describes every failing field. ([pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- The repair message puts `{exc}` (the error text) in a user message and asks for a corrected object. The model now sees its own bad answer and the exact reason it failed.
- `raise RuntimeError(...) from exc` after the cap gives the caller a clear failure and keeps the original error attached.
- `run_agent` returns a `StandupResult`, not a string. The caller reads `result.created` as a real boolean.

**What this prototype does not do**

- It does not retry with a higher `max_tokens` when the stop reason is `max_tokens`, which is the fix the docs give. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) It only stops with a clear error.
- It does not handle API errors (a 400 for a bad schema, rate limits). That is topic 2.4.
- It does not use `strict: true` on the tools, so tool inputs are not guaranteed to match their schemas (see section 6).

---

## 6. Real-world use

A production version keeps the same two layers. The differences are in what surrounds them.

**One source of truth for the shape**

Lesson author's advice: keep the Pydantic model as the single source of truth and derive the schema from it, instead of writing both by hand as Part 2 does. `Model.model_json_schema()` returns a JSON-serializable dictionary with the model's JSON Schema. ([pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/)) `transform_schema()` shows what the SDK would actually send. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) Compare the two, so you know which of your rules the grammar enforces and which only Pydantic enforces.

**Strict tool use for the tool calls**

`"strict": true` is a top-level property of the tool definition, next to `name`, `description` and `input_schema`. With it, the tool `input` strictly follows `input_schema` and the tool `name` is always valid. Without it, Claude might return `"2"` instead of `2`, or omit a required field. ([strict-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use))

Use both features together when you need both guarantees: JSON outputs control what Claude says, and strict tool use controls how Claude calls tools. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**Every failure gets its own branch**

| What happened | How you know | What production code does |
|---|---|---|
| Refusal | `stop_reason` is `refusal` | Report it. Do not send it to the repair path. |
| Truncated | `stop_reason` is `max_tokens` | Retry with a higher `max_tokens`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) |
| Enum value with different capitals | Normal stop, no error | Compare case-insensitively. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) |
| Business rule broken | `ValidationError` | Repair loop, with a cap. |

The middle column and the docs-linked cells come from [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs). The rest is the lesson author's advice.

**Latency and cost**

- The first request with a new schema pays grammar compilation time. Compiled grammars are cached for 24 hours from last use. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- Changing the schema structure, or the tool set, invalidates that grammar cache. Changing only a `name` or `description` does not. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- Claude receives an extra system prompt describing the format, which adds input tokens. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- Changing `output_config.format` invalidates the prompt cache for that thread. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) (Prompt caching is topic 2.6.) So keep the schema stable inside one conversation.
- Each repair attempt is one more model call over the whole `messages` list. This follows from the loop code, not from a docs statement. It is one reason the repair cap is small.

**Works with, and does not work with**

Structured outputs work with batch processing (at a 50 percent discount), token counting and streaming. They are incompatible with citations (a 400 error if citations are enabled together with `output_config.format`) and with message prefilling. **Citations** are a separate Claude feature that marks which source text backs a statement in the answer. **Message prefilling** means putting the start of the assistant's reply in the last message, so the model continues from it. You do not use either in this lesson. Do not add them to a request that uses `output_config.format`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The schema subset is small.** No recursive schemas, no numeric or string length constraints, no `oneOf`. See the table in 3.5. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **Regex `pattern` is partly supported.** Supported: `^...$`, partial matching, `*`, `+`, `?`, simple `{n,m}`, `[]`, `.`, `\d`, `\w`, `\s` and groups. Not supported: backreferences, lookahead and lookbehind, `\b` and `\B`, and complex large-range `{n,m}`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **Complexity limits.** Per request: 20 strict tools; 24 optional parameters in total across all strict tool schemas and JSON output schemas; 16 parameters with union types (`anyOf`, or type arrays such as `["string", "null"]`). A schema that is too complex returns a 400 with the message "Schema is too complex for compilation." The compilation timeout is 180 seconds. The docs' tips: reduce optional parameters, flatten nesting, and mark only critical tools strict. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **A `dict` field does not work as you expect.** A `dict` field in a Pydantic model is sent with empty `properties`, so Claude can only return `{}`. List every key as a field. When keys are unknown, use an array of `{key, value}` objects. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **Do not ask for reasoning as a field.** A schema property that asks for the model's thinking or step-by-step reasoning might lead to a `reasoning_extraction` refusal. Ask for a short explanation instead. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) That is why `StandupResult` has a short `reason` field and nothing like "thinking".
- **Some tools cannot be strict.** The `computer_toolset_20260801` and `browser_toolset_20260801` entries do not accept `strict: true`. ([strict-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use))
- **Availability.** Every model, all supported platforms, on the Messages API. Not available in Managed Agents. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **A valid shape is not a true answer.** The schema says `created` is a boolean. It does not say the event really exists. This is the lesson author's point, not from the docs.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Plain JSON asked for in the prompt, plus Pydantic validation and a retry | Needs no API feature. | Bad shapes are more likely, so the repair loop runs more often. | Established |
| `client.messages.parse()` with a Pydantic model | Least code. The SDK transforms the schema for you. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) | Unsupported constraints are silently turned into description hints. Its behaviour on invalid output is not described in the docs. | Emerging |
| Raw schema in `output_config.format` | You see exactly what is sent. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) | You parse the text block yourself. Unsupported features give a 400. | Emerging |
| `strict: true` on tools | Tool inputs follow the schema. ([strict-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use)) | Shapes tool calls only, not the final answer. Counts toward the complexity limits. | Emerging |

The first row is the lesson author's description of the established practice.

**When not to use it**

- When a person reads the answer and no code does. A sentence is enough. The extra system prompt adds input tokens for no benefit. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- When you need citations in the same request. The two are incompatible. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- When your shape needs a recursive schema, or is beyond the complexity limits. Simplify the shape, or fall back to plain JSON plus validation. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- When you change the schema on every request. Each new structure pays compilation time again. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

---

## 8. Common mistakes

**1. Trusting the output without validating it**

- *How to spot it:* the code calls `json.loads` and uses the fields straight away. There is no Pydantic model and no `try` / `except`.
- *How to fix it:* validate with `Model.model_validate_json(text)` and catch `ValidationError`. The docs say the output might not match your schema in some scenarios. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/))

**2. Parsing before checking `stop_reason`**

- *How to spot it:* a JSON parse error or a `ValidationError` on a response whose `stop_reason` is `refusal` or `max_tokens`. The repair loop then burns its attempts and fails anyway.
- *How to fix it:* branch on `stop_reason` first. Report a refusal. For `max_tokens`, retry with a higher `max_tokens`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**3. Believing the grammar enforces `Field(gt=0)` or a maximum length**

- *How to spot it:* a value such as `0` or a very long string arrives, although the model class forbids it. Or a raw schema with `minimum` returns a 400.
- *How to fix it:* remember the SDK removes unsupported constraints and moves them into the description. Enforce them with the Pydantic check after the call. In a raw schema, leave them out. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**4. A repair loop with no cap**

- *How to spot it:* `while True:` around the validation, with no counter. A run never ends, or cost climbs.
- *How to fix it:* count repair attempts, stop after 2 or 3, and raise a clear error. This is the lesson author's safeguard. The related docs advice: after a tool error Claude might call the tool again, so limit how many retries your loop allows. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**5. A repair message that does not say what was wrong**

- *How to spot it:* the user message says only "Invalid, try again", and the model returns the same answer.
- *How to fix it:* include `str(e)` or `e.errors()`. The error describes every failing field. ([pydantic-models](https://pydantic.dev/docs/validation/latest/concepts/models/)) `errors()` returns a list of `ErrorDetails`, and each one has a `loc` tuple that says where the error occurred. ([pydantic-core-api](https://pydantic.dev/docs/validation/latest/api/pydantic_core/))

**6. Comparing enum values with exact case**

- *How to spot it:* an `if status == "Done"` branch is skipped now and then, with no error anywhere. Or a `Literal` field fails validation on capitals only.
- *How to fix it:* compare case-insensitively, and avoid enum values that differ only in capitalization. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**7. Forgetting `additionalProperties: false` in a raw schema**

- *How to spot it:* the schema has an object with no `"additionalProperties": false`. The docs require this property on objects. What the API does when it is missing is not documented (the page lists unsupported features as causing a 400, but does not list a missing key). Record what you see in the lab: an error or a success.
- *How to fix it:* add `"additionalProperties": false` to every object. It is required on objects. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**8. Using a `dict` field for free-form data**

- *How to spot it:* the field always comes back as `{}`.
- *How to fix it:* list every key as a field, or use an array of `{key, value}` objects. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**9. Passing a schema dictionary as `output_format`**

- *How to spot it:* a `TypeError` from the SDK. Or, on the raw API, a 400 because `output_format` is deprecated and needs the beta header `structured-outputs-2025-11-13`.
- *How to fix it:* put raw schemas in `output_config.format`. Pass only a Pydantic model as `output_format`, and only to `parse()` or `stream()`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**10. Expecting `output_config.format` to shape tool inputs**

- *How to spot it:* a tool receives `"2"` instead of `2`, or a required input is missing, although the final answer is always well-formed.
- *How to fix it:* the grammar applies only to Claude's direct output. Add `"strict": true` to the tool definition. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [strict-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use))

**11. A field that asks for the model's reasoning**

- *How to spot it:* `stop_reason` is `refusal`, of the `reasoning_extraction` kind, on a harmless task. The schema has a field such as `thinking` or `step_by_step_reasoning`.
- *How to fix it:* ask for a short explanation instead. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your request sets `output_config.format` with a schema. Name three ways the response can still fail to give you usable data. For each one, say how your code can tell it happened and what it should do.
2. Your Pydantic model has `duration_minutes: int = Field(gt=0)`. Explain what happens to that rule when you pass the model to the SDK helper, why the grammar does not enforce it, and which line of the Part 3 loop does enforce it.
3. Walk through one repair. Starting from a final answer that fails validation, name every message added to `messages`, its role and what is in it. Then say why the loop checks `stop_reason` before it validates, and why there are two caps (`MAX_TURNS` and `MAX_REPAIRS`).

---

## 10. Sources

All taken from this topic's `resources.md`.

- Structured outputs — https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Strict tool use — https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
- Pydantic models (validation concepts) — https://pydantic.dev/docs/validation/latest/concepts/models/
- Pydantic ValidationError API (pydantic_core) — https://pydantic.dev/docs/validation/latest/api/pydantic_core/ (`errors()` return type and `loc`)
- Handle tool calls — https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls (re-opened on 2026-11-26: "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows.")
- Models overview — https://platform.claude.com/docs/en/models/overview (model IDs; optional reading)
- anthropic on PyPI — https://pypi.org/project/anthropic/ (install command `pip install anthropic`, version 2.14.0, Python 3.10 or later; read as a page summary)

**Not confirmed against the docs when this lesson was written — check in the lab before relying on it**

- None of the code in this lesson has been run.
- What `client.messages.parse()` does when a rule fails (raise or return) is not described on the page. The page says only that the SDK validates the response and returns `parsed_output`.
- No official sample combining `output_config.format` with a tool loop was seen. The docs say only that Claude may return a `tool_use` block or a text block containing JSON. (The Python `create()` form with `output_config` is shown in the docs; only the combination with a tool loop is unseen.)
- `transform_schema()` is documented as accepting a Pydantic model and returning the transformed schema. Its other arguments were not seen.
- No Pydantic version or install command was confirmed against the docs. You installed Pydantic in topic 1.2.
- The "Using a raw JSON schema" and "Using both features together" sections of the structured-outputs page were read only as processed summaries.
- `Field(gt=0)` in Part 2 comes from topic 1.2. The Pydantic fields page also shows `gt=0`.
- That a normal structured answer ends with `stop_reason` `end_turn` is taken from the 2.2 stop-reason table, not from the structured-outputs page.
