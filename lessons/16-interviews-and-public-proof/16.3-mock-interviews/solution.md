Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.3 Solutions

Learning prototypes, not production code. Your version can differ. Compare decisions, not wording.

---

## Part 1 — Exercise: `mock_round.py`

```python
import json
import random
import sys
from datetime import date

AREAS = ("MCP", "Multi-agent", "RAG", "Context engineering",
         "Evaluation", "Security", "Production debugging")
CRITERIA = ("correct", "decision", "evidence", "cost", "followup")
ROLE_COUNTS = {
    "Agentic AI Engineer": {"MCP": 2, "Multi-agent": 1, "Context engineering": 1,
                            "Security": 1, "Production debugging": 1},
    "GenAI Engineer": {"RAG": 2, "Context engineering": 1, "Evaluation": 2, "Security": 1},
    "Agentic Automation Architect": {"MCP": 1, "Multi-agent": 2, "RAG": 1,
                                     "Evaluation": 1, "Security": 1},
    "AI Engineering Lead": {"Multi-agent": 1, "Context engineering": 1, "Evaluation": 1,
                            "Security": 1, "Production debugging": 2},
}
LAB_IDS = {"S1", "P1"}
FALLBACK_IDS = {"S1-fallback", "P1-fallback"}
QUALITIES = ("Weak", "OK", "Strong")
PASS_TOTAL = 42
HEADER = "| Date | Topic | Question | Answer quality (Weak / OK / Strong) | What to improve |"
SEPARATOR = "|---|---|---|---|---|"


def load_bank(path):
    with open(path, encoding="utf-8") as f:
        bank = json.load(f)
    seen = set()
    for q in bank:
        if not isinstance(q, dict) or not {"id", "area", "question"} <= set(q):
            raise ValueError(f"question needs id, area, question: {q!r}")
        if q["area"] not in AREAS:
            raise ValueError(f"unknown area {q['area']!r}")
        if q["id"] in seen:
            raise ValueError(f"duplicate id {q['id']!r}")
        seen.add(q["id"])
    return bank


def draw_round(bank, role, seed, fallback=False):
    if role not in ROLE_COUNTS:
        raise ValueError(f"unknown role {role!r}")
    rng = random.Random(seed)
    excluded = LAB_IDS if fallback else FALLBACK_IDS
    chosen = []
    for area, n in ROLE_COUNTS[role].items():
        pool = [q for q in bank if q["area"] == area and q["id"] not in excluded]
        if area == "Multi-agent":
            forced = [q for q in pool if q["id"] == "A2"]
            if not forced:
                raise ValueError("bank has no A2 question")
            rest = [q for q in pool if q["id"] != "A2"]
            picked = forced + rng.sample(rest, n - 1)
        else:
            if len(pool) < n:
                raise ValueError(f"bank has only {len(pool)} {area} questions, need {n}")
            picked = rng.sample(pool, n)
        chosen.extend(dict(q) for q in picked)
    rng.shuffle(chosen)
    return chosen


def quality(total):
    if type(total) is not int or not 0 <= total <= 10:
        raise ValueError(f"total must be an int 0 to 10, got {total!r}")
    if total <= 4:
        return "Weak"
    return "OK" if total <= 7 else "Strong"


def score_answer(scores):
    if set(scores) != set(CRITERIA):
        raise ValueError(f"need exactly these keys: {CRITERIA}")
    for k, v in scores.items():
        if type(v) is not int or v not in (0, 1, 2):
            raise ValueError(f"{k} must be 0, 1 or 2, got {v!r}")
    total = sum(scores.values())
    return {"total": total, "quality": quality(total)}


def apply_check(before, after):
    score_answer(before)
    score_answer(after)
    for c in CRITERIA:
        if after[c] > before[c]:
            raise ValueError(f"{c} went up ({before[c]} to {after[c]}); you may only lower")
    return dict(after)


def round_result(answers):
    if len(answers) != 6:
        raise ValueError(f"a round has 6 answers, got {len(answers)}")
    scored = [score_answer(a) for a in answers]
    total = sum(s["total"] for s in scored)
    reasons = []
    if total < PASS_TOTAL:
        reasons.append(f"total {total} is below {PASS_TOTAL}")
    for i, s in enumerate(scored, 1):
        if s["quality"] == "Weak":
            reasons.append(f"question {i} is Weak ({s['total']} points)")
    for i, a in enumerate(answers, 1):
        if a["correct"] == 0:
            reasons.append(f"question {i} scored 0 on Correct")
    return {"total": total, "passed": not reasons, "reasons": reasons}


def notes_row(date_text, area, question, quality_label, improve):
    if quality_label not in QUALITIES:
        raise ValueError(f"quality must be one of {QUALITIES}")
    if not improve.strip():
        raise ValueError("'What to improve' must not be empty")
    cells = [date_text, area, question, quality_label, improve]
    cells = [str(c).replace("|", "\\|") for c in cells]
    return "| " + " | ".join(cells) + " |"


def append_row(path, row):
    try:
        with open(path, encoding="utf-8"):
            exists = True
    except FileNotFoundError:
        exists = False
    with open(path, "a", encoding="utf-8") as f:
        if not exists:
            f.write(HEADER + "\n" + SEPARATOR + "\n")
        f.write(row + "\n")


def ask_scores(label):
    scores = {}
    for c in CRITERIA:
        while True:
            try:
                value = int(input(f"{label} {c} (0-2): "))
                score_answer({**{k: 0 for k in CRITERIA}, c: value})
                scores[c] = value
                break
            except ValueError:
                print("Enter 0, 1 or 2.")
    return scores


def main():
    bank_path, role, seed, notes_path = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
    use_fallback = "--fallback" in sys.argv[5:]
    bank = load_bank(bank_path)
    deck = draw_round(bank, role, seed, fallback=use_fallback)
    final = []
    for number, q in enumerate(deck, 1):
        print(f"\nQuestion {number} of 6 [{q['area']}]: {q['question']}")
        input("Answer in four parts, then press Enter. ")
        if q.get("followup"):
            print("Follow-up:", q["followup"])
            input("Answer, then press Enter. ")
        before = ask_scores("Before check")
        print("Now check the fact list. Scores can only go down.")
        while True:
            after = ask_scores("After check")
            try:
                after = apply_check(before, after)
                break
            except ValueError as e:
                print(e)
        improve = input("What to improve (one specific action): ")
        label = score_answer(after)["quality"]
        append_row(notes_path, notes_row(date.today().isoformat(), q["area"],
                                         f"{q['id']} {q['question']}", label, improve))
        final.append(after)
    result = round_result(final)
    print("\nTotal:", result["total"], "PASS" if result["passed"] else "FAIL")
    for r in result["reasons"]:
        print(" -", r)


if __name__ == "__main__":
    main()
```

