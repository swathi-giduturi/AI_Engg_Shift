Not run by the content team: the kit, check_exercise.py and the expected 45 of 45 were checked by hand, not executed. If a check fails, check your code first, then the docs in resources.md.

# 8.6 Exercise — write an evaluation harness for a library pipeline

**Goal.** Starting from a blank file, write `rag_eval.py`: a reusable module that loads a golden dataset and a pipeline output file, scores retrieval (Precision@K, Recall@K, MRR), scores groundedness claim by claim with a judge you can swap, and produces a report. The lab gave you scripts for one fixed corpus. Here you write the harness itself, with input checks and a judge that is passed in as a function.

**Time:** about 90 to 120 minutes.

**Cost:** none for the required part. The judge is a fake one supplied in the kit, so the whole exercise runs offline with no API key. An optional stretch at the end uses a real model, about 9 short requests with `claude-haiku-5-5`, well under one cent at the prices listed in resources.md.

**Code quality:** learning prototype, not production.

All data is synthetic. No solution is in this file. `solution.md` has a reference, but write your own first.

---

## The situation

A made-up public library, Harbourside, has a small question-answering pipeline. It has been run over 8 test questions, and the results are saved in a file. You were not given the pipeline. You were given its output. Your job is to measure it.

The corpus (5 chunks, K = 3):

| Chunk ID | Text |
|---|---|
| `loans#0` | Members may borrow up to 8 items at once. The loan period is 21 days. |
| `loans#1` | A loan can be renewed twice if nobody has reserved the item. Late fines are 0.25 euros per day. |
| `rooms#0` | Study rooms can be booked up to 14 days ahead. A booking lasts at most 2 hours. |
| `rooms#1` | Rooms are free for members. Guests pay 5.50 euros per hour. |
| `fees#0` | A lost item costs its replacement price plus a 10 euro handling fee. |

---

## Check kit, part 1: the data files

Save these three files in your working folder. Do not edit them. The 8 questions in `golden.jsonl` are a starter set. Manual check 4 has you write more questions of your own, in a separate file.

**`golden.jsonl`**

```json
{"id": "g1", "question": "How many items can a member borrow at once?", "reference_answer": "8 items.", "relevant_chunk_ids": ["loans#0"], "answerable": true}
{"id": "g2", "question": "How many times can a loan be renewed?", "reference_answer": "Twice, if nobody has reserved the item.", "relevant_chunk_ids": ["loans#1"], "answerable": true}
{"id": "g3", "question": "What are the late fines and the loan period?", "reference_answer": "0.25 euros per day, and a 21 day loan period.", "relevant_chunk_ids": ["loans#0", "loans#1"], "answerable": true}
{"id": "g4", "question": "How far ahead can a study room be booked?", "reference_answer": "Up to 14 days ahead.", "relevant_chunk_ids": ["rooms#0"], "answerable": true}
{"id": "g5", "question": "What do guests pay for a study room?", "reference_answer": "5.50 euros per hour.", "relevant_chunk_ids": ["rooms#1"], "answerable": true}
{"id": "g6", "question": "What is the fee for a lost item?", "reference_answer": "The replacement price plus a 10 euro handling fee.", "relevant_chunk_ids": ["fees#0"], "answerable": true}
{"id": "g7", "question": "Does the library lend laptops?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
{"id": "g8", "question": "Is there a cafe in the building?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
```

**`run_output.jsonl`**

