Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.7 Lab: add hybrid search and a reranker, and measure each

**Time:** about 90 minutes for steps 1 to 15, plus about 40 minutes for steps 16 to 19 (added 2026-11). **Cost:** none on the local route (steps 1 to 14 and 16 to 18). Step 15 (hosted reranker) and step 19 (real contextual retrieval calls to a Claude model) are optional paid routes and say so.

You will build the pipeline from the lesson one stage at a time: BM25, rank fusion (RRF), a cross-encoder reranker. After each stage you measure it on a golden dataset, so every change has one measured effect.

## Setup

**What you need**

- Python 3.10 or later (`sentence-transformers` needs it). Topic 1.1 covered virtual environments.
- A new empty folder, for example `lab87/`. All files below go in it.
- No account. No API key. No environment variable on the local route.

```bash
mkdir lab87 && cd lab87
python -m venv .venv
source .venv/bin/activate
pip install rank-bm25 sentence-transformers numpy
```

The cross-encoder model downloads the first time you load it (step 9). The download size was not checked, so allow for it.

**Which data to use**

- **Fallback route (this lab as written).** A small synthetic policy corpus (20 chunks), 15 golden questions, and a simulated dense search. Use this if your 8.6 work is not usable, and also for the first run even if it is, so that your numbers can be checked against the ones given here.
- **Your own route.** Step 14 repeats the measurement on your own 8.5 pipeline and 8.6 dataset. That step is what the topic outcome asks for.

**Important about the simulated dense search.** In the fallback route there is no real embedding model. `dense_mock.json` holds ranked lists that the content team wrote by hand, to behave like an embedding search that is good at meaning and weak on exact codes. It exists so the lab needs no account and gives repeatable numbers. It is not a measurement of any real embedding model. On your own data (step 14) the dense search is your real 8.5 function.

---

## Step 1. Create the corpus

Create `chunks.json`. It maps chunk ID to text. All data is invented.

```json
{
  "c01": "Full-time staff receive 20 days of annual leave per year.",
  "c02": "Up to 5 days of unused annual leave may be carried over and must be used by 31 March.",
  "c03": "Staff who are ill must tell their manager before 10:00 on the first day of absence.",
  "c04": "A doctor's note is required after 3 consecutive days of sick leave.",
  "c05": "Staff may claim taxi fares when public transport is not available.",
  "c06": "Error code TS-999 means the travel system rejected the claim.",
  "c07": "Claims rejected by the travel system must be resubmitted within 30 days.",
  "c08": "Meals on business trips are reimbursed up to 40 euros per day.",
  "c09": "Every expense claim needs an itemised receipt; card slips alone are not accepted.",
  "c10": "Employees may work from home up to 3 days per week with manager agreement.",
  "c11": "Laptops are replaced every 4 years; request a replacement through form HW-12.",
  "c12": "Passwords must be at least 14 characters and changed when a compromise is suspected.",
  "c13": "Report a suspected security incident to the helpdesk within 1 hour; use code SEC-4 on the ticket.",
  "c14": "Each employee has a training budget of 1,500 euros per calendar year.",
  "c15": "Courses over 500 euros need written approval from the department head.",
  "c16": "Parents may take 16 weeks of paid parental leave, which can be split into two blocks.",
  "c17": "Resignation requires one month of written notice.",
  "c18": "The probation period lasts 6 months, and either side may end employment with two weeks notice during it.",
  "c19": "Overtime must be approved in advance and is paid at 1.5 times the normal hourly rate.",
  "c20": "Visitors must be registered at reception and wear a badge at all times."
}
```

**You should see:** nothing yet. This is a data file.
**Why:** a retriever returns chunk IDs, and the golden dataset is labelled by chunk ID (8.6). Keep IDs stable.

## Step 2. Create the golden dataset

Create `golden.jsonl`: one JSON object per line. The field names are the 8.6 names. Do not rename them.

