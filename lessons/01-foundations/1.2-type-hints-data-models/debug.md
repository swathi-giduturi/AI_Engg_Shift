Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_reserve.py`, `repro.py` and the outputs stated for them.

# 1.2 Debug task — the stock reservation tool

A colleague wrote the input model for a `reserve_stock` tool and says it is finished. It handles the two examples in their demo correctly. It has **4 planted faults**. Faults 1 to 3 are in the code below and have their own symptoms. Fault 4 sits in a function added later (see "Fault 4" at the end of this file, added 2026-11, deepening). Do the first three before you open the Fault 4 section.

Your job: find faults 1 to 3, fix them, and prove each fix; then do Fault 4. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 30 to 45 minutes.

**Cost:** none. No API key, no network.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `pydantic` must be installed in it. Work in a new folder, for example `work/debug/`.

All data is synthetic.

---

## The code

Save this as `buggy_reserve.py`.

```python
"""Input model for the reserve_stock tool. Learning prototype."""
from typing import Literal, Optional

from pydantic import BaseModel, Field, ValidationError, field_validator

STOCK = {'PEN-01': 40, 'INK-07': 12}  # synthetic data: units left per product code


class Reservation(BaseModel):
    """Tool input. sku is required. quantity, warehouse and note are optional."""
    sku: str
    quantity: int = Field(default=1, gt=0)
    warehouse: Literal['north', 'south'] = 'north'
    note: Optional[str]

    @field_validator('sku', mode='after')
    @classmethod
    def sku_is_known(cls, value):
        assert value in STOCK, f'unknown sku {value!r}'
        return value


def reserve(text: str) -> dict:
    """The edge: a JSON string comes in, a result dict goes out."""
    try:
        reservation = Reservation.model_validate_json(text)
    except ValidationError as e:
        return {'ok': False, 'error': f'reservation rejected: {e}'}
    STOCK[reservation.sku] -= reservation.quantity
    return {'ok': True, 'reserved': reservation.model_dump(),
            'left': STOCK[reservation.sku]}
```

The colleague's demo, which works:

- `{"sku": "PEN-01", "quantity": 3, "note": "for the front desk"}` reserves 3 pens.
- `{"sku": "PEN-01", "quantity": 0, "note": null}` is rejected with a `greater_than` error.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I asked for 5 pens and the tool said `ok`, but only 1 was reserved. There was no error and no warning. I found out a week later when the stock count was wrong." The input that was sent is in scenario 1 below.

**Symptom 2.** "The tool's description says the note is optional. When I leave the note out, the request is rejected. When I send `"note": null` it works." The input is in scenario 2.

**Symptom 3.** "On my laptop, an unknown product code is rejected with a clear message. On the server, the same request crashes the tool with a traceback whose last line starts with `KeyError`. The code is identical. The only difference anyone can find is that the server runs `python -O`; on a laptop the same request is rejected cleanly. `repro.py` shows how."

---

## Reproduce the symptoms

Save this as `repro.py` in the same folder.

```python
"""Reproduces the three symptoms. No network, no cost."""
import sys

from buggy_reserve import reserve

SCENARIOS = {
    '1': '{"sku": "PEN-01", "quantitty": 5, "note": null}',
    '2': '{"sku": "PEN-01", "quantity": 2}',
    '3': '{"sku": "CAT-99", "quantity": 1, "note": null}',
}

if len(sys.argv) != 2 or sys.argv[1] not in SCENARIOS:
    raise SystemExit('Usage: python repro.py 1|2|3')

text = SCENARIOS[sys.argv[1]]
print('input:', text)
result = reserve(text)
print('ok:', result['ok'])
if result['ok']:
    print('reserved:', result['reserved'])
    print('left:', result['left'])
else:
    print(result['error'])
```

Run each scenario. The last line runs Python as `python -O`, as the server does. It is a capital letter O, not a zero.

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python -O repro.py 3
```

**With the code as given, you should see:**

| Command | What is printed |
|---|---|
| `python repro.py 1` | `ok: True`, a reservation whose `quantity` is 1, and `left: 39` |
| `python repro.py 2` | `ok: False` and a report with one error, `type=missing`, for `note` |
| `python repro.py 3` | `ok: False` and a report with one error for `sku` that mentions `unknown sku 'CAT-99'` |
| `python -O repro.py 3` | A traceback. Its last line starts with `KeyError: 'CAT-99'` |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line responsible. Do this before you change any code.
2. Fix the three faults in `buggy_reserve.py`. Change as little as you can: each fix is one or two lines, plus an import where needed. Do not change `reserve`.
3. Prove each fix by running the four commands again.

