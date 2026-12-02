Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the bug-report triage agent

### A.1 Reference `triage_report.py`

```python
"""Bug-report triage agent that returns validated data. Learning prototype, not production."""
import json
import sys
from typing import Literal

import anthropic
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from tracker_tools import TOOLS, run_tool

MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 1024   # starting output limit; doubled once if an answer is cut off
MAX_TURNS = 8       # hard stop: most requests to the model in one run
MAX_REPAIRS = 2     # hard stop: most repair attempts in one run


class TriageResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    report_id: str
    severity: Literal["low", "medium", "high"]
    affected_users: int = Field(gt=0)
    is_duplicate: bool
    summary: str = Field(max_length=120)

    @field_validator("severity", mode="before")
    @classmethod
    def lower_case_severity(cls, value):
        if isinstance(value, str):
            return value.lower()
        return value


SCHEMA = {
    "type": "object",
    "properties": {
        "report_id": {"type": "string"},
        "severity": {"type": "string", "enum": ["low", "medium", "high"]},
        "affected_users": {
            "type": "integer",
            "description": "Number of affected users from the tracker. Must be greater than 0.",
        },
        "is_duplicate": {"type": "boolean"},
        "summary": {
            "type": "string",
            "description": "One sentence. Must be at most 120 characters.",
        },
    },
    "required": ["report_id", "severity", "affected_users", "is_duplicate", "summary"],
    "additionalProperties": False,
}
OUTPUT_CONFIG = {"format": {"type": "json_schema", "schema": SCHEMA}}


def build_task(report_id):
    return (
        f"Triage bug report {report_id}. Read it with the tools before you answer. "
        "Rules: severity is high for more than 100 affected users, medium for 10 to "
        "100, low for fewer than 10. affected_users is the number from the tracker. "
        "is_duplicate is true only if an older report (a lower number) in the same "
        "component describes the same problem. summary is one sentence of at most "
        "120 characters."
    )


def run_all_tools(response, turn):
    results = []
    for block in response.content:
        if block.type != "tool_use":
            continue
        print(f"[turn {turn}] {block.name} {json.dumps(block.input)}", file=sys.stderr)
        try:
            out = json.dumps(run_tool(block.name, block.input))
            results.append({"type": "tool_result", "tool_use_id": block.id,
                            "content": out})
        except Exception as exc:
            results.append({"type": "tool_result", "tool_use_id": block.id,
                            "content": str(exc), "is_error": True})
    return results


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    max_tokens = MAX_TOKENS
    retried_for_length = False
    repairs = 0

    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=max_tokens, tools=TOOLS,
            messages=messages, output_config=OUTPUT_CONFIG,
        )

        # 1. Stop reasons that are not an answer. Checked before anything is parsed.
        if response.stop_reason == "max_tokens":
            if retried_for_length:
                raise RuntimeError(
                    f"cut off: max_tokens reached again at a limit of {max_tokens}")
            retried_for_length = True
            max_tokens = max_tokens * 2
            print(f"[turn {turn}] cut off, retrying with max_tokens={max_tokens}",
                  file=sys.stderr)
            continue  # same messages: the cut-off response is not appended
        if response.stop_reason == "refusal":
            raise RuntimeError("refused: the model declined this request")

        # 2. Every branch below needs the assistant message in the list.
        messages.append({"role": "assistant", "content": response.content})

        if response.stop_reason == "tool_use":
            messages.append({"role": "user", "content": run_all_tools(response, turn)})
            continue
        if response.stop_reason != "end_turn":
            raise RuntimeError(f"stopped: unexpected stop_reason={response.stop_reason}")

        # 3. A finished answer. Validate it, and repair if it does not pass.
        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            return TriageResult.model_validate_json(text)
        except ValidationError as exc:
            repairs += 1
            if repairs > MAX_REPAIRS:
                raise RuntimeError(
                    f"invalid: still failing validation after {MAX_REPAIRS} repairs"
                ) from exc
            print(f"[turn {turn}] validation failed, repair {repairs} of {MAX_REPAIRS}",
                  file=sys.stderr)
            messages.append({"role": "user", "content":
                f"Your answer failed validation:\n{exc}\n"
                "Return a corrected JSON object only."})

    raise RuntimeError(f"stopped: reached MAX_TURNS={MAX_TURNS} without a valid answer")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python triage_report.py BUG-101")
    try:
        result = run_agent(build_task(sys.argv[1]), anthropic.Anthropic())
    except RuntimeError as exc:
        raise SystemExit(f"No result: {exc}")
    print(result.model_dump_json())
```

