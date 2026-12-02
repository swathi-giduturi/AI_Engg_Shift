Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check script below (`check_toy.py`) and the numbers stated for it.

# 1.7 Solo exercise — a toy text generator with a full loop

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes for Part 1: 60 for the code, 30 for the predictions and the written part. Part 2 (added 2026-11, deepening) adds about 60 minutes.

**Cost:** none. Only the Python standard library. No account, no API key, no environment variables.

---

## Goal

The lab's sampler made one pick from one table. A model's answer is many picks in a row. In this exercise you write the whole loop from the lesson: **predict, sample, append, repeat**, with a stop. Your program generates short sentences from a tiny made-up "model", and reports why each run stopped.

You then use it to do three things the topic outcome asks for: predict how a setting changes the output, draw the flow, and explain where a false statement can come from.

This is not a language model. The "model" is a lookup table that was invented for this exercise.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `toy_generate.py`.

```python
END = "<end>"  # a special token that means "the answer is finished"

# Made-up next-token probabilities. Not from a real model.
# Key: the last token of the text so far. Value: the distribution for the next token.
NEXT = {
    "is":     {"very": 0.4, "hot": 0.3, "cold": 0.2, "purple": 0.1},
    "very":   {"very": 0.5, "hot": 0.3, "cold": 0.2},
    "hot":    {END: 0.8, "and": 0.2},
    "cold":   {END: 0.8, "and": 0.2},
    "purple": {END: 1.0},
    "and":    {"very": 0.5, "hot": 0.3, "cold": 0.2},
}
```

Three simplifications, so you do not take the wrong lesson from the toy:

- **Tokens are whole words here.** Real tokens can be words, parts of words, characters or bytes.
- **The table looks only at the last token.** A real model uses everything in its context window.
- **`END` is this toy's way to finish naturally.** `END` plays the role of the end-of-turn token in lesson 3.16. A real chat model learns from its training data to emit such a token (the lesson's reading of the sources). The toy hard-codes it in the table instead.

The standard prompt for this exercise is the token list `["The", "tea", "is"]`.

---

## Requirements

### R1. `predict(tokens)`

- Takes the list of tokens so far. Returns the distribution for the next token: the row of `NEXT` for the last token in the list.
- Raises `ValueError` if the list is empty, or if the last token has no row in `NEXT`. The message says what went wrong and what to do about it.

### R2. `apply_settings(probs, temperature=1.0, top_k=None, top_p=None)`

Takes one distribution (a dictionary of token to probability). Returns a **new** dictionary of the tokens that can still be picked, with probabilities that **sum to 1**.

- **Temperature.** Turn the probabilities into scores with `math.log`, divide each score by the temperature, and apply softmax. This is the lab's method.
- **Temperature 0** is greedy. Return a dictionary with only the most likely token, with probability 1.0. Do not divide by zero.
- **Top-k.** Keep the `top_k` most likely tokens.
- **Top-p.** Keep the smallest set of tokens, most likely first, whose running total is more than `top_p`.
- **Order.** Temperature first, then top-k, then top-p. Then rescale what is left so that it sums to 1.
- **`None` means off** for `top_k` and `top_p`.
- **Bad settings raise `ValueError`** with a useful message: a negative temperature, a `top_k` below 1, a `top_p` that is not above 0 and at most 1.
- **Do not change the dictionary you were given.** `NEXT` must be the same after any number of calls.

One decision is left to you: when `top_k` and `top_p` are both set, is top-p's running total measured before or after rescaling the top-k survivors? Pick one, and write your choice and your reason in a comment. The check script never sets both.

### R3. `generate(prompt_tokens, max_tokens, temperature=1.0, top_k=None, top_p=None)`

Runs the loop and returns a dictionary shaped like the fields you read from a real response:

| Key | Value |
|---|---|
| `"tokens"` | The list of generated tokens only. Not the prompt. Never contains `END`. |
| `"text"` | The generated tokens joined with single spaces. |
| `"stop_reason"` | `"end_turn"` or `"max_tokens"`. |
| `"output_tokens"` | How many tokens were generated. `END` is not counted. |

The loop, in this exact order:

1. **Check the cap.** If the number of generated tokens equals `max_tokens`, stop with `"max_tokens"`.
2. **Predict.** Call `predict` on the prompt tokens plus everything generated so far.
3. **Apply the settings** with `apply_settings`.
4. **Pick one token** at random, weighted by the probabilities, with `random.choices`.
5. **If the pick is `END`**, stop with `"end_turn"`. Do not append it.
6. **Otherwise append** the token and go back to step 1.

