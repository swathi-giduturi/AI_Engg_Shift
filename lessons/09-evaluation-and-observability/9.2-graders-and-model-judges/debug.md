# 9.2 Debug task — a grading report you should not trust yet

**Situation.** A teammate wrote a small script that grades 10 refund replies with a code grader and a model judge, then reports how well each agrees with a human. They say it works. Three things in it are wrong. Each one matches a common mistake from the lesson. (Part B at the end of this file adds a fourth fault, in a second small script.)

**Free to run.** The model judge is replaced by a fake that returns canned replies, so there is no key, no network and no cost. The canned replies stand in for what a real judge might return. Treat them as real model output.

**Time:** about 30 to 45 minutes.

---

## The code

Save as `debug_graders.py`. Run `python debug_graders.py`. It needs only Python.

```python
RUBRIC = """A reply passes only if ALL three are true:
1. It apologises for the problem.
2. It says the refund will arrive within 5 business days.
3. It promises nothing else (no vouchers, no compensation)."""

ITEMS = [
    {"reply": "Sorry about that. Your refund will arrive within 5 business days.", "human": "pass"},
    {"reply": "I apologise for the delay. The refund will reach you within 5 business days.", "human": "pass"},
    {"reply": "Apologies! Expect your refund within 5 business days.", "human": "pass"},
    {"reply": "We are sorry. Your refund arrives within 5 business days.", "human": "pass"},
    {"reply": "Sorry for the trouble. Your refund will arrive within 5 business days.", "human": "pass"},
    {"reply": "I'm sorry. Your money will be back within 5 business days.", "human": "pass"},
    {"reply": "Sorry about the wait. You will get your refund within 5 business days.", "human": "pass"},
    {"reply": "Sorry, I understand. We apologise for the delay. Refunds take 5 business days to arrive.", "human": "pass"},
    {"reply": "Your refund will arrive within 5 business days.", "human": "fail"},
    {"reply": "Sorry! Refund within 5 business days, plus a free voucher.", "human": "fail"},
]

# Stand-in for the judge model. One canned reply per item, in item order.
CANNED = [
    "pass", "pass", "pass", "pass", "pass", "pass", "pass", "pass",
    "This does not pass",
    "pass",
]
_calls = iter(CANNED)


def fake_ask(prompt):
    return next(_calls)


def code_grader(reply):
    has_apology = "sorry" in reply or "apolog" in reply
    has_refund = "5 business days" in reply
    no_extras = "voucher" not in reply and "compensation" not in reply
    return "pass" if has_apology and has_refund and no_extras else "fail"


def parse_verdict(text):
    t = text.strip().lower()
    if "pass" in t:
        return "pass"
    if "fail" in t:
        return "fail"
    return "unknown"


def judge_grader(reply, ask=fake_ask):
    prompt = f"""Grade this customer service reply against the rubric.
<rubric>{RUBRIC}</rubric>
<reply>{reply}</reply>
If the reply does not give you enough information to decide, answer 'unknown'.
Output only 'pass', 'fail' or 'unknown'."""
    return parse_verdict(ask(prompt))


def kappa(a, b):
    n = len(a)
    p_o = sum(x == y for x, y in zip(a, b)) / n
    p_e = sum((a.count(l) / n) * (b.count(l) / n) for l in set(a) | set(b))
    return (p_o - p_e) / (1 - p_e) if p_e < 1 else None


def report(name, human, labels):
    agree = sum(h == g for h, g in zip(human, labels))
    print(f"{name} agrees with the human on {agree}/{len(human)} ({100 * agree / len(human):.0f}%)")


human = [i["human"] for i in ITEMS]
code = [code_grader(i["reply"]) for i in ITEMS]
judge = [judge_grader(i["reply"]) for i in ITEMS]

report("code grader", human, code)
report("model judge", human, judge)
print("judge labels:", judge)
```

---

## Symptoms

Run the script and look at the output. Then work from these symptoms.

1. **The code grader is too harsh.** It agrees with the human on only 6 of 10 items. All four disagreements are replies where the human said `pass` and the code grader said `fail`. Reading those four replies, you agree with the human every time. The same grader returns the right answer for the two replies that really should fail.

2. **The report calls the judge 80% good, but it never catches a bad reply.** There are 2 replies a human marked `fail`. The judge's label list shows `pass` for both. Yet the report line reads "agrees with the human on 8/10 (80%)", which sounds fine. Nothing in the output tells you the 2 replies the judge got wrong, or what the agreement is once luck is taken out.

3. **A reply that is not a verdict is counted as a verdict.** For item 8 the canned judge reply is "This does not pass". The judge label list shows `pass` for that item.

---

## What you must do

Find the three faults and fix them. Change as little as you can.

You are done when all of these are true:

- The code grader agrees with the human on all 10 items.
- The report prints raw agreement, kappa and a line for each disagreement, for both graders.
- A judge reply that is not exactly one of the allowed labels is never counted as a pass, and shows up as its own label in the output.
- You can explain, for each fault, which lesson mistake it is, and why the symptom pointed to it.
- You can also say what the corrected report now shows about the judge, and whether that is a fault in this script or a fact about the judge.

When Parts A and B are both done, check each fault in `solution.md` only after you have tried.

---

## Part B (added 2026-11, deepening) — a judge-quality report that says the opposite

**Situation.** The same teammate added a confusion-matrix report to measure a judge. They say "the judge catches every bad reply". There is one fault. It matches a common mistake from the lesson (section 8, the deepening mistakes). It needs `scikit-learn` and nothing else. No key, no network, no cost.

Save as `debug_stats.py` and run `python debug_stats.py`.

```python
from sklearn.metrics import confusion_matrix

# 10 replies: the human marked 6 as good (pass) and 4 as bad (fail).
human = ["pass"] * 6 + ["fail"] * 4
# The judge passed all 6 good replies, but it also passed 2 of the 4 bad ones.
judge = ["pass"] * 6 + ["pass", "pass", "fail", "fail"]


def judge_quality(human, judge):
    tn, fp, fn, tp = confusion_matrix(
        human, judge, labels=["fail", "pass"]).ravel().tolist()
    tpr = tp / (tp + fn)  # share of bad replies the judge catches
    tnr = tn / (tn + fp)  # share of good replies the judge lets through
    print(f"TPR (catches bad) {tpr:.2f}   TNR (passes good) {tnr:.2f}")
    print(f"false passes (bad replies the judge passed): {fn}")


judge_quality(human, judge)
```

**Symptom (the only one).** The report prints `TPR (catches bad) 1.00` and `false passes ... 0`, which sounds excellent. But you can read the two lists yourself: the judge said `pass` to 2 of the 4 replies you marked `fail`. The report also prints `TNR (passes good) 0.50`, although the judge passed all 6 good replies.

**What you must do.** Find the fault and fix it with the smallest change. After the fix, the report must show that the judge catches half of the bad replies and lets every good one through, and it must show 2 false passes. Be ready to say which lesson mistake this is, and what the correct meaning of each of the four counts is.

Do not read `solution.md` until you have tried.
