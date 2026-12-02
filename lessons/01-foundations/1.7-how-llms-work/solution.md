Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.7 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

Every number in this file is hand arithmetic from the rules in the lesson. None of it is program output.

---

## Part A — Exercise: the toy text generator

### A.1 Reference `toy_generate.py`

```python
"""Toy text generator. Learning prototype. This is not a language model."""
import math
import random
from collections import Counter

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

STANDARD_PROMPT = ["The", "tea", "is"]


def predict(tokens):
    """The 'model': return the distribution for the next token."""
    if not tokens:
        raise ValueError(
            "The prompt is empty. Give at least one token, for example ['The', 'tea', 'is']."
        )
    last = tokens[-1]
    if last not in NEXT:
        raise ValueError(
            f"The toy model has no row for the token {last!r}. "
            f"End the prompt with one of: {sorted(NEXT)}."
        )
    return NEXT[last]


def _ranked(probs):
    """Tokens from most to least likely."""
    return sorted(probs.items(), key=lambda item: item[1], reverse=True)


def apply_settings(probs, temperature=1.0, top_k=None, top_p=None):
    """Return a new distribution after temperature, top-k and top-p. It sums to 1."""
    if temperature < 0:
        raise ValueError(
            f"temperature must be 0 or more, got {temperature}. Use 0 for greedy, 1.0 for no change."
        )
    if top_k is not None and top_k < 1:
        raise ValueError(f"top_k must be 1 or more, got {top_k}. Use None to turn top-k off.")
    if top_p is not None and not 0 < top_p <= 1:
        raise ValueError(
            f"top_p must be above 0 and at most 1, got {top_p}. Use None to turn top-p off."
        )

    if temperature == 0:
        # Greedy. At zero all the weight goes to the maximum, so there is nothing to divide.
        return {max(probs, key=probs.get): 1.0}

    # Temperature: scores divided by the temperature, then softmax.
    scaled = {tok: math.log(p) / temperature for tok, p in probs.items()}
    total = sum(math.exp(s) for s in scaled.values())
    kept = {tok: math.exp(s) / total for tok, s in scaled.items()}

    if top_k is not None:
        kept = dict(_ranked(kept)[:top_k])

    if top_p is not None:
        # Decision: the running total uses the probabilities as they are after the
        # temperature step. It is NOT rescaled after top-k. This is the same order of
        # work as the lesson's toy sampler, so the two give the same kept set.
        survivors, running = {}, 0.0
        for tok, prob in _ranked(kept):
            survivors[tok] = prob
            running += prob
            if running > top_p:
                break
        kept = survivors

    # Redistribute the probability among the tokens that are left.
    total = sum(kept.values())
    return {tok: prob / total for tok, prob in kept.items()}


def generate(prompt_tokens, max_tokens, temperature=1.0, top_k=None, top_p=None):
    """Predict, sample, append, repeat. Stop on END or at max_tokens."""
    if not isinstance(max_tokens, int) or max_tokens < 1:
        raise ValueError(f"max_tokens must be a whole number of 1 or more, got {max_tokens!r}.")

    context = list(prompt_tokens)  # a copy, so the caller's list is not changed
    new_tokens = []

    while True:
        if len(new_tokens) == max_tokens:                               # 1. check the cap
            stop_reason = "max_tokens"
            break
        probs = predict(context)                                        # 2. predict
        probs = apply_settings(probs, temperature, top_k, top_p)        # 3. settings
        token = random.choices(list(probs), weights=list(probs.values()))[0]  # 4. pick
        if token == END:                                                # 5. natural finish
            stop_reason = "end_turn"
            break
        context.append(token)                                           # 6. append
        new_tokens.append(token)

    return {
        "tokens": new_tokens,
        "text": " ".join(new_tokens),
        "stop_reason": stop_reason,
        "output_tokens": len(new_tokens),
    }


def report(runs, max_tokens, temperature=1.0, top_k=None, top_p=None):
    """Run the standard prompt many times and count what happened."""
    stop_reasons = Counter()
    texts = Counter()
    purple = 0
    for _ in range(runs):
        result = generate(STANDARD_PROMPT, max_tokens, temperature, top_k, top_p)
        stop_reasons[result["stop_reason"]] += 1
        texts[result["text"]] += 1
        if "purple" in result["tokens"]:
            purple += 1
    return {
        "stop_reasons": dict(stop_reasons),
        "purple_share": purple / runs,
        "top_texts": texts.most_common(3),
    }


if __name__ == "__main__":
    settings_list = [
        {"temperature": 1.0},
        {"temperature": 0.5},
        {"temperature": 2.0},
        {"temperature": 0},
        {"temperature": 1.0, "top_k": 2},
        {"temperature": 1.0, "top_p": 0.85},
    ]
    for settings in settings_list:
        result = report(2000, 12, **settings)
        print(settings)
        print("  stop reasons:", result["stop_reasons"])
        print("  share with 'purple':", round(result["purple_share"], 3))
        for text, count in result["top_texts"]:
            print(f"  {count:5d}  {text}")
```