```json
{"id": "q01", "question": "What does TS-999 mean?", "reference_answer": "The travel system rejected the claim.", "relevant_chunk_ids": ["c06"], "answerable": true}
{"id": "q02", "question": "Which form do I use for HW-12?", "reference_answer": "It is the laptop replacement request form.", "relevant_chunk_ids": ["c11"], "answerable": true}
{"id": "q03", "question": "What do I put on the ticket for SEC-4?", "reference_answer": "Use code SEC-4 for a suspected security incident.", "relevant_chunk_ids": ["c13"], "answerable": true}
{"id": "q04", "question": "How many vacation days do new starters get each year?", "reference_answer": "20 days of annual leave.", "relevant_chunk_ids": ["c01"], "answerable": true}
{"id": "q05", "question": "Can I take time off to look after a newborn?", "reference_answer": "Yes, 16 weeks of paid parental leave.", "relevant_chunk_ids": ["c16"], "answerable": true}
{"id": "q06", "question": "What happens if my laptop is too old?", "reference_answer": "Laptops are replaced every 4 years via form HW-12.", "relevant_chunk_ids": ["c11"], "answerable": true}
{"id": "q07", "question": "Can unused leave be carried over, and by when?", "reference_answer": "Up to 5 days, used by 31 March.", "relevant_chunk_ids": ["c02"], "answerable": true}
{"id": "q08", "question": "Can I claim a taxi, and what receipt do I need?", "reference_answer": "Taxi fares when there is no public transport; an itemised receipt.", "relevant_chunk_ids": ["c05", "c09"], "answerable": true}
{"id": "q09", "question": "What is the training budget and when is approval needed?", "reference_answer": "1,500 euros a year; approval for courses over 500 euros.", "relevant_chunk_ids": ["c14", "c15"], "answerable": true}
{"id": "q10", "question": "How long must I stay on after I quit?", "reference_answer": "One month of written notice.", "relevant_chunk_ids": ["c17"], "answerable": true}
{"id": "q11", "question": "Do I need a doctor's note for being off sick?", "reference_answer": "After 3 consecutive days.", "relevant_chunk_ids": ["c04"], "answerable": true}
{"id": "q12", "question": "How is overtime paid?", "reference_answer": "1.5 times the normal hourly rate.", "relevant_chunk_ids": ["c19"], "answerable": true}
{"id": "q13", "question": "What are the password rules?", "reference_answer": "At least 14 characters.", "relevant_chunk_ids": ["c12"], "answerable": true}
{"id": "q14", "question": "Meal allowance on a business trip?", "reference_answer": "Up to 40 euros per day.", "relevant_chunk_ids": ["c08"], "answerable": true}
{"id": "q15", "question": "What is the pet insurance policy?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
```

**You should see:** nothing yet.
**Why:** the set mixes the two kinds of question the lesson asks for. q01 to q03 contain exact terms (codes). q04, q05, q06 and q10 are paraphrases that share few or no words with their chunk. q08 and q09 need two chunks. q15 has no answer in the corpus, so it has no relevant chunks.

## Step 3. Create the simulated dense search

Create `dense_mock.json`. Each key is a question ID; the value is a ranked list of 8 chunk IDs, best first.

```json
{
  "q01": ["c07", "c05", "c08", "c09", "c06", "c13", "c11", "c12"],
  "q02": ["c10", "c14", "c12", "c11", "c05", "c09", "c08", "c13"],
  "q03": ["c12", "c20", "c03", "c13", "c11", "c07", "c05", "c09"],
  "q04": ["c01", "c02", "c16", "c14", "c10", "c19", "c17", "c18"],
  "q05": ["c16", "c01", "c02", "c03", "c17", "c18", "c10", "c04"],
  "q06": ["c11", "c12", "c14", "c05", "c13", "c20", "c09", "c08"],
  "q07": ["c02", "c01", "c16", "c03", "c04", "c10", "c14", "c17"],
  "q08": ["c05", "c08", "c07", "c09", "c13", "c10", "c14", "c15"],
  "q09": ["c14", "c11", "c15", "c10", "c19", "c08", "c20", "c12"],
  "q10": ["c18", "c16", "c19", "c01", "c17", "c02", "c03", "c04"],
  "q11": ["c03", "c04", "c01", "c02", "c16", "c10", "c17", "c18"],
  "q12": ["c19", "c10", "c17", "c14", "c15", "c08", "c09", "c05"],
  "q13": ["c12", "c13", "c11", "c20", "c19", "c17", "c14", "c15"],
  "q14": ["c08", "c05", "c09", "c07", "c10", "c14", "c15", "c19"],
  "q15": ["c14", "c16", "c20", "c10", "c01", "c02", "c03", "c04"]
}
```

**You should see:** nothing yet.
**Why:** look at q01, q02, q03 and q10. The right chunk is at rank 5, 4, 4 and 5. The simulated dense search is weak on exact codes and on q10. That gives the other stages something to fix, and some of it they will not fix. Stage 1 can only hand over 8 candidates per method.

## Step 4. BM25 search

Create `hybrid_lab.py` and put this at the top. It is the lesson's part 1, with the data loaded from files.

