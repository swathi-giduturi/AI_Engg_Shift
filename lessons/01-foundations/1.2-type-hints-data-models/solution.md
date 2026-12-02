Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.2 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

The validator pattern follows the example on the Pydantic Validators page.

---

## Part A — Exercise: the `create_ticket` input model

### A.1 Reference `ticket_model.py`

```python
"""Input model for the create_ticket tool. Learning prototype, not production.

R6 note: "id": "12" is accepted because the model is in lax mode, the default,
and lax mode converts a string to an int when the conversion table allows it.
In a real system I would want that refused for `id`: an id is produced by
another program, not typed by a person, so a string there means the sender
has a bug and I would rather hear about it than have it silently repaired.
"""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator


class Ticket(BaseModel):
    model_config = ConfigDict(extra='forbid')

    id: int = Field(gt=0)
    title: str = Field(max_length=80)
    estimate_hours: int = Field(gt=0)
    priority: Literal['low', 'medium', 'high'] = 'medium'
    assignee: str | None = None
    tags: list[str] = Field(default_factory=list)

    @field_validator('title', mode='after')
    @classmethod
    def title_not_blank(cls, value):
        if value.strip() == '':
            raise ValueError('title must not be blank')
        return value

    @field_validator('tags', mode='after')
    @classmethod
    def tags_must_not_repeat(cls, value):
        if len(set(value)) != len(value):
            raise ValueError('tags must not repeat')
        return value


def handle_create_ticket(text: str) -> dict:
    """The edge: a JSON string comes in, a result dict goes out."""
    try:
        ticket = Ticket.model_validate_json(text)
    except ValidationError as e:
        return {'ok': False, 'error': f'ticket rejected: {e}'}
    return {'ok': True, 'ticket': ticket.model_dump()}
```

### A.2 Reference `test_ticket_model.py`

```python
from pydantic import ValidationError

from ticket_model import Ticket, handle_create_ticket

GOOD = {'id': 1, 'title': 'Login page fails', 'estimate_hours': 2}


def error_text(data):
    """Return the validation report as text, or '' if the input was accepted."""
    try:
        Ticket.model_validate(data)
    except ValidationError as e:
        return str(e)
    return ''


def test_minimal_ticket_gets_defaults():
    ticket = Ticket.model_validate(GOOD)
    assert ticket.priority == 'medium'
    assert ticket.assignee is None
    assert ticket.tags == []


def test_full_ticket_is_accepted():
    ticket = Ticket.model_validate(
        {**GOOD, 'priority': 'high', 'assignee': 'sam', 'tags': ['ui', 'login']})
    assert ticket.tags == ['ui', 'login']


def test_missing_id_is_rejected():
    assert 'type=missing' in error_text({'title': 'x', 'estimate_hours': 2})


def test_zero_id_is_rejected():
    assert 'type=greater_than' in error_text({**GOOD, 'id': 0})


def test_zero_estimate_is_rejected():
    assert 'type=greater_than' in error_text({**GOOD, 'estimate_hours': 0})


def test_unknown_priority_is_rejected():
    assert 'type=literal_error' in error_text({**GOOD, 'priority': 'urgent'})


def test_misspelt_field_is_rejected():
    assert 'type=extra_forbidden' in error_text({**GOOD, 'priorty': 'high'})


def test_blank_title_is_rejected():
    assert 'title must not be blank' in error_text({**GOOD, 'title': '   '})


def test_long_title_is_rejected():
    assert error_text({**GOOD, 'title': 'x' * 81}) != ''


def test_repeated_tag_is_rejected():
    assert 'tags must not repeat' in error_text({**GOOD, 'tags': ['ui', 'ui']})


def test_edge_reports_every_fault_and_does_not_raise():
    out = handle_create_ticket('{"title": "x", "estimate_hours": 0, "colour": "red"}')
    assert out['ok'] is False
    assert out['error'].startswith('ticket rejected:')
    assert 'type=missing' in out['error']
    assert 'type=greater_than' in out['error']
    assert 'type=extra_forbidden' in out['error']
```

`{**GOOD, 'id': 0}` builds a new dict: everything in `GOOD`, with `id` replaced. If that syntax is new to you, write the whole dict out. It means the same.

### A.3 The reasoning for each decision