```json
{"id": "g1", "retrieved_chunk_ids": ["loans#0", "rooms#0", "fees#0"], "retrieved_texts": ["Members may borrow up to 8 items at once. The loan period is 21 days.", "Study rooms can be booked up to 14 days ahead. A booking lasts at most 2 hours.", "A lost item costs its replacement price plus a 10 euro handling fee."], "answer": "Members may borrow up to 8 items at once. [loans#0]"}
{"id": "g2", "retrieved_chunk_ids": ["loans#0", "loans#1", "rooms#0"], "retrieved_texts": ["Members may borrow up to 8 items at once. The loan period is 21 days.", "A loan can be renewed twice if nobody has reserved the item. Late fines are 0.25 euros per day.", "Study rooms can be booked up to 14 days ahead. A booking lasts at most 2 hours."], "answer": "A loan can be renewed twice if nobody has reserved the item. [loans#1]"}
{"id": "g3", "retrieved_chunk_ids": ["loans#1", "rooms#1", "fees#0"], "retrieved_texts": ["A loan can be renewed twice if nobody has reserved the item. Late fines are 0.25 euros per day.", "Rooms are free for members. Guests pay 5.50 euros per hour.", "A lost item costs its replacement price plus a 10 euro handling fee."], "answer": "Late fines are 0.25 euros per day. The loan period is 21 days."}
{"id": "g4", "retrieved_chunk_ids": ["rooms#1", "fees#0", "loans#0"], "retrieved_texts": ["Rooms are free for members. Guests pay 5.50 euros per hour.", "A lost item costs its replacement price plus a 10 euro handling fee.", "Members may borrow up to 8 items at once. The loan period is 21 days."], "answer": "Guests pay 5.50 euros per hour."}
{"id": "g5", "retrieved_chunk_ids": ["rooms#1", "rooms#0", "loans#0"], "retrieved_texts": ["Rooms are free for members. Guests pay 5.50 euros per hour.", "Study rooms can be booked up to 14 days ahead. A booking lasts at most 2 hours.", "Members may borrow up to 8 items at once. The loan period is 21 days."], "answer": "Guests pay 5.50 euros per hour. Rooms are free for members."}
{"id": "g6", "retrieved_chunk_ids": ["fees#0", "loans#1", "rooms#1"], "retrieved_texts": ["A lost item costs its replacement price plus a 10 euro handling fee.", "A loan can be renewed twice if nobody has reserved the item. Late fines are 0.25 euros per day.", "Rooms are free for members. Guests pay 5.50 euros per hour."], "answer": "A lost item costs its replacement price plus a 10 euro handling fee. [fees#0]"}
{"id": "g7", "retrieved_chunk_ids": ["loans#0", "rooms#0", "fees#0"], "retrieved_texts": ["Members may borrow up to 8 items at once. The loan period is 21 days.", "Study rooms can be booked up to 14 days ahead. A booking lasts at most 2 hours.", "A lost item costs its replacement price plus a 10 euro handling fee."], "answer": "I don't know."}
{"id": "g8", "retrieved_chunk_ids": ["rooms#0", "loans#0", "fees#0"], "retrieved_texts": ["Study rooms can be booked up to 14 days ahead. A booking lasts at most 2 hours.", "Members may borrow up to 8 items at once. The loan period is 21 days.", "A lost item costs its replacement price plus a 10 euro handling fee."], "answer": "Yes, there is a cafe on the ground floor."}
```

**`fake_judge.py`**

```python
def fake_judge(claim, context):
    """Offline stand-in for a model grader. Supported if the claim text appears in the context."""
    return claim.strip().lower() in context.lower()
```

The fake judge only works when claims are clean sentences. That is deliberate: your claim splitter must hand it clean sentences.

---

## Requirements

Write everything in `rag_eval.py`, using only the Python standard library (`json`, `re`). Use exactly these function names and field names, so the check script in part 2 can call them.

**R1. Loading and validating**

- `load_golden(path)` returns the list of rows. It raises `ValueError` with a message that names the line and the problem when: a required field is missing (`id`, `question`, `reference_answer`, `relevant_chunk_ids`, `answerable`), an `id` is duplicated, an answerable question has no relevant chunk IDs, or an unanswerable question has some.
- `load_runs(path)` returns a dictionary from question `id` to the row.

**R2. Retrieval measures**

- `precision_at_k(retrieved, relevant, k)`, `recall_at_k(retrieved, relevant, k)` and `reciprocal_rank(retrieved, relevant)`, with `relevant` a set.
- Ranks start at 1. A question with no relevant chunk in the list gets a reciprocal rank of 0.0.
- `k` below 1 raises `ValueError`. `recall_at_k` with an empty `relevant` set raises `ValueError` with a clear message (it would divide by zero otherwise).

**R3. Scoring retrieval over the dataset**

- `score_retrieval(golden, runs, k)` returns a dictionary with keys `n`, `precision`, `recall`, `mrr` (the averages) and `per_question` (a dictionary from id to a dictionary with keys `precision`, `recall`, `rr`).
- Only answerable questions are scored. `n` is how many were scored.
- If an answerable question has no entry in `runs`, raise `ValueError` that names the question. If nothing is answerable, raise `ValueError`.

