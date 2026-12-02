# Cheat sheet 1.2 — Type hints and data models

**What it is:** a Pydantic `BaseModel` reads your type hints and enforces them at run time, so bad input is rejected with one clear `ValidationError`; plain Python hints enforce nothing. Maturity: **Established** (judgement based on the version listing). Code in the lesson is "learning prototype" and "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| Type hint / annotation | Label like `quantity: int`. Python does not enforce it at run time; type checkers, IDEs and linters read it. |
| Data model | Class whose only job is to describe the shape of one piece of data. |
| Pydantic model | Class inheriting `BaseModel`, fields written as annotated attributes. |
| Validation | Checking data against the model's rules; happens when you create an instance. |
| `ValidationError` | One exception per failed input, however many faults. Reports location, message, error type, rejected input. |
| Coercion | Converting input to the field type when possible (`'123'` becomes `123`). |
| Lax mode | Default. Converts when the conversion table allows. |
| Strict mode | Only exact type matches (plus conversions marked Strict in the table). |
| Constraint | Rule on the value via `Field(...)`, e.g. `gt=0`. |
| Default / default factory | Value used when none is given / function that produces it. |
| Extra field | Input key the model does not define; `extra` setting decides its fate. |
| Validator | Your function run during validation (`field_validator`, `model_validator`). |
| `Optional[X]` | Means `X \| None`. It does NOT mean "may be left out"; that needs a default. |

## 2. How it works

```mermaid
flowchart TD
    A[Raw input] --> B[Model(...) / model_validate / model_validate_json]
    B --> C[before validators: raw input]
    C --> D[Pydantic: type, coercion, constraints, in field order]
    D --> E[after field validators: must return value]
    E --> F[after model validator: must return instance]
    F --> G{Any fault?}
    G -- No --> H[Valid instance]
    G -- Yes --> I[One ValidationError, all faults]
    H --> J[model_dump / model_dump_json]
```

1. Data enters by one of three doors (below).
2. `before` validators run first, on raw input of any type.
3. Pydantic validates each field in definition order (lax conversion unless strict).
4. `after` validators run (default mode) and must return the value.
5. An `after` model validator sees the whole model and must return the instance.
6. No fault: valid instance. Any fault: one `ValidationError` listing each.
7. Out: `model_dump()` (dict), `model_dump_json()` (JSON string), `model_json_schema()` (dict).

## 3. Syntax and commands

```text
pip install pydantic          # inside the 1.1 venv
```

Three doors:
```python
User(id='123')                                  # keyword arguments
User.model_validate({'id': '123'})              # dict or model instance
User.model_validate_json('{"id": 123}')         # JSON string or bytes
```

Hint vocabulary: `list[int]`, `X | Y`, `X | None`, `Literal['new', 'paid']`, `Annotated[T, x]`.

Model with constraint, Literal, forbid-extra:
```python
class Order(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: int
    item: str
    quantity: int = Field(gt=0)
    status: Literal['new', 'paid', 'shipped'] = 'new'
```

Defaults: `name: str = 'John Doe'`, `age: int = Field(default=20)`, `id: str = Field(default_factory=lambda: uuid4().hex)`.

Strict mode, four ways:
```python
Model.model_validate({'x': '123'}, strict=True)   # per call
age: int = Field(strict=True)                     # per field
model_config = ConfigDict(strict=True)            # per model (Field(strict=False) overrides)
age: StrictInt                                    # by type (= Annotated[int, Strict()])
```

Field validator (`from pydantic import BaseModel, ValidationError, field_validator`):
```python
@field_validator('number', mode='after')
@classmethod
def is_even(cls, value: int) -> int:
    if value % 2 == 1:
        raise ValueError(f'{value} is not an even number')
    return value
```

