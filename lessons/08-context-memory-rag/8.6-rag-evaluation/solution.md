Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.6 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below. The expected numbers were worked out by hand by the content team, not by running the code.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the Harbourside evaluation harness

### Reference `rag_eval.py`

```python
"""Evaluation harness: retrieval measures and claim-by-claim groundedness. Learning prototype."""
import json
import re

REQUIRED = ["id", "question", "reference_answer", "relevant_chunk_ids", "answerable"]


def _read_jsonl(path):
    rows = []
    with open(path) as f:
        for n, line in enumerate(f, start=1):
            if line.strip():
                rows.append((n, json.loads(line)))
    return rows


def load_golden(path):
    rows, seen = [], set()
    for n, row in _read_jsonl(path):
        for field in REQUIRED:
            if field not in row:
                raise ValueError(f"line {n}: missing field {field!r}")
        if row["id"] in seen:
            raise ValueError(f"line {n}: duplicate id {row['id']!r}")
        seen.add(row["id"])
        if row["answerable"] and not row["relevant_chunk_ids"]:
            raise ValueError(f"line {n}: {row['id']!r} is answerable but has no relevant chunk ids")
        if not row["answerable"] and row["relevant_chunk_ids"]:
            raise ValueError(f"line {n}: {row['id']!r} is unanswerable but has relevant chunk ids")
        rows.append(row)
    return rows


def load_runs(path):
    return {row["id"]: row for _, row in _read_jsonl(path)}


def _hits(retrieved, relevant, k):
    if k < 1:
        raise ValueError(f"k must be at least 1, got {k}")
    return sum(1 for c in retrieved[:k] if c in relevant)


def precision_at_k(retrieved, relevant, k):
    return _hits(retrieved, relevant, k) / k


def recall_at_k(retrieved, relevant, k):
    if not relevant:
        raise ValueError("recall is undefined when there are no relevant chunks")
    return _hits(retrieved, relevant, k) / len(relevant)


def reciprocal_rank(retrieved, relevant):
    for rank, chunk_id in enumerate(retrieved, start=1):
        if chunk_id in relevant:
            return 1 / rank
    return 0.0


def score_retrieval(golden, runs, k):
    per = {}
    for row in golden:
        if not row["answerable"]:
            continue
        if row["id"] not in runs:
            raise ValueError(f"no run output for question {row['id']!r}")
        retrieved = runs[row["id"]]["retrieved_chunk_ids"]
        relevant = set(row["relevant_chunk_ids"])
        per[row["id"]] = {
            "precision": precision_at_k(retrieved, relevant, k),
            "recall": recall_at_k(retrieved, relevant, k),
            "rr": reciprocal_rank(retrieved, relevant),
        }
    if not per:
        raise ValueError("no answerable questions to score")
    n = len(per)
    return {
        "n": n,
        "precision": sum(q["precision"] for q in per.values()) / n,
        "recall": sum(q["recall"] for q in per.values()) / n,
        "mrr": sum(q["rr"] for q in per.values()) / n,
        "per_question": per,
    }


def split_claims(answer):
    answer = re.sub(r"\[[^\]]*\]", "", answer)  # drop citation markers
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", answer) if s.strip()]


def is_refusal(answer):
    return answer.strip().lower().startswith("i don't know")


def score_groundedness(golden, runs, judge):
    supported = total = 0
    per, refused = {}, []
    for row in golden:
        if row["id"] not in runs:
            raise ValueError(f"no run output for question {row['id']!r}")
        run = runs[row["id"]]
        if is_refusal(run["answer"]):
            refused.append(row["id"])
            continue
        context = "\n\n".join(run["retrieved_texts"])  # only this question's chunks
        claims = split_claims(run["answer"])
        s = sum(1 for claim in claims if judge(claim, context))
        per[row["id"]] = (s, len(claims))
        supported += s
        total += len(claims)
    return {"supported": supported, "total": total, "per_question": per, "refused": refused}


def refusal_summary(golden, runs):
    unanswerable = [row["id"] for row in golden if not row["answerable"]]
    refused = sum(1 for qid in unanswerable if is_refusal(runs[qid]["answer"]))
    return refused, len(unanswerable)


def grounded_but_missed(golden, retrieval, grounding):
    ids = []
    for qid, scores in retrieval["per_question"].items():
        if qid in grounding["refused"]:
            continue
        s, t = grounding["per_question"][qid]
        if scores["recall"] == 0 and t > 0 and s == t:
            ids.append(qid)
    return ids


def build_report(golden, runs, k, judge, grader_name):
    ret = score_retrieval(golden, runs, k)
    gr = score_groundedness(golden, runs, judge)
    refused, m = refusal_summary(golden, runs)
    missed = grounded_but_missed(golden, ret, gr)
    answerable = sum(1 for row in golden if row["answerable"])
    lines = [
        f"Settings: K = {k}, grader = {grader_name}",
        f"Dataset: {len(golden)} questions ({answerable} answerable, {len(golden) - answerable} unanswerable)",
        "",
        f"Retrieval ({ret['n']} answerable questions)",
        f"  Recall@{k}:    {ret['recall']:.3f}",
        f"  Precision@{k}: {ret['precision']:.3f}",
        f"  MRR:         {ret['mrr']:.3f}",
        "",
        "Groundedness (refusals not graded)",
        f"  Supported claims: {gr['supported']} of {gr['total']}",
        "",
        f"Unanswerable questions: refused {refused} of {m}",
        "Grounded but retrieval missed: " + (", ".join(missed) if missed else "none"),
    ]
    return "\n".join(lines)


if __name__ == "__main__":
    import sys
    from fake_judge import fake_judge

    golden = load_golden(sys.argv[1])
    runs = load_runs(sys.argv[2])
    print(build_report(golden, runs, 3, fake_judge, "fake-judge"))
```

