Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.7 Worked reference answers

## Part 1. Exercise

This is one reasonable answer, not the only one. Compare decisions, not wording.

### `hybrid_kb.py`

```python
import re
import numpy as np
from rank_bm25 import BM25Okapi


def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())


def make_bm25_search(chunks):
    ids = list(chunks)
    bm25 = BM25Okapi([tokenize(chunks[i]) for i in ids])

    def search(query, n):
        scores = bm25.get_scores(tokenize(query))
        order = np.argsort(scores)[::-1][:n]
        return [ids[i] for i in order if scores[i] > 0]

    return search


def rrf(ranked_lists, k=60, weights=None):
    if weights is None:
        weights = [1.0] * len(ranked_lists)
    if len(weights) != len(ranked_lists):
        raise ValueError("weights needs one number per ranked list")
    scores = {}
    for ranked, weight in zip(ranked_lists, weights):
        for rank, chunk_id in enumerate(ranked, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + weight / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)


def rerank(query, candidate_ids, chunks, top_k, order_fn):
    if not candidate_ids:
        return []
    passages = [chunks[c] for c in candidate_ids]
    positions = order_fn(query, passages)
    return [candidate_ids[p] for p in positions][:top_k]


def cross_encoder_order_fn():
    from sentence_transformers import CrossEncoder
    model = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")

    def order_fn(query, passages):
        ranks = sorted(model.rank(query, passages), key=lambda r: r["score"], reverse=True)
        return [r["corpus_id"] for r in ranks]

    return order_fn


def recall_at_k(got, relevant, k):
    relevant = set(relevant)
    return len(set(got[:k]) & relevant) / len(relevant)


def _ranks(ranked):
    return {chunk_id: pos for pos, chunk_id in enumerate(ranked, start=1)}


def explain(query, chunks, dense_search, bm25_search, order_fn, candidates, final_k):
    dense = dense_search(query, candidates)
    bm = bm25_search(query, candidates)
    fused = rrf([dense, bm])[:candidates]
    final = rerank(query, fused, chunks, len(fused), order_fn)
    d, b, f, r = _ranks(dense), _ranks(bm), _ranks(fused), _ranks(final)
    return [
        {
            "id": c,
            "dense_rank": d.get(c),
            "bm25_rank": b.get(c),
            "fused_rank": f[c],
            "rerank_rank": r[c],
            "kept": r[c] <= final_k,
        }
        for c in final
    ]
```

### `report.py`

```python
import json
import time
import hybrid_kb as h

FINAL_K = 2
CANDIDATES = 6

with open("kb_chunks.json") as f:
    chunks = json.load(f)
with open("kb_dense.json") as f:
    dense_table = json.load(f)
with open("kb_golden.jsonl") as f:
    golden = [json.loads(line) for line in f if line.strip()]

id_of = {row["question"]: row["id"] for row in golden}
rows = [r for r in golden if r["relevant_chunk_ids"]]

def dense_search(q, n):
    return dense_table[id_of[q]][:n]

bm25_search = h.make_bm25_search(chunks)
order_fn = h.cross_encoder_order_fn()

def hybrid(q, weights=None):
    return h.rrf([dense_search(q, CANDIDATES), bm25_search(q, CANDIDATES)], weights=weights)

configs = {
    "dense only": lambda q: dense_search(q, FINAL_K),
    "bm25 only": lambda q: bm25_search(q, FINAL_K),
    "hybrid (RRF)": lambda q: hybrid(q)[:FINAL_K],
    "hybrid + rerank": lambda q: h.rerank(q, hybrid(q), chunks, FINAL_K, order_fn),
    "hybrid (bm25 w 2.0)": lambda q: hybrid(q, weights=[1.0, 2.0])[:FINAL_K],
}

def evaluate(search):
    per = {}
    start = time.perf_counter()
    for r in rows:
        per[r["id"]] = h.recall_at_k(search(r["question"]), r["relevant_chunk_ids"], FINAL_K)
    ms = (time.perf_counter() - start) * 1000 / len(rows)
    return per, ms

print(f"{len(rows)} questions scored, {len(golden) - len(rows)} skipped. "
      f"final_k={FINAL_K}, candidates={CANDIDATES}")

results = {name: evaluate(search) for name, search in configs.items()}
for name, (per, ms) in results.items():
    full = sum(1 for v in per.values() if v == 1.0)
    print(f"{name:20} recall@{FINAL_K}={sum(per.values()) / len(per):.2f}  "
          f"full {full}/{len(per)}  {ms:.1f} ms/query")

base = results["dense only"][0]
for name, (per, _) in results.items():
    if name == "dense only":
        continue
    wins = [q for q in per if per[q] > base[q]]
    losses = [q for q in per if per[q] < base[q]]
    print(f"{name:20} wins: {wins}  losses: {losses}")

final_per = results["hybrid + rerank"][0]
lost = [q for q in final_per if final_per[q] < base[q]] or ["g01"]
question_of = {r["id"]: r["question"] for r in golden}
for qid in lost:
    print("explain", qid)
    for row in h.explain(question_of[qid], chunks, dense_search, bm25_search, order_fn, CANDIDATES, FINAL_K):
        print("  ", row)
```

