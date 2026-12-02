Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.3 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the request checker for `schedule_test_run`

### A.1 Reference `run_request.py`

```python
"""Request checker for schedule_test_run. Learning prototype, not production."""
import json

from jsonschema import Draft202012Validator

# Note for R5: write what YOUR machine did in lab step 9. A code check on
# jsonschema 4.26.0 recorded that {"retries": true} was rejected by the "integer"
# rule. If yours accepts it instead, the code that receives `data` must not
# assume retries is a plain int.
SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "suite": {"type": "string", "maxLength": 40, "pattern": "^[a-z0-9_]+$"},
        "environment": {"enum": ["dev", "staging", "prod"]},
        "browsers": {
            "type": "array",
            "items": {"enum": ["chromium", "firefox", "webkit"]},
            "minItems": 1,
            "maxItems": 3,
            "uniqueItems": True,
        },
        "retries": {"type": "integer", "minimum": 0, "maximum": 3},
        "timeout_minutes": {
            "type": "integer",
            "minimum": 5,
            "maximum": 120,
            "multipleOf": 5,
        },
        "owner": {"type": ["string", "null"]},
    },
    "required": ["suite", "environment", "browsers"],
    "additionalProperties": False,
}

Draft202012Validator.check_schema(SCHEMA)     # a broken schema stops the import
_VALIDATOR = Draft202012Validator(SCHEMA)     # built once, reused for every call


def validate_request(text):
    """Check one piece of request text through both layers."""
    if not isinstance(text, str):
        raise TypeError(
            f"validate_request needs JSON text (a str), got {type(text).__name__}. "
            "Pass the text itself, not an already-parsed object."
        )

    # Layer 1: is it JSON at all?
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        return {
            "ok": False,
            "layer": "parse",
            "errors": [{"message": exc.msg, "line": exc.lineno, "column": exc.colno}],
        }

    # Layer 2: does it have the shape the function needs?
    errors = sorted(_VALIDATOR.iter_errors(data), key=str)
    if errors:
        return {
            "ok": False,
            "layer": "schema",
            "errors": [
                {"path": list(e.path), "keyword": e.validator, "message": e.message}
                for e in errors
            ],
        }

    return {"ok": True, "data": data}
```

Fill in the R5 comment with what you saw on your own machine. The code check on 4.26.0 saw `true` rejected as an integer, but your note must come from your run.

### A.2 Reference `test_run_request.py` (shortened)

One test per keyword is required. This shows the pattern for six of them. Yours needs all of them.

```python
import json

from run_request import validate_request


def make(**changes):
    base = {"suite": "smoke", "environment": "staging", "browsers": ["chromium"]}
    base.update(changes)
    return json.dumps(base)


def pairs(result):
    return {(e["keyword"], tuple(e["path"])) for e in result["errors"]}


def test_compulsory_inputs_only():
    result = validate_request(make())
    assert result["ok"] is True
    assert result["data"]["suite"] == "smoke"


def test_every_input():
    result = validate_request(make(retries=2, timeout_minutes=45, owner=None))
    assert result["ok"] is True


def test_cut_off_text_is_a_parse_failure():
    result = validate_request('{"suite": "smoke", ')
    assert result["ok"] is False
    assert result["layer"] == "parse"


def test_required():
    result = validate_request("{}")
    assert ("required", ()) in pairs(result)


def test_additional_properties():
    result = validate_request(make(retrys=2))
    assert ("additionalProperties", ()) in pairs(result)


def test_enum():
    result = validate_request(make(environment="production"))
    assert ("enum", ("environment",)) in pairs(result)


def test_pattern_is_anchored():
    result = validate_request(make(suite="smoke tests"))
    assert ("pattern", ("suite",)) in pairs(result)


def test_multiple_of():
    result = validate_request(make(timeout_minutes=12))
    assert ("multipleOf", ("timeout_minutes",)) in pairs(result)


def test_items_reports_the_position():
    result = validate_request(make(browsers=["chromium", "safari"]))
    assert ("enum", ("browsers", 1)) in pairs(result)


def test_three_faults_are_all_reported():
    result = validate_request(make(environment="qa", retries=9, retrys=1))
    assert {("enum", ("environment",)), ("maximum", ("retries",)),
            ("additionalProperties", ())} <= pairs(result)
```