### A.2 The reasoning for each decision

**Three functions that match three boxes of the diagram.** `predict` is the model box. `apply_settings` is the softmax and filter boxes. The `random.choices` line is the pick box. Keeping them apart means you can test the arithmetic in `apply_settings` with exact numbers and no randomness (check 2). If the settings were mixed into the loop, every test would be a statistical one.

**`apply_settings` returns probabilities that sum to 1.** The lab left the kept weights unscaled and relied on `random.choices` treating weights as relative. That works for picking. It does not work for printing or checking, because `{"very": 0.4, "hot": 0.3}` does not tell a reader that "very" now has a 57% chance. Rescaling makes "redistribute the probability among those K" visible as numbers.

**Temperature 0 is handled before any arithmetic.** Dividing a score by zero raises `ZeroDivisionError` (common mistake 7). At zero, all the weight goes to the maximum, so the function returns the top token with probability 1.0. The rest of the loop then needs no special case: `random.choices` with one token always returns it.

**A new dictionary is built at every stage.** `kept` is always a fresh dictionary. Nothing writes into `probs`, so `NEXT` is never changed. If you had written `probs[tok] = ...` or `del probs[tok]`, the first call with `top_k=2` would have removed tokens from the "model" for the rest of the program. Check 2k catches that.

**`None` means off, tested with `is not None`.** The lesson's toy writes `if top_k:`. That is fine there. Here a caller who passes `top_k=0` has made a mistake, and the function should say so, not silently ignore the setting. So zero is rejected by the validation, and `None` is the only "off".

**Settings are validated at the top.** A negative temperature would flip the distribution: the least likely token would become the most likely. A `top_p` of 0 or 1.5 has no meaning under the rule. Failing early with a message that names the value and the fix is cheaper than a strange output later.

**The top-k then top-p decision.** The reference measures top-p's running total on the values left by the temperature step, without rescaling after top-k. Reason: it matches the order of work in the lesson's toy sampler, so the two keep the same set. The other choice, rescale after top-k and then apply top-p, is also defensible. It means "top-p of what is left". The sources do not say what real libraries do, so neither is "the right one". What matters is that you chose on purpose and wrote the choice down.

**The cap is checked first in the loop.** With this order a run can never produce more than `max_tokens` tokens, and a run that has produced exactly `max_tokens` tokens is reported as `"max_tokens"` even if the next pick would have been `END`. That is this toy's rule, chosen because it is simple and strict. For how a real model finishes, see lesson 3.16: the end-token mechanism there is the lesson's reading of the sources, not a quoted statement.

**`END` is never appended and never counted.** It is a signal to the loop, not part of the answer. If it leaked into `text`, every caller would have to strip it.

**The stop reason is always returned.** The text `very very very` does not tell a caller whether the answer is finished. `stop_reason` does. This mirrors what you read from a real response: text, `stop_reason` and an output token count.