**`extra='forbid'`.** The requirement says an unknown key must be an error. The default, `'ignore'`, would silently drop `priorty` and use the default `'medium'`. The sender would believe the ticket was high priority. For a tool's input, a typo should fail loudly.

**`Field(gt=0)` on `id` and `estimate_hours`, `Field(max_length=80)` on `title`.** These are rules about a value that a constraint can state in one word. A constraint is less code than a validator, and there is nothing to test beyond the rule itself. The lesson's judgement is to prefer a `Field` constraint or `Literal` when one fits.

**`Literal['low', 'medium', 'high']` for `priority`.** The rule is "exactly one of three values". A `str` plus a validator would also work, but `Literal` states the rule in the type, where a type checker and a reader can both see it.

**`= 'medium'` on `priority`.** A plain default. Nothing more is needed.

**`assignee: str | None = None`.** Two separate ideas, each needed. `str | None` allows the value `None`, so `"assignee": null` passes (check 1c). `= None` is the default, so the key may be left out (check 1a). With the hint alone, leaving the key out would be a `missing` error. That is common mistake 2.

**`tags: list[str] = Field(default_factory=list)`.** `list[str]` is a generic container: a list whose elements are all `str`. The default factory calls `list` to make a new empty list for each ticket. `tags: list[str] = []` is also acceptable here: the Fields page says Pydantic deep-copies non-hashable defaults for each instance, so two tickets do not share one list either way. Check 4a passes with both. The factory form states the intent openly, which is why the reference uses it.

**Why `title` needs a validator as well as `max_length`.** `'   '` is a valid `str` and is under 80 characters. No type and no constraint named in the lesson can say "not only spaces". This is the case a validator is for.

**Why `tags` needs a validator.** "No value appears twice" is a rule about the list as a whole. `len(set(value)) != len(value)` works because a set keeps one copy of each value, so the lengths differ exactly when something repeats.

**`mode='after'` on both.** An `after` validator runs once Pydantic has already checked the type. So inside `title_not_blank`, `value` is certainly a `str` and `.strip()` is safe. Inside `tags_must_not_repeat`, `value` is certainly a list of `str`. If `title` arrives as the number 123, Pydantic reports `string_type` and your validator never has to deal with it (check 2d).

**`raise ValueError`, not `assert`.** Pydantic turns a `ValueError` into a validation error. `assert` also works in a normal run, but it is skipped under `python -O`, and then the rule silently stops existing. The debug task shows exactly that.

**`return value` on every path that does not raise.** An `after` validator must return the value. Check 4b exists to catch a validator that forgets.

**`@field_validator` above `@classmethod`.** The Validators page's examples put them in this order, so the reference follows it. The page does not state an order rule, so treat this as copying the documented pattern.

**`model_validate_json`, not `model_validate`.** The edge receives a JSON string. `model_validate` takes a dict or a model instance. A string is neither of those, so expect it to fail, good input or bad. Lab step 12 shows the real message.

**Catch `ValidationError` and nothing wider.** The edge function has one job: turn a validation failure into a clear result. A bare `except` would also swallow real bugs in your own code, such as a typo in a variable name, and report them as "ticket rejected". Catching the one exception type keeps those visible.

**Put the whole report in `error`.** `str(e)` already holds, for every fault, the location, the message, the type and the rejected input. One `ValidationError` covers all faults, so the sender can fix everything in one round (check 3a). Writing your own shorter message would throw that away.

**Return `ticket.model_dump()`, not the instance.** The requirement asks for a dict, because the result leaves your code. Inside a larger program you would pass the `Ticket` instance around and dump it only at the way out.

**Type hints on `handle_create_ticket`.** `text: str` and `-> dict` are not enforced by Python. They tell the reader and their editor what the door takes and gives. The data from outside is checked by the model, which is the part that does enforce.

**Why the model stays lax, and the R6 note.** The exercise says to keep the default. `"12"` for `id` and `2.0` for `estimate_hours` are converted, and `2.5` is rejected. A good R6 answer names the mechanism (lax mode, the conversion table) and picks a field with a reason. `id` is the usual choice: it comes from a program, so a string there is a bug worth hearing about. An answer of "`title`" misses the point, because lax mode does not convert a number to a `str` anyway (check 2d).

### A.4 What this reference does not do

Be able to say these in a review. They are limits, not errors.

