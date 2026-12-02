# Cheat sheet 8.7: Hybrid search and reranking (+ contextual retrieval)

**What it is:** run dense (embedding) and BM25 search, merge the two ranked lists with Reciprocal Rank Fusion (RRF), then rerank the merged candidates with a cross-encoder; optionally add model-written context to each chunk before indexing.

**Maturity:** BM25 + dense with rank fusion, and cross-encoder reranking = **Established**. Model IDs (e.g. `rerank-3`) = **Emerging**. Contextual retrieval = **Emerging** (vendor evidence only). Labels are the content team's reading; no source states one.

**Code status:** all code is a learning prototype, **not run by the content team**. You verify it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| Dense search | Embedding search; ranks chunks by vector closeness (meaning). |
| BM25 | Lexical ranking function; matches exact words. Adds document-length handling and a saturation function to TF-IDF. |
| Saturation | A word appearing 10 times does not count 10x a word appearing once. |
| Hybrid search | Run dense and BM25 for the same question, combine into one list. |
| Rank fusion | Merge several ranked lists into one. |
| RRF | Rank fusion using only positions: `1 / (rank + k)` per list, summed per chunk. |
| `k` (in RRF) | Constant in the formula. Not the top-k result count. |
| Weighted RRF | Multiplier on one list's score: `weight / (k + rank)`. Azure documents it for vector queries (default 1.0); weighting BM25 is the lesson's extension. |
| Bi-encoder | Embeds question and document separately. |
| Cross-encoder | Reads question and one document together, outputs one score for the pair. |
| Reranker | Takes a query and many documents, returns them ranked by relevance. Rerankers are cross-encoders. |
| Two-stage design | Stage 1 fast and wide (candidates); stage 2 slow and precise (rerank, keep top few). |
| Contextual retrieval | Prepend short chunk-specific context (model-written) to each chunk before indexing. |
| Contextual Embeddings / Contextual BM25 | Embed / BM25-index the `context + chunk` text. |
| Prompt caching | Reuses a repeated prompt part (the whole document) at lower cost; `cache_control` ephemeral, 5 min default. |

## 2. How it works

```mermaid
flowchart TD
    Q[Question] --> D[Dense search]
    Q --> B[BM25 search]
    D --> F[RRF: sum 1/(rank+k), dedupe, sort]
    B --> F
    F -->|candidates e.g. top 20| R[Cross-encoder reranker]
    R -->|final top-k e.g. 5| A[Answer step from 8.5]
```

1. Index time: embed chunks (`input_type="document"`); tokenize chunks and build `BM25Okapi`.
2. Dense search: embed question with `input_type="query"`, get ranked chunk IDs.
3. BM25 search: tokenize query the same way, `get_scores`, sort, drop zero scores.
4. Fuse with RRF; a chunk in both lists appears once with a summed score.
5. Cut to a generous candidate list.
6. Rerank: send question + candidate texts; reranker scores each pair.
7. Cut to final top-k, pass to the answer step.

Order is fixed: merge first, rerank second.

Worked RRF (k=60, ranks from 1): dense `c3,c1,c4`, BM25 `c2,c3` gives fused `c3 (0.03252), c2 (0.01639), c1 (0.01613), c4 (0.01587)`.

Contextual retrieval replaces index steps 1-2: whole doc + chunk -> model writes 50-100 token context -> save to file -> embed and BM25-tokenize `context + chunk`. Query-time steps unchanged. Answer step gets the original chunk, or the context labelled as generated and kept separate; never unlabelled.

## 3. Syntax and commands

```bash
pip install rank-bm25 sentence-transformers numpy   # local route, no API cost (Python 3.10+)
pip install -U voyageai                              # optional hosted route, needs VOYAGE_API_KEY
pip install -U anthropic                             # contextual retrieval, needs ANTHROPIC_API_KEY
```

BM25 (same `tokenize` for chunks and query):
```python
def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())
bm25 = BM25Okapi([tokenize(chunks[c]) for c in chunk_ids])
scores = bm25.get_scores(tokenize(query))
order = np.argsort(scores)[::-1][:n]
return [chunk_ids[i] for i in order if scores[i] > 0]
```

RRF:
```python
def rrf(ranked_lists, k=60):
    scores = {}
    for ranked in ranked_lists:
        for rank, chunk_id in enumerate(ranked, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)
```

Local cross-encoder (map `corpus_id` back through the list you sent):
```python
reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")
ranks = reranker.rank(query, passages)
ranks = sorted(ranks, key=lambda r: r["score"], reverse=True)
return [candidate_ids[r["corpus_id"]] for r in ranks[:top_k]]
```

Hosted Voyage reranker (results have `index`, `document`, `relevance_score`; response has `total_tokens`):
```python
vo = voyageai.Client()   # reads VOYAGE_API_KEY
reranking = vo.rerank(query, passages, model="rerank-3", top_k=top_k)
return [candidate_ids[r.index] for r in reranking.results]
```