**`context = list(prompt_tokens)`.** "Append" in the lesson means the chosen token joins the text and becomes input to the next prediction. The copy lets the loop do that without changing the caller's list (check 3d).

**No seed.** A fixed seed would make every run identical and hide the thing this topic is about. The checks use many runs and wide ranges for that reason.

### A.3 Reference `predictions.md`

The first-step distribution is the row for `"is"`: very 0.4, hot 0.3, cold 0.2, purple 0.1.

`"purple"` can only be picked at the first step. No other row contains it. So the share of runs that contain `"purple"` equals the probability of `"purple"` at the first step.

| # | Setting | First-step distribution | Share with "purple" | Arithmetic |
|---|---|---|---|---|
| 1 | temperature 1.0 | very 0.40, hot 0.30, cold 0.20, purple 0.10 | 0.10 | The row unchanged. |
| 2 | temperature 0.5 | very 0.53, hot 0.30, cold 0.13, purple 0.03 | 0.03 | Dividing a score by 0.5 doubles it, which squares each probability: 0.16, 0.09, 0.04, 0.01. Sum 0.30. Divide each by 0.30. |
| 3 | temperature 2.0 | very 0.33, hot 0.28, cold 0.23, purple 0.16 | 0.16 | Dividing a score by 2 takes the square root of each probability: 0.632, 0.548, 0.447, 0.316. Sum 1.944. Divide each by 1.944. |
| 4 | temperature 0 | very 1.00 | 0 | Greedy: the top token only. |
| 5 | top_k=2 | very 0.57, hot 0.43 | 0 | Keep 0.4 and 0.3. Sum 0.7. Divide each by 0.7. |
| 6 | top_p=0.85 | very 0.44, hot 0.33, cold 0.22 | 0 | 0.4 is not more than 0.85. 0.7 is not. 0.9 is, so three are kept. Divide each by 0.9. (0.85 avoids the exact 0.8 running totals in later rows.) |

**Setting 4, exact output.** The text is `very` twelve times, and the stop reason is `max_tokens`. Greedy picks "very" after "is" (0.4 is the largest). The row for "very" has "very" as its own top token (0.5). So greedy picks "very" again, forever. Only the cap ends it.

**What the script output should look like for setting 1.** The three most common texts are `hot` (about 0.3 × 0.8 = 24% of runs), `cold` (about 0.2 × 0.8 = 16%) and `purple` (about 10%). Nearly every run ends with `end_turn`. Fewer than 1 run in 100 hits the cap of 12.

**If your "actual" was off.** Over 2,000 runs, a share of 0.10 normally lands between about 0.08 and 0.12. A gap larger than 0.03 is almost always an arithmetic slip or a fault in the code, not chance.

A point worth writing down: in settings 2 and 3 the order of the tokens did not change. "very" is the most likely token at every temperature. Temperature reshapes. It does not reorder. That is why temperature 0 and `top_k=1` give the same output (check 3b).

### A.4 Reference `explain.md`

**Part 1 — the diagram**

```mermaid
flowchart TD
    P["prompt_tokens, for example The / tea / is"] --> K{"len(new_tokens) == max_tokens?"}
    K -- "yes" --> M["stop_reason = max_tokens"]
    K -- "no" --> R["predict(context): the row of NEXT for the last token"]
    R --> S["apply_settings: temperature, then top-k, then top-p, then rescale to sum to 1"]
    S --> C["random.choices: pick one token"]
    C --> E{"token == END?"}
    E -- "yes" --> N["stop_reason = end_turn"]
    E -- "no" --> A["append the token to context and to new_tokens"]
    A --> K
    M --> O["return tokens, text, stop_reason, output_tokens"]
    N --> O
```

Compared with the lesson's diagram 2:

| Box in diagram 2 | In the toy |
|---|---|
| Your prompt (text) | Faked. The prompt arrives already split into a list. |
| Tokenizer (splits text into tokens, "as numbers the model can take in") | Missing. Tokens are whole words that the caller typed, and they stay as words, not numbers. |
| Model | Faked by `predict`, a lookup in `NEXT` that sees only the last token. A real model uses its whole context window. |
| One raw score for every token in the vocabulary | Partly. `math.log` rebuilds scores from made-up probabilities, for a handful of tokens. |
| Softmax, with temperature | Real. In `apply_settings`. |
| Optional filters: top-k, top-p | Real. In `apply_settings`. |
| Pick one token | Real. `random.choices`, or the greedy case. |
| Append the token | Real. `context.append(token)`. |
| Stop? | Real in shape: natural finish or cap. The `END` token is the toy's own device. |
| Turn tokens back into text | Faked. A join with spaces. |

A strong diagram shows the arrow from "append" going back to the cap check and the predict step, not back to the prompt. The longer text is the input to the next prediction.

**Part 2 — "The tea is purple"**

A reference answer:

> No step of my loop could have stopped it. The loop checks the cap, predicts, applies settings, picks, checks for END and appends. None of those compares a token with the truth. `NEXT` stands in for what a real model absorbed in training. Pretraining rewards one thing: predicting the next word from the text so far, on a corpus with no true or false labels. So the table holds how likely a continuation is, not whether it is correct, and "purple" has a real chance because it is a fluent continuation. Temperature 0 would remove "purple" here, but only because it happens to be the least likely token. Greedy picks the most likely token, and the most likely token is not guaranteed to be the true one. In my toy, greedy gives "very very very", which is not a true statement about tea either.

What a strong answer must contain:

- "No step" or "none". Not "the sampling step" and not "the filter step".
- That the table or the model holds likelihood, learned from next-word prediction on unlabeled text.
- That temperature 0 changes which token is picked, not whether it is true.

A weaker answer says "top-k removes false tokens". Top-k removes unlikely tokens. In this table the false-looking token happens to be unlikely. Nothing makes that so in general. The lesson's first cause of hallucination is exactly the case where patterns cannot predict the fact: arbitrary, rarely-mentioned facts.

**Part 3 — greedy**

A reference answer:

> Setting 4 prints "very" twelve times. Greedy always takes the most likely token, and the row for "very" has "very" as its most likely next token, so the loop can never leave it. The stop reason is `max_tokens`, which tells the caller the answer was cut off by the cap and did not finish naturally.

Keep one caution in mind. The toy repeats because this table was built that way. The claim about real models comes from the Hugging Face docs: greedy search "breaks down when generating longer sequences because it begins to repeat itself". The toy illustrates the claim. It does not prove it.

---

## Part A2 — Exercise Part 2: cost, thinking replies and min-p (added 2026-11, deepening)

### A2.1 Reference `toy_extras.py`

