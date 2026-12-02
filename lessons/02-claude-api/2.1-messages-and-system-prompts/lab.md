Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.1 Guided lab — the Python tutor, one step at a time

**What you build:** the lesson's Python tutor script, grown from one request into a three-turn conversation with a system prompt and a stop-reason report. Then you force two other stop reasons on purpose, change the system prompt, and break the request in three ways so that you can tell an error from a stop reason.

**Time:** about 60 to 75 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every step from 1 onward calls the Claude API, and that costs money. The lab is roughly 40 to 50 short requests on `claude-haiku-5-5`, because each re-run of the file repeats the earlier calls. The models page lists that model "From $0.10 / input MTok, From $0.50 / output MTok" (MTok means one million tokens). If every request used 1,000 input tokens and 300 output tokens, 50 requests would come to about $0.0125, which is about one US cent. **Thinking tokens can raise this.** The models page lists Thinking as "Adaptive" for Claude Haiku 5.5, which means the model decides how much to think. The working-with-messages page says thinking tokens count toward `max_tokens`, so they can raise `out=` above the length of the visible answer. (Our inference, not stated in the sources: that they are charged at the output price. Check the pricing on the models page.) Even if output tokens doubled, the total would stay under a few cents. The prices are "from" prices and can change, so treat this as a rough figure and look at the usage page of your Console account after the lab. There is no mock route for this lab, because its purpose is to see real responses. The exercise and the debug task both have a free offline route.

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

3. Install the SDK. The version checked for this topic is 2.14.0.

   ```bash
   pip install anthropic
   ```

4. You need a Claude Console account (https://platform.claude.com/) and an API key from https://platform.claude.com/settings/keys. Set the key in your shell, the way you learned in topic 1.6. Type this in the terminal with your own key in place of the placeholder. Do not write the key into any file in this folder, and do not paste it into code.

   ```bash
   export ANTHROPIC_API_KEY="your-api-key-here"
   ```

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, and `key set`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment. Nothing in this lab needs the key in a file.

**Model ID.** The lab uses `claude-haiku-5-5`, the cheapest current model in the brief. The models page lists its Thinking as "Adaptive", so this model can write thinking tokens before its answer. Thinking tokens count toward `max_tokens` and can raise `out=`. Several "You should see" notes below depend on this, and they say so. If the API says the model is unknown, pick a current ID from the models page in `resources.md` and change the `MODEL` line.

---

## Step 1 — One request with a system prompt, and look at everything that comes back

**Do this.** Create `tutor.py` with this content.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"
SYSTEM = "You are a patient Python tutor. Answer in at most three short sentences."

messages = [{"role": "user", "content": "What is a list in Python?"}]

response = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=messages
)

print("id:", response.id)
print("type:", response.type)
print("role:", response.role)
print("model:", response.model)
print("stop_reason:", response.stop_reason)
print("stop_sequence:", response.stop_sequence)
print("stop_details:", getattr(response, "stop_details", None))
print("usage:", response.usage.input_tokens, "in,", response.usage.output_tokens, "out")
print("content:", response.content)
```

Run it:

```bash
python tutor.py
```

**You should see:** nine lines. `role:` is `assistant`. `stop_reason:` is most likely `end_turn`. `stop_sequence:` is `None`. `stop_details:` is `None`. `usage:` shows two numbers greater than zero. The `content:` line is not clean text. It is a Python list of block objects, and the answer is buried inside one of them.

**Why:** the response is itself a message object, with the fields from lesson section 3.6. You sent the three required settings (`model`, `max_tokens`, `messages`) plus `system`. Note where the system prompt went: it is its own argument, not an entry in `messages`. `stop_sequence` is `None` because you sent no stop sequences. `stop_details` is `None` except on a refusal, where it is an object naming the policy category. The reply text is inside the content blocks, not directly on the response. Printing `response.content` as you just did is common mistake 4.

If `stop_reason` is `max_tokens`, thinking is the likely cause, because Haiku 5.5 can think (see the Model ID note in step 0). Thinking tokens count toward `max_tokens`. Raise `max_tokens` to 1000 in this step and the later ones, and carry on.

---

## Step 2 — Read the text the right way

**Do this.** Add this function above the `messages = [...]` line.

```python
def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")
```

Replace the last `print` line (`print("content:", response.content)`) with:

```python
print("text:", text_of(response))
```

Run it.

**You should see:** the same eight lines, then `text:` followed by a clean answer. Count the sentences. There should be three or fewer.

**Why:** `text_of` walks the list and joins the text of every block whose type is `"text"`. This is the pattern from the official quickstart. The answer is short because the system prompt asked for that. It is an instruction, not a guarantee, so on some runs you may count four sentences. `max_tokens=300` did not make the answer short. It is only a ceiling.

---

## Step 3 — Prove the API is stateless

**Do this.** Add this to the end of the file. It sends a follow-up question twice: once alone, and once with the history.

```python
FOLLOW_UP = "How is a tuple different from it?"

