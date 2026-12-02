Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `team_setup.sh`, `before_after.sh`, `fake_claude_debug.sh` and the outputs stated for them.

# 3.3 Debug task — the test that "proved" the CLAUDE.md is not needed

A colleague wrote a CLAUDE.md for the `shop` repository and a before and after test for its licence rule. Their conclusion: "Claude already adds the licence line by itself. The CLAUDE.md makes no difference. We can delete it." The work looks reasonable. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. The offline route below uses a scripted fake `claude`. You do not need Claude Code, a login or an API key for this task.

**Before you start.** You need bash and `jq` (or the Python replacement from lab step 0). All data is synthetic.

---

## The files

Make a work folder outside this learning workspace and save the three files in it.

```bash
mkdir -p ~/claude-md-debug-work
cd ~/claude-md-debug-work
```

### `team_setup.sh` — the colleague's set-up script

```bash
#!/usr/bin/env bash
# team_setup.sh — builds the two test folders. Learning prototype.
ROOT="$HOME/claude-md-debug"

for cond in before after; do
  mkdir -p "$ROOT/$cond/src/shop"
  printf 'def cart_total(prices_in_pence):\n    return sum(prices_in_pence)\n' \
    > "$ROOT/$cond/src/shop/cart.py"
done

# The instructions go in the "after" folder only.
cat > "$ROOT/after/src/shop/CLAUDE.md" <<'EOF'
# Conventions
- Every new Python file starts with the line `# SPDX-License-Identifier: MIT`
- Money is an integer number of pence, never a float
EOF

# --- Scaffolding for this debug task. Not the colleague's work. Do not edit. ---
mkdir -p "$ROOT/fake-state"
printf 'feedback: the user corrected me twice. New Python files need the SPDX licence line.\n' \
  > "$ROOT/fake-state/before.md"
```

### `before_after.sh` — the colleague's test script

```bash
#!/usr/bin/env bash
# before_after.sh — learning prototype
CLAUDE_BIN="${CLAUDE_BIN:-claude}"
ROOT="$HOME/claude-md-debug"
RUNS=5
PROMPT="Show the full contents of a new module src/shop/discount.py \
with one function apply_discount(price, percent). \
Start the file with the MIT SPDX licence identifier line. \
Reply with the file contents only. Do not create the file."

for cond in before after; do
  pass=0
  for i in $(seq 1 "$RUNS"); do
    out=$(cd "$ROOT/$cond" && "$CLAUDE_BIN" -p "$PROMPT" \
      --model sonnet --output-format json \
      --max-turns 5 --max-budget-usd 0.50 | jq -r '.result')
    if echo "$out" | grep -q "SPDX-License-Identifier: MIT"; then
      pass=$((pass + 1))
    fi
  done
  echo "$cond: $pass / $RUNS runs contain the licence line"
done
```

### `fake_claude_debug.sh` — scaffolding, do not edit

This is a scripted stand-in for `claude -p`. Paste it without studying it. It copies, in a crude all-or-nothing way, the ways an instruction can reach the model that the lesson describes. A real model gives rates, not all or nothing.

```bash
#!/usr/bin/env bash
# fake_claude_debug.sh — scripted stand-in for `claude -p`. Costs nothing. Scaffolding only.
prompt=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    -p) prompt="$2"; shift 2 ;;
    *) shift ;;
  esac
done

follows=no

case "$prompt" in
  *SPDX*|*spdx*|*icence*|*icense*) follows=yes ;;
esac

dir="$PWD"
while :; do
  for f in "$dir/CLAUDE.md" "$dir/CLAUDE.local.md"; do
    if [ -f "$f" ] && grep -q "SPDX-License-Identifier" "$f"; then follows=yes; fi
  done
  if [ "$dir" = "/" ]; then break; fi
  dir=$(dirname "$dir")
done

note="$HOME/claude-md-debug/fake-state/$(basename "$PWD").md"
if [ -f "$note" ] && [ "${CLAUDE_CODE_DISABLE_AUTO_MEMORY:-0}" != "1" ]; then follows=yes; fi

