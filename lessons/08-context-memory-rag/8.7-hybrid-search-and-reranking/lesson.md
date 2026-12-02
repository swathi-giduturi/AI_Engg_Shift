# 8.7 Hybrid search and reranking

**Outcome:** you can add hybrid search and a reranker to your retrieval pipeline, and show the measured effect of each on your 8.6 dataset.

**Maturity:** the two patterns in this lesson are **Established**: keyword search (BM25) combined with embedding search through rank fusion, and a cross-encoder reranker as a second stage. Anthropic and Azure both document them as standard practice. The specific model IDs (for example `rerank-3`) are **Emerging**: they change quickly, so re-check them before you rely on them. These labels are this lesson's reading of the sources; no source states a maturity label. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval), [Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking), [Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))

**Cost note:** this lesson has a local route that needs no account and has no API cost (`rank-bm25` plus a local cross-encoder model). The hosted reranker route (Voyage) is optional, needs a MongoDB Atlas account and is paid per token. Its prices and any free tier were not verified. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**Contextual retrieval (added 2026-11):** this is **Emerging**. Anthropic publishes it and maintains a cookbook, but the evidence is the vendor's own experiments, and the cookbook's summary table disagrees with its own run output. This label is the content team's judgement; no source states one. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval), [Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb)) **Cost note (added 2026-11):** this part has no local route in our sources. It calls a Claude model once per chunk, so it needs an Anthropic API key with billing. Live prices were not checked. Run it once on your 8.6 chunks and save the output to disk (section 5, Part 5).

---

## 1. Why this matters

**In the job description**

- **P3** — "Knowledge of retrieval-augmented generation (RAG), vector databases, and context engineering techniques." Hybrid search and reranking are the two standard ways to improve the retrieval step of a RAG system. An interviewer who asks "your retrieval misses the right chunk, what do you try?" expects these two answers, with numbers.

**In real systems**

- Embedding search is good at meaning but can miss exact strings. Anthropic's example is an error code such as "TS-999": keyword search finds it, embeddings might miss it. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
- Anthropic's own retrieval pipeline runs embedding search and BM25 search, combines the two result lists with rank fusion, then reranks. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
- Azure AI Search does the same thing in the same order: merge the lists first, apply a reranker second. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

- **(added 2026-11)** Anthropic's pipeline starts one step earlier than search: it adds context to each chunk before indexing, for both the embeddings and the BM25 index. This is called contextual retrieval. It fixes chunks that lose their meaning when cut out of their document. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

Topic 8.8 and the module lab build on what you add here. Keep your code.

---

## 2. Prerequisites

- **8.6 RAG evaluation.** You must have a golden dataset (questions with the chunk IDs that answer them) and be able to compute a retrieval measure such as Recall@K over it. This lesson changes the retriever and re-runs that measurement.
- 8.6 itself rests on **8.5** (a working RAG pipeline with chunks and a retrieval function), **8.4** (a vector database) and **8.3** (embeddings and similarity). You use the 8.5 retrieval function here as the "dense search" baseline.

- **(added 2026-11) For the contextual retrieval parts only:** an Anthropic API key with billing, and the `anthropic` package. No new topic ID is needed. You work from the core of this lesson (BM25, RRF, reranker) first. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))

If your 8.6 work is not usable, you can still follow this lesson. Section 5 uses a tiny hand-written corpus. The fallback starter for the full measurement (a small policy-document set with golden questions) belongs to this topic's lab, not this lesson.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Two ways to search

**Dense search** is the embedding search you built in 8.3 to 8.5. Each text becomes a vector, and you rank chunks by how close their vectors are to the question's vector. It matches on meaning.

**Lexical search** matches on words. The standard lexical method is **BM25** (Best Matching 25), "a ranking function that uses lexical matching to find precise word or phrase matches." ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

BM25 refines an older method called TF-IDF. It adds two things: it takes document length into account, and it applies a **saturation function** to term frequency. Saturation means that a word appearing ten times does not count ten times as much as a word appearing once. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

Each method has a strength:

| Question | Which search finds it |
|---|---|
| "What does TS-999 mean?" (an exact code) | BM25 finds the exact string. Embeddings might miss it. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval)) |
| A paraphrase that shares no words with the chunk | BM25 has nothing to match on, because it only matches words. Dense search matches on meaning. |

### 3.2 Hybrid search

**Hybrid search** means running both searches for the same question and combining the two result lists into one. Anthropic describes the step as: "Combine and deduplicate results ... using rank fusion techniques". ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

### 3.3 Why you cannot just add the scores

Each algorithm scores on its own scale. BM25 scores have no upper limit. Cosine vector scores sit in a bounded range. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking)) If you add them, the BM25 number can swamp the other one.

### 3.4 Reciprocal Rank Fusion (RRF)

**Rank fusion** means merging several ranked lists into one. **Reciprocal Rank Fusion (RRF)** is one way to do it. It ignores the raw scores and uses only each document's position (its **rank**) in each list. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

The rule:

1. For each list, each document gets `1 / (rank + k)`, where `rank` is its position in that list and `k` is a constant.
2. Add up a document's scores from every list.
3. Sort documents by the sum.

([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

The goal is to give higher importance to items ranked high in several lists. A document near the top of both lists is likely more relevant than a document near the top of only one. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

Two notes on `k`:

- The Azure page says experiments show RRF performs best when `k` is set to a small value, such as 60. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))
- This `k` is not the "top k" that sets how many results you fetch. They are separate numbers that share a letter. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

