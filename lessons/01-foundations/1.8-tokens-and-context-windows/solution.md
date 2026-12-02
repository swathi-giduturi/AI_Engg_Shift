Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.8 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the context budget checker

### A.1 Reference `context_budget.py`

```python
"""Context budget checker for a support chat. Learning prototype, not production."""
import os
import sys

import anthropic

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

WINDOWS = {  # context window per model, in tokens
    "claude-haiku-4-5-20251001": 200_000,
    "claude-opus-5-5": 1_000_000,
}
MARGIN = 0.10        # the count is an estimate, so keep 10 percent spare
REPLY_BUDGET = 100   # max_tokens used by the script mode report

STATUS_BY_STOP_REASON = {
    "end_turn": "complete",
    "max_tokens": "cut_off_max_tokens",
    "model_context_window_exceeded": "cut_off_context_window",
}


def _window_for(model):
    if model not in WINDOWS:
        raise ValueError(
            f"No context window is recorded for model {model!r}. "
            "Add it to WINDOWS with the size from the models overview page."
        )
    return WINDOWS[model]


def count_request(client, model, system, messages):
    count = client.messages.count_tokens(model=model, system=system, messages=messages)
    return count.input_tokens


def check_fit(client, model, system, messages, max_tokens):
    window = _window_for(model)  # fails here, before any API call
    input_tokens = count_request(client, model, system, messages)
    needed = int(input_tokens * (1 + MARGIN)) + max_tokens
    if input_tokens > window:
        verdict = "too_big"
    elif needed > window:
        verdict = "may_truncate"
    else:
        verdict = "fits"
    return {"model": model, "input_tokens": input_tokens, "needed": needed,
            "window": window, "verdict": verdict}


def growth_report(client, model, system, turns, max_tokens):
    report = []
    history = []
    for number, (user_text, assistant_text) in enumerate(turns, start=1):
        request = history + [{"role": "user", "content": user_text}]
        fit = check_fit(client, model, system, request, max_tokens)
        report.append({"turn": number, "input_tokens": fit["input_tokens"],
                       "needed": fit["needed"], "verdict": fit["verdict"]})
        history = request + [{"role": "assistant", "content": assistant_text}]
    return report


def first_problem_turn(report):
    for row in report:
        if row["verdict"] != "fits":
            return row["turn"]
    return None


def send_if_fits(client, model, system, messages, max_tokens):
    outcome = {"sent": False, "status": "not_sent_too_big", "stop_reason": None,
               "input_tokens": None, "output_tokens": None, "error": None}
    fit = check_fit(client, model, system, messages, max_tokens)
    if fit["verdict"] == "too_big":
        return outcome

    outcome["sent"] = True
    try:
        response = client.messages.create(
            model=model, max_tokens=max_tokens, system=system, messages=messages
        )
    except Exception as exc:  # demo-wide catch; the documented class is anthropic.APIStatusError, see A.2
        outcome["status"] = "api_error"
        outcome["error"] = f"{type(exc).__name__}: {exc}"
        return outcome

    outcome["stop_reason"] = response.stop_reason
    outcome["status"] = STATUS_BY_STOP_REASON.get(response.stop_reason, "stopped_other")
    outcome["input_tokens"] = response.usage.input_tokens
    outcome["output_tokens"] = response.usage.output_tokens
    return outcome


def estimate_cost(input_tokens, output_tokens, input_price_per_mtok, output_price_per_mtok):
    return (input_tokens / 1_000_000 * input_price_per_mtok
            + output_tokens / 1_000_000 * output_price_per_mtok)


def main():
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set. Set it and run again.")
    if len(sys.argv) > 1:
        pretend = int(sys.argv[1])
        for model in WINDOWS:
            WINDOWS[model] = pretend  # same dictionary, new values
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
    for model in WINDOWS:
        report = growth_report(client, model, SYSTEM, TRANSCRIPT, REPLY_BUDGET)
        print(f"{model} (window {WINDOWS[model]})")
        for row in report:
            print(f"  turn {row['turn']}: input={row['input_tokens']} "
                  f"needed={row['needed']} verdict={row['verdict']}")
        print("  first problem turn:", first_problem_turn(report))


if __name__ == "__main__":
    main()
```

