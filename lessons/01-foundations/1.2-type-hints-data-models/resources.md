# Resources 1.2 — Type hints and data models

Researched 2026-11-25. Outcome: write a typed data model that rejects bad input with a clear error. Prerequisite: 1.1 (venv, pip install, pytest). Library used: Pydantic v2.
Note: docs.pydantic.dev URLs now return a 301 redirect to pydantic.dev/docs/validation/latest/... All URLs below are the redirected, opened ones.

## 1. Key facts

1. The Python runtime does not enforce function and variable type annotations; they can be used by third-party tools such as type checkers, IDEs and linters. https://docs.python.org/3/library/typing.html
2. `Optional[X]` is equivalent to `X | None` (or `Union[X, None]`). It is not the same concept as an optional argument, which is one that has a default. https://docs.python.org/3/library/typing.html
3. `Union[X, Y]` is equivalent to `X | Y` and means either X or Y; the page says using the `|` shorthand is recommended. https://docs.python.org/3/library/typing.html
4. `Literal` tells type checkers the value equals one of the provided literals, e.g. `Literal['r', 'rb', 'w', 'wb']`; a typo value is an error in a type checker. https://docs.python.org/3/library/typing.html
5. Generic containers take one element type: `x: list[int] = []`. https://docs.python.org/3/library/typing.html
6. `Annotated[T, x]` adds metadata x to type T; a tool with no special logic for the metadata treats it as plain `T`. https://docs.python.org/3/library/typing.html
7. A Pydantic model is a class inheriting from `BaseModel` with fields defined as annotated attributes. https://pydantic.dev/docs/validation/latest/concepts/models/
8. Instantiation performs parsing and validation; if no `ValidationError` is raised, the instance is valid. https://pydantic.dev/docs/validation/latest/concepts/models/
9. Pydantic coerces input where it can: `User(id='123')` gives `user.id == 123` (an int). https://pydantic.dev/docs/validation/latest/concepts/models/
10. Lax mode (default) converts input when the conversion table allows it: `'123'` is accepted for `int`; `3.0` accepted but `3.5` rejected for `int`. https://pydantic.dev/docs/validation/latest/concepts/conversion_table/
11. Strict mode accepts only inputs that match the field type exactly (plus conversions marked in the Strict column); `'123'` is rejected for an `int` field. https://pydantic.dev/docs/validation/latest/concepts/conversion_table/ and https://pydantic.dev/docs/validation/latest/concepts/models/
12. `Model.model_validate(dict)` validates a dict (or model instance); `Model.model_validate_json(str|bytes)` validates a JSON string or bytes. https://pydantic.dev/docs/validation/latest/concepts/models/
13. `model_dump()` returns a dict (recursively converting nested fields); `model_dump_json()` returns the JSON string; `model_json_schema()` returns the JSON Schema as a dict. https://pydantic.dev/docs/validation/latest/concepts/models/
14. Pydantic raises one `ValidationError` whenever input cannot be validated, regardless of how many errors there are; it reports each failing location, message, error type and rejected input. https://pydantic.dev/docs/validation/latest/concepts/models/
15. Exact error text for a bad type: `1 validation error for User` / `name` / `Input should be a valid string [type=string_type, input_value=123, input_type=int]`. https://pydantic.dev/docs/validation/latest/concepts/models/
16. Error types (the `type=` string) and what triggers them: `missing` = required field absent; `int_parsing` = value can't be parsed as int (`x='test'`); `string_type` = not a valid str input (`x=1`); `greater_than` = `Field(gt=10)` given 10; `extra_forbidden` = extra field with `extra='forbid'`; `literal_error` = not one of the `Literal` values. https://pydantic.dev/docs/validation/latest/errors/validation_errors/
17. Verbatim message shown on that page: `Input should be greater than 10 [type=greater_than, input_value=1, input_type=int]`. The page does not give exact message text for the other five types (see section 8). https://pydantic.dev/docs/validation/latest/errors/validation_errors/
18. Constraints use `Field(...)`: `Field(gt=0)`, `Field(max_length=3)`, `Field(max_digits=5, decimal_places=2)`. The fields page does not name `ge`, `le`, `min_length`, `pattern`. https://pydantic.dev/docs/validation/latest/concepts/fields/
19. Defaults: `name: str = 'John Doe'`, `age: int = Field(default=20)`, `id: str = Field(default_factory=lambda: uuid4().hex)`. Pydantic deep-copies non-hashable defaults per instance. https://pydantic.dev/docs/validation/latest/concepts/fields/
20. `extra` config values: `'ignore'` = extra input silently dropped (the default); `'forbid'` = extra input is an error; `'allow'` = extra input stored in `__pydantic_extra__`. Set via `model_config = ConfigDict(extra='forbid')`. https://pydantic.dev/docs/validation/latest/concepts/models/
21. `ConfigDict(frozen=True)` makes attribute assignment fail with a `ValidationError` reporting "Instance is frozen"; mutable values such as a dict field can still be changed. https://pydantic.dev/docs/validation/latest/concepts/models/
22. Field validator: the page says validators are defined with the `@field_validator` decorator "applied on a class method"; its examples place `@field_validator('field_name', mode=...)` above `@classmethod`. The page states no decorator-order rule; follow the examples' order. `'*'` applies to all fields. https://pydantic.dev/docs/validation/latest/concepts/validators/
23. Field validator modes: `after` (default) runs after Pydantic's validation, must return the value; `before` runs before parsing, gets raw input of any type; `plain` replaces internal validation entirely; `wrap` runs around validation with a mandatory `handler` argument. https://pydantic.dev/docs/validation/latest/concepts/validators/
24. `@model_validator(mode=...)` applies to the whole model: `after` is an instance method that must return the instance (example raises `ValueError` when two password fields differ); `before` is a classmethod receiving raw input; `wrap` receives `data` and `handler`. https://pydantic.dev/docs/validation/latest/concepts/validators/
25. Inside validators, raise `ValueError` (Pydantic converts it into a validation error). `assert` also works but is skipped under `python -O`, so don't rely on it. `PydanticCustomError` gives a custom error `type`. https://pydantic.dev/docs/validation/latest/concepts/validators/
26. Validation runs in field-definition order ("As validation is performed in the order fields are defined"), so a validator should not read a field that has not been validated yet ("you have to make sure you are not accessing a field that hasn't been validated yet"); `info: ValidationInfo` gives `info.data`, `info.context`, `info.mode`, `info.field_name`. Defaults are not validated unless configured to be. https://pydantic.dev/docs/validation/latest/concepts/validators/
27. Reusable validators: `Annotated[int, AfterValidator(func)]`. https://pydantic.dev/docs/validation/latest/concepts/validators/
28. The strict mode page (re-opened 2026-11-27) shows three top-level approaches: validation parameter, field level, configuration value. These switches are listed here as four; the grouping is ours (the page counts three; the `Strict`/`StrictInt` aliases are a second syntax under field level): (1) per call, `MyModel.model_validate({'x': '123'}, strict=True)`; (2) per field, `age: int = Field(strict=True)` or `Annotated[int, Field(strict=True)]`; (3) per model, `model_config = ConfigDict(strict=True)`, where a field can override with `Field(strict=False)`; (4) `Strict` metadata or aliases `StrictBool`, `StrictInt`, `StrictFloat`, `StrictStr`, `StrictBytes` (`age: StrictInt` is equivalent to `Annotated[int, Strict()]`). https://pydantic.dev/docs/validation/latest/concepts/strict_mode/
29. Strict-mode error shown for `'42'` given to an int field: `Input should be a valid integer [type=int_type, input_value='42', input_type=str]`. https://pydantic.dev/docs/validation/latest/concepts/strict_mode/
30. Field validator example: import is `from pydantic import BaseModel, ValidationError, field_validator`; raising `ValueError` in `is_even` for 1 gives `Value error, 1 is not an even number [type=value_error, input_value=1, input_type=int]`. https://pydantic.dev/docs/validation/latest/concepts/validators/

