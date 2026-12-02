# 1.3 Rubric — grade your own exercise

Use this on your `run_request.py` and `test_run_request.py` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_request.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `pytest -q` passes | Run it |
| M3 | `SCHEMA` is written by hand as a dictionary. Nothing generates it | Read the file; no Pydantic import |
| M4 | `SCHEMA` declares draft 2020-12 with `$schema` | Check 1a |
| M5 | Layer 1 is handled: text that is not JSON gives a `"parse"` result, never a traceback | Checks 5a to 5c |
| M6 | Layer 2 is handled: wrong-shaped JSON gives a `"schema"` result | Checks 3a to 3v (paths only; keywords are M14) |
| M7 | The two layers are told apart in the result (`layer`) | Read one result of each kind |
| M8 | The compulsory inputs are in `required`, and an empty object is rejected | Check 4a |
| M9 | Undeclared properties are rejected | Check 3t |
| M10 | Every error is reported, not just the first | Checks 4b, 4c |
| M11 | The schema is checked with `check_schema` when the module is imported | Exercise check 3: a broken schema stops the import |
| M12 | Every rule in the table is a schema keyword. No Python `if` re-implements a keyword | Read `validate_request`: the only `if` statements are the `str` check and "are there errors" |
| M13 | Your tests have one good case and one bad case for every keyword in `SCHEMA` | List the keywords in `SCHEMA`, then point at one test for each |
| M14 | Each rule fails on the right **keyword**. The check kit compares paths only, so you check this yourself | For each of these inputs, print the `keyword` and `path` of your errors and confirm: `suite=42` gives `type`; `suite=""`, `"Smoke"` and `"smoke tests"` give `pattern`; 41 characters gives `maxLength`; a bad `environment` gives `enum`; `browsers=[]` gives `minItems`; four browsers gives `maxItems`; a repeated browser gives `uniqueItems`; `["chromium","safari"]` gives `enum` at path `["browsers", 1]`; `retries=-1` gives `minimum`; `retries=4` gives `maximum`; `retries="2"` and `1.5` give `type`; `timeout_minutes=0` gives `minimum`; `125` gives `maximum`; `12` gives `multipleOf`; `owner=7` gives `type`; a misspelt name gives `additionalProperties` at path `[]`; an array or `null` request gives `type` at path `[]`; `{}` gives `required` at path `[]`. If your own tests do not already assert these, add them |

### Part B must-haves (added 2026-11, deepening)

Grade these on `batch_checker.py`, `test_batch_checker.py` and `PROVIDER_NOTES.md`. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M15 | `check_batch.py` runs to the end and every line starts with `PASS`; `pytest -q` passes | Run both |
| M16 | The name rule is written once in `$defs` and reached with `$ref` from `suite`, `after_suite` and the chat `room` | Kit check 1c and 1d; read the schema |
| M17 | The two notice shapes are combined with `anyOf` (or you can defend `oneOf`), and each has a `const` field so only one can match | Read the schema; say why exactly one branch can match |
| M18 | The production rule is `if` / `then`, and a request with no `environment` gives only a `required` error | Kit check 4a |
| M19 | A valid production request that carries `owner` passes while `additionalProperties` is `false` | Kit check 2c; say why `owner` is also in root `properties` |
| M20 | You can state which keyword a bad `notify` reports, at which path, and what the sub-errors are called | Print the errors for kit cases 3c to 3e and read `keyword` and `path`; name the `context` attribute |
| M21 | Duplicate keys are refused at layer 1 with a hook, and the validated object is the one returned in `data` | Kit check 5b; read `validate_line` |
| M22 | `run_batch` reports line numbers from 1, treats a blank line as invalid, adds no line for the final newline, and survives bad lines | Kit checks 7a to 7d |
| M23 | `handle_stream` joins once and checks once, returns `INVALID_JSON` on layer 1 failure, and never acts on partial data | Kit checks 6a to 6c |
| M24 | Dependency rule `retry_delay_seconds` -> `retries` is a schema keyword, not Python | Kit check 3i; read the schema |
| M25 | `PROVIDER_NOTES.md` names the unsupported keywords you used, says what moves to a local second step, and says what you could not confirm | Read the file against lesson section 7 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Validator reuse | The validator is built once at module level. Nothing is built or checked inside `validate_request` |
| Q2 | Anchored pattern | The `suite` pattern starts with `^` and ends with `$`, and a test proves it with a string that has a valid part and an invalid part |
| Q3 | Array rules | `browsers` has `items`, `minItems`, `maxItems` and `uniqueItems`, and you can say what breaks if each is removed |
| Q4 | Null on purpose | `owner` allows `null` through a list type, and you have a test for `null`, for a string and for absent |
| Q5 | Error location | Each schema error carries `path` as a plain list and `keyword` as a string |
| Q6 | Stable order | Errors are sorted, so the same input gives the same list every time |
| Q7 | Tests assert on facts | Tests check `keyword` and `path`. None checks message wording or relies on `best_match` |
| Q8 | Boundary tests | For each range you tested both ends as valid and one step outside each end as invalid |
| Q9 | Clear refusal of the wrong argument | A non-`str` argument raises `TypeError`, and the message says what to pass |
| Q10 | The open question is answered | A comment records what `{"retries": true}` did on your machine and what follows from it |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### Part B quality items (added 2026-11, deepening)

