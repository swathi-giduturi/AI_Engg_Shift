Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.2 Guided lab — an order model, one rule at a time

**What you build:** the lesson's `Order` model, grown from a plain class that checks nothing into a model that rejects bad input, reports it clearly at the edge, and has tests that prove each rule. Along the way you break it on purpose five times, so that you recognise each failure later.

**Time:** about 60 to 75 minutes for steps 0 to 13, and about 90 minutes more for steps 14 to 21 (added 2026-11, deepening).

**Code quality:** learning prototype, not production.

**Cost:** none. No API key, no account, no network call after the install. No environment variables are needed for this topic.

**Keep a notes file.** Several steps ask you to copy real output into your notes. Error wording can change between Pydantic versions, so your own run is the record.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. Pydantic needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder with a virtual environment, as in topic 1.1. A folder named `work/` inside this topic folder is fine. (You may reuse your 1.1 project and its environment instead. Then skip the two `venv` lines and only activate.)

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   which python
   ```

3. Install Pydantic and pytest. The Pydantic page writes `pip install pydantic`. The form below is the same command in the style topic 1.1 taught.

   ```bash
   python3 -m pip install pydantic
   python3 -m pip install -U pytest
   python3 -m pip freeze
   ```

4. Environment variables: none to set.

**You should see:** a Python version of 3.10 or higher. `which python` prints a path ending in `.venv/bin/python`. The `freeze` list includes a line starting `pydantic==2.` (2.14.4 at the time of writing) and a line starting `pytest==`. Other names appear too, because Pydantic has its own dependencies.

**Why:** everything in this lab runs inside the environment, so the packages land in its `site-packages` folder and not in the system Python. If `which python` shows another path, stop and activate again before you install anything.

---

## Step 1 — Prove that a type hint checks nothing

**Do this.** Create `hints_demo.py`:

```python
class PlainOrder:
    quantity: int = "hello"   # the hint says int, the value is a str


def double(quantity: int) -> int:
    return quantity * 2


print(PlainOrder.quantity)
print(double("ab"))
```

Run it:

```bash
python hints_demo.py
```

**You should see:** two lines, `hello` and `abab`. No error.

**Why:** Python does not enforce type hints when the program runs. The hint `int` is a label for other tools to read: type checkers, IDEs and linters. `double("ab")` is worse than a crash. It returns a wrong answer and carries on. This is common mistake 1 in the lesson. Hints describe. They do not check.

---

## Step 2 — A first model, and coercion

**Do this.** Create `user_demo.py`:

```python
from pydantic import BaseModel, ValidationError


class User(BaseModel):
    id: int
    name: str = 'Jane Doe'


user = User(id='123')
print(repr(user.id), type(user.id))
print(user.name)
assert user.id == 123
assert isinstance(user.id, int)
```

Run it:

```bash
python user_demo.py
```

**You should see:** `123 <class 'int'>` on the first line and `Jane Doe` on the second. No error from the two `assert` lines.

**Why:** `User` inherits from `BaseModel`, so Pydantic reads the hints and enforces them when the instance is created. You passed the string `'123'`. In lax mode, the default, Pydantic converts input when its conversion table allows it, and `'123'` is allowed for an `int` field. That is coercion. `name` has a default, so you could leave it out. `id` has none, so you had to supply it.

---

## Step 3 — Read your first `ValidationError`

**Do this.** Add these lines to the end of `user_demo.py` and run it again.

```python
try:
    User.model_validate_json('{"id": 123, "name": 123}')
except ValidationError as e:
    print(e)
```

**You should see**, after the two earlier lines:

```text
1 validation error for User
name
  Input should be a valid string [type=string_type, input_value=123, input_type=int]
```

A last line with a link to the Pydantic docs may follow. Do not worry whether it is there or not.

**Why:** `model_validate_json` is the door for a JSON string. The JSON holds the number 123 for `name`, and a number is not valid input for a `str` field. Read the report in three parts:

- Line 1: how many faults, and in which model.
- Line 2: the location, here the field `name`.
- Line 3: the message, then the error type (`type=`), the rejected input (`input_value=`) and that input's type (`input_type=`).

Notice the asymmetry. The string `'123'` was converted to an `int` in step 2. The number 123 is not converted to a `str` here. Lax mode converts only what the conversion table allows.

---

## Step 4 — The `Order` model, and five kinds of bad input

**Do this.** Create `order_lab.py`:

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
print('======')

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

Run it:

```bash
python order_lab.py
```

**You should see:** first the dict `{'id': 7, 'item': 'pen', 'quantity': 2, 'status': 'new'}`. Then five reports, each starting `1 validation error for Order` and separated by `---`. In order, the `type=` values should be `missing`, `int_parsing`, `greater_than`, `literal_error` and `extra_forbidden`. The locations should be `id`, `id`, `quantity`, `status` and `qty`.

For the `greater_than` report, expect the message `Input should be greater than 0`. The docs show the same message with 10 for a `Field(gt=10)` field.

**Copy the other four messages into your notes.** Run it and record what you see.

**Why:** each bad input breaks exactly one rule.

- `id` has no default, so leaving it out is `missing`.
- `'seven'` cannot be parsed as an `int`. Compare with `'7'` in the good input, which was converted.
- `Field(gt=0)` is a constraint: a rule about the value, beyond its type. 0 is not greater than 0.
- `Literal[...]` allows only the listed values.
- `extra='forbid'` turns an unknown key into an error.

The `try` / `except` inside the loop lets the script carry on after each rejection.

---

## Step 5 — Break it: let a typo slip through

**Do this.** In `order_lab.py`, comment out the `model_config` line:

```python
    # model_config = ConfigDict(extra='forbid')
