# Review — 8.4 Vector databases: indexing, filters, updates

## Current status (lesson rewritten for teaching quality, 2026-12-02)

- Status: USABLE (items open, no blockers)
- What changed: `lesson.md` was rewritten (mental model first, one idea at a time, source labels kept short and inline, deepening material woven in). The previous lesson is in Git history (commit 1a9ee15). The practice files were not rewritten; the lesson ends with a table that maps the old section and sample names they use to the new headings.
- Review: The second review said REPLACE with no blockers; the final fixes were applied but not re-reviewed. Two independent reviews checked it against the original and the sources; every lost fact they listed was restored.
- Open items: the final fixes need one more check, and `lab.md`, `quiz.md`, `debug.md` and `solution.md` still use the old section names (the mapping table covers them).

### deepening pass, 2026-11-27 (superseded)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 18 run, 6 passed, 0 reported failures before fixes; not run: 10 blocks not run: b01, b04, b09, b12, b14 import chromadb (not installed, nothing installed); b02, b03, b05, b15, b17 are fragments that need objects from earlier parts (chromadb or qdrant_client, the latter also not installed). All 10 passed py_compile. Two more ran with exit 0 and no printed output (b16 function definition, b18 reference indexlab.py module), so no expected output to compare. Step 15 (b10) matched structurally; its expected text uses placeholders. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/code-check.md under "## Deepening run (2026-11-27)". Copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.4/.
- Links checked: https://docs.trychroma.com/guides/performance/single-node.md (matched: N = R * 0.245 for 1024-dim, at least 1 GB for the OS, storage at least RAM plus several GB, tested to about 7 million, latency spike when swapping, 'durably persists each collection to disk', 'written to a log and flushed every N operations', batch size 50 to 250 with a plateau around 150, queries parallel up to vCPU count) | https://qdrant.tech/articles/vector-search-filtering/ (matched: post-filtering and pre-filtering definitions quoted correctly, extra edges 'between points that share a value of an indexed payload field', payload index before ingestion, planner estimates filter cardinality and picks direct scoring or graph search, 'the points that satisfy all of them may not be connected in the graph, and recall drops', ACORN set per query and off by default) | https://github.com/facebookresearch/faiss/wiki/Guidelines-to-choose-an-index (matched: Flat is the only index that guarantees exact results, '(d * 4 + M * 2 * 4) bytes per vector', 'HNSW does not require training and does not support removing vectors from the index', 30*K to 256*K training vectors, K 4*sqrt(N) to 16*sqrt(N), the IVF65536/262144/1048576_HNSW32 ranges, PQM M-byte codes, RaBitQ d/8 + 8 bytes)

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/lesson.md — Section 10 Sources, the 'Added 2026-11 (deepening)' list: Section 6 'Scaling and operations' quotes https://qdrant.tech/documentation/scaling/consistency-guarantees/ for write_consistency_factor, read consistency and write ordering, but that URL is missing from the section 10 source list. resources.md cites it only in fact 62b and does not list it in table 5b. FIX: Add 'Qdrant: Consistency guarantees — https://qdrant.tech/documentation/scaling/consistency-guarantees/' to lesson section 10. Add a row for it to resources.md table 5b.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/lesson.md — Section 6 'Consistency (Qdrant)' bullets: The lesson gives longer verbatim quotes for the read-consistency and write-ordering options (for example 'will query all nodes and return points, which present on all of them') than resources.md fact 62b records. 62b paraphrases those options and quotes only the write_consistency_factor sentences and the default. Quoted text in the lesson should be traceable to resources.md. FIX: Copy the exact quoted strings the lesson uses into resources.md fact 62b. If that cannot be done, change the lesson's quotes to paraphrases that match 62b.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/lab.md — Step 0, item 3 and the 'Why' line: The lab says 'Step 8 uses numpy for the exact search' and 'numpy is only for your own brute-force comparison in step 8'. The deepening Steps 13 and 15 also need numpy, so this text now contradicts the added material. FIX: Change the line to say numpy is used in Steps 8, 13 and 15 (exact search, filter simulation and quantization simulation).
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/exercise.md — Part B (indexlab.py), compared with lab.md Steps 12, 13, 14 and 16: Part B asks for post_filter, pre_filter, an iterative widening loop, a tenant where-builder, the FAISS and Chroma sizing formulas and a nearest-rank percentile. The lab already gives working code for all of these in Steps 12 to 16, so the learner can copy them nearly line for line. That weakens the 'exercise differs from the lab' check for the added material. Part A is fine. FIX: Add one requirement that needs new reasoning beyond the lab. For example, make iterative_post_filter also return how many distance computations it used and add a checker line for it. Or add a function that picks the smallest ef/window meeting meets_target from a list of (setting, recall, p95) rows.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/resources.md — Section 8 'Could not verify', first bullet: The first bullet still says the distance direction is unverified because the 'Chroma distance-function page not opened'. Fact 49 now records a reading that smaller is closer, based on the configure-page formulas plus the 0.0 example. A reader cannot tell which statement is current. FIX: Change the bullet to: 'Distance direction is not stated in words; fact 49 gives a reading from formulas plus one docs example (smaller = closer); confirm by running.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/review.md — Header and 'Notes from the team': The review record is stale. It says round 2 with 6 open items, including a 28-fact count and '8.3 does not exist yet'. It does not reflect the deepening or this round 3 review. FIX: Whoever holds write access should update review.md with the round 3 result and these items. The reviewer cannot write files.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/resources.md by adding to it. Existing facts are unchanged. Everything new is marked "(added 2026-11, deepening)".