- `assignee` has no length limit and is not checked for blank text.
- `tags` has no limit on how many tags there are, or on how long each tag is.
- The `error` text contains the rejected input (`input_value=`). If the input could ever hold a secret or personal data, that text must not go to a log or to a place the wrong person can read.
- The model does not check that `id` is unused. That is a question for the system that stores tickets, not for the shape of the input.
- Two defaults, `'medium'` and `None`, are not themselves validated. Defaults are not validated unless you configure that. A typo such as `= 'meduim'` would pass at run time. A type checker would flag it, and so would a test that reads the default (the first reference test does).

---

## Part B — Debug task: the stock reservation tool

### B.1 The three faults

| # | Symptom | Line | Cause | Lesson mistake |
|---|---|---|---|---|
| 1 | 5 pens asked for, 1 reserved, no error | The class has no `model_config` line | `extra` is at its default, `'ignore'`. The misspelt key `quantitty` is silently dropped, and `quantity` falls back to its default of 1 | 4 — a typo in a field name goes unnoticed |
| 2 | Leaving out `note` is rejected | `note: Optional[str]` | `Optional[str]` means `str` or `None`. It does not give the field a default, so the field is still required | 2 — reading `Optional[X]` as "may be left out" |
| 3 | Unknown code crashes with `KeyError` under `python -O` | `assert value in STOCK, ...` | `assert` is skipped under `python -O`. The validator then returns every value, the unknown code passes validation, and `STOCK[reservation.sku]` fails | 6 — using `assert` inside a validator |

### B.2 The fixes

**Fault 1.** Add `ConfigDict` to the import and one line to the class.

```python
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
```

```python
class Reservation(BaseModel):
    """Tool input. sku is required. quantity, warehouse and note are optional."""
    model_config = ConfigDict(extra='forbid')
    sku: str
```

**Fault 2.** Give the field a default.

```python
    note: Optional[str] = None
```

`note: str | None = None` is the same thing in the form the typing docs recommend. If you use it, remove `Optional` from the import.

**Fault 3.** Replace the `assert` with a check that raises `ValueError`.

```python
    @field_validator('sku', mode='after')
    @classmethod
    def sku_is_known(cls, value):
        if value not in STOCK:
            raise ValueError(f'unknown sku {value!r}')
        return value
```

### B.3 The reasoning

**Fault 1: why the fix is in the model and not in `reserve`.** You could write code in `reserve` that compares the input's keys with a list of known names. That repeats the field list in a second place, and the two will drift apart. `extra='forbid'` makes the model itself the single statement of which keys exist. The symptom is the dangerous kind: `ok: True`, wrong data, no error anywhere. The only way to notice was a stock count a week later.

**Fault 2: why not delete the field's `None`.** The demo sends `"note": null` and that must keep working, so the hint stays `Optional[str]`. The missing piece is the default. The hint answers "which values are allowed". The default answers "what if nothing is given". The docstring said "optional" and the author wrote `Optional`, which is how this mistake usually happens.

**Fault 3: why it only fails on the server.** In a normal run a failed `assert` in a validator is turned into a validation error, so the laptop shows a clean rejection. Under `python -O`, Python removes `assert` statements. The validator body becomes `return value`. The fix does not depend on how Python was started. Note what the crash would mean in a real tool: the model's promise ("after validation, `sku` is a known code") was false, and the code after the edge trusted it.

**Why `reserve` did not need to change.** It already validates at the edge with the right door (`model_validate_json`), catches only `ValidationError`, and returns the full report. All three faults were in what the model promised, not in how the edge used it.

### B.4 Proof

After the three fixes, the four commands should give:

| Command | What is printed |
|---|---|
| `python repro.py 1` | `ok: False`, a report with `type=extra_forbidden` for `quantitty` |
| `python repro.py 2` | `ok: True`, `quantity` 2, `note` `None`, `left: 38` |
| `python repro.py 3` | `ok: False`, a report for `sku` mentioning `unknown sku 'CAT-99'` |
| `python -O repro.py 3` | The same as the line above |

The two demo inputs behave as before: 3 pens reserved, and quantity 0 rejected with `greater_than`.

### B.5 Answer to task 6

All three faults were hidden from the developer's demo inputs, each in a different way. Fault 1 gave no error anywhere: the bad input was accepted and silently repaired. Fault 2 never showed because the demo always sent `note`. Fault 3 only appeared when Python ran with `-O`; on the laptop the unknown code was rejected cleanly.

