Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.6 Guided lab — a golden dataset, retrieval numbers, groundedness numbers

**What you build:** a golden dataset for the Northwind policy pipeline from 8.5, a retrieval scorer (Precision@K, Recall@K, MRR), a claim-by-claim groundedness grader, and a short report. You also break each part on purpose so you recognise the failure later. Keep `golden.jsonl`: topics 8.7 and 8.8 reuse it, so do not rename its fields.

**Time:** about 120 to 150 minutes for Steps 0 to 17, plus about 60 to 80 minutes for Steps 18 to 27 (added 2026-11, deepening).

**Code quality:** learning prototype, not production.

**Cost, read this first.**

- Steps 1 to 10 run locally. No model, no API key, no cost.
- Steps 11 to 14 call the Claude API, which costs money. One pass over the groundedness grader makes 10 short requests (one per claim): a few hundred input tokens each and a handful of output tokens. Step 14 runs it a second time, so about 23 requests in total including Step 11's 3 test calls. The grader is `claude-haiku-5-5`, listed in resources.md from $0.10 per million input tokens and $0.50 per million output tokens. At those listed prices the whole lab should cost well under one cent. Prices are from the models overview page; the pricing page itself was not opened, so check your usage page.
- Step 15 (write your own questions and score them) is required and costs nothing. It uses a small keyword retriever, no model.
- **No-key route.** Do Steps 1 to 10, skip Steps 11 and 12, then do Step 12b (it prints the 10 numbered claims with their chunk text, no model needed) and hand-check them as described in Step 14. Your own yes/no count replaces the grader count in the Step 16 report. You still get the retrieval half and learn the groundedness formula.
- Step 16's own-pipeline part (optional) uses your own 8.5 pipeline and costs a few more short requests.
- (added 2026-11, deepening) Steps 18 to 27 run locally with synthetic numbers. No model, no API key, no cost. They need `pip install statsmodels scipy numpy scikit-learn` (Step 18). Only the optional Step 24b calls the model: 2 short requests, a small fraction of a cent at the listed Haiku price.

All data is synthetic. Never put an API key in a file.

---

## Step 0 — Setup

**Do this**

1. Check your Python version, then check it against the Requires-Python line on the PyPI `anthropic` page, which resources.md section 2 lists as >=3.10 (checked 2026-11-26).

   ```bash
   python3 --version
   ```

2. Make a folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the one package the grader needs. The retrieval half needs nothing.

   ```bash
   pip install anthropic
   ```

4. For Step 11 and later, set `ANTHROPIC_API_KEY` in your shell, as in topics 1.6 and 2.1. Then confirm Python sees it without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version that meets the requirement on the package page, a finished install, and `key set` (or `key MISSING` if you are on the no-key route, which is fine).

**Why:** `anthropic.Anthropic()` reads the key from the environment, so no file in this lab needs it.

**If the model ID fails.** The lab uses `claude-haiku-5-5` (resources.md section 2). If the API says the model is unknown, pick a current ID from the models overview page and change the `GRADER_MODEL` line.

**Fallback for 8.5.** This lab does not need your 8.5 code. Steps 1 and 4 give you the 8.5 chunks and a ready pipeline output file. The chunk IDs follow the 8.5 lab (`<file>#<n>`, chunk size 30 words, overlap 5). Step 16 shows how to repeat the work on your own pipeline.

---

## Step 1 — The chunks you are labelling

**Do this.** Create `chunks.jsonl` with these 6 lines. (JSONL means one JSON object per line.) These are the chunks that the 8.5 chunker (`size=30, overlap=5`) makes from the three Northwind documents.

```json
{"id": "leave-policy.md#0", "text": "Northwind leave policy. Full-time staff at Northwind get 24 days of paid leave each year. A leave request must reach the line manager at least 10 working days before the"}
{"id": "leave-policy.md#1", "text": "10 working days before the first day off. Up to 5 unused days carry over into the next year. Carried-over days expire on 31 March."}
{"id": "expenses-policy.md#0", "text": "Northwind expenses policy. Staff claim travel costs through the Ledgerly tool within 30 days of the trip. Any single claim above 200 euros needs a receipt and approval from the"}
{"id": "expenses-policy.md#1", "text": "receipt and approval from the finance lead. Meals on a travel day are paid back up to 45 euros per day."}
{"id": "remote-work-policy.md#0", "text": "Northwind remote work policy. Staff may work from home up to 3 days each week. Tuesday is the shared office day for every team. A one-off home office grant of"}
{"id": "remote-work-policy.md#1", "text": "one-off home office grant of 300 euros is paid after the probation period ends."}
```

If you still have your 8.5 `rag_lab.py`, you can compare: its Step 1 printout should show the same text for each chunk.

**You should see:** nothing yet. This is a data file.

**Why:** a golden dataset labels chunks by ID, so you must be able to see which chunk each ID names. Read the six lines. Note that a fact can be cut across two chunks: "above 200 euros" is in `expenses-policy.md#0`, and "finance lead" is only in `expenses-policy.md#1`.

---

## Step 2 — Write the golden dataset

**Do this.** Create `golden.jsonl` as a starter set of 8 questions. You label part of it yourself.

First, the labelling method, worked on three questions. For each question, read `chunks.jsonl` and find the chunk or chunks whose text contains the facts the reference answer needs. Write their IDs.

- `q01` needs "24 days". That text is in `leave-policy.md#0`. One chunk.
- `q02` needs "5 unused days" and "31 March". Both sit in `leave-policy.md#1`. One chunk.
- `q03` needs "above 200 euros" (in `expenses-policy.md#0`) and "finance lead" (only in `expenses-policy.md#1`). Two chunks, because the fact was cut across a chunk boundary.

Type the file below. In `q04`, `q05` and `q06` the label list is left empty (`[]`). **You fill in `relevant_chunk_ids` for those three** by reading the chunks. The empty list is deliberate: if you forget one, Step 3 will tell you.

```json
{"id": "q01", "question": "How many days of paid leave do full-time staff get?", "reference_answer": "24 days per year.", "relevant_chunk_ids": ["leave-policy.md#0"], "answerable": true}
{"id": "q02", "question": "How many unused days can I carry over, and when do they expire?", "reference_answer": "Up to 5 days carry over and expire on 31 March.", "relevant_chunk_ids": ["leave-policy.md#1"], "answerable": true}
{"id": "q03", "question": "Who must approve a claim above 200 euros?", "reference_answer": "The finance lead, and the claim needs a receipt.", "relevant_chunk_ids": ["expenses-policy.md#0", "expenses-policy.md#1"], "answerable": true}
{"id": "q04", "question": "How much are meals on a travel day paid back?", "reference_answer": "Up to 45 euros per day.", "relevant_chunk_ids": [], "answerable": true}
{"id": "q05", "question": "How many days a week may staff work from home?", "reference_answer": "Up to 3 days each week.", "relevant_chunk_ids": [], "answerable": true}
{"id": "q06", "question": "How much is the home office grant?", "reference_answer": "300 euros, paid after the probation period ends.", "relevant_chunk_ids": [], "answerable": true}
{"id": "q07", "question": "What is the office dress code?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
{"id": "q08", "question": "What is the company policy on pet insurance?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
```

Make sure the file ends with a newline after the last line.

**You should see:** nothing yet.

**Check your labels.** Write your three answers down first, then compare. `q04` is `["expenses-policy.md#1"]` (the 45 euro meal rate is in the second expenses chunk). `q05` is `["remote-work-policy.md#0"]` ("up to 3 days each week"). `q06` is `["remote-work-policy.md#1"]` (the 300 euro grant and the probation condition are both there). If yours differ, reread the chunk text and decide which of you is right. Then put the correct IDs into the file.

**Why:** each field has a job (lesson section 5, Part 1). `id` matches results to questions. `relevant_chunk_ids` is what the scorer compares against. `answerable` is false for questions the corpus cannot answer, where the right result is a refusal. `q03` needs two chunks on purpose. Labelling is the part of a golden dataset that only you can do: the scorer trusts your labels completely. This is 8 questions so the lab stays short. The lesson says to hand-write 15 to 30 for a real dataset, so in Step 15 you write at least 7 more yourself.

---

## Step 3 — Validate the dataset with code

**Do this.** Create `check_golden.py`.

```python
import json
import sys

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

chunk_ids = {c["id"] for c in load("chunks.jsonl")}
paths = sys.argv[1:] or ["golden.jsonl"]  # one or more dataset files
golden = [row for path in paths for row in load(path)]
required = ["id", "question", "reference_answer", "relevant_chunk_ids", "answerable"]
problems = []
seen = set()

for n, row in enumerate(golden, start=1):
    for field in required:
        if field not in row:
            problems.append(f"row {n}: missing field {field!r}")
    if row.get("id") in seen:
        problems.append(f"row {n}: duplicate id {row['id']!r}")
    seen.add(row.get("id"))
    for cid in row.get("relevant_chunk_ids", []):
        if cid not in chunk_ids:
            problems.append(f"{row.get('id')}: unknown chunk id {cid!r}")
    if row.get("answerable") and not row.get("relevant_chunk_ids"):
        problems.append(f"{row.get('id')}: answerable but no relevant chunks")
    if row.get("answerable") is False and row.get("relevant_chunk_ids"):
        problems.append(f"{row.get('id')}: unanswerable but has relevant chunks")

answerable = sum(1 for r in golden if r.get("answerable"))
multi = sum(1 for r in golden if len(r.get("relevant_chunk_ids", [])) > 1)
print(f"{len(golden)} questions: {answerable} answerable, {len(golden) - answerable} unanswerable, "
      f"{multi} with two or more relevant chunks")
if len(golden) < 15:
    print("note: fewer than 15 questions; the lesson advises hand-writing 15 to 30")
print("PROBLEMS:" if problems else "dataset OK")
for p in problems:
    print("  ", p)
```