The keywords still to cover in your own file: `type` (at the top level and on a property), `maxLength`, `minItems`, `maxItems`, `uniqueItems`, `minimum`.

### A.3 Expected output of `check_request.py`

Every line starts with `PASS`. The last line reads `38 of 38 checks passed` (3 schema checks, 5 good requests, 22 single-rule cases, 4 multi-rule checks, 3 parse cases, 1 type check). If your total differs but every line says `PASS`, trust the lines: the count here was made by hand.

### A.4 The reasoning for each decision

**`$schema` is the literal draft 2020-12 URL.** It pins the dialect. Drafts differ, so a schema with no `$schema` can mean something else to another tool. The lesson uses the literal URL; the reference code in `resources.md` reaches the same value through `Draft202012Validator.META_SCHEMA["$id"]`. Either is fine.

**`"type": "object"` at the top.** Without it, a request that is an array or `null` would pass, because `properties` and `required` say nothing about values that are not objects. Checks 3u and 3v prove the rule is there.

**`suite` has `type`, `maxLength` and an anchored `pattern`.** The table gave the expression `[a-z0-9_]+`. Unanchored, it matches anywhere, so `"smoke tests"` would pass because `smoke` matches. `^` and `$` make it cover the whole string. The `+` already demands at least one character, so no `minLength` is needed. Adding `"minLength": 1` is not wrong; an empty string then reports two errors where this answer reports one.

**`environment` and the browser names use `enum` with no `type`.** The lesson's own schema does the same for `units`. An `enum` of strings already rejects everything that is not one of those strings. Adding `"type": "string"` is also fine. A wrong-typed value then reports two errors.

**`browsers` needs four keywords.** `items` checks each element. `minItems` is needed because an empty array passes `items`: there is no element to fail. `maxItems` and `uniqueItems` express "at most 3" and "no repeats". With only three allowed names and `uniqueItems`, more than three is already impossible, but `maxItems` states the limit plainly and gives the caller a clearer error.

**`retries` and `timeout_minutes` use `integer`.** `1.0` is accepted, because a number with a zero fractional part counts as an integer. That is the rule, and check 2e expects it. Do not write Python code to "fix" it. `"2"` is rejected: a schema does not convert types.

**`minimum` and `maximum`, not the exclusive forms.** The table says "both ends included". `minimum` and `maximum` are inclusive.

**`multipleOf: 5` for the steps.** With `minimum: 5` it allows 5, 10, 15 and so on up to 120.

**`owner` is `{"type": ["string", "null"]}`.** The table says `null` is allowed on purpose. A plain `"type": "string"` would reject `null`, because `null` is not the same as absent. `owner` is not in `required`, so leaving it out is also valid.

**`required` lists three names.** `properties` alone makes nothing compulsory. Without `required`, `{}` would be a valid request.

**`additionalProperties` is `False`.** The default allows extras, so a typo such as `retrys` would be accepted and the real `retries` would silently take its default. This is the content team's advice for schemas that guard a function.

**`check_schema` and the validator sit at module level.** They run once, at import. A mistake in the schema stops the program at start-up with `SchemaError` (check 3). Building the validator once also avoids repeating that work on every request. This is why the constraints forbid the one-line `jsonschema.validate(instance, schema)` shortcut: it re-checks the schema on each call and raises on a problem rather than listing every error.

**The `TypeError` comes first.** A caller who passes a dictionary has mixed up JSON text and parsed data. That is a fault in the calling code, not bad input from outside, so it is raised, not returned as a result. Without the check, the caller would get a less clear `TypeError` from inside `json.loads`.