```

Add these two lines at the very end of the file, then run it.

```python
print('======')
print(Order.model_validate({'id': 7, 'item': 'pen', 'quantity': 2, 'statsu': 'paid'}).model_dump())
```

**You should see:** only four reports now. The `qty` input no longer produces one. The last line is `{'id': 7, 'item': 'pen', 'quantity': 2, 'status': 'new'}`.

**Why:** the default for `extra` is `'ignore'`, which silently drops unknown input. The caller wrote `statsu` and meant `status: 'paid'`. The typo vanished, the default `'new'` was used, and nobody was told. This is common mistake 4. It is the reason to use `extra='forbid'` on any model that describes a tool's input.

**Now undo it.** Remove the `#` so that `model_config` is active again. Run the script. The fifth report is back, and the last line is now a traceback ending in a `ValidationError` with `type=extra_forbidden` for `statsu`. That traceback is the uncaught error. Delete the two lines you added in this step before you go on.

---

## Step 6 — `X | None` is not "may be left out"

**Do this.** Add one field to `Order`, below `status`:

```python
    note: str | None
```

Run the script.

**You should see:** a traceback at the `good = ...` line, ending in a `ValidationError` for `Order` with location `note` and `type=missing`.

**Why:** `str | None` (the same as `Optional[str]`) means "the value may be `None`". It does not mean "you may leave this out". A field may be left out only when it has a default. This is common mistake 2.

**Fix it.** Change the line to:

```python
    note: str | None = None
```

Run again. The good dict now ends with `'note': None`, and the five reports are back. Those are two separate ideas in one line: the hint says `None` is an allowed value, and the default says what to use when nothing is given.

---

## Step 7 — Find the edge of lax mode

**Do this.** Add these lines at the end of `order_lab.py` and run it.

```python
print('======')
for quantity in [3.0, '3', 3.5]:
    try:
        order = Order.model_validate({'id': 7, 'item': 'pen', 'quantity': quantity})
        print(repr(quantity), '-> accepted as', repr(order.quantity))
    except ValidationError as e:
        print(repr(quantity), '-> rejected')
        print(e)
```

**You should see:** `3.0 -> accepted as 3`, then `'3' -> accepted as 3`, then `3.5 -> rejected` followed by a report for `quantity`.

**Copy the `type=` of the 3.5 report into your notes.**

**Why:** in lax mode an `int` field accepts `'123'` and `3.0`, and rejects `3.5`, because 3.5 cannot become a whole number without losing something. Ask yourself whether `'3'` should be accepted here. For input typed into a form, where numbers arrive as text, yes. At a boundary where a string in a number field means the sender has a bug, no. Strict mode exists for that second case. This is common mistake 3: the conversion is the default, not a bug.

**Now switch strict mode on.** The Strict mode page shows these switches: per call, per field, per model, and the `Strict()` / `StrictInt` aliases at field level. We group them as four here; the grouping is ours, not the page's (the page shows three top-level approaches). Use the per-call way. Add these lines at the end and run.

```python
print('======')
try:
    Order.model_validate({'id': 7, 'item': 'pen', 'quantity': '3'}, strict=True)
except ValidationError as e:
    print(e)
```

**You should see:** one report for `quantity` with a message like `Input should be a valid integer` and `type=int_type`, `input_value='3'`, `input_type=str`. The docs show this form for `'42'` given to an int field. Record your real output.

**Why:** with `strict=True`, only input that matches the field type is accepted, so the string `'3'` is refused where lax mode converted it. The same `strict=True` is also accepted on a field (`Field(strict=True)`) and on a model (`ConfigDict(strict=True)`). Source: the Strict mode page.

---

## Step 8 — Many faults, one error

**Do this.** Add these lines at the end and run.

```python
print('======')
try:
    Order.model_validate({'id': 'seven', 'quantity': 0, 'status': 'lost', 'qty': 3})
except ValidationError as e:
    print(e)
```

**You should see:** one report. Its first line says there are 5 validation errors for `Order`. Under it are five entries: `id` (`int_parsing`), `item` (`missing`), `quantity` (`greater_than`), `status` (`literal_error`) and `qty` (`extra_forbidden`).

**Why:** Pydantic raises one `ValidationError` however many faults there are, and the report lists each one with its location, message, type and rejected input. This matters to whoever sent the data. They can fix everything in one round and are not told about one fault at a time.

---

## Step 9 — A field validator

A type and a constraint cannot say "the item must not be blank". `'   '` is a perfectly valid `str`. A field validator can say it.

The pattern below follows the example on the Pydantic Validators page (listed in `resources.md`), which imports `field_validator` from `pydantic`.

