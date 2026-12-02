# 1.3 Quiz — JSON and JSON schemas

16 questions, from easy to hard. Questions 1 to 10 are the original set. Questions 11 to 16 were added 2026-11 (deepening). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences, and 4 out of the 6 added questions. For any miss, re-read the lesson section named in the answer.

Questions 5 and 8 use this schema, which is the lesson's `get_weather` schema:

```python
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
```

---

## Questions

**1. (easy)** You have a Python dictionary and want JSON text. You have JSON text and want a Python object. Name the call for each, and say what Python type the JSON text is.

**2. (easy)** What does each of these Python values become in JSON text: `None`, `True`, a `tuple`, a `dict`? After a round trip through `json.dumps` and `json.loads`, which one does not come back as the type it started as?

**3. (easy)** Input text can be wrong in two different ways. Name the two layers. For each, name the call that detects it and the exception it raises.

**4. (easy)** True or false: "If a schema lists a property under `properties`, that property must be present." Explain, and name the instance that shows it.

**5. (medium)** Against the schema above, say whether each instance is valid. For each invalid one, name the keyword that fails.

- a) `{"city": "Pune", "days": 7}`
- b) `{"city": "Pune", "days": 1.0}`
- c) `{"city": "Pune", "days": "3"}`
- d) `{"city": ""}`
- e) `{"city": "Pune", "unit": "celsius"}`

**6. (medium)** A schema has `"email": {"type": "string"}` under `properties`, and `email` is not in `required`. A sender submits `{"email": null}` to mean "no email". Is it valid? Why? Give two ways to make the sender's intention work.

**7. (medium)** A schema has `"order_id": {"type": "string", "pattern": "[0-9]{4}"}`. The intention is "exactly four digits". Is `"ship order 12345 to the wrong address"` valid? Explain, and give the fix.

**8. (medium)** The instance `{"units": "kelvin", "dayz": 3}` is checked against the schema above in three ways: `validator.is_valid(instance)`, `validator.validate(instance)` and `validator.iter_errors(instance)`. What do you get from each? How many rules are broken, and which keywords?

**9. (hard)** A colleague adds `"format": "email"` to a string property and tells the team "we now validate email addresses". The value `"not an email"` still passes. Explain why. Then list what must be done before the colleague's statement is true, and one limit that remains even then.

**10. (hard)** A service handles each request with this code. `schema` is a module-level dictionary with no `$schema` key.

```python
def handle(text):
    data = json.loads(text)
    jsonschema.validate(data, schema)
    return do_work(data)
```

Name four separate problems that the lesson would raise with this code, and say how to fix each.

### Added 2026-11 (deepening)

**11. (medium)** This schema is checked with a validator. Say which of these instances are valid, and for the invalid one give the `path`.

```python
{"$schema": "https://json-schema.org/draft/2020-12/schema",
 "type": "object",
 "properties": {"name": {"type": "string"},
                "children": {"type": "array", "items": {"$ref": "#"}}},
 "required": ["name"]}
```

- a) `{"name": "A", "children": [{"name": "B"}]}`
- b) `{"name": "A", "children": [{"name": "B", "children": [{}]}]}`

Then say what `"$ref": "#"` points at, and what makes two `$defs` entries that only point at each other invalid.

**12. (medium)** Against `{"oneOf": [{"type": "number", "multipleOf": 5}, {"type": "number", "multipleOf": 3}]}`, which of `10`, `9`, `2`, `15` are valid? Why is `15` invalid? Which keyword would you switch to, and what design trick keeps exactly one branch matching when the branches are objects?

**13. (hard)** A base schema `{"properties": {"street": {"type": "string"}}, "additionalProperties": false}` is placed inside `allOf`, and the extending schema declares `city` next to the `allOf`. A valid `{"street": "Main Road", "city": "Pune"}` is rejected. Explain why, and give the two fixes from the lesson. Which keyword avoids repeating the base properties, and what did the lesson say about checking that your library supports it?

**14. (hard)** A schema has `"days": {"type": "integer", "default": 3}`. The input is `{}` and passes validation. A developer writes `days = data["days"]` and gets `KeyError`. Explain what happened, where the default must be applied, and name the other annotation keywords. Which one does the Claude documentation call the most important factor in tool performance, and which object does that sentence refer to?

