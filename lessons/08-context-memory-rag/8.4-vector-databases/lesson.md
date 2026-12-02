# 8.4 Vector databases: indexing, filters, updates

**Outcome:** you can index a document set, search it with a filter, update and delete entries, and explain the speed-against-accuracy trade-off of the index.

**Maturity:** the core ideas in this lesson are **Established**: a vector index, a metadata filter, upsert and delete, and approximate search with an HNSW index. Treat the exact Chroma configuration names as **Emerging**. Chroma's client API and configuration keys are still changing between releases, so re-check them against the docs before you rely on them. (This label is this course's reading of the sources. The docs do not state a label themselves.) ([configure](https://docs.trychroma.com/docs/collections/configure))

**Cost note:** this topic costs nothing to run. The teaching database is Chroma. It runs on your own machine, with no account and no API key. Its default embedding model also runs locally, and "may require you to download the model files" on first use. ([embedding-functions](https://docs.trychroma.com/docs/embeddings/embedding-functions))

**A note on sources:** the runnable code in this lesson is Chroma. The speed-against-accuracy trade-off is explained with wording from other products: pgvector, Qdrant, FAISS and hnswlib. They are different databases and libraries that show the same ideas. Where a fact comes from one of them, the lesson says so. Short samples from Qdrant and Chroma Cloud are for reading only and are labelled.

**Maturity of the added material (added 2026-11, deepening):** HNSW, IVF, quantization, pre- and post-filtering, write-ahead logs and sharding are **Established** ideas. Chroma's Cloud Search API (hybrid search) and its multi-tenancy and sizing guidance are **Emerging** (the team's judgement: the pages sit under newer Cloud docs, and the cookbook material is older community content whose calls may have changed). Numbers and defaults in the added sections come from the docs on the date this lesson was written. Re-check them before you rely on them.

---

## 1. Why this matters

**In the job description**

- **P3** — "Knowledge of retrieval-augmented generation (RAG), vector databases, and context engineering techniques." This topic is the "vector databases" part of that line. It does not cover P3 alone: 8.3 (embeddings) comes before it, and 8.5 (the RAG pipeline) builds on it.

**In real systems**

In 8.3 you embedded six sentences and scored the query against every one of them. That works for six sentences. It does not scale by itself to a large document set that changes every day. A real system needs four more things:

1. A place to keep the vectors, so they are not recomputed on every run.
2. A way to search them quickly.
3. A way to restrict the search, for example "only HR documents" or "only documents from 2025".
4. A way to change and remove entries when the source documents change.

A vector database does these four jobs. Topic 8.5 builds its retrieval pipeline on the collection you learn to manage here, and Project 3 (the Enterprise Knowledge Agent) uses filters of this kind to decide which documents a search may touch.

---

## 2. Prerequisites

You need one earlier topic.

- **8.3 Embeddings and similarity.** You must know what a vector, an embedding and an embedding model are. You must know what a document and a query are, how ranking by similarity works, and that Euclidean distance reads "smaller is closer" while dot product and cosine similarity read "larger is closer". You must also know the rule that vectors from different models must never be compared.

Nothing else is assumed beyond basic Python (lists, dictionaries, functions, imports).

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 A vector database

A **vector database** stores embeddings and finds the stored ones that are closest to a query vector. In this lesson the database is **Chroma**, a Python package you install with `pip install chromadb`. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))

### 3.2 Client and collection

A **client** is the Python object you use to talk to the database. Chroma has two that matter here. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))

| Client | Where the data lives |
|---|---|
| `chromadb.Client()` | In memory. The data is lost when the program ends. |
| `chromadb.PersistentClient(path="...")` | In files on disk. They are loaded again on start. If you give no path, the default is `.chroma`. |

A **collection** is a named group of records inside the database. You search one collection at a time. `get_or_create_collection(name=...)` returns the collection if it exists and creates it if it does not, so the same script can run many times. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))

### 3.3 A record

Each entry in a collection is a **record**. It has up to four parts. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

| Part | What it is |
|---|---|
| `id` | A string you choose that names this one record. |
| `document` | The text itself. |
| `embedding` | The vector for that text. |
| `metadata` | A small dictionary of facts about the text, such as `{"department": "hr", "year": 2025}`. |

**Metadata** means "data about the data". It is not the text. It is what you filter on.

You do not have to compute the embedding yourself. If you give Chroma only the text, it embeds the text for you with the collection's **embedding function** (the embedding model attached to the collection). The default is a model called all-MiniLM-L6-v2, which runs on your machine. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started), [embedding-functions](https://docs.trychroma.com/docs/embeddings/embedding-functions))

You may also pass your own vectors, for example ones you made in 8.3. On a query, `query_embeddings=` is used directly. The dimension must match the embeddings already in the collection. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

### 3.4 Add, upsert, update, delete

There are four ways to change a collection.

- **Add** inserts new records. Run the same `add` twice and you add the same documents again, which is why the quickstart tells you to switch to `upsert`. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))
- **Upsert** means "update or insert". If the id exists, the record is updated. If the id is not present, the record is created as `add` would create it. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- **Update** changes an existing record. If the id is not found, "an error will be logged and the update will be ignored". It does not create anything. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- **Delete** removes records, by id or by a metadata filter. The docs call it "a destructive operation" that "cannot be undone". ([delete-data](https://docs.trychroma.com/docs/collections/delete-data))

One rule ties text and vector together. If you update or upsert a `document` without giving an `embedding`, Chroma recomputes the embedding with the collection's embedding function. So the stored vector always matches the stored text. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

### 3.5 Query and get

There are two ways to read a collection. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

- **`query`** is a similarity search. You give a query text (or a query vector) and it returns the closest records. `n_results` says how many to return per query. The default is 10.
- **`get`** fetches records by id, by filter, or both. It does no similarity ranking. It supports `limit=` and `offset=` for reading a large collection page by page.

Use `query` to answer "what is most like this question?". Use `get` to answer "show me the records with this id or this metadata".

### 3.6 Filters

A **filter** restricts which records an operation may touch. Chroma has two kinds.

A **metadata filter** goes in the `where` parameter. Its form is `{"metadata_field": {<Operator>: <Value>}}`. A bare value is a shortcut for "equals": `{"page": 10}` means the same as `{"page": {"$eq": 10}}`. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))

| Operator | Meaning |
|---|---|
| `$eq` | Equal to. |
| `$gt`, `$gte` | Greater than; greater than or equal to. |
| `$lt`, `$lte` | Less than; less than or equal to. |
| `$in` | The value is in a given list. |
| `$nin` | The value is not in a given list. Records where the key is absent are also returned. |
| `$contains` | The metadata value is an array and it includes this scalar. |
| `$not_contains` | The metadata value is an array and it does not include this scalar. |
| `$and` | Every filter in the list must match. |
| `$or` | Any filter in the list may match. |

Source for the table: [metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering). A **scalar** is a single value, such as one string or one number. The filtering page does not mention a "not equal" operator, so this lesson does not use one.

A **document filter** goes in the `where_document` parameter. It looks at the text itself, for example `where_document={"$contains": "search_string"}`. You can combine `where` and `where_document` in one call. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))

### 3.7 Exact search and approximate search

