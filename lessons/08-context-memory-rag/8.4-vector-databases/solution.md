Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.4 Worked reference answers

Part 1 is the exercise (`kbsync.py`). Part 2 is the debug task (`policy_tool.py`, plus `tenant_tool.py`, fault D, added 2026-11, deepening). Part 3 is the reference for exercise Part B (`indexlab.py`, added 2026-11, deepening). Compare decisions, not wording.

---

## Part 1 — Exercise reference: `kbsync.py`

```python
import math
import zlib

import chromadb
import numpy as np

DIM = 256


def embed(text):
    vec = [0.0] * DIM
    for word in text.lower().replace(".", "").replace(",", "").split():
        vec[zlib.crc32(word.encode()) % DIM] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def make_collection(client, name):
    return client.get_or_create_collection(
        name=name, configuration={"hnsw": {"space": "cosine"}}
    )


def split_chunks(text):
    return [p.strip() for p in text.split("\n\n") if p.strip()]


def stored_ids(collection):
    ids, offset = [], 0
    while True:
        page = collection.get(limit=100, offset=offset)
        if not page["ids"]:
            break
        ids.extend(page["ids"])
        offset += len(page["ids"])
    return ids


def sync(collection, docs, dry_run=False, allow_empty=False):
    if not docs and not allow_empty:
        raise ValueError("docs is empty; pass allow_empty=True to delete everything")

    ids, texts, metas = [], [], []
    for doc_id, doc in docs.items():
        for n, chunk in enumerate(split_chunks(doc["text"])):
            ids.append(f"{doc_id}#chunk-{n}")
            texts.append(chunk)
            metas.append({"department": doc["department"], "year": doc["year"]})

    stale = sorted(set(stored_ids(collection)) - set(ids))

    if not dry_run:
        if ids:
            collection.upsert(
                ids=ids,
                documents=texts,
                embeddings=[embed(t) for t in texts],
                metadatas=metas,
            )
        if stale:
            collection.delete(ids=stale)
    return {"upserted": len(ids), "deleted": stale, "dry_run": dry_run}


def search(collection, question, department=None, min_year=None, k=3):
    clauses = []
    if department is not None:
        clauses.append({"department": department})
    if min_year is not None:
        clauses.append({"year": {"$gte": min_year}})
    kwargs = {}
    if len(clauses) == 1:
        kwargs["where"] = clauses[0]
    elif len(clauses) > 1:
        kwargs["where"] = {"$and": clauses}

    res = collection.query(query_embeddings=[embed(question)], n_results=k, **kwargs)
    rows = zip(res["ids"][0], res["documents"][0], res["metadatas"][0], res["distances"][0])
    return [
        {"id": i, "text": t, "department": m["department"], "year": m["year"], "distance": d}
        for i, t, m, d in rows
    ]


def recall_at_k(collection, ids, vectors, queries, k=10):
    hits = 0
    for q in queries:
        exact = np.argsort(np.linalg.norm(vectors - q, axis=1))[:k]
        truth = {ids[i] for i in exact}
        res = collection.query(query_embeddings=[q.tolist()], n_results=k)
        hits += len(truth & set(res["ids"][0]))
    return hits / (k * len(queries))
```

### Reasoning for each decision

