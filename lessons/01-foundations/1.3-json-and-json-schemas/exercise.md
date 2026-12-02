Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_request.py`, and `check_batch.py` in Part B) and the outputs stated for them.

# 1.3 Solo exercise — a request checker for `schedule_test_run`

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 75 to 90 minutes.

**Cost:** none. Nothing here calls a paid service. No API key, no account, no environment variables.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). It already has `jsonschema`. Install `pytest` too if it is not there (`pip install pytest`, topic 1.1).

---

## Goal

A team has a function that queues an automated test run:

```python
def schedule_test_run(suite, environment, browsers, retries=1, timeout_minutes=30, owner=None):
    ...
```

Requests for it arrive as JSON text from other programs. Some arrive cut off. Some have the wrong shape. You will write the schema for this function's inputs by hand, and a function that checks one piece of request text through both layers and returns a structured result.

You do not write `schedule_test_run` itself. No test system is touched. All data is synthetic.

---

## The input rules

| Input | Rule | Must be given? |
|---|---|---|
| `suite` | A string of at most 40 characters. Only lower-case letters, digits and underscores, and at least one of them. The expression `[a-z0-9_]+` describes "one or more of those characters". The whole value must match, nothing else. | Yes |
| `environment` | One of `dev`, `staging`, `prod`. | Yes |
| `browsers` | An array of 1 to 3 browser names, with no repeats. Each name is one of `chromium`, `firefox`, `webkit`. | Yes |
| `retries` | A whole number from 0 to 3, both ends included. | No |
| `timeout_minutes` | A whole number from 5 to 120, both ends included, in steps of 5 (5, 10, 15, ...). | No |
| `owner` | A string, or `null` to mean "nobody". | No |

No other inputs are allowed. The whole request must be a JSON object.

---

## Requirements

### R1. Module layout

Create `run_request.py`. It must expose these two names, because the check script imports them.

| Name | What it is |
|---|---|
| `SCHEMA` | The JSON schema for the rules above, written by hand as a Python dictionary. |
| `validate_request(text)` | Checks one piece of request text. Returns a dictionary, as described in R3. |

### R2. The schema

- Written by hand. Do not generate it with Pydantic or any other tool.
- It declares draft 2020-12.
- Every rule in the table is expressed with a schema keyword. Do not write Python `if` statements for a rule that a keyword from the lesson can express.
- The schema itself is checked once, when the module is imported. A mistake in the schema must stop the program at import time.
- The validator is built once, when the module is imported, and reused for every call.

### R3. `validate_request(text)`

It returns one of three dictionaries.

**The text is valid:**

```python
{"ok": True, "data": <the parsed object>}
```

**Layer 1 failed — the text is not JSON:**

```python
{"ok": False, "layer": "parse",
 "errors": [{"message": <str>, "line": <int>, "column": <int>}]}
```

**Layer 2 failed — the text is JSON with the wrong shape:**

```python
{"ok": False, "layer": "schema",
 "errors": [{"path": <list>, "keyword": <str>, "message": <str>}, ...]}
```

- `path` is the error's location in the instance, as a plain list. It is `[]` for a problem at the top level and, for example, `["retries"]` for a problem in that property.
- `keyword` is the schema keyword that failed, for example `"enum"`.
- `message` is the library's readable explanation.
- A schema-layer result lists **every** error, not just the first, in a stable order.
- If `text` is not a `str`, raise `TypeError` with a message that tells the caller to pass JSON text and not an already-parsed object. Do not try to validate it.

### R4. Your own tests

Create `test_run_request.py` with plain `pytest` test functions (topic 1.1). It must hold at least:

- two good cases: one with only the compulsory inputs, one with every input;
- one bad case for **every keyword** you used in `SCHEMA`, each asserting on the `keyword` and `path` of an error, not on the wording of `message`;
- one case for layer 1;
- one case that breaks three rules at once and asserts that all three are reported.

### R5. One observation, written down

In the lab (step 9) you noted whether `true` passes as an integer in your installed version. Add a comment above `SCHEMA` that says what `{"retries": true}` does on your machine and what that means for the code that will receive `data`. This is a note, not a pass condition. Do not write a test that depends on it.

---

## Constraints

- Only the Python standard library, `jsonschema`, and `pytest` for the tests.
- Use `Draft202012Validator`. Do not use the one-line `jsonschema.validate(instance, schema)` shortcut inside `validate_request`.
- Do not use the `format` keyword.
- No secrets, no network, no files other than your own source files.
- Do not make tests depend on the exact wording of an error message, or on which error `best_match` would pick.

---

## How to check it works

### Check 1 — your own tests

```bash
pytest -q
```

**Pass mark:** every test passes, and you can point at one test per keyword in `SCHEMA`.

### Check 2 — the check kit, `check_request.py`

**Do not open or copy this kit until your own `pytest -q` (check 1) passes.** Write your schema and your own tests from the rules table first. The kit is test scaffolding, not part of your answer. Copy it into the same folder as `run_request.py`. It compares the `path` of your errors with what the rules require, and the result's `ok` and `layer`. It never looks at message wording and does not name the keywords. Checking that each rule fails on the right **keyword** is your job in your own tests (R4) and in the rubric.

```python
"""Offline checks for run_request.py. No network, no cost. Test scaffolding only."""
import json

