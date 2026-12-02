# Resource brief: 8.7 Hybrid search and reranking

Outcome: add hybrid search and a reranker, and show the measured effect of each on the 8.6 dataset. Prerequisite: 8.6. JD: P3. Brief built 2026-11-25.

Reading note: pages were read through WebFetch (processed text, not raw pages). The Voyage rerank page was read from its `.md` version. The 8.6 lesson exists (lessons/08-context-memory-rag/8.6-rag-evaluation/lesson.md) and was checked in the fix pass: its golden.jsonl fields `question`, `reference_answer`, `relevant_chunk_ids`, `answerable` (plus `id`) match the names 8.7 uses. 8.6's lesson uses placeholder chunk ids like `c3` (its lab uses real ids such as `leave-policy.md#0`), while 8.7's lab uses ids like `c01` (as reported by the reviewer; not re-opened here). TOPICS.md "Notes for the content team" names 8.7 in one note: 8.7 and 8.8 reuse the 8.6 dataset, so the lesson must give a fallback starter in case the learner's 8.6 work is not usable (see section 7). The general note also applies: any topic that calls a model may cost money or need an account, so say so at the top of the lab and offer a local route.

## 1. Key facts

1. BM25 (Best Matching 25) is "a ranking function that uses lexical matching to find precise word or phrase matches." It refines TF-IDF by considering document length and applying a saturation function to term frequency. https://www.anthropic.com/news/contextual-retrieval
2. BM25 can find exact strings, such as the error code "TS-999", that embeddings might miss. https://www.anthropic.com/news/contextual-retrieval
3. Hybrid retrieval in Anthropic's pipeline: run embedding search and BM25 search, then "Combine and deduplicate results ... using rank fusion techniques". https://www.anthropic.com/news/contextual-retrieval
4. Anthropic's reranking steps: get initial top chunks (they used the top 150), rerank, then keep the top-K (they used the top 20). Reranking adds some latency; trade-off between reranking more chunks (performance) and fewer (latency and cost). https://www.anthropic.com/news/contextual-retrieval
5. Anthropic's reported top-20 retrieval failure rates (baseline 5.7%): Contextual Embeddings 3.7% (35% reduction); Contextual Embeddings plus Contextual BM25 2.9% (49% reduction); plus reranking 1.9% (67% reduction). These are Anthropic's numbers on its own datasets, with contextual retrieval added; the learner must measure their own. https://www.anthropic.com/news/contextual-retrieval
6. `rank_bm25` package: `pip install rank-bm25`. Usage: `BM25Okapi(tokenized_corpus)`, `bm25.get_scores(tokenized_query)` returns one score per document, `bm25.get_top_n(tokenized_query, corpus, n=1)` returns the top documents. https://pypi.org/project/rank-bm25/
7. `rank_bm25` does no text preprocessing: lowercasing, stopword removal and stemming are up to you, and the query must be tokenized the same way as the documents. https://pypi.org/project/rank-bm25/
8. Reciprocal Rank Fusion (RRF) merges several ranked lists into one. Each document gets `1/(rank + k)` per list, where `rank` is its position in that list and `k` is a constant; the scores from every list are summed and documents are sorted by the sum. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
9. The page says experiments show RRF performs best when `k` is set to a small value, such as 60. This `k` is separate from the `k` that sets the number of nearest neighbours. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
10. RRF uses rank positions, not raw scores, so lists scored on different scales can be merged. The page states each algorithm has its own range: BM25 has no upper limit, cosine vector scores are in a bounded range. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
11. RRF goal: give higher importance to items ranked higher in multiple lists. A document in the top positions of several lists is likely more relevant. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
12. Weighted RRF: Azure documents weighting of vector queries in a hybrid query. A weight multiplier (default 1.0 = no weighting, 0.5 lowers, 2.0 raises) scales that list's reciprocal-rank score. The page's example table shows the BM25 row's multiplier as "NA". Weighting the BM25 list, as in the exercise, is the content team's extension of the same formula (weight/(k+rank)), not shown on the Azure page. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
13. Azure applies semantic ranking (a reranker) after RRF merging, and reports its score separately (`@search.rerankerScore`). Order: merge first, rerank second. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking
14. A reranker "receives a query and many documents, and returns a ranked list of relevancy". Rerankers are cross-encoders that jointly process each query-document pair, unlike embedding models that encode them separately. https://www.mongodb.com/docs/voyageai/models/rerankers.md
15. Apply a reranker on top candidates from embedding search or lexical search (BM25, TF-IDF). https://www.mongodb.com/docs/voyageai/models/rerankers.md
16. Cross-encoders generally reach higher quality than bi-encoders but are slower because each pair must be processed; so they are typically used to re-rank the top-k results from a first-stage retriever. https://sbert.net/docs/cross_encoder/usage/usage.html
17. Voyage signature: `voyageai.Client.rerank(query: str, documents: List[str], model: str, top_k: Optional[int] = None, truncation: bool = True)`. `top_k` omitted means all documents are returned ranked. https://www.mongodb.com/docs/voyageai/models/rerankers.md
18. Voyage rerank limits: at most 1,000 documents; query up to 8,000 tokens for `rerank-3`, `rerank-3-lite`, `rerank-2.5`, `rerank-2.5-lite`; query tokens plus any one document at most 32,000; total tokens (`query tokens x documents + sum of document tokens`) at most 600K. https://www.mongodb.com/docs/voyageai/models/rerankers.md
19. Voyage rerank response is a `RerankingObject` with `results` (sorted by descending relevance) and `total_tokens`. Each `RerankingResult` has `index` (position in the input list), `document` (str) and `relevance_score` (float). https://www.mongodb.com/docs/voyageai/models/rerankers.md
20. Voyage reranker models: `rerank-3` (highest accuracy, recommended for most), `rerank-3-lite` (latency and cost), `rerank-2.5` and `rerank-2.5-lite` (older generation). Context length 32,000 for these four. https://www.mongodb.com/docs/voyageai/models/rerankers.md
21. Voyage tutorial example: reranker top score 0.9414 against 0.6107 for embedding similarity; second-ranked document 0.2852 against 0.0212. It passes all six documents to `rerank()`; in a larger system you would pass only the top-k candidates from first-stage retrieval. https://www.mongodb.com/docs/voyageai/tutorials/semantic-search/
22. Local reranker: `CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")` from `sentence_transformers`. `model.predict([(query, passage), ...])` scores pairs; `model.rank(query, passages)` returns dicts with `corpus_id` and `score`. https://sbert.net/docs/cross_encoder/usage/usage.html
23. MS MARCO cross-encoder models output raw logits, not values between 0 and 1 (example scores 8.607138 and -4.3200774). Passing `activation_fn=torch.nn.Sigmoid()` at load maps to 0-1 without changing ranking. https://sbert.net/docs/cross_encoder/usage/usage.html
24. Embedding side of hybrid search: use `input_type="document"` for stored texts and `input_type="query"` for the question; "Do not omit `input_type` or set `input_type=None`." Voyage embeddings are normalized to length 1, so dot product equals cosine. https://platform.claude.com/docs/en/build-with-claude/embeddings
25. Voyage embedding models `voyage-4-large`, `voyage-4`, `voyage-4-lite`; rerankers are called with `rerank()`. https://platform.claude.com/docs/en/build-with-claude/embeddings

