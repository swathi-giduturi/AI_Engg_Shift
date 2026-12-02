# 8.3 Embeddings and similarity: cheat sheet

## What it is and maturity

**What it is:** turn texts into vectors (embeddings), score them against a question with dot product or cosine, and sort to rank. No chat model is called.

**Maturity:** core practice **Established**. Model names and prices **Emerging**: re-check before running. Code in the lesson is **not run by the content team**; it is a learning prototype.

## Key terms

| Term | Meaning |
|---|---|
| Vector | List of numbers. Each number is a component; the count is the dimension. |
| Embedding | A vector that represents a text. Similar meaning gives close vectors. |
| Embedding model | Reads text, returns numbers. Does not write text (not a chat model). |
| Document / query | Document = text you search over. Query = the question. |
| `input_type` | Voyage setting: `"document"` or `"query"`. Puts an instruction in front of the text. |
| Dot product | Multiply matching components, add. One number (scalar). |
| Cosine similarity | Dot product / product of lengths. Direction only. Range -1 to 1. |
| Euclidean distance | Straight-line distance. Smaller = closer. |
| Normalize | Scale a vector to length 1. Direction unchanged. |
| Rank | Sort documents by score, best first. |
| Matryoshka | Shorter vectors via `output_dimension`. |
| Quantization | Fewer bits per number via `output_dtype`. |
| Reranker | Takes a query plus documents, returns them ranked by relevance (`rerank()`; used in 8.7). |

## How it works

```text
Documents --embed (input_type="document")--> doc vectors \
                                                           np.dot --> one score per doc --> sort high to low
Query ------embed (input_type="query")-----> query vector /
```

1. Collect documents in a list of strings.
2. Embed documents with `input_type="document"` (once; store them).
3. Package sends POST to `https://ai.mongodb.com/v1/embeddings` for you.
4. Embed the query as a list `[query]` with `input_type="query"`, same model. Take `.embeddings[0]`.
5. `np.dot(doc_embds, query_embd)` gives one score per document, in document order.
6. Sort scores high to low, keep text beside each score.
7. Explain: full table, gap to neighbours, meaning overlap (your reading).

## Syntax and commands

Setup (hosted, needs MongoDB Atlas account, paid per token):
```bash
pip install -U voyageai numpy
export VOYAGE_API_KEY="<your model API key>"
```
Atlas key needs `voyageai` 0.3.7 or later. Key: Atlas project, "AI Model APIs", "Create model API key".

Embed and rank:
```python
vo = voyageai.Client()  # reads VOYAGE_API_KEY
doc_embds = vo.embed(documents, model="voyage-4", input_type="document").embeddings
query_embd = vo.embed([query], model="voyage-4", input_type="query").embeddings[0]
similarities = np.dot(doc_embds, query_embd)
ranked = sorted(zip(similarities, documents), reverse=True)
```

Raw HTTP: header `Authorization: Bearer $VOYAGE_API_KEY`; body `input`, `model`, `input_type`. Response: `data[i].embedding`, `data[i].index`, `usage.total_tokens`.

Local route (no account, no API cost; Python 3.10+; model downloads on first use; sketch, check by running):
```python
model = SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")
query_embedding = model.encode_query(query)
document_embeddings = model.encode_document(documents)
scores = model.similarity(query_embedding, document_embeddings)[0]
```
```bash
pip install -U sentence-transformers
```

Storage options: `output_dimension` (e.g. 256); `output_dtype` = `float` (default) | `int8` | `uint8` | `binary` | `ubinary`.
Other calls: `multimodal_embed()`, `contextualized_embed()`, `rerank()`.

## Decision rules