`extra` values: `'ignore'` (default, silently drops), `'forbid'` (error), `'allow'` (kept in `__pydantic_extra__`).
Validator modes: `after` (default), `before`, `plain` (replaces Pydantic's validation), `wrap` (needs `handler`). `@model_validator(mode=...)` for whole-model rules. `'*'` applies a field validator to all fields.

Error line format: `Input should be a valid string [type=string_type, input_value=123, input_type=int]`

| `type=` | Trigger |
|---|---|
| `missing` | Required field absent |
| `int_parsing` | Not parseable as int (`'test'`) |
| `string_type` | Not valid str input (`1`) |
| `greater_than` | `Field(gt=10)` given 10 |
| `literal_error` | Not one of the `Literal` values |
| `extra_forbidden` | Extra key with `extra='forbid'` |
| `int_type` | Strict-mode int field given `'42'` |
| `value_error` | Your validator raised `ValueError` ("Value error, ..." prefix) |

### Added 2026-11 (deepening): quick reference

```python
Field(gt=0, ge=0, le=9, min_length=1, pattern=r'^a')   # ge/le/min_length/pattern: names confirmed, usage not read
list[Annotated[int, Field(gt=0)]]                      # constraint on each item
Field(description='..', title='..', examples=[..])     # flows into model_json_schema()
Field(validation_alias=AliasChoices('a', 'b'), serialization_alias='x')
Field(union_mode='left_to_right')                      # default is 'smart'
call: A | B = Field(discriminator='kind')              # each member has kind: Literal['..']
Annotated[int, AfterValidator(f)]                      # reusable validator
raise PydanticCustomError('my_type', '{n} bad', {'n': v})
```

| Need | Use |
|---|---|
| Faults as data | `e.errors()` (keys `type`, `loc`, `msg`, `input`, `ctx`, `url`), `e.error_count()`, `e.json()` |
| Nested error path | `loc` = list, e.g. `('items', 1, 'count')`; `TypeAdapter(list[User])` gives `0.id` |
| Dump for JSON | `model_dump(mode='json')`, `model_dump_json(indent=2)` |
| Trim output | `include`, `exclude`, `exclude_unset`, `exclude_defaults`, `exclude_none`, `by_alias=True` |
| Validate any type | `TypeAdapter(list[User])` once; `.validate_python`, `.dump_json` (returns bytes) |
| Computed output | `@computed_field` on a property |
| Secret | `SecretStr`; `.get_secret_value()`; shows `**********` in repr and JSON |
| Validator modes | model: `after` (returns self), `before` (classmethod, check `isinstance(data, dict)`), `wrap` (`handler`); field: `BeforeValidator`, `AfterValidator`, `WrapValidator` |
| Context | `Model.model_validate(data, context={...})` then `info.context` |
| Type tools | `Protocol`, `TypeVar`, `Callable[[int], str]`, `Any` vs `object`, `cast`, `TYPE_CHECKING` |
| mypy | `[tool.mypy] plugins = ['pydantic.mypy']`; `[tool.pydantic-mypy]` `init_typed`, `init_forbid_extra`, `warn_required_dynamic_aliases` (all default False) |

Union rules: `smart` (default; most valid fields, then exactness; may change between minors) vs `left_to_right` (first success; `'456'` becomes `456` for `int | str`). Discriminator errors: `union_tag_invalid` (unknown tag), `union_tag_not_found` (callable returned `None`). Plain unions give an error per member.

Bypass validation (trusted data only): `model_construct()`, `model_copy(update=...)`.

Pick by job: `BaseModel` validates; stdlib `@dataclass`, `TypedDict`, `NamedTuple` do not (TypedDict is a plain dict at run time); attrs "does not try to be a validation library"; msgspec speed claims are the project's own. `Literal` is strict (`1` is not `'1'`). Enum accepts member or value.

## 4. Decision rules

- Use a `BaseModel` when data crosses a boundary into your code (JSON, file, tool call); not for values passed between two of your own functions, where plain hints are often enough (judgement).
- Use `extra='forbid'` on tool-input models; not when silently dropping unknown keys is acceptable.
- Use lax mode where numbers arrive as text; use strict where `'123'` for an `int` is a fault.
- Prefer a `Field` constraint or `Literal` when one fits; a validator only when none does (e.g. "not blank") (judgement).
- Use `X | None = None` when the field may be null AND may be omitted; `X | None` alone is still required.
- Use `before` only to handle raw input; `after` when you want a guaranteed-valid type.
- Use `model_validate_json` for JSON text; `model_validate` for dicts.
- Use a model validator for rules across fields; field validators must not read fields defined later.
- Catch `ValidationError` at the edge, not a bare `except`.

## 5. Common mistakes

- Believing a hint checks the value → use a `BaseModel` for outside data.
- `Optional[X]` read as "may be omitted" (gives `missing`) → add a default.
- Surprised that `'123'` becomes `123` → that is lax mode; use strict.
- Typo `qty` silently ignored → `ConfigDict(extra='forbid')`, get `extra_forbidden`.
- `after` validator forgets `return value` → end every path with `return` or `raise`.
- `assert` in a validator (skipped under `python -O`) → raise `ValueError`.
- Decorators reversed → `@field_validator(...)` on top, `@classmethod` directly below (team knowledge; docs state no rule).
- Validator reads a later field → reorder fields or use a model validator.
- JSON string passed to `model_validate` → use `model_validate_json`.
- Trusting `frozen=True` for dict/list fields → it only blocks attribute assignment (shallow).
- Letting `ValidationError` crash or swallowing it → catch at the edge and report it.
- Wrong default goes unnoticed → defaults are not validated unless configured; test them.
- Plain union picks the wrong member → use a discriminated union.
- Branching on message text → branch on `err['type']`; raise `ValueError`, not `ValidationError`, in validators.
- `model_construct` / `model_copy(update=...)` on outside data → they skip validation.
- Dataclass / TypedDict / NamedTuple assumed to validate → they do not.
- `loc` joined as strings → it holds ints; `str()` each item.
- `TypeAdapter` built per call → build once.
- `model_dump()` to JSON → use `mode='json'`.

## 6. Numbers and limits

- Python 3.10 or later; 3.9 support dropped in v2.14.0 (PyPI).
- Version at time of writing 2.14.4, released 2026-11-19 (PyPI, re-verified 2026-11-26).
- Lax `int`: `'123'` ok, `3.0` ok, `3.5` rejected, `'test'` rejected (`int_parsing`).
- `frozen=True` is shallow; defaults not validated; validation runs in field-definition order.
- Cost: no API key, account or cost (resources.md: "my reading", not stated by a page).
- Unverified (test in lab): `ge`/`le`/`min_length`/`pattern` usage and error types, `round_trip`, `populate_by_name`, Enum lax/strict, mypy/pyright install, discriminated-union schema output, `pytest.raises`.
- Performance page: `TypedDict` "about ~2.5x faster than nested models" in one simple test; `FailFast()` stops at first bad list item; wrap validators are slower.
- pyright: "3x to 5x faster than mypy" on large code bases (its own docs); no plug-in mechanism.

## 7. Interview one-liners

1. **Why Pydantic on top of type hints?** Python does not enforce hints at run time; a model enforces them when the instance is created, so use it for data from outside.
2. **What happens validating a JSON string?** `model_validate_json`, then before validators, per-field validation in definition order, after validators, after model validator; result is a valid instance or one `ValidationError` listing every fault.
3. **Is `"quantity": "5"` accepted a bug?** It is lax mode, the default; decide per boundary, and use strict (`strict=True`, `Field`, `ConfigDict`, `StrictInt`) where silent conversion hides a faulty sender.
4. **How do you design a tool input model?** Check at the door, `extra='forbid'`, rules in the cheapest place (type, `Literal`, `Field`, validator last), keep "may be None" apart from "may be omitted", catch `ValidationError` at the edge, test rejections.
5. **A validation bug with no error?** Misspelt key dropped by `extra='ignore'`, `assert` under `python -O`, or `Optional` with no default; catch with rejection tests that name the error type plus a minimal-valid-input test.

## 8. Links

- Models (Essential): https://pydantic.dev/docs/validation/latest/concepts/models/
- Validators (Essential): https://pydantic.dev/docs/validation/latest/concepts/validators/
- Python typing docs (Essential): https://docs.python.org/3/library/typing.html
- Unions (Essential): https://pydantic.dev/docs/validation/latest/concepts/unions/
- Error handling (Essential): https://pydantic.dev/docs/validation/latest/errors/errors/
- JSON Schema (Essential): https://pydantic.dev/docs/validation/latest/concepts/json_schema/
- Serialization (Essential): https://pydantic.dev/docs/validation/latest/concepts/serialization/
- Performance (Optional): https://pydantic.dev/docs/validation/latest/concepts/performance/