### A.2 The reasoning for each decision

**The count comes from the API, for the model that was asked about.** `count_request` is the lesson's Example 1 call with nothing added. There is no word count and no stored number. Check 1c runs the same text against a second model and expects a different number, because counting is done under the tokenizer of the `model` you pass. A design that stored a count per text and reused it for another model would fail that check. This guards against common mistakes 1 and 2.

**`system` and the full `messages` list go into the count.** Everything in the request counts toward the window. Check 1a expects 300, which is only right if the 5 words of the system prompt are included.

**Three verdicts, not a yes or no.** The lesson separates two overflow cases, and the code should keep them apart too.

- `too_big` is case 1: the input alone exceeds the window. The API would return a 400 on every model and generate nothing. There is no point in sending.
- `may_truncate` is case 2: the input fits, but input plus `max_tokens` does not. On Claude 4.5 models and newer the request is accepted and the answer may stop with `model_context_window_exceeded`.
- `fits` is the normal case.

A single `fits` boolean, as in the lab, cannot tell the caller whether to shorten the conversation (case 1) or only to expect a possibly short answer (case 2). This guards against common mistake 6.

**The order of the two tests matters.** `too_big` is tested first, on the raw count with no margin, because it describes what the API itself will do. The margin is our own caution, so it is applied only to `needed`. Check 2g uses an input exactly equal to the window: the API rule is "exceeds", so equal is not `too_big`.

**`needed` holds the margin and the room for the answer.** `int(input_tokens * (1 + MARGIN)) + max_tokens` is the lesson's formula. Check 2c fails for a check that forgets `max_tokens` (900 is under 1,000, but 990 + 200 is not). Check 2d fails for a check that forgets the margin (600 + 350 is 950, but 660 + 350 is 1,010). This guards against common mistake 4.

**The unknown-model check runs before the API call.** `_window_for` is the first line of `check_fit`. A missing window is our own configuration fault, so there is no reason to spend a network call before reporting it. The message names the model and says what to do.

**`growth_report` builds each request from the whole history.** `request = history + [new user message]` is what would really be sent on that turn, because the API keeps earlier turns completely and the whole history is re-sent. The assistant reply of the same turn is added to `history` only after the count. Check 3d looks at how many messages each counting call received: 1, 3, 5 and so on. A version that counts only the newest message shows 1 every time and a flat 75. This guards against common mistake 3.

**`history + [...]` makes a new list each time.** The report never changes the caller's `turns`, and no list is shared between turns.

**`growth_report` reuses `check_fit`.** There is one place that knows the rule. If the margin changes, both the single check and the report change together.

**`send_if_fits` counts first and refuses only in the certain case.** For `too_big` it returns without sending. For `may_truncate` it still sends: the lesson says such a request is accepted, and the answer may be complete if it turns out shorter than the room left. The caller sees the result in `status`. A stricter design that refuses `may_truncate` as well is also reasonable. The debug task's chat runner does exactly that. Say which one you chose and why.

**How the run ended comes from `stop_reason` only.** A truncated reply arrives as a normal response, not as an error. `end_turn` is the only finished answer. `max_tokens` and `model_context_window_exceeded` both mean the answer is incomplete. Every other value gets `stopped_other` with the raw `stop_reason` kept in the dictionary, so nothing is silently treated as success. This guards against common mistake 5.

**The `try` is around the one `create` call and nothing else.** The count is an estimate, so a request can pass the check and still be rejected. Check 4g imitates that. The function reports `api_error` with the exception's class name and message, and does not crash.

