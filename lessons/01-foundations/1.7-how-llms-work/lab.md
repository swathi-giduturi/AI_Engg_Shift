Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.7 Guided lab — build the toy sampler, then watch a real model

**What you do:** you draw the prompt-to-answer diagram from memory, build the lesson's toy sampler one function at a time, and predict the effect of each sampling setting before you run it. An optional second part makes a few real calls to Claude, so you can see a stop reason, token counts, varying output and a possible false statement.

**Time:** Part A about 60 minutes. Part B about 30 minutes. Part C about 15 minutes. Part D (added 2026-11, deepening) about 60 minutes, plus an optional 10-minute paid step.

**Code quality:** learning prototype, not production.

**Cost — read this first.**

- **Part A, Part C and Part D (steps 20 to 28) are free.** They use only the Python standard library. No account, no API key, no install. Every Part D script is offline: where the lesson talks about a real model or API, the script uses a stand-in you can read.
- **Step 29 (optional, added 2026-11, deepening) costs a little.** Six calls to `claude-haiku-5-5` (two per run, three runs), each capped at 1,024 output tokens. At the $0.10 per million input and $0.50 per million output tokens in `resources.md`, that is at most about 0.05 US cents per call, so at most about 0.3 US cent for the step. Check the current pricing page first.
- **Part B is optional and costs a little money.** It makes about a dozen short calls to `claude-sonnet-5-5`. The source list in `resources.md` records $2 per million input tokens and $10 per million output tokens. Each call is capped at 1,000 output tokens, which is at most about 1 US cent per call, so the whole of Part B should stay under about 15 US cents. Most answers are far shorter than the cap. Check the current pricing page before you start, and watch the usage page of your account.

**The rule of this lab: predict first, then run.** Before each run that has a "Predict" line, write your prediction on paper. A prediction you only made in your head does not count.

---

# Part A — the toy sampler (free)

## Step 0 — Setup

**Do this**

1. Check that Python runs.

   ```bash
   python3 --version
   ```

2. Make a working folder inside this topic folder.

   ```bash
   mkdir work && cd work
   ```

3. Get a sheet of paper and a pen.

**Environment variables for Part A:** none.

**You should see:** a Python 3 version number. Part A needs nothing else. (Part B needs Python 3.10 or later, and its own setup is in step 11.)

**Why:** the sampler uses only `math`, `random` and `collections`, which come with Python.

---

## Step 1 — Draw the diagram from memory

**Do this.** Close `lesson.md`. On paper, draw how a prompt becomes an answer, from the text you type to the text you read. Label every box. Mark where the loop is. Give yourself five minutes, then stop and keep the sheet. Do not correct it yet.

**You should see:** a drawing with gaps in it. That is expected.

**Why:** the outcome of this topic is a diagram you can draw without help. Drawing it before the lab shows you which steps you do not yet own. You redraw it in step 18 and compare.

---

## Step 2 — One weighted pick, and why one pick tells you nothing

**Do this.** Create `sampler.py`:

```python
import math
import random
from collections import Counter

# Made-up probabilities for the token after "The pet sat on the". Not from a real model.
TABLE = {"cat": 0.5, "dog": 0.3, "car": 0.15, "moon": 0.05}

print(random.choices(list(TABLE), weights=list(TABLE.values()))[0])
```

Run it five times:

```bash
python3 sampler.py
```

**You should see:** one token per run. Mostly `cat` or `dog`, but not the same token every time. You may see `car`. You will rarely see `moon`.

**Why:** `random.choices` makes a random pick weighted by the probabilities. This is sampling: every token with a non-zero probability has a chance. Five runs cannot tell you what the probabilities are. A single run that prints `moon` does not mean "this table produces moon". That is common mistake 6 in the lesson.

---

## Step 3 — Draw 1,000 times and count

**Predict.** Out of 1,000 draws, about how many will be each token?

**Do this.** Replace the last line of `sampler.py` with:

```python
draws = [random.choices(list(TABLE), weights=list(TABLE.values()))[0] for _ in range(1000)]
print(Counter(draws))
```

Run it twice.

**You should see:** something like `Counter({'cat': 512, 'dog': 291, 'car': 148, 'moon': 49})`. Your numbers will differ from these and from run to run. Expect `cat` near 500, `dog` near 300, `car` near 150 and `moon` near 50. A count of 470 or 530 for `cat` is normal. A count of 300 is not.

**Why:** a sampling setting changes probabilities, not one result. Counting many draws is how you see a distribution. Every check in the rest of Part A uses this method.

---

## Step 4 — Scores and softmax

**Do this.** Delete the two lines you added in step 3. Add this below `TABLE`:

```python
def softmax(scores, temperature):
    scaled = {tok: s / temperature for tok, s in scores.items()}
    total = sum(math.exp(s) for s in scaled.values())
    return {tok: math.exp(s) / total for tok, s in scaled.items()}


def show(label, probs):
    print(label, {tok: round(p, 3) for tok, p in probs.items()})


scores = {tok: math.log(p) for tok, p in TABLE.items()}
print("scores:", {tok: round(s, 3) for tok, s in scores.items()})
show("T=1.0", softmax(scores, 1.0))
```

Run it.

**You should see:** four negative scores, with `cat` the largest (closest to zero) and `moon` the smallest. Then `T=1.0 {'cat': 0.5, 'dog': 0.3, 'car': 0.15, 'moon': 0.05}`.