### 1b. Nested models, unions, discriminated unions (added 2026-11, deepening)

Base URL for Pydantic pages below: https://pydantic.dev/docs/validation/latest/ . Fetched 2026-11-27. The page-reading tool summarises pages, so code marked "illustrative" below is not copied from the page.

31. Nested models: nested dicts are coerced into the declared model type, `model_dump()` converts nested models recursively, and all errors are collected into one `ValidationError`. The Models page shows two error locations, re-opened 2026-11-27: `list_of_ints.2` (header over `Input should be a valid integer, unable to parse string as an integer [type=int_parsing, input_value='bad', input_type=str]`) and `nested.inner` (in the `OuterT[int]` generic example, `type=int_parsing`, `input_value='a'`). The path `items.1.count` is NOT shown on any page; it is an inference from those examples plus the errors page `loc` tuples (fact 32), to be confirmed by running Sample I. https://pydantic.dev/docs/validation/latest/concepts/models/
32. In `errors()` output, `loc` is "The error's location as a list": first item is the field name, later items give the nested path; the errors page shows `('recursive_model', 'lng')` for a field in a nested model and `('list_of_ints', 2)` for the third item of a list. https://pydantic.dev/docs/validation/latest/errors/errors/
33. `TypeAdapter(list[User])` errors use the location `0.id` (list index first) and the title `1 validation error for list[User]`; exact text on the page: `Input should be a valid integer, unable to parse string as an integer [type=int_parsing, input_value='wrong', input_type=str]`. https://pydantic.dev/docs/validation/latest/concepts/type_adapter/
34. Union modes. `smart` is the default: Pydantic picks the best match; for models, dataclasses and TypedDicts it first compares the number of valid fields set (introduced v2.8.0), then uses exactness (exact type, strict match, lax match) as tiebreaker; the docs say the algorithm may change between minor releases. `left_to_right` (`Field(union_mode='left_to_right')`) tries members in order and accepts the first success, so with `int | str` the input `'456'` becomes the integer `456`. https://pydantic.dev/docs/validation/latest/concepts/unions/
35. `Field()` signature line: `union_mode: Literal['smart', 'left_to_right'] = _Unset`. https://pydantic.dev/docs/validation/latest/api/pydantic/fields/
36. Discriminated (tagged) union: each member has a `Literal` field with the tag; the union field is declared with `Field(discriminator='pet_type')` (page example: `pet: Cat | Dog | Lizard = Field(discriminator='pet_type')`). The Unions page tip (re-opened 2026-11-27) says "They are both more performant and more predictable than untagged unions."; the performance page defines it as "a union with a field that indicates which type it is". https://pydantic.dev/docs/validation/latest/concepts/unions/ and https://pydantic.dev/docs/validation/latest/concepts/performance/
37. Callable discriminators: `Discriminator(func)` with `Tag` labels when no single shared field exists; the function must handle both `dict` and model-instance inputs. Nested discriminated unions are built by nesting `Annotated` types, each level with its own `Field(discriminator=...)`; `TypeAdapter` can validate the union alone. `Field()` signature: `discriminator: str | types.Discriminator | None = _Unset`. https://pydantic.dev/docs/validation/latest/concepts/unions/ and https://pydantic.dev/docs/validation/latest/api/pydantic/fields/
38. Discriminated-union error types: `union_tag_invalid` (tag matches no member; message example `Input tag 'red' found using 'color' does not match any of the expected tags: 'black', 'white'`); `union_tag_not_found` (callable discriminator returned `None`; example `Unable to extract tag using discriminator model_x_discriminator()`). Errors for a missing field are scoped to the matched member, e.g. location `pet.dog.barks` with `Field required [type=missing...]`. `Discriminator` accepts `custom_error_type`, `custom_error_message`, `custom_error_context`. Plain unions produce an error for every member. https://pydantic.dev/docs/validation/latest/concepts/unions/
39. `Any` allows any value including `None`; `Callable` fields only check `callable(...)` (no parameter or return validation) and cannot be serialised in JSON mode (`PydanticSerializationError`). https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/

