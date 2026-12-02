Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_ticket.py`) and the outputs stated for it.

# 1.2 Solo exercise — the input model for a `create_ticket` tool

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 60 to 90 minutes.

**Cost:** none. No API key, no account, no network.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `pydantic` and `pytest` must be installed in it. Make a new folder beside your lab files, for example `work/exercise/`, and work there.

---

## Goal

A support team has a mock ticketing system. Later in this curriculum an agent will call a tool named `create_ticket`. The input to that tool is a JSON string written by something outside your code. It may hold a wrong type, a missing field, a value out of range or a typo in a field name.

You will write the typed data model for that input, and the one function that stands at the edge. Good input becomes a valid ticket. Bad input is rejected with a clear report. Nothing is stored and no real system is touched. All data is synthetic.

---

## Requirements

### R1. Module layout

One file, `ticket_model.py`. It must expose these two names, because the check script imports them:

| Name | What it is |
|---|---|
| `Ticket` | A Pydantic model |
| `handle_create_ticket(text)` | The edge function. Takes a JSON string. Returns a dict. |

Importing the file must not print anything or run any demo code.

### R2. The fields of `Ticket`

| Field | Type | May be left out? | Rules |
|---|---|---|---|
| `id` | whole number | No | Greater than 0 |
| `title` | text | No | At most 80 characters. Not blank (see R3) |
| `estimate_hours` | whole number | No | Greater than 0 |
| `priority` | text | Yes. Use `'medium'` when left out | Exactly one of `'low'`, `'medium'`, `'high'` |
| `assignee` | text or `None` | Yes. Use `None` when left out | None |
| `tags` | list of text | Yes. Use an empty list when left out | No tag appears twice (see R3) |

A key that is not in this table must be an error. It must not be silently dropped.

Use a type or a `Field` constraint for every rule where one fits. Write a validator only for R3.

### R3. Two field validators

- `title` is rejected when it is empty or holds only spaces. The message must contain the text `title must not be blank`.
- `tags` is rejected when any tag appears more than once. The message must contain the text `tags must not repeat`.

Both run after Pydantic's own validation. Neither uses `assert`.

### R4. The edge function

`handle_create_ticket(text)`:

- Has type hints on its parameter and its return value.
- Validates the JSON string against `Ticket`.
- On success returns `{'ok': True, 'ticket': <the ticket as a dict>}`.
- On bad input returns `{'ok': False, 'error': <a string>}`. The string starts with `ticket rejected:` and contains Pydantic's full report, so that the sender can see every fault at once.
- Does not let a `ValidationError` escape, and does not hide one behind a bare `except`.

### R5. Your own tests

A file `test_ticket_model.py` with at least 8 tests:

- At least 2 that prove good input is accepted and the defaults are what R2 says.
- At least 6 that each prove one rule rejects bad input, and for the right reason. Check the `type=` text in the report, or your own message for the two validators.

You may use the helper pattern from lab step 13.

### R6. A short written note

In a comment at the top of `ticket_model.py`, or in your notes file, answer in two or three sentences: your model accepts `"id": "12"`. Why does it, and name one field of this model where you would want that refused in a real system, with your reason. You do not need to implement the refusal.

---

## Constraints

- Only the Python standard library, `pydantic` and `pytest`.
- Only what `lesson.md` teaches. In particular, for this Part A use only the `Field` constraints named in the lesson's first sections (`gt`, `max_length`). Part B below (added 2026-11, deepening) uses the wider set from sections 3.8 to 3.17.
- Leave the model in lax mode, the default.
- No secrets, no environment variables, no files written, no network.
- Every input in the check script is valid JSON. What Pydantic does with text that is not JSON at all is not covered in the lesson. If you are curious, try it after the checks pass and write down what you see.

---

## How to check it works

### Check kit — `check_ticket.py`

This is test scaffolding, not part of your answer. Copy it into the same folder as `ticket_model.py`. It uses `json.dumps` from the standard library to turn a dict into a JSON string. Topic 1.3 teaches JSON. Here you only need to know that it builds the text your function receives.

```python
"""Checks for ticket_model.py. No network, no cost. Test scaffolding only."""
import json

import ticket_model as tm

