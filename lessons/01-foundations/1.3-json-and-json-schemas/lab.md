Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.3 Guided lab — the `get_weather` input checker, one step at a time

**What you build:** the lesson's `get_weather` schema and its two-layer `check` function. Then you feed it one bad input per keyword, switch off rules to see the defaults, and break the schema itself, so that you recognise each failure when you meet it later.

**Time:** about 60 to 75 minutes for steps 0 to 14. The deepening steps 15 to 25 (added 2026-11, deepening) take about another 90 minutes. Steps 14 (part B), 19, 22, 23 and 25 use extra packages; see the setup note below step 0.

**Code quality:** learning prototype, not production.

**Cost:** none. No step in this lab calls a paid service. You need no API key and no account.

**About expected output.** The brief for this topic records the exact wording of only two error messages (you meet both in step 12). For every other error, this lab tells you which **keyword** should fail and how many errors to expect. Write the real wording down when you see it.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The `jsonschema` package needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the library.

   ```bash
   pip install jsonschema
   pip show jsonschema
   ```

4. Environment variables: **none to set.** This topic uses no key and no secret. The `json` module is part of Python and needs no install.

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, and a `Version:` line from `pip show`. The version checked for the lesson is 4.26.0. A later 4.x version is fine.

**Why:** `json` turns text into Python objects. `jsonschema` applies a schema to those objects. They are two separate tools for two separate jobs, and the rest of the lab keeps them apart.

**Setup for the deepening steps (added 2026-11, deepening).** Steps 19, 22 and 23 use Pydantic (`pydantic_core.from_json` ships with Pydantic v2). Install it if topic 1.2 did not: `pip install pydantic`. Step 25 (optional) uses `pip install fastjsonschema`. Still no API key, no account and no cost: every new step runs offline, and the streaming in step 22 is simulated with a list of strings.

**How to read "You should see" in steps 15 to 25.** Where an output is reasoned from the documentation's pass and fail cases and not observed, the step says so. The lesson lists things nobody checked against python-jsonschema 4.26.0 (support for `unevaluatedProperties`, `dependentRequired`, `$ref` details, the `json_path` string, what Pydantic emits for `extra='forbid'`). Those steps are the test. If your output differs from the reasoned one, trust your output and write down the difference.

---

## Step 1 — JSON is text

**Do this.** Create `step1.py` and run it with `python step1.py`.

```python
import json

args = {
    "city": "Pune",
    "units": "celsius",
    "days": 3,
    "alerts": True,
    "note": None,
    "coords": (18.5, 73.9),
}

text = json.dumps(args)
print(type(text))
print(text)

back = json.loads(text)
print(type(back))
print(back)
print("same as the original?", back == args)
```

**You should see:**

```text
<class 'str'>
{"city": "Pune", "units": "celsius", "days": 3, "alerts": true, "note": null, "coords": [18.5, 73.9]}
<class 'dict'>
{'city': 'Pune', 'units': 'celsius', 'days': 3, 'alerts': True, 'note': None, 'coords': [18.5, 73.9]}
same as the original? False
```

**Why:** `json.dumps` returns a `str`. In that text, Python `True` became `true`, `None` became `null`, and the tuple became an array. `json.loads` turns the text back into Python objects. An array always comes back as a `list`, so the tuple is gone. That is why the last line is `False`.

**Then try this.** Add one line at the end and run again:

```python
print(text["city"])
```

**You should see:** a `TypeError`. `text` is a string, and a string cannot be indexed by a name. This is common mistake 1. Delete the line.

---

## Step 2 — Layer 1: text that is not JSON

**Do this.** Create `step2.py` and run it.

```python
import json

broken = '{"city": "Pune", "units": '   # the text was cut off
print("length of the text:", len(broken))

try:
    json.loads(broken)
except json.JSONDecodeError as exc:
    print("msg:   ", exc.msg)
    print("lineno:", exc.lineno)
    print("colno: ", exc.colno)
    print("pos:   ", exc.pos)
    print("is it a ValueError?", isinstance(exc, ValueError))
```

**You should see:** `length of the text: 26`, then a short `msg`, `lineno: 1`, and a `colno` and `pos` that point at or near the end of the text. The last line is `is it a ValueError? True`. Write down the exact `msg`, `colno` and `pos`.

**Why:** the object was never finished, so the text is not JSON. `json.loads` raises `json.JSONDecodeError`, which is a subclass of `ValueError`. `pos` is the index where parsing failed. `lineno` and `colno` say the same thing for a person reading the text. No schema was involved. This is layer 1.

---

## Step 3 — What layer 1 does not catch

**Do this.** Create `step3.py` and run it.

```python
import json

wrong_shape = '{"city": 42, "dayz": "three"}'
data = json.loads(wrong_shape)
print("parsed without complaint:", data)
```

**You should see:** `parsed without complaint: {'city': 42, 'dayz': 'three'}`.

**Why:** this text is perfectly good JSON. It is useless as input for `get_weather`: the city is a number and `dayz` is a typo. `json.loads` does not know what your function needs, so it never reports this. Only a schema check can. This is layer 2, and it is the reason the rest of the lab exists.

---

## Step 4 — Write the schema and the two-layer check

**Do this.** Create `weather_schema.py`. Type it; do not paste it. This file prints nothing. Later steps import from it.

```python
import json
from jsonschema import Draft202012Validator

schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "city": {"type": "string", "minLength": 1},
        "units": {"enum": ["celsius", "fahrenheit"]},
        "days": {"type": "integer", "minimum": 1, "maximum": 7},
    },
    "required": ["city"],
    "additionalProperties": False,
}
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)


def check(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        return [f"not JSON: {exc.msg} (line {exc.lineno}, column {exc.colno})"]
    errors = sorted(validator.iter_errors(data), key=str)
    return [f"{e.json_path} [{e.validator}] {e.message}" for e in errors]
```

Now create `step4.py` and run it.

```python
import json
from weather_schema import check, schema

print(check('{"city": "Pune", "units": "celsius", "days": 3}'))  # good
print(check('{"city": "Pune", "units": '))                       # text cut off
for line in check('{"units": "kelvin", "dayz": 3}'):             # wrong shape
    print("  ", line)

with open("weather_schema.json", "w") as fp:
    json.dump(schema, fp, indent=2)
```

**You should see:**