(Fact 41, which belongs to the core material, is placed at the end of section 1b to keep numbering in sequence.)

### 1b. Key facts: contextual retrieval (added 2026-11)

26. Contextual Retrieval has two sub-techniques, Contextual Embeddings and Contextual BM25: chunk-specific context is prepended to each chunk before embedding and before building the BM25 index. https://www.anthropic.com/news/contextual-retrieval
27. Problem it addresses (example from the page): a chunk such as "The company's revenue grew by 3% over the previous quarter." lacks which company and period. The contextualized version is prefixed with a note that it comes from an SEC filing on ACME Corp's Q2 2023 performance and that the previous quarter's revenue was $314 million. https://www.anthropic.com/news/contextual-retrieval
28. The context is generated by a model: the prompt holds the whole document in a `<document>` block and the chunk in a `<chunk>` block (placeholders `{{WHOLE_DOCUMENT}}`, `{{CHUNK_CONTENT}}`), and ends "Answer only with the succinct context and nothing else." Output is usually 50 to 100 tokens, prepended to the chunk. https://www.anthropic.com/news/contextual-retrieval
29. Reported top-20 failure rates (1 minus recall@20), baseline 5.7%: Contextual Embeddings 3.7% (35% reduction); plus Contextual BM25 2.9% (49%); plus reranking 1.9% (67%). The page's graphs show the top-performing embedding configuration (Gemini Text 004); the page does not say which embedding setup the headline percentages come from. Some embedding models may benefit more than others. https://www.anthropic.com/news/contextual-retrieval
30. Cost: with prompt caching, one-time cost about $1.02 per million document tokens (assumes 800-token chunks, 8k-token documents, 50-token instructions, 100 tokens of context per chunk). Prompt caching reduces latency by more than 2x and costs by up to 90% for reused prompts. https://www.anthropic.com/news/contextual-retrieval
31. Other approaches the page compared: generic document summaries added to chunks gave very limited gains; summary-based indexing performed poorly. https://www.anthropic.com/news/contextual-retrieval
32. Recommendations on the page: combine embeddings with BM25; pass the top 20 chunks (beat top 5 and top 10, but only 5, 10 and 20 were tested; more chunks can distract the model); add reranking; experiment with chunk size, boundaries and overlap; consider domain-tailored contextualizer prompts (for example with a glossary); run evals. https://www.anthropic.com/news/contextual-retrieval
33. If a knowledge base is under 200,000 tokens (about 500 pages), the page suggests putting all of it in the prompt instead of using RAG. https://www.anthropic.com/news/contextual-retrieval
34. Cookbook results on its 248-query dataset, Pass@5 / @10 / @20: baseline 80.92 / 87.15 / 90.06%; plus Contextual Embeddings 88.12 / 92.34 / 94.29%; plus Contextual BM25 hybrid (run output) 88.86 / 92.31 / 95.23%; plus reranking (Cohere rerank-english-v3.0) 92.15 / 95.26 / 97.45%. The notebook's own summary table lists hybrid as 86.43 / 93.21 / 94.99%, which does not match its run output. https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb (read via raw.githubusercontent.com)
35. Cookbook ingestion run, 737 chunks: 1,223,730 uncached input tokens, 58,161 output tokens, 176,079 tokens written to cache, 2,267,069 read from cache (61.83% of input tokens). The notebook's text says 70-80% of input tokens are read from cache, which does not match its run output of 61.83%. The notebook says cache reads are discounted 90%. The notebook's cost figures conflict with each other: its setup says "~$5-10 to run through the full dataset"; the vector-database section says caching "reduces what would be a ~$15 ingestion job down to ~$3" on the 737-chunk dataset; the caching section says ~$9.20 in input tokens without caching and ~$2.85 with caching (69% savings); the trade-offs section says ~$3 with caching. It also notes the recorded run used an earlier Haiku model. No single figure is settled; compute cost from live pricing. https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb
36. Cookbook: contextual embeddings are a one-time ingestion cost; its hybrid search needs Elasticsearch (the lesson can use `rank_bm25` instead; see section 7). https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb
37. Prompt caching: mark a content block with `"cache_control": { "type": "ephemeral" }`; `ephemeral` is the only cache type; up to 4 explicit breakpoints per request. Default lifetime 5 minutes, refreshed on each hit; `"ttl": "1h"` is optional. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
38. Prompt caching prices relative to base input: 5-minute write 1.25x, 1-hour write 2x, read 0.1x (0.05x for Opus 5.5 and Sonnet 5.5). https://platform.claude.com/docs/en/build-with-claude/prompt-caching
39. Minimum cacheable prompt: 512 tokens for Sonnet 5.5, Opus 5.5, Haiku 5.5 and others in that row; 1,024 for Sonnet 5, Sonnet 4.6, Sonnet 4.5 and older; 2,048 and 4,096 for other listed models. Shorter prompts are processed without caching and no error is returned. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
40. Usage fields to check caching: `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens`, `output_tokens`. If both cache fields are 0 the prompt was not cached, most likely because it was below the minimum length. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
41. (Core material, placed here for sequence.) Anthropic's exact sentence (re-verified 2026-11-26): "Reranking provides better responses and reduces cost and latency because the model is processing less information." The page also says reranking adds a small amount of runtime latency (see fact 4). https://www.anthropic.com/news/contextual-retrieval
42. Anthropic's tests used the Cohere reranker: "We ran our tests with the Cohere reranker." Voyage also offers a reranker, "though we did not have time to test it." https://www.anthropic.com/news/contextual-retrieval