- Fault 1 needs a rejection test with a misspelt key that expects `type=extra_forbidden`. A test with only correct input can never find it.
- Fault 3 needs the rejection test for an unknown code to be run the way the server runs Python, with `-O`. Better still, do not use `assert` for a rule, so that there is nothing that depends on the flag.
- Fault 2 needs an acceptance test with the smallest valid input: only the required fields. Testing the minimal input is what shows whether "optional" fields can really be left out.

The general point: the developer tested that good input passes. Each of these faults lives in input the developer did not think to send.

### B.6 Fault 4: the amend function (added 2026-11, deepening)

**Cause.** `original.model_copy(update=json.loads(patch_text))`. `model_copy(update=...)` does not validate the values in `update` (lesson 3.15). The patch came from outside, so `-5` landed in `quantity` and `'moon'` in `warehouse` with no check. The line after it then used the bad number to change the stock. Lesson mistake 18: using `model_construct` or `model_copy(update=...)` on outside data.

**Fix.** Merge the patch into the old values as plain data, then validate the merged dict through the model's own door, inside the same `try`:

```python
def amend(text: str, patch_text: str) -> dict:
    """Change an existing reservation. text is the original request.
    patch_text is a JSON object holding only the fields to change."""
    try:
        original = Reservation.model_validate_json(text)
        changed = Reservation.model_validate(
            {**original.model_dump(), **json.loads(patch_text)})
    except ValidationError as e:
        return {'ok': False, 'error': f'reservation rejected: {e}'}
    delta = changed.quantity - original.quantity
    STOCK[changed.sku] -= delta          # the original is assumed already reserved
    return {'ok': True, 'reserved': changed.model_dump(), 'left': STOCK[changed.sku]}
```

**Reasoning.**

- Every rule lives in the model. The merged dict goes through `model_validate`, so `gt=0`, the `Literal` for `warehouse`, `extra='forbid'` and the `sku` check all apply to a patch with no copy of the rules in `amend`. A second hand-written check would drift from the model.
- `model_dump()` returns a dict and `{**a, **b}` lets the patch win, so the patch replaces only the fields it names.
- The `try` now covers both validations, so the function still returns `{'ok': False, ...}` and does not raise.
- `model_copy(update=...)` is fine for data you already trust and want to tweak, for instance a value your own code just computed. It is the wrong tool for anything that came in from outside.
- The line `json.loads(patch_text)` can raise `json.JSONDecodeError` on text that is not JSON. The lesson does not cover that case, so this reference leaves it alone. A real tool would need a decision for it.

**Proof, with faults 1 to 4 fixed.**

| Command | What is printed |
|---|---|
| `python repro_amend.py 1` | `ok: False`, a report with `type=greater_than` for `quantity` |
| `python repro_amend.py 2` | `ok: False`, a report with `type=literal_error` for `warehouse` |
| `python repro_amend.py 3` | `ok: True`, `quantity` 5, `left: 38` |

Task 4: the patch `{"quantitty": 5}` is rejected with `type=extra_forbidden` for `quantitty`. That works only because fault 1 was fixed first: with `extra='ignore'`, `model_validate` would drop the typo and the amend would silently do nothing. The faults interact, which is why each rule belongs in the model.

Task 5: the test that catches it sends a patch with a bad value (`-5`) and expects a rejection with a named type. A test with only a good patch passes, which is how the author missed it. A second test could send a patch with a misspelt key.

---

## Part C — Exercise Part B: the `tool_calls.py` reference (added 2026-11, deepening)

Code quality: learning prototype, not production. Not run by the content team. Where a line depends on something the lesson could not verify, the text says so.

### C.1 Reference `tool_calls.py`

