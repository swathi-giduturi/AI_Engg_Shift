# Resource brief: 8.3 Embeddings and similarity

Outcome: turn a set of texts into embeddings, rank them against a question, and explain why a given text ranked where it did. Prerequisites: 1.5, 1.8. JD: P3. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. The sbert.net quickstart was longer than the tool read (last 8,671 characters not read). The Pinecone and PyPI answers are summaries, not verbatim pages. The TOPICS.md "Notes for the content team" section has no note naming 8.3; the general note applies: any topic that calls a model may cost money or need an account, so say so at the top of the lab and offer a local route (section 2, option B).

## 1. Key facts

1. Text embeddings are numerical representations of text that let you measure semantic similarity. Uses named: search, recommendations, anomaly detection. https://platform.claude.com/docs/en/build-with-claude/embeddings
2. "Anthropic does not offer its own embedding model." The Anthropic docs point to Voyage AI by MongoDB as one provider, and say to assess several vendors. https://platform.claude.com/docs/en/build-with-claude/embeddings
3. Factors the docs list for choosing a provider: dataset size and domain specificity, inference performance (lookup speed, end-to-end latency), customization (continued training on private data). https://platform.claude.com/docs/en/build-with-claude/embeddings
4. Python package is `voyageai`. Install: `pip install -U voyageai`. A model API key from Atlas needs version 0.3.7 or later. https://platform.claude.com/docs/en/build-with-claude/embeddings
5. Create the client with `voyageai.Client()`. It reads the environment variable `VOYAGE_API_KEY`. Or pass `voyageai.Client(api_key="<your model API key>")`. https://platform.claude.com/docs/en/build-with-claude/embeddings
6. Embed with `vo.embed(texts, model="voyage-4", input_type="document")`. `result.embeddings` is a list of vectors, one per input text. For `voyage-4` each has 1024 floating-point numbers. https://platform.claude.com/docs/en/build-with-claude/embeddings
7. Text models in the latest generation: `voyage-4-large` (best quality), `voyage-4` (balanced), `voyage-4-lite` (lowest latency and cost), `voyage-code-4` (code retrieval). Each has context length 32,000 and dimension 1024 by default (256, 512, 2048 also available). https://platform.claude.com/docs/en/build-with-claude/embeddings
8. `voyage-4-nano` is open-weight (Apache 2.0), downloaded from Hugging Face and run yourself; not available through the Atlas Embedding and Reranking API. https://platform.claude.com/docs/en/build-with-claude/embeddings
9. Other call styles: multimodal models use `multimodal_embed()`, contextualized chunk models use `contextualized_embed()`, rerankers use `rerank()` (reranker: takes a query and a list of documents and returns them ranked by relevance to the query). https://platform.claude.com/docs/en/build-with-claude/embeddings
10. `input_type` means: `"document"` for the texts you search over, `"query"` for the question. The docs say for all retrieval use cases to set it, and "Do not omit `input_type` or set `input_type=None`." https://platform.claude.com/docs/en/build-with-claude/embeddings
11. With `input_type`, a prompt is prepended before embedding. Query: `"Represent the query for retrieving supporting documents: "`. Document: `"Represent the document for retrieval: "`. https://platform.claude.com/docs/en/build-with-claude/embeddings
12. "Voyage AI embeddings are normalized to length 1, so dot-product and cosine similarity are the same." Cosine is equivalent to dot product (dot product is quicker to compute). Cosine and Euclidean distance give identical rankings. https://platform.claude.com/docs/en/build-with-claude/embeddings
13. Quickstart pattern: embed documents, embed the query, `similarities = np.dot(doc_embds, query_embd)`, then `np.argmax(similarities)` gives the best document. https://platform.claude.com/docs/en/build-with-claude/embeddings
14. Matryoshka (shorter) vectors: pass `output_dimension` (for example 256) to the API. To shorten stored vectors, keep the leading dimensions and normalize again. https://platform.claude.com/docs/en/build-with-claude/embeddings
15. `output_dtype` options: `float` (32-bit, default, highest accuracy), `int8`/`uint8` (8-bit integers), `binary`/`ubinary` (bit-packed; returned list is 1/8 of the dimension). Quantization reduces storage by 4x (8-bit) and 32x (1-bit). https://platform.claude.com/docs/en/build-with-claude/embeddings
16. HTTP route: POST `https://ai.mongodb.com/v1/embeddings` with header `Authorization: Bearer $VOYAGE_API_KEY` and JSON body `input`, `model`, `input_type`. The response has `data[i].embedding`, `data[i].index` and `usage.total_tokens`. https://platform.claude.com/docs/en/build-with-claude/embeddings
17. Pricing is not on the Anthropic page; it points to "Model pricing" in the MongoDB docs. https://platform.claude.com/docs/en/build-with-claude/embeddings
18. Euclidean distance is the straight-line distance between two vectors. Dot product adds the products of corresponding components and gives a scalar. Cosine similarity measures the angle between two vectors (dot product divided by the product of the lengths). https://www.pinecone.io/learn/vector-similarity/
19. Cosine similarity is between -1 and 1: 1 same direction, 0 orthogonal, -1 opposite. https://www.pinecone.io/learn/vector-similarity/
20. Rule of thumb: match the metric the embedding model was trained with. Cosine suits semantic search where direction carries the content; with normalized vectors "normalize and use dot product", and the page says the options are mathematically equivalent. https://www.pinecone.io/learn/vector-similarity/
21. Local route: `sentence-transformers` package (`pip install -U sentence-transformers`, Python 3.10 or newer). `SentenceTransformer(...)` loads a model; `model.encode_query(query)` and `model.encode_document(documents)` embed; `model.similarity(query_embedding, document_embeddings)` scores them. https://sbert.net/docs/installation.html and https://sbert.net/docs/quickstart.html
22. The sbert quickstart example output ranks documents by score (e.g. 0.6115 for the Mars sentence, 0.4360 Jupiter, 0.1893 photosynthesis) using model `Qwen/Qwen3-Embedding-0.6B`. https://sbert.net/docs/quickstart.html
23. The same sbert quickstart example (Text tab, Sentence Transformer) runs `print(query_embedding.shape, document_embeddings.shape)` and shows the comment `# (1024,) (3, 1024)`: shape (1024,) for the one query vector and (3, 1024) for the three document vectors with `Qwen/Qwen3-Embedding-0.6B`. https://sbert.net/docs/quickstart.html
24. The Voyage 4 blog post says: "The Voyage 4 series introduces an industry-first capability: shared embedding spaces." and "All models produce compatible embeddings, allowing customers to mix and match models for query and document embedding". So embeddings from different voyage-4 family models can be compared with each other; this is stated for the Voyage 4 series, not for other model families. https://blog.voyageai.com/2026/01/15/voyage-4/
25. Context-length unit: the Anthropic docs table gives `voyage-4` a "Context length" of 32,000 with no unit in the column. In the contextualized-model paragraph the page says: "The 120,000-token limit applies when you set `enable_auto_chunking` to `true`. Otherwise, the total number of tokens across all inputs can't exceed 32,000." That sentence is about the contextualized models (`contextualized_embed()`), not `voyage-4`, so tokens as the unit for `voyage-4` is likely but not stated for it. UPDATE 2026-11-27: the Voyage docs table is headed "Context Length (tokens)", so the unit is tokens (see fact 45). https://platform.claude.com/docs/en/build-with-claude/embeddings and https://docs.voyageai.com/docs/embeddings