alone = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM,
    messages=[{"role": "user", "content": FOLLOW_UP}],
)
print("--- follow-up sent alone ---")
print(text_of(alone))
print("in:", alone.usage.input_tokens)

messages.append({"role": "assistant", "content": text_of(response)})
messages.append({"role": "user", "content": FOLLOW_UP})
with_history = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=messages
)
print("--- follow-up sent with the history ---")
print(text_of(with_history))
print("in:", with_history.usage.input_tokens)
```

Run it.

**You should see:** two different answers. In the first, the model does not know what "it" means. It may ask you, or it may guess. In the second, it compares a tuple with a list. The second `in:` number is larger than the first.

**Why:** by default the server keeps no memory of your earlier calls. (A beta "message threads" feature exists that can keep the conversation on the server. This lab does not use it.) The first follow-up call was made by the same script, seconds after the first question, and the model still had no idea what "it" was. The second call worked because you sent the whole conversation: user, assistant, user. The larger `in:` number is the price of that. Every earlier turn is sent, and billed, again. Sending only the newest message is common mistake 2.

---

## Step 4 — The loop and the stop-reason report

**Do this.** Replace the whole file with this. It is the lesson's script, parts 1 and 2, without the probes, and with one extra line that prints the length of the list.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"
SYSTEM = "You are a patient Python tutor. Answer in at most three short sentences."


def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")


def report(label, response):
    reason = response.stop_reason
    if reason == "end_turn":
        note = "finished naturally"
    elif reason == "max_tokens":
        note = "CUT OFF at the max_tokens limit; the text is incomplete"
    elif reason == "stop_sequence":
        note = f"stopped at sequence {response.stop_sequence!r}"
    elif reason == "refusal":
        note = "the model declined to respond"
    else:
        note = "WARNING: this script has no branch for this reason"
    usage = response.usage
    print(f"[{label}] stop_reason={reason} | {note} | "
          f"in={usage.input_tokens} out={usage.output_tokens}")


messages = []
questions = [
    "What is a list in Python?",
    "How is a tuple different from it?",
    "Which of the two suits the days of the week?",
]
for turn, question in enumerate(questions, start=1):
    messages.append({"role": "user", "content": question})
    response = client.messages.create(
        model=MODEL, max_tokens=300, system=SYSTEM, messages=messages
    )
    print(text_of(response))
    report(f"turn {turn}", response)
    if response.stop_reason != "end_turn":
        break  # do not build on an incomplete or refused reply
    messages.append({"role": "assistant", "content": text_of(response)})
    print("messages in list:", len(messages))
```

Run it.

**You should see:** something close to this. The answers and the numbers will differ. Because Haiku 5.5 can think, your `out=` numbers may be larger than the visible answer would suggest, since thinking tokens can raise `out=`.

```text
A list is an ordered collection of items that you can change. ...
[turn 1] stop_reason=end_turn | finished naturally | in=31 out=42
messages in list: 2
A tuple is like a list, but it cannot be changed after it is made. ...
[turn 2] stop_reason=end_turn | finished naturally | in=88 out=40
messages in list: 4
A tuple suits the days of the week, because they never change. ...
[turn 3] stop_reason=end_turn | finished naturally | in=143 out=35
messages in list: 6
```

Check three things with your own output:

- The `in=` number grows on every turn.
- `messages in list:` goes 2, 4, 6.
- Turn 3 answers "which of the two" sensibly. That is your proof the history was sent.

**Why:** the list grows by two per turn, one `user` and one `assistant` message, and the whole list is sent on every call. `report` runs on every turn before anything else is decided. That is the habit the docs ask for. The `else` branch means a stop reason you did not plan for gives a warning and not a crash. The `break` keeps a cut-off or refused reply out of the history.

If a turn shows `max_tokens`, the loop stops there. Read the note in step 1 about models that think, raise `max_tokens`, and run again.

---

## Step 5 — Force the `max_tokens` stop reason

**Do this.** Add this to the end of the file.