### 1c. Programmatic error access (added 2026-11, deepening)

40. `ValidationError` methods: `errors()` returns a list of `ErrorDetails`; `error_count()` returns an `int`; `json()` returns a JSON string; `str(e)` gives the human-readable text. https://pydantic.dev/docs/validation/latest/errors/errors/
41. Each error dict has: `type` (machine-readable identifier), `loc` (location list), `msg` (human text), `input` (the rejected input), `ctx` (optional values used to render the message), `url` (docs link). https://pydantic.dev/docs/validation/latest/errors/errors/
42. Signatures: `errors(*, include_url: bool = True, include_context: bool = True, include_input: bool = True) -> list[ErrorDetails]`; `json(*, indent: int | None = None, include_url=True, include_context=True, include_input=True) -> str`; `error_count() -> int`. https://pydantic.dev/docs/validation/latest/api/pydantic_core/
43. Validation code should raise `ValueError` or `AssertionError` (or a subclass), not `ValidationError` itself; Pydantic catches them and builds the final error. https://pydantic.dev/docs/validation/latest/errors/errors/
44. Errors page examples: a `convert_errors` function with a `CUSTOM_MESSAGES` dict keyed by error `type` rewrites messages using `ctx`; a `loc_to_dot_sep` function turns `('items', 1, 'value')` into `'items[1].value'`. https://pydantic.dev/docs/validation/latest/errors/errors/
45. `PydanticCustomError(error_type, message_template, context)` from `pydantic_core`: page example raises `PydanticCustomError('the_answer_error', '{number} is the answer!', {'number': v})` and prints `84 is the answer! [type=the_answer_error, input_value=84, input_type=int]`. https://pydantic.dev/docs/validation/latest/concepts/validators/

### 1d. Field constraints, metadata, aliases, JSON Schema (added 2026-11, deepening)

46. `Field()` parameters (signature lines): `ge: annotated_types.SupportsGe | None`, `le: annotated_types.SupportsLe | None`, `min_length: int | None`, `pattern: str | re.Pattern[str] | None`. The Fields concept page shows `gt`, `lt`, `max_length`, `max_digits`, `decimal_places` but not `ge`, `le`, `min_length`, `pattern`. https://pydantic.dev/docs/validation/latest/api/pydantic/fields/ and https://pydantic.dev/docs/validation/latest/concepts/fields/
47. Constraints can sit on list items: `int_list: list[Annotated[int, Field(gt=0)]]` (valid `[1, 3]`, invalid `[-1, 2]`). `Field(deprecated=True)` marks a field deprecated; `Field(frozen=True)` emulates frozen-dataclass behaviour for one field; `Field(repr=False)` hides it from the model's repr. https://pydantic.dev/docs/validation/latest/concepts/fields/
48. Parameters that "exclusively customize the generated JSON schema": `title`, `description`, `examples`, `json_schema_extra`, `field_title_generator`. Example: `age: int = Field(description='Age of the user')` gives `"age": {"description": "Age of the user", "title": "Age", "type": "integer"}`. A dict `json_schema_extra` is merged into the field schema; a callable can modify it. Signature: `json_schema_extra: JsonDict | Callable[[JsonDict], None] | None`. https://pydantic.dev/docs/validation/latest/concepts/json_schema/ and https://pydantic.dev/docs/validation/latest/api/pydantic/fields/
49. The model's JSON-Schema `description` is taken from the class docstring. https://pydantic.dev/docs/validation/latest/concepts/json_schema/
50. Nested models appear in `$defs` and are referenced as `"$ref": "#/$defs/FooBar"`; a sub-model with field-level changes (custom title, description, default) is inlined instead. `ref_template` changes the prefix (e.g. `#/components/schemas/{model}`). Optional fields emit `anyOf` with `{"type": "null"}`. `TypeAdapter(Cat | Dog)` emits a top-level `anyOf` of `$ref`s. https://pydantic.dev/docs/validation/latest/concepts/json_schema/
51. `model_json_schema()` uses aliases as keys by default; `by_alias=False` uses field names. `mode='validation'` (default) vs `mode='serialization'`: for `a: Decimal = Decimal('12.34')`, validation gives `anyOf` number/string, serialization gives `'type': 'string'`. https://pydantic.dev/docs/validation/latest/concepts/json_schema/
52. Alias parameters on `Field`: `alias` (`str`, validation and serialization), `validation_alias` (`str`, `AliasPath` or `AliasChoices`), `serialization_alias` (`str`, used when dumping with aliases). `AliasPath` reads a nested key or list index; `AliasChoices` lists several acceptable input names, earlier ones win. https://pydantic.dev/docs/validation/latest/concepts/alias/
53. Alias config keys: `validate_by_alias` (default `True`), `validate_by_name` (default `False`), `serialize_by_alias` (default `False`); setting both validate flags to `False` raises a user error. Runtime flags: `by_alias` (default `True`) and `by_name` (default `False`) on `model_validate*`; `by_alias` (default `False`) on `model_dump`/`model_dump_json`. The page documents `validate_by_name`, not `populate_by_name`. `alias_generator` accepts a callable or `AliasGenerator`; built-ins `to_pascal`, `to_camel`, `to_snake`; `alias_priority=2` stops the generator overriding an explicit alias. https://pydantic.dev/docs/validation/latest/concepts/alias/

