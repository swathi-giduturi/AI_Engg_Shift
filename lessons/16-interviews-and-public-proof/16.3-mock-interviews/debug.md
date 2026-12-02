Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.3 Debug task — a round helper that does not do what the lesson says

A friend wrote `round_helper.py` to support their mock rounds. It runs without errors and the output looks tidy. But three things in it are wrong. Each one matches a common mistake from the lesson, and each one would quietly damage the practice.

No answers are in this file. Find the faults, fix them, and then compare with `solution.md`.

## The code

Save as `round_helper.py`.

```python
import random

CRITERIA = ("correct", "decision", "evidence", "cost", "followup")

QUESTIONS = [
    {"id": "M2", "text": "Stdio or Streamable HTTP: which did you use and why?"},
    {"id": "A2", "text": "A colleague wants four agents for one step. What do you say?"},
    {"id": "E3", "text": "Write the simplest grader you can. When would you not use it?"},
    {"id": "C1", "text": "Your agent got worse as the task got longer. Why?"},
    {"id": "P1", "text": "Tell me about the planted failure in Lab 13."},
    {"id": "S1", "text": "Describe the attack you ran against your own agent."},
]


def draw_round(questions, seed):
    rng = random.Random(seed)
    deck = list(questions)
    rng.shuffle(deck)
    return deck


def start_round(questions, seed):
    deck = draw_round(questions, seed)
    print("Today's round:")
    for number, q in enumerate(deck, 1):
        print(f"  {number}. [{q['id']}] {q['text']}")
    return deck


def apply_check(before, after):
    """Scores after reading the fact list."""
    return {c: after[c] for c in CRITERIA}


def total(scores):
    return sum(scores[c] for c in CRITERIA)


def pass_at_k(p, k):
    """Chance of at least one success in k tries."""
    return p ** k


def pass_hat_k(p, k):
    """Chance that all k tries succeed."""
    return 1 - (1 - p) ** k


def reliability_table(p, ks=(1, 2, 3, 5)):
    print("k   pass@k   pass^k")
    for k in ks:
        print(f"{k}   {pass_at_k(p, k):.4f}   {pass_hat_k(p, k):.4f}")


if __name__ == "__main__":
    deck = start_round(QUESTIONS, seed=7)

    before = {"correct": 2, "decision": 1, "evidence": 0, "cost": 1, "followup": 1}
    after = {"correct": 2, "decision": 2, "evidence": 1, "cost": 1, "followup": 1}
    final = apply_check(before, after)
    print("Total before check:", total(before))
    print("Total after check:", total(final))

    reliability_table(0.75)
```

## Symptoms

Run `python round_helper.py` and read the output. The learner who used it reports:

1. **"I saw question 5 before I had answered question 1."** The learner's answer to the first question already mentioned things from the last one.
2. **"My score went up after I read the fact list."** The learner scored Evidence 0 before checking, then learnt from the fact list what a good answer contains. The helper then gave a higher total after the check than before (the demo prints a before total of 5 and an after total of 7). The learner felt "Strong" about an answer they had not actually given.
3. **"The reliability table says the chance of working every time goes up the more I run it."** For a 75% per-trial success rate, at k=3 the table shows about 0.42 under `pass@k` and about 0.98 under `pass^k`. The learner was confused, because the lesson's example says 75% per trial gives about 42% for three out of three.

## Your task

1. Run the code and reproduce all three symptoms.
2. Find the cause of each one. The code has no crash and no error message, so you have to read it against the lesson's rules.
3. Fix each one with the smallest change that keeps the helper working.
4. Add a short note for each fault: what the lesson rule is, and what could go wrong in a real practice round if you had not noticed.

## How to check your fixes

- The start of the run prints at most one question at a time. Calling `start_round` must not print all the questions. (Decide how you show the next question; there is more than one acceptable way, but the deck must still be drawn the same way for the same seed.)
- `apply_check(before, after)` must raise `ValueError` if any criterion in `after` is higher than in `before`, and return the lowered or equal scores otherwise. Test it with the demo's `before` and `after`: it must raise.
- `reliability_table(0.75)` must print, at k=3, `0.9844` for `pass@k` and `0.4219` for `pass^k`. The `pass@k` column must rise with k, and the `pass^k` column must fall.
- Nothing else in the output of the demo may change except for the three fixes. Once fault 2 is fixed, the demo's own `apply_check(before, after)` call will raise, because its `after` scores really do go up. That is expected. Make the demo handle it (catch the error and print a short "Refused" line, or lower the demo's after-check scores) so the rest of the demo still runs.

---

## Part B (added 2026-11, deepening): a retry and usage helper

Two more faults, in a second file. They match two of the lesson's added common mistakes. The code runs offline with fake responses and makes no API call. Save as `api_helper.py`.

```python
class FakeResponse:
    def __init__(self, status, body, headers=None):
        self.status = status
        self.body = body
        self.headers = headers or {}


def error_body(error_type, code=None):
    error = {"type": error_type, "message": "demo"}
    if code:
        error["details"] = {"error_code": code}
    return {"type": "error", "error": error, "request_id": "req_demo"}


def should_retry(resp):
    return resp.status in (408, 409, 429) or resp.status >= 500


def call_with_retries(send, max_attempts=5):
    resp = None
    attempts = 0
    while attempts < max_attempts:
        resp = send()
        attempts += 1
        if resp.status == 200 or not should_retry(resp):
            break
    return resp, attempts


def total_input_tokens(usage):
    return usage["input_tokens"]


if __name__ == "__main__":
    spend_cap = FakeResponse(429, error_body("rate_limit_error", "enforced_spend_limit_reached"))
    resp, attempts = call_with_retries(lambda: spend_cap)
    print("spend cap: status", resp.status, "attempts", attempts)

    flaky = iter([FakeResponse(529, error_body("overloaded_error")), FakeResponse(200, {})])
    resp, attempts = call_with_retries(lambda: next(flaky))
    print("overloaded then ok: status", resp.status, "attempts", attempts)

    usage = {"input_tokens": 12, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 8000}
    print("total input tokens:", total_input_tokens(usage))
```

Run `python api_helper.py`. It prints:

```
spend cap: status 429 attempts 5
overloaded then ok: status 200 attempts 2
total input tokens: 12
```

### Symptoms (Part B)

4. **"The nightly bulk job spent all night on one request."** With `max_attempts` set to 500 in the real job, the log showed the same request sent again and again until morning. Every reply was a 429, none carried a `retry-after` header, and the usage page showed no new spend. The job worked again after the monthly reset. The learner had assumed that every 429 clears if you wait.
5. **"The dashboard says 12 input tokens per request, but the invoice is much bigger."** The helper reports 12 for a request whose prompt is about 8,000 tokens. A budget guard built on this number never fires, and a "will it fit" check always says yes.

### Your task (Part B)

1. Run the code and reproduce both symptoms.
2. Find the cause of each. Neither crashes.
3. Fix each with the smallest change. Keep the overloaded-then-ok case at 2 attempts.
4. Write one note per fault: the lesson rule, and what would go wrong in a real round.

### How to check your fixes (Part B)

- The spend-cap case must stop after 1 attempt. The overloaded-then-ok case must still use 2 attempts and end with status 200.
- For the demo's `usage`, the helper must report the full size of the prompt the request used (about 8,000 tokens plus the 12), not only the tokens after the last cache breakpoint.
- Nothing else in the output may change.