**Weighted RRF** adds a multiplier to a list's score. Azure documents weighting of vector queries in a hybrid query: a multiplier (default 1.0, which means no weighting) scales that list's reciprocal-rank score. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking)) Weighting the BM25 list, as in the exercise, is this lesson's extension of the same formula (`weight / (k + rank)`). It is not shown on the Azure page.

### 3.5 Bi-encoders and cross-encoders

An embedding model encodes the question and each document **separately**. That design is called a **bi-encoder**. A **cross-encoder** reads the question and one document **together**, as a pair, and outputs one relevance score for that pair. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md), [Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))

Cross-encoders generally reach higher quality than bi-encoders. They are slower, because every question-document pair must be processed. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))

### 3.6 The reranker

A **reranker** "receives a query and many documents, and returns a ranked list of relevancy". Rerankers are cross-encoders. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))

Because a cross-encoder is slow, you do not run it over the whole corpus. You run it over the top candidates from a faster first search (embedding search, lexical search, or both). ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md), [Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))

This gives a **two-stage** design:

- **Stage 1 (first-stage retrieval):** fast and wide. Fetch a generous candidate list.
- **Stage 2 (reranking):** slow and precise. Reorder the candidates and keep only the best few.

Anthropic's version: fetch the top 150 chunks, rerank, keep the top 20. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

### 3.7 Measure, do not assume

Anthropic reports these retrieval failure rates for the top 20 chunks: baseline 5.7%; Contextual Embeddings 3.7%; Contextual Embeddings plus Contextual BM25 2.9%; plus reranking 1.9%. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

Read those numbers with care. They are Anthropic's numbers on Anthropic's datasets, and they include an extra technique (contextual retrieval, taught in 3.8 below). They show the direction to expect, not the size of the effect on your data. Your own measurement on your 8.6 dataset is the only number that counts for your pipeline.

### 3.8 Contextual retrieval (added 2026-11)

**The problem.** You cut documents into chunks. A chunk can lose the facts around it. Anthropic's example: the chunk "The company's revenue grew by 3% over the previous quarter." does not say which company or which period. Neither BM25 nor embeddings can match a question about "ACME Corp Q2 2023" to it. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**The fix.** **Contextual retrieval** prepends short, chunk-specific context to each chunk before you index it. In the example, the chunk is prefixed with a note that it comes from an SEC filing on ACME Corp's Q2 2023 performance and that the previous quarter's revenue was $314 million. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

It has two sub-techniques. **Contextual Embeddings** embed the context plus the chunk. **Contextual BM25** builds the BM25 index from the context plus the chunk. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**Who writes the context.** A model does. The prompt puts the whole document in a `<document>` block and the chunk in a `<chunk>` block, and ends with "Answer only with the succinct context and nothing else." The output is usually 50 to 100 tokens. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**Prompt caching** keeps a repeated part of a prompt (here, the whole document) so later calls reuse it at lower cost. You mark a block with `"cache_control": {"type": "ephemeral"}`. The cache lasts 5 minutes by default and is refreshed on each hit. ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) Each chunk of one document sends the same document block, so caching pays off. Anthropic reports prompt caching cuts latency by more than 2x and cost by up to 90% for reused prompts. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**What it is not.** Anthropic compared two other ideas. Generic document summaries added to chunks gave very limited gains. Summary-based indexing performed poorly. The context must be specific to the chunk. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**Reported results (vendor numbers, not yours).** Top-20 failure rate, baseline 5.7%: Contextual Embeddings 3.7% (35% fewer failures); plus Contextual BM25 2.9% (49%); plus reranking 1.9% (67%). The page's graphs show the top-performing embedding configuration (Gemini Text 004); the page does not say which embedding setup the headline percentages come from. Some embedding models may benefit more than others. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

The cookbook reports Pass@5 / @10 / @20 on its 248-query dataset: baseline 80.92 / 87.15 / 90.06%; plus Contextual Embeddings 88.12 / 92.34 / 94.29%; plus Contextual BM25 hybrid 88.86 / 92.31 / 95.23%; plus reranking (Cohere `rerank-english-v3.0`; Anthropic's own tests also used the Cohere reranker, and Voyage's reranker was not tested) 92.15 / 95.26 / 97.45%. The notebook's own summary table lists the hybrid row as 86.43 / 93.21 / 94.99%, which does not match its run output. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb)) Treat all of these as a direction, not a promise.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    Q[Question] --> D[Dense search<br/>embeddings, from 8.5]
    Q --> B[BM25 search<br/>tokenized words]
    D -->|ranked list of chunk IDs| F[RRF: sum 1 / rank + k per chunk<br/>deduplicate, sort]
    B -->|ranked list of chunk IDs| F
    F -->|fused candidates, for example top 20| R[Reranker: cross-encoder<br/>scores each question-chunk pair]
    R -->|final top-k, for example 5| A[Answer step from 8.5<br/>cited answer]