Also:

- `max_tokens` must be a whole number of 1 or more. Anything else raises `ValueError`.
- Do not change the `prompt_tokens` list that the caller passed in.

### R4. `report(runs, max_tokens, temperature=1.0, top_k=None, top_p=None)`

Calls `generate` on the standard prompt `runs` times with the given settings. Returns a dictionary:

| Key | Value |
|---|---|
| `"stop_reasons"` | A dictionary of stop reason to count, for example `{"end_turn": 1990, "max_tokens": 10}`. Leave out a reason with zero runs. |
| `"purple_share"` | The share of runs, from 0.0 to 1.0, whose generated tokens include `"purple"`. |
| `"top_texts"` | The three most common generated texts, each with its count. |

### R5. Script behaviour

When the file is run as a script, it calls `report` with 2,000 runs and `max_tokens=12` for each of these six settings and prints one labelled block per setting:

1. temperature 1.0
2. temperature 0.5
3. temperature 2.0
4. temperature 0
5. temperature 1.0 with `top_k=2`
6. temperature 1.0 with `top_p=0.85`

Setting 6 uses 0.85, not 0.8, on purpose. Several rows of the table have running totals of exactly 0.8, and a comparison on an exact boundary can go either way because of how decimals are stored.

### R6. Predictions — write these BEFORE you run the script

**Write `predictions.md` before you open `check_toy.py`.** The check script near the end of this file contains the exact numbers you are asked to predict. Do not scroll down to it until `predictions.md` is finished. A prediction made after reading the script proves nothing.

Create `predictions.md`. For each of the six settings in R5, predict:

- a) Which tokens can be picked at the first step (the row for `"is"`), and each one's probability to two decimal places.
- b) The share of runs that contain `"purple"`.
- c) For setting 4 only: the exact text, and the stop reason.

Show your arithmetic. Then run the script, add an "actual" column, and write one sentence for every prediction that was off by more than 0.03.

### R7. Diagram and explanation

Create `explain.md` with three parts.

1. **A diagram of your program.** Draw the flow of `generate` as a flowchart (Mermaid, or a photo of a paper drawing). Label each box with the name of your function or line that does it. Under it, list which boxes of the lesson's diagram 2 your toy has, and which it fakes or lacks.
2. **"The tea is purple".** Your program can print this sentence. In four to six sentences: which step of your loop could have stopped a false sentence? What does `NEXT` stand in for in a real model, and what did the training that produced the real thing reward? Would temperature 0 make the output true?
3. **Greedy.** In two or three sentences: what does setting 4 print, why, and which stop reason tells the caller what happened?

---

## Part 2 — cost, thinking replies and min-p (added 2026-11, deepening)

Part 1 is the generation loop. Part 2 practises the added lesson material: what a conversation costs, how to read a reply that may start with a thinking block, and one more decoding control. Write it in a **new** file, `toy_extras.py`, from a blank file. It is standard library only and costs nothing. **Extra time:** about 60 minutes.

### E1. `apply_min_p(probs, min_p)`

- Takes a distribution (token to probability) and returns a **new** dictionary of the tokens whose probability is at least `min_p` times the probability of the most likely token, rescaled so it sums to 1. (Lesson 3.20: `min_p` is "scaled by the probability of the most likely token".)
- `min_p` must be above 0 and at most 1. An empty `probs` is also an error. Both raise `ValueError` with a message that names the bad value and says what to use.
- The input must not be changed. The most likely token always survives.
- The lesson does not say whether a token exactly on the cut-off is kept. Decide, and write the choice in a comment. The checks avoid exact boundaries.

### E2. `chat_cost(system_tokens, turns, in_price, out_price, cache_read_multiplier=None)`

Models a chat where **the whole history is sent again every turn**.

- `turns` is a list of `(user_tokens, output_tokens)` pairs. Prices are dollars per million tokens.
- Turn 1 input is `system_tokens + user_tokens`. Each later turn's input is everything sent before, plus the earlier reply, plus the new user message.
- Returns a dictionary: `"per_turn_input"` (list of whole tokens sent each turn), `"total_input"`, `"total_output"`, `"dollars"`.
- With `cache_read_multiplier=None`, every input token costs `in_price`.
- With a multiplier such as 0.05, turn 1 is full price. On every later turn, the tokens that were already sent in earlier turns cost `in_price * multiplier`, and only the new user message costs full price. **Say clearly in a comment that this ignores the cost of writing the cache, which the lesson does not give, so the result is a floor and not a bill.**
- Raise `ValueError` (with a useful message) for an empty `turns`, any negative token count, or a multiplier outside 0 to 1.
- Do not change the `turns` list.