**Layer 1 and layer 2 return different `layer` values.** "Could not parse" and "parsed but invalid" have different causes and different fixes. A caller, or a log reader, can tell them apart without reading the message.

**`iter_errors`, sorted with `key=str`.** `iter_errors` yields every error, so the caller can fix everything in one go. The sort gives a stable order, as in reference sample B.

**The result holds `path`, `keyword` and `message` as plain data.** `list(e.path)` turns the location into a list, which is `[]` at the top level. `e.validator` is the keyword that failed. Plain lists and strings can be passed to `json.dumps` and logged. Tests assert on `keyword` and `path`, which are stable, and never on message wording.

### A.5 Known limits of this answer

These are outside this topic, or are limits of schemas in general. Do not fix them now.

- The schema checks shape, not truth. It cannot say that a suite named `smoke` exists, or that the caller may run tests on `prod`. Those rules need code.
- `owner` accepts any string, including an empty one.
- Whether `{"retries": true}` passes depends on your install. Test it (lab step 9); the 4.26.0 code check saw it rejected.
- `message` can contain the rejected value. Think before you write every message to a log.
- Python's `json.loads` accepts `NaN` and `Infinity` by default. The lesson says `parse_constant` can reject them, but does not show how, so this answer does not use it.
- There is no limit on the size of the text passed in.

---

## Part A2 — Exercise Part B: the batch checker (added 2026-11, deepening)

Not run by the content team. The kit's expected result below is reasoned by hand from the lesson's rules. The three behaviours the lesson says were not verified on python-jsonschema (`dependentRequired`, `if` / `then`, `$ref` resolution) are the ones to watch if a kit line fails.

### A2.1 Reference `batch_checker.py`

```python
"""Batch request checker. Learning prototype, not production."""
import json

from jsonschema import Draft202012Validator
from pydantic_core import from_json

LINE_SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$defs": {
        "name": {"type": "string", "maxLength": 40, "pattern": "^[a-z0-9_]+$"},
        "email_notice": {
            "type": "object",
            "properties": {
                "channel": {"const": "email"},
                "address": {"type": "string", "minLength": 3},
            },
            "required": ["channel", "address"],
            "additionalProperties": False,
        },
        "chat_notice": {
            "type": "object",
            "properties": {
                "channel": {"const": "chat"},
                "room": {"$ref": "#/$defs/name"},
            },
            "required": ["channel", "room"],
            "additionalProperties": False,
        },
    },
    "type": "object",
    "properties": {
        "suite": {"$ref": "#/$defs/name", "description": "Name of the test suite to run."},
        "after_suite": {"$ref": "#/$defs/name", "description": "Optional suite that must run first."},
        "environment": {"enum": ["dev", "staging", "prod"],
                        "description": "Where to run. prod requires an owner."},
        "retries": {"type": "integer", "minimum": 0, "maximum": 3},
        "retry_delay_seconds": {"type": "integer", "minimum": 1, "maximum": 300},
        "owner": {"type": ["string", "null"]},
        "notify": {
            "anyOf": [{"$ref": "#/$defs/email_notice"}, {"$ref": "#/$defs/chat_notice"}],
            "description": "Optional notification: an email or a chat room.",
        },
    },
    "required": ["suite", "environment"],
    "additionalProperties": False,
    "dependentRequired": {"retry_delay_seconds": ["retries"]},
    "if": {"properties": {"environment": {"const": "prod"}}, "required": ["environment"]},
    "then": {
        "required": ["owner"],
        "properties": {"owner": {"type": "string", "minLength": 1}},
    },
}

Draft202012Validator.check_schema(LINE_SCHEMA)
_VALIDATOR = Draft202012Validator(LINE_SCHEMA)


class DuplicateKey(ValueError):
    pass


def _no_duplicates(pairs):
    seen = set()
    for key, _ in pairs:
        if key in seen:
            raise DuplicateKey(f"duplicate key {key!r}")
        seen.add(key)
    return dict(pairs)


def validate_line(text):
    if not isinstance(text, str):
        raise TypeError(
            f"validate_line needs JSON text (a str), got {type(text).__name__}. "
            "Pass the text itself, not an already-parsed object."
        )
    try:
        data = json.loads(text, object_pairs_hook=_no_duplicates)
    except json.JSONDecodeError as exc:
        return {"ok": False, "layer": "parse",
                "errors": [{"message": exc.msg, "line": exc.lineno, "column": exc.colno}]}
    except DuplicateKey as exc:
        return {"ok": False, "layer": "parse", "errors": [{"message": str(exc)}]}

    errors = sorted(_VALIDATOR.iter_errors(data), key=str)
    if errors:
        return {"ok": False, "layer": "schema",
                "errors": [{"path": list(e.path), "keyword": e.validator, "message": e.message}
                           for e in errors]}
    return {"ok": True, "data": data}


def run_batch(path):
    total = valid = 0
    invalid = []
    with open(path, encoding="utf-8") as fp:
        for number, raw in enumerate(fp, start=1):
            total += 1
            result = validate_line(raw.rstrip("\r\n"))
            if result["ok"]:
                valid += 1
            else:
                invalid.append({"line": number, "layer": result["layer"],
                                "errors": result["errors"]})
    return {"total": total, "valid": valid, "invalid": invalid}


def handle_stream(chunks):
    raw = "".join(chunks)                      # join once, then check once
    result = validate_line(raw)
    if result["ok"]:
        return {"is_error": False, "content": result["data"]}
    if result["layer"] == "parse":
        return {"is_error": True, "content": {"INVALID_JSON": raw}}
    return {"is_error": True, "content": {"errors": result["errors"]}}


def preview(chunks):
    try:
        return from_json("".join(chunks), allow_partial=True)
    except ValueError:
        return None
```