from jsonschema import Draft202012Validator

import run_request as rr

DIALECT = "https://json-schema.org/draft/2020-12/schema"
results = []


def check(label, condition):
    results.append(bool(condition))
    print(("PASS  " if condition else "FAIL  ") + label)


def found(result):
    """The paths in a schema-layer result."""
    return {tuple(e["path"]) for e in result["errors"]}


def request(**changes):
    """A good request with some inputs changed, as JSON text."""
    base = {"suite": "smoke", "environment": "staging", "browsers": ["chromium"]}
    base.update(changes)
    return json.dumps(base)


# --- Check 2.1: the schema itself ---
check("1a SCHEMA declares draft 2020-12", rr.SCHEMA.get("$schema") == DIALECT)
try:
    Draft202012Validator.check_schema(rr.SCHEMA)
    check("1b SCHEMA is a valid schema", True)
except Exception:
    check("1b SCHEMA is a valid schema", False)
check("1c SCHEMA is plain JSON data (survives dumps then loads)",
      json.loads(json.dumps(rr.SCHEMA)) == rr.SCHEMA)

# --- Check 2.2: good requests ---
GOOD = [
    ("2a only the compulsory inputs", request()),
    ("2b every input", request(suite="checkout_v2", environment="prod",
                               browsers=["chromium", "firefox", "webkit"],
                               retries=3, timeout_minutes=120, owner="qa-team")),
    ("2c lowest allowed values, owner null", request(retries=0, timeout_minutes=5, owner=None)),
    ("2d suite of exactly 40 characters", request(suite="a" * 40)),
    ("2e retries written as 1.0",
     '{"suite": "smoke", "environment": "dev", "browsers": ["firefox"], "retries": 1.0}'),
]
for label, text in GOOD:
    result = rr.validate_request(text)
    check(label, result.get("ok") is True and result.get("data") == json.loads(text))

# --- Check 2.3: layer 2, one rule at a time ---
BAD = [
    ("3a suite is a number", request(suite=42), ("suite",)),
    ("3b suite is empty", request(suite=""), ("suite",)),
    ("3c suite has capitals", request(suite="Smoke"), ("suite",)),
    ("3d suite has a space", request(suite="smoke tests"), ("suite",)),
    ("3e suite of 41 characters", request(suite="a" * 41), ("suite",)),
    ("3f environment not in the list", request(environment="production"),
     ("environment",)),
    ("3g browsers is empty", request(browsers=[]), ("browsers",)),
    ("3h four browsers",
     request(browsers=["chromium", "firefox", "webkit", "chromium"]),
     ("browsers",)),
    ("3i a browser repeated", request(browsers=["firefox", "firefox"]), ("browsers",)),
    ("3j an unknown browser", request(browsers=["chromium", "safari"]),
     ("browsers", 1)),
    ("3k browsers is a string", request(browsers="chromium"), ("browsers",)),
    ("3l retries below the range", request(retries=-1), ("retries",)),
    ("3m retries above the range", request(retries=4), ("retries",)),
    ("3n retries sent as a string", request(retries="2"), ("retries",)),
    ("3o retries is a fraction", request(retries=1.5), ("retries",)),
    ("3p timeout below the range", request(timeout_minutes=0), ("timeout_minutes",)),
    ("3q timeout above the range", request(timeout_minutes=125), ("timeout_minutes",)),
    ("3r timeout not a step of 5", request(timeout_minutes=12), ("timeout_minutes",)),
    ("3s owner is a number", request(owner=7), ("owner",)),
    ("3t a misspelt input name", request(retrys=2), ()),
    ("3u the request is an array", '["smoke", "staging"]', ()),
    ("3v the request is null", "null", ()),
]
for label, text, expected in BAD:
    result = rr.validate_request(text)
    check(label, result.get("ok") is False and result.get("layer") == "schema"
          and expected in found(result))