In 8.3 you scored the query against every document. That is **exact nearest neighbour search**: "nearest neighbours" are the stored vectors closest to the query, and "exact" means every stored vector is checked, so the true closest ones are always found. The pgvector project (a different product) says exact search "provides perfect recall". ([pgvector](https://github.com/pgvector/pgvector))

**Recall** is the share of the true nearest neighbours that a search actually returned. If the true top 10 are known and a search returns 9 of them, recall is 0.9. (This definition is this course's wording. The sources use the word without defining it.)

Checking every vector gets slower as the collection grows. So databases build an **index**: an extra data structure, built from the stored vectors, that lets a search look at only some of them. A search that uses the index is **approximate nearest neighbour search**. In pgvector's words, it "trades some recall for speed". ([pgvector](https://github.com/pgvector/pgvector))

That sentence is the whole trade-off:

- **Exact search:** perfect recall, slower.
- **Approximate search with an index:** faster, but it can miss a record that truly belongs in the top results.

A missed record does not raise an error. The search returns a list that looks complete. That is why you must measure recall instead of assuming it.

### 3.8 HNSW and its three knobs

The index type in single-machine Chroma is called **HNSW**. ([configure](https://docs.trychroma.com/docs/collections/configure))

HNSW stands for **Hierarchical Navigable Small World**. The name comes from the title of the paper that introduced it: "Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs". ([HNSW paper](https://arxiv.org/abs/1603.09320)) How the structure works is explained in section 3.9 below. For now, the short version: each stored vector is a **node**, each node is connected to some other nodes, and a search keeps a **candidate list** of nodes it is considering. (This one-sentence picture is this course's reading of the setting descriptions. Section 3.9 adds what the HNSW paper and hnswlib say.)

Chroma has three settings that move the trade-off. ([configure](https://docs.trychroma.com/docs/collections/configure))

| Setting | Default | What it is | Raise it and you get |
|---|---|---|---|
| `ef_construction` | 100 | Candidate list size while the index is being built. | Better index quality, but more memory and build time. |
| `ef_search` | 100 | Candidate list size while searching. | Better recall, but slower queries. |
| `max_neighbors` | 16 | Maximum connections per node. | Better recall, but more memory and build time. |

Every row reads the same way: more accuracy costs time, memory or both. No setting gives you both for free.

The configure page has a real example of the recall cost (added 2026-11, deepening). It builds two collections and queries each with a vector that is stored in both. The first is configured with `ef_search: 10`. The second has `ef_search: 100` and `ef_construction: 1000`. The second "successfully found the query embedding itself (shown by the `0.0` distance)". The first "failed to find the embedding itself". So a small candidate list can miss even the exact record, with no error. ([configure](https://docs.trychroma.com/docs/collections/configure))

A fourth setting, `space`, is not a speed knob. It chooses the distance function: `l2` (the default), `cosine` or `ip`. ([configure](https://docs.trychroma.com/docs/collections/configure))

- `l2` is the **squared** L2 norm, the sum of (Ai - Bi) squared. It is squared Euclidean distance, not plain Euclidean distance. The ranking is the same as plain Euclidean, but the numbers are not.
- `cosine` is defined as 1.0 minus the dot product divided by the product of the norms. `ip` is 1.0 minus the sum of element-wise products.
- All three are **distances**. 8.3 taught "larger is closer" for cosine similarity and dot product. That reading does **not** carry over to Chroma's `cosine` and `ip` spaces. See section 3.12 for the evidence and the one-line test.

(Source for all three bullets: [configure](https://docs.trychroma.com/docs/collections/configure).)

The same knobs exist in other products under other names, which shows the idea is general. pgvector calls them `m` (default 16), `ef_construction` (default 64) and `hnsw.ef_search` (default 40). Qdrant calls them `m`, `ef_construct` and `ef`. ([pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/))

### 3.9 How HNSW works inside (added 2026-11, deepening)

**What the paper says.** The HNSW paper (Malkov and Yashunin) builds "a multi-layer structure of proximity graphs" over nested subsets of the stored elements. A **proximity graph** is a graph where nodes are vectors and an edge joins vectors that are near each other. The top layer a given element reaches "is selected randomly with an exponentially decaying probability distribution", so each layer up has far fewer elements than the one below. Links are separated by distance scale, and a search that starts at the upper layer "allows a logarithmic complexity scaling". The authors compare the structure to a skip list. A neighbour-selection heuristic helps at high recall and on clustered data. ([HNSW paper abstract](https://arxiv.org/abs/1603.09320)) The sources for this course include the abstract only, not the paper body.

**The step-by-step picture (this course's summary, consistent with the abstract and the hnswlib definitions, but not read from the paper body).**

1. *Insert:* the new vector draws a random top layer. Most vectors get layer 0 only. A few reach higher layers.
2. *Descend:* starting at the entry point on the sparsest top layer, move greedily to whichever neighbour is closest to the new vector. When no neighbour is closer, drop one layer and continue from that spot.
3. *Link:* on each layer where the new vector lives, keep a candidate list of size `ef_construction`, then connect the new vector to up to `max_neighbors` of the best candidates.
4. *Search:* do the same greedy descent with the query. On the bottom layer keep a candidate list of size `ef_search`, and return the closest `n_results` found.

So the upper layers act like motorways: a few long hops get you to the right region. The bottom layer is the local road map: a careful walk finds the nearest streets.

**What the three knobs mean in hnswlib, the reference HNSW library.** Chroma's `max_neighbors`, `ef_construction` and `ef_search` correspond to hnswlib's `M`, `ef_construction` and `ef`. (This mapping is a naming correspondence read from the two pages' definitions. Neither page says they are identical.) ([chroma configure](https://docs.trychroma.com/docs/collections/configure), [hnswlib ALGO_PARAMS](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md))

- `M`: "the number of bi-directional links created for every new element during construction". Reasonable range 2 to 100. Memory is roughly `M * 8-10` bytes per stored element, plus the vectors themselves.
- `ef_construction`: controls the trade-off between index build time and index accuracy.
- `ef`: "the size of the dynamic list for the nearest neighbors (used during the search)". It can be anything between `k` (how many results you want) and the dataset size. So an `ef_search` below `n_results` makes little sense.
- Tuning check from hnswlib: set `ef` equal to `ef_construction` and measure recall. "If the recall is lower than 0.9, than there is room for improvement." ([hnswlib](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md))

**Memory, worked out.** FAISS gives the memory of its HNSW index as "(d * 4 + M * 2 * 4) bytes per vector", where d is the number of dimensions. In plain form: 4 x d + 2 x M x 4 bytes per vector (FAISS formula). ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index)) For 1024-dimension vectors and M = 16 that is 4 x 1024 + 2 x 16 x 4 = 4,096 + 128 = 4,224 bytes per vector, so about 4.2 GB for one million vectors. (The arithmetic is ours.) Chroma's single-node guide gives a similar order of size: for 1024-dimension embeddings, "N = R * 0.245", where N is the largest collection in millions and R is RAM in GB. So 16 GB of RAM gives about 3.9 million vectors. ([Chroma single-node](https://docs.trychroma.com/guides/performance/single-node.md))

**Cost of updates and deletes.** The sources describe this for libraries, not for Chroma.

- hnswlib: `mark_deleted(label)` "marks the element as deleted, so it will be omitted from search results". The element is hidden, not removed from the graph. `allow_replace_deleted=True` lets new inserts reuse deleted slots. Adding an existing label overwrites its vector, and is slower than a fresh insert. `add_items` is not safe to run at the same time as `knn_query`. ([hnswlib](https://github.com/nmslib/hnswlib))
- FAISS HNSW "does not support removing vectors from the index". ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index))
- Chroma: whether a delete hides or removes graph entries is **not documented** in any of the sources for this course. The team's expectation, not a documented fact: HNSW-based stores leave graph structure behind after deletes until a rebuild, so plan a periodic rebuild by re-ingesting into a fresh collection.
- Qdrant warns that "Rebuilding the HNSW index is resource-intensive and can take a long time." ([qdrant](https://qdrant.tech/documentation/concepts/indexing/))

### 3.10 Other index families (added 2026-11, deepening)

HNSW is one choice among several. Each trades recall, speed, memory and build effort differently.

**Flat (exact).** FAISS: `IndexFlatL2` and `IndexFlatIP` are "the only index that can guarantee exact results". Flat needs no training and has no parameters. This is the brute-force search you wrote in 8.3. ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index))

**IVF (inverted file).** The IVF family clusters the vectors into K buckets, then searches only the buckets nearest to the query. ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index))

- It needs **training**: a pass over sample vectors to find the buckets. FAISS says "between 30*K and 256*K vectors for training".
- For under 1 million vectors, K is about 4 x sqrt(N) to 16 x sqrt(N). Example (arithmetic ours): N = 100,000 gives sqrt(N) of about 316, so K between about 1,265 and 5,060, and at least about 38,000 training vectors at the smaller K.
- For larger sets FAISS names `IVF65536_HNSW32` (1M to 10M), `IVF262144_HNSW32` (10M to 100M) and `IVF1048576_HNSW32` (100M to 1B). The `_HNSW32` part means HNSW is used to find the nearest buckets.
- "Flat" inside an IVF name means the vectors are stored uncompressed.
- pgvector's IVFFlat: divides vectors into **lists**, searches the lists closest to the query. Create the index "after the table has some data" (it needs training data). Start with `rows / 1000` lists up to 1 million rows and `sqrt(rows)` above. At query time `ivfflat.probes` (default 1) sets how many lists to search. Setting it to the list count gives exact search. IVFFlat builds faster and uses less memory than HNSW, but has a worse speed-recall trade-off. HNSW needs no training, so it can be created on an empty table. ([pgvector](https://github.com/pgvector/pgvector))

**Compression: scalar, binary and product quantization.** **Quantization** stores each vector with fewer bits so more vectors fit in memory. It adds an approximation error. ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/))

| Method | What it stores | Memory effect | Source |
|---|---|---|---|
| Scalar (SQ) | 8-bit integers instead of 32-bit floats | about 4x less | Qdrant |
| Binary (BQ) | 1 bit per component | about 32x less | Qdrant |
| Product (PQ) | codes from a product quantizer; FAISS "PQM" gives M-byte codes | "up to 64x" in Qdrant, but slower and less accurate than scalar | Qdrant, FAISS |
| RaBitQ | 1 bit per dimension plus overhead | about d/8 + 8 bytes | FAISS |
| pgvector `halfvec` | half-precision floats | 2 x dimensions + 8 bytes | pgvector |
| pgvector `bit` | binary quantized | dimensions / 8 + 8 bytes, Hamming search with `<~>` | pgvector |

Sources: [Qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/), [FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index), [pgvector](https://github.com/pgvector/pgvector).

Worked example (arithmetic ours): one 1024-dimension float32 vector is 4,096 bytes. Scalar quantization makes it about 1,024 bytes. Binary makes it about 128 bytes plus overhead.

Quantization is only safe with a **rescoring** step. Qdrant's `oversampling` pre-selects extra candidates with the quantized index, and `rescore` re-evaluates the top-k with the original vectors. pgvector's guidance for binary quantization is similar: fetch about 20 candidates and re-rank them with the original vectors. ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/), [pgvector](https://github.com/pgvector/pgvector))

**DiskANN (graph index on SSD).** The Microsoft Research abstract describes a graph index (called Vamana) kept on SSD. The authors claim a billion points indexed and searched on one 64 GB RAM workstation with an SSD. On SIFT1B with 16 cores they claim more than 5,000 queries per second, mean latency under 3 ms and 95%+ 1-recall@1, and 5 to 10 times more points per node than HNSW or NSG at high recall. These are the authors' claims, not independent results. ([DiskANN](https://www.microsoft.com/en-us/research/publication/diskann-fast-accurate-billion-point-nearest-neighbor-search-on-a-single-node/))

**Which to reach for.** Small data: flat. Fits in RAM and needs a strong speed-recall curve: HNSW. Build time or memory is the limit: IVF. Memory is the limit even then: add quantization with rescoring. Too big for RAM: a disk-based graph such as DiskANN. (This ordering is the team's summary of the sources above, not a quoted rule.)

### 3.11 Filtered search strategies (added 2026-11, deepening)

A filter and an approximate index interact. There are three ways a database can combine them. Definitions are from the Qdrant guide. ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))

- **Post-filtering** "runs the vector search first and then drops results that fail the filter". It can leave "fewer results than you asked for".
- **Pre-filtering** "applies the filter first and then compares the query with every matching point". It is exact, but can be costly.
- **Filter-aware traversal**: Qdrant applies the filter during the graph search instead.

**Qdrant's filterable HNSW.** Qdrant adds extra graph edges "between points that share a value of an indexed payload field". These edges exist only if the payload index was created before ingestion. A query planner estimates how many points match the filter from the payload indexes. With few matches it scores them directly. With many matches it searches the HNSW graph. ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))

**Failure mode.** With several strict filters, "the points that satisfy all of them may not be connected in the graph, and recall drops". Qdrant's ACORN option, enabled per query, checks the neighbours of filtered-out points. ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))

**pgvector shows post-filtering plainly.** "With approximate indexes, filtering is applied after the index is scanned." Its example: a filter matching 10% of rows, with the default `ef_search` of 40, returns about 4 matching rows on average. (40 candidates x 10% = 4; the arithmetic is ours.) Remedies listed: a B-tree or multicolumn index for selective filters (exact search), partial indexes for few distinct values, partitioning for many distinct values, and iterative scans. ([pgvector](https://github.com/pgvector/pgvector))

**pgvector iterative scans (0.8.0 and later).** `hnsw.iterative_scan` takes `strict_order` (exact distance order) or `relaxed_order` (better recall, slightly out of order). Scanning stops at `hnsw.max_scan_tuples` (default 20,000). `hnsw.scan_mem_multiplier` (default 1) raises the memory budget. `ivfflat.iterative_scan` supports `relaxed_order`, capped by `ivfflat.max_probes`. ([pgvector](https://github.com/pgvector/pgvector))

**What is known and not known for Chroma.**

- Chroma's architecture page says each collection is "indexed independently for vector similarity, full-text search, and metadata filtering". ([architecture](https://docs.trychroma.com/reference/architecture/overview.md))
- No page opened says whether `where` runs before or after the HNSW search. So you cannot assume Chroma avoids the fewer-results problem. Lab test: Part 5 in section 5.
- `where_document` is the text filter. Its operators are `$contains`, `$not_contains`, `$regex` and `$not_regex`. "Full-text search is case-sensitive." ([full-text search](https://docs.trychroma.com/docs/querying-collections/full-text-search.md))

### 3.12 Which way do `distances` read? (added 2026-11, deepening)

Chroma's formulas, from the configure page (the same for HNSW and SPANN): `l2` is the sum of squared componentwise differences. `ip` is 1.0 minus the sum of componentwise products. `cosine` is 1.0 minus the dot product over the product of the norms. ([configure](https://docs.trychroma.com/docs/collections/configure))

The page does not say in words that lower is closer. But its example returns distance 0.0 for the query's own embedding as the closest match. Together, the formulas and that example mean all three spaces are distances where **smaller is closer**. This is a reading from formulas plus one example, so confirm it by running: query with the exact text of a stored record and look at its distance.

Compare pgvector, where the operators are `<->` (L2), `<=>` (cosine distance) and `<#>` (negative inner product, because "Postgres only supports `ASC` order index scans on operators"). Cosine similarity is 1 minus cosine distance. ([pgvector](https://github.com/pgvector/pgvector)) Same pattern: databases return distances so that ascending order works.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    subgraph W["Write path: upsert"]
        A["ids + documents + metadatas"] --> B["Embedding function turns each document into a vector"]
        B --> C["Collection stores id, document, vector, metadata"]
        C --> D["Vector is made searchable by the HNSW index (team's reading; exact timing not sourced)"]
    end
    subgraph R["Read path: query"]
        Q["query_texts + n_results + where"] --> E["Embedding function turns the query into a vector"]
        E --> F["Index search: only some vectors are compared (ef_search sets how many candidates)"]
        F --> G["Metadata filter (where) limits which records may be returned"]
        G --> H["Result: ids, documents, metadatas, distances"]
    end
    D -.-> F
```

Node D is the team's reading. The sources do not say whether each upsert updates the index one record at a time.

The diagram draws the filter after the index search to keep the picture simple. The sources for this course do not say in which order Chroma applies the two. Section 3.11 explains the three strategies and why the order matters, and you will test it in the lab.

### Step by step: writing

1. **You call `collection.upsert(ids=..., documents=..., metadatas=...)`.** The three lists line up by position: the first id, the first document and the first metadata dictionary belong together. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started), [update-data](https://docs.trychroma.com/docs/collections/update-data))
2. **Chroma embeds each document** with the collection's embedding function, because you gave no `embeddings`. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
3. **For each id, Chroma decides.** If the id is already present, the record is updated. If not, it is created as `add` would create it. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
4. **The vector becomes searchable through the HNSW index.** This step is the team's reading. The sources do not say that every upsert updates the index one record at a time, or when that happens. The configure page says only this much: `ef_construction` and `max_neighbors` apply while the index is built. ([configure](https://docs.trychroma.com/docs/collections/configure)) What is documented about logging and index sync is in Durability and the distributed write path below; searchability timing is still undocumented.

### Step by step: searching

1. **You call `collection.query(query_texts=[...], n_results=2, where={...})`.** ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))
2. **Chroma embeds the query text** with the same embedding function that embedded the documents. This keeps the 8.3 rule: documents and query use the same model. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))
3. **The index is searched.** The search does not compare the query with every stored vector. `ef_search` sets the size of the candidate list: higher means better recall and slower queries. ([configure](https://docs.trychroma.com/docs/collections/configure))
4. **The `where` filter is applied**, so that only records whose metadata matches can be returned. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))
5. **The result comes back as a dictionary of columns.** By default `query` returns `documents`, `metadatas` and `distances`. `ids` are always returned. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

### The shape of the result

The result is **column-major**: one list per field, not one dictionary per record. And `query` accepts several queries at once, so each field is a list of lists, one inner list per query. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

```text
query result (one query was sent):
  "ids":       [["doc_1", "doc_7"]]        <- outer list: one entry per query
  "documents": [["text 1", "text 7"]]         inner list: the results for that query
  "distances": [[0.31, 0.58]]              (numbers here are made up to show the shape)

get result:
  "ids":       ["doc_1", "doc_7"]          <- flat list, no outer wrapper
```

So for one query you read `results["ids"][0]`. For `get` you read `results["ids"]`.

### Durability and the distributed write path (added 2026-11, deepening)

What happens to a write after step 4 differs by deployment. ([architecture](https://docs.trychroma.com/reference/architecture/overview.md))

1. **Local (embedded).** Chroma "durably persists each collection to disk" and "writes are written to a log and flushed every N operations". The config key `sync_threshold` (default 1000) controls when the HNSW index syncs to storage. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md), [configure](https://docs.trychroma.com/docs/collections/configure))
2. **Distributed Chroma and Chroma Cloud.** A **write-ahead log** (WAL, an append-only record of writes) records each write "before they are acknowledged to clients". A **compactor** reads the log, builds the vector, full-text and metadata indexes, and writes them to object storage. A **query executor** serves reads. ([distributed architecture](https://docs.trychroma.com/reference/architecture/distributed.md))
3. **Not documented:** the page does not state a consistency model or how long until a new write is searchable. Do not promise "read your own write" in a distributed deployment without testing it.

Qdrant uses the same idea. Writes go first to its WAL, which "orders all operations and assigns them a sequential number", and "Once a change has been added to the WAL, it will not be lost even if a power loss occurs". Collection data is divided into versioned segments. ([qdrant storage](https://qdrant.tech/documentation/concepts/storage/))

---

## 5. Small working example

The example is one script, shown in three parts. Put each part below the one before it in the same file. The documents are a tiny made-up set of company policy snippets.

Setup: `pip install chromadb`. It needs Python 3.9 or newer. The version on PyPI when this lesson was written was 1.5.9. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started), [pypi](https://pypi.org/project/chromadb/))

### Part 1 — index the documents and search with a filter (learning prototype)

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
    query_texts=["How many holiday days do I get?"],  # Chroma will embed this for you
    n_results=2,
    where={"department": "hr"},
)
rows = zip(results["ids"][0], results["distances"][0], results["documents"][0])
for doc_id, distance, text in rows:
    print(doc_id, round(distance, 4), text)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Chroma quickstart. What we changed: the collection name, the documents and the ids are ours. We added the `metadatas` argument (its form comes from the update-data page) and the `where` argument (its form comes from the metadata-filtering page). We replaced `print(results)` with a loop that prints one row per result. Sources: [getting-started](https://docs.trychroma.com/docs/overview/getting-started), [update-data](https://docs.trychroma.com/docs/collections/update-data), [metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)

**What each important part does**

- `chromadb.Client()` starts an in-memory database. Nothing is saved. That suits a first experiment, because every run starts clean. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))
- `get_or_create_collection(name="policies")` gives you the collection, creating it on first use. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))
- `collection.upsert(...)` is the indexing step. You pass text, not vectors. Chroma embeds each document and stores it. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))
- The ids follow a pattern: source document, then `#chunk-` and a number. This is course advice, not from the docs. A stable, meaningful id is what makes update and delete possible later, and 8.5 uses the same ids for citations. (A **chunk** is one piece of a longer document. Topic 8.5 covers how to cut documents into chunks.)
- Each metadata dictionary uses simple scalar values: a string and a number. Course advice: plan the metadata fields before you index, and filter on simple scalars.
- `query_texts=[...]` is a list, because `query` accepts several queries at once. `n_results=2` asks for the two closest records. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))
- `where={"department": "hr"}` is the filter. A bare value means "equals". Only the two HR records can be returned, however close the others are. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))
- `results["ids"][0]` takes the inner list for the first (and only) query. Forgetting the `[0]` is the most common first error (section 8). ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))
- `distances` holds one number per result. The query-and-get page does not say which direction means "more similar". Chroma's formulas and its docs example point to **smaller is closer** for all three spaces (section 3.12). That is a reading, not a quote. Confirm it by querying with the exact text of a stored document and looking at its number: it should be at or near 0.

### Part 2 — update, upsert and delete (learning prototype)

```python
# Update an existing record: new text, so the embedding is recomputed.
collection.update(
    ids=["leave-1#chunk-0"],
    documents=["Employees receive 25 days of paid annual leave per year."],
    metadatas=[{"department": "hr", "year": 2026}],
)
print(collection.get(ids=["leave-1#chunk-0"]))

# Upsert an id that does not exist yet: it is created.
collection.upsert(
    ids=["travel-2#chunk-1"],
    documents=["Hotel bookings need manager approval above 200 euros per night."],
    metadatas=[{"department": "finance", "year": 2025}],
)

# Delete one record by id.
collection.delete(ids=["security-3#chunk-0"])

# Delete by filter: look before you delete.
old = collection.get(where={"year": {"$lt": 2024}})
print("About to delete:", old["ids"])
collection.delete(where={"year": {"$lt": 2024}})

left = collection.get(where={"year": {"$gte": 2024}})
print("Still stored:", left["ids"])
```

Not run by the content team — you will run and verify it in the lab.

Built from the snippets on the Chroma update-data, delete-data and metadata-filtering pages. What we changed: the ids, texts and metadata values are ours, the `embeddings` argument shown on the update page is left out so that Chroma recomputes it, and the `print` lines and the "look before you delete" `get` call are ours. Sources: [update-data](https://docs.trychroma.com/docs/collections/update-data), [delete-data](https://docs.trychroma.com/docs/collections/delete-data), [metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)

**What each important part does**

- `collection.update(...)` changes the record with id `leave-1#chunk-0`. Because a new `document` is given and no `embedding`, Chroma embeds the new text. The old vector is replaced, so a search no longer matches the old wording. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- If that id did not exist, `update` would log an error and ignore the call. Your script would carry on as if it had worked. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- `collection.get(ids=[...])` fetches the record by id, with no similarity search, so you can confirm the change. Its result is a flat list, so there is no `[0]`. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))
- `collection.upsert(...)` with a new id creates the record. With an existing id it would update it. This is why upsert is the safe default for a script that runs many times. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- `collection.delete(ids=[...])` removes that record's embedding, document and metadata. ([delete-data](https://docs.trychroma.com/docs/collections/delete-data))
- `collection.get(where={"year": {"$lt": 2024}})` lists what the filter matches before anything is removed. This is the content team's advice, not from the docs. A `where` delete removes every matching record, so a filter that is too broad can remove many, and it cannot be undone. ([delete-data](https://docs.trychroma.com/docs/collections/delete-data))
- `collection.delete(where=...)` then deletes with the same filter you just previewed.
- The last `get` shows what is left. Work out the expected ids on paper before you run it.

### Part 3 — setting the index knobs (learning prototype)

```python
tuned = client.create_collection(
    name="policies-tuned",
    configuration={
        "hnsw": {
            "space": "cosine",
            "ef_construction": 200,
        }
    },
)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Chroma configure page. What we changed: the collection name, the variable name, and we removed the line `embedding_function=OpenAIEmbeddingFunction(model_name="text-embedding-3-small")`. That line needs an OpenAI key. Without it the collection uses the default local embedding function. Source: [configure](https://docs.trychroma.com/docs/collections/configure)

**What each important part does**

- `configuration={"hnsw": {...}}` is where the index settings go. They are set when the collection is created. ([configure](https://docs.trychroma.com/docs/collections/configure))
- `"space": "cosine"` chooses the distance function. The default would be `l2`. ([configure](https://docs.trychroma.com/docs/collections/configure))
- `"ef_construction": 200` doubles the default of 100. The index is built with a larger candidate list: better quality, more memory and build time. ([configure](https://docs.trychroma.com/docs/collections/configure))
- `ef_search` and `max_neighbors` go in the same `hnsw` dictionary. ([configure](https://docs.trychroma.com/docs/collections/configure))
- The Chroma page says `ef_search` "can be modified after creation". It does not say that for `space`, `ef_construction` or `max_neighbors`. So decide those three before you index. The same page also lists `num_threads`, `batch_size`, `sync_threshold` and `resize_factor` as modifiable after creation, and says "Some query-time configurations can also be customized after the collection's creation using the `.modify` function." The configure page names `.modify`; its exact signature is not shown, so check it in your version. ([configure](https://docs.trychroma.com/docs/collections/configure))

**What this prototype does not do**

- It keeps nothing. Use `chromadb.PersistentClient(path="...")` to keep the data between runs. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))
- It has no error handling, and it does not check that an `update` found its id.
- With four records it cannot show the speed-against-accuracy trade-off. Course advice: to see the trade-off you must measure it. Build a few hundred synthetic vectors, compute the exact ranking by brute force (as in 8.3), compare the index's results with it to get recall, then change `ef_search` and measure again. At very small sizes the effect may be invisible. If your numbers show no difference, report that honestly. The lab does this.

### Part 4 — measure recall against exact search (added 2026-11, deepening) (learning prototype)

This is this course's own code, not a docs sample. It needs `pip install numpy` as well as `chromadb`. It builds random vectors, finds the exact top 10 with numpy, then asks Chroma for the approximate top 10 at several `ef_search` values.

```python
import time
import chromadb
import numpy as np

rng = np.random.default_rng(0)
N, DIM, K = 5000, 64, 10
data = rng.normal(size=(N, DIM)).astype("float32")
queries = rng.normal(size=(50, DIM)).astype("float32")
ids = [f"v{i}" for i in range(N)]

# Exact ranking by squared Euclidean distance (the same maths as Chroma's l2).
d2 = ((queries[:, None, :] - data[None, :, :]) ** 2).sum(axis=2)
exact = [{ids[j] for j in row[:K]} for row in np.argsort(d2, axis=1)]

client = chromadb.Client()
for ef in [10, 50, 100, 400]:
    col = client.create_collection(
        name=f"recall-ef{ef}",
        configuration={"hnsw": {"space": "l2", "ef_search": ef}},
    )
    for start in range(0, N, 250):  # batches of 250
        col.add(ids=ids[start:start + 250],
                embeddings=data[start:start + 250].tolist())
    t0 = time.perf_counter()
    res = col.query(query_embeddings=queries.tolist(), n_results=K)
    ms = (time.perf_counter() - t0) * 1000 / len(queries)
    recall = np.mean([len(set(r) & e) / K for r, e in zip(res["ids"], exact)])
    print(f"ef_search={ef:4d}  recall@{K}={recall:.3f}  {ms:.2f} ms/query")
```

Not run by the content team — you will run and verify it in the lab.

What each important part does:

- `exact` is the ground truth: every query is compared with all 5,000 vectors. This is the 8.3 brute-force method.
- `configuration={"hnsw": {"space": "l2", "ef_search": ef}}` sets the search candidate list at creation. `ef_search` is the only one of the three speed and accuracy knobs documented as changeable later (`num_threads`, `batch_size`, `sync_threshold` and `resize_factor` are too). The configure page names `.modify`; its exact signature is not shown, so check it in your version. ([configure](https://docs.trychroma.com/docs/collections/configure))
- Batches of 250 follow the single-node guide: "Anything between 50 and 250 is a reasonable choice", and throughput plateaus after roughly 150. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md))
- `query_embeddings=` passes your own vectors, so Chroma's embedding model is not used. The dimension must match. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))
- `res["ids"]` is nested, one inner list per query, so zipping it with `exact` pairs each query with its truth.
- Recall at 10 is the share of the true top 10 that came back. Expect the trend "higher `ef_search`, higher recall, slower". At this size recall may already be 1.0 at every setting, or `ef_search=10` may be rejected or behave oddly. Report whatever you see. This code was not run when the lesson was written, and the pgvector README says to measure recall by comparing with exact results. ([pgvector](https://github.com/pgvector/pgvector)) hnswlib suggests 0.9 as the bar. ([hnswlib](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md))
- Random Gaussian vectors are not like real text embeddings. Repeat with your own embeddings before you trust a number.

### Part 5 — does a rare filter return fewer than `n_results`? (added 2026-11, deepening) (learning prototype)

Run this after Part 4 in the same file (it reuses `data`, `queries` and `ids`). The docs do not say how Chroma orders filter and index search, so you test it.

```python
col = client.get_or_create_collection(name="filter-test")
col.upsert(
    ids=ids[:1000],
    embeddings=data[:1000].tolist(),
    metadatas=[{"tag": "rare" if i < 5 else "common"} for i in range(1000)],
)
res = col.query(query_embeddings=[queries[0].tolist()], n_results=10,
                where={"tag": "rare"})
print("rare filter returned:", len(res["ids"][0]), "(5 records match)")

res = col.query(query_embeddings=[queries[0].tolist()], n_results=10,
                where={"tag": "common"})
print("common filter returned:", len(res["ids"][0]))
print("get() with no arguments returned:", len(col.get()["ids"]), "records")
```

Not run by the content team — you will run and verify it in the lab.

- Only 5 records have `tag` "rare", so a correct filtered search can return at most 5. If you see fewer than 5, the filter was applied after a limited index search, as pgvector documents for its own indexes. If you see 5, Chroma did not lose them in this run (one run is weak evidence: try other queries). ([pgvector](https://github.com/pgvector/pgvector))
- The last line tests a reading the docs do not state: whether `get()` with no `ids` or `where` returns everything. The docs show the call but do not say what it returns.

### Part 6 — tenant filter enforced in server code (added 2026-11, deepening) (learning prototype)

```python
def search_for_user(collection, user_id, question, k=5, extra_where=None):
    if not user_id:                      # never fall back to "no filter"
        raise ValueError("user_id is required")
    tenant_filter = {"tenant_id": user_id}
    where = tenant_filter if extra_where is None else {"$and": [tenant_filter, extra_where]}
    res = collection.query(query_texts=[question], n_results=k, where=where)
    return list(zip(res["ids"][0], res["documents"][0]))

# Seed a small tenant collection. (Do NOT reuse the Part 1 "policies" collection:
# its records have no tenant_id, so the filtered query would return nothing.)
tenants = client.get_or_create_collection(name="tenant-test")
tenants.upsert(
    ids=["tenant-a/doc1", "tenant-a/doc2", "tenant-b/doc1"],
    documents=["Annual leave is 20 days.", "Leave must be approved by a manager.",
               "Annual leave is 30 days for all staff."],
    metadatas=[{"tenant_id": "tenant-a"}, {"tenant_id": "tenant-a"},
               {"tenant_id": "tenant-b"}],
)

# Test: tenant A must never see tenant B's ids.
results = search_for_user(tenants, "tenant-a", "annual leave")
assert results, "no rows returned: test is vacuous"   # a test that cannot fail proves nothing
for doc_id, _ in results:
    assert doc_id.startswith("tenant-a/"), f"LEAK: {doc_id}"
```

Not run by the content team — you will run and verify it in the lab.

This is team advice, not a docs sample. It assumes each record was stored with `{"tenant_id": ...}` metadata and an id that starts with the tenant name. The seed step above does exactly that. Without it the loop would have no rows to check and would pass while testing nothing. Lab Step 14 seeds the same three records. The tenant value comes from your authenticated session in server code, never from a request field the user can edit. `$and` is documented. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)) The loop is a test you would put in your test suite.

---

## 6. Real-world use

The skeleton stays the same in production: upsert, query with a filter, update, delete. The differences are around it.

**Data that survives a restart**

A real service uses a client that stores files on disk (`PersistentClient`) or a hosted database, not the in-memory client. ([clients](https://docs.trychroma.com/docs/run-chroma/clients)) Distributed Chroma and Chroma Cloud use a different index, called SPANN, in place of HNSW. The configure page says SPANN configuration cannot currently be customised and values you set are ignored. So the three knobs in this lesson apply to single-machine Chroma only. ([configure](https://docs.trychroma.com/docs/collections/configure))

**Keeping the index in step with the source documents**

Documents change. When a policy is rewritten, its records must be upserted with the same ids, and records for removed documents must be deleted. Stable ids are what make this possible. (Course advice, not from the docs.) Without this step, a search keeps returning text that is no longer true.

**Filters as a design decision**

Filters carry real rules: which department, which year, which documents a user may see. The metadata fields must be planned before indexing, because a filter can only use fields that were stored. (Course advice.)

Qdrant's docs make a stronger point for their product: "for vector search to work effectively with filters, having a vector index only is not enough". Qdrant adds separate indexes on the filtered fields, called **payload indexes** ("payload" is Qdrant's word for metadata). They should be created before the data is loaded. They cost memory and disk, so you index only the fields used in filters. ([qdrant](https://qdrant.tech/documentation/concepts/indexing/)) The sources for this course have no matching statement for Chroma. Take it as a sign that filtered search is something each database handles in its own way, and read your database's docs on it.

**Tuning is measured, not guessed**

A team picks `ef_search` by measuring recall and query time on its own data, then choosing the lowest value that meets its accuracy target. (Course advice.) Changing build-time settings later is expensive. Qdrant's docs say: "Rebuilding the HNSW index is resource-intensive and can take a long time." ([qdrant](https://qdrant.tech/documentation/concepts/indexing/))

**One embedding model per collection**

Course advice, not from the docs: record the embedding model's name alongside the collection, and never mix models in one collection. Mixed models give meaningless distances, for the reason you learned in 8.3. Chroma raises an exception when an embedding has the wrong dimension, but two different models can share a dimension, and then nothing stops you. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

**Cost and security**

- The default setup has no API cost. If you swap in a hosted embedding model, such as OpenAI's, every upsert and every query is a paid call and needs a key in an environment variable (`OPENAI_API_KEY` in the docs' example). ([configure](https://docs.trychroma.com/docs/collections/configure), [embedding-functions](https://docs.trychroma.com/docs/embeddings/embedding-functions))
- A higher `ef_construction` or `max_neighbors` costs memory. ([configure](https://docs.trychroma.com/docs/collections/configure))
- Course advice, not from the docs: treat `delete(where=...)` as a risky action. In a system where an agent can call it, it belongs behind the kind of approval you will build in module 10.

### Multi-tenancy and access control (added 2026-11, deepening)

A **tenant** is one customer or user whose data must not leak to another. Project 3 and 12.2 need this.

- **Chroma's hierarchy.** Tenants isolate "access, quotas, and billing". Databases group collections, with names unique per database. Collections are the core storage unit. ([architecture](https://docs.trychroma.com/reference/architecture/overview.md)) `CloudClient` accepts `tenant` and `database`. If you omit them it resolves them from Chroma Cloud, but "auto-resolution will work only if the provided API key is scoped to a single DB". ([clients](https://docs.trychroma.com/docs/run-chroma/clients))
- **Four per-user strategies** from the Chroma Cookbook (older community material, API calls may have changed): user-per-doc (a metadata filter; "Error-prone: Messing up the filtering can lead to data being leaked across users", and filtering can slow as data grows), user-per-collection (same leak risk if the collection name is wrong; shared documents need a separate shared collection), user-per-database and user-per-tenant (both need consistent management of tenants or databases in the client app). ([cookbook](https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/))
- **Qdrant.** Partition one shared collection with a payload field per tenant (the example uses `group_id`) plus a keyword payload index with `"is_tenant": true` (v1.11.0 and later), which co-locates a tenant's vectors. "Creating a separate collection for each tenant is rarely the most efficient approach." User-defined sharding gives a tenant a dedicated shard. Tiered multitenancy keeps small tenants in a shared fallback shard and promotes large ones (the docs suggest around 20,000 points). Do not create more than a thousand dedicated shards per cluster. ([qdrant partitions](https://qdrant.tech/documentation/guides/multiple-partitions/))
- **pgvector.** Partial indexes suit filters with few distinct values. Partitioning suits many distinct values, so it can work per tenant. Row-level security is not verified in the sources for this course. ([pgvector](https://github.com/pgvector/pgvector))
- **Team advice, not from the docs:** enforce the tenant filter in server code (see Part 6), never from a client-supplied value, and add a test that tenant A's query never returns tenant B's ids. The metadata-filter approach is the cheapest, and also the one where one forgotten `where` leaks data. Chroma's auth and access-control features are not verified in the sources for this course.

### Scaling and operations (added 2026-11, deepening)

- **Deployment modes.** Chroma: local (embedded, for prototyping), single-node (typically under 10 million records), distributed (Chroma Cloud is the managed version). ([architecture](https://docs.trychroma.com/reference/architecture/overview.md))
- **Memory sizing, single node.** For 1024-dimension embeddings "N = R * 0.245" (N in millions of records, R in GB of RAM). Keep at least a gigabyte for the OS. Storage should be at least as large as RAM plus several GB. Tested to about 7 million embeddings, with no strict upper bound found. When memory is exceeded, "insert and query latency spike rapidly as the operating system begins swapping". Queries parallelise up to the vCPU count. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md))
- **Batch ingestion.** Single-node Chroma has no hard maximum batch size. 50 to 250 is reasonable and throughput plateaus after about 150. For pgvector, bulk load with `COPY` first and add indexes after loading. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md), [pgvector](https://github.com/pgvector/pgvector))
- **Chroma Cloud limits (documented):** 300 records per write, 4,096 maximum embedding dimensions, 16,384 bytes per document, 32 metadata keys per record, 5,000,000 records per collection, 8 `where` predicates, 300 maximum results. Most can be raised on request. Local Chroma limits were not read. ([quotas](https://docs.trychroma.com/cloud/quotas-limits.md))
- **Sharding and replication (Qdrant).** `shard_number` is fixed at creation ("cannot be changed without recreating the collection"; resharding only on Qdrant Cloud v1.13.0 and later). `replication_factor` defaults to 1, meaning no extra copy. Set 2 or more to survive a node failure. Self-hosted users create replicas manually. Raft keeps the topology consistent. ([qdrant distributed](https://qdrant.tech/documentation/scaling/distributed_deployment/))
- **Consistency (Qdrant).** The distributed deployment page does not define these; they are on the Qdrant consistency guarantees page. ([qdrant consistency](https://qdrant.tech/documentation/scaling/consistency-guarantees/))
  - `write_consistency_factor` "represents the number of replicas that must acknowledge a write operation before responding to the client". "It is set to 1 by default."
  - Read consistency: `all` "will query all nodes and return points, which present on all of them"; `majority` "will query all nodes and return points, which present on the majority of them"; `quorum` "will query randomly selected majority of nodes and return points, which present on all of them"; a number such as `1`, `2` or `3` "will query specified number of randomly selected nodes". The page says the "default `consistency` is `1`". Check the exact client parameter name in your Qdrant client version.
  - Write ordering: `weak` (default) "does not provide any additional guarantees, so write operations can be freely reordered"; `medium` "serializes all write operations through a dynamically elected leader"; `strong` "serializes all write operations through the permanent leader, which provides strong consistency".
- **pgvector scaling.** Vertical (memory, CPU) or horizontal with replicas or sharding tools such as Citus or PgDog. Set `shared_buffers` to roughly 25% of memory. Monitor with `pg_stat_statements` or PgHero. Use `EXPLAIN (ANALYZE, BUFFERS)` on slow queries. A query needs `ORDER BY` a distance operator, ascending, plus `LIMIT`, to use an index. ([pgvector](https://github.com/pgvector/pgvector))
- **pgvector index maintenance.** HNSW builds are much faster when the graph fits in `maintenance_work_mem` (a notice appears when it does not). "Vacuuming can take a while for HNSW indexes. Speed it up by reindexing first" (`REINDEX INDEX CONCURRENTLY`, then `VACUUM`). In production, create indexes with `CREATE INDEX CONCURRENTLY`. ([pgvector](https://github.com/pgvector/pgvector))
- **Backups.** The Chroma docs index has no backup page. The nearest are `Copy Collections` (a CLI, local to Cloud) and collection forking (a Cloud feature). Only their titles were seen, not the pages. Treat backup as **not verified**. Qdrant's snapshots page could not be fetched. ([copy CLI](https://docs.trychroma.com/docs/cli/copy.md), [forking](https://docs.trychroma.com/cloud/features/collection-forking.md))
- **Rebuild.** Plan it as a routine: re-ingest into a fresh collection, check recall, then switch over (team advice).

### Embedding model migration (added 2026-11, deepening)

No vector-database page opened says how to migrate when the embedding model changes. The documented fact is that a mismatched embedding dimension raises an exception on update or upsert. ([update-data](https://docs.trychroma.com/docs/collections/update-data)) Team advice, not from docs: store `embedding_model` and `embedding_version` in each record's metadata. Build the new collection alongside the old one. Re-embed everything. Compare recall on a fixed evaluation set. Switch an alias in your code. Delete the old collection. Never mix models in one collection.

### Hybrid and sparse search inside the database (added 2026-11, deepening)

Dense vectors miss exact terms such as product codes. Hybrid search combines a dense ranking with a sparse (keyword-style) ranking. Topic 8.7 covers the retrieval side. Here is what the databases offer. All three samples below are for reading only.

- **Chroma Cloud Search API** (Emerging): `Search` with `.where()`, `.rank()`, `.limit()`, `.select()`; `Knn` (`query`, `key`, `return_rank`, `limit`, `default`); `Rrf` (`ranks`, `weights`, `k` default 60, `normalize` default False); `K` field references. `return_rank=True` is required for RRF. It needs a sparse vector index in the collection schema. The page sits under `/cloud/`. It does not say outright that this is Cloud-only, and whether local Chroma supports it was **not verified**. ([hybrid search](https://docs.trychroma.com/cloud/search-api/hybrid-search.md))
- **Qdrant:** the Query API `prefetch` runs sub-queries first, then the main query fuses them. Fusion methods: `rrf` (Reciprocal Rank Fusion, by rank position) and `dbsf` (Distribution-Based Score Fusion, which normalises each score distribution with 3-sigma limits). The prefetch `limit` must be at least the main `limit` plus `offset`. ([qdrant hybrid](https://qdrant.tech/documentation/concepts/hybrid-queries/))
- **pgvector:** combine with Postgres full-text search (`tsvector`, `ts_rank_cd`) and merge with Reciprocal Rank Fusion or a cross-encoder. A `sparsevec` type exists. ([pgvector](https://github.com/pgvector/pgvector))

Chroma Cloud, reading only (learning prototype). It needs a Cloud account and was returned by the docs fetch with comments removed:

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

Not run by the content team — you will run and verify it in the lab.

Qdrant, reading only (learning prototype). Formatting may have been condensed by the docs fetch:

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

Not run by the content team — you will run and verify it in the lab.

Read both the same way: two sub-rankings (dense and sparse) are fetched, then fused by RRF. Qdrant describes RRF as fusion by rank position, not by raw score. (The team's reading: that is why it can combine rankings whose scores are on different scales.) The Qdrant sparse-vector configuration section was not read.

### Choosing a product and benchmarking (added 2026-11, deepening)

**Documented positioning only.** Chroma: local or embedded, single-node (under about 10 million records), or distributed through Cloud. pgvector: a Postgres extension, exact search by default, approximate with HNSW or IVFFlat. Qdrant: a dedicated engine with filterable HNSW, payload indexes, sharding and quantization. ([architecture](https://docs.trychroma.com/reference/architecture/overview.md), [pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/)) No source opened gives a neutral "which to pick" rule.

**Team judgement, not from the docs (re-check against current pricing and limits):** a few hundred thousand vectors and already on Postgres, start with pgvector. Prototype or embedded use, Chroma. Heavy filtering, multi-tenancy or sharding needs, a dedicated engine such as Qdrant. A team that will not run it, a managed service.

**Benchmarking.**

- **ann-benchmarks** plots recall (y) against queries per second (x) per algorithm and dataset. Every listed dataset uses k = 10. Interactive views add index size and build time. It lists 39 algorithms, including faiss-ivf, scann, pgvector, annoy, hnswlib, qdrant and a brute-force baseline. Datasets: glove-100, glove-25, nytimes-256 (angular), fashion-mnist-784, gist-960 and sift-128 (euclidean). The page does not state threading or hardware. ([ann-benchmarks](https://ann-benchmarks.com/))
- **Measuring recall in pgvector:** compare approximate results with exact results by disabling index scans (`enable_indexscan = off`) in a transaction. ([pgvector](https://github.com/pgvector/pgvector))
- **Team advice:** report recall@k together with p50, p95 and p99 latency, and queries per second at that recall, on your own data and hardware. A public benchmark tells you how algorithms compare on public datasets only. A curve is useful because one setting (for example `ef_search`) moves you along it. A single number is not.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Approximate search can miss results, silently.** An index "trades some recall for speed". ([pgvector](https://github.com/pgvector/pgvector)) You only learn how much by measuring against an exact search.
- **A filter can leave you with fewer results than you asked for.** pgvector documents this for its own indexes: "queries with filtering can return less results since filtering is applied" after the index is scanned. Its answer is iterative scans, which "automatically scan more of the index until enough results are found". ([pgvector](https://github.com/pgvector/pgvector)) This is not verified in the sources for this course for Chroma. Test it: use a filter that matches very few records and count the results.
- **Delete cannot be undone.** ([delete-data](https://docs.trychroma.com/docs/collections/delete-data))
- **`update` fails quietly on a missing id.** The error is logged and the update is ignored. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- **Some settings are fixed early.** Only some Chroma settings are documented as changeable after creation. ([configure](https://docs.trychroma.com/docs/collections/configure))
- **Chroma's API is still moving.** Re-check configuration names against the docs for your installed version. ([configure](https://docs.trychroma.com/docs/collections/configure))
- **(added 2026-11, deepening) HNSW deletes may not free graph space.** hnswlib hides deleted elements and FAISS HNSW cannot remove vectors (section 3.9). Chroma's behaviour is undocumented. Plan a rebuild.
- **(added 2026-11, deepening) Quantization adds an approximation error.** Scalar, binary and product quantization all do. Use rescoring and measure recall. ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/))
- **(added 2026-11, deepening) Strict filters can break graph connectivity.** In Qdrant, points that satisfy several strict filters "may not be connected in the graph, and recall drops". ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))
- **(added 2026-11, deepening) Memory is the first wall on a single node.** Past the sizing rule, latency spikes as the OS swaps. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md))
- **(added 2026-11, deepening) Settings you cannot change later.** Qdrant's `shard_number` is fixed at creation. Chroma's SPANN configuration is ignored. ([qdrant distributed](https://qdrant.tech/documentation/scaling/distributed_deployment/), [configure](https://docs.trychroma.com/docs/collections/configure))
- **(added 2026-11, deepening) No documented consistency model** for distributed Chroma writes, and no verified backup procedure (section 6).
- **(added 2026-11, deepening) Benchmarks do not transfer.** ann-benchmarks uses public datasets with k = 10 and does not state hardware. ([ann-benchmarks](https://ann-benchmarks.com/))

**The trade-off in one table**

| Choice | You gain | You give up | Source |
|---|---|---|---|
| Exact search (no index) | Perfect recall | Speed | [pgvector](https://github.com/pgvector/pgvector) |
| Approximate search (index) | Speed | Some recall | [pgvector](https://github.com/pgvector/pgvector) |
| Higher `ef_search` | Recall | Query speed | [configure](https://docs.trychroma.com/docs/collections/configure) |
| Higher `ef_construction` | Index quality | Memory and build time | [configure](https://docs.trychroma.com/docs/collections/configure) |
| Higher `max_neighbors` | Recall | Memory and build time | [configure](https://docs.trychroma.com/docs/collections/configure) |

**Alternatives**

- **Exact search with no index.** This is what you wrote in 8.3. pgvector does exact search by default until you add an index. Qdrant has a setting, `full_scan_threshold`, for the size below which a full scan is preferred over HNSW. ([pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/))
- **A different index type.** pgvector also offers IVFFlat. Compared with it, HNSW has a better speed-recall trade-off but is slower to build and uses more memory. IVFFlat builds faster and uses less memory but has lower query performance. ([pgvector](https://github.com/pgvector/pgvector))
- **A different database.** pgvector adds vector search to PostgreSQL. Qdrant is another vector database. This lesson used them as concept sources. Their versions were not checked for this course, and no neutral comparison source was found, so the lesson does not rank them. See "Choosing a product" in section 6 for documented positioning and team judgement.
- **Other index families** (section 3.10): flat, IVF, quantization and DiskANN, each with its own trade-off.

**When not to use a vector database, or an index**

- When the collection is small. Exact search has perfect recall, and other products prefer a full scan below a size threshold. ([pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/)) The sources for this course give no number for "small" in Chroma, so measure on your own data.
- When you need a guarantee that the true nearest records are always returned. Approximate search does not give one. ([pgvector](https://github.com/pgvector/pgvector))
- When the question is a plain lookup by id or by metadata. That needs `get`, or an ordinary database, not a similarity search. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

---

## 8. Common mistakes

**1. Using the in-memory client and expecting the data to be there next run**

- *How to spot it:* the collection is empty every time the script starts, or the script re-embeds everything on each run.
- *How to fix it:* use `chromadb.PersistentClient(path="...")`. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))

**2. Using `add` in a script that runs more than once**

- *How to spot it:* the same documents are added again on every run.
- *How to fix it:* use `get_or_create_collection` and `upsert`, as the quickstart comments say. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))

**3. Reading the `query` result as a flat list**

- *How to spot it:* a loop over `results["ids"]` runs once and prints a whole list, not one id at a time.
- *How to fix it:* `query` results are nested, one inner list per query. Use `results["ids"][0]`. `get` results are flat. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

**4. Assuming which way `distances` reads**

- *How to spot it:* code sorts or thresholds on distance with no test behind it, or the "best" result is plainly the worst.
- *How to fix it:* the query-and-get page does not say whether lower or higher is closer. Chroma's formulas and docs example say smaller is closer for all three spaces (section 3.12), but that is a reading. Confirm it: query with the exact text of a stored record and see what number it gets (near 0). Then write the rule down next to your code. Do not use the 8.3 rule "larger is closer" for `cosine` or `ip` here. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get), [configure](https://docs.trychroma.com/docs/collections/configure))

**5. Calling `update` on an id that does not exist**

- *How to spot it:* the script reports no failure, but a later `get` for that id returns nothing. An error appears only in the log.
- *How to fix it:* use `upsert` when the record may be new. After an `update`, confirm with `get(ids=[...])`. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

**6. Deleting with a filter that is too broad**

- *How to spot it:* far more records disappear than you meant. There is no undo.
- *How to fix it:* run `get(where=...)` with the same filter first and print the ids. Try it on a throwaway collection before a real one. (The preview step is the content team's advice. The warning about broad filters is from the docs.) ([delete-data](https://docs.trychroma.com/docs/collections/delete-data))

**7. Random or changing ids**

- *How to spot it:* after re-indexing a changed document, the old and the new version are both in the collection, and you cannot tell which record to delete.
- *How to fix it:* build each id from the source document and the chunk number, such as `policy-12#chunk-3`, so the same piece of text always gets the same id. (Content team's advice, not from the docs.)

**8. Filtering on a field that was never stored, or misreading `$nin`**

- *How to spot it:* a filter returns nothing because no record has that key. Or a `$nin` filter returns records you did not expect: `$nin` also returns records where the key is absent.
- *How to fix it:* plan the metadata fields before indexing and store them on every record. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))

**9. Awkward metadata values**

- *How to spot it:* an error on upsert when a metadata value is an empty array, a nested array, or an array with mixed types.
- *How to fix it:* array elements must all be one type, and empty or nested arrays are not allowed. Prefer simple scalars. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))

**10. Mixing embedding models in one collection**

- *How to spot it:* an exception about a mismatched embedding dimension. Or, worse, no exception and rankings that make no sense, because two models happened to share a dimension.
- *How to fix it:* one model per collection. Record the model name with the collection. When you change model, build a new collection and re-embed. (The dimension exception is from the docs. The rest is content team's advice.) ([update-data](https://docs.trychroma.com/docs/collections/update-data))

**11. Assuming the index returns the true nearest records**

- *How to spot it:* a claim such as "the search is correct" with no recall number behind it.
- *How to fix it:* compare against an exact brute-force ranking on the same vectors and report recall. Then tune `ef_search`. ([pgvector](https://github.com/pgvector/pgvector), [configure](https://docs.trychroma.com/docs/collections/configure))

**12. Expecting exactly `n_results` back from a filtered search**

- *How to spot it:* code indexes into the fifth result and crashes, because the filter left fewer.
- *How to fix it:* always use the length of the returned list, never `n_results`. Whether Chroma returns fewer for the reason pgvector documents was not verified, so test it (Part 5). ([pgvector](https://github.com/pgvector/pgvector))

**13. Tenant filter taken from the request, or forgotten (added 2026-11, deepening)**

- *How to spot it:* a test that queries as tenant A returns an id from tenant B, or a code path calls `query` with no `where`.
- *How to fix it:* build the filter in server code from the authenticated user (Part 6), refuse to run with no user, and keep the leak test in your test suite. The cookbook warns that messing up the filtering "can lead to data being leaked across users". ([cookbook](https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/))

**14. Creating the payload index after loading the data, in a database that needs it first (added 2026-11, deepening)**

- *How to spot it:* in Qdrant, filtered queries are slow or recall is poor. Filter-aware graph edges exist only if the payload index existed when HNSW was built.
- *How to fix it:* create payload indexes before ingestion, and only for fields you filter on, because they cost memory and disk. Rebuilding HNSW is expensive. ([qdrant](https://qdrant.tech/documentation/concepts/indexing/), [qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))

**15. Building an IVFFlat index on an empty table (added 2026-11, deepening)**

- *How to spot it:* poor recall after loading data later. IVF needs training data.
- *How to fix it:* in pgvector, create IVFFlat "after the table has some data". HNSW needs no training and can be created on an empty table. ([pgvector](https://github.com/pgvector/pgvector))

**16. Quantizing with no rescoring and no recall check (added 2026-11, deepening)**

- *How to spot it:* memory drops, recall quietly drops too.
- *How to fix it:* turn on rescoring (Qdrant `rescore` and `oversampling`; for pgvector binary quantization fetch about 20 candidates and re-rank with the original vectors), then compare against exact results. ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/), [pgvector](https://github.com/pgvector/pgvector))

**17. Sizing by vector count, not by memory (added 2026-11, deepening)**

- *How to spot it:* insert and query latency suddenly spike as the collection grows, with no code change.
- *How to fix it:* apply the sizing rule (1024 dimensions: N = R x 0.245 million records for R GB of RAM), keep a gigabyte for the OS, and plan for swapping as the failure signal. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md))

**18. Judging a setting from one benchmark number (added 2026-11, deepening)**

- *How to spot it:* a claim like "we are at 0.98 recall" with no latency, no k and no data description.
- *How to fix it:* report recall@k with p50, p95 and p99 latency and QPS, on your data. (Team advice.) For pgvector, compute recall by comparing with an exact scan. ([pgvector](https://github.com/pgvector/pgvector))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You call `upsert` with four ids, four texts and four metadata dictionaries, and then `query` with one question, `n_results=2` and a `where` filter. Describe every step that happens inside, for both calls. Say where the embedding model is used, where the index is used, and what the result looks like, including why you write `results["ids"][0]`.
2. A source document was rewritten and another was withdrawn. Which operations do you use to bring the collection up to date, and why do stable ids matter? Explain the difference between `update` and `upsert` when the id does not exist, and what you do before a `delete(where=...)`.
3. A colleague says: "We added an index, so search is now fast and still correct." What is wrong with that sentence? Explain exact against approximate search, define recall, name the three HNSW settings and what each one costs when you raise it, and say how you would prove the real recall of your own collection.

**Deepening prompts (added 2026-11, deepening)**

4. Walk through an HNSW insert and a search: the random top layer, the greedy descent, the candidate list, the links. Say what `max_neighbors`, `ef_construction` and `ef_search` change, roughly how much memory 1 million 1024-dimension vectors need at M = 16, and what happens to deleted entries in hnswlib, FAISS and (what is unknown) in Chroma.
5. A filtered search returns 4 results when you asked for 10. Explain post-filtering, pre-filtering and filter-aware traversal. Give pgvector's 10%-match example, name two of its remedies for approximate indexes, and say how you would test Chroma.
6. Your company serves 500 customers from one Chroma collection and the documents are 100 million vectors in total. Explain how you would isolate tenants and prove no leak, which index family or compression you would consider and why, what you would measure before choosing a product, and what you would do when the embedding model changes.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Chroma: Getting started — https://docs.trychroma.com/docs/overview/getting-started
- Chroma: Clients — https://docs.trychroma.com/docs/run-chroma/clients
- Chroma: Embedding functions — https://docs.trychroma.com/docs/embeddings/embedding-functions
- Chroma: Query and get — https://docs.trychroma.com/docs/querying-collections/query-and-get
- Chroma: Metadata filtering — https://docs.trychroma.com/docs/querying-collections/metadata-filtering
- Chroma: Update data — https://docs.trychroma.com/docs/collections/update-data
- Chroma: Delete data — https://docs.trychroma.com/docs/collections/delete-data
- Chroma: Configure a collection — https://docs.trychroma.com/docs/collections/configure
- chromadb on PyPI — https://pypi.org/project/chromadb/
- pgvector README — https://github.com/pgvector/pgvector (a different product, used as a concept source; version not checked)
- Qdrant: Indexing — https://qdrant.tech/documentation/concepts/indexing/ (a different product, used as a concept source; version not checked; the first part was read in full and the rest only skimmed)

Added 2026-11 (deepening), also from `resources.md`:

- HNSW paper abstract — https://arxiv.org/abs/1603.09320
- hnswlib: ALGO_PARAMS and README — https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md , https://github.com/nmslib/hnswlib
- FAISS: Guidelines to choose an index — https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index
- DiskANN abstract (Microsoft Research) — https://www.microsoft.com/en-us/research/publication/diskann-fast-accurate-billion-point-nearest-neighbor-search-on-a-single-node/
- Qdrant: Quantization — https://qdrant.tech/documentation/manage-data/quantization/
- Qdrant: Filtering in vector search — https://qdrant.tech/articles/vector-search-filtering/
- Qdrant: Multiple partitions — https://qdrant.tech/documentation/guides/multiple-partitions/
- Qdrant: Storage — https://qdrant.tech/documentation/concepts/storage/
- Qdrant: Distributed deployment — https://qdrant.tech/documentation/scaling/distributed_deployment/
- Qdrant: Hybrid queries — https://qdrant.tech/documentation/concepts/hybrid-queries/
- Chroma: Full-text search — https://docs.trychroma.com/docs/querying-collections/full-text-search.md
- Chroma: Architecture overview and distributed — https://docs.trychroma.com/reference/architecture/overview.md , https://docs.trychroma.com/reference/architecture/distributed.md
- Chroma: Single-node performance — https://docs.trychroma.com/guides/performance/single-node.md
- Chroma Cloud: Quotas and limits — https://docs.trychroma.com/cloud/quotas-limits.md
- Chroma Cloud: Hybrid search — https://docs.trychroma.com/cloud/search-api/hybrid-search.md
- Chroma Cookbook: Multi-tenancy (community, older) — https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/
- ann-benchmarks — https://ann-benchmarks.com/
- Chroma CLI copy and collection forking (titles only, pages not opened) — https://docs.trychroma.com/docs/cli/copy.md , https://docs.trychroma.com/cloud/features/collection-forking.md

**Not verified in the sources for this course — check in the lab before relying on it**

- None of the code was run. Parts 1 and 2 are assembled from docs snippets with our own data. Part 3 is the docs sample with one line removed. Parts 4, 5 and 6 are the team's own code. The Chroma Cloud and Qdrant hybrid samples are reading only.
- The direction of `distances`: "smaller is closer" is read from the configure page's formulas and one docs example (distance 0.0 for the query's own embedding). The page does not say it in words. Confirm it by running.
- Whether each upsert updates the HNSW index incrementally. No source says so. Section 4 step 4 is the team's reading.
- The HNSW paper body (insert and search pseudocode). Only the abstract was read. The step-by-step in section 3.9 is the team's summary. The DiskANN full paper was not read.
- Chroma's delete behaviour inside HNSW (hidden or removed), its auth and access-control features, `collection.count()`, backups, and the consistency model and delay for distributed writes.
- Whether `get_or_create_collection(configuration=...)` on an existing collection applies, ignores or rejects a different configuration. Use a fresh name or path.
- Whether local Chroma supports the Search API shown for Chroma Cloud.
- Qdrant snapshots and the Qdrant sparse-vector configuration (not read). Qdrant's consistency options are now covered in section 6 (Scaling and operations). pgvector row-level security (not covered).
- Any neutral product-comparison source, and any source on embedding-model migration steps. Both sections are team judgement.
- Qdrant Indexing: the first part was read in full and the rest only skimmed. The Qdrant quantization page was read to character 100,000 of 108,763, and the hybrid-queries page to 100,000 of 120,977.
- Whether Chroma applies the `where` filter before or after the index search, and whether a filtered query can return fewer than `n_results`.
- Whether Chroma supports a "not equal" filter operator.
- Whether `space`, `ef_construction` and `max_neighbors` can be changed after a collection is created, and the exact signature of `.modify`, which the configure page names for changing `ef_search` but does not show.
- Whether `update` with `metadatas` replaces the whole metadata dictionary or merges into it. Part 2 passes the full dictionary, so it works either way.
- Whether `create_collection` in Part 3 raises an error if the collection already exists. With the in-memory client each run starts empty, so it does not arise here.
- Whether `#` is accepted in ids. The id pattern is course advice and was not checked against the docs.
- `collection.count()`, the way to store a model name as collection metadata, and other utility methods. None were opened, so none are used.
- The definitions of "recall", "index", "node" and "scalar" are this course's wording, not quotes from a source.
- The P3 wording is quoted as it appears in the 8.3 lesson.
- The 8.3 lesson uses Voyage AI and `sentence-transformers` models. This lesson uses Chroma's default model (all-MiniLM-L6-v2). The examples are not aligned to one model across the two topics.