```python
import json
import re
import time
import numpy as np
from rank_bm25 import BM25Okapi

with open("chunks.json") as f:
    chunks = json.load(f)
chunk_ids = list(chunks)

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

bm25 = BM25Okapi([tokenize(chunks[c]) for c in chunk_ids])

def bm25_search(query, n):
    scores = bm25.get_scores(tokenize(query))
    order = np.argsort(scores)[::-1][:n]
    return [chunk_ids[i] for i in order if scores[i] > 0]

if __name__ == "__main__":
    print(bm25_search("What does TS-999 mean?", 3))
    print(bm25_search("How long must I stay on after I quit?", 3))
    print(bm25_search("What happens if my laptop is too old?", 3))
```

**Before you run it, predict** what each of the three lines prints.

Run `python hybrid_lab.py`.

**You should see**

- Line 1: `['c06']`. Only the tokens `ts` and `999` appear in any chunk. "mean" does not match "means" because there is no stemming.
- Line 2: a list that does **not** contain `c17`. The chunk "Resignation requires one month of written notice." shares no word with the question. It may print an empty list or a chunk that matched only a word like "must".
- Line 3: a list that does **not** contain `c11`. "laptop" does not match "Laptops". Expect, at most, a chunk that shares only a small word such as "is".

**Why:** BM25 matches words, nothing else. It nails the exact code and is blind to paraphrases. This is the strength and weakness from lesson section 3.1. Note down what lines 2 and 3 actually printed.

## Step 5. Reciprocal Rank Fusion

**File layout rule for the rest of this lab.** `hybrid_lab.py` has exactly one `if __name__ == "__main__":` block, and it is always the last thing in the file. Every new function goes above it. Every new test line goes inside it. Never add a second `__main__` block. For this step, cut the current `__main__` block, paste the code below where it was, then paste the block back underneath.

Add to `hybrid_lab.py`, above the `if __name__` block:

```python
def rrf(ranked_lists, k=60):
    scores = {}
    for ranked in ranked_lists:
        for rank, chunk_id in enumerate(ranked, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)
```

Temporarily test it by replacing the body (the lines inside) of the `__main__` block with this single line:

```python
    print(rrf([["c3", "c1", "c4"], ["c2", "c3"]]))
```

**Work it by hand first** with `k = 60`: c3 gets 1/61 + 1/62; c2 gets 1/61; c1 gets 1/62; c4 gets 1/63.

**You should see:** `['c3', 'c2', 'c1', 'c4']`.

**Why:** c3 appears in both lists, so its two small scores add up and it wins, even though it was only second in the BM25 list. c2 beats c1 because rank 1 in one list (1/61 = 0.01639) is worth more than rank 2 (1/62 = 0.01613). No raw BM25 or cosine score is used, so the different scales cannot interfere. Also note that the name of the constant here, `k`, is not a result count: the output has 4 items because there are 4 distinct chunks.

Restore the `__main__` block to the three BM25 prints, or delete them. You do not need them again.

## Step 6. Load the dataset, the dense search and Recall@K

Add this above the `if __name__` block (it holds module-level code, not a function call inside the block):

```python
with open("golden.jsonl") as f:
    golden = [json.loads(line) for line in f if line.strip()]
with open("dense_mock.json") as f:
    dense_table = json.load(f)

id_of = {row["question"]: row["id"] for row in golden}

def dense_search(query, n):
    # Stand-in for your 8.5 function. In step 14 you replace this with the real one.
    return dense_table[id_of[query]][:n]

def recall_at_k(got, relevant, k):
    relevant = set(relevant)
    return len(set(got[:k]) & relevant) / len(relevant)

FINAL_K = 3        # same for every configuration
CANDIDATES = 8     # wider first-stage list for fusion and reranking

# Module level, so every later function and the __main__ block can use it.
rows = [r for r in golden if r["relevant_chunk_ids"]]
```

Now replace the contents of the `__main__` block with a first measurement:

```python
    print(len(rows), "questions scored,", len(golden) - len(rows), "skipped")
    total = sum(recall_at_k(dense_search(r["question"], FINAL_K), r["relevant_chunk_ids"], FINAL_K) for r in rows)
    print(f"dense only  recall@{FINAL_K} = {total / len(rows):.2f}")
```

**You should see**

```text
14 questions scored, 1 skipped
dense only  recall@3 = 0.68
```

**Why:** 14 answerable questions are scored. q15 has no relevant chunks and is skipped, because recall would divide by zero. By hand: dense finds the right chunk in the top 3 for 9 questions, half of q08's two chunks, and nothing for q01, q02, q03 and q10. That is 9.5 / 14 = 0.68. If you get a different number, check `dense_mock.json` for a typo before going on. This is your baseline. At K = 3, one question is worth 1/14 = 0.07.