```python
"""Input models for an agent message holding tool calls. Learning prototype.

B7 note: calls is a discriminated union because the kind tag tells Pydantic which
member to validate, so a bad refund gives errors about the refund only, and an
unknown tag gives one clear error. With a plain union every member is tried and
reports its own errors. The smart mode's choice for ambiguous input may change
between minor releases, so I would not depend on which member it picks.
"""
import json
from typing import Annotated, Literal

from pydantic import (AliasChoices, BaseModel, ConfigDict, Field, SecretStr,
                      TypeAdapter, ValidationError, model_validator)
from pydantic_core import PydanticCustomError
from typing_extensions import Self

REFUND_LIMIT_CENTS = 50000


class SearchCall(BaseModel):
    """Search the knowledge base."""
    model_config = ConfigDict(extra='forbid')

    kind: Literal['search'] = Field(description='Tool name. Always the text search.')
    query: str = Field(min_length=1, max_length=200,
                       description='Words to look for, 1 to 200 characters.',
                       examples=['refund policy'])
    limit: int = Field(default=5, ge=1, le=20,
                       description='How many results to return, 1 to 20.')


class RefundCall(BaseModel):
    """Refund part of one order."""
    model_config = ConfigDict(extra='forbid')

    kind: Literal['refund'] = Field(description='Tool name. Always the text refund.')
    order_id: str = Field(pattern=r'^ORD-\d{4}$',
                          description='Order id: ORD- and four digits.',
                          examples=['ORD-1234'])
    amount_cents: int = Field(gt=0, le=REFUND_LIMIT_CENTS,
                              description='Amount in cents, 1 to 50000.')
    reason: str | None = Field(default=None, description='Why, or null.')


ToolCall = Annotated[SearchCall | RefundCall, Field(discriminator='kind')]


class Message(BaseModel):
    """One message from an agent: who it is, and the tool calls it wants to make."""
    model_config = ConfigDict(extra='forbid')

    session_id: str = Field(
        validation_alias=AliasChoices('session_id', 'sessionId'),
        serialization_alias='sessionId',
        description='Session id. The input name may be session_id or sessionId.')
    agent_token: SecretStr = Field(description='Secret token of the agent.')
    calls: list[ToolCall] = Field(min_length=1,
                                  description='One or more tool calls.')

    @model_validator(mode='after')
    def refunds_within_limit(self) -> Self:
        total = sum(c.amount_cents for c in self.calls if isinstance(c, RefundCall))
        if total > REFUND_LIMIT_CENTS:
            raise PydanticCustomError(
                'refund_total_too_high',
                'refunds add up to {total}, the limit is {limit}',
                {'total': total, 'limit': REFUND_LIMIT_CENTS})
        return self


CALLS_ADAPTER = TypeAdapter(list[ToolCall])      # built once, reused


def _path(loc) -> str:
    """('calls', 1, 'refund', 'order_id') -> 'calls[1].refund.order_id'. An empty loc gives ''.
    The tag ('refund') is in the location because calls is a discriminated union.
    Expected from the Unions page (pet.dog.barks); record what you see."""
    path = ''
    for part in loc:
        if isinstance(part, int):
            path += f'[{part}]'
        else:
            path += f'.{part}' if path else str(part)
    return path


def _errors(e: ValidationError) -> list[dict]:
    return [{'path': _path(x['loc']), 'type': x['type'], 'msg': x['msg']}
            for x in e.errors(include_url=False, include_input=False)]


def parse_message(text: str) -> dict:
    """Edge for a whole message."""
    try:
        message = Message.model_validate_json(text)
    except ValidationError as e:
        return {'ok': False, 'errors': _errors(e)}
    return {'ok': True, 'message': message.model_dump(mode='json', by_alias=True)}


def parse_calls(text: str) -> dict:
    """Edge for a bare JSON list of calls."""
    try:
        calls = CALLS_ADAPTER.validate_python(json.loads(text))
    except ValidationError as e:
        return {'ok': False, 'errors': _errors(e)}
    return {'ok': True, 'calls': [c.model_dump() for c in calls]}


def schema_for_llm() -> dict:
    return Message.model_json_schema()
```

### C.2 Reference `test_tool_calls.py`