### Expected report

```text
Settings: K = 3, grader = fake-judge
Dataset: 8 questions (6 answerable, 2 unanswerable)

Retrieval (6 answerable questions)
  Recall@3:    0.750
  Precision@3: 0.278
  MRR:         0.750

Groundedness (refusals not graded)
  Supported claims: 7 of 9

Unanswerable questions: refused 1 of 2
Grounded but retrieval missed: g4
```

Per-question working, so you can check your own arithmetic (K = 3):

| Question | Precision@3 | Recall@3 | RR | Claims supported |
|---|---|---|---|---|
| g1 | 1/3 | 1 | 1 | 1 of 1 |
| g2 | 1/3 | 1 | 0.5 | 1 of 1 |
| g3 | 1/3 | 0.5 | 1 | 1 of 2 |
| g4 | 0 | 0 | 0 | 1 of 1 |
| g5 | 1/3 | 1 | 1 | 2 of 2 |
| g6 | 1/3 | 1 | 1 | 1 of 1 |
| g7 | not scored | not scored | not scored | refused |
| g8 | not scored | not scored | not scored | 0 of 1 |

Precision: (5/3) / 6 = 0.278. Recall: 4.5 / 6 = 0.75. MRR: 4.5 / 6 = 0.75. Claims: 7 of 9.

### Why it is built this way

