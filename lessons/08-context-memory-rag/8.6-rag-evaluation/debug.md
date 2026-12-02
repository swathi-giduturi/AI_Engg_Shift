Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_eval.py` and the outputs stated for it.

# 8.6 Debug task — the Harbourside evaluation script

A colleague wrote this script to measure the Harbourside library pipeline and says it is finished. It prints a report. It has **4 planted faults** (the fourth was added 2026-11, deepening). Two of them are in the retrieval scoring, one is in how a grader reply is read, and one is in how an uncertainty range is computed. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none. The script uses an offline stand-in for the grader. No API key is needed.

All data is synthetic.

---

## Before you start

Use the data files and `fake_judge.py` from the "Check kit, part 1" section of `exercise.md`. Copy `golden.jsonl`, `run_output.jsonl` and `fake_judge.py` into a new folder, and save the script below as `buggy_eval.py` in that folder. Do not copy `check_exercise.py`, and do not read the rest of the exercise (its requirements and checks) until you have finished, because they name some of the edge cases.

If you have not done the exercise, the kit files are still the only things you need from it.

## The code

```python
"""Evaluation script for the Harbourside pipeline. Learning prototype."""
import json
import re
import sys

from fake_judge import fake_judge

K = 3


def load_jsonl(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]


def precision_at_k(retrieved, relevant, k):
    hits = sum(1 for c in retrieved[:k] if c in relevant)
    return hits / len(relevant)


def recall_at_k(retrieved, relevant, k):
    hits = sum(1 for c in retrieved[:k] if c in relevant)
    return hits / len(relevant)


def reciprocal_rank(retrieved, relevant):
    for rank, chunk_id in enumerate(retrieved, start=1):
        if chunk_id in relevant:
            return 1 / rank
    return 0.0


def is_refusal(answer):
    return answer.strip().lower().startswith("i don't know")


def split_claims(answer):
    answer = re.sub(r"\[[^\]]*\]", "", answer)
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", answer) if s.strip()]


def grader_reply(claim, context):
    """Offline stand-in for a model grader. It answers the way real graders often do: one word and a full stop."""
    return "Yes." if fake_judge(claim, context) else "No."


def is_supported(raw):
    return raw.strip() == "yes"


def main(golden_path, runs_path):
    golden = load_jsonl(golden_path)
    runs = {row["id"]: row for row in load_jsonl(runs_path)}

    p, r, rr = [], [], []
    for row in golden:
        if not row["answerable"]:
            continue
        retrieved = runs[row["id"]]["retrieved_chunk_ids"]
        relevant = set(row["relevant_chunk_ids"])
        p.append(precision_at_k(retrieved, relevant, K))
        r.append(recall_at_k(retrieved, relevant, K))
        score = reciprocal_rank(retrieved, relevant)
        if score > 0:
            rr.append(score)
    n = len(p)

    supported = total = 0
    for row in golden:
        run = runs[row["id"]]
        if is_refusal(run["answer"]):
            continue
        context = "\n\n".join(run["retrieved_texts"])
        for claim in split_claims(run["answer"]):
            supported += is_supported(grader_reply(claim, context))
            total += 1

    print(f"Settings: K = {K}, grader = fake-judge")
    print(f"Dataset: {len(golden)} questions scored: {n}")
    print(f"Recall@{K}:    {sum(r) / n:.3f}")
    print(f"Precision@{K}: {sum(p) / n:.3f}")
    print(f"MRR:          {sum(rr) / len(rr):.3f}")
    print(f"Supported claims: {supported} of {total}")

    p_hat = supported / total
    sem = (p_hat * (1 - p_hat) / total) ** 0.5
    print(f"Supported 95% interval: {p_hat - 1.96 * sem:.3f} to {p_hat + 1.96 * sem:.3f}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
```

Run it like this:

```bash
python buggy_eval.py golden.jsonl run_output.jsonl
```

---

## The symptoms

These are written as reports from the colleague and a reviewer. They describe what was seen, not the cause.

**Symptom 1.** "It runs without errors, but the `Supported claims` line reads `0 of 9`. That cannot be right: the answer to `g1` is the first sentence of its first retrieved chunk, word for word. I checked the data and it is fine."

**Symptom 2.** "The `Recall@3` and `Precision@3` lines print the same number. I printed them for each question: they are the same for every single question, even though some questions need two chunks."

**Symptom 3.** "A reviewer worked the retrieval numbers by hand from the per-question results. `Recall@3` and `Precision@3` match once Symptom 2 is sorted out, but `MRR` does not. By hand the reciprocal ranks add up to 4.5 over the 6 scored questions, which gives 0.750. The script prints a higher number."

**Symptom 4 (added 2026-11, deepening).** "With Symptom 1 sorted out, the script reports `Supported claims: 7 of 9`, which is fine. But the new `Supported 95% interval` line reads `0.506 to 1.049`. A reviewer says a share of claims cannot be above 1.0, and asks why the interval is so confident at the top for only 9 claims." (Before Symptom 1 is fixed, the same line reads `0.000 to 0.000`, which is part of Symptom 1's effect and not a separate problem.)

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_eval.py`. Change as little as you can. Do not restructure the script. For Symptom 4 you may install a library or write the formula yourself; say which you chose.
3. Prove each fix by running it again. The faults are independent, so you can fix them in any order, and each fix should move only the line it affects.

**When all four are fixed, run on the full `golden.jsonl`. You should see:**

```text
Settings: K = 3, grader = fake-judge
Dataset: 8 questions scored: 6
Recall@3:    0.750
Precision@3: 0.278
MRR:         0.750
Supported claims: 7 of 9
Supported 95% interval: 0.453 to 0.937
```

(The `Dataset:` line is clumsy in this script. Leave its wording alone.)

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches, or, if a fault matches none exactly, which part of the lesson it breaks.
5. Add one check of your own that would have caught the fault in Symptom 2, a few lines long, using the pastry example from the lesson (relevant `{donut, muffin, scone}`, retrieved `donut, bagel, muffin, croissant`, K = 4, expected precision 0.5 and recall 0.667). Show that it fails on the buggy code and passes on your fixed code.
6. Add one check of your own that would have caught the fault in Symptom 3. Put the averaging step in a small function so you can test it. Use two questions, one with a reciprocal rank of 1.0 and one that misses entirely. Work out the expected mean by hand first. Show that the check fails on the buggy averaging and passes on the fixed one.

7. (added 2026-11, deepening) Add one check of your own that would have caught the fault in Symptom 4. Put the interval in a small function. Use 22 passes out of 25, which should give an interval of about 0.700 to 0.958. Show that the check fails on the buggy interval and passes on your fixed one, and also that, for 25 of 25, your function returns an interval that is not a single point (high is greater than low) and whose upper bound stays at or below 1.0.

Then compare your work with `solution.md`.