GOOD = {'id': 1, 'title': 'Login page fails', 'estimate_hours': 2}


def check(label, condition):
    print(('PASS  ' if condition else 'FAIL  ') + label)


def send(data):
    """Hand one dict to the edge function as a JSON string. Report a crash as a result."""
    try:
        return tm.handle_create_ticket(json.dumps(data))
    except Exception as exc:  # the edge function must never raise for bad input
        return {'ok': None, 'error': f'CRASHED: {type(exc).__name__}: {exc}'}


def accepted(label, data, **expected):
    out = send(data)
    ticket = out.get('ticket')
    ok = out.get('ok') is True and isinstance(ticket, dict)
    check(label, ok and all(ticket.get(key) == value for key, value in expected.items()))


def rejected(label, data, *wanted):
    out = send(data)
    error = out.get('error')
    ok = (out.get('ok') is False and isinstance(error, str)
          and error.startswith('ticket rejected:'))
    check(label, ok and all(text in error for text in wanted))


# --- Check 1: good input ---
accepted('1a minimal input is accepted and defaults are filled in', GOOD,
         id=1, title='Login page fails', estimate_hours=2,
         priority='medium', assignee=None, tags=[])
accepted('1b full input is accepted',
         {**GOOD, 'priority': 'high', 'assignee': 'sam', 'tags': ['ui', 'login']},
         priority='high', assignee='sam', tags=['ui', 'login'])
accepted('1c assignee may be null', {**GOOD, 'assignee': None}, assignee=None)
accepted('1d lax mode: "12" becomes the int 12', {**GOOD, 'id': '12'}, id=12)
accepted('1e lax mode: 2.0 becomes the int 2', {**GOOD, 'estimate_hours': 2.0},
         estimate_hours=2)
out = send({**GOOD, 'id': '12'})
check('1f the converted id really is an int',
      out.get('ok') is True and type(out['ticket']['id']) is int)

# --- Check 2: one broken rule each ---
rejected('2a missing id', {'title': 'x', 'estimate_hours': 2}, 'type=missing', 'id')
rejected('2b id is not a number', {**GOOD, 'id': 'abc'}, 'type=int_parsing')
rejected('2c id is 0', {**GOOD, 'id': 0}, 'type=greater_than')
rejected('2d title is a number', {**GOOD, 'title': 123}, 'type=string_type')
rejected('2e title has 81 characters', {**GOOD, 'title': 'x' * 81}, 'title')
rejected('2f title is blank', {**GOOD, 'title': '   '}, 'title must not be blank')
rejected('2g estimate_hours is 0', {**GOOD, 'estimate_hours': 0}, 'type=greater_than')
rejected('2h estimate_hours is 2.5', {**GOOD, 'estimate_hours': 2.5}, 'estimate_hours')
rejected('2i priority is not one of the three', {**GOOD, 'priority': 'urgent'},
         'type=literal_error')
rejected('2j a typo in a field name', {**GOOD, 'priorty': 'high'},
         'type=extra_forbidden', 'priorty')
rejected('2k a tag appears twice', {**GOOD, 'tags': ['ui', 'ui']}, 'tags must not repeat')

# --- Check 3: several faults, one report ---
rejected('3a three faults are all in one report',
         {'title': 'x', 'estimate_hours': 2, 'priority': 'urgent', 'priorty': 'high'},
         'type=missing', 'type=literal_error', 'type=extra_forbidden')

# --- Check 4: the model itself ---
first = tm.Ticket(id=1, title='a', estimate_hours=1)
first.tags.append('changed')
second = tm.Ticket(id=2, title='b', estimate_hours=1)
check('4a two tickets do not share one default tags list', second.tags == [])
check('4b a valid title comes back unchanged (the validator returns it)',
      first.title == 'a')
check('4c the parameter and return value of the edge function have type hints',
      {'text', 'return'} <= set(tm.handle_create_ticket.__annotations__))