Score each 0, 1 or 2. Maximum 12. 10 to 12 with all Part B must-haves is strong; 6 to 9: fix the zeros; 5 or below: redo lab steps 15 to 18.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Descriptions | `suite`, `environment` and `notify` carry a `description` that tells a model what to put, and no rule is hidden only in a description |
| Q12 | Branch isolation | The notice shapes are closed with `additionalProperties: false` and are not combined with another schema through `allOf`; you can explain the closed-schema trap |
| Q13 | Condition precision | The `if` says "environment is present and is `prod`", and you can say what it would mean without `required` |
| Q14 | Tests assert on keyword and path | Tests for `anyOf`, `dependentRequired`, `if`/`then` assert on `keyword` and `path`; none on message wording |
| Q15 | One set of rules | File lines and streamed input go through the same `validate_line` |
| Q16 | Honest notes | Anything the lesson says was not verified (for example `dependentRequired`, `if`/`then` support, `extra='forbid'` output) is recorded as observed or unconfirmed, not asserted |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is the schema mixed into the function, or is it one piece of data that could be written to a file with `json.dump` and handed to another program? Check 1c tests this.
- Is there one place where parsing happens and one place where validation happens, in that order? Or does validation ever see raw text?
- Can a caller tell "not JSON" from "wrong shape" without reading a message? If both return the same kind of result, it cannot.
- Does `validate_request` do anything besides checking? It should not call the function it protects, print, or change anything.
- Are the rules in two places, for example once in `SCHEMA` and again as `if` statements? Two copies drift apart.
- You wrote this schema by hand. The lesson names an alternative: a Pydantic model with `model_json_schema()`. Write one sentence on when you would use that for this function, and what you would still need to be able to do.
- (Added 2026-11, deepening) Part B: is the same rule written in two places (a copied name pattern, a Python `if` for the production rule)? Is the schema you validate locally the same one you would send to a provider, or have you separated "common subset sent" from "full rules checked locally"?
- (Added 2026-11, deepening) Part B: is there one entry point for text (`validate_line`) used by both the file reader and the stream handler? Two parsing paths drift apart.

### Code

- `json.loads` with no `try` / `except`, or an `except` that is broader than `json.JSONDecodeError`.
- The raw text passed to the validator, where the parsed object should be. Every rule then fails at the top level with a `type` error.
- `validator.validate(...)` or `jsonschema.validate(...)` used where every error is wanted. Both raise on a problem and show one error.
- `required` missing, or missing one of the three names.
- `additionalProperties` missing, or placed inside `properties` by mistake. Inside `properties` it would be read as a property named `additionalProperties`.
- `"type": "number"` used where the rule says whole number.
- `exclusiveMinimum` or `exclusiveMaximum` used for a range whose ends are included. Or written as `true`, which is the Draft 4 form.
- `minItems` missing, so an empty `browsers` array passes.
- `"type": "string"` on `owner`, so `null` is rejected.
- `e.path` put in the result without `list(...)`, so the result cannot be passed to `json.dumps`.
- Python `true` / `false` / `null` typed inside the dictionary. In a Python dictionary they are `True`, `False` and `None`.
- No `check_schema` call, so a mistyped keyword value surfaces only when data arrives.
- (Added 2026-11, deepening) Part B: `owner` declared only inside `then`, so `additionalProperties` rejects a valid production request.
- (Added 2026-11, deepening) Part B: an `if` with no `required`, so a missing `environment` triggers `then` and adds a second error.
- (Added 2026-11, deepening) Part B: `oneOf` over branches that can overlap, or `allOf` of closed schemas.
- (Added 2026-11, deepening) Part B: `$ref` loops with no content, or a `$ref` that points at a missing `$defs` entry (you observed when that surfaces in kit check B3).
- (Added 2026-11, deepening) Part B: relying on `default` to fill a value; `json.loads` without a hook when duplicates matter; `open()` without `encoding="utf-8"`; skipping blank lines silently instead of reporting them.
- (Added 2026-11, deepening) Part B: `except Exception` around the parse, which hides `DuplicateKey` handling errors and real bugs.

