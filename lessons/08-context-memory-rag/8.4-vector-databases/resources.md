# Resources 8.4 — Vector databases: indexing, filters, updates

Researched 2026-11-25. Teaching database chosen: Chroma (local, free, no account, Python). Conceptual sources for the speed-against-accuracy trade-off: pgvector README and Qdrant indexing docs (the lesson should say these are other products showing the same idea). TOPICS.md "Notes for the content team" has no note naming 8.4 (only general notes). Fix pass 2026-11-26: the prerequisite 8.3-embeddings/lesson.md now exists and was read; the P3 wording, the six-sentence example set and "Euclidean distance: smaller is closer; dot product and cosine: larger is closer" were checked against it. Note 8.3 uses the hosted `voyage-4` model (and a local Qwen3 option), while 8.4 uses Chroma's default local all-MiniLM-L6-v2.

## 1. Key facts

1. Install: `pip install chromadb` (also `poetry add chromadb` or `uv pip install chromadb`). https://docs.trychroma.com/docs/overview/getting-started
2. `chromadb.Client()` starts an in-memory Chroma; data is lost when the program ends. https://docs.trychroma.com/docs/overview/getting-started and https://docs.trychroma.com/docs/run-chroma/clients
3. `chromadb.PersistentClient(path="/path/to/save/to")` stores database files on disk and loads them on start; if no path is given the default is `.chroma`. https://docs.trychroma.com/docs/run-chroma/clients
4. `get_or_create_collection(name=...)` avoids creating a new collection every run; the quickstart comment says to switch `add` to `upsert` to avoid adding the same documents every time. https://docs.trychroma.com/docs/overview/getting-started
5. Quickstart shape: `collection.upsert(documents=[...], ids=[...])` then `collection.query(query_texts=[...], n_results=2)`; Chroma embeds text for you. https://docs.trychroma.com/docs/overview/getting-started
6. Default embedding function is all-MiniLM-L6-v2 (Sentence Transformers). Page: "This embedding function runs locally on your machine, and may require you to download the model files". No API key is stated as needed for the default. https://docs.trychroma.com/docs/embeddings/embedding-functions
7. You can pass your own vectors: `query_embeddings=` is used directly (required if the collection has no embedding function); dimensions must match the collection's embeddings. https://docs.trychroma.com/docs/querying-collections/query-and-get
8. `query` parameters: `query_texts` (embedded with the collection's function), `query_embeddings`, `n_results` (results per input query, default 10), `ids` (limit search to these ids), `where` (metadata filter), `where_document` (full-text/regex filter), `include` (`ids` always returned). https://docs.trychroma.com/docs/querying-collections/query-and-get
9. Default `include`: `query` returns `documents`, `metadatas`, `distances`; `get` returns `documents`, `metadatas`. https://docs.trychroma.com/docs/querying-collections/query-and-get
10. Result shape is column-major. `query` results are nested lists, one inner list per input query (e.g. `"ids": [["doc_1", "doc_7"]]`); `get` returns a flat list. https://docs.trychroma.com/docs/querying-collections/query-and-get
11. `get()` retrieves by ids and/or filters without similarity ranking; supports `limit=` and `offset=` for pagination. https://docs.trychroma.com/docs/querying-collections/query-and-get
12. The query-and-get page does not say whether a lower or higher `distances` value means more similar; the `space` setting (`l2` default, `cosine`, `ip`) defines the distance function. https://docs.trychroma.com/docs/querying-collections/query-and-get and https://docs.trychroma.com/docs/collections/configure
13. Filter form: `where` dictionary `{"metadata_field": {<Operator>: <Value>}}`; a bare value (`{"page": 10}`) is the same as `$eq`. https://docs.trychroma.com/docs/querying-collections/metadata-filtering
14. Operators: `$eq` equal; `$gt`, `$gte`, `$lt`, `$lte` comparisons; `$and` all filters in list match; `$or` any filter matches; `$in` value in a list; `$nin` value not in a list; `$contains` array metadata includes scalar; `$not_contains` array metadata does not include scalar. The page does not mention `$ne`. https://docs.trychroma.com/docs/querying-collections/metadata-filtering
15. Filter rules: `$nin` also returns records where the key is absent; array metadata elements must be one type; empty arrays and nested arrays not allowed. https://docs.trychroma.com/docs/querying-collections/metadata-filtering
16. `where` and `where_document` can be combined in one call, e.g. `where={"metadata_field": "value"}, where_document={"$contains": "search_string"}`. https://docs.trychroma.com/docs/querying-collections/metadata-filtering
17. `collection.update(ids=..., embeddings=..., metadatas=..., documents=...)`: if an id is not found, "an error will be logged and the update will be ignored". https://docs.trychroma.com/docs/collections/update-data
18. `collection.upsert(...)`: if an id is not present, items are "created as per `add`" (so upsert = update-or-insert). https://docs.trychroma.com/docs/collections/update-data
19. If `documents` are supplied without `embeddings` on update/upsert, embeddings are recomputed with the collection's embedding function; mismatched embedding dimension raises an exception. https://docs.trychroma.com/docs/collections/update-data
20. Delete: `collection.delete(ids=[...])` or `collection.delete(where={"chapter": "20"})`. Page calls deletion "a destructive operation" that "cannot be undone"; deleting by id removes embeddings, documents and metadata; a `where` delete removes every matching item, so a broad filter can remove many. https://docs.trychroma.com/docs/collections/delete-data
21. Chroma's single-node index is HNSW. Config keys (under `configuration={"hnsw": {...}}`): `space` (default `l2`, described on the page as the "squared L2 norm", formula d = sum((Ai - Bi)^2), i.e. squared Euclidean distance, not plain Euclidean; `cosine` = distance 1.0 minus dot product divided by the product of the norms, angle only; `ip` = distance 1.0 minus the sum of element-wise products, magnitude counts; all three are distances, so the page's definitions give "1.0 minus" for cosine and ip, and the 8.3 "larger is closer" similarity reading must not be assumed to carry over; test it), `ef_construction` (default 100; candidate list size while building; higher = better quality, more memory and time), `ef_search` (default 100; candidate list size at search; higher = better recall, slower queries), `max_neighbors` (default 16; max connections per node; higher = better recall, more memory and build time). https://docs.trychroma.com/docs/collections/configure
22. Per Chroma, `ef_search`, `num_threads`, `batch_size`, `sync_threshold`, `resize_factor` "can be modified after creation"; the page does not say this for `space`, `ef_construction`, `max_neighbors`. The page says "Some query-time configurations can also be customized after the collection's creation using the `.modify` function." It names `.modify` as the way to change these settings but shows no full code sample, so the signature is unverified (re-opened 2026-11-27). https://docs.trychroma.com/docs/collections/configure
23. Distributed Chroma / Chroma Cloud collections use SPANN, not HNSW; the page says SPANN configuration cannot currently be customised and values set are ignored. https://docs.trychroma.com/docs/collections/configure
24. pgvector: "By default, pgvector performs exact nearest neighbor search, which provides perfect recall"; adding an index "to use approximate nearest neighbor search, which trades some recall for speed." https://github.com/pgvector/pgvector
25. pgvector HNSW defaults: `m` 16 ("max number of connections per layer"), `ef_construction` 64, `hnsw.ef_search` 40. HNSW vs IVFFlat: HNSW has better speed-recall trade-off but slower build and more memory; IVFFlat builds faster and uses less memory but has lower query performance. https://github.com/pgvector/pgvector
26. pgvector: "queries with filtering can return less results since filtering is applied" after the index is scanned; iterative scans "automatically scan more of the index until enough results are found". https://github.com/pgvector/pgvector
27. Qdrant: higher `m` gives more accurate search but uses more space; higher `ef_construct` improves accuracy but lengthens build; `ef` is set at search time and defaults to `ef_construct`; `full_scan_threshold` = size below which full scan is preferred over HNSW (query planner picks full scan when estimated matches are small). https://qdrant.tech/documentation/concepts/indexing/
28. Qdrant: "for vector search to work effectively with filters, having a vector index only is not enough"; payload indexes help filtering; create them before ingestion, since filter-aware HNSW edges are built only if payload indexes exist when HNSW is built; indexes cost memory/disk so index only fields used in filters; "Rebuilding the HNSW index is resource-intensive and can take a long time." https://qdrant.tech/documentation/concepts/indexing/ (read from the first ~100,000 characters; page is longer, remainder only skimmed for HNSW keywords)
29. `get_or_create_collection` accepts `configuration=`: the configure page's Python example calls `client.get_or_create_collection(name="my_cohere_collection", configuration={...})` with `embedding_function` and `hnsw` inside `configuration`. The page does NOT say what happens if the collection already exists with a different configuration (untested; the lesson must tell the learner to test it, or use a fresh name/path). https://docs.trychroma.com/docs/collections/configure
30. `get()` with no `ids` or `where`: the query-and-get page shows `get()` with no arguments in its examples but does not state in words that it returns all records; it shows `collection.get(limit=100, offset=0) # with pagination` (no filter) without describing the behaviour. Treat "get() lists everything" as the team's reading to verify by running. https://docs.trychroma.com/docs/querying-collections/query-and-get

