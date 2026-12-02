Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.4 Guided lab — index, filter, update, delete, and measure the index

**What you build:** a small Chroma collection of policy snippets. You index it, search it with filters, change and delete records, keep it on disk, and then measure how much recall an approximate index gives up. Several steps settle questions the lesson says were not verified (which way `distances` reads, what a filter does to the result count). You write down what you see.

**Time:** about 60 to 90 minutes for Steps 0 to 10, plus about 60 minutes for Steps 11 to 18 (added 2026-11, deepening). Steps 11 to 13, 15 and 16 use only the standard library or numpy, and Steps 14 and 17 use Chroma with your own tiny vectors, so none of Steps 11 to 18 downloads a model or costs anything.

**Code quality:** learning prototype, not production.

**Cost:** nothing. Chroma runs on your machine, needs no account and no API key, and its default embedding model runs locally. The first run that embeds text may download model files, so it needs internet and a little disk space once. No environment variables are needed in this lab. (If you later swap in a hosted embedding model such as OpenAI's, each upsert and query becomes a paid call and needs `OPENAI_API_KEY` in your environment. Do not do that here, and never write a key into a file.)

**Data:** all synthetic. Nothing here is real company data.

---

## Step 0 — Setup

**Do this**

1. Check Python. Chroma needs Python 3.9 or newer.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install Chroma and numpy. Step 8 uses numpy for the exact search. The course sources recorded chromadb 1.5.9 as the latest version on 2026-11-25, so yours may be newer.

   ```bash
   pip install chromadb numpy
   ```

4. Check the import.

   ```bash
   python -c "import chromadb, numpy; print('ok')"
   ```

**You should see:** a Python version of 3.9 or higher, an install with no errors, and `ok`.

**Why:** `pip install chromadb` is the install command in the Chroma getting-started page. numpy is only for your own brute-force comparison in step 8.

---

## Step 1 — Index four documents and search with a filter

**Do this.** Create `lab.py`:

```python
import chromadb

client = chromadb.Client()  # in-memory: data is lost when the program ends
collection = client.get_or_create_collection(name="policies")

collection.upsert(
    ids=["leave-1#chunk-0", "leave-1#chunk-1", "travel-2#chunk-0", "security-3#chunk-0"],
    documents=[
        "Employees receive 20 days of paid annual leave per year.",
        "Unused annual leave can be carried over for up to three months.",
        "Flights over six hours may be booked in premium economy.",
        "Laptops must be locked when left unattended in the office.",
    ],
    metadatas=[
        {"department": "hr", "year": 2025},
        {"department": "hr", "year": 2023},
        {"department": "finance", "year": 2025},
        {"department": "it", "year": 2024},
    ],
)

results = collection.query(
    query_texts=["How many holiday days do I get?"],
    n_results=2,
    where={"department": "hr"},
)
rows = zip(results["ids"][0], results["distances"][0], results["documents"][0])
for doc_id, distance, text in rows:
    print(doc_id, round(distance, 4), text)
```

Run it: `python lab.py`

**You should see (a prediction, not a verified result):** the first run may print a model download message. Then two lines, both with ids starting `leave-1`, because the filter allows only HR records. I expect, but have not run it, that `leave-1#chunk-0` comes first, since it is about annual leave days. If your output differs, trust it and write down what you saw. Do not worry about the exact distance numbers.

**Why:** `upsert` embedded the four texts with the default local model and stored them. The `where` filter allowed only the two HR records, so the travel and security records could not appear, however close they were. The three lists you passed line up by position.

### Step 1b — Does `get()` with no filter list everything?

The Chroma docs show `get()` and `get(limit=100, offset=0)` with no filter, but do not say in words that they return all records. The exercise depends on it, so test it. Add to `lab.py`:

```python
print("all ids:", sorted(collection.get()["ids"]))
print("page 1:", collection.get(limit=2, offset=0)["ids"])
print("page 2:", collection.get(limit=2, offset=2)["ids"])
print("page 3:", collection.get(limit=2, offset=4)["ids"])
```

**You should see (prediction to confirm):** `all ids:` lists all four ids, and the three pages together cover the same four ids with page 3 empty. If it does not, write down what you got and do not use `get()` to list the collection in the exercise without a different plan.

**Why:** the sync design in the exercise finds stale records by reading what is stored.

---

## Step 2 — The shape of the result

**Do this.** Add to the end of `lab.py`:

```python
print("query ids:", results["ids"])
print("get ids:  ", collection.get(where={"department": "hr"})["ids"])
```

**You should see:** `query ids:` shows a list inside a list, like `[['leave-1#chunk-0', 'leave-1#chunk-1']]`. `get ids:` shows one flat list with both HR ids (the order may differ).

**Why:** `query` accepts several queries at once, so each field is one inner list per query. That is why the code says `results["ids"][0]`. `get` does no ranking and returns a flat list. If you forget the `[0]` you get the whole list as a single "id" (common mistake 3).

**Write down:** what would `results["ids"][0]` be if you had sent three query texts? (Answer: the results for the first query only.)

---

## Step 3 — Which way do `distances` read?

The Chroma docs the lesson uses do not say in words whether a lower or higher number means "more similar". You find out by experiment.

**Do this.** Add:

```python
exact = collection.query(
    query_texts=["Laptops must be locked when left unattended in the office."],
    n_results=4,
)
for doc_id, distance in zip(exact["ids"][0], exact["distances"][0]):
    print(doc_id, round(distance, 4))
```

**You should see (my prediction, to confirm):** four lines. I expect `security-3#chunk-0` first with a number at or near 0, and the other three with larger numbers, growing down the list. If your output differs, trust it and write down what you saw.

**Why:** you queried with the exact text of a stored record, so that record should be the closest possible match. If its number is the smallest, then with the default setting (`l2`, which the Chroma configure page calls the squared L2 norm, a distance) smaller means closer, and results come back closest first. This is a fact about this collection's `space` only. A different `space` is a different test.

**Warning about 8.3.** 8.3 taught that for cosine similarity larger is closer. Chroma's `cosine` and `ip` spaces are defined on the configure page as distances ("1.0 minus ..."), so that reading may not carry over. Do not assume it. Repeat this step on a collection created with `space: "cosine"` (step 7 shows how) and write down which way it reads.

**Write down** one line you would put as a comment next to code that uses distances, for example: `# l2 space: lower distance = closer`.

---

## Step 4 — Filters: operators, `get`, and a document filter

**Do this.** Add:

```python
q = ["leave and holidays"]

# $and: both must match
r1 = collection.get(where={"$and": [{"department": "hr"}, {"year": {"$gte": 2024}}]})
print("hr and year>=2024:", r1["ids"])

# $in: value in a list
r2 = collection.get(where={"department": {"$in": ["hr", "it"]}})
print("hr or it:", sorted(r2["ids"]))

# $or
r3 = collection.get(where={"$or": [{"year": 2023}, {"department": "finance"}]})
print("2023 or finance:", sorted(r3["ids"]))

# where_document: filter on the text itself
r4 = collection.query(query_texts=q, n_results=4, where_document={"$contains": "laptop"})
print("text contains 'laptop':", r4["ids"][0])

# where and where_document together
r5 = collection.query(
    query_texts=q, n_results=4,
    where={"department": "it"}, where_document={"$contains": "Laptops"},
)
print("both:", r5["ids"][0])
```

**You should see**

- `hr and year>=2024:` only `leave-1#chunk-0`.
- `hr or it:` three ids: both leave chunks and `security-3#chunk-0`.
- `2023 or finance:` `leave-1#chunk-1` and `travel-2#chunk-0`.
- For `$contains` on the text, the full-text-search page says "Full-text search is case-sensitive." So expect `$contains: "laptop"` to return an empty list and `"Laptops"` to return `security-3#chunk-0`. Confirm this in your version and write down what you saw. (resources.md fact 47)
- `both:` should include `security-3#chunk-0` (the text has `Laptops` with a capital L).

**Why:** `where` looks at metadata; `where_document` looks at the text; both can be used in one call. `get` with a filter lists matching records with no ranking, which is how you preview a delete in step 5. The lesson does not use a "not equal" operator because the filtering page does not list one.

---

## Step 5 — Update, upsert, delete, and what fails quietly

**Do this.** Add:

```python
print("--- update an existing id")
collection.update(
    ids=["leave-1#chunk-0"],
    documents=["Employees receive 25 days of paid annual leave per year."],
    metadatas=[{"department": "hr", "year": 2026}],
)
print(collection.get(ids=["leave-1#chunk-0"]))

print("--- update an id that does not exist")
collection.update(
    ids=["travel-2#chunk-9"],
    documents=["This id was never added."],
    metadatas=[{"department": "finance", "year": 2025}],
)
print("found:", collection.get(ids=["travel-2#chunk-9"])["ids"])

print("--- upsert a new id")
collection.upsert(
    ids=["travel-2#chunk-1"],
    documents=["Hotel bookings need manager approval above 200 euros per night."],
    metadatas=[{"department": "finance", "year": 2025}],
)
print("found:", collection.get(ids=["travel-2#chunk-1"])["ids"])

print("--- delete by id")
collection.delete(ids=["security-3#chunk-0"])
print("found:", collection.get(ids=["security-3#chunk-0"])["ids"])

print("--- delete by filter, with a preview")
old = collection.get(where={"year": {"$lt": 2024}})
print("About to delete:", old["ids"])
collection.delete(where={"year": {"$lt": 2024}})
print("Still stored:", sorted(collection.get()["ids"]))
```

**You should see**

- After the first `update`: the record shows the "25 days" text and year 2026.
- The update on `travel-2#chunk-9`: the script does not crash. Chroma logs an error (you may see it printed in the terminal), and `found: []`. The update was ignored and nothing was created.
- The upsert creates `travel-2#chunk-1`: `found: ['travel-2#chunk-1']`.
- After the id delete: `found: []`.
- `About to delete:` lists only `leave-1#chunk-1` (year 2023). The three other remaining records are 2026, 2025 and 2025.
- `Still stored:` `['leave-1#chunk-0', 'travel-2#chunk-0', 'travel-2#chunk-1']`.

**Why:** `update` changes an existing record and ignores a missing id, so use `upsert` whenever a record may be new. Because you passed new text and no embedding, Chroma recomputed the vector. A `where` delete removes every matching record and cannot be undone, so you list what it matches first and read the list. If you got an extra id in `About to delete:`, stop and work out why before running the delete (you cannot undo it).

**Write down:** one record you would NOT want a broad filter like `{"year": {"$lt": 2030}}` to touch. (Answer: all of them.)

---

## Step 6 — Keep the data between runs

**Do this.** Create `persist.py`:

```python
import chromadb

client = chromadb.PersistentClient(path="./chroma_data")
collection = client.get_or_create_collection(name="persist_demo")

collection.upsert(
    ids=["a#chunk-0", "b#chunk-0"],
    documents=["First persistent record.", "Second persistent record."],
    metadatas=[{"department": "hr", "year": 2025}, {"department": "it", "year": 2025}],
)
print("stored ids:", sorted(collection.get()["ids"]))
```

Run `python persist.py` twice.

**You should see:** the same line both times, `stored ids: ['a#chunk-0', 'b#chunk-0']`, with two ids only, not four.

**Why:** the data now lives in `./chroma_data` and is loaded on start. `upsert` with the same ids updated the two records instead of adding copies. To prove the in-memory client forgets, change `persist.py` to `chromadb.Client()` and check that the collection is empty before the upsert (add `print(collection.get()["ids"])` before the upsert). Then change it back.

**Clean up:** delete only the folder you made: `rm -r ./chroma_data` (check you are inside `work/` first with `pwd`).

---

## Step 7 — Set the index options

**Do this.** Create `config.py`:

```python
import chromadb

client = chromadb.Client()
tuned = client.create_collection(
    name="policies-tuned",
    configuration={"hnsw": {"space": "cosine", "ef_construction": 200}},
)
print(tuned.name)
```

**You should see:** `policies-tuned`.

**Why:** the index settings go in `configuration={"hnsw": {...}}` when the collection is created. The Chroma configure page says `ef_search` can be changed after creation but does not say that for `space`, `ef_construction` or `max_neighbors`, so decide those before you index. In step 8 you create several collections with different settings rather than changing one.

If this errors with an unknown-key message, your Chroma version may have changed its configuration names. Check the configure page.

---

## Step 8 — Measure the speed-against-accuracy trade-off

Four records cannot show a trade-off. Here you build 2,000 random vectors, compute the true nearest neighbours by brute force, and compare.

**Do this.** Create `recall.py`:

```python
import time
import numpy as np
import chromadb

rng = np.random.default_rng(0)
N, DIM, K = 2000, 64, 10
vectors = rng.normal(size=(N, DIM))
queries = rng.normal(size=(50, DIM))
ids = [f"v{i}" for i in range(N)]
client = chromadb.Client()


def build(name, hnsw):
    col = client.create_collection(name=name, configuration={"hnsw": hnsw})
    for start in range(0, N, 500):
        end = start + 500
        col.upsert(
            ids=ids[start:end],
            embeddings=vectors[start:end].tolist(),
            metadatas=[{"group": i % 400} for i in range(start, end)],
        )
    return col


def recall_and_time(col):
    hits, t0 = 0, time.perf_counter()
    for q in queries:
        res = col.query(query_embeddings=[q.tolist()], n_results=K)
        exact = np.argsort(np.linalg.norm(vectors - q, axis=1))[:K]
        truth = {ids[i] for i in exact}
        hits += len(truth & set(res["ids"][0]))
    elapsed = time.perf_counter() - t0
    return hits / (K * len(queries)), elapsed


settings = {
    "weak":    {"space": "l2", "ef_construction": 20, "ef_search": 10, "max_neighbors": 4},
    "default": {"space": "l2"},
    "strong":  {"space": "l2", "ef_construction": 200, "ef_search": 200, "max_neighbors": 32},
}
for label, hnsw in settings.items():
    col = build(f"vec-{label}", hnsw)
    recall, seconds = recall_and_time(col)
    print(f"{label:8s} recall@{K} = {recall:.3f}   total query time (incl. exact) = {seconds:.2f}s")
```

Run `python recall.py`.

**You should see:** three lines. Recall is a number between 0 and 1. A common outcome is that `weak` is clearly below 1.0 and `default` and `strong` are at or near 1.0. At only 2,000 vectors the effect can be small or invisible, and the times are dominated by the brute-force part, so the time column is NOT a fair speed comparison. If all three show 1.000, say so honestly: at this size the index gives up nothing you can measure. If the `weak` settings are rejected (for example a minimum value), raise them a little and note which values were accepted.

**Why:** the exact ranking checks every vector, so it has perfect recall by definition. Recall here is the share of the true top 10 that the index returned. The `weak` collection has a short candidate list at search time (`ef_search`), few connections per node (`max_neighbors`) and a cheaply built index (`ef_construction`), so it should miss more. The `strong` collection costs more memory and build time, which you can feel by timing the `build` calls if you wish. This script compares against numpy's Euclidean distance. Chroma's `l2` is the squared L2 norm, which gives the same ranking as plain Euclidean distance, so the comparison should be fair; if recall comes out near 0 for every collection, check this assumption first.

**Write down:** your three recall numbers, and one sentence on what you would do to pick an `ef_search` for a real collection. (Answer: measure recall and query time on your own data, then take the lowest value that meets your accuracy target.)

---

## Step 9 — Does a filter give fewer results than you asked for?

The lesson says pgvector can return fewer results when a filter is applied after the index scan, and that the sources do not say whether Chroma behaves the same way. Test it.

**Do this.** Add to `recall.py`, after the loop (or in a new file that imports the same setup):

```python
col = client.get_collection(name="vec-default")
q = queries[0].tolist()

matching = col.get(where={"group": 7})["ids"]
print("records with group 7:", len(matching))

res = col.query(query_embeddings=[q], n_results=10, where={"group": 7})
print("query returned:", len(res["ids"][0]))
print("returned all matching records:", set(res["ids"][0]) == set(matching))
```

**You should see:** `records with group 7: 5` (ids 7, 407, 807, 1207, 1607). Then the number that your query returned and whether it was all five.

**Why:** you asked for 10 but only 5 records match, so you cannot get 10 anyway. What matters is whether you get all 5. If you get fewer than 5, the filter was applied after the index search. If you get 5, your version returned every matching record here. Write down which you saw, and note it is one test on one small collection, not a guarantee. Either way, code must use the length of the returned list and never assume `n_results`.

If Chroma raises an error when `n_results` is larger than the matches, write down the error text. That is also useful to know.

---

## Step 10 — Summary to write in your own words

Without looking back, write three or four lines each on:

1. What happens inside `upsert` and `query` (embedding, index, filter, result shape).
2. How you keep the collection in step with changed source documents, and what you do before a `delete(where=...)`.
3. Exact against approximate search, recall, and what raising `ef_search` buys and costs, with your step 8 numbers.

Now do Steps 11 to 18 below (they cover the deepening sections of the lesson), then go to `exercise.md`.

---

## Step 11 — Walk a proximity graph by hand: why the candidate list matters (added 2026-11, deepening)

Lesson section 3.9 says a search keeps a candidate list of size `ef`. Here you build a six-node graph in plain Python and watch `ef` change the answer. No Chroma, no numpy, offline. This is a one-layer toy, not real HNSW. It is this course's illustration of the step-by-step picture in section 3.9.

**Do this.** Create `graph.py`:

```python
import heapq
import math

POINTS = {"A": (0, 0), "B": (2, 0), "C": (4, 0), "D": (4, 3), "E": (6, 3), "F": (6, 0.5)}
EDGES = {
    "A": ["B"],
    "B": ["A", "C"],
    "C": ["B", "D"],
    "D": ["C", "E"],
    "E": ["D", "F"],
    "F": ["E"],
}


def greedy_search(query, entry, ef):
    d0 = math.dist(POINTS[entry], query)
    visited = {entry}
    candidates = [(d0, entry)]   # min-heap: closest candidate first
    results = [(-d0, entry)]     # max-heap through negatives: worst kept result first
    while candidates:
        d, node = heapq.heappop(candidates)
        if len(results) >= ef and d > -results[0][0]:
            break                # the best candidate is worse than our worst result
        for nb in EDGES[node]:
            if nb in visited:
                continue
            visited.add(nb)
            dn = math.dist(POINTS[nb], query)
            if len(results) < ef or dn < -results[0][0]:
                heapq.heappush(candidates, (dn, nb))
                heapq.heappush(results, (-dn, nb))
                if len(results) > ef:
                    heapq.heappop(results)   # drop the worst result
    found = sorted((-nd, n) for nd, n in results)
    return found, len(visited)


q = (6, 0)  # the true nearest point is F
for ef in (1, 2, 3):
    found, seen = greedy_search(q, "A", ef)
    dist, name = found[0]
    print(f"ef={ef}  nearest={name}  dist={dist:.2f}  distances computed={seen}")

print("--- add one long link from A to F (like a link on an upper layer)")
EDGES["A"].append("F")
EDGES["F"].append("A")
found, seen = greedy_search(q, "A", 1)
print(f"ef=1  nearest={found[0][1]}  dist={found[0][0]:.2f}  distances computed={seen}")
```

Run `python graph.py`.

**You should see (worked out by hand from the code, so it should match exactly):**

```text
ef=1  nearest=C  dist=2.00  distances computed=4
ef=2  nearest=F  dist=0.50  distances computed=6
ef=3  nearest=F  dist=0.50  distances computed=6
--- add one long link from A to F (like a link on an upper layer)
ef=1  nearest=F  dist=0.50  distances computed=4
```

**Why:** with `ef=1` the search only keeps its single best node. From A it walks to B, then C (distance 2). C's other neighbour D is farther from the query (about 3.6), so the walk stops at C: a local minimum. It never learns that D leads on to E and F. With `ef=2` the list also holds D, so the search keeps going through D and E and reaches F. A bigger `ef` costs more distance computations (4 against 6): that is the `ef_search` trade-off in miniature. In the last run, one long link lets even `ef=1` jump to F after computing only 4 distances. Real HNSW gets such long hops from its sparse upper layers (lesson section 3.9). A miss here raised no error: `ef=1` returned a confident wrong answer, which is exactly why you measure recall.

**Write down:** which of `max_neighbors`, `ef_construction` and `ef_search` is `ef` in this script, and which two are about how the graph was built.

---

## Step 12 — Memory and index-size arithmetic (added 2026-11, deepening)

**Do this.** Create `sizing.py`:

```python
import math

def hnsw_bytes(n, dim, m):
    # FAISS formula: 4 x d + 2 x M x 4 bytes per vector, i.e. (d * 4 + M * 2 * 4)
    return n * (4 * dim + 2 * m * 4)

print("bytes per vector (1024 dims, M=16):", 4 * 1024 + 2 * 16 * 4)
print(f"1,000,000 vectors: {hnsw_bytes(1_000_000, 1024, 16) / 1e9:.3f} GB")
print(f"Chroma rule N = R * 0.245, R = 16 GB: {16 * 0.245:.2f} million vectors")
print("one 1024-dim vector in bytes ->",
      "float32", 4 * 1024, "| scalar ~", 1 * 1024, "| binary (pgvector bit)", 1024 // 8 + 8,
      "| halfvec", 2 * 1024 + 8)

N = 100_000
s = math.sqrt(N)
k_low, k_high = round(4 * s), round(16 * s)
print(f"IVF with N={N}: K from {k_low} to {k_high}; training vectors at least {30 * k_low}")
```

Run `python sizing.py`.

**You should see:**

```text
bytes per vector (1024 dims, M=16): 4224
1,000,000 vectors: 4.224 GB
Chroma rule N = R * 0.245, R = 16 GB: 3.92 million vectors
one 1024-dim vector in bytes -> float32 4096 | scalar ~ 1024 | binary (pgvector bit) 136 | halfvec 2056
IVF with N=100000: K from 1265 to 5060; training vectors at least 37950
```

**Why:** these are the formulas from lesson sections 3.9 and 3.10 (FAISS memory guideline, Chroma single-node rule, pgvector sizes, FAISS IVF guidance of K about 4 x sqrt(N) to 16 x sqrt(N) and at least 30 x K training vectors). The two memory estimates (4.2 GB and 3.9 million vectors for 16 GB) are different sources giving the same order of size, not one formula checked against another. Memory is the first wall on a single node: past it, the lesson says latency spikes as the operating system swaps.

**Write down:** how many bytes would 10 million 1024-dimension vectors need at M = 16 by the FAISS rule, and would that fit in a 32 GB machine once you keep 1 GB for the OS? (Answer: 10,000,000 x 4,224 = 42.24 GB, so no. By the Chroma rule, 32 GB gives about 7.8 million.)

---

## Step 13 — Post-filtering, pre-filtering and widening the scan (added 2026-11, deepening)

Lesson section 3.11 gives pgvector's example: a filter matching 10% of rows with a candidate list of 40 returns about 4 rows. Here you reproduce that arithmetic exactly with data that has no randomness. This simulates a search in plain numpy. It does not call Chroma and does not claim Chroma works this way.

**Do this.** Create `filters.py`:

```python
import numpy as np

points = np.arange(1000, dtype=float)               # point i sits at position i on a line
tags = ["match" if i % 10 == 0 else "other" for i in range(1000)]   # 10% match
query = 0.0
order = np.argsort(np.abs(points - query), kind="stable")           # exact order, nearest first
K = 10


def post_filter(window):
    """Take the `window` nearest points, then drop those that fail the filter."""
    return [int(i) for i in order[:window] if tags[i] == "match"]


def pre_filter():
    """Filter first, then rank every matching point."""
    return [int(i) for i in order if tags[i] == "match"][:K]


got = post_filter(40)
print(f"post-filter, window 40: {len(got)} results -> {got}")
print(f"pre-filter: {len(pre_filter())} results -> {pre_filter()}")

window = 40
while True:
    got = post_filter(window)
    print(f"iterative scan: window={window} matches={len(got)}")
    if len(got) >= K or window >= 1000:
        break
    window *= 2
print("returned:", got[:K])
```

Run `python filters.py`.

**You should see:**

```text
post-filter, window 40: 4 results -> [0, 10, 20, 30]
pre-filter: 10 results -> [0, 10, 20, 30, 40, 50, 60, 70, 80, 90]
iterative scan: window=40 matches=4
iterative scan: window=80 matches=8
iterative scan: window=160 matches=16
returned: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90]
```

**Why:** post-filtering looks at 40 candidates and only 4 of them (10%) pass, so you asked for 10 and got 4 with no error. Pre-filtering ranks only the matching points, so it returns all 10, but on a real collection it has to compare the query with every matching point, which can be costly. The loop widens the window until enough rows pass, which is the idea behind pgvector's iterative scans (`hnsw.iterative_scan`, stopping at `hnsw.max_scan_tuples`, default 20,000). The `window >= 1000` stop plays the role of that cap: without a cap a rare filter would scan everything. Qdrant's third option, applying the filter during the graph walk, is not simulated here.

**Write down:** what happens to this loop if only 3 points in all 1,000 match, and why a cap is still needed. (Answer: it widens until the window covers every point, then stops with only 3 results.)

---

## Step 14 — Tenant filter in server code, with a leak test (added 2026-11, deepening)

This uses real Chroma, with your own tiny 2-number vectors, so no model is downloaded.

**Do this.** Create `tenants.py`:

```python
import chromadb

client = chromadb.Client()
col = client.get_or_create_collection(name="tenants")
col.upsert(
    ids=["tenant-a/doc1", "tenant-a/doc2", "tenant-b/doc1"],
    documents=["A leave policy", "A travel policy", "B leave policy"],
    embeddings=[[1.0, 0.0], [0.9, 0.1], [1.0, 0.05]],
    metadatas=[{"tenant_id": "tenant-a"}, {"tenant_id": "tenant-a"}, {"tenant_id": "tenant-b"}],
)


def search_for_user(user_id, embedding, k=3):
    if not user_id:                      # never fall back to "no filter"
        raise ValueError("user_id is required")
    res = col.query(query_embeddings=[embedding], n_results=k,
                    where={"tenant_id": user_id})
    return res["ids"][0]


print("tenant-a:", search_for_user("tenant-a", [1.0, 0.0]))
print("tenant-b:", search_for_user("tenant-b", [1.0, 0.0]))
print("no filter (the bug):", col.query(query_embeddings=[[1.0, 0.0]], n_results=3)["ids"][0])
try:
    search_for_user("", [1.0, 0.0])
except ValueError as e:
    print("refused:", e)

for doc_id in search_for_user("tenant-a", [1.0, 0.0]):
    assert doc_id.startswith("tenant-a/"), f"LEAK: {doc_id}"
print("leak test passed")
```

Run `python tenants.py`.

**You should see (the order is worked out from the default `l2` distance; Chroma may log a warning when `k` is larger than the matches):**

```text
tenant-a: ['tenant-a/doc1', 'tenant-a/doc2']
tenant-b: ['tenant-b/doc1']
no filter (the bug): ['tenant-a/doc1', 'tenant-b/doc1', 'tenant-a/doc2']
refused: user_id is required
leak test passed
```

**Why:** with no filter, tenant B's record is the second closest result for tenant A's query, so a forgotten `where` leaks data silently. The function refuses an empty user instead of dropping the filter. In real code `user_id` comes from the authenticated session on the server, never from a request field the user can edit. If Chroma raises an error instead of returning fewer results when `k` is above the number of matches, write down the message and lower `k`; that behaviour is one of the things the sources do not state.

**Write down:** which of the four strategies in the lesson (user-per-doc, user-per-collection, user-per-database, user-per-tenant) this step used, and its stated risk. (Answer: user-per-doc, a metadata filter; the cookbook warns that messing up the filtering can leak data across users.)

---

## Step 15 — Binary quantization with and without rescoring (added 2026-11, deepening)

Lesson section 3.10 says quantization saves memory but adds an approximation error, and that rescoring with the original vectors repairs most of it. You measure both with numpy only. This is a simulation of the idea, not a call to any database.

**Do this.** Create `quant.py`:

```python
import numpy as np

rng = np.random.default_rng(0)
N, DIM, K = 2000, 64, 10
vectors = rng.normal(size=(N, DIM)).astype("float32")
queries = rng.normal(size=(50, DIM)).astype("float32")

# Ground truth: exact squared Euclidean distance.
d2 = ((queries[:, None, :] - vectors[None, :, :]) ** 2).sum(axis=2)
truth = [set(row[:K].tolist()) for row in np.argsort(d2, axis=1, kind="stable")]

# Binary quantization: keep only the sign of each component (1 bit each).
bits = vectors > 0
qbits = queries > 0
hamming = (qbits[:, None, :] != bits[None, :, :]).sum(axis=2)
ranked = np.argsort(hamming, axis=1, kind="stable")

print("float32 bytes per vector:", DIM * 4)
print("packed binary bytes per vector:", np.packbits(bits, axis=1).shape[1])


def recall(found):
    return float(np.mean([len(set(f.tolist()) & t) / K for f, t in zip(found, truth)]))


def rescored(pool):
    """Take the `pool` best by Hamming distance, re-rank them with the original vectors."""
    out = []
    for qi, row in enumerate(ranked):
        cand = row[:pool]
        best = np.argsort(d2[qi, cand], kind="stable")[:K]
        out.append(cand[best])
    return out


print(f"binary only (top {K} by Hamming): recall@{K} = {recall([r[:K] for r in ranked]):.3f}")
for pool in (10, 20, 50, 100, 200, 2000):
    print(f"rescored from {pool:4d} candidates: recall@{K} = {recall(rescored(pool)):.3f}")
```

Run `python quant.py`.

**You should see:**

```text
float32 bytes per vector: 256
packed binary bytes per vector: 8
binary only (top 10 by Hamming): recall@10 = (your number)
rescored from   10 candidates: recall@10 = (the same number)
rescored from   20 candidates: recall@10 = (your number, not lower)
rescored from   50 candidates: recall@10 = (your number, not lower)
rescored from  100 candidates: recall@10 = (your number, not lower)
rescored from  200 candidates: recall@10 = (your number, not lower)
rescored from 2000 candidates: recall@10 = 1.000
```

The memory lines are exact (a 32x saving). The recall numbers depend on the random data, so write down yours. I expect the binary-only recall to be clearly below 1.0, but I have not run it. Three things are guaranteed by how the code is built: the 10-candidate row equals the binary-only row, each larger pool is never worse than a smaller one (the pools are nested), and the 2,000-candidate row is exactly 1.000 because every vector is a candidate.

**Why:** one bit per component throws away most of each number, so the Hamming ranking misorders neighbours, and nothing raises an error. Re-ranking a larger pool with the original vectors recovers true neighbours that the cheap ranking placed a little too low. This is Qdrant's `oversampling` plus `rescore`, and pgvector's advice to fetch about 20 candidates and re-rank. The price of a larger pool is more full-precision distance computations and keeping the original vectors available.

**Write down:** the smallest pool that gets your recall to 0.9 or better, and what that pool size would cost on a real collection.

---

## Step 16 — Report recall with latency percentiles (added 2026-11, deepening)

Lesson section 6 says a single recall number, or a mean latency, hides things. You compute percentiles on a fixed synthetic latency list, so the output is exact.

**Do this.** Create `report.py`:

```python
import math

def pct(values, p):
    """Nearest-rank percentile: the value at rank ceil(p * n / 100) in sorted order."""
    ordered = sorted(values)
    rank = math.ceil(p * len(ordered) / 100)
    return ordered[max(rank, 1) - 1]

# 100 synthetic query latencies in milliseconds: mostly fast, a slow tail.
latencies = [10] * 90 + [20] * 5 + [100] * 5
print("mean:", sum(latencies) / len(latencies))
print("p50:", pct(latencies, 50), "p95:", pct(latencies, 95), "p99:", pct(latencies, 99))
```

Run `python report.py`.

**You should see:**

```text
mean: 15.0
p50: 10 p95: 20 p99: 100
```

**Why:** the mean (15 ms) describes nobody: 90 queries took 10 ms and 5 took 100 ms. The p99 shows the slow tail that a user actually feels on some requests. When you report an index setting (for example one `ef_search` value), report recall@k with p50, p95 and p99 latency and the queries per second at that recall, on your own data and hardware. A public benchmark such as ann-benchmarks plots recall against queries per second for k = 10 on public datasets only. (The nearest-rank method is one common definition of a percentile. Other tools interpolate and give slightly different numbers.)

**Try it:** in `recall.py` from step 8, time each `col.query` call on its own, collect the 50 times in a list, and print `pct(times, 50)`, `pct(times, 95)` and `pct(times, 99)` for the `default` collection. Your numbers will be your own.

---

## Step 17 — Migrate to a new embedding model without mixing models (added 2026-11, deepening)

Lesson section 6 gives team advice for a model change: build a new collection beside the old one, re-embed everything, compare on a fixed evaluation set, switch an alias in your code. You rehearse it with two fake "models": the hashing embedder from the exercise, at 256 and at 128 dimensions. Real Chroma, own vectors, offline.

**Do this.** Create `migrate.py`:

```python
import math
import zlib

import chromadb


def embed(text, dim):
    vec = [0.0] * dim
    for word in text.lower().replace(".", "").split():
        vec[zlib.crc32(word.encode()) % dim] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


DOCS = {
    "refund#chunk-0": "Refunds are paid within fourteen days of approval.",
    "pwd#chunk-0": "Passwords must be rotated every ninety days.",
    "laptop#chunk-0": "Laptops must be locked when left unattended.",
}
EVAL = [  # a fixed evaluation set: (question, id that must come first)
    ("how are refunds paid", "refund#chunk-0"),
    ("passwords rotated every ninety days", "pwd#chunk-0"),
    ("laptops locked when unattended", "laptop#chunk-0"),
]

client = chromadb.Client()


def build(name, dim, version):
    col = client.create_collection(name=name)
    col.upsert(
        ids=list(DOCS),
        documents=list(DOCS.values()),
        embeddings=[embed(t, dim) for t in DOCS.values()],
        metadatas=[{"embedding_model": "hash", "embedding_version": version}] * len(DOCS),
    )
    return col


def hit_rate(col, dim):
    hits = 0
    for question, want in EVAL:
        got = col.query(query_embeddings=[embed(question, dim)], n_results=1)["ids"][0][0]
        hits += got == want
    return hits / len(EVAL)


old = build("kb__v1", 256, "v1")
ACTIVE = {"kb": "kb__v1"}                       # the alias lives in your code
print("v1 hit rate:", hit_rate(old, 256))

try:   # what NOT to do: put 128-dim vectors in the 256-dim collection
    old.upsert(ids=["x#chunk-0"], documents=["mixed"], embeddings=[embed("mixed", 128)])
    print("mismatch: no error raised")
except Exception as e:
    print("mismatch: raised an exception,", type(e).__name__)

new = build("kb__v2", 128, "v2")
print("v2 hit rate:", hit_rate(new, 128))
if hit_rate(new, 128) >= hit_rate(old, 256):
    ACTIVE["kb"] = "kb__v2"                     # switch only after the comparison
print("active collection:", ACTIVE["kb"])
```

Run `python migrate.py`.

**You should see:**

```text
v1 hit rate: 1.0
mismatch: raised an exception, (a Chroma exception name; the name may differ by version)
v2 hit rate: 1.0
active collection: kb__v2
```

**Why:** Chroma documents that a mismatched embedding dimension raises an exception on update or upsert, so the dimension change in this step is caught for you. The lesson also warns that two models can share a dimension, and then nothing stops you: that is why every record stores `embedding_model` and `embedding_version`, and why the new model gets its own collection. The hit rates here are expected to be 1.0 because each question shares several words with its document. If a hit rate is lower, a hash collision at 128 dimensions won, which is the kind of regression a fixed evaluation set exists to catch. The `>=` comparison is a placeholder for your real acceptance rule. This lab does not delete the old collection: the Chroma call for that was not covered in the sources for this course, so check the docs before you write it. If the mismatch line says "no error raised" in your version, write that down: it would change how much you rely on Chroma to protect you.

**Write down:** why the alias switch comes after the comparison and before the old collection is removed. (Answer: you can roll back by switching the alias again until you are sure.)

---

## Step 18 — Summary of the added material, in your own words (added 2026-11, deepening)

Without looking back, write three or four lines each on:

1. Step 11: what `ef` changed in the toy graph, and what a long link on an upper layer does.
2. Steps 12 and 15: how you would size a collection of 10 million 1024-dimension vectors, and what compression would cost in recall and how you would win it back.
3. Steps 13 and 14: why a filtered search can return fewer rows than asked for, and how a tenant filter is kept from leaking.
4. Steps 16 and 17: what you would report to prove an index setting is good, and how you would change embedding models safely.

Then go to `exercise.md`.