### A2.2 Reference tests (shortened)

```python
import json

from batch_checker import run_batch, validate_line


def line(**changes):
    base = {"suite": "smoke", "environment": "dev"}
    base.update(changes)
    return json.dumps(base)


def pairs(result):
    return {(e["keyword"], tuple(e["path"])) for e in result["errors"]}


def test_email_and_chat_shapes_are_valid():
    assert validate_line(line(notify={"channel": "email", "address": "qa@example.com"}))["ok"]
    assert validate_line(line(notify={"channel": "chat", "room": "qa_room"}))["ok"]


def test_shared_name_rule_applies_to_after_suite():
    assert ("pattern", ("after_suite",)) in pairs(validate_line(line(after_suite="Not Valid")))


def test_anyof_failure_is_reported_at_notify():
    assert ("anyOf", ("notify",)) in pairs(validate_line(line(notify={"channel": "sms"})))


def test_prod_needs_a_real_owner():
    assert ("required", ()) in pairs(validate_line(line(environment="prod")))
    assert ("type", ("owner",)) in pairs(validate_line(line(environment="prod", owner=None)))
    assert validate_line(line(environment="prod", owner="qa-team"))["ok"]


def test_missing_environment_reports_only_required():
    result = validate_line('{"suite": "smoke"}')
    assert {e["keyword"] for e in result["errors"]} == {"required"}


def test_dependent_required():
    assert ("dependentRequired", ()) in pairs(validate_line(line(retry_delay_seconds=10)))


def test_duplicate_key_is_layer_one():
    assert validate_line('{"suite": "a", "suite": "b", "environment": "dev"}')["layer"] == "parse"


def test_batch_with_blank_line(tmp_path):
    path = tmp_path / "b.jsonl"
    path.write_text(line() + "\n\n" + line() + "\n", encoding="utf-8")
    summary = run_batch(str(path))
    assert summary["total"] == 3 and summary["valid"] == 2
    assert summary["invalid"][0]["line"] == 2
```