# --- Check 2.4: layer 2, several rules at once ---
result = rr.validate_request("{}")
check("4a an empty object is rejected, with an error at the top level",
      result.get("ok") is False and () in found(result))
check("4b one top-level error per missing input (observed in lab step 5, not from docs)",
      len([e for e in result.get("errors", []) if tuple(e["path"]) == ()]) == 3)

result = rr.validate_request(request(environment="qa", retries=9, retrys=1))
check("4c three different faults are all reported",
      result.get("ok") is False
      and {("environment",), ("retries",), ()} <= found(result))
check("4d every error has a non-empty message string",
      all(isinstance(e["message"], str) and e["message"] for e in result.get("errors", [])))

# --- Check 2.5: layer 1 ---
PARSE = [
    ("5a text cut off", '{"suite": "smoke", "environment": '),
    ("5b empty text", ""),
    ("5c plain words", "run the smoke suite please"),
]
for label, text in PARSE:
    result = rr.validate_request(text)
    errors = result.get("errors", [])
    check(label, result.get("ok") is False and result.get("layer") == "parse"
          and len(errors) == 1
          and isinstance(errors[0].get("message"), str)
          and isinstance(errors[0].get("line"), int)
          and isinstance(errors[0].get("column"), int))

# --- Check 2.6: the wrong kind of argument ---
try:
    rr.validate_request({"suite": "smoke", "environment": "dev", "browsers": ["firefox"]})
    check("6a a dictionary is refused with TypeError", False)
except TypeError as exc:
    check("6a a dictionary is refused with TypeError and a useful message", len(str(exc)) > 20)