- Line 1: `[]`. No errors.
- Line 2: a list with one string that starts with `not JSON:`.
- Then three lines. One contains `[required]`, one `[enum]` and one `[additionalProperties]`. The order may differ from this list.
- A new file `weather_schema.json`. Open it. The last rule reads `"additionalProperties": false`, with a lower-case `false`.

Look at the start of each of the three lines. That is `json_path`. The brief does not record what it prints for an error at the top level of the instance, so write down what you see for `required` and compare it with what you see for `enum`.

**Why:** the first input passes both layers. The second fails layer 1, so layer 2 never runs. The third passes layer 1 and breaks three rules at once: `city` is missing, `kelvin` is not in the list, and `dayz` was never declared. `iter_errors` reports all three, not just the first. The schema is ordinary data, so `json.dump` can write it to a file, and Python `False` becomes JSON `false` on the way.

---

## Step 5 — One bad case for every keyword

**Do this.** Create `step5.py` and run it.

```python
from weather_schema import check

cases = {
    "1 missing city":      '{"units": "celsius"}',
    "2 city is a number":  '{"city": 42}',
    "3 city is empty":     '{"city": ""}',
    "4 units not allowed": '{"city": "Pune", "units": "kelvin"}',
    "5 days too small":    '{"city": "Pune", "days": 0}',
    "6 days too large":    '{"city": "Pune", "days": 8}',
    "7 days is a string":  '{"city": "Pune", "days": "3"}',
    "8 days is a fraction": '{"city": "Pune", "days": 2.5}',
    "9 extra property":    '{"city": "Pune", "dayz": 3}',
    "10 not an object":    '["Pune", 3]',
}

for label, text in cases.items():
    print(label, "->", check(text))
```

**You should see:** one error per case, with these keywords in the square brackets. The "one error per case" part is what the lab author expects, not something stated in the docs. Part B below lets you observe it yourself. Write down any case where your count differs.

| Case | Keyword that fails |
|---|---|
| 1 | `required` |
| 2 | `type` |
| 3 | `minLength` |
| 4 | `enum` |
| 5 | `minimum` |
| 6 | `maximum` |
| 7 | `type` |
| 8 | `type` |
| 9 | `additionalProperties` |
| 10 | `type` |

**Why:** each keyword states one rule, and each case breaks exactly one. Three points to notice:

- Case 7: `"3"` is a string. A schema does not convert types, so it fails `type` (common mistake 6).
- Case 8: `2.5` is a number but not an integer.
- Case 10: the text is valid JSON, an array. The top-level rule `"type": "object"` rejects it.

This is the habit to keep: one good case, plus one bad case for every keyword you used.

**Part B — count the errors yourself.** Create `step5b.py` and run it.

```python
from jsonschema import Draft202012Validator

three_required = Draft202012Validator({
    "type": "object",
    "properties": {"a": {}, "b": {}, "c": {}},
    "required": ["a", "b", "c"],
})
wrong_type = Draft202012Validator({
    "type": "object",
    "properties": {"suite": {"type": "string", "minLength": 1, "pattern": "^[a-z]+$"}},
})

print("{} against three required names:")
for e in three_required.iter_errors({}):
    print("  ", e.validator, list(e.path), e.message)

print('{"suite": 42} against type + minLength + pattern:')
for e in wrong_type.iter_errors({"suite": 42}):
    print("  ", e.validator, list(e.path), e.message)
```

**You should see:** for `{}`, three lines starting `required []`, one per missing name. For `{"suite": 42}`, one line starting `type ['suite']` and no `minLength` or `pattern` line. Write down what you actually see.

**Why:** this is **observed in lab, not from docs**. It shows that a missing-names problem is reported once per name, and that a rule such as `minLength` or `pattern` says nothing about a value of the wrong type, so `type` is the single error. The exercise's check 4b and the "one error per case" claim above rely on this. If your install prints something different, trust your output and adjust the check.

---

## Step 6 — Three ways to ask, and `best_match`

**Do this.** Create `step6.py` and run it.

```python
from jsonschema.exceptions import best_match
from weather_schema import validator

bad = {"units": "kelvin", "dayz": 3}

print("is_valid:", validator.is_valid(bad))

try:
    validator.validate(bad)
except Exception as exc:  # broad on purpose, so we can print the class name
    print("validate raised:", type(exc).__name__)
    print("  with message:", exc.message)

count = 0
for error in validator.iter_errors(bad):
    count += 1
    print("iter_errors:", error.validator, "|", error.validator_value, "|", list(error.path))
print("errors found:", count)

print("best_match:", best_match(validator.iter_errors(bad)).message)
print("best_match on good data:", best_match(validator.iter_errors({"city": "Pune"})))
```

The brief does not record the import line for `best_match`. If `from jsonschema.exceptions import best_match` fails, look at the "Handling Validation Errors" page listed in `resources.md`.

**You should see:**

- `is_valid: False`
- `validate raised: ValidationError`, with one message. Only one, although three rules are broken.
- Three `iter_errors:` lines and `errors found: 3`. For the `enum` error, the last part is `['units']`. For `required` and `additionalProperties`, check whether it is `[]`. Those two rules sit on the whole object, so the lesson's rule "empty at the root" suggests it should be.
- One `best_match:` message. Which of the three it picks is a rule of thumb and may change between versions.
- `best_match on good data: None`

**Why:** `is_valid` gives a yes or no and no reason. `validate` raises on a problem and so shows you one error. `iter_errors` gives you every error. `validator_value` is what the schema said for the failed keyword, and `path` is where in the instance the problem is. Use `iter_errors` when a caller needs to fix everything in one go.

---

## Step 7 — Switch rules off and see the defaults

**Do this.** Create `step7.py` and run it.

```python
from jsonschema import Draft202012Validator
from weather_schema import schema, validator

no_required = dict(schema)
del no_required["required"]

extras_allowed = dict(schema)
del extras_allowed["additionalProperties"]

print("{} with required:        ", validator.is_valid({}))
print("{} without required:     ", Draft202012Validator(no_required).is_valid({}))

typo = {"city": "Pune", "dayz": 3}
print("typo, extras forbidden:  ", validator.is_valid(typo))
print("typo, extras by default: ", Draft202012Validator(extras_allowed).is_valid(typo))
```

**You should see:**

