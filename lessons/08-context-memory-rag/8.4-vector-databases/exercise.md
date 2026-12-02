# 8.4 Exercise — keep a policy index in step with its source documents

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

**Time:** about 90 minutes. **Cost:** nothing, no API key, works offline. **Code quality target:** a clean learning prototype.

You build `kbsync.py` from a blank file. It keeps a Chroma collection in step with a set of source documents, searches it with filters, and measures recall. A checker script that you do not edit tells you whether it works. The documents are synthetic.

This is different from the lab. In the lab you called Chroma step by step. Here you write functions that combine upsert, delete, filters and recall, and that must stay correct when run twice.

---

## Goal

Write four functions and one helper in `kbsync.py`:

| Function | Purpose |
|---|---|
| `embed(text)` | Given below. Copy it as is. |
| `make_collection(client, name)` | Return a collection that uses cosine distance. |
| `sync(collection, docs, dry_run=False, allow_empty=False)` | Make the collection match `docs`. |
| `search(collection, question, department=None, min_year=None, k=3)` | Filtered similarity search. |
| `recall_at_k(collection, ids, vectors, queries, k=10)` | Measure recall against exact search. |

### The given helper

Use this so that results are the same on every machine and nothing is downloaded. Words are hashed into a 256-number vector, then the vector is scaled to length 1. It is not a good embedding model. It only makes texts that share words look close.

```python
import math
import zlib

DIM = 256

def embed(text):
    vec = [0.0] * DIM
    for word in text.lower().replace(".", "").replace(",", "").split():
        vec[zlib.crc32(word.encode()) % DIM] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]
```

You will pass these vectors to Chroma yourself (`embeddings=` on write, `query_embeddings=` on read), so Chroma's own embedding model is never used.

### The data shape

`docs` is a dictionary from a document id to a dictionary:

```python
docs = {
    "leave": {
        "text": "First paragraph.\n\nSecond paragraph.",
        "department": "hr",
        "year": 2025,
    },
}
```

Each paragraph (split on a blank line) is one record. Its id is `<doc id>#chunk-<n>` with `n` counting from 0, for example `leave#chunk-0`. Its metadata is `{"department": ..., "year": ...}`. Its document text is the paragraph.

---

## Requirements

**`make_collection`**

1. Uses `get_or_create_collection` and sets the HNSW `space` to `cosine` through `configuration`. (The Chroma configure page shows `get_or_create_collection(name=..., configuration={...})`. It does not say what happens if the collection already exists with a different configuration, so use a fresh in-memory client, as the checker does, and do not rely on re-configuring an existing collection.)

**`sync`**

2. Upserts one record per paragraph, with the id pattern above, your own embeddings, and the metadata.
3. Deletes every stored record that no longer belongs to any document in `docs`. This covers a document that was withdrawn and a paragraph that was removed from a document that still exists. It must find the stored ids by reading the collection (use `get` with `limit` and `offset` so it works for more than a handful of records), not from memory kept in your program. The Chroma docs show `get(limit=..., offset=...)` without a filter, but do not state in words that it lists every record. Confirm that in the lab (step 1b) before you rely on it.
4. Running `sync` twice with the same `docs` leaves the collection unchanged.
5. `dry_run=True` changes nothing. It still returns the list of ids that would be deleted.
6. If `docs` is empty and `allow_empty` is false, raise `ValueError` before touching the collection. (An empty input is far more likely to be a bug than a request to delete everything.)
7. Return a dictionary: `{"upserted": <number of records written or planned>, "deleted": <sorted list of ids>, "dry_run": <bool>}`.

**`search`**

8. Embeds the question and queries with `query_embeddings`.
9. Builds the `where` filter from the optional arguments: only `department` equal to the value, only `year` at least `min_year`, both together, or no `where` at all when neither is given.
10. Returns a list of dictionaries, best match first, each with `id`, `text`, `department`, `year`, `distance`. It must work for one query only, and must use the list lengths that came back, never `k`.
11. If `k` is larger than the number of records that match, the function must not crash. If your Chroma version raises an error in that case, find out what it says and handle it.

**`recall_at_k`**

