Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_client.py`, `check_offline.py`) and the outputs stated for it.

# 1.8 Solo exercise — a context budget checker for a support chat

Build this from a blank file. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost.** Checks 1 to 5 use a fake client and cost nothing. Check 6 calls only `count_tokens` on the real API, which is free (it needs an API key and is rate-limited; the check makes about 24 calls). This exercise sends no real message, so nothing in it is billed.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `context_budget.py` imports `anthropic` at the top, so the package must be installed even for the offline checks. The offline checks do not need an API key.

---

## Goal

A support team runs a chat assistant on the Claude API. Long chats sometimes fail with "prompt is too long", and some answers come back cut short without anyone noticing. You will write the module that measures a request before it is sent, says whether it fits, shows how a conversation grows turn by turn, and reports honestly how a sent request ended.

All data is synthetic. No real customer text is used.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `context_budget.py`.

```python
SYSTEM = "You are a support assistant for a made-up online shop. Answer in two sentences."

TRANSCRIPT = [  # synthetic data: (user message, assistant reply), oldest first
    ("Hi, my order number 1001 has not arrived yet. Can you check it?",
     "I am sorry about the wait. Order 1001 left the warehouse on Monday and is with the courier now."),
    ("The tracking page still says label created. Is that normal?",
     "Yes, the courier often updates the page a day late. It should show movement by tomorrow evening."),
    ("If it does not arrive by Friday, what are my options?",
     "You can ask for a replacement or a full refund. Either one takes about three working days."),
    ("How do I ask for the refund, if I choose that?",
     "Reply here with the word refund and the order number. I will then open the request for you."),
    ("Will the refund go back to the same card I paid with?",
     "Yes, refunds always go back to the original payment method. Your bank may take a few more days to show it."),
    ("Thanks. Can you summarise everything we agreed in this chat?",
     "Of course. Wait until Friday, then choose a replacement or a refund, and reply here with your choice."),
]
```

---

## Requirements

### R1. Module layout

`context_budget.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `SYSTEM`, `TRANSCRIPT` | The starter data. |
| `WINDOWS` | A dictionary from model ID to context window size in tokens. It must hold `claude-haiku-4-5-20251001` and `claude-opus-5-5` with the sizes from the lesson. The check script adds fake models to it, so it must be a plain module-level dictionary. |
| `MARGIN` | The safety margin on the input count. Use `0.10`. |
| `count_request(client, model, system, messages)` | Returns the input token count of the whole request, as an integer. |
| `check_fit(client, model, system, messages, max_tokens)` | Returns a dictionary that says whether the request fits (R3). |
| `growth_report(client, model, system, turns, max_tokens)` | Returns one row per turn of a conversation (R4). |
| `first_problem_turn(report)` | Returns the turn number of the first row whose verdict is not `"fits"`, or `None` if every row fits. |
| `send_if_fits(client, model, system, messages, max_tokens)` | Counts, decides, sends only when sending can work, and reports how it ended (R5). |
| `estimate_cost(input_tokens, output_tokens, input_price_per_mtok, output_price_per_mtok)` | Returns the cost in dollars as a number (R6). |

Every function takes `client` as an argument. Do not create the client inside these functions.

In this exercise, `system` is always a non-empty string and every message `content` is a plain string.

### R2. Counting

- `count_request` gets its number from `client.messages.count_tokens`, with the `model`, `system` and `messages` it was given. No word counts, no character counts, no local tokenizer.
- It counts against the model it was asked about. Do not reuse a number that was counted for a different model.
- It makes exactly one counting call each time it is called.

### R3. `check_fit`

Returns a dictionary with exactly these keys.

| Key | Value |
|---|---|
| `model` | The model ID |
| `input_tokens` | The counted input tokens |
| `needed` | `int(input_tokens * (1 + MARGIN)) + max_tokens` |
| `window` | The model's window from `WINDOWS` |
| `verdict` | One of the three strings below |