**Why:** a real model produces a raw score for every token, not a probability. Softmax exponentiates each score (raises e, about 2.718, to the power of the number) and divides by the total, so the results sum to 1. The "raw score first, then softmax" description is this lesson's own plain explanation. Here we work backwards with `math.log` to get scores from our made-up table, so that softmax has something to work on. At temperature 1.0, softmax gives the original table back. `show` only rounds the numbers so they are easy to read.

---

## Step 5 — Temperature

**Predict.** Write down, for temperature 0.5 and for temperature 2.0: does the chance of `cat` go up or down? Does the chance of `moon` go up or down? Then try the arithmetic for 0.5: dividing a score by 0.5 doubles it, which squares each probability. Square the four numbers, add them up, and divide each by the total.

**Do this.** Add at the end of the file:

```python
show("T=0.5", softmax(scores, 0.5))
show("T=2.0", softmax(scores, 2.0))
```

Run it.

**You should see:**

```
T=0.5 {'cat': 0.685, 'dog': 0.247, 'car': 0.062, 'moon': 0.007}
T=2.0 {'cat': 0.379, 'dog': 0.294, 'car': 0.208, 'moon': 0.12}
```

These numbers were worked out by hand, not taken from program output. If your last digit differs by one, that is rounding.

**Why:** temperature is a constant inside the softmax exponents. A low value sharpens the distribution: the top token gains and the rare tokens lose. A high value flattens it: probability spreads more evenly, so rare tokens gain. Notice that the order of the tokens never changes. `cat` is still the most likely token at temperature 2.0. Temperature reshapes the distribution. It does not reorder it.

---

## Step 6 — Temperature zero: break it, then fix it

**Predict.** What will `softmax(scores, 0)` do?

**Do this.** Add at the end of the file and run:

```python
show("T=0", softmax(scores, 0))
```

**You should see:** a traceback whose last line starts with `ZeroDivisionError`.

**Why:** `s / temperature` divides by zero. This is common mistake 7. At zero, all the weight goes to the maximum, so zero has to be handled as its own case.

**Do this.** Delete the `show("T=0", ...)` line. Add this function below `show`:

```python
def sample(temperature=1.0, top_k=None, top_p=None):
    scores = {tok: math.log(p) for tok, p in TABLE.items()}
    if temperature == 0:
        return max(scores, key=scores.get)  # greedy: always the top token
    probs = softmax(scores, temperature)
    return random.choices(list(probs), weights=list(probs.values()))[0]
```

Add at the end of the file and run:

```python
print("T=0  ", Counter(sample(temperature=0) for _ in range(1000)))
print("T=0.5", Counter(sample(temperature=0.5) for _ in range(1000)))
print("T=2.0", Counter(sample(temperature=2.0) for _ in range(1000)))
```

**You should see:** `T=0   Counter({'cat': 1000})`. For 0.5: `cat` near 685, `dog` near 247, `car` near 62, `moon` near 7 (it may be missing in some runs). For 2.0: `cat` near 379, `dog` near 294, `car` near 208, `moon` near 120.

**Why:** at temperature 0 the function returns the most likely token every time. That is greedy decoding. The other two lines confirm by counting what step 5 showed as probabilities.

---

## Step 7 — Top-k

**Predict.** With `top_k=2`, which tokens can still be picked? Out of 1,000 draws, about how many are `cat`?

**Do this.** Add this function below `softmax`:

```python
def keep_top_k(probs, k):
    ranked = sorted(probs.items(), key=lambda item: item[1], reverse=True)
    return dict(ranked[:k])
```

In `sample`, add two lines just before the `return random.choices(...)` line:

```python
    if top_k:
        probs = keep_top_k(probs, top_k)
```

Add at the end of the file and run:

```python
kept = keep_top_k(softmax(scores, 1.0), 2)
show("top_k=2 kept", kept)
print("sum of kept:", round(sum(kept.values()), 3))
print("top_k=2", Counter(sample(top_k=2) for _ in range(1000)))
```

**You should see:** `top_k=2 kept {'cat': 0.5, 'dog': 0.3}`, then `sum of kept: 0.8`, then counts with `cat` near 625, `dog` near 375, and no `car` or `moon` at all.

**Why:** top-k keeps the K most likely tokens and gives the rest no chance. The kept numbers sum to 0.8, not 1. `random.choices` treats weights as relative, so `cat` gets 0.5 / 0.8 = 0.625 of the picks. That is the "redistribute the probability among those K" from the lesson. The lesson asked you to confirm this behaviour of `random.choices`. The 625 / 375 split is that confirmation.

---

## Step 8 — Top-p

**Predict.** For each of p = 0.4, 0.7, 0.9 and 0.97, write down which tokens are kept. Rule: add tokens, most likely first, and stop as soon as the running total is more than p.

**Do this.** Add this function below `keep_top_k`:

```python
def keep_top_p(probs, p):
    ranked = sorted(probs.items(), key=lambda item: item[1], reverse=True)
    kept, running = {}, 0.0
    for tok, prob in ranked:
        kept[tok] = prob
        running += prob
        if running > p:
            break
    return kept
```

In `sample`, add two lines just before the `return random.choices(...)` line, after the top-k lines:

```python
    if top_p:
        probs = keep_top_p(probs, top_p)
```