### Security

- Does anything use `data` before validation has passed? The parsed object is untrusted until layer 2 says it is valid.
- Extras allowed. A sender can then add inputs you never planned for, and a typo hides a real input.
- An unanchored pattern on `suite`. Text of any kind can then ride along beside a valid name. Ask yourself where `suite` goes next: a file path, a command line, a log line.
- No upper bounds: `maxLength` on `suite`, `maxItems` on `browsers`. Without them the sender chooses how much you store and process. Note that `owner` has no length limit in this exercise. Say so in your gap list.
- Trusting the schema for truth. It cannot say the caller is allowed to run tests on `prod`. That needs code. Write down where that check would live.
- Returning or logging `message` without thought. A message can contain the rejected value. If a sender puts something private in a request, it goes where your messages go.
- The `true`-as-integer question from lab step 9. If your version accepts it, what does the receiving function do with `retries=True`?
- No secret belongs anywhere in this exercise. If your files contain a key, a password or a real name, remove it.
- (Added 2026-11, deepening) Part B: duplicate keys. If the checker and the code that uses the data could disagree on which value wins, validation proves nothing. Is the validated object the one that is used?
- (Added 2026-11, deepening) Part B: `NaN` and `Infinity` are accepted by `json.loads` by default. Say whether your checker should refuse them (`parse_constant`) and where.
- (Added 2026-11, deepening) Part B: acting on streamed input before the block is complete, or running a tool on `preview` output.
- (Added 2026-11, deepening) Part B: the `address` field has a minimum length only; `owner` and `address` have no maximum. Note it as a gap.
- (Added 2026-11, deepening) Part B: error `message` text can contain the rejected value and is returned to the sender and may be logged.
- (Added 2026-11, deepening) Part B: the production-owner rule only checks shape (a non-empty string), not that the person may run production tests. That is code.

### Performance

- A validator built inside `validate_request`, so it is rebuilt on every call.
- `check_schema` called on every request. It is a start-up check.
- `jsonschema.validate(instance, schema)` in the request path. It re-checks the schema on each call.
- `iter_errors` is lazy. If all you need is a yes or no, `is_valid` is enough. If you turn the errors into a list, you have paid for all of them: fine here, because the caller wants them all.
- Validating the same input twice, for example `is_valid` first and then `iter_errors`.
- No size limit on the text before `json.loads`. This is a gap to note, not something the lesson taught you to fix.
- (Added 2026-11, deepening) Part B: `run_batch` reads the whole file into memory (for example with `read()` or `readlines()`) instead of iterating line by line.
- (Added 2026-11, deepening) Part B: a recursive schema "can exponentially increase processing times" (combining page); `oneOf` must check every subschema, so `anyOf` is the cheaper choice. Is either in your schema without a reason?
- (Added 2026-11, deepening) Part B: the validator rebuilt per line, or `check_schema` run per line.
- (Added 2026-11, deepening) Part B: `from_json(..., allow_partial=True)` called on every tiny piece of a stream for display. Fine for a prototype; note what it would cost at volume (not measured here).
- (Added 2026-11, deepening) Part B: a provider-subset claim in `PROVIDER_NOTES.md` that was never tried against a tiny request. Say it is unconfirmed.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_request.py` and `pytest -q`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