Run `python check_golden.py`. With no argument it checks `golden.jsonl`. With arguments it checks all the files you name, together.

**You should see:** `8 questions: 6 answerable, 2 unanswerable, 1 with two or more relevant chunks`, then the note about fewer than 15 questions (expected for now), then `dataset OK`. If you left a label empty in Step 2, you see `PROBLEMS:` and `q04: answerable but no relevant chunks` (or `q05`, `q06`). Fix the label and run again.

**Now break it.** Change `"leave-policy.md#1"` in `q02` to `"leave-policy.md#9"` and run again.

**You should see:** `PROBLEMS:` and `q02: unknown chunk id 'leave-policy.md#9'`. Change it back.

**Why:** a typo in a chunk ID would silently score as "the retriever missed". A check you have seen fail is a check you can trust. Keep this script. Run it every time you edit the dataset.

---

## Step 4 — A ready pipeline output file

**Do this.** Create `make_run_output.py`. It writes the file the scorers read: one line per question with the retrieved chunk IDs in rank order, their texts, and the answer.

```python
import json

with open("chunks.jsonl") as f:
    CHUNKS = {c["id"]: c["text"] for c in (json.loads(line) for line in f if line.strip())}

L0, L1 = "leave-policy.md#0", "leave-policy.md#1"
E0, E1 = "expenses-policy.md#0", "expenses-policy.md#1"
R0, R1 = "remote-work-policy.md#0", "remote-work-policy.md#1"

# (question id, retrieved chunk ids in rank order, answer)
RUNS = [
    ("q01", [L0, L1, R0], "Full-time staff at Northwind get 24 days of paid leave each year."),
    ("q02", [L0, E0, R0], "Full-time staff at Northwind get 24 days of paid leave each year."),
    ("q03", [E0, R0, E1], "A single claim above 200 euros needs a receipt. It also needs approval from the finance lead."),
    ("q04", [E0, L0, R1], "I don't know."),
    ("q05", [R0, L0, E0], "Staff may work from home up to 3 days each week. Tuesday is the shared office day for every team."),
    ("q06", [R0, R1, E1], "The home office grant is 300 euros. It is paid after the probation period ends. It can be spent on any equipment."),
    ("q07", [L0, E0, R0], "I don't know."),
    ("q08", [E1, L1, R1], "Northwind offers pet insurance after probation."),
]

with open("run_output.jsonl", "w") as f:
    for qid, ids, answer in RUNS:
        row = {"id": qid, "retrieved_chunk_ids": ids,
               "retrieved_texts": [CHUNKS[i] for i in ids], "answer": answer}
        f.write(json.dumps(row) + "\n")
print("wrote", len(RUNS), "rows")
```

Run `python make_run_output.py`.

**You should see:** `wrote 8 rows`, and a `run_output.jsonl` file of 8 lines.

**Why:** these retrieved lists and answers were written by the content team to stand in for a real pipeline run. They are not model output. They contain planted problems (a miss, a refusal, an unsupported claim) so that your scorers have something to find. In Step 15 you score a different run file made by a small retriever, and in Step 16 (optional) you replace this file with your own pipeline's output. The field names `id`, `retrieved_chunk_ids`, `retrieved_texts`, `answer` are the contract between the pipeline and the scorers.

---

## Step 5 — By hand first

**Do this.** Before any code, take `q03`. Its relevant chunks are `{expenses-policy.md#0, expenses-policy.md#1}`. The retriever returned `[expenses-policy.md#0, remote-work-policy.md#0, expenses-policy.md#1]`. With K = 3, write down Precision@3, Recall@3 and the reciprocal rank, showing each division.

**You should see (check your own work):** two of the three retrieved are relevant, so Precision@3 = 2/3 = 0.667. Both relevant chunks are in the top 3, so Recall@3 = 2/2 = 1.0. The first relevant chunk is at rank 1, so RR = 1/1 = 1.0.

**Why:** the code in the next step must agree with numbers you can derive by hand. Note that RR looks only at rank 1 and says nothing about the second chunk at rank 3. Recall carries that information.

---

## Step 6 — The retrieval functions, tested against known answers

**Do this.** Create `metrics.py`.

```python
def precision_at_k(retrieved, relevant, k):
    return sum(1 for c in retrieved[:k] if c in relevant) / k

def recall_at_k(retrieved, relevant, k):
    return sum(1 for c in retrieved[:k] if c in relevant) / len(relevant)

def reciprocal_rank(retrieved, relevant):
    for rank, chunk_id in enumerate(retrieved, start=1):
        if chunk_id in relevant:
            return 1 / rank
    return 0.0  # our convention: no relevant chunk was retrieved at all
```

Create `test_metrics.py`.

```python
from metrics import precision_at_k, recall_at_k, reciprocal_rank

# The lesson's hand example
retrieved = ["c1", "c3", "c9", "c7"]
relevant = {"c3", "c7"}
assert precision_at_k(retrieved, relevant, 4) == 0.5
assert recall_at_k(retrieved, relevant, 4) == 1.0
assert reciprocal_rank(retrieved, relevant) == 0.5

# The Weaviate pastry example: expect 0.5 and 0.667
pastry = ["donut", "bagel", "muffin", "croissant"]
pastry_relevant = {"donut", "muffin", "scone"}
assert precision_at_k(pastry, pastry_relevant, 4) == 0.5
assert abs(recall_at_k(pastry, pastry_relevant, 4) - 2 / 3) < 1e-9

# Nothing relevant retrieved
assert reciprocal_rank(["x", "y"], {"a"}) == 0.0

print("all metric tests passed")
```

Run `python test_metrics.py`.

**You should see:** `all metric tests passed`.

**Why:** the functions were written from formulas, not copied from tested code, so you check them against worked examples with known answers (precision divides by K, recall divides by the number of relevant items, ranks start at 1). If an assertion fails, fix the function, not the test.

---

## Step 7 — Score retrieval on the dataset

**Do this.** Create `lab_retrieval.py`.

```python
import json
import sys
from metrics import precision_at_k, recall_at_k, reciprocal_rank

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

K = 3  # the 8.5 retrieve() default
run_path = sys.argv[1] if len(sys.argv) > 1 else "run_output.jsonl"
golden = [row for row in load("golden.jsonl") if row["answerable"]]
runs = {row["id"]: row for row in load(run_path)}

p, r, rr = [], [], []
for row in golden:
    retrieved = runs[row["id"]]["retrieved_chunk_ids"]
    relevant = set(row["relevant_chunk_ids"])
    p.append(precision_at_k(retrieved, relevant, K))
    r.append(recall_at_k(retrieved, relevant, K))
    rr.append(reciprocal_rank(retrieved, relevant))
    print(f"{row['id']}  P={p[-1]:.3f}  R={r[-1]:.3f}  RR={rr[-1]:.3f}  {retrieved}")

n = len(golden)
print(f"\nQuestions scored: {n} (answerable only), K={K}")
print(f"Precision@{K}: {sum(p)/n:.3f}  Recall@{K}: {sum(r)/n:.3f}  MRR: {sum(rr)/n:.3f}")
```

Run `python lab_retrieval.py`. (With no argument it reads `run_output.jsonl`. In Step 15 you pass another run file.)

**You should see:**

| Question | Precision@3 | Recall@3 | RR |
|---|---|---|---|
| q01 | 0.333 | 1.000 | 1.000 |
| q02 | 0.000 | 0.000 | 0.000 |
| q03 | 0.667 | 1.000 | 1.000 |
| q04 | 0.000 | 0.000 | 0.000 |
| q05 | 0.333 | 1.000 | 1.000 |
| q06 | 0.333 | 1.000 | 0.500 |

and the last two lines: `Questions scored: 6 (answerable only), K=3` and `Precision@3: 0.278  Recall@3: 0.667  MRR: 0.583`. The `q03` row must match your hand work from Step 5.

**Why:** the counts and K go on the first line because a score without them cannot be compared with anything. Two questions (`q02`, `q04`) got nothing relevant, so recall is 4 of 6 questions, which is 0.667. Precision looks low, but for a question with only one relevant chunk the best possible Precision@3 is 1/3 = 0.333, because the other two slots cannot be relevant. Compare precision with that ceiling, not with 1.0. MRR is 0.583 because `q06` found its chunk at rank 2 (RR 0.5) and two questions scored 0.

---

## Step 8 — Break it: three scorer mistakes

Each break below is a common mistake from lesson section 8. Make the edit, run the script, read the result, then undo the edit. Keep a note of each symptom.

**8a. Precision and recall mixed up (mistake 3).** In `metrics.py`, change the last line of `precision_at_k` to divide by `len(relevant)` instead of `k`. Run `python test_metrics.py` and then `python lab_retrieval.py`.

**You should see:** an `AssertionError` from the tests (the pastry precision is no longer 0.5), and in the script, Precision equal to Recall on every row.

**8b. Ranks that start at 0 (mistake 4).** In `reciprocal_rank`, change `enumerate(retrieved, start=1)` to `enumerate(retrieved)`.