## Step 7. Measure BM25 alone

Replace the measurement with a loop over configurations. This keeps the shape the lesson uses: every configuration is a function from question to chunk IDs.

Do two things. First, paste the two functions `evaluate` and `show` above the `__main__` block. Second, **delete the whole previous `if __name__ == "__main__":` block (the line and everything under it) and paste the new one below in its place.** The file must still end with exactly one `__main__` block. Note that `rows` is no longer defined inside it: it already exists at module level from step 6.

```python
def evaluate(search, rows):
    per_question = {}
    start = time.perf_counter()
    for r in rows:
        got = search(r["question"])
        per_question[r["id"]] = recall_at_k(got, r["relevant_chunk_ids"], FINAL_K)
    ms = (time.perf_counter() - start) * 1000 / len(rows)
    return per_question, ms

def show(name, per_question, ms):
    full = sum(1 for v in per_question.values() if v == 1.0)
    avg = sum(per_question.values()) / len(per_question)
    print(f"{name:18} recall@{FINAL_K}={avg:.2f}  fully found {full}/{len(per_question)}  {ms:.1f} ms/query")

if __name__ == "__main__":
    results = {}
    results["dense only"] = evaluate(lambda q: dense_search(q, FINAL_K), rows)
    results["bm25 only"] = evaluate(lambda q: bm25_search(q, FINAL_K), rows)
    for name, (per_question, ms) in results.items():
        show(name, per_question, ms)
```

**You should see:** the dense row unchanged at `recall@3=0.68`, with `fully found 9/14`, and a `bm25 only` row.

**What to expect for BM25, and why:** The exact number depends on `rank_bm25` scoring and was not run by the content team. Predict it before you read it. It should find q01, q02 and q03 (exact codes). It should fail on q06 and q10, which share no useful words with their chunks. Print `results["bm25 only"][0]` to see the per-question values and check your predictions. Write down the recall and the questions it failed.

## Step 8. Measure hybrid search

Add the function above the `__main__` block, and the two snippets after it inside the `__main__` block (indented four spaces, under the existing lines):

```python
def hybrid(q):
    return rrf([dense_search(q, CANDIDATES), bm25_search(q, CANDIDATES)])
```

In `__main__`, add one line after the `bm25 only` line:

```python
    results["hybrid (RRF)"] = evaluate(lambda q: hybrid(q)[:FINAL_K], rows)
```

Also add, to inspect the fusion on the three exact-code questions:

```python
    for qid in ("q01", "q02", "q03"):
        q = next(r["question"] for r in rows if r["id"] == qid)
        print(qid, "dense:", dense_search(q, CANDIDATES)[:5], "bm25:", bm25_search(q, CANDIDATES)[:3], "fused:", hybrid(q)[:3])
```

**You should see:** for q01, q02 and q03 the right chunk (c06, c11, c13) is first in the fused list. The dense list had it at rank 5, 4 and 4. BM25 put it at rank 1, so it collects a high RRF score from BM25 plus a smaller one from dense, and beats chunks that appear in only one list.

**Then compare the table.** The hybrid row should have a recall at least as high as dense only on q01 to q03, which BM25 rescues. Whether it loses anything elsewhere, for example on a paraphrase question where BM25 pushes a wrong chunk up, is for you to find. Do not guess: step 11 lists it per question. `fully found` for hybrid is a count out of 14. Write it down.

**Why:** this is the lesson's central claim, measured. Hybrid keeps dense's meaning matches and adds BM25's exact matches. Remember q10: BM25 has no word to match on, so hybrid has only dense's rank-5 position for c17 and may still leave it outside the top 3.

## Step 9. Add the reranker

Append above the `__main__` block:

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")

def rerank(query, candidate_ids, top_k, verbose=False):
    passages = [chunks[c] for c in candidate_ids]
    ranks = sorted(reranker.rank(query, passages), key=lambda r: r["score"], reverse=True)
    if verbose:
        for r in ranks:
            print(f"{r['score']:.2f}\t{candidate_ids[r['corpus_id']]}")
    return [candidate_ids[r["corpus_id"]] for r in ranks[:top_k]]
```

Try it once on q10, which hybrid probably misses. Add to `__main__`:

```python
    q10 = next(r["question"] for r in rows if r["id"] == "q10")
    print("hybrid candidates:", hybrid(q10))
    print(rerank(q10, hybrid(q10), FINAL_K, verbose=True))