### Reasoning for each decision

- **Role counts are data (`ROLE_COUNTS`), not branches.** The lesson's table is the single source of truth. A new role or a changed weighting is one edit. The check script holds its own copy of the table, so a typo in yours is caught.
- **`random.Random(seed)`, not the global `random`.** The same seed gives the same round, so you can repeat a failed round's weak areas or compare runs. It also keeps the tool from changing other code's random state.
- **A2 forced when Multi-agent is drawn.** This is the lesson's fixed rule: a multi-agent round must contain the "do not use multi-agent here" question. Forcing it, then sampling the other `n - 1` from the rest, keeps the area count right and the questions unique.
- **Fallback ids are filtered out of the pool, by mode.** The lesson says the fallback is used only if the lab is not done. By default the pool drops `S1-fallback` and `P1-fallback`. With `--fallback` it drops `S1` and `P1`. That is why the bank needs a third Production debugging question, `P2`: the Lead round needs two, and without `P2` it would have only `P1` and `P1-fallback` to choose from and would always ask both. A bank that is too small for the filtered pool raises a clear error in the `len(pool) < n` check.
- **Copies (`dict(q)`) of drawn questions.** The caller's bank is never changed, and a later edit of a round cannot change the bank.
- **`type(v) is not int` for scores.** `True == 1` and `isinstance(True, int)` are both true in Python, so `isinstance` would let `True` through. `type(...) is int` rejects it, and also rejects `1.5`, `"2"` and `None`. An interview self-score is only useful if the number is real.
- **`apply_check` re-validates both inputs and raises on any rise.** This is lesson step 8: you may lower a score after checking, never raise it. Encoding it in code means a generous mood cannot overrule the rule. Returning a copy keeps the inputs unchanged.
- **`round_result` collects every broken rule.** A learner who fails on two counts should see both. It uses `answers` (the after-check scores) for the Correct check, because `score_answer` only returns a total.
- **The pass logic prints and reads nothing.** It is a pure function, so it is testable without a terminal, and the rule lives in one place.
- **`notes_row` escapes `|`.** An unescaped pipe in a question would add a column and break the table in `INTERVIEW_NOTES.md`. It refuses an empty "What to improve" because the lesson says an empty column is a sign you scored generously (mistake 3 and mistake 11).
- **`main` shows one question at a time.** Questions are printed inside the loop, one per pass. The before-check scores are collected first, and then the after-check scores, so the pre-check numbers are on record, as the lesson's order requires.
- **The quality in the notes row comes from the after-check score.** The recorded quality is what survives the check, not what you hoped for.