**Why `except Exception` here, and what is better.** The Python SDK page documents the base class: error responses raise a subclass of `anthropic.APIError`, and `APIStatusError` is raised when the API returns an error response, with `status_code` and `response` attributes. What the sources do not confirm is the exact subclass for a 400, so in lab step 9 you confirmed it by running. Narrow handling is therefore possible: `except anthropic.APIStatusError as exc:` and then `exc.status_code`. The reference code keeps `except Exception` only so that the fake client in `check_offline.py` can raise its own simulated error class. In your own file, catching `anthropic.APIStatusError` (or the class you confirmed) is better, because `except Exception` also hides ordinary bugs in your code. Retries and rate limits are topic 2.4.

**The error text is safe to keep.** It is the class name and the API's message. The lesson says the printed error text does not contain your key, and the lab asked you to confirm that yourself. The key is never read by this module's functions at all: only `main` checks that the variable is set, and it prints the variable's name, never its value.

**`usage` is recorded after sending.** `count_tokens` is for deciding. `usage` is the record of what the request actually consumed. The dictionary keeps both ideas apart: the verdict came from the count, and `input_tokens` and `output_tokens` come from `usage`.

**`estimate_cost` prices input and output separately.** Models are priced per million tokens, with different prices for input and output. The function takes the prices as arguments, so no price is hard-coded in a place where it will go stale.

**The client is passed in.** None of the functions creates a client. That is what lets `check_offline.py` hand in a fake and test everything for free. Only `main` creates the real client.

**Script mode changes `WINDOWS` in place.** `WINDOWS[model] = pretend` keeps the same dictionary object. Reassigning the name (`WINDOWS = {...}`) inside `main` would create a local variable and the functions would keep reading the old sizes.

### A.3 What you should have seen in check 6

- Counts that rise on every turn in both blocks, because each row holds one more user message and one more assistant reply than the row before.
- A larger count for `claude-opus-5-5` than for `claude-haiku-4-5-20251001` on the same turn. The docs say roughly 30 percent more on the newer tokenizer. Your ratio is the measured truth for this text.
- With a pretend window: `fits`, then `may_truncate`, then `too_big`, never backwards. The input only grows, so once a turn stops fitting, every later turn stops fitting too.

### A.4 What this design does not do

- It does not shrink a conversation that is too big. It only reports. Shrinking is topic 8.1.
- It does not read window sizes from the Models API. The lesson says `models/list` reports `max_input_tokens` and `max_tokens` per model, so a real system can read the limits. Hard-coding is fine for learning.
- It does not add up the cache fields of `usage`. With prompt caching the input is split across `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`, and all three count toward the window. Topic 2.6 covers caching.
- It does not handle rate limits or retries (topic 2.4).
- It counts on every call. For a short fixed prompt far below the window, one measurement during development is enough.

---

## Part B — Debug task: the chat runner

### B.1 The three faults

| # | Symptom | Cause | Lines | Common mistake in lesson section 8 |
|---|---|---|---|---|
| 1 | `counted` stays flat while `used` climbs, then a 400 "prompt is too long" | The check counts only the newest message | `messages=messages[-1:]` in `fits` | 3. Counting only the newest message |
| 2 | A request the check passed comes back shorter than `max_tokens` allows | The check compares the input alone with the window. `max_tokens` is passed in and never used | `count.input_tokens <= WINDOWS[model]` in `fits` | 4. Forgetting the room for the answer |
| 3 | Every line says `answer complete` | The code never reads `stop_reason` | The `print` at the end of the loop in `run_chat` | 5. Treating a truncated reply as a finished one |

### B.2 How to find each one

**Fault 1.** Compare two columns in the scenario 1 log. `counted` is 75 on every turn. `used` is 75, 225, 375 and so on. They agree only on turn 1, when the newest message is the whole conversation. A count that agrees with reality on turn 1 and never again is the signature of counting one message. Then read `fits`: the slice `messages[-1:]` is a list holding only the last message. The API keeps earlier turns completely and the whole history is re-sent, so the whole `messages` list must be counted.