**Do this.** Change the import line at the top of `order_lab.py`:

```python
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
```

Add the validator inside `Order`, below the `note` field:

```python
    @field_validator('item', mode='after')
    @classmethod
    def item_not_blank(cls, value):
        if value.strip() == '':
            raise ValueError('item must not be blank')
        return value
```

Add these lines at the end of the file and run.

```python
print('======')
try:
    Order.model_validate({'id': 7, 'item': '   ', 'quantity': 2})
except ValidationError as e:
    print(e)
```

**You should see:** one report for `Order` with location `item`. The message should read like `Value error, item must not be blank [type=value_error, input_value='   ', input_type=str]`. The docs show the same `Value error, ...` form for their `is_even` example. Copy your full message into your notes.

**Why:**

- `@field_validator('item', mode='after')` attaches the function to `item`. `after` means it runs once Pydantic has already checked that the value is a `str`, so `value.strip()` is safe.
- `@classmethod` goes directly below it. The docs' examples place `@field_validator` above `@classmethod`; follow that order. (The docs do not state a rule about the order, so this is copying their pattern, not a requirement we can cite.)
- `raise ValueError(...)` rejects the value. Pydantic turns it into a validation error, so the caller still catches one `ValidationError`.
- `return value` hands the value back. An `after` validator must return it.

---

## Step 10 — Break it: forget the `return`

**Do this.** Comment out the last line of the validator:

```python
        # return value
```

Add this line at the end of the file and run.

```python
print(repr(Order.model_validate({'id': 7, 'item': 'pen', 'quantity': 2}).item))
```

**We expect:** `None` printed, and `'item': None` in the very first line of output (the good dict from step 4). This is inferred from Python behaviour (a function with no `return` gives back `None`), not from the Pydantic docs, which do not say what a missing `return` in an `after` validator produces. Record what you actually see.

**Why:** a Python function that ends without `return` gives back `None`. An `after` validator must return the value, because what it returns is what the field ends up holding. Notice that no error is raised. A field typed `str` now holds `None`, and the fault will show up somewhere far away. This is common mistake 5.

**Undo it.** Restore `return value`, delete the line you added, and run once more to confirm `'item': 'pen'` is back.

---

## Step 11 — Catch the error at the edge

So far the script either crashes with a traceback or prints inside a loop. A real program has one place where outside data enters. That place catches the error and reports it.

**Do this.** Create a new file `orders.py`. It holds the model and one function, and nothing that runs on import.

```python
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator


class Order(BaseModel):
    model_config = ConfigDict(extra='forbid')
    id: int
    item: str
    quantity: int = Field(gt=0)
    status: Literal['new', 'paid', 'shipped'] = 'new'
    note: str | None = None

    @field_validator('item', mode='after')
    @classmethod
    def item_not_blank(cls, value):
        if value.strip() == '':
            raise ValueError('item must not be blank')
        return value


def load_order(text: str) -> Order | None:
    """The edge: a JSON string comes in, an Order or None goes out."""
    try:
        return Order.model_validate_json(text)
    except ValidationError as e:
        print('order rejected:')
        print(e)
        return None
```

Create `run_orders.py`:

```python
from orders import load_order

order = load_order('{"id": 7, "item": "pen", "quantity": 2}')
print(order)
if order is not None:
    print(order.model_dump())
    print(order.model_dump_json())

print('======')
print(load_order('{"id": 7, "item": "pen", "quantity": 0, "colour": "red"}'))
```

Run it:

```bash
python run_orders.py
```

**You should see:** the order printed (note the form a model takes when printed), then a dict, then a JSON string with the same five fields. After `======`: the line `order rejected:`, a report with 2 validation errors (`quantity` with `greater_than`, `colour` with `extra_forbidden`), and finally `None`. No traceback anywhere.

**Why:** `load_order` is the one door. Inside it, a `ValidationError` becomes a clear message. Outside it, the rest of the program gets either a valid `Order` instance or `None`, and never a raw dict it has to distrust. `model_dump()` returns a dict and `model_dump_json()` returns a JSON string, for sending the data back out. Notice the type hints on `load_order` itself: `text: str` and `-> Order | None`. Python will not enforce them, but they tell the next reader, and their editor, what goes in and what comes out.

---

## Step 12 — Break it: the wrong door

**Do this.** In `orders.py`, change `model_validate_json` to `model_validate` and run `python run_orders.py`.

**We expect:** both inputs to be rejected, including the good one. This is inferred from what `model_validate` accepts (a dict or a model instance), not from the docs. The lesson cannot confirm the error type or message for the wrong-door case, so do not match your output against any text here. Copy the message and `type=` of each report into your notes and record what you actually see.

**Why:** `model_validate` takes a dict or a model instance. You handed it a string of JSON text, which is neither, so we expect it to fail. For a JSON string or bytes, the door is `model_validate_json`. This is common mistake 9. The clue is that even correct input fails.

**Undo it.** Change it back to `model_validate_json` and run again to confirm the good order loads.

---

## Step 13 — Prove each rule with a test

A rule that no test exercises is an unproven rule.