### The required final part (four rounds)

There is no code to write for it, so no reference answer. A good `ROUND_RESULTS.md` has four PASS rows (one per role), and any FAIL rows kept above them with their reasons and a different seed. Seeds can repeat across roles, but a re-draw after a failure must use a new seed. Compare your FAIL reasons with the pass mark: a high total with a 0 on Correct is still a FAIL.

### Known limits of this solution

- The tool trusts you to type your before-check scores honestly. Nothing stops you from checking the fact list first and then typing "before" scores. The method needs honesty; code cannot supply it.
- The bank text is yours. The tool does not verify your answers against the fact lists. Only you can do that, which is why the check step is a human step.
- `ask_scores` validates by calling `score_answer` with the other criteria set to 0. It is a shortcut that works, but a plain `if value not in (0, 1, 2)` check would be clearer. Either is fine.

---

## Part 2 — Debug task: the three faults

### Fault 1 — all questions printed at the start (mistake 9: answering several questions at once)

**Where.** `start_round` prints every question in a loop.

**Why it is wrong.** The lesson's rule is one question, one follow-up, one score. Seeing question 5 first colours your answer to question 1, and your answer to one question can cover another, so the scores no longer compare.

**Fix.** Draw the deck but print nothing. Show one question per step.

```python
def start_round(questions, seed):
    return draw_round(questions, seed)


def ask(deck, index):
    q = deck[index]
    print(f"Question {index + 1} of {len(deck)}: [{q['id']}] {q['text']}")
```

The caller calls `ask(deck, i)` only after the previous question is scored. The deck is drawn the same way for the same seed, so it is repeatable.

### Fault 2 — `apply_check` accepts any score (mistake 3: looking at the fact list first, and raising scores)

**Where.** `apply_check` returns `after` for every criterion, with no comparison to `before`.

**Why it is wrong.** The lesson says you may lower a score after checking and never raise one. Raising means you score what you learnt from the fact list, not what you said. The demo's total went from 5 to 7 for the same answer.

**Fix.**

```python
def apply_check(before, after):
    for c in CRITERIA:
        if after[c] > before[c]:
            raise ValueError(f"{c} went up ({before[c]} to {after[c]}); you may only lower")
    return {c: after[c] for c in CRITERIA}
```

With the demo's `before` and `after`, `decision` rises from 1 to 2, so the fixed function raises `ValueError`. That is the point of the fix, but it also means the original `__main__` block now stops with a traceback (`ValueError: decision went up (1 to 2); you may only lower`). A code run confirmed this. The demo must handle the refusal. Here is a complete fixed demo that uses the fixed `start_round` and `ask` from fault 1 and catches the error:

```python
if __name__ == "__main__":
    deck = start_round(QUESTIONS, seed=7)
    ask(deck, 0)

    before = {"correct": 2, "decision": 1, "evidence": 0, "cost": 1, "followup": 1}
    after = {"correct": 2, "decision": 2, "evidence": 1, "cost": 1, "followup": 1}
    try:
        final = apply_check(before, after)
    except ValueError as error:
        print("Refused:", error)
        final = before
    print("Total before check:", total(before))
    print("Total after check:", total(final))

    reliability_table(0.75)
```

Expected output after all three fixes: one `Question 1 of 6: [...] ...` line (which question comes first depends on seed 7), then

```
Refused: decision went up (1 to 2); you may only lower
Total before check: 5
Total after check: 5
k   pass@k   pass^k
1   0.7500   0.7500
2   0.9375   0.5625
3   0.9844   0.4219
5   0.9990   0.2373
```

The other way to handle it is to lower the demo's after-check scores (for example decision 1 and evidence 0), which also runs clean and prints 5 and 5.

### Fault 3 — `pass_at_k` and `pass_hat_k` are swapped (mistake 8: mixing up pass@k and pass^k)

**Where.** `pass_at_k` returns `p ** k` and `pass_hat_k` returns `1 - (1 - p) ** k`. Each function has the other's formula under its own name and docstring.

**Why it is wrong.** pass@k is the chance of at least one success in k tries, so it rises with k. pass^k is the chance that all k succeed, so it falls with k. The lesson's example: 75% per trial gives about 42% for three out of three. The swapped table shows 0.4219 under `pass@k`, which says that more tries make at least one success less likely.

**Fix.**

```python
def pass_at_k(p, k):
    """Chance of at least one success in k tries."""
    return 1 - (1 - p) ** k


def pass_hat_k(p, k):
    """Chance that all k tries succeed."""
    return p ** k
```

At k=3, `pass@k` prints 0.9844 and `pass^k` prints 0.4219. The formulas assume independent trials with the same chance; that is our arithmetic, not from the source.

**What could go wrong in a real round.** You would say "reliability goes up when you run more trials" and score 0 on Correct for the evaluation question, which fails the whole round.

### Why these three

Each fault is silent. No exception, no wrong-looking output. They are the kind of fault the lesson says you cannot see from the output alone, so you must check the code against the rule.

---

## Part 3 (added 2026-11, deepening) — Exercise Part 2: `mock_ext.py`