```text
{} with required:         False
{} without required:      True
typo, extras forbidden:   False
typo, extras by default:  True
```

**Why:** these are the two defaults that surprise people. `properties` alone makes nothing compulsory, so an empty object passes until you add `required` (common mistake 3). Extra properties are allowed unless you set `additionalProperties` to `False`, so the typo `dayz` passes and the real `days` is silently missing (common mistake 4).

---

## Step 8 — `null` is not the same as absent

**Do this.** Create `step8.py` and run it.

```python
from jsonschema import Draft202012Validator

strict = Draft202012Validator({
    "type": "object",
    "properties": {"email": {"type": "string"}},
})
nullable = Draft202012Validator({
    "type": "object",
    "properties": {"email": {"type": ["string", "null"]}},
})

absent = {}
given_null = {"email": None}   # this is what json.loads gives for {"email": null}

print("absent, string only:   ", strict.is_valid(absent))
print("null, string only:     ", strict.is_valid(given_null))
print("null, string or null:  ", nullable.is_valid(given_null))
```

**You should see:**

```text
absent, string only:    True
null, string only:      False
null, string or null:   True
```

**Why:** `email` is optional here, so leaving it out is valid. Sending `null` is different: the property is present, and its value is not a string. If you want to allow `null`, say so on purpose with a list type (common mistake 5).

---

## Step 9 — `integer`, `1.0`, and a question the lesson left open

**Do this.** Create `step9.py` and run it.

```python
import json
from jsonschema import Draft202012Validator

whole = Draft202012Validator({"type": "integer"})

for text in ["1", "1.0", "3.5", '"3"', "true"]:
    value = json.loads(text)
    print(text.ljust(6), type(value).__name__.ljust(6), whole.is_valid(value))
```

**You should see:** five lines. The first four should be:

```text
1      int    True
1.0    float  True
3.5    float  False
"3"    str    False
```

The fifth line starts `true   bool`. The lesson (section 4) reads the library source as rejecting `true` for `integer`, so expect `False`; confirm it on your install. **Write down what your installed version prints.**

**Why:** `1.0` passes because a number with a zero fractional part counts as an integer (common mistake 7). `"3"` fails because it is a string. The fifth line matters because in Python `bool` is a subclass of `int`, so a library could let `true` through; the lesson reports that python-jsonschema does not (common mistake 12), and your run is the check. Fallback case: if your version printed `True`, a schema alone does not keep `{"days": true}` out, and your function must check for it itself.

---

## Step 10 — `pattern` matches anywhere unless you anchor it

**Do this.** Create `step10.py` and run it. The expression `[A-Z]{3}` means "three capital letters in a row".

```python
from jsonschema import Draft202012Validator

loose = Draft202012Validator({"type": "string", "pattern": "[A-Z]{3}"})
anchored = Draft202012Validator({"type": "string", "pattern": "^[A-Z]{3}$"})

for value in ["PNQ", "fly me to PNQ tonight", "pnq"]:
    print(repr(value).ljust(26), loose.is_valid(value), anchored.is_valid(value))
```

**You should see:**

```text
'PNQ'                      True True
'fly me to PNQ tonight'    True False
'pnq'                      False False
```

**Why:** a string is valid if the expression matches anywhere inside it. The middle value contains `PNQ`, so the loose pattern accepts the whole sentence. `^` marks the start of the string and `$` marks the end, so the anchored pattern accepts only a string that is exactly three capital letters (common mistake 8).

---

## Step 11 — A schema can be wrong too

**Do this.** Create `step11.py` and run it.

```python
from jsonschema import Draft202012Validator
from weather_schema import schema

broken = dict(schema)
broken["required"] = "city"   # mistake: required must be an array

try:
    Draft202012Validator.check_schema(broken)
    print("schema accepted")
except Exception as exc:  # broad on purpose, so we can print the class name
    print("check_schema raised:", type(exc).__name__)
    print("  with message:", exc.message)
```

**You should see:** `check_schema raised: SchemaError` and a message about the value `'city'`.

**Why:** `required` must be an array of names. `"city"` is a string, so this is not a valid schema. `check_schema` tests your schema against the rules of the draft and raises `SchemaError`. Call it once when the program starts. Then a typing mistake in the schema stops the program at start-up, not in the middle of handling a request (common mistake 11).

---

## Step 12 — Arrays, with the reference sample

**Do this.** Create `step12.py` and run it. This is reference sample B from the python-jsonschema docs, written as a script.

```python
from jsonschema import Draft202012Validator

schema = {
    "type": "array",
    "items": {"enum": [1, 2, 3]},
    "maxItems": 2,
}
v = Draft202012Validator(schema)

for error in sorted(v.iter_errors([2, 3, 4]), key=str):
    print(error.message)

print("empty array valid?", v.is_valid([]))

unique = Draft202012Validator({"type": "array", "uniqueItems": True})
print("duplicates valid?", unique.is_valid([1, 2, 3, 3, 4]))
```

**You should see:**

```text
4 is not one of [1, 2, 3]
[2, 3, 4] is too long
empty array valid? True
duplicates valid? False
```

**Why:** `items` set to one schema checks every element, so `4` fails the `enum`. `maxItems` bounds the length, so three elements is too long. Both errors are reported. An empty array passes, because there is no element to fail and no `minItems` rule. `uniqueItems` rejects the repeated `3`.

---

## Step 13 — `format` is not enforced by default

**Do this.** Create `step13.py` and run it.

```python
from jsonschema import Draft202012Validator

schema = {"type": "string", "format": "email"}

plain = Draft202012Validator(schema)
checking = Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)

for value in ["asha@example.com", "not an email"]:
    print(repr(value).ljust(20), plain.is_valid(value), checking.is_valid(value))
```

**You should see:**

```text
'asha@example.com'   True True
'not an email'       True False
```

If the last value on the second line is `True`, the format check is not live in your install. The lesson says some formats need extra packages and pass silently without them. Check the "Schema Validation" page listed in `resources.md`.

**Why:** without `format_checker`, `format` is information only, so `plain` accepts anything that is a string. With the checker, the bad value should be rejected. Even then, `email` is only a sanity check. The second line of your output is the proof that the check is live, which is why you always test a format rule with a bad value (common mistake 9).

---

## Step 14 (optional) — `NaN` and a generated schema

**Do this, part A.** Create `step14.py` and run it.