### E3. `read_response(message)`

Takes an object shaped like a Claude reply (`message.content` is a list of blocks with a `type`; `message.usage` has `output_tokens` and, sometimes, `output_tokens_details.thinking_tokens`; `message.stop_reason`). Returns a dictionary:

| Key | Value |
|---|---|
| `"text"` | The `text` of every block whose `type` is `"text"`, joined with no separator. Empty string if there is none. |
| `"skipped_types"` | The `type` of every other block, in order. |
| `"thinking_tokens"` | From `usage.output_tokens_details.thinking_tokens`, or 0 if that field is missing. |
| `"output_tokens"` | From `usage.output_tokens`. |
| `"thinking_share"` | `thinking_tokens / output_tokens`, or 0.0 if `output_tokens` is 0. |
| `"stop_reason"` | From `message.stop_reason`. |

It must not assume the first block is text, and it must not crash when there is no text block at all. Do not depend on the name `"thinking"`: the lesson did not verify the real block type names.

### E4. Predictions and written answers

Write `predictions2.md` **before** you open `check_extras.py`. Predict by hand, with arithmetic: for `chat_cost(500, [(200, 300)] * 5, 2.0, 10.0)`, the five per-turn inputs, the total input, and the dollars; and the dollars again with `cache_read_multiplier=0.05`. Predict which tokens `apply_min_p` keeps on `{"a": 0.5, "b": 0.3, "c": 0.15, "d": 0.05}` for `min_p=0.4` and `min_p=0.08`.

Then write `explain2.md` with four short answers (3 to 5 sentences each):

1. Using your `chat_cost` numbers: why does turn 5 cost more than turn 1 when the user typed the same amount, and what does the cached figure tell you and not tell you?
2. Which phase of generation handles the prompt, which makes one token at a time, and what does the KV cache save? Mark which parts of your answer come from sources and which are the lesson's own inference (for example, why output costs more).
3. Two identical calls at temperature 0 gave different text. Give the cause as one research team explains it, say how sure we can be, and say how your test should be written.
4. What does `min_p` do on a sharp distribution and on a flat one, using the numbers `{"a": 0.9, "b": 0.05, "c": 0.05}` and `{"a": 0.26, "b": 0.25, "c": 0.25, "d": 0.24}` at `min_p=0.2`?

---

## Constraints

- Only the Python standard library.
- No API calls, no network, no files read or written by the program.
- No secrets are needed. Do not add any.
- Do not use a random seed to make checks pass. The checks are built for random output.
- Keep the four function names and signatures exactly as given. The check script imports them.

---

## How to check it works

### Check script — `check_toy.py`

**Stop. Have you finished `predictions.md` (R6)?** The script below contains the exact first-step probabilities and the ranges for the purple shares. If you have not written your predictions yet, go back to R6 first. Come back here after.

This is test scaffolding, not part of your answer. Copy it into the same folder.

