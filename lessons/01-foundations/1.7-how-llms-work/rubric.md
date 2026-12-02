# 1.7 Rubric — grade your own exercise

Use this on your `toy_generate.py`, `predictions.md` and `explain.md` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code, the line of output or the sentence that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_toy.py` runs to the end and every line starts with `PASS` | Run it. A check 4 line that fails once and passes on the next run is acceptable |
| M2 | The loop has all four actions in order: predict, sample, append, repeat | Point at one line for each in `generate` |
| M3 | The loop has two ways to stop, and returns which one happened | Checks 3a and 3c; the `stop_reason` key |
| M4 | Temperature 0 is handled as its own case, with no division by zero | Check 2d; point at the branch |
| M5 | Top-k and top-p cut tokens by the lesson's rules, and the result sums to 1 | Checks 2e, 2f, 2g |
| M6 | The "model" table is never changed by any call | Checks 2k and 5d |
| M7 | Only the standard library is imported. No network, no files, no secrets | Read your imports |
| M8 | `predictions.md` was written before the first run of the script AND before you opened `check_toy.py`, and shows arithmetic for settings 2, 3, 5 and 6 | Be honest. The check script contains the exact numbers, so reading it first voids the prediction. If you did, practise the same arithmetic on the fresh table in `quiz.md` questions 6 and 7 |
| M9 | `explain.md` has a diagram with a loop arrow that goes back to the predict step, and both stop exits | Look at your diagram |
| M10 | `explain.md` says that no step of the loop checks a token against the truth | Point at the sentence |

### Must-have items for Part 2 (added 2026-11, deepening)

| # | Item | How to prove it |
|---|---|---|
| M11 | `check_extras.py` runs to the end and every line starts with `PASS` | Run it. All its checks are fixed, so a FAIL is a fault in your code |
| M12 | `chat_cost` resends the whole history each turn, with the reply included in the next input | Point at the variable that grows by the reply; checks 2a, 2c |
| M13 | `read_response` loops over blocks and filters by `type`, never indexes `content[0]` | Point at the loop; checks 3a, 3c |
| M14 | The cached cost is labelled a floor, with the reason (cache writes not included) | Point at the comment or the sentence in `explain2.md` |
| M15 | `predictions2.md` was written before you opened `check_extras.py`, with arithmetic | Be honest. If you read the script first, redo the arithmetic on the table in `quiz.md` question 13 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20 for Part 1, plus 8 for Part 2 (added 2026-11, deepening: Q11 to Q14).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation | `predict`, `apply_settings` and the pick are separate. The loop does not do softmax arithmetic itself |
| Q2 | Settings validation | A negative temperature, `top_k` below 1 and `top_p` outside "above 0, at most 1" each raise `ValueError` (check 2j) |
| Q3 | Error messages | Each one names the bad value and says what to use. None is just "invalid" |
| Q4 | Top-k with top-p decision | A comment states which way you chose and why |
| Q5 | Cap placement | The cap is checked before the prediction, so no run exceeds `max_tokens` (checks 4j, 4k, 4l) |
| Q6 | Clean result | `END` never appears in `tokens` or `text`, and `output_tokens` equals `len(tokens)` (checks 4b, 4d) |
| Q7 | Prediction accuracy | All six "purple" predictions within 0.03 of the reference in `solution.md`, with arithmetic shown |
| Q8 | Prediction review | Every miss has a sentence that names the slip. "Random variation" is used only where the gap is small |
| Q9 | Diagram mapping | Each box names your function or line, and you list which boxes of the lesson's diagram 2 the toy fakes or lacks |
| Q10 | Explanation quality | Part 2 links the table to pretraining on unlabeled text, and says temperature 0 does not make output true |
| Q11 | `min_p` design | Cut-off is a fraction of the top probability, the top token always survives, the boundary choice is written in a comment, bad values raise `ValueError` with useful messages |
| Q12 | Cost model | The history variable is the only mechanism; no cost figure is hard-coded; prices and multiplier are arguments; invalid input raises before any arithmetic |
| Q13 | Honest limits | `explain2.md` marks which statements come from sources and which are inference (output price, batch-invariance as one team's analysis, cache floor) |
| Q14 | Reply handling | Empty text, no details field and zero output tokens are all handled without a crash, and the code does not depend on a block type name |

**Reading your score:** for Part 1, 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on. For Part 2, 6 to 8 out of 8 with M11 to M15 met is strong; 4 or 5, fix the zeros; 3 or below, redo lesson sections 3.13, 3.17, 3.18 and 3.20.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the settings arithmetic inside the loop? Then you cannot test it without randomness, and every check becomes a statistical one.
- Does `generate` reach into `NEXT` directly, skipping `predict`? Then the "model" cannot be swapped for another table, and the model box of your diagram has no function behind it.
- Does the caller have to read the text to learn whether the answer finished? If there is no `stop_reason`, a cut-off run looks the same as a finished one.
- Is the standard prompt hard-coded inside `generate`? It belongs to `report`. `generate` should work for any prompt that ends in a known token.
- Does your diagram's loop arrow go back to the prompt or to "start"? The appended text, not the original prompt, is the input to the next prediction.
- Does your diagram show the settings acting after the pick? They change the distribution before the pick.
- Does your explanation treat the toy as proof of how a real model behaves? It shows the mechanism of settings and of the loop. It says nothing about what a real model would write.
- (Part 2, added 2026-11, deepening) Does `chat_cost` model the conversation as independent calls, each costing only its new text? Then it hides the lesson's main cost point: history is resent every turn.
- (Part 2) Does your cost function treat the cached figure as the real bill? It is a floor. Writing the cache is not modelled, and the lesson gives no number for it.
- (Part 2) Does `explain2.md` say that prefill, decode and the KV cache explain the price of output? The sources describe the phases. No page we read links them to the price.
- (Part 2) Does any answer present batch invariance as a proven vendor fact? It is one team's analysis.

### Code

- `s / temperature` reached with temperature 0. This gives `ZeroDivisionError`.
- `if top_k:` used as the "is it set" test, so `top_k=0` is silently ignored and never rejected.
- Top-p written with `>=` where the rule says the running total must be more than p. Or the loop breaks before adding the token that crosses the line, so the kept set is one token short.
- Tokens not sorted from most to least likely before top-k or top-p. The code then depends on the order the dictionary was typed in.
- The result of a filter is not rescaled, so `apply_settings` returns numbers that sum to 0.7 or 0.9.
- `END` appended to the tokens and then stripped from the text, so `output_tokens` is one too high.
- The cap compared with `>` where `==` or `>=` is needed, so a run can produce `max_tokens + 1` tokens.
- `prompt_tokens.append(...)` used directly. The caller's list grows with every call (check 3d).
- `del probs[tok]` or `probs[tok] = ...` on the row that came from `NEXT`. The "model" is damaged for every later call.
- A `while True` loop whose only exit is the `END` token. With temperature 0 it never ends.
- A random seed set at the top of the file "to make the checks stable".
- (Part 2) `min_p` compared against the whole table instead of `min_p * max(probs.values())`, so the cut-off ignores how sure the model is.
- (Part 2) `if cache_read_multiplier:` used as the "is it set" test, so a multiplier of 0 is treated as off. 0 means "cache reads are free" and is valid input.
- (Part 2) The multiplier applied to the first turn, or to the new user message. Only tokens sent before this turn are cache reads.
- (Part 2) `message.content[0].text` or `message.content[-1].text` used to read the reply, or `except AttributeError: pass` wrapped around it.
- (Part 2) `thinking / output` with no guard for zero output tokens.
- (Part 2) A hard-coded `"thinking"` block type check, when the lesson did not verify the real names.

### Security

This exercise touches no secret and no outside system, so the list is short. The habits still count.

- Any API key, token or password in any file of the exercise. None is needed. If you added a real call "to compare", the key must come from an environment variable and must not be printed.
- Settings accepted without checks. Later, settings like these may arrive from a config file or a user. A negative temperature here inverts the distribution without any error.
- `eval` or `exec` used to parse a prompt or a setting. Never needed here.
- The largest risk in this topic is not in the code. It is treating fluent output as true. Does your `explain.md` say that output must be validated when it matters? Does any sentence claim that a low temperature, top-k or top-p makes output "safe" or "correct"? Remove that claim. The lesson's source says the techniques that reduce false statements do not eliminate them.
- An error message that prints the whole `NEXT` table or other internal data. Harmless here. It is a bad habit where the data is not synthetic.
- (Part 2, added 2026-11, deepening) A real call added "to compare" with the key in a file. The key must come from an environment variable and must not be printed. Part 2 needs no key.
- (Part 2) Printing a whole reply, including thinking text, into logs. Keep logs to counts and stop reasons unless you have decided what may be stored.
- (Part 2) Agreeing with a wrong claim in a prompt because it was phrased as fact. The lesson's sycophancy finding is the reason to ask neutrally and check.
- (Part 2) Treating a retrieved or supplied document as true because it was supplied. Retrieval moves facts into the context. It does not make them correct, and the RAG paper's abstract does not claim to remove hallucination.

### Performance (cost and speed)

- No cap, or a default cap so high that a greedy run takes a long time. `max_tokens` is the only thing that bounds the work of one run. On a real model it also bounds what one response can cost, because output tokens are paid for.
- `report` stores all 2,000 full results in a list when it only needs three counts.
- The whole text rebuilt with `" ".join(...)` on every pass of the loop, when once at the end is enough.
- The same row sorted twice in one step (once for top-k, once for top-p) with duplicated code. Fine for four tokens. Think about what it would mean for a whole vocabulary on every token.
- `report` called with far more runs than the question needs. 2,000 runs separate 0.10 from 0.16 clearly. 200,000 runs only take longer.
- Six settings times 2,000 runs should finish in a few seconds. If your script takes much longer, look for work repeated inside the loop.
- (Part 2, added 2026-11, deepening) `chat_cost` that rebuilds a list of the whole history every turn instead of keeping one running count. Fine for five turns. A long conversation makes the work grow with the square of the turns.
- (Part 2) A cost answer that forgets thinking tokens are billed as output, so the estimate from visible text is far too low.
- (Part 2) Advice that changes effort between requests in a cached conversation without noting that it can invalidate the cache.
- (Part 2) Choosing a bigger model before trying lower effort or building an evaluation set. The sources say tuning effort is often a better lever and an evaluation set comes first.
- (Part 2) Sending the full history every turn "because the window is large", with no thought for cost or context rot.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_toy.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