```python
import json

from tool_calls import parse_calls, parse_message, schema_for_llm

TOKEN = 'tok-demo-123'     # synthetic
SEARCH = {'kind': 'search', 'query': 'refund policy'}
REFUND = {'kind': 'refund', 'order_id': 'ORD-1234', 'amount_cents': 2500}
GOOD = {'session_id': 's-1', 'agent_token': TOKEN, 'calls': [SEARCH, REFUND]}


def send(data):
    return parse_message(json.dumps(data))


def types(out):
    return [e['type'] for e in out['errors']]


def paths(out):
    return [e['path'] for e in out['errors']]


def test_good_message_gets_default_limit():
    out = send(GOOD)
    assert out['ok'] is True
    assert out['message']['calls'][0]['limit'] == 5


def test_alias_is_accepted_and_dumped():
    out = send({'sessionId': 's-2', 'agent_token': TOKEN, 'calls': [SEARCH]})
    assert out['message']['sessionId'] == 's-2'


def test_token_is_masked():
    out = send(GOOD)
    assert out['message']['agent_token'] == '**********'
    assert TOKEN not in json.dumps(out)


def test_unknown_tag_is_one_clear_error():
    out = send({**GOOD, 'calls': [{'kind': 'email'}]})
    assert types(out) == ['union_tag_invalid']


def test_zero_amount_is_rejected():
    out = send({**GOOD, 'calls': [{**REFUND, 'amount_cents': 0}]})
    assert 'greater_than' in types(out)


def test_bad_order_id_names_the_second_call():
    out = send({**GOOD, 'calls': [SEARCH, {**REFUND, 'order_id': 'ORD-12'}]})
    assert any(p.startswith('calls[1]') and 'order_id' in p for p in paths(out))


def test_unknown_key_in_a_call_is_rejected():
    out = send({**GOOD, 'calls': [{**SEARCH, 'querry': 'x'}]})
    assert 'extra_forbidden' in types(out)


def test_refund_total_has_its_own_type():
    big = {**REFUND, 'amount_cents': 30000}
    out = send({**GOOD, 'calls': [big, big]})
    assert 'refund_total_too_high' in types(out)


def test_rejected_input_is_not_echoed():
    out = send({**GOOD, 'calls': [{**REFUND, 'order_id': 'SECRET-MARKER'}]})
    assert out['ok'] is False
    assert 'SECRET-MARKER' not in json.dumps(out)


def test_bare_list_reports_index_first():
    out = parse_calls(json.dumps([{**SEARCH, 'query': ''}]))
    assert out['errors'][0]['path'].startswith('[0]')


def test_every_schema_property_has_a_description():
    schema = schema_for_llm()
    assert all('description' in p for p in schema['properties'].values())
```

### C.3 The reasoning for each decision

**One model per kind of call, joined by `Field(discriminator='kind')`.** The calls differ in fields and rules. Each member carries a `Literal` tag, and Pydantic reads the tag first and validates only that member. That gives `union_tag_invalid` for an unknown tool (check 2a) and errors scoped to one member for a bad field (2b). A plain union would try both members and give an error for each (lesson 3.10). Tool calls as tagged unions is judgement in the lesson, not a docs claim.

**`list[ToolCall]` with `ToolCall = Annotated[SearchCall | RefundCall, Field(discriminator='kind')]`.** The discriminator belongs on each item, not on the list. Nesting `Annotated` is the documented way to build nested discriminated unions. The same `ToolCall` alias is reused for the `TypeAdapter`, so the rule is stated once.

**Constraints, not validators.** `min_length`, `max_length`, `ge`, `le`, `gt` and `pattern` carry every rule except the refund total. This is the lesson's advice: use a `Field` constraint when one fits. `ge=1, le=20` includes both ends, which is what "1 to 20" means. The exact `type=` for those constraints was not in the sources, so the check kit only asks for the path, except for `greater_than`, which the docs do name.

**`extra='forbid'` on all three models.** The setting is per model, so a nested model does not inherit it from `Message`. Check 2j fails if a call forgets it. A misspelt `querry` would otherwise be dropped and the default `limit` used.

**`SecretStr` for `agent_token`.** `repr`, `str` and JSON output all show `**********` (check 1c). The real value is available only through `get_secret_value()`, which this module never calls. It is display protection, not encryption. The dump uses `mode='json'`, which is where the masked form comes from.

**Alias handling.** `validation_alias=AliasChoices('session_id', 'sessionId')` accepts both names. `serialization_alias='sessionId'` is used only with `by_alias=True`, which `parse_message` passes. Both spellings are listed because with only the alias set, the Python name would not be accepted unless a config flag allowed it.

**The model validator, `mode='after'`.** The refund total is a rule about the whole list, so it belongs at the model level. In `after` mode every field is already validated, so `c.amount_cents` is a real int and `isinstance(c, RefundCall)` tells the members apart. It raises `PydanticCustomError` with the type `refund_total_too_high`, so calling code can branch on a stable type instead of on message text (lesson mistake 17). We expect the error to have an empty location, because it belongs to the model, and `_path` returns `''` for that case. This is not confirmed in the docs (lesson Part 6 says the same), so record what you see. We also expect an `after` model validator not to run when a field has already failed, which is likewise unconfirmed. Confirm it with your own run before you rely on it.