```

### Step by step

**Once, at index time**

1. Your chunks are embedded and stored, as in 8.4 and 8.5. Stored texts are embedded with `input_type="document"`. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))
2. You tokenize every chunk (split it into words) and build a BM25 index from the token lists: `BM25Okapi(tokenized_corpus)`. ([rank-bm25](https://pypi.org/project/rank-bm25/))

**For every question**

3. **Dense search.** Embed the question with `input_type="query"` and fetch the nearest chunks. The docs say: "Do not omit `input_type` or set `input_type=None`." ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings)) Output: a ranked list of chunk IDs.
4. **BM25 search.** Tokenize the question the same way you tokenized the chunks. `bm25.get_scores(tokenized_query)` returns one score per chunk. Sort by score. ([rank-bm25](https://pypi.org/project/rank-bm25/)) Output: a second ranked list of chunk IDs.
5. **Fuse.** For each chunk, add `1 / (rank + k)` from each list it appears in. A chunk in both lists appears once in the result, with a summed score. Sort by the sum. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))
6. **Cut to a candidate list.** Keep a generous number of fused results as candidates for the reranker.
7. **Rerank.** Send the question and the candidate texts to the reranker. It scores each pair and returns them in order of relevance. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))
8. **Cut to the final top-k** and pass those chunks to the answer step from 8.5. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

The order of steps 5 and 7 is fixed: merge first, rerank second. Azure does the same and reports the reranker's score in a separate field from the fused score. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

### A worked RRF example

Take `k = 60` and count ranks from 1. (The sources give the formula but not whether ranks start at 0 or 1. Counting from 1 is our choice. It does not change the method.)

```text
Dense list:  c3, c1, c4        BM25 list:  c2, c3

c3:  1/(1+60) + 1/(2+60) = 0.01639 + 0.01613 = 0.03252   <- in both lists
c2:  1/(1+60)            = 0.01639
c1:  1/(2+60)            = 0.01613
c4:  1/(3+60)            = 0.01587

Fused order: c3, c2, c1, c4
```

`c3` wins because it appears in both lists, even though it was only second in BM25. That is the stated goal of RRF. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

### Contextual retrieval: extra index-time steps (added 2026-11)

```mermaid
flowchart LR
    DOC[Whole document] --> M[Model: write 50-100 token context<br/>for each chunk]
    CH[Chunk] --> M
    M --> CT[context + chunk]
    CT --> E[Embed: dense index]
    CT --> T[Tokenize: BM25 index]
```

This replaces step 1 and step 2 of the flow above. Search, fusion and reranking at question time stay the same.

1. For each chunk, send the whole document (in a `<document>` block, marked for caching) and the chunk (in a `<chunk>` block) to a Claude model. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))
2. Read the short context from the reply and save it to a file, so reruns cost nothing. (Content team's advice.)
3. Build the text `context + chunk`. Embed it for the dense index and tokenize it for the BM25 index. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
4. Index the contextualized text. For the answer step, choose one of two options and keep it fixed across your runs: (a) give it the original chunk text only; or (b) give it the context labelled as generated and kept separate from the chunk. The Anthropic page suggests the labelled form may help answers. Never pass the context unlabelled, as if it were source text (mistake 15). ([Anthropic](https://www.anthropic.com/news/contextual-retrieval); content team's advice on keeping the choice fixed.)
5. This is a one-time ingestion cost, not a per-question cost. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))

---

## 5. Small working example

The example is one script in four parts. Put each part below the previous one in the same file.

**Install (local route, no account, no API cost):** `pip install rank-bm25 sentence-transformers numpy`. `sentence-transformers` needs Python 3.10 or later. The cross-encoder model downloads the first time you use it. ([rank-bm25](https://pypi.org/project/rank-bm25/), [sentence-transformers](https://pypi.org/project/sentence-transformers/))

### Part 1 — BM25 search (learning prototype)

```python
import re
import numpy as np
from rank_bm25 import BM25Okapi

chunks = {
    "c1": "Staff may claim taxi fares when public transport is not available.",
    "c2": "Error code TS-999 means the travel system rejected the claim.",
    "c3": "Claims rejected by the travel system must be resubmitted within 30 days.",
    "c4": "Annual leave requests need manager approval two weeks in advance.",
}
chunk_ids = list(chunks)

def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())

bm25 = BM25Okapi([tokenize(chunks[c]) for c in chunk_ids])

def bm25_search(query, n):
    scores = bm25.get_scores(tokenize(query))
    order = np.argsort(scores)[::-1][:n]
    return [chunk_ids[i] for i in order if scores[i] > 0]