| Verdict | Condition | What it predicts |
|---|---|---|
| `"too_big"` | `input_tokens` is greater than `window` | Sending would be rejected with a 400 error |
| `"may_truncate"` | Not `too_big`, and `needed` is greater than `window` | The request can be sent, but the answer may be cut off |
| `"fits"` | `needed` is less than or equal to `window` | Normal |

If `model` is not in `WINDOWS`, raise a `ValueError` whose message names the model and says what to do. Raise it before any API call is made.

### R4. `growth_report`

`turns` is a list of `(user_text, assistant_text)` pairs, oldest first, like `TRANSCRIPT`.

- Return a list with one dictionary per turn, with the keys `turn` (starting at 1), `input_tokens`, `needed` and `verdict`.
- The row for turn N describes the request that would be sent on turn N: the system prompt, every earlier user message and assistant reply, and the user message of turn N. The assistant reply of turn N is not part of that request.
- Make exactly one counting call per turn.
- Do not send any message. This function only counts.

### R5. `send_if_fits`

1. Run the fit check first.
2. If the verdict is `"too_big"`, do not send.
3. Otherwise send one real message with `client.messages.create`, passing `model`, `max_tokens`, `system` and `messages`.
4. Return a dictionary with exactly these keys.

| Key | Value |
|---|---|
| `sent` | `True` if a `create` call was made, otherwise `False` |
| `status` | One of the strings below |
| `stop_reason` | The `stop_reason` of the response, or `None` if there is no response |
| `input_tokens` | From the response's `usage`, or `None` if there is no response |
| `output_tokens` | From the response's `usage`, or `None` if there is no response |
| `error` | `None`, or for `"api_error"` a string with the exception's class name and message |

| `status` | When |
|---|---|
| `"not_sent_too_big"` | The verdict was `"too_big"` |
| `"complete"` | `stop_reason` is `end_turn` |
| `"cut_off_max_tokens"` | `stop_reason` is `max_tokens` |
| `"cut_off_context_window"` | `stop_reason` is `model_context_window_exceeded` |
| `"stopped_other"` | Any other `stop_reason` |
| `"api_error"` | The `create` call raised an exception |

The count is an estimate, so a request that passed the check can still be rejected. `send_if_fits` must not crash when that happens. It returns `"api_error"`.

### R6. `estimate_cost`

Prices are given per million tokens (MTok), input and output separately. Return `input_tokens / 1,000,000 x input price + output_tokens / 1,000,000 x output price`.

### R7. Script mode

When the file is run as a script:

- Check that `ANTHROPIC_API_KEY` is set. If not, stop with a message that names the variable. Do this before creating the client.
- If a command-line argument is given, treat it as a pretend window size: replace the window of every model in `WINDOWS` with that number. Change the dictionary's values in place.
- For each model in `WINDOWS`, print the growth report for `TRANSCRIPT` with `max_tokens` of 100, one line per turn, then the first problem turn.
- Send no message.

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- No real customer data. Use `TRANSCRIPT`.
- No network calls other than the Claude API.
- Decide how a reply ended from `stop_reason` only.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It is a stand-in for the Anthropic client with two made-up models that have a tiny context window of 1,000 tokens, so that you can overflow it for free.

Its token rule is invented so that every number can be checked by hand: tokens = words x 3 for `fake-a`, and words x 4 for `fake-b`. **Claude does not count like this.** Never use this rule for a real model.

