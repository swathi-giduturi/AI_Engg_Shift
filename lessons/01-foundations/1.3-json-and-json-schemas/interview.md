# 1.3 Interview questions — JSON and JSON schemas

Nine questions an interviewer may ask for an agent engineering role: five core questions, then four senior-level questions added 2026-11 (deepening). They map to JD line R2 (build custom tools that connect agents to internal systems, APIs and data sources). Every custom tool has to say what inputs it accepts, and that statement is a JSON schema.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my request checker I ..." is stronger than a general statement.

---

## Question 1 — Input for one of your functions arrives as a string of JSON. Walk me through what you do before the function runs

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- JSON is text. The first job is to parse it with `json.loads`, which gives Python objects.
- Two separate ways to be wrong. Layer 1: the text is not JSON, and `json.loads` raises `json.JSONDecodeError`, with `msg`, `lineno`, `colno` and `pos`. Layer 2: the text is valid JSON with the wrong shape, which `json.loads` never reports. Only a schema check catches that.
- The schema is plain data. You check it once with `check_schema` and build one validator at start-up, then reuse it.
- You use `iter_errors` to report every problem, each with its location and the keyword that failed.
- The two layers are kept apart in results and logs, because they have different causes and fixes.
- Only when both layers pass is the data handed to the function.
- A sketch of the flow: text, parse, validate, function, with the two error exits.

**A common weak answer**

"I'd do `json.loads` in a try/except." This stops at layer 1. It treats "it parsed" as "it is valid", which is exactly the gap a schema exists to close. An interviewer hears someone who has not been bitten by well-formed but wrong data.

---

## Question 2 — Here is a function signature. Write the schema for its inputs, and tell me which defaults you had to override

*For example: `get_weather(city, units, days)` where `units` is celsius or fahrenheit and `days` is 1 to 7.*

**A strong answer contains**

- A schema written without notes: `type: object`, `properties` with a subschema per input, `required`, `additionalProperties: false`, and `$schema` for the draft.
- The right keyword for each rule: `enum` for a fixed list, `integer` with `minimum` and `maximum` for a whole-number range, `minLength` to refuse an empty string.
- Default 1: nothing is required. `properties` alone accepts `{}`. You add `required`.
- Default 2: extra properties are allowed and ignored. A misspelt name such as `dayz` passes silently. You set `additionalProperties` to `false`.
- At least one finer point: `minimum` is inclusive; `1.0` passes as an integer; `"3"` does not, because a schema does not convert types; `null` is not the same as absent.
- How you would test it: one good case, and one bad case for every keyword used.

**A common weak answer**

A schema with `properties` only, described as "this makes city, units and days the inputs". It accepts an empty object and any typo. A second weak answer is "I'd generate it from a Pydantic model" with no ability to read the generated output when asked.

---

## Question 3 — You already have Pydantic models. Why would you ever write a JSON schema by hand?

**A strong answer contains**

- They do the same job two ways: a schema is plain data that describes valid input; a model is a Python class that enforces it.
- Pydantic can generate the schema: `Model.model_json_schema()`, or `TypeAdapter(...).json_schema()`. The output complies with draft 2020-12. Generated from the types, the schema and the model cannot drift apart.
- Why hand-writing still matters: you must be able to read and judge what a generator produces, and a tool's input description is a JSON Schema object, so the keywords are the common language.
- When a hand-written schema is the wrong choice: data that never leaves your own Python code and is already guarded by a typed model. A second, hand-written schema is then duplicate work.
- The trade-off stated plainly: one source of truth and less typing, against needing to understand output you did not write.
- An example from your own work of reading a schema keyword by keyword.

**A common weak answer**

"Pydantic does it for you, so you don't need to know JSON Schema." Or the opposite: "I always write schemas by hand." Both give a preference with no trade-off. The first fails the moment the interviewer shows a generated schema and asks what it accepts.

---

## Question 4 — The input passed schema validation. Is it safe to use?

**A strong answer contains**

- No. A schema checks shape, not truth. It can say `city` is a non-empty string. It cannot say the city exists, or that this caller may see this record. Rules that depend on outside facts are written as code.
- `format` is not enforced by default. Without a format checker it is information only, and missing optional packages make the check pass silently. Even when enforced, `email` is only a sanity check. You prove a format rule is live by testing a bad value.
- `pattern` matches anywhere in the string unless anchored with `^` and `$`, so junk can ride along beside a valid part.
- Extras are allowed unless `additionalProperties` is `false`.
- Edge cases you test and do not assume: `1.0` passes as an integer; in Python `bool` is a subclass of `int`, so you test what `true` does against `integer` in your installed version.
- `additionalProperties` sees only its own subschema, so combining schemas can make it reject valid properties. `unevaluatedProperties` exists for that case.
- A summary: validation is the first gate, not the only one.