print(f"{sum(results)} of {len(results)} checks passed")
```

Run it:

```bash
python check_request.py
```

**Pass mark:** every line starts with `PASS`, and the last line reports that all checks passed.

If a line says `FAIL`, read its label. It names the rule. Then call `validate_request` yourself with that input and print the result. Useful readings:

- `3c` and `3d` fail while the other `suite` checks pass: your `pattern` is missing or not anchored.
- `2e` fails: you added Python code that rejects `1.0`. The schema rule is enough.
- `4b` or `4c` fails: you may be returning only the first error. If only `4b` fails and you return every error, compare with what you saw for `{}` in lab step 5 (part B) on your install. The one-error-per-name count is lab-observed, not stated in the docs, so check `4a` and `4c` first.
- The script stops with a traceback from `json.loads`: layer 1 is not handled.
- The script stops with a `KeyError` on `keyword`, `path` or `errors`: your result dictionary does not have the shape in R3.

### Check 3 — break your own schema

Temporarily change one keyword in `SCHEMA` to something that is not a valid schema, such as `"required": "suite"`. Run `python -c "import run_request"`.

**Expected:** the import fails with `SchemaError`. Restore the line afterwards and run check 2 again.

### Then grade yourself

Open `rubric.md` and grade your files, including the keyword check in item M14, which the kit does not do for you. After that, read `solution.md` and compare.

Keep `run_request.py`. Topic 2.2 asks you to write tool input schemas, and the module 1 lab checks a model's reply against a JSON schema.

---

## Part B — a batch of requests with variants, from a JSON Lines file (added 2026-11, deepening)

Do Part A first, including its grading. Part B is a second blank file. Do not copy `run_request.py` and edit it: the schema shape is different (reuse, variants, conditions), and so is the input (many lines, and pieces arriving over time).

**Time:** about 90 minutes. **Cost:** none. Offline, synthetic data, no API key. Needs `pydantic` for `pydantic_core.from_json` (`pip install pydantic` if missing). Part B uses lesson sections 3.6 to 3.10 and 4.

### The situation

The team now sends many test-run requests in one **JSON Lines** file, one request per line. A newer request type adds a notification and a rule for production runs. Some requests also arrive as tool input streamed in pieces.

### The input rules for one line

| Input | Rule | Must be given? |
|---|---|---|
| `suite` | A name: a string of at most 40 characters, only `[a-z0-9_]`, at least one, whole value matches. | Yes |
| `after_suite` | The same rule as `suite`. The rule must be written **once** in the schema and reused. | No |
| `environment` | One of `dev`, `staging`, `prod`. | Yes |
| `retries` | A whole number 0 to 3. | No |
| `retry_delay_seconds` | A whole number 1 to 300. If it is given, `retries` must be given too (the reverse is not required). | No |
| `owner` | A string or `null`. | No |
| `notify` | Absent, or exactly one of two shapes. **Email:** `channel` is the fixed value `email` and `address` is a string of at least 3 characters. **Chat:** `channel` is the fixed value `chat` and `room` follows the same name rule as `suite`. Each shape allows no other properties. | No |

Extra rule: when `environment` is `prod`, `owner` must be given and must be a non-empty string (`null` is not enough). When `environment` is `dev` or `staging`, `owner` may be `null` or absent as before. A request with no `environment` at all must produce **only** the missing-`environment` error, not a second error about `owner`.

No other inputs are allowed on the line. Each line must be a JSON object.

### Requirements

**B1. Module layout.** Create `batch_checker.py` exposing:

| Name | What it is |
|---|---|
| `LINE_SCHEMA` | The schema for one line, by hand, draft 2020-12. |
| `validate_line(text)` | Checks one line of text. Same three result shapes as `validate_request` in Part A (`ok`, `layer`, `errors`), with the exceptions in B3. Raises `TypeError` for a non-`str`. |
| `run_batch(path)` | Reads a JSON Lines file and returns a summary (B4). |
| `handle_stream(chunks)` | Takes a list of strings (the pieces of one streamed input) and returns a tool-result stand-in (B5). |
| `preview(chunks)` | Returns what can be read so far from pieces that may be incomplete (B5). |

**B2. The schema.**

- By hand, as a plain dictionary. It must use `$defs` and `$ref`: the name rule appears once in the whole schema (a test in the kit counts the word `pattern`).
- The two notification shapes are combined with one composition keyword. Each shape must have a `const` field so that exactly one can match. Pick the keyword that the lesson prefers and be ready to say why.
- The production rule uses `if` / `then`. The "must not add a second error" rule above is yours to solve.
- The `retry_delay_seconds` rule uses a dependency keyword, not Python code.
- Use `additionalProperties: false` on the line and on both notification shapes. A valid production request, which carries `owner`, must still pass. Think about what `additionalProperties` can see.
- Add a `description` to every property that a model would have to fill in (`suite`, `environment`, `notify` at least). They do not change what is valid.
- `check_schema` and the validator are built once at import, as in Part A.

**B3. `validate_line`.**

- Layer 1 uses `json.loads` with a hook that **rejects duplicate keys**. A line with a repeated key gives `layer: "parse"` with one error that has a `message` (it need not have `line` and `column`). A text that is cut off gives `layer: "parse"` with `message`, `line` and `column`, as in Part A.
- Layer 2 as in Part A: every error, a plain `path` list, the `keyword` and a `message`, in a stable order.

**B4. `run_batch(path)`.** Read the file line by line, as UTF-8. Line numbers start at 1. Return:

```python
{"total": <int>, "valid": <int>,
 "invalid": [{"line": <int>, "layer": <str>, "errors": [...]}, ...]}
