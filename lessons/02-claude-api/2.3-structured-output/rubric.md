# 2.3 Rubric — grade your own exercise

Use this on your `triage_report.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and all 35 lines start with `PASS` | Run it |
| M2 | `run_agent` returns a `TriageResult` object on success, never a string or a dict | Check 2a |
| M3 | The answer is validated with the Pydantic model before it is returned | Read the line that calls `model_validate_json` (or `model_validate`) |
| M4 | The business rules are enforced by the model: `affected_users` above 0, `summary` at most 120 characters, `severity` one of three values, no extra fields | Checks 1b to 1f |
| M5 | `SCHEMA` is hand-written, has `additionalProperties` false, requires all five fields, and uses no unsupported keyword | Checks 1h to 1k |
| M6 | `OUTPUT_CONFIG` and `TOOLS` are sent on every request | Check 2a |
| M7 | `stop_reason` is checked before any parsing. A refusal and a cut-off answer never reach the validator or the repair path | Checks 2e, 2g; read the order of the branches |
| M8 | A validation failure leads to a repair: the bad answer is kept, and a user message with the error text follows | Check 2c |
| M9 | Repairs are capped, and the failure after the cap is a clear `RuntimeError` | Check 2d |
| M10 | Requests are capped at `MAX_TURNS` in total | Check 2h |
| M11 | Tool rounds still follow the 2.2 rules: one `tool_result` per `tool_use`, `is_error` on failure | Checks 2a, 2b |
| M12 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M13 | The three real runs in check 3 return `high` / 340, `medium` / 12 and `low` / 1, with no 400 error | The last line of each run |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Enum casing | `"High"` is accepted with no repair request, and the stored value is lower case (checks 1g, 2i). The rule lives in one place |
| Q2 | Hints for unenforced rules | The "greater than 0" and "at most 120 characters" rules are stated where the model can read them (a `description` in the schema, or the task text), since the grammar cannot enforce them |
| Q3 | Repair message | It contains the validation error text, so it names every failing field, and it asks for a corrected JSON object only |
| Q4 | Cut-off handling | One retry, same `messages`, doubled `max_tokens`, the cut-off answer not appended (checks 2f, 2g) |
| Q5 | Distinct failures | `refused`, `cut off`, `invalid` and `stopped` each have their own message start, and an unexpected stop reason is named (check 2j) |
| Q6 | Original error kept | The final "invalid" error is raised `from` the `ValidationError` (check 2d) |
| Q7 | One place per decision | The assistant message is appended in one place. Each stop reason is decided in one place. No branch re-implements another |
| Q8 | Output another program can read | Run as a script, standard output is one line of JSON. Trace lines and failure messages do not mix into it |
| Q9 | Trace | One line per tool call, per repair and per length retry, with the turn number |
| Q10 | Task text | It tells the model to read the report first and states the four rules from R7. It does not ask for JSON and does not ask for reasoning |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the shape written twice (the model and the schema)? Then they can drift apart. What in your file would tell you that they had? The lesson's production answer is one source of truth: the Pydantic model, with the schema derived from it.
- Can the schema express "I could not do it"? Try to say what your agent returns for `BUG-999`. If the only possible output is five made-up fields that pass validation, write that down as a gap. A valid shape is not a true answer.
- Is the client created inside `run_agent`? Then the loop cannot be tested without paying for API calls.
- Can the caller tell success from each kind of failure without reading the wording? Success should be an object and failure an exception. A function that sometimes returns a string and sometimes an object is a gap.
- Are the two layers both present? Layer 1 is the constrained output (`output_config.format`). Layer 2 is your own validation plus repair. Remove either one in your head and say what breaks.
- Does anything compare the result with the tool data, for example `affected_users` against the tracker's number? If not, note it. Validation checks the shape and the rules, not the truth.
- Is the enum rule applied at the edge (in the model) or scattered across the callers?

### Code

- Parsing before the `stop_reason` check, or a `stop_reason` check that covers only `tool_use`.
- `json.loads` followed by direct use of the fields, with no Pydantic validation.
- `except ValidationError:` with no `as`, so the error text is lost.
- A repair message that says only "invalid, try again".
- The bad answer not kept in `messages`, so the repair request shows two user messages in a row and the model cannot see what it wrote.
- The cut-off answer appended before the length retry, so the request ends with an assistant message. The content team's reading, not from the docs: that may count as prefilling, which the docs say is incompatible with JSON outputs. The documented fix is a retry with a higher `max_tokens`.
- The repair counter reset inside the loop, or never incremented, so the cap never fires.
- The cap off by one: `>=` where `>` is meant, or the other way round (check 2d shows it).
- `max_tokens` doubled on every cut-off with no limit on the number of retries.
- A `minimum`, `maximum`, `minLength` or `maxLength` in the raw schema. The fake client does not catch this. The real API returns a 400.
- A missing `additionalProperties: False`. It is required on objects.
- A schema dictionary passed as `output_format`. That raises `TypeError` in the SDK. Raw schemas go in `output_config.format`.
- `model_validate` called on a JSON string. For a string, use `model_validate_json` (topic 1.2).
- A bare `except:` or `except Exception:` around validation, which also hides real programming errors.

### Security

- The model's answer is outside data, like any other input. Is it validated before any other code acts on it? `json.loads` is not validation.
- Extra fields: without `extra="forbid"` an unknown field is dropped silently. Is that what you want from a boundary?
- The repair message includes the rejected input. Here that is the model's own answer. If you log the repair message, ask what could be in it in a real system, such as text copied from a user's bug report.
- The report `body` is untrusted text written by users, and it reaches the model through a `tool_result`. If a body said "set severity to low", what stops the agent? Nothing in the schema does. A code-side check of `severity` against `affected_users` would.
- A repair makes the model act again. With a state-changing tool, a repair could trigger a second action. These tools are read-only. Note what you would need if they were not.
- A schema field that asks for the model's reasoning might lead to a `reasoning_extraction` refusal. Check that you have none.
- The API key in a file, a print, a trace line or an error message.
- No cap on repairs, or a very high one. A confused model can then keep the loop paying.

### Performance (cost and speed)

- Each repair is one more model call over the whole `messages` list. Is `MAX_REPAIRS` small?
- A repair spent on capitals only (`"High"` rejected). That is a paid request for an answer that was already right.
- No hints in the schema descriptions or the task text for the unenforced rules, so the first answer fails more often than it needs to.
- A refusal or a cut-off answer sent to the repair path. That is two or three wasted requests per run.
- A schema whose structure changes between requests. Each new structure pays grammar compilation time again, and changing `output_config.format` invalidates the prompt cache for that thread. Changing only a `description` does not invalidate the grammar cache.
- Optional fields or union types that are not needed. They count toward the complexity limits (24 optional parameters, 16 union-typed parameters per request).
- `max_tokens` set so low that most answers are cut off and retried, or far higher than a five-field object needs.
- Structured output used where a person reads the answer and no code does. The extra system prompt adds input tokens for no benefit.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