```

**You should see**

- The first run downloads the model, so it is slow. This is not the reranker's real speed.
- A list of scores, one per candidate, with the best first. **Some scores are negative or above 1.** That is normal: these are raw logits, not probabilities. Use them only for order.
- `c17` is in the hybrid candidate list (dense had it at rank 5 and the candidates keep 8).
- Whether `c17` ends in the top 3 is for you to see. Do not assume the reranker succeeds. Write down where it placed `c17` and its score.

**Why:** the reranker reads the question and each chunk together, so it can see that "stay on after I quit" is about notice at resignation, which no word-matching can. It can only do this because `c17` was in the candidate list. If stage 1 had not delivered it, no reranker could.

## Step 10. The four-row table

Add the fourth configuration. Keep `verbose` off, or the printing distorts the timing.

```python
    results["hybrid + rerank"] = evaluate(lambda q: rerank(q, hybrid(q), FINAL_K), rows)
```

Remove the debugging prints from steps 8 and 9 if you like, then run.

**You should see:** four rows. The dense row is `0.68`, `9/14`. For the others, your numbers. Latency should rise down the table, with `hybrid + rerank` clearly the slowest because the cross-encoder scores every candidate pair. The first query of that row also pays some one-off start-up cost.

**Check that the comparison is fair.** Every row used `FINAL_K = 3`. The reranker got `CANDIDATES = 8` (up to 16 in a fused list, because the two lists may name different chunks) and its output was cut to 3. Never give one row more results than another.

Copy the table into a file `lab_report.md`. Under it write two lines in your own words: what each stage fixed, and what it did not fix.

## Step 11. Wins and losses per question

An average hides what changed. Add this at the end of the `__main__` block (inside it, indented four spaces):

```python
    base = results["dense only"][0]
    for name, (per_question, ms) in results.items():
        if name == "dense only":
            continue
        wins = [q for q in per_question if per_question[q] > base[q]]
        losses = [q for q in per_question if per_question[q] < base[q]]
        print(f"{name:18} wins vs dense: {wins}  losses vs dense: {losses}")
```

**You should see:** for each row, the question IDs it improved and the ones it made worse. Expect hybrid's wins to include some of q01, q02, q03. A "loss" is a question where the new method is worse than dense alone. If you have any, find out why by looking at the fused list for that question.

**Why:** with 14 questions, one question is 0.07 of recall. A change of one or two questions is not a proven effect. The honest way to report is counts plus the list of questions, not a bare percentage. Write in `lab_report.md` which differences you consider real and which are within noise, and why.

## Step 12. Log every stage

When a wrong chunk reaches the answer step you need to know which stage let it in. Add the `trace` function above the `__main__` block. It uses the module-level `FINAL_K` and `CANDIDATES`. Then, inside the existing `__main__` block, add one line at the end. Do not create a second `__main__` block.

```python
def trace(q):
    dense = dense_search(q, CANDIDATES)
    bm = bm25_search(q, CANDIDATES)
    fused = rrf([dense, bm])
    final = rerank(q, fused, FINAL_K)
    for c in fused:
        print(c,
              "dense", dense.index(c) + 1 if c in dense else "-",
              "bm25", bm.index(c) + 1 if c in bm else "-",
              "fused", fused.index(c) + 1,
              "rerank", final.index(c) + 1 if c in final else "-")

```

The line to add at the end of the existing `__main__` block:

```python
    trace(next(r["question"] for r in rows if r["id"] == "q10"))
