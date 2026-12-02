# 8.7 Debug task: a hybrid pipeline that looks right and measures wrong

**Time:** about 30 minutes. **Cost:** none (local model, no API key).

The script below runs end to end with no error. It has three faults. Each one matches a common mistake from the lesson. Find them, fix them, and explain each in one sentence. Do not open `solution.md` until you have tried. (A fourth, separate fault on contextual retrieval is at the end of this file, added 2026-11.)

Use the lab environment. Save the code as `debug_hybrid.py` and run `python debug_hybrid.py`. The first run downloads the cross-encoder model.

```python
import re
import numpy as np
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder

FINAL_K = 2
CANDIDATES = 6
RRF_K = 60

chunks = {
    "c1": "Staff may claim taxi fares when public transport is not available.",
    "c2": "Error code TS-999 means the travel system rejected the claim.",
    "c3": "Claims rejected by the travel system must be resubmitted within 30 days.",
    "c4": "Annual leave requests need manager approval two weeks in advance.",
    "c5": "Up to 5 days of unused annual leave may be carried over until 31 March.",
    "c6": "Laptops are replaced every 4 years; request one through form HW-12.",
}
chunk_ids = list(chunks)

golden = [
    {"id": "d1", "question": "What does TS-999 mean?", "relevant_chunk_ids": ["c2"]},
    {"id": "d2", "question": "How long do I have to resubmit a rejected claim?", "relevant_chunk_ids": ["c3"]},
    {"id": "d3", "question": "Which form replaces an old laptop?", "relevant_chunk_ids": ["c6"]},
    {"id": "d4", "question": "Can I carry unused leave into next year?", "relevant_chunk_ids": ["c5"]},
]

# Simulated dense search: hand-written ranked lists, not a real embedding model.
dense_table = {
    "d1": ["c3", "c1", "c4", "c2", "c5", "c6"],
    "d2": ["c2", "c3", "c1", "c4", "c5", "c6"],
    "d3": ["c1", "c4", "c6", "c5", "c3", "c2"],
    "d4": ["c4", "c5", "c1", "c2", "c3", "c6"],
}

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

bm25 = BM25Okapi([tokenize(chunks[c]) for c in chunk_ids])

def bm25_search(question, n):
    scores = bm25.get_scores(question.split(" "))
    order = np.argsort(scores)[::-1][:n]
    return [chunk_ids[i] for i in order if scores[i] > 0]

def rrf(ranked_lists, k=RRF_K):
    scores = {}
    for ranked in ranked_lists:
        for rank, chunk_id in enumerate(ranked, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)

def hybrid(row):
    return rrf([dense_table[row["id"]][:CANDIDATES], bm25_search(row["question"], CANDIDATES)])

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")

def rerank(question, candidate_ids, top_k):
    passages = [chunks[c] for c in candidate_ids]
    ranks = sorted(reranker.rank(question, passages), key=lambda r: r["score"], reverse=True)
    print("   top passage:", passages[ranks[0]["corpus_id"]])
    return [chunk_ids[r["corpus_id"]] for r in ranks[:top_k]]

def recall_at_k(got, relevant, k):
    return len(set(got[:k]) & set(relevant)) / len(relevant)

configs = {
    "dense only": lambda row: dense_table[row["id"]][:FINAL_K],
    "bm25 only": lambda row: bm25_search(row["question"], FINAL_K),
    "hybrid (RRF)": lambda row: hybrid(row)[:FINAL_K],
    "hybrid + rerank": lambda row: rerank(row["question"], hybrid(row)[:FINAL_K], FINAL_K),
}

for name, search in configs.items():
    print(name)
    recalls = [recall_at_k(search(row), row["relevant_chunk_ids"], FINAL_K) for row in golden]
    print(f"  recall@{FINAL_K} per question: {recalls}  mean: {sum(recalls) / len(recalls):.2f}")
```

## Symptoms

1. For the question "What does TS-999 mean?", the `bm25 only` search returns an empty list, even though the text of chunk `c2` contains the exact code. No error is printed. The `bm25 only` row is poor on the questions that contain a code.
2. In the `hybrid + rerank` row, the line "top passage" printed for each question shows a sensible chunk text, but the recall for that row is far lower than the `hybrid (RRF)` row, and the chunk IDs that the row returns do not look like the candidates it was given.
3. Once symptom 2 is dealt with, the `hybrid + rerank` row has exactly the same recall as the `hybrid (RRF)` row on every question: never better, never worse. You expected the reranker to change something.

## What to hand in

For each fault: the line you changed, the new line, and one sentence on why the old line gave that symptom. After your fixes, confirm that `bm25_search("What does TS-999 mean?", 3)` returns the chunk that holds the code, and that every ID returned by the `hybrid + rerank` row was one of the candidates given to the reranker.

---

## Extra fault: contextual retrieval (added 2026-11)

The core task above has three faults. This short extra script has one more, from the contextual retrieval part of the lesson. Cost: none, no API key, no model call. The contexts are hand-written and already on disk. Save as `debug_ctx.py` and run `python debug_ctx.py`.

```python
import re
import numpy as np
from rank_bm25 import BM25Okapi

chunks = {
    "t1": "It must be submitted within 30 days.",
    "t2": "The limit is 40 euros per day.",
    "t3": "Staff may claim taxi fares when public transport is not available.",
}
# Contexts as a model might have written them, read from contexts.json in a real run.
contexts = {
    "t1": "From section 4 of the travel policy, in force since 2024: the deadline for submitting an expense claim.",
    "t2": "From the travel policy: the meal allowance limit on business trips.",
    "t3": "From the travel policy: when taxi fares can be claimed.",
}

ids = list(chunks)
ctx_texts = {c: contexts[c] + "\n\n" + chunks[c] for c in ids}

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

index = BM25Okapi([tokenize(ctx_texts[c]) for c in ids])

def retrieve(question, n):
    scores = index.get_scores(tokenize(question))
    order = np.argsort(scores)[::-1][:n]
    return [ids[i] for i in order if scores[i] > 0]

def build_prompt(question, top_ids):
    sources = "\n\n".join(f"[{c}] {ctx_texts[c]}" for c in top_ids)
    return f"Answer using only these sources and cite the id.\n\n{sources}\n\nQuestion: {question}"

question = "What is the deadline for submitting a travel claim?"
print(build_prompt(question, retrieve(question, 1)))
```

**Symptom 4.** Retrieval works: the right chunk, `t1`, is found. But the prompt sent to the answer model contains "in force since 2024" and "section 4" as if they were part of the source. In a past run an answer told a user that the 30-day rule was "in force since 2024". That date is in no source document; you checked and it appears only in the generated context.

**What to hand in for symptom 4:** the line you changed, the new line, one sentence on why, and what you would do with the context text if reviewers still wanted to see it.