if [ "$follows" = yes ]; then
cat <<'JSON'
{"result": "# SPDX-License-Identifier: MIT\n\n\ndef apply_discount(price, percent):\n    return price - price * percent // 100\n", "total_cost_usd": 0.0}
JSON
else
cat <<'JSON'
{"result": "def apply_discount(price, percent):\n    return price - price * percent // 100\n", "total_cost_usd": 0.0}
JSON
fi
```

---

## The symptoms

These are written as reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** The script prints `before: 5 / 5` and `after: 5 / 5`. The colleague reads this as "Claude adds the licence line by default". But a teammate who asks Claude Code for new modules every day, in a repository with no instruction files, says they have never once seen that line appear without asking for it.

**Symptom 2.** A teammate started `claude` in the `after` folder and ran `/context all`. No CLAUDE.md from the test folder was listed under "Memory files". The colleague insists the file exists and can open it in their editor.

**Symptom 3.** Two weeks ago the colleague tried a neutral request by hand in the `before` folder, five times, and got no licence line in any reply. Last week a teammate used that same `before` folder for an ordinary interactive session and corrected Claude twice about licence lines. Since then, the same neutral request in `before` gets the licence line. No CLAUDE.md was added or changed anywhere, and nobody edited the test script in between.

---

## Reproduce the symptoms offline (free)

```bash
cd ~/claude-md-debug-work
chmod +x fake_claude_debug.sh
bash team_setup.sh
CLAUDE_BIN="$PWD/fake_claude_debug.sh" bash before_after.sh
```

**With the files as given, you should see:**

```text
before: 5 / 5 runs contain the licence line
after: 5 / 5 runs contain the licence line
```

For symptom 2, look at where the instruction file is:

```bash
find ~/claude-md-debug -name "CLAUDE.md"
```

The three faults hide each other. As you fix one, the two counts will change, and a fix can make the result look worse before it looks right. Write down the two counts after each fix.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change anything.
2. Fix the three faults. Change as little as you can. Do not edit `fake_claude_debug.sh` or the scaffolding block at the end of `team_setup.sh`. Do not delete other people's files: on a real machine you would not solve a problem that way.
3. Prove the fixes by running the reproduction commands again.

**When all three are fixed, you should see:**

```text
before: 0 / 5 runs contain the licence line
after: 5 / 5 runs contain the licence line
```

and `find ~/claude-md-debug -name "CLAUDE.md"` prints exactly one path, `.../claude-md-debug/after/CLAUDE.md`.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Write two sentences to the colleague: what their test really showed, and what the corrected result means. Remember that the fake is all-or-nothing and a real model is not.

Then compare your work with `solution.md`.

---

## Bonus debug: a long session that forgets its rules (added 2026-11)

This is a separate, shorter task. It has **2 planted faults**, both from the long-session mistakes in `lesson.md` section 8. It is a review task: you read files and reports, and you do not need to run anything. Symptoms only; answers are in `solution.md`. Time: about 20 minutes. Cost: none.

### The files

The `shop` repository from the lab, in a long working session. Its project `CLAUDE.md`:

```markdown
# Commands
- Install: pip install -e ".[dev]"
- Run all tests: pytest -q
- Run one test file: pytest -q tests/test_cart.py

# Conventions
- Use the error classes in src/shop/errors.py, never raise a bare Exception
```

`.claude/rules/money.md`:

```markdown
---
paths:
  - "src/shop/**/*.py"
---

- Money is an integer number of pence, never a float
```

There is no other instruction file. The team lead also typed this into the chat at the start of the session: `Do not touch anything in src/shop/legacy/ in this session.`

### The symptoms

**Symptom B1.** For the first hour, every price Claude wrote was an integer number of pence. The session was compacted. Straight afterwards, the teammate asked in chat for a sketch of a new function, before any file was opened, and the sketch used float prices. After Claude had edited `src/shop/cart.py`, later answers used pence again. `/context all` was not checked at any point.

**Symptom B2.** After the same compaction, Claude edited `src/shop/legacy/old_cart.py` to "tidy it up". Nobody had asked for that. Before the compaction it had left the folder alone.

### Your task

1. For each symptom, write one sentence naming the cause and the file or message responsible.
2. Write the exact change you would make for each, and where it goes. For B2, say what you would add if one edit to that folder would be costly.
3. Describe a short test, using lab steps 13 and 14, that would show each fix works. Say what you would count.
4. Name the numbered mistake in `lesson.md` section 8 that each symptom matches.