```

(Delete the earlier `q10` lines first if you added them, to avoid noise.)

**You should see:** one line per fused candidate showing its rank at each stage. The rerank column shows only the chunks that survived the cut to 3; `-` means cut. The line for `c17` tells you whether the reranker rescued it.

**Why:** this is the observability advice from the lesson. Without it, a hybrid pipeline cannot be debugged.

## Step 13. Break it on purpose

Make two changes, one at a time, run, and write down what you see. Undo each afterwards.

1. **Rerank only the final top-k.** Change the last config to `rerank(q, hybrid(q)[:FINAL_K], FINAL_K)`.
   **You should see:** `hybrid + rerank` has exactly the same recall as `hybrid (RRF)`, on every question. The reranker was handed the same 3 chunks hybrid already chose, so it could only reorder them, and Recall@3 ignores order. This is common mistake 5.
2. **Tokenize the query differently.** In `bm25_search`, replace `tokenize(query)` with `query.split(" ")`.
   **You should see:** `bm25_search("What does TS-999 mean?", 3)` returns `[]`. There is no error. The tokens `TS-999` and `mean?` never match the lowercase, punctuation-free tokens in the index. This is common mistake 1.

## Step 14. Repeat on your own 8.6 dataset

This is the part the topic outcome asks for.

1. Copy your 8.6 `golden.jsonl` and your 8.5 chunk store into the folder. If your field names differ from `question` and `relevant_chunk_ids`, change the code, not your dataset.
2. Build `chunks` as a dict of chunk ID to text from your 8.5 chunks.
3. Replace `dense_search` with a function that calls your real 8.5 retrieval and returns chunk IDs, best first. Embed stored chunks with `input_type="document"` and the query with `input_type="query"`, as in 8.3.
4. Set `FINAL_K` as in your 8.6 report, and `CANDIDATES` to at least 3 times `FINAL_K`.
5. Run the four rows and the wins and losses.
6. Write the report to a file named `report_8_6.md`. It must contain: the four-row table (Recall@K, count of questions fully found out of the number scored, and ms per query), the wins and losses list against dense only by question ID, which differences you consider noise, and what you would do next.

**Gate:** this step is done only when `report_8_6.md` exists and has all four table rows with counts and latency. The exercise repeats this requirement. If your 8.6 work is unusable, say so at the top of the file and use the synthetic set instead.

**You should see:** four rows on your data. They may be very different from step 10. A stage that did nothing on your data is a valid finding. Say so.

## Step 15 (optional). Hosted reranker, paid

Skip this unless you want to compare. It needs a MongoDB Atlas account and a model API key. It is paid per token. Prices and any free tier were not verified. Rough arithmetic for this lab's data, using the lab's formula (query tokens x documents + sum of document tokens): about 12 chunks per query, about 20 tokens per chunk, about 10 tokens per query. Per query that is 10 x 12 + 12 x 20 = 360 tokens. For 14 queries that is about 5,000 tokens. These sizes are estimates, not measurements: a few thousand tokens in all. Log `total_tokens` to get the real figure and check the pricing page. It should be a very small cost.

Set the key in your shell, never in a file:

```bash
pip install -U voyageai
export VOYAGE_API_KEY="<your model API key>"
```

```python
import voyageai

vo = voyageai.Client()  # reads VOYAGE_API_KEY from the environment

def rerank_voyage(query, candidate_ids, top_k):
    passages = [chunks[c] for c in candidate_ids]
    reranking = vo.rerank(query, passages, model="rerank-3", top_k=top_k)
    return [candidate_ids[r.index] for r in reranking.results]
```

Add a fifth row with `rerank_voyage` and compare it to the local row. Log `reranking.total_tokens` for one call.

**You should see:** a fifth row. Whether it beats the local model on 14 questions is probably within noise. Your chunks leave your machine on this route.

---

# Contextual retrieval steps (added 2026-11)

Steps 16 to 18 are free and need no key. They use a new tiny corpus in the same lab folder, with contexts that **the content team wrote by hand** to stand in for model-generated ones. Step 19 is optional, calls a paid API, and needs `ANTHROPIC_API_KEY` set in your shell (never in a file).

**What the hand-written contexts do and do not show.** They show the mechanism: what happens to BM25 when context text is added before indexing. They are not a measurement of any model, and they were written with the questions in view, so they flatter the result. That is the leakage warning from lesson section 7, happening on purpose so you can see it. Five questions are also far too few to prove an effect.

## Step 16 (added 2026-11). Create the chunks that lost their context

Create `ctx_chunks.json`. Each chunk was cut out of a document and no longer says what it is about. All data is invented.

```json
{
  "t1": "The limit is 40 euros per day.",
  "t2": "It must be submitted within 30 days.",
  "t3": "Staff may claim taxi fares when public transport is not available.",
  "r1": "The limit is 3 days per week.",
  "r2": "It must be approved in advance by the manager."
}
```

Create `ctx_golden.jsonl`:

```json
{"id": "x1", "question": "What is the meal allowance limit on business trips?", "reference_answer": "40 euros per day.", "relevant_chunk_ids": ["t1"], "answerable": true}
{"id": "x2", "question": "How many days a week can I work remotely?", "reference_answer": "3 days per week.", "relevant_chunk_ids": ["r1"], "answerable": true}
{"id": "x3", "question": "What is the deadline for submitting a travel claim?", "reference_answer": "Within 30 days.", "relevant_chunk_ids": ["t2"], "answerable": true}
{"id": "x4", "question": "Do I need approval before working from home?", "reference_answer": "Yes, the manager must approve in advance.", "relevant_chunk_ids": ["r2"], "answerable": true}
{"id": "x5", "question": "When can I claim a taxi?", "reference_answer": "When public transport is not available.", "relevant_chunk_ids": ["t3"], "answerable": true}
```

Create `contexts_mock.json` (hand-written, one short context per chunk, keyed by chunk ID):

```json
{
  "t1": "From the travel policy: the meal allowance limit on business trips.",
  "t2": "From the travel policy: the deadline for submitting an expense claim for a trip.",
  "t3": "From the travel policy: when taxi fares can be claimed.",
  "r1": "From the remote work policy: how many days per week staff may work from home.",
  "r2": "From the remote work policy: manager approval needed before working from home."
}
```

**You should see:** nothing yet. These are data files.
**Why:** "The limit is 40 euros per day." and "The limit is 3 days per week." look almost the same and say nothing about meals or remote work. This is the problem in lesson 3.8: the chunk lost the facts around it. t3 is a control: it already names its subject. x2 is a second kind of control: its words already appear in the chunk.

## Step 17 (added 2026-11). Measure plain BM25 against contextual BM25

Create `ctx_lab.py`:

```python
import json
import re
import numpy as np
from rank_bm25 import BM25Okapi