### Why these decisions

- **`make_bm25_search` returns a closure.** The index is built once, not per query, and the tokenizer is used in exactly one place for both chunks and queries. That removes common mistake 1 by construction.
- **`scores[i] > 0` filter.** A chunk with no shared word must not get a rank, or RRF would give it credit (mistake 4).
- **`rrf` returns everything, with no limit.** The caller slices. This keeps RRF's `k` from being confused with a result count (mistake 3). The dictionary does the deduplication. `weights` defaults to 1.0 per list, which is plain RRF.
- **`rerank` takes an injected `order_fn`.** The reranker is a slow, model-bound dependency. Passing it in lets `check_hybrid.py` test the mapping with a fake and keeps the model out of unit tests. The mapping goes through `candidate_ids[p]`, the list that was sent, never through a global list (mistake 8).
- **`order_fn` sorts explicitly.** The lesson says it is not confirmed whether `rank` already returns sorted results, so the code does not rely on it.
- **`report.py` gives the reranker the whole fused list** and cuts to `FINAL_K` afterwards (mistake 5). Same `FINAL_K` in every row (fair comparison). Recall counts, not only percentages, and wins and losses per question (mistake 11).
- **No printing in `rerank` or `search`.** Timing stays honest.
- **`explain` records dense, BM25, fused and reranked rank per chunk.** When a wrong chunk gets through, the log shows which stage let it in. The `rerank` call there uses `len(fused)` so that every candidate gets a rerank rank, and `kept` carries the cut.

### What your numbers should look like

- `dense only`: Recall@2 `0.75`, `6/8`. That is a fixed number from the data: g01 and g05 have their chunk at rank 3 in `kb_dense.json`, so they miss at `FINAL_K = 2`; the other six hit.
- The other rows depend on `rank_bm25` and on the cross-encoder, and were not run by the content team. Do not expect any particular number. Expect this pattern, and check it against your output: BM25 should be able to lift g01 (the exact code E-4021) and g05 (it shares "finance portal" with the right chunk), both of which dense has at rank 3, and it has nothing to match on for g04 and g07 (no shared words with their chunks). If your hybrid row shows no change from dense, that is a valid finding, but first check that your `bm25_search` returns something for g01.
- With 8 questions, one question is 0.125 of recall. A difference of one question is not a proven effect. Say so in `findings.md`.
- Stage 1 can never fix a question where the right chunk is in neither candidate list. In this data every right chunk is inside the six simulated dense candidates, so a reranker could in principle reach all of them. On your own data, check this with the `explain` output first.

### Findings.md: what a good one says

Every claim names a count ("hybrid fully found 7 of 8, up from 6 of 8: one question"), says whether that is within noise on 8 questions, states the latency per query for each row and notes that the first reranker call includes start-up cost, says whether the weighted row is justified (usually not, on 8 questions: one more setting to tune with no evidence), and names what stage 1 cannot fix (a right chunk missing from both candidate lists, or a chunking failure).

### Part D (added 2026-11): contextual retrieval library

One reasonable answer. Compare decisions, not wording.

`contextual_kb.py`

