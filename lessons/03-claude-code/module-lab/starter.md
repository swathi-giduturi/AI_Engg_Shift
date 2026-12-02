Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 3 starters

Use these only if you are stuck or your earlier work is not usable. Everything here is synthetic. Everything is a learning prototype.

Each starter says which earlier work it replaces.

## Starter A: the `shop` repository

Replaces: your topic 1.1 project (a Python project with one passing pytest test).

Set up the folders and the virtual environment first:

```bash
mkdir -p ~/claude-lab3/shop/src/shop/legacy ~/claude-lab3/shop/tests ~/claude-lab3/shop/tools
cd ~/claude-lab3/shop
python3 -m venv .venv
source .venv/bin/activate
python -m pip install pytest
```

Then create each file below with your editor.

`src/shop/__init__.py` — leave it empty.

`src/shop/errors.py`

```python
class ShopError(Exception):
    """Base class for shop errors."""


class InvalidQuantityError(ShopError):
    """Raised when a quantity is not a positive whole number."""
```

`src/shop/cart.py`

```python
from shop.errors import InvalidQuantityError


class Cart:
    def __init__(self):
        self._items = {}

    def add(self, sku, quantity, unit_price_pence):
        if not isinstance(quantity, int) or quantity < 1:
            raise InvalidQuantityError(f"bad quantity: {quantity!r}")
        old_quantity, _ = self._items.get(sku, (0, unit_price_pence))
        self._items[sku] = (old_quantity + quantity, unit_price_pence)

    def total_pence(self):
        return sum(q * p for q, p in self._items.values())
```

`src/shop/legacy/old_totals.py`

```python
def total_pounds(prices):
    # Old code. It uses floats for money. Do not copy this pattern.
    return sum(prices) / 100.0
```

`tests/conftest.py`

```python
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
```

`tests/test_cart.py`

```python
import pytest

from shop.cart import Cart
from shop.errors import InvalidQuantityError


def test_total_of_two_items():
    cart = Cart()
    cart.add("tea", 2, 250)
    cart.add("mug", 1, 800)
    assert cart.total_pence() == 1300


def test_bad_quantity_rejected():
    cart = Cart()
    with pytest.raises(InvalidQuantityError):
        cart.add("tea", 0, 250)
```

`.gitignore`

```text
.venv/
.env
.claude/settings.local.json
CLAUDE.local.md
runs/
reports/
__pycache__/
.pytest_cache/
```

The dummy secret file. The value is fake on purpose:

```bash
echo "FAKE_KEY=not-a-real-secret" > .env
```

Check: `python -m pytest -q` shows `2 passed`.

## Starter B: the ground-truth helper

Replaces: nothing earlier. It gives the verifier something to compare against. The scripted run is asked to list every function in `src/shop`. This script lists them by reading the code with Python's `ast` module, with no model.

`tools/truth.py`

```python
import ast
from pathlib import Path


def truth(root="src/shop"):
    """Every function and method under root, as {"file", "name"} dicts."""
    found = []
    for path in sorted(Path(root).rglob("*.py")):
        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                found.append({"file": path.as_posix(), "name": node.name})
    return sorted(found, key=lambda f: (f["file"], f["name"]))


if __name__ == "__main__":
    for item in truth():
        print(item["file"], item["name"])
```

Check: run `python tools/truth.py` from the repository root. On the starting repository it prints four lines: `__init__`, `add` and `total_pence` from `cart.py`, and `total_pounds` from `old_totals.py`.

## Starter C: the stub for `claude`

Replaces: a paid model call. Use it for milestones 5 and 6 when you want a free route, or to test failure handling.

The real JSON keys of `claude -p --output-format json` were not confirmed in the topics. The docs name only `result`, `session_id`, `total_cost_usd` and `structured_output`. The Agent SDK result message has `subtype` and `is_error`. The stub uses all of them. Before you trust those keys, print one real result and read them. (3.5 `resources.md`, section 8.)

`tools/fake_claude.py`

```python
import json
import os
import sys
import time

from truth import truth

mode = os.environ.get("FAKE_CLAUDE_MODE", "ok")
base = {"session_id": "fake-session-0001", "total_cost_usd": 0.0}

if mode == "hang":
    time.sleep(3600)
elif mode == "not_json":
    print("Error: invalid flag (fake)", file=sys.stderr)
    sys.exit(1)
elif mode == "max_turns":
    print(json.dumps({**base, "subtype": "error_max_turns", "is_error": True}))
    sys.exit(1)
elif mode == "is_error":
    print(json.dumps({**base, "subtype": "success", "is_error": True, "result": "declined"}))
elif mode == "no_structured":
    print(json.dumps({**base, "subtype": "success", "is_error": False, "result": "done"}))
else:
    items = truth()
    if mode == "wrong_content":
        items = items[:-1] + [{"file": items[-1]["file"], "name": "invented_name"}]
    print(json.dumps({**base, "subtype": "success", "is_error": False,
                      "result": "ok", "structured_output": {"functions": items}}))
```