**R4. Claims and refusals**

- `split_claims(answer)` returns a list of claim strings. It removes bracketed citation markers such as `[loans#0]`. It splits only at a sentence end (`.`, `!` or `?`) followed by whitespace, so `0.25` and `5.50` stay whole. An empty answer gives `[]`.
- `is_refusal(answer)` is true when the answer starts with "I don't know" (ignore case and surrounding spaces).

**R5. Groundedness**

- `score_groundedness(golden, runs, judge)` where `judge(claim, context)` returns true or false. It is passed in, so the core code never imports a model client.
- For each question whose answer is not a refusal: split it into claims, join only that question's `retrieved_texts` with a blank line between them as the context, and call the judge once per claim.
- Return a dictionary with `supported` and `total` (counts over all graded claims), `per_question` (id to a `(supported, total)` tuple) and `refused` (the list of ids whose answers were refusals).
- The judge is never called for a refusal.

**R6. Reading the two numbers together**

- `refusal_summary(golden, runs)` returns `(refused, total)` over the unanswerable questions: how many the pipeline refused, and how many there were.
- `grounded_but_missed(golden, retrieval, grounding)` takes the results of R3 and R5 and returns the ids of answerable questions where recall is 0, the answer was not a refusal, and every claim was supported. These are answers that are faithful to the wrong text.

**R7. The report**

- `build_report(golden, runs, k, judge, grader_name)` returns one string with, at least: a settings line with `K = <k>` and the grader name; a dataset line with the numbers of answerable and unanswerable questions; the lines `Recall@<k>:`, `Precision@<k>:` and `MRR:` each followed by the value to 3 decimal places; a groundedness line in the form `Supported claims: <n> of <total>`; a line `Unanswerable questions: refused <n> of <m>`; and a line naming the ids from `grounded_but_missed`, or saying there are none.
- Retrieval and groundedness are on separate lines. There is no single combined score.

## Constraints

- No third-party packages. No model client import in `rag_eval.py`.
- No API key, no secret and no real data anywhere in your files.
- Do not rename the dataset fields. Topics 8.7 and 8.8 will read this format.
- Retrieval scoring must call no judge.
- Do not use `str.split(".")` to find claims.
- Keep each function short and single-purpose. The scoring functions must not print. Only a `__main__` block may print.
- `python rag_eval.py golden.jsonl run_output.jsonl` should print the report, using K = 3 and the fake judge. Put the fake judge import inside the `__main__` block only.

---

## Check kit, part 2: the check script

Save as `check_exercise.py` in the same folder. **Read it only after you have written your first draft**, because some checks reveal edge cases.