### 1b. Deepening key facts (added 2026-11, deepening)

Opened 2026-11-27 through WebFetch (processed text, not raw pages). Statements are limited to what each page said.

**How embedding models work (added 2026-11, deepening)**
26. Sentence Transformer models are "a sequence of Modules"; "Most Sentence Transformer models use the Transformer and Pooling modules." The Transformer module "loads a pretrained transformer model"; the Pooling module "pools the output of the transformer to produce a single vector representation for each input sentence." The page's code uses `Pooling(transformer.get_embedding_dimension(), pooling_mode="mean")`. Only mean pooling is shown in the text I could read. https://sbert.net/docs/sentence_transformer/training_overview.html
27. Qwen3-Embedding-0.6B: 0.6B parameters, 28 layers, 32K context, embedding dimension up to 1024, user-defined output dimensions 32 to 1024 (MRL), instruction-aware. Its Transformers example uses a `last_token_pool` function then L2-normalizes (so this model uses last-token pooling; the page does not name it in prose, my inference from the code). Needs transformers >= 4.51.0 (older raises `KeyError: 'qwen3'`) and sentence-transformers >= 2.7.0. https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
28. Sentence-BERT paper: modifies pretrained BERT with siamese and triplet network structures so embeddings "can be compared using cosine-similarity". Finding the most similar pair among 10,000 sentences drops from about 65 hours (BERT/RoBERTa pair comparison) to about 5 seconds, keeping BERT's accuracy. https://arxiv.org/abs/1908.10084
29. Contrastive training: `MultipleNegativesRankingLoss` takes (anchor, positive) pairs, (anchor, positive, negative) triplets or n-tuples; no labels needed. "the correct pair (query, positive) should have the highest similarity compared to all in-batch alternatives." Other texts in the batch serve as negatives; explicit negatives are extra hard-negative documents. Default name "InfoNCE loss". `scale=20.0` (inverse of temperature, so temperature 0.05); `similarity_fct` default `cos_sim` (if switched to dot product, set scale to 1). Recommends `BatchSamplers.NO_DUPLICATES` so no in-batch negative duplicates the anchor or positive. https://sbert.net/docs/package_reference/sentence_transformer/losses.html
30. The Loss Overview marks `MultipleNegativesRankingLoss` (a.k.a. "InfoNCE or in-batch negatives loss") as a commonly recommended default for (anchor, positive) data, "commonly used to train the top performing embedding models". `CachedMultipleNegativesRankingLoss` "is often used to increase the batch size, resulting in superior performance". https://sbert.net/docs/sentence_transformer/loss_overview.html
31. Hard negatives: `sentence_transformers.util.mine_hard_negatives` "Add[s] hard negatives to a dataset of (anchor, positive) pairs to create (anchor, positive, negative) triplets". Parameters (defaults): `range_min=0`, `range_max=None` (min/max rank of closest matches to consider as negatives), `max_score=None`, `min_score=None`, `margin=None`, `sampling_strategy='top'` (`'top'` or `'random'`), `num_negatives`, `output_format='triplet'` (also `'n-tuple'`, `'labeled-pair'`, `'labeled-list'`). I did not read the descriptions of `margin` and `output_format`. https://sbert.net/docs/package_reference/util/hard_negatives.html
32. The training-overview page does not define in-batch or hard negatives; it only says losses using "in-batch negatives" benefit from no duplicates. Definitions in facts 29 to 31 come from the losses and hard-negatives pages. https://sbert.net/docs/sentence_transformer/training_overview.html