CONTEXT_FILE = "contexts_mock.json"
FINAL_K = 1   # tiny corpus, so only the top result counts

with open("ctx_chunks.json") as f:
    chunks = json.load(f)
with open(CONTEXT_FILE) as f:
    contexts = json.load(f)
with open("ctx_golden.jsonl") as f:
    golden = [json.loads(line) for line in f if line.strip()]

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

def make_search(texts):
    ids = list(texts)
    index = BM25Okapi([tokenize(texts[i]) for i in ids])
    def search(query, n):
        scores = index.get_scores(tokenize(query))
        order = np.argsort(scores)[::-1][:n]
        return [ids[i] for i in order if scores[i] > 0]
    return search

ctx_texts = {c: contexts[c] + "\n\n" + chunks[c] for c in chunks}

plain = make_search(chunks)
contextual = make_search(ctx_texts)

if __name__ == "__main__":
    for name, search in (("plain bm25", plain), ("contextual bm25", contextual)):
        found = 0
        for row in golden:
            got = search(row["question"], FINAL_K)
            ok = bool(set(got) & set(row["relevant_chunk_ids"]))
            found += ok
            print(f"{name:16} {row['id']} got {got} wanted {row['relevant_chunk_ids']} {'ok' if ok else 'MISS'}")
        print(f"{name:16} found {found}/{len(golden)} at top-{FINAL_K}\n")
```

**Before you run it, predict** which questions plain BM25 will miss. Remember: no stemming, and the query must share a word with the chunk. Then run `python ctx_lab.py`.

**You should see**

- Plain BM25: `x4` is a miss, because "approval" and "approved" are different words and the chunk shares no other useful word with the question. `x3` should also miss or land on a wrong chunk, because "deadline", "submitting", "travel" and "claim" are not in "It must be submitted within 30 days." `x1` has no clear lead: "The limit is 40 euros per day." and "The limit is 3 days per week." share the same query words, so the order between t1 and r1 is arbitrary. `x2` and `x5` should be found, because their words are in the chunks.
- Contextual BM25: `x1`, `x3` and `x4` should now be found, because the context text contains "meal allowance", "deadline", "submitting" and "claim" for x3 ("travel" appears in every travel-policy context, so it does not separate t2 from t1 or t3), and "approval" for x4. `x2` and `x5` should still be found.
- Write down the two found counts. Your exact numbers depend on `rank_bm25`; if a result differs from what is described here, print the scores for that question before deciding who is wrong.

**Why:** the index now contains the words the chunk lost. BM25 matches on words, so adding the words that were missing is what lets it match. Dense search gets the same help when you embed `context + chunk`. Here you only changed the BM25 side, to keep the lab free of an embedding model. Also remember the caveat above: the contexts were written with these questions in view, so this lab demonstrates the mechanism but overstates the size of the effect. Do not quote its numbers as a result.

## Step 18 (added 2026-11). Keep the context separate, and read it

Index `context + chunk`. For the answer step you have two safe choices. Choice A: give it the original chunk only. Choice B: give it the context labelled as generated and kept separate from the chunk (the Anthropic page suggests the labelled form may help answers; this lab does not measure that). Never give it the two merged and unlabelled. Add this above the `if __name__` block in `ctx_lab.py`:

```python
def for_answer_step(chunk_id):
    # Choice A: original chunk only
    return f"[{chunk_id}] {chunks[chunk_id]}"

def for_answer_step_labelled(chunk_id):
    # Choice B: context labelled as generated, kept separate from the chunk
    return f"[{chunk_id}] CONTEXT (generated, not source): {contexts[chunk_id]}\nCHUNK: {chunks[chunk_id]}"