```

Run it:

```bash
python check_ticket.py
```

**Pass mark:** every line starts with `PASS`. There are 21 lines.

If a line says `FAIL`, call your function by hand with that input and print the result. Look at `out['error']`:

- It starts with `CRASHED:`. An exception escaped your edge function.
- `ok` is `True` where a rejection was expected. The rule is missing or too weak.
- `ok` is `False` but the wanted `type=` is not in the text. The input was rejected for another reason. Read the location line of the report.

If the script itself stops with a traceback before printing anything, the import of `ticket_model` failed. Read the last line of the traceback.

### Your own tests

```bash
cd work/exercise
python -m pytest
```

Run it from `work/exercise`, not from `work/`. From `work/`, pytest would also collect the lab's tests and any tests in `work/debug/`, and the count would be wrong. The count below refers to `test_ticket_model.py` only.

**Pass mark:** at least 8 tests collected in `test_ticket_model.py`, all passing, exit code 0 in the sense topic 1.1 taught (all collected tests passed). Then weaken one rule on purpose, for example remove the `tags` validator, and run again. At least one of your tests must fail. If none does, that rule has no test. Restore the rule afterwards.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `ticket_model.py`. Topics 2.3 and 5.3 use this same pattern.

---
---

# Part B — a message that carries several tool calls (added 2026-11, deepening)

Do Part A first. Part B is a second blank file. It is different from Part A and from the lab: the input holds a list of tool calls of different kinds, and the code must report faults as data, describe itself to an LLM, and hide a secret.

**Time:** about 60 to 90 minutes.

**Cost:** none. No API key, no account, no network. All data is synthetic. The "token" in the check kit is a made-up string, not a real secret.

Work in the same folder as Part A, in a new file `tool_calls.py`. Do not copy lab files.

## B. Goal

An agent sends one JSON message holding a session id, a token and one or more tool calls. A call is either a `search` or a `refund`. You write the model and two edge functions. Nothing is stored, no real system is touched.

## B. Requirements

### B1. Names the check script imports

| Name | What it is |
|---|---|
| `SearchCall`, `RefundCall` | Pydantic models, one per kind of call |
| `Message` | The model for the whole message |
| `CALLS_ADAPTER` | A `TypeAdapter` for a bare list of calls, built once at module level |
| `parse_message(text)` | Edge function. Takes a JSON string. Returns a dict. |
| `parse_calls(text)` | Edge function for a bare JSON list of calls. Returns a dict. |
| `schema_for_llm()` | Returns `Message.model_json_schema()` |

Importing the file must print nothing.

### B2. The calls

`SearchCall`:

| Field | Type | May be left out? | Rules |
|---|---|---|---|
| `kind` | tag, exactly `'search'` | No | |
| `query` | text | No | 1 to 200 characters |
| `limit` | whole number | Yes, default 5 | 1 to 20, both ends allowed |

`RefundCall`:

| Field | Type | May be left out? | Rules |
|---|---|---|---|
| `kind` | tag, exactly `'refund'` | No | |
| `order_id` | text | No | `ORD-` followed by exactly four digits |
| `amount_cents` | whole number | No | Greater than 0, at most 50000 |
| `reason` | text or `None` | Yes, default `None` | |

An unknown key inside a call must be an error.

### B3. The message

| Field | Type | Rules |
|---|---|---|
| `session_id` | text | Input may use the name `session_id` or `sessionId`. When the message is dumped with aliases, the key is `sessionId` |
| `agent_token` | a secret string | Required. Must never show in a dump, a print, or an error |
| `calls` | list of `search` or `refund` calls | At least 1 call. The kind is chosen by the `kind` tag, not by trying each member in turn |

An unknown key in the message must be an error. A model validator must reject a message whose refunds add up to more than 50000 cents. It must use your own error `type`, `refund_total_too_high`.

### B4. Descriptions for an LLM

Every field of `SearchCall`, `RefundCall` and `Message`, including the `kind` tags, needs a `description=`. `Message` needs a docstring. `schema_for_llm()` returns the generated schema.

### B5. The edge functions

`parse_message(text)` and `parse_calls(text)` have type hints on the parameter and the return value.

- Success from `parse_message`: `{'ok': True, 'message': <dict>}`. Build the dict with `model_dump(mode='json', by_alias=True)`.
- Success from `parse_calls`: `{'ok': True, 'calls': <list of dicts>}`.
- Failure from either: `{'ok': False, 'errors': [...]}`. Each entry is a dict with exactly three keys: `path`, `type` and `msg`. Nothing else, so the rejected input is never echoed.
- `path` is the location as one string. Strings are joined with dots and list indexes go in brackets: `calls[1].refund.order_id`. Because `calls` is a discriminated union, the location of an error inside a member includes the tag name (the Pydantic Unions page shows `pet.dog.barks`). This is expected; record what you see. Write a small helper for it. It must not crash on ints and must cope with an empty location.
- `type` is the error's `type`. Branch on types in the check script, never on message text.
- Catch `ValidationError` only.
- `parse_calls` must reuse `CALLS_ADAPTER`. It must not build a new adapter on each call. For this part, turn the JSON text into Python with `json.loads` and call `CALLS_ADAPTER.validate_python(...)`.

### B6. Your own tests

`test_tool_calls.py` with at least 8 tests: 2 or more for acceptance (defaults, the alias, the masked token) and 6 or more that each prove one rejection, checking the error `type` or the path. One test must prove that a rejected input value is not echoed in the result.

### B7. A short written note

Two or three sentences, in a comment at the top of `tool_calls.py`: why is `calls` a discriminated union and not a plain union? Name one behaviour of the plain `smart` union that you would not want to depend on.

## B. Constraints

- Only the standard library, `pydantic`, `pydantic_core`, `typing_extensions` and `pytest`.
- No `model_construct`, no `model_copy(update=...)` anywhere.
- No real secret, no environment variable, no file written, no network.
- Leave the models in lax mode.

## B. How to check it works

### Check kit — `check_calls.py`

Test scaffolding, not part of your answer. Copy it beside `tool_calls.py`. Not run by the content team. If a line fails for a reason you think is wrong, read the failure hints below the kit.

```python
"""Checks for tool_calls.py. No network, no cost. Test scaffolding only."""
import json

