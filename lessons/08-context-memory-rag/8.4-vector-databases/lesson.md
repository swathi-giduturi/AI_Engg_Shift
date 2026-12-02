# 8.4 Vector databases: finding the nearest vectors fast, with filters and updates

## In one minute

- A **vector database** stores embeddings and returns the stored ones that are closest to a query vector. You met embeddings in [8.3](../8.3-embeddings/lesson.md). Here the teaching database is **Chroma**: free, local, no account, no API key.
- An agent needs one because company documents do not fit in a context window and they change (team reasoning). The database keeps the vectors, searches them fast, limits a search ("only HR", "only 2025", "only this customer") and lets you update and delete. This is the "vector databases" part of job-description line **P3**. Topic 8.5 (the RAG pipeline) builds on it.
- The picture in words: every record is a point. A query is a point. An **index** is a map that lets the search walk to the right neighbourhood instead of measuring the distance to every point.
- The one rule: approximate search trades some recall for speed, and a missed result raises no error. (Recall: the share of the true nearest records that the search returns.)
- After this lesson you can index a document set, search it with a filter, update and delete records, keep the data on disk, measure how much recall your index gives up, and spot the two quiet failures: a filter that returns too few results, and a tenant filter that was forgotten. (A tenant filter is a filter that limits a search to one customer's records.)
- You need only 8.3 (vectors, embeddings, ranking, "never mix models") and basic Python.
- Maturity: the core ideas (index, metadata filter, upsert and delete, HNSW approximate search) are **Established**. Chroma's exact configuration names, its Cloud Search API, and its multi-tenancy and sizing guidance are **Emerging**: they move between releases, so re-check them against the docs. The docs do not state a label themselves; this is the course's reading. ([configure](https://docs.trychroma.com/docs/collections/configure)) Four terms in that sentence, each defined fully later: a **metadata filter** limits a search to records whose metadata matches (for example only HR); **upsert** means "update or insert" (a write that updates a record if its id exists and creates it if not); **HNSW** (Hierarchical Navigable Small World) is the index type used by single-machine Chroma; **multi-tenancy** means several customers share one database and must not see each other's data (course wording).
- Looking for a section the lab or quiz names, such as "section 3.9"? See "Where the lab and quiz point" near the end.

---

## The mental model

### The problem

In 8.3 you scored a query against six sentences. You compared it with every one. That is fine for six. Now imagine a million stored vectors and a user waiting for an answer. Comparing the query with all million, for every question, is slow. So the real question is: how do we find the closest vectors **without** comparing against all of them?

### An analogy (an analogy only, not how the code runs)

You want the nearest café to a street corner, in a whole country. You do not drive past every café. You take a motorway that jumps you to the right region in a few long hops. Then you leave the motorway and drive the local streets, looking carefully at the cafés nearby. You might finish in a slightly wrong street. But you finished in minutes, not weeks.

An index works the same way. A few long hops get the search to the right region. A careful local look finds the best records nearby. The analogy covers only that one idea: coarse long hops first, careful local search second. It says nothing about how Chroma stores things.

### The path from a query to its neighbours

This is a simplified picture (team summary of how HNSW works; the section "How an index like HNSW works" says what the sources confirm). HNSW is the index type used by single-machine Chroma. Four words in the picture (course wording): a **layer** is one level of the index, and the top layers hold far fewer points than the bottom one; an **entry point** is the point where every search starts; **greedily** means always stepping to whichever neighbour looks closest to the query right now, without planning ahead. Two more words: `n_results` is how many results you ask for, and `ef_search` is the size of the candidate list the search keeps while it walks (a bigger list gives better recall and slower queries). ([configure](https://docs.trychroma.com/docs/collections/configure))

```mermaid
flowchart TD
    Q["Query text"] --> E["Embedding model makes the query vector"]
    E --> T["Start at an entry point on the sparse top layer of the index"]
    T --> H["Hop greedily towards vectors closer to the query"]
    H --> D["No closer neighbour here: drop one layer and continue"]
    D --> B["Bottom layer: careful walk, keeping a candidate list of size ef_search"]
    B --> N["Return the closest n_results found"]
    N -. "may miss a true neighbour, with no error" .-> R["Recall below 1.0"]
```

Only some vectors were ever compared with the query. That is the whole point, and also the whole risk.

### The rule to remember

**Approximate search trades some recall for speed.** ("Recall" means: of the true nearest neighbours, how many did the search return. Section "Exact search" defines it.) These are pgvector's words, another vector product: an approximate index "trades some recall for speed". ([pgvector](https://github.com/pgvector/pgvector)) Everything below is detail around that sentence.

---

## Build it up

One idea at a time. Each part has a plain explanation, a tiny example and the common trap.

### Collections and records

A **client** is the Python object you use to talk to the database. A **collection** is a named group of records. You search one collection at a time. `get_or_create_collection(name=...)` returns the collection if it exists and creates it if it does not, so the same script can run many times. Install with `pip install chromadb`. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))

Each entry in a collection is a **record**, with up to four parts. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

| Part | What it is |
|---|---|
| `id` | A string you choose that names this one record |
| `document` | The text itself |
| `embedding` | The vector for that text |
| `metadata` | A small dictionary of facts about the text, such as `{"department": "hr", "year": 2025}` |

**Metadata** means "data about the data". It is not the text. It is what you filter on.

You do not have to compute embeddings yourself. If you give only text, Chroma embeds it with the collection's **embedding function** (the embedding model attached to the collection). The default is all-MiniLM-L6-v2. It runs locally and "may require you to download the model files" on first use. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started), [embedding-functions](https://docs.trychroma.com/docs/embeddings/embedding-functions)) You may also pass your own vectors. `query_embeddings=` is used directly, and its dimension must match the embeddings already in the collection. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

**Example.** The record `id="leave-1#chunk-0"`, `document="Employees receive 20 days of paid annual leave per year."`, `metadata={"department": "hr", "year": 2025}`. (The id pattern, source document then `#chunk-` then a number, is advice, not a Chroma rule. A **chunk** is one piece of a longer document; 8.5 covers cutting. Stable ids make update and delete possible. The docs were not checked for whether `#` is accepted in ids.)

**Trap.** Never mix embedding models in one collection. Chroma raises an exception on a wrong dimension. But two different models can share a dimension, and then nothing stops you and distances become meaningless. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

### Distance and similarity

8.3 taught three ways to score closeness. **Euclidean distance**: smaller is closer. **Dot product** and **cosine similarity**: larger is closer. A vector database stores a **distance function** with each collection. In Chroma it is called `space`, and it has three values: `l2` (the default), `cosine` and `ip`. ([configure](https://docs.trychroma.com/docs/collections/configure))

Chroma's definitions, from its configure page:

- `l2` is the **squared** L2 norm: the sum of (Ai - Bi) squared. It is squared Euclidean distance, not plain Euclidean. The ranking is the same as plain Euclidean. The numbers are not.
- `cosine` is 1.0 minus the dot product divided by the product of the norms.
- `ip` is 1.0 minus the sum of element-wise products.

All three are **distances**. So the 8.3 reading "larger is closer" does **not** carry over to Chroma's `cosine` and `ip`. The configure page does not say in words that lower is closer. But its example gives distance 0.0 for the query's own embedding as the closest match, and the formulas fit. So the reading is: smaller is closer, in all three spaces. It is a reading, so you confirm it by running (lab step 3). ([configure](https://docs.trychroma.com/docs/collections/configure))

Other databases do the same thing for a practical reason. pgvector's operators are `<->` (L2), `<=>` (cosine distance) and `<#>` (negative inner product, because "Postgres only supports `ASC` order index scans on operators"). Cosine similarity is 1 minus cosine distance. Databases return distances so that ascending order works. ([pgvector](https://github.com/pgvector/pgvector))

**Example (our arithmetic, from the formulas).** Take two vectors of length 1: stored `a = [0.6, 0.8]` and query `q = [1.0, 0.0]`. Their dot product is 0.6 x 1.0 + 0.8 x 0.0 = 0.6.

| Space | Value |
|---|---|
| `cosine` | 1.0 - 0.6 = 0.4 |
| `ip` | 1.0 - 0.6 = 0.4 |
| `l2` | (0.6 - 1.0)^2 + (0.8 - 0.0)^2 = 0.16 + 0.64 = 0.80 |

Now query with `a` itself (a self-query). `cosine` and `l2` give 0 for any non-zero vector. `ip` gives 0 only when the vector has length 1. For a self-query with `ip`, the formula gives 1 minus the squared length of the vector, so a vector longer than 1 scores below 0, and a stored vector like that can score lower (look closer) than an exact copy of the query. (Our arithmetic, from the formulas.)

**Trap.** Sorting or thresholding distances with the wrong direction. Test it (query with the exact text of a stored record, check it scores near 0; for `ip` this holds only for unit-length vectors) and write the rule next to your code, for example `# l2 space: lower distance = closer`.

### Exact search

Scoring the query against every stored vector is **exact nearest neighbour search**. "Nearest neighbours" are the stored vectors closest to the query. "Exact" means every stored vector is checked, so the true closest ones are always found. pgvector says its default exact search "provides perfect recall". ([pgvector](https://github.com/pgvector/pgvector))

**Recall** is the share of the true nearest neighbours that a search actually returned. If the true top 10 are known and the search returns 9 of them, recall is 0.9.

**Example.** One million stored vectors means one million comparisons per query. Exact search is correct and, at that size, slow.

**Trap.** Thinking exact search is "wrong" or old-fashioned. It is the ground truth you measure everything else against, and for a small collection it is often the right choice (see "Limits and alternatives").

### Why approximate search

Checking everything gets slower as the collection grows. So databases build an **index**: an extra data structure, built from the stored vectors, that lets a search look at only some of them. A search that uses it is **approximate nearest neighbour search**. Exact gives perfect recall and is slower. Approximate is faster but can miss a record that truly belongs in the top results. ([pgvector](https://github.com/pgvector/pgvector))

**Example.** The true top 10 are records A to J. The index search returns A to I and one record K. Ten results came back, the list looks complete, and recall is 0.9. Nothing raised an error.

**Trap.** Believing the list because it has the right length. You only learn the recall by comparing with an exact search on the same vectors.

### How an index like HNSW works

The index type in single-machine Chroma is **HNSW**. ([configure](https://docs.trychroma.com/docs/collections/configure)) The name comes from the title of the paper that introduced it: "Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs" (Malkov and Yashunin). ([HNSW paper](https://arxiv.org/abs/1603.09320))

First, a term (course wording, not from the abstract): a **proximity graph** has one node per vector, and an edge joins vectors that are near each other.

**What the paper's abstract confirms.**

- HNSW builds "a multi-layer structure of proximity graphs" over nested subsets of the stored elements.
- The top layer an element reaches "is selected randomly with an exponentially decaying probability distribution". So each layer up has far fewer elements than the layer below.
- Links are separated by distance scale. A search that starts at the upper layer "allows a logarithmic complexity scaling".
- The authors compare the structure to a skip list (a layered list where the upper layers let you jump past many items; course wording). A neighbour-selection heuristic helps at high recall and on clustered data.

([HNSW paper abstract](https://arxiv.org/abs/1603.09320)) Only the abstract was read, not the paper body.

**The step-by-step picture (the team's summary).** It fits the abstract and the library definitions below, but the sources do not quote the insert and search steps.

1. *Insert.* The new vector draws a random top layer. Most vectors get layer 0 only. A few reach higher layers.
2. *Descend.* Start at the entry point on the sparsest top layer. Move greedily to whichever neighbour is closest to the new vector. When no neighbour is closer, drop one layer and continue from that spot.
3. *Link.* On each layer where the new vector lives, keep a candidate list of size `ef_construction`. Connect the new vector to up to `max_neighbors` of the best candidates.
4. *Search.* Do the same greedy descent with the query. On the bottom layer keep a candidate list of size `ef_search`. Return the closest `n_results` found.

In the analogy: the upper layers are the motorways, the bottom layer is the local map.

**The three knobs.** Chroma has three settings that move the trade-off. ([configure](https://docs.trychroma.com/docs/collections/configure))

| Setting | Default | What it is | Raise it and you get |
|---|---|---|---|
| `ef_construction` | 100 | Candidate list size while the index is built | Better index quality, more memory and build time |
| `ef_search` | 100 | Candidate list size while searching | Better recall, slower queries |
| `max_neighbors` | 16 | Maximum connections per node | Better recall, more memory and build time |

Every row says the same thing: more accuracy costs time, memory or both. No setting gives you both for free.

**The same knobs in the reference library.** Chroma's three names correspond to hnswlib's `M`, `ef_construction` and `ef`. (This is a naming match read from the two pages. Neither page says they are identical.) ([chroma configure](https://docs.trychroma.com/docs/collections/configure), [hnswlib ALGO_PARAMS](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md))

- `M`: "the number of bi-directional links created for every new element during construction". Reasonable range 2 to 100. Memory is roughly `M * 8-10` bytes per stored element, plus the vectors themselves.
- `ef_construction`: the trade-off between index build time and index accuracy.
- `ef`: "the size of the dynamic list for the nearest neighbors (used during the search)". It can be anything between `k` (how many results you want) and the dataset size. So an `ef_search` below `n_results` makes little sense.
- A tuning check: set `ef` equal to `ef_construction` and measure recall. "If the recall is lower than 0.9, than there is room for improvement." ([hnswlib](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md))

Other products use other names. pgvector: `m` (default 16), `ef_construction` (default 64), `hnsw.ef_search` (default 40). Qdrant: `m`, `ef_construct`, `ef`. ([pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/))

**Example: a short candidate list misses even the exact record.** Chroma's configure page builds two collections and queries each with a vector stored in both. The first has `ef_search: 10`. The second has `ef_search: 100` and `ef_construction: 1000`. The second "successfully found the query embedding itself (shown by the `0.0` distance)". The first "failed to find the embedding itself". No error in either case. ([configure](https://docs.trychroma.com/docs/collections/configure))

Lab step 11 lets you watch the same effect in a six-node toy graph: with a candidate list of size 1 the walk stops at a dead end, and a list of size 2 gets past it.

**Which knobs can change later.** The configure page says `ef_search`, `num_threads`, `batch_size`, `sync_threshold` and `resize_factor` "can be modified after creation". It does not say this for `space`, `ef_construction` or `max_neighbors`. So decide those three before you index. The page names a `.modify` function for query-time settings but does not show its signature; check it in your version. ([configure](https://docs.trychroma.com/docs/collections/configure))

**Trap.** Tuning by guessing, or expecting more accuracy for free. Pick `ef_search` by measuring (see "Measuring recall and latency").

### Writing: add, upsert, update, delete

- **Add** inserts new records. Run the same `add` twice and you add the same documents again. The quickstart tells you to switch to `upsert`. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started))
- **Upsert** means "update or insert". If the id exists the record is updated. If not, it is "created as per `add`". ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- **Update** changes an existing record. If the id is not found, "an error will be logged and the update will be ignored". It creates nothing. ([update-data](https://docs.trychroma.com/docs/collections/update-data))
- **Delete** removes records by id or by metadata filter. The docs call it "a destructive operation" that "cannot be undone". Deleting by id removes embedding, document and metadata. A `where` delete removes every matching record, so a broad filter can remove many. ([delete-data](https://docs.trychroma.com/docs/collections/delete-data))

One rule ties text and vector together. If you update or upsert a `document` without an `embedding`, Chroma recomputes the embedding with the collection's embedding function. The stored vector always matches the stored text. ([update-data](https://docs.trychroma.com/docs/collections/update-data))

**Example (expected result, worked out from these rules).** A collection holds `a` and `b`.

| Call | Result |
|---|---|
| `upsert(ids=["a"], ...)` | `a` updated, still 2 records |
| `upsert(ids=["c"], ...)` | `c` created, 3 records |
| `update(ids=["z"], ...)` | error logged, nothing created, still 3 records |
| `delete(ids=["b"])` | 2 records |

**Trap.** Using `update` on an id that may not exist. Your script carries on as if it worked. Use `upsert` when a record may be new, and confirm with `get(ids=[...])`.

### Reading: query and get

Two ways to read. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

- **`query`** is a similarity search. It takes query text (or a query vector) and returns the closest records. `n_results` is how many per query, default 10. By default it returns `documents`, `metadatas` and `distances`. `ids` always come back.
- **`get`** fetches records by id, by filter, or both, with no similarity ranking. By default it returns `documents` and `metadatas`. It supports `limit=` and `offset=` for reading page by page.

Use `query` for "what is most like this question?". Use `get` for "show me the records with this id or this metadata".

The result is **column-major**: one list per field, not one dictionary per record. And `query` accepts several queries at once, so each field is a list of lists, one inner list per query. `get` returns flat lists.

```text
query result (one query sent):          get result:
  "ids":       [["doc_1", "doc_7"]]        "ids": ["doc_1", "doc_7"]
  "documents": [["text 1", "text 7"]]
  "distances": [[0.31, 0.58]]   <- made-up numbers to show the shape
```

So for one query you read `results["ids"][0]`. For `get` you read `results["ids"]`.

The two paths inside Chroma, for a collection that embeds text for you:

```mermaid
flowchart TD
    subgraph W["Write: upsert"]
        A["ids + documents + metadatas"] --> B["Embedding function makes a vector per document"]
        B --> C["Collection stores id, document, vector, metadata"]
        C --> D["Vector becomes searchable through the HNSW index; the docs do not say exactly when"]
    end
    subgraph R["Read: query"]
        Q["query_texts + n_results + where"] --> E["Same embedding function makes the query vector"]
        E --> F["Index search: only some vectors compared, ef_search sets how many candidates"]
        F --> G["where filter limits what may be returned; the docs do not say before or after F"]
        G --> H["Result: ids, documents, metadatas, distances"]
    end
    D -.-> F
```

**Writing (upsert), step by step.** ([getting-started](https://docs.trychroma.com/docs/overview/getting-started), [update-data](https://docs.trychroma.com/docs/collections/update-data), [configure](https://docs.trychroma.com/docs/collections/configure))

1. You call `collection.upsert(ids=..., documents=..., metadatas=...)`. The three lists line up by position: the first id, the first document and the first metadata dictionary belong together.
2. Chroma embeds each document with the collection's embedding function, because you gave no `embeddings`.
3. For each id, Chroma decides. If the id is already present, the record is updated. If not, it is created as `add` would create it.
4. The vector becomes searchable through the HNSW index. This step is the team's reading. The sources do not say that every upsert updates the index one record at a time, or when that happens. The configure page says only that `ef_construction` and `max_neighbors` apply while the index is built. Searchability timing is undocumented.

**Searching, step by step.** ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get), [configure](https://docs.trychroma.com/docs/collections/configure), [metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))

1. You call `collection.query(query_texts=[...], n_results=2, where={...})`.
2. Chroma embeds the query text with the same embedding function that embedded the documents. This keeps the 8.3 rule: documents and query use the same model.
3. The index is searched. It does not compare the query with every stored vector. `ef_search` sets the size of the candidate list: higher means better recall and slower queries.
4. The `where` filter is applied, so only records whose metadata matches can be returned. (The docs do not say whether this happens before or after step 3.)
5. The result comes back as a dictionary of columns. By default `query` returns `documents`, `metadatas` and `distances`. `ids` are always returned.

**Trap.** Forgetting the `[0]` on a `query` result. A loop over `results["ids"]` then runs once and prints a whole list.

### Filters and metadata

A **filter** restricts which records an operation may touch. Chroma has two kinds. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering))

A **metadata filter** goes in `where`. Its form is `{"metadata_field": {<Operator>: <Value>}}`. A bare value means "equals": `{"page": 10}` is the same as `{"page": {"$eq": 10}}`.

| Operator | Meaning |
|---|---|
| `$eq` | Equal to |
| `$gt`, `$gte`, `$lt`, `$lte` | Greater than; or equal; less than; or equal |
| `$in` | Value is in a given list |
| `$nin` | Value is not in a given list. Records where the key is absent are also returned |
| `$contains` | Array metadata includes this scalar |
| `$not_contains` | Array metadata does not include this scalar |
| `$and` | Every filter in the list must match |
| `$or` | Any filter in the list may match |

A **scalar** is a single value, such as one string or one number. The filtering page does not mention a "not equal" operator, so do not rely on one. Array metadata elements must all be one type, and empty or nested arrays are not allowed.

A **document filter** goes in `where_document` and looks at the text itself, for example `where_document={"$contains": "search_string"}`. Its operators are `$contains`, `$not_contains`, `$regex` and `$not_regex`. "Full-text search is case-sensitive." You can combine `where` and `where_document` in one call. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering), [full-text search](https://docs.trychroma.com/docs/querying-collections/full-text-search.md))

**Example.** Four records: `leave-1#chunk-0` (hr, 2025), `leave-1#chunk-1` (hr, 2023), `travel-2#chunk-0` (finance, 2025), `security-3#chunk-0` (it, 2024). Expected from the rules above:

| Filter | Records matched |
|---|---|
| `{"department": "hr"}` | both `leave-1` chunks |
| `{"$and": [{"department": "hr"}, {"year": {"$gte": 2024}}]}` | `leave-1#chunk-0` |
| `{"department": {"$in": ["hr", "it"]}}` | both leave chunks and `security-3#chunk-0` |
| `{"$or": [{"year": 2023}, {"department": "finance"}]}` | `leave-1#chunk-1`, `travel-2#chunk-0` |

**How a filter meets the index.** A filter and an approximate index interact. There are three ways to combine them, as the Qdrant guide defines them. ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))

- **Post-filtering** "runs the vector search first and then drops results that fail the filter". It can leave "fewer results than you asked for".
- **Pre-filtering** "applies the filter first and then compares the query with every matching point". It is exact but can be costly.
- **Filter-aware traversal**: Qdrant applies the filter during the graph search.

pgvector shows post-filtering plainly: "With approximate indexes, filtering is applied after the index is scanned." Its example: a filter that matches 10% of rows, with the default `ef_search` of 40, returns about 4 matching rows on average (40 x 10% = 4, our arithmetic). Its iterative scans "automatically scan more of the index until enough results are found". ([pgvector](https://github.com/pgvector/pgvector))

**For Chroma, the docs do not say** whether `where` runs before or after the HNSW search. Chroma's architecture page says only that each collection is "indexed independently for vector similarity, full-text search, and metadata filtering". ([architecture](https://docs.trychroma.com/reference/architecture/overview.md)) So you cannot assume Chroma avoids the fewer-results problem. You test it (worked example 5).

**Trap.** Three of them. (1) Filtering on a field that was never stored: plan the metadata fields before indexing and store them on every record. (2) Reading `$nin` as "only records that have the key": it also returns records where the key is absent. (3) Indexing into result number `n_results` after a filter: always use the length of the list that came back.

### Persistence

Chroma has two clients that matter here. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))

| Client | Where the data lives |
|---|---|
| `chromadb.Client()` | In memory. Lost when the program ends |
| `chromadb.PersistentClient(path="...")` | In files on disk, loaded again on start. With no path the default is `.chroma` |

Inside, what happens to a write depends on the deployment. Locally, Chroma "durably persists each collection to disk", and "writes are written to a log and flushed every N operations". The key `sync_threshold` (default 1000) controls when the HNSW index syncs to storage. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md), [configure](https://docs.trychroma.com/docs/collections/configure))

Distributed Chroma and Chroma Cloud use a **write-ahead log** (WAL: an append-only record of writes) that records each write "before they are acknowledged to clients". A **compactor** reads the log, builds the vector, full-text and metadata indexes, and writes them to object storage. A **query executor** serves reads. ([distributed architecture](https://docs.trychroma.com/reference/architecture/distributed.md)) Qdrant uses the same idea: writes go first to its WAL, which "orders all operations and assigns them a sequential number", and "Once a change has been added to the WAL, it will not be lost even if a power loss occurs". Its data is divided into versioned segments. ([qdrant storage](https://qdrant.tech/documentation/concepts/storage/))

**The docs do not say** how long a distributed Chroma write takes to become searchable, and they state no consistency model. Do not promise "read your own write" there without testing.

**Example.** Run a script with `PersistentClient(path="./chroma_data")` and `upsert` of two ids, twice. Expected: two records, not four, because `upsert` updated them. With `Client()` the collection is empty at the start of each run.

**Trap.** Using the in-memory client and expecting data next run. Spot it: the collection is empty at the start, or the script re-embeds everything every time.

### Measuring recall and latency

You never trust an index; you measure it. The method: build exact ground truth, query the index, compute recall at k, then vary a knob and measure again. pgvector says to compare approximate results with exact results, by disabling index scans (`enable_indexscan = off`) in a transaction. ([pgvector](https://github.com/pgvector/pgvector)) hnswlib suggests 0.9 as the bar. ([hnswlib](https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md))

**Benchmarks.** **ann-benchmarks** plots recall (y) against queries per second (x) for each algorithm and dataset. Every listed dataset uses k = 10. Interactive views add index size and build time. It lists 39 algorithms, including faiss-ivf, scann, pgvector, annoy, hnswlib, qdrant and a brute-force baseline. Datasets: glove-100, glove-25, nytimes-256 (angular), fashion-mnist-784, gist-960 and sift-128 (euclidean). The page does not state threading or hardware. ([ann-benchmarks](https://ann-benchmarks.com/)) So a public benchmark tells you how algorithms compare on public datasets only.

**What to report.** Recall@k together with p50, p95 and p99 latency, and queries per second at that recall, on your own data and hardware. A **percentile** such as p95 is the latency that 95% of queries come in at or below. A curve is useful, because one setting (for example `ef_search`) moves you along it. A single number is not.

**Example (lab step 16, nearest-rank percentiles).** 100 latencies: 90 at 10 ms, 5 at 20 ms, 5 at 100 ms. The mean is 15 ms. p50 is 10, p95 is 20, p99 is 100. The mean describes nobody. p99 shows the slow tail a user feels on some requests.

**Trap.** Accepting "we are at 0.98 recall". Ask: at which k, which latency percentiles, which dataset and ground truth, which hardware, which settings.

---

## Going further

The basics are done. These are the operations and tools you meet in real systems. Each idea starts with two plain lines: when you need it, and the one thing to remember.

### Scale and operations

- **When you need this:** your collection is growing and you must plan memory, batch sizes and limits.
- **The one thing to remember:** memory is the first wall, so size by memory, not by vector count.

**Deployment modes.** Chroma runs as local (embedded, for prototyping), single-node (typically under 10 million records) or distributed (Chroma Cloud is the managed version). ([architecture](https://docs.trychroma.com/reference/architecture/overview.md)) Distributed Chroma and Chroma Cloud use an index called SPANN instead of HNSW. The configure page says SPANN configuration cannot currently be customised and values you set are ignored. So the three knobs apply to single-machine Chroma only. ([configure](https://docs.trychroma.com/docs/collections/configure))

**Memory is the first wall.** FAISS gives the memory of its HNSW index as "(d * 4 + M * 2 * 4) bytes per vector", where d is the number of dimensions. ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index)) For d = 1024 and M = 16 that is 4,096 + 128 = 4,224 bytes per vector, so about 4.2 GB for one million (our arithmetic). Chroma's single-node guide gives the same order of size for 1024-dimension embeddings: "N = R * 0.245", where N is the largest collection in millions and R is RAM in GB. So 16 GB gives about 3.9 million vectors. Keep at least a gigabyte for the OS. Storage should be at least as large as RAM plus several GB. It was tested to about 7 million embeddings, with no strict upper bound found. Queries parallelise up to the vCPU count. When memory is exceeded, "insert and query latency spike rapidly as the operating system begins swapping". ([Chroma single-node](https://docs.trychroma.com/guides/performance/single-node.md))

**Batch ingestion.** Single-node Chroma has no hard maximum batch size. "Anything between 50 and 250 is a reasonable choice", and throughput plateaus after roughly 150. For pgvector, bulk load with `COPY` first and build the indexes after loading. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md), [pgvector](https://github.com/pgvector/pgvector))

**Chroma Cloud limits (documented).** 300 records per write, 4,096 maximum embedding dimensions, 16,384 bytes per document, 32 metadata keys per record, 5,000,000 records per collection, 8 `where` predicates, 300 maximum results. Most can be raised on request. Local Chroma limits were not read. ([quotas](https://docs.trychroma.com/cloud/quotas-limits.md))

**Deletes and updates inside an HNSW graph.** The sources describe this for libraries, not for Chroma.

- hnswlib: `mark_deleted(label)` "marks the element as deleted, so it will be omitted from search results". It is hidden, not removed from the graph. `allow_replace_deleted=True` lets new inserts reuse deleted slots. Adding an existing label overwrites its vector and is slower than a fresh insert. `add_items` is not safe to run at the same time as `knn_query`. ([hnswlib](https://github.com/nmslib/hnswlib))
- FAISS HNSW "does not support removing vectors from the index". ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index))
- Chroma: whether a delete hides or removes graph entries is **not documented** in the sources. A sensible plan is a periodic rebuild: re-ingest into a fresh collection, check recall, then switch over.
- Qdrant warns: "Rebuilding the HNSW index is resource-intensive and can take a long time." ([qdrant](https://qdrant.tech/documentation/concepts/indexing/))

**Backups.** The Chroma docs index has no backup page. The nearest are `Copy Collections` (a CLI, local to Cloud) and collection forking (a Cloud feature). Only their titles were seen. Treat backup as not verified. ([copy CLI](https://docs.trychroma.com/docs/cli/copy.md), [forking](https://docs.trychroma.com/cloud/features/collection-forking.md))

**Example (our arithmetic).** 10 million 1024-dimension vectors at M = 16 need 10,000,000 x 4,224 = 42.24 GB by the FAISS rule. That does not fit a 32 GB machine. The Chroma rule gives about 7.8 million vectors for 32 GB (32 x 0.245).

**Trap.** Sizing by vector count instead of memory. Spot it: insert and query latency suddenly spike as the collection grows, with no code change. Apply the sizing rule and treat swapping as the failure signal.

### Multi-tenancy

- **When you need this:** several customers or users share one database and must never see each other's data.
- **The one thing to remember:** build the tenant filter in server code from the authenticated user, never from a value the client sends.

A **tenant** is one customer or user whose data must not leak to another. Project 3 and 12.2 need this.

**Chroma's hierarchy.** Tenants isolate "access, quotas, and billing". Databases group collections, with names unique per database. Collections are the core storage unit. ([architecture](https://docs.trychroma.com/reference/architecture/overview.md)) `CloudClient` accepts `tenant` and `database`. If you omit them it resolves them from Chroma Cloud, but "auto-resolution will work only if the provided API key is scoped to a single DB". ([clients](https://docs.trychroma.com/docs/run-chroma/clients))

**Four per-user strategies** from the Chroma Cookbook (older community material; API calls may have changed). ([cookbook](https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/))

| Strategy | Note |
|---|---|
| User-per-doc (a metadata filter) | "Error-prone: Messing up the filtering can lead to data being leaked across users". Filtering can slow as data grows |
| User-per-collection | Same leak risk if the collection name is wrong. Shared documents need a separate shared collection |
| User-per-database, user-per-tenant | Both need consistent management of tenants or databases in the client app |

**Other products.**

- Qdrant: partition one shared collection with a payload field per tenant (the example uses `group_id`) plus a keyword payload index with `"is_tenant": true` (v1.11.0 and later), which co-locates a tenant's vectors. "Creating a separate collection for each tenant is rarely the most efficient approach." User-defined sharding gives a tenant a dedicated shard. Tiered multitenancy keeps small tenants in a shared fallback shard and promotes large ones (the docs suggest around 20,000 points). Do not create more than a thousand dedicated shards per cluster. ([qdrant partitions](https://qdrant.tech/documentation/guides/multiple-partitions/))
- pgvector: partial indexes suit filters with few distinct values. Partitioning suits many distinct values, so it can work per tenant. Row-level security was not covered in the sources. ([pgvector](https://github.com/pgvector/pgvector))

**The rule that matters most.** Enforce the tenant filter in server code, from the authenticated user, never from a value the client sends. Refuse to run with no user. Keep a test that tenant A's query never returns tenant B's ids. The metadata-filter approach is the cheapest, and also the one where one forgotten `where` leaks data. Chroma's auth and access-control features were not verified in the sources. Worked example 6 shows the guard and the test.

**Example.** Tenant A asks "annual leave". With no filter, tenant B's near-identical record may rank second and be returned. Lab step 14 shows exactly this with a tiny set. With `where={"tenant_id": "tenant-a"}` only A's records can come back.

**Trap.** A tenant filter taken from the request, or forgotten in one code path. Spot it: a test as tenant A returns a tenant B id, or some path calls `query` with no `where`.

### Hybrid and sparse search hooks

- **When you need this:** your queries contain exact terms, such as product codes, that dense vectors can miss.
- **The one thing to remember:** hybrid search fetches a dense ranking and a sparse ranking, then fuses them, for example with RRF by rank position.

Dense vectors can miss exact terms such as product codes. **Hybrid search** combines a dense ranking with a sparse (keyword-style) ranking. Topic 8.7 covers the retrieval side. Here is what the databases offer.

- **Chroma Cloud Search API** (Emerging): `Search` with `.where()`, `.rank()`, `.limit()`, `.select()`; `Knn` (`query`, `key`, `return_rank`, `limit`, `default`); `Rrf` (`ranks`, `weights`, `k` default 60, `normalize` default False); `K` field references. `return_rank=True` is required for RRF. It needs a sparse vector index in the collection schema. The page sits under `/cloud/`. Whether local Chroma supports it was not verified. ([hybrid search](https://docs.trychroma.com/cloud/search-api/hybrid-search.md))
- **Qdrant:** the Query API `prefetch` runs sub-queries first, then the main query fuses them. Fusion methods: `rrf` (Reciprocal Rank Fusion, by rank position) and `dbsf` (Distribution-Based Score Fusion, which normalises each score distribution with 3-sigma limits). The prefetch `limit` must be at least the main `limit` plus `offset`. ([qdrant hybrid](https://qdrant.tech/documentation/concepts/hybrid-queries/))
- **pgvector:** combine with Postgres full-text search (`tsvector`, `ts_rank_cd`) and merge with Reciprocal Rank Fusion or a cross-encoder. A `sparsevec` type exists. ([pgvector](https://github.com/pgvector/pgvector))

**Example.** Both code samples in "Worked examples" fetch two rankings (dense and sparse) and fuse them with RRF. RRF works by rank position, not raw score. That is why, as we read Qdrant's description, it can combine rankings whose scores are on different scales.

**Trap.** Expecting the hybrid sample to run locally. It needs a Cloud account and a sparse index in the schema.

### Choosing a product

- **When you need this:** you must pick between Chroma, pgvector, Qdrant or a managed service.
- **The one thing to remember:** the sources give no neutral rule, so measure on your own data.

**What the docs say, and no more.** Chroma: local or embedded, single-node (under about 10 million records), or distributed through Cloud. pgvector: a Postgres extension, exact search by default, approximate with HNSW or IVFFlat. Qdrant: a dedicated engine with filterable HNSW, payload indexes, sharding and quantization. ([architecture](https://docs.trychroma.com/reference/architecture/overview.md), [pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/)) No source opened gives a neutral "which to pick" rule.

**A starting guess (judgement, not from the docs; re-check against current pricing and limits).**

| Situation | Start with |
|---|---|
| A few hundred thousand vectors and you already run Postgres | pgvector |
| Prototype or embedded use | Chroma |
| Heavy filtering, multi-tenancy or sharding needs | A dedicated engine such as Qdrant |
| A team that will not run it | A managed service |

**Example.** Your team has 300,000 vectors in a Postgres-based product. By the table, try pgvector first, then measure recall and latency on your data before you commit.

**Trap.** Choosing from a feature list or a public benchmark. Measure on your own data (see "Measuring recall and latency").

### Other index families

- **When you need this:** HNSW does not fit, for example the data is too big for RAM, or build time or memory is the limit.
- **The one thing to remember:** each index family trades recall, speed, memory and build effort differently, and quantization is only safe with a rescoring step.

HNSW is one choice among several. Each trades recall, speed, memory and build effort differently.

**Flat (exact).** FAISS: `IndexFlatL2` and `IndexFlatIP` are "the only index that can guarantee exact results". Flat needs no training and has no parameters. It is the brute-force search from 8.3. ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index))

**IVF (inverted file).** It clusters the vectors into K buckets, then searches only the buckets nearest to the query. ([FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index))

- It needs **training**: a pass over sample vectors to find the buckets. FAISS says "between 30*K and 256*K vectors for training".
- Under 1 million vectors, K is about 4 x sqrt(N) to 16 x sqrt(N). For N = 100,000, sqrt(N) is about 316, so K is between about 1,265 and 5,060, and at least about 38,000 training vectors at the smaller K (our arithmetic).
- Larger sets: `IVF65536_HNSW32` (1M to 10M), `IVF262144_HNSW32` (10M to 100M), `IVF1048576_HNSW32` (100M to 1B). The `_HNSW32` part means HNSW finds the nearest buckets. "Flat" inside an IVF name means the vectors are stored uncompressed.
- pgvector's IVFFlat divides vectors into **lists** and searches the lists closest to the query. Create the index "after the table has some data". Start with `rows / 1000` lists up to 1 million rows and `sqrt(rows)` above. At query time `ivfflat.probes` (default 1) sets how many lists to search. Setting it to the list count gives exact search. IVFFlat builds faster and uses less memory than HNSW but has a worse speed-recall trade-off. HNSW needs no training, so it can be created on an empty table. ([pgvector](https://github.com/pgvector/pgvector))

**Compression: quantization.** **Quantization** stores each vector with fewer bits so more vectors fit in memory. It adds an approximation error. ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/))

| Method | What it stores | Memory effect | Source |
|---|---|---|---|
| Scalar (SQ) | 8-bit integers instead of 32-bit floats | about 4x less | Qdrant |
| Binary (BQ) | 1 bit per component | about 32x less | Qdrant |
| Product (PQ) | codes from a product quantizer; FAISS "PQM" gives M-byte codes | "up to 64x" in Qdrant, but slower and less accurate than scalar | Qdrant, FAISS |
| RaBitQ | 1 bit per dimension plus overhead | about d/8 + 8 bytes | FAISS |
| pgvector `halfvec` | half-precision floats | 2 x dimensions + 8 bytes | pgvector |
| pgvector `bit` | binary quantized | dimensions / 8 + 8 bytes, Hamming search with `<~>` | pgvector |

Sources: [Qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/), [FAISS guidelines](https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index), [pgvector](https://github.com/pgvector/pgvector).

Worked out (our arithmetic): one 1024-dimension float32 vector is 4,096 bytes. Scalar makes it about 1,024. Binary makes it about 128 plus overhead.

Quantization is only safe with a **rescoring** step. Qdrant's `oversampling` pre-selects extra candidates with the quantized index, and `rescore` re-evaluates the top-k with the original vectors. pgvector's guidance for binary quantization is similar: fetch about 20 candidates and re-rank them with the original vectors. Why it works (team reasoning): the cheap ranking is only slightly wrong about order, so the true neighbours are usually somewhere in a larger pool, and full-precision distances put them back in order. The price is extra full-precision work and keeping the original vectors. ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/), [pgvector](https://github.com/pgvector/pgvector)) Lab step 15 measures this with numpy.

**DiskANN (graph index on SSD).** The Microsoft Research abstract describes a graph index (called Vamana) kept on SSD. The authors claim a billion points indexed and searched on one 64 GB RAM workstation with an SSD. On SIFT1B with 16 cores they claim more than 5,000 queries per second, mean latency under 3 ms and 95%+ 1-recall@1, and 5 to 10 times more points per node than HNSW or NSG at high recall. These are the authors' claims, not independent results. ([DiskANN](https://www.microsoft.com/en-us/research/publication/diskann-fast-accurate-billion-point-nearest-neighbor-search-on-a-single-node/))

**Which to reach for.** Small data: flat. Fits in RAM and needs a strong speed-recall curve: HNSW. Build time or memory is the limit: IVF. Memory is the limit even then: add quantization with rescoring. Too big for RAM: a disk-based graph such as DiskANN. This ordering is a summary of the sources above, not a quoted rule.

### Filtered search in depth

- **When you need this:** filtered queries return too few results, or recall drops when filters are strict.
- **The one thing to remember:** how a database combines the filter with the index decides what you get back, so test your own database.

**Qdrant's filterable HNSW.** Qdrant adds extra graph edges "between points that share a value of an indexed payload field". These edges exist only if the payload index was created before ingestion. A query planner estimates how many points match the filter from the payload indexes. With few matches it scores them directly. With many it searches the HNSW graph. ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/)) Qdrant's `full_scan_threshold` is the size below which a full scan is preferred over HNSW. ([qdrant](https://qdrant.tech/documentation/concepts/indexing/))

**Payload indexes.** Qdrant says "for vector search to work effectively with filters, having a vector index only is not enough". A **payload index** is an index on a filtered field ("payload" is Qdrant's word for metadata). Create them before the data is loaded, and only for fields you filter on, because they cost memory and disk. ([qdrant](https://qdrant.tech/documentation/concepts/indexing/)) The sources have no matching statement for Chroma. Read your database's docs on how it handles filters.

**Failure mode.** With several strict filters, "the points that satisfy all of them may not be connected in the graph, and recall drops". Qdrant's ACORN option, enabled per query, checks the neighbours of filtered-out points. ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))

**pgvector remedies** for approximate indexes: a B-tree or multicolumn index for selective filters (exact search), partial indexes for few distinct values, partitioning for many distinct values, and iterative scans. ([pgvector](https://github.com/pgvector/pgvector))

**pgvector iterative scans (0.8.0 and later).** `hnsw.iterative_scan` takes `strict_order` (exact distance order) or `relaxed_order` (better recall, slightly out of order). Scanning stops at `hnsw.max_scan_tuples` (default 20,000). `hnsw.scan_mem_multiplier` (default 1) raises the memory budget. `ivfflat.iterative_scan` supports `relaxed_order`, capped by `ivfflat.max_probes`. The cap matters: without one, a rare filter would scan everything (team reasoning). ([pgvector](https://github.com/pgvector/pgvector))

**Example (lab step 13, exact data, our arithmetic).** Points sit on a line, 10% carry the tag. Post-filter with a window of 40: 4 rows pass. Pre-filter: all 10. Widening the window 40, 80, 160 gives 4, 8, 16 matches, so the loop stops at 160 with 10 returned.

### Distributed consistency and replication (Qdrant)

- **When you need this:** you run a database on several nodes and must survive a node failure or control how writes and reads agree.
- **The one thing to remember:** by default `replication_factor` is 1 (no extra copy) and `write_consistency_factor` is 1, so ask for more on purpose.

- `shard_number` is fixed at creation ("cannot be changed without recreating the collection"; resharding only on Qdrant Cloud v1.13.0 and later). `replication_factor` defaults to 1, meaning no extra copy. Set 2 or more to survive a node failure. Self-hosted users create replicas manually. Raft keeps the topology consistent. ([qdrant distributed](https://qdrant.tech/documentation/scaling/distributed_deployment/))
- `write_consistency_factor` "represents the number of replicas that must acknowledge a write operation before responding to the client". "It is set to 1 by default." ([qdrant consistency](https://qdrant.tech/documentation/scaling/consistency-guarantees/))
- Read consistency: `all` "will query all nodes and return points, which present on all of them"; `majority` "will query all nodes and return points, which present on the majority of them"; `quorum` "will query randomly selected majority of nodes and return points, which present on all of them"; a number such as `1`, `2` or `3` "will query specified number of randomly selected nodes". The page says the "default `consistency` is `1`". Check the client parameter name in your version.
- Write ordering: `weak` (default) "does not provide any additional guarantees, so write operations can be freely reordered"; `medium` "serializes all write operations through a dynamically elected leader"; `strong` "serializes all write operations through the permanent leader, which provides strong consistency".

### pgvector in production

- **When you need this:** your vectors live in Postgres and you run them at real load.
- **The one thing to remember:** a query needs `ORDER BY` a distance operator, ascending, plus `LIMIT`, to use an index.

Scaling is vertical (memory, CPU) or horizontal with replicas or sharding tools such as Citus or PgDog. Set `shared_buffers` to roughly 25% of memory. Monitor with `pg_stat_statements` or PgHero. Use `EXPLAIN (ANALYZE, BUFFERS)` on slow queries. A query needs `ORDER BY` a distance operator, ascending, plus `LIMIT`, to use an index. HNSW builds are much faster when the graph fits in `maintenance_work_mem` (a notice appears when it does not). "Vacuuming can take a while for HNSW indexes. Speed it up by reindexing first" (`REINDEX INDEX CONCURRENTLY`, then `VACUUM`). In production, create indexes with `CREATE INDEX CONCURRENTLY`. ([pgvector](https://github.com/pgvector/pgvector))

### Changing the embedding model

- **When you need this:** you switch to a different embedding model.
- **The one thing to remember:** never mix models in one collection. A new model gets a new collection.

No vector-database page opened says how to migrate when the embedding model changes. The documented fact is that a mismatched dimension raises an exception on update or upsert. ([update-data](https://docs.trychroma.com/docs/collections/update-data)) A workable plan (team advice): store `embedding_model` and `embedding_version` in each record's metadata. Build the new collection alongside the old one. Re-embed everything. Compare recall on a fixed evaluation set. Switch an alias in your code. Keep the old collection until the new one is verified. Only then delete it. After the delete, you can no longer roll back by switching the alias. Never mix models in one collection. Lab step 17 rehearses this (it stops before the delete).

---

## Worked examples

All code in this lesson is a **learning prototype**. Examples 1 to 6 were not run by the content team; you will run and verify them in the lab. Example 7 is read-only (see its notes). Setup: `pip install chromadb` (Python 3.9 or newer; the PyPI version when this was written was 1.5.9). Parts 4 and 5 also need `pip install numpy`. Cost: nothing. The default embedder runs locally and may download model files on first use. ([getting-started](https://docs.trychroma.com/docs/overview/getting-started), [pypi](https://pypi.org/project/chromadb/))

### 1. Index and search with a filter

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
    query_texts=["How many holiday days do I get?"],  # Chroma embeds this for you
    n_results=2,
    where={"department": "hr"},
)
rows = zip(results["ids"][0], results["distances"][0], results["documents"][0])
for doc_id, distance, text in rows:
    print(doc_id, round(distance, 4), text)
```

Learning prototype. Not run by the content team — you will run and verify it in the lab.

Adapted from the Chroma quickstart ([getting-started](https://docs.trychroma.com/docs/overview/getting-started)). What we changed: the collection name, the documents and the ids are ours. We added `metadatas` (its form is from [update-data](https://docs.trychroma.com/docs/collections/update-data)) and `where` (its form is from [metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)). We replaced `print(results)` with a loop that prints one row per result. The three lists passed to `upsert` line up by position. `upsert` is the indexing step: you pass text, Chroma embeds and stores it. `where={"department": "hr"}` means only the two HR records can be returned, however close the others are. `results["ids"][0]` is the inner list for the first, and only, query. Expected (a prediction, not a verified result): two lines, both ids starting `leave-1`, probably `leave-1#chunk-0` first. Distance numbers will vary.

To check the direction of `distances`, query with the exact text of a stored record. It should score at or near 0 (lab step 3).

### 2. Update, upsert, delete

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

Learning prototype. Not run by the content team — you will run and verify it in the lab.

Built from the snippets on the [update-data](https://docs.trychroma.com/docs/collections/update-data), [delete-data](https://docs.trychroma.com/docs/collections/delete-data) and [metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering) pages. What we changed: the ids, texts and metadata values are ours. We left out the `embeddings` argument shown on the update page, so Chroma recomputes it. The `print` lines and the "look before you delete" `get` call are ours. The new document and no embedding mean Chroma re-embeds, so the old wording no longer matches. `get` has no similarity search and returns a flat list, so no `[0]`. The `get(where=...)` before the delete previews exactly what the delete will remove, because a `where` delete removes every match and cannot be undone. (The preview habit is advice, not from the docs.) Work out the "Still stored" ids on paper before you run it. The metadata passed is complete; the docs were not checked for whether `update` replaces or merges metadata.

### 3. Setting the index knobs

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

Learning prototype. Not run by the content team — you will run and verify it in the lab.

Adapted from the [configure](https://docs.trychroma.com/docs/collections/configure) page, with the `embedding_function=OpenAIEmbeddingFunction(...)` line removed because it needs an OpenAI key. `configuration={"hnsw": {...}}` is where index settings go at creation. `"space": "cosine"` replaces the default `l2`. `"ef_construction": 200` doubles the default of 100. `ef_search` and `max_neighbors` go in the same dictionary. With four records this cannot show a trade-off: that needs example 4.

**What this prototype does not do.**

- It keeps nothing. Use `chromadb.PersistentClient(path="...")` to keep the data between runs. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))
- It has no error handling, and nothing checks that an `update` found its id.
- With four records it cannot show the speed-against-accuracy trade-off. To see it you must measure it (team advice): build a few hundred synthetic vectors, compute the exact ranking by brute force, compare the index's results with it to get recall, then change `ef_search` and measure again. At very small sizes the effect may be invisible. If your numbers show no difference, report that honestly. Example 4 does this.

### 4. Measure recall against exact search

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

Learning prototype. Not run by the content team — you will run and verify it in the lab.

This is the course's own code, not a docs sample. `exact` is the ground truth: every query against all 5,000 vectors. `ef_search` is set at creation, one collection per value. Batches of 250 follow the single-node guide. ([single-node](https://docs.trychroma.com/guides/performance/single-node.md)) `query_embeddings=` passes your own vectors, so Chroma's model is not used. `res["ids"]` is nested, one inner list per query, so zipping it with `exact` pairs each query with its truth. Recall@10 is the share of the true top 10 returned.

Expect the trend: higher `ef_search`, higher recall, slower. At this size recall may already be 1.0 everywhere, or `ef_search=10` may be rejected or behave oddly. Report whatever you see. Random Gaussian vectors are not like real text embeddings, so repeat with your own before trusting a number.

### 5. Does a rare filter return fewer than `n_results`?

Run after example 4 in the same file (it reuses `data`, `queries` and `ids`).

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

Learning prototype. Not run by the content team — you will run and verify it in the lab.

Only 5 records are "rare", so a correct search returns at most 5. If you see fewer than 5, the filter was applied after a limited index search, as pgvector documents for its own indexes. ([pgvector](https://github.com/pgvector/pgvector)) If you see 5, Chroma did not lose them in this run; one run is weak evidence, so try other queries. The last line tests a reading the docs do not state: whether `get()` with no arguments returns every record. The docs show the call but do not say what it returns.

### 6. Tenant filter enforced in server code

```python
def search_for_user(collection, user_id, question, k=5, extra_where=None):
    if not user_id:                      # never fall back to "no filter"
        raise ValueError("user_id is required")
    tenant_filter = {"tenant_id": user_id}
    where = tenant_filter if extra_where is None else {"$and": [tenant_filter, extra_where]}
    res = collection.query(query_texts=[question], n_results=k, where=where)
    return list(zip(res["ids"][0], res["documents"][0]))

# Seed a separate collection: records in "policies" have no tenant_id.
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

Learning prototype. Not run by the content team — you will run and verify it in the lab.

This is team advice, not a docs sample. It assumes each record was stored with `{"tenant_id": ...}` metadata and an id that starts with the tenant name. The seed step does that. Without it the loop would have no rows to check and would pass while testing nothing, hence the first `assert`. The tenant value must come from your authenticated session in server code. `$and` is documented. ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)) The loop belongs in your test suite.

### 7. Hybrid search, for reading only

Chroma Cloud (needs a Cloud account; the docs fetch returned it with comments removed):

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

Learning prototype, for reading only. This is a read-only sample that needs a Chroma Cloud account and is not part of the lab. Not run by the content team.

Qdrant (formatting may have been condensed by the docs fetch):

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

Learning prototype, for reading only. This is a read-only sample from another product (Qdrant), shown for illustration, and is not part of the lab. Not run by the content team.

Read both the same way: two sub-rankings, dense and sparse, are fetched, then fused by RRF. In the Chroma sample, both `Knn` ranks set `return_rank=True` (required for RRF), `weights` favour dense 0.7 to sparse 0.3, and `k` is 60, which is also the default. Samples: [Chroma hybrid](https://docs.trychroma.com/cloud/search-api/hybrid-search.md), [Qdrant hybrid](https://qdrant.tech/documentation/concepts/hybrid-queries/).

---

## In real agent code

The skeleton stays the same in production: upsert, query with a filter, update, delete. What changes is what surrounds it.

- **Persistent storage.** A real service uses `PersistentClient` or a hosted database, never the in-memory client. ([clients](https://docs.trychroma.com/docs/run-chroma/clients))
- **Keep the index in step with the source documents.** When a policy is rewritten, upsert its records with the same ids. When a document is withdrawn, delete its records. Stable ids make this possible. Without it, search keeps returning text that is no longer true. The exercise has you write exactly this `sync` function.
- **Filters carry real rules:** which department, which year, which documents a user may see. Plan the metadata fields before indexing, because a filter can only use fields that were stored. Project 3 (the Enterprise Knowledge Agent) uses filters of this kind to decide which documents a search may touch.
- **Tune by measuring.** Pick the lowest `ef_search` that meets your recall target and latency budget on your own data. Build-time settings are expensive to change later.
- **One embedding model per collection.** Record its name beside the collection. A hosted embedding model makes every upsert and query a paid call and needs a key in an environment variable (`OPENAI_API_KEY` in the docs' example). The default setup has no API cost. ([configure](https://docs.trychroma.com/docs/collections/configure), [embedding-functions](https://docs.trychroma.com/docs/embeddings/embedding-functions))
- **Treat `delete(where=...)` as a risky action.** If an agent can call it, put it behind the kind of approval you will build in module 10.
- **Counts and pages.** Use the returned list length, never `n_results`. Page large reads with `limit` and `offset`.

---

## Limits and alternatives

**Limits**

- Approximate search can miss results silently. You find out only by measuring against exact search. ([pgvector](https://github.com/pgvector/pgvector))
- A filter can leave fewer results than you asked for. Documented for pgvector, unverified for Chroma. Test it.
- Strict filters can break graph connectivity and drop recall (Qdrant). ([qdrant filtering](https://qdrant.tech/articles/vector-search-filtering/))
- Delete cannot be undone. `update` fails quietly on a missing id. ([delete-data](https://docs.trychroma.com/docs/collections/delete-data), [update-data](https://docs.trychroma.com/docs/collections/update-data))
- HNSW deletes may not free graph space (hnswlib hides, FAISS cannot remove). Chroma's behaviour is undocumented. Plan a rebuild.
- Some settings are fixed early: Chroma's `space`, `ef_construction` and `max_neighbors` are not documented as changeable; Qdrant's `shard_number` is fixed at creation; Chroma's SPANN configuration is ignored.
- Quantization adds an approximation error. Use rescoring and measure recall.
- Memory is the first wall on a single node. Past the sizing rule, latency spikes as the OS swaps.
- Distributed Chroma has no documented consistency model. No backup procedure was verified.
- Benchmarks do not transfer: ann-benchmarks uses public datasets with k = 10 and does not state hardware.
- Chroma's API is still moving. Re-check configuration names against the docs for your version.

**The trade-off in one table**

| Choice | You gain | You give up | Source |
|---|---|---|---|
| Exact search (no index) | Perfect recall | Speed | [pgvector](https://github.com/pgvector/pgvector) |
| Approximate search (index) | Speed | Some recall | [pgvector](https://github.com/pgvector/pgvector) |
| Higher `ef_search` | Recall | Query speed | [configure](https://docs.trychroma.com/docs/collections/configure) |
| Higher `ef_construction` | Index quality | Memory and build time | [configure](https://docs.trychroma.com/docs/collections/configure) |
| Higher `max_neighbors` | Recall | Memory and build time | [configure](https://docs.trychroma.com/docs/collections/configure) |

**Alternatives**

- **Exact search, no index.** pgvector does this by default until you add an index. Qdrant's `full_scan_threshold` is the size below which a full scan is preferred. ([pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/))
- **A different index type.** IVFFlat builds faster and uses less memory than HNSW but has lower query performance. See "Other index families".
- **A different database.** pgvector and Qdrant were used here as concept sources. Their versions were not checked, and no neutral comparison source was found, so this lesson does not rank them.

**When not to use a vector database or an index**

- The collection is small. Exact search has perfect recall, and other products prefer a full scan below a size threshold. The sources give no number for "small" in Chroma, so measure. ([pgvector](https://github.com/pgvector/pgvector), [qdrant](https://qdrant.tech/documentation/concepts/indexing/))
- You need a guarantee that the true nearest records are always returned. Approximate search gives none.
- The question is a plain lookup by id or by metadata. Use `get`, or an ordinary database. ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get))

---

## Common mistakes

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | Collection empty on every start | In-memory `Client()` | `PersistentClient(path="...")` ([clients](https://docs.trychroma.com/docs/run-chroma/clients)) |
| 2 | Same documents added again on every run | `add` in a repeating script | `get_or_create_collection` plus `upsert` ([getting-started](https://docs.trychroma.com/docs/overview/getting-started)) |
| 3 | Loop over `results["ids"]` runs once and prints a whole list | Reading a nested `query` result as flat | Use `results["ids"][0]`. `get` is flat ([query-and-get](https://docs.trychroma.com/docs/querying-collections/query-and-get)) |
| 4 | "Best" result is plainly the worst, or thresholds behave oddly | Assuming "larger is closer" from 8.3 | All three Chroma spaces are distances, smaller is closer (a reading: confirm with an exact-text query), and write the rule beside the code ([configure](https://docs.trychroma.com/docs/collections/configure)) |
| 5 | No failure shown, but a later `get` returns nothing | `update` on an id that does not exist; the error is only logged | `upsert` when a record may be new; confirm with `get(ids=[...])` ([update-data](https://docs.trychroma.com/docs/collections/update-data)) |
| 6 | Far more records vanish than intended; no undo | `delete(where=...)` with a broad filter | Run `get(where=...)` with the same filter first and read the ids; rehearse on a throwaway collection ([delete-data](https://docs.trychroma.com/docs/collections/delete-data)) |
| 7 | Old and new versions of a rewritten document both stored | Random or changing ids | Build ids from source document and chunk number, such as `policy-12#chunk-3` |
| 8 | A filter returns nothing, or `$nin` returns unexpected records | Field never stored; `$nin` also returns records with the key absent | Store planned fields on every record ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)) |
| 9 | Error on upsert with array metadata | Empty array, nested array, or mixed types | One type per array; prefer scalars ([metadata-filtering](https://docs.trychroma.com/docs/querying-collections/metadata-filtering)) |
| 10 | Dimension exception, or no exception and nonsense rankings | Mixed embedding models in one collection | One model per collection; new model means new collection and re-embed ([update-data](https://docs.trychroma.com/docs/collections/update-data)) |
| 11 | "The search is correct" with no number behind it | Assuming the index returns the true nearest records | Compare with exact brute force, report recall, tune `ef_search` ([pgvector](https://github.com/pgvector/pgvector), [configure](https://docs.trychroma.com/docs/collections/configure)) |
| 12 | Code crashes indexing the fifth result | Expecting exactly `n_results` from a filtered search | Use the length of the returned list; test with a rare filter (example 5) |
| 13 | Tenant A's test returns a tenant B id, or a path has no `where` | Tenant filter from the request, or forgotten | Build the filter in server code from the authenticated user, refuse no user, keep the leak test ([cookbook](https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/)) |
| 14 | In Qdrant, filtered queries are slow or recall is poor | Payload index created after loading; filter-aware edges need it at HNSW build time | Create payload indexes before ingestion, only for filtered fields ([qdrant](https://qdrant.tech/documentation/concepts/indexing/)) |
| 15 | Poor recall after loading data later in pgvector | IVFFlat built on an empty table (it needs training data) | Build IVFFlat after loading; HNSW needs no training ([pgvector](https://github.com/pgvector/pgvector)) |
| 16 | Memory drops and recall quietly drops too | Quantizing with no rescoring and no recall check | Turn on rescoring (Qdrant `rescore`, `oversampling`; pgvector: fetch about 20, re-rank), then compare with exact ([qdrant quantization](https://qdrant.tech/documentation/manage-data/quantization/)) |
| 17 | Latency spikes as the collection grows, no code change | Sizing by vector count, not memory; the OS is swapping | Apply the sizing rule, keep 1 GB for the OS ([single-node](https://docs.trychroma.com/guides/performance/single-node.md)) |
| 18 | "We are at 0.98 recall" and nothing else | A single number from one benchmark | Report recall@k with p50, p95, p99 and QPS on your data; for pgvector compare with an exact scan |

---

## Check yourself

Answer each in your own words, without looking back. Write your answers down. Vague answers will be challenged.

1. **The two calls.** You `upsert` four ids, four texts and four metadata dictionaries, then `query` with one question, `n_results=2` and a `where` filter. Describe every step inside each call. Say where the embedding model is used, where the index is used, and what the result looks like, including why you write `results["ids"][0]`.
2. **Keeping in step.** One source document was rewritten and another withdrawn. Which operations bring the collection up to date, and why do stable ids matter? What do `update` and `upsert` each do when the id does not exist? What do you do before a `delete(where=...)`?
3. **"Fast and still correct".** A colleague says: "We added an index, so search is fast and still correct." What is wrong with that sentence? Explain exact against approximate search, define recall, name the three HNSW settings and what each costs when raised, and say how you would prove the real recall of your own collection.
4. **Inside HNSW.** Using the motorway analogy and then without it, walk through an insert and a search: the random top layer, the greedy descent, the candidate list, the links. What do `max_neighbors`, `ef_construction` and `ef_search` change? Roughly how much memory do 1 million 1024-dimension vectors need at M = 16? What happens to deleted entries in hnswlib, in FAISS, and (what is unknown) in Chroma?
5. **Fewer than asked.** A filtered search returns 4 results when you asked for 10. Explain post-filtering, pre-filtering and filter-aware traversal. Give pgvector's 10%-match example, name two of its remedies, and say how you would test Chroma.
6. **A bigger design.** Your company serves 500 customers from one Chroma collection and has 100 million vectors in total. How do you isolate tenants and prove no leak? Which index family or compression would you consider, and why? What do you measure before choosing a product? What do you do when the embedding model changes?

---

## Where the lab and quiz point

These rows refer to the old section numbers used in lab.md and quiz.md.

The lab was written against the original lesson's numbered sections. This table maps each old reference to its heading in this version.

| Old reference (lab line) | What it meant in the original | Heading in this version |
|---|---|---|
| "section 3.9" (lab lines 406, 473) | How HNSW works inside: layers, greedy descent, candidate list | "How an index like HNSW works" (the step-by-step picture) |
| "sections 3.9 and 3.10" (lab line 515) | HNSW memory arithmetic, and IVF, quantization and the other index families | "Scale and operations" (memory is the first wall) and "Other index families" |
| "section 3.11" (lab line 523) | Filtered search strategies: post-filtering, pre-filtering, pgvector's 10% example | "Filters and metadata" (How a filter meets the index) and "Filtered search in depth" |
| "section 3.10" (lab line 640) | Quantization and rescoring | "Other index families" (Compression: quantization) |
| "section 6" (lab line 711) | Real-world use: reporting recall with latency percentiles | "Measuring recall and latency" |
| "section 6" (lab line 747) | Real-world use: embedding-model migration | "Changing the embedding model" |
| Quiz A11 "the lesson's summary" | The step-by-step HNSW picture | "How an index like HNSW works" (the team's summary) |
| Check-yourself Q1 "every step" | The step-by-step walk through write and search | "Writing: add, upsert, update, delete" and "Reading: query and get" (Searching, step by step) |

---

## Sources and what could not be verified

### Source list

All taken from this topic's `resources.md`.

- Chroma: Getting started, https://docs.trychroma.com/docs/overview/getting-started
- Chroma: Clients, https://docs.trychroma.com/docs/run-chroma/clients
- Chroma: Embedding functions, https://docs.trychroma.com/docs/embeddings/embedding-functions
- Chroma: Query and get, https://docs.trychroma.com/docs/querying-collections/query-and-get
- Chroma: Metadata filtering, https://docs.trychroma.com/docs/querying-collections/metadata-filtering
- Chroma: Full-text search, https://docs.trychroma.com/docs/querying-collections/full-text-search.md
- Chroma: Update data, https://docs.trychroma.com/docs/collections/update-data
- Chroma: Delete data, https://docs.trychroma.com/docs/collections/delete-data
- Chroma: Configure a collection, https://docs.trychroma.com/docs/collections/configure
- Chroma: Architecture overview and distributed, https://docs.trychroma.com/reference/architecture/overview.md , https://docs.trychroma.com/reference/architecture/distributed.md
- Chroma: Single-node performance, https://docs.trychroma.com/guides/performance/single-node.md
- Chroma Cloud: Quotas and limits, https://docs.trychroma.com/cloud/quotas-limits.md
- Chroma Cloud: Hybrid search, https://docs.trychroma.com/cloud/search-api/hybrid-search.md
- Chroma Cookbook: Multi-tenancy (community, older), https://cookbook.chromadb.dev/strategies/multi-tenancy/naive-multi-tenancy/
- Chroma CLI copy and collection forking (titles only, pages not opened), https://docs.trychroma.com/docs/cli/copy.md , https://docs.trychroma.com/cloud/features/collection-forking.md
- chromadb on PyPI, https://pypi.org/project/chromadb/
- pgvector README, https://github.com/pgvector/pgvector (a different product, a concept source; version not checked)
- Qdrant: Indexing, https://qdrant.tech/documentation/concepts/indexing/ (concept source; version not checked; first part read in full, the rest skimmed)
- Qdrant: Quantization, https://qdrant.tech/documentation/manage-data/quantization/
- Qdrant: Filtering in vector search, https://qdrant.tech/articles/vector-search-filtering/
- Qdrant: Multiple partitions, https://qdrant.tech/documentation/guides/multiple-partitions/
- Qdrant: Storage, https://qdrant.tech/documentation/concepts/storage/
- Qdrant: Distributed deployment, https://qdrant.tech/documentation/scaling/distributed_deployment/
- Qdrant: Consistency guarantees, https://qdrant.tech/documentation/scaling/consistency-guarantees/
- Qdrant: Hybrid queries, https://qdrant.tech/documentation/concepts/hybrid-queries/
- HNSW paper abstract, https://arxiv.org/abs/1603.09320
- hnswlib: ALGO_PARAMS and README, https://github.com/nmslib/hnswlib/blob/master/ALGO_PARAMS.md , https://github.com/nmslib/hnswlib
- FAISS: Guidelines to choose an index, https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index
- DiskANN abstract (Microsoft Research), https://www.microsoft.com/en-us/research/publication/diskann-fast-accurate-billion-point-nearest-neighbor-search-on-a-single-node/
- ann-benchmarks, https://ann-benchmarks.com/

### Docs' wording, summary, or inference

- **The docs' own words (quoted):** the pgvector, Qdrant, hnswlib, FAISS, Chroma and HNSW-abstract phrases in quotation marks.
- **Course wording, not quotes:** the definitions of recall, index, node, proximity graph (beyond the abstract), scalar, percentile, tenant and payload index. The Established / Emerging label is the course's reading; the docs state no label.
- **Inference from formulas plus one example:** "smaller is closer" in all three Chroma spaces. The configure page does not say it in words. Confirm by running.
- **Naming correspondence:** Chroma's `max_neighbors`, `ef_construction`, `ef_search` against hnswlib's `M`, `ef_construction`, `ef`. Neither page says they are identical.
- **The team's summary, not read from the paper body:** the four-step HNSW insert and search picture, and the opening layered-descent diagram, which is a simplified version of it. The abstract confirms layers, random level and logarithmic scaling. The paper body and the DiskANN full paper were not read.
- **Our arithmetic:** the 4,224 bytes per vector, 4.2 GB per million, 3.9 million in 16 GB, the IVF K and training ranges, the quantization byte examples, the 40 x 10% = 4 example, the distance values in "Distance and similarity", the 42.24 GB and 7.8 million sizing example, and the percentile example.
- **Team advice, not from the docs:** the id pattern `<doc>#chunk-<n>`; plan metadata before indexing and filter on simple scalars; preview `get(where=...)` before a delete; one model per collection and recording the model name; the periodic rebuild by re-ingesting; the tenant-filter-in-server-code rule and leak test; the embedding-migration steps; the "which to reach for" index ordering; the starting guesses for choosing a product; reporting recall@k with p50, p95 and p99 and QPS; tuning `ef_search` by measurement; putting `delete(where=...)` behind approval. The "team's reading" that RRF can combine different score scales because it uses ranks. Also team reasoning: that documents do not fit in a context window and change; why rescoring works (the cheap ranking is only slightly wrong about order, so true neighbours sit in a larger pool); and that without a cap a rare filter would scan everything.
- **Older or unverified-in-current-form material:** the Chroma Cookbook strategies (older community content; calls may have changed). The Chroma Cloud Search API and multi-tenancy and sizing guidance are Emerging; numbers and defaults come from the docs on the date this lesson was first written, so re-check them. The two hybrid samples came from a docs fetch that may have removed comments or condensed formatting.
- **Code provenance:** examples 1 and 2 are assembled from docs snippets with our own data. Example 3 is the docs sample with one line removed. Examples 4, 5 and 6 are our own code. Example 7 is the docs samples, for reading only. None was run.

### Not verified in the sources: check in the lab before relying on it

- The direction of `distances` for each `space` (lab step 3).
- Whether `where` runs before or after the HNSW search in Chroma, and whether a filtered query can return fewer than `n_results` (example 5; lab step 9).
- Whether each upsert updates the HNSW index incrementally, and when a new record becomes searchable.
- Chroma's delete behaviour inside HNSW (hidden or removed).
- Chroma's auth and access-control features, `collection.count()` and other utility methods (none opened, none used), backups, and the consistency model and delay for distributed writes.
- Whether `get()` with no `ids` or `where` returns every record (lab step 1b). The docs show `get()` and `get(limit=100, offset=0)` but do not describe the behaviour.
- Whether `get_or_create_collection(configuration=...)` on an existing collection applies, ignores or rejects a different configuration. Use a fresh name or path.
- Whether `space`, `ef_construction` and `max_neighbors` can be changed after creation, and the exact signature of `.modify`.
- Whether Chroma supports a "not equal" filter operator (the page does not list one).
- Whether `update` with `metadatas` replaces or merges the metadata dictionary. Example 2 passes the full dictionary, so it works either way.
- Whether `create_collection` raises if the collection already exists. With the in-memory client each run starts empty, so it does not arise here.
- Whether `#` is accepted in ids.
- Whether local Chroma supports the Search API shown for Chroma Cloud. Qdrant's sparse-vector configuration and snapshots, and pgvector row-level security, were not read or covered. The exact Qdrant read-consistency client parameter name was not seen.
- Pages read only in part: Qdrant Indexing (first part in full, rest skimmed); Qdrant quantization (to character 100,000 of 108,763); Qdrant hybrid-queries (to 100,000 of 120,977).
- Any neutral product-comparison source, and any source on embedding-model migration steps. Both sections are judgement.
- The 8.3 lesson uses Voyage AI and `sentence-transformers` models. This lesson uses Chroma's default model (all-MiniLM-L6-v2). The examples are not aligned to one model across the two topics. The P3 wording follows the 8.3 lesson.
- Versions: chromadb 1.5.9 (released May 5, 2026, checked 2026-11-25; PyPI "latest" may have moved). Docs pages carry no separate API version. pgvector and Qdrant versions were not checked.