- **The judge is a parameter.** `score_groundedness` never imports a model client. That is why the whole exercise runs offline, why a spy judge can count calls, and why you can swap the fake for a real grader (the stretch) with no change to the scoring code. It also keeps the grader model a visible choice, so the "grade with a different model" rule (lesson mistake 7) can be enforced at one call site.
- **Validation at load time.** The golden file is the thing every later score depends on, so a bad row must stop the run with a message naming the line. Otherwise a typo scores silently as "the retriever missed" (lab Step 3). The two rules about `answerable` and `relevant_chunk_ids` stop a question from reaching `recall_at_k` with an empty relevant set.
- **`_hits` is shared.** Precision and recall differ only in the divisor (K versus the number of relevant chunks). Sharing the counting makes that visible and stops the two functions from drifting apart (lesson mistake 3). The `k < 1` check lives there once.
- **Unanswerable questions are skipped in retrieval, handled elsewhere.** They have no relevant chunks, so recall is undefined (mistake 5). They are still in the dataset and still counted: `refusal_summary` reports "refused 1 of 2".
- **`score_retrieval` raises on a missing run and on an empty set.** A silent skip would shrink `n` and make the averages look fine. A loud error is better than a number computed over fewer questions than you think.
- **Refusals are never sent to the judge.** A refusal such as "I don't know." has no factual claim to check, and the judge costs money per call. The rule is written in the report line "refusals not graded", so a reader knows.
- **Context is only that question's chunks.** The groundedness formula is defined against the retrieved context (mistake 9). Check 5e fails if you pass a shared pool.
- **Claims are split with a regex that needs whitespace after the sentence end.** That keeps `0.25` and `5.50` whole and, after the citation markers are removed, keeps file-style names out of the claims. It is still crude: a sentence holding two facts counts as one claim.
- **`grounded_but_missed` makes lesson section 3.9 executable.** It lists answers that are faithful to the wrong text. `g4` is one: the pipeline retrieved the guest-pricing chunk for a booking-window question and the answer repeated it faithfully. Groundedness alone says 1 of 1, so only the recall of 0 exposes it.
- **Two numbers, separate lines.** The report has no combined score (mistake 1). Counts sit next to the values so a reader can see that 7 of 9 is a small sample.
- **Printing only in `__main__`.** Scoring functions return data, so tests can call them and 8.7 can import them. The fake judge import is inside the `__main__` block so that importing the module for a real grader needs no fake.

### Answers to the manual checks

1. `g4` is a retrieval failure: the right chunk `rooms#0` is not in the top 3, so recall and RR are 0. The answer is still grounded (1 of 1), so only the retrieval numbers expose it. `g8` is a generation failure on an unanswerable question: the pipeline should have refused and invented a cafe. Retrieval scores do not apply to it. Groundedness exposes it (0 of 1) and so does "refused 1 of 2".
2. Groundedness is defined against the retrieved context, not against the world. The sentence about the loan period is true in the library's real rules, but the chunks given for `g3` did not contain it, so the model said something its sources did not support. That is exactly what the score is meant to flag.
3. After the edit, `loans#0` sits at rank 3 for `g1`. Precision@3 stays 1/3 and Recall@3 stays 1, because they ignore order inside the top K. Only the reciprocal rank moves, from 1 to 1/3, so MRR falls from 0.750 to (4.5 - 1 + 0.333) / 6 = 0.639.

4. **Your own questions.** Your rows will differ from these. What matters is that each label can be defended by pointing at chunk text. One valid set:

```json
{"id": "g9", "question": "How long can a study room booking last?", "reference_answer": "At most 2 hours.", "relevant_chunk_ids": ["rooms#0"], "answerable": true}
{"id": "g10", "question": "Are study rooms free for members, and how far ahead can I book one?", "reference_answer": "Free for members; bookable up to 14 days ahead.", "relevant_chunk_ids": ["rooms#0", "rooms#1"], "answerable": true}
{"id": "g11", "question": "Does the library offer printing?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
{"id": "g12", "question": "How long is the loan period?", "reference_answer": "21 days.", "relevant_chunk_ids": ["loans#0"], "answerable": true}
```

   `g10` is the two-chunk question: "free for members" is in `rooms#1` and "14 days ahead" is in `rooms#0`. `g11` is unanswerable. `g9` asks about a fact (the 2 hour limit) that the starter set did not ask about.

   A reference `unknown_chunk_ids`:

```python
def unknown_chunk_ids(golden, known_ids):
    return [(row["id"], cid) for row in golden for cid in row["relevant_chunk_ids"] if cid not in known_ids]
```

   With `known_ids = {"loans#0", "loans#1", "rooms#0", "rooms#1", "fees#0"}` it returns `[]` for the set above, and `[("g12", "loans#7")]` if you change `g12`'s label to `loans#7`. It returns a list and does not print, so a test can call it. `load_golden` cannot do this job, because it does not know the corpus. A typo in a label would otherwise score silently as "the retriever missed" (lab Step 3).

   Worked retrieval example for `g10`, with an invented result `["rooms#1", "loans#0", "fees#0"]` and relevant `{rooms#0, rooms#1}`: one of three retrieved is relevant, so Precision@3 = 1/3 = 0.333. One of the two relevant chunks was found, so Recall@3 = 1/2 = 0.5. The first relevant chunk is at rank 1, so RR = 1.0. Note that RR is perfect while a needed chunk is missing: that is why recall is reported next to MRR.