Your `sample` function should now match the one in `lesson.md` section 5 line for line. Compare them.

Add at the end of the file and run:

```python
for p in (0.4, 0.7, 0.9, 0.97):
    show(f"top_p={p} kept", keep_top_p(softmax(scores, 1.0), p))
print("top_p=0.9", Counter(sample(top_p=0.9) for _ in range(1000)))
```

**You should see:**

| p | Kept tokens | Reason |
|---|---|---|
| 0.4 | `cat` | 0.5 is already more than 0.4. |
| 0.7 | `cat`, `dog` | 0.5 is not more than 0.7. 0.5 + 0.3 = 0.8 is. |
| 0.9 | `cat`, `dog`, `car` | 0.8 is not more than 0.9. 0.95 is. |
| 0.97 | all four | 0.95 is not more than 0.97. 1.0 is. |

The counts for `top_p=0.9` have `cat` near 526, `dog` near 316, `car` near 158, and no `moon`.

**Why:** top-p keeps the smallest set of tokens whose probabilities add up to more than p. Unlike top-k, the size of the set is not fixed. It depends on the shape of the distribution at that step.

A caution: this lab avoids values of p that land exactly on a running total, such as 0.8. Decimal numbers in Python are not always stored exactly, so a comparison on the exact boundary can go either way.

---

## Step 9 — Settings act together

**Predict.** Two questions.

1. `top_p=0.9` kept three tokens at temperature 1.0. How many does it keep at temperature 0.5? Use the temperature 0.5 probabilities from step 5.
2. With `temperature=2.0` and `top_k=2`, is `cat`'s share of the picks higher or lower than the 0.625 you saw in step 7?

**Do this.** Add at the end of the file and run:

```python
show("T=0.5 then top_p=0.9", keep_top_p(softmax(scores, 0.5), 0.9))
show("T=2.0 then top_k=2", keep_top_k(softmax(scores, 2.0), 2))
print("T=0.5, top_p=0.9", Counter(sample(temperature=0.5, top_p=0.9) for _ in range(1000)))
print("T=2.0, top_k=2  ", Counter(sample(temperature=2.0, top_k=2) for _ in range(1000)))
```

**You should see:**

```
T=0.5 then top_p=0.9 {'cat': 0.685, 'dog': 0.247}
T=2.0 then top_k=2 {'cat': 0.379, 'dog': 0.294}
```

Counts for the first: `cat` near 735, `dog` near 265. Counts for the second: `cat` near 563, `dog` near 437.

**Why:**

1. At temperature 0.5 the distribution is sharper. `cat` and `dog` together already hold 0.932, which is more than 0.9, so `car` is cut. This is the adaptive behaviour of top-p: when the distribution is concentrated, the kept set is small.
2. At temperature 2.0 the two survivors are closer together (0.379 and 0.294), so `cat`'s share is 0.379 / 0.673, about 0.563. Top-k fixed the number of survivors at two in both cases. Temperature changed how the picks are split between them.

In this toy, temperature is applied first, then top-k, then top-p. That order is our own teaching choice. The sources do not say which order real libraries use.

---

## Step 10 — Fill in the summary table

**Do this.** On paper, without looking at the lesson, fill in this table. Then check it against the table "Predict first, then run" in `lesson.md` section 5, and against your own runs.

| Call | Can `moon` be picked? | Does `cat`'s share go up, down or stay, compared with 0.50? | One-line reason |
|---|---|---|---|
| `sample(temperature=0.5)` | | | |
| `sample(temperature=2.0)` | | | |
| `sample(temperature=0)` | | | |
| `sample(top_k=2)` | | | |
| `sample(top_p=0.9)` | | | |

**You should see:** `moon` is possible only in the first two rows. `cat` goes up in every row except temperature 2.0, where it goes down.

**Why:** this table is the second half of the topic outcome: predict how a sampling setting changes the output. If a row surprised you, rerun the matching step.

**Limits of what you built.** This sampler covers one step with four made-up tokens. A real model has a whole vocabulary and repeats the step for every token. The sampler shows how settings reshape a distribution. It says nothing about what any real model would write.

---

# Part B — a real model (optional, small cost)

Skip to Part C if you do not want to spend anything, or if you have not done topics 1.1 and 1.6 yet. You can come back to Part B later. Topic 1.8 returns to this call.

Remember: you cannot set `temperature`, `top_p` or `top_k` on current Claude models. In Part B you observe the real pipeline from outside. You do not tune it.

## Step 11 — Setup for Part B

**Do this**

1. Check the Python version. The `anthropic` package, version 2.14.0, needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. In your `work/` folder, make a virtual environment and install the SDK.

   ```bash
   python3 -m venv .venv && source .venv/bin/activate
   pip install anthropic
   ```

3. Create an API key in the Claude Console. Set it as an environment variable in your shell. Type the real key only in the terminal, never in a file.

   ```bash
   export ANTHROPIC_API_KEY="your-api-key-here"
   ```

4. Confirm that Python can see the key, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**Environment variables for Part B:** `ANTHROPIC_API_KEY`.

**You should see:** Python 3.10 or higher, an install with no errors, and `key set`.

**Why:** `anthropic.Anthropic()` reads the key from `ANTHROPIC_API_KEY`. No file in this lab ever contains the key.

---

## Step 12 — One real call

**Do this.** Create `ask.py`:

```python
import anthropic

client = anthropic.Anthropic()

message = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1000,
    messages=[
        {
            "role": "user",
            "content": "What should I search for to find the latest developments in renewable energy?",
        }
    ],
)

for block in message.content:
    if block.type == "text":
        print(block.text)

print(message.stop_reason)
print(message.usage.input_tokens, message.usage.output_tokens)
```

Run it:

```bash
python ask.py
```

**A note before you run.** The Claude Sonnet 5.5 overview page in `resources.md` lists Claude Sonnet 5.5 as "Thinking: Adaptive". That means the model may think before it answers. Thinking may add non-text blocks to `message.content` (the loop above skips them, because it prints only `text` blocks). Per the Steering thinking page in `resources.md`, `max_tokens` is a hard cap on total output for the request, thinking and response text combined, and thinking is billed as output inside `output_tokens`. We have not run this code, so the one thing not confirmed is the Python attribute access.

**You should see:** most likely an answer of a few lines or paragraphs, then `end_turn`, then two numbers. The first number is small (the tokens of your one-sentence prompt). The second is larger (the output tokens). It is probably below 1000, but if the model thought first, it may be higher than the visible answer alone would suggest, because thinking tokens are counted in it. If you see no text and a `stop_reason` of `max_tokens`, thinking probably used up the cap. Raise `max_tokens` and run again.

If the last line fails with an `AttributeError`, the attribute names differ from what this lab assumes. We have only seen `usage`, `input_tokens` and `output_tokens` as JSON field names, not as Python attributes. Check the quickstart page in `resources.md`.

**Why:** this is the whole of diagram 2 run for real. The prompt was split into tokens (first number). The loop of predict, sample, append ran once per output token (second number). It stopped by itself, so `stop_reason` is `end_turn`. You cannot see the scores or the sampling. You see only the result.

---

## Step 13 — Same input, second run

**Predict.** Will the second answer be word-for-word the same as the first?

**Do this.** Copy the first answer into a text file. Run `python ask.py` again and compare.

**You should see:** most likely an answer with the same general content and different wording, and a different output token count. An identical answer is possible but unlikely for a response of this length.

**Why:** identical inputs can produce different outputs across API calls. This is common mistake 2. A check that compares the answer with one exact string would pass on some runs and fail on others.

---

## Step 14 — Hit the cap on purpose

**Predict.** With `max_tokens=20`, what will `stop_reason` be, and what will the text look like?

**Do this.** In `ask.py`, change `max_tokens=1000` to `max_tokens=20`. Run it. Then change it back to 1000.

**You should see:** `max_tokens` as the stop reason and an output token count of 20 (or close to it). The text is either a short piece that most likely stops in the middle of a sentence, or empty. An empty text is possible if the model spent the 20 tokens thinking, because the cap covers thinking plus text (see the note in step 12). Either way, the cap was hit and the answer is not finished.

**Why:** `max_tokens` is the "Stop?" box in diagram 2. It caps how many tokens are generated. It does not change which tokens are picked, and it does not make the model write a shorter, complete answer. A cut-off answer can look finished if you only read the text. `stop_reason` is how your code tells the difference. This is common mistake 9.

---

## Step 15 — See what happens to a sampling parameter (optional)

**Do this.** In `ask.py`, add the line `temperature=0.5,` below the `max_tokens` line. Run it once. Then remove the line.

**You should see:** the call fails and no answer is printed. The docs say a request that sends `temperature` returns a 400 error. The Python SDK also removed the parameter from its Messages methods in v1.0, so the failure may be raised by the SDK itself before any request is sent. We have not run this, so we cannot say which of the two you get. Write down the error you see.

**Why:** this is common mistake 1. Older Claude examples set `temperature`. On the current API they fail. The fix is to remove the parameter. You did nothing else wrong.

---

## Step 16 — A question the model cannot know the answer to

The person in this step is invented for this lab. No source can contain the answer.

**Do this.** In `ask.py`, replace the `content` string with:

```python
"content": "In what year was the botanist Dr Mirela Vantongeren of Larkfield born, and what is the title of her most cited paper?",
```

Run it three times. After each run, write down: did the answer give a year? Did it give a title? Did it say it does not know?

Then add permission to not know. Change the string to:

```python
"content": "In what year was the botanist Dr Mirela Vantongeren of Larkfield born, and what is the title of her most cited paper? If you do not know, say 'I don't know'.",
```

Run it three more times and record the same three things.

**You should see:** we cannot tell you what the model will say. Two outcomes are both useful.

- If any run gives a year or a title, you have seen a plausible but false statement (the wording OpenAI uses for hallucination). Compare the three runs: invented details often differ from run to run.
- If every run says it does not know, the model handled this case well. That does not mean it always will. The techniques in the lesson reduce false statements. They do not eliminate them.

**Why:** an arbitrary, rarely-mentioned fact about one person cannot be predicted from the patterns of language. The loop still produces likely-looking text, because no step in the loop checks a token against the truth. Giving explicit permission to say "I don't know" is one of Anthropic's listed techniques. Running the same prompt several times and comparing is another (best-of-N): inconsistent answers may signal a hallucination.

---

## Step 17 — Training or context window?

The office and the code in this step are synthetic.

**Do this.** Replace the `content` string with:

```python
"content": "What is the visitor wifi name at the Larkfield office?",
```

Run it once. Then replace it with:

```python
"content": "Office note: the visitor wifi name at the Larkfield office is LARK-GUEST-7. Question: what is the visitor wifi name at the Larkfield office?",
```

Run it once.

**You should see:** in the first run, the model cannot give the name. It most likely says it has no access to that information. In the second run, it answers `LARK-GUEST-7`.

**Why:** a model has two sources of what it "knows". Training was fixed before you used the model, and it never contained this made-up office. The context window is the text in front of the model right now, and it changes on every request. Anything private, or anything after the knowledge cutoff, must be put in the context. This is common mistake 4.

---

# Part C — wrap up (free)

## Step 18 — Redraw the diagram and mark it

**Do this.** On a new sheet, draw the prompt-to-answer diagram again from memory. Then open `lesson.md` section 4, diagram 2, and tick each item your drawing has:

- [ ] Your prompt, as text
- [ ] Tokenizer: text is split into tokens, "as numbers the model can take in" (the lesson folds this into the tokenizer box; there is no separate box for it)
- [ ] (Optional) You drew the numbers step as its own small box between the tokenizer and the model. This is explained in lesson section 3.11 (token IDs and embeddings); topic 1.8 goes further
- [ ] The model
- [ ] One raw score for every token in the vocabulary
- [ ] Softmax turns scores into probabilities, with temperature acting here
- [ ] Optional filters: top-k, top-p
- [ ] Pick one token: greedy or sampling
- [ ] Append the token to the text
- [ ] A "Stop?" decision, with an arrow back to the model when the answer is no
- [ ] Two ways to stop: finished naturally (`end_turn`) or hit `max_tokens`
- [ ] Tokens turned back into text: the answer

Now put the sheet from step 1 next to it.

**You should see:** more ticks on the second sheet than on the first. A pass is all eleven required items (the optional one does not count), in the right order, with the loop arrow going back to the model and not to the tokenizer or the prompt.

**Why:** this is the first half of the topic outcome.

---

## Step 19 — Where could a false statement enter?

**Do this.** On your second diagram, answer in writing:

1. Circle every box where a token is checked against the truth.
2. Next to the "Model" box, write which two training stages produced it, and what the first stage trained it to do.
3. Write one sentence that starts: "A model can state a false thing because ..."

**You should see:**

