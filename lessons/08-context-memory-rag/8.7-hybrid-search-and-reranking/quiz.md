# 8.7 Quiz: hybrid search and reranking

Ten questions, easy to hard, plus three more on contextual retrieval (questions 11 to 13, added 2026-11). Answer on paper first, then check the answers at the end.

1. What does BM25 match on, and what kind of question is it best at? Give the example from the lesson.

2. Why can you not simply add a BM25 score to a cosine score and sort?

3. Work out the RRF result with `k = 60`, ranks counted from 1. Dense list: `x, y, z`. BM25 list: `y, w`. Give the final order and the score of `y`, to 5 decimal places.

4. The lesson uses the letter `k` for two different things. What are they, and what goes wrong if you mix them up?

5. What is the difference between how a bi-encoder (embedding model) and a cross-encoder read a question and a document? Which is slower, and why does that decide where the reranker goes in the pipeline?

6. Your BM25 search returns an empty list for a question whose words are clearly in a chunk. There is no error. Name the most likely cause and the fix.

7. Your table has a row "hybrid" and a row "hybrid + rerank" and their Recall@5 is identical on every question. Give the likely cause and the fix.

8. A local cross-encoder prints scores of 8.6 and -4.3. Is something broken? How would you get values between 0 and 1, and does that change the ranking?

9. After adding a reranker, Recall@5 drops to almost zero, although the printed passage texts look right. What do you check first?

10. On a golden set of 20 questions, hybrid search scores 18/20 against 17/20 for dense only. A colleague writes "hybrid improves recall by 6 percent". Write a better one-sentence report and say what else you would show.

11. (added 2026-11) A chunk reads "Revenue grew by 3% over the previous quarter." and nothing else. Why do both BM25 and embeddings struggle to match it to a question about a named company's Q2 results? What does contextual retrieval add, who writes it, and when in the pipeline is it added?

12. (added 2026-11) Two problems after you add contextual retrieval. First, your API bill grows every time you rerun the notebook. Second, the printed `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0 on every call, and there is no error. Give the likely cause and fix for each.

13. (added 2026-11) You wrote your golden questions after reading the generated contexts. The contextual hybrid row finds 15 of 20 against 12 of 20 for plain hybrid. A colleague adds "Anthropic reports 67 percent fewer failures, so we should roll it out." Give two things wrong with this reasoning, and say which text the answer step should receive.

---

## Answers

1. BM25 matches on words (lexical matching). It is best at exact strings, such as an error code like "TS-999", which embeddings might miss. It does not match paraphrases that share no words.

2. The scores are on different scales. BM25 has no upper limit; cosine scores sit in a bounded range. The BM25 number would swamp the cosine one. RRF uses only each chunk's rank position in each list, so scales do not matter.

3. `y`: 1/62 + 1/61 = 0.01613 + 0.01639 = 0.03252 (more precisely 0.032522, which rounds to 0.03252 at 5 places). `x`: 1/61 = 0.01639. `w`: 1/62 = 0.01613. `z`: 1/63 = 0.01587. Order: `y, x, w, z`.

4. RRF's constant `k` (60 is the lesson's starting value) and the "top k" that says how many results you fetch or keep. Mixing them gives code that passes 5 or 20 as the RRF constant, or fetches 60 results. Use separate names such as `rrf_k` and `final_k`.

5. A bi-encoder encodes the question and each document separately, then compares vectors. A cross-encoder reads the question and one document together as a pair and outputs one score. The cross-encoder is slower, because every pair must be processed. So it is not run over the whole corpus; it reorders the top candidates from a faster first stage.

6. The query is tokenized differently from the chunks (for example `split(" ")` against a lowercase, punctuation-free index), so nothing matches. `rank_bm25` does no preprocessing and does not warn. Use the same `tokenize` function for chunks and queries.

7. The reranker was given only the final top-k chunks, so it could only reorder the set hybrid had already chosen, and Recall@K ignores order. Give the reranker a wider candidate list, such as 20, then cut to the final top-k afterwards.

8. Nothing is broken. MS MARCO cross-encoder models output raw logits, so negative values and values above 1 are normal. Loading the model with `activation_fn=torch.nn.Sigmoid()` maps them to 0 to 1 without changing the ranking. Use raw scores only for ordering.

9. How the reranker's output is mapped back to chunk IDs. The reranker returns a position in the list you sent (`corpus_id` locally, `index` on Voyage). If you look that position up in a different list, such as the whole corpus, you get the wrong chunk IDs while the texts you printed (taken from the right list) look correct. Map through the same candidate list you sent.

10. For example: "On the 20-question set, hybrid fully found 18 of 20 questions against 17 of 20 for dense only: a one-question difference, which is within noise at this size." Also show which question was won, any questions lost, latency per query, and keep the same final top-k in both rows. One question of 20 is 5 points, so a percentage alone overstates it.

11. (added 2026-11) The chunk does not say which company or which period, so there is nothing in it for BM25 or an embedding to match against "ACME Corp Q2 2023". Contextual retrieval prepends short, chunk-specific context (for example that it comes from an SEC filing on ACME Corp's Q2 2023 performance) to the chunk before indexing, for the embeddings and for the BM25 index. A model writes the context, given the whole document and the chunk. It is added once, at index time, not per question.

12. (added 2026-11) Bill growing: contexts are regenerated on every run. Save each context to a file keyed by chunk ID and skip chunks already there. Both cache counts 0: the prompt was probably below the minimum cacheable length (512 tokens for Haiku 5.5), so it ran without caching and without an error. Also process the chunks of one document back to back, within the 5-minute cache lifetime, or the cache will not be reused.

13. (added 2026-11) Any two of: the questions were written after seeing the contexts, so they drift toward the context wording and flatter the result (leakage); 3 questions out of 20 is a small, noisy difference, and the report should list which questions were won and lost; Anthropic's 67 percent is a vendor figure on its own datasets and includes contextual embeddings, contextual BM25 and reranking together, so it is not your number; contextual retrieval costs a model call per chunk and a re-run when content changes, which the decision must include. The answer step should receive the original chunk text, with any context labelled separately, because the context is a model's description and may contain a fact the document does not.
