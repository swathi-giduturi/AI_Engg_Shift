# 8.4 Rubric — grade your own exercise

Use this on your `kbsync.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_sync.py` runs to the end and every non-INFO line starts with `PASS` | Run it |
| M2 | Records are written with `upsert`. No `add`. No `update` for records that may be new | Search your file |
| M3 | Ids follow `<doc id>#chunk-<n>` and are the same on every run | Check "second sync changes nothing" |
| M4 | Stale records are found by reading the collection with `get` (using `limit` and `offset`), not from a variable kept in the program | Read `sync` and your stored-ids helper |
| M5 | Both a withdrawn document and a removed paragraph are deleted | Check "after real sync only V2 records remain" |
| M6 | Delete uses an explicit list of ids | Read the `delete` call |
| M7 | `dry_run=True` changes nothing and still returns the ids | The two dry-run checks |
| M8 | Empty `docs` raises `ValueError` before any change | The "empty docs refused" check |
| M9 | `search` builds `where` from the optional arguments: one clause bare, two in `$and`, none passes no `where` | Read the filter code; run with no filter |
| M10 | `search` reads the nested result with `[0]` and never indexes by `k` | Read the return line |
| M11 | `recall_at_k` computes exact top k by Euclidean distance with numpy and uses only `collection.query` | The two stub checks |
| M12 | No key, no network call, no real data anywhere in the file | Read your imports |
| M13 | (Part B, added 2026-11, deepening) `check_index.py` runs to the end and every line starts with `PASS` | Run it |
| M14 | (Part B) `post_filter` slices the nearest `window` rows first and then filters; `pre_filter` filters first and then slices; neither raises when fewer than `k` rows exist | Read the two functions; the first checker lines |
| M15 | (Part B) `iterative_post_filter` never exceeds `max_window`, stops at `k` rows, and returns the final window | The cap and rare-tag checks |
| M16 | (Part B) `build_where` raises `ValueError` for an empty or `None` user and never returns an empty filter | The two refusal checks |
| M17 | (Part B) `latency_report` uses nearest rank with `p * n / 100` computed in that order and reports p50, p95 and p99 | The two report checks |
| M18 | (Part B) `notes2.md` answers all four questions | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Idempotence | Running `sync` any number of times with the same input leaves the same ids, texts and metadata |
| Q2 | Preview before destroy | The list of ids to delete is computed once, returned, and is exactly what gets deleted |
| Q3 | Return value | `sync` returns the dictionary with all three keys, and the numbers match what happened |
| Q4 | Paging | The stored-ids helper loops until a page comes back empty and does not assume a size |
| Q5 | Filter code | Filter building is in one place, has no empty `where`, and no one-item `$and` |
| Q6 | Result shape | The returned rows are plain dictionaries with exactly the five keys; the nesting is dealt with in one place |
| Q7 | Small `k` edge | You found out what happens when `k` exceeds the matches in your Chroma version and handled it or noted it |
| Q8 | Separation | `embed`, chunk splitting, id building and the Chroma calls are separate small functions or clearly separate blocks |
| Q9 | Honest notes | `notes.md` answers all three questions and reports your real recall number, even if it is 1.0 |
| Q10 | Comments | Where you rely on a fact the lesson marked as unverified (distance direction, `k` above the match count), a comment says how you tested it |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo lab steps 3, 5 and 8 before moving on.

