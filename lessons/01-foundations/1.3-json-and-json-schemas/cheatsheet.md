# 1.3 JSON and JSON schemas: cheat sheet

**What it is:** JSON is a text format for data; a JSON schema is plain data that describes what valid JSON data looks like, so you can check input before your function runs.

**Maturity:** Established (content team's judgement). Several schema "drafts" exist, so always say which one you use. This sheet uses draft 2020-12.
**Code status:** the lesson's two code samples are labelled "(learning prototype)". "Not run by the content team": you run and verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| JSON | Text format for data. In Python it is a `str`, not a dict. |
| Parsing | Turning JSON text into Python objects (`json.loads`). |
| Object / property | Set of named values (like a dict) / one named value in it. |
| Array | Ordered list of values. |
| Schema | A description of valid data. Itself JSON: an object whose properties are keywords. |
| Keyword | One rule in a schema (`type`, `required`, ...). |
| Instance | The data being checked. |
| Validate | Check an instance against a schema. |
| Subschema | The small schema for one property inside `properties`. |
| Draft / dialect | A version of JSON Schema. `$schema` declares which. |
| Validator | Object built from one schema that can check many instances (`Draft202012Validator`). |
| Layer 1 / Layer 2 | Text is not JSON / text is JSON but wrong shape. |
| Lazily | Errors produced as you loop, not all up front. |

## 2. How it works

```mermaid
flowchart TD
    A["Input text (str)"] --> B{"Layer 1: json.loads"}
    B -- "cannot parse" --> E1["JSONDecodeError: msg, lineno, colno, pos"]
    B -- "parsed" --> C["Python object"]
    S["Schema (dict)"] --> K{"check_schema"}
    K -- "bad schema" --> E0["SchemaError"]
    K -- "fine" --> V["Draft202012Validator(schema)"]
    C --> D{"Layer 2: iter_errors"}
    V --> D
    D -- "errors" --> E2["ValidationError: message, validator, json_path"]
    D -- "none" --> F["Safe to pass to your function"]
```

1. Write the schema as a Python dict.
2. `check_schema` it once at start-up (raises `SchemaError`).
3. Build the validator once and reuse it.
4. Input arrives as a `str`.
5. Layer 1: `json.loads`; on `JSONDecodeError` stop and report.
6. Layer 2: validate with `is_valid`, `validate` or `iter_errors`.
7. Read each error: `message`, `validator`, `path`, `json_path`.
8. No errors: hand the data to your function.

## 3. Syntax and commands

Python to JSON text and back (the "s" means string):

```python
json.dumps(obj)    # object -> str
json.loads(s)      # str/bytes/bytearray -> object
json.dump(obj, fp) # object -> file
json.load(fp)      # file -> object
```

Install: `pip install jsonschema` (4.26.0 checked, needs Python 3.10+).

Schema skeleton (from the lesson's `get_weather` example):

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

Both layers, validator built once:

```python
Draft202012Validator.check_schema(schema)
validator = Draft202012Validator(schema)
try:
    data = json.loads(text)
except json.JSONDecodeError as exc:
    return [f"not JSON: {exc.msg} (line {exc.lineno}, column {exc.colno})"]
errors = sorted(validator.iter_errors(data), key=str)
return [f"{e.json_path} [{e.validator}] {e.message}" for e in errors]
```

Three ways to ask (layer 2):

| Call | Result |
|---|---|
| `validator.is_valid(instance)` | `True` / `False` |
| `validator.validate(instance)` | `None` or raises `ValidationError` |
| `validator.iter_errors(instance)` | every error, lazily |

Other keywords:

| Rule | Keyword |
|---|---|
| Number range | `minimum`, `maximum` (inclusive); `exclusiveMinimum`, `exclusiveMaximum` (strict); `multipleOf` |
| String | `minLength`, `maxLength`, `pattern` (ECMA 262; use `^...$`) |
| Array | `items`, `minItems`, `maxItems`, `uniqueItems: true` |
| Several types | `{"type": ["string", "null"]}` |
| `ValidationError` attributes | `message`, `validator`, `validator_value`, `instance`, `path`, `json_path` |

Enforce `format`: `format_checker=Draft202012Validator.FORMAT_CHECKER`; extras `jsonschema[format]` or `jsonschema[format-nongpl]`.

Pydantic route (from 1.2; schema complies with draft 2020-12):

```python
Model.model_json_schema()
TypeAdapter(list[int]).json_schema()
```

Valid JSON text rules (RFC 8259): double quotes, lowercase `true`/`false`/`null`, no trailing comma.
Types map: object=dict, array=list (tuple too), string=str, number=int/float, true/false=True/False, null=None.

### 3b. Added 2026-11 (deepening): more keywords

| Need | Keyword and rule |
|---|---|
| Reuse | `"$defs": {"name": {...}}` plus `{"$ref": "#/$defs/name"}`. Recursion: `{"$ref": "#"}`. `$id` sets base URI; `$anchor` names a subschema. Drafts 4-7 ignore siblings of `$ref`. |
| AND / OR / XOR / NOT | `allOf` / `anyOf` / `oneOf` / `not`. `oneOf` fails if two branches match (`15` vs multipleOf 5 and 3). Prefer `anyOf`. |
| Single value | `const` |
| Field needs field | `dependentRequired` (one way); `dependentSchemas` |
| Branch on a field | `if` / `then` / `else` (missing `then`/`else` = true; missing property makes `if` valid) |
| Key names | `patternProperties` (unanchored), `propertyNames` (draft 6+) |
| Closed schema with `allOf` | `unevaluatedProperties` (2019-09+); `additionalProperties` sees only its own subschema |
| Describe | `title`, `description`, `examples`, `default` (hint only, not applied), `deprecated`. Not validation. |
| Nullable | `{"type": ["string", "null"]}` (hand-written, OpenAI) or `anyOf` with `{"type": "null"}` (Pydantic) |

`json.dumps` options: `default=` (non-serialisable objects), `sort_keys=True`, `ensure_ascii=False`, `indent=2`, `separators=(",", ":")` (most compact), `allow_nan=False`. `loads`: `parse_float=Decimal`, `object_pairs_hook`; duplicate keys: last wins. Datetime needs `default=`.
JSON Lines: one JSON value per line, UTF-8, no blank lines, `.jsonl`. JSON Pointer `/a~1b` (`~1` = `/`, `~0` = `~`) is for `$ref`; JSONPath `$.a.b` is a different syntax.
Streamed input: `content_block_start` (`input: {}`), `input_json_delta` pieces (`partial_json`), parse on `content_block_stop`; guard with `try/except json.JSONDecodeError`; error `tool_result` has `is_error: true` and `{"INVALID_JSON": ...}`. `pydantic_core.from_json(x, allow_partial=True)`: display only.
Pydantic nested model: sub-model moves to `$defs`, field becomes `{"$ref": "#/$defs/Name"}`. `Field(description=...)` gives `description`; `mode` defaults to `'validation'`. What `extra='forbid'` emits: not verified.

Provider subsets (Emerging; test with a tiny request):

| | Claude structured outputs | OpenAI structured outputs |
|---|---|---|
| Rejects | recursion, `oneOf`, `not`, `minimum`/`maximum`/`multipleOf`, `minLength`/`maxLength`, `minItems` beyond 0/1, `additionalProperties` other than `false` | `allOf`, `not`, `dependentRequired`, `dependentSchemas`, `if`/`then`/`else` |
| Needs | `additionalProperties: false`; SDK `transform_schema()` can adapt a schema | all fields `required`; `additionalProperties: false` in every object; optional as `["string","null"]` |
| Limits | 20 strict tools; 24 optional params; 16 union-type params; 180 s compile; 400 "Schema is too complex for compilation" | 5,000 properties, 10 levels (summary-read, unconfirmed); root must be an object |
| Output caveats | `refusal` and `max_tokens` stops can break the schema; compare enums case-insensitively | |

Tool definitions (Claude): `name` matches `^[a-zA-Z0-9_-]{1,128}$`; `input_schema` is JSON Schema; detailed `description` is "by far the most important factor in tool performance"; `input_examples` must match the schema (check sometimes skipped, e.g. with `pattern`).
`fastjsonschema`: drafts 4/6/7 only; `compile` once; formats enforced by default; no 2020-12. Use `jsonschema` for 2020-12.

## 4. Decision rules

- Use a hand-written schema when a tool or function takes JSON input from outside. Not when data never leaves your Python code and a 1.2 typed model already guards it (duplicate work).
- Use `iter_errors` when the caller needs every problem with its location. Not `jsonschema.validate(...)`, which raises on a problem and re-checks the schema every call.
- Use `is_valid` when you only need yes/no. Not when you must explain what was wrong.
- Use `additionalProperties: false` on schemas that guard a function (content team advice), so typos like `dayz` are reported. Caution: with `allOf` it can reject valid properties; `unevaluatedProperties` (draft 2019-09) avoids this.
- Use `best_match` when you want one error to show. Not in tests that depend on which error it picks (a heuristic, may change between versions).
- Use `{"type": ["string", "null"]}` when `null` is meant as "no value". Otherwise leave the property out.
- Use a schema for shape only. Not for rules needing outside facts ("city exists", "user may see this record"): write those as code.
- Use a Pydantic-generated schema for one source of truth. Hand-write first so you can read and judge what it produces.

## 5. Common mistakes

- Treating JSON text as a dict -> `json.loads` first.
- Catching only one layer -> handle `JSONDecodeError`, then validate.
- Forgetting `required` (`{}` validates) -> list compulsory names.
- Assuming extras are rejected -> `"additionalProperties": false`.
- Treating `null` as absent -> leave it out, or allow null via a list type.
- Numbers sent as strings (`"42"` fails `number`) -> send a real number; schemas do not convert.
- Expecting `integer` to reject `1.0` -> it accepts it (zero fractional part).
- Unanchored `pattern` -> wrap in `^` and `$`.
- Trusting `format` -> pass a format checker, install extras, test a bad value.
- No `$schema` -> add the draft 2020-12 URL (Draft 4 makes `exclusiveMinimum` a boolean).
- Never checking the schema -> `check_schema` once at start-up.
- Assuming `true` vs `integer` -> jsonschema's main-branch source rejects `bool` as integer/number; confirm on your install (lab step 9) and keep a test.
- `$ref` loop with no content (`alice` <-> `bob`) -> end every chain in a real rule. (added 2026-11)
- `oneOf` with overlapping branches (`15` matches 5 and 3) -> `anyOf`, or exclusive branches. (added 2026-11)
- `allOf` to extend a closed schema -> `unevaluatedProperties`, or redeclare properties. (added 2026-11)
- Expecting `default` to fill gaps -> it is a hint; apply defaults in code. (added 2026-11)
- Provider 400 on a locally valid schema -> use the common subset, move `minimum`/`minLength` to a local step. (added 2026-11)
- Parsing streamed input early -> accumulate `partial_json`, parse on `content_block_stop`, catch `JSONDecodeError`. (added 2026-11)
- `datetime`/`Decimal` in `dumps` gives `TypeError` -> `default=` or a `JSONEncoder` subclass. (added 2026-11)

## 6. Numbers and limits

- jsonschema 4.26.0, released January 7, 2026, needs Python 3.10+ (PyPI, via resources.md).
- Draft in use: 2020-12.
- `minLength 2, maxLength 3`: `"AB"`, `"ABC"` pass; `"A"`, `"ABCD"` fail (string page).
- `minimum 0, exclusiveMaximum 100`: `-1` fails; `0`, `10`, `99` pass (numeric page).
- `multipleOf 10`: `0`, `10`, `20` pass, `23` fails. `multipleOf 0.01`: `4.02` passes, `4.021` fails.
- `uniqueItems`: `[1,2,3,3,4]` fails. `items` number: `[1,2,"3",4,5]` fails, `[]` passes (array page).
- Python `json` accepts `NaN`/`Infinity` by default; `allow_nan=False` in `dumps` raises `ValueError`; `parse_constant` in `loads` can reject them.
- Not run by the content team: no lesson code was run; expected results are reasoned from the rules.

## 7. Interview one-liners

1. **Input arrives as a JSON string. What first?** Parse with `json.loads` (layer 1, `JSONDecodeError`), then validate the object against the schema (layer 2); only if both pass call the function. Log the layers separately.
2. **Schema for `get_weather`: which defaults do you override?** Nothing is required by default, so add `required`; extras are allowed by default, so set `additionalProperties: false`. Use `enum`, `integer` with `minimum`/`maximum`, `minLength`.
3. **Why hand-write a schema if you have Pydantic?** Pydantic can generate it (`model_json_schema()`), but you must read and judge the output, and tool inputs are JSON Schema objects. Skip it if a typed model already guards internal data.
4. **Passed validation: is it safe?** No. A schema checks shape, not truth or permission. `format` is not enforced by default, `pattern` matches anywhere unless anchored, extras pass unless forbidden.
5. **A setting was silently ignored but validation passed. Why?** Likely a misspelt property: undeclared properties are ignored by default and the real one is absent. Fix: set `additionalProperties: false` so the misspelt property is reported.

## 8. Links

- Structuring (`$defs`, `$ref`): https://json-schema.org/understanding-json-schema/structuring
- Combining, conditionals, const, annotations: https://json-schema.org/understanding-json-schema/reference/combining
- Claude structured outputs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Claude define tools: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- OpenAI structured outputs: https://developers.openai.com/api/docs/guides/structured-outputs

- Understanding JSON Schema (object page, plus type, numeric, string, array, enum): https://json-schema.org/understanding-json-schema/reference/object
- python-jsonschema, Schema Validation: https://python-jsonschema.readthedocs.io/en/stable/validate/
- python-jsonschema, Handling Validation Errors: https://python-jsonschema.readthedocs.io/en/stable/errors/

## 9. Explain it back

Answer in your own words, without looking at the lesson. Write your answers down.

1. A string meant as `get_weather` input arrives. Describe the two separate ways it can be wrong. For each, name the call that detects it, the exception raised, and one attribute you would read to find the problem.
2. Using the schema in sample 1, say whether each is valid and which keyword decides it: `{}`, `{"city": "Pune", "days": 7}`, `{"city": "Pune", "days": 1.0}`, `{"city": "Pune", "days": "3"}`, `{"city": "Pune", "unit": "celsius"}`. Then say what would change if you deleted the `additionalProperties` line.
3. Why call `check_schema` and include `$schema`, when the code runs without either? Give one concrete thing that can go wrong for each if you leave it out.
