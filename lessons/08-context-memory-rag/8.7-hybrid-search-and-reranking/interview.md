# 8.7 Interview questions: hybrid search and reranking

Five questions an interviewer might ask for a role that lists RAG and context engineering (JD line P3), plus two on contextual retrieval (questions 6 and 7, added 2026-11). Practise answering out loud, with numbers from your own lab and exercise.

---

## 1. "Your RAG system misses the right chunk. What do you try, and how do you know it worked?"

**What a strong answer contains**

- First checks which kind of failure it is, using the evaluation set: is the right chunk missing from the corpus or split by chunking (reordering will not fix that), or is it in the corpus but ranked too low?
- Names the two standard fixes: hybrid search (embedding plus BM25 with rank fusion) and a cross-encoder reranker as a second stage.
- Measures: the same golden dataset, the same final top-k, four rows (dense only, BM25 only, hybrid, hybrid plus rerank), recall with counts, latency per query.
- Changes one thing per row so that each difference has one cause.
- Says what the numbers were on their own data, including a case where a stage did not help.

**A common weak answer**

"I would add a reranker, it always makes it better." It names a tool, has no diagnosis, no measurement, and quotes published gains as if they applied to the system in question.

---

## 2. "Explain hybrid search. Why not just add the two scores?"

**What a strong answer contains**

- Dense search matches meaning; BM25 matches words, including exact strings such as codes or IDs. Each misses what the other finds.
- Scores are on different scales: BM25 is unbounded and cosine is bounded, so a sum is dominated by one of them.
- Reciprocal Rank Fusion uses rank positions only: each list gives `1 / (rank + k)`, scores are summed per chunk, and chunks near the top of several lists win. A chunk in two lists appears once.
- Can work a small example by hand, and says `k` is a constant (60 is a common starting value) and is unrelated to how many results you return.
- Mentions weighted RRF as an option, and that a weight is one more setting to justify with a measurement.

**A common weak answer**

"You combine the keyword score and the vector score, maybe with a weighting." It never says the scales differ, and does not know RRF.

---

## 3. "What is a reranker, and why is it a second stage and not the first?"

**What a strong answer contains**

- A cross-encoder reads the question and one document together and scores the pair. An embedding model (bi-encoder) encodes them separately.
- Cross-encoders generally reach higher quality but are slower, because each pair must be processed, so they run only on the top candidates from a fast first stage.
- Order: merge first, rerank second.
- The limit: a reranker only reorders what it receives. If stage 1 did not retrieve the right chunk, nothing can recover it. So the candidate list must be wider than the final top-k (Anthropic's published example reranks 150 and keeps 20).
- Mentions latency and, for a hosted reranker, per-token cost and the fact that chunks leave your machine.

**A common weak answer**

"The reranker is a better search, so you run it on everything." It ignores the cost per pair and the dependence on stage 1.

---

## 4. "Walk me through how you would evaluate whether hybrid search and a reranker helped."

**What a strong answer contains**

- A labelled golden dataset (questions with the chunk IDs that answer them), including exact-term questions, paraphrases with no shared words, multi-chunk questions and questions with no answer (skipped for recall).
- One fixed final top-k in every row, a wider candidate list for the reranker, and the same dataset throughout.
- A table with recall, the count of questions fully found, and latency per query, plus per-question wins and losses.
- Honesty about noise: with 15 to 30 questions one question is several points, so a difference of one or two questions is not an effect. Reports counts and says when it is within noise.
- Notes that retrieval measures say nothing about whether the answer is grounded, which is a separate check (8.6).
- Does not quote published failure-rate numbers as their own.

**A common weak answer**

"Recall went from 84% to 88%, so it works." No counts, no dataset size, no per-question view, no latency.

---

## 5. "The reranked results got worse after your change. How do you debug it?"

**What a strong answer contains**

- Logs each chunk's rank at every stage (dense, BM25, fused, reranked) so that the stage that lost the right chunk is visible.
- Checks known mistakes in turn: query tokenized differently from the chunks (BM25 silently returns nothing); reranker output mapped back through the wrong list, so IDs are wrong while texts look right; reranker given only the final top-k; zero-score BM25 chunks entering the fusion; RRF's `k` confused with the result count.
- Checks whether the right chunk was in the candidate list at all. If not, it is a stage 1 problem.
- Does not treat cross-encoder scores as probabilities or compare scores across stages.
- Fixes one thing at a time and re-runs the same table.

**A common weak answer**

"I would try a different reranker model." It guesses at the model before finding which stage failed, and has no log to find out.

---

## 6. "What is contextual retrieval, and when would you not use it?" (added 2026-11)

**What a strong answer contains**

- The problem: a chunk cut out of its document can lose what it is about (which company, which period), so neither BM25 nor embeddings can match it.
- The fix: a model writes a short, chunk-specific context from the whole document and the chunk. It is prepended before indexing, for both the embedding index and the BM25 index. The context is specific to the chunk. Generic document summaries gave very limited gains.
- It is an ingestion step, paid once per chunk, and has to be re-run when chunks or documents change.
- The answer step still gets the original chunk, with any context labelled separately, because generated context can contain an invented fact.
- When not to use it: chunks already name their subject; the failure is not a retrieval failure; or the whole knowledge base is under about 200,000 tokens, where putting it all in the prompt may be simpler.
- Honest about evidence: the published gains are the vendor's own, and it is labelled Emerging. Reports its own measurement on its own dataset, with counts, and says whether the questions were written before the contexts were seen.

**A common weak answer**

"It adds a summary of the document to every chunk, and Anthropic says it cuts failures by 67 percent." It confuses chunk-specific context with a generic summary, quotes the vendor's combined figure (which includes reranking) as its own result, and says nothing about cost or leakage.

---

## 7. "Your team wants contextual retrieval on 50,000 chunks. How do you decide, and how do you control the cost and risk?" (added 2026-11)

**What a strong answer contains**

- Measures first on a subset: same golden questions, same final top-k, plain against contextual rows, with counts and per-question wins and losses. Does not write the questions after reading the contexts.
- Estimates cost before running: chunks times tokens (the whole document goes in each call, and about 50 to 100 tokens of output per chunk), priced from the live pricing page. The vendor's figure of about $1.02 per million document tokens rests on stated assumptions and the cookbook says current pricing differs, so it is only a reference point.
- Uses prompt caching for the repeated document block, and checks that the cache counts are above 0. A prompt below the minimum length (512 tokens for Haiku 5.5) is not cached and raises no error. Processes chunks of one document back to back within the 5-minute lifetime.
- Saves every context to disk keyed by chunk ID so reruns cost nothing, and only regenerates for chunks that changed.
- Reviews a sample of contexts for invented facts, keeps the context out of the answer prompt, and decides on purpose that documents may be sent to a model API.
- Says the decision is a trade-off: a one-time ingestion cost against a measured retrieval gain, which may be small on its data.

**A common weak answer**

"Just run it over everything, it's a one-time cost so it's basically free." It has no estimate, no cache check, no subset run, no review of the generated text, and no plan for re-running when content changes.