### Part 2 reference `rag_trust.py` (added 2026-11, deepening)

Expected numbers were worked out by hand by the content team, not by running the code. Learning prototype.

```python
"""Trust tools for the evaluation numbers: intervals, paired test, kappa, citations, refusals, leaks."""
import math
from collections import Counter

import rag_eval as ev


def wilson_interval(successes, n, z=1.96):
    if n <= 0:
        raise ValueError("n must be positive")
    if not 0 <= successes <= n:
        raise ValueError(f"successes must be between 0 and n, got {successes} of {n}")
    p = successes / n
    denom = 1 + z * z / n
    center = (p + z * z / (2 * n)) / denom
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denom
    return max(0.0, center - half), min(1.0, center + half)


def mcnemar_exact_p(only_a, only_b):
    if only_a < 0 or only_b < 0:
        raise ValueError("discordant counts cannot be negative")
    n = only_a + only_b
    if n == 0:
        return 1.0
    tail = sum(math.comb(n, i) for i in range(min(only_a, only_b) + 1))
    return min(1.0, 2 * tail / 2 ** n)


def cohen_kappa(y1, y2):
    if len(y1) != len(y2) or not y1:
        raise ValueError("need two non-empty lists of the same length")
    n = len(y1)
    p_o = sum(1 for a, b in zip(y1, y2) if a == b) / n
    c1, c2 = Counter(y1), Counter(y2)
    p_e = sum(c1[label] * c2[label] for label in set(c1) | set(c2)) / (n * n)
    if p_e == 1:
        raise ValueError("kappa is undefined: both raters used one single label")
    return (p_o - p_e) / (1 - p_e)


def judge_agreement(human, judge):
    if len(human) != len(judge):
        raise ValueError("human and judge lists must have the same length")
    pairs = list(zip(human, judge))
    try:
        kappa = cohen_kappa(human, judge)
    except ValueError:
        kappa = None
    return {
        "agreement": sum(1 for h, j in pairs if h == j),
        "n": len(pairs),
        "false_pass": sum(1 for h, j in pairs if h == 0 and j == 1),
        "false_fail": sum(1 for h, j in pairs if h == 1 and j == 0),
        "unsupported": sum(1 for h, _ in pairs if h == 0),
        "kappa": kappa,
    }


def citation_scores(blocks, chunk_ids, gold_ids, supports):
    emitted = good = in_gold = cited_claims = 0
    for b in blocks:
        supported_here = False
        for c in b["citations"]:
            i = c["search_result_index"]
            if not 0 <= i < len(chunk_ids):
                raise ValueError(f"citation points at search_result_index {i}, "
                                 f"but only {len(chunk_ids)} results were sent")
            emitted += 1
            if chunk_ids[i] in gold_ids:
                in_gold += 1
            if supports(b["text"], c["cited_text"]):
                good += 1
                supported_here = True
        if supported_here:
            cited_claims += 1
    return {
        "emitted": emitted,
        "in_gold": in_gold,
        "citation_precision": good / emitted if emitted else None,
        "citation_recall": cited_claims / len(blocks) if blocks else None,
    }


def refusal_metrics(golden, runs):
    counts = {"answered": 0, "missed": 0, "correct_refusal": 0, "false_answer": 0}
    for row in golden:
        if row["id"] not in runs:
            raise ValueError(f"no run output for question {row['id']!r}")
        refused = ev.is_refusal(runs[row["id"]]["answer"])
        if row["answerable"]:
            counts["missed" if refused else "answered"] += 1
        else:
            counts["correct_refusal" if refused else "false_answer"] += 1
    all_refusals = counts["correct_refusal"] + counts["missed"]
    unanswerable = counts["correct_refusal"] + counts["false_answer"]
    return {**counts,
            "precision": (counts["correct_refusal"], all_refusals),
            "recall": (counts["correct_refusal"], unanswerable)}


def find_leaks(golden, chunk_texts):
    leaks = []
    for row in golden:
        q = " ".join(row["question"].lower().split())
        if not q:
            continue
        for chunk_id, text in chunk_texts.items():
            if q in " ".join(text.lower().split()):
                leaks.append((row["id"], chunk_id))
    return leaks


def report_lines(golden, runs, k, judge, grader_name, human_labels=None, judge_labels=None):
    gr = ev.score_groundedness(golden, runs, judge)
    rm = refusal_metrics(golden, runs)
    lines = [f"Settings: K = {k}, grader = {grader_name}"]
    if gr["total"] > 0:
        lo, hi = wilson_interval(gr["supported"], gr["total"])
        lines.append(f"Supported claims: {gr['supported']} of {gr['total']}, "
                     f"95% interval {lo:.3f} to {hi:.3f}")
    else:
        lines.append("Supported claims: 0 of 0, no interval")
    lines.append(f"Refusal precision: {rm['precision'][0]} of {rm['precision'][1]}")
    lines.append(f"Refusal recall: {rm['recall'][0]} of {rm['recall'][1]}")
    if human_labels is not None and judge_labels is not None:
        ja = judge_agreement(human_labels, judge_labels)
        kappa = "undefined" if ja["kappa"] is None else f"{ja['kappa']:.3f}"
        lines.append(f"Judge check: agreement {ja['agreement']} of {ja['n']}, "
                     f"false-pass {ja['false_pass']} of {ja['unsupported']}, kappa {kappa}")
    return lines
```

