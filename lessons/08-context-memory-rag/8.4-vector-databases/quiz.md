# 8.4 Quiz — vector databases: indexing, filters, updates

17 questions, easy to hard (Q1 to Q10 are the original set, Q11 to Q17 were added 2026-11, deepening). Answer on paper first, then check the answers at the end.

---

**Q1 (easy).** What is the difference between `chromadb.Client()` and `chromadb.PersistentClient(path="...")`?

**Q2 (easy).** You call `query` with one query text and `n_results=3`. What is the type of `results["ids"]`, and how do you get the ids for your query?

**Q3 (easy).** A script that indexes documents runs every morning. Which write call should it use, and why not `add`?

**Q4.** What is the difference between `update` and `upsert` when the id does not exist?

**Q5.** Write the `where` filter for "department is hr AND year is at least 2024".

**Q6.** The Chroma query-and-get page does not say whether a lower or higher `distances` value means more similar. How do you find out for your collection?

**Q7.** Your colleague runs `collection.delete(where={"year": {"$lte": 2023}})` on the real collection. What should have happened first, and why?

**Q8.** What is recall, and why can an approximate search have recall below 1.0 without raising any error?

**Q9.** Name the three Chroma HNSW settings that move the speed-against-accuracy trade-off, and say what raising each one gives and costs.

**Q10 (hard).** You tested your collection with a filter that matches very few records and ask for `n_results=10`. In which cases would you get fewer than 10 back? What does the lesson say is known about this for Chroma, and what does it say is known for pgvector? What should your code do?

**Added questions (added 2026-11, deepening)**

**Q11.** In an HNSW index, how does a new vector get its top layer, and what does a search do on the upper layers and on the bottom layer?

**Q12.** Using the FAISS guideline, how many bytes does one 1024-dimension vector take in an HNSW index with M = 16, and about how much memory do one million take? What does Chroma's single-node guide say happens when memory is exceeded?

**Q13.** A filter matches 10% of the rows. The index search keeps 40 candidates, then the filter runs. How many matching rows do you expect, and what is this strategy called? Name two of pgvector's remedies and the other two strategies a database can use.

**Q14.** You switch to binary quantization and memory falls about 32 times, but recall drops. What two quantization settings in Qdrant (or what advice from pgvector) win the recall back, and why do they work?

**Q15.** Why does IVFFlat in pgvector need data before you create the index, when HNSW does not? What does `ivfflat.probes` do, and what value gives exact search?

**Q16.** A teammate says: "We are at recall 0.98." List three things you need to be told before you accept that, and say which latency figures to ask for.

**Q17 (hard).** Describe how a hybrid search with Reciprocal Rank Fusion combines a dense ranking and a sparse ranking. Why can it combine rankings whose scores are on different scales? In the Chroma Cloud Search API sample, what must the two `Knn` ranks set, and what is `k` by default?

---

## Answers

**A1.** `Client()` is in memory and the data is lost when the program ends. `PersistentClient(path=...)` stores files on disk and loads them on start; with no path the default is `.chroma`.

**A2.** A list of lists, one inner list per query. For one query you read `results["ids"][0]`. (`get` returns a flat list.)

**A3.** `upsert`, with `get_or_create_collection`. `add` would insert the same documents again on every run; `upsert` updates the record if the id exists and creates it if it does not, so running twice is safe.

**A4.** `update` ignores an unknown id: an error is logged and nothing is created. `upsert` creates the record as `add` would.

**A5.** `{"$and": [{"department": "hr"}, {"year": {"$gte": 2024}}]}`

**A6.** Test it. Query with the exact text of a stored record (or its exact vector) and look at the number it gets. The result depends on the collection's `space` (`l2` is the default; `cosine` and `ip` are the others). In lab step 3 you run this test. For the default `l2` space, expect the exact match to score at or near 0 and expect results to come back with the smallest number first (check this against your own output, because the docs do not say it in words). Write the rule you observed next to your code.