print(bm25_search("What does TS-999 mean?", 3))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the `rank_bm25` example. What we changed: our own four chunks with IDs, a `tokenize` function instead of `doc.split(" ")`, and a search function that returns chunk IDs instead of the texts from `get_top_n`. Source: [rank-bm25](https://pypi.org/project/rank-bm25/)

**What each important part does**

- `chunks` is a tiny stand-in corpus. In the lab you use your own chunks from 8.5, with the same chunk IDs your 8.6 golden dataset refers to.
- `tokenize` lowercases the text and keeps only runs of letters and digits. `rank_bm25` does no text preprocessing at all: lowercasing, stopword removal and stemming are up to you. ([rank-bm25](https://pypi.org/project/rank-bm25/))
- The same `tokenize` is used for the chunks and for the query. This is required: the query must be tokenized the same way as the documents. ([rank-bm25](https://pypi.org/project/rank-bm25/))
- A side effect of this tokenizer: "TS-999" becomes two tokens, `ts` and `999`. That is fine here, because the query is split the same way.
- `BM25Okapi(...)` builds the index from a list of token lists, one per chunk. ([rank-bm25](https://pypi.org/project/rank-bm25/))
- `bm25.get_scores(...)` returns one score per chunk, in corpus order. ([rank-bm25](https://pypi.org/project/rank-bm25/))
- `np.argsort(scores)[::-1][:n]` gives the positions of the `n` highest scores, best first.
- `if scores[i] > 0` drops chunks that matched no query word. In the package's own example, non-matching documents score `0.`. ([rank-bm25](https://pypi.org/project/rank-bm25/)) Dropping them is the content team's choice: without it, a chunk that matched nothing would still get a rank, and RRF would give it credit.
- There is no stemming, so the query word "mean" does not match the chunk word "means". Only `ts` and `999` match. Predict the output before you run it.

### Part 2 — Reciprocal Rank Fusion (learning prototype)

```python
def rrf(ranked_lists, k=60):
    scores = {}
    for ranked in ranked_lists:
        for rank, chunk_id in enumerate(ranked, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)

dense_ids = ["c3", "c1", "c4"]   # stand-in for your 8.5 dense search result
bm25_ids = ["c2", "c3"]
print(rrf([dense_ids, bm25_ids]))  # expected: ['c3', 'c2', 'c1', 'c4']
```

Not run by the content team — you will run and verify it in the lab.

This code is the content team's own, written from the RRF formula. It is not copied from a source. Formula source: [Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking)

**What each important part does**

- `ranked_lists` is a list of ranked lists of chunk IDs, best first. It works for two lists or more.
- `enumerate(ranked, start=1)` gives each chunk its rank in that list, counting from 1.
- `scores[chunk_id] = ... + 1.0 / (k + rank)` is the whole formula. The dictionary also does the deduplication: a chunk in two lists has one key and a summed score. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))
- `k=60` is the default from the Azure page. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))
- The function never looks at a BM25 score or a cosine score. Only positions go in. That is why lists on different scales can be merged. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))
- `dense_ids` is hand-written so that this part runs without an embedding model. The expected output matches the worked example in section 4.

### Part 3 — the reranker (learning prototype)

```python
from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")

def rerank(query, candidate_ids, top_k):
    passages = [chunks[c] for c in candidate_ids]
    ranks = reranker.rank(query, passages)
    ranks = sorted(ranks, key=lambda r: r["score"], reverse=True)
    for r in ranks:
        print(f"{r['score']:.2f}\t{candidate_ids[r['corpus_id']]}")
    return [candidate_ids[r["corpus_id"]] for r in ranks[:top_k]]

fused = rrf([dense_ids, bm25_ids])
print(rerank("What does TS-999 mean?", fused, top_k=2))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Sentence Transformers cross-encoder example. What we changed: wrapped it in a function, used our chunks, mapped `corpus_id` back to chunk IDs, added an explicit sort and a `top_k` cut. Source: [Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html)

**What each important part does**

- `CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2")` loads a local reranker model. It runs on your machine, with no key. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))
- `passages` holds the candidate texts. The reranker needs the text, not the IDs.
- `reranker.rank(query, passages)` returns a list of dictionaries, each with `corpus_id` and `score`. `corpus_id` is the position of the passage in the list you passed in. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))
- The `sorted(...)` line makes the order explicit. The sources do not state whether `rank` already returns results sorted, so we do not depend on it.
- `candidate_ids[r["corpus_id"]]` turns a position back into your chunk ID.
- The printed scores are **raw logits**, not values between 0 and 1. The docs show example scores such as 8.607138 and -4.3200774. A negative score is normal. Passing `activation_fn=torch.nn.Sigmoid()` when you load the model maps scores to 0 to 1 without changing the ranking. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))
- The print inside the function is the start of stage logging: you can see what the reranker thought of each candidate.

**Optional hosted route (learning prototype).** Needs `pip install -U voyageai` and `VOYAGE_API_KEY` set. Paid per token. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

```python
import voyageai

vo = voyageai.Client()  # reads VOYAGE_API_KEY from the environment

def rerank_voyage(query, candidate_ids, top_k):
    passages = [chunks[c] for c in candidate_ids]
    reranking = vo.rerank(query, passages, model="rerank-3", top_k=top_k)
    return [candidate_ids[r.index] for r in reranking.results]
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Voyage reranker example: wrapped in a function, and results mapped back to chunk IDs through `r.index`. Source: [Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md)

- `vo.rerank(query, documents, model, top_k)` returns an object whose `results` are sorted by descending relevance. Each result has `index` (position in the input list), `document` and `relevance_score`. If you omit `top_k`, all documents come back ranked. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))
- The response also has `total_tokens`. Log it, because this route is paid per token. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))

### Part 4 — measure four configurations (learning prototype)

This part needs two things from your earlier work: `dense_search(query, n)`, your 8.5 retrieval function returning chunk IDs best first, and `golden`, your 8.6 dataset loaded as a list of dictionaries.

```python
import time

FINAL_K = 5        # the same for every configuration
CANDIDATES = 20    # wider first-stage list, used for fusion and reranking

def hybrid(q):
    return rrf([dense_search(q, CANDIDATES), bm25_search(q, CANDIDATES)])

configs = {
    "dense only": lambda q: dense_search(q, FINAL_K),
    "bm25 only": lambda q: bm25_search(q, FINAL_K),
    "hybrid (RRF)": lambda q: hybrid(q)[:FINAL_K],
    "hybrid + rerank": lambda q: rerank(q, hybrid(q), FINAL_K),
}

rows = [r for r in golden if r["relevant_chunk_ids"]]
for name, search in configs.items():
    recalls, start = [], time.perf_counter()
    for row in rows:
        got = set(search(row["question"]))
        relevant = set(row["relevant_chunk_ids"])
        recalls.append(len(got & relevant) / len(relevant))
    ms = (time.perf_counter() - start) * 1000 / len(rows)
    print(f"{name:16} recall@{FINAL_K}={sum(recalls)/len(rows):.2f}  {ms:.0f} ms/query")