Source note: this topic's `resources.md` lists only the Pydantic models page. It does not confirm `mode="before"`, `Field(max_length=...)`, or the `field_validator` import line. `extra="forbid"` and `field_validator` come from topic 1.2. Check the Pydantic validators and fields pages for the `mode="before"` and `max_length` forms before you rely on them. If your installed version rejects one, your own check script (`check_offline.py`) will show it.

### A.2 Expected output of `check_offline.py`

Every line starts with `PASS`. There are 35 lines: 1a to 1l (12), then 2a four times, 2b once, 2c four times, 2d three times, 2e twice, 2f three times, 2g twice, 2h twice, 2i and 2j. During check 2 you also see the agent's `[turn N] ...` trace lines mixed in between the `PASS` lines. That is expected.

### A.3 The reasoning for each decision

**The data model**

**`ConfigDict(extra="forbid")`.** The default for extra input is `'ignore'`, which drops it silently (topic 1.2). An answer with an unknown field means the model and the code disagree about the shape. That should be an error, not a silent drop. It also matches `additionalProperties: False` in the schema, so both layers say the same thing.

**`severity` is a `Literal` with a `before` validator that lower-cases the input.** The docs say the capitalisation of string `enum` values is not guaranteed, and that the response completes normally when it differs: no error, no special `stop_reason`. A plain `Literal` would reject `"High"`, and the loop would spend a paid repair on an answer that is correct in every way that matters. The validator runs before Pydantic's own check, so `"High"` becomes `"high"` and then passes the `Literal`. `"urgent"` becomes `"urgent"` and still fails. The stored value is always lower case, so no later code needs to think about capitals. The three values do not differ only in capitalisation, which is the other half of the docs' advice.

*Another correct way:* parse the text with `json.loads`, lower-case `data["severity"]` if it is a string, then call `TriageResult.model_validate(data)`. That works, but the rule then lives outside the model, and every caller that validates must remember it.

**`Field(gt=0)` and `Field(max_length=120)` stay in the model.** These are the business rules. The grammar cannot enforce them, because numeric and string length constraints are not in the supported schema subset. The Pydantic check is the only place they are enforced.

**The schema**

**Written by hand, with no `minimum` and no `maxLength`.** An unsupported feature in a raw schema returns a 400. So the schema carries only what the grammar supports: types, the `enum`, `required` and `additionalProperties: False`.

**The two rules are restated in `description`.** This copies what the SDK helper does when it transforms a Pydantic model: it removes the unsupported constraint and adds it to the field's description, so that Claude can still read it as a hint. A hint makes a first-time pass more likely. It enforces nothing. If you left the descriptions out, your answer still passes every check. It would lean on the repair loop more often.

**All five fields are `required`.** Optional parameters count toward the complexity limits (24 in total per request), and a missing field would only become a `missing` validation error later. Requiring everything costs nothing here.

**No field asks for reasoning.** A property that asks for the model's thinking or step-by-step reasoning might lead to a `reasoning_extraction` refusal. `summary` asks for one short sentence about the report.

**Known weakness: the shape is written twice.** `TriageResult` and `SCHEMA` can drift apart. The lesson's production answer is to keep the model as the single source of truth and derive the schema from it. This answer hand-writes the schema, as the lesson's Part 2 does, to keep the raw-schema path in view. Check 1i is a small guard against drift.

**The loop**

**`run_agent` takes the client as an argument.** That makes the loop testable with the scripted fake at no cost. It also means the function never touches the API key.

**`stop_reason` is checked before anything is parsed.** A `refusal` or a `max_tokens` stop is not an ordinary validation error. Asking the model to "fix the JSON" does not help with either. If they reached the validator, the loop would burn both repairs and then report "invalid", which hides the true cause. Checks 2e and 2g prove they never reach the repair path: one request for a refusal, two for a double cut-off.