### 1b. HNSW internals and index families (added 2026-11, deepening)

31. HNSW paper (Malkov and Yashunin), title "Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs", so HNSW = Hierarchical Navigable Small World: builds "a multi-layer structure of proximity graphs" over nested subsets of the elements; the maximum layer of an element "is selected randomly with an exponentially decaying probability distribution"; separating links by distance scale and starting from the upper layer "allows a logarithmic complexity scaling"; the authors compare the structure to a skip list; a neighbour-selection heuristic helps at high recall and on clustered data. (Abstract only was read; the greedy-descent step-by-step is the paper body, not read.) https://arxiv.org/abs/1603.09320
32. hnswlib (the reference HNSW library) parameter meanings: `M` = "the number of bi-directional links created for every new element during construction", reasonable range 2-100, memory roughly `M * 8-10` bytes per stored element (plus the vectors); `ef_construction` controls index_time/index_accuracy; `ef` = "the size of the dynamic list for the nearest neighbors (used during the search)", anything between `k` and the dataset size. Tuning check: set `ef` = `ef_construction` and measure recall; "if the recall is lower than 0.9, than there is room for improvement". https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md
33. Chroma's `max_neighbors` / `ef_construction` / `ef_search` map to these same three ideas (max connections per node, build candidate list, search candidate list). The mapping to M/ef is a naming correspondence from the two pages' definitions, not a statement on either page that they are identical. https://docs.trychroma.com/docs/collections/configure
34. HNSW deletes and updates in hnswlib: `mark_deleted(label)` "marks the element as deleted, so it will be omitted from search results" (the element is hidden, not removed from the graph); `allow_replace_deleted=True` in `init_index` lets new inserts reuse deleted slots; adding an existing label overwrites its vector (slower than a fresh insert). Thread safety: `add_items` is not safe with concurrent `knn_query`. https://github.com/nmslib/hnswlib
35. FAISS guidance: `IndexFlatL2`/`IndexFlatIP` are "the only index that can guarantee exact results"; flat needs no training and has no parameters. HNSW in FAISS: no training, the page says exactly "The memory usage is (d * 4 + M * 2 * 4) bytes per vector." (d = dimensions; the page does not call the 2*M term "links" or say "8 bytes per link"; worked example d=1024, M=16 gives 4,096 + 128 = 4,224 bytes), and "HNSW does not require training and does not support removing vectors from the index". https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index
36. IVF family (FAISS): clusters vectors into K buckets and searches only the nearest buckets; needs training, "between 30*K and 256*K vectors for training"; for under 1M vectors K about 4*sqrt(N) to 16*sqrt(N); larger sets use IVF65536_HNSW32 (1M-10M), IVF262144_HNSW32 (10M-100M), IVF1048576_HNSW32 (100M-1B). "Flat" inside IVF "does not compress them". https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index
37. PQ/SQ compression: FAISS "PQM compresses the vectors using a product quantizer that outputs M-byte codes"; RaBitQ is 1 bit per dimension plus overhead (about d/8 + 8 bytes). Qdrant: scalar quantization stores 8-bit integers instead of 32-bit floats (about 4x less memory), binary quantization 1 bit per component (about 32x), product quantization "up to 64x" but slower and less accurate than scalar; all "introduce an approximation error"; `rescore` re-evaluates top-k with the original vectors, `oversampling` pre-selects extra candidates with the quantized index. (Qdrant page read to character 100,000 of 108,763.) https://qdrant.tech/documentation/manage-data/quantization/
38. DiskANN (Microsoft Research abstract): graph index kept on SSD; authors claim a billion points indexed and searched on one 64 GB RAM workstation with an SSD; on SIFT1B, 16 cores, more than 5,000 queries per second, mean latency under 3 ms, 95%+ 1-recall@1; claim of 5 to 10 times more points per node than HNSW or NSG at high recall; the graph is called Vamana. These are the authors' claims, not independent results. https://www.microsoft.com/en-us/research/publication/diskann-fast-accurate-billion-point-nearest-neighbor-search-on-a-single-node/
39. pgvector IVFFlat: divides vectors into lists, searches the lists closest to the query; create the index "after the table has some data"; start with `rows / 1000` lists up to 1M rows and `sqrt(rows)` above; query-time `ivfflat.probes` (default 1), setting it to the list count gives exact search; faster build and less memory than HNSW but lower speed-recall. HNSW needs no training, so it can be created on an empty table. https://github.com/pgvector/pgvector
40. pgvector quantization/compact types: `halfvec` uses "2 * dimensions + 8" bytes; binary quantization stores `bit` at "dimensions / 8 + 8" bytes, indexed with `binary_quantize` and searched with Hamming `<~>`; for recall, fetch about 20 candidates and re-rank with the original vectors. https://github.com/pgvector/pgvector
41. HNSW build/maintenance in pgvector: builds are much faster when the graph fits in `maintenance_work_mem`; a notice appears when it does not; "Vacuuming can take a while for HNSW indexes. Speed it up by reindexing first" (`REINDEX INDEX CONCURRENTLY`, then `VACUUM`); create indexes in production with `CREATE INDEX CONCURRENTLY`; use `COPY` for bulk loads and add indexes after loading. https://github.com/pgvector/pgvector