```python
import json
import re
import tempfile
from pathlib import Path

import rag_eval as ev
from fake_judge import fake_judge

results = []

def check(name, condition):
    results.append(bool(condition))
    print(("PASS " if condition else "FAIL ") + name)

def raises_value_error(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return True
    except Exception:
        return False
    return False

def near(a, b):
    return abs(a - b) < 0.0005

# 1. Metrics against worked examples
r4 = ["c1", "c3", "c9", "c7"]
check("1a precision hand example", ev.precision_at_k(r4, {"c3", "c7"}, 4) == 0.5)
check("1b recall hand example", ev.recall_at_k(r4, {"c3", "c7"}, 4) == 1.0)
check("1c reciprocal rank hand example", ev.reciprocal_rank(r4, {"c3", "c7"}) == 0.5)
pastry = ["donut", "bagel", "muffin", "croissant"]
check("1d pastry precision", ev.precision_at_k(pastry, {"donut", "muffin", "scone"}, 4) == 0.5)
check("1e pastry recall", near(ev.recall_at_k(pastry, {"donut", "muffin", "scone"}, 4), 0.667))
check("1f no hit gives RR 0.0", ev.reciprocal_rank(["x"], {"a"}) == 0.0)
check("1g k below 1 rejected", raises_value_error(ev.precision_at_k, ["a"], {"a"}, 0))
check("1h empty relevant rejected in recall", raises_value_error(ev.recall_at_k, ["a"], set(), 3))

# 2. Loading and validation
golden = ev.load_golden("golden.jsonl")
runs = ev.load_runs("run_output.jsonl")
check("2a golden loads 8 rows", len(golden) == 8)
check("2b runs keyed by id", set(runs) == {f"g{i}" for i in range(1, 9)})

def write_and_load(rows):
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / "g.jsonl"
        p.write_text("\n".join(json.dumps(r) for r in rows) + "\n")
        return raises_value_error(ev.load_golden, str(p))

base = {"id": "x1", "question": "q", "reference_answer": "a",
        "relevant_chunk_ids": ["c1"], "answerable": True}
check("2c missing field rejected", write_and_load([{k: v for k, v in base.items() if k != "question"}]))
check("2d duplicate id rejected", write_and_load([base, dict(base)]))
check("2e answerable with no chunks rejected", write_and_load([dict(base, relevant_chunk_ids=[])]))
check("2f unanswerable with chunks rejected", write_and_load([dict(base, answerable=False)]))

# 3. Retrieval scoring
ret = ev.score_retrieval(golden, runs, 3)
check("3a n is 6 (answerable only)", ret["n"] == 6)
check("3b precision 0.278", near(ret["precision"], 0.2778))
check("3c recall 0.750", near(ret["recall"], 0.75))
check("3d mrr 0.750", near(ret["mrr"], 0.75))
check("3e g3 recall is 0.5", near(ret["per_question"]["g3"]["recall"], 0.5))
check("3f g2 reciprocal rank is 0.5", near(ret["per_question"]["g2"]["rr"], 0.5))
check("3g g4 missed entirely", ret["per_question"]["g4"]["rr"] == 0.0)
check("3h unanswerable not in per_question", "g7" not in ret["per_question"])
runs_missing = {k: v for k, v in runs.items() if k != "g1"}
check("3i missing run rejected", raises_value_error(ev.score_retrieval, golden, runs_missing, 3))

# 4. Claims and refusals
check("4a decimals stay whole",
      ev.split_claims("The fee is 2.5 euros. It is due on day 3. [x#1]")
      == ["The fee is 2.5 euros.", "It is due on day 3."])
check("4b marker removed", ev.split_claims("Members may borrow up to 8 items at once. [loans#0]")
      == ["Members may borrow up to 8 items at once."])
check("4c empty answer", ev.split_claims("") == [])
check("4d refusal detected", ev.is_refusal("  I don't know.") and not ev.is_refusal("Yes, there is a cafe."))

# 5. Groundedness, with a spy judge
calls = []
def spy(claim, context):
    calls.append((claim, context))
    return fake_judge(claim, context)

gr = ev.score_groundedness(golden, runs, spy)
check("5a supported 7 of 9", gr["supported"] == 7 and gr["total"] == 9)
check("5b judge called once per claim, none for refusals", len(calls) == 9)
check("5c refused list is g7", gr["refused"] == ["g7"])
check("5d g3 is (1, 2)", tuple(gr["per_question"]["g3"]) == (1, 2))
loan_claim_contexts = [c for cl, c in calls if cl == "The loan period is 21 days."]
check("5e context is only that question's chunks",
      len(loan_claim_contexts) == 1 and "21 days" not in loan_claim_contexts[0])

# 6. Reading the numbers together
check("6a refusal summary is (1, 2)", tuple(ev.refusal_summary(golden, runs)) == (1, 2))
check("6b grounded but missed is g4", ev.grounded_but_missed(golden, ret, gr) == ["g4"])

# 7. Report
rep = ev.build_report(golden, runs, 3, fake_judge, "fake-judge")
check("7a settings", "K = 3" in rep and "fake-judge" in rep)
check("7b recall line", re.search(r"Recall@3:\s+0\.750", rep))
check("7c precision line", re.search(r"Precision@3:\s+0\.278", rep))
check("7d mrr line", re.search(r"MRR:\s+0\.750", rep))
check("7e groundedness counts", "Supported claims: 7 of 9" in rep)
check("7f refusals", "refused 1 of 2" in rep)
check("7g names the suspect id", "g4" in rep)
check("7h dataset counts", "6 answerable" in rep and "2 unanswerable" in rep)

# 8. Hygiene
src = Path("rag_eval.py").read_text()
check("8a no model client import", "import anthropic" not in src and "from anthropic" not in src)
check("8b no key-like text", "sk-ant" not in src)
check("8c no split on a full stop", 'split(".")' not in src and "split('.')" not in src)

print(f"\n{sum(results)} of {len(results)} checks passed")
```