**Fault 2.** In scenario 2 there is one message, so fault 1 does not matter here and `counted` is right: 900. The window is 1,000, so 100 tokens of room are left, but the caller asked for up to 200. The check said "fits" because it only asked "is 900 under 1,000?". A second clue is in the code itself: `fits` takes a `max_tokens` argument and never uses it.

**Fault 3.** In scenario 3 `out=60` is exactly the `max_tokens` of 60. That is what a `max_tokens` stop looks like in `usage`. The log still says `answer complete`, and when you read `run_chat` you find those two words are fixed text in the `print`. Nothing in the file reads `response.stop_reason`.

### B.3 The fixed code

Only `fits` and the end of the loop in `run_chat` change. One constant is added.

```python
MARGIN = 0.10  # the count is an estimate, so keep 10 percent spare


def fits(client, model, system, messages, max_tokens):
    count = client.messages.count_tokens(
        model=model, system=system, messages=messages      # fix 1: the whole history
    )
    needed = int(count.input_tokens * (1 + MARGIN)) + max_tokens   # fix 2: room for the answer
    return count.input_tokens, needed <= WINDOWS[model]


def run_chat(client, model, system, user_texts, max_tokens):
    messages = []
    for turn, user_text in enumerate(user_texts, start=1):
        messages.append({"role": "user", "content": user_text})
        counted, ok = fits(client, model, system, messages, max_tokens)
        if not ok:
            print(f"turn {turn}: counted={counted} NOT SENT, it would not fit")
            break
        response = client.messages.create(
            model=model, max_tokens=max_tokens, system=system, messages=messages
        )
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "end_turn":                       # fix 3: read stop_reason
            status = "answer complete"
        elif response.stop_reason in ("max_tokens", "model_context_window_exceeded"):
            status = f"answer CUT OFF ({response.stop_reason})"
        else:
            status = f"stopped ({response.stop_reason})"
        print(f"turn {turn}: counted={counted} used={response.usage.input_tokens} "
              f"out={response.usage.output_tokens} {status}")
    return messages
```

In scenario 3 the cut-off line names `max_tokens`, and in scenario 4 it names `model_context_window_exceeded`. In both the line says why the answer stopped.

Expected output after the fixes:

```text
$ python repro.py 1
turn 1: counted=75 used=75 out=90 answer complete
turn 2: counted=225 used=225 out=90 answer complete
turn 3: counted=375 used=375 out=90 answer complete
turn 4: counted=525 used=525 out=90 answer complete
turn 5: counted=675 used=675 out=90 answer complete
turn 6: counted=825 NOT SENT, it would not fit
requests made: 5

$ python repro.py 2
turn 1: counted=900 NOT SENT, it would not fit
requests made: 0

$ python repro.py 3
turn 1: counted=300 used=300 out=60 answer CUT OFF (max_tokens)
requests made: 1

$ python repro.py 4
turn 1: counted=700 used=900 out=100 answer CUT OFF (model_context_window_exceeded)
requests made: 1
```

Your wording for the cut-off line can differ. It must not say `answer complete`, and it must name the stop reason.

### B.4 The reasoning for each fix

**Fix 1: count `messages`, not `messages[-1:]`.** The count must describe the request that is about to be sent, and that request carries the system prompt and the whole history. After this fix alone, `counted` equals `used` on every turn of scenario 1. That equality is your proof.

**Fix 2: compare input plus margin plus `max_tokens` with the window.** A request must satisfy `input tokens + output tokens <= context window`. The margin is there because the count is documented as an estimate. In scenario 1 the numbers were chosen so that the result is the same with or without the margin: turn 5 needs 742 + 200 = 942 with the margin (875 without) and fits, and turn 6 needs 907 + 200 = 1,107 with the margin (1,025 without) and does not. So if you left the margin out, your output still matches the table. Add it anyway. Scenario 4 shows why a count can be wrong.

**Fix 3: branch on `stop_reason`.** `end_turn` is the only value that means the model finished naturally. `max_tokens` and `model_context_window_exceeded` both mean the answer is incomplete. The final `else` matters as well: other stop reasons exist (topics 2.1 and 2.2 cover them), and an unknown one must not be logged as `answer complete`.