**A common weak answer**

"Yes, that's what the schema is for." This treats a shape check as a safety check. A second weak answer lists only "add more keywords" and never says that some rules cannot be expressed in a schema at all.

---

## Question 5 — A user reports that a setting they sent was silently ignored. Their request passed validation. How do you find the cause, and how do you stop it happening again?

**A strong answer contains**

- First suspect: a misspelt property name. By default, properties that the schema does not name are ignored, so the typo validates and the real property is simply absent. If it is optional, a default quietly takes its place.
- How you confirm it: take the exact request text from the log, parse it, and validate it against the schema with `iter_errors`. Compare the property names in the request with those in `properties`.
- The fix: set `additionalProperties` to `false`, so the typo is reported with its location.
- A second possible cause: the sender sent `null` or a string such as `"8"` and something upstream dropped or converted it. A schema does not convert, and `null` is not absent.
- Prevention: one bad-case test per keyword, including "an undeclared property is rejected"; `check_schema` at start-up; `$schema` pinned so the rules do not shift between drafts.
- Reporting: return every error with `json_path`, so the next sender can fix the request without asking.
- An example from the debug task or your own exercise.

**A common weak answer**

"I'd add logging and try to reproduce it." This is a method with no hypothesis. It does not show that the candidate knows the default behaviour of `properties` and `additionalProperties`, which is the whole cause. A second weak answer makes the property required, which changes the rules and still lets other typos through.

---

## Senior-level questions (added 2026-11, deepening)

The next four questions are harder. Expect follow-up questions. They draw on lesson sections 3.6 to 3.10, 4, 6 and 7. Say what you verified and what you did not: a senior answer separates the two.

---

## Question 6 — Design the input schema for a tool that a model will call. What goes in it, and what do you do about providers that accept only part of JSON Schema?

**A strong answer contains**

- Two readers: your code (validation) and the model (description). The Claude docs call the tool-level `description` the most important factor in tool performance; advise 3-4 sentences or more and an explanation of each parameter. Put a `description` on each property. `enum` for fixed choices. `input_examples` must be valid against the schema; each example adds roughly 100 input tokens (flat) or 200 (nested).
- `default` does not fill in values; your code applies defaults. `additionalProperties: false` catches typos.
- Providers accept subsets. Claude structured outputs: no `minimum`/`maximum`/`multipleOf`, no `minLength`/`maxLength`, no `oneOf` or `not`, no recursion, `additionalProperties` must be `false`, `minItems` only 0 or 1. OpenAI differs: accepts numeric constraints and recursion, wants every field `required` with optional emulated as `["string","null"]`, and lists `allOf`, `not`, `if`/`then`/`else` and `dependent*` as unsupported. A schema valid locally can still get a 400.
- The plan: send the common subset, say the dropped ranges in `description`, and keep the full schema as a second local validation step. The Claude SDK helper `transform_schema()` does a version of this and validates against the original. Count limits: 20 strict tools, 24 optional parameters, 16 union parameters.
- Verification stance: test a tiny request before relying on a table; the limits change. Say that the OpenAI limit wording in your notes came from a summary.
- An example: your lab step 24 lint or your `PROVIDER_NOTES.md`.

**A common weak answer**

"I'd write the schema with all the constraints and send it." Nothing about the model as a reader, nothing about provider subsets, and the first 400 error is a surprise. A second weak answer: "I'd let Pydantic generate it" without being able to say what the generated schema contains (`anyOf` with `null`, `$defs`, `title`) or whether the provider accepts it.

---

## Question 7 — The tool takes one of several request shapes. How do you model it, and what goes wrong with composition keywords?

**A strong answer contains**