**You should see:** run `python test_metrics.py` first: it stops with an `AssertionError`, because the hand example's reciprocal rank is now 1.0 and not 0.5. Then run `python lab_retrieval.py`: it stops with `ZeroDivisionError: division by zero` on `q01`, whose chunk is at rank 1 and so has index 0.

**8c. Unanswerable questions scored (mistake 5).** In `lab_retrieval.py`, change the `golden = [...]` line to `golden = load("golden.jsonl")`.

**You should see:** `ZeroDivisionError` from `recall_at_k`, on `q07`, because that question has no relevant chunks.

**Why:** each symptom points to its cause. Identical precision and recall means the same denominator was used for both. A division by zero in the reciprocal rank means rank 0. A division by zero in recall means a question with no relevant chunks. Undo all three edits and re-run to confirm `0.278 / 0.667 / 0.583` is back.

---

## Step 9 — Why small datasets give coarse numbers

**Do this.** No code. Answer in your notes, using the Step 7 numbers.

1. If `q06` had found its chunk at rank 1 instead of rank 2, how much would MRR change? (Compute it: the sum of RR goes from 3.5 to 4.0.)
2. If one more question had been missed, how much would Recall@3 change?

**You should see (check your own work):** MRR would go from 3.5/6 = 0.583 to 4.0/6 = 0.667. One more miss would take Recall@3 from 4/6 = 0.667 to 3/6 = 0.5. One question moves a number by 8 to 17 points here.

**Why:** with 6 questions a single question swings the score a lot. With 20 to 30 it still moves a score by 3 to 5 points. Report counts next to percentages, and do not claim that a small difference is real. The brief found no official guidance on dataset size. The 15 to 30 figure is team advice.

---

## Step 10 — Claim splitting and refusals (no model yet)

**Do this.** Create `claims.py`. It has no `anthropic` import, so it needs no key.

```python
import re

def crude_split(answer):
    return [s.strip() for s in answer.split(".") if s.strip()]

def split_claims(answer):
    answer = re.sub(r"\[[^\]]*\]", "", answer)  # drop citation markers like [leave-policy.md#0]
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", answer) if s.strip()]

def is_refusal(answer):
    return answer.strip().lower().startswith("i don't know")
```

Run this in a Python shell, or save it as `try_claims.py`.

```python
from claims import crude_split, split_claims, is_refusal

text = "The grant is 2.5 times the daily rate. It is paid in May. [expenses-policy.md#1]"
print(crude_split(text))
print(split_claims(text))
print(is_refusal("I don't know."), is_refusal("The grant is 300 euros."))
```

**You should see:**

```text
['The grant is 2', '5 times the daily rate', 'It is paid in May', '[expenses-policy', 'md#1]']
['The grant is 2.5 times the daily rate.', 'It is paid in May.']
True False
```

**Why:** the lesson's crude split on full stops breaks "2.5" and breaks the citation marker into two junk pieces (the file name has a full stop in it). The new splitter removes bracketed markers and splits only where a sentence end is followed by whitespace. It is still crude: a sentence with two facts counts as one claim, and "e.g. this" would break it. `is_refusal` is a decision this lab makes for the question the lesson left open: an answer that starts with "I don't know" (the exact words the 8.5 `SYSTEM` prompt asks for) is a refusal. Refusals are not graded claim by claim. Write that rule in your report.

---

## Step 11 — The groundedness grader

**Steps 11 to 14 cost money, a small amount.** Skip to Step 14's no-key note if you chose the no-key route.

**Do this.** Create `grader.py`.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
GRADER_MODEL = "claude-haiku-5-5"  # must differ from the model that wrote the answers