```python
import json

print(json.dumps({"reading": float("nan")}))

try:
    json.dumps({"reading": float("nan")}, allow_nan=False)
except ValueError as exc:
    print("ValueError:", exc)
```

**You should see:** a first line containing `NaN`, then a `ValueError:` line.

**Why:** by default Python writes `NaN` and `Infinity`, although the JSON standard does not permit them. Another system may refuse that text. `allow_nan=False` makes Python refuse to write it.

**Do this, part B.** This part needs Pydantic from topic 1.2 (`pip install pydantic`, already done if you did 1.2 in this environment). Add to the file and run again. It is reference sample C, unchanged.

```python
from pydantic import TypeAdapter

adapter = TypeAdapter(list[int])
print(adapter.json_schema())
```

**You should see:** `{'items': {'type': 'integer'}, 'type': 'array'}`.

**Why:** Pydantic generated a schema from a type hint. You can now read it: an array where every element must be an integer. Now use the `Order` model from topic 1.2 (lesson section 5, part 2: `extra='forbid'`, `Field(gt=0)`, a `Literal` status). Paste that class into the file, then add `print(Order.model_json_schema())`. `model_json_schema()` is the call 1.2 section 4 points to. Read the result keyword by keyword and write down which of the 1.2 rules (`extra='forbid'`, `gt=0`, the `Literal` values, the missing-default fields) appear as which schema keyword. This lab does not state the output, so record what you see and compare it with the `weather_schema.py` keywords.

---

## Part 2 — deepening steps (added 2026-11, deepening)

These steps follow lesson sections 3.6 to 3.10, 4 (streamed input), 6 and 7. Keep `weather_schema.py` from step 4 in the folder: steps 21 and 22 import it.

---

## Step 15 — `$defs`, `$ref` and a recursive schema (added 2026-11, deepening)

**Do this.** Create `step15.py` and run it.

```python
from jsonschema import Draft202012Validator

D = "https://json-schema.org/draft/2020-12/schema"

names = {
    "$schema": D,
    "type": "object",
    "properties": {
        "first_name": {"$ref": "#/$defs/name"},
        "last_name": {"$ref": "#/$defs/name"},
    },
    "$defs": {"name": {"type": "string", "minLength": 1}},
}
v = Draft202012Validator(names)
print(v.is_valid({"first_name": "Ada", "last_name": "Lovelace"}))
print(v.is_valid({"first_name": "Ada", "last_name": 7}))
print(v.is_valid({"first_name": "", "last_name": "L"}))
for e in v.iter_errors({"first_name": "Ada", "last_name": 7}):
    print(e.json_path, e.validator, list(e.path), list(e.schema_path))

person = {
    "$schema": D,
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "children": {"type": "array", "items": {"$ref": "#"}},
    },
    "required": ["name"],
}
p = Draft202012Validator(person)
tree = {"name": "Asha", "children": [{"name": "Ravi", "children": []}, {"name": "Meera"}]}
deep_bad = {"name": "Asha", "children": [{"name": "Ravi", "children": [{"name": 5}]}]}
print(p.is_valid(tree))
for e in p.iter_errors(deep_bad):
    print(e.validator, list(e.path))
for e in p.iter_errors({"name": "A", "children": [{}]}):
    print(e.validator, list(e.path))
```

**You should see:** (reasoned from the structuring page, not observed)

```text
True
False
False
<json_path> type ['last_name'] [...]
True
type ['children', 0, 'children', 0, 'name']
required ['children', 0]
```

Write down the `json_path` string and the `schema_path` list from the first error loop. The lesson says the exact `json_path` string was not verified. Look at whether `$ref` appears in `schema_path`.

**Why:** one rule, `name`, is written once and used twice, so changing it changes both properties (lesson 3.6). In the recursive schema `"items": {"$ref": "#"}` points at the root, so every child is checked as a person, at any depth. The `path` shows the depth: `children`, index `0`, `children`, index `0`, `name`. A child with no `name` fails `required` at `['children', 0]`.

**Do not try this:** two `$defs` entries that only point at each other (the `alice` and `bob` loop). The lesson says the page calls it explicitly disallowed (common mistake 13). What python-jsonschema does with it was not checked, so do not run it on a machine you care about. The rule to keep: every reference chain ends in a real rule.

---

## Step 16 — `allOf`, `anyOf`, `oneOf`, `not`, and a discriminator (added 2026-11, deepening)

**Do this.** Create `step16.py` and run it.

```python
from jsonschema import Draft202012Validator

D = "https://json-schema.org/draft/2020-12/schema"


def run(label, schema, instances):
    v = Draft202012Validator({"$schema": D, **schema})
    print(label.ljust(22), [v.is_valid(i) for i in instances])


run("allOf", {"allOf": [{"type": "string"}, {"maxLength": 5}]}, ["short", "too long"])
run("allOf string+number", {"allOf": [{"type": "string"}, {"type": "number"}]}, ["a", 1])
run("anyOf", {"anyOf": [{"type": "string", "maxLength": 5},
                        {"type": "number", "minimum": 0}]}, ["short", 12, "too long", -5])
run("oneOf", {"oneOf": [{"type": "number", "multipleOf": 5},
                        {"type": "number", "multipleOf": 3}]}, [10, 9, 2, 15])
run("not", {"not": {"type": "string"}}, [42, {"key": "value"}, "I am a string"])

shape = {
    "oneOf": [
        {"properties": {"kind": {"const": "circle"}, "radius": {"type": "number"}},
         "required": ["kind", "radius"]},
        {"properties": {"kind": {"const": "square"}, "side": {"type": "number"}},
         "required": ["kind", "side"]},
    ]
}
shapes = [
    {"kind": "circle", "radius": 2},
    {"kind": "square", "side": 3},
    {"kind": "circle", "side": 3},
    {"kind": "triangle"},
]
run("oneOf + const", shape, shapes)
run("anyOf + const", {"anyOf": shape["oneOf"]}, shapes)

v = Draft202012Validator({"$schema": D, "oneOf": [{"type": "number", "multipleOf": 5},
                                                   {"type": "number", "multipleOf": 3}]})
for value in (2, 15):
    for e in v.iter_errors(value):
        print(value, "->", e.validator, "|", e.message)
```

**You should see:** (the pass and fail cases are from the combining page)