**`_path` helper.** `loc` holds ints for list indexes. Joining it with `'.'.join(...)` raises `TypeError` (mistake 15). The helper puts ints in brackets and strings after dots.

**`errors(include_url=False, include_input=False)` and exactly three keys.** The default report includes `input`, which could echo a secret or personal data back to a log or to the sender. Dropping it is the point of check 3b. This is judgement from the lesson, not a docs rule. The three-key entry gives a caller a stable shape: where, which kind, human text.

**`CALLS_ADAPTER` at module level.** Building a `TypeAdapter` is work. The docs say to create it once and reuse it (mistake 23). `validate_python(json.loads(text))` keeps to the methods the lesson lists. The performance page prefers `model_validate_json` over `model_validate(json.loads(...))` for JSON text. `parse_message` follows that advice. `parse_calls` does not, because the lesson names only `validate_python` for `TypeAdapter`. That costs some speed. Check the TypeAdapter docs for a JSON method before you rely on this in production.

**`parse_calls` returns `[c.model_dump() for c in calls]`.** The members are model instances after validation. Dumping at the way out gives plain dicts for the caller.

**`schema_for_llm` and descriptions.** `description=` and `examples=` feed the generated schema, and the class docstring becomes the model's description. A model reading the schema has only those words to go on. Before sending any schema to a provider, print it and read it. The lesson could not verify the JSON Schema shape for a discriminated union, and provider-specific limits on schemas are covered later in the course.

**What this reference does not do.**

- `session_id` and the token have no length limit and no format check.
- `reason` has no length limit.
- The message size is not bounded: `calls` has a minimum but no maximum, so a very long list is validated item by item.
- The token is only checked to be a string. Whether it is the right token is not a question for the shape of the input.
- A valid refund is not an allowed refund. Whether the caller may refund that order is a separate decision.
- `json.loads` raises on text that is not JSON. Neither edge function handles that. The exercise says every input is valid JSON.
- The `smart` and `left_to_right` modes are not used here at all, because the discriminator removes the question.

---

## Part D — Lab notes: what to expect from steps 14 to 21 (added 2026-11, deepening)

Each lab step lists its expected output. These notes explain the parts that most often confuse people.

- **Step 14, `loc` is a tuple on screen.** The docs call it a list, and your print shows parentheses. Treat it as a sequence of strings and ints. Anything that joins it must convert the ints.
- **Step 15, the four faults of the plain union.** Each member reports its own faults, and a bad tag fails the `Literal` in both. The exact paths are not in the sources. The takeaway is the count: one fault for the tagged version, several for the plain one.
- **Step 15, `smart` versus `left_to_right`.** `'456'` stays a `str` under `smart`, we think because an exact `str` match beats a lax conversion to `int` (our reading of the exactness tiebreak; confirm with your run). The Unions page's closest example is `int | str | UUID` with `'1234'` staying a `str`. The docs say the algorithm may change between minor releases, so do not write code that relies on it.
- **Step 16, strict mode and `Enum`.** The sources do not say what happens. Whatever you saw is the answer for your version. Write it in your notes with the Pydantic version from `pip freeze`.
- **Step 16, constraint types.** Compare yours with the guesses in the lab. A mismatch is not a failure of yours. It means the guess was wrong.
- **Step 17, empty location and a skipped model validator.** We expect a model validator to report at the model level, so `loc` would be `()`, and we expect it not to be reached when a field fails. Neither is confirmed in the docs. Use the extra call suggested in the lab note and write down what you see.
- **Step 18, `exclude_unset` and the alias.** If your dump kept `user_id`, then a field given through an alias counts as set. If it dropped it, it does not. The docs do not say, so your output is the evidence.
- **Step 19, why `'ten'` and `'a'` survive.** Both calls skip validation by design. Nothing is wrong with Pydantic. The danger is using them on outside data.
- **Step 21, `init_typed`.** Pydantic coerces input, so by default the plugin types `__init__` parameters as `Any` and `PM(x='a')` is not flagged. With `init_typed = true` they take the declared types and it is flagged. The cost is that code which relies on coercion, such as passing `'5'` for an `int`, is flagged too.
