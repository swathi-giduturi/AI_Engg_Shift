Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the starter kit and check kit code below (`tracker_tools.py`, `fake_client.py`, `check_offline.py`) and the outputs stated for them.

# 2.3 Solo exercise — a bug-report triage agent that returns data

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 to 120 minutes.

**Cost.** Checks 1 and 2 use a scripted fake client and cost nothing. Check 3 makes three real runs, each about 2 to 4 short requests. At the prices recorded in `resources.md` (Claude Sonnet 5.5: $2 per million input tokens, $10 per million output tokens) that is a few US cents at most. This is a rough estimate. Check the pricing page in the official docs.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). Your file imports `anthropic` and `pydantic`, so both must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

A team's bug tracker receives reports written by users. Another program, the on-call scheduler, needs each report as data: how severe it is, how many users it affects, and whether it repeats an older report. You will write an agent that reads one report with tools and **returns a validated `TriageResult` object**. When the model's answer does not pass validation, the agent recovers or fails clearly.

In the lab, a cut-off answer only stopped the run. Here you add the fix the docs give: retry with a higher `max_tokens`.

All data is synthetic and lives in memory. No real system is touched.

---

## Starter kit — `tracker_tools.py` (given)

The two tools are 2.2 work, so they are given. Your time goes on the new part. Copy this into a file named `tracker_tools.py`. Do not change it.

```python
"""Synthetic bug tracker. Starter kit for the 2.3 exercise. No real system is touched."""

REPORTS = {  # synthetic data
    "BUG-101": {
        "title": "Pay button does nothing on mobile",
        "body": ("Tapping Pay on a phone does nothing. Desktop works. "
                 "It started after Tuesday's release."),
        "component": "checkout",
        "affected_users": 340,
    },
    "BUG-102": {
        "title": "Typo on the About page",
        "body": "The word 'recieve' is misspelt in the second paragraph.",
        "component": "website",
        "affected_users": 1,
    },
    "BUG-103": {
        "title": "Cannot pay from my phone",
        "body": ("The Pay button is dead on my phone since this week. "
                 "It works on my laptop."),
        "component": "checkout",
        "affected_users": 12,
    },
}

TOOLS = [
    {
        "name": "tracker_get_report",
        "description": (
            "Return one bug report by its ID: title, body, component and the number "
            "of affected users. Use this first, before you say anything about a "
            "report. Do not use it to search for reports by topic. "
            "report_id is the exact ID the user gave, such as BUG-101. "
            "The affected_users number comes from the tracker and is already counted."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"report_id": {"type": "string"}},
            "required": ["report_id"],
        },
    },
    {
        "name": "tracker_list_component_reports",
        "description": (
            "List the ID and title of every report filed against one component. "
            "Use this after tracker_get_report, to see whether an older report "
            "describes the same problem. Do not use it to read a report's body. "
            "component is the exact component name from a report, such as checkout. "
            "An unknown component returns an empty list, not an error."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"component": {"type": "string"}},
            "required": ["component"],
        },
    },
]


def run_tool(name, tool_input):
    """Dispatcher. Returns a dictionary on success. Raises on any failure."""
    if name == "tracker_get_report":
        report_id = tool_input.get("report_id")
        if not isinstance(report_id, str) or report_id not in REPORTS:
            raise ValueError(
                f"No report with ID {report_id!r}. Known IDs: "
                f"{', '.join(sorted(REPORTS))}. Use one of these exact IDs."
            )
        return {"report_id": report_id, **REPORTS[report_id]}
    if name == "tracker_list_component_reports":
        component = tool_input.get("component")
        if not isinstance(component, str) or not component.strip():
            raise ValueError(
                "component must be a non-empty string such as 'checkout'. "
                "Read the report first to find its component."
            )
        matches = [{"report_id": report_id, "title": report["title"]}
                   for report_id, report in sorted(REPORTS.items())
                   if report["component"] == component]
        return {"component": component, "reports": matches}
    raise ValueError(
        f"Unknown tool: {name}. Available tools: tracker_get_report, "
        "tracker_list_component_reports."
    )
```

---

