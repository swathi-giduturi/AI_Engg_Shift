# 1.3 JSON and JSON schemas

**Outcome:** you can write a JSON schema by hand for a function's inputs and validate good and bad data against it.

**Maturity:** **Established.** JSON and JSON Schema validation are long-standing, and the `jsonschema` Python library is on a stable 4.x line. One caveat: several versions ("drafts") of JSON Schema exist and they differ in places, so you state which one you use. This rating is the content team's judgement, based on the pages listed in section 10. ([$schema](https://json-schema.org/understanding-json-schema/reference/schema), [PyPI](https://pypi.org/project/jsonschema/))

**Cost note:** this topic needs no API key, no account and no money.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools ... that connect agents to internal systems, APIs, and data sources." Every custom tool has to say what inputs it accepts. That statement is written as a JSON schema. This topic supports R2; it does not cover it alone.

**In real systems**

An agent's tools receive their inputs as JSON. Before your code acts on that input, it should check two things: is this JSON at all, and does it have the shape my function needs? This lesson teaches both checks.

Later topics build on this one:

- **2.2** — a tool's `input_schema` is a JSON Schema object. You will write one by hand there. (Content team's forward link; the detail is taught in 2.2.)
- **1.5, 3.5, 4.4 and 5.3** all list this topic as a prerequisite in the curriculum.
- **Module 1 lab** — you check a model's reply against a JSON schema.
- **2.5** — streamed tool input arrives as partial JSON (section 4 and Sample 5). (Added 2026-11, deepening.)

Added 2026-11 (deepening): R2 also means writing schemas a model can read (descriptions, section 3.9) and that a provider accepts (section 7), reusing parts with `$defs` (3.6).

---

## 2. Prerequisites

You need one earlier topic.

- **1.2 Type hints and data models.** You must be able to write a typed data model that rejects bad input with a clear error. This lesson does the same job a second way: with a schema written as plain data instead of a Python class. Section 5 compares the two.

Through 1.2 you also have **1.1** (a virtual environment, installing a dependency with `pip`, running a script).

Nothing else is assumed beyond basic Python: variables, functions, dictionaries, lists, `try` / `except`.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 JSON is text