**Model selection: MTEB vs your own data (added 2026-11, deepening)**
33. MTEB "spans 8 embedding tasks covering a total of 58 datasets and 112 languages"; "We find that no particular text embedding method dominates across all tasks." https://arxiv.org/abs/2210.07316
34. MTEB code: `pip install mteb`; calls `mteb.get_model(...)`, `mteb.get_tasks(tasks=[...])`, `mteb.evaluate(model, tasks=tasks)`; CLI `mteb run`. Leaderboard: https://huggingface.co/spaces/mteb/leaderboard (listed on the repo page; I did not open the leaderboard itself). The repo README says nothing about overfitting or contamination. https://github.com/embeddings-benchmark/mteb
35. BEIR (18 datasets, zero-shot): BM25 is "a robust baseline"; dense and sparse neural models are "computationally more efficient" but "often underperform other approaches"; re-ranking and late-interaction models gave the best average zero-shot results "at high computational costs". https://arxiv.org/abs/2104.08663
36. Qwen3-Embedding-0.6B model card reports MTEB Multilingual 64.33 (mean task) / 56.00 (mean type), MTEB Eng v2 70.70 / 64.88, C-MTEB 66.33 / 67.45. These are the vendor's own numbers. https://huggingface.co/Qwen/Qwen3-Embedding-0.6B