## Requirements

Write everything below in a new file named `triage_report.py`.

### R1. Module layout

`triage_report.py` must expose these names, because the check script imports them:

| Name | What it is |
|---|---|
| `TriageResult` | The Pydantic data model (R2). |
| `SCHEMA` | A JSON schema for the same five fields, written by hand as a dictionary (R3). |
| `OUTPUT_CONFIG` | The value you send as `output_config`, built from `SCHEMA`. |
| `MAX_TURNS`, `MAX_REPAIRS` | Two integer limits. Use 8 and 2. |
| `run_agent(task, client)` | Runs the loop for one task. Returns a `TriageResult` or raises `RuntimeError` (R4 to R6). `client` is passed in. Do not create the client inside this function. |

Import `TOOLS` and `run_tool` from `tracker_tools`.

When the file is run as a script, it takes a report ID from the first command-line argument, builds the task text (R7), creates `anthropic.Anthropic()`, calls `run_agent`, and prints the result as one line of JSON. If `run_agent` raises `RuntimeError`, it prints a short message that starts with `No result:` and does not show a traceback.

### R2. The data model

| Field | Type and rule |
|---|---|
| `report_id` | string |
| `severity` | one of `"low"`, `"medium"`, `"high"` |
| `affected_users` | integer, greater than 0 |
| `is_duplicate` | boolean |
| `summary` | string, at most 120 characters |

- An input with a field the model does not define is rejected.
- `severity` is accepted whatever its capitalisation: `"High"`, `"HIGH"` and `"high"` all pass, and the stored value is always lower case. A value outside the three, such as `"urgent"`, is rejected. Topic 1.2 gave you more than one way to do this. Choose one.

### R3. The schema

- `SCHEMA` has `type`, `properties`, `required` and `additionalProperties`. All five fields are required.
- `severity` lists its three allowed values in lower case.
- `SCHEMA` uses only features from the "Supported" column in lesson section 3.5. Think about what that means for the "greater than 0" and "at most 120 characters" rules, and where those rules can still be stated so that the model can read them.
- `OUTPUT_CONFIG` has the documented shape from lesson section 3.2.

### R4. The loop

- Written by hand. No framework, and no SDK helper: use `client.messages.create`, not `parse()`.
- Send `TOOLS` and `OUTPUT_CONFIG` on every request.
- Tool rounds work as in 2.2: every `tool_use` block gets one `tool_result`, all in one `user` message, and a failed tool goes back with `is_error` set to true.
- Decide what to do from `stop_reason` and block `type` only. Check `stop_reason` before you parse anything.
- On `end_turn`, take the first text block and validate it against `TriageResult`. Return the validated object.

### R5. Recovery

When validation fails:

- Keep the model's bad answer in `messages`.
- Append a plain-text `user` message that contains the validation error text and asks for a corrected JSON object.
- Call the model again.
- Allow at most `MAX_REPAIRS` repair attempts in one run. When one more would be needed, raise (R6).

When `stop_reason` is `max_tokens`:

- Do not validate the answer and do not send it to the repair path.
- Do not add the cut-off answer to `messages`.
- Send the same `messages` again with `max_tokens` doubled. Keep the doubled value for the rest of the run.
- Do this at most once per run. A second `max_tokens` stop raises (R6).

### R6. Stopping, and saying why

Every failure is a `RuntimeError`. The start of its message tells the caller what happened.

| What happened | Message starts with | Requests made |
|---|---|---|
| `stop_reason` is `refusal` | `refused` | Stop at once. No repair, no further request. |
| A second `max_tokens` stop | `cut off` | — |
| Validation still fails when the repairs are used up | `invalid` | `MAX_REPAIRS + 1` final answers were tried. The original `ValidationError` stays attached (`raise ... from ...`). |
| `MAX_TURNS` requests made without a valid answer | `stopped` | Never more than `MAX_TURNS`. |
| Any other stop reason | `stopped`, and the message names the stop reason | Stop at once. |

`MAX_TURNS` counts every request to the model: tool rounds, repairs and the `max_tokens` retry.

### R7. The task text