### 1e. Serialization and model utilities (added 2026-11, deepening)

54. `model_dump(mode='json')` returns JSON-compatible types (page example: tuple `(1, 2)` becomes list `[1, 2]`); default python mode keeps `(1, 2)`. `by_alias=True` uses serialization aliases. https://pydantic.dev/docs/validation/latest/concepts/serialization/
55. `include`/`exclude` take sets or nested dicts (`exclude={'user': {'username', 'password'}, 'value': True}`); `'__all__'` applies to every item of a sequence; `False` is not supported as a value. `exclude_unset` drops fields not explicitly set at creation (assigning later removes the field from the unset set); `exclude_defaults` drops fields equal to default; `exclude_none` drops `None` fields. `serialize_as_any=True` matches v1 behaviour. https://pydantic.dev/docs/validation/latest/concepts/serialization/
56. `model_dump_json(indent=2)` serialises directly to a JSON string; unsupported types raise `PydanticSerializationError`. The serialization page does not cover `round_trip` or `computed_field`. https://pydantic.dev/docs/validation/latest/concepts/serialization/
57. `@computed_field` docstring: "Decorator to include `property` and `cached_property` when serializing models or dataclasses." Example: `Rectangle(width=3, length=2).model_dump()` gives `{'width': 3, 'length': 2, 'area': 6}`. If `return_type` is given it must be correct, "otherwise a `TypeError` is raised"; if omitted `Any` is used. https://pydantic.dev/docs/validation/latest/api/pydantic/fields/
58. `model_construct()` "does not do any validation, meaning it can create models which are invalid"; use only with already-validated or trusted data. https://pydantic.dev/docs/validation/latest/concepts/models/
59. `model_copy(update=..., deep=...)` duplicates a model; `update` values are not validated; default copy shares nested objects, `deep=True` copies them. https://pydantic.dev/docs/validation/latest/concepts/models/
60. `Model.model_fields` maps field names to `FieldInfo` in declaration order. `RootModel[list[str]]` wraps a non-dict root type. `model_post_init(self, context)`: the page says it "Performs additional actions after the model is instantiated and all field validators are applied" (field validators; its order relative to model validators is not stated, see section 8). `model_validate*` methods accept an `extra` argument overriding config for that call. https://pydantic.dev/docs/validation/latest/concepts/models/
61. `SecretStr`: nonempty value displays as `'**********'` in `repr()`/`str()` (empty shows `''`); read it with `get_secret_value()`; printing a model shows `password=SecretStr('**********')`. `SecretBytes` displays `b'**********'`. In JSON output both serialise to `**********` by default; a field serializer with `when_used='json'` can output the plain value. Generic `Secret[T]` exists (e.g. `Secret[bool]`). https://pydantic.dev/docs/validation/latest/api/pydantic/types/

### 1f. Enum vs Literal; dataclass, TypedDict, NamedTuple, attrs, msgspec (added 2026-11, deepening)

62. Enum field: an `enum.Enum` subclass as a type accepts a member or a value matching a member's value; JSON-mode serialisation uses the value; `use_enum_values` config stores the value. Error text: `Input should be 'pear' or 'banana' [type=enum, input_value='other', input_type=str]`. https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/
63. `Literal`: "Pydantic applies strict mode behavior when validating literal values", so `1` vs `'1'` are different (`Input should be 1 or 2 [type=literal_error, input_value='1', input_type=str]`). https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/
64. `TypedDict` in Pydantic: strict mode accepts only `dict` instances; use `TypedDict` from `typing_extensions` on Python 3.12 and lower; missing key gives `Field required [type=missing, ...]`. `NamedTuple` accepts tuple, list, or dict with matching keys. https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/
65. Python docs on TypedDict: "This expectation is not checked at runtime but is only enforced by type checkers"; "At runtime 'TypedDict instances' are simply dicts." Keys are required by default; `NotRequired[str]` marks one optional; `total=False` makes all optional; `Required[...]` re-requires one. https://docs.python.org/3/library/typing.html
66. Python docs on NamedTuple: "Typed version of `collections.namedtuple()`"; fields with defaults must come after those without. https://docs.python.org/3/library/typing.html
67. stdlib `@dataclass` does no runtime type validation: "With two exceptions described below, nothing in `@dataclass` examines the type specified in the variable annotation" (exceptions: `ClassVar`, `InitVar`). `frozen=True` raises `FrozenInstanceError` (subclass of `AttributeError`) on assignment; `slots` default `False`; `field(default_factory=...)` needs a zero-argument callable; an unhashable default such as `x: list = []` raises `ValueError`; `__post_init__()` is called by the generated `__init__()`. https://docs.python.org/3/library/dataclasses.html
68. Pydantic dataclasses add validation to standard dataclasses; differences: validate/dump/JSON-schema methods are not available (wrap in `TypeAdapter`), no `model_config` (use `config=` argument or `__pydantic_config__`), extra data not included in serialisation, "Pydantic dataclasses are not a replacement for Pydantic models". A stdlib dataclass used as a field type inside a `BaseModel` or `TypeAdapter` gets validated. `is_pydantic_dataclass()` distinguishes them. https://pydantic.dev/docs/validation/latest/concepts/dataclasses/
69. attrs: "emphatically does not try to be a validation library" (it has validators and converters; for parsing it points to cattrs and Pydantic); calls dataclasses "intentionally less powerful than attrs"; calls namedtuples "tuples with names, not classes" and "always immutable". https://www.attrs.org/en/stable/why.html
70. msgspec (README): "fast serialization and validation library, with builtin support for JSON, MessagePack, YAML, and TOML"; `Struct` type; "Zero-cost schema validation using familiar Python type annotations". Speed claims ("~10-80x faster than alternative libraries" for supported types; Structs "5-60x faster for common operations") are the project's own, with no stated baseline on the README. https://github.com/jcrist/msgspec