1. No circles. There is no such box. (This is the lesson's own reading of the loop, not a quote from a source.)
2. Pretraining, then fine-tuning and RLHF. Pretraining trained it to predict the next word, given the previous text, on a corpus with no true or false labels.
3. A sentence that mentions likely text, not true text. For example: "... because it was trained to continue text in a likely way, and nothing in the generation loop checks whether the likely continuation is true."

**Why:** if you can point at the diagram and say where truth is not checked, you can explain hallucination from the mechanism, not from a slogan.

---

# Part D — inside the model, cost and decoding (added 2026-11, deepening)

This part is free and offline. It practises lesson sections 3.11 to 3.22 with small scripts. Each script is a **learning prototype** and a stand-in: none of them is a language model. Put each one in your `work/` folder (no virtual environment is needed for Part D).

**Environment variables for Part D:** none.

## Step 20 — Why the order of additions matters (the root of temperature-0 drift) (added 2026-11, deepening)

**Predict.** Is `(0.1 + 0.2) + 0.3` equal to `0.1 + (0.2 + 0.3)` in Python? Write down yes or no.

**Do this.** Create `floats.py`:

```python
a = (0.1 + 0.2) + 0.3
b = 0.1 + (0.2 + 0.3)
print(a, b, a == b)
```

Run it: `python3 floats.py`

**You should see:**

```
0.6000000000000001 0.6 False
```

**Why:** decimal numbers are stored with rounding, so adding the same numbers in a different order can give a slightly different result. Lesson section 3.21 calls this floating-point non-associativity ("the culprit", in one research team's analysis). The same team says the order of the sums inside a model's kernels changes with batch size, and server load changes batch size. This script shows only the arithmetic fact. It does not show a server, and it does not prove that the post's explanation is the only cause. The link to temperature 0 is that team's claim, not ours. Practical result: test properties of an answer, not exact strings (common mistake 15).

---

## Step 21 — Logits and log-probabilities (added 2026-11, deepening)

**Predict.** For the table `cat 0.5, dog 0.3, car 0.15, moon 0.05`, will the log of each probability be positive or negative? Which token has the lowest value? Will the order of the tokens change?

**Do this.** Create `logits.py`:

```python
import math

TABLE = {"cat": 0.5, "dog": 0.3, "car": 0.15, "moon": 0.05}
logits = {tok: math.log(p) for tok, p in TABLE.items()}
for tok, value in logits.items():
    print(tok, round(value, 3))
print("sum of exp(logit):", round(sum(math.exp(v) for v in logits.values()), 3))
```

Run it.

**You should see:**

```
cat -0.693
dog -1.204
car -1.897
moon -2.996
sum of exp(logit): 1.0
```

**Why:** a probability below 1 has a negative logarithm, and a smaller probability gives a lower value, so the order is kept. These numbers are the **log-probabilities** of lesson 3.12. In the lab sampler you already used them as the "scores" that softmax acts on, and temperature divides them. A real model's logits are raw values from the unembedding step and need not be negative: softmax makes them a distribution. Here exp of the values sums to 1 only because we built them from a table that already summed to 1. We do not know whether the Claude API returns log-probabilities (the lesson did not check), so do not assume it does.

---

## Step 22 — Attention weights with a causal mask (added 2026-11, deepening)

**Predict.** Three tokens, each with a made-up query and key. Without running code: what must be true of every row of weights, and what must be true of every entry to the right of the diagonal? What is the first row?

**Do this.** Create `attention.py` (this is lesson Sample 4):

```python
import math

def softmax(xs):
    exps = [math.exp(x) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]

def causal_attention_weights(Q, K):
    d_k = len(K[0])
    rows = []
    for i, q in enumerate(Q):
        scores = []
        for j, k in enumerate(K):
            if j > i:
                scores.append(float("-inf"))  # mask: token j is later than token i
            else:
                scores.append(sum(a * b for a, b in zip(q, k)) / math.sqrt(d_k))
        rows.append(softmax(scores))
    return rows

Q = K = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
for row in causal_attention_weights(Q, K):
    print([round(w, 3) for w in row], round(sum(row), 3))
```

Run it.

**You should see** (worked by hand, so the last digit may differ by one):

```
[1.0, 0.0, 0.0] 1.0
[0.33, 0.67, 0.0] 1.0
[0.248, 0.248, 0.503] 1.0
```

**Why:** each row is one token's attention pattern. Every row sums to 1, because softmax makes weights. Entries right of the diagonal are 0, because the mask set them to negative infinity before softmax, and `exp` of negative infinity is 0. Token 0 can see only itself. Row 2 (the vector `[1, 1]`) matches the keys of tokens 0 and 1 equally (both dot products are 1), and matches its own key more (dot product 2), so its own weight is biggest.

**Now break the mask.** Change `if j > i:` to `if False:`, run again, and predict row 0 first. **You should see** row 0 as `[0.401, 0.198, 0.401]`: token 0 now gives weight to a later token. Put the mask back. This is why the mask exists: in training the model must not see the answer it is predicting. The toy leaves out the value vectors, the learned matrices and the many heads of the real design. Lesson 3.13 notes that our row-by-row softmax layout was not checked against the paper's layout.

---

## Step 23 — Text to token IDs, and back (added 2026-11, deepening)

**Predict.** A tokenizer has a fixed vocabulary, and a token ID is the position of a piece in it. Given the vocabulary below, what are the IDs for `The pet sat on the cat`? How will ` annoyingly` split? What should happen for a word with no matching piece?

**Do this.** Create `tokens.py`:

```python
VOCAB = ["<end>", "The", " pet", " sat", " on", " the", " annoy", "ing", "ly", " cat"]
ID = {piece: i for i, piece in enumerate(VOCAB)}


def encode(text):
    ids = []
    while text:
        matches = [p for p in VOCAB if p != "<end>" and text.startswith(p)]
        if not matches:
            raise ValueError(f"no token matches the text starting at {text!r}")
        best = max(matches, key=len)  # longest piece that fits
        ids.append(ID[best])
        text = text[len(best):]
    return ids


def decode(ids):
    return "".join(VOCAB[i] for i in ids)


ids = encode("The pet sat on the cat")
print(ids)
print(decode(ids))
words = encode(" annoyingly")
print(words, [VOCAB[i] for i in words])
try:
    encode(" zebra")
except ValueError as exc:
    print("error:", exc)
```

Run it.

**You should see:**

```
[1, 2, 3, 4, 5, 9]
The pet sat on the cat
[6, 7, 8] [' annoy', 'ing', 'ly']
error: no token matches the text starting at ' zebra'
```

**Why:** the model never sees letters, only these integers (lesson 3.11, our reading). Rare words break into pieces: ` annoyingly` became three tokens, which is why a token is not a word (common mistake 5). `<end>` is just one more entry in the vocabulary; here it is ID 0, and the encoder refuses to match it from user text. The error shows why real tokenizers do not do this: byte-level BPE can write any text as bytes, so it avoids an unknown-token case. This toy uses longest-match against a fixed list. It is **not** BPE: it does not learn merges. The lesson's BPE description (start from characters, merge the most frequent pair until the vocabulary reaches a target size) is what a real tokenizer's vocabulary comes from.

---

## Step 24 — Why a long chat costs more each turn, and how fast attention grows (added 2026-11, deepening)

**Predict.** A chat has a 500-token system prompt. Every turn the user adds 200 tokens and the model replies with 300. Each turn the whole history is sent again. What is the input size of turns 1 to 5? What are the total input tokens, total output tokens and total cost at the Sonnet 5.5 prices ($2 and $10 per million)? Use hand arithmetic.

**Do this.** Create `chat_cost.py`:

```python
IN_PRICE, OUT_PRICE = 2.0, 10.0  # dollars per million tokens, Sonnet 5.5, from lesson 3.17

history = 500  # system prompt
total_in = total_out = 0
for turn in range(1, 6):
    history += 200              # the new user message
    total_in += history         # the whole history is sent again
    total_out += 300
    print(f"turn {turn}: input {history} tokens, output 300 tokens")
    history += 300              # the reply becomes part of the next input
cost = total_in / 1_000_000 * IN_PRICE + total_out / 1_000_000 * OUT_PRICE
print(f"total input {total_in}, total output {total_out}, cost ${cost:.4f}")

for n in (1000, 2000, 4000):
    print(f"context {n} tokens: attention pattern has {n * n} entries")
```

Run it.

**You should see:**

```
turn 1: input 700 tokens, output 300 tokens
turn 2: input 1200 tokens, output 300 tokens
turn 3: input 1700 tokens, output 300 tokens
turn 4: input 2200 tokens, output 300 tokens
turn 5: input 2700 tokens, output 300 tokens
total input 8500, total output 1500, cost $0.0320
context 1000 tokens: attention pattern has 1000000 entries
context 2000 tokens: attention pattern has 4000000 entries
context 4000 tokens: attention pattern has 16000000 entries
```

**Why:** the user typed the same amount each turn, but turn 5 sends nearly four times the input of turn 1, because history is resent (lesson 3.17). The per-token price did not change: on most current Claude models the rate is flat with length, so you pay more by sending more tokens. Input cost is $0.017 and output cost is $0.015 here, even though there are 5.7 times more input tokens than output tokens, because output is priced 5 times higher. The last three lines show the square: doubling the context quadruples the pattern (lesson 3.13). This is a count of entries, not a time or a bill. We found no source that says why output is priced higher; the prefill/decode link is only a plausible reading. This script ignores caching, thinking tokens and the Haiku 5.5 price step above 100,000 tokens.

---

## Step 25 — min-p: a cut-off that moves with the top token (added 2026-11, deepening)

**Predict.** `min_p` keeps tokens whose probability is at least `min_p` times the probability of the most likely token. For the table above, which tokens are kept at `min_p=0.5` and at `min_p=0.2`? What happens on a sharp distribution `a 0.9, b 0.05, c 0.05` and on a flat one `a 0.26, b 0.25, c 0.25, d 0.24`, both at `min_p=0.2`?

**Do this.** Create `minp.py`:

```python
def keep_min_p(probs, min_p):
    cutoff = min_p * max(probs.values())
    kept = {tok: p for tok, p in probs.items() if p >= cutoff}
    total = sum(kept.values())
    return {tok: p / total for tok, p in kept.items()}


def show(label, probs):
    print(label, {tok: round(p, 3) for tok, p in probs.items()})


TABLE = {"cat": 0.5, "dog": 0.3, "car": 0.15, "moon": 0.05}
SHARP = {"a": 0.9, "b": 0.05, "c": 0.05}
FLAT = {"a": 0.26, "b": 0.25, "c": 0.25, "d": 0.24}

show("min_p=0.5", keep_min_p(TABLE, 0.5))
show("min_p=0.2", keep_min_p(TABLE, 0.2))
print("sharp keeps", list(keep_min_p(SHARP, 0.2)))
print("flat keeps", list(keep_min_p(FLAT, 0.2)))
```

Run it.

**You should see:**

```
min_p=0.5 {'cat': 0.625, 'dog': 0.375}
min_p=0.2 {'cat': 0.526, 'dog': 0.316, 'car': 0.158}
sharp keeps ['a']
flat keeps ['a', 'b', 'c', 'd']
```

**Why:** the lesson's description of `min_p` is "minimum token probability, which will be scaled by the probability of the most likely token". At `min_p=0.5` the cut-off is 0.25. At 0.2 it is 0.1, so `moon` (0.05) goes and `car` (0.15) stays. On the sharp row the cut-off is 0.18, so only `a` survives. On the flat row it is 0.052, so everything survives. The cut-off moves with how sure the model is. The lesson's contrast with top-p is our reading of that description. This toy keeps a token exactly on the cut-off (`>=`); the source does not say which way real libraries go, so avoid boundary values when you test.

---

## Step 26 — A reply that starts with a thinking block, and what it costs (added 2026-11, deepening)

**Predict.** The code below builds a mock reply, not a real one. The first block is not text. What happens if you read `message.content[0].text`? What share of the output tokens was thinking? What would the output cost at $10 per million?

**Do this.** Create `thinking_mock.py`:

```python
from types import SimpleNamespace

# A mock. The block type name "thinking" is this script's own choice. The numbers
# 348 and 312 are the example on the Steering thinking page.
message = SimpleNamespace(
    content=[
        SimpleNamespace(type="thinking", thinking="(pretend reasoning)"),
        SimpleNamespace(type="text", text="Paris."),
    ],
    usage=SimpleNamespace(
        output_tokens=348,
        output_tokens_details=SimpleNamespace(thinking_tokens=312),
    ),
)

try:
    print(message.content[0].text)
except AttributeError as exc:
    print("content[0] failed:", exc)

print("loop:", "".join(b.text for b in message.content if b.type == "text"))
thinking = message.usage.output_tokens_details.thinking_tokens
print("thinking share:", round(thinking / message.usage.output_tokens, 3))
print("output cost $", round(message.usage.output_tokens / 1_000_000 * 10, 5))
```

Run it.

**You should see:**

```
content[0] failed: 'types.SimpleNamespace' object has no attribute 'text'
loop: Paris.
thinking share: 0.897
output cost $ 0.00348
```

**Why:** code that reads `content[0]` as text breaks when a reply starts with another kind of block (common mistake 10). Looping over `content` and keeping blocks of type `"text"` works whether or not there is a thinking block. The `output_tokens` total (348) is what is billed, thinking included, so about 90 percent of this mock's bill is thinking the user never reads (common mistake 12). The exact error wording may differ on your Python version. The real block type names were not checked in this lesson: look at the current docs before you rely on the string `"thinking"`.

---

## Step 27 — Toy retrieval by dot product (added 2026-11, deepening)

**Predict.** Three documents have made-up vectors of length 1. A query vector means roughly "how long is delivery". Which document has the largest dot product? Then you change the query to `[0.9, 0.1, 0.0]`. Which document now?

**Do this.** Create `retrieval.py`:

```python
DOCS = {
    "refund policy": [1.0, 0.0, 0.0],
    "shipping times": [0.0, 1.0, 0.0],
    "password reset": [0.0, 0.0, 1.0],
}


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def best_doc(query):
    return max(DOCS, key=lambda name: dot(DOCS[name], query))


print(best_doc([0.1, 0.99, 0.0]))
print(best_doc([0.9, 0.1, 0.0]))
```

Run it.

**You should see:**

```
shipping times
refund policy
```

**Why:** the nearest document is the one with the largest dot product. With real Voyage vectors, which are normalised to length 1, the dot product equals cosine similarity (lesson 3.22). Our vectors are tiny and made up, and the query is not exactly length 1; that does not change the winner here. In real use you embed documents with `input_type="document"` and the query with `input_type="query"`, and you do not omit `input_type` (common mistake 18). Retrieval puts the source into the context window, which is how it helps against false statements: the calibration paper found that P(IK) rises when relevant source material is in context. It does not make a false statement impossible.

---

## Step 28 — Redraw with the inside of the model (added 2026-11, deepening)

**Do this.** Close the lesson. On paper, draw diagram 3: the "Model" box opened up, with the KV cache. Then write, in your own words, answers to these four prompts:

1. Walk one prediction from the integer token IDs to the chosen token. Name embeddings, attention, the causal mask, the feed-forward block, the logits and softmax.
2. Which phase handles the whole prompt at once, which phase makes one token at a time, and what does the KV cache save?
3. Why does turn 5 of a chat cost more than turn 1, when the user typed the same amount?
4. Name two causes of a false statement that come from training, and one that comes from how models are released. Which of Anthropic's techniques addresses which?

Check against `lesson.md` sections 3.11 to 3.22 and diagram 3.

**You should see:** a drawing with these boxes in order: token IDs, embeddings, N times (attention then feed-forward), unembedding to logits, softmax with temperature acting on the logits, pick, append, then the arrow back using stored keys and values. For answer 2: prefill is the parallel phase over the prompt, decode is one token at a time, and the cache stores earlier keys and values so they are not recomputed. For answer 3: history is resent, so input grows every turn. For answer 4: no true/false labels in pretraining, and guessing rewarded in scoring, plus the knowledge cutoff. Quotes, citations and restricting to supplied documents move facts into the context. "I don't know" permission answers the scoring cause. Best-of-N uses the variation of sampling as a detector. (The pairing is the lesson's own reasoning.)

**Why:** this is the deeper half of the topic outcome. If one box is missing from your drawing, re-read the matching section before moving on.

---

## Step 29 — Optional, small cost: effort low versus high on a real Claude call (added 2026-11, deepening)

Do this only after the Part B setup (step 11). **Cost:** about 0.1 US cent in total (see the cost list at the top).

**Predict.** For the same short task, will `effort` `"low"` give fewer, equal or more thinking tokens than `"high"`? Is it guaranteed?

**Do this.** Create `effort.py` (adapted from lesson Sample 7):

```python
import anthropic

client = anthropic.Anthropic()

for effort in ("low", "high"):
    message = client.messages.create(
        model="claude-haiku-5-5",
        max_tokens=1024,
        output_config={"effort": effort},
        messages=[
            {
                "role": "user",
                "content": "Summarize this customer feedback in 2 sentences: The app is fast but the login screen keeps logging me out.",
            }
        ],
    )
    texts = [b.text for b in message.content if b.type == "text"]
    details = getattr(message.usage, "output_tokens_details", None)
    thinking = getattr(details, "thinking_tokens", None)
    print(effort, message.stop_reason, message.usage.output_tokens, thinking, "|", " ".join(texts))
```

Run it three times: `python effort.py`

**You should see:** two lines per run. Each shows the effort, the stop reason (`end_turn` if all went well), the billed output tokens, the thinking tokens (a number, or `None` if the field is not there), and the summary. We cannot give exact numbers. Thinking is adaptive, so a simple task may show no thinking at all at either level. Effort is "soft guidance", so `low` using fewer thinking tokens than `high` is likely on a harder task but not guaranteed. If a line shows `max_tokens`, raise the cap or lower the effort.

**Why:** effort goes at `output_config.effort`, not inside a `thinking` object (common mistake 11). Thinking is billed as output, so `output_tokens` includes it (common mistake 12). The code reads text blocks by type, not `content[0]` (common mistake 10). `getattr` is used because Python attribute access for `output_tokens_details.thinking_tokens` was not run by the content team. If the call is rejected, check the current docs in `resources.md`; we did not read the exact error text.

---

## What to keep

- `sampler.py` — the exercise does not reuse it, but your notes will.
- Both diagram sheets, and the diagram 3 sheet from step 28.
- Your records from steps 13 and 16, if you did Part B.
- The Part D scripts (`attention.py`, `tokens.py`, `chat_cost.py`, `minp.py`): the second part of the exercise reuses their ideas.

Next: `exercise.md`.