- **`get_or_create_collection` with `space: cosine`.** The script can run many times. Cosine is set at creation, because the docs only say `ef_search` can change later. Our hashed vectors have length 1. Chroma's cosine space is a distance (the configure page defines it as 1.0 minus the normalised dot product), so smaller should mean closer, unlike the "larger is closer" cosine similarity of 8.3. Test it rather than assume it. The docs do not say what `get_or_create_collection` does if the collection already exists with other settings, so the checker uses a fresh client.
- **Ids built from document id and chunk number.** The same paragraph in the same place always gets the same id. That makes `upsert` an update on the second run instead of a duplicate. It is also what lets `sync` notice that `leave#chunk-2` has disappeared.
- **`upsert`, never `add`, never `update`.** The script is run repeatedly and records may be new or revised. `update` would silently ignore a new id (debug fault B). `add` would pile up copies.
- **Stale ids come from the collection, not from program memory.** `stored_ids` pages through `get(limit, offset)`. This relies on `get` with no filter listing every record; the docs show the call but do not state it in words, which is why the lab has you confirm it first. A fresh process has no memory of the last run, so the database is the only truth. Paging means a large collection is read in pieces.
- **Stale = stored ids minus wanted ids.** This covers both a withdrawn document and a shortened document with one rule. Deleting by a metadata filter could not express "paragraph 3 of a document that still exists".
- **Delete by explicit id list.** The list is computed first and returned, so you and the dry run can see exactly what goes. A `where` delete removes every match and cannot be undone.
- **Dry run still computes `stale`.** It returns the list but skips both the upsert and the delete. So a person can read the list before calling again.
- **Refuse empty `docs`.** If a loader bug returns nothing, a naive sync would delete the whole collection. Making deletion-of-everything explicit (`allow_empty=True`) is a cheap guard.
- **Filter built as a list of clauses.** One clause goes in bare, two are wrapped in `$and`, none means no `where` at all. This avoids passing an empty filter and avoids a one-item `$and`.
- **`results["ids"][0]` etc.** `query` results are nested, one inner list per query. We send one query, so we take index 0 of each field, and `zip` stops at the shortest list, so the code never depends on `k`. If your Chroma version raised an error for `k` above the match count, the fix would be to catch that error or lower `k`; the lesson does not say which happens, which is why the check prints an INFO line.
- **`recall_at_k` uses only `collection.query`.** That keeps it testable with a stub, which is how the checker proves it returns 1.0 for a perfect searcher and 0.0 for an empty one. The exact top k uses Euclidean distance, so the collection should be built with `space: "l2"` (which the configure page describes as the squared L2 norm; squaring does not change the ranking). If the collection uses a different space the "truth" and the index disagree and recall is meaningless.
- **Recall is hits over `k * number of queries`.** Each query contributes k true neighbours, so the fraction is across all of them.

### What your `notes.md` should say

1. **Explicit ids, not `delete(where=...)`.** The set of records to remove is defined by "ids that no longer exist in the source", which no metadata filter describes. An id list can be printed and checked first. A filter that is too broad removes many records and cannot be undone.
2. **Random ids.** Every sync would create new records for the same paragraphs and the old versions would stay, so searches would return stale and duplicate text, and `sync` could not tell which to delete. Stable ids are what make update and delete possible.
3. **Weak settings on 5,000 vectors.** Your number may differ from anyone else's. Report your own measured number, whatever it is. If weak settings gave a recall clearly below the default settings, the honest conclusion is that a cheaper index gives up some of the true neighbours silently (no number is given here on purpose: none was measured). If you got 1.0, the honest conclusion is that at this size the effect may be invisible; try more vectors, more dimensions or even smaller settings, and do not claim a trade-off you did not measure.

---

## Part 2 — Debug task answers

### Fault A — reading the `query` result as a flat list (common mistake 3)

**Where:** `show_search`.

```python
for doc_id, text in zip(results["ids"], results["documents"]):
```

**Why it is wrong:** `query` returns one inner list per query, so `results["ids"]` is `[[id1, id2]]`. The loop runs once and `doc_id` is the whole list of ids, `text` the whole list of texts.

**Fix:**

```python
for doc_id, text in zip(results["ids"][0], results["documents"][0]):
```

**How to spot it next time:** a loop prints once and shows brackets. For `get` the lists are flat; for `query` they are nested.

### Fault B — `update` for records that may be new (common mistake 5)

**Where:** `apply_changes` calls `collection.update`.

**Why it is wrong:** `update` only changes existing ids. For an id that is not found, an error is logged and the update is ignored. `leave#chunk-0` existed, so it changed. `expenses#chunk-0` was new, so it was silently dropped, and nothing was raised.

**Fix:** use `upsert` with the same arguments:

```python
collection.upsert(
    ids=[r[0] for r in records],
    documents=[r[1] for r in records],
    embeddings=[embed(r[1]) for r in records],
    metadatas=[{"department": r[2], "year": r[3]} for r in records],
)
```

**How to spot it next time:** a later `get(ids=[...])` returns nothing for something you "added", and the only trace is a log line. If a record may be new, use `upsert`. After an `update`, confirm with `get`.

### Fault C — a delete filter that is too broad, with no preview (common mistake 6)

**Where:** `retire_before`.

```python
collection.delete(where={"year": {"$lte": year}})
```

**Why it is wrong:** the intent is "older than the year". `$lte` means less than or equal, so records from the year itself are removed too. `retire_before(2023)` therefore deleted `leave#chunk-1` (2023). Delete cannot be undone, and nothing showed the match list first.