```

A blank line counts as a line and is **invalid** (layer 1). The final newline of the file must not create an extra line. One bad line must not stop the others.

**B5. Streamed input.**

- `handle_stream(chunks)` joins the pieces once, then checks the result with `validate_line`. It returns `{"is_error": False, "content": <parsed object>}` when valid; `{"is_error": True, "content": {"INVALID_JSON": <the joined text>}}` when layer 1 fails; `{"is_error": True, "content": {"errors": [...]}}` when layer 2 fails. It never acts on partial data. (This dictionary is a stand-in for a `tool_result`; no API is called.)
- `preview(chunks)` returns what `pydantic_core.from_json(..., allow_partial=True)` gives for the joined text, or `None` if that raises `ValueError`. It is for showing progress only.

**B6. Your own tests.** Create `test_batch_checker.py` with at least: one good line per notification shape; one bad case per keyword you used in `LINE_SCHEMA`, asserting on `keyword` and `path`; the "no `environment`" case asserting that `required` is the only keyword reported; a duplicate-key line; a JSON Lines file written with `tmp_path` that holds a blank line.

**B7. Written notes** in `PROVIDER_NOTES.md` (six lines at most). Look at your `LINE_SCHEMA` against the provider tables in lesson section 7. Name each keyword you used that the Claude structured-outputs page lists as unsupported, or that it does not list as supported, and say what you would change in the schema you send and where the dropped rule would live instead. Say plainly which parts you could not confirm from the lesson.

### Constraints

- Standard library, `jsonschema`, `pydantic_core` (from Pydantic) and `pytest`. No network, no real secrets.
- `Draft202012Validator` only. No `jsonschema.validate(...)` shortcut. Do not generate the schema.
- No Python `if` that re-implements a keyword (the `str` check, "are there errors" and the hook are fine).
- No `format` keyword. Tests never depend on message wording.

### How to check it works

**Check B1.** `pytest -q` passes with your own tests, and you can point at one test per keyword in `LINE_SCHEMA`.

**Check B2.** Do not open this kit until your own tests pass. Copy it next to `batch_checker.py`.

```python
"""Offline checks for batch_checker.py. No network, no cost. Test scaffolding only."""
import json
import os
import tempfile

from jsonschema import Draft202012Validator

import batch_checker as bc

results = []


def check(label, condition):
    results.append(bool(condition))
    print(("PASS  " if condition else "FAIL  ") + label)


def paths(result):
    return {tuple(e["path"]) for e in result["errors"]}


def line(**changes):
    base = {"suite": "smoke", "environment": "dev"}
    base.update(changes)
    return json.dumps(base)


# --- the schema ---
dumped = json.dumps(bc.LINE_SCHEMA)
check("1a draft 2020-12", bc.LINE_SCHEMA.get("$schema") == "https://json-schema.org/draft/2020-12/schema")
try:
    Draft202012Validator.check_schema(bc.LINE_SCHEMA)
    check("1b valid schema", True)
except Exception:
    check("1b valid schema", False)
check("1c uses $defs and at least three $ref", "$defs" in bc.LINE_SCHEMA and dumped.count('"$ref"') >= 3)
check("1d the name rule is written once", dumped.count('"pattern"') == 1)

# --- good lines ---
GOOD = [
    ("2a compulsory only", line()),
    ("2b dev with owner null", line(owner=None)),
    ("2c prod with an owner string", line(environment="prod", owner="qa-team")),
    ("2d email notice", line(notify={"channel": "email", "address": "qa@example.com"})),
    ("2e chat notice", line(notify={"channel": "chat", "room": "qa_room"})),
    ("2f every input", line(after_suite="smoke_base", environment="prod", retries=2,
                            retry_delay_seconds=30, owner="qa-team",
                            notify={"channel": "chat", "room": "alerts"})),
    ("2g retries given without a delay", line(retries=1)),
]
for label, text in GOOD:
    result = bc.validate_line(text)
    check(label, result.get("ok") is True and result.get("data") == json.loads(text))

# --- bad lines: the path of the error ---
BAD = [
    ("3a after_suite breaks the shared name rule", line(after_suite="Not Valid"), ("after_suite",)),
    ("3b suite of 41 characters", line(suite="a" * 41), ("suite",)),
    ("3c unknown channel", line(notify={"channel": "sms", "number": "1"}), ("notify",)),
    ("3d email without address", line(notify={"channel": "email"}), ("notify",)),
    ("3e email notice with a chat property", line(notify={"channel": "email", "address": "a@b.co", "room": "x"}), ("notify",)),
    ("3f prod without owner", line(environment="prod"), ()),
    ("3g prod with owner null", line(environment="prod", owner=None), ("owner",)),
    ("3h prod with empty owner", line(environment="prod", owner=""), ("owner",)),
    ("3i delay without retries", line(retry_delay_seconds=10), ()),
    ("3j delay out of range", line(retries=1, retry_delay_seconds=301), ("retry_delay_seconds",)),
    ("3k a misspelt input", line(retrys=1), ()),
    ("3l the line is an array", '["smoke", "dev"]', ()),
]
for label, text, expected in BAD:
    result = bc.validate_line(text)
    check(label, result.get("ok") is False and result.get("layer") == "schema"
          and expected in paths(result))