```python
"""Extras for topic 1.7. Learning prototype. Standard library only."""


def apply_min_p(probs, min_p):
    """Keep tokens at least min_p times as likely as the top token, then rescale to 1."""
    if not probs:
        raise ValueError("probs is empty. Pass a distribution with at least one token.")
    if not 0 < min_p <= 1:
        raise ValueError(
            f"min_p must be above 0 and at most 1, got {min_p}. Typical values are 0.01 to 0.2."
        )
    # Decision: a token exactly on the cut-off is kept (>=). The source does not say
    # what real libraries do, so this is our choice. The top token always passes,
    # because min_p is at most 1.
    cutoff = min_p * max(probs.values())
    kept = {tok: p for tok, p in probs.items() if p >= cutoff}
    total = sum(kept.values())
    return {tok: p / total for tok, p in kept.items()}


def chat_cost(system_tokens, turns, in_price, out_price, cache_read_multiplier=None):
    """Cost of a chat where the whole history is sent again every turn.

    With cache_read_multiplier set, earlier tokens are priced at in_price * multiplier.
    This ignores the cost of WRITING the cache (the lesson does not give it), so the
    cached figure is a floor, not a bill.
    """
    if system_tokens < 0:
        raise ValueError(f"system_tokens must be 0 or more, got {system_tokens}.")
    if not turns:
        raise ValueError("turns is empty. Pass at least one (user_tokens, output_tokens) pair.")
    if cache_read_multiplier is not None and not 0 <= cache_read_multiplier <= 1:
        raise ValueError(
            f"cache_read_multiplier must be between 0 and 1, got {cache_read_multiplier}. "
            "Use None for no cache."
        )

    history = system_tokens
    per_turn_input = []
    effective_input = 0.0
    total_output = 0
    for number, (user, output) in enumerate(turns, start=1):
        if user < 0 or output < 0:
            raise ValueError(f"Turn {number} has a negative token count: {(user, output)}.")
        sent = history + user                       # the whole history plus the new message
        per_turn_input.append(sent)
        if cache_read_multiplier is None or number == 1:
            effective_input += sent                 # every token at full price
        else:
            effective_input += history * cache_read_multiplier + user
        total_output += output
        history = sent + output                     # the reply joins the next turn's input

    dollars = effective_input / 1_000_000 * in_price + total_output / 1_000_000 * out_price
    return {
        "per_turn_input": per_turn_input,
        "total_input": sum(per_turn_input),
        "total_output": total_output,
        "dollars": dollars,
    }


def read_response(message):
    """Read a Claude-shaped reply without assuming the first block is text."""
    text_parts, skipped = [], []
    for block in message.content:
        if block.type == "text":
            text_parts.append(block.text)
        else:
            skipped.append(block.type)
    usage = message.usage
    details = getattr(usage, "output_tokens_details", None)
    thinking = getattr(details, "thinking_tokens", 0) if details is not None else 0
    output = usage.output_tokens
    return {
        "text": "".join(text_parts),
        "skipped_types": skipped,
        "thinking_tokens": thinking,
        "output_tokens": output,
        "thinking_share": thinking / output if output else 0.0,
        "stop_reason": message.stop_reason,
    }
```

### A2.2 The reasoning for each decision

**`apply_min_p`.** The lesson describes `min_p` as a minimum probability "scaled by the probability of the most likely token". So the cut-off is `min_p * top_probability`. Because `min_p` is at most 1, the top token always passes, so the result is never empty. A value of 0 would keep everything and silently turn the setting off, and a value above 1 would keep nothing, so both are rejected. Rescaling at the end follows the same reasoning as in Part 1. A new dictionary is built, so the input is never touched. The `>=` choice is ours and is written in a comment. The checks avoid exact boundaries because decimal storage can push a value either side of the line.

**`chat_cost`: history is the loop variable.** `history` is "everything sent so far plus the replies". Each turn sends `history + user` and then grows by `output`. That one variable is the mechanism of the lesson: the reply becomes part of the next turn's input, and the whole history is sent again. A common slip is to add only the new user message to the input, which makes cost grow linearly instead of faster.

**The cached figure is a floor.** The multiplier branch prices earlier tokens at 0.05 of the input price and only the new user message at full price. It leaves out the cost of writing the cache, because the lesson does not give that number, and it assumes every earlier token is read from cache, which the lesson did not verify for a real conversation. Printing the number without saying that would imply a saving the sources do not promise. The comment in the function says so. A multiplier of 1.0 must equal "no cache", and one turn must be unchanged by the multiplier: those two checks catch a branch that charges the first turn wrongly.

**Validation first.** An empty `turns` list would return a cost of zero with no error. A negative count would reduce a bill. Both are silent wrong answers, so both raise.

**`read_response`: loop, filter by type, never index.** It follows the lesson's rule for common mistake 10. It also records which block types it skipped, so a caller can see "this reply had a non-text block" without the code depending on a type name. It returns an empty string when there is no text block, which is what happens when a small `max_tokens` is spent on thinking, and it returns `stop_reason` so the caller can tell why the text is empty. `getattr` handles a reply with no `output_tokens_details`, because the lesson says only that the field is sometimes shown. `thinking / output if output else 0.0` avoids a division by zero on an empty reply.

### A2.3 Reference `predictions2.md`