Contextual retrieval (cache the document block; save contexts to `contexts.json`):
```python
client = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY
MODEL_NAME = "claude-haiku-5-5"
{"type": "text", "text": DOC_PROMPT.format(doc_content=doc),
 "cache_control": {"type": "ephemeral"}},
resp.usage.cache_read_input_tokens   # 0 (with creation 0) = not cached
```

Measurement harness (four rows, same `FINAL_K`, wider `CANDIDATES`):
```python
FINAL_K = 5; CANDIDATES = 20
"hybrid + rerank": lambda q: rerank(q, hybrid(q), FINAL_K)
```

Golden dataset fields (from 8.6): `question`, `relevant_chunk_ids`, `reference_answer`, `answerable`. Use your own names if your file differs. Part 4 needs your 8.5 `dense_search(query, n)` and your 8.6 `golden`.

## 4. Decision rules

- Use **BM25** when questions contain exact strings (codes, IDs, names); not when the question is a paraphrase sharing no words with the chunk (use dense).
- Use **dense** for meaning-based matches; it might miss exact strings like "TS-999".
- Use **hybrid (RRF)** to get both strengths; not by adding raw scores (scales differ).
- Use a **reranker** on top candidates from a fast first stage; not over the whole corpus, and not before merging.
- Use a **local cross-encoder** for no account and no API cost; use **Voyage** when you want no model to host and accept per-token cost, limits, and chunks leaving your machine.
- Use **`rerank-3`** for highest accuracy (recommended for most uses); **`rerank-3-lite`** for latency and cost.
- Use **weighted RRF** only if a measurement justifies the extra setting.
- Use **contextual retrieval** when chunks lose their subject/period when cut out; not when chunks already name them, when the failure is not a retrieval failure, or when the whole knowledge base is under about 200,000 tokens (Anthropic suggests putting it in the prompt instead).
- Skip hybrid or a reranker if your table shows no gain beyond noise, or the latency budget cannot take it. Check the failure type first: a missing or split chunk is not fixed by reordering.

## 5. Common mistakes

- Query tokenized differently from chunks (BM25 returns nothing, no error) -> one `tokenize` for both.
- Adding BM25 and cosine scores -> fuse by rank with RRF.
- RRF `k` confused with top-k -> name them `rrf_k=60` and `final_k=5`.
- Zero-score BM25 chunks entering fusion -> filter `scores[i] > 0`.
- Reranking only the final top-k (rerank row equals the row before) -> rerank a wider candidate list, then cut.
- Reranking before merging or over the whole corpus -> merge first, rerank top candidates only.
- Cross-encoder logits read as probabilities -> use for ordering, or load with `activation_fn=torch.nn.Sigmoid()`.
- Reranked position mapped through the wrong list (IDs wrong, text looks right) -> map through `candidate_ids`.
- No `input_type` on embeddings -> `"document"` for chunks, `"query"` for the question.
- Changing several things, measuring once -> four rows, one change each.
- Claiming a win from 1-2 questions, or quoting Anthropic's numbers as yours -> report counts, per-question wins/losses, your own table.
- Regenerating contexts every run -> save to a file keyed by chunk ID.
- Assuming prompt caching worked -> check cache counts; both 0 means below minimum length (512 tokens for Haiku 5.5).
- Showing generated context to the answer step as source -> pass the original chunk, or label the context as generated.
- Generic summary instead of chunk-specific context -> use the Part 5 prompt; read a sample of contexts for invented facts.

## 6. Numbers and limits

- RRF `k`: Azure says experiments show a small value such as 60 works best (Azure RRF). Azure weight multiplier default 1.0.
- Anthropic pipeline: rerank top 150, keep top 20 (Anthropic). Top 20 beat 5 and 10; only 5, 10, 20 were tested.
- Anthropic top-20 failure rate: baseline 5.7%; Contextual Embeddings 3.7%; plus Contextual BM25 2.9%; plus reranking 1.9%. Vendor numbers on vendor datasets, not yours.
- Context output usually 50-100 tokens; caching cuts latency over 2x and cost up to 90% (Anthropic).
- Anthropic cost figure: about $1.02 per million document tokens under stated assumptions; cookbook says Haiku 5.5 pricing differs, so compute from live pricing.
- Prompt cache: 5-minute default lifetime; write 1.25x (5-min) / 2x (1-hour), read 0.1x base input (Prompt caching docs). Minimum 512 tokens for Haiku 5.5.
- Voyage rerank: max 1,000 documents per call; query + one document max 32,000 tokens; total (`query tokens x docs + sum of doc tokens`) max 600K; `truncation` defaults to `True` (Voyage docs).
- `rank-bm25` 0.2.2 (Feb 2022, not updated since); `sentence-transformers` 6.3.0, Python 3.10+; `voyageai` 0.6.0 (checked 2026-11-25).
- No source gives a recommended candidate-list size; 20 is a starting point to tune. Small datasets are noisy: with about 20 questions, a change of one or two questions is not an effect.

**Real-world use**