result = bc.validate_line('{"suite": "smoke"}')
check("4a no environment gives exactly one error, the required one",
      result.get("ok") is False and len(result["errors"]) == 1
      and result["errors"][0]["keyword"] == "required")

# --- layer 1 ---
cut = bc.validate_line('{"suite": "smoke", "environment": ')
check("5a cut-off text", cut.get("layer") == "parse" and cut["errors"][0].get("line") == 1)
dup = bc.validate_line('{"suite": "a", "suite": "b", "environment": "dev"}')
check("5b duplicate key is a parse failure", dup.get("ok") is False and dup.get("layer") == "parse"
      and isinstance(dup["errors"][0].get("message"), str))
try:
    bc.validate_line({"suite": "smoke"})
    check("5c a dictionary is refused", False)
except TypeError:
    check("5c a dictionary is refused with TypeError", True)

# --- streamed input ---
ok = bc.handle_stream(['{"suite": "sm', 'oke", "environment": "dev"}'])
check("6a pieces joined and valid", ok == {"is_error": False, "content": {"suite": "smoke", "environment": "dev"}})
text_cut = '{"suite": "smoke", "env'
bad = bc.handle_stream(['{"suite": "smoke", ', '"env'])
check("6b cut-off input", bad == {"is_error": True, "content": {"INVALID_JSON": text_cut}})
wrong = bc.handle_stream(['{"suite": "Smoke", ', '"environment": "dev"}'])
check("6c wrong shape", wrong.get("is_error") is True and "errors" in wrong.get("content", {})
      and ("suite",) in {tuple(e["path"]) for e in wrong["content"]["errors"]})
check("6d preview of the documented array case", bc.preview(['["aa", "bb", "c']) == ["aa", "bb"])
check("6e preview of complete text", bc.preview(['{"suite": ', '"smoke"}']) == {"suite": "smoke"})

# --- the batch file ---
lines = [
    line(),
    '{"suite": "smoke", "environment": ',
    "",
    '{"suite": "a", "suite": "b", "environment": "dev"}',
    line(suite="Bad Name"),
    line(suite="checkout"),
]
with tempfile.TemporaryDirectory() as folder:
    path = os.path.join(folder, "batch.jsonl")
    with open(path, "w", encoding="utf-8", newline="\n") as fp:
        fp.write("\n".join(lines) + "\n")
    summary = bc.run_batch(path)
check("7a total is 6 (the final newline adds no line)", summary.get("total") == 6)
check("7b two valid lines", summary.get("valid") == 2)
check("7c invalid line numbers are 2, 3, 4, 5", [i["line"] for i in summary.get("invalid", [])] == [2, 3, 4, 5])
check("7d layers are parse, parse, parse, schema",
      [i["layer"] for i in summary.get("invalid", [])] == ["parse", "parse", "parse", "schema"])

print(f"{sum(results)} of {len(results)} checks passed")
```

```bash
python check_batch.py
```

**Pass mark:** every line starts with `PASS`, and the last line reports that all checks passed. `3c` to `3e` check only that the error sits at `notify`. Print the `keyword` your code reports for those three cases and be ready to explain it: that is rubric item M20, not a kit check. If `3i` or `3f` fail while the others pass, read lab steps 17 and 18: those two depend on `dependentRequired` and `if` / `then` support, which the lesson says was not checked on the library, so record what you observed.

Useful readings of a `FAIL`:

- `3f` passes but `3k` fails: `owner` is declared only inside `then`, so `additionalProperties` cannot see it. Look at lab step 17.
- `4a` fails with two errors: your `if` also fires when `environment` is missing. Look at lab step 18, "if (with required)".
- `1d` fails: the name rule has been copied. Move it to `$defs`.
- `7a` or `7c` fail: the last newline or the blank line is being skipped or counted wrongly.
- `5b` fails with no error: `json.loads` was called without a hook.

**Check B3.** Change `required` in `LINE_SCHEMA` to the string `"suite"`. `python -c "import batch_checker"` must fail with `SchemaError`. Restore it. Then change one `$ref` so that it names an entry that does not exist in `$defs`, and call `validate_line` with a line that uses that property. Write down what happens and when (at import or at the call). This is an observation, not a pass condition: the lesson does not say. Restore the `$ref` afterwards.

Then grade yourself with `rubric.md`, Part B items.