```python
"""Checks for toy_generate.py. No API calls, no cost."""
import copy

import toy_generate as toy

PROMPT = ["The", "tea", "is"]
IS_ROW = toy.NEXT["is"]
BEFORE = copy.deepcopy(toy.NEXT)


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def matches(actual, expected, tolerance=0.002):
    """Same tokens, and each probability within the tolerance."""
    if sorted(actual) != sorted(expected):
        return False
    return all(abs(actual[tok] - expected[tok]) <= tolerance for tok in expected)


def raises_value_error(function, *args, **kwargs):
    try:
        function(*args, **kwargs)
    except ValueError as exc:
        return len(str(exc)) > 20
    except Exception:
        return False
    return False


# --- Check 1: predict ---
check("1a predict returns the row for the last token", toy.predict(PROMPT) == IS_ROW)
check("1b unknown last token raises ValueError with a useful message",
      raises_value_error(toy.predict, ["The", "zebra"]))
check("1c empty prompt raises ValueError with a useful message",
      raises_value_error(toy.predict, []))

# --- Check 2: apply_settings (exact numbers, no randomness) ---
check("2a temperature 1.0 gives the row back",
      matches(toy.apply_settings(IS_ROW),
              {"very": 0.4, "hot": 0.3, "cold": 0.2, "purple": 0.1}))
check("2b temperature 0.5 sharpens",
      matches(toy.apply_settings(IS_ROW, temperature=0.5),
              {"very": 0.5333, "hot": 0.3, "cold": 0.1333, "purple": 0.0333}))
check("2c temperature 2.0 flattens",
      matches(toy.apply_settings(IS_ROW, temperature=2.0),
              {"very": 0.3254, "hot": 0.2818, "cold": 0.2301, "purple": 0.1627}))
check("2d temperature 0 is greedy",
      matches(toy.apply_settings(IS_ROW, temperature=0), {"very": 1.0}))
check("2e top_k=2 keeps two and rescales",
      matches(toy.apply_settings(IS_ROW, top_k=2), {"very": 0.5714, "hot": 0.4286}))
check("2f top_p=0.85 keeps three and rescales",
      matches(toy.apply_settings(IS_ROW, top_p=0.85),
              {"very": 0.4444, "hot": 0.3333, "cold": 0.2222}))
check("2g top_p=0.5 keeps two and rescales",
      matches(toy.apply_settings(IS_ROW, top_p=0.5), {"very": 0.5714, "hot": 0.4286}))
check("2h temperature 0.5 then top_k=2",
      matches(toy.apply_settings(IS_ROW, temperature=0.5, top_k=2),
              {"very": 0.64, "hot": 0.36}))
check("2i a one-token row survives every setting",
      matches(toy.apply_settings(toy.NEXT["purple"], temperature=0.5, top_p=0.5),
              {toy.END: 1.0}))
for label, kwargs in [("negative temperature", {"temperature": -1}),
                      ("top_k=0", {"top_k": 0}),
                      ("top_p=0", {"top_p": 0}),
                      ("top_p=1.5", {"top_p": 1.5})]:
    check(f"2j {label} raises ValueError with a useful message",
          raises_value_error(toy.apply_settings, IS_ROW, **kwargs))
check("2k NEXT was not changed", toy.NEXT == BEFORE)

# --- Check 3: generate (fixed outcomes) ---
out = toy.generate(PROMPT, max_tokens=10, temperature=0)
check("3a greedy repeats 'very' until the cap", out["tokens"] == ["very"] * 10)
check("3a greedy stop reason is max_tokens", out["stop_reason"] == "max_tokens")
check("3a text and output_tokens agree with tokens",
      out["text"] == " ".join(["very"] * 10) and out["output_tokens"] == 10)

out = toy.generate(PROMPT, max_tokens=10, temperature=2.0, top_k=1)
check("3b top_k=1 behaves like greedy at any temperature", out["tokens"] == ["very"] * 10)

out = toy.generate(["purple"], max_tokens=5)
check("3c END as the first pick gives an empty end_turn result",
      out["tokens"] == [] and out["text"] == "" and out["stop_reason"] == "end_turn"
      and out["output_tokens"] == 0)

prompt = ["The", "tea", "is"]
toy.generate(prompt, max_tokens=5)
check("3d the caller's prompt list was not changed", prompt == ["The", "tea", "is"])
check("3e max_tokens=0 raises ValueError with a useful message",
      raises_value_error(toy.generate, PROMPT, 0))

# --- Check 4: generate (many runs; wide ranges because output is random) ---
RUNS = 2000


def purple_runs(**settings):
    return sum("purple" in toy.generate(PROMPT, max_tokens=50, **settings)["tokens"]
               for _ in range(RUNS))


results = [toy.generate(PROMPT, max_tokens=50) for _ in range(RUNS)]
check("4a at temperature 1.0 almost every run ends naturally",
      sum(r["stop_reason"] == "end_turn" for r in results) >= RUNS - 10)
check("4b END never appears in tokens or text",
      all(toy.END not in r["tokens"] and toy.END not in r["text"] for r in results))
check("4c every natural ending follows hot, cold or purple",
      all(r["tokens"][-1] in ("hot", "cold", "purple")
          for r in results if r["stop_reason"] == "end_turn"))
check("4d output_tokens equals the number of tokens",
      all(r["output_tokens"] == len(r["tokens"]) for r in results))

count = sum("purple" in r["tokens"] for r in results)
check(f"4e temperature 1.0: purple share in range (got {count} of {RUNS})",
      150 <= count <= 250)
count = purple_runs(temperature=0.5)
check(f"4f temperature 0.5: purple share in range (got {count} of {RUNS})",
      35 <= count <= 100)
count = purple_runs(temperature=2.0)
check(f"4g temperature 2.0: purple share in range (got {count} of {RUNS})",
      270 <= count <= 385)
check("4h top_k=2: purple never appears", purple_runs(top_k=2) == 0)
check("4i top_p=0.85: purple never appears", purple_runs(top_p=0.85) == 0)

short = [toy.generate(PROMPT, max_tokens=3) for _ in range(RUNS)]
count = sum(r["stop_reason"] == "max_tokens" for r in short)
check(f"4j max_tokens=3: about 34% of runs hit the cap (got {count} of {RUNS})",
      600 <= count <= 760)
check("4k a capped run has exactly max_tokens tokens",
      all(r["output_tokens"] == 3 for r in short if r["stop_reason"] == "max_tokens"))
check("4l a natural ending has fewer than max_tokens tokens",
      all(r["output_tokens"] < 3 for r in short if r["stop_reason"] == "end_turn"))

# --- Check 5: report ---
rep = toy.report(200, 10, temperature=0)
check("5a greedy report: every run hit the cap", rep["stop_reasons"] == {"max_tokens": 200})
check("5b greedy report: no purple", rep["purple_share"] == 0)
check("5c greedy report: one text, 200 times",
      len(rep["top_texts"]) == 1 and rep["top_texts"][0][1] == 200)
check("5d NEXT is still unchanged at the end", toy.NEXT == BEFORE)
```

