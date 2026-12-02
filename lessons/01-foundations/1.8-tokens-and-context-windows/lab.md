Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.8 Guided lab — measure tokens, watch a conversation grow, then overflow the window

**What you build:** a set of small scripts. They count the tokens of a prompt, show that words are not tokens, show that the count depends on the model, show a conversation growing turn by turn, check whether a request fits, and finally show what the API does when a request does not fit.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.**

- **Steps 1 to 6 and step 8 are free.** They only call `count_tokens`, which is free to use. (Step 8 assumes the counting call accepts a prompt larger than the window. That is unconfirmed. Step 8 has a fallback if it is refused.) It still needs an API key and it has a rate limit (5,000 requests per minute on the Start tier). New organisations may start on an Evaluation tier with lower limits than the standard tier figures, so check your own tier on the Console Rate limits page (`platform.claude.com/usage/limits`). Steps 1 to 10 make fewer than 50 counting calls, and Part B (steps 11 to 20, added 2026-11) adds about 20 more.
- **Step 7 costs money, but very little.** It sends two short real requests to `claude-haiku-4-5-20251001` ($1 per million input tokens, $5 per million output tokens). Each request is about 30 input tokens and at most 200 output tokens. Worst case for both together: about $0.002, a fifth of a US cent.
- **Step 9 may cost money.** It sends one oversized request that the API should reject. The docs do not say whether a rejected request is billed. If it were billed in full, it would be about 25 to 30 US cents. Step 8 prints the exact worst-case figure from your own count before you send anything.
- **Step 10 is optional and costs about 22 US cents.** It is the only step where a large request is accepted.
- There is no fully offline route for steps 1 to 10, because their purpose is to see real counts and real API behaviour. The exercise and the debug task do have a free offline route.
- **Part B (added 2026-11, deepening) has an offline route.** Steps 11, 13, 14, 15, 16 (first half) and 18 need no key and no network, and cost nothing. Steps 12 and 17 only call the free `count_tokens`. Three things can cost money, and all three are optional: the live half of step 16 (about 4 US cents at the very most), step 19 (about 5 US cents) and step 20 (about 5 US cents). Each of those steps says its own cost before you run it.

Watch the usage page of your account while you work.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The `anthropic` package needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK and print its version.

   ```bash
   pip install anthropic
   python -c "import anthropic; print(anthropic.__version__)"
   ```

   The brief for this topic could not confirm the exact current version number. Write down the version you see. The docs say version 2.0.0 is the first to use the `2026-10-21` API version.

4. Set the environment variable `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Do not write the key into any file in this folder, and do not paste it into code.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

6. Create `common.py` with the code in the box just below this list. Every later script imports it, so the key check from topic 1.6 is written once. (The box is outside the list on purpose, so that the code has no leading spaces when you copy it.)

```python
"""Shared setup for the lab scripts. Learning prototype."""
import os
import sys

import anthropic

OLDER = "claude-haiku-4-5-20251001"  # 200,000-token context window
NEWER = "claude-opus-5-5"            # 1,000,000-token context window


def get_client():
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set. Set it and run again.")
    return anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
```

This is the same check as the `load_api_key()` and `MissingSecretError` pattern from topic 1.6, in a shorter form: read the variable from the environment, fail with one clear line that names the variable, and never print the value. If you kept your 1.6 `load_api_key()`, you may call it here instead.

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, a version number, and `key set`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment by default. The check in `get_client` fails clearly when the key is missing, and its message names the variable but never shows a value. Nothing in this lab needs the key in a file.

**Model IDs.** If the API says a model is unknown, pick a current ID from the models overview page in `resources.md` and change the constant in `common.py`. Keep one model with a 200,000-token window for steps 8 to 10.

---

## Step 1 — Count the tokens of one prompt (free)

**Do this.** Create `count_one.py` and run it with `python count_one.py`.

```python
from common import NEWER, get_client

client = get_client()