```python
import math
import random

from mock_round import ROLE_COUNTS

NEW_AREAS = ("Claude Code and Agent SDK", "Cost and performance", "Behavioural")


def rrf_fuse(rankings, k=60):
    if not rankings:
        raise ValueError("need at least one ranking")
    if type(k) is not int or k < 0:
        raise ValueError(f"k must be an int 0 or more, got {k!r}")
    scores = {}
    for ranking in rankings:
        if len(set(ranking)) != len(ranking):
            raise ValueError("a document appears twice in one ranking")
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0.0) + 1.0 / (rank + k)
    return sorted(scores.items(), key=lambda item: -item[1])


def _mean(x):
    return sum(x) / len(x)


def _sem(x):
    m = _mean(x)
    var = sum((v - m) ** 2 for v in x) / (len(x) - 1)
    return math.sqrt(var / len(x))


def paired_ci(a, b):
    if len(a) != len(b):
        raise ValueError(f"lists differ in length: {len(a)} and {len(b)}")
    if len(a) < 2:
        raise ValueError("need at least 2 questions")
    for v in list(a) + list(b):
        if type(v) not in (int, float):
            raise ValueError(f"scores must be int or float, got {v!r}")
    d = [y - x for x, y in zip(a, b)]
    md = _mean(d)
    se = _sem(d)
    ma, mb = _mean(a), _mean(b)
    sa = math.sqrt(sum((x - ma) ** 2 for x in a))
    sb = math.sqrt(sum((y - mb) ** 2 for y in b))
    if sa == 0 or sb == 0:
        corr = None
    else:
        corr = sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (sa * sb)
    return {"mean_diff": md, "se": se, "low": md - 1.96 * se,
            "high": md + 1.96 * se, "correlation": corr}


def triage_error(status, body, headers):
    headers = {str(k).lower(): v for k, v in headers.items()}
    code = ((body.get("error") or {}).get("details") or {}).get("error_code")
    if status == 429:
        if code == "enforced_spend_limit_reached":
            return {"action": "stop", "retry": False, "wait_seconds": None}
        wait = None
        if "retry-after" in headers:
            try:
                wait = float(headers["retry-after"])
            except (TypeError, ValueError):
                wait = None
        if code == "ramp_limit_exceeded":
            return {"action": "slow", "retry": True, "wait_seconds": wait}
        if wait is not None:
            return {"action": "wait", "retry": True, "wait_seconds": wait}
        return {"action": "backoff", "retry": True, "wait_seconds": None}
    if status in (408, 409) or status >= 500:
        return {"action": "retry", "retry": True, "wait_seconds": None}
    return {"action": "inspect", "retry": False, "wait_seconds": None}


def swap_questions(round_, bank, seed, count, role):
    if role not in ROLE_COUNTS:
        raise ValueError(f"unknown role {role!r}")
    if type(count) is not int or not 0 <= count <= 2:
        raise ValueError(f"count must be an int 0 to 2, got {count!r}")
    if len(round_) != 6:
        raise ValueError(f"a round has 6 questions, got {len(round_)}")
    if any(q["area"] in NEW_AREAS for q in round_):
        raise ValueError("round already has a question from a new area")
    in_round = {q["id"] for q in round_}
    pool = [q for q in bank
            if q["area"] in NEW_AREAS
            and q["id"] not in in_round
            and ("roles" not in q or role in q["roles"])]
    if len(pool) < count:
        raise ValueError(f"only {len(pool)} eligible new-area questions, need {count}")
    rng = random.Random(seed)
    removable = [i for i, q in enumerate(round_) if q["id"] != "A2"]
    spots = rng.sample(removable, count)
    new = rng.sample(pool, count)
    result = [dict(q) for q in round_]
    for spot, q in zip(spots, new):
        result[spot] = dict(q)
    return result
```

This was written to pass the `check_ext.py` in `exercise.md`. It has not been run by the content team, so run the check yourself.

### Reasoning for each decision

- **`rrf_fuse`: rank starts at 1, `k` is a parameter, duplicates are rejected.** The formula is `1/(rank + k)` with the page's default `k = 60`. A zero-based rank is the natural slip: with 60 it changes scores a little, but at `k = 0` it divides by zero, which is why the check tries `k=0`. A document twice in one ranking would be counted twice and bias the fusion, so it is an error. `sorted` is stable, so ties keep the first-seen order, which the dict preserves. The brief's source says experiments show `k = 60` works well. It gives no reason to tune it, which is your answer to "why 60 and not a tuned number" (G5).
- **`paired_ci`: pair first, then take the standard error of the differences.** Computing a separate SEM for each model and adding them in quadrature ignores that the same questions were used. In Lab step 9 that gave 0.0926 against 0.0565 paired, for the same 0.025 gap. The correlation is returned because the article says to report it with the mean difference, SE and CI. A list with no variance has no correlation, so it returns `None` rather than dividing by zero. `type(v) not in (int, float)` rejects `True`, as in Part 1. The 1.96 factor assumes a normal approximation, which is rough for 0/1 scores on a small set; say so (lesson 3.8). Not done: clustered standard errors, which need group labels, and power analysis, for which the article gave no numbers.
- **`triage_error`: read `error.details.error_code` before `retry-after`.** The spend-cap 429 has no `retry-after` and never recovers by waiting, so it must be tested first. Header names are lowered because HTTP header names are case-insensitive. A non-numeric `retry-after` falls through to backoff and does not crash. `.get(...) or {}` protects against a missing `error` or `details`. A 529 is covered by `status >= 500`. The set of statuses mirrors the SDK retry list in lesson 6.7A (408, 409, 429, 500 and above), with the spend-cap exception added. Treating `ramp_limit_exceeded` as retryable but "slow" is a design choice: the page says to hold traffic where requests succeed and raise by at most one step per minute, so a blind fast retry is the wrong reaction. For the ramp case the rate-limits page also says to wait at least the `retry-after` seconds, so `wait_seconds` is filled from that header when it is numeric and stays `None` otherwise (the spend-cap case still ignores it). Note the page's exception: Claude Code workspace limits can return a 429 with `retry-after` rather than a 400; this function handles that as an ordinary 429 with `retry-after`, and a 400 still falls to `inspect`.
- **`swap_questions`: validate everything first, then use a seeded generator.** The two-question limit, the "never remove A2" rule and the bank's `roles` tag come from the lesson's section 4 and the tagging rule in 3.7. The choice of positions and of new questions both come from one `random.Random(seed)`, so a round is repeatable. Copies protect the inputs. It refuses a round that already holds new-area questions so that "exactly `count` new questions" stays true. Behavioural questions carry a `roles` list because the lesson tags them for the Lead role only.

