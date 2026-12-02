Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.2 Interview questions — type hints and data models

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R1 (design and develop agents: typed models state what the data passed between a model, your code and other systems must look like) and R2 (build custom tools: a data model checks tool input before your code acts on it).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my ticket model I ..." is stronger than a general statement.

---

## Question 1 — Python has type hints. Why would you add a library like Pydantic on top?

**A strong answer contains**

- Python does not enforce type hints when the program runs. They are read by other tools: type checkers, IDEs and linters.
- A concrete example: a plain class with `quantity: int = "hello"` runs with no error.
- A Pydantic model reads the same hints and enforces them when an instance is created. Creating the instance performs parsing and validation.
- The dividing line: hints help with code you wrote. A model is for data that arrives from outside, such as a JSON reply, a file or a tool call.
- The two are not rivals. You still put hints on your own functions, and for values passed between two of your own functions, hints alone are often enough.

**A common weak answer**

"Type hints make Python statically typed, and Pydantic is just nicer syntax for it." The first half is false, and the answer never mentions run time or data from outside. An interviewer hears someone who has not seen a wrongly typed value pass straight through a hinted function.

---

## Question 2 — Walk me through what happens when a JSON string is validated against a model

*The interviewer may ask you to draw it.*

**A strong answer contains**

- The door: `model_validate_json` for a JSON string or bytes. `model_validate` is for a dict. Calling the class takes keyword arguments.
- The order: `before` validators (raw input), then Pydantic's own validation of each field (type, coercion, constraints) in the order the fields are defined, then `after` field validators, then an `after` model validator on the whole instance.
- The two outcomes: a valid instance, or one `ValidationError` that lists every fault.
- What each fault reports: location, message, error type and the rejected input.
- The way back out: `model_dump()` for a dict, `model_dump_json()` for a JSON string.
- A consequence of the order: validation runs in field-definition order, so a validator should not read a field that has not been validated yet.

**A common weak answer**

"It checks the types and throws an error if they're wrong." This is true and too thin. It has no order of steps, no mention that one error carries all faults, and nothing about coercion. It cannot explain why an `after` validator may safely call a string method.

---

## Question 3 — Your tool's input model accepted `"quantity": "5"`. Is that a bug?

**A strong answer contains**

- It is the default behaviour, called lax mode. Pydantic converts input when its conversion table allows it. For an `int` field, `'123'` and `3.0` are accepted and `3.5` is rejected.
- Whether it is a bug depends on the boundary. Where numbers arrive as text, such as a form, the conversion is wanted. Where another program sends the data, a string in a number field may mean the sender is faulty, and silent repair hides that.
- Strict mode is the alternative: only input that matches the field type exactly, plus the few conversions the table marks as strict.
- How to switch it on: per call (`Model.model_validate(data, strict=True)`), per field (`Field(strict=True)`), per model (`ConfigDict(strict=True)`), or with types such as `StrictInt`. Then `'123'` for an `int` is rejected with `type=int_type`.
- The trade-off stated both ways: lax can hide bad data; strict rejects input that is correct but arrives as text.
- The point that it should be a decision per boundary, made on purpose, not an accident of the default.

**A common weak answer**

"Yes, Pydantic should have rejected it, so I'd add a validator that checks `isinstance`." This treats a documented default as a defect, and reaches for hand-written code when a mode exists for exactly this. It also shows the candidate has not thought about where the data comes from.

---

## Question 4 — How do you design the input model for a tool that an agent will call?

**A strong answer contains**

- Start from the fact that the input was written by something else. Check it at the door, before the code acts.
- Forbid extra fields (`extra='forbid'`). The default silently drops unknown input, so a typo in a field name would change what the tool does with no error.
- Put each rule in the cheapest place that can hold it: the type first, then `Literal` for a fixed set of values, then a `Field` constraint such as `gt=0` or `max_length`, and a validator only when none of those fit.
- Keep "may be `None`" and "may be left out" apart. The first is the hint `X | None`. The second is a default.
- Catch `ValidationError` at the edge and return its report, because it names every fault at once and tells the caller what to fix.
- Prove each rule with a rejection test that checks the reason, not just that something failed.
- One honest limit: a valid shape is not permission. The model does not decide whether the action is allowed.