### 1c. Filtered search strategies (added 2026-11, deepening)

42. Qdrant guide definitions: post-filtering "runs the vector search first and then drops results that fail the filter" and can leave "fewer results than you asked for"; pre-filtering "applies the filter first and then compares the query with every matching point" (exact but can be costly); Qdrant instead applies the filter during the graph search. https://qdrant.tech/articles/vector-search-filtering/
43. Qdrant filterable HNSW: extra graph edges "between points that share a value of an indexed payload field", built only if the payload index exists before ingestion; the query planner estimates how many points match the filter from the payload indexes and chooses direct scoring (few matches) or HNSW search (many matches). https://qdrant.tech/articles/vector-search-filtering/
44. Qdrant failure mode: with several strict filters "the points that satisfy all of them may not be connected in the graph, and recall drops"; ACORN (enabled per query) checks neighbours of filtered-out points. https://qdrant.tech/articles/vector-search-filtering/
45. pgvector: "With approximate indexes, filtering is applied after the index is scanned"; example on the page: 10% match rate with default `ef_search` returns about 4 matching rows on average. Remedies listed: B-tree/multicolumn index for selective filters (exact search), partial indexes for few distinct values, partitioning for many distinct values, iterative scans. https://github.com/pgvector/pgvector
46. pgvector iterative scans (0.8.0+): `hnsw.iterative_scan` = `strict_order` (exact distance order) or `relaxed_order` (better recall, slightly out of order); scanning stops at `hnsw.max_scan_tuples` (default 20,000); `hnsw.scan_mem_multiplier` (default 1) raises the memory budget; `ivfflat.iterative_scan` supports `relaxed_order`, capped by `ivfflat.max_probes`. https://github.com/pgvector/pgvector
47. Chroma: no page opened states whether `where` runs before or after the HNSW search; the full-text page says only that `where_document` "is used to filter records based on their document content" and can be combined with metadata filters. Full-text operators: `$contains`, `$not_contains`, `$regex`, `$not_regex`; "Full-text search is case-sensitive." https://docs.trychroma.com/docs/querying-collections/full-text-search.md
48. Chroma's data model: each collection is "indexed independently for vector similarity, full-text search, and metadata filtering". https://docs.trychroma.com/reference/architecture/overview.md