| Item | Value | Arithmetic |
|---|---|---|
| Per-turn input | 700, 1200, 1700, 2200, 2700 | Turn 1: 500 + 200. After it the history is 700 + 300 = 1000. Turn 2: 1000 + 200 = 1200. Each turn adds 500. |
| Total input | 8500 | 700 + 1200 + 1700 + 2200 + 2700. |
| Total output | 1500 | 5 x 300. |
| Dollars, no cache | 0.032 | 8500 / 1,000,000 x 2 = 0.017. 1500 / 1,000,000 x 10 = 0.015. |
| Dollars, multiplier 0.05 | 0.0187 | Effective input: turn 1 = 700. Turn 2 = 1000 x 0.05 + 200 = 250. Turn 3 = 1500 x 0.05 + 200 = 275. Turn 4 = 2000 x 0.05 + 200 = 300. Turn 5 = 2500 x 0.05 + 200 = 325. Sum 1850. 1850 / 1,000,000 x 2 = 0.0037. Add 0.015. |
| `apply_min_p`, `min_p=0.4`, table `a 0.5, b 0.3, c 0.15, d 0.05` | `a`, `b` kept: 0.625 and 0.375 | Cut-off 0.4 x 0.5 = 0.2. 0.15 and 0.05 are below it. Rescale by 0.8. |
| Same table, `min_p=0.08` | All four kept, unchanged | Cut-off 0.04. 0.05 is above it. (0.1 would put `d` exactly on the cut-off, 0.05, which is why this exercise uses 0.08.) |

### A2.4 Reference `explain2.md`

**1. Turn 5 versus turn 1.** The user typed 200 tokens each time, but the input of turn 5 is 2,700 tokens against 700 for turn 1, about 3.9 times more, because the history, including every earlier reply, is sent again. The price per token did not change, so the bill grows because the token count grows. The cached figure ($0.0187 against $0.032) shows how much of the input cost could go if earlier tokens are read from a cache at 0.05 of the input price. It does not tell you the real bill: it ignores the cost of writing the cache, and it assumes every earlier token is a cache read. Treat it as a floor.

**2. Prefill, decode, cache.** Prefill processes the input tokens together, as one big matrix operation, to compute their keys and values and produce the first new token. Decode produces output tokens one at a time, and each needs the earlier states, so it is memory-bound. The KV cache stores the keys and values of earlier tokens so they are not recomputed at every step; the cost is memory that grows with sequence length and batch size. These descriptions come from the NVIDIA and Hugging Face pages. That output costs more than input because of this split is **not** stated by any page we read. The pricing page gives only the 5 times ratio. It is our inference, and I would say so.

**3. Temperature 0 and different text.** One research team traces it to floating-point non-associativity: adding the same numbers in a different order gives slightly different rounding. They say kernels change their order of summation with batch size, and server load changes batch size, so the result can vary between calls even with no sampling. They argue that "concurrency plus atomic adds" is not the cause for LLM inference. That is one team's analysis, not a vendor guarantee, so I would not state it as settled fact. The Claude glossary separately says results are not fully deterministic at temperature 0. My test would check properties of the answer, such as the facts it must contain and its stop reason, over several runs, and would never compare one exact string. A seed, where an API offers one, is "best effort".

**4. `min_p`.** The cut-off is `min_p` times the top token's probability, so it moves with how sure the model is. On the sharp row `a 0.9, b 0.05, c 0.05` at 0.2 the cut-off is 0.18, so only `a` stays. On the flat row `a 0.26, b 0.25, c 0.25, d 0.24` the cut-off is 0.052, so all four stay. Top-k would keep the same number on both. The contrast with top-p is our reading of the lesson's description of `min_p`.

---

## Part B — Debug task: the capital-city checker

### B.1 The four faults (the fourth was added 2026-11, deepening)