- Use dot product when vectors are length 1 (Voyage): same as cosine, quicker. Not when vectors are un-normalized: normalize first.
- Use `input_type="document"` for what you search, `"query"` for the question. Never omit it or pass `None`.
- Use one model and dimension for documents and query. Not across different families or dimensions. Exception: the voyage-4 family shares an embedding space, so mixing is allowed there.
- Use hosted (Voyage) for no model to run; not if you want no account or per-token cost. Use local (`sentence-transformers`, `voyage-4-nano`) for no account; not if you do not want to download and run a model.
- Use `voyage-4-large` for quality; `voyage-4-lite` for lowest latency and cost; `voyage-code-4` for code.
- Use `output_dimension` or `output_dtype` (`int8`/`binary`) to cut storage. Smaller `output_dimension` has no recorded accuracy figure in the lesson. Not `int8`/`binary` when you need the highest accuracy (`float` is described as highest accuracy).
- Use a fake embedder with hand-made vectors for unit tests (team advice).
- Do not use a score as a provable word-level reason.

## Common mistakes

- Omit `input_type` or set `None` -> always pass `"document"` / `"query"`.
- Swap roles (runs, no error) -> check each `embed` call against the rule.
- Compare vectors from different model families or dimensions -> same model and dimension; store model ID with vectors.
- Pass query as bare string, or use `.embeddings` as one vector -> `[query]` and `.embeddings[0]`.
- Print only `np.argmax` winner -> print every doc with score, sorted.
- Claim "ranked first because it contains the word X" -> give score, gap, meaning overlap.
- Slice stored vectors without re-normalizing -> keep leading dims and normalize again, or use `output_dimension`.
- Sort distance high to low, or similarity low to high -> dot/cosine: higher is closer; Euclidean: smaller is closer.
- Key typed in code, or old `voyageai` -> use `voyageai.Client()` and env var; `pip install -U voyageai`.
- Re-embed unchanged documents every run -> cache vectors to disk with model ID.
- Long text cut silently (`truncation=True`) -> chunk first; `truncation=False` in tests.
- Fixed score threshold -> calibrate per model.
- No backoff on 429 -> exponential backoff with jitter, batch.
- `count_tokens` without `model` -> always pass `model`.
- Model chosen from leaderboard only -> hit rate at k on your own pairs.
- Model switched, vectors kept -> re-embed unless vendor states compatibility.
- Dense only for negation or codes -> add BM25, sparse or reranker.

## Numbers and limits

- `voyage-4` embedding: 1024 floats by default; 256, 512, 2048 also available. (Anthropic embeddings docs)
- Context length in tokens: 32,000 for `voyage-4-large`, `voyage-4`, `voyage-4-lite`, `voyage-code-4`, `voyage-finance-2`, `voyage-4-nano`; 16,000 for `voyage-law-2`. (Voyage docs)
- Cosine range -1 to 1: 1 same direction, 0 orthogonal, -1 opposite. (Pinecone)
- Quantization: 4x less storage for 8-bit, 32x for 1-bit. (docs)
- `voyageai` 0.6.0 latest on PyPI at brief time; Atlas key needs 0.3.7+. (resources.md)
- Hand-check: dot of `[0.6, 0.8]` and `[1.0, 0.0]` = 0.6 (lesson 3.3).

## Deepening facts (added 2026-11, deepening)

**Inside the model.** Transformer module (one vector per token) + Pooling module (one vector per text; docs show mean; Qwen code uses last-token pooling, my inference) + normalize. Trained contrastively: `MultipleNegativesRankingLoss` (InfoNCE), `scale=20.0` (temperature 0.05), `similarity_fct=cos_sim` (if dot product, scale=1), `BatchSamplers.NO_DUPLICATES`. In-batch negatives are free; hard negatives via `mine_hard_negatives` (`range_min=0`, `range_max=None`, `sampling_strategy='top'|'random'`, `num_negatives`, `output_format='triplet'` default). SBERT paper: 10,000-sentence pair search 65 hours to 5 seconds.

**Symmetric vs asymmetric.** Asymmetric = short query, long entries; do not flip them. Prefixes tell the model the role. `encode_query` / `encode_document`; Qwen `prompt_name="query"` (vendor: omitting costs about 1-5%). Models without prompts: all encode methods give identical vectors. Voyage: with and without `input_type` vectors are compatible, but always set it.

**Model choice.** MTEB: 8 tasks, 58 datasets, 112 languages, no method wins everywhere; use it to shortlist. Then hit rate at k on 20-50 of your own pairs. BEIR: BM25 a robust zero-shot baseline.