## 2. Setup facts

- Local, no account, no API cost (recommended default): `pip install rank-bm25 sentence-transformers numpy`. `sentence-transformers` needs Python >=3.10; the cross-encoder model downloads on first use. https://pypi.org/project/rank-bm25/ and https://pypi.org/project/sentence-transformers/
- Hosted route (matches 8.3): `pip install -U voyageai`. Needs a MongoDB Atlas account; in an Atlas project choose "AI Model APIs", then "Create model API key", then `export VOYAGE_API_KEY="<your model API key>"`. `voyageai.Client()` reads `VOYAGE_API_KEY`. Atlas keys need `voyageai` 0.3.7 or later. https://platform.claude.com/docs/en/build-with-claude/embeddings
- Reranker HTTP endpoint: POST `https://ai.mongodb.com/v1/rerank` with header `Authorization: Bearer $VOYAGE_API_KEY`. https://www.mongodb.com/docs/voyageai/models/rerankers.md
- Cost: Voyage is pay per token; prices are on the MongoDB "Model pricing" page (not opened). https://platform.claude.com/docs/en/build-with-claude/embeddings
- No Anthropic API key is needed for the retrieval changes themselves. Answer-groundedness checks from 8.6 may call a model; that cost belongs to 8.6's setup.
- The 8.6 golden dataset and 8.5 pipeline are the learner's own files (no source). A fallback starter is advised in section 7.