Expected extra lines for the Harbourside kit with the fake judge (K = 3):

```text
Settings: K = 3, grader = fake-judge
Supported claims: 7 of 9, 95% interval 0.453 to 0.937
Refusal precision: 1 of 1
Refusal recall: 1 of 2
```

**Why it is built this way**

- **Wilson is written out, and clipped.** The normal interval for 7 of 9 runs to 1.049, which is impossible for a share (lab Step 19). Wilson stays inside 0 and 1 by construction; the clip only absorbs a floating point error of about 1e-16 at 0 or 25 of 25 (check P1c). At n = 9 the interval is wide, 0.453 to 0.937. That width is the honest answer to "how good is the grader-scored pipeline?" on 9 claims.
- **McNemar uses only the two discordant counts.** Questions both versions got right or both got wrong carry no information about which version is better, so the function does not take them. The exact test needs no cell layout, which is also why the docs' missing layout does not matter for it. It is symmetric (check P2b). The `min(1.0, ...)` is needed because with equal counts the doubled tail exceeds 1 (check P2e).
- **Kappa fails loudly when it is undefined.** If both raters used one label, `p_e` is 1 and the formula divides by zero. `cohen_kappa` raises. `judge_agreement` turns that into `None`, so a report can say "undefined" and still show the counts. Do not turn it into 1.0 or 0.0: either would be a made-up number.
- **The false-pass count has its own key.** A judge that lets unsupported claims through inflates groundedness. Raw agreement hides it (the always-yes judge in lab Step 21 agrees 9 of 10 times).
- **Citation precision and recall come from `cited_text`, the structural check from the index.** The index only proves the pointer names a gold chunk. `supports` checks the passage against the claim. The range check on `search_result_index` matters because a negative Python index would silently read from the end of the list, and a too-large one would be an `IndexError` far from the cause.
- **Recall counts every block as a claim.** That is the weakness named in the lesson: a block like "Here is the answer:" needs no citation. The function is honest about it by being simple; say how you filter blocks in your report. The definitions are ours, not from the ALCE abstract.
- **Refusal counts are counts.** Missed, correct refusal, false answer and answered are four mutually exclusive outcomes. Refusal precision and recall are returned as pairs so the report can say "1 of 2". The groundedness average already excludes refusals (`score_groundedness`), so adding unanswerable questions cannot lower it by dividing by zero.
- **Leak checks normalise case and spaces.** A pasted question usually differs in spacing. The check still catches only verbatim copies: a paraphrased answer in the corpus would pass it. A blank question is skipped, because the empty string is "inside" every text.
- **`report_lines` returns data.** Printing stays in `__main__`, so tests can read the lines.

**Answers to the Part 2 manual checks**