**Symmetric vs asymmetric, query prefixes (added 2026-11, deepening)**
37. Symmetric search: query and corpus entries "are of about the same length and have the same amount of content." Asymmetric: "a short query (like a question or some keywords)"; "For asymmetric tasks, flipping the query and the entries in your corpus usually does not make sense." "It is critical that you choose the right model for your type of task." https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html
38. `SentenceTransformer.encode_query` and `encode_document` use a predefined "query" or "document" prompt if the model's `prompts` dictionary has one. If the model was not trained with prompts, "all three methods will return identical embeddings" (encode, encode_query, encode_document). https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html
39. Qwen3-Embedding: pass `prompt_name="query"` to `model.encode` for queries, none for documents. Card says omitting the query-side instruction in most retrieval scenarios can reduce retrieval performance by about 1% to 5%; using instructions improves most downstream tasks by roughly 1% to 5%. https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
40. Voyage: `input_type` options are `None`, `query`, `document`; the prompts prepended are "Represent the query for retrieving supporting documents:" and "Represent the document for retrieval:". "Embeddings generated with and without the `input_type` argument are compatible." (This sits beside the Anthropic page's warning not to omit it; the Voyage page recommends specifying it.) https://docs.voyageai.com/docs/embeddings

**Scores are not calibrated (added 2026-11, deepening)**
41. Anisotropy paper (Ethayarajh 2019), about contextualized word representations in BERT/ELMo/GPT-2, not sentence embedding models: "the contextualized representations of all words are not isotropic in any layer"; same word in different contexts still has greater cosine similarity than two different words, but "this self-similarity is much lower in upper layers". Use only as background for why raw cosine values are model-specific. https://arxiv.org/abs/1909.00512
42. The sbert quickstart scores (0.6115, 0.4360, 0.1893) and the Qwen example show scores differ by model. I found no official page stating that an absolute cosine threshold is not portable across models; this is team advice (section 7), not a sourced fact.

**Token limits, truncation, batching, rate limits, cost (added 2026-11, deepening)**
43. Voyage `truncation` parameter: "Whether to truncate the input texts to fit within the context length." Default True: over-length input "will be truncated to fit within the context length"; if False, "an error will be raised if any given text exceeds the context length." So with the default, over-length text is cut with no error. https://docs.voyageai.com/docs/embeddings
44. Voyage embed limits: list length at most 1,000 texts per request. Total tokens per request: 1M for `voyage-4-lite`/`voyage-3.5-lite`; 320K for `voyage-4`/`voyage-3.5`/`voyage-2`; 120K for `voyage-4-large`/`voyage-3-large`/`voyage-code-3`. https://docs.voyageai.com/docs/embeddings
45. Context length is in tokens: the table column is "Context Length (tokens)". `voyage-4-large`, `voyage-4`, `voyage-4-lite`, `voyage-code-4`, `voyage-finance-2`: 32,000; `voyage-law-2`: 16,000; `voyage-4-nano` (open weight): 32,000. https://docs.voyageai.com/docs/embeddings
46. Count tokens: `voyageai.Client.count_tokens(texts: List[str], model: str)` returns total tokens as an int; `vo.tokenize(texts, model=...)` returns `tokenizers.Encoding` objects (read `.tokens`). Always pass `model`: "If "model" is unspecified, the old tokenizer will be loaded, which may produce mismatched results." Voyage tokens are on average 1.1 to 1.2 times `tiktoken` counts; rule of thumb about 5 characters per token. https://docs.voyageai.com/docs/tokenization
47. Voyage rate limits (Tier 1, organization): `voyage-4` and `voyage-code-4` 8M TPM / 2000 RPM; `voyage-4-large` 3M TPM / 2000 RPM; `voyage-4-lite` 16M TPM / 2000 RPM. Tier 1 needs a payment method; Tier 2 at least $100 paid (2x limits); Tier 3 at least $1000 paid (3x). Exceeding a limit returns code 429. https://docs.voyageai.com/docs/rate-limits
48. Voyage retry advice: pace requests (example `time.sleep(0.1)`), and use exponential backoff with jitter after a 429 (example waits 1, 2, 4 seconds; tenacity `wait_random_exponential(multiplier=1, max=60)`, `stop_after_attempt(6)`). Larger batches use fewer requests (512 documents at batch size 128 is 4 requests); page examples use batch size 128; the page gives no max batch size beyond the API limit. https://docs.voyageai.com/docs/rate-limits
49. Voyage prices per million tokens: `voyage-4-large` $0.12, `voyage-4` $0.06, `voyage-4-lite` $0.02, `voyage-code-4` $0.12; first 200 million tokens free per account for these models. Checked 2026-11-27 on the docs.voyageai.com page, which is not the MongoDB page named earlier; the two could differ. https://docs.voyageai.com/docs/pricing
50. Cost estimate pattern (arithmetic, mine): tokens = `count_tokens(...)`; cost = tokens / 1,000,000 x price. Example: 1M tokens on `voyage-4` is $0.06 at the listed price.

**Known weaknesses (added 2026-11, deepening)**
51. Negation: NevIR (arXiv 2305.07614) asks IR models to rank two documents that differ only by negation. Most models, including state-of-the-art, "do not consider negation" and score no better than chance; cross-encoders did best, late-interaction next, bi-encoders and sparse neural models last. Continued fine-tuning on contrastive negation documents and a larger model help, but a large gap to humans remains. https://arxiv.org/abs/2305.07614
52. Domain shift: BEIR (fact 35) shows zero-shot dense retrieval often underperforms, and BM25 is a robust baseline. https://arxiv.org/abs/2104.08663
53. Numbers, rare entities, product or error codes, and multilingual quality: I found no official page that states these as embedding weaknesses. Not sourced; see sections 7 and 8.

**Fine-tuning, re-embedding, migration (added 2026-11, deepening)**
54. Minimal fine-tune (sbert): `SentenceTransformerTrainer(model=model, train_dataset=train_dataset, loss=loss)` then `trainer.train()`; the page says "We only have to specify the trainer with the model, training arguments (optional), training dataset". Dataset: "The names of these columns are irrelevant, only the order matters"; reorder with `Dataset.select_columns`. "Sadly, there is no single loss function that works best for all use-cases." https://sbert.net/docs/sentence_transformer/training_overview.html
55. Voyage compatibility: "All embeddings created with the 4 series are compatible with each other" (`voyage-4-large`, `voyage-4`, `voyage-4-lite`, `voyage-4-nano`). The page does not say whether 3.x and 4 embeddings are compatible or whether you must re-embed when switching families. https://docs.voyageai.com/docs/embeddings
56. The Anthropic embeddings page (fact 3) lists "Customization: options for continued training on private data, or specialization of models for very specific domains" as a factor when choosing a provider. The Voyage embeddings page does not mention it. I did not find a Voyage fine-tuning how-to page in this run. https://platform.claude.com/docs/en/build-with-claude/embeddings

**Sparse vs dense (added 2026-11, deepening)**
57. `SparseEncoder` "Calculates sparse vector representations where most dimensions are zero." One dimension per vocabulary token; example output shape `[3, 30522]` with model `naver/splade-cocondenser-ensembledistil`, "Typically >99% zeros". Calls: `model.encode()`, `model.similarity()` (dot product by default), `SparseEncoder.sparsity()`, plus `encode_query()` and `encode_document()`. https://sbert.net/docs/sparse_encoder/usage/usage.html
58. Stated advantages of sparse: efficiency for large-scale retrieval; "Often more interpretable than dense embeddings, with non-zero dimensions corresponding to specific tokens"; "Complementary to dense embeddings, enabling hybrid search systems". https://sbert.net/docs/sparse_encoder/usage/usage.html
59. Dense Voyage and Qwen vectors are 1024 numbers by default, all non-zero in general (facts 6, 27), versus a sparse vector with vocabulary-size dimensions and mostly zeros (fact 57). BM25 as the non-neural lexical baseline: fact 35. Hybrid search is built in 8.7.

## 2. Setup facts

- A. Hosted (Voyage AI via MongoDB Atlas): needs a MongoDB Atlas account. In an Atlas project choose "AI Model APIs", "Create model API key". Then `export VOYAGE_API_KEY="<your model API key>"`. https://platform.claude.com/docs/en/build-with-claude/embeddings
- A. Install: `pip install -U voyageai numpy` (`numpy` is used by the docs' quickstart; the docs do not give a combined command). Latest `voyageai` on PyPI is 0.6.0, released Nov 10 2026, Python >=3.9,<3.15. https://pypi.org/project/voyageai/
- A. Model ID used in docs examples: `voyage-4`. Cost: pay per token; prices read 2026-11-27 on https://docs.voyageai.com/docs/pricing (see fact 49 and the deepening setup facts below). The Anthropic page points to the MongoDB "Model pricing" page instead; that page was not opened, so parity is unverified. The key must never appear in code or logs (topic 1.6).
- B. Local, no account, no API cost: `pip install -U sentence-transformers` (Python 3.10+; docs recommend PyTorch 2.2+ and transformers v5.0+). The model downloads on first use. https://sbert.net/docs/installation.html
- B. Docs example model: `Qwen/Qwen3-Embedding-0.6B`. Model download size and speed were not checked. https://sbert.net/docs/quickstart.html
- Environment: no Anthropic API key is needed for this topic.

### Setup facts (added 2026-11, deepening)
- Prices (per 1M tokens): `voyage-4-large` $0.12, `voyage-4` $0.06, `voyage-4-lite` $0.02, `voyage-code-4` $0.12; first 200M tokens free per account. https://docs.voyageai.com/docs/pricing (replaces "not opened" above)
- Tier 1 rate limits need a payment method on the Voyage account. https://docs.voyageai.com/docs/rate-limits
- Token counting needs no extra install: `vo.count_tokens(texts, model="voyage-4")` (same `voyageai` package; check whether it makes a network call, not stated on the page). https://docs.voyageai.com/docs/tokenization
- Qwen local route verified on the model card: needs `transformers>=4.51.0` and `sentence-transformers>=2.7.0`; Qwen3-Embedding-0.6B is 0.6B parameters. Download size not stated. https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
- MTEB: `pip install mteb` (optional, benchmark runs are heavy). https://github.com/embeddings-benchmark/mteb
- Fine-tuning needs `datasets` (`from datasets import load_dataset`) plus sentence-transformers; the page's example model `microsoft/mpnet-base` and dataset `sentence-transformers/all-nli` ("triplet"). GPU need and run time not stated; do not assume a laptop can train in reasonable time. https://sbert.net/docs/sentence_transformer/training_overview.html
- Sparse route: `SparseEncoder` with `naver/splade-cocondenser-ensembledistil`; the usage page shows no install command. https://sbert.net/docs/sparse_encoder/usage/usage.html

## 3. Reference code

### A. Embed and rank with Voyage AI (from the official quickstart)
Source: https://platform.claude.com/docs/en/build-with-claude/embeddings

```python
import voyageai
import numpy as np

vo = voyageai.Client()

documents = [
    "The Mediterranean diet emphasizes fish, olive oil, and vegetables, believed to reduce chronic diseases.",
    "Photosynthesis in plants converts light energy into glucose and produces essential oxygen.",
    "20th-century innovations, from radios to smartphones, centered on electronic advancements.",
    "Rivers provide water, irrigation, and habitat for aquatic species, vital for ecosystems.",
    "Apple's conference call to discuss fourth fiscal quarter results and business updates is scheduled for Thursday, November 2, 2023 at 2:00 p.m. PT / 5:00 p.m. ET.",
    "Shakespeare's works, like 'Hamlet' and 'A Midsummer Night's Dream,' endure in literature.",
]
doc_embds = vo.embed(documents, model="voyage-4", input_type="document").embeddings

query = "When is Apple's conference call scheduled?"
query_embd = vo.embed([query], model="voyage-4", input_type="query").embeddings[0]

# Voyage AI embeddings are normalized to length 1, so dot-product
# and cosine similarity are the same.
similarities = np.dot(doc_embds, query_embd)

retrieved_id = np.argmax(similarities)
print(documents[retrieved_id])
```

Changes from the original: the doc shows these as separate snippets; I joined them into one script (imports merged, `vo = voyageai.Client()` once). Code lines themselves unchanged. Expected output per docs: the fifth document (Apple call).

### B. Local embedding and similarity with sentence-transformers
Source: https://sbert.net/docs/quickstart.html (lines quoted from the fetched summary; the full snippet and its `query`/`documents` lists were not shown to me)

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")
query_embedding = model.encode_query(query)
document_embeddings = model.encode_document(documents)
scores = model.similarity(query_embedding, document_embeddings)[0]
```

Re-checked 2026-11-26: the page also shows `print(query_embedding.shape, document_embeddings.shape)` with the output comment `# (1024,) (3, 1024)` (query shape, then three documents).

Changes: assembled from individual lines the page showed; `query` and `documents` must be defined by the learner (not copied from the page, which I could not see in full). Treat as a sketch to check by running. The `print(...)` line and the shape comment are from the page; I did not add them to the sketch above.

### Reference code (added 2026-11, deepening)

### C. Count tokens and estimate cost (Voyage)
Source: https://docs.voyageai.com/docs/tokenization
```python
import voyageai

vo = voyageai.Client()
texts = [
    "The Mediterranean diet emphasizes fish, olive oil, and vegetables, believed to reduce chronic diseases.",
    "Photosynthesis in plants converts light energy into glucose and produces essential oxygen."
]
total_tokens = vo.count_tokens(texts, model="voyage-4-large")
print(total_tokens)  # Output: 32
```
Unchanged. (Cost = tokens / 1e6 x price is my arithmetic, not on the page.)

### D. Query prompt with a local model (Qwen3-Embedding)
Source: https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")

queries = ["What is the capital of China?", "Explain gravity"]
documents = [
    "The capital of China is Beijing.",
    "Gravity is a force that attracts two bodies towards each other. ...",
]

query_embeddings = model.encode(queries, prompt_name="query")
document_embeddings = model.encode(documents)
similarity = model.similarity(query_embeddings, document_embeddings)
print(similarity)
```
Unchanged as returned by the fetch tool; the document string was shortened with "..." by that tool, so the full original text of the second document was not seen. Replace with your own text.

### E. Minimal contrastive fine-tune (sbert)
Source: https://sbert.net/docs/sentence_transformer/training_overview.html
```python
from datasets import load_dataset
from sentence_transformers import SentenceTransformer, SentenceTransformerTrainer
from sentence_transformers.sentence_transformer.losses import MultipleNegativesRankingLoss

model = SentenceTransformer("microsoft/mpnet-base")
train_dataset = load_dataset("sentence-transformers/all-nli", "triplet", split="train[:10000]")
loss = MultipleNegativesRankingLoss(model)

trainer = SentenceTransformerTrainer(model=model, train_dataset=train_dataset, loss=loss)
trainer.train()
```
Unchanged as returned by the fetch tool (a summary; check the import path of `MultipleNegativesRankingLoss` against the installed version). Not run. Does not show a hard-negative step.

## 4. Versions (as of 2026-11-25)

- `voyageai` Python package: 0.6.0, released Nov 10 2026, Python >=3.9,<3.15. https://pypi.org/project/voyageai/
- Atlas model API key needs `voyageai` >= 0.3.7. https://platform.claude.com/docs/en/build-with-claude/embeddings
- Voyage latest-generation text model IDs: `voyage-4-large`, `voyage-4`, `voyage-4-lite`, `voyage-code-4`, `voyage-4-nano`. Rerankers: `rerank-3`, `rerank-3-lite`. Same page.
- `sentence-transformers`: installation page shows no version number; recommends Python 3.10+. https://sbert.net/docs/installation.html
- Voyage 4 blog post dated 2026/01/15 (URL path). https://blog.voyageai.com/2026/01/15/voyage-4/

### Versions (added 2026-11, deepening; checked 2026-11-27)
- Qwen3-Embedding-0.6B needs transformers >= 4.51.0, sentence-transformers >= 2.7.0. https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
- `mteb`: no version shown on the page I read. https://github.com/embeddings-benchmark/mteb
- Voyage docs pages (embeddings, rate-limits, pricing, tokenization) show no package version.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Anthropic docs: Embeddings | https://platform.claude.com/docs/en/build-with-claude/embeddings | Provider choice, Voyage models, `embed()`, `input_type`, similarity, quantization, quickstart | 1.5, 1.8 | 25 min | Essential |
| Pinecone: Vector similarity explained | https://www.pinecone.io/learn/vector-similarity/ | Euclidean, dot product, cosine, which to choose | basic Python | 20 min | Essential |
| Sentence Transformers quickstart | https://sbert.net/docs/quickstart.html | Local embedding with no API account; `similarity` | Python 3.10+ | 20 min | Optional (local route) |
| Sentence Transformers installation | https://sbert.net/docs/installation.html | Install command and versions | pip | 5 min | Optional |
| Voyage AI blog: Voyage 4 | https://blog.voyageai.com/2026/01/15/voyage-4/ | Shared embedding spaces; voyage-4 family models produce compatible embeddings (mix query and document models) | 1.5 | 10 min | Essential |
| voyageai on PyPI | https://pypi.org/project/voyageai/ | Current package version | none | 2 min | Optional |

### Resources (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Voyage docs: Text embeddings | https://docs.voyageai.com/docs/embeddings | `truncation`, limits, context length in tokens, `input_type`, 4-series compatibility | 8.3 basics | 15 min | Essential |
| Voyage docs: Rate limits | https://docs.voyageai.com/docs/rate-limits | TPM/RPM tiers, 429, backoff with jitter, batching | HTTP basics (1.5) | 10 min | Essential |
| Voyage docs: Tokenization and Pricing | https://docs.voyageai.com/docs/tokenization , https://docs.voyageai.com/docs/pricing | `count_tokens`, price per 1M tokens | 1.8 | 10 min | Essential |
| Sentence Transformers: Semantic search | https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html | Symmetric vs asymmetric, `encode_query` | 8.3 basics | 20 min (first 100k chars read) | Essential |
| Sentence Transformers: Losses and training overview | https://sbert.net/docs/package_reference/sentence_transformer/losses.html , https://sbert.net/docs/sentence_transformer/training_overview.html | Pooling, InfoNCE/in-batch negatives, fine-tuning | Python | 40 min | Optional |
| MTEB paper, BEIR paper, NevIR paper | https://arxiv.org/abs/2210.07316 , https://arxiv.org/abs/2104.08663 , https://arxiv.org/abs/2305.07614 | Benchmarks and known failure (negation); only abstracts read | none | 15 min | Optional |
| Sentence Transformers: SparseEncoder | https://sbert.net/docs/sparse_encoder/usage/usage.html | Sparse vs dense | 8.3 basics | 15 min | Optional |

## 6. Maturity

Established for embeddings plus cosine/dot-product ranking as a retrieval building block. Specific model names and prices change quickly (the docs list previous-generation models and refer to a lifecycle page), so treat model IDs as Emerging and re-check before teaching. Basis: the docs themselves mark generations and point to a deprecation page; this is my reading, not a stated maturity label.

## 7. Team advice, not from the docs

- To "explain why a text ranked where it did", show the score for every text, sorted, plus the query. Embedding scores cannot be decomposed word by word, so the honest explanation is the score gap and meaning overlap; do not claim keyword reasons.
- Add a test pair: a paraphrase with no shared words, and a text sharing words but with a different meaning, to show where embeddings help and where they mislead.
- Show the effect of omitting `input_type` or swapping query/document roles on scores. Do this only after the docs' warning is taught.
- Never compare vectors from different models or dimensions. Store the model ID with the vectors.
- Cache embeddings to disk so re-runs cost nothing. A fixed small corpus (6-12 sentences) keeps cost trivial.
- Offer a fake deterministic embedder (hand-made vectors) as a third no-cost route for unit tests.
- Link tokens (1.8) to the input limit: texts over the model's context length need handling; that leads into chunking (topic 8.5).

### Maturity (added 2026-11, deepening)
Dense embeddings for retrieval, MTEB-style benchmarking and contrastive fine-tuning with in-batch negatives: Established (stable library docs and papers). Shared embedding spaces across a model family and specific model IDs and prices: Emerging. My classification, not a stated label.

### Team advice (added 2026-11, deepening), not from the docs
- Choose a model by running 20 to 50 real question/answer pairs from your own data and measuring hit rate at k; use MTEB only to shortlist (MTEB itself says no method wins everywhere).
- Do not hard-code a score threshold like 0.7. Score distributions differ by model, so calibrate a cutoff per model on your own labelled pairs.
- Always set `truncation=False` in tests so over-length input fails loudly; in production, chunk first (8.4/8.5) and count tokens with `count_tokens`.
- Wrap embed calls with backoff on 429, batch up to the token cap, cache by hash of (model, text), and log tokens used.
- Store model ID, dimension and `input_type` with each vector. Switching models means re-embedding the whole corpus unless the vendor states compatibility (only the Voyage 4 series does in the pages I read). Keep the old index until the new one passes your eval set.
- Build a small adversarial set (negation, numbers, IDs/error codes, rare names, another language) and show learners the failures; pair with BM25 or sparse for exact tokens (8.7).
- Explaining a rank: print the query, each text, its score, and rank; for sparse models, inspect non-zero token weights, which is the only built-in word-level explanation the docs mention.

## 8. Could not verify

- Voyage prices and the 200M free tokens were read on docs.voyageai.com/docs/pricing (fact 49). Only parity with the MongoDB "Model pricing" page (not opened) is unverified.
- Full sbert quickstart text (last 8,671 characters unread) and its model download size.
- Whether the Pinecone article's exact wording matches my summary (tool returned a summary).
- Whether Voyage keys via Atlas require a payment method; not stated on the pages I read.
- Unit of the 32,000 context length for `voyage-4`: confirmed as tokens. The Anthropic table gives no unit, but the Voyage table is headed "Context Length (tokens)" (fact 45, https://docs.voyageai.com/docs/embeddings).
- No lesson.md for prerequisites 1.5 and 1.8 was checked for naming consistency.

### Could not verify (added 2026-11, deepening)
- Official statement that absolute similarity thresholds are not portable (only the anisotropy paper on word representations, a different setting).
- Embedding weaknesses with numbers, rare entities, codes, multilingual: no source found. Negation (NevIR) and domain shift (BEIR) are sourced from abstracts only.
- Full Qwen/pooling description in prose, Sentence Transformers pooling modes beyond mean, text of `margin` and `output_format` parameter descriptions, last ~37k characters of the losses page and 15k of the semantic-search page.
- Voyage fine-tuning how-to; whether 3.x and 4-series embeddings are compatible; MongoDB pricing vs docs.voyageai.com pricing parity.
- Whether `count_tokens` is local or a network call.
- MTEB leaderboard page not opened; Qwen MTEB scores are vendor-reported.
- All code is unrun.