### 2b. Setup facts: contextual retrieval (added 2026-11)

- Needs an Anthropic API key with billing: `pip install -U anthropic`, `export ANTHROPIC_API_KEY="..."`. The cookbook reads `ANTHROPIC_API_KEY` (also `VOYAGE_API_KEY`, `COHERE_API_KEY` for its own embedding and rerank steps; not needed for the local route). https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb
- Cookbook install line: `%pip install --upgrade anthropic voyageai cohere elasticsearch pandas numpy`. Same source.
- Cookbook contextualizer model ID: `claude-haiku-5-5` (`MODEL_NAME`), `max_tokens=2048`. Same source. The Anthropic page itself names Claude 3 Haiku, which is older; use the cookbook's current ID and re-check before teaching.
- The cookbook says current Haiku 5.5 pricing will differ from its $1.02 per million figure; check the live pricing page (not opened).
- Cost control: contextualize only the 8.6 chunk set once, cache the results to a local JSON file so reruns cost nothing. A local-model route (no API) is not sourced; see section 7.

## 3. Reference code

### A. BM25 with rank_bm25
Source: https://pypi.org/project/rank-bm25/

```python
from rank_bm25 import BM25Okapi

corpus = [
    "Hello there good man!",
    "It is quite windy in London",
    "How is the weather today?"
]

tokenized_corpus = [doc.split(" ") for doc in corpus]

bm25 = BM25Okapi(tokenized_corpus)

query = "windy London"
tokenized_query = query.split(" ")

doc_scores = bm25.get_scores(tokenized_query)
# array([0.        , 0.93729472, 0.        ])

bm25.get_top_n(tokenized_query, corpus, n=1)
# ['It is quite windy in London']
```