Topic 1.1 taught `assert`, test collection and exit codes. So this lab uses a small helper built only from things you already know: `try`, `except` and `assert`.

**Do this.** Create `test_orders.py`:

```python
from pydantic import ValidationError

from orders import Order

GOOD = {'id': 7, 'item': 'pen', 'quantity': 2}


def error_text(data):
    """Return the validation report as text, or '' if the input was accepted."""
    try:
        Order.model_validate(data)
    except ValidationError as e:
        return str(e)
    return ''


def test_good_order_is_accepted():
    order = Order.model_validate(GOOD)
    assert order.quantity == 2
    assert order.status == 'new'
    assert order.note is None


def test_zero_quantity_is_rejected():
    report = error_text({'id': 7, 'item': 'pen', 'quantity': 0})
    assert 'type=greater_than' in report


def test_unknown_field_is_rejected():
    report = error_text({'id': 7, 'item': 'pen', 'quantity': 2, 'qty': 3})
    assert 'type=extra_forbidden' in report


def test_blank_item_is_rejected():
    report = error_text({'id': 7, 'item': '   ', 'quantity': 2})
    assert 'item must not be blank' in report
```

Run it from the `work/` folder:

```bash
python -m pytest
```

**You should see:** 4 tests collected and all 4 passing.

**Why:** `str(e)` gives the same text that `print(e)` showed you. Each rejection test checks two things at once: that the input was rejected (an accepted input gives `''`, and the `assert` fails) and that it was rejected for the right reason (the `type=` or your own message). A test that only checks "some error happened" would still pass if the input failed for a different reason, such as a typo in the test data.

**Break it on purpose.** In `orders.py`, change `Field(gt=0)` to `Field(gt=-1)` and run `python -m pytest` again. Expect one failure: `test_zero_quantity_is_rejected`, with an `E` line showing that `'type=greater_than'` was not found in `''`. The test caught a weakened rule. Change it back to `gt=0` and run again until all 4 pass.

**Optional next step:** pytest has a built-in tool for this, `pytest.raises`. It is not covered in `resources.md`, so look it up in the pytest docs and rewrite one test with it. The helper above is enough for this topic.

---

## Steps 14 to 21 — deeper material (added 2026-11, deepening)

Steps 14 to 21 cover lesson sections 3.8 to 3.17 and example Parts 4 to 10. They are separate small scripts. Each one is named `deep_*.py` so that `python -m pytest` does not collect them. Run them from your `work/` folder with the virtual environment active.

**Cost:** none. No API key, no network. The one environment variable used (step 19) is optional and holds a fake value.

**About the expected output.** Several lines below are marked "we expect". The lesson's sources (resources.md section 8) did not confirm those exact error type names or printed forms, and nothing here was run by the content team. Your own output is the record. Where it differs, copy yours into your notes and trust it. `typing_extensions`, which two of the scripts import, is installed together with Pydantic.

---

## Step 14 — Nested models and errors as data (added 2026-11, deepening)

**Do this.** Create `deep_nested.py`:

```python
from pydantic import BaseModel, ValidationError


class Inner(BaseModel):
    count: int


class Outer(BaseModel):
    items: list[Inner]


def dotted(loc):
    """Turn ('items', 1, 'count') into 'items[1].count'. My helper, not from the docs."""
    path = ''
    for part in loc:
        if isinstance(part, int):
            path += f'[{part}]'
        else:
            path += f'.{part}' if path else str(part)
    return path


print(Outer(items=[{'count': '2'}]).model_dump())

try:
    Outer(items=[{'count': 1}, {'count': 'x'}])
except ValidationError as e:
    print(e)
    print(e.error_count())
    for err in e.errors(include_url=False):
        print(err['loc'], err['type'], err['input'])
        print(dotted(err['loc']))
    print(sorted(e.errors(include_url=False, include_input=False)[0]))
    try:
        '.'.join(e.errors()[0]['loc'])
    except TypeError as t:
        print('TypeError:', t)
```

Run `python deep_nested.py`.

**We expect (inferred; not shown on any page for the `items.1.count` line and the `TypeError` line), in this order:**

```text
{'items': [{'count': 2}]}
1 validation error for Outer
items.1.count
  Input should be a valid integer, unable to parse string as an integer [type=int_parsing, input_value='x', input_type=str]
1
('items', 1, 'count') int_parsing x
items[1].count
['loc', 'msg', 'type']
TypeError: sequence item 1: expected str instance, int found
```

A "For further information visit ..." line may follow the report. Do not worry about it.

Which lines are inferred: the `items.1.count` path line in the report is our inference from how `loc` is built (lesson section 10, "Could not be verified"). The `TypeError: sequence item 1: ...` wording is ordinary Python behaviour that no Pydantic source states. The `loc` tuple and the `error_count` come from the docs' `errors()` description. Your own output is the record.

**Why:**

- The nested dict `{'count': '2'}` was coerced into an `Inner`, and `model_dump()` turned it back into a dict, recursively.
- Pydantic validated the outer model, then each nested value. The fault sits in list item 1, field `count`, so `loc` is `items`, `1`, `count`. The printed report joins it with dots. The same path appears as the first line of the fault in the report.
- `e.errors()` gives each fault as a dict. You read `loc`, `type` and `input` as data. `include_input=False` and `include_url=False` remove keys, which leaves `type`, `loc` and `msg`. Use `include_input=False` when the rejected input might hold something private.
- The last two lines are common mistake 15: `loc` holds ints (list indexes), so joining it as strings fails. Convert each part with `str(...)`, or use a helper like `dotted`.