- Anthropic pipeline: embedding search + BM25, rank fusion, rerank top 150, pass top 20 to the model.
- Azure AI Search merges with RRF, then applies its reranker after the merge, reporting the reranker score in a separate field (`@search.rerankerScore`). In production you often configure these stages in the search service.
- Voyage `rerank-3` = highest accuracy (recommended for most); `rerank-3-lite` = latency and cost; `rerank-2.5` / `rerank-2.5-lite` = older generation.
- More candidates can improve quality but cost more time and money; tune with measurements.
- Observability (content team's advice): log dense rank, BM25 rank, fused rank and reranked rank per returned chunk.
- Evaluation (content team's advice): one table (dense only, BM25 only, hybrid, hybrid + rerank) with measure, count (e.g. 22/25) and latency per query. Include exact-term and paraphrased questions in the golden set.

**Limits**

- A reranker cannot find what stage 1 missed; it only reorders its candidates.
- A reranker is slow per pair (each pair processed separately).
- BM25 quality depends on your tokenizer; no stemming means "mean" and "means" differ.
- Scores from different stages are not comparable (BM25 unbounded, cosine bounded, cross-encoder raw logits); do not reuse a threshold across stages.
- `rank-bm25` is old: fine for a lab, check before production.
- Contextual retrieval: costs money (one model call per chunk), re-run when chunks change, vendor-only evidence, generated context can be wrong (read a sample), and do not write golden questions after reading generated contexts (leakage).
- No local-model route for generating contexts is sourced.

**Alternatives and trade-offs**

| Alternative | Gives | Trade-off |
|---|---|---|
| Dense only | Simplest, one index | Might miss exact strings |
| BM25 only | No embedding model; exact words | Misses paraphrases with no shared words |
| Hybrid, no reranker | Both strengths, little extra latency | Reranking gain unused |
| Weighted RRF | One list counts more | One more setting to justify with measurements |
| Local cross-encoder | No account, no API cost | Speed depends on your hardware |
| Hosted reranker (Voyage) | No model to host; accuracy vs latency/cost choice | Paid per token, account, limits, chunks leave your machine |
| Contextual retrieval | Context in both indexes | Model call per chunk; vendor evidence only |
| Whole KB in the prompt | Anthropic suggests it under 200,000 tokens (about 500 pages) | Not possible for large corpora |

**Not verified (from the lesson):** no code has been run; whether `CrossEncoder.rank` returns sorted results (the lesson sorts explicitly); whether Azure RRF ranks start at 0 or 1 (lesson counts from 1); Voyage reranker pricing; live Haiku 5.5 pricing; whether to rerank the original or contextualized text (no source says).

## 7. Interview one-liners

- **Right chunk missed, what do you try?** First diagnose (missing/split chunk vs ranked too low), then hybrid and a reranker, measured on the same golden set with counts and latency.
- **Why not add the two scores?** BM25 is unbounded, cosine is bounded; RRF uses only rank positions: `1 / (rank + k)` summed per chunk.
- **Why is the reranker a second stage?** Cross-encoders read each pair together: better quality, slower, so run them only on top candidates.
- **What can a reranker never do?** Recover a chunk stage 1 did not retrieve, so the candidate list must be wider than final top-k.
- **What is contextual retrieval?** A model writes chunk-specific context prepended before indexing (dense and BM25); a one-time ingestion cost, vendor-evidenced, answer step still gets the original chunk.

## 8. Explain it back (self-check)

Answer in your own words without looking.

1. "What does TS-999 mean?" vs a paraphrase sharing no words with the document: which search finds the chunk in each case and why? Why can you not add the two scores, and how does RRF avoid that? Work one chunk's RRF score by hand.
2. How do an embedding model and a cross-encoder look at a question and a document differently? Why does that lead to a two-stage design, and what can a reranker never do?
3. "Did the reranker help?" Describe the table: rows, what stays fixed, what you report beside quality, and what you say if the difference is one question out of twenty.
4. (Contextual retrieval) A chunk says "Revenue grew by 3% over the previous quarter." Why do BM25 and embeddings struggle, what does contextual retrieval add, who writes it, which text goes to the answer step? How do you stop cost growing on reruns, and name two reasons vendor gains might not appear on your data.

## 9. Sources

- Anthropic, Contextual Retrieval: https://www.anthropic.com/news/contextual-retrieval
- Azure AI Search, hybrid scoring (RRF): https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking (read the concept; skip the Azure query code)
- Voyage rerankers (MongoDB docs): https://www.mongodb.com/docs/voyageai/models/rerankers.md
- Sentence Transformers, Cross-Encoder usage: https://sbert.net/docs/cross_encoder/usage/usage.html
- rank-bm25 on PyPI: https://pypi.org/project/rank-bm25/
- sentence-transformers on PyPI: https://pypi.org/project/sentence-transformers/
- Claude docs, Embeddings: https://platform.claude.com/docs/en/build-with-claude/embeddings
- Claude Cookbooks, Contextual Embeddings guide: https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb
- Claude docs, Prompt caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching (only the first 100,000 characters were read)
- Optional: Voyage semantic search tutorial: https://www.mongodb.com/docs/voyageai/tutorials/semantic-search/

Versions checked 2026-11-25: `rank-bm25` 0.2.2, `sentence-transformers` 6.3.0 (Python 3.10+), `voyageai` 0.6.0.
