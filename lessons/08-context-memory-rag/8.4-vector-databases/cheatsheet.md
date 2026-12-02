# 8.4 Cheat sheet: Vector databases (indexing, filters, updates)

**What it is:** a vector database stores embeddings, searches them fast with an index, restricts the search with metadata filters, and lets you update and delete records. Teaching DB: Chroma (local, free, no key).

**Maturity:** core ideas (index, filter, upsert/delete, HNSW approximate search) = **Established**. Exact Chroma config names = **Emerging** (re-check against docs). All code is "not run by the content team"; you verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Client | Python object that talks to the DB. `Client()` = in memory; `PersistentClient(path=)` = on disk (default `.chroma`) |
| Collection | Named group of records; you search one at a time |
| Record | `id` (string you choose) + `document` (text) + `embedding` (vector) + `metadata` (small dict) |
| Metadata | Data about the data; what you filter on |
| Embedding function | Model attached to the collection. Default all-MiniLM-L6-v2, runs locally |
| Upsert | Update if id exists, else create as `add` would |
| Exact search | Checks every vector; perfect recall; slower as data grows |
| Approximate search (ANN) | Uses an index, looks at some vectors; faster; "trades some recall for speed" |
| Recall | Share of the true nearest neighbours the search returned (true top 10, got 9 = 0.9). This course's wording |
| HNSW | Index type in single-machine Chroma: layered proximity graph, greedy descent (see 6b) |
| `where` / `where_document` | Metadata filter / text filter |

## 2. How it works

```text
WRITE  upsert(ids, documents, metadatas)
  -> embedding fn makes a vector per document
  -> per id: exists = update, new = create
  -> stored; made searchable via HNSW (team's reading, not sourced)
READ   query(query_texts, n_results, where)
  -> query embedded with the SAME embedding fn
  -> index search (ef_search = candidate list size)
  -> where filter limits what can be returned
  -> {ids, documents, metadatas, distances}
```

Filter order vs index search is NOT verified for Chroma (the diagram is simplified). Test it.

Result shape is column-major. `query` = nested (one inner list per query): `results["ids"][0]`. `get` = flat: `results["ids"]`.

## 3. Syntax and commands

```python
# setup: pip install chromadb   (Python 3.9+)
client = chromadb.Client()                      # in memory
collection = client.get_or_create_collection(name="policies")
collection.upsert(ids=[...], documents=[...], metadatas=[...])
```

```python
results = collection.query(query_texts=["..."], n_results=2,
                           where={"department": "hr"})
rows = zip(results["ids"][0], results["distances"][0], results["documents"][0])
```

```python
collection.update(ids=[...], documents=[...], metadatas=[...])  # unknown id: logged, ignored
collection.get(ids=[...])                       # fetch by id, no ranking
collection.get(limit=100, offset=0)             # pagination
collection.delete(ids=[...])
collection.delete(where={"year": {"$lt": 2024}})   # preview with get(where=...) first
```

```python
where={"$and": [{"page": {"$gte": 5}}, {"page": {"$lte": 10}}]}
# bare value = $eq. Other ops: $gt $gte $lt $lte $in $nin $or $contains $not_contains
# where_document={"$contains": "search_string"}  (can combine with where)
```

```python
tuned = client.create_collection(
    name="policies-tuned",
    configuration={"hnsw": {"space": "cosine", "ef_construction": 200}},
)
```

HNSW keys (under `configuration={"hnsw": {...}}`):

| Key | Default | Raise it: gain / cost |
|---|---|---|
| `ef_construction` | 100 | index quality / memory + build time |
| `ef_search` | 100 | recall / slower queries |
| `max_neighbors` | 16 | recall / memory + build time |
| `space` | `l2` | not a speed knob; `l2` (squared), `cosine`, `ip` are all distances |

Query params: `query_texts`, `query_embeddings`, `n_results` (default 10), `ids`, `where`, `where_document`, `include`.

## 4. Decision rules

- Use `upsert` when a script runs repeatedly or records may be new; not `add` (duplicates) or `update` (silently ignores new ids).
- Use `PersistentClient(path=...)` when data must survive a restart; not `Client()`.
- Use `query` for "most like this"; use `get` for plain lookup by id or metadata (no ranking).
- Delete by an explicit id list when you can; use `where` delete only after previewing with `get(where=...)`, ideally on a throwaway collection.
- Use exact search (no index) when the collection is small or you need guaranteed true nearest records.
- Raise `ef_search` when recall is too low and queries have time; not as "set everything max".
- Decide `space`, `ef_construction`, `max_neighbors` before indexing; among `space`, `ef_construction`, `max_neighbors`, `ef_search`, only `ef_search` is documented as changeable later (also `num_threads`, `batch_size`, `sync_threshold`, `resize_factor`). The configure page names `.modify`; its signature is not shown, so check it in your version.
- Use these knobs on single-machine Chroma only; distributed Chroma / Chroma Cloud use SPANN, whose config is ignored.
- One embedding model per collection; new model = new collection and re-embed.