- `anyOf` for "one of these shapes", `$defs` / `$ref` for reuse, and a `const` field per variant (a discriminator) so that exactly one branch can match. Why not `oneOf`: it fails when two branches match, and it must check every subschema, so the page says to prefer `anyOf`. Example: `15` against multiples of 5 and of 3.
- The error you get: the top-level error has the keyword `anyOf`, and the sub-errors per branch are in `context`. A bad `channel` and a missing field in one branch both report `anyOf`.
- The closed-schema trap: `additionalProperties` sees only the subschema it sits in, so a closed base inside `allOf` rejects the extension's properties. `allOf` cannot "extend" a schema like inheritance. Fix: close the extending schema and redeclare, or use `unevaluatedProperties` (2019-09). State that library support for `unevaluatedProperties` was not verified in the lesson and that you would test it.
- Conditionals: `if` with only `properties` is valid when the property is missing, so the `then` rule can apply to an absent field. Add `required` inside `if`. Missing `then`/`else` behave as `true`. `dependentRequired` is one way.
- Provider caveat: Claude does not support `oneOf` or `not`; OpenAI does not support `allOf`, `if`/`then`/`else` or `dependent*`. So a rich schema may need restructuring or a local second step.
- Recursion: `"$ref": "#"` works; a reference chain that never reaches a real rule is disallowed; recursive schemas can exponentially increase processing time; Claude structured outputs do not support recursion.

**A common weak answer**

"Use `oneOf`." The answer then fails on overlapping branches, and cannot explain why two valid-looking objects are rejected when `allOf` is mixed with `additionalProperties: false`. A second weak answer: "an `if` checks the field equals prod" without noticing the missing-field case.

---

## Question 8 — A model streams its tool input. Walk through handling it safely, from first byte to running the tool

**A strong answer contains**

- With streaming, `content_block_start` for a `tool_use` block has `input: {}` as a placeholder; the real input arrives as `input_json_delta` events with `partial_json` strings.
- The contract: start with an empty string per block, append every piece, parse once at `content_block_stop`.
- With `eager_input_streaming: true`, the API streams without buffering or validating, so partial or invalid JSON is possible. A `max_tokens` stop can cut a parameter off. Check `stop_reason` first.
- Guard the parse: `try` / `except json.JSONDecodeError`. On failure return a `tool_result` with `is_error: true` and `{"INVALID_JSON": "<the text>"}`, built with a JSON library, not string concatenation.
- Then layer 2: validate against the schema. Only then run the tool, with the same object you validated.
- Partial parsing (`pydantic_core.from_json(..., allow_partial=True)`) returns what has arrived and ignores the broken last element. It is for showing progress. Never run a tool on partial data.
- A note on testing: simulate the pieces with a list of strings, with no API key and no cost, as in lab step 22. The live call needs a key and costs money.

**A common weak answer**

"Call `json.loads` on each chunk." It raises on every cut-off piece. A second weak answer: parse once but without a `try`, so a `max_tokens` stop crashes the agent loop, or running the tool on the partial result because "it looked fine".

---

## Question 9 — JSON is "just text", yet it causes integrity and precision bugs. What would you check in a service that parses untrusted JSON and stores eval logs?

**A strong answer contains**

- Duplicate keys: `json.loads` does not raise and keeps the last pair. A checker and a consumer that disagree on which wins is a security problem. Use `object_pairs_hook` to refuse, and validate the object you parsed, then pass on that same object.
- `NaN` and `Infinity`: Python accepts and writes them although the standard does not allow them. `allow_nan=False` on write; `parse_constant` on read.
- Numbers: other consumers often decode JSON numbers as IEEE 754 doubles, so large integers and `Decimal` values may lose precision there. `parse_float=Decimal` keeps `1.1` exact on your side. Since Python 3.11 `parse_int` limits integer string length as a denial-of-service guard.
- Writing: `datetime` has no JSON type, so `TypeError` until `default=` or an encoder subclass; `sort_keys=True` for stable output in regression tests; `ensure_ascii` and `indent` and `separators` as options.
- Logs and eval sets: JSON Lines (UTF-8, no byte order mark, one valid JSON value per line, blank line invalid, `.jsonl`), append-only and easy to `grep`. Read line by line with `json.loads`; one bad line must not stop the others.
- Locations: JSON Pointer (`/a~1b`, used in `$ref` fragments) is not JSONPath (`$.a`, used by `json_path`). The exact `json_path` string was not verified from the docs; you looked at it in the lab.
- The limits: a schema checks shape, not truth, so authorisation and existence checks are code.

**A common weak answer**

"Validate it with a schema." It never mentions that two parsers can disagree, that numbers lose precision outside Python, or that `NaN` is accepted by default. A second weak answer: "store logs as one big JSON array", which cannot be appended safely and must be fully parsed to read one record.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