```text
allOf                  [True, False]
allOf string+number    [False, False]
anyOf                  [True, True, False, False]
oneOf                  [True, True, False, False]
not                    [True, True, False]
oneOf + const          [True, True, False, False]
anyOf + const          [True, True, False, False]
2 -> oneOf | <message>
15 -> oneOf | <message>
```

Write down both messages. Do they tell you which of the two reasons applied (matched none, or matched both)?

**Why:** `oneOf` fails for `15` because it matches both branches, not only for `2` where it matches neither (common mistake 14). `allOf` of a string rule and a number rule matches nothing. In the shape example each branch demands a different `const` value for `kind`, so no instance can match two branches. That is why `oneOf` and `anyOf` give the same answers there, and why the lesson suggests a `const` field per variant. The `anyOf` form is the cheaper one and is what the combining page prefers.

---

## Step 17 — the closed-schema trap and `unevaluatedProperties` (added 2026-11, deepening)

**Do this.** Create `step17.py` and run it.

```python
from jsonschema import Draft202012Validator

D = "https://json-schema.org/draft/2020-12/schema"
street_closed = {"properties": {"street": {"type": "string"}}, "additionalProperties": False}
street_open = {"properties": {"street": {"type": "string"}}}

trap = {"$schema": D, "allOf": [street_closed],
        "properties": {"city": {"type": "string"}}}
redeclare = {"$schema": D, "allOf": [street_open],
             "properties": {"street": True, "city": {"type": "string"}},
             "additionalProperties": False}
unevaluated = {"$schema": D, "allOf": [street_open],
               "properties": {"city": {"type": "string"}},
               "unevaluatedProperties": False}

good = {"street": "Main Road", "city": "Pune"}
extra = {"street": "Main Road", "city": "Pune", "zip": "411001"}

for label, schema in [("trap", trap), ("redeclare", redeclare), ("unevaluated", unevaluated)]:
    v = Draft202012Validator(schema)
    print(label.ljust(12), v.is_valid(good), v.is_valid(extra))

for e in Draft202012Validator(trap).iter_errors(good):
    print("trap error:", e.validator, list(e.path), "|", e.message)
```

**You should see:** (reasoned from the object page, and this step is the test of library support)

```text
trap         False False
redeclare    True False
unevaluated  True False
trap error: additionalProperties [] | <message>
```

**Why:** in `trap` the closed base schema sees only its own `properties`. `city` is declared next to it, not inside it, so the base rejects a perfectly valid property (common mistake 15). `redeclare` is the page's workaround: close the extending schema and name the base properties again (`"street": True`). `unevaluatedProperties` (new in draft 2019-09) does the same job without repeating them. If your `unevaluated` line prints something else, python-jsonschema 4.26.0 may handle it differently than the page: record it. Lesson section 7 says this support was not verified.

---

## Step 18 — `const`, dependencies, `if` / `then` / `else`, pattern keys (added 2026-11, deepening)

**Do this.** Create `step18.py` and run it.

```python
from jsonschema import Draft202012Validator

D = "https://json-schema.org/draft/2020-12/schema"


def run(label, schema, instances):
    v = Draft202012Validator({"$schema": D, **schema})
    print(label.ljust(20), [v.is_valid(i) for i in instances])


run("const", {"properties": {"country": {"const": "United States of America"}}},
    [{"country": "United States of America"}, {"country": "Canada"}])

card = [
    {"name": "J", "credit_card": 5, "billing_address": "1 Main Rd"},
    {"name": "J", "credit_card": 5},
    {"name": "J", "billing_address": "1 Main Rd"},
]
run("dependentRequired", {"dependentRequired": {"credit_card": ["billing_address"]}}, card)
run("dependentSchemas", {"dependentSchemas": {"credit_card": {"required": ["billing_address"]}}}, card)

postal_cases = [
    {"country": "US", "postal_code": "20500"},
    {"country": "CA", "postal_code": "K1M 1M4"},
    {"country": "CA", "postal_code": "10000"},
    {"postal_code": "K1M 1M4"},
]
then_else = {
    "then": {"properties": {"postal_code": {"pattern": "^[0-9]{5}$"}}},
    "else": {"properties": {"postal_code": {"pattern": "^[A-Z][0-9][A-Z] [0-9][A-Z][0-9]$"}}},
}
run("if (no required)", {"if": {"properties": {"country": {"const": "US"}}}, **then_else},
    postal_cases)
run("if (with required)",
    {"if": {"properties": {"country": {"const": "US"}}, "required": ["country"]}, **then_else},
    postal_cases)
run("then without if", {"then": {"required": ["x"]}}, [{}])

run("patternProperties", {"patternProperties": {"^S_": {"type": "string"},
                                                "^I_": {"type": "integer"}}},
    [{"S_25": "x", "I_0": 3}, {"S_0": 42}])
run("propertyNames", {"propertyNames": {"pattern": "^[A-Za-z_][A-Za-z0-9_]*$"}},
    [{"_a_proper_token_001": 1}, {"001 invalid": 1}])
```

**You should see:** (reasoned from the const, conditionals and object pages)

```text
const                [True, False]
dependentRequired    [True, False, True]
dependentSchemas     [True, False, True]
if (no required)     [True, True, False, False]
if (with required)   [True, True, False, True]
then without if      [True]
patternProperties    [True, False]
propertyNames        [True, False]
```

**Why:** `dependentRequired` is not two-way: `billing_address` alone is fine. The fourth `if` case is the one the lesson reasoned about: with no `country`, a bare `properties` test in `if` is still valid (omitting a property is valid), so the US rule applies and `"K1M 1M4"` fails. Adding `"required": ["country"]` inside `if` makes `if` fail when `country` is missing, so `else` applies and the Canadian pattern is used. Which one you want is a design decision; the point is that you now know the `if` does not mean "country equals US", only "if country is there, it equals US". `then` with no `if` is ignored. If any of the `dependent*` lines differ from the list, record it: the lesson did not verify those keywords on python-jsonschema.

---

## Step 19 — annotations, `default`, and two spellings of nullable (added 2026-11, deepening)

**Do this.** Create `step19.py` and run it.

