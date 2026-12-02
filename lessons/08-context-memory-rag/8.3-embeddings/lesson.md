# 8.3 Embeddings and similarity

**Outcome:** you can turn a set of texts into embeddings, rank them against a question, and explain why a given text ranked where it did.

**Maturity:** the core practice in this lesson is **Established**: turn texts into embeddings, then rank them with cosine similarity or dot product. It is a standard building block of retrieval. Treat the specific model names as **Emerging**: the docs list model generations and point to a deprecation page, so model IDs and prices change quickly. Re-check them before you run anything. (This maturity label is the content team's reading of the docs. The docs do not state a label themselves.) ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**Cost note:** this topic has two routes. The hosted route (Voyage AI) needs a MongoDB Atlas account and is paid per token. Updated 2026-11-27: the Voyage pricing page (docs.voyageai.com) lists `voyage-4-large` at $0.12, `voyage-4` at $0.06, `voyage-4-lite` at $0.02 and `voyage-code-4` at $0.12 per million tokens, with the first 200 million tokens free per account for these models. The Anthropic page points to the MongoDB pricing page instead, which was not opened, so the two could differ. Re-check before you spend. ([voyage-pricing](https://docs.voyageai.com/docs/pricing)) The local route (`sentence-transformers`) needs no account and has no API cost, but it downloads a model on first use. No Anthropic API key is needed for this topic. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings), [sbert-install](https://sbert.net/docs/installation.html))

---

## 1. Why this matters

**In the job description**

- **P3** — "Knowledge of retrieval-augmented generation (RAG), vector databases, and context engineering techniques." Retrieval means finding the few texts that matter for a question. Embeddings and similarity are how that finding is done. This topic supports P3. It does not cover it alone: 8.4 (vector databases) and 8.5 (the RAG pipeline) build directly on it.

**In real systems**

Text embeddings are numerical representations of text that let you measure how close two texts are in meaning. The docs name three uses: search, recommendations and anomaly detection. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

In this curriculum the use is search. In 1.8 you learned that a model can only work with what fits in its context window. A company's documents do not fit. So a system must pick the few passages that matter for the question and send only those. Embeddings are the picking step.

One fact surprises many people: "Anthropic does not offer its own embedding model." The Anthropic docs point to Voyage AI by MongoDB as one provider, and tell you to assess several vendors. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

---

## 2. Prerequisites

You need two earlier topics.

- **1.5 Calling HTTP APIs.** You must know what a request, a response, a header and a JSON body are. The hosted embedding service is an HTTP API. The Python package in this lesson makes that HTTP call for you.
- **1.8 Tokens and context windows.** You must know what a token is and that a model has a limit on how much text it can take at once. Embedding models have such a limit too, and the hosted route is billed per token.

Through 1.8 you also have **1.6** (loading an API key from an environment variable and keeping it out of code and logs). The hosted route uses a key that way.

Nothing else is assumed beyond basic Python. You do not need to know any linear algebra. Every piece of maths in this lesson is defined here, with numbers you can check by hand. The examples use one function from the `numpy` package (`np.dot`). It is explained where it appears.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 A vector

A **vector** is a list of numbers, such as `[0.6, 0.8]`. Each number is called a **component**. The count of numbers is the vector's **dimension**. `[0.6, 0.8]` has dimension 2.

You can picture a 2-dimension vector as an arrow on graph paper, starting at the origin and ending at the point (0.6, 0.8). An arrow has a **direction** (where it points) and a **length** (how long it is). To compute the length, square each component, add the squares, then take the square root. For `[0.6, 0.8]` that is the square root of 0.36 + 0.64 = 1, so its length is 1. (Basic maths, written by the content team.)

### 3.2 An embedding

An **embedding** is a vector that represents a piece of text. An **embedding model** is the program that reads the text and produces that vector. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

The useful property is this: texts with similar meaning get vectors that are close to each other. That is what "let you measure semantic similarity" means. **Semantic** means "about meaning". ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

Real embeddings are much longer than two numbers. With the model `voyage-4`, each embedding is a list of 1024 floating-point numbers (decimal numbers, such as 0.0132). ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

You cannot draw 1024 dimensions. But the arithmetic is the same as for 2 dimensions, so we learn it in 2.

An embedding model is not a chat model. A chat model is a program that takes text and writes text. An embedding model does not write text. You give it text and it gives you numbers.

### 3.3 Three ways to measure "close"

The Pinecone article describes three measures. ([pinecone](https://www.pinecone.io/learn/vector-similarity/))

**Dot product.** Multiply the matching components of two vectors, then add the results. The answer is one number (a **scalar**).

```text
a = [0.6, 0.8]     b = [1.0, 0.0]
dot(a, b) = 0.6 * 1.0 + 0.8 * 0.0 = 0.6
```

**Cosine similarity.** It measures the angle between two vectors. It is the dot product divided by the product of the two lengths. Because it divides by the lengths, only direction counts. The result is between -1 and 1:

| Cosine similarity | Meaning |
|---|---|
| 1 | The two vectors point in the same direction. |
| 0 | They are **orthogonal**: at a right angle, unrelated. |
| -1 | They point in opposite directions. |

Source for the table: [pinecone](https://www.pinecone.io/learn/vector-similarity/)

**Euclidean distance.** The straight-line distance between the two arrow tips. Here a smaller number means closer. With the other two measures a larger number means closer. This follows from the definition of distance (team explanation). The Pinecone article supplies the definitions of the three measures. ([pinecone](https://www.pinecone.io/learn/vector-similarity/))

### 3.4 Normalized vectors make the choice easy

To **normalize** a vector means to scale it so that its length is exactly 1. Its direction does not change.

"Voyage AI embeddings are normalized to length 1, so dot-product and cosine similarity are the same." ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

You can see why from the cosine formula. Cosine is the dot product divided by the product of the lengths. If both lengths are 1, you divide by 1 times 1, so nothing changes.

Two more facts follow for these normalized embeddings. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

- Dot product is quicker to compute than cosine, and gives the same answer. So use dot product.
- Cosine similarity and Euclidean distance give identical rankings.

The general rule of thumb from the Pinecone article: use the measure the embedding model was trained with. Cosine suits semantic search, where direction carries the content. With normalized vectors the advice is "normalize and use dot product". ([pinecone](https://www.pinecone.io/learn/vector-similarity/))

### 3.5 Documents and queries

Two words are used all through retrieval.

- A **document** is one of the texts you search over.
- A **query** is the question you search with.

The Voyage API asks you to say which one you are embedding, with a setting called `input_type`. Use `"document"` for the texts you search over and `"query"` for the question. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

What the setting does: a short instruction is put in front of your text before it is embedded. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

| `input_type` | Text added in front |
|---|---|
| `"query"` | `"Represent the query for retrieving supporting documents: "` |
| `"document"` | `"Represent the document for retrieval: "` |

So the same sentence gives a different vector depending on the role you give it. The docs say to set `input_type` for all retrieval use cases, and state: "Do not omit `input_type` or set `input_type=None`." ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

### 3.6 Ranking

To **rank** is to sort the documents from most similar to least similar to the query. You compute one score per document, then sort by score. The top of the list is the best match.

### 3.7 Explaining a rank

This part is the content team's advice. It is not from the docs.

An embedding score cannot be broken down word by word. There is no line in the output that says "this document scored high because it contains the word *Apple*". So an honest explanation has three parts:

1. **The full table.** Show the query and the score of every document, sorted.
2. **The gap.** Say how far the text is from the one above it and the one below it. A text that wins by 0.30 is a clear winner. A text that wins by 0.01 is close to a tie.
3. **The meaning overlap.** Say, in words, what meaning the text shares with the query and what it does not. Present this as your reading, not as something the model reported.

Do not claim a keyword reason. You cannot prove it from the scores.

One exception exists. A **sparse** model (section 3.12) keeps one weight per vocabulary token, and the Sentence Transformers docs say its non-zero dimensions correspond to specific tokens, so it is "often more interpretable than dense embeddings". For a sparse model you can list the non-zero token weights. That is the only built-in word-level explanation the docs mention. ([sbert-sparse](https://sbert.net/docs/sparse_encoder/usage/usage.html))

I could not confirm a named `SparseEncoder` call that lists the top tokens with their weights. The brief records only `encode()`, `similarity()`, `sparsity()`, `encode_query()` and `encode_document()`, and the usage page I read did not show such a helper. So do not guess one. The hand-made version is in lab step 13. The idea is the same one you can do yourself: take the sparse vector from `encode()`, find which positions are non-zero, and look each position up as a vocabulary token (team explanation; check the exact calls on the usage page).

### 3.8 How an embedding model works inside (added 2026-11, deepening)

You do not need this to use embeddings. You need it to understand why the failure modes in section 7 exist.

**Encoder and pooling.** A Sentence Transformer model is "a sequence of Modules". Most use two: a **Transformer** module and a **Pooling** module. The Transformer module "loads a pretrained transformer model". It turns the text into one output vector per token (team explanation, not from the page). The Pooling module "pools the output of the transformer to produce a single vector representation for each input sentence". To **pool** is to squash many vectors into one. The docs' example uses `pooling_mode="mean"` (the average of the token vectors); other modes exist but the page text I could read shows only mean. ([sbert-training](https://sbert.net/docs/sentence_transformer/training_overview.html))

The Qwen3-Embedding-0.6B model card (0.6B parameters, 28 layers, up to 1024 dimensions) uses a function called `last_token_pool` and then L2-normalizes the result. L2-normalize means scale to length 1. From that code I infer that this model takes the last token's output as the text vector. The page does not say so in prose, so treat that as an inference. ([qwen-card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B))

**Why it is fast.** The Sentence-BERT paper changed a pretrained BERT model with siamese and triplet network structures so that its embeddings "can be compared using cosine-similarity". It reports that finding the most similar pair among 10,000 sentences drops from about 65 hours (comparing every pair through BERT/RoBERTa) to about 5 seconds, with BERT's accuracy kept. Plain definitions (team explanation, not from the paper text I read): BERT and RoBERTa are pretrained transformer models, the kind of model the Transformer module loads. A siamese network structure runs two texts through the same model with the same weights, so each text gets its own vector. A triplet structure does the same with three texts: an anchor, a text that matches it and a text that does not. This is the reason documents can be embedded once and compared later. ([sbert-paper](https://arxiv.org/abs/1908.10084))

**Contrastive training.** The model learns by being shown which texts belong together.

- **MultipleNegativesRankingLoss** takes (anchor, positive) pairs, (anchor, positive, negative) triplets, or longer tuples. It needs no labels. Its goal: "the correct pair (query, positive) should have the highest similarity compared to all in-batch alternatives."
- **In-batch negatives** are the other texts in the same training batch. They serve as wrong answers for free. An explicit **hard negative** is an extra document you add that looks relevant but is not the answer.
- Its default name is "InfoNCE loss". Parameters: `scale=20.0` (the inverse of temperature, so temperature 0.05; temperature is a number that makes the loss more or less sharp in separating the right pair from the wrong ones, a team explanation) and `similarity_fct` (default `cos_sim`; if you switch to dot product, set `scale` to 1).
- The docs recommend `BatchSamplers.NO_DUPLICATES`, so that no in-batch negative is a duplicate of the anchor or positive.
- The Loss Overview marks it as a commonly recommended default for (anchor, positive) data, "commonly used to train the top performing embedding models". `CachedMultipleNegativesRankingLoss` "is often used to increase the batch size, resulting in superior performance".

([sbert-losses](https://sbert.net/docs/package_reference/sentence_transformer/losses.html), [sbert-loss-overview](https://sbert.net/docs/sentence_transformer/loss_overview.html), [sbert-training](https://sbert.net/docs/sentence_transformer/training_overview.html))

**Mining hard negatives.** `sentence_transformers.util.mine_hard_negatives` does what the docs describe as: "Add hard negatives to a dataset of (anchor, positive) pairs to create (anchor, positive, negative) triplets". Parameters and defaults: `range_min=0` and `range_max=None` (the minimum and maximum rank of the closest matches to consider as negatives), `max_score=None`, `min_score=None`, `margin=None`, `sampling_strategy='top'` (or `'random'`), `num_negatives`, and `output_format='triplet'` (also `'n-tuple'`, `'labeled-pair'`, `'labeled-list'`). I did not read the descriptions of `margin` and `output_format`, so check them before use. ([sbert-hardneg](https://sbert.net/docs/package_reference/util/hard_negatives.html))

### 3.9 Symmetric and asymmetric search, and why prefixes exist (added 2026-11, deepening)

- In **symmetric** search, the query and the corpus entries "are of about the same length and have the same amount of content". Example: finding duplicate questions.
- In **asymmetric** search, you have "a short query (like a question or some keywords)" and longer entries. "For asymmetric tasks, flipping the query and the entries in your corpus usually does not make sense."
- The docs add: "It is critical that you choose the right model for your type of task."

([sbert-semsearch](https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html))

Asymmetric tasks need a model chosen for them (sbert-semsearch above). Some models take a role prefix: the `input_type` instruction in 3.5 is one, and Qwen3-Embedding and the Voyage models, shown next, are instruction-aware in the same way. Why a prefix helps is the content team's explanation and is not in the docs: it tells the model which role a text plays. The models below use the idea:

- In Sentence Transformers, `encode_query` and `encode_document` use a predefined "query" or "document" prompt if the model's `prompts` dictionary has one. If the model was not trained with prompts, `encode`, `encode_query` and `encode_document` "will return identical embeddings". ([sbert-semsearch](https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html))
- Qwen3-Embedding: pass `prompt_name="query"` to `model.encode` for queries and nothing for documents. The model card says that omitting the query-side instruction in most retrieval scenarios can reduce retrieval performance by about 1% to 5%. These are the vendor's own figures. ([qwen-card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B))
- Voyage: `input_type` can be `None`, `"query"` or `"document"`. The Voyage docs say "Embeddings generated with and without the `input_type` argument are compatible". The Anthropic page says not to omit it. Our reading (team interpretation; the Voyage page does not define "compatible"): the two pages do not contradict each other. Compatible means the vectors can be compared, and the Anthropic page still says to set it for retrieval. Follow the stricter advice and always set it. ([voyage-embed](https://docs.voyageai.com/docs/embeddings), [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

### 3.10 Choosing a model: benchmarks versus your own data (added 2026-11, deepening)

- **MTEB** (Massive Text Embedding Benchmark) "spans 8 embedding tasks covering a total of 58 datasets and 112 languages". Its main finding: "no particular text embedding method dominates across all tasks". ([mteb-paper](https://arxiv.org/abs/2210.07316))
- You can run it yourself: `pip install mteb`, then `mteb.get_model(...)`, `mteb.get_tasks(tasks=[...])` and `mteb.evaluate(model, tasks=tasks)`, or the command line `mteb run`. A public leaderboard exists at https://huggingface.co/spaces/mteb/leaderboard (listed on the repo page; it was not opened). The repo README says nothing about overfitting or contamination. ([mteb-repo](https://github.com/embeddings-benchmark/mteb))
- **BEIR** tests retrieval on 18 datasets with no training on them (**zero-shot**). BM25 (a classic keyword-matching method) was "a robust baseline". Dense and sparse neural models were "computationally more efficient" but "often underperform other approaches". Re-ranking and late-interaction models gave the best average zero-shot results "at high computational costs". ([beir-paper](https://arxiv.org/abs/2104.08663)) Plain definitions (team explanation, not from the paper abstract): a re-ranking model re-scores a short list of results by reading the query and each document together (the reranker, defined in section 6). A late-interaction model compares query and document token vectors one by one instead of comparing one vector per text.
- Vendor numbers are vendor numbers. For example, the Qwen3-Embedding-0.6B card reports MTEB Multilingual 64.33 (mean task), MTEB Eng v2 70.70 and C-MTEB 66.33. These are the vendor's own results. ([qwen-card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B))

Team advice, not from the docs: use MTEB only to shortlist two or three models. Then take 20 to 50 real question and answer pairs from your own data, and measure **hit rate at k** (the share of questions where the right text is in the top k results). Pick the model that does best on your data.

### 3.11 Scores are not calibrated (added 2026-11, deepening)

A cosine score of 0.6 does not mean "60% similar". The scores depend on the model. The sbert quickstart shows 0.6115, 0.4360 and 0.1893 for one model and one query; `voyage-4` will give different numbers for the same texts. ([sbert-quickstart](https://sbert.net/docs/quickstart.html))

Background on why raw cosine values are model-specific: a 2019 paper on BERT, ELMo and GPT-2 word representations found they "are not isotropic in any layer". **Isotropic** means spread evenly in all directions. The paper is about word representations, not about the sentence embedding models in this lesson, so use it only as background. ([anisotropy-paper](https://arxiv.org/abs/1909.00512))

I found no official page that says an absolute cosine threshold is not portable across models. This is team advice: do not hard-code a cutoff like 0.7. Calibrate a cutoff per model on your own labelled pairs. Ranks (which text is above which) are far more portable than raw scores.

### 3.12 Sparse and dense vectors (added 2026-11, deepening)

Everything so far is a **dense** vector: about 1024 numbers, nearly all non-zero. A **sparse** vector has one dimension per vocabulary token and "most dimensions are zero".

- The Sentence Transformers `SparseEncoder` produces them. With `naver/splade-cocondenser-ensembledistil` the example output shape is `[3, 30522]` for three texts, "Typically >99% zeros".
- Calls: `model.encode()`, `model.similarity()` (dot product by default), `SparseEncoder.sparsity()`, `encode_query()` and `encode_document()`.
- Stated advantages: efficiency for large-scale retrieval; often more interpretable, because non-zero dimensions match specific tokens; and "complementary to dense embeddings, enabling hybrid search systems".

([sbert-sparse](https://sbert.net/docs/sparse_encoder/usage/usage.html))

BM25, the keyword baseline in the BEIR paper, is not a neural model at all. Hybrid search, which combines these, is built in 8.7. The usage page shows no install command, and I did not read an import line for `SparseEncoder`, so check both before use.

### 3.13 Tokens, truncation and silent cutoffs (added 2026-11, deepening)

Every model has a **context length**: the most input it can read. For the Voyage models it is counted in tokens: the table is headed "Context Length (tokens)". `voyage-4-large`, `voyage-4`, `voyage-4-lite`, `voyage-code-4` and `voyage-finance-2` take 32,000; `voyage-law-2` takes 16,000; `voyage-4-nano` takes 32,000. ([voyage-embed](https://docs.voyageai.com/docs/embeddings))

The `truncation` parameter decides what happens to longer text. It means "whether to truncate the input texts to fit within the context length". The default is `True`: over-length input "will be truncated to fit within the context length". Nothing fails and nothing warns. If `False`, "an error will be raised if any given text exceeds the context length". ([voyage-embed](https://docs.voyageai.com/docs/embeddings))

So with the default, the end of a long text is simply not in its vector. A search for something only said at the end will miss. This is why long documents are split into chunks first (8.5).

To count tokens: `vo.count_tokens(texts, model="voyage-4")` returns the total as an int. `vo.tokenize(texts, model=...)` returns `tokenizers.Encoding` objects; read `.tokens`. Always pass `model`: "If model is unspecified, the old tokenizer will be loaded, which may produce mismatched results." Voyage tokens are on average 1.1 to 1.2 times `tiktoken` counts, and a rule of thumb is about 5 characters per token. The page does not say whether `count_tokens` is a local computation or a network call. ([voyage-token](https://docs.voyageai.com/docs/tokenization))

### 3.14 Limits per request, rate limits and cost (added 2026-11, deepening)

**Per-request limits.** A Voyage embed request takes at most 1,000 texts. It also has a cap on total tokens: 1M for `voyage-4-lite`; 320K for `voyage-4`; 120K for `voyage-4-large` and `voyage-code-3`. ([voyage-embed](https://docs.voyageai.com/docs/embeddings))

**Rate limits.** A **rate limit** caps how much you may send per minute. Voyage Tier 1 (per organization): `voyage-4` and `voyage-code-4` 8M TPM (tokens per minute) and 2000 RPM (requests per minute); `voyage-4-large` 3M TPM and 2000 RPM; `voyage-4-lite` 16M TPM and 2000 RPM. Tier 1 needs a payment method. Tier 2 (at least $100 paid) doubles the limits; Tier 3 (at least $1000 paid) triples them. Going over returns HTTP status 429. ([voyage-rate](https://docs.voyageai.com/docs/rate-limits))

**Retries.** The docs advise pacing requests (their example sleeps 0.1 seconds) and using **exponential backoff with jitter** after a 429. That means wait longer after each failure (their example waits 1, 2, 4 seconds), with a small random change so many clients do not retry together. The tenacity example is `wait_random_exponential(multiplier=1, max=60)` with `stop_after_attempt(6)`. Larger batches mean fewer requests: 512 documents at batch size 128 is 4 requests. The page uses batch size 128 and gives no maximum beyond the API limits. ([voyage-rate](https://docs.voyageai.com/docs/rate-limits))

**Cost.** Cost = tokens / 1,000,000 x price per million. (This arithmetic is the content team's, not on the page.) At the listed price, 1M tokens on `voyage-4` is $0.06. Worked case: 50,000 chunks of 300 tokens is 15M tokens, which is $0.90 on `voyage-4` at $0.06, and it fits inside the 200M free tokens. At the 320K per-request cap that is at least 47 requests (15,000,000 / 320,000 = 46.9), but the 1,000-text cap needs 50,000 / 1,000 = 50 requests, so 50 is the real minimum. Both caps apply; take the larger. ([voyage-pricing](https://docs.voyageai.com/docs/pricing))

### 3.15 Known weaknesses (added 2026-11, deepening)

- **Negation.** NevIR asks retrieval models to rank two documents that differ only by negation. Most models, including state-of-the-art ones, "do not consider negation" and scored no better than chance. Cross-encoders did best, then late-interaction models, then bi-encoders and sparse neural models. Fine-tuning on contrastive negation documents and a larger model help, but a large gap to humans remains. ("Bi-encoder" is the kind of model in this lesson: it embeds query and document separately. A cross-encoder reads both together.) This was read from the abstract only. ([nevir-paper](https://arxiv.org/abs/2305.07614))
- **Domain shift.** BEIR shows that zero-shot dense retrieval often underperforms, and BM25 is a robust baseline (see 3.10). ([beir-paper](https://arxiv.org/abs/2104.08663))
- **Numbers, rare names, product or error codes, other languages.** I found no official page that states these as embedding weaknesses, so I do not claim them. Team advice: build a small adversarial set with these cases (and negation), test your model on it, and pair embeddings with BM25 or a sparse model for exact tokens (8.7).

### 3.16 Fine-tuning, re-embedding and migration (added 2026-11, deepening)

- **Fine-tuning** means continuing to train a model on your own pairs. The Sentence Transformers trainer needs only the model, a training dataset and a loss; training arguments are optional. Dataset columns are matched by order, not name ("The names of these columns are irrelevant, only the order matters"); reorder with `Dataset.select_columns`. "Sadly, there is no single loss function that works best for all use-cases." ([sbert-training](https://sbert.net/docs/sentence_transformer/training_overview.html))
- The Anthropic embeddings page lists continued training on private data as a "customization" factor when choosing a provider. I did not find a Voyage fine-tuning how-to. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
- **Migration.** "All embeddings created with the 4 series are compatible with each other" (`voyage-4-large`, `voyage-4`, `voyage-4-lite`, `voyage-4-nano`). The page does not say whether 3.x and 4 embeddings are compatible. ([voyage-embed](https://docs.voyageai.com/docs/embeddings)) Team advice: unless the vendor states compatibility, assume switching models means re-embedding the whole corpus. Store the model ID, dimension and `input_type` with every vector. Keep the old index until the new one passes your eval set.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    D["Documents (list of texts)"] -->|"embed, input_type = document"| M["Embedding model"]
    Q["Query (one question)"] -->|"embed, input_type = query"| M
    M --> DV["Document vectors: one per text, 1024 numbers each"]
    M --> QV["Query vector: 1024 numbers"]
    DV --> S["Dot product of the query vector with each document vector"]
    QV --> S
    S --> SC["One score per document"]
    SC --> R["Sort by score, highest first"]
    R --> T["Ranked list: score + text"]
```

### Step by step

1. **You collect the documents** into a Python list of strings.
2. **You embed the documents.** You call `vo.embed(texts, model="voyage-4", input_type="document")`. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
3. **The package makes an HTTP request for you.** Underneath, this is the kind of call you wrote by hand in 1.5: a POST to `https://ai.mongodb.com/v1/embeddings`, with the header `Authorization: Bearer $VOYAGE_API_KEY` and a JSON body holding `input`, `model` and `input_type`. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
4. **The service adds the document instruction** in front of each text and runs the embedding model. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
5. **The response comes back.** In the raw HTTP response, each item has `data[i].embedding` (the vector) and `data[i].index` (which input it belongs to). `usage.total_tokens` tells you how many tokens you used. In Python you read `result.embeddings`: a list of vectors, one per input text. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
6. **You embed the query** the same way, but with `input_type="query"`. You get one vector. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
7. **You score.** `np.dot(doc_embds, query_embd)` (`np.dot` is numpy's dot product, shown in full in section 5; `doc_embds` and `query_embd` are the document vectors and the query vector) takes the dot product of the query vector with every document vector. The result is one score per document, in the same order as the documents. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
8. **You rank.** Sort the scores from highest to lowest and keep each text next to its score. The docs' quickstart only takes the single best one, with `np.argmax(similarities)`. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
9. **You explain.** Read the table using the three parts from section 3.7.

Notice what does not happen. No chat model is called. Nothing is "asked". Ranking is arithmetic on stored numbers. This means the documents need to be embedded only once. Only the query is embedded at question time.

### Inside the embed call (added 2026-11, deepening)

Steps 4 and 5 hide a few things. Here is what happens inside, using the facts from section 3.

```mermaid
flowchart LR
    T["Text"] --> P["Add role prefix (query or document)"]
    P --> K["Tokenize; cut at context length if truncation = True"]
    K --> E["Transformer: one vector per token"]
    E --> L["Pooling: one vector per text"]
    L --> N["Normalize to length 1"]
    N --> V["Embedding"]
```

1. The role prefix is added (3.5, 3.9).
2. The text is split into tokens. If it is over the context length and `truncation` is `True`, the extra tokens are dropped silently (3.13).
3. The Transformer module turns the tokens into one vector each; the Pooling module combines them into one vector per text (3.8).
4. The vector is normalized, which is why Voyage vectors have length 1 (3.4). The Voyage page states the result; the exact order of these internal steps for Voyage models is the content team's reading, since Voyage does not publish its model internals in the pages I read.
5. Request-level limits sit around all this: at most 1,000 texts and a token cap per request, and a rate limit per minute that returns 429 when exceeded (3.14).

---

## 5. Small working example

There are six samples. The first uses no service at all, so you can check the maths by hand. The second is the real hosted route. The third is the local route. Examples 4 to 6 (added in the deepening pass) cover token counting and retries, query prompts, and fine-tuning.

### Example 1 — the maths with hand-made vectors (learning prototype)

```python
def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

query = [1.0, 0.0]
texts = {
    "same direction": [1.0, 0.0],
    "close": [0.6, 0.8],
    "unrelated": [0.0, 1.0],
    "opposite": [-1.0, 0.0],
}

ranked = sorted(texts.items(), key=lambda item: dot(query, item[1]), reverse=True)
for name, vector in ranked:
    print(f"{dot(query, vector):+.1f}  {name}")
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the dot product definition in the Pinecone article. It is not copied from a docs page. Source for the definition: [pinecone](https://www.pinecone.io/learn/vector-similarity/)

**What each important part does**

- `dot` is the definition from section 3.3: multiply matching components and add.
- Every vector here has length 1, like a Voyage embedding. So the dot product is also the cosine similarity. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
- The vectors are made up by hand. They stand in for embeddings. No model produced them.
- `sorted(..., reverse=True)` is the ranking step: highest score first.
- Work the four scores out on paper before you run it. By hand they are 1.0, 0.6, 0.0 and -1.0, which match the three rows of the cosine table plus one value in between.

### Example 2 — embed and rank with Voyage AI (learning prototype)

Setup for this route: `pip install -U voyageai numpy`, then `export VOYAGE_API_KEY="<your model API key>"`. You create the key in a MongoDB Atlas project under "AI Model APIs", "Create model API key". A key from Atlas needs `voyageai` version 0.3.7 or later. The latest version on PyPI when the brief was built was 0.6.0. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings), [pypi](https://pypi.org/project/voyageai/))

```python
import voyageai
import numpy as np

vo = voyageai.Client()  # reads VOYAGE_API_KEY from the environment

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

ranked = sorted(zip(similarities, documents), reverse=True)
print("Query:", query)
for score, text in ranked:
    print(f"{score:.4f}  {text[:60]}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official quickstart. What we changed: the docs end with `retrieved_id = np.argmax(similarities)` and print only the best document. We replaced those two lines with the last four lines, which print every document with its score, sorted. We also added the comment on the `voyageai.Client()` line. Source: [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)

**What each important part does**

- `voyageai.Client()` builds the client. It reads the key from the `VOYAGE_API_KEY` environment variable. The key never appears in the code, as you learned in 1.6. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
- `documents` is the set of texts to search over. Six sentences on six different subjects.
- `vo.embed(documents, model="voyage-4", input_type="document")` sends all six texts in one call. `.embeddings` is a list of six vectors, one per text, each with 1024 numbers. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
- `vo.embed([query], ..., input_type="query")` embeds the question. Two details matter. The query goes in a list, `[query]`, because `embed` takes a list of texts. And `.embeddings[0]` takes the one vector out of the one-item result.
- The two calls use the same `model` and different `input_type` values. Both points matter (see section 8).
- `np.dot(doc_embds, query_embd)` computes the dot product of the query vector with each of the six document vectors. `similarities` holds six scores, in document order. `np` is the `numpy` package, a library for arithmetic on lists of numbers.
- `zip(similarities, documents)` pairs each score with its text. `sorted(..., reverse=True)` puts the highest score first. This is the ranking.
- The loop prints the score and the first 60 characters of each text. Printing every row, not only the winner, is what lets you explain a rank.

**What to expect.** Per the docs, the best match is the fifth document, the one about Apple's conference call. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) The brief does not record the actual score values, so none are shown here. You will read them from your own run.

**What this prototype does not do**

- It has no error handling. A missing key, a failed request or a timeout will raise an exception (topics 1.5 and 1.6).
- It embeds the documents again on every run. Each run is billed.
- It does not check the size of the texts against the model's limit (section 7).

### Example 3 — the local route with sentence-transformers (learning prototype)

Setup: `pip install -U sentence-transformers`. It needs Python 3.10 or newer. The model downloads on first use. ([sbert-install](https://sbert.net/docs/installation.html))

```python
from sentence_transformers import SentenceTransformer

query = "When is Apple's conference call scheduled?"
documents = [
    "Photosynthesis in plants converts light energy into glucose and produces essential oxygen.",
    "Apple's conference call to discuss fourth fiscal quarter results and business updates is scheduled for Thursday, November 2, 2023 at 2:00 p.m. PT / 5:00 p.m. ET.",
    "Rivers provide water, irrigation, and habitat for aquatic species, vital for ecosystems.",
]

model = SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")
query_embedding = model.encode_query(query)
document_embeddings = model.encode_document(documents)
scores = model.similarity(query_embedding, document_embeddings)[0]
print(scores)
```

Not run by the content team — you will run and verify it in the lab.

Assembled from individual lines of the Sentence Transformers quickstart. The brief could not read that page in full, so treat this as a sketch to check by running. What we changed: the `query` and `documents` values are ours (reused from Example 2), and the `print` line is ours. Source: [sbert-quickstart](https://sbert.net/docs/quickstart.html)

**What each important part does**

- `SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")` loads an embedding model onto your own machine. No account and no API key. ([sbert-quickstart](https://sbert.net/docs/quickstart.html))
- `encode_query` and `encode_document` are the local version of the query and document roles from section 3.5. ([sbert-quickstart](https://sbert.net/docs/quickstart.html))
- `model.similarity(...)` scores the query against every document. `[0]` takes the row of scores for the one query. ([sbert-quickstart](https://sbert.net/docs/quickstart.html))
- The quickstart's own example output shows what a ranking looks like: 0.6115 for a sentence about Mars, 0.4360 for one about Jupiter, 0.1893 for one about photosynthesis. ([sbert-quickstart](https://sbert.net/docs/quickstart.html)) The brief does not record the query that produced those scores, so we can only read the shape: the scores are spread out, and the gaps between them differ.
- Scores from this model and scores from `voyage-4` are not comparable with each other. They come from different models.
- With this model, `print(query_embedding.shape, document_embeddings.shape)` is shown in the quickstart with the comment `# (1024,) (3, 1024)`: one vector of 1024 numbers for the query and a (3, 1024) array for three documents. Use it to check your own run. ([sbert-quickstart](https://sbert.net/docs/quickstart.html))
- Model requirements from the model card: `transformers>=4.51.0` (older versions raise `KeyError: 'qwen3'`) and `sentence-transformers>=2.7.0`. The download size is not stated anywhere I read. ([qwen-card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B))

### Example 4 — count tokens, estimate cost, fail loudly, batch with backoff (added 2026-11, deepening) (learning prototype)

Setup: `pip install voyageai tenacity` (`tenacity` is the retry library the Voyage rate-limits page uses; it is not part of `voyageai`). ([voyage-rate](https://docs.voyageai.com/docs/rate-limits))

```python
import voyageai
from tenacity import retry, wait_random_exponential, stop_after_attempt

vo = voyageai.Client()
PRICE_PER_M = 0.06  # voyage-4, from the pricing page; re-check

texts = ["Photosynthesis in plants converts light energy into glucose.",
         "Rivers provide water, irrigation, and habitat."]

tokens = vo.count_tokens(texts, model="voyage-4")
print(tokens, "tokens, about $", tokens / 1_000_000 * PRICE_PER_M)

@retry(wait=wait_random_exponential(multiplier=1, max=60),
       stop=stop_after_attempt(6))
def embed_batch(batch):
    return vo.embed(batch, model="voyage-4", input_type="document",
                    truncation=False).embeddings

vectors = []
for i in range(0, len(texts), 128):
    vectors.extend(embed_batch(texts[i:i + 128]))
print(len(vectors), len(vectors[0]))
```

Not run by the content team — you will run and verify it in the lab.

Built from the Voyage tokenization and rate-limit pages (the `count_tokens` call, the tenacity settings and batch size 128 are from them). The loop, the cost line and the `truncation=False` argument in this combination are ours. Sources: [voyage-token](https://docs.voyageai.com/docs/tokenization), [voyage-rate](https://docs.voyageai.com/docs/rate-limits), [voyage-embed](https://docs.voyageai.com/docs/embeddings)

- `count_tokens(..., model="voyage-4")` returns one int. Always pass the model.
- `truncation=False` makes an over-length text raise an error instead of being cut silently. Use it in tests. In production, chunk first (8.5).
- `@retry(...)` waits longer after each failure, with random jitter, and gives up after 6 attempts. It retries on any exception, so in real code narrow it to rate-limit errors only (the page does not name the exception class, so check the package).
- Batches of 128 follow the page's examples. For very long texts, the per-request token cap (320K for `voyage-4`) is the limit that matters, not the count of texts.
- The expected last line is `2 1024` if `voyage-4` returns its default dimension.

### Example 5 — a query prompt with a local model (added 2026-11, deepening) (learning prototype)

```python
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("Qwen/Qwen3-Embedding-0.6B")

queries = ["What is the capital of China?", "Explain gravity"]
documents = [
    "The capital of China is Beijing.",
    "Gravity is a force that attracts two bodies towards each other.",
]

with_prompt = model.encode(queries, prompt_name="query")
without = model.encode(queries)
docs = model.encode(documents)
print(model.similarity(with_prompt, docs))
print(model.similarity(without, docs))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Qwen3-Embedding-0.6B model card. We shortened the second document (the card's text was cut in the brief) and added the `without` lines so you can compare. Source: [qwen-card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B)

- `prompt_name="query"` applies the model's query instruction. Documents are encoded with no prompt.
- Two tables are printed so you can see what omitting the query instruction does on your own data. The card claims a loss of about 1% to 5% in most retrieval scenarios; that is a vendor claim, and on two toy sentences the difference may be tiny.

### Example 6 — a minimal contrastive fine-tune (added 2026-11, deepening) (learning prototype)

Setup: `pip install datasets sentence-transformers`. The `datasets` package is needed for `load_dataset`. ([sbert-training](https://sbert.net/docs/sentence_transformer/training_overview.html))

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

Not run by the content team — you will run and verify it in the lab.

From the Sentence Transformers training overview, unchanged. The brief says to check the import path of `MultipleNegativesRankingLoss` against your installed version. Source: [sbert-training](https://sbert.net/docs/sentence_transformer/training_overview.html)

- The dataset has (anchor, positive, negative) columns in that order ("triplet"). Order matters, names do not.
- `MultipleNegativesRankingLoss` uses the other texts in each batch as extra negatives (3.8).
- This code shows no hard-negative step, no evaluation, and no saving. GPU need and run time are not stated; do not assume a laptop can train it in reasonable time. Do not do this before you have measured a base model on your own data (3.10).

---

## 6. Real-world use

The skeleton stays the same in production: embed, score, sort. The differences are around it.

**Documents are embedded once, queries every time**

The documents change rarely, so their vectors are computed ahead of time and stored. Topic 8.4 covers where they are stored (a vector database). Topic 8.5 splits long documents into pieces and builds the full pipeline.

**Choosing a provider and a model**

The Anthropic docs list factors to weigh: dataset size and domain specificity, inference performance (lookup speed and end-to-end latency), and customization (continued training on private data). ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

The latest-generation Voyage text models, as listed in the docs: ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

| Model ID | Positioning |
|---|---|
| `voyage-4-large` | Best quality |
| `voyage-4` | Balanced |
| `voyage-4-lite` | Lowest latency and cost |
| `voyage-code-4` | Code retrieval |
| `voyage-4-nano` | Open-weight (Apache 2.0). You download it from Hugging Face and run it yourself. It is not available through the hosted API. |

The first four have a context length of 32,000 and a default dimension of 1024. Dimensions of 256, 512 and 2048 are also available. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**Storage cost**

A million documents at 1024 numbers each is a lot of numbers. Two settings reduce it. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

- **Shorter vectors.** Pass `output_dimension` (for example 256) to the API. These are called Matryoshka embeddings. To shorten vectors you have already stored, keep the leading dimensions and normalize again.
- **Quantization.** This means storing each number with fewer bits. The `output_dtype` setting controls it: `float` is the default (32-bit, highest accuracy), `int8` or `uint8` store 8-bit integers, and `binary` or `ubinary` pack one bit per dimension, so the returned list is 1/8 of the dimension. Storage falls by 4x for 8-bit and 32x for 1-bit.

**API cost and observability**

- The raw response reports `usage.total_tokens`. That is the number to log per call. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
- Content team's advice, not from the docs: cache embeddings to disk, so that a re-run costs nothing. Keep the lab corpus small (6 to 12 sentences) so the cost stays trivial.
- Content team's advice, not from the docs: store the model ID next to every stored vector. Section 8 shows why.

**Security**

The key is a secret. It must never appear in code or logs (topic 1.6). Use the environment variable. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**Testing**

Content team's advice, not from the docs: for unit tests, use a fake embedder that returns hand-made vectors, like Example 1. It is deterministic (same input, same output every time), free and needs no network. It tests your ranking code, not the model's quality.

**Beyond one `embed` call**

The same package has other call styles: `multimodal_embed()` for multimodal models, `contextualized_embed()` for contextualized chunk models, and `rerank()` for rerankers. A **reranker** takes a query and a list of documents and returns them ranked by relevance to the query. Topic 8.7 uses one. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

### Production checklist (added 2026-11, deepening)

Items marked "docs" come from the pages cited in section 3. The rest are team advice.

| Concern | What to do | Basis |
|---|---|---|
| Model choice | Shortlist with MTEB, then measure hit rate at k on 20 to 50 of your own question and answer pairs (3.10) | MTEB paper; team advice |
| Thresholds | Never hard-code 0.7. Calibrate per model on labelled pairs (3.11) | Team advice |
| Long text | Chunk first, count tokens with `count_tokens`, use `truncation=False` in tests (3.13) | docs; team advice |
| Throughput | Batch (128 per request in the docs' examples), stay under the 1,000 texts and token caps per request (3.14) | docs |
| Rate limits | Back off with jitter on 429, pace requests, log tokens used (3.14) | docs; team advice |
| Cost | Estimate with `count_tokens`; cache by hash of (model, text) so unchanged text is never paid for twice | docs; team advice |
| Metadata | Store model ID, dimension and `input_type` with each vector | Team advice |
| Migration | Build the new index beside the old one, run your eval set on it, then switch (3.16) | Team advice |
| Exact tokens | Add BM25 or a sparse model for codes, IDs and rare names; test an adversarial set (3.15) | Team advice; sbert docs |

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A score is not an explanation.** Scores cannot be decomposed word by word. You can report the score, the gap and your reading of the meaning overlap. You cannot prove a keyword reason. (Content team's advice, not from the docs.)
- **Embeddings can help and can mislead.** Content team's advice: test both cases yourself. Add a paraphrase that shares no words with the query, and a text that shares words with the query but means something different. See where each one ranks. The brief has no measured result for this, so the lesson does not predict the outcome. You will measure it in the lab.
- **Input size is limited.** Each model has a context length: 32,000 tokens for the `voyage-4` family (the Voyage table is headed "Context Length (tokens)"). ([voyage-embed](https://docs.voyageai.com/docs/embeddings)) With the default `truncation=True` a longer text is cut with no error (3.13). Content team's advice: handle over-length text before you embed it. Splitting documents into pieces is part of topic 8.5.
- **Scores are not calibrated.** Raw values depend on the model, so a fixed cutoff does not move between models (3.11). Team advice.
- **Known failures.** Negation is a documented failure of most retrieval models (3.15, NevIR). Zero-shot dense retrieval often underperforms BM25 on a new domain (BEIR). ([nevir-paper](https://arxiv.org/abs/2305.07614), [beir-paper](https://arxiv.org/abs/2104.08663))
- **Rate and size limits.** 1,000 texts and a token cap per request; a per-minute cap returns 429 (3.14). ([voyage-rate](https://docs.voyageai.com/docs/rate-limits))
- **Vectors belong to a model (or a shared family).** Content team's advice: as a safe default, use one model for documents and queries. Voyage states that the voyage-4 family shares an embedding space, so mixing within that family is allowed ([voyage-4-blog](https://blog.voyageai.com/2026/01/15/voyage-4/)). Across other families, or across different dimensions, the numbers are not comparable. Keep storing the model ID with every vector.
- **Model names and prices move.** Treat every model ID in this lesson as something to re-check. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**Trade-offs**

| Choice | You gain | You give up | Source |
|---|---|---|---|
| `voyage-4-large` instead of `voyage-4-lite` | Quality | Latency and cost | [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings) |
| Smaller `output_dimension` | Less storage | The docs' default is 1024; the brief records no accuracy figure for smaller sizes | [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings) |
| `int8` or `binary` instead of `float` | 4x or 32x less storage | `float` is described as the highest accuracy | [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings) |
| Hosted (Voyage) | No model to run yourself | Needs an account and a key; paid per token | [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings) |
| Local (`sentence-transformers`, or `voyage-4-nano`) | No account, no API cost | You download and run the model yourself | [sbert-install](https://sbert.net/docs/installation.html), [embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings) |

**Alternatives**

- **A different metric.** Euclidean distance or cosine instead of dot product. For normalized vectors the rankings are identical, so the choice is about speed, and dot product is the quicker one. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
- **A reranker.** It ranks documents against a query directly, instead of comparing stored vectors. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) Topic 8.7 measures what it adds.
- **Sparse retrieval and hybrid search (added 2026-11, deepening).** BM25 is a robust zero-shot baseline in BEIR, and sparse models such as SPLADE (via `SparseEncoder`) keep one weight per token, are more interpretable, and are described as complementary to dense embeddings for hybrid search. Topic 8.7 builds hybrid search. ([beir-paper](https://arxiv.org/abs/2104.08663), [sbert-sparse](https://sbert.net/docs/sparse_encoder/usage/usage.html))
- **Fine-tuning (added 2026-11, deepening).** Contrastive fine-tuning with in-batch negatives is the standard route (3.8, 3.16). You gain fit to your domain. You give up: training data, compute (not stated how much), and a full re-embed afterwards. Measure the base model first.

**When not to use it**

Each bullet ends with a tag. "Team judgement" means the content team's own view. "Sourced" means a cited page supports it.

- Do not use an embedding score when someone needs a provable, word-level reason for a result. The score cannot give one. A sparse model gives token weights, which is closer. (Team judgement; sparse interpretability is sourced to sbert-sparse.)
- Do not rely on dense embeddings alone for queries that turn on negation (sourced: NevIR), or where exact tokens matter (codes, IDs, rare names; team judgement, untested by a source I found, so test it). Add BM25 or a sparse model, or a reranker (8.7).
- Do not hard-code one score threshold across models or after a model change. (Team judgement.)
- Do not keep the default `truncation=True` while loading unchunked long text: the tail is lost silently. (Sourced: voyage-embed.)
- Do not mix vectors across model families or different dimensions unless the vendor says they are compatible (the Voyage 4 series does). The numbers are not comparable otherwise. (Sourced: voyage-embed, voyage-4-blog; the default-safe rule is team judgement.)

---

## 8. Common mistakes

**1. Leaving out `input_type`, or setting it to `None`**

- *How to spot it:* an `embed` call with only `texts` and `model`.
- *How to fix it:* always pass `input_type="document"` for the texts you search over and `input_type="query"` for the question. The docs say: "Do not omit `input_type` or set `input_type=None`." ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**2. Swapping the roles**

- *How to spot it:* the question is embedded with `input_type="document"`, or the documents with `"query"`. The code runs without an error, so only reading the code finds it.
- *How to fix it:* check each `embed` call against the rule: documents are what you search over, the query is the question. Each role gets a different instruction put in front of the text. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) Content team's advice: in the lab, swap the roles on purpose and compare the scores, so that you know what the mistake looks like.

**3. Comparing vectors that do not share an embedding space**

- *How to spot it:* documents were embedded with one model and the query with a model from another family. Or stored vectors have 1024 numbers and the query vector has 256. Scores make no sense, or the dot product fails because the lengths differ.
- *How to fix it:* as a safe default, use the same model and the same dimension for documents and query. Voyage states that the voyage-4 family shares an embedding space, so mixing within that family is allowed ([voyage-4-blog](https://blog.voyageai.com/2026/01/15/voyage-4/)). Store the model ID with the vectors, and re-embed the documents when you change to a different family. (Content team's advice, not from the docs.)

**4. Forgetting that `embed` takes a list and returns a list**

- *How to spot it:* the query is passed as a bare string, or `.embeddings` is used as if it were one vector. The score array has the wrong shape.
- *How to fix it:* follow the quickstart: pass `[query]` and take `.embeddings[0]`. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**5. Printing only the winner**

- *How to spot it:* the script ends with `np.argmax(similarities)` and one printed document. You cannot say whether it won clearly or barely.
- *How to fix it:* print every document with its score, sorted, plus the query. Then read the gaps. (Content team's advice, not from the docs.)

**6. Claiming a keyword reason for a rank**

- *How to spot it:* an explanation such as "it ranked first because it contains the word *Apple*".
- *How to fix it:* say what you can show: the score, the gap to the neighbours, and the meaning the text shares with the query, stated as your reading. (Content team's advice, not from the docs.)

**7. Shortening stored vectors without normalizing again**

- *How to spot it:* code that slices each stored vector to its first 256 numbers and then uses the dot product as if it were cosine similarity.
- *How to fix it:* keep the leading dimensions and normalize again. Or ask the API for the shorter size with `output_dimension`. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**8. Reading the sort direction the wrong way**

- *How to spot it:* the "best" result is plainly the worst one. The code sorts Euclidean distances from highest to lowest, or similarities from lowest to highest.
- *How to fix it:* for dot product and cosine, a higher score is closer. For Euclidean distance, a smaller number is closer. This follows from the definition of distance (team explanation).

**9. The key in the code, or an old package**

- *How to spot it:* `voyageai.Client(api_key="...")` with a real key typed in the file. Or an authentication failure with an Atlas key on an old `voyageai` version.
- *How to fix it:* use `voyageai.Client()` and the `VOYAGE_API_KEY` environment variable (topic 1.6). Upgrade with `pip install -U voyageai`; an Atlas key needs 0.3.7 or later. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**10. Embedding the same documents on every run**

- *How to spot it:* every run of the script calls `embed` on the unchanged document list, and `usage.total_tokens` adds up.
- *How to fix it:* save the document vectors to disk with the model ID, and load them on later runs. (Content team's advice, not from the docs.)

### More mistakes (added 2026-11, deepening)

**11. Silent truncation of long text**

- *How to spot it:* `truncation` is left at its default `True`, and a search for something said near the end of a long text fails while the text itself ranks fine for its opening topic. No error is raised. Compare `count_tokens` with the model's context length to confirm.
- *How to fix it:* chunk first (8.5). In tests pass `truncation=False` so over-length text raises an error. ([voyage-embed](https://docs.voyageai.com/docs/embeddings))

**12. A hard-coded score threshold**

- *How to spot it:* a line like `if score > 0.7` copied from a tutorial, and results change when you switch model.
- *How to fix it:* calibrate a cutoff per model on your own labelled pairs, or use ranks. (Team advice; no official page was found.)

**13. No backoff on rate limits**

- *How to spot it:* HTTP 429 errors during bulk embedding, or a loop that retries instantly.
- *How to fix it:* pace requests, batch, and use exponential backoff with jitter (3.14, Example 4). ([voyage-rate](https://docs.voyageai.com/docs/rate-limits))

**14. Counting tokens with the wrong tokenizer**

- *How to spot it:* `count_tokens` or `tokenize` called without `model`, or a `tiktoken` count used for a Voyage cost estimate.
- *How to fix it:* always pass `model`. Voyage tokens run about 1.1 to 1.2 times `tiktoken` counts. ([voyage-token](https://docs.voyageai.com/docs/tokenization))

**15. Picking a model from a leaderboard alone**

- *How to spot it:* the choice was made from one MTEB or vendor number, with no test on your own questions.
- *How to fix it:* shortlist with MTEB, then measure hit rate at k on 20 to 50 of your own pairs. MTEB itself finds no method wins on all tasks. ([mteb-paper](https://arxiv.org/abs/2210.07316))

**16. Switching models without re-embedding, or without keeping the old index**

- *How to spot it:* new queries are embedded with a new model while stored vectors came from an older family. Results degrade, or dimensions differ.
- *How to fix it:* re-embed the whole corpus unless the vendor states compatibility (only the Voyage 4 series does in the pages I read). Keep the old index until the new one passes your eval set. ([voyage-embed](https://docs.voyageai.com/docs/embeddings))

**17. Trusting dense search for negation or exact codes**

- *How to spot it:* "not eligible" documents rank high for an "eligible" query; or a part number query returns near-miss part numbers.
- *How to fix it:* add negation and code cases to an adversarial test set; add BM25, a sparse model or a reranker (8.7). The negation failure is documented in NevIR; the codes case is team advice. ([nevir-paper](https://arxiv.org/abs/2305.07614))

**18. Omitting the query prompt on a local model**

- *How to spot it:* queries encoded with plain `encode` on a model whose card says to use a query prompt.
- *How to fix it:* use `encode_query`, or `prompt_name="query"`. If the model has no prompts, all three encode methods return identical embeddings, so nothing is lost. ([sbert-semsearch](https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html), [qwen-card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Start from six sentences and one question. Describe every step until you have a ranked list. For each step say what goes in, what comes out, and whether a model is involved. Include what `input_type` does to the text and why the two calls use different values.
2. Voyage embeddings have length 1. Explain why that makes dot product and cosine similarity the same number. Then say what a score near 1, near 0 and near -1 means, and what changes if you rank by Euclidean distance instead.
3. A colleague says: "Document 5 ranked first because it contains the word *Apple*." What is wrong with that claim? What three things would you show instead to explain the rank? What two extra test texts would you add to find out where embeddings help and where they mislead?

**Added 2026-11, deepening**

4. Explain how an embedding model is built and trained: what the Transformer and Pooling modules each do, what in-batch negatives and hard negatives are, and why the other texts in a batch can serve as wrong answers.
5. A 40,000-token manual is embedded with `voyage-4` and the default settings. Searches for text at the end fail with no error. Say why, name the parameter involved, and give two fixes. Then estimate the cost of 15M tokens at $0.06 per million and say what you would add to the code for 429 errors.
6. Your team wants to switch embedding models and keep the stored vectors, and also to use "cosine above 0.7 means relevant". Explain what could go wrong with each. Say how you would choose the new model, and name two kinds of query where dense embeddings are known or likely to fail and what you would add.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Anthropic docs: Embeddings — https://platform.claude.com/docs/en/build-with-claude/embeddings
- Pinecone: Vector similarity explained — https://www.pinecone.io/learn/vector-similarity/ (the brief read a summary of this page, not the verbatim text)
- Sentence Transformers quickstart — https://sbert.net/docs/quickstart.html (the brief did not read the last part of this page)
- Sentence Transformers installation — https://sbert.net/docs/installation.html
- voyageai on PyPI — https://pypi.org/project/voyageai/ (the brief read a summary)
- Voyage 4 blog — https://blog.voyageai.com/2026/01/15/voyage-4/

Added 2026-11, deepening (all from resources.md):

- Voyage docs: Text embeddings — https://docs.voyageai.com/docs/embeddings
- Voyage docs: Rate limits — https://docs.voyageai.com/docs/rate-limits
- Voyage docs: Tokenization — https://docs.voyageai.com/docs/tokenization
- Voyage docs: Pricing — https://docs.voyageai.com/docs/pricing
- Sentence Transformers: Semantic search — https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html
- Sentence Transformers: Training overview — https://sbert.net/docs/sentence_transformer/training_overview.html
- Sentence Transformers: Losses — https://sbert.net/docs/package_reference/sentence_transformer/losses.html
- Sentence Transformers: Loss overview — https://sbert.net/docs/sentence_transformer/loss_overview.html
- Sentence Transformers: Hard negatives — https://sbert.net/docs/package_reference/util/hard_negatives.html
- Sentence Transformers: SparseEncoder — https://sbert.net/docs/sparse_encoder/usage/usage.html
- Qwen3-Embedding-0.6B model card — https://huggingface.co/Qwen/Qwen3-Embedding-0.6B
- Sentence-BERT paper — https://arxiv.org/abs/1908.10084
- MTEB paper — https://arxiv.org/abs/2210.07316 and repo https://github.com/embeddings-benchmark/mteb
- BEIR paper — https://arxiv.org/abs/2104.08663
- NevIR paper — https://arxiv.org/abs/2305.07614
- Anisotropy paper — https://arxiv.org/abs/1909.00512

**Not verified in the brief — check in the lab before relying on it**

- None of the code was run. Example 2 is adapted from the docs. Example 3 is assembled from single lines of a page that was not read in full. Example 1 was written by the content team. Examples 4 to 6 are adapted or combined from docs pages and are also unrun.
- Pricing: the Voyage docs page and the MongoDB page named by Anthropic could differ; only the Voyage docs page was read. Whether an Atlas key needs a payment method is not stated on the pages read (Voyage Tier 1 rate limits need one).
- The model ID `voyage-4` and the other model IDs. Confirm them before you run.
- The download size and speed of `Qwen/Qwen3-Embedding-0.6B`, and the `sentence-transformers` version number. Whether `count_tokens` is local or a network call.
- No official source found for: absolute thresholds not being portable across models; embedding weaknesses with numbers, rare entities, codes or multilingual text; a Voyage fine-tuning how-to; whether Voyage 3.x and 4-series vectors are compatible. The lesson says so where it matters and gives team advice instead.
- Pooling modes beyond mean; the `margin` and `output_format` descriptions of `mine_hard_negatives`; the MTEB leaderboard itself; the unread tails of the losses and semantic-search pages. Qwen's last-token pooling is my inference from its code. MTEB, BEIR and NevIR were read as abstracts only. The anisotropy paper concerns word representations, not sentence embeddings.
- The definitions of "vector", "length" and "normalize" in sections 3.1 and 3.4 are basic maths written by the content team. They are not quoted from a source in the brief.
