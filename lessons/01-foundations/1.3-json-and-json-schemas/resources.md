# Resource brief: 1.3 JSON and JSON schemas

Outcome: write a JSON schema by hand for a function's inputs and validate good and bad data against it. Prerequisite: 1.2. JD: R2. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary. No page was read in raw form. No notes in TOPICS.md "Notes for the content team" name topic 1.3. The 1.2 lesson (lessons/01-foundations/1.2-type-hints-data-models/lesson.md) now exists and was read on 2026-11-26. It uses Pydantic v2 with `BaseModel`, `User` and `Order` models, `Field`, `ConfigDict(extra='forbid')` and `model_json_schema()` (it defers JSON Schema to 1.3). It does not use `TypeAdapter`; that name comes only from the Pydantic JSON Schema page (fact 26 and sample C).

## 1. Key facts

1. Python `json` module: `json.dumps(obj, *, skipkeys=False, ensure_ascii=True, check_circular=True, allow_nan=True, cls=None, indent=None, separators=None, default=None, sort_keys=False, **kw)` returns a `str`. `json.dump(obj, fp, ...)` writes to a file object. https://docs.python.org/3/library/json.html
2. `json.loads(s, ...)` takes `str`, `bytes` or `bytearray`. `json.load(fp, ...)` reads from a file object. https://docs.python.org/3/library/json.html
3. Bad JSON text raises `json.JSONDecodeError(msg, doc, pos)`, a subclass of `ValueError`. Attributes: `msg` (unformatted message), `doc` (document parsed), `pos` (start index of failure), `lineno`, `colno`. https://docs.python.org/3/library/json.html
4. Python to JSON mapping: dict -> object, list/tuple -> array, str -> string, int/float -> number, True -> true, False -> false, None -> null. https://docs.python.org/3/library/json.html
5. By default Python accepts and emits `NaN` and `Infinity` although the RFC does not permit them. `allow_nan=False` in `dumps` raises `ValueError`. In `loads`, `parse_constant` can reject them. https://docs.python.org/3/library/json.html
6. JSON Schema type names (the `type` keyword). Page lists array, boolean, null, numeric types, object, string. Python analogs: string=str, number=int/float, object=dict, array=list, boolean=bool, null=None. https://json-schema.org/understanding-json-schema/reference/type
7. `type` may be a list: `{ "type": ["number", "string"] }` accepts `42` and a string, rejects an array of strings. `{ "type": "number" }` accepts `42` and `42.0`, rejects `"42"`. https://json-schema.org/understanding-json-schema/reference/type
8. `integer`: "Numbers with a zero fractional part are considered integers", so `1.0` is valid. `3.1415926` and `"42"` are rejected. https://json-schema.org/understanding-json-schema/reference/numeric
9. `properties` maps property names to subschemas. Properties not named are ignored by this keyword. Omitting a property is valid by default. The page shows an address object, `{ "number": "1600", "street_name": "Pennsylvania", "street_type": "Avenue" }`, introduced by "If we provide the number in the wrong type, it is invalid:", and marks it not compliant to schema (re-opened 2026-11-26). The page does not show a bare `{ "number": "1600" }` example. https://json-schema.org/understanding-json-schema/reference/object
10. `required` is an array of unique strings. The default is that nothing is required. `"email": null` fails when a string is required: in JSON, `null` is not the same as an absent property. https://json-schema.org/understanding-json-schema/reference/object
11. `additionalProperties`: default allows extra properties. `false` disallows any extras. It can also be a schema (e.g. `{ "type": "string" }`) that extras must match. https://json-schema.org/understanding-json-schema/reference/object
12. `additionalProperties` only recognises properties declared in the same subschema, so extending with `allOf` can flag valid properties. `unevaluatedProperties` (new in draft 2019-09) avoids this. https://json-schema.org/understanding-json-schema/reference/object
13. `minimum` is inclusive (x >= minimum). `exclusiveMinimum` means x > value and `maximum` means x <= value. Example `{ "type": "number", "minimum": 0, "exclusiveMaximum": 100 }`: `-1` rejected, `0`, `10`, `99` valid. In Draft 4, `exclusiveMinimum`/`exclusiveMaximum` are booleans. https://json-schema.org/understanding-json-schema/reference/numeric
14. `multipleOf` "may be set to any positive number". Page example 1: `{ "type": "number", "multipleOf": 10 }` accepts `0`, `10`, `20`, rejects `23`. Page example 2: "The multiple can be a floating point number": `{ "type": "number", "multipleOf": 0.01 }` accepts `4.02`, rejects `4.021`. Both examples confirmed in the page's markdown source (re-checked 2026-11-26): https://json-schema.org/understanding-json-schema/reference/numeric and https://raw.githubusercontent.com/json-schema-org/website/main/pages/understanding-json-schema/reference/numeric.md
15. Strings: `minLength` and `maxLength` must be non-negative numbers. With `{ "type": "string", "minLength": 2, "maxLength": 3}`: `"A"` and `"ABCD"` fail, `"AB"` and `"ABC"` pass. https://json-schema.org/understanding-json-schema/reference/string
16. `pattern` uses ECMA 262 regex syntax. A string is valid if the expression matches anywhere in it, so anchor with `^...$`. https://json-schema.org/understanding-json-schema/reference/string
17. `enum` must be an array with at least one element, each unique. Elements may mix types. Colour enum `red`/`amber`/`green`: `"red"` passes, `"blue"` fails. https://json-schema.org/understanding-json-schema/reference/enum
18. Arrays: `items` set to one schema validates every element (`[1,2,"3",4,5]` fails against number items; `[]` passes). `minItems`/`maxItems` set length bounds. `uniqueItems: true` rejects `[1,2,3,3,4]`. https://json-schema.org/understanding-json-schema/reference/array
19. `$schema` declares the dialect. Draft 2020-12 value: `"$schema": "https://json-schema.org/draft/2020-12/schema"`. The page defines no default when omitted and recommends including it in all schemas. https://json-schema.org/understanding-json-schema/reference/schema
20. `jsonschema.validate(instance, schema, cls=None, *args, **kwargs)` first checks the schema itself, then the instance. Raises `ValidationError` if the instance is invalid and `SchemaError` if the schema is invalid. Example message: `ValidationError: [2, 3, 4] is too long`. https://python-jsonschema.readthedocs.io/en/stable/validate/
21. If `cls` is omitted, `validate` uses the validator for the schema's `$schema`, or the latest released draft if there is none. https://python-jsonschema.readthedocs.io/en/stable/validate/
22. `Validator.iter_errors(instance)` lazily yields every error. `is_valid(instance)` returns a bool. `validate(instance)` returns `None` or raises `ValidationError`. `Draft202012Validator.check_schema(schema)` raises `SchemaError` for a bad schema. https://python-jsonschema.readthedocs.io/en/stable/validate/
23. `format` is informational by default and not enforced. To enforce, pass `format_checker=` (e.g. `Draft202012Validator.FORMAT_CHECKER`). Missing optional dependencies make the check pass silently. Extras: `jsonschema[format]` or `jsonschema[format-nongpl]`. `email` is only a sanity check. https://python-jsonschema.readthedocs.io/en/stable/validate/
24. `ValidationError` attributes: `message` (readable explanation), `validator` (failed keyword), `validator_value` (schema's value for it), `instance` (value validated, may be nested), `schema`, `path`/`relative_path` (location in the instance, empty at root), `absolute_path`, `json_path` (JSON Path expression), `schema_path`, `context` (sub-errors), `cause`, `parent`. https://python-jsonschema.readthedocs.io/en/stable/errors/
25. `best_match(errors, key=...)` picks the most relevant error, returns `None` for an empty iterable, prefers errors higher in the instance, and is a heuristic whose output may change between versions. https://python-jsonschema.readthedocs.io/en/stable/errors/
26. Pydantic can generate a schema: `Model.model_json_schema()` or `TypeAdapter(...).json_schema()`. Output complies with Draft 2020-12; `mode` defaults to `'validation'`. Link to 1.2 (hand-writing first, then compare). https://pydantic.dev/docs/validation/latest/concepts/json_schema/
27. JSON text syntax (RFC 8259): "The literal names MUST be lowercase" (so `true`, `false`, `null`; `True` or `Null` are invalid). "A string begins and ends with quotation marks" (grammar: `string = quotation-mark *char quotation-mark`, i.e. double quotes). Grammar: `object = begin-object [ member *( value-separator member ) ] end-object` and `array = begin-array [ value *( value-separator value ) ] end-array`; the comma appears only between items, so a trailing comma (`{"a": 1,}`, `[1, 2,]`) does not conform. The page does not use the words "trailing comma"; that reading is from the grammar. https://www.rfc-editor.org/rfc/rfc8259
28. The Python docs' CLI example shows the message `Expecting property name enclosed in double quotes: line 1 column 2 (char 1)` for an object key that is not a double-quoted string (the example input is an unquoted numeric key, `{1.2:3.4}`). https://docs.python.org/3/library/json.html

### 1.1 Reuse and recursion: $defs, $ref, $id, $anchor (added 2026-11, deepening)

29. `$defs` is "a standardized place to keep subschemas intended for reuse in the current schema document." Example: `{"properties": {"first_name": {"$ref": "#/$defs/name"}, "last_name": {"$ref": "#/$defs/name"}}, "$defs": {"name": {"type": "string"}}}`. https://json-schema.org/understanding-json-schema/structuring
30. `$ref` value is a URI-reference resolved against the schema's base URI. In Draft 4-7 an object containing `$ref` is treated as a pure reference and its sibling keywords are ignored (the page says this for those drafts only). https://json-schema.org/understanding-json-schema/structuring
31. Recursion: "The `$ref` keyword may be used to create recursive schemas that refer to themselves." `"items": {"$ref": "#"}` points at the root schema (children of a person are persons). A `$ref` that points to another `$ref` can loop forever; the page shows `alice`/`bob` in `$defs` referencing each other and says this is explicitly disallowed. https://json-schema.org/understanding-json-schema/structuring
32. `$id` at the schema root sets the base URI (Draft 4 spells it `id`); the page recommends absolute URIs, e.g. `"$id": "https://example.com/schemas/address"`. `$anchor` names a subschema (name starts with a letter, then letters, digits, `-`, `_`, `:` or `.`); reference it as `https://example.com/schemas/address#street_address`. `$dynamicRef` is not documented on this page (only a "Documentation Coming Soon" stub for extending recursive schemas). https://json-schema.org/understanding-json-schema/structuring
33. python-jsonschema: when it resolves a remote `$ref` it "has no choice but to assume that the remote reference is serialized as JSON" and deserializes it with `json`. The `$ref` keyword is the "single notable exception" to schemas being plain Python objects. https://python-jsonschema.readthedocs.io/en/stable/faq/

### 1.2 Composition: allOf, anyOf, oneOf, not (added 2026-11, deepening)

34. `allOf` (AND): valid against all subschemas. `{"allOf": [{"type": "string"}, {"maxLength": 5}]}` passes `"short"`, fails `"too long"`. https://json-schema.org/understanding-json-schema/reference/combining
35. `anyOf` (OR): valid against one or more. `{"anyOf": [{"type": "string", "maxLength": 5}, {"type": "number", "minimum": 0}]}` passes `"short"` and `12`; fails `"too long"` and `-5`. https://json-schema.org/understanding-json-schema/reference/combining
36. `oneOf` (XOR): valid against exactly one. `{"oneOf": [{"type": "number", "multipleOf": 5}, {"type": "number", "multipleOf": 3}]}` passes `10` and `9`; fails `2` (matches neither) and `15` (matches both). The page advises "Prefer `anyOf` where possible" because every subschema must be checked. https://json-schema.org/understanding-json-schema/reference/combining
37. `not`: valid if the instance does NOT validate against the subschema. `{"not": {"type": "string"}}` passes `42` and `{"key": "value"}`, fails `"I am a string"`. https://json-schema.org/understanding-json-schema/reference/combining
38. Pitfalls stated on the page: `allOf` "can not be used to 'extend' a schema" like object-oriented inheritance; `allOf` of `{"type":"string"}` and `{"type":"number"}` matches nothing; recursive schemas "can exponentially increase processing times". https://json-schema.org/understanding-json-schema/reference/combining
39. Closed-schema trap: `additionalProperties` "only recognizes properties declared in the same subschema as itself". A base schema with `additionalProperties: false` inside `allOf` rejects the extension's properties. Workaround on the page: put `additionalProperties: false` on the extending schema and redeclare base properties (e.g. `"street_address": true`). https://json-schema.org/understanding-json-schema/reference/object
40. `unevaluatedProperties` (new in 2019-09) is like `additionalProperties` but also recognises properties declared in subschemas, so no redeclaring. Page example: `department` allowed only when `type` is `"business"` (via `if`/`then`); `type: "business"` + `department: "HR"` passes, `type: "residential"` + `department: "HR"` fails because `then` properties count as evaluated only when the condition holds. https://json-schema.org/understanding-json-schema/reference/object
41. The URL `https://json-schema.org/understanding-json-schema/reference/unevaluatedProperties` returned HTTP 404 on 2026-11-27; the content is on the `object` page (fact 40).

### 1.3 const, conditionals, dependencies, property names (added 2026-11, deepening)

42. `const` "is used to restrict a value to a single value." `{"properties": {"country": {"const": "United States of America"}}}` accepts `{"country": "United States of America"}`, rejects `{"country": "Canada"}`. https://json-schema.org/understanding-json-schema/reference/const
43. `dependentRequired`: object mapping a property to an array of properties that must also be present. If `credit_card` requires `billing_address`: both present passes, `credit_card` alone fails, `billing_address` alone passes (not bidirectional). https://json-schema.org/understanding-json-schema/reference/conditionals
44. `dependentSchemas`: if the property is present, the subschema also applies (combined like `allOf`, nothing merged). Same credit-card example: `credit_card` alone fails, `billing_address` alone passes. https://json-schema.org/understanding-json-schema/reference/conditionals
45. `if`/`then`/`else`: if `if` is valid, `then` must be valid and `else` is ignored; if `if` is invalid, `else` must be valid and `then` is ignored; an omitted `then`/`else` behaves as `true`; `then`/`else` without `if` are ignored. Page example (postal code by `country`): US `"20500"` passes; Canada `"K1M 1M4"` passes; Canada `"10000"` fails; no `country` with `"K1M 1M4"` fails. https://json-schema.org/understanding-json-schema/reference/conditionals
46. Several independent `if`/`then` pairs are combined with `allOf` (the page's US/Canada/Netherlands example). Pre-Draft-7 implication `A -> B` is written `!A || B` with `anyOf` and `not`. https://json-schema.org/understanding-json-schema/reference/conditionals
47. `patternProperties` maps regexes to schemas (unanchored, so `"p"` matches `"apple"`; use `^...$`). Example: `^S_` must be strings, `^I_` integers; `"S_0": 42` fails. `propertyNames` (new in draft 6) validates key names only: with `^[A-Za-z_][A-Za-z0-9_]*$`, `"_a_proper_token_001"` passes and `"001 invalid"` fails. https://json-schema.org/understanding-json-schema/reference/object

### 1.4 Annotation keywords and nullable (added 2026-11, deepening)

48. Annotation keywords on the page: `title` (short name), `description` (longer explanation), `default`, `examples` (array, new in draft 6), `readOnly`/`writeOnly` (new in draft 7), `deprecated` (new in draft 2019-09). The page says they are "not strictly used for validation"; for `default` it says the value "is not used to fill in missing values during the validation process", and a tool may use it only as a hint. https://json-schema.org/understanding-json-schema/reference/annotations
49. The Claude tool docs say of the tool-level `description`: "Provide extremely detailed descriptions. This is by far the most important factor in tool performance." (That sentence is about the tool description; the property-level `description` use below is shown only in the page's examples.) Advice includes aiming for at least 3-4 sentences per tool description and explaining what each parameter means. The page's example `location` property carries `"description": "The city and state, e.g. San Francisco, CA"` and `unit` is an `enum` with a description. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
50. Claude tool definition fields: `name` must match `^[a-zA-Z0-9_-]{1,128}$`; `input_schema` is a JSON Schema object; optional `input_examples` is an array of example inputs that "must be valid according to the tool's `input_schema`". The API usually returns 400 for an invalid example but "in some cases, such as a schema with a `pattern`, it skips the check". Each example adds about 100 input tokens (flat) or 200 (nested). Other advice: consolidate related operations into fewer tools with an `action` parameter; namespace names (`github_list_prs`); return only high-signal data. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
51. Tool-schema advice for parameters that ask "why": ask for a short explanation, not step-by-step reasoning, which "might lead to a `reasoning_extraction` refusal". Re-opened 2026-11-27: the sentence is on define-tools (best practice "Ask for an explanation, not reasoning") and the same advice is on structured-outputs under "Invalid outputs" (Refusals). https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools and https://platform.claude.com/docs/en/build-with-claude/structured-outputs
52. Nullable: the `null` type has one acceptable value, `null`; "in JSON, `null` isn't equivalent to something being absent". The null page mentions no `nullable` keyword. A type array such as `{"type": ["number", "string"]}` is valid (fact 7), so `{"type": ["string", "null"]}` is the same mechanism. https://json-schema.org/understanding-json-schema/reference/null and https://json-schema.org/understanding-json-schema/reference/type
53. Pydantic emits `X | None` as `anyOf` of `{"type": "number"}` and `{"type": "null"}` plus `"default": null` (page example `size: float | None = None`). OpenAI documents emulating optional parameters with `"type": ["string", "null"]`. So generators differ: Pydantic uses `anyOf`, hand-written/OpenAI-style uses a type list. https://pydantic.dev/docs/validation/latest/concepts/json_schema/ and https://developers.openai.com/api/docs/guides/structured-outputs

### 1.5 Generated schemas from Pydantic (added 2026-11, deepening)

54. Nested models: the sub-model moves to top-level `$defs` and the field becomes `{"$ref": "#/$defs/FooBar"}` (page example `foo_bar: FooBar`). https://pydantic.dev/docs/validation/latest/concepts/json_schema/
55. `Field(description='Age of the user')` yields `"description": "Age of the user"` and an auto `"title": "Age"`; `Field(title='Username')` sets `title`; `Field(examples=[...])` yields `examples`; `ConfigDict(json_schema_extra={...})` adds keys to the model schema (dict merged since v2.9). https://pydantic.dev/docs/validation/latest/concepts/json_schema/
56. `ref_template='#/components/schemas/{model}'` (argument to `TypeAdapter.json_schema()`) changes `$ref` targets while definitions stay under `$defs`. `by_alias` defaults to using aliases as keys; `by_alias=False` uses field names. `mode` is `'validation'` by default; in `'serialization'` mode a `Decimal` becomes `{"type": "string"}` instead of `anyOf` number/string. https://pydantic.dev/docs/validation/latest/concepts/json_schema/
57. The Pydantic JSON Schema page does not mention `extra='forbid'` or `additionalProperties`, so what `extra='forbid'` emits is not confirmed from that page (see section 8).

### 1.6 Provider subsets of JSON Schema (added 2026-11, deepening)

58. Claude structured outputs support: all basic types; `enum` and `const` (strings, numbers, booleans, nulls only); `anyOf` and `allOf` with limits; `$ref`, `$defs`, `definitions`; `default`; `required`; `additionalProperties` (must be `false`); string formats `date-time`, `time`, `date`, `duration`, `email`, `hostname`, `uri`, `ipv4`, `ipv6`, `uuid`; `minItems` of only 0 or 1. Pattern support (regex), re-opened 2026-11-27: supported are full matching (`^...$`) and partial matching; quantifiers `*`, `+`, `?` and simple `{n,m}` cases; character classes `[]`, `.`, `\d`, `\w`, `\s`; groups `(...)`. So `pattern` IS supported for simple regexes (for example `^[a-z0-9_]+$`). Not supported: backreferences (`\1`, `\2`), lookahead/lookbehind (`(?=...)`, `(?!...)`), word boundaries `\b`/`\B`, complex `{n,m}` quantifiers with large ranges. Page: "Simple regex patterns work well. Complex patterns might result in 400 errors." https://platform.claude.com/docs/en/build-with-claude/structured-outputs
59. Claude structured outputs do NOT support: recursive schemas; `oneOf` ("use `anyOf` instead"); `not`; `anyOf` alongside `type`/`properties` in the same object; conflicting `allOf` (for example different `type` values); `allOf` with two or more schemas when one of them directly contains `$ref`, `anyOf`, or `allOf`; complex types in enums; external `$ref`; `minimum`/`maximum`/`multipleOf`; `minLength`/`maxLength`; array constraints beyond `minItems` 0/1; `additionalProperties` other than `false`. "If you use an unsupported feature, you'll receive a 400 error with details." The page gives no exact error text for these. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
60. Claude SDK helpers transform schemas: remove unsupported constraints, add them to the field description (e.g. `{minimum: 100}`), add `additionalProperties: false` to all objects, filter string formats, then validate the response against the original schema. Python: `transform_schema()` in the `anthropic` package returns the transformed schema (accepts a Pydantic model). https://platform.claude.com/docs/en/build-with-claude/structured-outputs
61. When the limits apply (re-opened 2026-11-27): the page's explicit-limits table says "The following limits apply to all requests with `output_config.format` or `strict: true`." Its intro says structured outputs work by compiling your JSON schemas into a grammar. Limits: 20 strict tools per request (non-strict tools do not count); 24 optional parameters ("Total optional parameters across all strict tool schemas and JSON output schemas"; each parameter not in `required` counts); 16 parameters using union types (`anyOf` or type arrays like `["string","null"]`). Page note: "These limits apply to the combined total across all strict schemas in a single request" (example: four strict tools with six optional parameters each reach the 24 limit). The page does not state in so many words that an ordinary non-strict tool `input_schema` is exempt from the unsupported-keyword list; that is an inference (section 7). Too complex gives 400 "Schema is too complex for compilation"; 180 second compilation timeout. Objects with arbitrary keys: not possible with `additionalProperties: false`, the page suggests an array of `{key, value}` objects. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
62. Claude invalid-output cases: `stop_reason: "refusal"` (200 status, output may not match schema), `stop_reason: "max_tokens"` (output may be incomplete), and enum/const capitalization is not guaranteed ("Compare enum values case-insensitively"). Required properties are emitted first, then optional ones. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
63. OpenAI structured outputs support a subset: types String, Number, Boolean, Integer, Object, Array, Enum, `anyOf`; string `pattern` and `format`; number `multipleOf`, `maximum`, `exclusiveMaximum`, `minimum`, `exclusiveMinimum`; array `minItems`, `maxItems`; "all fields or function parameters must be specified as `required`"; `additionalProperties: false` in every object; optional via `"type": ["string", "null"]`; up to 5,000 properties and 10 nesting levels; root must be an object, not `anyOf`; `$ref`/`$defs` and recursion supported; `allOf`, `not`, `dependentRequired`, `dependentSchemas`, `if`, `then`, `else` not supported. https://developers.openai.com/api/docs/guides/structured-outputs
64. The two providers differ (Claude rejects numeric/length constraints and recursion; OpenAI accepts numeric and `maxItems` constraints and recursion). Treat a schema that validates locally as not necessarily accepted by a provider. Source for both rows: the two pages above.

### 1.7 Partial and streamed JSON (added 2026-11, deepening)

65. Streamed tool input: `content_block_start` for a `tool_use` block carries `input: {}` as a placeholder; the real input arrives as `input_json_delta` events each carrying a `partial_json` string. Contract: init `input_json = ""`, append each `partial_json`, parse on `content_block_stop`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
66. With `eager_input_streaming: true` on a tool, the API streams without buffering or validating, so "you might receive partial or invalid JSON"; a `max_tokens` stop can cut a parameter off midway. Guard the parse (`json.loads` in `try/except json.JSONDecodeError`). To report failure, return a `tool_result` with `is_error: true` and content `{"INVALID_JSON": "<the unparseable input you received>"}`, built with a JSON library not string concatenation. https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
67. `pydantic_core.from_json(data, *, allow_inf_nan=True, cache_strings=True, allow_partial=False)`: `allow_partial=True` returns the data parsed so far and ignores errors in the last element (`'["aa", "bb", "c'` gives `['aa', 'bb']`); `'trailing-strings'` also includes a final unfinished string; default `False` raises `ValueError` on incomplete JSON. https://pydantic.dev/docs/validation/latest/api/pydantic_core/#pydantic_core.from_json

### 1.8 json module options, numbers, JSON Lines, pointers (added 2026-11, deepening)

68. `default=`: called for objects that can't otherwise be serialized; should return a JSON-encodable version or raise `TypeError`; if `None`, `TypeError` is raised. The docs' type table has no `datetime`, so datetimes need `default=` or a `JSONEncoder` subclass; the page has no datetime example. https://docs.python.org/3/library/json.html
69. `sort_keys` (default `False`) sorts before keys become strings, so numeric keys sort by value; useful for regression tests comparing serialisations. `ensure_ascii` (default `True`) escapes non-ASCII; `False` outputs characters as-is except quotation mark, reverse solidus and U+0000-U+001F. https://docs.python.org/3/library/json.html
70. `indent`: positive int or string pretty-prints; `0`, negative or `""` insert only newlines; `None` (default) is compact with no newlines. `separators=(item_separator, key_separator)` defaults to `(', ', ': ')` when `indent` is `None`, else `(',', ': ')`; `(',', ':')` gives the most compact output (`'[1,2,3,{"4":5,"6":7}]'`). https://docs.python.org/3/library/json.html
71. Precision: `parse_float` defaults to `float(num_str)`; `json.loads('1.1', parse_float=decimal.Decimal)` gives `Decimal('1.1')`. `parse_int` defaults to `int(num_str)`; since 3.11 it limits integer string length (denial-of-service guard). The docs warn that JSON numbers are commonly decoded as IEEE 754 doubles by other consumers, so very large ints and `Decimal` may lose precision. https://docs.python.org/3/library/json.html
72. Duplicate keys: the module does not raise; "it ignores all but the last name-value pair" (`'{"x": 1, "x": 2, "x": 3}'` gives `{'x': 3}`); `object_pairs_hook` can change that. `object_hook` receives each decoded dict. The CLI option `--json-lines` parses every input line as a separate JSON object (added 3.8). https://docs.python.org/3/library/json.html
73. JSON Lines rules: UTF-8, no byte order mark; each line is a valid JSON value, blank line not valid; lines end with `\n` (`\r\n` also works); final terminator strongly recommended; extension `.jsonl`; MIME `application/jsonl` not yet standardized. https://jsonlines.org/
74. JSON Pointer (RFC 6901): a string of `/`-prefixed reference tokens; `""` is the whole document; `~` is written `~0` and `/` is written `~1`; decode `~1` first then `~0`; array tokens are indexes without leading zeros; `-` means the nonexistent element after the last and always errors; examples: `"/foo/0"` is `"bar"`, `"/a~1b"` is key `a/b`, `"/m~0n"` is key `m~n`. The RFC says it "does not define how errors are handled". https://www.rfc-editor.org/rfc/rfc6901
75. JSONPath (RFC 9535) is a different syntax: queries start with `$` (root), child segments like `$['store']['book']` or `.name`; described as "a more powerful companion" to JSON Pointer. python-jsonschema describes `ValidationError.json_path` only as "A JSON path to the offending element within the instance"; its errors page shows no `json_path` output sample. https://www.rfc-editor.org/rfc/rfc9535 and https://python-jsonschema.readthedocs.io/en/stable/errors/
76. bool vs integer: python-jsonschema source `jsonschema/_types.py` has `is_integer` and `is_number` return `False` for `bool` first, with the comment "bool inherits from int, so ensure bools aren't reported as ints"; so `True` fails `"type": "integer"`. `is_array` is `isinstance(instance, list)`, `is_object` is `isinstance(instance, dict)`. https://raw.githubusercontent.com/python-jsonschema/jsonschema/main/jsonschema/_types.py (main branch, not a pinned release; read through WebFetch summary)

### 1.9 Alternative validator: fastjsonschema (added 2026-11, deepening)

77. `fastjsonschema`: `pip install fastjsonschema`; supports draft-04, -06, -07 only (draft 07 if no `$schema`); `compile(definition)` returns a validator function (compile once, reuse); `validate(definition, data)` one-shot; `compile_to_code`. Exceptions: `JsonSchemaException` (base), `JsonSchemaValueException` (data failed; has `message`, `value`, `name`, `path`, `definition`, `rule`, `rule_definition`), `JsonSchemaDefinitionException` (bad schema). https://horejsek.github.io/python-fastjsonschema/
78. fastjsonschema caveats from its docs: regexes use full Python syntax; `default` is applied (returns transformed data); formats enforced by default (`use_formats=False` turns off); `detailed_exceptions=False` for speed. Performance claim is the author's own (about 25 ms valid / 2 ms invalid vs jsonschema up to 5 s / 1.2 s on the author's benchmark); it will vary by workload. It does not list 2019-09 or 2020-12 support, so it cannot validate the 2020-12 keywords above. https://horejsek.github.io/python-fastjsonschema/

## 2. Setup facts

- Python `json` is in the standard library, no install. https://docs.python.org/3/library/json.html
- Install: `pip install jsonschema`. Latest 4.26.0, requires Python 3.10 or later. https://pypi.org/project/jsonschema/
- Format extras: `jsonschema[format]` or `jsonschema[format-nongpl]` (the latter avoids GPL dependencies; license compliance is your responsibility). https://python-jsonschema.readthedocs.io/en/stable/validate/
- Pydantic (from 1.2) is needed only for fact 26. https://pydantic.dev/docs/validation/latest/concepts/json_schema/
- No API key, account or cost for this topic.
- (added 2026-11-27, deepening) Optional: `pip install fastjsonschema` (https://horejsek.github.io/python-fastjsonschema/). `pydantic_core.from_json` ships with Pydantic v2 (not separately checked). Sample G needs the `anthropic` SDK and an Anthropic API key, which costs money; all other new samples run offline.

## 3. Reference code

### A. check_schema with Draft202012Validator
Source: https://python-jsonschema.readthedocs.io/en/stable/validate/
```python
from jsonschema import Draft202012Validator

schema = {
    "$schema": Draft202012Validator.META_SCHEMA["$id"],

    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "email": {"type": "string"},
    },
    "required": ["email"]
}
Draft202012Validator.check_schema(schema)
```
Unchanged.

### B. iter_errors
Source: https://python-jsonschema.readthedocs.io/en/stable/validate/
```python
>>> schema = {
... "type" : "array",
... "items" : {"enum" : [1, 2, 3]},
... "maxItems" : 2,
... }
>>> v = Draft202012Validator(schema)
>>> for error in sorted(v.iter_errors([2, 3, 4]), key=str):
... print(error.message)
4 is not one of [1, 2, 3]
[2, 3, 4] is too long
```
Unchanged (REPL form; the page's `from jsonschema import Draft202012Validator` import is shown in sample A, not here).

### C. Pydantic schema generation
Source: https://pydantic.dev/docs/validation/latest/concepts/json_schema/
```python
from pydantic import TypeAdapter

adapter = TypeAdapter(list[int])
print(adapter.json_schema())
#> {'items': {'type': 'integer'}, 'type': 'array'}
```
Unchanged.

### D. $defs and $ref (added 2026-11, deepening)
Source: https://json-schema.org/understanding-json-schema/structuring
```json
{
  "properties": {
    "first_name": { "$ref": "#/$defs/name" },
    "last_name": { "$ref": "#/$defs/name" }
  },
  "$defs": {
    "name": { "type": "string" }
  }
}
```
Unchanged (re-indented; the page's own text was read through a summary).

### E. Recursive schema (added 2026-11, deepening)
Source: https://json-schema.org/understanding-json-schema/structuring
```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "children": {
      "type": "array",
      "items": { "$ref": "#" }
    }
  }
}
```
Unchanged (re-indented, read through a summary).

### F. json.dumps with a custom encoder (added 2026-11, deepening)
Source: https://docs.python.org/3/library/json.html
```python
>>> class ComplexEncoder(json.JSONEncoder):
...     def default(self, obj):
...         if isinstance(obj, complex):
...             return [obj.real, obj.imag]
...         # Let the base class default method raise the TypeError
...         return super().default(obj)
...
>>> json.dumps(2 + 1j, cls=ComplexEncoder)
'[2.0, 1.0]'
```
Changed: dropped the page's two further lines (`ComplexEncoder().encode` and `iterencode`). Otherwise unchanged.

### G. Guarded parse of streamed tool input (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
```python
tool_inputs: dict[int, str] = {}  # index -> accumulated JSON string

with client.messages.stream(model="claude-opus-5-5", max_tokens=1024, tools=[...], messages=[...]) as stream:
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
```
Changed: the `tools=[...]` list (the page's `get_weather` tool with `eager_input_streaming`) and the `messages=[...]` list are abbreviated to `[...]`; one comment removed. Needs `import json`, `import anthropic`, `client = anthropic.Anthropic()` (the page's snippet omits the imports). Model ID `claude-opus-5-5` is the page's.

## 4. Versions (checked 2026-11-25; additions checked 2026-11-27)

- jsonschema 4.26.0, released January 7, 2026, Python 3.10+. https://pypi.org/project/jsonschema/
- JSON Schema dialect used in this brief: draft 2020-12 (`https://json-schema.org/draft/2020-12/schema`). https://json-schema.org/understanding-json-schema/reference/schema
- Pydantic docs: schemas comply with Draft 2020-12. Pydantic package version was not read. https://pydantic.dev/docs/validation/latest/concepts/json_schema/
- Python json docs page: version of Python docs not recorded (page mentions a 3.15 feature, `frozendict`). https://docs.python.org/3/library/json.html

- (added 2026-11-27, deepening) Claude docs pages for tool definitions and streaming show model ID `claude-opus-5-5` and `anthropic-version: 2026-10-21`; the supported-model list on those pages includes `claude-sonnet-5-5`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- (added 2026-11-27) fastjsonschema: drafts 04/06/07; its page says Python 3.3 and higher; package version not read. https://horejsek.github.io/python-fastjsonschema/
- (added 2026-11-27) Pydantic `from_json` signature as in fact 67. Package version still not read.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Understanding JSON Schema: object, type, numeric, string, array, enum pages | https://json-schema.org/understanding-json-schema/reference/object | Keywords with pass/fail examples | 1.2 | 60 min | Essential |
| python-jsonschema: Schema Validation | https://python-jsonschema.readthedocs.io/en/stable/validate/ | `validate`, validators, `iter_errors`, `check_schema`, formats | Python basics | 30 min | Essential |
| python-jsonschema: Handling Validation Errors | https://python-jsonschema.readthedocs.io/en/stable/errors/ | Error attributes, `best_match` | Above | 20 min | Essential |
| Python `json` module | https://docs.python.org/3/library/json.html | loads/dumps, JSONDecodeError, type mapping | Python basics | 20 min | Essential |
| RFC 8259 (JSON syntax) | https://www.rfc-editor.org/rfc/rfc8259 | Valid JSON text: lowercase literals, double-quoted strings, comma grammar | None | 15 min | Optional |
| `$schema` keyword page | https://json-schema.org/understanding-json-schema/reference/schema | Dialect declaration | None | 5 min | Optional |
| Pydantic JSON Schema | https://pydantic.dev/docs/validation/latest/concepts/json_schema/ | Generating a schema from a model | 1.2 | 20 min | Optional |

Added 2026-11-27 (deepening):

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Understanding JSON Schema: Structuring a schema | https://json-schema.org/understanding-json-schema/structuring | `$defs`, `$ref`, recursion, `$id`, `$anchor` | Above object/type pages | 20 min | Essential |
| Understanding JSON Schema: combining, conditionals, const, annotations | https://json-schema.org/understanding-json-schema/reference/combining | `allOf`/`anyOf`/`oneOf`/`not`; siblings: `/reference/conditionals`, `/reference/const`, `/reference/annotations` | Above | 40 min | Essential |
| Claude: Structured outputs (JSON Schema limitations) | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | Supported and unsupported keywords, SDK transform, limits | Messages API basics | 25 min | Essential |
| Claude: Define tools | https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools | `input_schema`, description best practice, `input_examples` | Above | 15 min | Essential |
| OpenAI: Structured outputs, Supported schemas | https://developers.openai.com/api/docs/guides/structured-outputs | A second provider's subset (long page, section is near the end) | Above | 15 min | Optional |
| Claude: Fine-grained tool streaming | https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming | Partial JSON accumulation and guarded parse | Streaming basics (2.5) | 15 min | Optional (needed before 2.5) |
| JSON Lines; RFC 6901 JSON Pointer | https://jsonlines.org/ and https://www.rfc-editor.org/rfc/rfc6901 | `.jsonl` format; pointer syntax | None | 15 min | Optional |

## 6. Maturity

Established. JSON and JSON Schema validation are long-standing; the jsonschema library is on a stable 4.x line. Caveat: several drafts exist (Draft 4 differs on `exclusiveMinimum`), so pin the dialect with `$schema`. Basis: the pages above document multiple drafts; maturity rating itself is my judgement.

## 7. Team advice, not from the docs

- Teach the two failure layers separately: bad JSON text (`JSONDecodeError`) vs valid JSON with the wrong shape (`ValidationError`).
- Have the learner write a validator for a function like `get_weather(city, units)` and test one good case plus at least one bad case per keyword used (missing required, wrong type, extra key, out of enum, out of range).
- Warn that `bool` is a subclass of `int` in Python; test whether `true` passes as an integer in the learner's installed version rather than assuming.
- Recommend `additionalProperties: false` on tool-input schemas to catch typos in field names, noting the `allOf` caveat in fact 12.
- Tie forward to 2.2: a tool's `input_schema` is a JSON Schema object (see the 2.2 brief).

### Added 2026-11-27 (deepening), not from the docs

- Teach composition as: `anyOf` for "one of these shapes", `$defs`/`$ref` for reuse, `const` for a discriminator field. Prefer a `const` field per variant over `oneOf` so exactly one branch can match; this is design advice, not a doc statement.
- Write schemas in the common subset (objects, required, `additionalProperties: false`, enum, `description`) when they will be sent to a provider, then add stricter constraints (`minimum`, `minLength`) as a second local validation step; Claude's SDK helpers do a version of this (fact 60).
- Inference (fix review 2026-11-27): the structured-outputs page ties its limits to `output_config.format` and `strict: true`; the fine-grained-streaming tool examples have no `additionalProperties: false`. My reading is that an ordinary tool `input_schema` is therefore not held to the Claude subset, but no page says so explicitly. Lesson and lab should say "when the schema is sent as strict or as `output_config.format`", and the strict-tool-use page was not opened.
- Run each provider-subset claim against a tiny request before relying on it; provider limits change faster than JSON Schema.
- Always wrap the streamed-JSON parse in `try/except json.JSONDecodeError`, and check `stop_reason` first.
- For eval and log files prefer JSON Lines (append-only, one record per line, easy to `grep`); this is team judgement.
- Exercise idea: generate a schema from a nested Pydantic model, print it, find the `$defs`, then hand-write the equivalent and diff.
- fastjsonschema is only worth it for high-volume validation of draft 7 or earlier schemas; for 2020-12 keywords in this brief use `jsonschema`.

## 8. Could not verify

Added 2026-11-27 (deepening):
- The `reference/unevaluatedProperties` URL gave 404; the topic was read on the `object` page instead.
- OpenAI "Supported schemas" text was read through a WebFetch summary of a very long page; exact wording of limits (5,000 properties, 10 levels) not confirmed from raw text.
- Pydantic `extra='forbid'` producing `additionalProperties: false`: not on the Pydantic JSON Schema page that was read; not verified.
- python-jsonschema support for `unevaluatedProperties`, `dependentRequired` and `$ref` resolution details (referencing library): the FAQ page does not say; not verified. `Validator` default draft behaviour is covered in fact 21 only.
- `ValidationError.json_path` output format: the errors page shows no example, and RFC 9535 was only partly read (first 100,000 characters). Not verified what string jsonschema produces.
- Pydantic `from_json` `'on'`/`'off'` literal meanings; the `'trailing-strings'` result `['aa', 'bb', 'c']` was an inference by the summariser, not a documented output.
- Claude `output_config.format` request shape and the strict tool use page were not opened; only the structured outputs page (first 100,000 characters plus the remainder) and define-tools.
- fastjsonschema package version and PyPI page not opened. Python bool/int behaviour was read from the main-branch source, not from the installed 4.26.0 release.
- Python `json` page: no JSON Lines API, no datetime example (stated in facts 68 and 72).

- Python docs page (json) states no explicit syntax rules for double quotes or trailing commas; those come from RFC 8259 (fact 27), also read via WebFetch summary. Python docs cite RFC 7159, not 8259.
- Observed behaviour such as "{}" yielding one `required` error per missing name, and `minLength`/`pattern` ignoring wrong-type values, is not stated in these docs; label it "observed in lab, not from docs".
- Pages were read only as WebFetch summaries, not raw. The `maximum` and `exclusiveMinimum` meanings came from the numeric page without a current-draft example.
- The numeric page's treatment of `1.0` was taken from its summary.
- Pydantic package version and the exact Python docs version were not read.
- The python-jsonschema `iter_errors` sorted output and `best_match` examples were not run locally.
- None outstanding on 1.2: its lesson was read on 2026-11-26. Prefer its `Order` model (and `model_json_schema()`) over `TypeAdapter` when writing Pydantic examples; sample C uses `TypeAdapter` as the docs do.
- bool vs integer read from main-branch source only (fact 76), not from the 4.26.0 release.