```python
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field

D = "https://json-schema.org/draft/2020-12/schema"

schema = {
    "$schema": D,
    "type": "object",
    "properties": {
        "days": {
            "title": "Days",
            "description": "How many days of forecast to return, 1 to 7.",
            "type": "integer", "minimum": 1, "maximum": 7,
            "default": 3, "examples": [1, 5],
        }
    },
}
v = Draft202012Validator(schema)
data = {}
print(v.is_valid(data), data)
print("days used by my code:", data.get("days", 3))

as_list = Draft202012Validator({"type": ["string", "null"]})
as_any_of = Draft202012Validator({"anyOf": [{"type": "string"}, {"type": "null"}]})
for value in [None, "x", 5]:
    print(repr(value).ljust(5), as_list.is_valid(value), as_any_of.is_valid(value))


class Query(BaseModel):
    size: float | None = None
    age: int = Field(description="Age of the user")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")
    age: int


print(Query.model_json_schema()["properties"])
print(Strict.model_json_schema())
q = Draft202012Validator(Query.model_json_schema())
print(q.is_valid({"age": 3, "size": None}), q.is_valid({"age": 3, "size": "big"}),
      q.is_valid({"size": 1.5}))
```

**You should see:**

```text
True {}
days used by my code: 3
None  True True
'x'   True True
5     False False
{'size': {...}, 'age': {...}}
{...}
True False False
```

For the two printed Pydantic dictionaries, look for these (from the Pydantic page): `size` as an `anyOf` of `{'type': 'number'}` and `{'type': 'null'}` plus `'default': None`; `age` with `'description': 'Age of the user'` and an automatic `'title': 'Age'`. **Write down whether `additionalProperties` appears for the `Strict` model.** The lesson says this was not verified.

**Why:** the schema says `"default": 3`, yet `data` is still `{}` after a valid check: the annotations page says `default` is not used to fill in missing values, so your code applies the default (common mistake 16). The description and examples change nothing about validity; they are for a model reading the schema (lesson 3.9). `["string", "null"]` and `anyOf` of string and null accept exactly the same values; generators pick one spelling (Pydantic uses `anyOf`, the OpenAI page uses the type list). `{"size": 1.5}` is invalid because `age` is required: a generated schema validates like a hand-written one.

---

## Step 20 — `json` module options, precision and duplicate keys (added 2026-11, deepening)

**Do this.** Create `step20.py` and run it.

```python
import datetime
import json
from decimal import Decimal


def encode_extra(obj):
    if isinstance(obj, datetime.datetime):
        return obj.isoformat()
    raise TypeError(f"cannot serialise {type(obj).__name__}")


record = {"when": datetime.datetime(2026, 12, 1, 9, 30), "name": "café"}
try:
    json.dumps(record)
except TypeError as exc:
    print("TypeError:", exc)
print(json.dumps(record, default=encode_extra))
print(json.dumps(record, default=encode_extra, ensure_ascii=False))

small = {"b": 1, "a": [1, 2]}
print(json.dumps(small, sort_keys=True))
print(json.dumps(small, indent=2))
print(json.dumps(small, separators=(",", ":")))

print(repr(json.loads("1.1", parse_float=Decimal)))
print(json.loads('{"x": 1, "x": 2, "x": 3}'))


def no_duplicates(pairs):
    keys = [k for k, _ in pairs]
    if len(keys) != len(set(keys)):
        raise ValueError("duplicate key in object")
    return dict(pairs)


try:
    json.loads('{"x": 1, "x": 2}', object_pairs_hook=no_duplicates)
except ValueError as exc:
    print("ValueError:", exc)


def refuse(name):
    raise ValueError(f"{name!r} is not allowed")


print(json.loads('{"reading": NaN}'))
try:
    json.loads('{"reading": NaN}', parse_constant=refuse)
except ValueError as exc:
    print("ValueError:", exc)

try:
    json.loads("1" + "0" * 5000)
    print("5000-digit integer parsed")
except ValueError as exc:
    print("ValueError on a very long integer:", type(exc).__name__)
```

**You should see:**

```text
TypeError: <message>
{"when": "2026-12-01T09:30:00", "name": "caf\u00e9"}
{"when": "2026-12-01T09:30:00", "name": "café"}
{"a": [1, 2], "b": 1}
{
  "b": 1,
  "a": [
    1,
    2
  ]
}
{"b":1,"a":[1,2]}
Decimal('1.1')
{'x': 3}
ValueError: duplicate key in object
{'reading': nan}
ValueError: 'NaN' is not allowed
<see note>
```

Write down the `TypeError` message (the lesson does not record it). For the last line: on Python 3.11 or later the docs say `parse_int` limits the length of the integer string, so expect `ValueError on a very long integer: ValueError`. If you see `5000-digit integer parsed`, note your Python version.

**Why:** a `datetime` has no JSON type, so `dumps` raises until `default=` turns it into a string (common mistake 20). `ensure_ascii=True` (the default) escapes `é` as the six characters `\u00e9`, which is why the first of the two `default=` lines shows `caf\u00e9`; `False` writes it as it is. `sort_keys` makes output order stable. `separators` removes the spaces. `parse_float=Decimal` keeps `1.1` exact. Duplicate keys do not raise: the last one wins, so a checker and a consumer could see different data if they parse differently. `object_pairs_hook` lets you refuse them, and the lesson's rule is: validate the object you parsed, then pass on that same object. `parse_constant` is how you refuse `NaN` when reading.

---

## Step 21 — JSON Lines for an eval file (added 2026-11, deepening)

**Do this.** Create `step21.py` and run it. It uses `weather_schema.py` from step 4.

```python
import json

from weather_schema import check

records = [
    {"city": "Pune", "days": 3},
    {"city": "Delhi", "units": "kelvin"},
    {"city": "Goa"},
]
with open("eval.jsonl", "w", encoding="utf-8") as fp:
    for record in records:
        fp.write(json.dumps(record) + "\n")
    fp.write("\n")  # a blank line: not valid JSON Lines

with open("eval.jsonl", encoding="utf-8") as fp:
    for number, line in enumerate(fp, start=1):
        problems = check(line.rstrip("\n"))
        print(number, "ok" if not problems else problems)
```

**You should see:**

```text
1 ok
2 ['<json_path> [enum] <message>']
3 ok
4 ['not JSON: <message> (line 1, column 1)']
```

Write down the `<message>` your Python prints for the empty line; this lab does not record its wording.

Open `eval.jsonl` and run `grep kelvin eval.jsonl` in a terminal: one record, one line, easy to search.