Keywords still to cover in your own file: `maxLength`, `const` (through the failing `notify` shapes), `additionalProperties` (line and both notices), `minimum`, `maximum`, `minLength`, `enum`, `type` and `required` at top level.

### A2.3 Expected output of `check_batch.py`

Every line starts with `PASS` and the last line reports that all checks passed. The total was not hand-counted here: trust the lines.

### A2.4 The reasoning for each decision

**The name rule lives once, in `$defs`.** `suite`, `after_suite` and the chat `room` all point at it with `$ref`. Change the rule once and all three change (lesson 3.6). The kit's `1d` check counts the word `pattern` to catch copies. The `description` sits next to the `$ref` on `suite` and `after_suite`. The lesson says sibling keywords are ignored in Drafts 4 to 7 only, which is one more reason `$schema` is pinned; it does not spell out the 2020-12 case, so confirm that your `description` here does no harm by running the kit (a wrong `after_suite` must still fail at `after_suite`).

**`anyOf`, with a `const` field in each shape.** The two shapes cannot both match, because `channel` is a different fixed value in each, so `anyOf` gives the same answer as `oneOf` would, and the combining page says to prefer `anyOf` because `oneOf` must check every subschema. `const` is the discriminator: it is what makes the branches mutually exclusive, as in lab step 16. The top-level error from a bad `notify` has the keyword `anyOf` and sits at `["notify"]`. It does not say which branch you meant; the branch-level reasons are in the error's `context` attribute (the errors page lists `context` as sub-errors). That is why a bad `channel` and a missing `address` both report the same keyword.

**`additionalProperties: false` on the line and on each notice.** Each notice is checked as its own object through `$ref`, not combined through `allOf` with another schema, so closing it is safe: nothing else is meant to add properties inside `notify`. At the line level the trap from lesson 3.7 is real. The production rule's `then` mentions `owner`, but `additionalProperties` at the root sees only the root `properties`. So `owner` is declared in the root `properties` too, and `then` adds a stricter rule on top (`required` and a non-empty string). Declared only inside `then`, `owner` would be rejected on a valid production request. Kit check `2c` proves it.

**The `if` carries its own `required`.** Without `"required": ["environment"]`, a missing `environment` makes the `if` valid (omitting a property is valid), so `then` would apply and add a second error about `owner`. Check `4a` demands exactly one error. This is the same reasoning as lab step 18, "if (with required)".

**`prod` with `owner: null` reports `type` at `["owner"]`.** The root rule allows string or null, so it passes. `then` demands a string, so the `type` rule in `then` fails. An empty string fails `minLength` in `then`. The rule that `dev` may use `null` still holds, because `then` applies only to `prod`.

**`dependentRequired`, one way.** `retry_delay_seconds` requires `retries`. A request with `retries` and no delay is valid (kit check `2g`), as on the conditionals page. If the kit lines `3i` fail on your install while the others pass, `dependentRequired` may not be supported the way the page says; the lesson flagged that. Record it.

**`validate_line` uses `object_pairs_hook`.** `json.loads` silently keeps the last of duplicate keys. A checker and a consumer that parse differently could then see different data. The hook refuses duplicates at layer 1, so the object that gets validated is the object that gets used. The hook raises a `ValueError` subclass; `json.JSONDecodeError` is also a `ValueError`, so the two `except` branches are ordered and kept apart. A duplicate key has no line or column, which is why that result carries only `message`.

**`run_batch` reads line by line and keeps going.** Iterating the file does not create an extra line for the final newline. A blank line is a real line, and `json.loads("")` fails at layer 1, as JSON Lines says it should. Each result is checked independently, so a bad line is one entry in `invalid`, not a crash. `rstrip("\r\n")` handles both line endings the format allows.

**`handle_stream` joins once and checks once.** It uses the same `validate_line`, so streamed input and file input follow one set of rules. On a layer 1 failure it returns the raw text under `INVALID_JSON`, the key the docs use. It never runs anything on a half-arrived object. The `is_error` / `content` dictionary is a stand-in; in a real loop you would build the `tool_result` with a JSON library and check `stop_reason` first.