### The Part 2 final task

There is no reference answer, because the questions come from you. A good set has, for each question: a stem that turns a fact into a question and does not give the answer; three follow-ups at levels 1, 2 and 3; and a facts line that cites a lesson section. Reject any question whose answer needs a fact the lesson marks as not verified.

---

## Part 4 (added 2026-11, deepening) — Debug task Part B: the two new faults

### Fault 4 — every 429 is retried (lesson mistake 16: assuming every 429 means "slow down")

**Where.** `should_retry` returns True for every 429, and `call_with_retries` never looks at the error body.

**Why it is wrong.** A 429 has three causes. A rate limit may clear if you wait. The tier's monthly spend cap (`error.details.error_code` is `enforced_spend_limit_reached`) has no `retry-after` and keeps failing until access resumes, so every retry is wasted. In the demo it uses all 5 attempts. In a bulk job with a large `max_attempts` the same request is sent again and again with no progress.

**Fix.** Look at the error code before deciding.

```python
def should_retry(resp):
    code = ((resp.body.get("error") or {}).get("details") or {}).get("error_code")
    if resp.status == 429 and code == "enforced_spend_limit_reached":
        return False
    return resp.status in (408, 409, 429) or resp.status >= 500
```

Now the spend-cap case prints `spend cap: status 429 attempts 1`, and the overloaded case still prints `attempts 2`. A fuller fix also reads `retry-after`, adds exponential backoff with jitter, and sets a total deadline. The lesson treats those as team reasoning, and Exercise Part 2's `triage_error` is a reusable version.

**What could go wrong in a real round.** You would say "I retry a 429 with backoff" and the interviewer would ask about the one with no `retry-after`. If you cannot name the spend cap, the Correct criterion drops.

### Fault 5 — total input tokens ignores the cache fields (lesson mistake 17: cache behaviour that changes results silently)

**Where.** `total_input_tokens` returns only `usage["input_tokens"]`.

**Why it is wrong.** With prompt caching, `input_tokens` counts only the tokens after the last breakpoint. The full input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. For the demo's usage that is 8,012 tokens, not 12. A budget guard or a "does it fit" check built on the wrong number never fires, and the dashboard looks much smaller than the invoice.

**Fix.**

```python
def total_input_tokens(usage):
    return (usage["input_tokens"]
            + usage.get("cache_creation_input_tokens", 0)
            + usage.get("cache_read_input_tokens", 0))
```

The demo now prints `total input tokens: 8012`. Note that cache reads cost less per token and, for rate limits, do not count toward ITPM, so a cost or ITPM calculation also needs the three fields kept separate. This helper gives the size, not the price. The fields are from the prompt-caching page, which the brief read only to character 100,000 of 155,417.

**What could go wrong in a real round.** You would answer "how do you know a prompt fits?" with the wrong total, or say your cache works because `input_tokens` is small.