I added key facts 31-72 in subsections 1b-1h, setup 2b, reference samples D-F (samples D and E are unrun fetch excerpts with comments removed), resource rows 5b, advice 7b, and could-not-verify items. I did not touch section 4, so chromadb 1.5.9 was not re-checked.

Audit bullets:
- HNSW internals: PARTLY VERIFIED (paper abstract, hnswlib and Chroma parameter definitions; paper body and insert/delete cost not read)
- Other ANN families (IVF, PQ/SQ, DiskANN, flat): VERIFIED
- Filtered search strategies: PARTLY VERIFIED (Qdrant and pgvector documented; Chroma's order not documented)
- Multi-tenancy and access control: PARTLY VERIFIED (access-control features not opened)
- Scaling and operations: PARTLY VERIFIED (Qdrant snapshots and optimize pages failed to fetch; consistency model and Chroma backup not found)
- Hybrid and sparse support: PARTLY VERIFIED (Qdrant sparse config section unread; whether local Chroma supports hybrid is unconfirmed)
- Choosing a product: NOT VERIFIED (no neutral source; the advice is in section 7)
- Benchmarking recall@k, latency percentiles and QPS: PARTLY VERIFIED (ann-benchmarks page read, but it gives no latency percentiles)
- Batch ingestion and embedding migration: PARTLY VERIFIED (batch size verified; migration is advice only)
- Shallow: HNSW internals: PARTLY VERIFIED
- Shallow: filter/index order and update timing: NOT VERIFIED for Chroma
- Shallow: distance direction: PARTLY VERIFIED (inferred from Chroma's formulas and its 0.0-distance example; the docs don't say it outright)
- Shallow: real-world use: PARTLY VERIFIED
- Lesson Builder: Deepened 8.4 lesson.md and cheatsheet.md (/Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/). All eight audit gaps closed from resources.md, each new heading marked "(added 2026-11, deepening)".

Added:
- HNSW internals, with memory arithmetic and delete behaviour.
- IVF, quantization and DiskANN.
- Filtered-search strategies.
- Distance direction (smaller is closer, read from formulas and a docs example).
- Multi-tenancy, scaling and operations, hybrid search, product choice and benchmarking, embedding migration.
- New code Parts 4–6 (recall experiment, rare-filter test, tenant filter), plus mistakes 13–18, prompts 4–6 and new sources.

Corrected the old "not covered" and "not verified" wording.

Still unverified (stated in the lesson):
- HNSW acronym and paper body.
- Chroma filter order and HNSW deletes.
- Backups and distributed consistency.
- Whether local Chroma supports the Search API.

code-check.md and CODE_CHECK.md showed no real defects: 0 failures, and Chroma was not installed on the test machine. Parts 4–6 are untested and written by me.
- Practice Builder: Deepened the 8.4 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/. All edits were additive and each added heading is marked "(added 2026-11, deepening)".

- lab.md: new Steps 11-18. They cover a hand-checkable HNSW toy graph, sizing arithmetic, post- vs pre-filtering, a tenant leak test, binary quantization with rescoring, latency percentiles and an embedding migration. All run offline, with expected output shown.
- exercise.md: Part B, plus a checker (`check_index.py`).
- debug.md: fault D in a second script (`tenant_tool.py`), where the tenant filter is dropped for an empty user.
- solution.md: Part B reference and the fault D answer.
- rubric.md: new must-haves, quality items and gaps under all four headings.
- quiz.md: Q11-Q17.
- interview.md: Q6-Q9, senior level.

Fixes: quiz A6 and the solution's unmeasured 0.8 recall figure; "the brief" wording in lab.md.

- DEPTH_AUDIT.md and CODE_CHECK.md were not read; I used the lesson's own deepening sections and code-check.md. The Grep tool was disabled.
- code-check.md showed no real defects in my files.
- Nothing was run. Recall figures in the quantization step are left for the learner to measure.

## History

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://docs.trychroma.com/docs/collections/configure (matched: l2 default described as squared L2, formulas as 1.0 minus for cosine and ip, ef_construction 100, ef_search 100, max_neighbors 16, SPANN not customisable; the page also names .modify for ef_search, which the lesson says is unrecorded) | https://docs.trychroma.com/docs/collections/update-data (matched: update ignores a missing id with a logged error, upsert creates as add, embeddings recomputed from documents, dimension mismatch raises an exception) | https://github.com/pgvector/pgvector (matched: exact search gives perfect recall, approximate indexes trade recall for speed, HNSW defaults 16/64/40, HNSW vs IVFFlat, filtering applied after the index scan can return fewer results, iterative scans)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/quiz.md — A6: States as fact what happened in the lab: 'the exact match got a number very close to 0 and results came back with the smallest number first, so lower was closer'. lab.md step 3 only gives this as an unrun prediction, and nothing was run. This is an unverified result written as fact. FIX: Reword to 'In the lab you test this. For the default l2 space, expect the exact match to score near 0 (check against your own output) and write down the rule you observed.'
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/resources.md — Key facts 22 and section 8 (and lesson.md Part 3 last bullet, section 10 'Not verified'): The configure page does state that query-time settings can be changed after creation 'using the .modify function', with ef_search, num_threads, batch_size, sync_threshold and resize_factor marked as modifiable. resources.md and the lesson say the call that changes ef_search is not recorded or could not be verified. The page gives no .modify code sample, so the call's exact form is still unverified. FIX: Add to fact 22: the page names `.modify` as the function for these settings but shows no code sample. Update the lesson Part 3 and the unverified list to say this. Do not invent the call's signature.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/lesson.md — Throughout (sections 3.8, 4, 5, 10) and lab.md steps 0 and 3: Learner-facing text refers to 'the brief', 'the content team' and 'team's reading'. A solo learner has no brief and does not know who the team is. Phrases such as 'the brief did not verify' are confusing. FIX: Replace with 'the sources do not say' or 'not verified in the sources for this course'. Keep the 'test it yourself' instruction.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/solution.md — Part 1 notes.md item 3: 'A typical honest answer: recall was 0.8 with weak settings against near 1.0 with defaults' gives a number that was never measured. It may anchor the learner on an invented result. FIX: Mark it explicitly as an illustrative placeholder, not a measured value, or remove the number.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/resources.md — Section 1, fact order: Facts are numbered 27, 28, 29, 30 but listed in the order 27, 29, 30, 28 (the Qdrant fact 28 comes last). Cross-references by number are confusing. FIX: Reorder or renumber the facts.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/review.md — Header: The review record is stale. It says 'Researcher: 28 key facts' and 'whether 8.3's lesson names match, since it doesn't exist yet', but the 8.3 lesson now exists and there are 30 facts. FIX: Update the review record after this round. The reviewer does not write files.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/resources.md. It has 28 key facts, all 8 sections, and Chroma as the teaching database, with pgvector and Qdrant as sources for the trade-off.

Could not verify:
- Distance direction (lower or higher means closer) per Chroma `space`.
- Whether `$ne` is supported in Chroma `where`.
- Which HNSW keys can be changed after creation (only `ef_search` and a few others are stated).
- Chroma's filtered-query behaviour against the index.
- Whether 8.3's lesson names match, since it doesn't exist yet.
- The end of Qdrant's long page (only the remainder was skimmed for HNSW terms).

TOPICS.md has no note naming 8.4.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/lesson.md

Missing from brief (listed in the lesson, not filled from memory): what HNSW stands for and how it works inside; whether lower `distances` means closer; Chroma's filter order and result counts; the call to change `ef_search` after creation; the collection-metadata API; a definition of recall (team wording used).

Unsure: `#` in ids; whether `update` merges or replaces metadata; `create_collection` on an existing name. P3 wording was copied from the 8.3 lesson; JD.md was not opened. 8.3 uses different embedding models from Chroma's default.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.4-vector-databases/: lab.md, exercise.md (with check_sync.py), debug.md, solution.md, rubric.md, quiz.md, interview.md.

Free and offline throughout. No keys needed.

Could not verify, so the lab and exercise are written to test or hedge these:
- distance direction
- Chroma's filter-then-index order and result counts
- `$contains` case sensitivity
- whether `k` above the match count raises an error
- minimum values for the weak HNSW settings
- `get()` paging and `embeddings` without an embedding function

Quiz and interview answers on distance direction and filtered counts follow the lab experiments and say so. None of the code was run. TOPICS.md has no note naming 8.4.