## 5. Common mistakes

- In-memory client, expecting data next run -> `PersistentClient(path=...)`.
- `add` in a repeated script -> `get_or_create_collection` + `upsert`.
- Loop over `results["ids"]` runs once -> use `results["ids"][0]` (`query` is nested).
- Assuming which way `distances` reads -> smaller is closer (formulas + docs example); confirm with an exact stored text, write the rule down. Not the 8.3 "larger is closer".
- Tenant filter from the request or forgotten -> build it in server code, add a leak test.
- IVFFlat on an empty table; Qdrant payload index after load; quantization with no rescoring; one benchmark number -> see 6b.
- `update` on a maybe-new id -> `upsert`; confirm with `get(ids=[...])`.
- Delete filter too broad -> preview ids with `get(where=...)` first. No undo.
- Random or changing ids -> stable ids like `policy-12#chunk-3`.
- Filter on a field never stored, or `$nin` surprise -> store fields on every record; `$nin` also returns records missing the key.
- Empty, nested or mixed-type metadata arrays -> use simple scalars.
- Mixed embedding models (same dimension = no error) -> one model per collection.
- "Index = correct" with no number -> compare to brute-force ranking, report recall.
- Indexing `n_results` items from a filtered search -> use the length of the returned list.

## 6. Numbers

- Chroma `ef_construction` 100, `ef_search` 100, `max_neighbors` 16 (configure page).
- `query` `n_results` default 10 (query-and-get page).
- `PersistentClient` default path `.chroma` (clients page).
- chromadb 1.5.9 on PyPI when the lesson was built; Python 3.9+ (pypi, may have moved).
- pgvector (other product): `m` 16, `ef_construction` 64, `hnsw.ef_search` 40. Qdrant names: `m`, `ef_construct`, `ef`.
- Delete "cannot be undone" (delete-data page). Update on a missing id: "an error will be logged and the update will be ignored".
- Not verified for Chroma: whether filtered queries return fewer than `n_results`, pre/post-filter order, `$ne` support, whether `get()` with no args lists all, delete behaviour inside HNSW, backups, distributed consistency. (Distance direction: smaller = closer, read from formulas and a docs example; confirm by running.)

## 6b. Deepening facts (added 2026-11, deepening)

**HNSW inside.** Multi-layer proximity graph; a vector's top layer is random with exponentially decaying probability; search descends from sparse upper layers (log scaling; like a skip list) (paper abstract). Team's summary: insert = random level, greedy descent, candidate list `ef_construction`, link up to `max_neighbors`; search = same descent with list `ef_search`. hnswlib: `M` 2-100, memory about `M*8-10` bytes/element plus vectors; `ef` between k and dataset size; recall below 0.9 at `ef`=`ef_construction` = room to improve. FAISS HNSW memory (FAISS guideline): (d * 4 + M * 2 * 4) bytes per vector; d = 1024, M = 16 gives 4,224 bytes, so about 4.2 GB per 1M vectors. Chroma sizing, 1024-dim: N(millions) = RAM(GB) x 0.245; tested to about 7M; swapping makes latency spike.

**Deletes.** hnswlib `mark_deleted` hides, not removes; FAISS HNSW cannot remove; Chroma behaviour undocumented -> plan periodic rebuild (team advice).