```python
import json
import os


def build_contexts(chunks, doc_of, docs, situate_fn, cache_path):
    contexts = {}
    if os.path.exists(cache_path):
        with open(cache_path) as f:
            contexts = json.load(f)
    for chunk_id, chunk in chunks.items():
        if chunk_id in contexts:
            continue
        contexts[chunk_id] = situate_fn(chunk_id, docs[doc_of[chunk_id]], chunk)
        with open(cache_path, "w") as f:
            json.dump(contexts, f)
    return {c: contexts[c] for c in chunks}


def contextualize(chunks, contexts):
    missing = [c for c in chunks if c not in contexts]
    if missing:
        raise ValueError(f"no context for chunks: {missing}")
    return {c: contexts[c] + "\n\n" + chunks[c] for c in chunks}


def show(chunk_id, chunks, contexts):
    return (f"CONTEXT (generated, not source): {contexts[chunk_id]}\n"
            f"CHUNK: {chunks[chunk_id]}")
```

`report_ctx.py`

```python
import json
import time
import hybrid_kb as h
import contextual_kb as c

FINAL_K = 1

with open("kb_ctx_chunks.json") as f:
    chunks = json.load(f)
with open("kb_ctx_docs.json") as f:
    meta = json.load(f)
with open("kb_ctx_mock.json") as f:
    mock = json.load(f)
with open("kb_ctx_golden.jsonl") as f:
    rows = [json.loads(line) for line in f if line.strip()]

calls = 0
def fake_situate(chunk_id, doc, chunk):
    global calls
    calls += 1
    return mock[chunk_id]

contexts = c.build_contexts(chunks, meta["doc_of"], meta["docs"], fake_situate, "ctx_cache.json")
print("situate_fn calls this run:", calls)

ctx_texts = c.contextualize(chunks, contexts)
searches = {
    "plain bm25": h.make_bm25_search(chunks),
    "contextual bm25": h.make_bm25_search(ctx_texts),
}

results = {}
for name, search in searches.items():
    per, start = {}, time.perf_counter()
    for r in rows:
        per[r["id"]] = h.recall_at_k(search(r["question"], FINAL_K), r["relevant_chunk_ids"], FINAL_K)
    ms = (time.perf_counter() - start) * 1000 / len(rows)
    results[name] = (per, ms)
    full = sum(1 for v in per.values() if v == 1.0)
    print(f"{name:16} recall@{FINAL_K}={sum(per.values()) / len(per):.2f}  full {full}/{len(per)}  {ms:.2f} ms/query")
    print("   found:", [q for q, v in per.items() if v == 1.0], " missed:", [q for q, v in per.items() if v < 1.0])
```

**Why these decisions**

- **`situate_fn` is injected.** The model call is the paid, slow, non-deterministic part. Passing it in lets `check_ctx.py` test caching and wiring with a fake, and lets you swap the hand-written mock for a real call without touching the library.
- **The cache is read first and written after every new context.** Each chunk is paid for once, and a crash loses at most one (common mistake 13). The key is the chunk ID, so the cache survives reordering. If your chunks or documents change, delete the entries for the changed chunks, because a stale context describes old text.
- **`build_contexts` returns only the contexts for the chunks given.** A stale entry in the cache for a deleted chunk does not leak into the index.
- **`contextualize` raises on a missing context** and builds a new dict. A silently missing context would make that chunk fall back to plain text and spoil the comparison without any sign. Not modifying `chunks` matters because the answer step must still be able to be given the original text, or the context labelled and kept separate (mistake 15).
- **`show` labels the context as generated, not source,** and keeps it on its own line, so a reviewer can check it against the document (mistake 17).
- **`report_ctx.py` reuses `make_bm25_search` and `recall_at_k`** from Part A, with the same tokenizer for chunks, contexts and queries. The only difference between the two rows is the indexed text, so the change has one cause. Both rows use the same `FINAL_K`.
- **The call counter** makes mistake 13 visible: the first run prints 5, the second prints 0.

**What your numbers should look like**

- Plain BM25 on k1 misses: it returns no chunk or a wrong one (likely v4, which matches only the word "is"). That miss is fixed by the data. k5 is found by both rows.
- Contextual BM25 should find the questions whose words were added by the context (k1 to k4). The content team did not run this code, so no count is promised. If contextual BM25 does not beat plain, print the scores for one question and the contextualized text before deciding anything.
- Honest reading: the contexts in `kb_ctx_mock.json` were written by hand with these questions in mind, so the gain is built in. This shows the mechanism, not an effect. With 5 questions, one question is 0.20 of recall.