from pydantic import TypeAdapter

import tool_calls as tc

TOKEN = 'tok-demo-123'            # synthetic, not a real secret
SEARCH = {'kind': 'search', 'query': 'refund policy'}
REFUND = {'kind': 'refund', 'order_id': 'ORD-1234', 'amount_cents': 2500}
GOOD = {'session_id': 's-1', 'agent_token': TOKEN, 'calls': [SEARCH, REFUND]}


def check(label, condition):
    print(('PASS  ' if condition else 'FAIL  ') + label)


def send(data):
    """Hand one dict to parse_message as JSON text. Report a crash as a result."""
    try:
        return tc.parse_message(json.dumps(data))
    except Exception as exc:
        return {'ok': None, 'errors': [{'path': '', 'type': f'CRASHED {type(exc).__name__}',
                                        'msg': str(exc)}]}


def failed(label, out, path_start=None, path_has=None, type_=None, min_errors=1):
    errs = out.get('errors') or []
    ok = (out.get('ok') is False and len(errs) >= min_errors
          and all(set(e) == {'path', 'type', 'msg'} for e in errs))
    if path_start is not None:
        ok = ok and any(e['path'].startswith(path_start) for e in errs)
    if path_has is not None:
        ok = ok and any(path_has in e['path'] for e in errs)
    if type_ is not None:
        ok = ok and any(e['type'] == type_ for e in errs)
    check(label, ok)


def calls(*items):
    return {**GOOD, 'calls': list(items)}


# --- Check 1: good input ---
out = send(GOOD)
check('1a good message accepted, default limit is 5',
      out.get('ok') is True and out['message']['calls'][0]['limit'] == 5)
out = send({'sessionId': 's-2', 'agent_token': TOKEN, 'calls': [SEARCH]})
check('1b the alias sessionId is accepted and dumped as sessionId',
      out.get('ok') is True and out['message'].get('sessionId') == 's-2')
out = send(GOOD)
check('1c the token is masked and the real value appears nowhere',
      out.get('ok') is True and out['message']['agent_token'] == '**********'
      and TOKEN not in json.dumps(out))

# --- Check 2: one broken rule each ---
failed('2a unknown tag', send(calls({'kind': 'email'})),
       path_start='calls[0]', type_='union_tag_invalid')