**Why scenario 4 is in the proof.** After fix 2, a correct count can no longer produce a context-window stop in the fake, because the check refuses first. Scenario 4 makes the count too low, so the request passes the check and still fills the window. It proves that your `stop_reason` branch catches `model_context_window_exceeded`, and it shows why the pre-send check and the post-send check are both needed: one decides, the other records what really happened.

### B.5 Answers to the two questions in step 5

**What do you notice in `out=` across turns 1 to 7?** Turns 1 to 6 have `out=90`, and turn 7 has `out=25`. The reply on turn 7 was cut off by the context window. The input was 975 of 1,000 tokens, so only 25 tokens of room were left. The request was accepted and came back as a normal response, so the buggy code logged `answer complete`. This is overflow case 2. The crash on turn 8 is overflow case 1: by then the input alone was 1,059 tokens, over the window, so the request was rejected with a 400 and nothing was generated.

**Why is stopping at turn 6 right, when 825 is under 1,000?** Because the request needs room for the answer too. 825 plus a `max_tokens` of 200 is 1,025, which is over the window even before the margin. If the request were sent, the model could write at most 175 tokens before filling the window. In this scenario the fake model only wanted 90, so the answer would have been complete. The check cannot know that in advance: `count_tokens` counts input only and cannot tell you how long the answer will be. You bound the answer with `max_tokens`, and the check must reserve all of it.

### B.6 If you fixed only some of them

- **Only fix 1:** scenario 1 no longer crashes. Turns 6 and 7 are still sent, turn 7 is still cut off at `out=25` and logged as complete, and turn 8 prints `counted=1059 NOT SENT`. The count is now honest, but the check still ignores the room for the answer.
- **Only fixes 1 and 2:** scenarios 1 and 2 match the table. Scenario 3 still says `answer complete` with `out=60`.
- **Fix 3 without fix 1:** the turn 7 line of scenario 1 now reports the cut-off, and then the script still crashes on turn 8.

### B.7 A note on what was not a fault

- `messages.append({"role": "assistant", "content": response.content})` is correct. The reply must be added to the conversation, or the next request would not contain it.
- The `break` after `NOT SENT` is a reasonable design choice. This runner refuses anything that does not fully fit. Shrinking the conversation so that the chat can continue is topic 8.1.
- The API does not trim old messages for you. The lesson notes that chat interfaces such as claude.ai may drop the oldest messages first, but the API keeps previous turns completely. A runner that expects the API to trim is common mistake 7. This runner does not expect that, which is why it stops.

---
---

## Part C (added 2026-11, deepening) — Exercise Part 2: `context_tools.py`

Code quality: learning prototype. Reference answers, not the only correct ones. Not run by the content team: the expected results below were worked out by hand and match the checks in `exercise.md`.

### C.1 Reference `context_tools.py`

