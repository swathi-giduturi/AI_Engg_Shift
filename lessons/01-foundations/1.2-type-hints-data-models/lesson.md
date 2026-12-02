# 1.2 Type hints and data models

**Outcome:** you can write a typed data model that rejects bad input with a clear error.

**Maturity:** **Established**. Type hints are standard Python. Pydantic v2 is a stable, versioned library (2.14.x). This label is a judgement based on the version listing; the docs do not use the word. ([PyPI](https://pypi.org/project/pydantic/))

**Cost note:** no API key, no account and no cost. No Pydantic page asks for one.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Agents pass data between a model, your code and other systems. Typed models are how you state what that data must look like.
- **R2** — "Build custom tools ... that connect agents to internal systems, APIs, and data sources." A tool receives input that something else wrote. A data model checks that input before your code acts on it.

This topic supports those two lines. It does not cover them alone.

**In real systems**

Data arrives from outside your program: a JSON reply, a file, a tool call. It can be the wrong type, miss a field or carry a typo. If nothing checks it at the door, the fault shows up much later and far from its cause.

A data model checks the data once, at the point it enters. After that, the rest of your code can trust it.

Later topics reuse this directly: 1.3 (JSON schemas), 2.3 (structured output that must pass validation against a data model), 5.3 (input validation in an MCP server) and the module 1 lab, which loads a reply into a typed data model.

---

## 2. Prerequisites

You need one earlier topic.

- **1.1 Python working environment.** You must be able to create a virtual environment, install a dependency with `pip`, run a script, and write and run one test with `pytest`.

Beyond that, only basic Python is assumed: variables, functions, classes, loops and imports.

**Setup for this topic.** Inside your 1.1 virtual environment, run `pip install pydantic`. Pydantic needs Python 3.10 or later. The version at the time of writing is 2.14.4. ([PyPI](https://pypi.org/project/pydantic/))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Type hints

A **type hint** (also called a **type annotation**) is a label on a variable or a function parameter that says what type of value you expect. You write it after a colon: `quantity: int`.

The key fact: **Python does not enforce type hints when the program runs.** They exist for other tools to read, such as type checkers, IDEs (code editors) and linters (tools that scan code for likely faults). ([typing](https://docs.python.org/3/library/typing.html))

So this runs with no error, even though the hint says `int` and the value is a string:

```python
class PlainOrder:
    quantity: int = "hello"   # the hint says int, the value is a str

print(PlainOrder.quantity)    # no error is raised
```

Label: learning prototype. Built from the fact above; not a docs snippet.

Not run by the content team — you will run and verify it in the lab.

Hints describe. They do not check. Keep that sentence in mind for the whole lesson.

### 3.2 The hint vocabulary you need

| You write | It means | Source |
|---|---|---|
| `int`, `str` | One plain type. | [typing](https://docs.python.org/3/library/typing.html) |
| `list[int]` | A list whose elements are all `int`. This is a **generic container**: a container type that takes an element type. | [typing](https://docs.python.org/3/library/typing.html) |
| `X \| Y` | Either `X` or `Y`. Same as `Union[X, Y]`. The docs recommend the `\|` form. | [typing](https://docs.python.org/3/library/typing.html) |
| `X \| None` | `X` or `None`. Same as `Optional[X]`. | [typing](https://docs.python.org/3/library/typing.html) |
| `Literal['new', 'paid']` | The value must equal one of the listed values. | [typing](https://docs.python.org/3/library/typing.html) |
| `Annotated[T, x]` | Type `T`, plus extra information `x` attached to it. A tool that does not understand `x` treats it as plain `T`. | [typing](https://docs.python.org/3/library/typing.html) |

One trap in the name `Optional`. `Optional[X]` means "the value may be `None`". It does not mean "you may leave this out". Something you may leave out is something that has a **default**, which is a value used when none is given. These are two separate ideas. ([typing](https://docs.python.org/3/library/typing.html))

### 3.3 A data model

A **data model** is a class whose only job is to describe the shape of one piece of data: its field names and the type of each field.

We use the **Pydantic** library to build one. A **Pydantic model** is a class that inherits from `BaseModel`, with each field written as an annotated attribute. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

The difference from section 3.1: Pydantic reads your type hints and **enforces** them when the program runs.

### 3.4 Validation and `ValidationError`

**Validation** means checking data against the rules of the model.

Creating a model instance performs parsing and validation. If no `ValidationError` is raised, the instance is valid. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

When the input cannot be validated, Pydantic raises **one** `ValidationError`, however many faults there are. For each fault it reports four things: where it is (the location), a message, an error type, and the input that was rejected. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

That report is the "clear error" in this topic's outcome.

### 3.5 Coercion: lax mode and strict mode

**Coercion** means converting input to the field's type when that is possible. Pydantic does this by default. `User(id='123')` gives `user.id == 123`, an `int`. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

There are two modes.

- **Lax mode** is the default. Input is converted when Pydantic's conversion table allows it. For an `int` field: `'123'` is accepted, `3.0` is accepted, `3.5` is rejected. ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/))
- **Strict mode** accepts only input that matches the field type exactly, plus the conversions marked in the table's Strict column. `'123'` is rejected for an `int` field. ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/), [models](https://pydantic.dev/docs/validation/latest/concepts/models/))

Advice, not from the docs: lax coercion can hide bad data, because `"123"` silently becomes `123`. Use strict mode at boundaries where silent conversion is unwanted.

**How to switch strict mode on.** The strict mode page shows these switches (grouped as four here; the grouping is ours: the page counts three top-level approaches, and the `Strict` / `StrictInt` aliases are a second syntax at field level). ([strict mode](https://pydantic.dev/docs/validation/latest/concepts/strict_mode/))

1. Per call: `MyModel.model_validate({'x': '123'}, strict=True)`.
2. Per field: `age: int = Field(strict=True)`, or `Annotated[int, Field(strict=True)]`.
3. Per model: `model_config = ConfigDict(strict=True)`. A field can override it with `Field(strict=False)`.
4. By type: `age: StrictInt` is the same as `Annotated[int, Strict()]`. Aliases also exist for `StrictBool`, `StrictFloat`, `StrictStr` and `StrictBytes`.

The page shows this error when `'42'` is given to a strict `int` field:

```text
Input should be a valid integer [type=int_type, input_value='42', input_type=str]
```

Source: [strict mode](https://pydantic.dev/docs/validation/latest/concepts/strict_mode/)

A small script that uses way 1 (learning prototype):

```python
from pydantic import BaseModel, ValidationError

class Item(BaseModel):
    x: int

print(Item.model_validate({'x': '123'}))             # lax: converts
try:
    Item.model_validate({'x': '123'}, strict=True)   # strict: rejects
except ValidationError as e:
    print(e)
```

Not run by the content team — you will run and verify it in the lab.

Built from the page's `strict=True` snippet. Expect the first line to show `x=123` and the second call to be rejected with an error in the same format as above, with `input_value='123'`. Run it and record the real text.

### 3.6 Constraints, defaults and extra fields

A **constraint** is a rule about the value, beyond its type. You write it with `Field(...)`. Examples the docs show: `Field(gt=0)` (greater than 0), `Field(max_length=3)`, and `Field(max_digits=5, decimal_places=2)`. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))

A **default** can be written three ways: `name: str = 'John Doe'`, `age: int = Field(default=20)`, or `id: str = Field(default_factory=lambda: uuid4().hex)`. A **default factory** is a function that is called to produce the default. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))

An **extra field** is a key in the input that the model does not define. The `extra` setting decides what happens to it. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

| `extra` value | Effect |
|---|---|
| `'ignore'` | The extra input is silently dropped. This is the default. |
| `'forbid'` | The extra input is an error. |
| `'allow'` | The extra input is stored in `__pydantic_extra__`. |

You set it with `model_config = ConfigDict(extra='forbid')` inside the class. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

### 3.7 Validators

Sometimes a type and a constraint are not enough. A **validator** is a function you write that Pydantic runs as part of validation.

Two Python terms first. A **decorator** is a line that starts with `@` and sits above a function. It wraps that function and changes how it behaves. `@classmethod` is a decorator that makes the function's first parameter the class itself, named `cls` by habit, and not an instance. For validators you can copy the pattern shown below; you do not need to know more yet.

- A **field validator** checks one field. You write `@field_validator('field_name', mode=...)` above `@classmethod`; this is the order the docs' examples use. Using `'*'` as the name applies it to all fields. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- A **model validator** checks the whole model, for example that two password fields match. You write `@model_validator(mode=...)`. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

To reject a value inside a validator, raise `ValueError`. Pydantic turns it into a validation error. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

### 3.8 More constraints and field options (added 2026-11, deepening)

Section 3.6 showed `gt`, `max_length`, `max_digits` and `decimal_places`. The `Field()` signature on the API page also lists these parameters: `ge`, `le`, `min_length` and `pattern` (a `str` or a compiled `re.Pattern`). ([fields API](https://pydantic.dev/docs/validation/latest/api/pydantic/fields/)) By their names, `ge` is "greater than or equal" and `le` is "less than or equal". The Fields concept page does not show these four in use, and no error `type=` names for them were read. Run them in the lab and record the real error text. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))

Other `Field()` options the Fields page documents:

- **Constraints on list items.** Put the constraint inside the list type: `int_list: list[Annotated[int, Field(gt=0)]]`. The page treats `[1, 3]` as valid and `[-1, 2]` as invalid. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))
- `Field(deprecated=True)` marks a field as deprecated.
- `Field(frozen=True)` gives frozen-dataclass behaviour to one field only.
- `Field(repr=False)` hides a field from the model's `repr`. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))

### 3.9 Nested models and lists of models (added 2026-11, deepening)

A model can use another model as a field type. This is called **nesting**.

- A nested dict in the input is coerced into the declared model type.
- `model_dump()` converts nested models back into dicts, recursively.
- All faults, including faults deep inside, are collected into one `ValidationError`. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

Each fault has a **location** (`loc`): a list. The first item is the field name. Later items give the path inside. The errors page shows `('recursive_model', 'lng')` for a field in a nested model and `('list_of_ints', 2)` for the third item of a list. ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/)) The models page prints the same idea as `list_of_ints.2`: field `list_of_ints`, index 2. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/)) Our own worked example, built from that pattern: `items.1.count` would mean field `items`, list index 1, field `count`. No page shows that exact path; you confirm it by running Sample I in the lab.

The same rule holds for a bare list. `TypeAdapter(list[User])` reports `0.id` (list index first) under the title `1 validation error for list[User]`. ([type adapter](https://pydantic.dev/docs/validation/latest/concepts/type_adapter/)) `TypeAdapter` is covered in section 3.16.

### 3.10 Unions and discriminated unions (added 2026-11, deepening)

A **union** is a type that allows more than one type: `int | str`. When input arrives, Pydantic must decide which member to use. That decision is the **union mode**. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))

- **`smart`** is the default. Pydantic picks the best match. For models, dataclasses and TypedDicts it first compares how many valid fields were set (introduced in v2.8.0). Then it uses exactness as a tiebreaker: exact type, then strict match, then lax match. The docs say this algorithm may change between minor releases. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))
- **`left_to_right`** tries members in order and accepts the first that succeeds. You set it with `Field(union_mode='left_to_right')`. With `int | str`, the input `'456'` becomes the integer `456`. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/), [fields API](https://pydantic.dev/docs/validation/latest/api/pydantic/fields/))

A **discriminated union** (also called a **tagged union**) is a union where every member has a `Literal` field that says which member it is. That field is the **tag**. You name it with `Field(discriminator='pet_type')`. The docs' example is `pet: Cat | Dog | Lizard = Field(discriminator='pet_type')`. The Unions page says discriminated unions are "both more performant and more predictable than untagged unions". ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/), [performance](https://pydantic.dev/docs/validation/latest/concepts/performance/))

Variants the docs describe ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/), [fields API](https://pydantic.dev/docs/validation/latest/api/pydantic/fields/)):

- **Callable discriminator.** When there is no single shared field, use `Discriminator(func)` with `Tag` labels. The function must handle both `dict` and model-instance inputs.
- **Nested discriminated unions** are built by nesting `Annotated` types, each level with its own `Field(discriminator=...)`. `TypeAdapter` can validate the union alone.
- **Errors.** `union_tag_invalid` means the tag matches no member (example: `Input tag 'red' found using 'color' does not match any of the expected tags: 'black', 'white'`). `union_tag_not_found` means a callable discriminator returned `None`. A missing field is reported inside the matched member only, for example location `pet.dog.barks` with `Field required [type=missing...]`. A plain union, by contrast, produces an error for every member. `Discriminator` also accepts `custom_error_type`, `custom_error_message` and `custom_error_context`.

Judgement, not from the docs: tool calls and message content blocks are natural discriminated unions, because each kind has a tag and its own fields.

### 3.11 Enum versus Literal (added 2026-11, deepening)

- A `Literal` type is validated in strict-mode style: "Pydantic applies strict mode behavior when validating literal values". So `1` and `'1'` are different. The error looks like `Input should be 1 or 2 [type=literal_error, input_value='1', input_type=str]`. ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/))
- An `enum.Enum` subclass used as a type accepts a member, or a value that matches a member's value. In JSON mode it is serialised as the value. The config `use_enum_values` stores the value instead of the member. The error looks like `Input should be 'pear' or 'banana' [type=enum, input_value='other', input_type=str]`. ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/))

Could not verify: how lax and strict mode treat an `Enum` field, and the details for `str`-based enums and `StrEnum`. The page does not state them. Test them in the lab before relying on them.

### 3.12 Reading errors in code (added 2026-11, deepening)

Printing a `ValidationError` is for humans. Code needs the faults as data. The methods ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/), [pydantic_core API](https://pydantic.dev/docs/validation/latest/api/pydantic_core/)):

| Call | Returns |
|---|---|
| `e.errors()` | A list of `ErrorDetails` (dicts). |
| `e.error_count()` | An `int`. |
| `e.json()` | A JSON string. |
| `str(e)` | The human-readable text. |

Each error dict has these keys ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/)):

- `type`: a machine-readable identifier such as `int_parsing`.
- `loc`: the location list.
- `msg`: the human text.
- `input`: the rejected input.
- `ctx`: optional values used to render the message.
- `url`: a link to the docs.

Signatures: `errors(*, include_url=True, include_context=True, include_input=True)`, `json(*, indent=None, include_url=True, include_context=True, include_input=True)`. Turn off `include_input` when the input may hold secrets or personal data (judgement).

Validation code should raise `ValueError` or `AssertionError` (or a subclass). It should not raise `ValidationError` itself. Pydantic catches them and builds the final error. ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/)) Raising `AssertionError` explicitly is allowed; an `assert` statement is not safe, because `python -O` removes it (mistake 6). Prefer `ValueError`.

The errors page also has two worked ideas: a `convert_errors` function that uses a `CUSTOM_MESSAGES` dict, keyed by error `type`, to rewrite messages using `ctx`; and a `loc_to_dot_sep` function that turns `('items', 1, 'value')` into `'items[1].value'`. Branch on `type`, never on message text.

### 3.13 Field metadata, JSON Schema and aliases (added 2026-11, deepening)

`model_json_schema()` turns a model into a JSON Schema (topic 1.3). Some `Field()` parameters "exclusively customize the generated JSON schema": `title`, `description`, `examples`, `json_schema_extra` and `field_title_generator`. For example `age: int = Field(description='Age of the user')` gives `"age": {"description": "Age of the user", "title": "Age", "type": "integer"}`. A dict `json_schema_extra` is merged into the field's schema. A callable can modify it. ([JSON Schema](https://pydantic.dev/docs/validation/latest/concepts/json_schema/), [fields API](https://pydantic.dev/docs/validation/latest/api/pydantic/fields/))

Three JSON Schema terms appear next. `$defs` holds reusable sub-schemas, `$ref` points to one, and `anyOf` means the value may match any of the listed schemas (topic 1.3 explains them).

Facts about the generated schema ([JSON Schema](https://pydantic.dev/docs/validation/latest/concepts/json_schema/)):

- The model's `description` comes from the class docstring.
- Nested models go into `$defs` and are referenced as `"$ref": "#/$defs/FooBar"`. A sub-model with field-level changes (custom title, description, default) is inlined instead. `ref_template` changes the prefix, for example `#/components/schemas/{model}`.
- An optional field emits `anyOf` with `{"type": "null"}`. `TypeAdapter(Cat | Dog)` emits a top-level `anyOf` of `$ref`s.
- `mode='validation'` (default) describes input. `mode='serialization'` describes output. For `a: Decimal = Decimal('12.34')`, validation gives `anyOf` number or string; serialization gives `'type': 'string'`.
- Keys use aliases by default. `by_alias=False` uses field names.

**Aliases** let input and output use names different from the Python field name. ([alias](https://pydantic.dev/docs/validation/latest/concepts/alias/))

- `alias` (a `str`) is used for validation and serialization.
- `validation_alias` takes a `str`, an `AliasPath` or `AliasChoices`. `AliasPath` reads a nested key or list index. `AliasChoices` lists several accepted input names; earlier ones win.
- `serialization_alias` (a `str`) is used when you dump with aliases.
- Config keys: `validate_by_alias` (default `True`), `validate_by_name` (default `False`), `serialize_by_alias` (default `False`). Setting both validate flags to `False` raises a user error.
- Runtime flags: `by_alias` (default `True`) and `by_name` (default `False`) on `model_validate*`; `by_alias` (default `False`) on `model_dump` and `model_dump_json`.
- `alias_generator` takes a callable or an `AliasGenerator`. Built-ins: `to_pascal`, `to_camel`, `to_snake`. `alias_priority=2` stops the generator overriding an explicit alias.

The alias page documents `validate_by_name`, not the older `populate_by_name`; the older name was not verified.

### 3.14 Serialization details (added 2026-11, deepening)

**Serialization** means turning a model into a dict or JSON. ([serialization](https://pydantic.dev/docs/validation/latest/concepts/serialization/))

- `model_dump(mode='json')` returns JSON-compatible types. The page's example: the tuple `(1, 2)` becomes the list `[1, 2]`. The default python mode keeps `(1, 2)`.
- `by_alias=True` uses serialization aliases.
- `include` and `exclude` take sets or nested dicts, such as `exclude={'user': {'username', 'password'}, 'value': True}`. `'__all__'` applies to every item of a sequence. `False` is not supported as a value.
- `exclude_unset` drops fields not explicitly set at creation. Assigning a field later removes it from the unset set. `exclude_defaults` drops fields equal to their default. `exclude_none` drops `None` fields.
- `serialize_as_any=True` matches v1 behaviour.
- `model_dump_json(indent=2)` writes straight to a JSON string. A type it cannot serialise raises `PydanticSerializationError`.

Could not verify: `round_trip`, and printed output for `exclude_defaults` and `exclude_none`. The page gave no coverage or no output.

### 3.15 Model utilities, computed fields and secrets (added 2026-11, deepening)

- **`@computed_field`** includes a `property` or `cached_property` when the model is serialised. Example: `Rectangle(width=3, length=2).model_dump()` gives `{'width': 3, 'length': 2, 'area': 6}`. If you give `return_type` it must be correct, "otherwise a `TypeError` is raised"; if omitted, `Any` is used. ([fields API](https://pydantic.dev/docs/validation/latest/api/pydantic/fields/))
- **`model_construct()`** "does not do any validation, meaning it can create models which are invalid". Use it only with data that is already validated or trusted. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- **`model_copy(update=..., deep=...)`** duplicates a model. The `update` values are not validated. A default copy shares nested objects; `deep=True` copies them. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- `Model.model_fields` maps field names to `FieldInfo`, in declaration order. `RootModel[list[str]]` wraps a root type that is not a dict. `model_post_init(self, context)` "Performs additional actions after the model is instantiated and all field validators are applied". Its order relative to model validators was not verified. The `model_validate*` methods accept an `extra` argument that overrides the config for that call. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- **`SecretStr`** shows a nonempty value as `'**********'` in `repr()` and `str()` (empty shows `''`). Read the real value with `get_secret_value()`. Printing a model shows `password=SecretStr('**********')`. `SecretBytes` shows `b'**********'`. In JSON output both give `**********` by default; a field serializer with `when_used='json'` can output the plain value. A generic `Secret[T]` exists. ([types API](https://pydantic.dev/docs/validation/latest/api/pydantic/types/))

### 3.16 More validator modes, context and `TypeAdapter` (added 2026-11, deepening)

Section 3.7 and section 4 listed the modes. Here are the details from the validators page. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

- **Model validator, `after`.** An instance method that returns `Self`. `Self` is a type hint meaning an instance of this same class. The page example raises `ValueError('Passwords do not match')`.
- **Model validator, `before`.** A classmethod taking `data: Any`. Check `isinstance(data, dict)` first; the raw input may not be a dict. The page example rejects a `card_number` key.
- **Model validator, `wrap`.** Takes `data` and `handler: ModelWrapValidatorHandler[Self]` (imported from `pydantic`). Call `handler(data)` inside `try` / `except ValidationError`.
- **`BeforeValidator(ensure_list)`** on `Annotated[list[int], ...]`: `Model(numbers=2)` gives `numbers=[2]`; `Model(numbers='str')` errors at location `numbers.0` with `int_parsing`.
- **`WrapValidator(truncate)`** with `ValidatorFunctionWrapHandler`: call the handler in `try` / `except`, check `err.errors()[0]['type'] == 'string_too_long'`, then retry with `value[:5]`. "Wrap validators are generally slower than other validators". ([performance](https://pydantic.dev/docs/validation/latest/concepts/performance/))
- **`info: ValidationInfo`** gives `info.data`, `info.context`, `info.mode` and `info.field_name`. **Context** is passed with `Model.model_validate(data, context={'stopwords': [...]})`. A direct `Model(...)` call has no context; the page gives a `ContextVar` workaround.
- **`PydanticCustomError(error_type, message_template, context)`** from `pydantic_core` sets your own `type`. The page raises `PydanticCustomError('the_answer_error', '{number} is the answer!', {'number': v})` and prints `84 is the answer! [type=the_answer_error, input_value=84, input_type=int]`. The signature was read only from that example, not from an API page.

**`TypeAdapter`** validates, serialises and builds a JSON Schema for any type "without needing to create a `BaseModel`". It has `validate_python`; `dump_json` returns `bytes` (unlike `BaseModel.model_dump_json`, which returns `str`); and `rebuild()` (v2.10) pairs with `defer_build=True`. "Create a `TypeAdapter` for a given type just once and reuse it". ([type adapter](https://pydantic.dev/docs/validation/latest/concepts/type_adapter/))

### 3.17 Static type tools: Protocol, TypeVar, Callable, Any, mypy, pyright (added 2026-11, deepening)

A **static type checker** reads your hints without running the program and reports mismatches. Pydantic checks at run time. A static checker checks before. They are different tools; you can use both. ([typing](https://docs.python.org/3/library/typing.html))

- **`Protocol`** gives **structural subtyping**: a class matches if it has the right attributes, with no inheritance. `@runtime_checkable` allows `isinstance()`, but it checks "only the presence of given attributes, ignoring their type signatures".
- **Generics.** A `TypeVar` is a placeholder type. Older form: `U = TypeVar('U')`. Python 3.12+ form: `def first[T](l: Sequence[T]) -> T`. A bound is `class StrSequence[S: str]`; a constraint is `class X[A: (str, bytes)]`. A type variable cannot be both bounded and constrained. `type Vector = list[float]` makes a `TypeAliasType`; `TypeAlias` is deprecated in favour of it. The 3.12 syntax needs Python 3.12 or later; Pydantic's minimum is 3.10, so the samples here use the older form. ([typing](https://docs.python.org/3/library/typing.html))
- **`Callable[[int], str]`** is a function taking one `int` and returning `str`. It cannot express keyword-only or variadic signatures; use a `Protocol` with `__call__`.
- **`Any` versus `object`.** "Use `object` to indicate that a value could be any type in a typesafe manner. Use `Any` to indicate that a value is dynamically typed." `item.magic()` fails the type check on `object` and passes on `Any`.
- **`typing.cast(typ, val)`** returns the value unchanged and checks nothing at run time. `TYPE_CHECKING` is `True` for static checkers and `False` at run time.
- In Pydantic, `Any` allows any value including `None`. A `Callable` field only checks `callable(...)`, with no parameter or return validation, and cannot be serialised in JSON mode (`PydanticSerializationError`). ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/))
- **mypy plugin.** Enable it with `plugins = ['pydantic.mypy']` under `[tool.mypy]` in `pyproject.toml`. It generates the `__init__` signature, types `model_construct`, reports assignment to frozen fields, checks `default` and `default_factory` types, and flags untyped fields ("Untyped fields disallowed"). Settings under `[tool.pydantic-mypy]`: `init_typed` (default `False`; otherwise `__init__` parameters are `Any`, because Pydantic coerces), `init_forbid_extra` (default `False`; otherwise an extra `**kwargs: Any` is added) and `warn_required_dynamic_aliases` (default `False`). ([mypy plugin](https://pydantic.dev/docs/validation/latest/integrations/dev-tools/mypy/))
- **pyright** is another Python type checker. Its docs say it is "not unusual for pyright to be 3x to 5x faster than mypy" on large code bases, and "Mypy supports a plug-in mechanism, whereas pyright does not." The Pydantic mypy page does not mention pyright, and no pyright setup for Pydantic was read. ([pyright vs mypy](https://github.com/microsoft/pyright/blob/main/docs/mypy-comparison.md))

Install commands for mypy and pyright were not in the sources for this lesson; follow their own docs.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A["Raw input: keyword arguments, a dict, or a JSON string"] --> B["Entry point: Model(...), model_validate, or model_validate_json"]
    B --> C["'before' field validators: receive the raw input"]
    C --> D["Pydantic's own validation of each field: type, coercion, constraints"]
    D --> E["'after' field validators: receive the validated value, must return it"]
    E --> F["'after' model validator: sees the whole instance, must return it"]
    F --> G{"Any fault recorded?"}
    G -- No --> H["A valid model instance"]
    G -- Yes --> I["One ValidationError listing every fault"]
    H --> J["model_dump: dict / model_dump_json: JSON string"]
```

The diagram shows the stages the Pydantic docs describe. The docs do not say at which exact point the `extra` check runs, so it is not drawn.

### Step by step

1. **Data enters through one of three doors.** Calling the class, `Model(...)`, takes keyword arguments. `Model.model_validate(data)` takes a dict (or a model instance). `Model.model_validate_json(text)` takes a JSON string or bytes. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
2. **`before` validators run first, if you wrote any.** They run before Pydantic's parsing and receive the raw input, which can be of any type. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
3. **Pydantic validates each field.** In lax mode it converts the input when the conversion table allows it. ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/)) Validation follows the order in which the fields are defined. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
4. **`after` validators run next.** `after` is the default mode. The validator runs after Pydantic's own validation and must return the value. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
5. **An `after` model validator runs on the whole model.** It is an instance method and must return the instance. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
6. **Pydantic decides.** If nothing failed, you get a valid instance. If anything failed, you get one `ValidationError` that reports each failing location, message, error type and rejected input. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
7. **You send the data back out.** `model_dump()` returns a dict and converts nested fields too. `model_dump_json()` returns a JSON string. `model_json_schema()` returns the model's JSON Schema as a dict; topic 1.3 explains what a JSON Schema is. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

### Two details about validators

- Validation runs in field-definition order, so a validator should not read a field that has not been validated yet. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- Defaults are **not** validated unless you configure that. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

### The other validator modes

| Mode | When it runs |
|---|---|
| `after` (default) | After Pydantic's validation. Must return the value. |
| `before` | Before parsing. Receives raw input of any type. |
| `plain` | Replaces Pydantic's internal validation entirely. |
| `wrap` | Runs around validation. Takes a mandatory `handler` argument. |

Source: [validators](https://pydantic.dev/docs/validation/latest/concepts/validators/). Parts 1 to 3 of the example use only `after`. Section 3.16 and example parts 6 and 7 cover the other modes.

### Reading the error

This is the exact error text the docs show for a wrong type:

```text
1 validation error for User
name
  Input should be a valid string [type=string_type, input_value=123, input_type=int]
```

Source: [models](https://pydantic.dev/docs/validation/latest/concepts/models/)

Read it line by line.

- Line 1: how many faults, and in which model.
- Line 2: the location, here the field `name`.
- Line 3: the message, then in brackets the error type (`type=`), the rejected input (`input_value=`) and that input's type (`input_type=`).

The error types you will meet in this topic ([validation errors](https://pydantic.dev/docs/validation/latest/errors/validation_errors/)):

| `type=` | What triggers it |
|---|---|
| `missing` | A required field is absent. |
| `int_parsing` | The value cannot be parsed as an `int`, for example `'test'`. |
| `string_type` | The value is not valid input for a `str`, for example `1`. |
| `greater_than` | A `Field(gt=10)` field is given 10. |
| `literal_error` | The value is not one of the `Literal` values. |
| `extra_forbidden` | An extra field is given and `extra='forbid'` is set. |

### Inside the machinery: error paths, unions and speed (added 2026-11, deepening)

**How a nested error gets its location.** Pydantic validates the outer model, then each nested value. When a nested value fails, the error's `loc` list starts with the outer field name and then adds each step down: a list index, then a field name. The pages show this pattern in `list_of_ints.2` and `nested.inner`. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/), [errors](https://pydantic.dev/docs/validation/latest/errors/errors/)) In our own worked example the path would read `items`, `1`, `count`; no page shows that exact path. One `ValidationError` collects every such fault.

**How a plain union is resolved (`smart`).**

1. Try the members.
2. For models, dataclasses and TypedDicts, prefer the member with the most valid fields set (v2.8.0 and later).
3. Break ties by exactness: exact type, then strict match, then lax match.
4. The docs warn that this may change in minor releases. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))

In `left_to_right` mode the first member that succeeds wins. That is why `'456'` becomes `456` for `int | str`. If every member fails, a plain union reports an error for every member.

**How a discriminated union is resolved.** Pydantic reads the tag, picks one member, and validates only that member. A tag that matches nothing gives `union_tag_invalid`. A callable discriminator that returns `None` gives `union_tag_not_found`. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/)) The Unions page tip says tagged unions are "both more performant and more predictable than untagged unions"; the performance page defines it as "a union with a field that indicates which type it is". ([performance](https://pydantic.dev/docs/validation/latest/concepts/performance/))

**Performance tips from the performance page** ([performance](https://pydantic.dev/docs/validation/latest/concepts/performance/)):

- Use `model_validate_json()`, not `model_validate(json.loads(...))`.
- Create a `TypeAdapter` once and reuse it.
- Prefer tagged unions.
- `TypedDict` was "about ~2.5x faster than nested models" in the page's simple test. That is one test on one machine, so treat it as a direction, not a promise.
- Use `list` and `dict`, not `Sequence` and `Mapping`, when you know the type.
- `Annotated[list[bool], FailFast()]` stops at the first invalid item.
- Wrap validators are generally slower than other validators.

---

## 5. Small working example

Three short parts. Each is a separate script. Parts 4 to 10 were added later and go deeper; do them after Parts 1 to 3.

### Part 1 — a first model (learning prototype)

```python
from pydantic import BaseModel, ValidationError

class User(BaseModel):
    id: int
    name: str = 'Jane Doe'

user = User(id='123')
assert user.id == 123
assert isinstance(user.id, int)

try:
    m = User.model_validate_json('{"id": 123, "name": 123}')
except ValidationError as e:
    print(e)
    """
    1 validation error for User
    name
      Input should be a valid string [type=string_type, input_value=123, input_type=int]
    """
```

Not run by the content team — you will run and verify it in the lab.

Assembled from three snippets on the docs page. A `model_config` line that limited string length was removed, and the `ValidationError` import was added. Source: [models](https://pydantic.dev/docs/validation/latest/concepts/models/)

**What each important part does**

- `class User(BaseModel)` makes `User` a Pydantic model. The two annotated attributes are its fields.
- `id: int` has no default, so the input must supply it.
- `name: str = 'Jane Doe'` has a default, so the input may leave it out.
- `User(id='123')` passes a string. Lax mode converts it. The two `assert` lines prove `user.id` is the `int` 123.
- `model_validate_json(...)` validates a JSON string. Here `name` is the number 123, which is not valid input for a `str`.
- `except ValidationError as e` catches the failure. `print(e)` shows the report.
- The triple-quoted text is the output the docs show. It is not code that does anything.

### Part 2 — a model that rejects five kinds of bad input (learning prototype)

```python
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, ValidationError

class Order(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: int
    item: str
    quantity: int = Field(gt=0)
    status: Literal['new', 'paid', 'shipped'] = 'new'

good = Order.model_validate({'id': '7', 'item': 'pen', 'quantity': 2})
print(good.model_dump())

bad_inputs = [
    {'item': 'pen', 'quantity': 2},                              # missing
    {'id': 'seven', 'item': 'pen', 'quantity': 2},               # int_parsing
    {'id': 7, 'item': 'pen', 'quantity': 0},                     # greater_than
    {'id': 7, 'item': 'pen', 'quantity': 2, 'status': 'lost'},   # literal_error
    {'id': 7, 'item': 'pen', 'quantity': 2, 'qty': 3},           # extra_forbidden
]
for data in bad_inputs:
    try:
        Order.model_validate(data)
    except ValidationError as e:
        print(e)
        print('---')
```

Not run by the content team — you will run and verify it in the lab.

Built from the docs' `extra='forbid'` and `Field(gt=10)` snippets, with the `Order` model, the `Literal` field and the loop added. Sources: [validation errors](https://pydantic.dev/docs/validation/latest/errors/validation_errors/), [models](https://pydantic.dev/docs/validation/latest/concepts/models/)

**What each important part does**

- `model_config = ConfigDict(extra='forbid')` turns an unknown key into an error. Without it, the default `'ignore'` would silently drop `qty`. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- `quantity: int = Field(gt=0)` adds a constraint: the value must be greater than 0. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))
- `status: Literal[...] = 'new'` allows only three exact values, and defaults to `'new'`.
- `Order.model_validate({...})` validates a dict. The good input has `'id': '7'`, a string. Expect lax mode to convert it, so the printed dict should show the `int` 7 and `status` `'new'`.
- `model_dump()` turns the instance back into a dict. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- Each entry in `bad_inputs` breaks exactly one rule. The comment names the error `type=` you should see, taken from the table in section 4.
- The `try` / `except` inside the loop lets the script carry on after each rejection, so you see all five reports.

**What to expect.** For the `greater_than` case, the docs show this message for a `Field(gt=10)` field: `Input should be greater than 10 [type=greater_than, input_value=1, input_type=int]`. ([validation errors](https://pydantic.dev/docs/validation/latest/errors/validation_errors/)) Yours will name 0 instead. The docs name the error types `missing`, `int_parsing`, `literal_error` and `extra_forbidden` but do not print their messages. Run the script and copy the real output into your notes.

### Part 3 — a field validator (learning prototype)

Modelled on the docs' `is_even` example. The import line and error text are from the page; the function body is reconstructed. `field_validator` is imported from `pydantic`.

```python
from pydantic import BaseModel, ValidationError, field_validator

class Model(BaseModel):
    number: int

    @field_validator('number', mode='after')
    @classmethod
    def is_even(cls, value: int) -> int:
        if value % 2 == 1:
            raise ValueError(f'{value} is not an even number')
        return value

try:
    Model(number=1)
except ValidationError as e:
    print(e)
    """
    1 validation error for Model
    number
      Value error, 1 is not an even number [type=value_error, input_value=1, input_type=int]
    """
```

Not run by the content team — you will run and verify it in the lab.

Source: [validators](https://pydantic.dev/docs/validation/latest/concepts/validators/). The import line, the error text and the structure are as the page shows them. The body of `is_even` was written from the page's description, so run it and compare your output with the text above. Note that the message begins `Value error, `: Pydantic adds that prefix to your `ValueError` text.

Now try the same idea on your own. Add a second validator to the `Order` model from Part 2 that rejects a blank `item`. Use `item.strip() == ''` as the test and raise `ValueError('item must not be blank')`.

**What each important part does**

- `@field_validator('number', mode='after')` attaches the function to the `number` field. `after` means it runs once Pydantic has already checked that `number` is an `int`. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- `@classmethod` goes directly below it. The docs' examples place `@field_validator` above `@classmethod`; follow that order. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- `raise ValueError(...)` rejects the value. Pydantic converts it into a validation error, so the caller still catches one `ValidationError`. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- `return value` is required. An `after` validator must return the value. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

### Part 4 — nested models and errors as data (added 2026-11, deepening) (learning prototype)

```python
from pydantic import BaseModel, ValidationError

class Inner(BaseModel):
    count: int

class Outer(BaseModel):
    items: list[Inner]

def readable(err):                      # my helper, not from the docs
    path = '.'.join(str(p) for p in err['loc'])
    return f"{path}: {err['msg']}"

try:
    Outer(items=[{'count': 1}, {'count': 'x'}])
except ValidationError as e:
    print(e.error_count())
    for err in e.errors():
        print(err['loc'], err['type'], err['input'])
        print(readable(err))
    print(e.json(indent=2, include_url=False))
```

Not run by the content team — you will run and verify it in the lab.

Based on the illustrative sample in resources.md (not copied from a docs page). Expected, from the docs facts: `error_count()` is 1; `loc` contains `'items', 1, 'count'`; `type` is `int_parsing`; `input` is `'x'`. Per the TypeAdapter page, the message for an unparseable string reads `Input should be a valid integer, unable to parse string as an integer`. The exact printed output is not confirmed, so run it and record it.

What each part does:

- `list[Inner]` makes each list element a nested model. The dict `{'count': 1}` is coerced into `Inner`.
- `e.errors()` returns a list of dicts. You read `loc`, `type` and `input` as data.
- `readable` joins the `loc` list into a dotted path. Every item is turned into `str` first, because list indexes are ints.
- `e.json(...)` gives the same faults as a JSON string. `include_url=False` leaves out the docs link. ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/), [pydantic_core API](https://pydantic.dev/docs/validation/latest/api/pydantic_core/))

### Part 5 — discriminated union and union modes (added 2026-11, deepening) (learning prototype)

```python
from typing import Literal
from pydantic import BaseModel, Field, ValidationError

class SearchCall(BaseModel):
    kind: Literal['search']
    query: str

class CalcCall(BaseModel):
    kind: Literal['calc']
    expression: str

class ToolCall(BaseModel):
    call: SearchCall | CalcCall = Field(discriminator='kind')

print(ToolCall.model_validate({'call': {'kind': 'calc', 'expression': '2+2'}}))
for bad in ({'call': {'kind': 'email'}}, {'call': {'kind': 'search'}}):
    try:
        ToolCall.model_validate(bad)
    except ValidationError as e:
        print([(x['loc'], x['type']) for x in e.errors()])

class Smart(BaseModel):
    v: int | str

class Ordered(BaseModel):
    v: int | str = Field(union_mode='left_to_right')

print(repr(Smart(v='456').v), repr(Ordered(v='456').v))
```

Not run by the content team — you will run and verify it in the lab.

Written from the facts on the unions page; it is not a docs snippet. Expected: the first call succeeds. The tag `'email'` should give `union_tag_invalid`. The missing `query` should give `missing`, with a location scoped to the `search` member, like the docs' `pet.dog.barks`. `Ordered` should print `456` (an `int`), as the docs state. For `Smart`, the exactness tiebreak suggests `'456'` stays a `str`; that is my reading, so confirm it.
What each part does:

- `kind: Literal['search']` is the tag. Each member has its own tag value.
- `Field(discriminator='kind')` tells Pydantic to read `kind` first and validate only the matching member. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))
- The loop shows both faults: an unknown tag, and a known tag with a missing field.
- `Smart` and `Ordered` differ only in `union_mode`.

### Part 6 — model validator, reusable validators, custom error (added 2026-11, deepening) (learning prototype)

```python
from typing import Annotated, Any
from typing_extensions import Self
from pydantic import (AfterValidator, BaseModel, BeforeValidator,
                      ValidationError, model_validator)
from pydantic_core import PydanticCustomError

def not_blank(v: str) -> str:
    if not v.strip():
        raise PydanticCustomError('blank_text', '{field} must not be blank', {'field': 'text'})
    return v

def ensure_list(v: Any) -> Any:
    return v if isinstance(v, list) else [v]

NonBlank = Annotated[str, AfterValidator(not_blank)]

class Signup(BaseModel):
    username: NonBlank
    password: str
    password_repeat: str
    tags: Annotated[list[int], BeforeValidator(ensure_list)] = []

    @model_validator(mode='after')
    def check_passwords(self) -> Self:
        if self.password != self.password_repeat:
            raise ValueError('Passwords do not match')
        return self

print(Signup(username='ann', password='a', password_repeat='a', tags=2).tags)
for bad in ({'username': ' ', 'password': 'a', 'password_repeat': 'a'},
            {'username': 'ann', 'password': 'a', 'password_repeat': 'b'}):
    try:
        Signup(**bad)
    except ValidationError as e:
        print([(x['loc'], x['type']) for x in e.errors()])
```

Not run by the content team — you will run and verify it in the lab.

Built from the validators-page samples E, F and G in resources.md (custom error, model validators, `Annotated` reuse) plus the `ensure_list` idea; the combined script is mine. Expected: `[2]` first, then a `blank_text` error and a `value_error`. Whether the model-validator error has an empty `loc` is not confirmed; check it.

What each part does:

- `PydanticCustomError(error_type, message_template, context)` sets the error `type` to `blank_text`. Calling code can branch on that string. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- `NonBlank` is a reusable type: `Annotated[str, AfterValidator(not_blank)]`. Use it in many models.
- `BeforeValidator(ensure_list)` runs on raw input and wraps a single value into a list.
- The default `[]` is not validated (defaults are not validated unless configured), and Pydantic deep-copies non-hashable defaults per instance. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))
- `@model_validator(mode='after')` is an instance method. It sees all fields, so it can compare two. It must return `self`.
- `Self` (imported from `typing_extensions`) is a type hint meaning an instance of this same class. Here it says `check_passwords` returns the model itself.

A wrap validator and validation context (learning prototype):

```python
from typing import Annotated
from pydantic import (BaseModel, Field, ValidationError,
                      ValidatorFunctionWrapHandler, WrapValidator)

def truncate(value: str, handler: ValidatorFunctionWrapHandler) -> str:
    try:
        return handler(value)
    except ValidationError as err:
        if err.errors()[0]['type'] == 'string_too_long':
            return handler(value[:5])
        raise

class Note(BaseModel):
    text: Annotated[str, Field(max_length=5), WrapValidator(truncate)]

print(Note(text='abcdefgh').text)
```

Not run by the content team — you will run and verify it in the lab.

This follows the wrap-validator description in the validators page (handler inside `try` / `except`, check `string_too_long`, retry with `value[:5]`). The validators page shows the line `my_string: Annotated[str, Field(max_length=5), WrapValidator(truncate)]` and imports `ValidatorFunctionWrapHandler` from `pydantic`. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/)) Expected: `abcde`. Wrap validators are slower than other modes, so use them only when you must run code both before and after validation.

For context, call `Model.model_validate(data, context={'stopwords': [...]})` and read `info.context` in a validator that takes `info: ValidationInfo`. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

### Part 7 — JSON Schema, aliases and serialization (added 2026-11, deepening) (learning prototype)

```python
import json
from typing import Literal
from pydantic import AliasChoices, BaseModel, Field

class Ticket(BaseModel):
    """A support ticket."""
    title: str = Field(description='Short summary', examples=['Printer jams'])
    priority: Literal['low', 'high'] = Field('low', description='How urgent it is')
    note: str | None = None
    user_id: int = Field(
        default=0,
        validation_alias=AliasChoices('user_id', 'uid'),
        serialization_alias='userId',
    )

print(json.dumps(Ticket.model_json_schema(), indent=2))

t = Ticket.model_validate({'title': 'Printer jams', 'uid': '5'})
print(t.model_dump())
print(t.model_dump(by_alias=True, exclude_none=True))
print(t.model_dump(exclude_unset=True))
print(t.model_dump_json(indent=2))
```

Not run by the content team — you will run and verify it in the lab.

Written from the JSON Schema, alias and serialization pages; not a docs snippet. Expected from the docs facts: the schema `description` is `A support ticket.` (from the docstring); `note` has an `anyOf` with `{"type": "null"}`; each described field carries its `description`. `uid` is accepted as input. With `by_alias=True` the key should be `userId`. `exclude_unset` should drop `priority` and `note`, which you did not set. Whether `user_id` counts as set when it came in through the alias `uid` is not stated in the docs, so check it. Aliases and `by_alias` defaults are listed in section 3.13.

What each part does:

- The docstring becomes the model `description`. `description=` and `examples=` flow into the schema.
- `AliasChoices('user_id', 'uid')` accepts either input name. `serialization_alias='userId'` renames the key only when dumping with `by_alias=True`.
- `exclude_none` drops `note`. `exclude_unset` drops anything you did not set. `mode='json'` would turn tuples into lists.

### Part 8 — computed field, copy, construct and secrets (added 2026-11, deepening) (learning prototype)

```python
from pydantic import BaseModel, SecretStr, computed_field

class Rectangle(BaseModel):
    width: int
    length: int

    @computed_field
    @property
    def area(self) -> int:
        return self.width * self.length

class Settings(BaseModel):
    api_key: SecretStr

r = Rectangle(width=3, length=2)
print(r.model_dump())                          # docs: area is included
copy = r.model_copy(update={'width': 'ten'})   # update is NOT validated
print(repr(copy.width))
raw = Rectangle.model_construct(width='a', length='b')   # NO validation
print(repr(raw.width))
print(list(Rectangle.model_fields))
s = Settings(api_key='sk-test')
print(s, s.api_key.get_secret_value())
```

Not run by the content team — you will run and verify it in the lab.

Based on the `computed_field`, `model_copy`, `model_construct` and `SecretStr` facts. The docs give `{'width': 3, 'length': 2, 'area': 6}` for the dump. The decorator order (`@computed_field` above `@property`) is my reading of the usual pattern; the lab must confirm it. Expected: `'ten'` and `'a'` survive with no error, which is the danger. `print(s, ...)` should show `api_key=SecretStr('**********')` and then the real key.

What each part does:

- `@computed_field` puts the `area` property into `model_dump()` and `model_dump_json()`. Give `return_type` correctly or you get a `TypeError`.
- `model_copy(update=...)` and `model_construct(...)` skip validation. They are for trusted data only.
- `model_fields` lists the field names in declaration order.
- `SecretStr` hides the value in `repr` and `str`. Call `get_secret_value()` only where the key is used. This links to topic 1.6.

### Part 9 — `TypeAdapter` for a list (added 2026-11, deepening) (learning prototype)

```python
from typing_extensions import TypedDict
from pydantic import TypeAdapter, ValidationError

class User(TypedDict):
    name: str
    id: int

user_list_adapter = TypeAdapter(list[User])          # build once, reuse
user_list = user_list_adapter.validate_python([{'name': 'Fred', 'id': '3'}])
print(repr(user_list))
#> [{'name': 'Fred', 'id': 3}]

try:
    user_list_adapter.validate_python([{'name': 'Fred', 'id': 'wrong', 'other': 'no'}])
except ValidationError as e:
    print(e)
    """
    1 validation error for list[User]
    0.id
      Input should be a valid integer, unable to parse string as an integer [type=int_parsing, input_value='wrong', input_type=str]
    """

print(repr(user_list_adapter.dump_json(user_list)))
#> b'[{"name":"Fred","id":3}]'
```

Not run by the content team — you will run and verify it in the lab.

Source: [type adapter](https://pydantic.dev/docs/validation/latest/concepts/type_adapter/) (sample H in resources.md; unchanged apart from layout). Note `0.id` (list index first), the `list[User]` title, the coercion of `'3'`, the ignored `other` key, and `dump_json` returning `bytes`.

### Part 10 — what stdlib types do not check, and a type-checker sample (added 2026-11, deepening) (learning prototype)

```python
from dataclasses import dataclass
from typing import NamedTuple
from typing_extensions import TypedDict
from pydantic import BaseModel, ValidationError

@dataclass
class DC:
    x: int

class TD(TypedDict):
    x: int

class NT(NamedTuple):
    x: int

class PM(BaseModel):
    x: int

print(DC(x='a'), TD(x='a'), NT(x='a'))      # no error from any of the three
try:
    PM(x='a')
except ValidationError as e:
    print(e.errors()[0]['type'])            # int_parsing
```

Not run by the content team — you will run and verify it in the lab.

Based on the Python docs facts: `@dataclass` does not examine annotations; a `TypedDict` instance is "simply" a `dict` at run time; `NamedTuple` is a typed `collections.namedtuple`. ([dataclasses](https://docs.python.org/3/library/dataclasses.html), [typing](https://docs.python.org/3/library/typing.html)) The expected `int_parsing` follows the validation-errors page, which gives `int_parsing` for a value that cannot be parsed as an int. ([validation errors](https://pydantic.dev/docs/validation/latest/errors/validation_errors/))

A sample for a static checker (learning prototype):

```python
from collections.abc import Sequence
from typing import Any, Callable, Protocol, TypeVar

T = TypeVar('T')

class HasName(Protocol):
    name: str

class Dog:
    name: str = 'Rex'

def greet(x: HasName) -> str:
    return x.name                      # Dog matches with no inheritance

def first(items: Sequence[T]) -> T:
    return items[0]

def apply(f: Callable[[int], str], n: int) -> str:
    return f(n)

def risky(a: object, b: Any) -> None:
    b.magic()                          # type checker: allowed (Any)
    a.magic()                          # type checker: error (object)

greet(Dog())
```

Not run by the content team — you will run and verify it in the lab.

Concepts are from the typing page (Protocol, Callable, `Any` versus `object`). ([typing](https://docs.python.org/3/library/typing.html)) The code is mine. Run `mypy` or `pyright` on the file, following their own install docs. Expect an error only on the `a.magic()` line. The script itself is not meant to be run: `risky` would fail if called.

---

## 6. Real-world use

The model stays as small as the ones above. What changes is where you put it and what surrounds it.

**Validate at the edge.** Advice, not from the docs: catch `ValidationError` at the point where outside data enters your system, and turn its report into a clear message for whoever sent the data. Inside the system, pass model instances around, not raw dicts.

**Forbid extra fields on tool inputs.** Advice: set `extra='forbid'` on models that describe a tool's input, so a typo in a field name fails loudly. The docs confirm the mechanism: the default `'ignore'` silently drops unknown input. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

**Choose lax or strict on purpose.** Lax mode suits input where numbers arrive as text. Strict mode suits boundaries where `'123'` for an `int` should be treated as a fault. Switch it on with `strict=True` in the call, on a field, or in `ConfigDict` (see section 3.5). ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/), [strict mode](https://pydantic.dev/docs/validation/latest/concepts/strict_mode/))

**Freeze data that must not change.** `ConfigDict(frozen=True)` makes assigning to an attribute fail with a `ValidationError` that reports "Instance is frozen". ([models](https://pydantic.dev/docs/validation/latest/concepts/models/)) See lab Step 19.

**Share rules across models.** A rule used in many models can be written once as `Annotated[int, AfterValidator(func)]` and reused as a type. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/)) See Part 6.

**Give errors a stable type.** `PydanticCustomError` lets a validator set its own error `type`, so calling code can branch on the type instead of on message text. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/)) See Part 6.

**Prove rejection with tests.** Advice: for each rule, write a test with the tools from topic 1.1 (`assert`, and `pytest` collecting `test_` functions). Put the bad input in a `try` block, catch `ValidationError`, and `assert` that it was caught. If no error is raised, the test must fail. A model with no rejection tests has unproven rules.

```python
def test_zero_quantity_rejected():
    try:
        Order.model_validate({'id': 1, 'item': 'pen', 'quantity': 0})
    except ValidationError:
        return                      # rejected, as intended
    assert False, 'bad input was accepted'
```

Label: learning prototype. Not run by the content team — you will run and verify it in the lab.

`pytest.raises(ValidationError)` is a shorter way to write the same check. It is an optional next step; this topic has no pytest documentation source for it, so read the pytest docs yourself if you want it.

### Real-world use, deeper (added 2026-11, deepening)

**Model tool calls as a discriminated union.** Judgement, not from the docs: give each tool call kind its own model with a `Literal` tag, and join them with `Field(discriminator=...)` (Part 5). An unknown tool name gives `union_tag_invalid`. A bad argument gives an error scoped to that one tool. You are not buried in one error per union member. The docs only say discriminated unions are more performant and predictable. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))

**Describe every field of a model whose schema goes to an LLM.** Advice: `description=` (and `examples=`) on each field. The JSON Schema page says only that these parameters feed the schema; that a model reads them well is my advice. Check the generated schema with `model_json_schema()` before you send it. ([JSON Schema](https://pydantic.dev/docs/validation/latest/concepts/json_schema/))

**Turn errors into messages without parsing text.** Loop over `e.errors()`, branch on `type`, and format the `loc` path (Part 4). You can also build a `CUSTOM_MESSAGES` dict keyed by `type`, as the errors page does. Consider `include_input=False` when the rejected input may be sensitive (judgement). ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/))

**Keep secrets out of logs.** Use `SecretStr` for API keys in config models. Call `get_secret_value()` only at the point of use. Remember that JSON output shows `**********` by default. This is the base for topic 1.6. ([types API](https://pydantic.dev/docs/validation/latest/api/pydantic/types/))

**Treat `model_construct` and `model_copy(update=...)` as validation bypasses.** Never use them on external input. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

**Pick the tool by job.** My rule, built from the docs facts in section 7: `BaseModel` for untrusted input at boundaries; a stdlib `dataclass` for internal plain data; `TypedDict` for typed dicts you do not validate yourself; `NamedTuple` for small immutable records.

**Speed.** Reuse one `TypeAdapter`, call `model_validate_json` on JSON text, and prefer tagged unions (section 4). ([performance](https://pydantic.dev/docs/validation/latest/concepts/performance/))

**Type-check the code too.** Turn on the Pydantic mypy plugin in `pyproject.toml` (section 3.17) so the checker understands `__init__` and frozen fields. Runtime validation guards the edge; the checker guards your own code.

**Where this goes next.** In 2.3 the model's output is validated against a data model. In 5.3 a server validates tool input. Both use exactly the pattern above.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Type hints alone check nothing at run time.** Python does not enforce them. ([typing](https://docs.python.org/3/library/typing.html))
- **Lax mode can accept what you meant to reject.** `'123'` passes for an `int` field. ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/))
- **Extra input vanishes by default.** `extra='ignore'` drops it silently. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- **`frozen=True` is shallow.** A mutable value inside the model, such as a dict field, can still be changed. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- **Defaults are not validated** unless you configure it. A wrong default passes unnoticed. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- **Field order matters to validators.** Validation runs in field-definition order, so a validator should not read a field that has not been validated yet. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))
- **Pydantic needs Python 3.10 or later.** Support for 3.9 was dropped in v2.14.0. ([PyPI](https://pypi.org/project/pydantic/))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Type hints only, read by a type checker or IDE | Faults found by a tool before the program runs. For example, a typo in a `Literal` value is an error in a type checker. ([typing](https://docs.python.org/3/library/typing.html)) | Nothing is checked while the program runs, so data from outside is not checked at all. Section 3.17 covers mypy and pyright. |
| Strict mode instead of lax mode | No silent conversion. ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/), [strict mode](https://pydantic.dev/docs/validation/latest/concepts/strict_mode/)) | Input that is correct but arrives as text is rejected. |
| A field validator instead of a constraint | Any rule you can write in Python. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/)) | More code to write and test. Judgement: prefer a `Field` constraint or `Literal` when one fits. |

**When not to use a Pydantic model**

The Pydantic docs do not say when to avoid it. The following is judgement only: a model earns its place where data crosses a boundary into your code. For values your own code creates and passes between two of its own functions, plain type hints are often enough.

### Comparison with dataclass, TypedDict, NamedTuple, attrs and msgspec (added 2026-11, deepening)

| Tool | What the sources say | Validates input at run time? |
|---|---|---|
| Pydantic `BaseModel` | Parses, coerces, validates, dumps, builds JSON Schema. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/)) | Yes. |
| stdlib `@dataclass` | "With two exceptions described below, nothing in `@dataclass` examines the type specified in the variable annotation" (the exceptions are `ClassVar` and `InitVar`). `frozen=True` raises `FrozenInstanceError` (a subclass of `AttributeError`) on assignment. `slots` defaults to `False`. `field(default_factory=...)` needs a zero-argument callable. An unhashable default such as `x: list = []` raises `ValueError`. `__post_init__()` is called by the generated `__init__()`. ([dataclasses](https://docs.python.org/3/library/dataclasses.html)) | No. |
| Pydantic dataclass | Adds validation to a standard dataclass. But: validate, dump and JSON-Schema methods are not available (wrap in `TypeAdapter`); no `model_config` (use the `config=` argument or `__pydantic_config__`); extra data is not included in serialisation; "Pydantic dataclasses are not a replacement for Pydantic models". A stdlib dataclass used as a field type inside a `BaseModel` or `TypeAdapter` does get validated. `is_pydantic_dataclass()` tells them apart. ([Pydantic dataclasses](https://pydantic.dev/docs/validation/latest/concepts/dataclasses/)) | Yes. |
| `TypedDict` | "This expectation is not checked at runtime but is only enforced by type checkers"; "At runtime 'TypedDict instances' are simply dicts." Keys are required by default; `NotRequired[str]` marks one optional; `total=False` makes all optional; `Required[...]` re-requires one. ([typing](https://docs.python.org/3/library/typing.html)) | No by itself. Pydantic can validate one: strict mode accepts only `dict` instances, a missing key gives `Field required [type=missing, ...]`, and on Python 3.12 and lower use `TypedDict` from `typing_extensions`. ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/)) |
| `NamedTuple` | "Typed version of `collections.namedtuple()`"; fields with defaults must come after those without. ([typing](https://docs.python.org/3/library/typing.html)) | No by itself. Pydantic accepts a tuple, a list, or a dict with matching keys. |
| attrs | "emphatically does not try to be a validation library" (it has validators and converters; for parsing it points to cattrs and Pydantic). It calls dataclasses "intentionally less powerful than attrs" and namedtuples "tuples with names, not classes" that are "always immutable". ([attrs](https://www.attrs.org/en/stable/why.html)) | Partly (validators), but not a parser. |
| msgspec | README: "fast serialization and validation library, with builtin support for JSON, MessagePack, YAML, and TOML"; a `Struct` type; "Zero-cost schema validation using familiar Python type annotations". ([msgspec](https://github.com/jcrist/msgspec)) | Yes. |

Two cautions. The msgspec speed claims ("~10-80x faster than alternative libraries" for supported types; Structs "5-60x faster for common operations") are the project's own, with no stated baseline on the README. Treat them as unverified. Also, no benchmark comparing dataclass, attrs and msgspec was verified, and the msgspec docs site returned 404 in the research run, so only the README was read.

A side effect worth knowing: in Pydantic a field default such as `x: list = []` is deep-copied for each instance (non-hashable defaults), while a stdlib dataclass raises `ValueError` for it. ([fields](https://pydantic.dev/docs/validation/latest/concepts/fields/), [dataclasses](https://docs.python.org/3/library/dataclasses.html))

**Decision rule** (mine, from the table): validate with `BaseModel` where data crosses a boundary. Use a plain dataclass or `NamedTuple` for data your own code builds. Use `TypedDict` for dict-shaped data that a type checker should know about. If speed on huge volumes is the problem, measure; do not trust vendor numbers.

### More limits (added 2026-11, deepening)

- **The `smart` union algorithm may change between minor releases.** Do not depend on which member it picks for ambiguous input. Use a discriminator. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))
- **`left_to_right` can change your data.** `'456'` becomes `456` for `int | str`. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))
- **Plain unions give an error per member**, which is hard to read. Discriminated unions scope the error. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))
- **`model_construct()` and `model_copy(update=...)` do not validate.** ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))
- **`Literal` is strict**: `1` is not `'1'`. ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/))
- **`Callable` fields check only that the value is callable** and cannot be serialised in JSON mode. ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/))
- **`@runtime_checkable` Protocols check attribute names only, not signatures.** `typing.cast` checks nothing. ([typing](https://docs.python.org/3/library/typing.html))
- **`SecretStr` hides values in `repr` and in JSON output by default.** That is display protection, not encryption; do not treat it as more than that (judgement). ([types API](https://pydantic.dev/docs/validation/latest/api/pydantic/types/))
- **Wrap validators are slower.** ([performance](https://pydantic.dev/docs/validation/latest/concepts/performance/))
- **mypy needs a plugin for Pydantic; pyright has no plug-in mechanism.** Its docs say so. How pyright handles Pydantic was not read. ([pyright vs mypy](https://github.com/microsoft/pyright/blob/main/docs/mypy-comparison.md))
- **The 3.12 generic syntax (`def f[T]`, `type X = ...`) needs Python 3.12 or later.** ([typing](https://docs.python.org/3/library/typing.html))

---

## 8. Common mistakes

**1. Believing a type hint checks the value**

- *How to spot it:* a plain class or function with hints receives the wrong type and no error appears until much later.
- *How to fix it:* for data from outside, use a `BaseModel`. Python does not enforce hints at run time. ([typing](https://docs.python.org/3/library/typing.html))

**2. Reading `Optional[X]` as "may be left out"**

- *How to spot it:* a `missing` error on a field you thought was optional.
- *How to fix it:* `Optional[X]` means `X | None`. A field may be left out only when it has a default. Give it one. ([typing](https://docs.python.org/3/library/typing.html), [fields](https://pydantic.dev/docs/validation/latest/concepts/fields/))

**3. Being surprised by coercion**

- *How to spot it:* you pass `'123'` and expect a rejection, but you get the `int` 123.
- *How to fix it:* that is lax mode, the default. Use strict mode where conversion is unwanted. ([conversion table](https://pydantic.dev/docs/validation/latest/concepts/conversion_table/))

**4. A typo in a field name goes unnoticed**

- *How to spot it:* the input has `qty`, the model has `quantity` with a default, and the default is used with no error.
- *How to fix it:* set `model_config = ConfigDict(extra='forbid')`. You then get an `extra_forbidden` error. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/), [validation errors](https://pydantic.dev/docs/validation/latest/errors/validation_errors/))

**5. Forgetting to return the value from an `after` validator**

- *How to spot it:* the validator has a path that ends without `return value`.
- *How to fix it:* an `after` validator must return the value. End every path with a `return` or a `raise`. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

**6. Using `assert` inside a validator**

- *How to spot it:* the rule works in normal runs but stops rejecting when Python is run with `python -O`.
- *How to fix it:* `assert` is skipped under `python -O`. Raise `ValueError` instead. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

**7. Putting the decorators in a different order from the examples**

- *How to spot it:* `@classmethod` is written above `@field_validator`, unlike the docs' examples.
- *How to fix it:* follow the docs' examples: `@field_validator(...)` on top, `@classmethod` directly below it. Team knowledge, not a docs claim: the page states no rule about the order, so if your validator misbehaves, match the examples first.

**8. A validator that reads a field defined later**

- *How to spot it:* the validator looks up another field that has not been validated yet.
- *How to fix it:* validation runs in field-definition order, so do not read a field that has not been validated yet. Move the other field above this one, or use a model validator, which sees the whole model. ([validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

**9. Passing a JSON string to `model_validate`**

- *How to spot it:* you hand a string of JSON text to `model_validate`. A string is not a dict or model instance, so expect it to fail. In the content team's code check run (Pydantic 2.14.4) the error type was `model_type`; the lab shows the full message.
- *How to fix it:* `model_validate` takes a dict or model instance. For a JSON string or bytes, use `model_validate_json`. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

**10. Trusting `frozen=True` to protect a dict or list field**

- *How to spot it:* the model is frozen, yet the contents of a dict field change.
- *How to fix it:* `frozen` blocks attribute assignment only. Mutable values can still be changed. Do not rely on it for those fields. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

**11. Letting `ValidationError` escape, or hiding it**

- *How to spot it:* the user sees a raw crash, or a bare `except` swallows the error and the program continues with no data.
- *How to fix it:* advice: catch `ValidationError` at the edge and report its content. It already holds the location, message, type and rejected input for every fault. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

### More mistakes (added 2026-11, deepening)

**12. A plain union picks a member you did not expect**

- *How to spot it:* `'456'` arrives as the int `456`, or the wrong model is chosen.
- *How to fix it:* `left_to_right` accepts the first success, and `smart` may change between minor releases. Use a discriminated union with a `Literal` tag. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))

**13. A union error that lists every member**

- *How to spot it:* one bad tool call produces many errors, one per union member.
- *How to fix it:* add `Field(discriminator='kind')`. Errors are then scoped to the matched member. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))

**14. A callable discriminator that only handles dicts**

- *How to spot it:* validating a dict works, but validating a model instance fails with `union_tag_not_found`.
- *How to fix it:* the function must handle both `dict` and model-instance inputs, and return a tag, not `None`. ([unions](https://pydantic.dev/docs/validation/latest/concepts/unions/))

**15. Treating `loc` as a string**

- *How to spot it:* a `TypeError` when joining `loc`, because it holds ints such as list indexes.
- *How to fix it:* `loc` is a list. Convert each item with `str(...)` before joining (Part 4). ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/))

**16. Raising `ValidationError` inside a validator**

- *How to spot it:* a validator builds and raises `ValidationError` by hand.
- *How to fix it:* raise `ValueError` or `AssertionError`, or use `PydanticCustomError`. Pydantic builds the final error. ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/))

**17. Branching on message text**

- *How to spot it:* `if 'greater than' in err['msg']`. It breaks when wording changes.
- *How to fix it:* branch on `err['type']`, and use `PydanticCustomError` for your own stable types. ([errors](https://pydantic.dev/docs/validation/latest/errors/errors/), [validators](https://pydantic.dev/docs/validation/latest/concepts/validators/))

**18. Using `model_construct` or `model_copy(update=...)` on outside data**

- *How to spot it:* an invalid value (`'ten'` in an int field) sits in a model with no error.
- *How to fix it:* use `model_validate` for anything untrusted. ([models](https://pydantic.dev/docs/validation/latest/concepts/models/))

**19. Expecting a stdlib dataclass, `TypedDict` or `NamedTuple` to validate**

- *How to spot it:* `DC(x='a')` runs with no error (Part 10).
- *How to fix it:* use a `BaseModel`, a Pydantic dataclass, or validate through `TypeAdapter`. ([dataclasses](https://docs.python.org/3/library/dataclasses.html), [Pydantic dataclasses](https://pydantic.dev/docs/validation/latest/concepts/dataclasses/))

**20. Expecting `Literal[1]` to accept `'1'`**

- *How to spot it:* `literal_error` for `input_value='1'`.
- *How to fix it:* Literal checks are strict. Convert first (a `before` validator) or declare the right type. ([standard library types](https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/))

**21. Expecting the real secret from `SecretStr`**

- *How to spot it:* you get `**********` when you print or dump to JSON.
- *How to fix it:* call `get_secret_value()` at the point of use. ([types API](https://pydantic.dev/docs/validation/latest/api/pydantic/types/))

**22. Believing `isinstance` on a runtime-checkable Protocol checks signatures, or that `cast` converts**

- *How to spot it:* an object with a wrongly typed attribute passes `isinstance`; a cast value is still the old type.
- *How to fix it:* `@runtime_checkable` checks only attribute presence. `cast` returns the value unchanged. Validate with Pydantic. ([typing](https://docs.python.org/3/library/typing.html))

**23. Building a `TypeAdapter` inside a loop or a hot function**

- *How to spot it:* slow validation in a profile; a new `TypeAdapter(...)` on each call.
- *How to fix it:* build it once at module level and reuse it. ([type adapter](https://pydantic.dev/docs/validation/latest/concepts/type_adapter/), [performance](https://pydantic.dev/docs/validation/latest/concepts/performance/))

**24. Sending `model_dump()` output to a JSON encoder**

- *How to spot it:* a tuple or other non-JSON type survives in the dict.
- *How to fix it:* use `model_dump(mode='json')` or `model_dump_json()`. ([serialization](https://pydantic.dev/docs/validation/latest/concepts/serialization/))

**25. Surprise from `exclude_unset`**

- *How to spot it:* a field you assigned after creation is missing or present unexpectedly.
- *How to fix it:* the docs say assigning later removes the field from the unset set. Test the dump you rely on. ([serialization](https://pydantic.dev/docs/validation/latest/concepts/serialization/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. `quantity: int = "hello"` in a plain class raises no error, but the same field in a `BaseModel` rejects `"hello"` as input. Explain why, and say who reads the type hint in each case.
2. Your `Order` model receives `{'id': '7', 'item': 'pen', 'quantity': 2, 'qty': 3}`. Describe what happens to `'7'` and to `qty` under the default settings. Then say which two settings would change each outcome, and when you would want each.
3. An input breaks three rules at once. How many exceptions are raised, and what four things does the report give you for each fault? Then explain why a validator should raise `ValueError` rather than use `assert`.

Deeper prompts (added 2026-11, deepening):

4. A tool call can be `search` or `calc`. Explain how a discriminated union validates it, what error you get for an unknown tag, and why the errors are shorter than with a plain union. Name the two union modes of a plain union and what each does to `'456'` for `int | str`.
5. An `Outer` model holds `items: list[Inner]` and the second item has a bad `count`. Give the `loc` path, say which method gives you the faults as a list in code, and name the four keys you would use to build a clear message.
6. Name three ways to put a value into a model without validation or with a different shape on the way out (`model_construct`, `model_copy(update=...)`, `model_dump` options). For each, say the danger and when it is safe.
7. A teammate says "I use a dataclass, so my input is validated" and another says "mypy passes, so we are safe". Answer both in your own words, using what each tool checks and when.
8. You must put an API key in a config model and send a model's schema to an LLM. Say what you would use for each (`SecretStr`, `description=`) and one thing each does not do.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Python docs: typing — https://docs.python.org/3/library/typing.html
- Pydantic: Models — https://pydantic.dev/docs/validation/latest/concepts/models/
- Pydantic: Fields — https://pydantic.dev/docs/validation/latest/concepts/fields/
- Pydantic: Validators — https://pydantic.dev/docs/validation/latest/concepts/validators/
- Pydantic: Validation error types — https://pydantic.dev/docs/validation/latest/errors/validation_errors/
- Pydantic: Conversion table — https://pydantic.dev/docs/validation/latest/concepts/conversion_table/
- Pydantic: Strict mode — https://pydantic.dev/docs/validation/latest/concepts/strict_mode/
- pydantic on PyPI — https://pypi.org/project/pydantic/

Added 2026-11 (deepening):

- Pydantic: Unions — https://pydantic.dev/docs/validation/latest/concepts/unions/
- Pydantic: Error handling — https://pydantic.dev/docs/validation/latest/errors/errors/
- Pydantic: JSON Schema — https://pydantic.dev/docs/validation/latest/concepts/json_schema/
- Pydantic: Serialization — https://pydantic.dev/docs/validation/latest/concepts/serialization/
- Pydantic: Alias — https://pydantic.dev/docs/validation/latest/concepts/alias/
- Pydantic: Performance — https://pydantic.dev/docs/validation/latest/concepts/performance/
- Pydantic: Dataclasses — https://pydantic.dev/docs/validation/latest/concepts/dataclasses/
- Pydantic: TypeAdapter — https://pydantic.dev/docs/validation/latest/concepts/type_adapter/
- Pydantic: Fields API — https://pydantic.dev/docs/validation/latest/api/pydantic/fields/
- Pydantic: pydantic_core API — https://pydantic.dev/docs/validation/latest/api/pydantic_core/
- Pydantic: Standard library types — https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/
- Pydantic: Types API (SecretStr) — https://pydantic.dev/docs/validation/latest/api/pydantic/types/
- Pydantic: mypy plugin — https://pydantic.dev/docs/validation/latest/integrations/dev-tools/mypy/
- Python docs: dataclasses — https://docs.python.org/3/library/dataclasses.html
- pyright vs mypy — https://github.com/microsoft/pyright/blob/main/docs/mypy-comparison.md
- attrs: Why — https://www.attrs.org/en/stable/why.html
- msgspec README — https://github.com/jcrist/msgspec

Older `docs.pydantic.dev` links redirect to the `pydantic.dev/docs/validation/latest/` addresses above.

**What to check yourself in the lab**

- No code in this lesson has been run. Run each sample and compare with the output shown.
- Copy the real message text for the `missing`, `int_parsing`, `literal_error` and `extra_forbidden` errors from Part 2. (The content team's code check saw `Field required [type=missing, ...]` and `Extra inputs are not permitted [type=extra_forbidden, ...]`.)
- Parts 4 to 10 are new. Run each and compare with the expectations written under it.
- `pytest.raises` is not taught here. Section 6 uses `try` / `except` and `assert`.

**Could not be verified from the sources (do not assume; test in the lab)**

- Usage examples and error types for `Field` constraints `ge`, `le`, `min_length`, `pattern`. Only their names and types were confirmed.
- Exact printed output of Parts 4 to 8 and the nested-error text; the `items.1.count` path is our inference from `list_of_ints.2` and `nested.inner`, not shown on any page.
- Discriminated-union JSON Schema output (`oneOf` plus a `discriminator` mapping); the JSON Schema page did not cover it.
- `round_trip` in `model_dump`, and output for `exclude_defaults` and `exclude_none`.
- `populate_by_name` (the alias page documents `validate_by_name`).
- The `PydanticCustomError` signature on an API page; only the example was read.
- Enum lax and strict behaviour, `str`-based enums and `StrEnum`.
- Install commands for mypy and pyright, and any pyright setup for Pydantic.
- Benchmarks comparing dataclass, attrs and msgspec; the msgspec docs site.
- The decorator order for `@computed_field` and `@property` (Part 8 is a reconstruction). The `ValidatorFunctionWrapHandler` import and the `Field(max_length=5)` placement in Part 6 are shown on the validators page.
- Order of `model_post_init` relative to model validators.
- A `pytest.raises` docs page.