```python
# Probes. They use a copy of the history, so the conversation is not changed.
probe = messages + [{"role": "user", "content": "Count from 1 to 10."}]

cut = client.messages.create(
    model=MODEL, max_tokens=1, system=SYSTEM, messages=probe
)
print(text_of(cut) + " [incomplete: cut off at max_tokens]")
report("probe max_tokens", cut)
print("messages in list after the probe:", len(messages))
```

Run it.

**You should see:** the three turns as before, then a line with at most a word or a digit (possibly nothing, see the note below) followed by `[incomplete: cut off at max_tokens]`, then:

```text
[probe max_tokens] stop_reason=max_tokens | CUT OFF at the max_tokens limit; the text is incomplete | in=... out=1
messages in list after the probe: 6
```

There was no exception.

**Why:** `max_tokens=1` lets the model write one token and then stops it. The docs' own `max_tokens` of 1 example is a prefill request on Claude Opus 4.5, a model that accepts prefill, and it shows this stop reason. The docs do not show what `max_tokens=1` gives on Haiku 5.5, so here you are observing it, not confirming a documented result. A cut-off reply is a successful response, so nothing was raised. Only `stop_reason` tells you. The notice after the text is our choice: the stop-reasons page shows a notice example (`[Response truncated due to context window limit]`) for context-window truncation, and we apply the same practice to `max_tokens` here, so the reader knows the text is incomplete. `messages` still has 6 entries because `messages + [...]` builds a new list.

Haiku 5.5 can think, so if the model spends the one token on thinking, the text may be empty, and the `out=1` and `max_tokens` lines stay the same. If you do see a word, that is fine too. Write down which you got. An empty visible answer is common mistake 9 in miniature.

---

## Step 6 — Force the `stop_sequence` stop reason

**Do this.** Add this to the end of the file.

```python
halted = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=probe,
    stop_sequences=["5"],
)
print(text_of(halted))
report("probe stop_sequence", halted)
```

Run it.

**You should see:** text that counts up and ends around 4, then:

```text
[probe stop_sequence] stop_reason=stop_sequence | stopped at sequence '5' | in=... out=...
```

Look closely at where the printed text ends. Is the `5` itself in the text or not? The brief for this topic could not confirm this, so write down what you see.

**Why:** `stop_sequences` is a list of strings. When the model writes one of them, it stops. `stop_reason` becomes `stop_sequence`, and the response field `stop_sequence` holds the text that was matched. You have now seen three different stop reasons in one run.

If you see `end_turn` here, read the text. The model may have written the numbers as words, so the character `5` never appeared. A stop sequence is only useful when you can rely on the marker appearing. Change the question to "Count from 1 to 10 using digits." and run again.

---

## Step 7 — Change the instructions, and plant a memory

This step has two parts. Both change what the model reads, and nothing else.

**Do this (part A).** Change the `SYSTEM` line to:

```python
SYSTEM = ("You are a patient Python tutor for ten-year-olds. "
          "Answer in exactly one sentence. Use a comparison with toys or food.")
```

Run it.

**You should see:** the same three questions answered in a very different way: one sentence each, with a comparison a child would follow. The visible answers are much shorter than in step 4. The `out=` numbers are often smaller too, but this is not guaranteed on Haiku 5.5, because thinking tokens can raise `out=` and vary from run to run. Judge the change by reading the answers, and compare `out=` only as a rough hint.

**Why:** the system prompt applies to the whole conversation, on every call. You changed one string and the behaviour of every turn changed. This is how you control tone and length on a current model. Everything from topic 1.9 about clear instructions applies to this string.

**Do this (part B).** Restore the original `SYSTEM` line from step 4. Then replace `messages = []` with two turns that never happened:

```python
messages = [
    {"role": "user", "content": "My name is Asha and I am learning Python for data work."},
    {"role": "assistant", "content": "Nice to meet you, Asha. I will use data examples."},
]
```

Add a fourth question to the `questions` list:

```python
    "What is my name, and what kind of examples did you promise me?",
```

Run it.

**You should see:** `messages in list:` goes 4, 6, 8, 10. The fourth answer says the name is Asha and that the examples would be about data. The earlier answers may use data examples.

**Why:** the model never wrote "I will use data examples". You did. It cannot tell the difference, because the only conversation it has is the list you send. The docs call these synthetic `assistant` messages. This is the same fact as step 3, seen from the other side: the history is whatever your script says it is.

**Then restore** `messages = []` and remove the fourth question.

---

## Step 8 — Three errors that are not stop reasons

Each of these should fail with an HTTP 400 error. Use a small separate file so that each attempt is one request.

**Do this (8a: a sampling setting).** Create `break_it.py`:

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"
SYSTEM = "You are a patient Python tutor. Answer in at most three short sentences."