**`preview` is for display only.** `from_json(..., allow_partial=True)` returns what has arrived; the default raises `ValueError` on incomplete JSON, so `None` covers the empty case. Its object output is not documented beyond the array example, so the kit tests only the documented case and a complete text.

### A2.5 Reference `PROVIDER_NOTES.md` (B7)

```text
Supported on the Claude page: $defs/$ref, anyOf, const, enum, required, additionalProperties false.
Unsupported: minimum and maximum (retries, retry_delay_seconds), minLength and maxLength (address, name).
pattern: supported for simple regexes (anchors, classes, quantifiers); ours is simple. Unconfirmed: if/then, dependentRequired (not listed as supported); OpenAI lists them as unsupported.
Send a copy without those rules. Say them in description text ("0 to 3", "name of lower-case letters, digits, underscores").
Keep the full LINE_SCHEMA as the local second step. The prod-needs-owner rule would move to code.
Not confirmed: whether the owner type list counts toward the 16-union limit in my case, and the exact 400 text.
```

(The schema here describes a file line, not a tool. The notes show the method. Provider rules change, so a tiny test request is the only proof.)

---

## Part B — Debug task: the meeting-room booking handler

### B.1 The four faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | Layer 1 is not handled: `json.loads` has no `try` / `except` | `data = json.loads(text)` in `handle_request` | 2 |
| 2 | Extra properties are allowed, because `additionalProperties` is missing | The end of `SCHEMA` | 4 |
| 3 | The `pattern` is not anchored | The `date` line in `SCHEMA` | 8 |
| 4 (added 2026-11, deepening) | The code expects the schema's `default` to fill in a missing `duration_minutes`; validation never does that | `data.get("duration_minutes")` in `handle_request` | 16 |

### B.2 Why each symptom appears

**Symptom 1 — the traceback on a cut-off request.** The text stops in the middle of a string, so it is not JSON. `json.loads` raises `json.JSONDecodeError`. Nothing catches it, so it travels up out of `handle_request` and ends the program. The code handles layer 2 well and forgot that layer 1 exists.

**Symptom 2 — 8 people booked as 2.** `attendes` is a typo for `attendees`. The schema does not declare `attendes`, and by default properties that are not declared are ignored, so validation passes. The real `attendees` is absent, which is also valid because it is optional. `data.get("attendees", 2)` then supplies 2. Every line did what it was written to do. The fault is that the schema does not forbid extras.

**Symptom 3 — the sentence stored as a date.** The pattern `[0-9]{4}-[0-9]{2}-[0-9]{2}` is valid if it matches anywhere in the string. `2026-12-01 or the day after, whichever is free` contains `2026-12-01`, so it passes. The written rule said "and nothing else". The schema did not.

**Symptom 4 (added 2026-11, deepening): the booking with no duration.** The request has no `duration_minutes`, which is valid because it is not in `required`. The schema says `"default": 60`, but the annotations page says `default` is not used to fill in missing values during validation. The data stays `{"room": "birch", "date": "2026-12-02"}`. The handler then calls `data.get("duration_minutes")`, which has no second argument, so it returns `None`, and the booking is stored with `null`. The colleague believed the schema applies the default. Nothing in validation does; your code must.

### B.3 The fixes

Four small changes (the fourth added 2026-11, deepening). Nothing else in the file moves.

**Fix 1 — in `handle_request`, replace the `json.loads` line:**

```python
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        return f"REJECTED: not JSON: {exc.msg} (line {exc.lineno}, column {exc.colno})"
```

**Fix 2 — in `SCHEMA`, add one line after `required`:**

```python
    "required": ["room", "date"],
    "additionalProperties": False,
```

**Fix 3 — in `SCHEMA`, anchor the pattern:**

```python
        "date": {"type": "string", "pattern": "^[0-9]{4}-[0-9]{2}-[0-9]{2}$"},
```