Run it:

```bash
python3 check_toy.py
```

**Pass mark:** every line starts with `PASS`.

- Checks 1, 2, 3 and 5 have fixed outcomes. A `FAIL` there is a fault in your code.
- Check 4 uses random output with wide ranges. If one line of check 4 fails once, run the script again. If the same line fails twice, it is a fault in your code, not bad luck.
- If check 4j gives a number near 440 where about 680 is expected, or check 4k or 4l fails, your loop checks the cap in a different place from R3. Reread the loop order.

### Check script for Part 2 — `check_extras.py` (added 2026-11, deepening)

**Stop. Have you finished `predictions2.md` (E4)?** This script contains the exact numbers. Come back after.

Test scaffolding, not part of your answer. It uses mock replies, so it needs no API key. Copy it next to `toy_extras.py`.

```python
"""Checks for toy_extras.py (Part 2). No API calls, no cost."""
import copy
from types import SimpleNamespace

import toy_extras as ex

IS_ROW = {"very": 0.4, "hot": 0.3, "cold": 0.2, "purple": 0.1}
SHARP = {"a": 0.9, "b": 0.05, "c": 0.05}
FLAT = {"a": 0.26, "b": 0.25, "c": 0.25, "d": 0.24}


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def close(actual, expected, tolerance=0.001):
    return abs(actual - expected) <= tolerance


def matches(actual, expected, tolerance=0.002):
    if sorted(actual) != sorted(expected):
        return False
    return all(abs(actual[tok] - expected[tok]) <= tolerance for tok in expected)


def raises_value_error(function, *args, **kwargs):
    try:
        function(*args, **kwargs)
    except ValueError as exc:
        return len(str(exc)) > 20
    except Exception:
        return False
    return False


# --- E1: apply_min_p ---
before = copy.deepcopy(IS_ROW)
check("1a min_p=0.6 keeps two",
      matches(ex.apply_min_p(IS_ROW, 0.6), {"very": 0.5714, "hot": 0.4286}))
check("1b min_p=0.3 keeps three",
      matches(ex.apply_min_p(IS_ROW, 0.3), {"very": 0.4444, "hot": 0.3333, "cold": 0.2222}))
check("1c min_p=0.1 keeps all, unchanged",
      matches(ex.apply_min_p(IS_ROW, 0.1), IS_ROW))
check("1d a one-token row survives", matches(ex.apply_min_p({"x": 1.0}, 0.5), {"x": 1.0}))
check("1e sharp keeps 1 token and flat keeps 4 at min_p=0.2",
      len(ex.apply_min_p(SHARP, 0.2)) == 1 and len(ex.apply_min_p(FLAT, 0.2)) == 4)
check("1f the input was not changed", IS_ROW == before)
check("1g min_p=0 raises ValueError with a useful message", raises_value_error(ex.apply_min_p, IS_ROW, 0))
check("1g min_p=1.5 raises ValueError with a useful message", raises_value_error(ex.apply_min_p, IS_ROW, 1.5))
check("1g empty probs raises ValueError with a useful message", raises_value_error(ex.apply_min_p, {}, 0.5))

# --- E2: chat_cost ---
TURNS = [(200, 300)] * 5
turns_before = list(TURNS)
res = ex.chat_cost(500, TURNS, 2.0, 10.0)
check("2a per-turn input", res["per_turn_input"] == [700, 1200, 1700, 2200, 2700])
check("2a totals", res["total_input"] == 8500 and res["total_output"] == 1500)
check("2a dollars", close(res["dollars"], 0.032, 1e-9))
res = ex.chat_cost(500, TURNS, 2.0, 10.0, cache_read_multiplier=0.05)
check("2b cached floor is 0.0187", close(res["dollars"], 0.0187, 1e-9))
check("2b per-turn input is still the full size", res["per_turn_input"] == [700, 1200, 1700, 2200, 2700])
check("2c a large single turn", close(ex.chat_cost(0, [(1_000_000, 1_000_000)], 2.0, 10.0)["dollars"], 12.0, 1e-9))
check("2d one turn: the multiplier changes nothing",
      close(ex.chat_cost(500, [(200, 300)], 2.0, 10.0, cache_read_multiplier=0.05)["dollars"],
            ex.chat_cost(500, [(200, 300)], 2.0, 10.0)["dollars"], 1e-9))
check("2e multiplier 1.0 equals no cache",
      close(ex.chat_cost(500, TURNS, 2.0, 10.0, cache_read_multiplier=1.0)["dollars"], 0.032, 1e-9))
check("2f empty turns raises ValueError", raises_value_error(ex.chat_cost, 500, [], 2.0, 10.0))
check("2f negative system tokens raises ValueError", raises_value_error(ex.chat_cost, -1, TURNS, 2.0, 10.0))
check("2f multiplier 1.5 raises ValueError",
      raises_value_error(ex.chat_cost, 500, TURNS, 2.0, 10.0, cache_read_multiplier=1.5))
check("2g the turns list was not changed", TURNS == turns_before)


# --- E3: read_response ---
def block(kind, **fields):
    return SimpleNamespace(type=kind, **fields)


msg_a = SimpleNamespace(
    content=[block("thinking", thinking="(mock)"), block("text", text="Paris.")],
    usage=SimpleNamespace(output_tokens=348, output_tokens_details=SimpleNamespace(thinking_tokens=312)),
    stop_reason="end_turn",
)
out = ex.read_response(msg_a)
check("3a text is found after a non-text block", out["text"] == "Paris.")
check("3a skipped types, thinking tokens, share",
      out["skipped_types"] == ["thinking"] and out["thinking_tokens"] == 312
      and out["output_tokens"] == 348 and close(out["thinking_share"], 0.8966)
      and out["stop_reason"] == "end_turn")

msg_b = SimpleNamespace(
    content=[block("text", text="Hi")],
    usage=SimpleNamespace(output_tokens=10),
    stop_reason="max_tokens",
)
out = ex.read_response(msg_b)
check("3b no details field: thinking is 0 and nothing crashes",
      out["text"] == "Hi" and out["skipped_types"] == [] and out["thinking_tokens"] == 0
      and out["thinking_share"] == 0.0 and out["stop_reason"] == "max_tokens")

msg_c = SimpleNamespace(
    content=[block("thinking", thinking="(mock)")],
    usage=SimpleNamespace(output_tokens=1024, output_tokens_details=SimpleNamespace(thinking_tokens=1024)),
    stop_reason="max_tokens",
)
out = ex.read_response(msg_c)
check("3c no text block at all: empty text, no crash",
      out["text"] == "" and out["skipped_types"] == ["thinking"] and close(out["thinking_share"], 1.0))

msg_d = SimpleNamespace(content=[], usage=SimpleNamespace(output_tokens=0), stop_reason="end_turn")
check("3d zero output tokens: share is 0.0, no ZeroDivisionError",
      ex.read_response(msg_d)["thinking_share"] == 0.0)
```

Run it: `python3 check_extras.py`. **Pass mark:** every line starts with `PASS`. All the checks have fixed outcomes, so a `FAIL` is a fault in your code.

### Check your script output

```bash
python3 toy_generate.py
```

You should see six labelled blocks. Compare them with your `predictions.md`. Do not expect your numbers to equal your predictions exactly. They should be close.

### Check the written parts

There is no script for `predictions.md`, `explain.md`, `predictions2.md` and `explain2.md`. Grade them with `rubric.md`, then compare them with `solution.md`.

### Then grade yourself

Open `rubric.md` and grade your work. After that, read `solution.md` and compare.

Keep `toy_generate.py` and `explain.md`. Topic 1.8 builds on the idea of counting tokens, and your diagram is useful revision before topic 2.1.