**A7.** Run `collection.get(where=...)` with the same filter, print the matching ids and read them, ideally on a throwaway collection first. The delete cannot be undone, and `$lte` includes the year 2023 itself, so it may remove more than intended. A `where` delete removes every matching record.

**A8.** Recall is the share of the true nearest neighbours that the search returned (true top 10, search returns 9 of them: 0.9). An index lets the search look at only some of the vectors, which "trades some recall for speed". A missed record does not cause an error. The list simply looks complete. You find out only by comparing with an exact brute-force ranking.

**A9.** `ef_construction` (default 100): bigger candidate list while building; better index quality, more memory and build time. `ef_search` (default 100): bigger candidate list while searching; better recall, slower queries. `max_neighbors` (default 16): more connections per node; better recall, more memory and build time.

**A10.** You get fewer than 10 whenever fewer than 10 records match the filter, since there are not enough records to return. A second case is that a filter applied after the index search can leave fewer than requested even when enough matching records exist. pgvector documents that second effect ("queries with filtering can return less results since filtering is applied" after the index is scanned) and offers iterative scans. For Chroma the lesson says this was not verified, so you test it, as in lab step 9. Your code should use the length of the returned list and never assume `n_results`.

**A11.** The top layer is drawn at random with an exponentially decaying probability, so most vectors live only on layer 0 and each layer up has far fewer elements (the paper compares this to a skip list). A search starts at the entry point on the sparsest top layer and moves greedily to whichever neighbour is closest to the query, dropping a layer when no neighbour is closer. On the bottom layer it keeps a candidate list of size `ef_search` and returns the closest `n_results` found. The upper layers make long hops and the bottom layer does the careful local walk. (The step-by-step is the lesson's summary; the paper abstract gives the layers, the random level and the logarithmic scaling.)

**A12.** About 4 x 1024 + 8 x 16 = 4,224 bytes per vector, so about 4.2 GB for one million (arithmetic from the FAISS rule). Chroma's guide says that when memory is exceeded, insert and query latency spike rapidly as the operating system begins swapping.

**A13.** About 4 (40 x 10%). It is **post-filtering**: search first, then drop results that fail the filter, which can leave fewer results than asked for. pgvector's remedies for approximate indexes include a B-tree or multicolumn index for selective filters, partial indexes for few distinct values, partitioning for many distinct values, and iterative scans (any two). The other strategies are **pre-filtering** (filter first, then compare the query with every matching point: exact but can be costly) and **filter-aware traversal** (Qdrant applies the filter during the graph search).

**A14.** Qdrant's `oversampling` (pre-select extra candidates with the quantized index) and `rescore` (re-evaluate the top-k with the original vectors). pgvector's advice for binary quantization is to fetch about 20 candidates and re-rank them with the original vectors. They work because (team reasoning) the cheap ranking is only slightly wrong about the order, so the true neighbours are usually somewhere inside a larger candidate pool, and full-precision distances then put them back in order. The cost is extra full-precision work and keeping the original vectors.

**A15.** IVF clusters the vectors into lists, which needs training data to find the clusters, so pgvector says to create IVFFlat "after the table has some data". HNSW needs no training and can be built on an empty table. `ivfflat.probes` (default 1) is how many of the lists closest to the query are searched; setting it equal to the number of lists gives exact search (and no speed gain).

**A16.** Any three of: the value of k; the latency percentiles (p50, p95 and p99) and queries per second at that recall; the dataset and how the exact ground truth was computed; the hardware; the index settings (for example `ef_search`). A mean latency alone hides a slow tail.

**A17.** Each sub-search (dense and sparse) returns its own ranking. RRF fuses them by rank position, not by raw score, so a document near the top of both lists ends up near the top of the fused list. Because it uses ranks, not scores, the two lists do not need comparable score scales (the lesson marks this as the team's reading of Qdrant's description). In the Chroma Cloud sample both `Knn` ranks must set `return_rank=True` (required for RRF), the collection needs a sparse vector index in its schema, and `Rrf` takes `k` with a default of 60, plus optional `weights` and `normalize` (default False).