**Fix, with the safety habit:**

```python
def retire_before(year):
    where = {"year": {"$lt": year}}
    doomed = collection.get(where=where)["ids"]
    print("About to delete:", doomed)
    collection.delete(where=where)
```

After the fix, step 4 shows only `old#chunk-0` removed. A stricter version returns the list and takes a `dry_run` flag, as in the exercise, so a person approves the ids before the real call.

**How to spot it next time:** the `get(where=...)` preview lists a record you did not mean to remove. Try new deletes on a throwaway collection first.

### Fault D — the tenant filter silently dropped for an empty user (common mistake 13, added 2026-11, deepening)

**Where:** `search_for_user` in `tenant_tool.py`.

```python
where = {"tenant_id": user_id} if user_id else None
kwargs = {"where": where} if where else {}
```

**Why it is wrong:** when `user_id` is empty, no `where` is passed, so `query` searches every tenant's records. By hand from the default `l2` distances, the anonymous call returns `['tenant-a/doc1', 'tenant-b/doc1', 'tenant-a/doc2']`: tenant B's record is the second closest. Nothing raises. The helper "helpfully" falls back to no filter, which turns a missing identity into access to everything. The cookbook warns that messing up the filtering "can lead to data being leaked across users".

**Fix:**

```python
def search_for_user(user_id, embedding, k=3, extra_where=None):
    if not user_id:                      # never fall back to "no filter"
        raise ValueError("user_id is required")
    tenant_filter = {"tenant_id": user_id}
    where = tenant_filter if extra_where is None else {"$and": [tenant_filter, extra_where]}
    res = col.query(query_embeddings=[embedding], n_results=k, where=where)
    return res["ids"][0]
```

Add the test the lesson recommends (and a refusal test):

```python
for doc_id in search_for_user("tenant-a", [1.0, 0.0]):
    assert doc_id.startswith("tenant-a/"), f"LEAK: {doc_id}"
try:
    search_for_user("", [1.0, 0.0])
    raise AssertionError("anonymous search was allowed")
except ValueError:
    pass
```

After the fix: tenant A gets `['tenant-a/doc1', 'tenant-a/doc2']`, tenant B gets `['tenant-b/doc1']`, and the anonymous call raises `ValueError` (the script as printed would stop there, so wrap it in the try block above to see the message). Chroma may log a warning or, in some versions, raise when `k` exceeds the matches; if so, lower `k`. That behaviour is not stated in the sources.

**How to spot it next time:** a leak test that queries as one tenant and checks every returned id, plus a test that a missing user is refused. Search the code for any path that reaches `query` without a `where`. In real code the user id comes from the authenticated session on the server, never from a request field.

### Expected output after the fixes in `policy_tool.py` (faults A, B and C)

1. All five ids stored.
2. Two lines, `leave#chunk-0 | Employees receive 20 days ...` and `leave#chunk-1 | ...` (order may vary by distance).
3. Six ids stored including `expenses#chunk-0`; the meal search shows `expenses#chunk-0`; `leave#chunk-0` now says 25 days.
4. After retiring older than 2023: `old#chunk-0` gone, everything else stays (five ids).

---

## Part 3 — Exercise Part B reference: `indexlab.py` (added 2026-11, deepening)

```python
import math

import numpy as np


def _order(vectors, query):
    # nearest first; the stable sort breaks ties by row number
    return np.argsort(np.linalg.norm(vectors - query, axis=1), kind="stable")


def post_filter(vectors, tags, query, k, tag, window):
    candidates = _order(vectors, query)[:window]
    return [int(i) for i in candidates if tags[i] == tag][:k]


def pre_filter(vectors, tags, query, k, tag):
    return [int(i) for i in _order(vectors, query) if tags[i] == tag][:k]


def iterative_post_filter(vectors, tags, query, k, tag, window, max_window):
    window = min(window, max_window)
    while True:
        ids = post_filter(vectors, tags, query, k, tag, window)
        if len(ids) >= k or window >= max_window:
            return ids, window
        window = min(window * 2, max_window)


def build_where(user_id, extra=None):
    if not user_id:
        raise ValueError("user_id is required")
    tenant_filter = {"tenant_id": user_id}
    if extra is None:
        return tenant_filter
    return {"$and": [tenant_filter, extra]}


def faiss_hnsw_bytes(n, dim, m):
    return n * (4 * dim + 8 * m)


def chroma_max_vectors_1024(ram_gb):
    return ram_gb * 0.245 * 1_000_000


def latency_report(latencies_ms):
    ordered = sorted(latencies_ms)

    def pct(p):
        rank = math.ceil(p * len(ordered) / 100)
        return ordered[max(rank, 1) - 1]

    return {
        "mean": sum(ordered) / len(ordered),
        "p50": pct(50),
        "p95": pct(95),
        "p99": pct(99),
    }


def meets_target(recall, p95_ms, min_recall, max_p95_ms):
    return recall >= min_recall and p95_ms <= max_p95_ms
```