| # | Symptom | Fault | Lines | Common mistake in lesson section 8 |
|---|---|---|---|---|
| 1 | Every run dies with a simulated 400 error | The request sends `temperature`. The current Claude API removed `temperature`, `top_p` and `top_k`, and a request that sends any of them returns a 400 error | `temperature=0,` inside `ask` | 1 — sending `temperature`, `top_p` or `top_k` to Claude |
| 2 | A sentence that stops in the middle is printed as "Complete answer" | `max_tokens=12` is too small for the answer, and the code never reads `stop_reason`, so it cannot tell a cut-off answer from a finished one | `max_tokens=12,` in `ask`; `return text` in `ask`; the `print("Complete answer:", ...)` line | 9 — reading a cut-off answer as a finished one |
| 3 | The self-test passes on some runs and fails on others | The test compares one answer with one exact string. The model words a correct answer in different ways on different calls | `self_test`, and the `EXPECTED` constant | 2 — expecting the same output every time (and 6 — judging from one run) |
| 4 | About one run in three ends with `AttributeError`, no attribute `text` | `show_usage` reads `message.content[0].text`. It assumes the first block is text. When the reply starts with a block that is not text, that block has no `text` | `answer = message.content[0].text` in `show_usage` | 10 — assuming every reply starts with text, or reading `content[0]` as the text |

### B.2 One-sentence diagnoses

1. `ask` sends `temperature=0`, which the current Claude API no longer accepts, so every request is refused before the model answers.
2. `ask` caps the answer at 12 tokens and throws away `stop_reason`, so two of the three wordings are cut off and the script has no way to know.
3. `self_test` passes only when the model happens to choose one of several correct wordings, so its verdict is a matter of chance.
4. `show_usage` takes the first block of the reply as the text, so it crashes whenever the reply starts with a block that is not text.

### B.3 The fixed code

Only `ask`, `self_test`, the unused `EXPECTED` constant, `show_usage` and the last lines change.

```python
"""Capital-city checker. Learning prototype."""
import sys

from fake_model import FakeClient

MODEL = "claude-sonnet-5-5"
QUESTION = "In one sentence, what is the capital of France and which river runs through it?"
REQUIRED_FACTS = ["Paris", "Seine"]


def ask(client, question):
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        messages=[{"role": "user", "content": question}],
    )
    text = ""
    for block in message.content:
        if block.type == "text":
            text += block.text
    return text, message.stop_reason


def self_test(client, runs=5):
    passed = 0
    for _ in range(runs):
        text, stop_reason = ask(client, QUESTION)
        finished = stop_reason == "end_turn"
        has_facts = all(fact in text for fact in REQUIRED_FACTS)
        if finished and has_facts:
            passed += 1
    return passed, runs


def show_usage(client, question):
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        messages=[{"role": "user", "content": question}],
    )
    # Keep only blocks whose type is "text". Do not assume the first block is text.
    answer = "".join(block.text for block in message.content if block.type == "text")
    details = getattr(message.usage, "output_tokens_details", None)
    thinking = getattr(details, "thinking_tokens", 0)
    print(
        "Billed output tokens:", message.usage.output_tokens,
        "| thinking:", thinking,
        "| words shown:", len(answer.split()),
    )


def make_client():
    if len(sys.argv) > 1 and sys.argv[1] == "real":
        import anthropic  # only needed for the optional real run
        return anthropic.Anthropic()
    return FakeClient()


if __name__ == "__main__":
    client = make_client()
    text, stop_reason = ask(client, QUESTION)
    if stop_reason == "end_turn":
        print("Complete answer:", text)
    else:
        print(f"Not a complete answer (stop_reason={stop_reason}):", text)
    passed, runs = self_test(client)
    print(f"Self-test: {passed}/{runs} runs finished and named Paris and the Seine")
    print("Self-test:", "PASS" if passed == runs else "FAIL")
    show_usage(client, QUESTION)
```

With the fake model you should see, on every run, one of the three full sentences after `Complete answer:`, then `Self-test: 5/5 runs finished and named Paris and the Seine`, then `Self-test: PASS`, then a line such as `Billed output tokens: 13 | thinking: 0 | words shown: 13`, or on about one run in three `Billed output tokens: 53 | thinking: 40 | words shown: 13` (the numbers 13, 13 or 10 depend on which sentence the fake picked; the fake adds 40 thinking tokens when it thinks). This output is hand-worked from the fake's code, not program output.