**What `findings_ctx.md` should say.** Which questions changed and why (the context added the missing words); that the contexts were hand-written and written looking at the questions, which is the leakage problem from the lesson, so the result overstates the real effect; that 5 questions cannot show an effect; that the answer step gets either the original chunk or the context labelled as generated and kept separate (the Anthropic page suggests the labelled form may help answers), never the merged unlabelled text, because the context is a model's description and could contain an invented fact; and a cost estimate plan: count your chunks, estimate tokens per document and per chunk, add the roughly 50 to 100 tokens of output per chunk, then price it from the live pricing page, and run on a small subset first. The cookbook's own cost figures disagree with each other (about $5-10 for the full dataset, about $15 reduced to about $3, and about $9.20 without caching against about $2.85 with caching), so none of them is a settled number. The lesson's figure of about $1.02 per million document tokens, under its stated assumptions, and the cookbook note that Haiku 5.5 pricing will differ, are reference points, not your price. Do not quote any of them as your cost; compute it from live pricing.

---

## Part 2. Debug task

### Fault 1: the query is tokenized differently from the chunks (lesson mistake 1)

**Line:** `scores = bm25.get_scores(question.split(" "))`
**Fix:** `scores = bm25.get_scores(tokenize(question))`
**Why:** the index was built from lowercase, punctuation-free tokens (`ts`, `999`). `split(" ")` gives `TS-999` and `mean?`, which match nothing. `get_scores` returns all zeros, the `> 0` filter drops every chunk, and the list is empty. There is no error because `rank_bm25` does no preprocessing and does not check. Use one `tokenize` for both sides.

### Fault 2: the reranked position is mapped through the wrong list (lesson mistake 8)

**Line:** `return [chunk_ids[r["corpus_id"]] for r in ranks[:top_k]]`
**Fix:** `return [candidate_ids[r["corpus_id"]] for r in ranks[:top_k]]`
**Why:** `corpus_id` is the position in the `passages` list that was sent, which follows `candidate_ids`, not the whole corpus order in `chunk_ids`. The print uses `passages[...]`, which is the right list, so the text looks right while the returned IDs are the wrong chunks (position 0 or 1 of the whole corpus). Recall collapses while the printed text looks correct.

### Fault 3: the reranker only sees the final top-k (lesson mistake 5)

**Line:** `"hybrid + rerank": lambda row: rerank(row["question"], hybrid(row)[:FINAL_K], FINAL_K)`
**Fix:** `lambda row: rerank(row["question"], hybrid(row), FINAL_K)`
**Why:** the reranker was given exactly the two chunks hybrid had already chosen, so it could only reorder them. Recall@2 ignores order within the two, so the row equals the hybrid row on every question. Give the reranker the wider fused list (up to `CANDIDATES` from each method) and cut after reranking.

### The checks

- `bm25_search("What does TS-999 mean?", 3)` should return `['c2']` after fix 1 (only `ts` and `999` match).
- After fixes 2 and 3, every returned ID in the rerank row must come from `hybrid(row)`. You can assert that inside `rerank`'s caller: `assert set(result) <= set(candidates)`.
- Whether the reranker then improves on hybrid is something you now measure. The content team did not run this code, so no result is promised. A tie is a valid answer on 4 questions.

### Order of discovery

Fault 2 and fault 3 hide each other: while fault 2 is present, the rerank row is garbage, which covers up the fact that the reranker only had two chunks. That is why the symptoms say "once symptom 2 is dealt with". Fix one at a time and re-run after each.

### Extra fault 4 (added 2026-11): the generated context is shown to the answer step as if it were source (lesson mistake 15)

**Line:** `sources = "\n\n".join(f"[{c}] {ctx_texts[c]}" for c in top_ids)`
**Fix:** `sources = "\n\n".join(f"[{c}] {chunks[c]}" for c in top_ids)`
**Why:** `ctx_texts` is the text for indexing, `context + chunk`. Retrieval should use it, and does correctly. But the prompt used the same dictionary, so the model saw "in force since 2024" and "section 4", written by a model, as source text and repeated them in an answer. The answer step should get the original chunk. If reviewers also want to see the context, label it separately, for example `f"[{c}] CONTEXT (generated, not source): {contexts[c]}\nCHUNK: {chunks[c]}"` for the review view only, and keep it out of the answer prompt. Also: that "2024" is exactly the kind of invented fact that lesson mistake 17 warns about, so open the contexts file and check a sample against the documents.
**Check:** after the fix, `retrieve` still returns `['t1']`, and the printed prompt contains `[t1] It must be submitted within 30 days.` and no "2024".