### Reasoning for each decision

- **One ordering helper, a stable sort.** `post_filter` and `pre_filter` differ only in what they do after the order is known, so the order is computed in one place. A stable sort makes ties deterministic, which is what lets the checker compare exact lists.
- **`post_filter` slices before it filters.** That is the whole definition of post-filtering in the lesson (Qdrant: run the search first, then drop what fails the filter). With 20 candidates and a 20% tag it returns 4 rows. It must not raise when fewer than `k` pass, because that case is normal, not an error. This is why Part A's `search` uses the length of the returned list and never `k`.
- **`pre_filter` filters before it slices.** It is exact and returns `k` rows whenever `k` matching rows exist. The cost, which a toy array hides, is that a real database must compare the query with every matching point (Qdrant's description), so it can be costly on a large collection.
- **`iterative_post_filter` doubles up to a cap and returns the window it used.** This mirrors the idea of pgvector's iterative scans, which keep scanning until enough rows are found and stop at `hnsw.max_scan_tuples` (default 20,000). The cap matters: for a rare tag the loop would otherwise widen forever (here it ends at 600 with 6 rows, fewer than the 10 asked for). Returning the final window lets a caller log how hard the search had to work. The doubling rule is the content team's choice, not pgvector's: pgvector's documented knobs are the mode, the tuple cap and the memory multiplier.
- **`build_where` refuses an empty user.** The empty case is the dangerous one: dropping the filter would search every tenant. It never returns `{}`, and it wraps two clauses in `$and` (documented in the filtering page). The user id is an argument so the server's authenticated session is the only possible source.
- **Sizing functions are one-line formulas on purpose.** `faiss_hnsw_bytes(1_000_000, 1024, 16)` is 1,000,000 x (4,096 + 128) = 4,224,000,000 bytes. `chroma_max_vectors_1024(16)` is 3,920,000. Both are estimates from different sources and apply to 1024 dimensions in Chroma's case. Neither includes the OS, the metadata, or your query load, so you still measure.
- **Percentiles by nearest rank with integer-first arithmetic.** `p * n / 100` is computed as a product first, then divided, so 95 x 100 / 100 is exactly 95.0 and never 95.00000000000001, which could push `ceil` up by one. The 5-query list shows why p99 matters: the mean (204.0) says nothing true about any single query, while p95 and p99 say 1000 ms.
- **`meets_target` uses `>=` and `<=`.** Boundaries count as meeting the target. Decide that in code and in the checker, not by accident.

### What your `notes2.md` should say

1. **No `max_window`.** A rare filter would keep widening until the window covers the whole collection, which is a full scan, and the query would be slow or run out of memory. In pgvector the cap is `hnsw.max_scan_tuples` (default 20,000), and `hnsw.scan_mem_multiplier` raises the memory budget.
2. **Where `user_id` comes from.** From the authenticated session in server code, never from a request field the user can edit. Keep a test that queries as tenant A and asserts every returned id belongs to A, and a test that an empty user is refused.
3. **32 GB, two rules.** FAISS rule: 32,000,000,000 / 4,224 is about 7.6 million vectors (before reserving anything for the OS). Chroma rule: 32 x 0.245 is 7.84 million. They differ because they are separate estimates from separate sources, with different assumptions about overhead. Trust neither as a promise: load a realistic sample, watch memory, and watch for the latency spike the single-node guide describes when swapping starts.
4. **A report of "recall 0.98".** It must also state k, the latency (p50, p95, p99) and queries per second at that recall, and the data and hardware. The 100-query list (mean 15.0, p99 100) and the 5-query list (mean 204.0, p99 1000) both show a mean hiding a slow tail; the 5-query list does it most strongly.