```

Not run by the content team — you will run and verify it in the lab.

This harness is the content team's own design, not from a source. The field names `question` and `relevant_chunk_ids` match the 8.6 lesson. If your own file uses other names, use yours.

**What each important part does**

- `FINAL_K` is fixed for every configuration. If one configuration returned 5 chunks and another 20, the comparison would be unfair. The values 5 and 20 here are illustrative. The lab and the exercise use smaller values because their corpora are smaller.
- `CANDIDATES` is wider than `FINAL_K`. A reranker can only reorder what it is given. If you hand it exactly the 5 chunks the baseline returned, the set of 5 cannot change, so Recall@5 cannot change either.
- `configs` holds the four configurations as functions with the same shape: question in, chunk IDs out. Each one changes one thing from the one before it.
- `rows` keeps only questions that have at least one relevant chunk. A question with no answer in the corpus has an empty list, and Recall@K would divide by zero.
- The inner loop is Recall@K from 8.6: relevant chunks found, divided by relevant chunks in total.
- `time.perf_counter()` gives latency per query beside quality. Anthropic notes that reranking adds some latency ([Anthropic](https://www.anthropic.com/news/contextual-retrieval)), so you need both numbers to judge it. Anthropic also notes that reranking can cut downstream cost and latency, because the model processes less text. That is another reason to measure. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
- Remove the `print` inside `rerank` before timing, or it will distort the numbers.

**What this prototype does not do**

- It reports only averages. With a small dataset you also need per-question wins and losses (section 7).
- It does not log each chunk's rank at each stage.
- It measures retrieval only. Whether answers are still grounded is the 8.6 groundedness check, run separately.

### Part 5 — add context to chunks (added 2026-11) (learning prototype)

Needs `pip install -U anthropic` and `ANTHROPIC_API_KEY` set. This calls a paid API once per chunk. Run it on a small subset first.

```python
import json, os
import anthropic

client = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY
MODEL_NAME = "claude-haiku-5-5"
DOC_PROMPT = "<document>\n{doc_content}\n</document>"
CHUNK_PROMPT = """Here is the chunk we want to situate within the whole document
<chunk>
{chunk_content}
</chunk>

Please give a short succinct context to situate this chunk within the overall document for the purposes of improving search retrieval of the chunk.
Answer only with the succinct context and nothing else."""

def situate_context(doc, chunk):
    return client.messages.create(
        model=MODEL_NAME, max_tokens=2048,
        messages=[{"role": "user", "content": [
            {"type": "text", "text": DOC_PROMPT.format(doc_content=doc),
             "cache_control": {"type": "ephemeral"}},
            {"type": "text", "text": CHUNK_PROMPT.format(chunk_content=chunk)},
        ]}],
    )

CACHE = "contexts.json"
contexts = json.load(open(CACHE)) if os.path.exists(CACHE) else {}

def get_context(chunk_id, doc, chunk):
    if chunk_id not in contexts:
        resp = situate_context(doc, chunk)
        contexts[chunk_id] = resp.content[0].text
        print(chunk_id, "cache_read:", resp.usage.cache_read_input_tokens)
        json.dump(contexts, open(CACHE, "w"))
    return contexts[chunk_id]
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the cookbook's `situate_context`. What we changed: `client` and `MODEL_NAME` are shown, the function is kept short, and we added a JSON file cache, `resp.content[0].text` to read the text, and a print of the cache-read count. Source: [Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb)

**What each important part does**