response = client.messages.create(
    model=MODEL, max_tokens=100, system=SYSTEM,
    messages=[{"role": "user", "content": "What is a list in Python?"}],
    temperature=0,
)
print("stop_reason:", response.stop_reason)
```

Run it with `python break_it.py`.

**You should see:** a Python traceback from the SDK that reports HTTP status 400. The `stop_reason:` line is never printed.

**Why:** `temperature`, `top_p` and `top_k` are not supported on current models. The docs say to leave them out and steer the model with the prompt, as you did in step 7. Notice what kind of failure this is. There is no response object, so there is no `stop_reason` to read. An error is an HTTP 4xx or 5xx status and arrives in Python as an exception. A stop reason arrives inside a successful response. Topic 2.4 covers handling errors.

If the request succeeds instead, write down what you saw. The brief could not confirm which API version the SDK sends, and the rule depends on it. Check the working-with-messages page in `resources.md`.

**Do this (8b: the system prompt in the wrong place).** Remove the `temperature=0,` line. Remove `system=SYSTEM,` from the call. Change the `messages` argument to:

```python
    messages=[
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": "What is a list in Python?"},
    ],
```

Run it.

**You should see:** an error from the API again, and no `stop_reason:` line. The exact wording is not in the brief.

**Why:** a `"role": "system"` message cannot be the first entry in `messages`. Instructions that apply from the first turn belong in the top-level `system` parameter. This is common mistake 3.

**Do this (8c: ending with an assistant message).** Put `system=SYSTEM,` back. Change the `messages` argument to:

```python
    messages=[
        {"role": "user", "content": "What is a list in Python?"},
        {"role": "assistant", "content": "A list is"},
    ],
```

Run it.

**You should see:** an HTTP 400 error again.

**Why:** a final `assistant` message that the model is meant to continue is called prefill. Only Claude 4.5 and earlier models accept it. On a current model, `messages` must end with a `user` message. If you want the reply to start in a certain way, describe the format in the system prompt and check the text in code. This is common mistake 8.

You can delete `break_it.py` now, or keep it as a record.

---

## Step 9 (optional, Emerging) — An instruction in the middle of a conversation

This step uses the newer `"role": "system"` message inside `messages`. The brief gives its rules but no code sample, so the shape below is the content team's reading of those rules. If the API rejects it, open the working-with-messages page in `resources.md` and compare.

**Do this.** Create `mid_system.py`:

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"
SYSTEM = "You are a patient Python tutor. Answer in at most three short sentences."

messages = [
    {"role": "user", "content": "What is a list in Python?"},
    {"role": "assistant", "content": "A list is an ordered collection you can change."},
    {"role": "user", "content": "How is a tuple different from it?"},
    {"role": "system", "content": "From now on, end every answer with a one-line code example."},
]
response = client.messages.create(
    model=MODEL, max_tokens=300, system=SYSTEM, messages=messages
)
print("".join(b.text for b in response.content if b.type == "text"))
print("stop_reason:", response.stop_reason)
```

Run it.

**You should see:** a short answer about tuples that ends with a line of code, and `stop_reason: end_turn`.

**Why:** the system message sits right after a `user` turn and is not the first entry. This does not contradict step 8c: the docs place the system message right after a user turn, and the rule that `messages` must not end in a prefilled message applies to `assistant` messages only. It has the same authority as the top-level `system` field. Use it for instructions that only become relevant later. Use the top-level `system` parameter for everything that applies from the first turn. This works only on the models the docs page lists, which include Claude Haiku 5.5 and Claude Sonnet 5.5.

---

## Finish

1. Keep `tutor.py`. Topic 2.2 builds its loop on the same request and the same `stop_reason` check.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] Every field of a response: `id`, `type`, `role`, `content`, `model`, `stop_reason`, `stop_sequence`, `stop_details` (`None` unless refused), `usage`.
- [ ] `response.content` printed as a list of blocks, and the same reply as clean text from `text_of`.
- [ ] A follow-up question that fails when sent alone and works when sent with the history.
- [ ] `in=` growing turn by turn, and the list growing by two per turn.
- [ ] `stop_reason=max_tokens` with no exception raised.
- [ ] `stop_reason=stop_sequence` and the matched text in `response.stop_sequence`.
- [ ] One changed system prompt changing every answer.
- [ ] A synthetic `assistant` message that the model treated as its own.
- [ ] Three HTTP 400 errors (sampling setting, system message first, prefill), none of which produced a `stop_reason`.