Unchanged (as shown by the tool's extraction of the PyPI page).

### B. Voyage reranker
Source: https://www.mongodb.com/docs/voyageai/models/rerankers.md

```python
import voyageai

vo = voyageai.Client()
# This will automatically use the environment variable VOYAGE_API_KEY.
# Alternatively, you can use vo = voyageai.Client(api_key="<model-api-key>")

query = "When is Apple's conference call scheduled?"
documents = [
    "The Mediterranean diet emphasizes fish, olive oil, and vegetables, believed to reduce chronic diseases.",
    "Photosynthesis in plants converts light energy into glucose and produces essential oxygen.",
    "20th-century innovations, from radios to smartphones, centered on electronic advancements.",
    "Rivers provide water, irrigation, and habitat for aquatic species, vital for ecosystems.",
    "Apple's conference call to discuss fourth fiscal quarter results and business updates is scheduled for Thursday, November 2, 2023 at 2:00 p.m. PT / 5:00 p.m. ET.",
    "Shakespeare's works, like 'Hamlet' and 'A Midsummer Night's Dream,' endure in literature."
]

reranking = vo.rerank(query, documents, model="rerank-3", top_k=3)
for r in reranking.results:
    print(f"Document: {r.document}")
    print(f"Relevance Score: {r.relevance_score}")
    print()
```

Unchanged.

### C. Local cross-encoder reranker
Source: https://sbert.net/docs/cross_encoder/usage/usage.html

```python
from sentence_transformers import CrossEncoder

model = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")

query = "How many people live in Berlin?"
passages = [
    "Berlin had a population of 3,520,031 registered inhabitants in an area of 891.82 square kilometers.",
    "Berlin is well known for its museums.",
    "In 2014, the city state Berlin had 37,368 live births (+6.6%), a record number since 1991.",
]
ranks = model.rank(query, passages)

print("Query:", query)
for rank in ranks:
    print(f"{rank['score']:.2f}\t{passages[rank['corpus_id']]}")
```

Changes: dropped the step 2 `model.predict(...)` pair example; kept the first three passages only (the page's list was longer and the tool trimmed it); removed the numbered comments. Lines kept are as shown by the tool; the tool's extraction was trimmed, so run it once to confirm.

### D. Contextualizer prompt and `situate_context` (added 2026-11)
Source: https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb (raw notebook read via raw.githubusercontent.com)

```python
DOCUMENT_CONTEXT_PROMPT = """
<document>
{doc_content}
</document>
"""

CHUNK_CONTEXT_PROMPT = """
Here is the chunk we want to situate within the whole document
<chunk>
{chunk_content}
</chunk>

Please give a short succinct context to situate this chunk within the overall document for the purposes of improving search retrieval of the chunk.
Answer only with the succinct context and nothing else.
"""

MODEL_NAME = "claude-haiku-5-5"

def situate_context(doc: str, chunk: str) -> str:
    response = client.messages.create(
        model=MODEL_NAME,
        max_tokens=2048,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": DOCUMENT_CONTEXT_PROMPT.format(doc_content=doc),
                        "cache_control": {
                            "type": "ephemeral"
                        },  # we will make use of prompt caching for the full documents
                    },
                    {
                        "type": "text",
                        "text": CHUNK_CONTEXT_PROMPT.format(chunk_content=chunk),
                    },
                ],
            }
        ],
    )
    return response
```

Changes: none to the code text. `MODEL_NAME` is defined in the notebook separately; grouped here. `client` is created elsewhere in the notebook as `client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))`, with the notebook comment "This is the default and can be omitted" (verified in the raw notebook). The function as shown returns the whole response object, not a string, despite the `-> str` hint. The notebook's own callers read the text blocks: `"".join(b.text for b in response.content if b.type == "text")`; its `ContextualVectorDB.situate_context` method returns `text, response.usage`. So `response.content[0].text` is a simplification; joining the text blocks is what the cookbook does.

## 4. Versions (as of 2026-11-25)

- `voyageai` 0.6.0, released Nov 10 2026, Python >=3.9,<3.15. https://pypi.org/project/voyageai/
- `sentence-transformers` 6.3.0, released Nov 11 2026, Python >=3.10. https://pypi.org/project/sentence-transformers/
- `rank-bm25` 0.2.2, released Feb 16 2022 (old, not updated since). https://pypi.org/project/rank-bm25/
- Voyage rerankers: `rerank-3`, `rerank-3-lite` current; `rerank-2.5`, `rerank-2.5-lite`, `rerank-2`, `rerank-2-lite` older. https://www.mongodb.com/docs/voyageai/models/rerankers.md
- Voyage embeddings: `voyage-4-large`, `voyage-4`, `voyage-4-lite`. https://platform.claude.com/docs/en/build-with-claude/embeddings
- Azure doc page shows `ms.date` 2026-11-09 (RRF explanation only; learners do not use Azure). Page title now "Hybrid Search Scoring (RRF) - Foundry IQ (Azure AI Search)"; the content (1/(rank + k), k = 60, BM25 range "No upper limit.", weights 0.5/2.0/1.0, `@search.rerankerScore` after RRF) is unchanged. https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking

### 4b. Versions: contextual retrieval (added 2026-11)

- Cookbook contextualizer model `claude-haiku-5-5`; prompt caching page lists Sonnet 5.5, Opus 5.5, Haiku 5.5 with 512-token minimum. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- `anthropic` package version not checked.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Anthropic: Introducing Contextual Retrieval | https://www.anthropic.com/news/contextual-retrieval | BM25 plus embeddings, rank fusion, reranking, reported failure-rate numbers | 8.6 | 20 min | Essential |
| Azure AI Search: Hybrid search scoring (RRF) (page now titled Foundry IQ (Azure AI Search)) | https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking | RRF formula, k = 60, weighting, rerank after merge | 8.3 | 15 min | Essential (read the concept, skip the Azure query code) |
| Voyage rerankers (MongoDB docs, .md) | https://www.mongodb.com/docs/voyageai/models/rerankers.md | `rerank()` parameters, limits, response, models | 8.3 | 15 min | Essential for the hosted route |
| Sentence Transformers: Cross-Encoder usage | https://sbert.net/docs/cross_encoder/usage/usage.html | Local reranker, `predict`, `rank`, cross- vs bi-encoder | Python 3.10+ | 20 min | Essential for the local route |
| rank-bm25 on PyPI | https://pypi.org/project/rank-bm25/ | BM25Okapi usage, no preprocessing | basic Python | 10 min | Essential |
| Voyage semantic search tutorial | https://www.mongodb.com/docs/voyageai/tutorials/semantic-search/ | Two-stage embedding then rerank example with scores | 8.3 | 15 min | Optional |

### 5b. Resources (added 2026-11)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Anthropic: Introducing Contextual Retrieval (already listed above) | https://www.anthropic.com/news/contextual-retrieval | Technique, prompt, numbers, cost | 8.7 core | 20 min | Essential |
| Claude Cookbooks: Contextual Embeddings guide | https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb | Working code: `situate_context`, caching, evals, costs | Anthropic API key | 40 min | Essential |
| Prompt caching docs | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | `cache_control`, minimums, pricing, usage fields | Anthropic API key | 15 min | Optional (read first 100,000 characters only) |

## 6. Maturity

Established for BM25 plus dense retrieval with rank fusion, and for cross-encoder reranking as a second stage: all sources treat them as standard, and Azure and Anthropic both document them. Specific model IDs (`rerank-3`, Voyage versions) change quickly and should be treated as Emerging; re-check before teaching. Basis: my reading of the sources; none states a maturity label. `rank-bm25` has had no release since 2022 (my observation; fine for a lab, check before production).

### 6b. Maturity: contextual retrieval (added 2026-11)

Emerging. Anthropic published and documents it with a maintained cookbook, but the evidence is the vendor's own experiments, and the cookbook's table disagrees with its run output. No source here labels maturity; this is my judgement.

## 7. Team advice, not from the docs

- Measure, do not assume. Run the same 8.6 dataset and the same measures through four configurations: dense only (baseline), BM25 only, hybrid (RRF), hybrid plus reranker. Report one table. Change one thing at a time. Keep latency per query beside quality, since the reranker adds time and possibly cost.
- Fair comparison: fix the final top-k (for example 5) for every configuration. Give the reranker a wider candidate list (for example 20 to 50) from the first stage, then cut to the final top-k. Otherwise a reranker cannot beat the baseline because it can only reorder what it is given.
- A small synthetic dataset gives noisy results; a one-or-two question change is not an effect. Say so, and show the per-question wins and losses, not only the average. Expect that hybrid or the reranker may not help on some datasets; report that honestly.
- Include golden questions that contain exact terms (policy codes, IDs, names) and paraphrased questions with no shared words, so the BM25 and dense strengths both show up.
- Tokenize the same way for the corpus and query in BM25 (lowercase, strip punctuation); a mismatch silently gives zero scores.
- Implement RRF yourself in about ten lines (dictionary of document id to summed `1/(k+rank)`), with `k=60` as default; it is a good exercise and needs no extra package.
- Offer a fallback starter if 8.6 work is unusable: a small synthetic policy-document set (about 20 chunks) with about 15 golden questions and the expected chunk ids, plus a retrieval function and a recall@k function. Writers should build it in the lesson, not rely on this brief.
- Offer a no-cost route: local `CrossEncoder` plus `rank_bm25`; hosted Voyage is optional.
- Log which stage produced each result (dense rank, BM25 rank, fused rank, reranked rank) so a wrong result can be explained.

### 7b. Contextual retrieval advice (added 2026-11)

- Add it as a fifth configuration on the 8.6 dataset: contextual dense, contextual BM25, contextual hybrid, contextual hybrid plus reranker, each compared with the uncontextualized rows. Same golden questions, same final top-k.
- Index the contextualized text (context plus chunk) for both BM25 and embeddings, but show the model/user the original chunk text, or label the context separately (the page says to distinguish context from chunk text when generating).
- Budget: count chunks times tokens before running; run on a small subset first; save generated contexts to disk. Expect the 8.6 chunk set to be small, so cost is likely cents to a few dollars, but compute it from live pricing.
- Prompt caching only helps if the document is at least the minimum length and chunks of one document are processed back to back within 5 minutes; check `cache_read_input_tokens` is above 0.
- Beware of leakage: do not write golden questions after seeing the generated context, and inspect a few contexts for hallucinated facts.
- Small corpora (under about 200,000 tokens) may not need RAG at all; have learners discuss that trade-off.
- Do not require Elasticsearch; reuse `rank_bm25` from the core lab.

## 8. Could not verify

- (added 2026-11) Live Haiku 5.5 pricing; the `anthropic` package version; the prompt caching page was read only for the first 100,000 of 155,417 characters; the Anthropic article's exact verbatim contextualizer prompt (read via summary; the cookbook version is used instead).

- Voyage rerank pricing and free tier (MongoDB pricing page not opened).
- The Anthropic Contextual Retrieval numbers are from the tool's summary of the page, not a verbatim read. Gemini Text 004 is named for the page's graphs only; the embedding model behind the headline percentages is still unconfirmed. (The reranker is confirmed as Cohere, fact 42.)
- The local cross-encoder passage list and output in reference code C were trimmed by the tool; model download size not checked.
- No source opened that gives a recommended candidate-list size for reranking beyond Anthropic's 150 to 20 example.
- 8.6 lesson.md was checked: the four field names match 8.7's. 8.6 uses placeholder ids like `c3`; 8.7's lab uses `c01` and so on (the latter per reviewer, not re-opened).
- Did not open an official source for rank_bm25's maintenance status beyond the PyPI release date.
