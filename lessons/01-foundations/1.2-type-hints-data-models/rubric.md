Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.2 Rubric — grade your own exercise

Use this on your `ticket_model.py` and `test_ticket_model.py` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_ticket.py` runs to the end and all 21 lines start with `PASS` | Run it |
| M2 | `Ticket` inherits from `BaseModel`, and all six fields are annotated attributes with the types in R2 | Read the class |
| M3 | Missing required fields, wrong types and out-of-range values are rejected | Checks 2a to 2e, 2g, 2h |
| M4 | `priority` accepts only the three listed values | Check 2i |
| M5 | An unknown key is an error, not silently dropped | Check 2j; a `model_config` line with `extra='forbid'` |
| M6 | `priority`, `assignee` and `tags` may be left out, and get the defaults in R2 | Check 1a |
| M7 | Two field validators exist, each raises `ValueError` with the required text, and each returns the value | Checks 2f, 2k, 4b; read both functions |
| M8 | The edge function uses the JSON door, catches `ValidationError`, and never raises for bad input | No line of the check output contains `CRASHED`; read the function |
| M9 | The error string contains Pydantic's full report, so several faults show at once | Check 3a |
| M10 | At least 8 tests of your own, all passing, at least 6 of them rejection tests | `python -m pytest` |
| M11 | Weakening one rule makes at least one of your tests fail | Do it, see the failure, restore the rule |
| M12 | No secret, no environment variable, no network call and no file write anywhere | Read your imports |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Right tool for each rule | Types, `Literal` and `Field` constraints carry every rule they can. Validators exist only for the two rules that need them |
| Q2 | `None` and default kept apart | `assignee` has both the `\| None` hint and the `= None` default, and you can say what each one does |
| Q3 | Validator form | `@field_validator` above `@classmethod`, `mode='after'`, no `assert`, and every path ends in `return value` or `raise` |
| Q4 | Narrow `except` | The edge catches `ValidationError` only. No bare `except`, no `except Exception` |
| Q5 | Report kept whole | The error string holds `str(e)` unchanged after the prefix. Nothing is cut out or reworded |
| Q6 | Rejection tests check the reason | Each rejection test looks for a `type=` or your own message, not just "some error" |
| Q7 | Acceptance tests check the defaults | A test reads `priority`, `assignee` and `tags` on a minimal ticket |
| Q8 | Type hints on your own functions | The edge function has hints on its parameter and return value, and they are true |
| Q9 | R6 note | Names lax mode and the conversion table, picks a field, and gives a reason tied to where the data comes from |
| Q10 | Readability | The model, the validators and the edge function each fit on one screen. Importing the file prints nothing |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is there exactly one place where outside data enters, or is `Ticket(...)` or `model_validate` called from several places, each with its own error handling?
- Does anything after the edge still work with the raw dict or the raw JSON text? After validation, only the model instance should be trusted.
- Is a rule stated twice, once in the model and once in the edge function (for example an `if 'id' not in ...` check)? The model should be the only statement of the rules.
- Is rule logic sitting in the edge function when it belongs in the model? Then any other caller of `Ticket` skips the rule.
- Can the caller tell success from failure without reading the wording? The `ok` key does that. A function that returns a ticket dict on success and a string on failure does not.
- Does a validator reach for another field? Validation runs in field-definition order, so a validator should not read a field that has not been validated yet. A rule about two fields belongs in a model validator.
- Is the model used for values your own code creates and passes between two of its own functions? The lesson's judgement is that plain type hints are often enough there.

### Code

- A plain class with hints where a `BaseModel` was needed. Hints alone check nothing at run time.
- `Optional[str]` or `str | None` with no default on `assignee`. Leaving it out is then a `missing` error.
- `priority: str` with a validator that compares against a list, where `Literal` would state the rule in the type.
- A validator path that ends without `return value`.
- `assert` inside a validator. It is skipped under `python -O`.
- `@classmethod` written above `@field_validator`. The docs' examples use the opposite order; follow theirs.
- `model_validate` called with the JSON string. It takes a dict or model instance, so expect it to fail.
- A bare `except:` or `except Exception:` in the edge function. It reports your own bugs as "ticket rejected".
- A hand-written error message that drops the location, type or rejected input that the report already had.
- For Part A, a `Field` constraint other than `gt` and `max_length` (the exercise restricts Part A to these). Check the Fields page before you rely on any other.
- A wrong default that nothing reads. Defaults are not validated unless you configure it, so `= 'meduim'` would pass. Does a test read each default?
- Tests that only prove good input passes. Those cannot find a missing rule.

### Security

- `extra` left at `'ignore'`. Unknown input vanishes, and a typo changes what the tool does without anyone being told.
- Lax mode accepted without a decision. `"12"` becomes 12. Did you decide that this is wanted for each field, or did it just happen?
- The error text contains the rejected input (`input_value=`). In this exercise the data is synthetic. Ask: if a caller put a password or a customer's personal data in the wrong field, where would your error string end up? A log, a reply to another system, a screen?
- Text fields with no upper bound. `title` is limited to 80 characters. `assignee`, each tag and the number of tags are not. A caller can send text of any size. Say so, even though the exercise did not ask you to fix it.
- Trusting the model for things it does not check. `Ticket` checks shape and value rules. It does not check that the caller is allowed to create a ticket, or that `assignee` is a real person. Do not read "validated" as "safe to act on".
- A validation rule built with `assert`. It can be switched off by how Python is started, which makes it no rule at all.

### Performance

- Validating the same data more than once: at the edge, and then again deeper in. Validate once at the door, then pass the instance.
- Dumping to a dict and validating back into a model inside your own code, where passing the instance would do.
- A validator that does slow work. Both validators here are a single pass over a short value. A validator that read a file or called a network service would run on every single input, including the ones that fail other rules.
- Reporting one fault at a time. One `ValidationError` lists every fault. Code that stops at the first and makes the sender retry costs one round trip per fault.
- The duplicate check written as a loop inside a loop. Comparing the length of the list with the length of a set of it is one pass. For five tags it makes no real difference. Know why the short form is also the cheaper one.
- Unbounded input is a cost as well as a security gap: a very long `tags` list is validated element by element.

---

## 3b. Part B rubric (added 2026-11, deepening)

Use this on `tool_calls.py` and `test_tool_calls.py` from Part B of `exercise.md`. Same rule as above: point at a line of code or output for each item.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_calls.py` runs to the end and all 23 lines start with `PASS` | Run it |
| M14 | `calls` is a discriminated union using `Field(discriminator='kind')`, with a `Literal` tag in each member | Read the model; check 2a gives `union_tag_invalid` |
| M15 | Every rule in B2 is a type or a `Field` constraint (`min_length`, `max_length`, `ge`, `le`, `gt`, `pattern`), not a validator | Read both call models |
| M16 | `extra='forbid'` is set on `SearchCall`, `RefundCall` and `Message` | Checks 2i and 2j |
| M17 | The token is a `SecretStr`, and the real value appears nowhere in a result | Check 1c; search your code for `get_secret_value` |
| M18 | A model validator with `mode='after'` rejects refunds over the limit with `PydanticCustomError` type `refund_total_too_high`, and returns `self` | Check 2k; read the function |
| M19 | Failure entries have exactly `path`, `type`, `msg`, built from `errors(...)`, and the input is not echoed | Checks 3a and 3b |
| M20 | `CALLS_ADAPTER` is built once at module level and `parse_calls` reuses it | Check 4c; read `parse_calls` |
| M21 | Every field has a `description`, `Message` has a docstring, and the alias works both ways | Checks 5a, 5b, 1b |
| M22 | At least 8 tests, all passing, at least 6 rejection tests, one for no echo; weakening a rule fails one | `python -m pytest test_tool_calls.py` |
| M23 | No `model_construct`, no `model_copy(update=...)`, no secret, no environment variable, no network | Read your file |