**Part B quality items (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 10.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Post against pre | Your two filter functions differ only in the order of "filter" and "take the nearest", and `notes2.md` can say what each costs on a large collection |
| Q12 | Honest failure to fill `k` | A short result is returned as a short list, not padded, not raised, and the caller can see the final window used |
| Q13 | Tenant guard | The empty-user case is refused at the top of `build_where`, and you can name the leak test you would keep |
| Q14 | Sizing | Both formulas are one clear line each, `notes2.md` says why the two numbers differ, and says what you would still measure |
| Q15 | Reporting | `latency_report` is correct on both checker lists and `notes2.md` names the tail a mean hides |

**Reading your Part B score:** 9 to 10 with all of M13 to M18 is strong. 6 to 8: fix the zeros and re-run `check_index.py`. 5 or below: redo lab steps 11 to 16.

---

## 3. Gaps to look for

Write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the collection created inside `sync` or `search`? It should be passed in, so the functions can be tested with a throwaway collection or a stub.
- Does `sync` remember what it wrote last time in a Python variable or a file outside the database? A new process would then not know the truth. The database should be the source of what is stored.
- Is the embedding step welded to the Chroma call? If you changed the embedding model, would you notice that the old vectors no longer match? (Not required in this exercise, but name the risk: one embedding model per collection.)
- Does the metadata schema (`department`, `year`) get planned in one place, or is it repeated in several functions?
- Does `recall_at_k` assume the collection uses `l2`? Say so in a comment, or the result is silently meaningless for another space.

**Added architecture gaps (added 2026-11, deepening)**

- Does any code path assume the filter and the index search happen in one fixed order for every product? The lesson says Chroma's order is not documented, pgvector post-filters, and Qdrant filters during the graph walk. Where would a database change break your assumption, and where is the test that would notice?
- Is there a single place that turns "who is asking" into a tenant filter, or is the `where` built in several functions? One place can be tested; five cannot.
- Does your design say which deployment mode it targets (embedded, single node, distributed) and what changes at the next one (SPANN replaces the HNSW knobs; sharding and replication appear)?
- Is there a plan for a model change (a new collection beside the old, an alias in code, a fixed evaluation set), or would you re-embed in place?
- Does the sizing work say what happens when memory runs out (latency spikes from swapping) and where you would alarm on it?

### Code

- `add` in a script that runs more than once.
- `update` used where the id may be new.
- Result read without `[0]`, or `zip` over the outer lists.
- A loop to `k` that raises `IndexError` when fewer results come back.
- `where={}` or a one-item `$and` passed when no filter was asked for.
- Stale ids computed after the upsert from the new total, or computed by comparing counts instead of ids.
- Paging that stops after the first page, or never stops because the offset is not advanced.
- The dry-run path that still upserts or deletes.
- `ValueError` raised after the delete has already started.
- Comparing distances by sorting without a tested rule for which way they read.

**Added code gaps (added 2026-11, deepening)**

- Filtering inside the slice (filter all rows, then slice) in `post_filter`, which silently turns it into pre-filtering and hides the problem you are meant to see.
- A widening loop with no cap, or a cap that is checked after the widening so the window can overshoot `max_window`.
- `build_where` returning `{}` or `None` for an empty user instead of raising.
- A percentile computed as `p / 100 * n`: floating-point rounding can move the rank by one.
- Sorting with an unstable sort or not breaking ties, so the exact lists change between runs.
- Returning numpy integers where plain ints were asked for, which breaks JSON output later.

### Security

- `delete(where=...)` with a filter built from input you did not check. A wrong or broad filter removes many records and cannot be undone.
- No guard against an empty input deleting everything.
- No log line or return value that records which ids were deleted. After a mistake you would not know what was lost.
- Any secret in the file. (This exercise needs none. If you used an API key to try a hosted embedding model, it must come from an environment variable only.)
- Metadata filters used as an access rule: a filter is only as good as the metadata stored on each record. Is every record stored with `department` and `year`? A record without the key can slip through filters such as `$nin`.
- An agent that could call `sync(allow_empty=True)` or a where-delete without approval. Name the control you would add (an approval step, as in module 10).

**Added security gaps (added 2026-11, deepening)**

- A tenant id taken from a request field, a header the client controls, or a default value, instead of the authenticated session.
- No test that tenant A's query never returns tenant B's ids, and no test that an empty user is refused. The cookbook warns that messing up the filtering can leak data across users.
- A metadata-filter design chosen for convenience with no note that it is the cheapest approach and the one where one forgotten `where` leaks data.
- Quantized or compressed vectors stored with no rescoring and no recall check, so retrieval quality fell and nobody noticed.
- Claims about Chroma access control, backups or consistency that the sources do not make. The lesson marks them as not verified.

### Performance

- Embedding every paragraph on every run even when nothing changed. Here it is cheap, but with a paid embedding model it costs money on each call. How would you skip unchanged paragraphs?
- Reading the whole collection into memory in one `get()` with no `limit`.
- One `upsert` call per record instead of one per batch.
- A `k` much larger than needed, or `n_results` left at its default of 10 when you need 3.
- Judging an index's speed from 200 vectors. At that size an exact scan may be as fast, and the trade-off may not show. Say what size you would test at.
- Computing exact search for every query in `recall_at_k` with a Python loop over rows instead of a numpy operation.

**Added performance gaps (added 2026-11, deepening)**

- Reporting a mean latency, or recall with no k, no percentiles and no queries per second.
- Judging an index from a public benchmark without measuring on your own data and hardware.
- Sizing by vector count instead of by memory, with no allowance for the OS or the metadata.
- A window that doubles with no memory budget, so one rare filter scans the whole collection.
- Choosing a large `ef_search` "to be safe" without measuring how much recall it buys per millisecond.
- Ingesting one record at a time, or in batches far outside the 50 to 250 range the single-node guide suggests.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_sync.py` (and `check_index.py` for Part B).
2. Pick your two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