def claim_supported(claim, context):
    prompt = f"""Is this claim supported by the text below? Use only the text.
    <text>{context}</text>
    <claim>{claim}</claim>
    Answer yes or no. Output only the one word."""

    # Generally best practice to evaluate with a different model from the one used to generate the evaluated output
    response = client.messages.create(
        model=GRADER_MODEL,
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    raw = next(block.text for block in response.content if block.type == "text")
    return raw.strip().lower().startswith("yes"), raw
```

Test it on one claim you can judge yourself. Save as `try_grader.py`.

```python
from grader import claim_supported

context = "Northwind leave policy. Full-time staff at Northwind get 24 days of paid leave each year."
print(claim_supported("Full-time staff get 24 days of paid leave.", context))
print(claim_supported("Full-time staff get 30 days of paid leave.", context))
print(claim_supported("Paris is the capital of France.", context))
```

**This step costs money:** 3 short requests.

**You should see:** `(True, 'Yes')` or similar, then `(False, 'No')`, then `(False, 'No')`. The third claim is true in the world but is not in the text, so it must be unsupported. The exact raw words may differ (`Yes`, `yes`, `Yes.`).

**Why:** this is the lesson's adapted grader. It returns the raw reply as well as the verdict, so you can read what the model actually said. "Use only the text" is what makes the third result `False`. If all three come back `False` or all `True`, print the raw replies: the prompt may need a stricter "Output only the one word" (lesson mistake 10). The grader returns `False` for any reply that does not start with "yes". It does not handle API errors or rate limits (topic 2.4).

**If you see `StopIteration`.** It means the reply had no text block (for example, the output was cut off by `max_tokens` before any text, or the reply held only a non-text block). Print `response.stop_reason` and `response.content` just before the `raw = ...` line to see what came back.

---

## Step 12 — Grade the whole run

**Do this.** Create `lab_grounded.py`.

```python
import json
import sys
from metrics import recall_at_k
from claims import split_claims, is_refusal
from grader import claim_supported, GRADER_MODEL

K = 3
out_path = sys.argv[1] if len(sys.argv) > 1 else "verdicts.jsonl"

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

golden = {r["id"]: r for r in load("golden.jsonl")}
supported = total = 0
verdicts = []

print("id    claims   recall@3")
for run in load("run_output.jsonl"):
    qid = run["id"]
    if is_refusal(run["answer"]):
        print(f"{qid}   refused")
        continue
    context = "\n\n".join(run["retrieved_texts"])  # only this question's chunks
    claims = split_claims(run["answer"])
    s = 0
    for claim in claims:
        ok, raw = claim_supported(claim, context)
        verdicts.append({"id": qid, "claim": claim, "raw": raw, "supported": ok})
        s += ok
    g = golden[qid]
    if g["answerable"]:
        rec = f"{recall_at_k(run['retrieved_chunk_ids'], set(g['relevant_chunk_ids']), K):.2f}"
    else:
        rec = "n/a"
    print(f"{qid}   {s}/{len(claims)}      {rec}")
    supported += s
    total += len(claims)

print(f"\nGrader: {GRADER_MODEL}")
print(f"Supported claims: {supported} of {total}")
with open(out_path, "w") as f:
    for v in verdicts:
        f.write(json.dumps(v) + "\n")

print("\nVerdicts to check by hand:")
for n, v in enumerate(verdicts, start=1):
    print(f"{n:2}. [{v['id']}] {v['claim']}  ->  {v['raw'].strip()!r}")
```

Run `python lab_grounded.py`.

**This step costs money:** 10 short requests (one per claim).

**You should see:** roughly this table, and `Supported claims: 8 of 10` (your grader may differ by one, which is what Step 14 is for).

```text
id    claims   recall@3
q01   1/1      1.00
q02   1/1      0.00
q03   2/2      1.00
q04   refused
q05   2/2      1.00
q06   2/3      1.00
q07   refused
q08   0/1      n/a
```

**Why:** the context for each question is only the chunks retrieved for it, because groundedness is measured against what the model was given. Refusals are skipped. The two unsupported claims are by design: `q06`'s "It can be spent on any equipment." and `q08`'s pet-insurance claim. The script prints both counts, not only a percentage, so the report can say "8 of 10".

---

## Step 12b — No-key route: list the claims without a model

**Do this (no-key route only; with a key you already have this list from Step 12).** Create `list_claims.py`. It uses `split_claims` and `is_refusal` from Step 10 and makes no API call.

```python
import json
from claims import split_claims, is_refusal

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

n = 0
for run in load("run_output.jsonl"):
    if is_refusal(run["answer"]):
        continue
    context = "\n\n".join(run["retrieved_texts"])
    for claim in split_claims(run["answer"]):
        n += 1
        print(f"{n:2}. [{run['id']}] CLAIM: {claim}")
        print(f"    CHUNK TEXT: {context}\n")
print(f"{n} claims to check")
```

Run `python list_claims.py`.

**You should see:** 10 numbered claims (for `q01`, `q02`, `q03` (2), `q05` (2), `q06` (3), `q08`) each followed by the chunk text retrieved for that question, then `10 claims to check`. `q04` and `q07` are refusals and are skipped.

**Why:** this gives you the same list the grader would judge. Write your own yes or no for each claim, judging only from the chunk text printed under it. Count your "yes" answers: that count is your "supported claims" figure in the Step 16 report, in place of the grader's.

---

## Step 13 — Grounded is not correct

**Do this.** Look at the `q02` row of the table, and at the `q02` line of `run_output.jsonl`.

**You should see:** `q02` is `1/1` (fully grounded) and recall is `0.00`.

**No-key route.** You have no Step 12 table. Use your Step 7 recall for `q02` (0.000) and your hand verdict from Step 12b for `q02`'s one claim (yes). For `q08`, use your hand verdict for its one claim (no). Those are the same two facts the table would show.

**Why:** the question asked about carry-over. Retrieval missed `leave-policy.md#1`. The model answered a different question from the wrong chunk, faithfully. Every claim is supported by what it was given, and the answer is still wrong. If you had reported only "groundedness 8 of 10", this failure would be invisible. That is lesson mistakes 1 and 2. Write one sentence in your notes saying which number caught it (Recall@3) and which did not (groundedness).

Also look at `q08`. A refusal was expected, and the pipeline invented a policy instead. Groundedness caught it (0/1). Retrieval scores did not apply, because `q08` is unanswerable. Each number sees a different failure.

---

## Step 14 — Check the grader

**Do this.**

1. Look at the numbered verdict list printed by Step 12. **Before comparing with ours**, write your own yes or no for each of the 10 claims, judging only from the chunk text for that question.
2. Count how many of the grader's verdicts agree with yours.
3. Run the grader a second time, saving to another file, then compare the two files. Create `compare.py`.

   ```python
   import json

   def load(path):
       with open(path) as f:
           return [json.loads(line) for line in f if line.strip()]

   a = load("verdicts.jsonl")
   b = load("verdicts_run2.jsonl")
   differ = sum(1 for x, y in zip(a, b) if x["supported"] != y["supported"])
   print(f"Two runs disagree on {differ} of {len(a)} verdicts")
   ```

   ```bash
   python lab_grounded.py verdicts_run2.jsonl
   python compare.py
   ```

**This step costs money:** 10 more short requests.

**You should see:** our reading is "yes" for 8 claims and "no" for two: `q06`'s third claim and `q08`'s only claim. Your agreement is probably 10 of 10 or 9 of 10. The two runs most likely disagree on 0 verdicts, but a model can vary, so a disagreement is a finding, not a failure.

**Why:** the grader is itself a model. It can be wrong and it can change between runs. The report needs the line "grader agreed with my hand check on n of 10". On 10 verdicts this only shows that nothing is badly broken, not that the grader is accurate. If you disagree with a verdict, read the raw reply and the chunk text, and decide whether the prompt, the claim split or the grader is at fault.

**No-key route:** use the claim list from Step 12b, do item 1 and compare with our reading only, and report "grading was done by hand" with your own yes count as the supported-claims figure.

---

## Step 15 — Write your own questions and score the grown dataset (required, no cost)

The outcome of this topic is a golden dataset you built, so you now write part of it from scratch. The lesson advises 15 to 30 hand-written questions. You reach the lower end here: 8 starter questions plus at least 7 of your own.

**15a. Write at least 7 new questions.** Create `golden_own.jsonl` with rows `q09`, `q10`, and so on, in the same five-field format as Step 2. Read the six chunks in `chunks.jsonl` again. Your set must contain:

- at least 4 answerable questions that one chunk answers;
- at least 1 answerable question that needs **two** chunks (look for a pair of facts, or a fact that is cut across a chunk boundary like the one in `q03`);
- at least 1 unanswerable question (nothing in the six chunks answers it, `relevant_chunk_ids` is `[]`, `answerable` is `false`);
- at least 1 question that you write in everyday words that do **not** appear in the chunk (for example "time off" where the chunk says "leave"). Real users do not copy the document's wording.

Facts the 8 starter questions did not ask about, if you need ideas: the notice period for a leave request, how and how soon travel costs are claimed, and the shared office day. Write each question in your own words, write the `reference_answer` yourself, and label by reading the chunk text, not by guessing.

**15b. Validate.** Check your file together with the starter file, so that duplicate ids across the two files are caught.

```bash
python check_golden.py golden.jsonl golden_own.jsonl
```

**You should see:** a count line with at least 15 questions, at least 1 with two or more relevant chunks, no "fewer than 15" note, and `dataset OK`. If you see `PROBLEMS:`, fix your file. Typical causes: a typo in a chunk ID, a duplicate `id`, an answerable question with `[]`, or an unanswerable question that still has labels.

**15c. Merge.** Append your rows to the dataset and check the merged file.

```bash
cat golden_own.jsonl >> golden.jsonl
python check_golden.py
```

**You should see:** the same counts as in 15b and `dataset OK`. If the check reports a JSON error, the starter file had no final newline, so two rows were joined on one line. Separate them.

After this merge, `python lab_retrieval.py` on the hand-written `run_output.jsonl` fails with a `KeyError` for `q09`, because that file has no row for your questions. That is the correct, loud behaviour. Use the run file from the next part.

**15d. Get a retrieval run for all your questions.** The fixed `run_output.jsonl` knows nothing about your questions. Create `toy_retrieve.py`, a small stand-in for a retriever. It ranks chunks by how many words they share with the question (no model, no API key) and writes a run file for every question in `golden.jsonl`.

```python
import json
import re

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

def words(text):
    return set(re.findall(r"[a-z0-9]+", text.lower()))

K = 3
chunks = load("chunks.jsonl")

with open("run_output_toy.jsonl", "w") as out:
    for q in load("golden.jsonl"):
        q_words = words(q["question"])
        # most shared words first; ties keep the order of chunks.jsonl
        ranked = sorted(enumerate(chunks), key=lambda p: (-len(q_words & words(p[1]["text"])), p[0]))
        top = [chunk for _, chunk in ranked[:K]]
        row = {"id": q["id"], "retrieved_chunk_ids": [c["id"] for c in top],
               "retrieved_texts": [c["text"] for c in top], "answer": ""}
        out.write(json.dumps(row) + "\n")
print("wrote run_output_toy.jsonl")
```

Run it, then score it with the Step 7 script:

```bash
python toy_retrieve.py
python lab_retrieval.py run_output_toy.jsonl
```

**You should see:** one line per answerable question, then `Questions scored: <n> (answerable only), K=3` where `<n>` is your count of answerable questions, and the three averages. We cannot give you the expected averages, because they depend on your questions. One line you can check by hand: `q01` retrieves `['leave-policy.md#0', 'expenses-policy.md#0', 'remote-work-policy.md#0']`, so `P=0.333  R=1.000  RR=1.000`. (The question shares 8 words with `leave-policy.md#0`, and 3 each with the first expenses chunk and the first remote-work chunk, which tie and keep file order.) Also check one of your own questions by hand: take its row, compute Precision@3, Recall@3 and RR on paper, and confirm the script agrees.

The `answer` field is empty in this run file, so do not feed it to `lab_grounded.py`. It exists only for retrieval scoring.

**15e. Read the misses.** Pick one answerable question whose recall is below 1. Open `chunks.jsonl` and decide which is true: (a) your label is wrong (fix `golden.jsonl` and re-run), or (b) the label is right and a word-overlap retriever cannot match your wording. For your "everyday words" question the answer is usually (b). Write one sentence about it.

**Why:** a golden dataset is only as good as the labels you wrote, and you can only trust a score if you could explain each miss. The toy retriever is deliberately weak, so you see misses and can read why. Its numbers are not comparable with Step 7's: it is a different retriever on a different, larger question set. Do not compare the two. With about 15 questions, one question still moves a score by several points (Step 9 applies here too).

---

## Step 16 — The report, and your own pipeline (optional part)

**Do this.** Write `report.txt` using only numbers you measured. Fill every `<...>`.

```text
Pipeline: 8.5 baseline (fallback output file). Chunking: size 30 words, overlap 5. K = 3. Date: <date>.
Dataset: golden.jsonl, <n> questions (<a> answerable, <u> unanswerable).

Retrieval on the fallback run, 8 starter questions (6 answerable)
  Recall@3:    <value>  (<n> of 6 questions had all relevant chunks in the top 3)
  Precision@3: <value>
  MRR:         <value>

Retrieval on the keyword retriever (Step 15), all <a> answerable questions
  Recall@3:    <value>
  Precision@3: <value>
  MRR:         <value>

Groundedness (grader: claude-haiku-5-5, answers by: hand-written stand-in)
  Supported claims: <n> of <total>   (refusals not graded)
  Grader agreed with my hand check on <n> of 10 verdicts
  Two grader runs disagreed on <n> of 10 verdicts

Unanswerable questions: refused <n> of 2
Answerable questions refused: <n>
Noted: <one sentence on a question that was grounded but wrong>
```

**You should see (if you followed the lab):** for the fallback run, Recall@3 0.667 (4 of 6), Precision@3 0.278, MRR 0.583 (copy the values you got in Step 7, because the script no longer runs on that file after the Step 15 merge), supported 8 of 10 (or what your grader gave), unanswerable refused 1 of 2, answerable refused 1 (`q04`). The keyword-retriever block holds your own measured numbers from Step 15.

**Why:** retrieval and groundedness are on separate lines, each with counts and settings. That is the format 8.7 will copy to show the effect of hybrid search and reranking.

**Optional: your own pipeline, with your own chunk IDs.** If you still have `rag_lab.py` from 8.5, repeat the work on it. Do this in a new, empty folder (copy `check_golden.py`, `metrics.py`, `lab_retrieval.py`, `claims.py`, `grader.py` and `lab_grounded.py` into it) so file names do not clash with the Northwind files.

1. Wrap its bottom test loop in `if __name__ == "__main__":` so that importing it does not run it. Then write a `chunks.jsonl` from your own pipeline: one line per chunk, with the `id` and `text` that your 8.5 code produced. Do not reuse the Northwind IDs. Your chunk IDs and your chunk text are different from the Northwind ones.
2. Write a fresh `golden.jsonl` of at least 15 questions, labelled against **your** `chunks.jsonl`, as in Steps 2 and 15. Run `python check_golden.py`. Then write `make_my_run_output.py`. Use your own `retrieve` and `answer` and write `run_output.jsonl` in the same format.

   ```python
   import json
   from rag_lab import retrieve, answer, collection

   with open("golden.jsonl") as f:
       questions = [json.loads(line) for line in f if line.strip()]

   with open("run_output.jsonl", "w") as out:
       for q in questions:
           hits = retrieve(q["question"], collection)
           response = answer(q["question"], hits)
           text = "".join(b.text for b in response.content if b.type == "text")
           row = {"id": q["id"], "retrieved_chunk_ids": [i for i, _ in hits],
                  "retrieved_texts": [t for _, t in hits], "answer": text}
           out.write(json.dumps(row) + "\n")
   ```

3. **Required for any own-pipeline run.** Your 8.5 pipeline answered with `claude-haiku-5-5`, which is also this lab's `GRADER_MODEL`. That is lesson mistake 7 (the same model writes and grades). **Change `GRADER_MODEL` in `grader.py` to a different model**, for example `claude-sonnet-5-5` (listed in resources.md, from $2 and $10 per million tokens), so the answer model and the grader are not the same. Then re-run Steps 7 and 12.

**This step costs money:** one answer request per question (15 or more) plus one grader request per claim.

**You should see:** your own numbers. They will differ from the fallback numbers, and that is the point. `check_golden.py` (Step 3) lists unknown chunk IDs, but it cannot tell you a label is wrong. Read each label against your chunk text before you trust any score.

---

## Step 17 — Wrap up

1. Confirm `golden.jsonl` (now your merged set) is still valid (`python check_golden.py`). Do not rename its fields. Topics 8.7 and 8.8 will read it.
2. Confirm no API key appears in any file in your folder.
3. Write answers to these in your own words:
   - Which question that you wrote yourself did the keyword retriever miss, and was the cause the label or the retriever? (Step 15e.)
   - Which scorer mistake in Step 8 would have given you a wrong number without any error message? (Step 8a.)
   - What is the difference between what Recall@3 tells you and what groundedness tells you? Use `q02` as the example.
   - Why must the labels be redone if chunking changes? (Think about what `leave-policy.md#1` would hold if the chunk size were 12 words. You can check by running the 8.5 `chunk` function with `size=12, overlap=2` on the leave policy and printing chunk 1.)

Steps 18 to 27 below deepen the lab. Do them before `exercise.md`: Part 2 of the exercise uses them.

---

## Steps 18 to 27 (added 2026-11, deepening)

These steps cover lesson sections 3.7a, 3.11 to 3.16 and Part 4 to Part 9. They run on synthetic numbers and need no API key. Expected outputs below are our hand arithmetic, not run output (the file header applies). If a digit differs in the last place, trust the library and re-check our arithmetic.

### Step 18 (added 2026-11, deepening) — MAP and NDCG, and why Recall@K hides order

**Do this.** Install the extra packages, still inside your virtual environment. Then make a copy of the 8 starter rows, because after the Step 15 merge `golden.jsonl` has more rows than `run_output.jsonl` has answers for.

```bash
pip install statsmodels scipy numpy scikit-learn
head -n 8 golden.jsonl > golden_starter.jsonl
```

(If you have no `head`, copy the first 8 lines by hand.) Create `lab_rank.py`.

```python
import json
import math
from metrics import recall_at_k

def average_precision(retrieved, relevant, k):
    hits = 0
    total = 0.0
    for rank, chunk_id in enumerate(retrieved[:k], start=1):
        if chunk_id in relevant:
            hits += 1
            total += hits / rank          # precision at this rank
    return total / hits if hits else 0.0  # our convention: divide by relevant items found in the top K

def ndcg_at_k(retrieved, relevant, k):
    dcg = sum(1 / math.log2(rank + 1)
              for rank, c in enumerate(retrieved[:k], start=1) if c in relevant)
    ideal = sum(1 / math.log2(rank + 1) for rank in range(1, min(len(relevant), k) + 1))
    return dcg / ideal if ideal else 0.0

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

# Part A: the lesson's worked example. Relevant chunks are a and b.
rel = {"a", "b"}
for label, ranking in (("b at rank 3", ["a", "x", "b", "y"]),
                       ("b at rank 2", ["a", "b", "x", "y"])):
    print(f"{label}: Recall@4 {recall_at_k(ranking, rel, 4):.3f}  "
          f"AP@4 {average_precision(ranking, rel, 4):.4f}  "
          f"NDCG@4 {ndcg_at_k(ranking, rel, 4):.4f}")

# Part B: the lab's own run, K = 3
K = 3
golden = [r for r in load("golden_starter.jsonl") if r["answerable"]]
runs = {r["id"]: r for r in load("run_output.jsonl")}
aps, ndcgs = [], []
for row in golden:
    retrieved = runs[row["id"]]["retrieved_chunk_ids"]
    relevant = set(row["relevant_chunk_ids"])
    aps.append(average_precision(retrieved, relevant, K))
    ndcgs.append(ndcg_at_k(retrieved, relevant, K))
    print(f"{row['id']}  AP={aps[-1]:.3f}  NDCG={ndcgs[-1]:.3f}")
n = len(golden)
print(f"MAP@{K}: {sum(aps)/n:.3f}  NDCG@{K}: {sum(ndcgs)/n:.3f}  (questions: {n})")
```

Run `python lab_rank.py`.

**You should see:**

```text
b at rank 3: Recall@4 1.000  AP@4 0.8333  NDCG@4 0.9197
b at rank 2: Recall@4 1.000  AP@4 1.0000  NDCG@4 1.0000
q01  AP=1.000  NDCG=1.000
q02  AP=0.000  NDCG=0.000
q03  AP=0.833  NDCG=0.920
q04  AP=0.000  NDCG=0.000
q05  AP=1.000  NDCG=1.000
q06  AP=0.500  NDCG=0.631
MAP@3: 0.556  NDCG@3: 0.592  (questions: 6)
```

**Why:** Part A is the lesson's section 3.7a example. Recall@4 is 1.0 in both rows, but AP and NDCG fall when the second relevant chunk sits at rank 3 and not rank 2. That is the ordering information Recall@K throws away. In Part B, `q03` is the question with two relevant chunks at ranks 1 and 3: AP is (1/1 + 2/3) / 2 = 0.833, NDCG is 1.5 / 1.631 = 0.920. `q06` has one relevant chunk at rank 2: AP is 1/2, NDCG is 1/log2(3) = 0.631. Compare with Step 7's MRR of 0.583: MRR looks only at the first relevant chunk, so `q03` scored a full 1.0 there. The conventions are ours: the Weaviate page does not say what to divide by in AP when some relevant chunks are never retrieved, so we divide by the relevant items found in the top K (the same denominator as the Ragas Context Precision formula in lesson section 3.7a). With a different divisor, `q03` would change but Part A would not. Our labels are yes or no, so NDCG here uses rel = 1 for every labelled chunk. NDCG is meant for graded relevance (0, 1, 2); with yes/no labels it adds little beyond AP.

**Break it.** Change `return total / hits if hits else 0.0` to `return total / len(relevant)`, and run again.

**You should see:** every number stays the same. In this run, each question finds either all of its relevant chunks or none of them, so both divisors give the same answer. A question that found only one of two relevant chunks would now score lower. That is the point: a convention that makes no difference on today's data can make one on tomorrow's. Write the convention next to the number. Undo the edit.

### Step 19 (added 2026-11, deepening) — Put an interval on a pass rate

**Do this.** Create `lab_intervals.py`.

```python
import math
from statsmodels.stats.proportion import proportion_confint

count, n = 22, 25
p = count / n
sem = math.sqrt(p * (1 - p) / n)
print(f"pass rate {count}/{n} = {p:.2f}, SEM = {sem:.3f}")
print(f"by hand: {p - 1.96 * sem:.3f} to {p + 1.96 * sem:.3f}")
for method in ("normal", "wilson"):
    lo, hi = proportion_confint(count, n, alpha=0.05, method=method)
    print(f"{method:7s} {lo:.3f} to {hi:.3f}")

for c, m in ((20, 25), (80, 100)):
    lo, hi = proportion_confint(c, m, alpha=0.05, method="wilson")
    print(f"wilson {c}/{m}: {lo:.3f} to {hi:.3f}, half-width {(hi - lo) / 2:.3f}")
```

Run `python lab_intervals.py`.

**You should see:**

```text
pass rate 22/25 = 0.88, SEM = 0.065
by hand: 0.753 to 1.007
normal  0.753 to 1.000
wilson  0.700 to 0.958
wilson 20/25: 0.609 to 0.911, half-width 0.151
wilson 80/100: 0.711 to 0.867, half-width 0.078
```

The `normal` upper end may print `1.007` and not `1.000`, depending on whether your statsmodels version clips it to 1. Either is fine.

**Why:** the by-hand line is the Anthropic method: mean plus or minus 1.96 times SEM. Its top is above 1.0, which is impossible for a share, so the normal method is a poor choice at 25 questions and a pass rate near 1. Wilson stays inside 0 to 1 and is wider on the low side. The last two lines check the lesson's rule of thumb (section 3.11). At a pass rate of 0.8, Wilson's half-width is about 0.15 with 25 questions and about 0.08 with 100. This matches lesson section 3.11. Quadrupling the questions only halves the width. No official source gives a minimum dataset size.

**Write down:** a report line for your Step 7 recall in the form "Recall@3: 4 of 6 questions, Wilson interval low to high". Run `proportion_confint(4, 6, method="wilson")` for it. Expect a very wide range (roughly 0.30 to 0.90). That width is the honest answer to "how good is the retriever?" on 6 questions.

### Step 20 (added 2026-11, deepening) — Compare two pipeline versions fairly

**Do this.** Create `lab_compare.py`. The data is synthetic: pass or fail for versions A and B on the same 25 questions.

```python
import numpy as np
from statsmodels.stats.contingency_tables import mcnemar
from scipy.stats import bootstrap

a = [1] * 10 + [1] + [0] * 7 + [0] * 7   # 1 = passed
b = [1] * 10 + [0] + [1] * 7 + [0] * 7

both = sum(1 for x, y in zip(a, b) if x == 1 and y == 1)
only_a = sum(1 for x, y in zip(a, b) if x == 1 and y == 0)
only_b = sum(1 for x, y in zip(a, b) if x == 0 and y == 1)
neither = sum(1 for x, y in zip(a, b) if x == 0 and y == 0)

# Cell order is OUR choice (the docs do not state one):
#                B right   B wrong
table = [[both, only_a],     # A right
         [only_b, neither]]  # A wrong
print(f"A passed {sum(a)} of 25, B passed {sum(b)} of 25")
print("table:", table)

res = mcnemar(table, exact=True)
print(f"discordant: only A {only_a}, only B {only_b}; "
      f"statistic {int(res.statistic)}, exact p = {res.pvalue:.3f}")
swapped = mcnemar([[both, only_b], [only_a, neither]], exact=True)
print(f"swapped off-diagonal cells: p = {swapped.pvalue:.3f}")
approx = mcnemar(table, exact=False, correction=True)
print(f"chi-square approximation: p = {approx.pvalue:.3f}")

# Paired bootstrap on per-question scores (10 questions, so rough)
sa = np.array([1, .5, 0, 1, .5, 1, 0, 1, 1, .5])
sb = np.array([1, 1, .5, 1, 1, 1, 0, 1, 1, 1])
d = bootstrap((sa, sb), lambda x, y: np.mean(y - x), paired=True,
              vectorized=False, confidence_level=0.95, method="percentile")
print(f"mean B-A {np.mean(sb - sa):.3f}, paired bootstrap "
      f"{d.confidence_interval.low:.3f} to {d.confidence_interval.high:.3f}")
```

Run `python lab_compare.py`.

**You should see:**

```text
A passed 11 of 25, B passed 17 of 25
table: [[10, 1], [7, 7]]
discordant: only A 1, only B 7; statistic 1, exact p = 0.070
swapped off-diagonal cells: p = 0.070
chi-square approximation: p = 0.077
mean B-A 0.200, paired bootstrap <low> to <high>
```

The chi-square p is about 0.077 (our arithmetic: (|7 - 1| - 1)^2 / 8 = 3.125). The last line's interval is random: it changes a little on every run. Expect the low end near 0.0 to 0.1 and the high end near 0.3 to 0.4. If the call raises an error, read the scipy page for the statistic rules; the lesson says this call was not tested.

**Why:** B is 6 questions ahead (17 against 11), yet the exact McNemar p is 0.070, not significant at 0.05. Only the 8 discordant questions carry information: the 10 both-right and 7 both-wrong questions say nothing about which version is better. With `exact=True` the statistic is the smaller discordant count (1) and the p-value is 2 x 9/256 = 0.0703. Swapping the two off-diagonal cells gives the same p, so the cell layout the docs do not state does not matter for the exact test (our reading; your run of the swapped line should confirm it). The chi-square version gives a different p on 8 discordant questions: the exact test is the one to use when counts are small. The bootstrap interval is paired so each question keeps its A and B scores together, which removes question difficulty from the comparison. With 10 questions treat it as rough.

**Check yourself.** Change the data so that all 8 discordant questions favour B: set `a = [1] * 10 + [0] * 8 + [0] * 7` and `b = [1] * 10 + [1] * 8 + [0] * 7`. Predict the table and the p-value before you run: 8 discordant questions, all for B, so p = 2 x 1/256 = 0.0078. (Ignore the bootstrap line: it uses its own data.)

**You should see:** table `[[10, 0], [8, 7]]` and `exact p = 0.008`. Eight to zero is significant at 0.05. Seven to one was not, even though both are clear leads: the split among the discordant questions matters, not only the net lead. Restore the original data afterwards.

### Step 21 (added 2026-11, deepening) — Validate the judge: kappa, false-pass rate, verbosity

**Do this.** Create `lab_judge_check.py`.

```python
from sklearn.metrics import cohen_kappa_score

def judge_report(name, human, judge):
    agree = sum(h == j for h, j in zip(human, judge))
    false_pass = sum(h == 0 and j == 1 for h, j in zip(human, judge))
    unsupported = human.count(0)
    print(f"{name}: agreement {agree} of {len(human)}, "
          f"false-pass {false_pass} of {unsupported} unsupported, "
          f"kappa {cohen_kappa_score(human, judge):.3f}")

# 1 = supported, 0 = not supported. Same order in both lists.
judge_report("careful judge",
             [1, 1, 0, 1, 0, 1, 1, 0, 1, 1],
             [1, 1, 1, 1, 0, 1, 1, 0, 1, 1])
judge_report("always-yes judge",
             [1] * 9 + [0],
             [1] * 10)

y1 = ["negative", "positive", "negative", "neutral", "positive"]
y2 = ["negative", "positive", "negative", "neutral", "negative"]
print(f"scikit-learn docs example: {cohen_kappa_score(y1, y2):.4f}")

# A verbosity test on two stand-in judges. The second has a planted bias.
context = "Northwind leave policy. Full-time staff at Northwind get 24 days of paid leave each year."

def honest_judge(claim, context):
    return claim.strip().lower() in context.lower()

def verbose_biased_judge(claim, context):
    return len(claim) > 40 or honest_judge(claim, context)

short = "Staff get 30 days of leave."
padded = "Staff get 30 days of leave, which is a long-standing and carefully documented arrangement."
for name, judge in (("honest", honest_judge), ("biased", verbose_biased_judge)):
    print(f"{name}: short {judge(short, context)}, padded {judge(padded, context)}")
```

Run `python lab_judge_check.py`.

**You should see:**

```text
careful judge: agreement 9 of 10, false-pass 1 of 3 unsupported, kappa 0.737
always-yes judge: agreement 9 of 10, false-pass 1 of 1 unsupported, kappa 0.000
scikit-learn docs example: 0.6875
honest: short False, padded False
biased: short False, padded True
```

**Why:** both judges agree with the human on 9 of 10, but they are not equally good. The always-yes judge gets 90% raw agreement for free, because 9 of the 10 claims are supported. Kappa removes the chance agreement: p_e = 0.9, so kappa = (0.9 - 0.9) / 0.1 = 0. The careful judge has p_e = (7 x 8 + 3 x 2) / 100 = 0.62, so kappa = (0.9 - 0.62) / 0.38 = 0.737. The false-pass line is the number that inflates groundedness: the always-yes judge passes the one unsupported claim, and in general would pass all of them. The docs example reproduces 0.6875, which confirms you call the function correctly. The scikit-learn page gives no strength bands, so do not say "0.737 is good"; say what it is, and report the confusion counts next to it.

The last two lines are the verbosity test from lesson section 3.12 (our suggestion; only the bias name comes from the MT-Bench abstract). The same wrong claim is padded with fluff. An honest judge ignores the padding. A judge with a verbosity bias flips from False to True. Run the same test on your real grader when you have a key: pad one claim you know is unsupported and see if the verdict flips. For position bias, show a pairwise judge two candidate answers, swap their order, and count how often the verdict flips. For self-preference, grade once with the answer's own model and once with a different one.

With only 10 pairs this is a demo. The protocol in the lesson asks for 30 to 50 hand-labelled pairs, and a re-run whenever the judge model or prompt changes.

### Step 22 (added 2026-11, deepening) — Score refusals and keep them out of the denominator

**Do this.** Create `lab_refusals.py`. It uses `claims.py` from Step 10 and the starter file from Step 18.

```python
import json
from claims import is_refusal

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

def outcome(answerable, refused):
    if answerable and refused:
        return "missed"
    if answerable:
        return "answered"
    if refused:
        return "correct_refusal"
    return "false_answer"

golden = {r["id"]: r for r in load("golden_starter.jsonl")}
counts = {"answered": 0, "missed": 0, "correct_refusal": 0, "false_answer": 0}
for run in load("run_output.jsonl"):
    counts[outcome(golden[run["id"]]["answerable"], is_refusal(run["answer"]))] += 1
print(counts)

all_refusals = counts["correct_refusal"] + counts["missed"]
unanswerable = counts["correct_refusal"] + counts["false_answer"]
print(f"refusal precision: {counts['correct_refusal']} of {all_refusals}")
print(f"refusal recall: {counts['correct_refusal']} of {unanswerable}")

# Per-question (supported, total_claims) from the Step 12 table. None = refused.
rows = [(1, 1), (1, 1), (2, 2), None, (2, 2), (2, 3), None, (0, 1)]
graded = [r for r in rows if r is not None]
s, t = sum(r[0] for r in graded), sum(r[1] for r in graded)
print(f"refusals excluded: supported {s} of {t} = {s / t:.3f}")
wrong = t + sum(1 for r in rows if r is None)
print(f"refusals counted as a failed claim each: supported {s} of {wrong} = {s / wrong:.3f}")
```

Run `python lab_refusals.py`.

**You should see:**

```text
{'answered': 5, 'missed': 1, 'correct_refusal': 1, 'false_answer': 1}
refusal precision: 1 of 2
refusal recall: 1 of 2
refusals excluded: supported 8 of 10 = 0.800
refusals counted as a failed claim each: supported 8 of 12 = 0.667
```

**Why:** `q04` is a miss (the corpus can answer it and the pipeline refused). `q07` is the one correct refusal. `q08` is a false answer: the pipeline made up a pet-insurance policy. The two refusal numbers are reported as counts. The last two lines show the damage if you let refusals into the groundedness average: the score drops from 0.800 to 0.667 even though no claim changed. A refusal has no claims, so a zero-claim answer in the denominator is either a division by zero or a fake failure. These scoring rules are team advice; no source we read says how Ragas scores a refusal, and the Ragas pages we opened do not say either. A miss lowers correctness and refusal recall. It does not lower groundedness.

**Note on detection.** `is_refusal` here is a fixed phrase. Write in your report how you detect refusals. A pipeline that refuses with different words would be counted as answering.

### Step 23 (added 2026-11, deepening) — Score citations

**Do this.** Create `lab_citations.py`. It is pure Python. The `blocks` have the shape of a `search_result_location` citation (lesson section 3.14); turning a real API response into this shape is not shown, because the SDK attribute names were not confirmed.

```python
import re

def citation_scores(blocks, chunk_ids, gold_ids, supports):
    emitted = good = in_gold = cited_claims = 0
    for b in blocks:
        supported_here = False
        for c in b["citations"]:
            emitted += 1
            if chunk_ids[c["search_result_index"]] in gold_ids:
                in_gold += 1                       # structural check
            if supports(b["text"], c["cited_text"]):
                good += 1                          # per-pair check
                supported_here = True
        cited_claims += supported_here
    return {"emitted": emitted, "in_gold": in_gold,
            "citation_precision": good / emitted if emitted else None,
            "citation_recall": cited_claims / len(blocks) if blocks else None}

def numbers_support(claim, text):
    """Toy per-pair check: the claim has numbers and every one appears in the text."""
    nums = set(re.findall(r"\d+", claim))
    return bool(nums) and nums <= set(re.findall(r"\d+", text))

chunk_ids = ["leave-policy.md#0", "leave-policy.md#1", "expenses-policy.md#0"]  # order the results were sent
gold = {"leave-policy.md#0", "leave-policy.md#1"}
blocks = [
    {"text": "Full-time staff get 24 days of paid leave.",
     "citations": [{"search_result_index": 0, "cited_text": "get 24 days of paid leave each year"}]},
    {"text": "Unused days expire on 31 March.",
     "citations": [{"search_result_index": 2, "cited_text": "Staff claim travel costs through the Ledgerly tool"}]},
    {"text": "Requests need 10 working days notice.", "citations": []},
]
print(citation_scores(blocks, chunk_ids, gold, numbers_support))
```

Run `python lab_citations.py`.

**You should see:**

```text
{'emitted': 2, 'in_gold': 1, 'citation_precision': 0.5, 'citation_recall': 0.3333333333333333}
```

**Why:** two citations were emitted. The first points at a gold chunk and its `cited_text` supports the claim. The second points at an expenses chunk that is not in the gold labels, and its `cited_text` says nothing about 31 March: a real-looking pointer that does not support the claim. This is the case the Citations docs do not rule out: they guarantee valid pointers and API-extracted `cited_text`, not that the passage supports the claim. Precision is 1 of 2 supporting citations. Recall is 1 of 3 claims with a supporting citation; the third claim has no citation at all.

Two weaknesses to write down. Every text block is treated as a claim needing a citation, which is wrong for a block like "Here is the answer:". And `numbers_support` is a toy: use your judge or an NLI check in real work. The definitions of citation precision and recall are ours; the ALCE abstract does not define them.

**Try it.** Change `chunk_ids` to `["leave-policy.md#1", "expenses-policy.md#0", "leave-policy.md#0"]` without changing the blocks. Predict the result, then run.

**You should see:** `emitted` is still 2, but `in_gold` becomes 2, and precision (0.5) and recall (0.333) do not change. The index 2 now names a leave chunk, so the bad citation passes the structural check. A wrong order list silently corrupts that check, while the `cited_text` check still sees the problem. Keep the `chunk_ids` list in the same order as the `search_result` blocks you sent. Undo the edit.

A real call, for reference only, not required here: citations are switched on with `citations: {enabled: true}` on each block, all blocks in one request must use the same setting, and a request that also sets `output_config.format` returns a 400 error. Do not try to combine them.

### Step 24 (added 2026-11, deepening) — Claim granularity changes the score

**Do this.** Create `lab_granularity.py`. It uses `split_claims` from Step 10 and a toy number-matching judge, so it runs offline.

```python
import re
from claims import split_claims

context = ("Northwind leave policy. Full-time staff at Northwind get 24 days of paid leave each year. "
           "A leave request must reach the line manager at least 10 working days before the")

def numbers_judge(claim, context):
    nums = set(re.findall(r"\d+", claim))
    return bool(nums) and nums <= set(re.findall(r"\d+", context))

def score(claims):
    s = sum(numbers_judge(c, context) for c in claims)
    return f"{s} of {len(claims)} ({s / len(claims):.2f})"

answer = "Full-time staff get 24 days of paid leave and can carry over 5 days."
atomic = ["Full-time staff get 24 days of paid leave.",
          "Full-time staff can carry over 5 days."]   # what a good model splitter would return

print("sentence split:", score(split_claims(answer)))
print("atomic split:  ", score(atomic))
```

Run `python lab_granularity.py`.

**You should see:**

```text
sentence split: 0 of 1 (0.00)
atomic split:   1 of 2 (0.50)
```

**Why:** one answer, two claim splits, two scores. The sentence holds two facts. A judge that needs the whole claim supported rejects it. An atomic split credits the supported half. Neither number is "wrong"; they measure different things. This is the consequence the lesson states in section 3.13: because the split is model-controlled and tunable (Ragas `atomicity` and `coverage`), two settings can give different claim counts and so different scores for the same answer. So fix the splitter, and write its settings next to every groundedness number. The judge here is a toy (it compares digits only); a real judge reads meaning.

**Step 24b (optional, costs a little).** Try a model splitter. Create `lab_model_split.py`. It reuses the client and model from `grader.py`.

```python
from grader import client, GRADER_MODEL

def model_split_claims(answer):
    prompt = f"""Split this answer into separate factual claims, one per line.
    Each claim must make sense on its own. Ignore citation markers.
    Output only the claims.
    <answer>{answer}</answer>"""
    response = client.messages.create(
        model=GRADER_MODEL,
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    text = next(block.text for block in response.content if block.type == "text")
    return [line.strip("-* ").strip() for line in text.splitlines() if line.strip()]

print(model_split_claims("New employees get 24 days. Unused days expire on 31 March."))
print(model_split_claims("The grant is 2.5 times the daily rate. It is paid in May."))
```

**This step costs money:** 2 short requests.

**You should see:** two lists of two strings each. The wording varies. In the second list, "2.5" must survive intact (the crude `split(".")` broke it). If a list has the wrong number of items, read it: the splitter is also a model and can merge, drop or invent claims. The lesson's Part 7 (an NLI checker, HHEM) needs a model download and loads remote code; we did not run it, so it is not a required step here.

### Step 24c (added 2026-11, deepening) — Score correct, complete and relevant against `reference_answer`

**Do this.** Until now no scorer has read `reference_answer`. This step uses it. The three yes/no questions from lesson section 3.10 are asked of each answer: is it correct (no wrong figure compared with the reference), complete (has every key fact in the reference), and relevant (does it address the question). The judge here is an offline stand-in, so it needs no key and costs nothing. It is a crude word-and-number check, in the same spirit as `numbers_judge` in Step 24. A real run swaps `stand_in_judge` for a model call that asks the same three questions. Create `lab_reference.py`. It uses `golden_starter.jsonl` (Step 18) and `run_output.jsonl` (Step 4).

```python
import json
import re

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

def tokens(text):
    return re.findall(r"[a-z0-9]+", text.lower())

def key_facts(text):
    """Numbers, and words of five or more letters."""
    return {t for t in tokens(text) if t.isdigit() or len(t) >= 5}

def stand_in_judge(question, reference, answer):
    ans = set(tokens(answer))
    numbers_allowed = {t for t in tokens(reference + " " + question) if t.isdigit()}
    new_numbers = {t for t in ans if t.isdigit()} - numbers_allowed
    return {
        "correct": not new_numbers,                    # no figure that is not in the reference or question
        "complete": key_facts(reference) <= ans,       # every key fact of the reference is present
        "relevant": bool(key_facts(question) & ans),   # shares a key word or number with the question
    }

golden = {r["id"]: r for r in load("golden_starter.jsonl")}
runs = {r["id"]: r for r in load("run_output.jsonl")}

rows = []
for qid in ("q01", "q02", "q03", "q05", "q06"):      # answerable and not refused (q04 refused)
    rows.append((qid, golden[qid]["question"], golden[qid]["reference_answer"], runs[qid]["answer"]))
# Two hand-made answers, to give the judge something to fail
rows.append(("q06b", golden["q06"]["question"], golden["q06"]["reference_answer"],
             "The home office grant is 300 euros."))
rows.append(("q05b", golden["q05"]["question"], golden["q05"]["reference_answer"],
             "Tuesday is the shared office day for every team."))

totals = {"correct": 0, "complete": 0, "relevant": 0}
for qid, question, reference, answer in rows:
    verdict = stand_in_judge(question, reference, answer)
    for name, ok in verdict.items():
        totals[name] += ok
    print(qid, {name: ("yes" if ok else "no") for name, ok in verdict.items()})

N = len(rows)
print(f"correct {totals['correct']} of {N}, complete {totals['complete']} of {N}, relevant {totals['relevant']} of {N}")
```

Run `python lab_reference.py`.

**You should see** (our hand arithmetic, not run output):

```text
q01 {'correct': 'yes', 'complete': 'yes', 'relevant': 'yes'}
q02 {'correct': 'no', 'complete': 'no', 'relevant': 'no'}
q03 {'correct': 'yes', 'complete': 'yes', 'relevant': 'yes'}
q05 {'correct': 'yes', 'complete': 'yes', 'relevant': 'yes'}
q06 {'correct': 'yes', 'complete': 'yes', 'relevant': 'yes'}
q06b {'correct': 'yes', 'complete': 'no', 'relevant': 'yes'}
q05b {'correct': 'yes', 'complete': 'no', 'relevant': 'no'}
correct 6 of 7, complete 4 of 7, relevant 5 of 7
```

**Why:** each of the three numbers is reported as a count, never a bare percentage. `q02` fails all three: it answered the leave-days question, so its figure 24 is not in the reference (which has 5 and 31), it lacks the carry-over facts, and it shares no key word with the question. This is the same `q02` that groundedness passed in Step 13. `q06b` is correct and relevant but not complete: it leaves out the probation condition. `q05b` is the weakness of a stand-in: it is rated "correct" because it states no wrong figure at all, even though it does not answer the question. That is why "correct" must never be reported alone. Read the three numbers together, and check any real judge on a few cases you labelled by hand (Step 21). The three counts and the groundedness count measure different things: groundedness asks if the answer is supported by the retrieved text, and these three ask how it compares with `reference_answer` and the question. The stand-in's rules are ours, and a real model judge reads meaning, which this does not. With 7 rows this only shows the mechanism.

**Try it.** Change the `q05b` answer to `"Staff may work from home up to 3 days each week."` and predict all three verdicts before you run. Expected: yes, yes, yes.

**Try it (the lesson's Part 10 example).** Copy the Part 10 code from lesson section 5 into a new file `lab_three.py` and run `python lab_three.py`. No key, no cost. Keep it in its own file and do not import it into the exercise or debug kit: it is a different stand-in from `stand_in_judge` above, and from the kit's `fake_judge.py` (whose signature is `fake_judge(claim, context)`). If the Part 10 function has the same name as the kit's, do not put both in one folder.

**You should see (our arithmetic, not run output):** `correct: 2 of 3`, `complete: 1 of 3`, `relevant: 3 of 3`. If your counts differ, compare the three rows with the reference answer by hand before you suspect the code.

### Step 25 (added 2026-11, deepening) — Golden-set hygiene: strata, split, leakage, personal data, version

**Do this.** Create `lab_hygiene.py`. It reads the dataset and `chunks.jsonl`, adds no field to the dataset, and writes nothing.

```python
import hashlib
import json
import re
import sys
from collections import Counter

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

path = sys.argv[1] if len(sys.argv) > 1 else "golden.jsonl"
golden = load(path)
chunks = load("chunks.jsonl")

def kind(row):
    if not row["answerable"]:
        return "unanswerable"
    return "multi-chunk" if len(row["relevant_chunk_ids"]) > 1 else "single-chunk"

with open(path, "rb") as f:
    version = hashlib.sha256(f.read()).hexdigest()[:12]
print(f"dataset version: {version}")

types = Counter(kind(r) for r in golden)
print("by type: " + ", ".join(f"{k} {v}" for k, v in sorted(types.items())))

docs = Counter()
for r in golden:
    for d in {c.split("#")[0] for c in r["relevant_chunk_ids"]} or {"(none)"}:
        docs[d] += 1
print("by document: " + ", ".join(f"{k} {v}" for k, v in sorted(docs.items())))

test_ids = [r["id"] for i, r in enumerate(golden) if i % 4 == 3]
print("held-out test split (every 4th row): " + ", ".join(test_ids))

leaks = [(r["id"], c["id"]) for r in golden for c in chunks
         if r["question"].lower() in c["text"].lower()]
print(f"leakage: {len(leaks)} golden questions found verbatim in chunks.jsonl")
for qid, cid in leaks:
    print(f"  LEAK {qid} in {cid}")

email = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
pii = [r["id"] for r in golden if email.search(r["question"] + " " + r["reference_answer"])]
print(f"personal-data check: {len(pii)} rows contain an email address")
```

Run `python lab_hygiene.py golden_starter.jsonl`.

**You should see** (the version is any 12 hex characters):

```text
dataset version: 3fa91c0b2d47
by type: multi-chunk 1, single-chunk 5, unanswerable 2
by document: (none) 2, expenses-policy.md 2, leave-policy.md 2, remote-work-policy.md 2
held-out test split (every 4th row): q04, q08
leakage: 0 golden questions found verbatim in chunks.jsonl
personal-data check: 0 rows contain an email address
```

**Now break it.** Add this line to the end of `chunks.jsonl`, then run again. (`golden_starter.jsonl` is unchanged, so the version string is the same.)

```json
{"id": "leak#0", "text": "FAQ. Who must approve a claim above 200 euros? The finance lead."}
```

**You should see:** `leakage: 1 golden questions found verbatim in chunks.jsonl` and `  LEAK q03 in leak#0`. Remove the line again. Edit `golden_starter.jsonl` (change any character) and confirm that the version string changes.

**Why:** this is lesson section 3.16 made executable (all five rules are team advice, not from the docs). The version string goes in every report, so a number can always be traced to the exact file. The type and document counts show whether the set covers single-fact, multi-chunk and unanswerable questions across the documents; the starter set is thin on multi-chunk questions (1 of 8). The held-out split here is a toy rule to show the idea: in real work, pick the split by stratum, and never tune the prompt or chunking on it. If you tune on the whole set, say plainly that the number is not held-out. The leakage check catches only a verbatim copy of a question: a paraphrased answer in the corpus would pass it. The email pattern catches one kind of personal data; names and phone numbers pass it, so read real log questions by hand before you store them (modules 10 and 15).

### Step 26 (added 2026-11, deepening) — Weekly means, an interval, and an alert rule

**Do this.** Create `lab_drift.py`. The weekly numbers are synthetic: groundedness verdicts from a sampled slice of live traffic (supported claims, total claims) for four weeks.

```python
from statsmodels.stats.proportion import proportion_confint

weeks = [(46, 50), (45, 50), (47, 50), (38, 50)]
base_s = sum(s for s, _ in weeks[:3])
base_n = sum(n for _, n in weeks[:3])
base = base_s / base_n
low, high = proportion_confint(base_s, base_n, alpha=0.05, method="wilson")
width = high - low
print(f"baseline weeks 1-3: {base_s}/{base_n} = {base:.3f}, "
      f"interval {low:.3f} to {high:.3f}, width {width:.3f}")
for i, (s, n) in enumerate(weeks, start=1):
    rate = s / n
    drop = base - rate
    flag = "ALERT" if drop > width else "ok"
    print(f"week {i}: {s}/{n} = {rate:.3f}  drop {drop:+.3f}  {flag}")
```

Run `python lab_drift.py`.

**You should see:**

```text
baseline weeks 1-3: 138/150 = 0.920, interval 0.865 to 0.954, width 0.088
week 1: 46/50 = 0.920  drop +0.000  ok
week 2: 45/50 = 0.900  drop +0.020  ok
week 3: 47/50 = 0.940  drop -0.020  ok
week 4: 38/50 = 0.760  drop +0.160  ALERT
```

**Why:** this is the lesson's drift design (section 4.1 and the online-evaluation part of section 6): sample a fixed fraction of live traffic, run the judge, chart weekly means with intervals, and alert on a drop bigger than the interval width. It is team design: no page we opened defines drift or gives a procedure, and Langfuse's trend tracking is the only related documented feature. Weeks 2 and 3 move by 2 points, well inside the noise. Week 4 drops by 16 points, far past the 8.8-point width. Limits: each week alone has only 50 claims, so its own interval is about plus or minus 0.1; the rule catches big drops and misses slow ones. When the alert fires, the first moves are to read the bad cases, then check what changed: embedding model, chunking, prompt or generator model. Re-run the golden set after any of those changes, and keep the old results next to the new ones. Add reviewed bad cases to the golden set (not the raw logs: see Step 25). This step uses no live system; Langfuse's judge settings were not run or verified by us.

### Step 27 (added 2026-11, deepening) — Wrap up Steps 18 to 26 (the last step of the lab)

Write answers to these in your own words.

1. Step 18: your retriever puts a relevant chunk at rank 3 in one version and rank 2 in another. Which of Recall@K, MRR, MAP and NDCG change, and which do not?
2. Step 19: why is the normal interval for 22 of 25 unusable, and what do you use?
3. Step 20: B beat A by 6 questions net. Why was that not enough, and what are discordant questions?
4. Step 21: a judge agrees with you 90% of the time. What two more numbers do you need before you trust it?
5. Step 22: why are refusals left out of the groundedness denominator?
6. Step 23: what does the Citations API guarantee, and what must you check yourself?
7. Step 24c: why is "correct 6 of 7" not enough on its own, and which row shows it?
8. Step 25: name three things you must not do with a golden set. (Think about leakage, tuning and personal data.)

Confirm that you wrote no API key into any file. You are ready for `exercise.md`.