### 1g. Static typing: Protocol, TypeVar, Callable, Any, mypy, pyright (added 2026-11, deepening)

71. `Protocol` gives structural subtyping: a class matches without inheriting. `@runtime_checkable` allows `isinstance()` but checks "only the presence of given attributes, ignoring their type signatures". https://docs.python.org/3/library/typing.html
72. Generics: preferred syntax (3.12+) `def first[T](l: Sequence[T]) -> T`; bound `class StrSequence[S: str]`; constrained `class X[A: (str, bytes)]`; older form `U = TypeVar('U')`. A type variable cannot be both bounded and constrained. `type Vector = list[float]` creates a `TypeAliasType`; `TypeAlias` is deprecated in favour of it. https://docs.python.org/3/library/typing.html
73. `Callable[[int], str]` = function taking one `int` returning `str`; it cannot express keyword-only or variadic signatures (use a `Protocol` with `__call__`). https://docs.python.org/3/library/typing.html
74. `Any` vs `object`: "Use `object` to indicate that a value could be any type in a typesafe manner. Use `Any` to indicate that a value is dynamically typed." `item.magic()` fails type-check on `object`, passes on `Any`. https://docs.python.org/3/library/typing.html
75. `typing.cast(typ, val)` returns the value unchanged and checks nothing at runtime; `TYPE_CHECKING` is `True` for static checkers and `False` at runtime. https://docs.python.org/3/library/typing.html
76. Pydantic mypy plugin: enable with `plugins = ['pydantic.mypy']` under `[tool.mypy]` (or `plugins = pydantic.mypy` in `[mypy]`). It generates the `__init__` signature, types `model_construct`, reports mutation of frozen-model fields, checks `default`/`default_factory` types, and flags untyped fields ("Untyped fields disallowed"). Settings in `[tool.pydantic-mypy]`: `init_typed` (default `False`; otherwise `Any` is used for `__init__` params because Pydantic coerces), `init_forbid_extra` (default `False`; otherwise an extra `**kwargs: Any` is added), `warn_required_dynamic_aliases` (default `False`). https://pydantic.dev/docs/validation/latest/integrations/dev-tools/mypy/
77. That mypy page does not mention pyright. Pyright docs say it is a Python type checker, "not unusual for pyright to be 3x to 5x faster than mypy" on large code bases, and "Mypy supports a plug-in mechanism, whereas pyright does not." https://github.com/microsoft/pyright/blob/main/docs/mypy-comparison.md

### 1h. Validators in more modes; performance and TypeAdapter (added 2026-11, deepening)

78. Model validators, page examples: `after` (instance method returning `Self`, raises `ValueError('Passwords do not match')`); `before` (classmethod taking `data: Any`, check `isinstance(data, dict)` first, example rejects `card_number`); `wrap` (`handler: ModelWrapValidatorHandler[Self]`, import from `pydantic`; call `handler(data)` inside try/except `ValidationError`). https://pydantic.dev/docs/validation/latest/concepts/validators/
79. `BeforeValidator(ensure_list)` on `Annotated[list[int], ...]`: `Model(numbers=2)` gives `numbers=[2]`; `Model(numbers='str')` errors at location `numbers.0` with `int_parsing`. https://pydantic.dev/docs/validation/latest/concepts/validators/
80. Exact lines on the page (re-opened 2026-11-27): `my_string: Annotated[str, Field(max_length=5), WrapValidator(truncate)]` and `from pydantic import BaseModel, Field, ValidationError, ValidatorFunctionWrapHandler, WrapValidator` (so `ValidatorFunctionWrapHandler` imports from `pydantic`, and `Field(max_length=5)` inside `Annotated` before the validator is sourced; the lesson need not call these reconstructions). `WrapValidator(truncate)` with `ValidatorFunctionWrapHandler`: the handler is called inside try/except; the example inspects `err.errors()[0]['type'] == 'string_too_long'` then retries with `value[:5]`. https://pydantic.dev/docs/validation/latest/concepts/validators/
81. Validation context: `Model.model_validate(data, context={'stopwords': [...]})` makes `info.context` available in validators; direct `Model(...)` has no context (the page gives a `ContextVar` workaround). https://pydantic.dev/docs/validation/latest/concepts/validators/
82. `TypeAdapter`: validate/serialise/JSON-schema "without needing to create a `BaseModel`"; `validate_python`; `dump_json` returns `bytes` (unlike `BaseModel.model_dump_json`, which returns `str`); `rebuild()` (v2.10) for `defer_build=True`. "Create a `TypeAdapter` for a given type just once and reuse it". https://pydantic.dev/docs/validation/latest/concepts/type_adapter/
83. Performance page: use `model_validate_json()` not `model_validate(json.loads(...))`; instantiate `TypeAdapter` once; tagged unions are preferred; `TypedDict` was "about ~2.5x faster than nested models" in the page's simple test; use `list`/`dict` not `Sequence`/`Mapping` when you know the type; `Annotated[list[bool], FailFast()]` stops at the first invalid item; "Wrap validators are generally slower than other validators". https://pydantic.dev/docs/validation/latest/concepts/performance/