**Why:** in JSON Lines every line is its own JSON value, so you read line by line and call `json.loads` on each. The Python `json` page has no JSON Lines API. A bad line does not stop the others. A blank line is not valid, so line 4 is reported as layer 1 (not JSON): the writer should not leave blank lines between records. The `.jsonl` extension and `\n` line ends are from the format's rules. Logs and eval records are good fits (team judgement).

---

## Step 22 — streamed tool input, simulated offline (added 2026-11, deepening)

**Do this.** Create `step22.py` and run it. No API call happens: the list of strings stands in for the `partial_json` pieces of `input_json_delta` events.

```python
import json

from pydantic_core import from_json

from weather_schema import check


def parse_tool_input(chunks):
    raw = ""
    for piece in chunks:  # each piece plays the role of partial_json
        raw += piece
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"INVALID_JSON": raw}


complete = ['{"city": "Pu', 'ne", "days": 3}']
cut_off = ['{"city": "Pune", "da']  # e.g. stopped by max_tokens

print(parse_tool_input(complete))
print(parse_tool_input(cut_off))
print(from_json('["aa", "bb", "c', allow_partial=True))
try:
    from_json('["aa", "bb", "c')
except ValueError:
    print("default from_json raises ValueError on incomplete JSON")

half = '{"city": "Pune", "days": 3, "units": "cel'
print("progress:", from_json(half, allow_partial=True))
print("check says:", check(half))
```

**You should see:**

```text
{'city': 'Pune', 'days': 3}
{'INVALID_JSON': '{"city": "Pune", "da'}
['aa', 'bb']
default from_json raises ValueError on incomplete JSON
progress: <a dict>
check says: ['not JSON: <message> (line 1, column <number>)']
```

Write down the `progress:` dictionary. The lesson documents only the array case (`['aa', 'bb']`), so for the object case look at which keys survived and whether the unfinished `units` value is there.

**Why:** the contract is to append every piece and parse once, when the block stops. The guarded parse turns a cut-off input into an error value you can send back, instead of a crash (common mistake 19). `from_json(..., allow_partial=True)` reads what has arrived so far, which is good for showing progress. The last line is the point: `check`, which runs layer 1, refuses the half-arrived text. Never run a tool on partial data. In a real loop the failure goes back as a `tool_result` with `is_error: true`, built with a JSON library. That live call needs an API key and costs money, so it is not part of this lab.

---

## Step 23 — a generated schema with `$defs` (added 2026-11, deepening)

**Do this.** Create `step23.py` and run it.

```python
import json

from jsonschema import Draft202012Validator
from pydantic import BaseModel, TypeAdapter


class FooBar(BaseModel):
    count: int


class Model(BaseModel):
    foo_bar: FooBar


schema = Model.model_json_schema()
print(json.dumps(schema, indent=2))
print(list(schema))
print(schema["properties"]["foo_bar"])

Draft202012Validator.check_schema(schema)
v = Draft202012Validator(schema)
print(v.is_valid({"foo_bar": {"count": 1}}), v.is_valid({"foo_bar": {"count": "x"}}))

other = TypeAdapter(Model).json_schema(ref_template="#/components/schemas/{model}")
print(other["properties"]["foo_bar"], "$defs" in other)
```