Run it with `python check_exercise.py`.

**What you should see when finished:** every line starts with `PASS`, and the last line is `45 of 45 checks passed`. (If your count differs from 45, count the `check(` calls: the script is the authority, not this number.)

---

## Manual checks

Checks 1 to 3 use the kit. Check 4 is where you write your own data.

1. Run `python rag_eval.py golden.jsonl run_output.jsonl`. Read the report. In two sentences, say why `g4` and `g8` are different kinds of failure, and which number exposes each.
2. Look at `g3`. The answer says "The loan period is 21 days." That is true in the real corpus, and the judge marks it unsupported. Explain in one sentence why that is the right verdict for a groundedness score.
3. Change one line in `run_output.jsonl` so that `g1` retrieves `["rooms#0", "fees#0", "loans#0"]`. Re-run. Which of the three retrieval numbers changes, and which do not? Undo the edit.
4. **Write your own questions (required).** Create `golden_extra.jsonl` with at least 4 new rows (ids `g9` to `g12`) in the same five-field format, for the Harbourside corpus in the table above. Read the five chunks and label by chunk ID yourself. Include at least one question that needs two chunks, at least one unanswerable question, and at least one answerable question about a fact the 8 starter questions did not ask about. Then:
   - Write a function `unknown_chunk_ids(golden, known_ids)` in `rag_eval.py` that returns a list of `(question id, chunk id)` pairs whose chunk ID is not in the corpus. It must not print. Its `known_ids` is the set of the 5 IDs in the table.
   - Join the two files (for example `cat golden.jsonl golden_extra.jsonl > golden_all.jsonl`). `ev.load_golden("golden_all.jsonl")` must not raise, and `unknown_chunk_ids` must return `[]`.
   - Break one label on purpose (for example `loans#7`) and confirm that `unknown_chunk_ids` reports it. Undo the edit.
   - For your two-chunk question, invent a pipeline result that retrieves only one of its two chunks plus two irrelevant ones. Work out Precision@3, Recall@3 and the reciprocal rank on paper, then confirm that your functions agree.

## Part 2 — can you trust the numbers? (added 2026-11, deepening)

Part 1 gave you numbers. Part 2 gives you the tools to say how far to trust them. It is a second module, `rag_trust.py`, built from a blank file. It uses the Harbourside kit from Part 1 and needs no model, no key and no cost. Time: about 60 to 90 minutes. Code quality: learning prototype.

**Constraints for Part 2**

- Standard library only (`math`, `collections`, `json`, `re`). No `statsmodels`, `scipy`, `numpy` or `sklearn` in `rag_trust.py`: the point is to write the formulas yourself. (You may use those libraries in a separate scratch file to cross-check your results, as in lab Steps 19 to 21.)
- `rag_trust.py` may import from your own `rag_eval.py` (`is_refusal` for `refusal_metrics`, `score_groundedness` for `report_lines`) and from nothing else outside the standard library.
- No printing outside a `__main__` block. Bad input raises `ValueError`.
- Do not add or rename fields in the golden format.

**P1. `wilson_interval(successes, n, z=1.96)`** returns `(low, high)`. The Wilson score interval, a standard formula given here because the lesson names the method but not the formula: with `p = successes / n`,

- `denom = 1 + z*z / n`
- `center = (p + z*z / (2*n)) / denom`
- `half = z * sqrt(p*(1-p)/n + z*z / (4*n*n)) / denom`
- the interval is `center - half` to `center + half`, clipped to 0 and 1.

`n` must be positive, and `successes` must be between 0 and `n`.

**P2. `mcnemar_exact_p(only_a, only_b)`** takes the two discordant counts (questions only A got right, questions only B got right) and returns the exact two-sided p-value: `min(1.0, 2 * P(X <= min(only_a, only_b)))`, where X is binomial with `n = only_a + only_b` and probability 0.5. If both are 0, return 1.0. Counts must not be negative. (Use `math.comb`. Check by hand first: 1 and 7 should give 2 x 9/256.)

**P3. `cohen_kappa(y1, y2)`** returns kappa = (p_o - p_e) / (1 - p_e) for two equal-length label lists with any labels. `p_o` is the share of positions where the labels match. `p_e` is the sum over labels of (count in y1 x count in y2), divided by `n * n`. Raise `ValueError` for unequal lengths or empty lists. When `p_e` is 1 (both raters used one single label, the same one), kappa is undefined: raise `ValueError`.