```python
"""Context tools for a long-running agent. Learning prototype, not production."""
import math


def split_turns(messages):
    """A new turn starts at each user message whose content is a plain string."""
    turns = []
    for message in messages:
        starts_turn = message["role"] == "user" and isinstance(message["content"], str)
        if starts_turn or not turns:
            turns.append([message])
        else:
            turns[-1].append(message)  # tool calls and results stay with their turn
    return turns


def _flatten(turns):
    return [message for turn in turns for message in turn]


def trim_to_budget(messages, count_fn, budget):
    turns = split_turns(messages)  # builds new lists; the caller's list is untouched
    while len(turns) > 1 and count_fn(_flatten(turns)) > budget:
        turns.pop(0)  # drop the oldest whole turn
    return _flatten(turns)


def cumulative_input(tokens_per_turn, turns):
    # Our arithmetic, not a documented figure: turn n re-sends n * t tokens.
    return tokens_per_turn * turns * (turns + 1) // 2


def cumulative_cached_equivalent(tokens_per_turn, turns, read=0.1, write=1.25):
    # Documented multipliers (cache read 0.1, 5-minute write 1.25 on most models).
    # Simplified: assumes the cache never expires and ignores the minimum cacheable length.
    return sum((n - 1) * tokens_per_turn * read + tokens_per_turn * write
               for n in range(1, turns + 1))


def image_tokens(width, height, high_res=False):
    # Documented: ceil(w / 28) * ceil(h / 28) visual tokens, caps 1,568 (standard) and 4,784 (high-res).
    # Shortcut: the real system resizes first, so big standard-tier images differ by a few tokens.
    cap = 4784 if high_res else 1568
    return min(math.ceil(width / 28) * math.ceil(height / 28), cap)


def pdf_verdict(pages, window):
    # Documented: 1,500-3,000 text tokens per page plus at most 1,568 image tokens;
    # at most 600 pages (100 when the window is under 1M). The low figure leaves out
    # image tokens, so it is a floor. Adding them up is our arithmetic.
    page_limit = 600 if window >= 1_000_000 else 100
    low = pages * 1500
    high = pages * (3000 + 1568)
    if pages > page_limit:
        verdict = "too_many_pages"
    elif low > window:
        verdict = "too_big"
    elif high > window:
        verdict = "may_not_fit"
    else:
        verdict = "fits"
    return {"low": low, "high": high, "verdict": verdict}


def itpm_counted(usage):
    return usage.get("input_tokens", 0) + usage.get("cache_creation_input_tokens", 0)


def window_use(usage):
    return itpm_counted(usage) + usage.get("cache_read_input_tokens", 0)


class TokenBucket:
    """A model of a token bucket. The clock is passed in, so tests need no sleeping."""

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


def should_compact(last_usage, limit):
    return window_use(last_usage) + last_usage.get("output_tokens", 0) >= limit


def swap_in_compaction(messages, n_summarized, block):
    if n_summarized > len(messages):
        raise ValueError(f"cannot summarise {n_summarized} of {len(messages)} messages")
    return [block] + list(messages[n_summarized:])


def validate_compaction(messages):
    positions = [i for i, m in enumerate(messages) if m.get("type") == "compaction"]
    if len(positions) > 1:
        raise ValueError("more than one compaction block")
    if positions and positions[0] != 0:
        raise ValueError("compaction_block_misplaced: the block must be first in messages")
```

Expected result of `python check_part2.py`: 41 lines, all `PASS`.

### C.2 The reasoning for each decision

**Turn boundaries come from the message shape, not from counting pairs.** A turn starts at a user message with plain string content. A tool call is an assistant message, and its result is a user message with a list of blocks, so the result never starts a turn. Both stay in the turn they belong to. Lesson Example 7 removes two messages at a time, which is only right for plain text. Check 2e runs ten different budgets and demands a clean start every time. This guards against common mistake 17. We did not verify which error the real API gives for an orphaned `tool_result`, so the design avoids the situation instead of relying on an error.

**`split_turns` builds new lists, so the input is never changed.** `turns.append([message])` creates a new inner list, and `trim_to_budget` pops from `turns`, never from `messages`. The returned list is a fresh list (check 2c).

**The last turn is never dropped.** If the newest turn alone is over budget, dropping it would remove the question the user just asked and answer nothing. The loop condition `len(turns) > 1` makes the limit explicit. The caller must compare the result with the budget and act: shorten or truncate a very large tool result, summarise, use a model with a larger window, or refuse with a clear message.

**The quadratic total is a closed form.** `t x N x (N + 1) / 2` is exact for a steady `t`. Integer division is safe because `N x (N + 1)` is always even. The closed form is our arithmetic from the re-send behaviour, and no opened page states it. The comment in the code says so.

**The cached figure uses documented multipliers and states what it ignores.** Reads at 0.1 and a 5-minute write at 1.25 are documented for most models. The model ignores cache expiry and the minimum cacheable length, so it is a teaching estimate, not a bill.