### Quality items

Score each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Path helper | Ints in brackets, strings after dots, empty `loc` gives `''`, and no `TypeError` |
| Q12 | Branch on `type` | No test and no code looks into message text. Your own error has a stable `type` |
| Q13 | Rejection tests name the reason | Each checks a `type` or a path, not only that `ok` is `False` |
| Q14 | B7 note | Says the tag selects one member and errors stay scoped, and names `smart` as something not to depend on |
| Q15 | Descriptions are useful | Each says what the value means and its limits, and a reader of only the schema could build a valid call |
| Q16 | Honest limits | You list at least three things the model does not check |

Reading your score: 10 to 12 with all must-haves is strong. 6 to 9: fix the zeros. Below 6: redo steps 14 to 18 of the lab.

### Gaps to look for in Part B

**Architecture**

- Is the discriminator on each list item (inside `Annotated`), or on a list it cannot apply to?
- Is the refund total rule written in the model, or copied into an edge function?
- Do both edge functions share one error-formatting helper, or do they format errors in two ways?
- Does anything after the edges still use the raw JSON or dicts? Only instances should be trusted.
- Would a plain stdlib dataclass or `TypedDict` have been wrong here? Be able to say why (no input validation at run time).

**Code**

- `extra='forbid'` only on `Message`. Nested models do not inherit it.
- A `Literal` tag with no discriminator, so a plain union is used and the errors multiply.
- `limit` written with `gt=0` where the requirement was an inclusive range.
- A validator that returns nothing, or an `assert`.
- `.join` over `loc` without `str(...)`.
- `TypeAdapter(...)` built inside `parse_calls`.
- Aliases set but `by_alias=True` missing, so `sessionId` never shows in the output.

**Security**

- Is the rejected input echoed anywhere (`input` key, `str(e)` in the result)? The report includes `input_value=` by default.
- Is the token printed in a message, an error, a test failure or a log line? `SecretStr` protects display only. It is not encryption.
- Unbounded input: `query` is capped, but `session_id`, `reason` and the number of calls are not. Did you at least say so?
- Treating a valid shape as permission. A well-formed refund is not an authorised refund.
- Using `model_construct` or `model_copy(update=...)` on parsed data anywhere. These skip validation.

**Performance**

- A new `TypeAdapter` per call.
- Validating the same message twice, for example once through `Message` and again through the adapter.
- A plain union where a discriminated union would validate one member only.
- Wrap validators where an `after` validator would do. Wrap validators are generally slower.
- Dumping to a dict and validating it back inside your own code.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_ticket.py` and `python -m pytest`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