**Record in your notes:** the real first line of your `TypeError` if it differs. The docs show `loc` as a list; the printed form you get is the true one.

---

## Step 15 — Discriminated unions and union modes (added 2026-11, deepening)

**Do this.** Create `deep_union.py`:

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


class PlainCall(BaseModel):
    call: SearchCall | CalcCall            # no discriminator


def summary(model, data):
    try:
        model.model_validate(data)
    except ValidationError as e:
        return e.error_count(), [(x['loc'], x['type']) for x in e.errors()]


print(ToolCall.model_validate({'call': {'kind': 'calc', 'expression': '2+2'}}))
print(summary(ToolCall, {'call': {'kind': 'email'}}))
print(summary(ToolCall, {'call': {'kind': 'search'}}))
print(summary(PlainCall, {'call': {'kind': 'email'}}))


class Smart(BaseModel):
    v: int | str


class Ordered(BaseModel):
    v: int | str = Field(union_mode='left_to_right')


print(repr(Smart(v='456').v), repr(Ordered(v='456').v))
```

Run `python deep_union.py`.

**You should see:**

```text
call=CalcCall(kind='calc', expression='2+2')
(1, [(('call',), 'union_tag_invalid')])
(1, [(('call', 'search', 'query'), 'missing')])
(4, [...])
'456' 456
```

For the fourth line we expect 4 faults, two per member (`kind` wrong and the member's own field missing), with paths that name each member. The count and paths are not in the sources, so record yours. The point is that it is more than 1.

**Why:**

- With `Field(discriminator='kind')`, Pydantic reads the tag first and validates only the matching member. An unknown tag gives `union_tag_invalid`. A known tag with a missing field gives an error scoped to that member, like the docs' `pet.dog.barks`.
- A plain union tries every member, so one bad tool call produces an error for every member (common mistake 13).
- `smart` (the default) kept `'456'` as a `str`, which is our reading of the exactness tiebreak. `left_to_right` took the first member that succeeded, `int`, so you got `456`. That is common mistake 12: the union picked a member you may not have meant, and the docs say the `smart` algorithm may change between minor releases.

**Try next:** send `{'call': {}}` to `ToolCall` and record the error type. The lesson does not state it.

---

## Step 16 — Enum versus Literal, and more constraints (added 2026-11, deepening)

**Do this.** Create `deep_fields.py`:

```python
from enum import Enum
from typing import Annotated, Literal

from pydantic import BaseModel, Field, ValidationError


def faults(model, data):
    try:
        model.model_validate(data)
    except ValidationError as e:
        return [(x['loc'], x['type']) for x in e.errors()]
    return 'accepted'


class Color(str, Enum):
    red = 'red'
    blue = 'blue'


class Paint(BaseModel):
    color: Color
    shade: Literal['red', 'blue']


class Num(BaseModel):
    n: Literal[1, 2]


paint = Paint(color='red', shade='red')
print(repr(paint.color), repr(paint.shade))
print(Paint(color=Color.blue, shade='blue').model_dump(mode='json'))
print(faults(Paint, {'color': 'green', 'shade': 'red'}))
print(faults(Paint, {'color': 'red', 'shade': 'green'}))
print(faults(Num, {'n': '1'}))
print(faults(Num, {'n': 1}))
print('lax enum:', faults(Paint, {'color': 'red', 'shade': 'red'}))   # lax first
try:
    Paint.model_validate({'color': 'red', 'shade': 'red'}, strict=True)
    print('strict enum: accepted')
except ValidationError as e:
    print('strict enum:', [(x['loc'], x['type']) for x in e.errors()])


class Item(BaseModel):
    qty: int = Field(default=1, ge=1, le=10)
    name: str = Field(default='abc', min_length=3)
    code: str = Field(default='AB-1', pattern=r'^[A-Z]{2}-\d$')
    nums: list[Annotated[int, Field(gt=0)]] = []


for data in ({}, {'qty': 0}, {'qty': 11}, {'qty': 10}, {'name': 'ab'},
             {'code': 'ab-1'}, {'nums': [-1, 2]}):
    print(data, '->', faults(Item, data))