**Fix 4 (added 2026-11, deepening) — in `handle_request`, apply the default in code:**

```python
        data.get("duration_minutes", 60),   # the schema's default is only a hint
```

### B.4 Expected output after the fixes

The exact message wording comes from the library and is not recorded in the brief. The parts shown here are the parts your code controls.

```text
$ python repro.py 0
BOOKED: {"room": "birch", "date": "2026-12-01", "attendees": 4, "equipment": ["projector"], "duration_minutes": 45}
bookings stored: 1

$ python repro.py 1
REJECTED: not JSON: <message> (line 1, column <number>)
bookings stored: 0

$ python repro.py 2
REJECTED: <location> [additionalProperties] <message>
bookings stored: 0

$ python repro.py 3
REJECTED: <location> [pattern] <message>
bookings stored: 0

$ python repro.py 4
BOOKED: {"room": "birch", "date": "2026-12-02", "attendees": 2, "equipment": [], "duration_minutes": 60}
bookings stored: 1
```

### B.5 The reasoning for each fix

**Fix 1: catch `json.JSONDecodeError` around `json.loads` only.** The `except` branch returns a rejection in the same style as the others, with `msg`, `lineno` and `colno`, so the sender can see where the text broke. A tempting wrong fix is `except Exception` around the whole function. That would also hide real programming faults, such as a `KeyError` in `book_room`, behind a "not JSON" message. Another is to return an empty dictionary on failure and carry on: validation would then report missing `room` and `date`, which misleads the sender about what went wrong. Keep the two layers apart.

**Fix 2: `"additionalProperties": False`.** The typo is now reported, so the user finds out at once. A tempting wrong fix is to add `"attendees"` to `required`. That would reject this request, but for the wrong reason, and it changes the intended rule that `attendees` may be left out. It also does nothing for a typo in `equipment`. Another wrong fix is to remove the default of 2 in `handle_request`. The default is by design.

**Fix 3: `^` and `$`.** The pattern now has to match the whole string. Adding `"maxLength": 10` would also reject this sentence, and it happens to work here only because the wanted text is itself exactly 10 characters long. It states the rule indirectly, and it stops working the day the pattern changes. Anchoring is the fix that says what the rule means: this, and nothing else.

**Fix 4: `data.get("duration_minutes", 60)`.** The default now lives in code, next to the `attendees` default that is also applied in code. Wrong fixes: removing `"default": 60` from the schema does not make the booking get 60 minutes. Adding `duration_minutes` to `required` changes the written rule that it may be left out. Hoping a different library setting fills defaults in is the original misunderstanding. The `default` and `description` annotations are harmless and useful as documentation (a model or a person reading the schema sees the intent), so leave them. A cleaner design keeps the number 60 in one place, for example a constant that both the schema and the handler use.

**What was not a fault.**

- `room` has `enum` and no `type`. The lesson's schema does the same. The `enum` rejects everything else.
- `attendees` and `equipment` are not in `required`. The written rules say both may be left out.
- `data.get("attendees", 2)` is the stated design.
- `check_schema` is called, the validator is built once, `$schema` is present, and `iter_errors` reports every error.
- `equipment` has no `minItems`. An empty list is a sensible "no equipment".

If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 The extra question: is `2026-99-99` a fifth fault?

After the fixes, `2026-99-99` is still booked. It is not one of the planted faults, and it is not a mistake in the pattern as specified: the written rule was about the form of the text, "four digits, a hyphen, two digits, a hyphen, two digits". This is the lesson's limit "a schema checks shape, not truth". The pattern says what a date looks like. It cannot say that month 99 does not exist. A real handler would check that in code after validation, before calling `book_room`. Noticing this and naming it as a limit, without calling it a bug in the schema, is the right answer.

### B.7 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all five scenarios give the outputs in the table in `debug.md`, scenario 0 is unchanged, and the intended rules are the same as before.