**When all three are fixed, you should see:**

| Command | What is printed |
|---|---|
| `python repro.py 1` | `ok: False` and a report with `type=extra_forbidden` for `quantitty` |
| `python repro.py 2` | `ok: True`, a reservation with `quantity` 2 and `note` `None`, and `left: 38` |
| `python repro.py 3` | `ok: False` and a report for `sku` that mentions `unknown sku 'CAT-99'` |
| `python -O repro.py 3` | The same as the line above. No traceback |

4. Run the colleague's two demo inputs again and confirm they still behave as described. A fix that breaks working behaviour is not a fix.
5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
6. One more question, no code needed: which faults did the developer's own demo inputs never reveal, and what test would have caught each?

Then do the Fault 4 section below, and compare your work with `solution.md`.

---

## Fault 4 — the amend function (added 2026-11, deepening)

The colleague then added a second function to `buggy_reserve.py` so that a reservation can be changed. Add `import json` as the first import line at the top of the file (above `from typing ...`), and paste this function at the end of the file, below `reserve`. Do this after you have fixed faults 1 to 3, so the model is already in its fixed form.

```python
def amend(text: str, patch_text: str) -> dict:
    """Change an existing reservation. text is the original request.
    patch_text is a JSON object holding only the fields to change."""
    try:
        original = Reservation.model_validate_json(text)
    except ValidationError as e:
        return {'ok': False, 'error': f'reservation rejected: {e}'}
    changed = original.model_copy(update=json.loads(patch_text))
    delta = changed.quantity - original.quantity
    STOCK[changed.sku] -= delta          # the original is assumed already reserved
    return {'ok': True, 'reserved': changed.model_dump(), 'left': STOCK[changed.sku]}
```

**Symptom 4.** "I amended a reservation of 3 pens down to a quantity of -5. The tool said `ok` and printed the new reservation. The stock count for pens went up by 8. Another time I amended the warehouse to `moon` and that was accepted too. The normal create call rejects both of these."

Save this as `repro_amend.py`:

```python
"""Reproduces symptom 4. No network, no cost."""
import sys

from buggy_reserve import amend

ORIGINAL = '{"sku": "PEN-01", "quantity": 3, "note": null}'
PATCHES = {
    '1': '{"quantity": -5}',
    '2': '{"warehouse": "moon"}',
    '3': '{"quantity": 5}',
}

if len(sys.argv) != 2 or sys.argv[1] not in PATCHES:
    raise SystemExit('Usage: python repro_amend.py 1|2|3')

print('patch:', PATCHES[sys.argv[1]])
result = amend(ORIGINAL, PATCHES[sys.argv[1]])
print('ok:', result['ok'])
if result['ok']:
    print('reserved:', result['reserved'])
    print('left:', result['left'])
else:
    print(result['error'])
```

Run each scenario:

```bash
python repro_amend.py 1
python repro_amend.py 2
python repro_amend.py 3
```

**With the code as given, you should see:**

| Command | What is printed |
|---|---|
| `python repro_amend.py 1` | `ok: True`, a reservation with `quantity` -5, and `left: 48` |
| `python repro_amend.py 2` | `ok: True`, a reservation whose `warehouse` is `moon`, and `left: 40` |
| `python repro_amend.py 3` | `ok: True`, a reservation with `quantity` 5, and `left: 38` |

**Your task for fault 4**

1. Write one sentence naming the cause and the line responsible, before you change anything.
2. Fix `amend`. The fixed function must reject scenarios 1 and 2 with a report, must not reject scenario 3, and must still return `{'ok': False, 'error': ...}` rather than raise. Do not change the `Reservation` model for this fault.
3. Prove it. **When fixed, you should see:** scenario 1 gives `ok: False` and a report with `type=greater_than` for `quantity`; scenario 2 gives `ok: False` and a report with `type=literal_error` for `warehouse`; scenario 3 gives `ok: True`, `quantity` 5 and `left: 38`.
4. Check one more patch by hand: `{"quantitty": 5}` (a typo). With the fix, what should happen, and why does it depend on a fix you made earlier?
5. Write down which numbered common mistake from `lesson.md` section 8 this matches, and what one test would have caught it.