12. `vectors` is a numpy array with one row per id (same order as `ids`) and `queries` is a numpy array with one row per query. For each query, compute the exact top `k` by Euclidean distance with numpy (Chroma's `l2` is squared Euclidean distance; the ranking is the same), query the collection with the same vector, and return the fraction of the true ids the collection returned, over all queries (a number from 0 to 1).
13. Only the collection's `query` method may be called on the collection.

---

## Constraints

- Write the code yourself from a blank file. You may read the lesson, the lab and the Chroma docs.
- Never use `add`. Never use `update` for records that may be new.
- No real data, no API keys, no network calls. Only `chromadb`, `numpy` and the standard library.
- Do not edit the checker.

---

## How to check it works

Save this as `check_sync.py` next to `kbsync.py` and run `python check_sync.py`. Every line should start with `PASS`.

```python
import numpy as np
import chromadb
import kbsync

V1 = {
    "leave": {"text": "Employees receive 20 days of paid annual leave per year.\n\nUnused annual leave can be carried over for three months.\n\nSick leave needs a doctor note after three days.", "department": "hr", "year": 2025},
    "travel": {"text": "Flights over six hours may be booked in premium economy.\n\nHotel bookings need manager approval above 200 euros per night.", "department": "finance", "year": 2025},
    "security": {"text": "Laptops must be locked when left unattended in the office.", "department": "it", "year": 2022},
}
V2 = {
    "leave": {"text": "Employees receive 25 days of paid annual leave per year.\n\nUnused annual leave can be carried over for three months.", "department": "hr", "year": 2026},
    "security": V1["security"],
    "expenses": {"text": "Meals while travelling are reimbursed up to 40 euros per day.", "department": "finance", "year": 2026},
}
V2_IDS = {"leave#chunk-0", "leave#chunk-1", "security#chunk-0", "expenses#chunk-0"}
GONE = ["leave#chunk-2", "travel#chunk-0", "travel#chunk-1"]


def stored(col):
    # Assumes get() with no filter lists every record (verify in lab step 1b).
    return set(col.get()["ids"])


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  -- " + str(detail)))


client = chromadb.Client()
col = kbsync.make_collection(client, "check-policies")

r = kbsync.sync(col, V1)
check("first sync writes 6 records", r["upserted"] == 6 and len(stored(col)) == 6, r)
kbsync.sync(col, V1)
check("second sync of same docs changes nothing", len(stored(col)) == 6, stored(col))

res = kbsync.search(col, "annual leave days", department="hr", k=3)
check("department filter keeps only hr", len(res) > 0 and all(x["id"].startswith("leave#") for x in res), res)
check("result rows have the five keys", all(set(x) == {"id", "text", "department", "year", "distance"} for x in res), res)
res = kbsync.search(col, "laptop locked", min_year=2025, k=3)
check("min_year filter", all(x["year"] >= 2025 for x in res) and "security#chunk-0" not in [x["id"] for x in res], res)
res = kbsync.search(col, "premium economy flights", k=3)
check("no filter returns k rows, best first", len(res) == 3 and res[0]["id"] == "travel#chunk-0", res)
res = kbsync.search(col, "annual leave", department="hr", min_year=2025, k=10)
check("two filters with k larger than matches does not crash", len(res) <= 3, len(res))
print("INFO  rows returned for 3 matching records with k=10:", len(res))

dry = kbsync.sync(col, V2, dry_run=True)
check("dry run lists the 3 stale ids", dry["deleted"] == GONE and dry["dry_run"] is True, dry)
check("dry run changed nothing", len(stored(col)) == 6, stored(col))

try:
    kbsync.sync(col, {})
    check("empty docs refused", False, "no ValueError")
except ValueError:
    check("empty docs refused", len(stored(col)) == 6)

kbsync.sync(col, V2)
check("after real sync only V2 records remain", stored(col) == V2_IDS, stored(col))
check("revised paragraph was updated", "25 days" in col.get(ids=["leave#chunk-0"])["documents"][0])
check("untouched record keeps its metadata", col.get(ids=["security#chunk-0"])["metadatas"][0]["year"] == 2022)
res = kbsync.search(col, "premium economy flights", k=4)
check("withdrawn document is no longer found", not any(x["id"].startswith("travel#") for x in res), res)

rng = np.random.default_rng(1)
vecs, qs = rng.normal(size=(200, 16)), rng.normal(size=(5, 16))
ids = [f"v{i}" for i in range(200)]


class Perfect:
    def query(self, query_embeddings, n_results):
        q = np.array(query_embeddings[0])
        order = np.argsort(np.linalg.norm(vecs - q, axis=1))[:n_results]
        return {"ids": [[ids[i] for i in order]]}


class Empty:
    def query(self, query_embeddings, n_results):
        return {"ids": [[]]}


check("recall of a perfect searcher is 1.0", kbsync.recall_at_k(Perfect(), ids, vecs, qs, k=10) == 1.0)
check("recall of an empty searcher is 0.0", kbsync.recall_at_k(Empty(), ids, vecs, qs, k=10) == 0.0)

real = client.create_collection(name="check-vectors", configuration={"hnsw": {"space": "l2"}})
real.upsert(ids=ids, embeddings=vecs.tolist())
rr = kbsync.recall_at_k(real, ids, vecs, qs, k=10)
check("recall on a real collection is between 0 and 1", 0.0 <= rr <= 1.0, rr)
print("INFO  real recall@10:", rr)
```

Then answer in writing, in a file `notes.md`, with three or four lines each:

1. Why does `sync` delete by an explicit list of ids and not with `delete(where=...)`?
2. What would happen to your collection over time if the ids contained a random part, such as a UUID?
3. Run the real-collection part with 5,000 vectors and a deliberately weak setting (`max_neighbors` 4, `ef_search` 10). What recall did you get, and what does that tell you about the speed-against-accuracy trade-off? If the number is 1.0, say so and say what you would try next.

---

# Part B — filtered search, tenant guard, sizing and reporting (added 2026-11, deepening)

**Time:** about 60 minutes. **Cost:** nothing, offline, `numpy` and the standard library only. **Code quality target:** a clean learning prototype.

Part A was about keeping a Chroma collection in step. Part B is about the deepening material: what a filter does to an approximate search, how to keep tenants apart, how to size an index, and how to report a result honestly. You write `indexlab.py` from a blank file. There is no Chroma in Part B, so every answer is exact and the checker can be strict. The data is synthetic.

## Goal

Write seven functions in `indexlab.py`.

| Function | Purpose |
|---|---|
| `post_filter(vectors, tags, query, k, tag, window)` | Take the `window` nearest rows, then keep those whose tag matches. |
| `pre_filter(vectors, tags, query, k, tag)` | Rank only the rows whose tag matches. |
| `iterative_post_filter(vectors, tags, query, k, tag, window, max_window)` | Widen the window until `k` rows pass or the cap is reached. |
| `build_where(user_id, extra=None)` | Build the Chroma `where` filter for one tenant. |
| `faiss_hnsw_bytes(n, dim, m)` | Memory estimate for an HNSW index. |
| `chroma_max_vectors_1024(ram_gb)` | Largest collection for 1024-dimension vectors by Chroma's sizing rule. |
| `latency_report(latencies_ms)` | Mean, p50, p95 and p99 of a list of latencies. |

Plus one decision function, `meets_target(recall, p95_ms, min_recall, max_p95_ms)`.

## Requirements

1. `vectors` is a numpy array with one row per point. `tags` is a list of strings, one per row. `query` is one numpy row. Rows are identified by their row number (a Python int). Order by Euclidean distance, nearest first, with ties broken by row number (use a stable sort).
2. `post_filter` returns at most `k` row numbers, nearest first, chosen only from the `window` nearest rows. It may return fewer than `k`, and must not raise when it does.
3. `pre_filter` returns the `k` nearest rows among those whose tag equals `tag` (fewer only if fewer exist).
4. `iterative_post_filter` starts at `window` (capped at `max_window`). If fewer than `k` rows pass and the window is below `max_window`, it doubles the window, but never beyond `max_window`. It stops when `k` rows pass or the window equals `max_window`. It returns a pair: the row numbers (at most `k`) and the final window used.
5. `build_where(user_id, extra=None)` raises `ValueError` if `user_id` is empty or `None`. With no `extra` it returns `{"tenant_id": user_id}`. With `extra` it returns `{"$and": [{"tenant_id": user_id}, extra]}`. It never returns an empty filter.
6. `faiss_hnsw_bytes` uses the FAISS formula from the lesson: 4 x d + 2 x M x 4 bytes per vector (the FAISS page writes it `(d * 4 + M * 2 * 4)`), for `n` vectors, with `d` = `dim` and `M` = `m`.
7. `chroma_max_vectors_1024(ram_gb)` returns the number of vectors (not millions) from the rule N = R x 0.245 million, where R is RAM in GB.
8. `latency_report` uses the nearest-rank percentile: the value at rank `ceil(p * n / 100)` in the sorted list (rank counted from 1; compute `p * n` first, then divide by 100). It returns a dictionary with keys `mean`, `p50`, `p95`, `p99`.
9. `meets_target` returns `True` only when `recall >= min_recall` and `p95_ms <= max_p95_ms`.

## Constraints

- Write the code yourself from a blank file. You may read the lesson, the lab and the docs.
- Only `numpy` and the standard library. No Chroma in this part, no network, no keys.
- Do not edit the checker.
- `build_where` must not read the tenant from anywhere except its argument (in real code that argument comes from the authenticated session).

## How to check it works

Save this as `check_index.py` next to `indexlab.py` and run `python check_index.py`. Every line should start with `PASS`.

```python
import numpy as np
import indexlab as ix

vecs = np.array([[float(i), 0.0] for i in range(600)])
q = np.array([0.0, 0.0])
hot = ["hot" if i % 5 == 0 else "cold" for i in range(600)]
rare = ["rare" if i % 100 == 0 else "cold" for i in range(600)]


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  -- " + str(detail)))


r = ix.post_filter(vecs, hot, q, 10, "hot", 20)
check("post_filter: 20 candidates keep 4 hot rows", r == [0, 5, 10, 15], r)
r = ix.pre_filter(vecs, hot, q, 10, "hot")
check("pre_filter returns k rows", r == list(range(0, 50, 5)), r)

ids, w = ix.iterative_post_filter(vecs, hot, q, 10, "hot", 20, 200)
check("iterative widens 20 -> 40 -> 80", ids == list(range(0, 50, 5)) and w == 80, (ids, w))
ids, w = ix.iterative_post_filter(vecs, hot, q, 10, "hot", 20, 40)
check("iterative respects the cap", ids == list(range(0, 40, 5)) and w == 40, (ids, w))
ids, w = ix.iterative_post_filter(vecs, rare, q, 10, "rare", 20, 600)
check("rare tag ends at the cap with 6 rows", ids == [0, 100, 200, 300, 400, 500] and w == 600, (ids, w))

check("build_where plain", ix.build_where("t1") == {"tenant_id": "t1"})
check("build_where with extra",
      ix.build_where("t1", {"year": {"$gte": 2024}})
      == {"$and": [{"tenant_id": "t1"}, {"year": {"$gte": 2024}}]})
for bad in ("", None):
    try:
        ix.build_where(bad)
        check(f"build_where refuses {bad!r}", False, "no ValueError")
    except ValueError:
        check(f"build_where refuses {bad!r}", True)

check("faiss_hnsw_bytes 1M x 1024 x M16", ix.faiss_hnsw_bytes(1_000_000, 1024, 16) == 4_224_000_000)
check("chroma rule, 16 GB", abs(ix.chroma_max_vectors_1024(16) - 3_920_000) < 1)

rep = ix.latency_report([10] * 90 + [20] * 5 + [100] * 5)
check("report on the 100-query list",
      (rep["mean"], rep["p50"], rep["p95"], rep["p99"]) == (15.0, 10, 20, 100), rep)
rep = ix.latency_report([5, 5, 5, 5, 1000])
check("report on a 5-query list",
      (rep["mean"], rep["p50"], rep["p95"], rep["p99"]) == (204.0, 5, 1000, 1000), rep)

check("meets target", ix.meets_target(0.95, 20, 0.9, 50) is True)
check("recall too low", ix.meets_target(0.85, 20, 0.9, 50) is False)
check("too slow", ix.meets_target(0.95, 80, 0.9, 50) is False)
check("boundaries count as meeting", ix.meets_target(0.9, 50, 0.9, 50) is True)
```

Then answer in writing, in a file `notes2.md`, with three or four lines each:

1. In your `iterative_post_filter`, what would happen with no `max_window`, and which setting in pgvector plays that role?
2. `build_where` takes `user_id` as an argument. Where must that value come from in a real service, and what test would you keep to prove no tenant leak?
3. Using your two sizing functions, how many 1024-dimension vectors fit in 32 GB by each rule, and why do the two numbers differ? Which would you trust, and what would you still measure?
4. Name two things a report of "recall 0.98" must also say before you accept it, and which of the two checker lists shows a mean hiding a slow tail.

Now grade yourself with `rubric.md`. Read `solution.md` only after that.