Write a function or a constant that turns a report ID into the task text. The text must tell the model to read the report with the tools before answering, and must state these rules:

- `severity` is `high` for more than 100 affected users, `medium` for 10 to 100, `low` for fewer than 10.
- `affected_users` is the number from the tracker.
- `is_duplicate` is true only if an older report (a lower number) in the same component describes the same problem.
- `summary` is one sentence of at most 120 characters.

You do not need to tell the model to answer in JSON. Ask yourself why.

---

## Constraints

- Only the Python standard library, `anthropic` and `pydantic`.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- Do not ask the model for its reasoning or step-by-step thinking as a field.
- Do not change `tracker_tools.py`.
- Use `tool_choice` at its default.
- Use the model ID `claude-sonnet-5-5`, as in the lab's agent.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It is a scripted stand-in for the Anthropic client. It returns the responses you give it, in order, and records what you sent. It copies two API rules: every `tool_use` block must be answered by a `tool_result` block in the next message, and the conversation must end with a user message. It checks much less than the real API does. In particular it does not check your schema.

It is a longer version of the 2.2 file with the same name. Do not reuse the 2.2 file.

```python
"""Scripted stand-in for the Anthropic client. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace


class SimulatedAPIError(Exception):
    """Stands in for an error the real API, or a real bill, would give you."""


def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks))


def reply_when(keyword, then, otherwise):
    """A scripted step that reads the latest message before it answers."""
    def choose(messages):
        latest = messages[-1]["content"]
        if isinstance(latest, str) and keyword in latest:
            return then
        return otherwise
    return choose


class FakeMessages:
    def __init__(self, script, repeat_last):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.calls = 0
        self.requests = []  # one record per request, in order

    def create(self, **kwargs):
        if self.calls >= 50:
            raise SimulatedAPIError(
                "Simulated runaway: 50 model calls in one run. "
                "With the real API this would still be spending money."
            )
        messages = kwargs["messages"]
        self._check(messages)
        index = self.calls
        if self.repeat_last:
            index = min(index, len(self.script) - 1)
        if index >= len(self.script):
            raise SimulatedAPIError(
                "Script ran out: your loop made more requests than this scenario expects."
            )
        self.requests.append({
            "max_tokens": kwargs.get("max_tokens"),
            "tools": bool(kwargs.get("tools")),
            "output_config": kwargs.get("output_config"),
            "messages": list(messages),  # a snapshot, so later appends do not change it
        })
        self.calls += 1
        step = self.script[index]
        return step(messages) if callable(step) else step

    def _check(self, messages):
        if messages[-1]["role"] != "user":
            raise SimulatedAPIError(
                "Simulated 400: the conversation must end with a user message."
            )
        for position, message in enumerate(messages):
            if message["role"] not in ("user", "assistant"):
                raise SimulatedAPIError(
                    f"Simulated 400: there is no role {message['role']!r}"
                )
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
                raise SimulatedAPIError(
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
"""Offline checks for triage_report.py. No API calls, no cost."""
import json

from pydantic import ValidationError

import triage_report as agent
from fake_client import FakeClient, call, reply, text

GET = "tracker_get_report"
LIST = "tracker_list_component_reports"
FIELDS = {"report_id", "severity", "affected_users", "is_duplicate", "summary"}
GOOD = {"report_id": "BUG-101", "severity": "high", "affected_users": 340,
        "is_duplicate": False, "summary": "Pay button does nothing on mobile."}


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def answer(**changes):
    """A final answer from the scripted model: GOOD with some fields changed."""
    return reply("end_turn", text(json.dumps({**GOOD, **changes})))


def rejected(data):
    try:
        agent.TriageResult.model_validate_json(json.dumps(data))
    except ValidationError:
        return True
    return False


def run(script, repeat_last=False):
    fake = FakeClient(script, repeat_last)
    try:
        return agent.run_agent("scripted task", fake), None, fake.messages
    except RuntimeError as exc:
        return None, exc, fake.messages


def failed_with(error, prefix):
    return error is not None and str(error).startswith(prefix)


# --- Check 1: the data model and the schema ---
good = agent.TriageResult.model_validate_json(json.dumps(GOOD))
check("1a accepts a good answer", good.affected_users == 340)
check("1b rejects affected_users of 0", rejected({**GOOD, "affected_users": 0}))
check("1c rejects a summary of 121 characters", rejected({**GOOD, "summary": "x" * 121}))
check("1d rejects an unknown severity", rejected({**GOOD, "severity": "urgent"}))
check("1e rejects a missing field",
      rejected({k: v for k, v in GOOD.items() if k != "is_duplicate"}))
check("1f rejects an extra field", rejected({**GOOD, "priority": 1}))
try:
    high = agent.TriageResult.model_validate_json(json.dumps({**GOOD, "severity": "High"}))
    check("1g accepts 'High' and stores 'high'", high.severity == "high")
except ValidationError:
    check("1g accepts 'High' and stores 'high'", False)

schema = agent.SCHEMA
check("1h schema is an object with additionalProperties false",
      schema.get("type") == "object" and schema.get("additionalProperties") is False)
check("1i properties and required both hold exactly the five fields",
      set(schema.get("properties", {})) == FIELDS and set(schema.get("required", [])) == FIELDS)
check("1j severity lists the three lower-case values",
      sorted(schema["properties"]["severity"].get("enum", [])) == ["high", "low", "medium"])
dumped = json.dumps(schema)
unsupported = ["minimum", "maximum", "multipleOf", "minLength", "maxLength", "oneOf"]
check("1k schema has none of the unsupported keywords",
      not any(f'"{word}":' in dumped for word in unsupported))
check("1l OUTPUT_CONFIG has the documented shape",
      agent.OUTPUT_CONFIG == {"format": {"type": "json_schema", "schema": schema}})

# --- Check 2: the loop, against scripted responses ---
# 2a: two tool calls in one turn, then a good answer
result, error, fake = run([
    reply("tool_use", text("Reading the report."),
          call("toolu_1", GET, report_id="BUG-101"),
          call("toolu_2", LIST, component="checkout")),
    answer(),
])
check("2a returns a TriageResult, not a string or a dict",
      isinstance(result, agent.TriageResult))
check("2a made exactly 2 requests", fake.calls == 2)
check("2a sent tools and OUTPUT_CONFIG on every request",
      all(r["tools"] and r["output_config"] == agent.OUTPUT_CONFIG for r in fake.requests))
check("2a two tool_use blocks got two tool_results in one message",
      fake.calls == 2 and len(fake.requests[1]["messages"]) == 3
      and len(fake.requests[1]["messages"][2]["content"]) == 2)

# 2b: a tool call that fails
result, error, fake = run([
    reply("tool_use", call("toolu_1", GET, report_id="BUG-999")),
    answer(),
])
block = fake.requests[1]["messages"][2]["content"][0] if fake.calls == 2 else {}
check("2b a failed tool went back as is_error, and the run still returned a result",
      isinstance(result, agent.TriageResult) and block.get("is_error") is True
      and block.get("tool_use_id") == "toolu_1")

# 2c: one answer breaks a business rule, the next one is good
result, error, fake = run([
    reply("tool_use", call("toolu_1", GET, report_id="BUG-101")),
    answer(affected_users=0),
    answer(),
])
last = fake.requests[2]["messages"] if fake.calls == 3 else []
check("2c recovered: a valid result after one repair",
      isinstance(result, agent.TriageResult) and result.affected_users == 340)
check("2c made exactly 3 requests", fake.calls == 3)
check("2c kept the bad answer, then added a user message",
      len(last) == 5 and last[3]["role"] == "assistant" and last[4]["role"] == "user")
check("2c the repair message names the failing field",
      len(last) == 5 and isinstance(last[4]["content"], str)
      and "affected_users" in last[4]["content"])

# 2d: every answer breaks a rule
result, error, fake = run([answer(summary="x" * 121)], repeat_last=True)
check("2d gave up after MAX_REPAIRS repairs", fake.calls == agent.MAX_REPAIRS + 1)
check("2d raised RuntimeError starting with 'invalid'", failed_with(error, "invalid"))
check("2d kept the ValidationError attached",
      isinstance(getattr(error, "__cause__", None), ValidationError))

# 2e: a refusal
result, error, fake = run([reply("refusal", text("I can't help with that."))],
                          repeat_last=True)
check("2e a refusal stops after 1 request, with no repair", fake.calls == 1)
check("2e raised RuntimeError starting with 'refused'", failed_with(error, "refused"))

# 2f: a cut-off answer, then a good one
result, error, fake = run([reply("max_tokens", text('{"report_id": "BUG-1')), answer()])
check("2f retried a cut-off answer and returned a result",
      isinstance(result, agent.TriageResult) and fake.calls == 2)
check("2f the retry doubled max_tokens",
      fake.calls == 2 and fake.requests[0]["max_tokens"] is not None
      and fake.requests[1]["max_tokens"] == 2 * fake.requests[0]["max_tokens"])
check("2f the cut-off answer was not added to messages",
      fake.calls == 2 and len(fake.requests[1]["messages"]) == 1)

# 2g: cut off every time
result, error, fake = run([reply("max_tokens", text('{"rep'))], repeat_last=True)
check("2g only one max_tokens retry", fake.calls == 2)
check("2g raised RuntimeError starting with 'cut off'", failed_with(error, "cut off"))

# 2h: a model that never stops asking for tools
result, error, fake = run([reply("tool_use", call("toolu_1", GET, report_id="BUG-101"))],
                          repeat_last=True)
check("2h stopped at MAX_TURNS requests", fake.calls == agent.MAX_TURNS)
check("2h raised RuntimeError starting with 'stopped'", failed_with(error, "stopped"))

# 2i: the enum value comes back with different capitals
result, error, fake = run([answer(severity="High")], repeat_last=True)
check("2i 'High' is accepted as 'high' with no repair request",
      isinstance(result, agent.TriageResult) and result.severity == "high"
      and fake.calls == 1)

# 2j: a stop reason the loop does not expect
result, error, fake = run([reply("stop_sequence", text("{"))], repeat_last=True)
check("2j an unexpected stop reason stops after 1 request",
      fake.calls == 1 and failed_with(error, "stopped"))
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. There are 35 lines. If the script crashes instead, read the last line of the traceback:

- `ValidationError` at line `good = ...` means your model rejects the good answer.
- `SimulatedAPIError: Simulated 400: tool_use ids ...` means a `tool_use` block did not get its `tool_result`.
- `SimulatedAPIError: Simulated 400: the conversation must end with a user message` means you sent a request whose last message is from the assistant.
- `SimulatedAPIError: Script ran out ...` means your loop made more requests than the scenario allows.
- `SimulatedAPIError: Simulated runaway ...` means nothing stopped your loop.
- Any other exception that is not a `RuntimeError` escaped from `run_agent`. Every failure in R6 must be a `RuntimeError`.

### Check 3 — three real runs (small cost)

The fake client does not check your schema. The real API does. Run each command and compare. The wording of `summary` will differ from run to run. The facts should not.

```bash
python triage_report.py BUG-101
```

Expected: the last line is one JSON object with `"report_id": "BUG-101"`, `"severity": "high"`, `"affected_users": 340`, `"is_duplicate": false`, and a `summary` of at most 120 characters. If you print a trace, it shows at least a `tracker_get_report` call.

```bash
python triage_report.py BUG-103
```

Expected: `"severity": "medium"`, `"affected_users": 12`. `is_duplicate` should be `true`, because BUG-101 is older, is in the same component and describes the same problem. This field is the model's judgement. If it is `false`, check whether the model called `tracker_list_component_reports`, and look at your task text before you look at your loop.

```bash
python triage_report.py BUG-102
```

Expected: `"severity": "low"`, `"affected_users": 1`, `"is_duplicate": false`.

If a run ends with a 400 error and a traceback, read the details. The most likely cause is a schema feature that is not supported. API errors are not handled in this exercise. That is topic 2.4.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `triage_report.py`. Topics 6.4 and 9.1 build on a loop that returns checked data.