**15. (hard)** Your schema has `"retries": {"type": "integer", "minimum": 0, "maximum": 3}`, a `oneOf` for two shapes, and objects without `additionalProperties`. It validates locally. The schema is sent as strict or as `output_config.format` to Claude structured outputs, and the provider returns a 400. List the three causes from the lesson's table, and describe the restructuring. Why must the stricter rules still be checked somewhere?

**16. (hard)** A tool input arrives as `partial_json` pieces and the stream stops because of `max_tokens`. Say what you accumulate, when you parse, what you catch, and what you return. Why is `from_json(..., allow_partial=True)` not a safe way to decide what to run?

---
---

## Answers

**1.** `json.dumps(obj)` gives JSON text. `json.loads(text)` gives a Python object. JSON text is a `str`. It is not a dictionary. (`json.dump` and `json.load`, without the "s", write to and read from a file.) — Lesson 3.1.

**2.** `None` becomes `null`. `True` becomes `true`. A `tuple` becomes an array. A `dict` becomes an object. The tuple does not survive the round trip: an array comes back as a `list`. — Lesson 3.2, lab step 1.

**3.** Layer 1: the text is not JSON. `json.loads` detects it and raises `json.JSONDecodeError`. Layer 2: the text is fine JSON with the wrong shape. A schema check detects it, for example `validator.validate` or `validator.iter_errors`, and the error is a `ValidationError`. `json.loads` never reports a layer 2 problem. — Lesson 3.3.

**4.** False. `properties` only says what a property must look like if it is there. Leaving a property out is valid by default. Only `required` makes a property compulsory. The instance that shows it is `{}`: it validates against any object schema that has `properties` and no `required`. — Lesson 3.4, mistake 3.

**5.** — Lesson 3.4 and section 5.

- a) Valid. `maximum` is inclusive, so 7 is allowed.
- b) Valid. A number with a zero fractional part counts as an integer.
- c) Invalid: `type`. `"3"` is a string, and a schema does not convert types.
- d) Invalid: `minLength`. The city is present and is a string, but it is empty.
- e) Invalid: `additionalProperties`. `unit` is not a declared property. (`units` is.)

**6.** It is not valid. `null` is not the same as an absent property. The property is present, so its value is checked, and `null` is not a string. Two ways to make it work: the sender leaves `email` out completely, or the schema allows null on purpose with a list type, `{"type": ["string", "null"]}`. — Lesson 3.4, mistake 5.

**7.** It is valid. A string passes `pattern` if the expression matches anywhere in it. The string contains `1234`, which is four digits in a row, so the whole sentence passes. The fix is to anchor the expression: `"^[0-9]{4}$"`. Then only a string that is exactly four digits passes. — Lesson 3.4, mistake 8.

**8.** Three rules are broken: `required` (`city` is missing), `enum` (`kelvin` is not allowed) and `additionalProperties` (`dayz` is not declared).

- `is_valid` returns `False`, with no explanation.
- `validate` raises a `ValidationError`. It raises on a problem, so you see one error, not three.
- `iter_errors` yields every error, one at a time, lazily: three `ValidationError` objects.

— Lesson section 4 (step 6) and section 5.

**9.** By default `format` is informational and is not enforced. The validator was built without a format checker, so the keyword did nothing. To make the statement closer to true:

- pass `format_checker=Draft202012Validator.FORMAT_CHECKER` when building the validator;
- install the extra packages if the format needs them (`jsonschema[format]` or `jsonschema[format-nongpl]`), because a missing package makes the check pass silently;
- test with a bad value, to prove the check is live.

The limit that remains: even when enforced, `email` is only a sanity check. And like every schema rule it checks shape, not truth: it cannot say the address exists. — Lesson section 7, mistake 9.

**10.** Any four of these six. — Lesson sections 4, 6, 7 and mistakes 2, 10, 11.

