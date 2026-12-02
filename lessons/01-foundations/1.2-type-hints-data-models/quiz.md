Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.2 Quiz — type hints and data models

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run. Questions 11 to 17 were added in 2026-11 for the deeper material and sit after question 10.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What does this script print, and why is there no error?

```python
class PlainOrder:
    quantity: int = "hello"

print(PlainOrder.quantity)
```

**2. (easy)** Say in words what each of these hints means.

- a) `list[int]`
- b) `str | None`
- c) `Literal['new', 'paid']`
- d) `int | str`

**3. (easy)** Name the three ways data can enter a Pydantic model, and say what kind of input each one takes.

**4. (easy)** A `ValidationError` report lists four things for each fault. Name them. Then say how many `ValidationError` exceptions are raised when one input breaks three rules.

**5. (medium)** A model has the field `quantity: int`, in the default mode. For each input, say whether it is accepted, and what `quantity` holds if it is.

- a) `'123'`
- b) `3.0`
- c) `3.5`
- d) `'test'`

Then say what changes for input a) in strict mode.

**6. (medium)** A model has `nickname: str | None`. A caller sends input with no `nickname` key and gets an error. Which error type is it, why does it happen, and what is the one-line fix?

**7. (medium)** A model is defined like this, with no `model_config` line:

```python
class Order(BaseModel):
    id: int
    item: str
    quantity: int = 1
```

It receives `{'id': 7, 'item': 'pen', 'qty': 5}`. What does the resulting instance hold, is any error raised, and what one line changes the outcome? Name the error type you then get.

**8. (medium)** Find the two faults in this validator. For each, say what goes wrong.

```python
    @field_validator('item', mode='after')
    @classmethod
    def item_not_blank(cls, value):
        assert value.strip() != '', 'item must not be blank'
```

**9. (hard)** In an `after` field validator on `item`, the first line is `value.strip()`. A caller sends `'item': 123`. Does `.strip()` crash on a number? Explain using the order in which validation runs. Then say what would be different if the validator's mode were `before`.

**10. (hard)** A colleague says: "Our model has `ConfigDict(frozen=True)` and type hints on every field, including defaults, so the data in it is guaranteed correct and can never change." Name two ways this claim is wrong, using limits stated in the lesson.

---

### Questions 11 to 17 (added 2026-11, deepening)

Same rules: write your answers down first. The pass mark for the full set of 17 is 14, with the hard questions (14 to 17) in full sentences.

**11. (medium)** A tool-call model has `call: SearchCall | CalcCall`, and each member has a `kind` field of `Literal` type. A caller sends `{'call': {'kind': 'email'}}`. Describe the faults you get with a plain union, and then with `Field(discriminator='kind')`. Give the error type for the second.

**12. (medium)** A field is `v: int | str`. The input is `'456'`. Say what you get in `smart` mode (the default) and in `left_to_right` mode, how you set the second, and why a discriminator is the better fix when the members are models.

**13. (medium)** A validation fault has `loc` equal to `('items', 1, 'count')`. Say where the fault is. Which method gives you the faults as data? Name three keys of each fault. Why does `'.'.join(loc)` crash, and why should a program branch on `type` and not on `msg`?

**14. (hard)** `Rectangle.model_construct(width='a', length='b')` and `r.model_copy(update={'width': 'ten'})` both run with no error. Explain why, say when each is safe, and say what to use instead for data from outside.

**15. (hard)** A field has `validation_alias=AliasChoices('user_id', 'uid')` and `serialization_alias='userId'`. The input uses the key `uid`. Which dump call gives the key `userId` and which gives `user_id`? Which default makes that so? Then name the three `Field` parameters that feed a field's meaning into the generated JSON Schema, and one thing about the schema of a discriminated union that the lesson could not verify.

**16. (hard)** Two teammates argue. One says "we use a stdlib dataclass, so the input is validated". The other says "mypy passes, so no bad data can reach the tool". Answer both. Then say what `typing.cast` does at run time, and what `@runtime_checkable` on a `Protocol` checks.

**17. (hard)** Give three things from the lesson that make Pydantic validation faster or cheaper, and one setting that makes mypy catch `PM(x='a')` for a Pydantic model, with its default and the reason for that default. Also say why `SecretStr` is not encryption.

---

## Answers

**1.** It prints `hello`. Python does not enforce type hints when the program runs. The hint `int` is information for other tools, such as type checkers, IDEs and linters. A plain class does nothing with it. (Lesson 3.1)

**2.**

- a) A list whose elements are all `int`. It is a generic container: a container type that takes an element type.
- b) A `str` or `None`. The same as `Optional[str]`. It says `None` is an allowed value. It does not say the field may be left out.
- c) The value must equal one of the listed values, `'new'` or `'paid'`.
- d) Either an `int` or a `str`. The same as `Union[int, str]`. The `|` form is the one the docs recommend.

(Lesson 3.2)

**3.**

- Calling the class, `Model(...)`: keyword arguments.
- `Model.model_validate(data)`: a dict, or a model instance.
- `Model.model_validate_json(text)`: a JSON string or bytes.

(Lesson section 4, step 1)

**4.** The location (where the fault is), a message, an error type, and the input that was rejected. One `ValidationError` is raised, however many faults there are. Its report lists all three. (Lesson 3.4)

**5.**

- a) Accepted. `quantity` is the `int` 123. This is coercion in lax mode.
- b) Accepted. `quantity` is the `int` 3.
- c) Rejected.
- d) Rejected, with error type `int_parsing`.

In strict mode `'123'` is rejected, because strict mode accepts only input that matches the field type exactly, plus the conversions marked in the Strict column of the conversion table. (Lesson 3.5 and the error-type table in section 4)