**You should see:** (from the Pydantic page's nested-model example)

```text
<the schema, printed with indent>
['$defs', 'properties', 'required', 'title', 'type']
{'$ref': '#/$defs/FooBar'}
True False
{'$ref': '#/components/schemas/FooBar'} True
```

The order of the keys in line 2 may differ. The page records only that the sub-model moves to top-level `$defs`, not the full output, so write the full printed schema in your notes. Find `FooBar` inside `$defs` and find `count` inside it.

**Why:** a nested model becomes a named definition and the field points at it with `$ref`, exactly as in step 15. Because Pydantic's output is draft 2020-12, python-jsonschema checks data against it. `ref_template` changes where the `$ref` points, while the definitions stay under `$defs`, so a `$ref` of that form no longer points at the `$defs` block in the same document. Do not hand that second schema to the validator without testing it: what python-jsonschema does with it was not checked. Now do the exercise from the team's advice: hand-write the equivalent schema for `Model` and compare it with the printed one, keyword by keyword.

---

## Step 24 — a local checker for the provider subset (added 2026-11, deepening)

**Do this.** Create `step24.py` and run it. It is a small linter written for this lab from the lesson's Claude table. It is not an official tool, and it does not replace sending a tiny test request. It costs nothing.

**When the subset applies.** The structured-outputs page says its limits apply to requests that use `output_config.format` or `strict: true`. An ordinary tool `input_schema` is not compiled to a grammar, so the linter's findings matter when the schema is sent as strict or as `output_config.format`. For an ordinary tool they are advice, not rejections.

```python
from jsonschema import Draft202012Validator

D = "https://json-schema.org/draft/2020-12/schema"
UNSUPPORTED = {"oneOf", "not", "minimum", "maximum", "multipleOf", "minLength", "maxLength"}
HOLDS_SCHEMAS = {"properties", "$defs", "definitions"}


def lint(node, path="$"):
    problems = []
    if isinstance(node, dict):
        if node.get("type") == "object" and node.get("additionalProperties") is not False:
            problems.append(f'{path}: object needs "additionalProperties": false')
        for key, value in node.items():
            if key in HOLDS_SCHEMAS and isinstance(value, dict):
                for name, sub in value.items():
                    problems += lint(sub, f"{path}.{key}.{name}")
                continue
            if key in UNSUPPORTED:
                problems.append(f"{path}: {key!r} is not supported")
            if key == "minItems" and value not in (0, 1):
                problems.append(f"{path}: minItems other than 0 or 1 is not supported")
            if key == "$ref" and value == "#":
                problems.append(f"{path}: recursive schema is not supported")
            problems += lint(value, f"{path}.{key}")
    elif isinstance(node, list):
        for i, item in enumerate(node):
            problems += lint(item, f"{path}[{i}]")
    return problems


candidate = {
    "$schema": D,
    "type": "object",
    "properties": {
        "days": {"type": "integer", "minimum": 1, "maximum": 7},
        "city": {"type": "string", "minLength": 1},
        "mode": {"oneOf": [{"const": "a"}, {"const": "b"}]},
    },
    "required": ["city"],
}
provider = {
    "$schema": D,
    "type": "object",
    "properties": {
        "days": {"type": "integer", "description": "Number of days, 1 to 7."},
        "city": {"type": "string", "description": "City name, at least one character."},
        "mode": {"anyOf": [{"const": "a"}, {"const": "b"}]},
    },
    "required": ["city"],
    "additionalProperties": False,
}

for line in lint(candidate):
    print(line)
print("provider version:", lint(provider))

local = Draft202012Validator(candidate)
sent = Draft202012Validator(provider)
bad = {"city": "Pune", "days": 9}
print("local second step:", local.is_valid(bad), "| provider schema alone:", sent.is_valid(bad))
```

**You should see:**

```text
$: object needs "additionalProperties": false
$.properties.days: 'minimum' is not supported
$.properties.days: 'maximum' is not supported
$.properties.city: 'minLength' is not supported
$.properties.mode: 'oneOf' is not supported
provider version: []
local second step: False | provider schema alone: True
```

**Why:** this follows lesson section 7. The Claude structured-outputs page lists `minimum`, `maximum`, `minLength` and `oneOf` as unsupported and requires `additionalProperties` to be `false`, when the schema is sent as strict or as `output_config.format`. So the schema you send in that case is the common subset, with the rules said in words in `description`. The stricter rules stay in a second, local validator, which is how `days: 9` is still rejected. The Claude SDK helper `transform_schema()` does a version of this, and also validates the reply against the original schema; it needs the `anthropic` package, so it is not used here. Limits of this lab linter: it knows only the keywords in its set (it does not know the 20-strict-tool, 24-optional-parameter or 16-union limits, which the page counts as a combined total across all strict schemas in a single request), and it would wrongly flag an `enum` or `default` value that happens to contain a dict with such a key. A real 400 error "with details" is what a provider returns; the page gives no exact text. Provider limits change, so test a tiny request before relying on this table.

---

## Step 25 (optional) — another validator, `fastjsonschema` (added 2026-11, deepening)

**Do this.** `pip install fastjsonschema`, then create `step25.py` and run it.

```python
import fastjsonschema

validate_weather = fastjsonschema.compile({
    "type": "object",
    "properties": {
        "city": {"type": "string", "minLength": 1},
        "days": {"type": "integer", "minimum": 1, "maximum": 7, "default": 3},
    },
    "required": ["city"],
    "additionalProperties": False,
})

print(validate_weather({"city": "Pune"}))
try:
    validate_weather({"city": "Pune", "days": 9})
except fastjsonschema.JsonSchemaValueException as exc:
    print(type(exc).__name__, "|", exc.message)
```

**You should see:** `{'city': 'Pune', 'days': 3}` (reasoned from its docs: `default` is applied and the transformed data is returned), then a line naming `JsonSchemaValueException` and a message you should write down.

**Why:** `compile` returns a function, so compile once and reuse, as with `Draft202012Validator`. There is no `$schema` here because it supports only drafts 04, 06 and 07 (07 when there is none), so it cannot read the 2020-12 keywords from steps 15 to 18. Unlike `jsonschema`, it applies `default` and returns the transformed data. Its exception class carries `message`, `value`, `name`, `path`, `rule` and `rule_definition`: print a few for your bad input and compare with the `ValidationError` attributes from step 6. The speed claim in the lesson is the author's own benchmark. Content team's judgement: use it only for high-volume validation of draft 7 or older schemas.

---

## Finish

1. Keep `weather_schema.py`. Topic 2.2 writes a tool's `input_schema` in the same form.
2. Leave the virtual environment with `deactivate` when you stop for the day. Keep the folder: the exercise and the debug task use the same environment.
3. Answer the "Explain it back" questions in `lesson.md` section 9 (1-3 now; 4-8 after the deepening steps), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] `json.dumps` returning a `str`, and a tuple coming back from `json.loads` as a `list`.
- [ ] A `json.JSONDecodeError` with its `msg`, `lineno`, `colno` and `pos`.
- [ ] Wrong-shaped JSON that `json.loads` accepted without complaint.
- [ ] Three errors reported at once by `iter_errors`, and only one by `validate`.
- [ ] One failing case for each of `required`, `type`, `minLength`, `enum`, `minimum`, `maximum` and `additionalProperties`.
- [ ] `{}` passing when `required` is removed, and a typo passing when `additionalProperties` is removed.
- [ ] `null` rejected where an absent property was accepted.
- [ ] `1.0` accepted as an integer, and your own note of what `true` does.
- [ ] An unanchored `pattern` accepting a sentence.
- [ ] A `SchemaError` from `check_schema`.
- [ ] `format` ignored without a format checker.

Added 2026-11 (deepening), steps 15 to 25:

- [ ] One `$defs` rule used by two properties, and a recursive `$ref: "#"` error with a deep `path`.
- [ ] `oneOf` failing on a value that matches both branches, and a `const` discriminator making the branches exclusive.
- [ ] A closed `allOf` base rejecting a valid property, and your own result for `unevaluatedProperties`.
- [ ] `dependentRequired` and `if` without `required` behaving as the lesson says, with your own results written down.
- [ ] `default` not applied after validation, and `["string", "null"]` and `anyOf` accepting the same values.
- [ ] A `datetime` raising `TypeError` until `default=` was given; duplicate keys silently resolved to the last one.
- [ ] A JSON Lines file with one invalid record and one blank line reported by line number.
- [ ] `from_json(..., allow_partial=True)` showing progress while the layer 1 `check` refuses the same text.
- [ ] A nested Pydantic model producing `$defs` and `$ref`, and your note on `extra='forbid'`.
- [ ] A local lint flagging `minimum`, `maximum`, `minLength`, `oneOf` and missing `additionalProperties: false`.

**Your notes from this lab** (you were asked to write these down): the `msg`, `colno` and `pos` from step 2; what `json_path` prints for a top-level error and for a property error (step 4); the `path` of the `required` error (step 6); and whether `true` passes as an integer (step 9). Also write down (added 2026-11, deepening): the `json_path` and `schema_path` from step 15, your `unevaluatedProperties` and `dependent*` results (steps 17 and 18), whether `additionalProperties` appeared for `extra='forbid'` (step 19), and the partial object from step 22. The exercise and the quiz refer back to them.