count = client.messages.count_tokens(
    model=NEWER,
    system="You are a scientist",
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(count.input_tokens)
```

**You should see:** one number. The docs give `14` for this exact request on `claude-opus-5-5`. If you see a slightly different number, write it down and carry on.

**Why:** `count_tokens` takes the same inputs as a real message (`model`, `system`, `messages`) and returns the total input tokens. It does not generate an answer, so there is nothing to bill. Note that 14 is more than the 2 words of the user message plus the 4 words of the system prompt. The docs do not explain this gap. They only say a count may include tokens that the system adds, which are not billed. The next step looks at tokens and words again.

---

## Step 2 — Tokens are not words (free)

**Do this.** Create `words_vs_tokens.py` and run it.

```python
from common import NEWER, get_client

client = get_client()

TEXT = (
    "A context window is all the text a model can refer to when it generates "
    "a response, including the response itself. It works like a working memory. "
    "With standard API behaviour your program must re-send earlier turns, so "
    "what the model sees is what you put in this request. "
) * 5

words = len(TEXT.split())
count = client.messages.count_tokens(
    model=NEWER, messages=[{"role": "user", "content": TEXT}]
)

print("words: ", words)
print("tokens:", count.input_tokens)
print("tokens per word:", round(count.input_tokens / words, 2))
```

**You should see:** a token count that is larger than the word count. The rule of thumb for the current tokenizer is a little under 2 tokens per word on average (1,000,000 tokens is roughly 555,000 words). Your ratio will not be exactly 1.8. Write down what you got.

**Why:** a tokenizer splits text into tokens, and a token is not a word. The word ratio is a rule of thumb for rough planning only. It is too rough to decide whether a request fits. That is common mistake 1 in the lesson: `len(text.split())` is not the token count.

**Try one change.** Replace `TEXT` with a single short sentence (delete the `* 5` and most of the text) and run again. The ratio goes up. The docs show the two-word message "Hello, world" counting as 10 tokens. The docs also say a count may include tokens that Anthropic adds for system optimisations, and that you are not billed for those. The high ratio on short prompts is something you observe. Its cause is not documented in the sources for this topic. A fixed overhead per request is a guess, so treat it as a guess and do not rely on it. Restore `TEXT` afterwards.

---

## Step 3 — The same text, two models (free)

**Do this.** Create `two_models.py` and run it.

```python
from common import NEWER, OLDER, get_client

client = get_client()

TEXT = (
    "A context window is all the text a model can refer to when it generates "
    "a response, including the response itself. It works like a working memory. "
    "With standard API behaviour your program must re-send earlier turns, so "
    "what the model sees is what you put in this request. "
) * 5
messages = [{"role": "user", "content": TEXT}]

counts = {}
for model in (OLDER, NEWER):
    counts[model] = client.messages.count_tokens(model=model, messages=messages).input_tokens
    print(f"{model}: {counts[model]}")

print("newer / older:", round(counts[NEWER] / counts[OLDER], 2))
```

**You should see:** two different numbers for the same text. The count for `claude-opus-5-5` should be the larger one. The docs say the newer tokenizer gives roughly 30 percent more tokens for the same text, so expect a ratio somewhere near 1.3. Your measured ratio is the true one for this text. Write it down.

**Why:** counting is done under the tokenizer of the `model` you pass. Claude Opus 4.7 and later models use a newer tokenizer than earlier models such as Haiku 4.5. A count taken on one model is wrong for the other. That is common mistake 2: reusing a count from another model. Always count against the model you plan to send to.

---

## Step 4 — What counts toward the window (free)

**Do this.** Create `what_counts.py` and run it.

```python
from common import NEWER, get_client

client = get_client()

messages = [{"role": "user", "content": "Hello, Claude"}]

bare = client.messages.count_tokens(model=NEWER, messages=messages)
short_system = client.messages.count_tokens(
    model=NEWER, system="You are a scientist", messages=messages
)
long_system = client.messages.count_tokens(
    model=NEWER, system="You are a scientist. " * 50, messages=messages
)

print("messages only:        ", bare.input_tokens)
print("plus a short system:  ", short_system.input_tokens)
print("plus a long system:   ", long_system.input_tokens)
```

**You should see:** three rising numbers. The middle one is the request from step 1, so it should match what you saw there. The last one is much larger, although the user message did not change.

**Why:** everything in the request counts toward the context window: the system prompt, every message in `messages`, and tool definitions. You have not learned tool definitions yet (topic 2.2), so this lab does not write one. Just note the two documented samples on the token-counting page. They are two separate requests, not a controlled pair: the 14-token one has a system prompt and a short user message, and the 403-token one has no system prompt, a different user message and one `get_weather` tool definition. So the gap of 389 is not the tool alone. The conclusion still holds: tool definitions cost tokens. Step 17 is the controlled measurement. Standing parts of a request cost tokens on every single request.

---

## Step 5 — Watch a conversation grow (free)

**Do this.** Create `growth.py` and run it. The conversation is synthetic. The assistant replies are written by hand, so nothing is sent to a model.

```python
from common import OLDER, get_client

client = get_client()

SYSTEM = "You are a patient tutor. Answer in one or two sentences."

TURNS = [  # synthetic data: (user message, assistant reply)
    ("What is a token?",
     "A token is a small piece of text that a model reads and writes."),
    ("Is a token the same as a word?",
     "No. A word is often more than one token, and the split depends on the tokenizer."),
    ("What is a context window?",
     "It is all the text a model can refer to at once, including its own reply."),
    ("Does the model remember my earlier questions?",
     "Only because your program sends the whole conversation again on every request."),
    ("So what happens as we keep talking?",
     "Each request is larger than the one before, so it uses more of the window."),
]

history = []
for number, (user_text, assistant_text) in enumerate(TURNS, start=1):
    request = history + [{"role": "user", "content": user_text}]
    whole = client.messages.count_tokens(model=OLDER, system=SYSTEM, messages=request)
    newest = client.messages.count_tokens(model=OLDER, system=SYSTEM, messages=request[-1:])
    print(f"turn {number}: whole request={whole.input_tokens}  "
          f"newest message only={newest.input_tokens}")
    history = request + [{"role": "assistant", "content": assistant_text}]
```

**You should see:** five lines. On turn 1 the two numbers are equal. After that, the `whole request` number rises on every turn. The `newest message only` number stays small and roughly flat.

**Why:** a turn is one user message plus the assistant reply to it. With standard API behaviour, earlier turns are kept completely, so every request re-sends the full history. The input count rises on every turn even though each new question is one short line. The flat column is common mistake 3: counting only the newest message. If your logged count stays flat while real usage climbs, this is the cause.

**Work it out by hand.** Take the difference between the `whole request` numbers of turn 4 and turn 5. That is roughly what one turn adds. If the conversation kept growing at that rate, at about which turn would the input pass 200,000 tokens? Write your arithmetic down. It is a large number of turns for a chat like this. An agent that puts long documents or long results into its messages gets there far sooner.

---

## Step 6 — Will it fit? (free)

**Do this.** Create `fits.py` and run it.

```python
from common import NEWER, OLDER, get_client

client = get_client()

WINDOW = {OLDER: 200_000, NEWER: 1_000_000}
MARGIN = 0.10  # team choice: the count is an estimate, so leave 10 percent spare


def fits(model, system, messages, max_tokens):
    count = client.messages.count_tokens(
        model=model, system=system, messages=messages
    )
    needed = int(count.input_tokens * (1 + MARGIN)) + max_tokens
    return count.input_tokens, needed, needed <= WINDOW[model]


conversation = [
    {"role": "user", "content": "What is a context window?"},
    {"role": "assistant", "content": "It is the text a model can refer to at once."},
    {"role": "user", "content": "And what counts toward it?"},
]

for model in WINDOW:
    used, needed, ok = fits(model, "You are a patient tutor.", conversation, 1024)
    print(f"{model}: input={used} needed={needed} window={WINDOW[model]} fits={ok}")
```

**You should see:** two lines, each ending in `fits=True`. The two `input=` values differ, as in step 3. Each `needed=` value is a little over 1,024, because almost all of it is the room reserved for the answer.

**Why:** a request must satisfy `input tokens + output tokens <= context window`. You know the window, you can count the input, and you choose `max_tokens`. The 10 percent margin is added to the input because the docs call the count an estimate.

**Now make it fail on purpose.** Change the `WINDOW` line to a pretend size:

```python
WINDOW = {OLDER: 1_000, NEWER: 1_000}
```

Run again.

**You should see:** `fits=False` on both lines, although the input is only a few dozen tokens.

**Why:** `max_tokens` is 1,024, and that alone is larger than the pretend window of 1,000. A check that looks only at the input (`input_tokens <= window`) would have said "fits". That is common mistake 4: forgetting the room for the answer.

**Then restore** the real `WINDOW` line.

---

## Step 7 — One real request: read `stop_reason` and `usage` (small cost)

This step sends two short real requests. Worst case for both together is about $0.002.

**Do this.** Create `send_one.py` and run it.

```python
from common import OLDER, get_client

client = get_client()

SYSTEM = "You are a patient tutor."
MAX_TOKENS = 200
messages = [{"role": "user", "content": "In two sentences, what is a context window?"}]

count = client.messages.count_tokens(model=OLDER, system=SYSTEM, messages=messages)
print("counted before sending:", count.input_tokens)

response = client.messages.create(
    model=OLDER, max_tokens=MAX_TOKENS, system=SYSTEM, messages=messages
)
print("stop_reason:", response.stop_reason)
print("usage:", response.usage)
print("input tokens used: ", response.usage.input_tokens)
print("output tokens used:", response.usage.output_tokens)
```

**You should see:** `stop_reason: end_turn`, then a `usage` line that contains `input_tokens` and `output_tokens` (it may show other fields too). The input tokens used should be equal to the counted number, or differ by a small amount. The output tokens should be well under 200.

**Why:** `count_tokens` is what you use before sending, to decide. `usage` is the record of what the request actually consumed. `end_turn` means the model finished naturally.

**Turn the tokens into money.** With your own two numbers, work out: input tokens / 1,000,000 x $1, plus output tokens / 1,000,000 x $5. It should be a tiny fraction of a cent.

**Now cut the answer short.** Change `MAX_TOKENS = 200` to `MAX_TOKENS = 5` and run again.

**You should see:** `stop_reason: max_tokens`, and output tokens of 5.

**Why:** `max_tokens` is the upper limit on the output of one reply. The model hit it. The response still arrives as a normal response, not as an error. Only `stop_reason` tells you the answer is incomplete. That is common mistake 5: treating a truncated reply as a finished one.

**Then restore** `MAX_TOKENS = 200`.

---

## Step 8 — Build a prompt that is too big, and count it (free)

**Do this.** Create `overflow.py` and run it. With `SEND = False` it only counts.

```python
import anthropic

from common import OLDER, get_client

client = get_client()
WINDOW = 200_000
SEND = False  # step 9 changes this to True

filler = "The quick brown fox jumps over the lazy dog. " * 25_000
messages = [{"role": "user", "content": filler + "\nSummarise the text above."}]

count = client.messages.count_tokens(model=OLDER, messages=messages)
print(f"input tokens: {count.input_tokens}  window: {WINDOW}")
print(f"if a rejected request were billed in full: about ${count.input_tokens / 1_000_000 * 1:.2f}")

if count.input_tokens <= WINDOW:
    raise SystemExit("Prompt is not over the window. Raise the repeat count.")
if not SEND:
    raise SystemExit("Count only. Nothing was sent.")

try:
    response = client.messages.create(
        model=OLDER, max_tokens=100, messages=messages
    )
    print("Accepted. stop_reason:", response.stop_reason)
    if response.stop_reason == "model_context_window_exceeded":
        print("Response reached the model's context window limit")
    print(response.usage)
except anthropic.APIStatusError as exc:  # expected: 400 invalid_request_error
    print(type(exc).__name__)
    print(exc.status_code)
    print(exc)
```

**You should see:** an `input tokens:` number above 200,000, a worst-case dollar figure, and then `Count only. Nothing was sent.`

**Why:** the repeat count of 25,000 is a guess. The script does not trust the guess: it measures, with the free call, against the model it will send to. The two guards stop the script before any billed request.

**If it goes differently**

- If you see `Prompt is not over the window`, raise `25_000` and run again until the count is above 200,000.
- If the `count_tokens` call itself fails, write down the error type and message. The brief could not confirm whether the counting endpoint accepts a prompt larger than the model's window, or what the request size limit in bytes is.
- **Fallback if `count_tokens` rejects the oversized prompt.** Lower the repeat count step by step until it works, so you have a count just under the window. Divide that count by its repeat count to get a measured tokens-per-repeat figure. Then extrapolate: the repeat count you need is about `200_000 / tokens_per_repeat`, plus 10 percent. Write the extrapolated token figure and the dollar worst case by hand, and set the repeat count in `overflow.py` to match. If the count call still refuses the big prompt, you cannot print the exact worst case, so use the extrapolated figure.
- **If this step fails and you cannot get a count above the window,** step 9 is optional. You can skip it: the fake client in `exercise.md` demonstrates the same overflow case for free.

---

## Step 9 — Send it: the input alone is too big (may cost money)

The dollar figure printed in step 8 is the most this step could cost if a rejected request were billed in full. The docs do not say whether it is. Decide now whether you are willing to spend that. If not, read this step without running it.

**Do this.** Change `SEND = False` to `SEND = True` and run `overflow.py` once.

**You should see:** the count line, then the name of an exception class, then an error message. The message should report HTTP status 400, the error type `invalid_request_error`, and text such as "prompt is too long". You should not see `Accepted.`

**Why:** this is overflow case 1. If the input alone already exceeds the model's context window, the API returns a 400 `invalid_request_error` on every model. Nothing is generated. From topic 1.5 you know that a 400 status means the request itself was wrong, so sending it again unchanged will fail again.

**Do these three checks and write the results in your notes**

1. Write down the exception class name that was printed. The Python SDK page says error responses raise a subclass of `anthropic.APIError`, and that `APIStatusError` is raised when the API returns an error response, with `status_code` and `response` attributes. The script catches `anthropic.APIStatusError`. Confirm that the printed class is that class or a subclass of it, and that the status code is 400. If the script crashed with a different exception instead, change the `except` to `anthropic.APIError` and note what you saw.
2. Read the printed error text. Confirm that it does not contain your API key (topic 1.6).
3. Open the usage page of your account and check whether this request was billed.

**Then restore** `SEND = False`, so that a later run cannot send by accident.

---

## Step 10 (optional, about 22 US cents) — The input fits, but the answer does not

This is overflow case 2. It needs an input just under the window, and a real accepted request of about 199,000 input tokens. At $1 per million input tokens that is about 20 cents, plus up to 2 cents of output. Skip this step if you do not want to spend that. The lesson says the 400 case in step 9 is the reliable one, and this one may not show on the first try.

**Do this.** Create `edge.py` and run it.

```python
from common import OLDER, get_client

client = get_client()
WINDOW = 200_000
TARGET = 199_000   # aim just under the window
MAX_TOKENS = 4_000

SENTENCE = "The quick brown fox jumps over the lazy dog. "
TASK = "\nWrite a 1,500-word story about the fox."


def build(repeats):
    return [{"role": "user", "content": SENTENCE * repeats + TASK}]


def count(repeats):
    return client.messages.count_tokens(model=OLDER, messages=build(repeats)).input_tokens


trial = 10_000
per_repeat = count(trial) / trial          # measured tokens per repeated sentence
repeats = int(TARGET / per_repeat)
measured = count(repeats)
print(f"repeats={repeats}  input tokens={measured}  window={WINDOW}  max_tokens={MAX_TOKENS}")

if not 198_000 <= measured <= 199_700:
    raise SystemExit("Not in the target band. Set `repeats` by hand and count again. Nothing was sent.")
if input("This sends a real request of about 22 US cents. Type yes to send: ") != "yes":
    raise SystemExit("Nothing was sent.")

try:
    response = client.messages.create(
        model=OLDER, max_tokens=MAX_TOKENS, messages=build(repeats)
    )
    print("Accepted. stop_reason:", response.stop_reason)
    if response.stop_reason == "model_context_window_exceeded":
        print("Response reached the model's context window limit")
    print(response.usage)
except Exception as exc:
    print(type(exc).__name__)
    print(exc)
```

**You should see:** a count between 198,000 and 199,700, then a question. After you type `yes`, one of three outcomes. All three are valid results. Write down which one you got.

| What you see | What it means |
|---|---|
| `stop_reason: model_context_window_exceeded` and output tokens roughly equal to the window minus the input | Case 2. The request was accepted, generation reached the window limit and stopped. The response is valid but truncated. |
| `stop_reason: end_turn` | The model finished before the window was full. It wrote less than the room that was left. One possible reason: Haiku 4.5 is one of the two models with context awareness, so the API tells it how much budget remains. |
| An exception with status 400 and "prompt is too long" | The actual input was over the window even though the count was under it. The count is an estimate. This is why the `fits` helper keeps a margin. |

**Why:** here the input fits, but input plus `max_tokens` (about 199,000 + 4,000) is larger than the window. On Claude 4.5 models and newer, the API accepts such a request. If generation reaches the window limit, it stops with `stop_reason` set to `model_context_window_exceeded`. On earlier models the API returns a validation error instead. Compare this with step 9: there the input alone was too big, so nothing was generated at all.

---

## Part B — deeper material (added 2026-11, deepening)

These steps practise lesson sections 3.9 to 3.17 and Examples 4 to 8. Put the scripts in the same `work/` folder. Steps that import `common` need your key (and the venv). Steps that say "offline" do not.

All the "fake" counters below are made-up rules so that you can check the numbers by hand. Claude does not count like this.

---

## Step 11 (added 2026-11, deepening) — Build a toy BPE tokenizer (offline, free)

**Do this.** Create `bpe_toy.py` and run it with `python bpe_toy.py`.

```python
from collections import Counter

CORPUS = {"hug": 10, "pug": 5, "pun": 12, "bun": 4, "hugs": 5}  # the course's toy corpus
BASE = sorted({ch for word in CORPUS for ch in word})


def pair_counts(words):
    counts = Counter()
    for symbols, freq in words.items():
        for left, right in zip(symbols, symbols[1:]):
            counts[(left, right)] += freq
    return counts


def apply_merge(symbols, pair):
    out, i = [], 0
    while i < len(symbols):
        if i + 1 < len(symbols) and (symbols[i], symbols[i + 1]) == pair:
            out.append(symbols[i] + symbols[i + 1])
            i += 2
        else:
            out.append(symbols[i])
            i += 1
    return tuple(out)


def tokenize(text, merges):
    symbols = tuple(ch if ch in BASE else "[UNK]" for ch in text)
    for pair in merges:  # apply the rules in the order they were learned
        symbols = apply_merge(symbols, pair)
    return list(symbols)


words = {tuple(word): freq for word, freq in CORPUS.items()}
merges = []
print("base vocabulary:", BASE)
for step in range(1, 4):
    pair, freq = pair_counts(words).most_common(1)[0]
    merges.append(pair)
    words = {apply_merge(symbols, pair): f for symbols, f in words.items()}
    print(f"merge {step}: {pair} -> {''.join(pair)}  ({freq} occurrences)")

for text in ("bug", "mug", "hugs", "pugs"):
    print(text, tokenize(text, merges))
```

**You should see** exactly this:

```text
base vocabulary: ['b', 'g', 'h', 'n', 'p', 's', 'u']
merge 1: ('u', 'g') -> ug  (20 occurrences)
merge 2: ('u', 'n') -> un  (16 occurrences)
merge 3: ('h', 'ug') -> hug  (15 occurrences)
bug ['b', 'ug']
mug ['[UNK]', 'ug']
hugs ['hug', 's']
pugs ['p', 'ug', 's']
```

**Why:** this is the training loop from lesson section 3.9: count neighbouring pairs, glue the most frequent pair into a new token, repeat. The three merges and the counts 20 and 16 are the course's; 15 is our arithmetic. The `mug` line shows the toy's weakness: `m` is not in the base vocabulary. The toy is a character-level example and does not describe how Claude handles unseen characters (the glossary says only that tokens can be bytes). Anthropic's own algorithm is not documented on the pages we opened.

**Try one change.** Change `range(1, 4)` to `range(1, 9)`. Merges 4 to 7 still work (each one turns another word into a single token). Merge 8 fails with an `IndexError`, because `most_common(1)` returns an empty list. Work out on paper why: once every word in the corpus is a single token there are no neighbouring pairs left to count. A real vocabulary stops at a size you choose, long before that.

---

## Step 12 (added 2026-11, deepening) — Measure how different text tokenizes (free)

**Do this.** Create `tokenizer_probe.py` and run it. It makes 12 counting calls.

```python
from common import NEWER, OLDER, get_client

client = get_client()

SAMPLES = {
    "english": "The weather is mild today, so we walked to the market.",
    "json": '{"id": 1042, "tags": ["a", "b"], "ok": true, "score": 0.93}',
    "digits": "31415926535897932384",
    "code": "def f(x):\n    if x:\n        return [i for i in range(x)]\n",
    "non_english": "今日は天気がいいので、市場まで歩いて行きました。",
}


def tokens(model, text):
    return client.messages.count_tokens(
        model=model, messages=[{"role": "user", "content": text}]
    ).input_tokens


if __name__ == "__main__":  # the guard stops other scripts from re-running the probe on import
    for model in (OLDER, NEWER):
        base = tokens(model, "x")  # a tiny request: mostly fixed overhead
        print(f"{model}: baseline {base}")
        for name, text in SAMPLES.items():
            n = max(tokens(model, text) - base, 1)
            print(f"  {name:12} chars={len(text):3} tokens~{n:3} chars/token={len(text) / n:.2f}")
```

**You should see:** two blocks of five lines. The numbers are yours; write them down. Look for three things: (1) which row has the fewest characters per token, (2) whether the `digits` and `non_english` rows are far from the `english` row, and (3) for each row, the ratio of the `NEWER` tokens to the `OLDER` tokens. The docs say roughly 1.3 for the same text, but subtracting a baseline from such short strings is noisy, so expect scatter around it.

**Why:** lesson section 3.10 explains, as the content team's judgement and not as a documented fact, why rare strings should cost more tokens. This step lets your own numbers decide. If your rows do not show the effect, say so in your notes. A measured result beats an explanation. The baseline subtraction is also a guess (the docs do not explain the fixed overhead of a tiny request).

**Optional: a local tokenizer as a proxy.** Run `pip install tiktoken` (confirm the package name at install time; the README material did not show the install line). Then create `tiktoken_proxy.py`:

```python
import tiktoken

from tokenizer_probe import SAMPLES  # safe: the probe loop is behind the __main__ guard, so no counting calls run

enc = tiktoken.get_encoding("o200k_base")
for name, text in SAMPLES.items():
    print(f"{name:12} tiktoken tokens={len(enc.encode(text))}")
```

Compare these numbers with your Claude counts, per row and per model. The sources do not say whether `get_encoding` needs the network the first time, so if it fails, write down the error and skip this part. The point: tiktoken's README says it is for OpenAI's models, so a gap between its numbers and the Claude counts is expected. How big the gap is has not been measured by any source we read, so only your table can answer it. Use `count_tokens` for decisions (common mistake 11).

---

## Step 13 (added 2026-11, deepening) — The cost of a growing conversation (offline, free)

**Do this.** Create `growth_cost.py` and run it.

```python
T = 500                  # new tokens added per turn (made-up size)
READ, WRITE = 0.1, 1.25  # cache read and 5-minute write multipliers, most models


def plain_total(n):
    return sum(k * T for k in range(1, n + 1))  # turn k re-sends k * T tokens


def cached_total(n):
    return sum((k - 1) * T * READ + T * WRITE for k in range(1, n + 1))


for n in (5, 10, 20, 40):
    p, c = plain_total(n), cached_total(n)
    print(f"turns={n:2} plain={p:>9,.0f} formula={T * n * (n + 1) // 2:>9,} "
          f"cached={c:>9,.0f} ratio plain/cached={p / c:.2f}")
```

**You should see** exactly this:

```text
turns= 5 plain=    7,500 formula=    7,500 cached=    3,625 ratio plain/cached=2.07
turns=10 plain=   27,500 formula=   27,500 cached=    8,500 ratio plain/cached=3.24
turns=20 plain=  105,000 formula=  105,000 cached=   22,000 ratio plain/cached=4.77
turns=40 plain=  410,000 formula=  410,000 cached=   64,000 ratio plain/cached=6.41
```

**Why:** each request re-sends the whole history, so the plain total is `T x N x (N + 1) / 2`. Doubling the turns from 20 to 40 multiplies the input by about 3.9 (410,000 / 105,000), not by 2. No opened page states this growth. It is arithmetic from the re-send behaviour. The cached column uses the documented multipliers (read 0.1, 5-minute write 1.25) and is a simplified model: it assumes the cache never expires and ignores the minimum cacheable length, below which a prompt is processed without caching and no error is returned. Early turns here (500 tokens) are shorter than every model's minimum, so in real life they would not be cached. Caching changes the price of the re-sent part. It does not shrink what sits in the window.

**Now use your own data.** Go back to step 5 and take the difference between two `whole request` numbers as your own `T`. Put it in the script. Is the 20-turn total still well under a window of 200,000? At what N does `plain_total` pass 200,000 for your `T`?

---

## Step 14 (added 2026-11, deepening) — Estimate image and PDF tokens (offline, free)

**Do this.** Create `media_budget.py` and run it.

```python
import math


def image_tokens(width, height, high_res=False):
    cap = 4784 if high_res else 1568
    return min(math.ceil(width / 28) * math.ceil(height / 28), cap)


def pdf_range(pages):
    return pages * 1500, pages * (3000 + 1568)  # text only, light pages; dense text plus a full page image


DOC_TABLE = {  # (width, height): (docs standard, docs high-resolution)
    (200, 200): (64, 64),
    (1000, 1000): (1296, 1296),
    (1920, 1080): (1560, 2691),
    (2000, 1500): (1564, 3888),
    (3840, 2160): (1560, 4784),
}
for (w, h), (doc_std, doc_hi) in DOC_TABLE.items():
    std, hi = image_tokens(w, h), image_tokens(w, h, True)
    print(f"{w}x{h}: standard code={std} docs={doc_std} diff={std - doc_std}  "
          f"high-res code={hi} docs={doc_hi} diff={hi - doc_hi}")

low, high = pdf_range(100)
for window in (200_000, 1_000_000):
    print(f"100 pages, window {window:,}: low={low:,} high={high:,} "
          f"floor fits={low <= window} ceiling fits={high <= window}")
```

**You should see** exactly this:

```text
200x200: standard code=64 docs=64 diff=0  high-res code=64 docs=64 diff=0
1000x1000: standard code=1296 docs=1296 diff=0  high-res code=1296 docs=1296 diff=0
1920x1080: standard code=1568 docs=1560 diff=8  high-res code=2691 docs=2691 diff=0
2000x1500: standard code=1568 docs=1564 diff=4  high-res code=3888 docs=3888 diff=0
3840x2160: standard code=1568 docs=1560 diff=8  high-res code=4784 docs=4784 diff=0
100 pages, window 200,000: low=150,000 high=456,800 floor fits=True ceiling fits=False
100 pages, window 1,000,000: low=150,000 high=456,800 floor fits=True ceiling fits=True
```

**Why:** the patch formula is documented, and the high-resolution column matches the docs on every row. The standard column is off by a few tokens on the three big images, because the real system resizes the image first and our shortcut only caps the result. That is why the lesson calls this an estimate. The PDF rows show that "100 pages is within the page limit" says nothing about fit: at the dense end the file is about 457,000 tokens, which does not fit a 200,000 window. (The 100-page rule for windows under 1M tokens is a separate limit.) The `low` figure leaves out image tokens, so it is a floor, not a typical value.

**To check against reality** (optional, free): read the `vision` and `pdf-support` pages named in `resources.md` for the exact base64 block shape, then count a small image or PDF you own with `count_tokens`. `count_tokens` rejects `url` and `file` sources, so use base64. Compare with your estimate.

---

## Step 15 (added 2026-11, deepening) — Trim a conversation without breaking a tool call (offline, free)

**Do this.** Create `trim_demo.py` and run it.

```python
def plain(text):
    return {"role": "user", "content": text}


def reply(text):
    return {"role": "assistant", "content": text}


def tool_call():
    return {"role": "assistant",
            "content": [{"type": "tool_use", "id": "t1", "name": "lookup", "input": {}}]}


def tool_result():
    return {"role": "user",
            "content": [{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}]}


CONVO = [plain("q1"), tool_call(), tool_result(), reply("a1"),
         plain("q2"), reply("a2"), plain("q3")]


def fake_count(messages):  # made up: 10 tokens per message. Claude does not count like this.
    return 10 * len(messages)


def naive_trim(messages, count_fn, budget):  # Example 7 from the lesson
    msgs = list(messages)
    while len(msgs) > 1 and count_fn(msgs) > budget:
        del msgs[:2]
    return msgs


def split_turns(messages):
    """A new turn starts at each user message whose content is plain text."""
    turns = []
    for m in messages:
        if (m["role"] == "user" and isinstance(m["content"], str)) or not turns:
            turns.append([m])
        else:
            turns[-1].append(m)  # tool calls and results stay with their turn
    return turns


def trim_turns(messages, count_fn, budget):
    turns = split_turns(messages)
    while len(turns) > 1 and count_fn([m for t in turns for m in t]) > budget:
        turns.pop(0)
    return [m for t in turns for m in t]


def describe(message):
    if isinstance(message["content"], str):
        return "plain text"
    return message["content"][0]["type"]


for name, fn in (("naive pair trimmer", naive_trim), ("whole-turn trimmer", trim_turns)):
    kept = fn(CONVO, fake_count, 50)
    print(f"{name:20} kept {len(kept)} messages, first is a {kept[0]['role']} "
          f"message holding: {describe(kept[0])}")

kept = trim_turns(CONVO, fake_count, 5)
print("budget 5:", len(kept), "message kept, count", fake_count(kept),
      "(still over budget; the last turn is never dropped)")
```

**You should see** exactly this:

```text
naive pair trimmer   kept 5 messages, first is a user message holding: tool_result
whole-turn trimmer   kept 3 messages, first is a user message holding: plain text
budget 5: 1 message kept, count 10 (still over budget; the last turn is never dropped)
```

**Why:** the lesson's Example 7 drops two messages at a time. With a tool call in the history, two messages is not always one turn: it cut the `tool_use` away and left its `tool_result` at the front. The whole-turn version groups a tool call and its result with the turn they belong to, so they are kept or dropped together. We did not verify which error the real API returns for an orphaned `tool_result`, so do not rely on a specific message. This is common mistake 17. The last line shows the honest limit of trimming: if even the newest turn is over budget, trimming cannot help, and you need to shorten the content itself, summarise, or switch model. What every version loses: the facts in the dropped turns.

---

## Step 16 (added 2026-11, deepening) — Compaction: the rules, then (optionally) one real call

### 16a. The rules, offline and free

**Do this.** Create `compaction_rules.py` and run it. This is our stand-in for the documented rules. The dictionary `{"type": "compaction", ...}` is a made-up shape. The real block (summary text plus a `signature`) is on the compaction-on-demand page, so read that page before you write real code. The documented way to carry the summary forward is to replace the history with `history = [{"role": "assistant", "content": summary.content}]`. The page allows the compaction block to be either an assistant message of its own or the first content block of the first message. Our `validate` function below keeps the simpler stand-in rule "block first", and the stand-in dictionary is not the real shape.

```python
BLOCK = {"type": "compaction", "content": "summary text (stand-in shape)"}


def window_use(u):
    return (u["input_tokens"] + u.get("cache_read_input_tokens", 0)
            + u.get("cache_creation_input_tokens", 0))


def should_compact(u, limit):
    return window_use(u) + u["output_tokens"] >= limit


def validate(messages):
    positions = [i for i, m in enumerate(messages) if m.get("type") == "compaction"]
    if len(positions) > 1:
        raise ValueError("more than one compaction block")
    if positions and positions[0] != 0:
        raise ValueError("compaction_block_misplaced")


LIMIT = 150_000  # a limit YOU choose, below the window
for u in ({"input_tokens": 100_000, "output_tokens": 1_000},
          {"input_tokens": 2_000, "cache_read_input_tokens": 147_000, "output_tokens": 1_500}):
    print(f"window_use={window_use(u)} with_output={window_use(u) + u['output_tokens']} "
          f"compact={should_compact(u, LIMIT)}")

history = [{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"},
           {"role": "user", "content": "c"}]
cases = {
    "good": [BLOCK] + history[2:],
    "block not first": history[:2] + [BLOCK],
    "two blocks": [BLOCK, BLOCK],
    "summarised messages left after block": [BLOCK] + history,
}
for name, messages in cases.items():
    try:
        validate(messages)
        print(f"{name}: accepted")
    except ValueError as exc:
        print(f"{name}: rejected - {exc}")
```

**You should see** exactly this:

```text
window_use=100000 with_output=101000 compact=False
window_use=149000 with_output=150500 compact=True
good: accepted
block not first: rejected - compaction_block_misplaced
two blocks: rejected - more than one compaction block
summarised messages left after block: accepted
```

**Why:** the first two lines follow the page's "when to compact" advice: add the last response's input and output tokens (plus the cache fields when caching), and compare with a limit you chose below the window. The second line shows that cache-read tokens count toward the window (section 6 and common mistake 8). The validation lines mirror two documented 400 errors (`compaction_block_misplaced`, more than one block). The last line is the dangerous one: leaving the summarised messages after the block is a silent mistake, because nothing rejects it. The summarised messages are simply sent again, and you pay for them. A validator cannot catch it unless it knows how many messages were summarised. Also remember: a compaction request must itself fit the window, so compact before you outgrow it, not after.

### 16b. One real on-demand compaction call (optional, beta, small cost)

**Cost.** One request to `claude-sonnet-5-5` ($2 per million input tokens, $10 per million output tokens). The input is about 100 tokens. The summary is normally short. Worst case, if it used all 4,096 output tokens, about 4 US cents. The summarising call is billed like any other request.

**Do this.** Create `compact_live.py` and run it.

```python
from common import get_client

COMPACT_BETA = "compact-2026-09-04"  # beta header: read it from the docs page again before use
MODEL = "claude-sonnet-5-5"          # check it is in the on-demand model list on the page

client = get_client()
history = [
    {"role": "user", "content": "I am building a recipe app. Help me name the main entities in the data model."},
    {"role": "assistant", "content": "Start with Recipe, Ingredient, and Step. Add a RecipeIngredient entry that holds the quantity and unit for each ingredient in a recipe."},
    {"role": "user", "content": "Good. Now suggest field names for Recipe."},
]

response = client.beta.messages.create(
    model=MODEL,
    max_tokens=4096,
    betas=[COMPACT_BETA],
    messages=history,
    compaction={"type": "summarize"},
)
print("stop_reason:", response.stop_reason)
print("block types:", [block.type for block in response.content])
print("usage:", response.usage)
```

**You should see:** `stop_reason: compaction`, one block of type `compaction`, and a `usage` whose top-level `input_tokens` and `output_tokens` are zero, with the real numbers inside `usage.iterations`. If `content` is empty, read `stop_reason` first: the failure table in lesson section 6 tells you what each value means. If the model or the header is refused, check the docs page and the Models API `capabilities.compaction` field.

**Why:** the summarising call is a normal billed request, so "sum across `usage.iterations`" is how you get its cost. Do not print the whole summary into a shared log in real work: it is a condensed copy of the conversation.

---

## Step 17 (added 2026-11, deepening) — What do tool definitions cost? (free)

**Do this.** Create `tool_cost.py` and run it. The tools are synthetic.

```python
from common import NEWER, get_client

client = get_client()
messages = [{"role": "user", "content": "Hello, Claude"}]


def make_tool(i):
    return {
        "name": f"lookup_item_{i}",
        "description": f"Look up item number {i} in the made-up shop catalogue and return its price and stock.",
        "input_schema": {
            "type": "object",
            "properties": {"item_id": {"type": "string"}},
            "required": ["item_id"],
        },
    }


base = client.messages.count_tokens(model=NEWER, messages=messages).input_tokens
print("no tools:", base)
for n in (1, 5, 20):
    count = client.messages.count_tokens(
        model=NEWER, messages=messages, tools=[make_tool(i) for i in range(n)]
    ).input_tokens
    print(f"{n:2} tools: {count}  per tool about {(count - base) / n:.0f}")
```

**You should see:** the count rising with the number of tools, and a "per tool" figure that stays roughly the same on each row. The docs show two separate samples (14 tokens for one request, 403 for a different request that includes a `get_weather` tool). They are not a with/without pair, so do not compare them directly. Your run is the controlled one: same messages, only the tools change. Yours will differ from the docs.

**Why:** tool definitions cost tokens on every request (section 3.4). Now do the arithmetic that tool search is about, by hand: with 20 tools and one kept non-deferred, tools that are never loaded cost nothing in context, so the saving is at most 19 times your "per tool" figure. It is less when Claude loads some, because "tool definitions that search loads into context count as input tokens like any other tool definition". You cannot count a request that contains the tool search tool: `count_tokens` returns `invalid_request_error` for it, so after you enable tool search, read `usage` instead. The docs suggest tool search from about 10 tools or 10k tokens of definitions; at 20 tools of this size you will probably be below the token threshold, so judge by your own numbers.

---

## Step 18 (added 2026-11, deepening) — Rate limits are not the window (offline, free)

**Do this.** Create `rate_models.py` and run it.

```python
class TokenBucket:
    """A model of a token bucket with a clock you pass in. Not the API's real code."""

    def __init__(self, capacity, rate_per_sec, start=0.0):
        self.capacity = capacity
        self.rate = rate_per_sec
        self.tokens = float(capacity)
        self.last = start

    def allow(self, now, cost=1.0):
        self.tokens = min(self.capacity, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= cost:
            self.tokens -= cost
            return True
        return False


bucket = TokenBucket(capacity=3, rate_per_sec=1.0)
for t in (0, 0, 0, 0, 1, 1.5, 2):
    print(f"t={t}: allowed={bucket.allow(t)}")

usage = {"input_tokens": 2000, "cache_read_input_tokens": 150000, "cache_creation_input_tokens": 0}
counted = usage["input_tokens"] + usage["cache_creation_input_tokens"]
window = counted + usage["cache_read_input_tokens"]
print("counted toward ITPM:", counted)
print("occupies the window:", window)

LIMIT = 2_000_000  # an ITPM figure from the lesson's Sonnet 5.5 Start row
print("requests per minute until ITPM is hit:", LIMIT // counted,
      "(as documented) vs", LIMIT // window, "(if cache reads were counted)")
```

**You should see** exactly this:

```text
t=0: allowed=True
t=0: allowed=True
t=0: allowed=True
t=0: allowed=False
t=1: allowed=True
t=1.5: allowed=False
t=2: allowed=True
counted toward ITPM: 2000
occupies the window: 152000
requests per minute until ITPM is hit: 1000 (as documented) vs 13 (if cache reads were counted)
```

**Why:** the docs say capacity "is continuously replenished up to your maximum limit, rather than being reset at fixed intervals", and that 60 RPM may be enforced as 1 request per second. The bucket above models that idea. The burst size of 3 is our choice, because the pages we read do not state the API's real burst size. Run the trace by hand: three requests drain the bucket, the fourth is refused at the same instant, and one second later one token has come back. The last four lines separate the two ideas. The same request occupies 152,000 tokens of the window but counts only 2,000 toward ITPM, because the API's default ITPM limit counts only uncached input (`input_tokens` and `cache_creation_input_tokens`, not `cache_read_input_tokens`). That is common mistake 13 turned around: shortening a prompt to fix a 429 would not have helped here. This model covers ITPM only. RPM and OTPM are separate limits, and the 1000 requests per minute here is only the ITPM view. Do not try to trigger a real 429 on a shared organisation.

---

## Step 19 (added 2026-11, deepening, optional, about 5 US cents) — A small "lost in the middle" test

**Cost.** 15 real requests to `claude-haiku-4-5-20251001` ($1 per million input tokens, $5 per million output). Each is about 3,000 input tokens and at most 20 output tokens, so about 5 US cents in total.

**Do this.** Create `needle.py`. Run it with `python needle.py 5` (five runs per position).

```python
import sys

from common import OLDER, get_client

client = get_client()
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 5
NEEDLE = "The access code for the blue cabinet is 7391."
QUESTION = "What is the access code for the blue cabinet? Answer with the number only."
FILLER = [f"Note {i}: the shelf in aisle {i % 9 + 1} was restocked on day {i % 28 + 1}."
          for i in range(150)]


def build(position):
    notes = list(FILLER)
    notes.insert({"start": 0, "middle": len(notes) // 2, "end": len(notes)}[position], NEEDLE)
    body = "\n".join(notes)
    # Anthropic's advice: documents first, query last, documents in tags
    return f"<document>\n<document_content>\n{body}\n</document_content>\n</document>\n\n{QUESTION}"


size = client.messages.count_tokens(
    model=OLDER, messages=[{"role": "user", "content": build("middle")}]
).input_tokens
print("prompt size in tokens:", size)

for position in ("start", "middle", "end"):
    hits = 0
    for _ in range(RUNS):
        response = client.messages.create(
            model=OLDER, max_tokens=20,
            messages=[{"role": "user", "content": build(position)}],
        )
        hits += "7391" in response.content[0].text
    print(f"needle at {position:6}: found {hits}/{RUNS}")
```

**You should see:** a prompt size of a few thousand tokens, then three lines of the form `needle at start : found 5/5`. Your numbers are your own. A modern model on a short, easy prompt may find the needle every time at every position. That is a valid result and it proves little, because this test is easy.

**Why:** the paper (Liu et al.) found on older models that performance degrades when the relevant fact is in the middle of a long context. The abstract we read does not say how current Claude models behave, and 5 runs per position cannot support a model-wide claim. If you want a stronger test, lengthen the filler (count it first, it is free), use several different needles, and run many more times. Write one sentence in your notes that states what your result does and does not show. The prompt layout (document first, query last, tags) is the one Anthropic recommends for inputs over 20k tokens, so this test does not isolate the layout from the position.

---

## Step 20 (added 2026-11, deepening, optional, about 5 US cents) — Does input size or output size slow you down?

**Cost.** 9 real requests to `claude-haiku-4-5-20251001`. Three have about 10,000 input tokens (about 3 US cents together), three ask for up to 800 output tokens (about 1 US cent), three are tiny. About 5 US cents in total.

**Do this.** Create `latency_probe.py` and run it.

```python
import time

from common import OLDER, get_client

client = get_client()
RUNS = 3
LONG_INPUT = ("The shelf in aisle 4 was restocked on day 12. " * 900) + "\nNow name one fruit."
CASES = [
    ("short in, short out", "Name one fruit.", 30),
    ("long in, short out", LONG_INPUT, 30),
    ("short in, long out", "Write a 400-word story about a fox.", 800),
]

for name, prompt, max_tokens in CASES:
    times, outputs = [], []
    for _ in range(RUNS):
        start = time.perf_counter()
        response = client.messages.create(
            model=OLDER, max_tokens=max_tokens,
            messages=[{"role": "user", "content": prompt}],
        )
        times.append(round(time.perf_counter() - start, 2))
        outputs.append(response.usage.output_tokens)
    print(f"{name:20} seconds={times} output_tokens={outputs}")
```

**You should see:** three lines with your own timings. Write down, for each case, the typical time and the output tokens. Then answer in one sentence each: did a long input with the same short answer change the time much? Did a long answer change it much?

**Why:** the docs say "the fewer tokens the model has to process and generate, the faster the response will be", but the pages we opened give no numbers and do not say that output tokens dominate. So you measure. Three runs per case is a rough look, and network and server load add noise, so do not quote a ratio as a law. This script measures total time only, so the time-to-first-token (TTFT) part of lesson 3.16 is not practised here. TTFT needs streaming, and that measurement is done in topic 2.5. Come back to this script then and time the first streamed chunk as well as the total.

---

## Finish

1. Keep the scripts. Topic 2.6 comes back to token counting, and topic 8.1 deals with shrinking a conversation that has grown too big.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. After Part B, answer the four extra prompts (4 to 7) too.

**Checklist — you have seen each of these with your own eyes**

- [ ] A token count for a prompt, from `count_tokens`, with no answer generated.
- [ ] A token count that is larger than the word count of the same text.
- [ ] Two different counts for the same text on two models, and the ratio between them.
- [ ] The count rising when a system prompt is added.
- [ ] The whole-request count rising on every turn while the newest-message count stays flat.
- [ ] `fits=False` caused only by the room reserved for the answer.
- [ ] `usage` on a real response, next to the count taken before sending.
- [ ] A `max_tokens` stop that arrived as a normal response.
- [ ] A count above the window, and (if you ran step 9) the 400 error with its exception class name.

**Checklist for Part B (added 2026-11, deepening)**

- [ ] The toy BPE output, matching the expected lines, and an explanation of why merge 8 fails.
- [ ] Your own chars-per-token table for five kinds of text on two models, and a sentence on whether it supports lesson 3.10.
- [ ] The growth table, and your own `T` plugged in.
- [ ] The image and PDF estimates, and why 100 pages can still not fit.
- [ ] A trim that keeps a tool call with its result, next to the naive trim that breaks it.
- [ ] The compaction rules, including the one mistake nothing rejects.
- [ ] The per-tool token cost of your synthetic tools.
- [ ] A token-bucket trace, and the ITPM versus window numbers for one cached request.
- [ ] (optional) A needle result with one sentence on what it does and does not show.
- [ ] (optional) Timings for short and long input and output.

**Notes you should now have:** your SDK version, your tokens-per-word ratio, your newer/older ratio, the exception class name for the 400, and whether the rejected request was billed. From Part B: your chars-per-token table, your per-tool token cost, and (if you ran them) your needle and timing results.