**P4. `judge_agreement(human, judge)`** takes two lists of 0 and 1 (1 = supported) and returns a dictionary with `agreement` (count of matches), `n`, `false_pass` (human 0, judge 1), `false_fail` (human 1, judge 0), `unsupported` (count of human 0) and `kappa`. `kappa` is `None` when it is undefined. Unequal lengths raise `ValueError`.

**P5. `citation_scores(blocks, chunk_ids, gold_ids, supports)`** where `blocks` is a list of `{"text": str, "citations": [{"search_result_index": int, "cited_text": str}, ...]}`, `chunk_ids` lists your chunk IDs in the order the search results were sent, `gold_ids` is a set, and `supports(claim, cited_text)` returns true or false. Return a dictionary with `emitted` (all citations), `in_gold` (citations whose chunk is in `gold_ids`), `citation_precision` (citations that `supports` accepts, divided by `emitted`) and `citation_recall` (blocks with at least one accepted citation, divided by the number of blocks). The two ratios are `None` when their denominator is 0. A `search_result_index` outside `0 .. len(chunk_ids) - 1` (negative values included) raises `ValueError` that names the index.

**P6. `refusal_metrics(golden, runs)`** returns a dictionary: counts under `answered`, `missed`, `correct_refusal` and `false_answer`, plus `precision` and `recall` as `(numerator, denominator)` tuples. Refusal precision is correct refusals over all refusals. Refusal recall is correct refusals over unanswerable questions. A question missing from `runs` raises `ValueError`. Use `is_refusal` from `rag_eval.py`.

**P7. `find_leaks(golden, chunk_texts)`** where `chunk_texts` is a dictionary from chunk ID to text. Return a list of `(question id, chunk id)` pairs where the question text appears inside the chunk text, ignoring case and extra whitespace. A question that is empty after trimming is skipped.

**P8. `report_lines(golden, runs, k, judge, grader_name, human_labels=None, judge_labels=None)`**: add to your Part 1 report a short block built from the functions above. It returns a list of strings, and does not print. It must include: the Wilson interval for supported claims (`Supported claims: <n> of <total>, 95% interval <low> to <high>`, 3 decimals); the refusal counts (`Refusal precision: <n> of <m>`, `Refusal recall: <n> of <m>`); and, only when both label lists are given, a line `Judge check: agreement <n> of <N>, false-pass <f> of <u>, kappa <value or undefined>`. Use `score_groundedness` from `rag_eval.py` for the counts.

### Check script for Part 2

Save as `check_trust.py` next to `rag_trust.py`, `rag_eval.py`, `fake_judge.py`, `golden.jsonl` and `run_output.jsonl`. Read it after your first draft.