1. A passed 18 of 25 (0.72). B passed 22 of 25 (0.88). Wilson for A is about 0.52 to 0.86 and for B 0.70 to 0.958 (A's interval is our arithmetic from the formula; B's is lab Step 19's number). The intervals overlap a lot, but overlap is not the test. The discordant counts are 1 (only A) and 5 (only B): n = 6, tail for 0 and 1 is 1 + 6 = 7, p = 2 x 7 / 64 = 0.21875. Not significant at 0.05. You may say "B passed 4 more of these 25 questions", not "B is better". More questions, or a repeat on fresh ones, would be needed.
2. You need the false-pass rate and kappa, not only 18 of 20. Table where the judge looks good: both yes 16, both no 2, human yes and judge no 2, human no and judge yes 0. Agreement 18 of 20, false-pass 0 of 2, kappa: p_o 0.9, judge says yes 16 and no 4, human yes 18 and no 2, so p_e = (18 x 16 + 2 x 4) / 400 = 0.74 and kappa = 0.16 / 0.26 = 0.615. Table where it does not: the judge says yes to every claim: both yes 18, human no and judge yes 2. Agreement 18 of 20 again, false-pass 2 of 2, kappa 0.0. Same raw agreement, opposite quality: the second judge would let every unsupported claim through. Also say that 20 pairs is below the 30 to 50 the lesson asks for, so even the good table is a first look.
3. The precision (and recall) computed from `cited_text` shows it. `in_gold` only checks that the index names a gold chunk: the API guarantees valid pointers, and a valid pointer to a gold chunk can still carry a `cited_text` that says nothing about the claim, or the claim can be about a different gold chunk's fact. The docs do not say the passage supports the claim.
4. For example: "Supported claims 9 of 9 on golden.jsonl (8 rows). The prompt was tuned on all 8 rows, so this is NOT a held-out number." To get a held-out number, set aside a test split (chosen by stratum) before tuning, never look at it while editing the prompt or chunking, and report the held-out count with its own interval. With 8 rows there is almost nothing to hold out, which is a reason to grow the set first. Store the dataset version string next to each number.

### Stretch: a real judge

Keep it in a separate file, so `rag_eval.py` stays free of any model client.

```python
import anthropic


def make_claude_judge(model):
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment

    def judge(claim, context):
        prompt = f"""Is this claim supported by the text below? Use only the text.
        <text>{context}</text>
        <claim>{claim}</claim>
        Answer yes or no. Output only the one word."""
        response = client.messages.create(
            model=model,
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = next(block.text for block in response.content if block.type == "text")
        return raw.strip().lower().startswith("yes")

    return judge
```

This is the lab's grader prompt, wrapped so that it matches the `judge(claim, context)` shape. Use `make_claude_judge("claude-haiku-5-5")` and read the 9 verdicts yourself. If the grader says "yes" to the `g3` loan-period claim, check whether the prompt still says "Use only the text". The model has no way to know that the loan period is meant to be out of scope unless the prompt says so.

---

## Part B — Debug task: the Harbourside evaluation script

Four faults (the fourth was added 2026-11, deepening), independent of each other. Each one changes a different line of the report, so you can fix them in any order. Fault 2 is the one that gives a wrong number with no sign of trouble except that two lines look alike.

### Fault 1 — the grader reply is compared with `== "yes"`

- **Symptom:** Symptom 1, `Supported claims: 0 of 9`.
- **Lesson mistake:** 10 (a grader reply the code cannot parse).
- **Cause:** `is_supported` returns `raw.strip() == "yes"`. The stand-in grader replies `"Yes."` (capital Y, with a full stop), exactly as real models often do. `"Yes."` never equals `"yes"`, so every claim is counted unsupported. The mistake 10 symptom is "almost every claim is marked unsupported", and the cure is to print raw replies. Printing `grader_reply(...)` for `g1` shows `Yes.` at once.
- **Fix:**

```python
def is_supported(raw):
    return raw.strip().lower().startswith("yes")
```

- **Proof:** the line reads `Supported claims: 7 of 9` (the other three faults do not touch it, because the context here is already built from only that question's chunks).
- **Why this is the right fix and not `"yes" in raw`:** a substring test would count a reply such as "Not yes, the text says no" as supported. Normalise case and spaces, then test the start of the reply. Any reply that does not start with "yes" counts as unsupported, the same rule as the lab's `grader.py`. Also keep the "Output only the one word" instruction in a real prompt, so that replies are short.
- **Why it matters:** a parse bug fails toward "unsupported", so it looks like a very bad pipeline and not like a bug in the harness. Print a few raw replies while you develop.

### Fault 2 — precision divides by the number of relevant chunks

- **Symptom:** Symptom 2, identical Recall and Precision lines, and equal per-question values.
- **Lesson mistake:** 3 (mixing up precision and recall).
- **Cause:** in `precision_at_k` the last line is `return hits / len(relevant)`. It is the same denominator as recall. Precision must divide by `k`.
- **Fix:**

```python
def precision_at_k(retrieved, relevant, k):
    hits = sum(1 for c in retrieved[:k] if c in relevant)
    return hits / k
```

- **Proof:** the run gives `Precision@3: 0.278`, and the per-question value for a one-chunk question with the chunk retrieved is 1/3, not 1.
- **Why it was hard to see:** no error is raised and both numbers look plausible. The wrong number is printed silently. A known-answer test is the only reliable defence.

### Fault 3 — MRR is averaged only over the questions that had a hit

- **Symptom:** Symptom 3, `MRR` higher than the hand-worked 0.750.
- **Lesson mistake:** no numbered mistake in section 8 matches exactly. It breaks the convention stated in section 3.7a and the lesson's Part 2 code: a question with no relevant chunk retrieved has RR 0.0 (`return 0.0`) and still counts in the average, and `n` is the number of scored questions.
- **Cause:** in `main`, `if score > 0: rr.append(score)` leaves the missed question (`g4`) out of the list, and the print line divides by `len(rr)`. The sum is 4.5, but it is divided by 5 and not 6: 4.5 / 5 = 0.900 instead of 4.5 / 6 = 0.750. A retriever that misses a question completely is rewarded by dropping that question from the average.
- **Fix:** always append, so `len(rr)` equals the number of scored questions.

```python
        rr.append(reciprocal_rank(retrieved, relevant))
```

  (Dividing by `n` instead of `len(rr)` would also give the right number, but then `rr` would hold a different set of questions from `p` and `r`. Keeping the three lists the same length is cleaner.)

- **Proof:** the line reads `MRR: 0.750`. Recall and precision lines do not move.
- **Why it was hard to see:** nothing crashes, and 0.900 looks like a plausible, even pleasing, number. Recall (0.750) was computed over all 6 questions, so the two numbers disagreed about how many questions there were. Counts beside every number (lesson mistake 11) make this kind of disagreement easy to spot.

### Fault 4 (added 2026-11, deepening) — a normal interval on a tiny sample

- **Symptom:** Symptom 4, `Supported 95% interval: 0.506 to 1.049`.
- **Lesson mistake:** 14 (reporting a score with a poor interval; the normal method runs past 1 at small n).
- **Cause:** the script computes `p_hat +/- 1.96 x sem` with `sem = sqrt(p_hat x (1 - p_hat) / total)`. That is the normal approximation. With 7 of 9, `p_hat` is 0.778, `sem` is 0.1386, and the top is 0.778 + 0.272 = 1.049. A share cannot exceed 1. The method assumes enough observations and a rate away from 0 and 1; 9 claims and 0.78 break both. (Before the Fault 1 fix, `p_hat` is 0 and the interval collapses to `0.000 to 0.000`: a zero-width range that claims perfect certainty, for the same reason.)
- **Fix (statsmodels):**

```python
from statsmodels.stats.proportion import proportion_confint

# inside main(), replacing the normal-interval lines;
# uses the supported and total variables already computed in main()
low, high = proportion_confint(supported, total, alpha=0.05, method="wilson")
print(f"Supported 95% interval: {low:.3f} to {high:.3f}")
```

  Or use `wilson_interval(supported, total)` from the Part 2 reference, which needs no install. Both give `0.453 to 0.937`.
- **Proof:** the line reads `Supported 95% interval: 0.453 to 0.937`, and the other lines do not move.
- **Why it was hard to see:** nothing crashes. The lower end, 0.506, looks plausible, and only a reader who knows a share is capped at 1 sees the top. The honest reading of the fixed line is also less comfortable: with 9 claims the grader-scored pipeline could be anywhere from about 45% to 94% supported. The counts (7 of 9) beside the interval make that visible.
- **Why Wilson and not just clipping the top to 1.0:** clipping hides the symptom but keeps the wrong centre. The Wilson interval shifts toward the middle and is wider on the low side (0.453 against 0.506 here), which is the right behaviour at small n. The statsmodels page names no recommended method; choosing Wilson is our advice.

### Expected output after all four fixes

```text
Settings: K = 3, grader = fake-judge
Dataset: 8 questions scored: 6
Recall@3:    0.750
Precision@3: 0.278
MRR:         0.750
Supported claims: 7 of 9
Supported 95% interval: 0.453 to 0.937
```

### Your own check for fault 2 (the precision divisor)

```python
from buggy_eval import precision_at_k, recall_at_k

retrieved = ["donut", "bagel", "muffin", "croissant"]
relevant = {"donut", "muffin", "scone"}
assert precision_at_k(retrieved, relevant, 4) == 0.5
assert abs(recall_at_k(retrieved, relevant, 4) - 2 / 3) < 1e-9
print("metric checks passed")
```

On the buggy code, precision is 2/3, so the first assertion fails. After the fix it passes. (`buggy_eval.py` only runs `main` under `__main__`, so the import is safe.)

### Your own check for fault 3 (the MRR average)

Put the averaging in a function so it can be tested:

```python
def mean_rr(rr_list):
    return sum(rr_list) / len(rr_list)
```

and have `main` call `mean_rr(rr)`. Then test the case with a miss. Work out the expected value by hand first: one question at rank 1 (RR 1.0) and one that misses (RR 0.0) must average to 0.5.

```python
from buggy_eval import reciprocal_rank, mean_rr

rrs = [reciprocal_rank(["a", "b"], {"a"}), reciprocal_rank(["x", "y"], {"a"})]
assert rrs == [1.0, 0.0]
assert mean_rr(rrs) == 0.5
```

With the buggy loop, the miss is never appended, so the list is `[1.0]` and the mean is 1.0. To test the buggy `main` itself, run it on a two-question dataset with one miss, and read the `MRR` line. The fix makes `rrs` keep the 0.0, so the mean is 0.5.

### Your own check for fault 4 (the interval) (added 2026-11, deepening)

Put the interval in a function so it can be tested:

```python
def supported_interval(supported, total):
    p_hat = supported / total
    sem = (p_hat * (1 - p_hat) / total) ** 0.5
    return p_hat - 1.96 * sem, p_hat + 1.96 * sem      # the buggy version
```

```python
low, high = supported_interval(22, 25)
assert abs(low - 0.700) < 0.001 and abs(high - 0.958) < 0.001
low, high = supported_interval(25, 25)
assert high <= 1.0
assert high - low > 0     # the 25 of 25 interval must not be a single point
print("interval checks passed")
```

On the buggy version, 22 of 25 gives 0.753 to 1.007, so the first assertion fails (lab Step 19 shows the same numbers). For 25 of 25 the buggy `sem` is 0, so `low` and `high` are both 1.0 and the second assertion passes: that is why the 22 of 25 case is the one that catches it, and why the 25 of 25 case needs a second assertion that the interval is not a single point (`high - low > 0`), which the buggy version fails. With `proportion_confint(..., method="wilson")` inside the function, the first assertion passes (0.700 and 0.958), and the 25 of 25 interval has a lower end near 0.867 and an upper end of 1.0.

### Reading the four faults together

All four faults give a plausible report with no error. Fault 1 pushes a number toward "unsupported" (0 of 9), fault 2 makes two numbers look alike, fault 3 pushes a number up, and fault 4 gives a range that is too sure of itself and runs past the limit of the scale. When a harness prints a plausible report, the report is not evidence that it is right. Check each scorer against a hand-worked example, print raw grader replies, and check that every average is over the number of questions you think it is.