### 1d. Distance direction (added 2026-11, deepening)

49. Chroma formulas (HNSW and SPANN): `l2` = sum of squared componentwise differences; `ip` = 1.0 minus the sum of componentwise products; `cosine` = 1.0 minus dot product over the product of norms. The page does not say in words that lower is closer, but its example returns distance 0.0 for the query's own embedding as the closest match. So all three are distances where smaller = closer (reading from formulas plus that example; still verify by running). The same example's first collection (`ef_search: 10`) "failed to find the embedding itself"; the second (`ef_search: 100`, `ef_construction: 1000`) found it at distance 0.0 (re-opened 2026-11-27). https://docs.trychroma.com/docs/collections/configure
50. pgvector: `<->` L2, `<=>` cosine distance, `<#>` negative inner product ("since Postgres only supports `ASC` order index scans on operators"); cosine similarity = 1 minus cosine distance. https://github.com/pgvector/pgvector

### 1e. Multi-tenancy and access control (added 2026-11, deepening)

51. Chroma hierarchy: tenants isolate "access, quotas, and billing"; databases group collections with unique names per database; collections are the core storage unit. https://docs.trychroma.com/reference/architecture/overview.md
52. Chroma `CloudClient` accepts `tenant` and `database`; if omitted it resolves them from Chroma Cloud, but "auto-resolution will work only if the provided API key is scoped to a single DB". https://docs.trychroma.com/docs/run-chroma/clients
53. Chroma Cookbook (older community material, API calls may have changed) lists four per-user strategies: user-per-doc (metadata filter; "Error-prone: Messing up the filtering can lead to data being leaked across users"; filtering can slow as data grows), user-per-collection (same leak risk if the collection name is wrong; shared documents need a separate shared collection), user-per-database and user-per-tenant (both need consistent management of tenants/databases in the client app). https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/
54. Qdrant: partition a shared collection with a payload field per tenant (example `group_id`) plus a keyword payload index with `"is_tenant": true` (v1.11.0+, co-locates a tenant's vectors); "Creating a separate collection for each tenant is rarely the most efficient approach"; user-defined sharding gives a dedicated shard per tenant; tiered multitenancy keeps small tenants in a shared fallback shard and promotes large ones (docs suggest around 20,000 points); do not create more than a thousand dedicated shards per cluster. https://qdrant.tech/documentation/guides/multiple-partitions/
55. pgvector: partial indexes suit filters with few distinct values; partitioning suits many distinct values (usable per-tenant). Row-level security is not mentioned in what was read. https://github.com/pgvector/pgvector

### 1f. Scaling, persistence, operations (added 2026-11, deepening)

56. Chroma single-node sizing: for 1024-dimension embeddings "N = R * 0.245" (N = max collection size in millions, R = RAM in GB); reserve at least a gigabyte for the OS; storage at least as big as RAM plus several GB; tested to about 7 million embeddings, no strict upper bound found; when memory is exceeded "insert and query latency spike rapidly as the operating system begins swapping". Queries parallelise up to the vCPU count. https://docs.trychroma.com/guides/performance/single-node.md
57. Chroma persistence: "Chroma durably persists each collection to disk"; "writes are written to a log and flushed every N operations" (the `sync_threshold` config key, default 1000, controls when the HNSW index syncs to storage). https://docs.trychroma.com/guides/performance/single-node.md and https://docs.trychroma.com/docs/collections/configure
58. Chroma deployment modes: local (embedded, prototyping), single-node (typically under 10 million records), distributed (Chroma Cloud is the managed version). https://docs.trychroma.com/reference/architecture/overview.md
59. Chroma distributed architecture: write-ahead log records writes "before they are acknowledged to clients"; a compactor reads the log, builds vector, full-text and metadata indexes and writes them to object storage; the query executor serves reads. The page does not state a consistency model or how long until a write is searchable. https://docs.trychroma.com/reference/architecture/distributed.md
60. Chroma has no backup page in the docs index; the closest is `Copy Collections` (CLI, local to Cloud): https://docs.trychroma.com/docs/cli/copy.md (title only, page not opened). Collection forking is a Cloud feature: https://docs.trychroma.com/cloud/features/collection-forking.md (title only, not opened).
61. Qdrant WAL and segments: writes go first to the WAL which "orders all operations and assigns them a sequential number"; "Once a change has been added to the WAL, it will not be lost even if a power loss occurs"; collection data is divided into segments with versions. https://qdrant.tech/documentation/concepts/storage/
62. Qdrant sharding and replication: `shard_number` is fixed at creation ("cannot be changed without recreating the collection"; resharding only on Qdrant Cloud v1.13.0+); `replication_factor` default 1 (no extra copy); set 2 or more to survive a node failure; self-hosted users must create replicas manually. Raft keeps topology consistent. https://qdrant.tech/documentation/scaling/distributed_deployment/ (re-opened 2026-11-27: this page does not define `write_consistency_factor` or read consistency; it links to the Consistency Guarantees page, see fact 62b)
62b. Qdrant consistency (added fix pass 2026-11-27): `write_consistency_factor` "represents the number of replicas that must acknowledge a write operation before responding to the client", "set to 1 by default". Read consistency: `all` (points present on all nodes), `majority` (present on the majority), `quorum` (randomly selected majority, points present on all of them), a number such as `1`/`2`/`3` (that many randomly selected nodes); "default `consistency` is `1`". Write ordering: `weak` (default, writes can be reordered), `medium` (through a dynamically elected leader), `strong` (through the permanent leader). The client parameter name for reads is not shown in the fetched text (a search snippet showed `read_consistency`, unverified). https://qdrant.tech/documentation/scaling/consistency-guarantees/
63. pgvector scaling: vertical (memory, CPU), horizontal with replicas or sharding tools such as Citus or PgDog; `shared_buffers` roughly 25% of memory; monitor with `pg_stat_statements` or PgHero; `EXPLAIN (ANALYZE, BUFFERS)` for slow queries; queries need `ORDER BY` a distance operator ascending plus `LIMIT` to use an index. https://github.com/pgvector/pgvector
64. Chroma Cloud limits (documented): 300 records per write, 4,096 max embedding dimensions, 16,384 bytes per document, 32 metadata keys per record, 5,000,000 records per collection, 8 where predicates, 300 max results; most can be raised on request. Local Chroma limits not read. https://docs.trychroma.com/cloud/quotas-limits.md
65. Batch ingestion (single-node Chroma): no hard maximum; "Anything between 50 and 250 is a reasonable choice"; throughput plateaus after roughly 150. Hnswlib/pgvector: bulk load first, build index after (pgvector `COPY`). https://docs.trychroma.com/guides/performance/single-node.md and https://github.com/pgvector/pgvector

### 1g. Hybrid and sparse support inside the database (added 2026-11, deepening)

66. Chroma Cloud Search API: `Search` (`.where()`, `.rank()`, `.limit()`, `.select()`), `Knn` (`query`, `key`, `return_rank`, `limit`, `default`), `Rrf` (`ranks`, `weights`, `k` default 60, `normalize` default False), `K` field references. `return_rank=True` is required for RRF. Needs a sparse vector index configured in the collection schema. The page sits under `/cloud/`; it does not say outright that this is Cloud-only, and whether local Chroma supports it was not verified. https://docs.trychroma.com/cloud/search-api/hybrid-search.md
67. Qdrant hybrid: Query API `prefetch` runs sub-queries first, then the main query fuses them; fusion methods `rrf` (Reciprocal Rank Fusion by rank position) and `dbsf` (Distribution-Based Score Fusion, normalises each score distribution with 3-sigma limits); prefetch `limit` must be at least main `limit + offset`. https://qdrant.tech/documentation/concepts/hybrid-queries/ (read to character 100,000 of 120,977; sparse vector config section not read)
68. pgvector hybrid: combine with Postgres full-text search (`tsvector`, `ts_rank_cd`) and merge with Reciprocal Rank Fusion or a cross-encoder; `sparsevec` type exists. https://github.com/pgvector/pgvector

### 1h. Choosing a product and benchmarking (added 2026-11, deepening)

69. Documented positioning facts only: Chroma = local/embedded, single-node (under ~10M records) or distributed/Cloud; pgvector = Postgres extension, exact search by default, approximate with HNSW/IVFFlat; Qdrant = dedicated engine with filterable HNSW, payload indexes, sharding, quantization. No source opened gives a neutral "which to pick" decision; see section 7. https://docs.trychroma.com/reference/architecture/overview.md , https://github.com/pgvector/pgvector , https://qdrant.tech/documentation/concepts/indexing/
70. ann-benchmarks: plots recall (y) against queries per second (x) per algorithm and dataset; every listed dataset uses k = 10; interactive views add index size and build time; 39 algorithms incl. faiss-ivf, scann, pgvector, annoy, hnswlib, qdrant and a brute-force baseline. Datasets: glove-100, glove-25, nytimes-256 (angular), fashion-mnist-784, gist-960, sift-128 (euclidean). The page does not state threading or hardware. https://ann-benchmarks.com/
71. Measuring recall (pgvector): compare approximate results with exact results by disabling index scans (`enable_indexscan = off`) in a transaction. hnswlib suggests recall 0.9 as the bar when checking `ef_construction`. https://github.com/pgvector/pgvector and https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md
72. Embedding versioning/migration: no vector-database page opened says how to migrate when the embedding model changes. Chroma's `update`/`upsert` page says a mismatched embedding dimension raises an exception (fact 19). Rest is in section 7. https://docs.trychroma.com/docs/collections/update-data

## 2. Setup facts

- `pip install chromadb` — Python 3.9+ required (PyPI). https://pypi.org/project/chromadb/
- No account, no API key, no cost for the default setup: in-memory or `PersistentClient`, default embedder runs locally (model files download on first use). https://docs.trychroma.com/docs/embeddings/embedding-functions
- Only if the learner swaps in OpenAI embeddings: set `OPENAI_API_KEY` (page example uses `OpenAIEmbeddingFunction(model_name="text-embedding-3-small")`). https://docs.trychroma.com/docs/collections/configure and https://docs.trychroma.com/docs/embeddings/embedding-functions
- Local on-disk default path `.chroma` for `PersistentClient`. https://docs.trychroma.com/docs/run-chroma/clients

### 2b. Extra setup for the deepening additions (added 2026-11, deepening)

- Recall experiment needs only `chromadb` plus `numpy` (`pip install numpy`); no extra source, own code (see section 7).
- Hybrid search (Chroma Cloud Search API) needs a Chroma Cloud account and a sparse vector index in the schema; not needed for the core lesson. https://docs.trychroma.com/cloud/search-api/hybrid-search.md
- pgvector/Qdrant/FAISS examples are reading only; none required to run. Install commands were not opened for them in this run.
- Multi-tenant per-database example needs `chromadb.AdminClient`; the cookbook is community material and its API calls may have drifted. https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/

## 3. Reference code

### A. Quickstart (https://docs.trychroma.com/docs/overview/getting-started)
```python
import chromadb
chroma_client = chromadb.Client()

# switch `create_collection` to `get_or_create_collection` to avoid creating a new collection every time
collection = chroma_client.get_or_create_collection(name="my_collection")

# switch `add` to `upsert` to avoid adding the same documents every time
collection.upsert(
    documents=[
        "This is a document about pineapple",
        "This is a document about oranges"
    ],
    ids=["id1", "id2"]
)

results = collection.query(
    query_texts=["This is a query document about florida"], # Chroma will embed this for you
    n_results=2 # how many results to return
)

print(results)
```
Unchanged.

### B. HNSW configuration (https://docs.trychroma.com/docs/collections/configure)
```python
collection = client.create_collection(
    name="my-collection",
    embedding_function=OpenAIEmbeddingFunction(model_name="text-embedding-3-small"),
    configuration={
        "hnsw": {
            "space": "cosine",
            "ef_construction": 200
        }
    }
)
```
Unchanged. (Lesson note: this sample needs an OpenAI key; to stay local, the writer would drop the `embedding_function` line, which is a change to record.)

### C. Filters, update, delete (snippets, each from the page named)
```python
collection.query(query_texts=["q"], where={"page": {"$gt": 10}})          # metadata-filtering
collection.get(where={"$and": [{"page": {"$gte": 5}}, {"page": {"$lte": 10}}]})  # metadata-filtering
collection.upsert(ids=["id1"], documents=["doc1"], metadatas=[{"chapter": 3}])  # see change below
collection.delete(ids=["id1", "id2", "id3"])                               # delete-data
collection.delete(where={"chapter": "20"})                                 # delete-data
```
Sources: https://docs.trychroma.com/docs/querying-collections/metadata-filtering and https://docs.trychroma.com/docs/collections/delete-data. Changes: the first two and the deletes are unchanged except the delete-by-id list shortened (`"id1","id2","id3",...` to three ids). The upsert line is shortened by me from the page's multi-argument sample (dropped the `embeddings` argument and the "..." placeholders).

### D. Chroma Cloud hybrid search with RRF (added 2026-11, deepening)
Source: https://docs.trychroma.com/cloud/search-api/hybrid-search.md
```python
from chromadb import Search, K, Knn, Rrf

dense_rank = Knn(query="machine learning research", key="#embedding",
                 return_rank=True, limit=200)
sparse_rank = Knn(query="machine learning research", key="sparse_embedding",
                  return_rank=True, limit=200)
hybrid_rank = Rrf(ranks=[dense_rank, sparse_rank], weights=[0.7, 0.3], k=60)

search = (Search()
    .where(K("status") == "published")
    .rank(hybrid_rank)
    .limit(20)
    .select(K.DOCUMENT, K.SCORE, "title"))

results = collection.search(search)
```
Changes: the fetch tool returned this as an excerpt with comments removed; I did not see the original comments. Not run. Cloud/sparse-index setup required.

### E. Qdrant RRF with sparse and dense prefetch (added 2026-11, deepening)
Source: https://qdrant.tech/documentation/concepts/hybrid-queries/
```python
client.query_points(
    collection_name="{collection_name}",
    prefetch=[
        models.Prefetch(query=models.SparseVector(indices=[1, 42], values=[0.22, 0.8]), using="sparse", limit=20),
        models.Prefetch(query=[0.01, 0.45, 0.67], using="dense", limit=20),
    ],
    query=models.RrfQuery(rrf=models.Rrf()),
    limit=10,
)
```
Changes: Unchanged as returned by the fetch summary (formatting may have been condensed). Not run. For illustration of another product only.

### F. Chroma per-user database (added 2026-11, deepening)
Source: https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/ (community cookbook, excerpt)
```python
def get_or_create_db_for_user(user_id):
    database = f"db:{user_id}"
    try:
        adminClient.get_database(database)
    except Exception as e:
        adminClient.create_database(database, DEFAULT_TENANT)
    return DEFAULT_TENANT, database

tenant, database = get_or_create_db_for_user(user_id)
client = chromadb.PersistentClient(path="multitenant", tenant=tenant, database=database)
```
Changes: excerpt only; `adminClient` and `DEFAULT_TENANT` definitions were not in the excerpt. Not run.

## 4. Versions

- chromadb 1.5.9, released May 5, 2026, Python 3.9+ — https://pypi.org/project/chromadb/ (checked 2026-11-25; PyPI "latest" may have moved).
- Docs pages above carry no separate API version number.
- pgvector and Qdrant: version not checked (concept sources only).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Chroma — Getting started | https://docs.trychroma.com/docs/overview/getting-started | Install, client, first collection and query | 8.3 | 15 min | Essential |
| Chroma — Query and get; Metadata filtering | https://docs.trychroma.com/docs/querying-collections/query-and-get , https://docs.trychroma.com/docs/querying-collections/metadata-filtering | query/get params, result shape, `where` operators | Getting started | 30 min | Essential |
| Chroma — Update data; Delete data | https://docs.trychroma.com/docs/collections/update-data , https://docs.trychroma.com/docs/collections/delete-data | update, upsert, delete by id or filter | Getting started | 20 min | Essential |
| Chroma — Configure a collection | https://docs.trychroma.com/docs/collections/configure | HNSW keys and meanings | Getting started | 15 min | Essential |
| pgvector README (exact vs approximate, HNSW/IVFFlat, filtering) | https://github.com/pgvector/pgvector | Trade-off wording, defaults, filtered-search caveat | 8.3 | 25 min (read sections only) | Optional |
| Qdrant — Indexing | https://qdrant.tech/documentation/concepts/indexing/ | HNSW parameters, payload indexes, full-scan threshold | Getting started | 30 min | Optional |

### 5b. Added resources (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| HNSW paper abstract: "Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs" (Malkov, Yashunin) | https://arxiv.org/abs/1603.09320 | Layers, random level, log scaling (abstract only read) | 8.3 | 10 min (abstract) | Optional |
| hnswlib ALGO_PARAMS and README | https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md , https://github.com/nmslib/hnswlib | M, ef_construction, ef; mark_deleted, updates | Index trade-off | 20 min | Essential |
| FAISS: Guidelines to choose an index | https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index | Flat, HNSW, IVF, PQ, memory per vector | HNSW basics | 20 min | Essential |
| Qdrant: Filtering in vector search | https://qdrant.tech/articles/vector-search-filtering/ | Pre/post/filterable HNSW, planner, failure modes | Filters | 20 min | Essential |
| Qdrant: Multiple partitions (multitenancy) | https://qdrant.tech/documentation/guides/multiple-partitions/ | Tenant payload field, is_tenant, tiered tenancy | Filters | 15 min | Optional |
| Chroma: Single-node performance; Architecture; Quotas | https://docs.trychroma.com/guides/performance/single-node.md , https://docs.trychroma.com/reference/architecture/distributed.md , https://docs.trychroma.com/cloud/quotas-limits.md | Memory sizing, WAL/compactor, limits | Getting started | 25 min | Essential |
| ann-benchmarks | https://ann-benchmarks.com/ | Recall vs QPS plots, how to read them | Index trade-off | 15 min | Optional |

## 6. Maturity

Established for the core ideas (vector index, metadata filter, upsert/delete, HNSW approximate search). Chroma's client API and config keys are still changing between releases (version is 1.x, SPANN vs HNSW split), so treat exact config names as Emerging and re-check against the docs.

## 7. Team advice, not from the docs

- Show the trade-off by measurement: build a small set (a few hundred synthetic vectors) and compare approximate results against an exact brute-force ranking (e.g. numpy) to compute recall at k, then vary `ef_search`. At tiny sizes the effect may be invisible; say so honestly.
- Have the learner run delete with a `where` filter on a throwaway collection first, and print the matching `get(where=...)` ids before deleting.
- Use stable, meaningful ids (e.g. `policy-12#chunk-3`) so upsert and delete work; this feeds into 8.5 chunking and citations.
- Store the embedding model name in collection metadata; mixing models in one collection gives meaningless distances.
- Filter on metadata fields that are simple scalars; plan the metadata schema before indexing.
- Pre-filter versus post-filter and the "fewer results than n_results" effect are documented for pgvector; whether Chroma behaves the same was not verified, so have the learner test it (filter that matches very few records, count results).

### 7b. Added advice (added 2026-11, deepening; not from docs)

- Teach HNSW as: insert picks a random top level, descends greedily from the entry point on upper sparse layers, then at lower layers keeps a candidate list of size `ef` and links to up to M neighbours. This is the standard description consistent with the paper abstract and hnswlib parameter definitions, but the step-by-step was not read from the paper body; label it as the team's summary.
- Because hnswlib and FAISS HNSW hide or cannot remove vectors, deletes in HNSW-based stores are likely to leave graph structure behind until a rebuild; whether Chroma does this was not verified. Plan periodic rebuild by re-ingesting into a fresh collection.
- Run the recall experiment: 2,000 to 20,000 random or real vectors, exact top-10 with numpy, approximate top-10 from Chroma at `ef_search` 10, 50, 100, 400; report recall@10 and mean query time. Say plainly if recall is already 1.0 at this size.
- Multi-tenancy: enforce the tenant filter in server code, never from a client-supplied value; add a test that tenant A's query never returns tenant B ids. This feeds Project 3 and 12.2.
- Embedding migration: store `embedding_model` and `embedding_version` in each record's metadata; build the new collection alongside the old one, re-embed everything, compare recall on a fixed evaluation set, switch an alias in code, delete the old one. Never mix models in one collection.
- Choosing a product (judgement): few hundred thousand vectors and already on Postgres, start with pgvector; prototype or embedded use, Chroma; heavy filtering, multi-tenancy or sharding needs, a dedicated engine such as Qdrant; managed if the team will not run it. Re-check against current pricing and limits.
- Benchmarks: report recall@k together with p50/p95/p99 latency and QPS at that recall, on your own data and hardware; ann-benchmarks numbers are on public datasets only.

## 8. Could not verify

- Whether lower `distances` means more similar for each `space` in Chroma (query-and-get page does not say; Chroma distance-function page not opened).
- Whether `$ne` is supported in Chroma `where` (not on the filtering page).
- Whether `space`, `ef_construction`, `max_neighbors` can be changed after creation (page silent).
- Chroma's filtered-query behaviour against the HNSW index (pre- or post-filter) and its effect on result counts.
- `collection.count()` and other utility methods (not opened).
- The last ~32,000 characters of the Qdrant indexing page were opened separately only for HNSW keywords.
- Whether `get_or_create_collection(configuration=...)` on an already existing collection applies, ignores or rejects the new configuration (page silent).
- Whether `get()` with no filter returns all records (page shows the call but does not state the result); `limit`/`offset` without a filter are shown only as an example line.
- Whether any source says each upsert updates the HNSW index incrementally. None was opened; the configure page only says `ef_construction` and `max_neighbors` apply while the index is built (candidate list size while building; max connections per node). Anything beyond that is the team's reading.
- (added 2026-11, deepening) Deepening pass: Chroma pre/post-filter order still not documented in any page opened; Chroma HNSW delete behaviour (hidden vs removed) not documented; Chroma multi-tenancy in local mode only via old community cookbook; Chroma access-control/auth features not opened; Chroma `count()` still not opened; Qdrant optimize page and snapshots page could not be fetched; Qdrant `write_consistency_factor` and read consistency now verified (fact 62b), exact read-consistency client parameter name not seen; Chroma `.modify` is named on the configure page but its signature is not shown; HNSW paper body (insert/search pseudocode) not read; DiskANN full paper not read; `get_or_create_collection(configuration=...)` conflict behaviour still unknown; any neutral product-comparison source not found; no source on embedding-model migration steps; pgvector row-level security not covered in what was read.
- 8.3 lesson now exists and was checked for names and P3 wording (see intro); embedding models differ (8.3 voyage-4, 8.4 Chroma default all-MiniLM-L6-v2).