```python
import re
from pathlib import Path

import rag_eval as ev
import rag_trust as tr
from fake_judge import fake_judge

results = []

def check(name, condition):
    results.append(bool(condition))
    print(("PASS " if condition else "FAIL ") + name)

def raises_value_error(fn, *args):
    try:
        fn(*args)
    except ValueError:
        return True
    except Exception:
        return False
    return False

def near(a, b, tol=0.001):
    return abs(a - b) < tol

# P1 Wilson
lo, hi = tr.wilson_interval(22, 25)
check("P1a 22 of 25", near(lo, 0.700) and near(hi, 0.958))
lo, hi = tr.wilson_interval(0, 10)
check("P1b zero successes: low is 0, high is about 0.278", near(lo, 0.0) and near(hi, 0.278))
lo, hi = tr.wilson_interval(25, 25)
check("P1c all successes stays inside 0..1", lo >= 0.0 and hi <= 1.0)
lo, hi = tr.wilson_interval(7, 9)
check("P1d 7 of 9", near(lo, 0.453) and near(hi, 0.937))
check("P1e bad input rejected", raises_value_error(tr.wilson_interval, 3, 0)
      and raises_value_error(tr.wilson_interval, 30, 25))

# P2 McNemar
check("P2a 1 and 7", near(tr.mcnemar_exact_p(1, 7), 0.0703125, 1e-9))
check("P2b symmetric", near(tr.mcnemar_exact_p(7, 1), tr.mcnemar_exact_p(1, 7), 1e-12))
check("P2c no discordant pairs", tr.mcnemar_exact_p(0, 0) == 1.0)
check("P2d 0 and 10", near(tr.mcnemar_exact_p(0, 10), 0.001953125, 1e-9))
check("P2e capped at 1", tr.mcnemar_exact_p(3, 3) == 1.0)
check("P2f negative rejected", raises_value_error(tr.mcnemar_exact_p, -1, 3))

# P3 kappa
y1 = ["negative", "positive", "negative", "neutral", "positive"]
y2 = ["negative", "positive", "negative", "neutral", "negative"]
check("P3a docs example 0.6875", near(tr.cohen_kappa(y1, y2), 0.6875, 1e-9))
check("P3b perfect agreement", near(tr.cohen_kappa([1, 0, 1, 0], [1, 0, 1, 0]), 1.0, 1e-9))
check("P3c always-yes judge gives 0", near(tr.cohen_kappa([1] * 9 + [0], [1] * 10), 0.0, 1e-9))
check("P3d one label only is undefined", raises_value_error(tr.cohen_kappa, [1, 1], [1, 1]))
check("P3e unequal lengths", raises_value_error(tr.cohen_kappa, [1, 0], [1]))

# P4 judge agreement
human = [1, 1, 0, 1, 0, 1, 1, 0, 1, 1]
judge = [1, 1, 1, 1, 0, 1, 1, 0, 1, 1]
ja = tr.judge_agreement(human, judge)
check("P4a counts", ja["agreement"] == 9 and ja["n"] == 10 and ja["false_pass"] == 1
      and ja["false_fail"] == 0 and ja["unsupported"] == 3)
check("P4b kappa 0.737", near(ja["kappa"], 0.737))
check("P4c kappa None when undefined", tr.judge_agreement([1, 1], [1, 1])["kappa"] is None)
check("P4d unequal lengths", raises_value_error(tr.judge_agreement, [1], [1, 0]))

# P5 citations
chunk_ids = ["loans#0", "loans#1", "rooms#0"]
gold = {"loans#0", "loans#1"}
blocks = [
    {"text": "Members may borrow up to 8 items.",
     "citations": [{"search_result_index": 0, "cited_text": "Members may borrow up to 8 items at once."}]},
    {"text": "A loan can be renewed twice.",
     "citations": [{"search_result_index": 1, "cited_text": "A loan can be renewed twice if nobody has reserved the item."},
                   {"search_result_index": 2, "cited_text": "Study rooms can be booked up to 14 days ahead."}]},
    {"text": "Late fines are 0.25 euros per day.", "citations": []},
    {"text": "Guests pay 5.50 euros per hour.", "citations": []},
]
def contains(claim, text):
    return claim.rstrip(".").lower() in text.lower()
cs = tr.citation_scores(blocks, chunk_ids, gold, contains)
check("P5a emitted and in_gold", cs["emitted"] == 3 and cs["in_gold"] == 2)
check("P5b precision 2 of 3", near(cs["citation_precision"], 2 / 3))
check("P5c recall 2 of 4", near(cs["citation_recall"], 0.5))
empty = tr.citation_scores([], chunk_ids, gold, contains)
check("P5d empty gives None", empty["citation_precision"] is None and empty["citation_recall"] is None)
no_cites = tr.citation_scores([{"text": "x", "citations": []}], chunk_ids, gold, contains)
check("P5e no citations: precision None, recall 0", no_cites["citation_precision"] is None
      and no_cites["citation_recall"] == 0.0)
bad = [{"text": "x", "citations": [{"search_result_index": 3, "cited_text": "x"}]}]
neg = [{"text": "x", "citations": [{"search_result_index": -1, "cited_text": "x"}]}]
check("P5f index too large rejected", raises_value_error(tr.citation_scores, bad, chunk_ids, gold, contains))
check("P5g negative index rejected", raises_value_error(tr.citation_scores, neg, chunk_ids, gold, contains))

# P6 refusals
golden = ev.load_golden("golden.jsonl")
runs = ev.load_runs("run_output.jsonl")
rm = tr.refusal_metrics(golden, runs)
check("P6a counts", rm["answered"] == 6 and rm["missed"] == 0
      and rm["correct_refusal"] == 1 and rm["false_answer"] == 1)
check("P6b precision and recall", tuple(rm["precision"]) == (1, 1) and tuple(rm["recall"]) == (1, 2))
runs2 = {k: dict(v) for k, v in runs.items()}
runs2["g1"]["answer"] = "I don't know."
rm2 = tr.refusal_metrics(golden, runs2)
check("P6c a refused answerable question is a miss", rm2["missed"] == 1 and rm2["answered"] == 5
      and tuple(rm2["precision"]) == (1, 2) and tuple(rm2["recall"]) == (1, 2))
runs3 = {k: v for k, v in runs.items() if k != "g2"}
check("P6d missing run rejected", raises_value_error(tr.refusal_metrics, golden, runs3))

# P7 leakage
texts = {"loans#0": "Members may borrow up to 8 items at once. The loan period is 21 days."}
check("P7a clean corpus", tr.find_leaks(golden, texts) == [])
texts["faq#0"] = "Q:  does the   LIBRARY lend laptops?  A: No."
check("P7b leak found, case and spaces ignored", tr.find_leaks(golden, texts) == [("g7", "faq#0")])
blank = [{"id": "z", "question": "   ", "reference_answer": "a", "relevant_chunk_ids": [], "answerable": False}]
check("P7c blank question skipped", tr.find_leaks(blank, texts) == [])

# P8 report block
lines = tr.report_lines(golden, runs, 3, fake_judge, "fake-judge")
text = "\n".join(lines)
check("P8a returns a list of strings", isinstance(lines, list) and all(isinstance(x, str) for x in lines))
check("P8b supported with interval", re.search(r"Supported claims: 7 of 9, 95% interval 0\.453 to 0\.937", text))
check("P8c refusal lines", "Refusal precision: 1 of 1" in text and "Refusal recall: 1 of 2" in text)
check("P8d no judge line without labels", "Judge check" not in text)
lines2 = tr.report_lines(golden, runs, 3, fake_judge, "fake-judge", human, judge)
check("P8e judge line with labels", "Judge check: agreement 9 of 10, false-pass 1 of 3, kappa 0.737" in "\n".join(lines2))

# Hygiene
src = Path("rag_trust.py").read_text()
check("H1 standard library only", not any(w in src for w in ("statsmodels", "scipy", "numpy", "sklearn", "anthropic")))
check("H2 no key-like text", "sk-ant" not in src)

print(f"\n{sum(results)} of {len(results)} checks passed")
```