**A common weak answer**

"I'd make a class with the fields and their types." It names no rule beyond types, says nothing about unknown fields, defaults or error reporting, and has no tests. The interviewer cannot tell it apart from a plain class that checks nothing.

---

## Question 5 — Tell me about a validation bug that produced no error. How would you catch it?

*Use the debug task or your own lab breaks if you have no work example.*

**A strong answer contains**

- A specific silent failure, with its mechanism. Any of these:
  - A misspelt key dropped because `extra` was `'ignore'`, so the default was used.
  - An `after` validator with a path that does not return the value.
  - A rule written with `assert`, which stops rejecting under `python -O`.
  - A wrong default, which is not validated unless configured.
  - A frozen model whose dict field was changed anyway, because `frozen` is shallow.
- Why silent is worse than a crash: the fault shows up later and far from its cause.
- How to catch it: tests that send bad input and expect a named error type, a test with the smallest valid input that reads the defaults, and a check that weakening a rule makes a test fail.
- The fix made in the model, so that the rule is stated in one place.

**A common weak answer**

"Pydantic raises an error whenever the data is wrong, so validation bugs always show up." This is the belief that causes the bug. A strong candidate knows which settings and habits let wrong data through with no error, and can name at least one from experience.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are harder. They expect trade-offs, named failure modes and an honest line between what is documented and what is your judgement. Same method: answer aloud first, then compare.

---

## Question 6 — An agent can call ten different tools. How do you model and validate the incoming tool calls?

**A strong answer contains**

- One model per tool, each with a `Literal` tag field, joined as a discriminated union with `Field(discriminator='kind')`. Name the alternative (a plain union) and why it is worse here: every member is tried and reports its own faults, so one bad call gives many errors.
- What the discriminator buys: Pydantic reads the tag and validates only that member. An unknown tool gives `union_tag_invalid`. A bad field gives an error scoped to that member, such as a location like `pet.dog.barks` in the docs. The docs call it "more performant and predictable".
- Why a plain union is a trap: `smart` is the default, and the docs say its algorithm may change between minor releases. `left_to_right` accepts the first success and can change data (`'456'` becomes `456` for `int | str`). So do not depend on which member a plain union picks.
- The variants: a callable `Discriminator` with `Tag` when there is no single shared field, which must handle both dict and model-instance input; nested discriminated unions via nested `Annotated`; a custom error through `custom_error_type` and its relatives.
- `extra='forbid'` on every member, because nested models do not inherit the setting from the outer model.
- Honesty about limits: that tool calls suit tagged unions is judgement, since the docs only say they are more performant and predictable. The JSON Schema shape for such a union was not verified, so check it against the provider's rules before sending it.

**A common weak answer**

"I'd use `Union[ToolA, ToolB, ...]` and let Pydantic figure out which one." It does not know the default mode may change, cannot explain why the error output is long, and has no answer for an unknown tool name. It treats union resolution as magic.

---

## Question 7 — When would you choose a Pydantic model over a dataclass, a `TypedDict`, a `NamedTuple`, attrs or msgspec?

**A strong answer contains**

- The deciding question: does this data cross a boundary from something you do not control? If yes, validate it with `BaseModel`. If your own code builds it, a stdlib `dataclass` or `NamedTuple` is often enough. That rule is judgement, built from the facts below.
- The facts: stdlib `@dataclass` examines nothing in the annotations (except `ClassVar` and `InitVar`). A `TypedDict` is "simply" a dict at run time and is checked only by type checkers. A `NamedTuple` is a typed `collections.namedtuple`. attrs says it "emphatically does not try to be a validation library". So none of these validates by default.
- The bridges: a stdlib dataclass used as a field type inside a `BaseModel` does get validated; Pydantic dataclasses add validation but are "not a replacement for Pydantic models" (no `model_validate` or `model_config`, wrap in `TypeAdapter`); `TypeAdapter` validates a `TypedDict` or `list[User]` with no model.
- msgspec as a validating library with a `Struct` type. The speed numbers on its README are the project's own claims with no stated baseline, so a strong candidate says "measure on my data" and does not quote them.
- A small trade-off point: `x: list = []` raises `ValueError` in a dataclass, while Pydantic deep-copies it per instance.
- The cost of choosing wrong: a model on internal data adds work for no benefit; a dataclass on outside data accepts `x='a'` silently.