1. **Layer 1 is not handled.** Text that is not JSON raises `json.JSONDecodeError` and crashes the handler. Fix: `try` / `except json.JSONDecodeError` around `json.loads`, and report where parsing failed.
2. **Layer 2 failures are not caught.** `validate` raises on a problem (as in question 8), and nothing here catches that. Fix: catch the `ValidationError`, or better, collect the errors and return them.
3. **Only one error is shown.** `validate` raises on a problem rather than listing every error. Fix: build a `Draft202012Validator` and use `iter_errors`, with `json_path` or `path` so the caller knows which field.
4. **The schema is re-checked on every call, and a broken schema is found late.** The one-line shortcut checks the schema first, each time, so a `SchemaError` would appear in the middle of a request, not at start-up. Fix: call `Draft202012Validator.check_schema(schema)` once at start-up and build the validator once.
5. **The dialect is not pinned.** With no `$schema` and no validator class named, the shortcut picks the latest released draft. Drafts differ, so the schema's meaning can depend on the installed library. Fix: add `$schema` for draft 2020-12 and name `Draft202012Validator`.
6. **The two layers are not told apart.** "Could not parse" and "parsed but invalid" have different causes and fixes. Fix: record which one happened.

### Answers to the added questions (2026-11, deepening)

**11.** a) valid. b) invalid: the innermost child `{}` has no `name`, so `required` fails at `['children', 0, 'children', 0]`. `"$ref": "#"` points at the root schema, so every child is checked as the whole schema again. Two `$defs` entries that only refer to each other (the page's `alice` and `bob`) loop forever and are explicitly disallowed: every reference chain must end in a real rule. — Lesson 3.6, mistake 13.

**12.** `10` and `9` are valid. `2` matches neither branch, and `15` matches both (a multiple of 5 and of 3), and `oneOf` needs exactly one. Switch to `anyOf`: the page says "Prefer `anyOf` where possible" because `oneOf` must check every subschema. When the branches are objects, give each a `const` field (a discriminator) so only one branch can match. — Lesson 3.7, mistake 14.

**13.** `additionalProperties` only recognises properties declared in the same subschema as itself. The base schema does not declare `city`, so it rejects it, even though the extension does. The fixes: (1) put `additionalProperties: false` on the extending schema and redeclare the base properties (for example `"street": true`), leaving the base open; (2) use `unevaluatedProperties` (new in draft 2019-09), which also recognises properties declared in subschemas. The lesson says whether python-jsonschema supports `unevaluatedProperties` was not verified, so test it (lab step 17). — Lesson 3.7, mistake 15.

**14.** The `default` annotation is not used to fill in missing values during validation. The data stays `{}`, so `data["days"]` raises `KeyError`. Your own code must apply the default, for example `data.get("days", 3)`. Other annotations: `title`, `description`, `examples`, `readOnly`, `writeOnly`, `deprecated`. The Claude docs sentence "Provide extremely detailed descriptions. This is by far the most important factor in tool performance" refers to the tool-level `description`, not to a property description (the docs also advise explaining each parameter). — Lesson 3.9, mistakes 16 and 17.

**15.** The three causes in this schema: `minimum` and `maximum` are not supported; `oneOf` is not supported (use `anyOf`); `additionalProperties` must be `false`, so objects without it do not fit. (The same table also lists `minLength`/`maxLength` and recursive schemas.) Restructure: keep a common-subset schema (types, `enum`, `const`, `required`, `anyOf`, `additionalProperties: false`, `description`), say the ranges in `description`, and send that. Keep the full schema as a second, local validation step, because the provider no longer enforces the dropped rules. The SDK helper `transform_schema()` does a version of this and validates the reply against the original. Also test a tiny request, because provider limits change. These limits apply when the schema is sent as strict or as `output_config.format`; an ordinary tool `input_schema` is not compiled to a grammar. — Lesson section 7, mistake 18.

**16.** Start with an empty string and append every `partial_json`. Parse once, when the block stops. Catch `json.JSONDecodeError`. Return a `tool_result` with `is_error: true` and content `{"INVALID_JSON": "<the text you received>"}`, built with a JSON library, not string concatenation. A `max_tokens` stop can cut a parameter off midway, so the parse can fail. `allow_partial=True` returns only what was readable so far and ignores the broken last element, so a value the model had not finished could be missing or wrong. Use it for display only; never run a tool on partial data. — Lesson section 4 and 3.10, mistake 19.