**`image_tokens` is the documented formula with a shortcut cap.** The high-resolution column matches the docs on every row you tested. The standard column can differ from the docs by a few tokens on big images (1,568 against 1,560 for 1920 x 1080), because the real system resizes first. The comment says that, so a reader does not mistake the function for the billing truth. For a real decision, `count_tokens` with base64 input is the number.

**`pdf_verdict` tests the page limit first.** A file over the page limit is refused for that reason whatever its token estimate, and the limit depends on the window (600 at 1M and above, 100 below). Then `low > window` is certain trouble, because even the floor does not fit. Then `high > window` is "may not fit": the real figure depends on page density. Only if the ceiling fits is it a safe `fits`. The three-way answer mirrors the three-way verdict in Part 1.

**`itpm_counted` and `window_use` are two functions on purpose.** The API's default ITPM rule counts only uncached input (`input_tokens` and `cache_creation_input_tokens`). The window holds all three input fields. One request can be 152,000 tokens in the window and 2,000 toward ITPM. `window_use` is built on `itpm_counted`, so the relationship is written once. This is the rate limit versus window split of lesson 3.14 and mistakes 8 and 13.

**`TokenBucket` takes the time as an argument.** A bucket that reads the clock needs sleeping in tests, which is slow and flaky. Passing `now` makes the trace in check 7a exact. It updates `last` even when it refuses, so the refill is never counted twice. `min(capacity, ...)` is what stops a long idle period from banking unlimited credit (check 7b). The burst size and the refill rate are the learner's parameters. The pages we read do not state the API's real burst size.

**`should_compact` adds output as well as input.** The page's "when to compact" advice adds the last response's input and output (and cache fields). The next request will contain that output as an assistant message. The limit is one you choose below the window. Check 8c shows cache reads counting toward the total.

**`swap_in_compaction` and `validate_compaction` copy the documented rules, on a stand-in shape.** The block first and unchanged; summarised messages removed. `validate_compaction` mirrors two documented 400 errors. It cannot catch the third mistake (summarised messages left after the block), see below. The dictionary shape is not the real block: read the compaction-on-demand page before real use.

### C.3 Answers to the three questions

1. **Cost of counting inside the trim loop.** One counting call per dropped turn, plus the first. If 12 turns must go, that is 13 network calls, each adding delay and each using the counting endpoint's own requests-per-minute limit. Counting is free of charge but not free of delay. Ways to cut it: count the whole request once, count each turn separately once, and subtract turn sizes to decide how many turns to drop in one step, then count the result once to confirm. (Counts of pieces may not add up exactly to the count of the whole, so confirm with one final count and keep a margin.) Or drop turns in halves and test.
2. **Why the newest turn is kept.** It holds the request the user just made. Dropping it would "fit" the budget and answer nothing. The caller must check whether the result is still over budget, and then shorten the content itself, summarise, switch to a larger-window model, or tell the user.
3. **Why the leftover-messages mistake is invisible.** The validator sees only the final list, and a summarised message looks like any other message. To catch it, the caller must remember how many messages were summarised and the length of the list before the swap, and check that the list now has exactly `1 + (before - n_summarized)` items. Any extra item means summarised messages came back. The API cannot flag it either: the messages are valid, they are simply sent again and billed again.

---

## Part D (added 2026-11, deepening) — Debug Part 2: `buggy_trim.py`

### D.1 The three faults

| # | Symptom | Cause | Line | Common mistake in lesson section 8 |
|---|---|---|---|---|
| 4 | First kept message is a `tool_result` with no call | The trimmer removes two messages at a time, and a tool call plus its result make a turn longer than a pair | `del msgs[:2]` in `trim_oldest` | 17. Cutting a tool call from its result when trimming |
| 5 | Estimate 10,000, log says 105,000 | The estimate multiplies the per-turn size by the number of turns, but turn n re-sends everything before it | `return tokens_per_turn * turns` | 14. Forgetting that a long chat costs quadratically more |
| 6 | Dashboard shows 1,520,000, API never returns a 429 | The ITPM figure adds the cache reads, which the default rule does not count | `u["cache_read_input_tokens"]` inside `itpm_used` | 13. Confusing the window with the rate limit |