**A common weak answer**

"Pydantic is the fastest and does everything, so use it everywhere" or "msgspec is 80 times faster, so use that". The first ignores that internal data needs no validation; the second repeats an unverified vendor number as fact.

---

## Question 8 — Validation failed on an LLM's output. Design what happens next, and tell me what you must not leak.

**A strong answer contains**

- Catch `ValidationError` at one edge. Turn it into data with `e.errors()`: `type`, `loc`, `msg`, and optionally `input`, `ctx`, `url`. Use `error_count()` and `json()` where they fit.
- Branch on `type`, not on `msg`. Use `PydanticCustomError` to give your own rule a stable `type`. Show the errors page idea of a map from `type` to a custom message.
- Make `loc` readable with a helper that converts ints, such as `calls[1].order_id`, because `loc` holds list indexes.
- Send back only what helps the caller fix the input, so the LLM or sender can correct all faults in one round (one `ValidationError` lists every fault).
- Security: the default report includes the rejected input, so use `include_input=False` where the input may hold secrets or personal data (judgement). Use `SecretStr` for secret fields, which hides the value in `repr`, `str` and JSON output. Be clear that this is display protection, not encryption.
- Do not raise `ValidationError` yourself inside a validator: raise `ValueError` or `AssertionError`, or `PydanticCustomError`.
- Bypasses: `model_construct` and `model_copy(update=...)` skip validation, so they must never touch outside data. A safe amend merges into a dict and validates again.
- Honest limit: a valid shape is not permission to act. The model does not decide whether the action is allowed.
- A retry loop needs a cap. That advice is mine and is not in the lesson's sources.

**A common weak answer**

"I'd print the exception and retry." It returns raw text, may echo secrets, has no stable error identifiers, and cannot say how the loop ends. A weaker version catches `Exception` and hides real bugs.

---

## Question 9 — Runtime validation, static type checking and speed: how do they fit together?

**A strong answer contains**

- Two different tools. A static checker (mypy, pyright) reads hints before the program runs and sees only your own code. Pydantic checks real data while the program runs. You can use both, and neither replaces the other. "mypy passes" says nothing about a JSON reply.
- mypy with the Pydantic plugin: `plugins = ['pydantic.mypy']`. It generates the `__init__` signature, types `model_construct`, reports assignment to frozen fields, and checks default types. `init_typed` defaults to `False`, so `__init__` parameters are `Any` because Pydantic coerces. Turning it on catches `PM(x='a')` but also flags code that relies on coercion. pyright has no plug-in mechanism according to its docs, and how it handles Pydantic was not covered, so a strong candidate says what they would check.
- Typing tools: `Protocol` is structural, and `@runtime_checkable` checks only attribute presence; `Callable` cannot express keyword-only or variadic signatures; `object` is the typesafe "anything" and `Any` turns checking off; `typing.cast` checks nothing at run time.
- Speed, from the performance page: build a `TypeAdapter` once; `model_validate_json` over `model_validate(json.loads(...))`; tagged unions; `list` and `dict` over `Sequence` and `Mapping`; `FailFast()`; wrap validators are slower. The `TypedDict` "about ~2.5x faster" result is one simple test, a direction and not a promise.
- Measure before optimising, and name where the time goes (the validation of untrusted input at the edge, once).

**A common weak answer**

"We have mypy, so we don't need runtime validation", or "Pydantic is slow, so we turn validation off". The first confuses two kinds of checking. The second drops the only thing that looks at real data, and offers no measurement.