```

Run `python deep_fields.py`.

**We expect (inferred; not shown on any page for the `Color(str, Enum)` lines, because how a str-based enum behaves was not verified), for the `Paint` and `Num` lines:**

```text
<Color.red: 'red'> 'red'
{'color': 'blue', 'shade': 'blue'}
[(('color',), 'enum')]
[(('shade',), 'literal_error')]
[(('n',), 'literal_error')]
accepted
lax enum: accepted
```

The next line starts `strict enum:`. **We do not know what it shows**, because the lesson could not verify how strict mode treats an `Enum` field (section 3.11). Record exactly what you see.

For the `Item` loop we expect: `{}` and the boundary `{'qty': 10}` accepted; the others rejected, each with the location named. Our unverified expectation for the `type=` strings, in the order `ge`, `le`, `min_length`, `pattern`, list item: `greater_than_equal`, `less_than_equal`, `string_too_short`, `string_pattern_mismatch`, and `greater_than` at location `('nums', 0)`. Only `greater_than` and the location style are in the docs. Copy the four others as you see them.

**Why:**

- An `Enum` accepts a member or a matching value, and in JSON mode it dumps as the value. Its error type is `enum`. A `Literal` is checked in strict style, so `'1'` is not `1` (common mistake 20).
- `ge` and `le` are the inclusive versions of `gt` and `lt`, which is why `qty=10` passed and `qty=11` failed. `min_length` works on text, `pattern` takes a regular expression.
- `list[Annotated[int, Field(gt=0)]]` puts the rule on each item, so the path includes the index.

---

## Step 17 — Model validators, custom errors, reusable and wrap validators (added 2026-11, deepening)

**Do this.** Create `deep_validators.py`:

```python
from typing import Annotated, Any

from pydantic import (AfterValidator, BaseModel, BeforeValidator, ValidationError,
                      ValidationInfo, ValidatorFunctionWrapHandler, WrapValidator,
                      field_validator, model_validator, Field)
from pydantic_core import PydanticCustomError
from typing_extensions import Self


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


def faults(**data):
    try:
        Signup(**data)
    except ValidationError as e:
        return [(x['loc'], x['type']) for x in e.errors()], e.errors()[0]['msg']


print(Signup(username='ann', password='a', password_repeat='a', tags=2).tags)
print(faults(username=' ', password='a', password_repeat='a'))
print(faults(username='ann', password='a', password_repeat='b'))
print(faults(username='ann', password='a', password_repeat='a', tags='str'))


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


class Msg(BaseModel):
    text: str

    @field_validator('text', mode='after')
    @classmethod
    def no_stopword(cls, value: str, info: ValidationInfo) -> str:
        if value in (info.context or {}).get('stopwords', []):
            raise ValueError('stopword not allowed')
        return value


print('accepted:', Msg(text='the').text)
try:
    Msg.model_validate({'text': 'the'}, context={'stopwords': ['the']})
except ValidationError as e:
    print('rejected:', [(x['loc'], x['type']) for x in e.errors()])
```

Run `python deep_validators.py`.

**You should see:**

```text
[2]
([(('username',), 'blank_text')], 'text must not be blank')
([(<location?>, 'value_error')], 'Value error, Passwords do not match')
([(('tags', 0), 'int_parsing')], 'Input should be a valid integer, unable to parse string as an integer')
abcde
accepted: the
rejected: [(('text',), 'value_error')]
```

The third line is partly our expectation. We expect the `Value error` message with `type` `value_error` (the lesson shows that for a `ValueError`), but we could not verify the `loc` of an `after` model validator error. `<location?>` stands for what you see. Our guess is an empty `()`. Record it.

If the `Note` line prints an error instead of `abcde`, check it against the Validators page. That page shows `Annotated[str, Field(max_length=5), WrapValidator(truncate)]` and `from pydantic import ValidatorFunctionWrapHandler`.

**Why:**

- `PydanticCustomError(error_type, message_template, context)` sets your own `type`, so calling code branches on `blank_text`, not on message text (common mistake 17). The `{field}` in the template is filled from the context dict.
- `NonBlank` is one rule written once as `Annotated[str, AfterValidator(...)]` and reusable as a type in any model.
- `BeforeValidator(ensure_list)` sees the raw input, so `tags=2` becomes `[2]`. With `tags='str'` the list wrapper makes the fault land at item 0 of `tags`.
- The `after` model validator is an instance method and sees every field, so it can compare two. It belongs to the model and not to one field, so we expect its fault to have an empty location, but this is not confirmed in the docs. Record what you saw. We also expect it not to run when a single field has already failed, which is also unconfirmed. To test it, call `faults(username=' ', password='a', password_repeat='b')` and see whether you get one fault or two.
- The wrap validator runs the handler inside `try` and retries with shortened input. Wrap validators are slower, so use them only when you need code both before and after validation.
- `info.context` is filled only when you call `model_validate(..., context=...)`. A direct `Msg(text='the')` has no context, so it was accepted.

---

## Step 18 — JSON Schema, aliases and serialization (added 2026-11, deepening)

**Do this.** Create `deep_schema.py`:

```python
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


schema = Ticket.model_json_schema()
print(schema['description'])
print(schema['properties']['title']['description'], schema['properties']['title']['examples'])
print(schema['properties']['note']['anyOf'])
print(schema['required'])

t = Ticket.model_validate({'title': 'Printer jams', 'uid': '5'})
print(t.model_dump())
print(t.model_dump(by_alias=True, exclude_none=True))
print(t.model_dump(exclude_unset=True))
print(t.model_dump_json())


class Box(BaseModel):
    size: tuple[int, int]


b = Box(size=(1, 2))
print(b.model_dump(), b.model_dump(mode='json'))


class User(BaseModel):
    username: str
    password: str


class Account(BaseModel):
    user: User
    balance: int