```

Add these lines at the end of the `__main__` block, indented:

```python
    print(for_answer_step("t1"))
    print(for_answer_step_labelled("t1"))
```

**You should see:** `[t1] The limit is 40 euros per day.` for choice A, and a labelled two-line view for choice B. In both, the context is either absent or clearly marked as generated.

**Why:** the context is a model's description, not the source. If you hand it to the answer step merged in and unlabelled, as if it were source text, an answer can cite a fact that appears only in the generated context (common mistake 15). Choice B keeps the label so the model, and any reviewer, can tell them apart. Which choice answers better is something to test on your own dataset, not assume. Now do the review that mistake 17 asks for: open `contexts_mock.json`, and for each context check that every fact in it is in the document it claims to come from. Here the "documents" are your chunk list, so check that nothing is invented. For real generated contexts, this review is how you catch an invented fact.

## Step 19 (added 2026-11, optional, paid). Generate real contexts and cache them

Skip this unless you want to see a model write the contexts. It calls a Claude model once per chunk, 5 calls in all, with very short prompts. The cost should be very small, but live prices were not checked, so look at the current pricing page first. It needs an Anthropic API key with billing.

```bash
pip install -U anthropic
export ANTHROPIC_API_KEY="<your key>"
```

Create `ctx_real.py`. It is the lesson's Part 5 with the same JSON cache. The whole document for each chunk is written inline below, to keep this step self-contained:

```python
import json, os
import anthropic

client = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY from the environment
MODEL_NAME = "claude-haiku-5-5"  # the cookbook's ID; re-check before relying on it

DOC_PROMPT = "<document>\n{doc_content}\n</document>"
CHUNK_PROMPT = """Here is the chunk we want to situate within the whole document
<chunk>
{chunk_content}
</chunk>

Please give a short succinct context to situate this chunk within the overall document for the purposes of improving search retrieval of the chunk.
Answer only with the succinct context and nothing else."""

docs = {
    "travel": "Travel policy. Meals on business trips: The limit is 40 euros per day. Expense claims: It must be submitted within 30 days. Taxis: Staff may claim taxi fares when public transport is not available.",
    "remote": "Remote work policy. Days: The limit is 3 days per week. Approval: It must be approved in advance by the manager.",
}
doc_of = {"t1": "travel", "t2": "travel", "t3": "travel", "r1": "remote", "r2": "remote"}

with open("ctx_chunks.json") as f:
    chunks = json.load(f)

CACHE = "contexts_real.json"
contexts = json.load(open(CACHE)) if os.path.exists(CACHE) else {}

for chunk_id in chunks:          # chunks of one document run back to back
    if chunk_id in contexts:
        continue
    resp = client.messages.create(
        model=MODEL_NAME, max_tokens=2048,
        messages=[{"role": "user", "content": [
            {"type": "text", "text": DOC_PROMPT.format(doc_content=docs[doc_of[chunk_id]]),
             "cache_control": {"type": "ephemeral"}},
            {"type": "text", "text": CHUNK_PROMPT.format(chunk_content=chunks[chunk_id])},
        ]}],
    )
    contexts[chunk_id] = resp.content[0].text
    print(chunk_id, "created:", resp.usage.cache_creation_input_tokens,
          "read:", resp.usage.cache_read_input_tokens)
    with open(CACHE, "w") as f:
        json.dump(contexts, f)

print(json.dumps(contexts, indent=2))
```

Run it twice.

**You should see**

- First run: five printed lines and then the contexts. Both cache counts should be 0, because these documents are far shorter than the minimum cacheable length (512 tokens for Haiku 5.5). There is no error. This is common mistake 14, shown safely. If you see non-zero counts, note that and check the current docs.
- Second run: no calls, no cost, only the printed contexts. The JSON file is the cost control (common mistake 13).
- The model's contexts are more varied than your hand-written ones, and may be wrong in small ways. Read each against the document text above. `resp.content[0].text` is the content team's reading of the response shape. If it fails, check the current Messages API docs.

Now change `CONTEXT_FILE` in `ctx_lab.py` to `"contexts_real.json"` and run it again. Compare the found counts with step 17. Real contexts were not written with your questions in view, so this is a fairer test, though still five questions. Write two lines in `lab_report.md`: what changed between mock and real contexts, and why five questions cannot settle it.

---

## Clean up and what you keep

Keep the whole folder. Topic 8.8 and the module lab build on it. Do not commit `.venv`. There are no secrets in any file. If you did step 19, `contexts_real.json` holds model output only, no key, but keep it out of version control anyway, and never paste the key into any file.