**6.** The type is `missing`. `str | None` means the value may be `None`. It does not give the field a default, so the field is still required. The fix is to add a default: `nickname: str | None = None`. Allowing `None` and allowing the field to be left out are two separate ideas. (Lesson 3.2 and common mistake 2)

**7.** The instance holds `id` 7, `item` `'pen'` and `quantity` 1. No error is raised. The `extra` setting is at its default, `'ignore'`, so the unknown key `qty` is silently dropped and the default for `quantity` is used. Adding `model_config = ConfigDict(extra='forbid')` inside the class makes the same input fail with an `extra_forbidden` error. (Lesson 3.6 and common mistake 4)

**8.**

- It uses `assert`. That works in a normal run, but `assert` is skipped under `python -O`, so the rule stops rejecting. Raise `ValueError` instead.
- It never returns the value. An `after` validator must return the value. Every path must end in `return value` or a `raise`.

The decorator order is correct: `@field_validator` on top, `@classmethod` directly below. (Common mistakes 5, 6 and 7)

**9.** No. An `after` validator runs after Pydantic's own validation of the field. For `item: str`, the number 123 is not valid input for a `str`, so Pydantic records a `string_type` fault at that stage. By the time an `after` validator runs, the value has already passed the type check, so `value` is a `str` and `.strip()` is safe. A `before` validator runs before Pydantic's parsing and receives the raw input, which can be of any type. There, `value` could be the `int` 123, and the validator would have to deal with that itself. (Lesson section 4, steps 2 to 4, and the modes table)

**10.** Any two of these:

- `frozen=True` is shallow. It blocks assigning to an attribute. A mutable value inside the model, such as a dict or list field, can still be changed.
- Defaults are not validated unless you configure that. A wrong default passes unnoticed, whatever its hint says.
- "Correct" is only as strong as the rules. In lax mode `'123'` is accepted for an `int` field, and with `extra` at its default, unknown input is silently dropped. The model can be valid and still not hold what the sender meant.

(Lesson section 7, limits, and common mistake 10)

### Answers to questions 11 to 17 (added 2026-11, deepening)

**11.** A plain union tries every member, so it reports faults for every member: the wrong tag fails the `Literal` in both, and each member's own required field is missing as well. Several faults come back for one bad call. With `Field(discriminator='kind')`, Pydantic reads the tag, finds that it matches no member, and reports one fault, with type `union_tag_invalid`. (Lesson 3.10, mistakes 12 and 13)

**12.** In `smart` mode, `'456'` most likely stays a `str`. That is our reading of the exactness tiebreak, and the docs warn that the algorithm may change between minor releases. In `left_to_right` mode the first member that succeeds wins, so `'456'` becomes the int `456`. You set it with `Field(union_mode='left_to_right')`. For models a discriminator is better: the tag chooses the member, so the result does not depend on an algorithm that may change, and errors stay scoped to one member. (Lesson 3.10)

**13.** In the field `items`, at list index 1, in the field `count`. `e.errors()` gives the faults as data. Keys: `type`, `loc`, `msg`, `input`, `ctx`, `url` (any three). `loc` holds ints, such as list indexes, and `str.join` accepts only strings, so convert each part with `str(...)` or use a helper. Message text can change in wording, while `type` is the machine-readable identifier, and `PydanticCustomError` lets you set your own stable one. (Lesson 3.9, 3.12, mistakes 15 and 17)

**14.** `model_construct` "does not do any validation, meaning it can create models which are invalid", and `model_copy(update=...)` does not validate the `update` values. Both are bypasses by design. They are safe for data your own code has already validated or computed. For outside data use `model_validate` or `model_validate_json`. One way to amend a model safely is to merge the changes into a dict and validate the merged dict. (Lesson 3.15, mistake 18)

**15.** `model_dump(by_alias=True)` gives `userId`. A plain `model_dump()` gives `user_id`, because `by_alias` defaults to `False` on dump. (The alias settings for validation default the other way: `by_alias` is `True` on `model_validate*`.) The three parameters are `title`, `description` and `examples` (`json_schema_extra` and `field_title_generator` also count). The lesson could not verify the exact JSON Schema layout for a discriminated union (`oneOf` with a `discriminator` mapping), because the JSON Schema page does not cover it. Print it and read it. (Lesson 3.13, section 3.14)

**16.** A stdlib dataclass does not check types: "nothing in `@dataclass` examines the type specified in the variable annotation" (apart from `ClassVar` and `InitVar`), so `DC(x='a')` runs. A static checker reads hints before the program runs, and only for code it can see. Data that arrives at run time, such as a JSON reply, is never seen by mypy, so mypy passing says nothing about outside input. `typing.cast` returns the value unchanged and checks nothing at run time. `@runtime_checkable` makes `isinstance` work on a `Protocol`, but it checks only that the attributes are present and ignores their types. (Lesson 3.17, section 7, mistakes 19 and 22)

**17.** Any three of: build a `TypeAdapter` once and reuse it; use `model_validate_json` and not `model_validate(json.loads(...))`; use tagged unions; use `list` and `dict` and not `Sequence` and `Mapping` when you know the type; use `FailFast()` to stop at the first invalid list item; avoid wrap validators, which are generally slower. The mypy setting is `init_typed` in `[tool.pydantic-mypy]`. It defaults to `False`, so `__init__` parameters are typed `Any`, because Pydantic coerces input and `'5'` for an `int` is legal at run time. `SecretStr` hides the value in `repr`, `str` and JSON output, but the plain value is still held in memory and returned by `get_secret_value()`. It stops accidental printing, nothing more. (Lesson 3.15, 3.17, section 4)