## 2. Setup facts

- Install: `pip install pydantic` (upgrade: `pip install -U pydantic`). https://pypi.org/project/pydantic/
- Python 3.10 or later required (PyPI metadata line "Python >=3.10"; 3.9 support dropped in v2.14.0 per the page's notes). Re-verified 2026-11-26. https://pypi.org/project/pydantic/
- Current version 2.14.4 (re-verified 2026-11-26). https://pypi.org/project/pydantic/
- No API key, account or cost. No environment variables needed. (Not stated by a page; none appear in any opened Pydantic page. Treat as my reading.)
- Install inside the 1.1 virtual environment.

### Setup additions (added 2026-11, deepening)
- Pydantic mypy plugin: configure in `pyproject.toml` with `[tool.mypy]` `plugins = ['pydantic.mypy']` and optional `[tool.pydantic-mypy]` keys `init_typed`, `init_forbid_extra`, `warn_required_dynamic_aliases`; the page says the plugin is tested against the latest mypy. https://pydantic.dev/docs/validation/latest/integrations/dev-tools/mypy/
- Install commands for mypy and pyright (`pip install mypy`, etc.) were not read on any page opened in this run; see section 8.
- `typing_extensions` import is used in docs examples (`TypedDict`, `Self`); needed for `TypedDict` on Python 3.12 and lower with Pydantic. https://pydantic.dev/docs/validation/latest/api/pydantic/standard_library_types/
- PEP 695 syntax (`def f[T]`, `type X = ...`) needs Python 3.12+; the project minimum for Pydantic is 3.10, so avoid it in lesson code unless the learner runs 3.12+. (Version requirement for the syntax is from the typing page's "3.12+" notes; the project recommendation is mine.) https://docs.python.org/3/library/typing.html
- Optional comparison libraries: attrs, msgspec (no install commands read; not needed for the lesson).

## 3. Reference code

Sample A — model, coercion, ValidationError. Source: https://pydantic.dev/docs/validation/latest/concepts/models/ (assembled from three snippets on the page)
```python
from pydantic import BaseModel, ConfigDict, ValidationError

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
Changes: removed `model_config = ConfigDict(str_max_length=10)` line from `User` and the unused `ConfigDict` use (import kept, remove if unused); combined the instantiation snippet and the `model_validate_json` snippet into one block; `ValidationError` import added (page snippet assumes it).

Sample B — extra='forbid' and constraints. Source: https://pydantic.dev/docs/validation/latest/errors/validation_errors/
```python
from pydantic import BaseModel, ConfigDict, Field

class Model(BaseModel):
    x: str
    model_config = ConfigDict(extra='forbid')

Model(x='test', y='test')  # type: 'extra_forbidden'

class Model2(BaseModel):
    x: int = Field(gt=10)

Model2(x=10)  # type: 'greater_than'
```
Changes: joined two separate snippets; renamed second class `Model2`; added imports (`BaseModel`, `ConfigDict`, `Field`).

Sample C — field validator (`is_even`). Source: https://pydantic.dev/docs/validation/latest/concepts/validators/ (re-opened 2026-11-26). The page's import line is `from pydantic import BaseModel, ValidationError, field_validator`. The `Model` has `number: int`; `is_even` is a classmethod under `@field_validator('number', mode='after')` that raises `ValueError` for odd values; the page calls `Model(number=1)` in a `try` and prints the `ValidationError`.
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
Changes: the page-reading tool would not reproduce the code block character-for-character (quote limit), so the import line, the exact error text and the structure above are confirmed from the page, but the body of `is_even` (the `% 2 == 1` test, f-string, type hints) is reconstructed from the page's description. Run it and confirm the printed error before teaching it. Exact error text confirmed on the page: `Value error, 1 is not an even number [type=value_error, input_value=1, input_type=int]`.

Sample D — strict mode. Source: https://pydantic.dev/docs/validation/latest/concepts/strict_mode/ (opened 2026-11-26). Snippets as the page shows them:
```python
MyModel.model_validate({'x': '123'}, strict=True)

age: int = Field(strict=True)

class User(BaseModel):
    model_config = ConfigDict(strict=True)

    name: str
    age: int = Field(strict=False)  # overrides the model-level setting

id: Annotated[UUID, Strict()]
age: StrictInt  # equivalent to Annotated[int, Strict()]
```
Changes: joined four separate fragments; they are not a runnable script (no imports, `MyModel` undefined). The page's strict error for `'42'` to int: `Input should be a valid integer [type=int_type, input_value='42', input_type=str]`; for `'3'` the same format with `input_value='3'` (my reading; run it to confirm).

### Reference code additions (added 2026-11, deepening)

Sample E — PydanticCustomError. Source: https://pydantic.dev/docs/validation/latest/concepts/validators/
```python
from pydantic_core import PydanticCustomError

from pydantic import BaseModel, ValidationError, field_validator


class Model(BaseModel):
    x: int

    @field_validator('x', mode='after')
    @classmethod
    def validate_x(cls, v: int) -> int:
        if v % 42 == 0:
            raise PydanticCustomError(
                'the_answer_error',
                '{number} is the answer!',
                {'number': v},
            )
        return v


try:
    Model(x=42 * 2)
except ValidationError as e:
    print(e)
    """
    1 validation error for Model
    x
      84 is the answer! [type=the_answer_error, input_value=84, input_type=int]
    """
```
Unchanged.

Sample F — model validators (after, before). Source: https://pydantic.dev/docs/validation/latest/concepts/validators/
```python
from typing import Any

from typing_extensions import Self

from pydantic import BaseModel, model_validator


class UserModel(BaseModel):
    username: str
    password: str
    password_repeat: str

    @model_validator(mode='after')
    def check_passwords_match(self) -> Self:
        if self.password != self.password_repeat:
            raise ValueError('Passwords do not match')
        return self


class CardModel(BaseModel):
    username: str

    @model_validator(mode='before')
    @classmethod
    def check_card_number_not_present(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if 'card_number' in data:
                raise ValueError("'card_number' should not be included")
        return data
```
Changes: joined two page snippets into one block; renamed the second class `CardModel` (page calls both `UserModel`); removed the `# (1)` `# (2)` annotation markers. The page shows no printed output for these; run and record.

Sample G — reusable Annotated validators. Source: https://pydantic.dev/docs/validation/latest/concepts/validators/
```python
from typing import Annotated

from pydantic import AfterValidator, BaseModel


def is_even(value: int) -> int:
    if value % 2 == 1:
        raise ValueError(f'{value} is not an even number')
    return value


EvenNumber = Annotated[int, AfterValidator(is_even)]


class Model1(BaseModel):
    my_number: EvenNumber


class Model3(BaseModel):
    list_of_even_numbers: list[EvenNumber]
```
Changes: dropped `Model2` (it chains a second `AfterValidator(lambda v: v + 2)`); removed the `# (1)` marker. No printed output on the page.

Sample H — TypeAdapter with a list of TypedDict. Source: https://pydantic.dev/docs/validation/latest/concepts/type_adapter/
```python
from typing_extensions import TypedDict

from pydantic import TypeAdapter, ValidationError


class User(TypedDict):
    name: str
    id: int


user_list_adapter = TypeAdapter(list[User])
user_list = user_list_adapter.validate_python([{'name': 'Fred', 'id': '3'}])
print(repr(user_list))
#> [{'name': 'Fred', 'id': 3}]

try:
    user_list_adapter.validate_python(
        [{'name': 'Fred', 'id': 'wrong', 'other': 'no'}]
    )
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
Unchanged.

Sample I (illustrative, NOT copied from a page: the page-reading tool wrote it; run before teaching) — nested model error path, discriminated union, error access. Concepts and field names are from the pages cited in facts 31-38 and 40-42.
```python
from typing import Literal
from pydantic import BaseModel, Field, ValidationError

class Inner(BaseModel):
    count: int

class Outer(BaseModel):
    items: list[Inner]

try:
    Outer(items=[{'count': 1}, {'count': 'x'}])
except ValidationError as e:
    print(e.error_count(), e.errors()[0]['loc'], e.errors()[0]['type'])
```
Expected per fact 31 and 32: location contains `'items', 1, 'count'`. Exact printed output not confirmed.

## 4. Versions (as of 2026-11-26)

- pydantic 2.14.4, released 2026-11-19 (Nov 19, 2026 on PyPI), Python >=3.10; re-opened 2026-11-26. https://pypi.org/project/pydantic/
- Python typing docs: current 3.x docs; `type Mode = Literal[...]` statement syntax appears on the page (needs a recent Python). https://docs.python.org/3/library/typing.html

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Pydantic: Models | https://pydantic.dev/docs/validation/latest/concepts/models/ | BaseModel, validate/dump methods, extra, frozen, strict, ValidationError | 1.1, basic classes | 40 min | Essential |
| Pydantic: Validators | https://pydantic.dev/docs/validation/latest/concepts/validators/ | field_validator, model_validator, modes, raising errors | Models page | 30 min | Essential |
| Pydantic: Validation error types | https://pydantic.dev/docs/validation/latest/errors/validation_errors/ | Error `type` strings and triggers | Models page | 20 min (skim) | Optional |
| Pydantic: Fields | https://pydantic.dev/docs/validation/latest/concepts/fields/ | Field(), constraints, defaults, default_factory | Models page | 20 min | Essential |
| Pydantic: Conversion table | https://pydantic.dev/docs/validation/latest/concepts/conversion_table/ | Lax vs strict conversions | Models page | 15 min | Optional |
| Python docs: typing | https://docs.python.org/3/library/typing.html | Optional, Union, Literal, generics, Annotated; runtime does not enforce hints | basic Python | 30 min (selected sections) | Essential |

Resources added 2026-11-27 (deepening):

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Pydantic: Unions | https://pydantic.dev/docs/validation/latest/concepts/unions/ | smart vs left_to_right, discriminators, Tag, union errors | Models page | 25 min | Essential |
| Pydantic: Error handling | https://pydantic.dev/docs/validation/latest/errors/errors/ | errors(), error_count(), json(), loc, ctx | Models page | 15 min | Essential |
| Pydantic: JSON Schema | https://pydantic.dev/docs/validation/latest/concepts/json_schema/ | title/description/examples, $defs, modes | Fields page | 25 min | Essential |
| Pydantic: Serialization | https://pydantic.dev/docs/validation/latest/concepts/serialization/ | model_dump options, mode='json' | Models page | 20 min | Essential |
| Pydantic: Alias | https://pydantic.dev/docs/validation/latest/concepts/alias/ | alias, validation_alias, serialization_alias, config keys | Fields page | 15 min | Optional |
| Pydantic: Performance | https://pydantic.dev/docs/validation/latest/concepts/performance/ | TypeAdapter reuse, tagged unions, FailFast | Models page | 10 min | Optional |
| Pydantic: Dataclasses | https://pydantic.dev/docs/validation/latest/concepts/dataclasses/ | differences from BaseModel and stdlib dataclasses | Models page | 10 min | Optional |
| Pydantic: mypy plugin | https://pydantic.dev/docs/validation/latest/integrations/dev-tools/mypy/ | plugin config | basic mypy | 10 min | Optional |
| Python docs: dataclasses | https://docs.python.org/3/library/dataclasses.html | no runtime validation, frozen, default_factory | 1.1 | 15 min | Optional |

## 6. Maturity

Established. Type hints are standard Python, and Pydantic v2 is a stable, versioned library (2.14.x) with documented migration from v1. (Judgement based on the version listing; docs do not use the word.)

## 7. Team advice, not from the docs

- Teach the contrast first: a plain annotated class accepts anything; show that `x: int = "hello"` runs with no error, then show Pydantic rejecting it.
- Warn learners that lax coercion can hide bad data (`"123"` becomes 123); show strict mode (fact 28 for the exact switches) as the tool for boundaries where silent conversion is unwanted.
- Catch `ValidationError` at the system edge and use its error list for a clear message; this feeds later topics (2.3 structured output, 5.3 MCP input validation).
- Prove rejection in tests with the try/except plus `assert` pattern (1.1 teaches only assert, collection and exit codes). `pytest.raises(ValidationError)` is an optional next step; no pytest docs page was opened in this run, so it has no source here.
- Recommend `extra='forbid'` for tool-input models so typos in field names fail loudly.
- Suggested exercise model: an order or ticket with a `Literal` status, a `Field(gt=0)` quantity, and one `field_validator`.

### Team advice additions (added 2026-11, deepening)

- Use a discriminated union (`Literal` tag plus `Field(discriminator=...)`) for tool calls and message content blocks: errors stay scoped to one member. This is my judgement (the audit also marks it as judgement); the Pydantic pages only say discriminated unions are more performant and predictable.
- Add `description=` on every field of a model whose schema goes to an LLM; this is my advice, the JSON Schema page only says the parameter feeds the schema.
- Pick the tool by job: `BaseModel` for untrusted input at boundaries; stdlib `dataclass` for internal plain data (no validation); `TypedDict` for typed dicts you do not validate yourself; `NamedTuple` for small immutable records. This decision rule is mine, built from facts 62-70.
- Treat `model_construct` and `model_copy(update=...)` as validation bypasses; never use them on external input.
- Use `SecretStr` for API keys in config models, call `get_secret_value()` only at the point of use, and tie this to topic 1.6.

## 8. Could not verify

Added 2026-11-27 (deepening):
- Install commands and versions for mypy and pyright (no page opened); pyright config for Pydantic not opened. The pyright comparison page was read via GitHub, not the microsoft.github.io page (that page returned only a title).
- Exact printed output of Sample I and of the nested-model error text (the `items.1.count` path is an inference, not shown on the Models page; see fact 31).
- (Re-checked 2026-11-27 on the Validators page) Not stated by any page opened: (a) that an error raised in an `after` model validator has an empty `loc` `()`; (b) that an `after` model validator does not run once a field has failed. The page only says after validators "run after the whole model has been validated". Lab Step 17 and solution C.3/D should say "we expect; record what you see".
- Order of `model_post_init` relative to model validators: the Models page says only "after the model is instantiated and all field validators are applied".
- Discriminated union JSON Schema output (`oneOf` plus `discriminator` mapping): the JSON Schema page did not cover it, so not verified.
- `round_trip` in `model_dump`, `exclude_defaults`/`exclude_none` examples: page gives descriptions without output or no coverage.
- `populate_by_name`: the alias page documents `validate_by_name` instead; older name not verified.
- `PydanticCustomError` signature on an API page (only the example was read).
- Enum lax vs strict behaviour, str-Enum specifics, and `StrEnum`: page does not state it.
- msgspec docs site (jcristharif.com) returned 404 for the pages tried; only the GitHub README was read. attrs `why` page read; dataclass-vs-attrs-vs-msgspec benchmarks not verified.
- `Field` constraint `ge`/`le`/`min_length`/`pattern` are now confirmed by name on the API page (signature lines), but no usage examples were read; the older bullet below is superseded.
- Pydantic version not re-checked on 2026-11-27 (2.14.4 as of 2026-11-26).

Earlier items:

- Exact message text for `missing`, `int_parsing`, `literal_error`, `extra_forbidden` (validation_errors page gave type names and triggers only). Lesson writers should run the code and copy real output.
- Character-for-character body of the `is_even` example (import line and error text are confirmed; body in Sample C is reconstructed). Full `model_validator` example code not read verbatim.
- Real error message when `model_validate` is given a JSON string (page only says it accepts a dict or model instance); run it and record the output.
- A pytest docs page for `pytest.raises` was not opened.
- `Field` constraints `ge`, `le`, `min_length`, `pattern` by name on the fields page.
- The `TypedDict` definition section (typing page cut off past 100000 chars; offset not read).
- Whether mypy/pyright are needed: no type-checker docs opened.
- Contents of lessons/01-foundations/1.1 (no lesson.md exists yet); relied on the TOPICS.md row.