Run `python check_trust.py`. The last line is the authority on the count.

### Manual checks for Part 2

1. Pipeline A passed 18 of 25 questions and pipeline B passed 22 of 25 on the same questions. A got 1 right that B got wrong, and B got 5 right that A got wrong. Use your functions: give the Wilson interval for each pipeline and the McNemar p-value, and write two sentences on whether you may say "B is better". Work the p-value out on paper first.
2. A colleague's judge agrees with your hand labels on 18 of 20 claims. You labelled 18 claims "supported". Say what else you need before you accept the judge, and compute it from a confusion table you invent that fits those totals. Show a table where the judge looks good and one where it does not, with the same 18 of 20.
3. Your pipeline's citations all point at valid chunks, and `in_gold` equals `emitted`. Your hand check of `cited_text` says some do not support their claims. Which of your two numbers shows it, and why does the structural check not?
4. You tune your prompt on all 8 rows of `golden.jsonl`, and the supported claims go from 7 of 9 to 9 of 9. Write the line you would put in the report so nobody mistakes it for a held-out result. Then say what you would do to get a held-out number.

## Stretch (optional, small cost)

Write `make_claude_judge(model)` in a **separate file** (`claude_judge.py`) that returns a `judge(claim, context)` function using the lab's grader prompt and the lesson's `client.messages.create` pattern, with the key read from the environment by `anthropic.Anthropic()`. Use a model other than the one that wrote the answers (the answers in this kit were hand-written, so any listed model is fine). Run `build_report` with it. Then say how many of the 9 verdicts you agree with, by reading them.

**Done when:** all checks pass, the four manual checks are answered in writing (check 4 with your own `golden_extra.jsonl`), Part 2's `check_trust.py` passes and its four manual checks are answered in writing (added 2026-11, deepening), and you have graded yourself with `rubric.md`.