**Scores.** Not calibrated; model-specific. No hard-coded 0.7. Calibrate per model (team advice).

**Truncation.** `truncation=True` is the default: over-length text is cut silently. `truncation=False` raises an error. Chunk first.

**Limits and cost (Voyage).** Max 1,000 texts per request. Tokens per request: 1M `voyage-4-lite`, 320K `voyage-4`, 120K `voyage-4-large`. Tier 1 rate limits: `voyage-4` 8M TPM / 2000 RPM; `voyage-4-large` 3M TPM; `voyage-4-lite` 16M TPM; 429 on excess; Tier 1 needs a payment method. Backoff with jitter (`wait_random_exponential(multiplier=1, max=60)`, `stop_after_attempt(6)`). Batch 128 in docs' examples. Prices per 1M tokens: `voyage-4-large` $0.12, `voyage-4` $0.06, `voyage-4-lite` $0.02, `voyage-code-4` $0.12; first 200M tokens free (docs.voyageai.com; MongoDB page may differ). Cost = tokens / 1e6 x price. Count: `vo.count_tokens(texts, model="voyage-4")`; always pass `model`; Voyage tokens about 1.1-1.2x tiktoken.

**Weaknesses.** Negation (NevIR: most models no better than chance; cross-encoders best). Domain shift (BEIR). Numbers, rare names, codes, multilingual: no official source found, so test them; add BM25, sparse or a reranker (8.7).

**Sparse vs dense.** Dense: about 1024 numbers, mostly non-zero. Sparse (`SparseEncoder`, SPLADE): vocabulary-size dimensions (30522 in the example), over 99% zeros, non-zero dims match tokens (interpretable), complementary to dense for hybrid.

**Fine-tune and migrate.** `SentenceTransformerTrainer(model=, train_dataset=, loss=)` then `.train()`; column order matters, not names; no single best loss. Voyage 4-series embeddings are compatible with each other; 3.x vs 4 not stated. Otherwise re-embed everything; store model ID, dimension and `input_type` with vectors; keep the old index until the new one passes your eval set.

**Could not verify.** Absolute-threshold portability, numbers/codes/multilingual weaknesses, Voyage fine-tuning how-to, 3.x vs 4 compatibility, `count_tokens` local or network.

## Interview one-liners

1. **How does retrieval with embeddings work?** Embed documents once, embed the question, one dot product per document, sort high to low. No chat model involved.
2. **Cosine, dot or Euclidean?** Use the metric the model was trained with. For length-1 vectors dot = cosine and cosine/Euclidean rank identically, so use dot (quickest).
3. **Why did document X rank first?** Scores can't be split by word. Show the full table, the gaps, and the meaning overlap as your reading; never claim a keyword reason.
4. **Search runs but results are poor. What do you check?** Print the full table, then roles (`input_type`), same model and dimension, re-normalizing, sort direction, list in/list out, input length.
5. **How do you choose a model and control cost?** Anthropic has no embedding model; assess vendors on dataset size and domain specificity, inference performance (lookup speed and end-to-end latency), and customization. Embed documents once, log `usage.total_tokens`, shrink with `output_dimension` or `output_dtype`.

## Links

- Voyage docs: embeddings, rate limits, tokenization, pricing: https://docs.voyageai.com/docs/embeddings , https://docs.voyageai.com/docs/rate-limits , https://docs.voyageai.com/docs/tokenization , https://docs.voyageai.com/docs/pricing
- Sentence Transformers: https://sbert.net/docs/sentence_transformer/training_overview.html , https://sbert.net/docs/sparse_encoder/usage/usage.html
- MTEB https://arxiv.org/abs/2210.07316 ; BEIR https://arxiv.org/abs/2104.08663 ; NevIR https://arxiv.org/abs/2305.07614

- Anthropic docs, Embeddings (Essential): https://platform.claude.com/docs/en/build-with-claude/embeddings
- Pinecone, Vector similarity explained (Essential): https://www.pinecone.io/learn/vector-similarity/
- Voyage 4 blog, shared embedding spaces (Essential): https://blog.voyageai.com/2026/01/15/voyage-4/