**JSON** is a text format for data. In Python, a piece of JSON is a `str`. It is not a dictionary. You convert in both directions with the standard-library `json` module, which needs no install. ([json](https://docs.python.org/3/library/json.html))

| You have | You want | Call |
|---|---|---|
| a Python object | JSON text (`str`) | `json.dumps(obj)` |
| JSON text (`str`, `bytes` or `bytearray`) | a Python object | `json.loads(s)` |
| a Python object | JSON written to a file | `json.dump(obj, fp)` |
| an open file | a Python object | `json.load(fp)` |

Source: [json](https://docs.python.org/3/library/json.html). The "s" in `dumps` and `loads` is your reminder that they work on strings. Turning text into objects is called **parsing**.

**What valid JSON text looks like**

Three rules, from the JSON standard, RFC 8259 ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259)):

- Strings use double quotes. "A string begins and ends with quotation marks", so `'Pune'` in single quotes is not JSON.
- The words for true, false and null "MUST be lowercase": `true`, `false`, `null`. Python's `True` or `Null` are not JSON.
- Commas go only between items. The grammar has no comma after the last item, so `{"a": 1,}` and `[1, 2,]` are not valid. (The RFC does not use the words "trailing comma". This is a reading of its grammar.)

Valid:

```
{"city": "Pune", "days": 3, "metric": true}
```

Invalid (single quotes, capital `True`, trailing comma):

```
{'city': 'Pune', "metric": True,}
```

When text breaks these rules, `json.loads` raises `json.JSONDecodeError`. For a quoting error, Python's docs show a message of the form `Expecting property name enclosed in double quotes: line 1 column 2 (char 1)`. ([json](https://docs.python.org/3/library/json.html))

### 3.2 The six kinds of JSON value

JSON has six kinds of value. Each maps to a Python type. ([json](https://docs.python.org/3/library/json.html))

| JSON | Python |
|---|---|
| object | `dict` |
| array | `list` (a `tuple` is also written out as an array) |
| string | `str` |
| number | `int` or `float` |
| `true` / `false` | `True` / `False` |
| `null` | `None` |

An **object** is a set of named values, like a dictionary. Each named value is called a **property**. An **array** is an ordered list of values.

### 3.3 Two different ways for input to be wrong

This is the most important idea in the lesson. (The split into two layers is the content team's teaching advice.)

- **Layer 1: the text is not JSON.** `json.loads` cannot parse it. It raises `json.JSONDecodeError`. ([json](https://docs.python.org/3/library/json.html))
- **Layer 2: the text is fine JSON, but the wrong shape.** For example, a number where your function needs a string. `json.loads` succeeds and is happy. Only a schema check catches this. (A **schema** is introduced in 3.4. The `jsonschema` library that does the check is introduced in 3.5.) That library raises `ValidationError`. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))

`json.loads` never tells you about layer 2. That is why you need a schema.

### 3.4 What a JSON schema is

A **JSON schema** is a description of what valid data looks like. The schema is itself JSON: an object whose properties are **keywords**. Each keyword states one rule.

Two more words you will see:

- The **instance** is the data being checked.
- To **validate** is to check an instance against a schema.

Here are the keywords you need. Each rule comes with pass and fail cases from the reference pages.

**`type` — what kind of value**

The type names are `string`, `number`, `integer`, `object`, `array`, `boolean` and `null`. ([type](https://json-schema.org/understanding-json-schema/reference/type))

- `{"type": "number"}` accepts `42` and `42.0`. It rejects `"42"`, because that is a string. ([type](https://json-schema.org/understanding-json-schema/reference/type))
- `{"type": "integer"}` rejects `3.1415926` and `"42"`. It accepts `1.0`, because "numbers with a zero fractional part are considered integers". ([numeric](https://json-schema.org/understanding-json-schema/reference/numeric))
- `type` can be a list. `{"type": ["number", "string"]}` accepts `42` and a string. ([type](https://json-schema.org/understanding-json-schema/reference/type))

**`properties` — the rules for each named value in an object**

`properties` maps each property name to its own small schema, called a **subschema**. Two defaults surprise people:

- Leaving a property out is valid.
- Properties that `properties` does not name are ignored.

([object](https://json-schema.org/understanding-json-schema/reference/object))

**`required` — which properties must be present**

`required` is an array of unique property names. By default nothing is required. Note that `null` is not the same as absent: if `email` must be a string, then `"email": null` fails. ([object](https://json-schema.org/understanding-json-schema/reference/object))

**`additionalProperties` — what to do with extra properties**

By default extras are allowed. Set it to `false` and any property you did not declare is rejected. It can also be a schema that extras must match. ([object](https://json-schema.org/understanding-json-schema/reference/object))

**`enum` — a fixed list of allowed values**

`enum` is an array with at least one element, each unique. With the values `red`, `amber`, `green`: `"red"` passes and `"blue"` fails. ([enum](https://json-schema.org/understanding-json-schema/reference/enum))

**Number ranges**

- `minimum` — the value must be greater than or equal to it (inclusive).
- `maximum` — the value must be less than or equal to it.
- `exclusiveMinimum` — the value must be strictly greater.
- `exclusiveMaximum` — the value must be strictly less than it.
- `multipleOf` — "may be set to any positive number". `{"type": "number", "multipleOf": 10}` accepts `0`, `10`, `20` and rejects `23`. The multiple can be a floating point number: `{"type": "number", "multipleOf": 0.01}` accepts `4.02` and rejects `4.021`.

Example: `{"type": "number", "minimum": 0, "exclusiveMaximum": 100}` rejects `-1` and accepts `0`, `10` and `99`. ([numeric](https://json-schema.org/understanding-json-schema/reference/numeric))

**String rules**

- `minLength` and `maxLength`. With `{"type": "string", "minLength": 2, "maxLength": 3}`: `"A"` and `"ABCD"` fail, `"AB"` and `"ABC"` pass.
- `pattern` — a **regular expression** (a text-matching pattern) in ECMA 262 syntax. The string is valid if the expression matches *anywhere* in it. To match the whole string, anchor it: start with `^` and end with `$`.

([string](https://json-schema.org/understanding-json-schema/reference/string))

**Array rules**

- `items` set to one schema checks every element. `[1, 2, "3", 4, 5]` fails against number items. An empty array `[]` passes.
- `minItems` and `maxItems` bound the length.
- `uniqueItems: true` rejects `[1, 2, 3, 3, 4]`.

([array](https://json-schema.org/understanding-json-schema/reference/array))

**`$schema` — which version of the rules**

JSON Schema has several versions, called **drafts** or **dialects**. `$schema` declares which one your schema is written in. For draft 2020-12 the value is `"https://json-schema.org/draft/2020-12/schema"`. The reference recommends including it in every schema. ([$schema](https://json-schema.org/understanding-json-schema/reference/schema))

This lesson uses draft 2020-12 throughout.

### 3.5 The library that does the checking

A schema is only data. Something has to apply it. In Python that is the `jsonschema` package. A **validator** is an object built from one schema that can check many instances. For draft 2020-12 the class is `Draft202012Validator`. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))

Install it with `pip install jsonschema`. The version checked for this lesson is 4.26.0, which needs Python 3.10 or later. ([PyPI](https://pypi.org/project/jsonschema/))

### 3.6 Reuse and recursion: `$defs`, `$ref`, `$id`, `$anchor` (added 2026-11, deepening)

Real schemas repeat themselves. A first name and a last name may follow the same rule. You do not copy the rule twice. You name it once and point at it.

- **`$defs`** is "a standardized place to keep subschemas intended for reuse in the current schema document." ([structuring](https://json-schema.org/understanding-json-schema/structuring))
- **`$ref`** is a pointer to another subschema. Its value is a URI-reference resolved against the schema's base URI. ([structuring](https://json-schema.org/understanding-json-schema/structuring))

The documentation example:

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

Read `#/$defs/name` as: "start at the top of this document (`#`), go into `$defs`, take `name`". Both properties now share one rule. ([structuring](https://json-schema.org/understanding-json-schema/structuring))

**Recursion.** "The `$ref` keyword may be used to create recursive schemas that refer to themselves." In this example `"items": {"$ref": "#"}` points at the root schema, so each child of a person is itself a person:

```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "children": { "type": "array", "items": { "$ref": "#" } }
  }
}
```

([structuring](https://json-schema.org/understanding-json-schema/structuring))

**Failure mode: a loop with no content.** A `$ref` that points to another `$ref` can loop forever. The page shows `alice` and `bob` in `$defs` that reference each other and says this is explicitly disallowed. Every reference chain must end in a real rule. The combining page also warns that recursive schemas "can exponentially increase processing times". ([structuring](https://json-schema.org/understanding-json-schema/structuring), [combining](https://json-schema.org/understanding-json-schema/reference/combining))

**Failure mode: draft differences.** In Drafts 4 to 7 an object holding `$ref` is treated as a pure reference and its sibling keywords are ignored. The page says this for those drafts only. This is one more reason to pin `$schema`. ([structuring](https://json-schema.org/understanding-json-schema/structuring))

**Naming a schema: `$id` and `$anchor`.**

- `$id` at the schema root sets the base URI. Draft 4 spells it `id`. The page recommends absolute URIs, for example `"$id": "https://example.com/schemas/address"`.
- `$anchor` gives a subschema a name. The name starts with a letter, then letters, digits, `-`, `_`, `:` or `.`. You refer to it as `https://example.com/schemas/address#street_address`.
- `$dynamicRef` is not documented on that page (it shows only a "Documentation Coming Soon" stub). This lesson does not teach it.

([structuring](https://json-schema.org/understanding-json-schema/structuring))

**Remote references.** When python-jsonschema resolves a remote `$ref`, it "has no choice but to assume that the remote reference is serialized as JSON" and deserialises it with `json`. `$ref` is the "single notable exception" to schemas being plain Python objects. ([faq](https://python-jsonschema.readthedocs.io/en/stable/faq/))

### 3.7 Composition: `allOf`, `anyOf`, `oneOf`, `not` (added 2026-11, deepening)

Composition keywords combine several subschemas. Each takes the rules below. All examples are from the combining page. ([combining](https://json-schema.org/understanding-json-schema/reference/combining))

| Keyword | Meaning | Schema | Passes | Fails |
|---|---|---|---|---|
| `allOf` | AND: valid against all | `{"allOf": [{"type": "string"}, {"maxLength": 5}]}` | `"short"` | `"too long"` |
| `anyOf` | OR: valid against one or more | `{"anyOf": [{"type": "string", "maxLength": 5}, {"type": "number", "minimum": 0}]}` | `"short"`, `12` | `"too long"`, `-5` |
| `oneOf` | XOR: valid against exactly one | `{"oneOf": [{"type": "number", "multipleOf": 5}, {"type": "number", "multipleOf": 3}]}` | `10`, `9` | `2` (matches neither), `15` (matches both) |
| `not` | valid if it does NOT match | `{"not": {"type": "string"}}` | `42`, `{"key": "value"}` | `"I am a string"` |

Points that trip people up:

- `oneOf` fails when *two* branches match, not only when none do. The page advises "Prefer `anyOf` where possible" because `oneOf` must check every subschema.
- `allOf` "can not be used to 'extend' a schema" the way object-oriented inheritance extends a class.
- `allOf` of `{"type": "string"}` and `{"type": "number"}` matches nothing, because no value is both.

([combining](https://json-schema.org/understanding-json-schema/reference/combining))

**The closed-schema trap.** `additionalProperties` "only recognizes properties declared in the same subschema as itself". Put a base schema with `additionalProperties: false` inside `allOf`, and it rejects the properties the other branch declares. The page's workaround: put `additionalProperties: false` on the extending schema and redeclare the base properties (for example `"street_address": true`). ([object](https://json-schema.org/understanding-json-schema/reference/object))

**`unevaluatedProperties`.** New in draft 2019-09. It is like `additionalProperties` but it also recognises properties declared in subschemas, so you need not redeclare. The page's example: `department` is allowed only when `type` is `"business"`, using `if` / `then` (see 3.8). `type: "business"` with `department: "HR"` passes. `type: "residential"` with `department: "HR"` fails, because properties in `then` count as evaluated only when the condition holds. The content is on the `object` page; the separate `reference/unevaluatedProperties` URL returned HTTP 404 when checked on 2026-11-27. ([object](https://json-schema.org/understanding-json-schema/reference/object))

### 3.8 `const`, conditionals, dependencies, property names (added 2026-11, deepening)

**`const`** restricts a value to a single value. `{"properties": {"country": {"const": "United States of America"}}}` accepts `{"country": "United States of America"}` and rejects `{"country": "Canada"}`. ([const](https://json-schema.org/understanding-json-schema/reference/const))

**`dependentRequired`** maps a property to an array of properties that must also be present. If `credit_card` requires `billing_address`: both present passes; `credit_card` alone fails; `billing_address` alone passes. The rule is not bidirectional. ([conditionals](https://json-schema.org/understanding-json-schema/reference/conditionals))

**`dependentSchemas`**: if the property is present, the given subschema also applies. It is combined like `allOf`, and nothing is merged. With the same credit-card example, `credit_card` alone fails and `billing_address` alone passes. ([conditionals](https://json-schema.org/understanding-json-schema/reference/conditionals))

**`if` / `then` / `else`.** The rules, exactly:

- If `if` is valid, `then` must be valid and `else` is ignored.
- If `if` is invalid, `else` must be valid and `then` is ignored.
- An omitted `then` or `else` behaves as `true`.
- `then` or `else` without `if` are ignored.

The page's postal-code example (checked by `country`): US `"20500"` passes. Canada `"K1M 1M4"` passes. Canada `"10000"` fails. No `country` with `"K1M 1M4"` fails. ([conditionals](https://json-schema.org/understanding-json-schema/reference/conditionals))

Why does the last case fail? This is the content team's reasoning from the rule that omitting a property is valid (see 3.4): if the `if` part only says `properties: {country: {const: ...}}`, a missing `country` makes `if` valid, so `then` applies. Sample 3 lets you test it.

Several independent `if`/`then` pairs are combined with `allOf` (the page's US, Canada, Netherlands example). Before Draft 7 there was no `if`; an implication A -> B was written `!A || B` using `anyOf` and `not`. ([conditionals](https://json-schema.org/understanding-json-schema/reference/conditionals))

**`patternProperties` and `propertyNames`.**

- `patternProperties` maps regular expressions to schemas. The expressions are unanchored, so `"p"` matches `"apple"`; use `^...$`. Example: keys matching `^S_` must be strings and `^I_` integers, so `"S_0": 42` fails.
- `propertyNames` (new in draft 6) validates the key names only. With `^[A-Za-z_][A-Za-z0-9_]*$`, `"_a_proper_token_001"` passes and `"001 invalid"` fails.

([object](https://json-schema.org/understanding-json-schema/reference/object))

### 3.9 Annotations and nullable (added 2026-11, deepening)

**Annotation keywords** describe a schema; they do not validate. The page lists `title` (a short name), `description` (a longer explanation), `default`, `examples` (an array, new in draft 6), `readOnly` and `writeOnly` (new in draft 7), and `deprecated` (new in draft 2019-09). The page says they are "not strictly used for validation". For `default` it says the value "is not used to fill in missing values during the validation process"; a tool may use it only as a hint. ([annotations](https://json-schema.org/understanding-json-schema/reference/annotations))

So a missing `days` stays missing after validation, even if the schema says `"default": 3`. Your code must apply defaults itself.

**Why annotations matter for agents (R2).** A model reads your schema to decide how to call your tool. The Claude tool docs say of the tool-level `description`: "Provide extremely detailed descriptions. This is by far the most important factor in tool performance." That sentence is about the tool description. The docs also advise at least 3-4 sentences per tool description and explaining what each parameter means. Their example puts `"description": "The city and state, e.g. San Francisco, CA"` on a `location` property and makes `unit` an `enum` with a description. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**Nullable.** The `null` type has exactly one acceptable value, `null`. "In JSON, `null` isn't equivalent to something being absent." The null page mentions no `nullable` keyword. Because a type array such as `{"type": ["number", "string"]}` is valid (3.4), `{"type": ["string", "null"]}` is the same mechanism. ([null](https://json-schema.org/understanding-json-schema/reference/null), [type](https://json-schema.org/understanding-json-schema/reference/type))

Generators differ. Pydantic emits `X | None` as `anyOf` of `{"type": "number"}` and `{"type": "null"}` plus `"default": null` (the page's example is `size: float | None = None`). OpenAI documents emulating optional parameters with `"type": ["string", "null"]`. Both mean "number or null", written two ways. ([pydantic](https://pydantic.dev/docs/validation/latest/concepts/json_schema/), [openai](https://developers.openai.com/api/docs/guides/structured-outputs))

### 3.10 The `json` module in more detail (added 2026-11, deepening)

All facts here are from the Python `json` page. ([json](https://docs.python.org/3/library/json.html))

**Writing: `dumps` options.**

| Option | Default | Effect |
|---|---|---|
| `default=` | `None` | Called for objects that cannot otherwise be serialised. It should return a JSON-encodable version or raise `TypeError`. If `None`, `TypeError` is raised. |
| `sort_keys` | `False` | Sorts keys before they become strings, so numeric keys sort by value. Useful for regression tests that compare serialisations. |
| `ensure_ascii` | `True` | Escapes non-ASCII characters. `False` outputs them as-is, except quotation mark, reverse solidus and U+0000 to U+001F. |
| `indent` | `None` | A positive int or a string pretty-prints. `0`, a negative number or `""` insert only newlines. `None` is compact with no newlines. |
| `separators` | `(', ', ': ')` if `indent` is `None`, else `(',', ': ')` | `(item_separator, key_separator)`. `(',', ':')` gives the most compact output, such as `'[1,2,3,{"4":5,"6":7}]'`. |
| `allow_nan` | `True` | See section 6. |

**Datetimes.** The docs' type table (3.2) has no `datetime`. So a `datetime` raises `TypeError` unless you use `default=` or a `JSONEncoder` subclass. The page has no datetime example; its encoder example uses `complex` (Sample 4).

**Numbers and precision.**

- `parse_float` defaults to `float(num_str)`. `json.loads('1.1', parse_float=decimal.Decimal)` gives `Decimal('1.1')`.
- `parse_int` defaults to `int(num_str)`. Since Python 3.11 it limits the length of the integer string, as a denial-of-service guard.
- The docs warn that other consumers commonly decode JSON numbers as IEEE 754 doubles, so very large integers and `Decimal` values may lose precision there.

**Duplicate keys.** The module does not raise. "It ignores all but the last name-value pair": `'{"x": 1, "x": 2, "x": 3}'` gives `{'x': 3}`. `object_pairs_hook` can change that. `object_hook` receives each decoded dict. This matters for security: a checker and a consumer might disagree on which duplicate wins, so validate the object you parsed and then pass on that same object.

(The last sentence is the content team's advice; the rest is from the docs.)

**JSON Lines (JSONL).** A file format for logs and eval datasets. Rules: UTF-8 with no byte order mark; each line is a valid JSON value; a blank line is not valid; lines end with `\n` (`\r\n` also works); a final terminator is strongly recommended; extension `.jsonl`; the MIME type `application/jsonl` is not yet standardised. The `json` page has no JSON Lines API; read line by line and call `json.loads` on each. Its CLI has `--json-lines` (added in 3.8). ([jsonlines](https://jsonlines.org/), [json](https://docs.python.org/3/library/json.html))

**Two location syntaxes. Do not mix them up.**

- **JSON Pointer** (RFC 6901) is a string of `/`-prefixed tokens. `""` is the whole document. `~` is written `~0` and `/` is written `~1`; when decoding, replace `~1` first, then `~0`. Array tokens are indexes without leading zeros. `-` means the nonexistent element after the last and always errors. Examples: `"/foo/0"` is `"bar"`, `"/a~1b"` is the key `a/b`, `"/m~0n"` is the key `m~n`. The RFC says it "does not define how errors are handled". `$ref: "#/$defs/name"` uses this style after the `#`. ([RFC 6901](https://www.rfc-editor.org/rfc/rfc6901))
- **JSONPath** (RFC 9535) is a different syntax. Queries start with `$` for the root, with child segments like `$['store']['book']` or `.name`. It is described as "a more powerful companion" to JSON Pointer. ([RFC 9535](https://www.rfc-editor.org/rfc/rfc9535))

python-jsonschema describes `ValidationError.json_path` only as "A JSON path to the offending element within the instance". The exact string it prints was not verified from the docs. Look at it in the lab. ([errors](https://python-jsonschema.readthedocs.io/en/stable/errors/))

**Partial JSON (streams).** A model's tool input can arrive in pieces. Cut-off JSON is not valid, so `json.loads` raises `JSONDecodeError`. `pydantic_core.from_json(data, *, allow_inf_nan=True, cache_strings=True, allow_partial=False)` can read the part that has arrived. With `allow_partial=True` it returns the data parsed so far and ignores errors in the last element: `'["aa", "bb", "c'` gives `['aa', 'bb']`. The `'trailing-strings'` setting also includes a final unfinished string. The default `False` raises `ValueError` on incomplete JSON. ([pydantic_core](https://pydantic.dev/docs/validation/latest/api/pydantic_core/#pydantic_core.from_json)) Use partial parsing for display only. Never run a tool on partial data. (Content team's advice.)

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A["Input text (a str)"] --> B{"Layer 1: json.loads"}
    B -- "cannot parse" --> E1["json.JSONDecodeError<br/>msg, lineno, colno, pos"]
    B -- "parsed" --> C["Python object (dict, list, ...)"]
    S["Your schema (a dict)"] --> K{"check_schema"}
    K -- "schema is wrong" --> E0["SchemaError"]
    K -- "schema is fine" --> V["Draft202012Validator(schema)"]
    C --> D{"Layer 2: validator.iter_errors"}
    V --> D
    D -- "one or more errors" --> E2["ValidationError objects<br/>message, validator, json_path"]
    D -- "no errors" --> F["Safe to pass to your function"]
```

### Step by step

1. **You write the schema** as a Python dictionary. It is ordinary data.
2. **You check the schema itself.** `Draft202012Validator.check_schema(schema)` raises `SchemaError` if the schema is not a valid schema. A schema can have mistakes too. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))
3. **You build a validator** with `Draft202012Validator(schema)`. You do this once and reuse it. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))
4. **Input text arrives.** It is a `str`.
5. **Layer 1: you parse it** with `json.loads`. If the text is not JSON, Python raises `json.JSONDecodeError`. That is a subclass of `ValueError`. It carries `msg` (the message), `doc` (the text being parsed), `pos` (the index where parsing failed), `lineno` and `colno`. You stop here. ([json](https://docs.python.org/3/library/json.html))
6. **Layer 2: you validate the parsed object.** You have three ways to ask ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/)):

   | Call | What you get |
   |---|---|
   | `validator.is_valid(instance)` | `True` or `False` |
   | `validator.validate(instance)` | `None`, or it raises `ValidationError` |
   | `validator.iter_errors(instance)` | every error, yielded one at a time, lazily |

   **Lazily** means the errors are produced as you loop over them, not all up front.
7. **You read each error.** A `ValidationError` has these useful attributes ([errors](https://python-jsonschema.readthedocs.io/en/stable/errors/)):
   - `message` — a readable explanation.
   - `validator` — the keyword that failed, for example `enum`.
   - `validator_value` — what the schema said for that keyword.
   - `instance` — the value that was checked. It may be a nested part of your data.
   - `path` — where in the instance the problem is. It is empty when the problem is at the top level (the root).
   - `json_path` — the same location, written as a JSON Path expression.
8. **No errors: the data is safe to hand to your function.**

There is also a one-line shortcut: `jsonschema.validate(instance, schema)`. It first checks the schema, then the instance. It raises `SchemaError` or `ValidationError`. If you do not name a validator class, it picks one from the schema's `$schema`, or the latest released draft if there is none. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))

### Inside the type check: bool versus integer (added 2026-11, deepening)

In Python, `bool` is a subclass of `int`, so `True` is an `int`. In JSON Schema, `true` is a boolean, not a number. What does the library do? The python-jsonschema source file `jsonschema/_types.py` has `is_integer` and `is_number` return `False` for a `bool` first, with the comment "bool inherits from int, so ensure bools aren't reported as ints". So `True` fails `"type": "integer"`. `is_array` is `isinstance(instance, list)` and `is_object` is `isinstance(instance, dict)`. Caveat: this was read from the `main` branch, not from a pinned release, through a summary. ([_types.py](https://raw.githubusercontent.com/python-jsonschema/jsonschema/main/jsonschema/_types.py)) Lab step 9 lets you confirm it on your install.

### What happens with streamed or cut-off input (added 2026-11, deepening)

Layer 1 has a third case beyond "never was JSON": the JSON is still arriving.

1. With streaming tool input, `content_block_start` for a `tool_use` block carries `input: {}` as a placeholder.
2. The real input arrives as `input_json_delta` events. Each carries a `partial_json` string.
3. The contract: start with `input_json = ""`, append each `partial_json`, and parse once, on `content_block_stop`.
4. With `eager_input_streaming: true` on a tool, the API streams without buffering or validating, so "you might receive partial or invalid JSON". A `max_tokens` stop can cut a parameter off midway.
5. So guard the parse with `try` / `except json.JSONDecodeError`. To report failure, return a `tool_result` with `is_error: true` and content `{"INVALID_JSON": "<the unparseable input you received>"}`, built with a JSON library, not string concatenation.
6. Only after layer 1 passes do you run layer 2, the schema check.

([fine-grained-tool-streaming](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming)) Streaming itself is taught in topic 2.5.

---

## 5. Small working example

The function we protect is `get_weather(city, units, days)`. Its rules:

- `city` — a string, at least one character, and it must be given.
- `units` — either `"celsius"` or `"fahrenheit"`. Optional.
- `days` — a whole number from 1 to 7. Optional.
- No other inputs are allowed.

(The `get_weather` example and the rule "one good case plus one bad case per keyword" are the content team's teaching advice.)

### Sample 1 — schema, validator and both layers (learning prototype)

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

print(check('{"city": "Pune", "units": "celsius", "days": 3}'))  # good
print(check('{"city": "Pune", "units": '))                       # text cut off
print(check('{"units": "kelvin", "dayz": 3}'))                   # wrong shape
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference samples A and B on the python-jsonschema page. What we changed: the schema describes `get_weather` instead of a name and email; `$schema` is written as the literal draft 2020-12 URL instead of `Draft202012Validator.META_SCHEMA["$id"]`; and we wrapped parsing and validation in one `check` function. The `sorted(v.iter_errors(...), key=str)` line is kept from sample B. Source: [validate](https://python-jsonschema.readthedocs.io/en/stable/validate/)

**What each important part does**

- `"$schema": ...` pins the dialect to draft 2020-12. ([$schema](https://json-schema.org/understanding-json-schema/reference/schema))
- `"type": "object"` says the whole input must be a JSON object.
- `"city": {"type": "string", "minLength": 1}` rejects a number and rejects an empty string. ([string](https://json-schema.org/understanding-json-schema/reference/string))
- `"units": {"enum": [...]}` allows only the two listed values. ([enum](https://json-schema.org/understanding-json-schema/reference/enum))
- `"days": {"type": "integer", "minimum": 1, "maximum": 7}` allows 1 to 7, both ends included. ([numeric](https://json-schema.org/understanding-json-schema/reference/numeric))
- `"required": ["city"]` makes `city` compulsory. Without this line, an empty object `{}` would be valid, because omitting a property is valid by default. ([object](https://json-schema.org/understanding-json-schema/reference/object))
- `"additionalProperties": False` rejects any property not declared. It is Python `False` here; `json.dumps` would write it as JSON `false`. ([object](https://json-schema.org/understanding-json-schema/reference/object), [json](https://docs.python.org/3/library/json.html))
- `Draft202012Validator.check_schema(schema)` fails loudly with `SchemaError` if we mistyped the schema. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))
- `json.loads(text)` is layer 1. The `except json.JSONDecodeError` branch reports where parsing failed, using `msg`, `lineno` and `colno`. ([json](https://docs.python.org/3/library/json.html))
- `validator.iter_errors(data)` is layer 2. It yields every error, not just the first. `sorted(..., key=str)` gives a stable order, as in the reference sample. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))
- `e.json_path`, `e.validator` and `e.message` say where, which keyword, and why. ([errors](https://python-jsonschema.readthedocs.io/en/stable/errors/))

**What to expect when you run it in the lab**

- Call 1 should return an empty list: no errors.
- Call 2 should return one "not JSON" line. The text stops before the object is finished, so layer 1 fails and layer 2 never runs.
- Call 3 parses fine. It should then break three rules: `required` (`city` is missing), `enum` (`kelvin` is not allowed) and `additionalProperties` (`dayz` is not declared). So expect three errors.

We do not print the exact error wording here, because the brief records only two sample messages: `4 is not one of [1, 2, 3]` for an `enum` failure and `[2, 3, 4] is too long` for `maxItems`. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/)) Write down the real messages when you run the code.

**What this prototype does not do**

- It checks shape only. It does not check that the city exists.
- It returns strings. A production version would log or return structured errors (see section 6).

### Sample 2 — the same idea, generated from Python types (learning prototype)

In 1.2 you described data with Python types and `BaseModel` classes such as `Order`. There, `model_json_schema()` was named as the call that returns a model's JSON Schema. Here we meet `TypeAdapter`, which does the same for a plain type hint with no model class.

```python
from pydantic import TypeAdapter

adapter = TypeAdapter(list[int])
print(adapter.json_schema())
#> {'items': {'type': 'integer'}, 'type': 'array'}
```

Not run by the content team — you will run and verify it in the lab.

Unchanged from the Pydantic docs. Source: [pydantic](https://pydantic.dev/docs/validation/latest/concepts/json_schema/)

**What each important part does**

- `TypeAdapter(list[int])` wraps a plain type hint.
- `.json_schema()` returns a schema as a dictionary. For a model class the call is `Model.model_json_schema()`.
- Read the output with what you learned in section 3: `type: array`, and `items` says every element must be an `integer`.
- The generated schema complies with draft 2020-12, the same dialect as sample 1.

([pydantic](https://pydantic.dev/docs/validation/latest/concepts/json_schema/))

Write schemas by hand first, as in sample 1. Then you can read and judge what a generator produces.

### Sample 3 — `$defs`, `$ref`, `anyOf`, and `if`/`then`/`else` (added 2026-11, deepening) (learning prototype)

```python
from jsonschema import Draft202012Validator

D = "https://json-schema.org/draft/2020-12/schema"
names = {
    "$schema": D,
    "properties": {
        "first_name": {"$ref": "#/$defs/name"},
        "last_name": {"$ref": "#/$defs/name"},
    },
    "$defs": {"name": {"type": "string"}},
}
either = {"$schema": D, "anyOf": [
    {"type": "string", "maxLength": 5},
    {"type": "number", "minimum": 0},
]}
postal = {
    "$schema": D,
    "if": {"properties": {"country": {"const": "US"}}},
    "then": {"properties": {"postal_code": {"pattern": "^[0-9]{5}$"}}},
    "else": {"properties": {"postal_code": {"pattern": "^[A-Z][0-9][A-Z] [0-9][A-Z][0-9]$"}}},
}

for schema, cases in [
    (names, [{"first_name": "Ada", "last_name": 7}]),
    (either, ["short", 12, "too long", -5]),
    (postal, [{"country": "US", "postal_code": "20500"},
              {"country": "CA", "postal_code": "K1M 1M4"},
              {"country": "CA", "postal_code": "10000"},
              {"postal_code": "K1M 1M4"}]),
]:
    v = Draft202012Validator(schema)
    print([v.is_valid(c) for c in cases])
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the structuring and combining pages (the `names` schema and the `anyOf` schema keep the page's rules) and the conditionals page (postal-code idea). What we changed: the postal-code `pattern` strings and the `"US"` constant are the content team's own simple versions, not the page's text. Sources: [structuring](https://json-schema.org/understanding-json-schema/structuring), [combining](https://json-schema.org/understanding-json-schema/reference/combining), [conditionals](https://json-schema.org/understanding-json-schema/reference/conditionals)

**What to expect.** Reasoned from the page's pass and fail cases, not observed:

- `names`: one case, `last_name` is `7`, so `[False]`. The `$ref` makes `last_name` follow the `name` rule.
- `either`: `[True, True, False, False]`, as on the combining page.
- `postal`: `[True, True, False, False]`. The last one has no `country`, so `if` is valid, so the US `then` pattern applies and `"K1M 1M4"` fails.

**What each important part does**

- `"$ref": "#/$defs/name"` points at the shared rule. Change the rule once and both properties change.
- `anyOf` passes when at least one branch passes.
- `if` / `then` / `else` picks which `postal_code` rule applies. Whether `jsonschema` 4.26.0 resolves the local `$ref` and supports these keywords as the pages describe was not checked in the docs read. The lab run is the proof.

### Sample 4 — `json` module options (added 2026-11, deepening) (learning prototype)

```python
import json
from decimal import Decimal

class ComplexEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, complex):
            return [obj.real, obj.imag]
        # Let the base class default method raise the TypeError
        return super().default(obj)

print(json.dumps(2 + 1j, cls=ComplexEncoder))             # [2.0, 1.0]
print(json.dumps([1, 2, 3, {"4": 5, "6": 7}], separators=(",", ":")))
print(json.loads("1.1", parse_float=Decimal))             # Decimal('1.1')
print(json.loads('{"x": 1, "x": 2, "x": 3}'))             # {'x': 3}
print(json.dumps({"b": 1, "a": 2}, sort_keys=True))
try:
    json.dumps({"when": 2 + 1j})
except TypeError as exc:
    print("TypeError:", exc)
```

Not run by the content team — you will run and verify it in the lab.

The encoder is from the Python docs (we dropped the page's two extra lines). The other lines use options and examples named on the same page. Source: [json](https://docs.python.org/3/library/json.html)

**What each important part does**

- `default` is called only for objects the encoder cannot handle. Returning a list of two floats makes the complex number JSON-encodable. For anything else it defers to the base class, which raises `TypeError`.
- `separators=(",", ":")` removes the spaces. The docs show `'[1,2,3,{"4":5,"6":7}]'` for this input.
- `parse_float=Decimal` keeps `1.1` exact instead of a binary float.
- The duplicate-key line shows "last one wins", with no error.
- `sort_keys=True` makes output order stable. The expected text `{"a": 2, "b": 1}` is our reasoning from the option's description.
- The last block shows what happens with no `default=`: `TypeError`. The exact message wording was not in the brief.

### Sample 5 — guarded parse of streamed tool input (added 2026-11, deepening) (learning prototype)

Offline version, simulating the `partial_json` pieces. The live version is the Anthropic docs snippet noted below.

```python
import json
from pydantic_core import from_json

def parse_tool_input(chunks):
    raw = ""
    for piece in chunks:          # each piece plays the role of partial_json
        raw += piece
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {"INVALID_JSON": raw}

complete = ['{"city": "Pu', 'ne", "days": 3}']
cut_off = ['{"city": "Pune", "da']     # e.g. stopped by max_tokens

print(parse_tool_input(complete))
print(parse_tool_input(cut_off))
print(from_json('["aa", "bb", "c', allow_partial=True))   # ['aa', 'bb']
```

Not run by the content team — you will run and verify it in the lab.

Original idea from the fine-grained tool streaming page and the Pydantic `from_json` page. What we changed: the stream is replaced by a list of strings so no API key is needed. The docs snippet loops over `client.messages.stream(...)` events, keeps a dict `tool_inputs[event.index]`, appends `event.delta.partial_json`, and parses on `content_block_stop`. That snippet needs `import json`, `import anthropic` and `client = anthropic.Anthropic()`, which the page omits, and an API key (which costs money). Sources: [fine-grained-tool-streaming](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming), [pydantic_core](https://pydantic.dev/docs/validation/latest/api/pydantic_core/#pydantic_core.from_json)

**What each important part does**

- Appending pieces then parsing once follows the documented contract.
- The `except` branch returns the raw text under `INVALID_JSON`, the same key the docs use for the error `tool_result`. In a real loop you would build the `tool_result` with `is_error: true` using a JSON library.
- `from_json(..., allow_partial=True)` returns `['aa', 'bb']` for the docs' cut-off input. Use it only to show progress, never to act.

### Sample 6 — a generated schema for a nested model (added 2026-11, deepening) (learning prototype)

```python
from pydantic import BaseModel
import json

class FooBar(BaseModel):
    count: int

class Model(BaseModel):
    foo_bar: FooBar

print(json.dumps(Model.model_json_schema(), indent=2))
```

Not run by the content team — you will run and verify it in the lab.

Based on the Pydantic page's `foo_bar: FooBar` example; we added `json.dumps(..., indent=2)` for readability. Source: [pydantic](https://pydantic.dev/docs/validation/latest/concepts/json_schema/)

**What to expect.** The page says the sub-model moves to a top-level `$defs` and the field becomes `{"$ref": "#/$defs/FooBar"}`. The exact full output was not recorded; read it in the lab.

Other generator facts from the same page:

- `Field(description='Age of the user')` gives `"description": "Age of the user"` and an automatic `"title": "Age"`. `Field(title='Username')` sets `title`. `Field(examples=[...])` gives `examples`. `ConfigDict(json_schema_extra={...})` adds keys to the model schema (a dict is merged, since v2.9).
- `ref_template='#/components/schemas/{model}'` (an argument to `TypeAdapter.json_schema()`) changes the `$ref` targets while definitions stay under `$defs`.
- `by_alias` defaults to using aliases as keys; `by_alias=False` uses field names.
- `mode` is `'validation'` by default. In `'serialization'` mode a `Decimal` becomes `{"type": "string"}` instead of `anyOf` number or string.
- The Pydantic JSON Schema page does not mention `extra='forbid'` or `additionalProperties`. What `extra='forbid'` emits was **not verified**. Check the output in the lab before you rely on it.

([pydantic](https://pydantic.dev/docs/validation/latest/concepts/json_schema/))

---

## 6. Real-world use

**Tool inputs for agents**

A tool's input description is a JSON schema, which you will write in topic 2.2. The content team's advice for such schemas: set `additionalProperties` to `false`. A misspelt field name such as `dayz` is then reported instead of silently ignored. Remember the default is the opposite: extras are allowed, and properties not named are ignored. ([object](https://json-schema.org/understanding-json-schema/reference/object))

**Build the validator once**

Check the schema and build the validator when the program starts, as sample 1 does. Then reuse the validator for every input. A broken schema should stop the program at start-up with `SchemaError`, not in the middle of a request. (The "at start-up" placement is the content team's advice; `check_schema` and `SchemaError` are from the [validate](https://python-jsonschema.readthedocs.io/en/stable/validate/) page.)

**Report all errors, with locations**

Use `iter_errors` so the caller sees every problem in one go. Include `json_path` so they know which field. When you want only one error to show, `best_match(errors)` picks the most relevant one. It prefers errors higher up in the instance and returns `None` when there are no errors. It is a heuristic (a rule of thumb), and its choice may change between library versions, so do not write tests that depend on which error it picks. ([errors](https://python-jsonschema.readthedocs.io/en/stable/errors/))

**Keep the two layers apart in logs**

"Could not parse" and "parsed but invalid" have different causes and different fixes. Record which one happened. (Content team's advice.)

**Pin the dialect**

Put `$schema` in every schema. Drafts differ. For example, in Draft 4 `exclusiveMinimum` and `exclusiveMaximum` are booleans, not numbers. ([$schema](https://json-schema.org/understanding-json-schema/reference/schema), [numeric](https://json-schema.org/understanding-json-schema/reference/numeric))

**Reject NaN and Infinity when it matters**

By default Python's `json` module accepts and writes `NaN` and `Infinity`, although the JSON standard does not permit them. `json.dumps(..., allow_nan=False)` raises `ValueError` instead. On the reading side, the `parse_constant` argument of `json.loads` can reject them. ([json](https://docs.python.org/3/library/json.html))

### Writing tool schemas that a model reads well (added 2026-11, deepening)

The Claude tool definition has these fields. `name` must match `^[a-zA-Z0-9_-]{1,128}$`. `input_schema` is a JSON Schema object. The optional `input_examples` is an array of example inputs that "must be valid according to the tool's `input_schema`". The API usually returns 400 for an invalid example, but "in some cases, such as a schema with a `pattern`, it skips the check". Each example adds about 100 input tokens (flat) or 200 (nested). ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

Other advice on that page:

- Consolidate related operations into fewer tools with an `action` parameter.
- Namespace names, such as `github_list_prs`.
- Return only high-signal data.
- For a parameter that asks "why", ask for a short explanation, not step-by-step reasoning, which "might lead to a `reasoning_extraction` refusal". (The same advice is on the structured-outputs page under "Invalid outputs". [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- Put a `description` on each property (3.9). Do not rely on `default` to fill gaps, because validation does not apply it.

Content team's advice (design, not from docs): write the schema in the common subset first (objects, `required`, `additionalProperties: false`, `enum`, `description`). Then add stricter rules such as `minimum` and `minLength` as a second, local validation step, because providers accept different subsets (section 7). This matters most when the schema is sent as strict (`strict: true`) or as `output_config.format`. An ordinary tool `input_schema` is not held to the Claude subset in section 7 (the content team's reading; see the note under the Claude table). Use `anyOf` for "one of these shapes", `$defs` / `$ref` for reuse, and a `const` field per variant (a "discriminator") so that exactly one branch can match.

### Log files and eval datasets: JSON Lines (added 2026-11, deepening)

For logs and eval records, the content team prefers JSON Lines: append-only, one record per line, easy to `grep`. This is team judgement. Rules are in 3.10. A blank line is not valid, so do not write one between records. ([jsonlines](https://jsonlines.org/))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A schema checks shape, not truth.** It can say `city` is a non-empty string. It cannot say the city exists. (Content team's judgement.)
- **`format` is not enforced by default.** The `format` keyword (for example `"format": "email"`) is informational unless you pass `format_checker=`, such as `Draft202012Validator.FORMAT_CHECKER`. Some formats need extra packages, installed with `jsonschema[format]` or `jsonschema[format-nongpl]`. If those packages are missing, the check passes silently. Even when enforced, `email` is only a sanity check. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))
- **`additionalProperties` sees only its own subschema.** It recognises only properties declared in the same subschema. If you combine schemas with `allOf` (a keyword that requires data to match several schemas at once; see 3.7), it can reject properties that are in fact valid. `unevaluatedProperties`, new in draft 2019-09, avoids this. ([object](https://json-schema.org/understanding-json-schema/reference/object))
- **`pattern` matches anywhere** unless anchored with `^...$`. ([string](https://json-schema.org/understanding-json-schema/reference/string))
- **Drafts differ.** A schema written for one draft can mean something else under another. ([numeric](https://json-schema.org/understanding-json-schema/reference/numeric))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| A Pydantic model (topic 1.2) with `model_json_schema()` | The schema is generated from your types, so the two cannot drift apart. ([pydantic](https://pydantic.dev/docs/validation/latest/concepts/json_schema/)) | You must still be able to read the output. Hand-writing first teaches that. (Content team's judgement.) |
| `jsonschema.validate(instance, schema)` | One line. Checks schema and instance. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/)) | Raises on a problem rather than listing every error, and re-checks the schema on each call. |
| `validator.is_valid(instance)` | A plain yes or no. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/)) | No explanation of what was wrong. |

### Provider subsets of JSON Schema (added 2026-11, deepening)

A schema that passes locally may be rejected by a model provider. Providers accept only a subset. Practice status: **Emerging** (content team's judgement; the limits are provider-specific and change). Both tables are from the providers' own pages. Run any claim against a tiny request before you rely on it.

**Claude structured outputs** ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

| Supported | Not supported |
|---|---|
| All basic types | Recursive schemas |
| `enum` and `const` (strings, numbers, booleans, nulls only) | `oneOf` ("use `anyOf` instead"); `not` |
| `anyOf` and `allOf`, with limits | `anyOf` alongside `type` / `properties` in the same object; conflicting `allOf` (for example different `type` values); `allOf` with two or more schemas when one of them directly contains `$ref`, `anyOf` or `allOf` |
| `$ref`, `$defs`, `definitions` | External `$ref`; complex types in enums |
| `default`, `required` | `minimum`, `maximum`, `multipleOf`; `minLength`, `maxLength` |
| `additionalProperties` (must be `false`) | `additionalProperties` other than `false` |
| Formats `date-time`, `time`, `date`, `duration`, `email`, `hostname`, `uri`, `ipv4`, `ipv6`, `uuid` | Array constraints beyond `minItems` of 0 or 1 |
| `pattern`, for simple regexes only (see below) | Backreferences, lookahead / lookbehind, `\b` / `\B`, `{n,m}` with large ranges |

- **When these limits apply.** The page's limits table says they apply to requests that use `output_config.format` (JSON outputs) or `strict: true` (strict tools). The page says structured outputs work by compiling your schemas into a grammar. So the unsupported list above is about schemas sent that way. An ordinary tool `input_schema` without `strict: true` is not compiled to a grammar. That last point is the content team's reading: the page does not say it in so many words, and the strict tool use page was not opened. The fine-grained streaming page's own tool examples have no `additionalProperties: false`, which fits that reading. When in doubt, test a tiny request. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [fine-grained-tool-streaming](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))
- **Regex support in `pattern`.** Supported: full matching (`^...$`) and partial matching; quantifiers `*`, `+`, `?` and simple `{n,m}` cases; character classes `[]`, `.`, `\d`, `\w`, `\s`; groups `(...)`. Not supported: backreferences (`\1`, `\2`), lookahead and lookbehind (`(?=...)`, `(?!...)`), word boundaries `\b` and `\B`, and `{n,m}` with large ranges. The page says: "Simple regex patterns work well. Complex patterns might result in 400 errors." So the name pattern `^[a-z0-9_]+$` (anchors, a class, `+`) is inside the supported subset. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- An unsupported feature gives a 400 error "with details". The page gives no exact error text.
- The SDK helpers transform schemas: they remove unsupported constraints, add them to the field description (for example `{minimum: 100}`), add `additionalProperties: false` to all objects, filter string formats, then validate the response against the original schema. In Python, `transform_schema()` in the `anthropic` package returns the transformed schema and accepts a Pydantic model.
- Limits for strict schemas (they apply to requests with `output_config.format` or `strict: true`): 20 strict tools per request (non-strict tools do not count); 24 optional parameters in total across all strict tool schemas and JSON output schemas (each parameter not in `required` counts); 16 parameters using union types (`anyOf` or type arrays like `["string","null"]`). The page says these limits apply to the "combined total across all strict schemas in a single request". Its example: four strict tools with six optional parameters each reach the 24 limit. Too complex gives 400 "Schema is too complex for compilation". There is a 180-second compilation timeout.
- Objects with arbitrary keys are not possible with `additionalProperties: false`. The page suggests an array of `{key, value}` objects.
- Output can still be unusable: `stop_reason: "refusal"` (status 200, output may not match the schema); `stop_reason: "max_tokens"` (output may be incomplete); capitalisation of `enum` / `const` is not guaranteed ("Compare enum values case-insensitively"). Required properties are emitted first, then optional ones.

**OpenAI structured outputs** ([openai](https://developers.openai.com/api/docs/guides/structured-outputs))

- Supports types String, Number, Boolean, Integer, Object, Array, Enum and `anyOf`; string `pattern` and `format`; number `multipleOf`, `maximum`, `exclusiveMaximum`, `minimum`, `exclusiveMinimum`; array `minItems` and `maxItems`; `$ref` / `$defs` and recursion.
- "All fields or function parameters must be specified as `required`", and `additionalProperties: false` is needed in every object. Optional is emulated with `"type": ["string", "null"]`.
- Limits: up to 5,000 properties and 10 nesting levels. The root must be an object, not `anyOf`.
- Not supported: `allOf`, `not`, `dependentRequired`, `dependentSchemas`, `if`, `then`, `else`.
- Not confirmed: the exact wording of the limits. That page is very long and was read through a summary.

**The two differ.** Claude rejects numeric and length constraints and recursion; OpenAI accepts numeric constraints, `maxItems` and recursion. For the conditionals in 3.8: OpenAI lists `if`, `then`, `else`, `dependentRequired` and `dependentSchemas` as unsupported, and Claude's page does not list them as supported. Treat a schema that validates locally as not necessarily accepted.

### Other validators: `fastjsonschema` (added 2026-11, deepening)

`pip install fastjsonschema`. It supports draft-04, -06 and -07 only (draft 07 when there is no `$schema`). `compile(definition)` returns a validator function: compile once and reuse. `validate(definition, data)` is the one-shot form. There is also `compile_to_code`. Exceptions: `JsonSchemaException` (base), `JsonSchemaValueException` (data failed; has `message`, `value`, `name`, `path`, `definition`, `rule`, `rule_definition`) and `JsonSchemaDefinitionException` (bad schema). Caveats from its docs: regexes use full Python syntax; `default` is applied (it returns transformed data); formats are enforced by default (`use_formats=False` turns them off); `detailed_exceptions=False` is faster. Its speed claim (about 25 ms valid and 2 ms invalid, against `jsonschema` at up to 5 s and 1.2 s) is the author's own benchmark and varies by workload. It does not list 2019-09 or 2020-12 support, so it cannot validate the 2020-12 keywords in this lesson. Content team's judgement: use it only for high-volume validation of draft 7 or earlier schemas; otherwise use `jsonschema`. Package version was not read. ([fastjsonschema](https://horejsek.github.io/python-fastjsonschema/))

**What could not be verified**

- Whether python-jsonschema supports `unevaluatedProperties`, `dependentRequired` and the details of `$ref` resolution: its FAQ does not say. Test them in the lab.
- What string `json_path` prints.
- What `extra='forbid'` emits in Pydantic.

**When not to use it**

- When the data never leaves your own Python code and a typed model from 1.2 already guards it. A second, hand-written schema is then duplicate work. (Content team's judgement.)
- When the rule depends on outside facts, such as "this user may see this record". A schema cannot express that. Write it as code. (Content team's judgement.)

---

## 8. Common mistakes

**1. Treating JSON text as a dictionary (or the reverse)**

- *How to spot it:* you index into a `str`, or you pass a string as the instance and every object rule fails.
- *How to fix it:* `json.loads` first. JSON text is a `str`; the validator checks Python objects. ([json](https://docs.python.org/3/library/json.html))

**2. Catching only one of the two layers**

- *How to spot it:* malformed text crashes the program with `JSONDecodeError`, or well-formed but wrong data goes straight through.
- *How to fix it:* handle `json.JSONDecodeError` around `json.loads`, then validate the result. ([json](https://docs.python.org/3/library/json.html), [validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))

**3. Forgetting `required`**

- *How to spot it:* `{}` validates.
- *How to fix it:* list the compulsory names in `required`. `properties` alone makes nothing compulsory. ([object](https://json-schema.org/understanding-json-schema/reference/object))

**4. Assuming extra properties are rejected**

- *How to spot it:* a misspelt field name validates and the real field is silently missing.
- *How to fix it:* set `"additionalProperties": false`. ([object](https://json-schema.org/understanding-json-schema/reference/object))

**5. Treating `null` as "not given"**

- *How to spot it:* `"email": null` fails although the field is optional.
- *How to fix it:* leave the property out, or allow null on purpose with a list type such as `{"type": ["string", "null"]}`. In JSON, `null` is not the same as absent. ([object](https://json-schema.org/understanding-json-schema/reference/object), [type](https://json-schema.org/understanding-json-schema/reference/type))

**6. Numbers sent as strings**

- *How to spot it:* `"42"` fails against `{"type": "number"}`.
- *How to fix it:* send a real number. A schema does not convert types. ([type](https://json-schema.org/understanding-json-schema/reference/type))

**7. Expecting `integer` to reject `1.0`**

- *How to spot it:* `1.0` validates as an integer.
- *How to fix it:* expect it. A number with a zero fractional part counts as an integer. ([numeric](https://json-schema.org/understanding-json-schema/reference/numeric))

**8. Unanchored `pattern`**

- *How to spot it:* a string with junk before or after the wanted part still validates.
- *How to fix it:* wrap the expression in `^` and `$`. ([string](https://json-schema.org/understanding-json-schema/reference/string))

**9. Trusting `format`**

- *How to spot it:* `"format": "email"` is in the schema, yet `"not an email"` validates.
- *How to fix it:* pass `format_checker=Draft202012Validator.FORMAT_CHECKER`, install the extras, and test with a bad value to prove the check is live. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))

**10. No `$schema`, or the wrong draft's rules**

- *How to spot it:* a keyword behaves differently from the reference page, or `exclusiveMinimum` is written as `true`.
- *How to fix it:* add `$schema` for draft 2020-12 and use that draft's keyword forms. ([$schema](https://json-schema.org/understanding-json-schema/reference/schema), [numeric](https://json-schema.org/understanding-json-schema/reference/numeric))

**11. Never checking the schema itself**

- *How to spot it:* a mistake in the schema surfaces only when data arrives.
- *How to fix it:* call `Draft202012Validator.check_schema(schema)` once at start-up. ([validate](https://python-jsonschema.readthedocs.io/en/stable/validate/))

**12. Assuming how `true` behaves against `integer`**

- *How to spot it:* you have no test for `{"days": true}`.
- *How to fix it:* in Python, `bool` is a subclass of `int`, but python-jsonschema's `main`-branch source returns `False` for a `bool` in `is_integer` and `is_number`, so `True` fails `"type": "integer"` (see the section 4 note). Confirm on your install in lab step 9, and keep a test for `{"days": true}`. ([_types.py](https://raw.githubusercontent.com/python-jsonschema/jsonschema/main/jsonschema/_types.py))

**13. A `$ref` loop with no content (added 2026-11, deepening)**

- *How to spot it:* two `$defs` entries that only point at each other, such as `alice` and `bob`; the docs call this explicitly disallowed.
- *How to fix it:* make every reference chain end in a real rule (`type`, `properties`, ...). ([structuring](https://json-schema.org/understanding-json-schema/structuring))

**14. Expecting `oneOf` to accept overlapping branches (added 2026-11, deepening)**

- *How to spot it:* `15` fails against multiples of 5 and of 3, because it matches both.
- *How to fix it:* use `anyOf`, or make the branches mutually exclusive (for example a `const` field per variant). ([combining](https://json-schema.org/understanding-json-schema/reference/combining))

**15. Using `allOf` to "extend" a closed schema (added 2026-11, deepening)**

- *How to spot it:* valid properties of the extension are rejected with an `additionalProperties` error.
- *How to fix it:* use `unevaluatedProperties`, or put `additionalProperties: false` on the extending schema and redeclare the base properties. ([object](https://json-schema.org/understanding-json-schema/reference/object))

**16. Expecting `default` to fill in missing values (added 2026-11, deepening)**

- *How to spot it:* a missing field is still missing after validation.
- *How to fix it:* apply defaults in your own code. The `default` annotation is only a hint. ([annotations](https://json-schema.org/understanding-json-schema/reference/annotations))

**17. A schema with no `description` fields for a tool (added 2026-11, deepening)**

- *How to spot it:* the model picks the wrong tool or passes odd values although validation passes.
- *How to fix it:* write detailed tool and property descriptions. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**18. Assuming a provider accepts every valid schema (added 2026-11, deepening)**

- *How to spot it:* a request returns 400 about an unsupported feature, or "Schema is too complex for compilation", although your local validator is happy.
- *How to fix it:* use the common subset, move numeric and length checks to a local second step, and test a tiny request. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**19. Parsing streamed tool input before it is complete (added 2026-11, deepening)**

- *How to spot it:* `JSONDecodeError` on input that is only half arrived, or a tool run on partial data.
- *How to fix it:* accumulate every `partial_json` piece, parse on `content_block_stop`, and wrap the parse in `try` / `except json.JSONDecodeError`. ([fine-grained-tool-streaming](https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming))

**20. A `datetime` or `Decimal` in `json.dumps` (added 2026-11, deepening)**

- *How to spot it:* `TypeError` from `dumps`.
- *How to fix it:* pass `default=` or a `JSONEncoder` subclass. For exact decimals on input use `parse_float=decimal.Decimal`. ([json](https://docs.python.org/3/library/json.html))

**21. Mixing up JSON Pointer and JSONPath (added 2026-11, deepening)**

- *How to spot it:* a `/a/b` style string used where a `$.a.b` style is expected, or the reverse.
- *How to fix it:* `$ref` fragments use JSON Pointer (RFC 6901); `json_path` uses JSONPath (RFC 9535). ([RFC 6901](https://www.rfc-editor.org/rfc/rfc6901), [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A string arrives that is meant to be the input for `get_weather`. Describe the two separate ways it can be wrong. For each, name the call that detects it, the exception raised, and one attribute you would read to find the problem.
2. Using the schema in sample 1, say whether each of these is valid and which keyword decides it: `{}`, `{"city": "Pune", "days": 7}`, `{"city": "Pune", "days": 1.0}`, `{"city": "Pune", "days": "3"}`, `{"city": "Pune", "unit": "celsius"}`. Then say what would change if you deleted the `additionalProperties` line.
3. Why do we call `check_schema` and include `$schema`, when the code runs without either? Give one concrete thing that can go wrong for each if you leave it out.

Added 2026-11 (deepening):

4. Explain `$defs` and `$ref` to a colleague using the `first_name` / `last_name` example. Then say what makes a reference loop invalid.
5. Give one input that passes `anyOf` but fails `oneOf` for the same two branches, and say which of the two you would choose and why.
6. Your schema validates locally but a provider returns a 400. List three reasons from section 7, and say how you would restructure the schema.
7. Tool input is arriving in pieces. Describe what you accumulate, when you parse, what you catch, and what you return if parsing fails.
8. Why does `default: 3` in a schema not change the validated data? Where must the default be applied?

---

## 10. Sources

All taken from this topic's `resources.md`.

- Python `json` module — https://docs.python.org/3/library/json.html
- RFC 8259 (JSON syntax) — https://www.rfc-editor.org/rfc/rfc8259
- JSON Schema numeric page, raw source — https://raw.githubusercontent.com/json-schema-org/website/main/pages/understanding-json-schema/reference/numeric.md
- JSON Schema reference: type — https://json-schema.org/understanding-json-schema/reference/type
- JSON Schema reference: numeric — https://json-schema.org/understanding-json-schema/reference/numeric
- JSON Schema reference: object — https://json-schema.org/understanding-json-schema/reference/object
- JSON Schema reference: string — https://json-schema.org/understanding-json-schema/reference/string
- JSON Schema reference: enum — https://json-schema.org/understanding-json-schema/reference/enum
- JSON Schema reference: array — https://json-schema.org/understanding-json-schema/reference/array
- JSON Schema reference: `$schema` — https://json-schema.org/understanding-json-schema/reference/schema
- python-jsonschema: Schema Validation — https://python-jsonschema.readthedocs.io/en/stable/validate/
- python-jsonschema: Handling Validation Errors — https://python-jsonschema.readthedocs.io/en/stable/errors/
- jsonschema on PyPI — https://pypi.org/project/jsonschema/
- Pydantic: JSON Schema — https://pydantic.dev/docs/validation/latest/concepts/json_schema/

Added 2026-11 (deepening):

- JSON Schema: structuring a schema — https://json-schema.org/understanding-json-schema/structuring
- JSON Schema: combining — https://json-schema.org/understanding-json-schema/reference/combining
- JSON Schema: conditionals — https://json-schema.org/understanding-json-schema/reference/conditionals
- JSON Schema: const — https://json-schema.org/understanding-json-schema/reference/const
- JSON Schema: annotations — https://json-schema.org/understanding-json-schema/reference/annotations
- JSON Schema: null — https://json-schema.org/understanding-json-schema/reference/null
- python-jsonschema FAQ — https://python-jsonschema.readthedocs.io/en/stable/faq/
- python-jsonschema `_types.py` (main branch) — https://raw.githubusercontent.com/python-jsonschema/jsonschema/main/jsonschema/_types.py
- Claude: Structured outputs — https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Claude: Define tools — https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Claude: Fine-grained tool streaming — https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
- OpenAI: Structured outputs — https://developers.openai.com/api/docs/guides/structured-outputs
- Pydantic `pydantic_core.from_json` — https://pydantic.dev/docs/validation/latest/api/pydantic_core/#pydantic_core.from_json
- JSON Lines — https://jsonlines.org/
- RFC 6901 JSON Pointer — https://www.rfc-editor.org/rfc/rfc6901
- RFC 9535 JSONPath — https://www.rfc-editor.org/rfc/rfc9535
- fastjsonschema — https://horejsek.github.io/python-fastjsonschema/

**Not verified in the brief — check in the lab before relying on it (updated 2026-11, deepening)**

- The `reference/unevaluatedProperties` URL returned 404; that topic was read on the `object` page.
- Support in python-jsonschema for `unevaluatedProperties`, `dependentRequired` and `$ref` resolution details; the FAQ does not say.
- The string `json_path` produces; RFC 9535 was only partly read.
- The `bool` versus `integer` result comes from `main`-branch source via a summary, not from the 4.26.0 release. (A separate code check on 2026-11-27 recorded `true` rejected as an integer on a 4.26.0 install.)
- OpenAI limit wording (5,000 properties, 10 levels) came from a summary of a very long page.
- What Pydantic emits for `extra='forbid'`.
- The `'trailing-strings'` result of `from_json` is not a documented output; the lesson does not state it. Meanings of its `'on'` and `'off'` settings were not confirmed.
- Claude `output_config.format` request shape and the strict tool use page were not opened.
- fastjsonschema and Pydantic package versions were not read.
- The `json` page has no JSON Lines API and no datetime example.
- Earlier items still open:

- No code in this lesson has been run. The expected results in section 5 (zero errors, one parse error, three validation errors) are reasoned from the keyword rules, not observed.
- The brief read every page as a processed summary, not in raw form. The meanings of `maximum` and `exclusiveMinimum`, and the `1.0`-is-an-integer rule, came from such a summary.
- The JSON syntax rules in section 3.1 come from RFC 8259, read as a processed summary. The Python docs cite RFC 7159, not 8259, and state no explicit quoting or comma rules themselves.
- Observed behaviour, such as `{}` giving one `required` error per missing name, or `minLength` and `pattern` ignoring wrong-type values, is not in the docs. Label it "observed in lab, not from docs".
- The exact wording of most error messages, and what `json_path` prints for a top-level error, are not in the brief.
- The Pydantic package version and the exact Python docs version were not recorded.
- The 1.2 lesson was read and the Pydantic wording in section 5 matches it (`BaseModel`, `Order`, `model_json_schema()`). `TypeAdapter` is not taught in 1.2; it is new here and comes only from the Pydantic JSON Schema page. The schema Pydantic would generate for 1.2's `Order` was not looked up.