a = Account(user={'username': 'ann', 'password': 'not-a-real-password'}, balance=5)
print(a.model_dump(exclude={'user': {'password'}}))
print(a.model_dump(include={'balance'}))
```

Run `python deep_schema.py`.

**You should see:**

```text
A support ticket.
Short summary ['Printer jams']
[{'type': 'string'}, {'type': 'null'}]
['title']
{'title': 'Printer jams', 'priority': 'low', 'note': None, 'user_id': 5}
{'title': 'Printer jams', 'priority': 'low', 'userId': 5}
{'title': 'Printer jams', 'user_id': 5}
{"title":"Printer jams","priority":"low","note":null,"user_id":5}
{'size': (1, 2)} {'size': [1, 2]}
{'user': {'username': 'ann'}, 'balance': 5}
{'balance': 5}
```

The seventh line (the `exclude_unset` line) is our reading. The docs do not say whether a field that arrived through the alias `uid` counts as set. If your line also lacks `user_id`, record that.

**Why:**

- The class docstring became the schema `description`. `description=` and `examples=` went into the field's schema. This is how you tell an LLM what a field means, so give every field of a tool's input model a description. Print the schema before you send it.
- `str | None` emitted `anyOf` with `{'type': 'null'}`. `required` lists only `title`, because every other field has a default.
- `AliasChoices('user_id', 'uid')` accepted the input name `uid`. `serialization_alias='userId'` changed the key only when you dumped with `by_alias=True`. Aliases for validation default on, aliases for dumping default off.
- `exclude_none` dropped `note`. `exclude_unset` dropped fields you did not give. `mode='json'` turned the tuple into a list, which is what a JSON encoder needs (common mistake 24).
- `exclude` takes a nested dict to remove one inner field, here the password. `include` keeps only what you list.

**Not covered by any source:** the JSON Schema that Pydantic emits for a discriminated union. Print `ToolCall.model_json_schema()` from step 15 and read it yourself. Record what you see, but do not rely on it for a provider's tool schema without checking that provider's docs.

---

## Step 19 — Skipping validation, frozen, computed fields and secrets (added 2026-11, deepening)

**Do this.** Optional first step: if you want to try the environment variable, run `export DEMO_API_KEY=sk-demo-not-real` in your terminal. Do not use a real key. If you skip it, the script uses the same fake value as its fallback. Create `deep_bypass.py`:

```python
import os

from pydantic import (BaseModel, ConfigDict, SecretStr, ValidationError,
                      computed_field)


class Rectangle(BaseModel):
    width: int
    length: int

    @computed_field
    @property
    def area(self) -> int:
        return self.width * self.length


class Settings(BaseModel):
    api_key: SecretStr


class Pt(BaseModel):
    model_config = ConfigDict(frozen=True)
    x: int
    tags: dict[str, int] = {}


r = Rectangle(width=3, length=2)
print(r.model_dump())
copy = r.model_copy(update={'width': 'ten'})      # update is NOT validated
print(repr(copy.width))
raw = Rectangle.model_construct(width='a', length='b')   # NO validation
print(repr(raw.width))
print(list(Rectangle.model_fields))

s = Settings(api_key=os.environ.get('DEMO_API_KEY', 'sk-demo-not-real'))
print(s, s.api_key.get_secret_value())
print(s.model_dump_json())

p = Pt(x=1)
try:
    p.x = 2
except ValidationError as e:
    print(e.errors()[0]['msg'])
p.tags['a'] = 1
print(p.tags, Pt(x=2).tags)
```

Run `python deep_bypass.py`.

**You should see:**

```text
{'width': 3, 'length': 2, 'area': 6}
'ten'
'a'
['width', 'length']
api_key=SecretStr('**********') sk-demo-not-real
{"api_key":"**********"}
Instance is frozen
{'a': 1} {}
```

**Why:**

- `@computed_field` above `@property` puts `area` in the dump. (The lesson says this decorator order is its reading of the usual pattern, so this run confirms it.)
- `model_copy(update=...)` and `model_construct(...)` put `'ten'` and `'a'` into `int` fields with no error. They are bypasses (common mistake 18). Use them only on data you already trust, never on outside input.
- `SecretStr` hides the value in `repr`, `str` and JSON output. You get the real value only through `get_secret_value()`, at the point of use. This is display protection, not encryption (common mistake 21).
- `frozen=True` blocked `p.x = 2` but not `p.tags['a'] = 1`: it stops attribute assignment only (common mistake 10). The default `{}` is copied for each instance, so the second `Pt` still has empty `tags`.

---

## Step 20 — `TypeAdapter`, and what stdlib types do not check (added 2026-11, deepening)

**Do this.** Create `deep_adapter.py`:

```python
from dataclasses import dataclass
from typing import NamedTuple

from pydantic import BaseModel, TypeAdapter, ValidationError
from typing_extensions import TypedDict


class User(TypedDict):
    name: str
    id: int


user_list_adapter = TypeAdapter(list[User])          # build once, reuse
user_list = user_list_adapter.validate_python([{'name': 'Fred', 'id': '3'}])
print(repr(user_list))

