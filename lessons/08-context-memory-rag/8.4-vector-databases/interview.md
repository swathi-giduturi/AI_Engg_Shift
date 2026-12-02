# 8.4 Interview questions — vector databases

Nine questions an interviewer may ask for an agent engineering role (Questions 1 to 5 are the original set; Questions 6 to 9 are senior level and were added 2026-11, deepening). They map to JD line P3 (retrieval-augmented generation, vector databases and context engineering).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words, before you read the notes. Then compare. Use your own lab and exercise as examples: "in my sync function I measured ..." is stronger than a general statement.

---

## Question 1 — Why do we use an index for vector search, and what do we give up?

**A strong answer contains**

- Exact search checks every stored vector. It has perfect recall but gets slower as the collection grows.
- An index (in Chroma on one machine, HNSW) lets a search look at only some vectors, so it is faster. It "trades some recall for speed".
- Recall defined: the share of the true nearest neighbours returned.
- A missed result raises no error. The list looks complete, so recall must be measured against a brute-force ranking.
- Your own number: "I compared 50 queries on 2,000 vectors and got recall X for weak settings and Y for defaults." Honesty if the difference was invisible at small size.

**A common weak answer**

"The index makes search faster." It leaves out the cost, never defines recall, and suggests the results are the same. An interviewer hears someone who has not measured anything.

---

## Question 2 — How would you tune an HNSW index?

**A strong answer contains**

- Names the knobs and the cost of each: `ef_search` (recall up, queries slower), `ef_construction` (index quality up, build time and memory up), `max_neighbors` (recall up, memory and build time up). Other products use other names (`m`, `ef_construct`, `ef`).
- Tuning is measured on your own data: pick a recall target, measure recall and query time, and choose the lowest `ef_search` that meets the target.
- Some settings are fixed at creation. Chroma documents `ef_search` as changeable after creation but is silent for the others, so decide them before indexing. Rebuilding an index is expensive.
- Small collections may not need an index at all, because exact search is perfect and cheap.
- Distributed Chroma and Chroma Cloud use a different index (SPANN) whose configuration cannot currently be customised, so these knobs apply to single-node Chroma.

**A common weak answer**

"Set everything as high as possible." That ignores that every gain costs memory, build time or query speed, and that no setting is free.

---

## Question 3 — How do you keep a vector database in step with documents that change?

**A strong answer contains**

- Stable ids built from the source document and the chunk number, for example `policy-12#chunk-3`, so the same text always gets the same id.
- `upsert` for new and revised records. `update` ignores an unknown id and only logs an error. `add` duplicates.
- Delete records whose source was removed, including paragraphs removed from a document that still exists. Find stale ids by comparing what is stored with what should be stored.
- Preview with `get(where=...)` or a dry run before a delete. Delete cannot be undone.
- Re-embed when the text changes (Chroma does it if you give a new document and no embedding). One embedding model per collection.
- A guard against "empty input deletes everything".

**A common weak answer**

"Delete the collection and re-index everything each time." That works for tiny data but costs time, and money with a hosted embedding model, and leaves a window where the collection is empty or half built. It also shows the person never thought about ids.

---

## Question 4 — A user searches with a filter and gets fewer results than expected, or the wrong ones. What do you check?

**A strong answer contains**

- Whether the filter field was stored on every record. A missing key makes a filter match nothing, and `$nin` also returns records where the key is absent.
- Whether the types match (`2025` the number against `"2025"` the string).
- The difference between `query` and `get`: `get(where=...)` lists everything that matches with no ranking, so you can compare the count to what `query` returned.
- Filter and index interact. pgvector documents that a filter applied after the index scan can leave fewer results than requested and adds iterative scans. Qdrant says a vector index alone is not enough for filtered search and recommends payload indexes created before loading. For Chroma it is not verified in the course, so you test it with a filter that matches few records and count.
- Code should use the length of the returned list, not `n_results`.