**Index families.** Flat = only exact guarantee. IVF = K buckets, needs training (30K to 256K vectors), K about 4 to 16 x sqrt(N) under 1M. pgvector IVFFlat: lists = rows/1000 (to 1M) or sqrt(rows); `ivfflat.probes` default 1 (= list count is exact); build after data exists. Quantization: SQ about 4x, BQ about 32x, PQ up to 64x (Qdrant); always rescore (`rescore`, `oversampling`; pgvector: fetch about 20, re-rank). pgvector `halfvec` = 2*dim+8 bytes, `bit` = dim/8+8. DiskANN = SSD graph; billion points on 64 GB (authors' claim).

**Filtered search.** Post-filter = search then drop (can return fewer than asked). Pre-filter = filter then exact scan. Qdrant = filterable HNSW (payload index must exist BEFORE ingestion), planner picks direct score vs graph, ACORN for strict filters. pgvector: filter after index scan; 10% match + `ef_search` 40 = about 4 rows; fixes: B-tree, partial index, partitioning, iterative scan (`hnsw.iterative_scan` `strict_order`/`relaxed_order`, `hnsw.max_scan_tuples` 20,000). Chroma order: undocumented; test with a rare filter and count. `where_document`: `$contains`, `$not_contains`, `$regex`, `$not_regex`, case-sensitive.

**Distance direction.** Chroma `l2` (squared), `cosine` = 1 - cos sim, `ip` = 1 - dot: all distances, smaller = closer (from formulas + docs example distance 0.0 for own embedding; confirm by running). pgvector `<->` L2, `<=>` cosine distance, `<#>` negative inner product.

**Multi-tenancy.** Enforce tenant filter in server code, never from client input; test A never sees B. Chroma: tenant > database > collection; cookbook strategies user-per-doc/collection/database/tenant (filter mistakes leak). Qdrant: one collection + tenant payload field + `is_tenant` index (v1.11+); tiered tenancy.

**Operations.** Chroma modes: local, single-node (< about 10M records), distributed (WAL, compactor, object storage). Local `sync_threshold` default 1000. Batch 50-250 (plateau about 150). Cloud limits: 300 records/write, 4,096 dims, 16,384 bytes/doc, 32 metadata keys, 5M records/collection, 8 where predicates, 300 results. Qdrant: `shard_number` fixed at creation; `replication_factor` default 1. pgvector: `COPY` then index; `CREATE INDEX CONCURRENTLY`; reindex before vacuum on HNSW. Backups, consistency model: not verified for Chroma.

**Hybrid.** Chroma Cloud Search API: `Knn(return_rank=True)` + `Rrf(ranks, weights, k=60)`; needs sparse index; local support unverified. Qdrant `prefetch` + `rrf`/`dbsf`. pgvector: `tsvector` + RRF.

**Choosing and measuring.** Team judgement: Postgres + few hundred thousand vectors = pgvector; prototype = Chroma; heavy filter/tenancy/sharding = dedicated engine. Report recall@k with p50/p95/p99 and QPS on your own data. ann-benchmarks: recall vs QPS, k = 10, public datasets. Migration: store `embedding_model` in metadata, build new collection, compare on fixed eval set, switch, delete old.

## 7. Limits, alternatives and trade-offs

**Limits**
- Approximate search can miss results silently; measure against an exact search.
- A filter can leave fewer results than asked (documented for pgvector; not verified for Chroma, so test it).
- Delete cannot be undone. `update` on a missing id fails quietly.
- Some settings are fixed early. Chroma's API is still moving; re-check names for your version.

| Choice | You gain | You give up |
|---|---|---|
| Exact search (no index) | Perfect recall | Speed |
| Approximate search (index) | Speed | Some recall |
| Higher `ef_search` | Recall | Query speed |
| Higher `ef_construction` | Index quality | Memory and build time |
| Higher `max_neighbors` | Recall | Memory and build time |

**Alternatives:** exact search with no index (as in 8.3); pgvector IVFFlat (builds faster, less memory, lower query performance than HNSW); a different database (pgvector, Qdrant), not ranked by the lesson.

**When not to use an index:** small collection, need a guarantee of true nearest records, or plain lookup by id or metadata (use `get`).

## 8. Interview one-liners

- **Why an index, and what do you give up?** Speed on large data; some recall. Missed results raise no error, so measure recall against brute force.
- **How do you tune HNSW?** `ef_search` (recall vs query speed), `ef_construction` and `max_neighbors` (quality/recall vs memory and build time). Measure on your data; pick the lowest `ef_search` that meets the target.
- **How do you keep it in step with changing documents?** Stable ids, `upsert` new and revised, delete records for removed documents, preview before any `where` delete.
- **Filter returns too few or wrong results?** Check the field is stored on every record, and use the length of the returned list. Test Chroma's behaviour with a filter that matches very few records.
- **Agent calling delete?** Destructive and irreversible. Preview ids with `get(where=...)`, prefer explicit id lists, and put it behind an approval step (module 10).

## 9. Links

- Metadata filtering: https://docs.trychroma.com/docs/querying-collections/metadata-filtering (Essential; also read query-and-get)
- Configure a collection (HNSW keys): https://docs.trychroma.com/docs/collections/configure (Essential)
- Update data (update/upsert/delete): https://docs.trychroma.com/docs/collections/update-data (Essential; pair with delete-data)