failed('2b bad order id', send(calls(SEARCH, {**REFUND, 'order_id': 'ORD-12'})),
       path_start='calls[1]', path_has='order_id')
failed('2c amount is 0', send(calls({**REFUND, 'amount_cents': 0})),
       path_has='amount_cents', type_='greater_than')
failed('2d amount is 50001', send(calls({**REFUND, 'amount_cents': 50001})),
       path_has='amount_cents')
failed('2e limit is 0', send(calls({**SEARCH, 'limit': 0})), path_has='limit')
failed('2f limit is 21', send(calls({**SEARCH, 'limit': 21})), path_has='limit')
failed('2g empty query', send(calls({**SEARCH, 'query': ''})), path_has='query')
failed('2h no calls at all', send(calls()), path_start='calls')
failed('2i unknown key in the message', send({**GOOD, 'colour': 'red'}),
       type_='extra_forbidden')
failed('2j unknown key in a call', send(calls({**SEARCH, 'querry': 'x'})),
       path_start='calls[0]', type_='extra_forbidden')
failed('2k refunds add up to 60000',
       send(calls({**REFUND, 'amount_cents': 30000}, {**REFUND, 'amount_cents': 30000})),
       type_='refund_total_too_high')
failed('2l missing token', send({k: v for k, v in GOOD.items() if k != 'agent_token'}),
       path_has='agent_token', type_='missing')

# --- Check 3: several faults, and no echo of the input ---
failed('3a four faults in one result',
       send({'session_id': 's-1',
             'calls': [{**SEARCH, 'query': ''},
                       {'kind': 'refund', 'order_id': 'bad', 'amount_cents': 0}]}),
       min_errors=4)
out = send(calls({**REFUND, 'order_id': 'SECRET-MARKER'}))
check('3b the rejected input is not echoed',
      out.get('ok') is False and 'SECRET-MARKER' not in json.dumps(out))

# --- Check 4: the bare list ---
out = tc.parse_calls(json.dumps([SEARCH, REFUND]))
check('4a parse_calls accepts a good list',
      out.get('ok') is True and len(out['calls']) == 2 and out['calls'][0]['limit'] == 5)
failed('4b parse_calls reports the index first',
       tc.parse_calls(json.dumps([{**SEARCH, 'query': ''}])), path_start='[0]')
check('4c CALLS_ADAPTER is a TypeAdapter built at module level',
      isinstance(tc.CALLS_ADAPTER, TypeAdapter))

# --- Check 5: the schema and the hints ---
schema = tc.schema_for_llm()
defs = schema.get('$defs', {})
check('5a every property of both calls has a description',
      {'SearchCall', 'RefundCall'} <= set(defs)
      and all('description' in p for n in ('SearchCall', 'RefundCall')
              for p in defs[n]['properties'].values()))
check('5b the message schema has a description and every property is described',
      bool(schema.get('description'))
      and all('description' in p for p in schema['properties'].values()))
check('5c both edge functions have type hints',
      all({'text', 'return'} <= set(f.__annotations__)
          for f in (tc.parse_message, tc.parse_calls)))
```

Run it:

```bash
python check_ticket.py   # Part A, as before
python check_calls.py    # Part B
```

**Pass mark:** every line starts with `PASS`. There are 23 lines.

If a line says `FAIL`:

- The error list is empty or `ok` is `None`: read `out['errors'][0]['type']`. Something starting `CRASHED` means an exception escaped your function.
- 2a to 2l and 3a: print `send(...)` for that input and read each `path` and `type`. A path such as `calls.1.refund.order_id` instead of `calls[1].refund.order_id` means your helper joins ints as text.
- 5a: the schema for a union may be laid out differently from what the kit assumes. Print `list(schema['$defs'])`. The Pydantic JSON Schema page does not cover discriminated unions, so if the member models sit somewhere else, adjust the kit to the real layout and say so in your notes. A property with no description is still your fault.

### Your own tests

```bash
python -m pytest test_tool_calls.py
```

**Pass mark:** at least 8 tests, all passing. Then weaken one rule (remove the model validator, for instance) and confirm that one of your tests fails. Restore it.

### Then grade yourself

Grade Part B with the Part B section of `rubric.md`, then read Part C of `solution.md`.