try:
    user_list_adapter.validate_python([{'name': 'Fred', 'id': 'wrong', 'other': 'no'}])
except ValidationError as e:
    print(e)

print(repr(user_list_adapter.dump_json(user_list)))


@dataclass
class DC:
    x: int


class TD(TypedDict):
    x: int


class NT(NamedTuple):
    x: int


class PM(BaseModel):
    x: int


class Holder(BaseModel):
    dc: DC


print(DC(x='a'), TD(x='a'), NT(x='a'))
try:
    PM(x='a')
except ValidationError as e:
    print(e.errors()[0]['type'])
print(Holder(dc={'x': '5'}))
try:
    Holder(dc={'x': 'a'})
except ValidationError as e:
    print(e.errors()[0]['loc'], e.errors()[0]['type'])
```

Run `python deep_adapter.py`.

**You should see:**

```text
[{'name': 'Fred', 'id': 3}]
1 validation error for list[User]
0.id
  Input should be a valid integer, unable to parse string as an integer [type=int_parsing, input_value='wrong', input_type=str]
b'[{"name":"Fred","id":3}]'
DC(x='a') {'x': 'a'} NT(x='a')
int_parsing
dc=DC(x=5)
('dc', 'x') int_parsing
```

**Why:**

- `TypeAdapter(list[User])` validated a bare list of `TypedDict` with no `BaseModel`. The path starts with the list index (`0.id`) and the title is `list[User]`. `dump_json` returns `bytes`, not `str`. Build the adapter once at module level. A new one inside a hot function is common mistake 23.
- The `other` key was ignored: the default `extra='ignore'` applies to a `TypedDict` here too, as the docs' own sample shows.
- A stdlib dataclass, a `TypedDict` and a `NamedTuple` all accepted `x='a'`. None checks at run time (common mistake 19). `PM`, a `BaseModel`, rejected it.
- A stdlib dataclass used as a field type inside a `BaseModel` does get validated: `'5'` became 5 and `'a'` was rejected, with the path `('dc', 'x')`.

---

## Step 21 — Optional: a static type checker (added 2026-11, deepening)

This step needs `mypy`. The install command is not in this topic's sources, so follow the mypy documentation to install it into your virtual environment. It costs nothing. If you skip it, you lose only the last part of the lesson (section 3.17).

**Do this.** Create `static_demo.py`:

```python
from collections.abc import Sequence
from typing import Any, Callable, Protocol, TypeVar

from pydantic import BaseModel

T = TypeVar('T')


class HasName(Protocol):
    name: str


class Dog:
    name: str = 'Rex'


class PM(BaseModel):
    x: int


def greet(x: HasName) -> str:
    return x.name                      # Dog matches with no inheritance


def first(items: Sequence[T]) -> T:
    return items[0]


def apply(f: Callable[[int], str], n: int) -> str:
    return f(n)


def risky(a: object, b: Any) -> None:
    b.magic()                          # allowed: Any
    a.magic()                          # error: object


greet(Dog())
PM(x='a')                              # runs at run time? see below
```

Create `pyproject.toml` beside it:

```toml
[tool.mypy]
plugins = ['pydantic.mypy']

[tool.pydantic-mypy]
init_typed = false
```

Run `mypy static_demo.py`. Then change `init_typed` to `true` and run it again.

**We expect:** the first run reports one error, on the `a.magic()` line, and none on `b.magic()`. The `PM(x='a')` line is not reported, because with `init_typed` false the plugin types the `__init__` parameters as `Any` (Pydantic coerces). The second run reports that line too. The exact wording of mypy's messages is not in the sources, so record it.

Also notice that `greet(Dog())` raised no complaint, although `Dog` does not inherit from `HasName`. That is structural subtyping with `Protocol`.

**Why:** a static checker reads hints without running the program. Pydantic checks real data while the program runs. They guard different things, and you can use both. The plugin makes mypy understand the generated `__init__` of a model. `pyright` has no plugin mechanism, according to its own docs, and how it handles Pydantic was not read for this lesson. Note that `python static_demo.py` itself would run `PM(x='a')` and raise a `ValidationError` at that line. Mypy can warn you before that, only if `init_typed` is on.

---

## Step 22 — Wrap up

1. Run `python3 -m pip freeze` and put the output in `requirements.txt`, as topic 1.1 taught.
2. Check your notes. You should now hold the real text for: the four messages from step 4, the `type=` for 3.5 from step 7, the strict-mode message from step 7, the validator message from step 9, what a missing `return` produced in step 10, and the wrong-door message from step 12. From steps 14 to 21 also keep: the nested-error report and `loc`, the plain-union error count, what strict mode did to the `Enum` field, the `type=` strings for `ge`, `le`, `min_length` and `pattern`, whether `exclude_unset` kept `user_id`, and the mypy output.
3. Answer in one sentence each, without looking back:
   - Steps 5, 10 and 13 raised no error from Pydantic (in step 13 the model accepted bad input and only the test failed). Steps 6 and 12 raised errors. Why are the silent ones the dangerous ones?
   - Where in `orders.py` is the edge, and what two things can come out of it?

Keep `orders.py` and `test_orders.py`. The exercise is a different model, built from a blank file. Do not copy this one.