### D.2 How to find each one

**Fault 4.** Print the first kept message, as the repro does. A `tool_result` there is the signature. Then count the messages in the conversation: the first turn has four (question, tool call, tool result, answer). Removing two leaves the tool result at the front. The loop removes by position, not by meaning.

**Fault 5.** Do the arithmetic for three turns by hand. Turn 1 sends 500, turn 2 sends 1,000, turn 3 sends 1,500: 3,000 in all, while `500 x 3` is 1,500. The function's own docstring says "tokens_per_turn is the number of NEW tokens each turn adds". New tokens is a clue that each turn also carries the old ones.

**Fault 6.** Take one request: 2,000 plus 150,000 plus 0. The window holds 152,000 of it. The 429 rule counts only 2,000. Ten of them are 20,000 against a limit of 2,000,000, not 1,520,000. The symptom itself says the API never complained and the remaining-tokens header stayed high: the API's own view disagreed with the dashboard, so the dashboard's rule is the suspect.

### D.3 The fixed code

```python
"""Trim and budget helpers for a long tool-using run. Learning prototype."""


def _split_turns(messages):
    turns = []
    for m in messages:
        if (m["role"] == "user" and isinstance(m["content"], str)) or not turns:
            turns.append([m])
        else:
            turns[-1].append(m)
    return turns


def trim_oldest(messages, count_fn, budget):
    """Drop the oldest whole turn until the count fits the budget."""
    turns = _split_turns(messages)
    while len(turns) > 1 and count_fn([m for t in turns for m in t]) > budget:
        turns.pop(0)  # fix 4: whole turns, so a tool call keeps its result
    return [m for t in turns for m in t]


def estimate_total_input(tokens_per_turn, turns):
    """tokens_per_turn is the number of NEW tokens each turn adds."""
    return tokens_per_turn * turns * (turns + 1) // 2  # fix 5: turn n re-sends n * t


def itpm_used(usages):
    """Input tokens that count toward the per-minute input limit (default, cache-aware rule)."""
    return sum(u["input_tokens"] + u["cache_creation_input_tokens"]  # fix 6: no cache reads
               for u in usages)
```

Expected output of `python repro_trim.py` after the fixes:

```text
--- trimming
kept 3 messages; first is a user message holding: plain text
--- cost estimate
estimated: 105000
--- rate limit
counted toward ITPM: 20000
```

### D.4 The reasoning for each fix

**Fix 4: trim by turns.** A turn is the unit that makes sense to a model: a question, any tool calls and results, and the answer. Dropping whole turns keeps every `tool_use` with its `tool_result`. The `len(turns) > 1` guard keeps the newest turn. What this still loses: all the facts in the dropped turns.

**Fix 5: the closed form.** `t x N x (N + 1) / 2` is our arithmetic from the re-send behaviour, not a documented figure. For 500 and 20 it gives 105,000, exactly what the log summed to. The estimate assumes a steady `t` and no trimming, so state both when you quote it.

**Fix 6: count what the rule counts.** The API's default ITPM rule counts `input_tokens` and `cache_creation_input_tokens`, not `cache_read_input_tokens`. The dashboard should use that rule, and a separate window figure should use all three. The rate-limit page is also the thing to re-read before you quote any tier number, because the numbers change.

### D.5 Answer to question 5

It is not a fault. When one turn is left, there is nothing more that can be dropped without dropping the question itself. The caller should check `count_fn(result) > budget` afterwards. If it is still over, shorten or truncate large content (for example a huge tool result), summarise, use a model with a larger window, or tell the user. A trimmer cannot fix a single turn that is too large.

### D.6 A note on what was not a fault

- `msgs = list(messages)` in the buggy version is correct: it copies, so the caller's list is not changed.
- Counting inside the loop is correct but costly (one counting call per dropped turn). That is a performance trade-off, discussed in C.3, not a planted fault.