```python
"""Stand-in for the Anthropic client. Costs nothing. Test scaffolding only.

The token rule is made up so that every number can be checked by hand:
    tokens = words x a fixed rate for the fake model.
Claude does not count like this. Never use this rule for a real model.
"""
from types import SimpleNamespace

RATE = {"fake-a": 3, "fake-b": 4}          # made-up tokens per word
WINDOW = {"fake-a": 1000, "fake-b": 1000}  # made-up context windows


class FakeAPIError(Exception):
    """Stands in for the SDK error raised on an HTTP 400."""


def _tokens(model, system, messages):
    words = len(system.split()) if system else 0
    for message in messages:
        if not isinstance(message["content"], str):
            raise TypeError("The fake client only accepts plain string content.")
        words += len(message["content"].split())
    return RATE[model] * words


class FakeMessages:
    def __init__(self, wants, count_error):
        self.wants = list(wants)        # per create call: how many tokens the "model" wants to write
        self.count_error = count_error  # added to every count, to imitate an estimate that is off
        self.count_calls = []           # one entry per count_tokens call
        self.create_calls = []          # one entry per create call

    def count_tokens(self, **kwargs):
        tokens = _tokens(kwargs["model"], kwargs.get("system"), kwargs["messages"])
        self.count_calls.append({"model": kwargs["model"],
                                 "messages": len(kwargs["messages"]),
                                 "tokens": tokens})
        return SimpleNamespace(input_tokens=tokens + self.count_error)

    def create(self, **kwargs):
        model = kwargs["model"]
        max_tokens = kwargs["max_tokens"]
        input_tokens = _tokens(model, kwargs.get("system"), kwargs["messages"])
        self.create_calls.append({"model": model,
                                  "messages": len(kwargs["messages"]),
                                  "input_tokens": input_tokens,
                                  "max_tokens": max_tokens})
        if input_tokens > WINDOW[model]:
            raise FakeAPIError("Simulated 400 invalid_request_error: prompt is too long")
        index = min(len(self.create_calls), len(self.wants)) - 1
        wanted = self.wants[index]
        if isinstance(wanted, str):  # a forced stop reason, for example "refusal"
            return self._reply(model, wanted, input_tokens, 0)
        room = WINDOW[model] - input_tokens
        output_tokens = min(wanted, max_tokens, room)
        if output_tokens == wanted:
            stop_reason = "end_turn"
        elif room < max_tokens:
            stop_reason = "model_context_window_exceeded"
        else:
            stop_reason = "max_tokens"
        return self._reply(model, stop_reason, input_tokens, output_tokens)

    def _reply(self, model, stop_reason, input_tokens, output_tokens):
        return SimpleNamespace(
            stop_reason=stop_reason,
            content="reply " * (output_tokens // RATE[model]),
            usage=SimpleNamespace(input_tokens=input_tokens, output_tokens=output_tokens),
        )


class FakeClient:
    def __init__(self, wants=(30,), count_error=0):
        self.messages = FakeMessages(wants, count_error)
```

How the fake behaves, in words:

- `count_tokens` returns words x rate for everything in the request (system plus all messages).
- `create` raises `FakeAPIError` when the input alone is over the fake window. This imitates overflow case 1.
- Otherwise the fake "model" writes as many tokens as its script says it wants, unless `max_tokens` or the remaining room in the window stops it first. Then `stop_reason` is `max_tokens` or `model_context_window_exceeded`. This imitates a truncated reply and overflow case 2.

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for context_budget.py. No API calls, no cost."""
import context_budget as budget
from fake_client import FakeClient

budget.WINDOWS["fake-a"] = 1000
budget.WINDOWS["fake-b"] = 1000

SYSTEM = "You are a support assistant."  # 5 words


def user(words):
    """One user message with exactly this many words."""
    return [{"role": "user", "content": "word " * words}]


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


# --- Check 1: counting ---
fake = FakeClient()
n = budget.count_request(fake, "fake-a", SYSTEM, user(95))
check("1a counts the system prompt plus the messages (100 words x 3)", n == 300)
check("1b used one count_tokens call", len(fake.messages.count_calls) == 1)
n = budget.count_request(fake, "fake-b", SYSTEM, user(95))
check("1c counts again for another model (100 words x 4)",
      n == 400 and fake.messages.count_calls[-1]["model"] == "fake-b")

# --- Check 2: check_fit ---
fake = FakeClient()
fit = budget.check_fit(fake, "fake-a", SYSTEM, user(95), 200)       # input 300
check("2a a small request fits",
      fit["verdict"] == "fits" and fit["input_tokens"] == 300 and fit["window"] == 1000)
check("2b needed is input plus 10 percent plus max_tokens (about 530)",
      abs(fit["needed"] - 530) <= 1)
fit = budget.check_fit(fake, "fake-a", SYSTEM, user(295), 200)      # input 900
check("2c the room for the answer is part of the check", fit["verdict"] == "may_truncate")
fit = budget.check_fit(fake, "fake-a", SYSTEM, user(195), 350)      # input 600
check("2d the margin is part of the check", fit["verdict"] == "may_truncate")
fit = budget.check_fit(fake, "fake-a", SYSTEM, user(195), 300)      # input 600
check("2e just under the window still fits", fit["verdict"] == "fits")
fit = budget.check_fit(fake, "fake-a", SYSTEM, user(395), 200)      # input 1200
check("2f input alone over the window is too_big", fit["verdict"] == "too_big")
fit = budget.check_fit(fake, "fake-b", SYSTEM, user(245), 100)      # input 1000
check("2g input exactly equal to the window is not too_big", fit["verdict"] == "may_truncate")

fake = FakeClient()
try:
    budget.check_fit(fake, "fake-unknown", SYSTEM, user(10), 100)
    check("2h an unknown model is rejected", False)
except ValueError as exc:
    check("2h an unknown model raises ValueError that names it, before any API call",
          "fake-unknown" in str(exc) and len(fake.messages.count_calls) == 0)
except Exception:
    check("2h an unknown model raises ValueError before any API call", False)

# --- Check 3: growth_report ---
TURNS = [("question " * 20, "answer " * 30)] * 8
fake = FakeClient()
report = budget.growth_report(fake, "fake-a", SYSTEM, TURNS, 100)
check("3a one row per turn, numbered from 1",
      [row["turn"] for row in report] == [1, 2, 3, 4, 5, 6, 7, 8])
check("3b the input grows every turn",
      [row["input_tokens"] for row in report] == [75, 225, 375, 525, 675, 825, 975, 1125])
check("3c verdicts: five fit, two may truncate, one is too big",
      [row["verdict"] for row in report]
      == ["fits"] * 5 + ["may_truncate"] * 2 + ["too_big"])
check("3d each count covered the whole history, one count per turn",
      [c["messages"] for c in fake.messages.count_calls] == [1, 3, 5, 7, 9, 11, 13, 15])
check("3e nothing was sent", len(fake.messages.create_calls) == 0)
check("3f first problem turn is 6", budget.first_problem_turn(report) == 6)
check("3g no problem gives None", budget.first_problem_turn(report[:5]) is None)

# --- Check 4: send_if_fits ---
fake = FakeClient(wants=[60])
out = budget.send_if_fits(fake, "fake-a", SYSTEM, user(95), 200)
check("4a a finished answer is complete",
      out["sent"] is True and out["status"] == "complete" and out["stop_reason"] == "end_turn")
check("4b usage is recorded", out["input_tokens"] == 300 and out["output_tokens"] == 60)
check("4c one count and one send",
      len(fake.messages.count_calls) == 1 and len(fake.messages.create_calls) == 1)

fake = FakeClient(wants=[500])
out = budget.send_if_fits(fake, "fake-a", SYSTEM, user(95), 200)
check("4d a max_tokens stop is reported as cut off",
      out["status"] == "cut_off_max_tokens" and out["output_tokens"] == 200)

fake = FakeClient(wants=[500])
out = budget.send_if_fits(fake, "fake-a", SYSTEM, user(295), 200)   # input 900, room 100
check("4e a context window stop is reported as cut off",
      out["sent"] is True and out["status"] == "cut_off_context_window"
      and out["output_tokens"] == 100)

fake = FakeClient(wants=[60])
out = budget.send_if_fits(fake, "fake-a", SYSTEM, user(395), 200)   # input 1200
check("4f a too_big request is not sent",
      out["sent"] is False and out["status"] == "not_sent_too_big"
      and len(fake.messages.create_calls) == 0 and out["stop_reason"] is None)

fake = FakeClient(wants=[60], count_error=-60)                      # count says 960, real 1020
out = budget.send_if_fits(fake, "fake-a", SYSTEM, user(335), 200)
check("4g a rejected request is reported, not a crash",
      out["sent"] is True and out["status"] == "api_error"
      and "prompt is too long" in str(out["error"]) and out["stop_reason"] is None)

fake = FakeClient(wants=["refusal"])
out = budget.send_if_fits(fake, "fake-a", SYSTEM, user(95), 200)
check("4h any other stop reason is stopped_other",
      out["status"] == "stopped_other" and out["stop_reason"] == "refusal")

# --- Check 5: cost ---
check("5a 10,000 input tokens at $2 per MTok is $0.02",
      abs(budget.estimate_cost(10_000, 0, 2, 10) - 0.02) < 1e-9)
check("5b input and output are priced separately",
      abs(budget.estimate_cost(1_000_000, 1_000_000, 1, 5) - 6.0) < 1e-9)
check("5c small numbers",
      abs(budget.estimate_cost(300, 60, 1, 5) - 0.0006) < 1e-9)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** every line starts with `PASS`. If the script crashes instead, read the last line of the traceback:

- `FakeAPIError: Simulated 400 ... prompt is too long` means your code sent a request that was over the window, or let the error from a send escape.
- `KeyError: 'fake-unknown'` means your code called the API before it checked `WINDOWS`.
- `KeyError` on a key such as `'verdict'` or `'status'` means a returned dictionary does not have the required keys.

**Check the arithmetic by hand once.** Take check 3b. The system prompt is 5 words. Each user message is 20 words and each assistant reply is 30 words. The rate for `fake-a` is 3. Work out the input for turn 1 and turn 2 on paper and confirm 75 and 225. If you cannot, re-read lesson section 3.6 before you debug your code.

### Check 6 — real counts (free, needs your API key)

```bash
python context_budget.py
```

Expected:

- Two blocks, one per model, each with six lines (one per turn) and a first problem turn.
- In each block the input count rises on every line.
- Every verdict is `fits`, and the first problem turn is `None`.
- For the same turn, the count for `claude-opus-5-5` is larger than the count for `claude-haiku-4-5-20251001`. The docs say roughly 30 percent more on the newer tokenizer. Work out your own ratio for turn 6 and write it down.

Now look at the `claude-haiku-4-5-20251001` block and note the input count of turn 5. Run again with that number as a pretend window. For example, if turn 5 showed 380:

```bash
python context_budget.py 380
```

Expected:

- The verdicts change as you go down each block. Early turns say `fits`, then `may_truncate`, then `too_big`. Depending on your number, one of the three may not appear.
- The order never goes backwards. Once a block shows `may_truncate` it never shows `fits` again.
- The first problem turn is now a number. It is the turn of the first line that does not say `fits`. In the Haiku block it is turn 5 or earlier, because the turn 5 input equals the pretend window, which leaves no room for an answer.

Then unset the key and run once more:

```bash
env -u ANTHROPIC_API_KEY python context_budget.py
```

Expected: one line that names `ANTHROPIC_API_KEY`. No traceback, and no key value anywhere.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `context_budget.py`. Topic 2.6 comes back to measuring tokens and cost.

---
---

# Part 2 (added 2026-11, deepening) — context tools for a long-running agent

Part 1 told you whether a request fits. This part is about what to do when a long run does not: trim safely, estimate what a long run costs, budget images and PDFs, model the rate limit, and check compaction rules. Build it from a blank file. Do not copy your lab files. Do not open `solution.md` (Part C) until your file passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 60 minutes.

**Cost.** None. This part has no API calls and needs no key and no client. Every function takes plain numbers, lists and dictionaries, and the counting function is passed in, so the checks run offline.

**Everything is synthetic.** The checks use made-up messages and a made-up counting rule (10 tokens per message). Claude does not count like that.

## Goal

An agent runs for hours and its history grows. You will write `context_tools.py`: small, testable functions for the ideas in lesson sections 3.12 to 3.17.

## Requirements

Create `context_tools.py` with exactly these names. Only the Python standard library.

### P1. Safe trimming

| Name | What it does |
|---|---|
| `split_turns(messages)` | Returns a list of turns, each a list of messages. A new turn starts at every message whose `role` is `"user"` and whose `content` is a plain string. The first message always starts a turn. Every other message joins the current turn. So a tool call (an assistant message whose content is a list holding a `tool_use` block) and its result (a user message whose content is a list holding a `tool_result` block) stay inside the turn they belong to. |
| `trim_to_budget(messages, count_fn, budget)` | Drops the oldest whole turns while `count_fn(kept_messages) > budget` and more than one turn remains. Returns a new flat list of messages. Never drops the newest turn, even if it is over budget. Never changes the list you pass in. |

`count_fn` is any function from a list of messages to an integer. It is passed in so that the check can use a fake and a real system can use `count_tokens`.

### P2. The cost of a growing conversation

| Name | What it does |
|---|---|
| `cumulative_input(tokens_per_turn, turns)` | Total input tokens sent over a whole conversation if each turn adds `tokens_per_turn` new tokens and the full history is re-sent. Return an integer. Use the closed form, not a loop. |
| `cumulative_cached_equivalent(tokens_per_turn, turns, read=0.1, write=1.25)` | The same conversation with caching, in token-equivalents: on turn n, the `(n - 1)` earlier turns are priced at `read` and the new turn at `write`. Return a float. |

### P3. Images and PDFs

| Name | What it does |
|---|---|
| `image_tokens(width, height, high_res=False)` | `ceil(width / 28) * ceil(height / 28)`, capped at 4,784 when `high_res` is true and at 1,568 otherwise. |
| `pdf_verdict(pages, window)` | Returns a dictionary with `low` (pages x 1,500), `high` (pages x (3,000 + 1,568)) and `verdict`. The page limit is 600 when `window >= 1_000_000` and 100 otherwise. Verdict, tested in this order: `"too_many_pages"` if `pages` is over the page limit; `"too_big"` if `low > window`; `"may_not_fit"` if `high > window`; otherwise `"fits"`. |

### P4. Usage and rate limits

`usage` is a dictionary with the keys `input_tokens`, `output_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`. Any key may be missing and then counts as 0.

| Name | What it does |
|---|---|
| `itpm_counted(usage)` | The input tokens that count toward the per-minute input limit under the default, cache-aware rule: `input_tokens` plus `cache_creation_input_tokens`. Not the cache reads. |
| `window_use(usage)` | The input tokens that occupy the context window: all three input fields. |
| `TokenBucket(capacity, rate_per_sec, start=0.0)` | A class with a method `allow(now, cost=1.0)`. It starts full. On each call it adds `(now - last) * rate_per_sec` tokens, never above `capacity`, remembers `now`, then takes `cost` and returns `True` if at least `cost` is there, or returns `False` and takes nothing. It must never read the system clock: the time is passed in. |

### P5. Compaction rules (stand-in shape)

A compaction block is represented here as a dictionary with `"type": "compaction"`. This is a stand-in shape for the exercise. The real block and its place in `messages` are on the compaction-on-demand page.

| Name | What it does |
|---|---|
| `should_compact(last_usage, limit)` | `True` if `window_use(last_usage) + output_tokens >= limit`. |
| `swap_in_compaction(messages, n_summarized, block)` | Returns a new list: the block first, then every message after the first `n_summarized`. Raises `ValueError` if `n_summarized` is larger than the number of messages. Does not change its input. |
| `validate_compaction(messages)` | Returns `None` if the list is acceptable. Raises `ValueError` whose message contains `more than one compaction block` if there are two or more blocks, and otherwise `compaction_block_misplaced` if a block is anywhere except index 0. |

## Constraints

- No `time` module, no sleeping, no network, no third-party packages.
- No function changes the list or dictionary it was given.
- Put a comment next to `image_tokens` and `pdf_verdict` saying which numbers come from the docs and which part is a shortcut or the team's arithmetic.

## How to check it works

Save this as `check_part2.py` in the same folder, and run `python check_part2.py`. It is test scaffolding, not part of your answer.

```python
"""Offline checks for context_tools.py (exercise Part 2). No API calls, no cost."""
import context_tools as t


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def raises(fn, fragment):
    try:
        fn()
    except ValueError as exc:
        return fragment in str(exc)
    return False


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


def ten_per_message(messages):  # made up. Claude does not count like this.
    return 10 * len(messages)


# --- 1: split and trim ---
turns = t.split_turns(CONVO)
check("1a three turns of 4, 2 and 1 messages", [len(x) for x in turns] == [4, 2, 1])
check("1b the tool call and its result stay in the first turn", turns[0][1:3] == [tool_call(), tool_result()])

kept = t.trim_to_budget(CONVO, ten_per_message, 50)
check("2a budget 50 drops the first turn and keeps from q2",
      len(kept) == 3 and kept[0]["content"] == "q2")
kept = t.trim_to_budget(CONVO, ten_per_message, 20)
check("2b budget 20 keeps only the newest turn", len(kept) == 1 and kept[0]["content"] == "q3")
kept = t.trim_to_budget(CONVO, ten_per_message, 1000)
check("2c a big budget keeps everything, in a new list", len(kept) == 7 and kept is not CONVO)
check("2d the input list is not changed", len(CONVO) == 7)
starts_clean = True
for budget in range(0, 100, 10):
    first = t.trim_to_budget(CONVO, ten_per_message, budget)[0]
    starts_clean = starts_clean and first["role"] == "user" and isinstance(first["content"], str)
check("2e the result never starts with an orphaned tool result", starts_clean)

# --- 3: cost of growth ---
check("3a 10 turns of 500 tokens: 27,500", t.cumulative_input(500, 10) == 27500)
check("3b 20 turns of 500 tokens: 105,000", t.cumulative_input(500, 20) == 105000)
check("3c zero turns: 0", t.cumulative_input(500, 0) == 0)
check("3d cached, 10 turns: 8,500", abs(t.cumulative_cached_equivalent(500, 10) - 8500) < 1e-6)
check("3e cached is less than plain", t.cumulative_cached_equivalent(500, 10) < t.cumulative_input(500, 10))

# --- 4: images ---
check("4a 200x200 is 64", t.image_tokens(200, 200) == 64)
check("4b 1000x1000 is 1,296", t.image_tokens(1000, 1000) == 1296)
check("4c 1092x1092 is 1,521", t.image_tokens(1092, 1092) == 1521)
check("4d 1920x1080 high-res is 2,691", t.image_tokens(1920, 1080, True) == 2691)
check("4e 3840x2160 high-res hits the 4,784 cap", t.image_tokens(3840, 2160, True) == 4784)
check("4f 3840x2160 standard hits the 1,568 cap", t.image_tokens(3840, 2160) == 1568)
check("4g 2000x1500 high-res is 3,888", t.image_tokens(2000, 1500, True) == 3888)
check("4h a 1x1 image is 1 token", t.image_tokens(1, 1) == 1)

# --- 5: PDFs ---
v = t.pdf_verdict(100, 200_000)
check("5a 100 pages, 200k window: low 150,000, high 456,800, may_not_fit",
      (v["low"], v["high"], v["verdict"]) == (150000, 456800, "may_not_fit"))
check("5b 100 pages, 1M window fits", t.pdf_verdict(100, 1_000_000)["verdict"] == "fits")
check("5c 101 pages on a 200k window is too_many_pages", t.pdf_verdict(101, 200_000)["verdict"] == "too_many_pages")
check("5d 100 pages against a pretend 100,000 window is too_big", t.pdf_verdict(100, 100_000)["verdict"] == "too_big")
check("5e 600 pages on a 1M window may not fit", t.pdf_verdict(600, 1_000_000)["verdict"] == "may_not_fit")
check("5f 601 pages on a 1M window is too_many_pages", t.pdf_verdict(601, 1_000_000)["verdict"] == "too_many_pages")

# --- 6: usage ---
cached = {"input_tokens": 2000, "cache_read_input_tokens": 150000, "cache_creation_input_tokens": 0}
check("6a cache reads do not count toward ITPM", t.itpm_counted(cached) == 2000)
check("6b cache reads do occupy the window", t.window_use(cached) == 152000)
check("6c missing keys count as 0, and cache writes count toward ITPM",
      t.itpm_counted({"input_tokens": 100, "cache_creation_input_tokens": 400}) == 500
      and t.window_use({"input_tokens": 100, "cache_creation_input_tokens": 400}) == 500)

# --- 7: token bucket ---
bucket = t.TokenBucket(3, 1.0)
trace = [bucket.allow(now) for now in (0, 0, 0, 0, 1, 1.5, 2)]
check("7a the trace is T T T F T F T", trace == [True, True, True, False, True, False, True])
bucket = t.TokenBucket(3, 1.0)
check("7b a long idle time does not bank more than the capacity",
      [bucket.allow(100.0) for _ in range(4)] == [True, True, True, False])

# --- 8: when to compact ---
check("8a 150,000 in plus 3,000 out reaches a 150,000 limit",
      t.should_compact({"input_tokens": 150000, "output_tokens": 3000}, 150000))
check("8b 141,000 in total is under the limit",
      not t.should_compact({"input_tokens": 100000, "output_tokens": 1000,
                            "cache_read_input_tokens": 40000}, 150000))
check("8c cache reads count toward the total",
      t.should_compact({"input_tokens": 1000, "output_tokens": 500,
                        "cache_read_input_tokens": 149000}, 150000))

# --- 9: compaction rules ---
BLOCK = {"type": "compaction", "content": "summary"}
new = t.swap_in_compaction(CONVO, 4, BLOCK)
check("9a swap puts the block first and keeps the rest",
      len(new) == 4 and new[0] is BLOCK and new[1]["content"] == "q2")
check("9b a swapped list validates", t.validate_compaction(new) is None)
check("9c a block that is not first is rejected",
      raises(lambda: t.validate_compaction([plain("q"), BLOCK]), "compaction_block_misplaced"))
check("9d two blocks are rejected",
      raises(lambda: t.validate_compaction([BLOCK, plain("x"), BLOCK]), "more than one compaction block"))
check("9e a list with no block validates", t.validate_compaction(CONVO) is None)
check("9f swap does not change its input", len(CONVO) == 7)
check("9g swapping more messages than exist is an error",
      raises(lambda: t.swap_in_compaction(CONVO, 99, BLOCK), ""))
```

**Pass mark:** every line starts with `PASS`. Expected: 41 lines, all `PASS`.

If `9g` fails with a `FAIL`, check that you raise `ValueError` (the helper treats an empty fragment as "any ValueError").

**Check two numbers by hand before you debug.** Check 3b: turn n sends `n x 500` tokens, so 20 turns send `500 x (1 + 2 + ... + 20)`, which is `500 x 210`. Check 5a: `100 x 1,500` and `100 x 4,568`.

### Questions to answer in your notes (two or three sentences each)

1. Your `trim_to_budget` calls `count_fn` once per dropped turn. If `count_fn` is the real `count_tokens`, what does that cost in calls, delay and rate limit, and how could you reduce it?
2. Why does `trim_to_budget` never drop the newest turn, and what should the caller do when the result is still over budget?
3. `validate_compaction` cannot catch "the summarised messages were left after the block". Why not, and what extra information would let a check catch it?

Then grade yourself with the Part 2 section of `rubric.md`, and compare with `solution.md` Part C.