**A common weak answer**

"The vector search is wrong, so I would try a better embedding model." That blames the model before checking the filter, the stored metadata and the result counts, which are cheaper to check and more often the cause.

---

## Question 5 — What would worry you about letting an agent call delete on a vector database?

**A strong answer contains**

- Delete is destructive and cannot be undone. A `where` delete removes every matching record, so a broad filter, or an off-by-one operator such as `$lte` for `$lt`, can remove many records.
- Controls: preview the matching ids first, delete by an explicit id list, a dry-run mode, refuse empty or very large deletes, and put approval in front of the call (module 10 covers approval).
- Record which ids were deleted so you can restore from the source documents. The source of truth is the documents, not the index, so the index can be rebuilt with stable ids.
- Metadata filters used for access control are only as reliable as the metadata on every record. Plan the schema before indexing.
- Tool input from a model is untrusted; check values before using them in a filter.

**A common weak answer**

"Give it read and write access and trust the prompt." A prompt is not a control. The interviewer hears someone who has not thought about irreversible actions.

---

## Question 6 — Design vector search for 500 customers and about 100 million vectors. Walk me through it. (senior; added 2026-11, deepening)

**A strong answer contains**

- Starts from memory, not count. Uses a documented rule with its limits: FAISS's HNSW guideline is (d * 4 + M * 2 * 4) bytes per vector (FAISS guideline); for d = 1024 and M = 16 that is 4,224 bytes, so about 422 GB for 100 million before anything else. Chroma's single-node guide is for under about 10 million records and warns of swapping latency spikes. So 100 million does not fit one ordinary node.
- Names the levers the sources give: shard (Qdrant fixes `shard_number` at creation, so plan it), replicate (`replication_factor` 2 or more to survive a node loss), compress (scalar about 4x, binary about 32x, with rescoring and a recall check), or a disk-based graph (DiskANN, where the authors claim a billion points on one 64 GB machine; say these are the authors' claims, not independent results). Notes IVF with HNSW for the coarse step at this scale (FAISS names `IVF1048576_HNSW32` for 100M to 1B).
- Tenant isolation: one shared collection with a tenant field and the filter built in server code from the authenticated user, refusing an empty user; or per-tenant collections or shards when tenants are large (Qdrant: tenant payload field with `is_tenant`, tiered tenancy, never more than a thousand dedicated shards per cluster). States the risk of the filter approach (one forgotten `where` leaks) and the test that proves no leak.
- Operations: write-ahead log and replication for durability, a rebuild routine, and honesty about gaps: Chroma's consistency model, backups and access control were not verifiable from the sources, so they would be tested or confirmed before launch.
- Ends with a measurement plan (see Question 9).

**A common weak answer**

"Put it all in one collection with a filter and add more RAM." It never does the memory sum, ignores that a forgotten filter leaks one customer's data to another, and says nothing about durability, rebuilds or how to prove recall.

---

## Question 7 — Explain how HNSW works, what its parameters do, and what happens when you delete or update. What do you not know? (senior; added 2026-11, deepening)

**A strong answer contains**

- The structure: a multi-layer proximity graph over nested subsets, a random top layer with exponentially decaying probability (skip-list-like), greedy descent from the sparse top, then a candidate list of size `ef` on the bottom layer. Logarithmic scaling is the paper's claim.
- Parameters and costs, with the product names: `M` or `max_neighbors` (connections per node: recall up, memory and build time up), `ef_construction` (build quality up, build time up), `ef` or `ef_search` (recall up, queries slower, and no sense below `k`). hnswlib's check: set `ef` to `ef_construction` and measure; recall below 0.9 means room to improve. Chroma documents `ef_search` as changeable after creation; the others it does not.
- Deletes and updates, separating fact from expectation: hnswlib `mark_deleted` hides an element without removing it; FAISS HNSW cannot remove vectors; re-adding an existing label overwrites it and is slower than a fresh insert; `add_items` is not safe alongside `knn_query`. For Chroma the delete behaviour is undocumented in the sources, so say "I would expect leftover structure until a rebuild, and I would plan to rebuild by re-ingesting into a fresh collection and checking recall".
- Can show a failure mode: a search that stops at a local minimum when the candidate list is too small (the toy graph in lab step 11) and returns a confident wrong answer with no error.

**A common weak answer**

"It is a graph that finds the nearest vectors fast." It cannot name a parameter's cost, claims deletes are free and exact, and states Chroma internals it has no source for. A strong candidate says clearly what is documented and what is expectation.

---

## Question 8 — A filtered search returns too few results, or recall drops when filters get strict. Diagnose it and fix it. (senior; added 2026-11, deepening)

**A strong answer contains**

- Names the three strategies and their failure modes: post-filtering (search first, filter after: fewer than asked, pgvector's 10% match with 40 candidates gives about 4), pre-filtering (exact, but compares the query with every matching point, so it can be costly), and filter-aware traversal (Qdrant's filtered HNSW). For the last, the failure mode is that points passing several strict filters may not be connected in the graph, so recall drops; Qdrant's ACORN option is the documented mitigation.
- Fixes by product: pgvector B-tree or multicolumn index for selective filters, partial indexes for few distinct values, partitioning for many values, iterative scans (`strict_order` or `relaxed_order`, capped by `hnsw.max_scan_tuples`, default 20,000). Qdrant payload indexes created before ingestion, only on filtered fields, because they cost memory and disk and filter-aware edges exist only if they existed when the graph was built.
- Chroma: says honestly that the sources do not state whether `where` runs before or after the HNSW search, and describes the test (a filter matching very few records, compare `query` results with `get(where=...)` counts, try several queries). Code uses the length of the returned list, never `n_results`.
- Checks the cheap causes first: the field not stored on every record, a type mismatch, `$nin` also returning records with the key absent.

**A common weak answer**

"Increase `n_results` and filter in Python." That may hide the symptom for one query, burns bandwidth and memory, and still gives no guarantee. It also skips diagnosing which strategy the database uses.

---

## Question 9 — How would you choose a vector database and prove your choice and your settings are right? Include a change of embedding model. (senior; added 2026-11, deepening)

**A strong answer contains**

- Says first that no neutral source ranks products, so the decision rests on documented properties plus judgement, to be re-checked against current pricing and limits. Documented positioning: Chroma (embedded, single node under about 10 million records, or distributed through Cloud), pgvector (a Postgres extension, exact by default, approximate with HNSW or IVFFlat), Qdrant (filterable HNSW, payload indexes, sharding, quantization). Judgement: already on Postgres with a few hundred thousand vectors, pgvector; prototype or embedded, Chroma; heavy filtering, multi-tenancy or sharding, a dedicated engine; a team that will not run it, managed.
- Proof by measurement on your own data and hardware: recall@k against an exact ground truth (in pgvector, compare with an index scan disabled; hnswlib suggests 0.9 as a bar to check), reported with p50, p95 and p99 latency and queries per second at that recall, plus index size and build time. A curve over `ef_search`, not one number. ann-benchmarks (recall against queries per second, k = 10, public datasets, hardware not stated) shows how to read such curves, but it does not transfer to your data.
- Embedding model change: no source gives a procedure, so it is team practice. Store `embedding_model` and `embedding_version` per record, build a new collection beside the old one, re-embed everything, compare on a fixed evaluation set, switch an alias in code, keep the old one until sure, never mix models in one collection. Notes the documented dimension-mismatch exception and that same-dimension models raise no error.
- Quantization or compression is part of the plan only with rescoring and a recall check.

**A common weak answer**

"Pick the one with the best benchmark." It treats a public leaderboard as a guarantee, reports a single recall number with no latency or k, and plans to re-embed in place, so old and new vectors mix and distances become meaningless.