**The `max_tokens` branch comes before the assistant message is appended.** The exercise says not to add the cut-off answer. The reason to keep to that is simple: a cut-off answer is incomplete, so the retry sends the same `messages` with a higher limit, which is the fix the docs give. (The content team's reading, not from the docs: a request that ends with the appended cut-off answer would end with an assistant message, which may count as prefilling. The docs say only that prefilling is incompatible with JSON outputs. Treat this as a possible extra reason, not a documented one.)

**One retry, doubled, kept for the rest of the run.** One retry bounds the cost. If 2048 tokens are still not enough for a five-field object, something else is wrong, and a clear error is more useful than a third attempt. Keeping the doubled value avoids hitting the same limit again two turns later.

**A refusal raises at once.** It arrives as HTTP 200, you are billed for the tokens generated, and the refusal message takes precedence over the schema. There is nothing to repair and nothing to retry.

**The assistant message is appended once, before the three remaining branches.** The tool branch needs it (2.2 rule: the results must follow the assistant message). The repair branch needs it, so the model sees its own bad answer. Appending once avoids forgetting it in one branch.

**The repair message carries `{exc}`.** One `ValidationError` describes every failing field, with its location, a message and the rejected input. That is exactly what the model needs. "Invalid, try again" gives it nothing to act on, and it may return the same answer (lesson mistake 5). Check 2c looks for the field name in the message.

**The repair message is plain text, in a `user` message, after the kept answer.** The `messages` list for a repair grows by exactly two: the assistant's bad answer, then the user message with the error. Check 2c counts five messages for that reason.

**`repairs > MAX_REPAIRS` and `raise ... from exc`.** With a cap of 2, the first answer and two repaired answers are tried: three requests, which check 2d expects. `from exc` keeps the original `ValidationError` attached, so whoever reads the failure sees which field was still wrong.

**Two caps.** `MAX_TURNS` bounds every request: tool rounds, repairs and the length retry. `MAX_REPAIRS` bounds one specific failure, and stops much sooner. Without the second cap, a rule the model cannot meet would cost eight requests each time.

**Every failure is a `RuntimeError` with a fixed first word.** The caller can tell the four endings apart without reading the wording: `refused`, `cut off`, `invalid`, `stopped`. Success is a `TriageResult`, never a string. A caller cannot mistake a failure for data.

**Trace lines go to standard error.** The script's standard output is then exactly one line of JSON, which another program can read. A trace line on standard output would break that.

**The task text does not say "answer in JSON".** `output_config.format` constrains the answer, and the API adds its own system prompt that describes the format. The task text states the business rules, because nothing else does.

### A.4 Known limits of this answer

Do not fix these now. Know that they are there.

- **A valid shape is not a true answer.** If you pass an unknown ID such as `BUG-999`, the tool returns an error, but the schema gives the model no way to say "this report does not exist". It must still produce five fields, and `affected_users` must be above 0. The result would pass validation and be made up. The lesson's `StandupResult` has a `created` flag and a `reason` for this kind of case. A production schema needs a way to report "not done".
- **Nothing checks the result against the tool data.** The code could compare `result.affected_users` with the tracker's number. It does not.
- **The repair message contains the rejected input.** Here that is the model's own answer, so it is safe to send back. In a real system, think before you log it.
- **API errors are not handled** (a 400 for a bad schema, rate limits). They arrive as exceptions from `client.messages.create`. Topic 2.4 covers them.
- **The tools are not strict.** Tool inputs are not guaranteed to match their schemas. `tracker_tools.run_tool` checks its inputs for that reason.
- **Model and schema are written twice** (see above).

---

## Part B — Debug task: the expense-claim agent

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The answer is parsed with no check of `stop_reason` | `run_agent`: nothing between the `tool_use` branch and `text = next(...)` | 2 |
| 2 | The repair message does not say what was wrong | `run_agent`: `except ValidationError:` and the fixed sentence "That answer was not valid..." | 5 |
| 3 | An enum value is compared with exact case | `route`: `if claim.category == "travel":` | 6 |

### B.2 Why each symptom appears

**Symptom 1 — a refusal reported as "Still invalid".** The loop has one special case, `tool_use`. Every other response is treated as a finished answer and handed to the validator. A refusal's text is not a JSON object, so validation fails. The loop then asks the model to try again, the model refuses again, and after two repairs the run fails with a message about validity. Three requests were paid for and the real reason, `stop_reason: "refusal"`, was never looked at. A cut-off answer (`max_tokens`) takes the same wrong path, which is the second sighting in the bug report.

**Symptom 2 — the same wrong answer three times.** The validator found the fault and described it: the field, the rule and the rejected value. The `except` line does not even keep the exception (`except ValidationError:` with no `as`). The model receives "That answer was not valid" and nothing else. It has no way to know that `amount` was the problem, so it returns what it believes is correct. The colleague's chat test worked because a person supplied the one fact the code threw away.

**Symptom 3 — rail tickets in the general queue.** The schema lists `"travel"`, and the code compares with `"travel"`. The docs say the capitalisation of string `enum` values is not guaranteed, and that such a response completes normally. On some runs the model returns `"Travel"`. `ExpenseClaim.category` is a plain `str`, so validation passes. `"Travel" == "travel"` is false, so the claim falls through to the general queue. Nothing raised, so nothing was logged. It happens "on some runs" because the casing differs per response.

### B.3 The fixed code

Three small changes. The tool, the model class, the schema and `run_all_tools` stay as they were.

```python
def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    repairs = 0
    for _ in range(MAX_TURNS):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS,
            messages=messages, output_config=OUTPUT_CONFIG,
        )
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "tool_use":
            messages.append({"role": "user", "content": run_all_tools(response)})
            continue
        if response.stop_reason != "end_turn":                       # fix 1
            raise RuntimeError(f"No usable answer: stop_reason={response.stop_reason}")
        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            return ExpenseClaim.model_validate_json(text)
        except ValidationError as exc:                               # fix 2
            repairs += 1
            if repairs > MAX_REPAIRS:
                raise RuntimeError(f"Still invalid after {MAX_REPAIRS} repairs") from exc
            messages.append({"role": "user", "content":
                f"Your answer failed validation:\n{exc}\n"           # fix 2
                "Return a corrected JSON object only."})
    raise RuntimeError(f"Stopped after {MAX_TURNS} turns without a valid answer.")


def route(claim):
    """Pick the queue that handles this claim."""
    if claim.category.lower() == "travel":                           # fix 3
        return "travel-desk"
    return "general-queue"
```

### B.4 Expected output after the fix

```text
$ python repro.py 1
FAILED: No usable answer: stop_reason=refusal
requests made: 1

$ python repro.py 2
claim: (an ExpenseClaim for Cafe Lumen with amount 12.0 and category meals)
route: general-queue
requests made: 3

$ python repro.py 3
claim: (an ExpenseClaim for Northline Rail with amount 84.5 and category Travel)
route: travel-desk
requests made: 2
```

The exact text printed for a claim depends on Pydantic. In scenario 2, `general-queue` is correct: a lunch is not travel.

### B.5 The reasoning for each fix

**Fix 1: branch on `stop_reason` before parsing.** One `if` after the tool branch. Only `end_turn` reaches the validator. A refusal or a cut-off answer raises with the real stop reason, after one request. The docs' fix for `max_tokens` is to retry with a higher `max_tokens`. Raising is the smallest correct change here, and it matches the lesson's Part 3. A tempting wrong fix is to raise `MAX_REPAIRS`, or to catch the failure and return `None`. Both keep hiding the cause.

**Fix 2: put the error text in the repair message.** `as exc` keeps the exception, and `{exc}` puts its text into the user message. The model now reads which field failed and why. `from exc` is a small extra: it keeps the original error attached to the final `RuntimeError`. A tempting wrong fix is to hard-code "the amount must be greater than 0". That passes scenario 2 and fails for every other field.

**Fix 3: compare without regard to case.** `.lower()` on the value, as the docs advise. A second correct fix is to normalise once, where the data enters: store `category` in lower case inside the model, as the exercise does for `severity`. Then no comparison anywhere needs to remember the rule. A tempting wrong fix is to change the field to `Literal["travel", "meals", "other"]` and nothing else. `"Travel"` then fails validation, every such run pays for a repair, and the lesson names this as the second way to spot the same mistake.

**What was not a fault.** The repair cap exists and works. The bad answer is kept in `messages` before the repair message. `Field(gt=0)` is in the model and not in the schema, which is right, because the grammar does not support numeric constraints. The schema has `additionalProperties: False`. The tool validates its input and returns errors through `is_error`. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all three scenarios give the outputs in the second table in `debug.md`. In scenario 1 your message may differ from the one above, as long as it names the stop reason and only one request was made.