### B.4 The reasoning for each fix

**Fault 1 — remove the parameter. Do nothing else.** The lesson's fix is exactly this: the parameters no longer exist on the Claude API. There is no replacement to add. A tempting wrong fix is to wrap the call in `try` / `except` and carry on. That hides the error and leaves a script that never gets an answer.

**Fault 2 — two changes, and both are needed.**

- Raise `max_tokens`. The reference uses 1000, the value in the lesson's sample. `max_tokens` caps how many tokens are generated. It does not ask the model for a shorter answer. A cap of 12 does not produce a complete 12-token answer. It produces the first 12 tokens of a longer one.
- Return and check `stop_reason`. Raising the cap alone makes the symptom disappear today and leaves the mistake in place: the next longer answer would be cut off and still printed as complete. Only `end_turn` means the model completed its response naturally. The reference prints any other stop reason by name, so the label "Complete answer" is never wrong.

Raising the cap alone is the most common partial fix. If that is all you did, you fixed the symptom and not the fault.

**Fault 3 — test the fact, over several runs.**

- Why not just update `EXPECTED`? Any single exact string is one of several correct wordings. The test would still pass about one run in three.
- Why not a list of the three known wordings? It would pass against the fake model, because the fake has exactly three. A real model is not limited to three wordings. The optional real run in `debug.md` shows this: the real wording matches none of them.
- So the test checks what must be true of every correct answer: it finished, and it names Paris and the Seine. Then it runs five times, because one answer says little about a system whose output varies. This is the lesson's fix for mistake 2: check outputs over several runs.

The limit of this fix, said plainly: a check for two words is crude. A wrong sentence that happens to contain both words would pass. Later topics (1.9, and module 9) teach better ways to grade model output. For this topic, the point is to stop depending on exact wording and on a single run.

**Fault 4 — loop over the blocks and keep the text ones (added 2026-11, deepening).**

- `message.content[0]` is the first block, not "the text". On Claude, thinking is adaptive: "the model evaluates each request and determines whether to think and how much". A turn that skips thinking has no thinking block, and a turn that thinks may put a non-text block first. The docs say: "Don't build application logic that assumes every assistant turn starts with one." The same is true in the other direction: do not assume the text is first.
- That is why the symptom comes and goes. The code works on the runs where the reply is text only and fails on the runs that start with another block. A fix that wraps the line in `try` / `except AttributeError` would hide the crash and print nothing useful on a third of runs.
- The fix is the loop that `ask` already uses: keep blocks whose `type` is `"text"`. Reuse one habit everywhere you read a reply.
- Why the fix also prints the thinking number: `output_tokens` is the billed total and includes thinking, which is billed as output. On the runs where the fake thinks, the billed count is 40 higher than the words shown. A cost estimate made from the words you can see would be too low, which is common mistake 12. `getattr` guards the `output_tokens_details.thinking_tokens` read, because Python attribute access for it was not run by the content team.
- The block type name `"thinking"` is the fake's own. The fixed code does not depend on it, so it keeps working if the real name differs.

**The cost of the fix.** The fixed script makes seven calls (one ask, five self-test runs, one usage call) where the original made three. Against the fake model that is free. Against a real model, repeated runs cost more. That is the price of knowing how consistent the output is.

### B.5 The comment that states a wrong belief

The line is `temperature=0,  # same answer every time`.

It is wrong twice. First, Claude no longer accepts the setting at all. Second, even where temperature 0 is accepted, the lesson's source says results "will not be fully deterministic": identical inputs can produce different outputs across calls. So temperature 0 was never a guarantee of a repeatable answer, and a test must not rely on one.

Faults 1 and 3 come from the same belief. The colleague set temperature 0 to get one fixed answer, then wrote a test that needs one fixed answer. Fixing fault 1 without fixing fault 3 leaves the belief in the code.