How to use it (your wrapper must read `LAB3_CLAUDE_BIN`, see milestone 5):

```bash
export LAB3_CLAUDE_BIN="python3 tools/fake_claude.py"
export FAKE_CLAUDE_MODE=ok
```

| `FAKE_CLAUDE_MODE` | What the stub does |
|---|---|
| `ok` | Exit 0, `success`, correct `structured_output` |
| `wrong_content` | Exit 0, `success`, right shape, one invented function name |
| `no_structured` | Exit 0, `success`, no `structured_output` field |
| `is_error` | Exit 0, subtype `success`, but `is_error` is true |
| `max_turns` | Exit 1, subtype `error_max_turns` |
| `not_json` | Exit 1, error text on stderr, nothing on stdout |
| `hang` | Sleeps for an hour, to test your timeout |

## Starter D: the report schema

Replaces: your topic 1.3 schema work.

```json
{
  "type": "object",
  "properties": {
    "functions": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "file": {"type": "string"},
          "name": {"type": "string"}
        },
        "required": ["file", "name"]
      }
    }
  },
  "required": ["functions"]
}
```

In Python, write it as a dictionary and pass `json.dumps(SCHEMA)` to `--json-schema`. Claude Code accepts the `format` keyword but does not enforce it, so this schema does not use it. (3.5 lesson, section 3.4.)

## Starter E: the before and after script

Replaces: nothing earlier. It is the 3.3 lesson's script, changed to count failed runs and to save each reply. It expects the folders from milestone 3: `~/claude-lab3/before` and `~/claude-lab3/after`.

`tools/before_after.sh`

```bash
#!/usr/bin/env bash
# before_after.sh - fallback starter, learning prototype
export CLAUDE_CODE_DISABLE_AUTO_MEMORY=1
RUNS=5
BASE="$HOME/claude-lab3"
PROMPT="Show the full contents of a new module src/shop/discount.py with one function apply_discount(price_pence, percent). Reply with the file contents only. Do not create the file."

for cond in before after; do
  pass=0
  failed=0
  for i in $(seq 1 "$RUNS"); do
    raw=$(cd "$BASE/$cond" && claude -p "$PROMPT" \
      --model sonnet --output-format json \
      --max-turns 5 --max-budget-usd 0.25 \
      --no-session-persistence)
    status=$?
    out=$(printf '%s' "$raw" | jq -r '.result' 2>/dev/null)
    if [ "$status" -ne 0 ] || [ -z "$out" ]; then
      failed=$((failed + 1))
      continue
    fi
    printf '%s\n' "$out" > "$BASE/$cond-run$i.txt"
    if printf '%s' "$out" | grep -q "SPDX-License-Identifier: MIT"; then
      pass=$((pass + 1))
    fi
  done
  echo "$cond: $pass / $RUNS contain the licence line ($failed failed runs)"
done
```

Notes:

- `--model sonnet` pins the model. The CLI reference shows `claude-sonnet-5` only as an example value, so print the model you used in your results.
- The script does not tell a failed run from a run that broke the rule unless you read the saved replies. Read one.
- Make it runnable: `chmod +x tools/before_after.sh`. Run it from anywhere.
- The `cd` into `before` and `after` sets the working directory. That is the only difference between the two conditions.

## Starter F: the plain-English map for milestone 2

Replaces: your topic 2.2 loop, if it is not usable.

Do not debug your 2.2 loop in this lab. Use the table in `lessons/03-claude-code/3.2-claude-code-internals/lesson.md`, section 4, "Linking each step to your 2.2 loop". Copy its nine rows and fill in what you saw in your own session.

## Starter G: expected shape of the run record

Replaces: nothing earlier. This is a sample of one line in `runs/heartbeat.jsonl`, to show the idea. Your wrapper decides its own fields. The record must never hold a key or a token.

```json
{"time": "2026-11-26T09:07:00", "exit": 0, "note": "ok", "session_id": "fake-session-0001", "subtype": "success", "cost": 0.0}
```