- The two prompt strings are the cookbook's. The document goes first and is marked for caching. The chunk goes second and changes on every call, so it is not cached. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))
- `"cache_control": {"type": "ephemeral"}` is the only cache type. ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- The function returns the whole response object, not a string. The cookbook has a `-> str` hint but returns `response`. The cookbook's own callers read the text blocks with `"".join(b.text for b in response.content if b.type == "text")`, so `response.content[0].text` is a simplification. Its `client` is `anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))`; the default reads that variable, as our `anthropic.Anthropic()` does. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb)) Check it when you run it.
- `MODEL_NAME` is the cookbook's `claude-haiku-5-5`. The Anthropic article names an older model, so the lesson uses the cookbook's ID. Re-check it before you rely on it. It is **Emerging**.
- The JSON file is the cost control. Each chunk is paid for once. (Content team's advice.)
- The printed `cache_read_input_tokens` tells you whether caching worked. If both `cache_creation_input_tokens` and `cache_read_input_tokens` are 0, the prompt was not cached, most likely because it was below the minimum length. The minimum is 512 tokens for Haiku 5.5 and 1,024 for older Sonnet models. Shorter prompts run without error and without caching. ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Caching only helps if chunks of one document are processed back to back within 5 minutes. (Content team's advice, from the default 5-minute lifetime.)

Now use the contexts. This sketch assumes `doc_of[chunk_id]` gives the source document text for each chunk:

```python
ctx_texts = {c: get_context(c, doc_of[c], chunks[c]) + "\n\n" + chunks[c]
             for c in chunk_ids}
ctx_bm25 = BM25Okapi([tokenize(ctx_texts[c]) for c in chunk_ids])
# embed ctx_texts[c] with input_type="document" for the contextual dense index
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. Build `contextual_bm25_search` and `contextual_dense_search` the same way as `bm25_search` and `dense_search`, but on `ctx_texts`. When you rerank, pass the original chunk text, or the contextualized text; pick one and keep it fixed across the contextual rows. (Content team's advice; no source says which is better.)

**Extend the measurement table.** Add contextual dense, contextual BM25, contextual hybrid, and contextual hybrid plus reranker as new rows. Compare each with its uncontextualized row. Same golden questions, same final top-k. (Content team's advice.)

---

## 6. Real-world use

**The pipeline shape**

- Anthropic's pipeline: embedding search plus BM25, rank fusion, then take the top 150 chunks, rerank, and pass the top 20 to the model. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
- Search products build fusion in. Azure AI Search merges with RRF, documents a weight multiplier (default 1.0) for vector queries in a hybrid query, and applies its reranker after the merge with a separate score field (`@search.rerankerScore`). ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking)) In production you often configure these stages in the search service instead of writing them by hand.

**Hosted reranker limits you must design around (Voyage)**

- At most 1,000 documents per call.
- The query plus any one document: at most 32,000 tokens.
- Total tokens, counted as `query tokens x number of documents + sum of document tokens`: at most 600K. Note that the query is counted once per document.
- `truncation` defaults to `True`.

([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))

**Choosing a reranker model**

- `rerank-3` is described as highest accuracy and recommended for most uses. `rerank-3-lite` is tuned for latency and cost. `rerank-2.5` and `rerank-2.5-lite` are the older generation. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))

**Latency and cost**

- Reranking adds latency. More candidates can improve quality but cost more time and money. Fewer candidates are faster and cheaper. This is a setting you tune with measurements. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**Observability (content team's advice, not from the docs)**

- For each returned chunk, log its dense rank, BM25 rank, fused rank and reranked rank. When a wrong chunk reaches the answer step, the log shows which stage let it through. Without this, a hybrid pipeline is hard to debug.

**Evaluation discipline (content team's advice, not from the docs)**

- Report one table: dense only, BM25 only, hybrid, hybrid plus reranker. Show the measure, the count (for example 22/25) and latency per query for each.
- Change one thing at a time, so that each row's change has one cause.
- Make sure the golden dataset includes questions with exact terms (codes, IDs, names) and paraphrased questions that share no words with the chunk. Otherwise one method's strength never shows up.

**Contextual retrieval in production (added 2026-11)**

- Anthropic's cost figure: with prompt caching, a one-time cost of about $1.02 per million document tokens. That assumes 800-token chunks, 8k-token documents, 50-token instructions and 100 tokens of context per chunk. The cookbook says current Haiku 5.5 pricing will differ, so compute your cost from live pricing. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval), [Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))
- Cookbook ingestion run on 737 chunks: 1,223,730 uncached input tokens, 58,161 output tokens, 176,079 tokens written to cache, 2,267,069 read from cache (61.83% of input tokens). The notebook's text says 70-80% of input tokens are read from cache, which does not match its run output of 61.83%. Cache reads are discounted 90%. The notebook's own cost figures disagree with each other: its setup says about $5-10 for the full dataset, another section says about $15 reduced to about $3, and the caching section says about $9.20 without caching against about $2.85 with caching. No single figure is settled, so compute your cost from live pricing. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))
- Cache prices relative to base input: 5-minute write 1.25x, 1-hour write 2x, read 0.1x (0.05x for Opus 5.5 and Sonnet 5.5). ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Anthropic's other recommendations: combine embeddings with BM25; pass the top 20 chunks (this beat top 5 and top 10, but only 5, 10 and 20 were tested, and more chunks can distract the model); add reranking; experiment with chunk size, boundaries and overlap; consider a domain-tailored contextualizer prompt (for example with a glossary); run evals. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
- Your 8.6 chunk set is probably small, so cost is likely small. Count chunks times tokens before running, and compute it from live pricing. (Content team's advice.)
- The cookbook's hybrid search uses Elasticsearch. You do not need it. Reuse `rank_bm25` from the core lab. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A reranker cannot find what stage 1 missed.** It only reorders the candidates it receives. If the right chunk is not in the candidate list, no reranker can return it. (This follows from the two-stage design in section 3.6.)
- **A reranker is slow per pair.** Each question-document pair is processed separately, which is why it is used only on the top candidates. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))
- **BM25 quality depends on your tokenizer.** The package does no preprocessing. Without stemming, "mean" and "means" are different words. ([rank-bm25](https://pypi.org/project/rank-bm25/))
- **Scores from different stages are not comparable.** BM25 scores are unbounded, cosine scores are bounded, and the local cross-encoder returns raw logits. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking), [Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html)) Do not reuse a score threshold from one stage on another.
- **`rank-bm25` is old.** Version 0.2.2 was released in February 2022 and has not been updated since. It is fine for a lab. Check before using it in production. ([rank-bm25](https://pypi.org/project/rank-bm25/))
- **Small datasets give noisy results.** (Content team's advice.) With about 20 questions, a change of one or two questions is not an effect. Show per-question wins and losses, not only the average.
- **No source gives a recommended candidate-list size.** The only example in the sources is Anthropic's 150 down to 20. Treat the 20 used in section 5 as a starting point to tune.
- **(added 2026-11) Contextual retrieval costs money and adds a step.** Each chunk needs a model call at ingestion. Re-run it whenever your chunks or documents change. No local-model route is sourced in this lesson.
- **(added 2026-11) The evidence is the vendor's.** Anthropic's numbers come from its own experiments, and the cookbook's table disagrees with its own run output. ([Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb))
- **(added 2026-11) Generated context can be wrong.** A model writes it, so it can state a fact the document does not. (Content team's advice.) Read a sample of contexts.
- **(added 2026-11) Leakage.** Do not write golden questions after reading the generated contexts. Otherwise the questions drift toward the context wording and flatter the result. (Content team's advice.)

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Dense search only (your 8.5 baseline) | Simplest pipeline, one index. | Might miss exact strings such as codes. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval)) |
| BM25 only | No embedding model needed. Finds exact words. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval)) | Only matches words, so a paraphrase with no shared words is missed. |
| Hybrid without a reranker | Both strengths, little extra latency. | Leaves the possible reranking gain unused. |
| Weighted RRF | Lets one list count more than the other. Azure documents a multiplier (default 1.0) on vector queries in a hybrid query. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking)) Weighting the BM25 list is this lesson's extension of the same formula, not shown on the Azure page. | One more setting to tune, and to justify with measurements. |
| Local cross-encoder | No account, no API cost. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html)) | Runs on your own machine, so its speed depends on your hardware. |
| Hosted reranker (Voyage `rerank-3` or `rerank-3-lite`) | No model to host. A choice between accuracy and latency or cost. ([Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md)) | Paid per token, needs an account, has request limits, and your chunks leave your machine. |
| Contextual retrieval (added 2026-11) | Chunks carry their document context into both BM25 and dense indexes. Reported gains in Anthropic's tests. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval)) | One model call per chunk at ingestion, so cost and a re-run when content changes. Vendor evidence only. |
| Put the whole knowledge base in the prompt (added 2026-11) | If it is under 200,000 tokens (about 500 pages), Anthropic suggests this instead of RAG. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval)) | Not possible for large corpora. Discuss it for your small 8.6 corpus. |

**When not to use them**

- **When your measurement shows no gain.** Hybrid search or a reranker may not help on some datasets. If the table shows no improvement beyond noise, keep the simpler pipeline and say so honestly. (Content team's advice.)
- **When the latency budget cannot take it.** Reranking adds latency to every query. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))
- **When the failure is not a ranking failure.** If the right chunk does not exist, or chunking split the answer in two, reordering results will not fix it. Check your 8.6 results first to see which kind of failure you have. (Content team's advice.)
- **(added 2026-11) When chunks already stand alone.** If each chunk already names its subject and period, added context may give nothing. Or when the whole knowledge base is under about 200,000 tokens, RAG may be unnecessary. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

---

## 8. Common mistakes

**1. Tokenizing the query differently from the chunks**

- *How to spot it:* BM25 returns zero scores, or an empty list, for a question whose words are clearly in a chunk. There is no error message.
- *How to fix it:* use one `tokenize` function for both. The package does no preprocessing for you. ([rank-bm25](https://pypi.org/project/rank-bm25/))

**2. Adding BM25 scores to cosine scores**

- *How to spot it:* the hybrid ranking is almost identical to the BM25 ranking.
- *How to fix it:* fuse by rank with RRF, not by raw score. The scales differ: BM25 has no upper limit. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

**3. Confusing the two `k` values**

- *How to spot it:* code that passes the top-k count (5 or 20) as RRF's `k`, or that fetches 60 results because "k is 60".
- *How to fix it:* give them different names, for example `rrf_k=60` and `final_k=5`. They are separate. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking))

**4. Letting zero-score BM25 chunks into the fusion**

- *How to spot it:* chunks with no shared word with the question climb the fused list.
- *How to fix it:* drop chunks with a BM25 score of zero before fusing, as `bm25_search` does in section 5. (Content team's advice.)

**5. Reranking only the final top-k**

- *How to spot it:* the reranker row in your table has the same Recall@K as the row before it, on every question.
- *How to fix it:* give the reranker a wider candidate list, then cut to the final top-k. Anthropic reranks 150 and keeps 20. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**6. Reranking before merging, or reranking the whole corpus**

- *How to spot it:* very slow queries, or a reranker call per search method.
- *How to fix it:* merge first, rerank second, and rerank only the top candidates. ([Azure RRF](https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking), [Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))

**7. Reading cross-encoder logits as probabilities**

- *How to spot it:* a filter such as `score > 0.5` that removes almost everything, or alarm at a negative score.
- *How to fix it:* the MS MARCO models output raw logits. Use them only for ordering, or load the model with `activation_fn=torch.nn.Sigmoid()` to get 0 to 1 values. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html))

**8. Losing the link between a reranked result and its chunk ID**

- *How to spot it:* Recall@K drops to near zero after adding the reranker, although the printed texts look right.
- *How to fix it:* the reranker returns a position in the list you sent (`corpus_id` locally, `index` on Voyage). Map it back through the same candidate list. ([Cross-Encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html), [Voyage rerankers](https://www.mongodb.com/docs/voyageai/models/rerankers.md))

**9. Omitting `input_type` on the dense side**

- *How to spot it:* the embedding calls have no `input_type`, or the same value for chunks and questions.
- *How to fix it:* `input_type="document"` for stored chunks and `input_type="query"` for the question. ([embeddings](https://platform.claude.com/docs/en/build-with-claude/embeddings))

**10. Changing several things, then measuring once**

- *How to spot it:* the report has two rows, "before" and "after", and you cannot say which change caused the difference.
- *How to fix it:* four rows, one change per row, same dataset, same final top-k. (Content team's advice.)

**11. Claiming a win from one or two questions**

- *How to spot it:* a report that says "recall improved 5%" on a dataset of 20 questions.
- *How to fix it:* report counts beside percentages, list which questions were won and lost, and say when a difference is within noise. (Content team's advice.)

**12. Quoting Anthropic's failure-rate numbers as your own result**

- *How to spot it:* a report that cites "67% fewer failures" with no table of your own.
- *How to fix it:* those numbers are from Anthropic's datasets and include contextual retrieval. Report what you measured. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**13. Regenerating contexts on every run (added 2026-11)**

- *How to spot it:* your API bill grows each time you rerun the notebook.
- *How to fix it:* save each context to a file keyed by chunk ID and skip chunks already there. (Content team's advice.)

**14. Assuming prompt caching worked (added 2026-11)**

- *How to spot it:* `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0. No error is raised.
- *How to fix it:* the prompt is probably below the minimum length (512 tokens for Haiku 5.5). Also process chunks of one document back to back, within the 5-minute lifetime. ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**15. Showing the model the context as if it were source text (added 2026-11)**

- *How to spot it:* answers cite facts that appear only in the generated context.
- *How to fix it:* index `context + chunk`, but pass the original chunk to the answer step, or give the context labelled as generated and kept separate. (The Anthropic page suggests the labelled form may help answers. [Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**16. Contextualizing with a generic summary (added 2026-11)**

- *How to spot it:* every chunk of a document gets nearly the same context.
- *How to fix it:* ask for context specific to the chunk, using the prompt in Part 5. Generic summaries gave very limited gains. ([Anthropic](https://www.anthropic.com/news/contextual-retrieval))

**17. Trusting generated context without a look (added 2026-11)**

- *How to spot it:* you never opened `contexts.json`.
- *How to fix it:* read a sample and check each against its document. Remove any invented fact. (Content team's advice.)

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A user asks "What does TS-999 mean?" and another asks the same thing in words that appear nowhere in the document. Which search is likely to find the chunk in each case, and why? Then explain why you cannot combine the two result lists by adding their scores, and how RRF avoids the problem. Work one chunk's RRF score by hand.
2. What is the difference between how an embedding model and a cross-encoder look at a question and a document? Why does that difference lead to a two-stage design, and what is the one thing a reranker can never do for you?
3. You are asked "did the reranker help?" Describe the table you would produce: its rows, what stays fixed in every row, what you report beside the quality measure, and what you would say if the difference were one question out of twenty.
4. (added 2026-11) A chunk says "Revenue grew by 3% over the previous quarter." and nothing else. Explain why both BM25 and embeddings struggle with it, what contextual retrieval adds before indexing, who writes that text, and which text you show the answer step. Then explain how you would stop the cost from growing on every rerun, and name two reasons the vendor's reported gains might not appear on your dataset.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Anthropic: Introducing Contextual Retrieval — https://www.anthropic.com/news/contextual-retrieval
- Azure AI Search: Hybrid search scoring (RRF) — https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking (read the concept; skip the Azure query code)
- Voyage rerankers (MongoDB docs) — https://www.mongodb.com/docs/voyageai/models/rerankers.md
- Sentence Transformers: Cross-Encoder usage — https://sbert.net/docs/cross_encoder/usage/usage.html
- rank-bm25 on PyPI — https://pypi.org/project/rank-bm25/
- sentence-transformers on PyPI — https://pypi.org/project/sentence-transformers/
- Claude docs: Embeddings — https://platform.claude.com/docs/en/build-with-claude/embeddings
- Voyage semantic search tutorial (optional; not cited in the lesson text) — https://www.mongodb.com/docs/voyageai/tutorials/semantic-search/
- (added 2026-11) Claude Cookbooks: Contextual Embeddings guide — https://github.com/anthropics/claude-cookbooks/blob/main/capabilities/contextual-embeddings/guide.ipynb
- (added 2026-11) Claude docs: Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching (only the first 100,000 characters were read)

**Versions checked on 2026-11-25:** `rank-bm25` 0.2.2, `sentence-transformers` 6.3.0 (Python 3.10 or later), `voyageai` 0.6.0 (Atlas keys need 0.3.7 or later).

**Not verified — check in the lab before relying on it**

- No code in this lesson has been run.
- The sources give no reference code for the dense (embedding) search call, so the lesson treats `dense_search` as your existing 8.5 function and does not show it.
- Whether `CrossEncoder.rank` returns results already sorted. The lesson sorts explicitly.
- Whether RRF ranks start at 0 or 1 in the Azure formula. The lesson counts from 1.
- The local cross-encoder example was shortened, and the model's download size was not checked.
- Voyage reranker pricing and any free tier.
- Gemini Text 004 is named for the Anthropic page's graphs only. The embedding model behind the headline failure-rate numbers is still unconfirmed. (The reranker is confirmed as Cohere.)
- The dataset field names (`question`, `relevant_chunk_ids`, `reference_answer`, `answerable`) match the 8.6 lesson. If your own file differs, use your names.
- (added 2026-11) Live Haiku 5.5 pricing; the `anthropic` package version; whether `response.content[0].text` works for your response (the cookbook's own callers join the text blocks, so it is a simplification; the cookbook's `client` line is verified); the Anthropic article's exact verbatim prompt (the cookbook version is used); and the prompt caching page past its first 100,000 characters.
- (added 2026-11) Whether to rerank the original or the contextualized text. No source says.
- (added 2026-11) No local-model route for generating contexts is sourced.
