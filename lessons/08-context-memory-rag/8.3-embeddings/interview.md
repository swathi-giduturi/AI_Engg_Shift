# 8.3 Interview questions — embeddings and similarity

Nine questions an interviewer may ask for an agent engineering role (questions 6 to 9 were added 2026-11 at senior level). They map to JD line P3 (knowledge of retrieval-augmented generation, vector databases and context engineering). This topic supports P3. Topics 8.4 and 8.5 complete it.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my FAQ ranker I ..." is stronger than a general statement.

---

## Question 1 — Walk me through how a system finds the right passages for a question using embeddings

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- Why it is needed: a model can only work with what fits in its context window, and a company's documents do not fit. Something must pick the few passages that matter.
- An embedding is a list of numbers that represents a text. Texts with similar meaning get vectors that are close together.
- The flow: embed the documents, embed the question, compute one score per document, sort highest first.
- Documents and question are embedded in different roles (`input_type` of `"document"` and `"query"`), with the same model.
- What does not happen: no chat model is called. Ranking is arithmetic on stored numbers.
- Documents are embedded once and stored. Only the question is embedded at question time.
- A sketch: two inputs into one embedding model, two sets of vectors, a dot product, a sorted list.

**A common weak answer**

"You put the documents in a vector database and it finds the relevant ones." This names a product and skips the mechanism. It does not say what a vector is, how "relevant" is computed, or that the question must be embedded too. An interviewer hears someone who has used a library and has not looked inside it.

---

## Question 2 — Cosine similarity, dot product, Euclidean distance. Which do you use, and why?

**A strong answer contains**

- What each one is. Dot product: multiply matching components and add. Cosine: the dot product divided by the product of the two lengths, so only direction counts, with a range of -1 to 1. Euclidean: the straight-line distance, where smaller is closer.
- The rule of thumb: use the measure the embedding model was trained with.
- The normalized case: when vectors have length 1, dot product and cosine are the same number, and cosine and Euclidean give identical rankings. So you use the dot product, because it is the quickest.
- A concrete fact: Voyage embeddings are normalized to length 1.
- What goes wrong when vectors are not length 1: a longer vector gets a bigger dot product without being closer in direction. The fix is to normalize, then use the dot product.
- The sort direction: highest first for dot and cosine, lowest first for Euclidean.

**A common weak answer**

"Cosine, because that's what everyone uses for text." It gives a habit, not a reason. It does not mention normalization, so it cannot say when the three measures agree. It often comes with the claim that the choice changes the results, which for normalized vectors it does not.

---

## Question 3 — A stakeholder asks: "Why did the system put this document first?" What do you tell them?

**A strong answer contains**

- The honest limit: an embedding score cannot be broken down word by word. Nothing in the output says which word or idea produced the score.
- What you can show: the query and the full table of scores, sorted.
- The gap to the neighbours. A wide gap is a clear winner. A gap of 0.01 is close to a tie, and the order of those two is not reliable.
- The meaning the text shares with the query, stated as your own reading, not as something the model reported.
- What you do not do: claim "because it contains the word X".
- A way to build trust with evidence: test with a paraphrase that shares no words with the query, and with a text that shares words and means something else, and show where each lands.
- An example from your own explanation in the exercise.

**A common weak answer**

"Because it's the most semantically similar." That restates the score in other words. A second weak answer invents a keyword reason, which sounds convincing and cannot be supported. A third says "embeddings are a black box, we can't know", which ignores the table and the gaps that you can show.

---

## Question 4 — Your similarity search runs without errors but returns poor results. What do you check?

**A strong answer contains**

- Start by printing the whole ranked table for a question whose right answer you know, not only the top result.
- **Roles.** Are the documents embedded as documents and the question as a query? A swap runs with no error. Only reading the calls finds it. Was `input_type` left out?
- **Same model, same dimension.** As a safe default, documents and question use one model. Were the stored vectors made by the model (or a model family documented as sharing its embedding space, such as the voyage-4 family) that is embedding the question now? Is the model ID stored with the vectors? If the models are unrelated and the dimensions happen to match, nothing fails and the scores mean nothing.
- **Shortened vectors.** Were stored vectors cut to fewer numbers without being normalized again?
- **Sort direction.** Is a distance being sorted as if it were a similarity?
- **List in, list out.** Is the question passed as a list, and the single vector taken out?
- **The input itself.** Is a text over the model's context length?
- After the mechanics are ruled out, a pair of test texts (a paraphrase and a keyword trap) to see how the model behaves on your data.

**A common weak answer**

"I'd try a bigger embedding model." This changes the most expensive part first and leaves a possible role swap or model mismatch in place. A second weak answer is "I'd look at the top result and see if it makes sense", which cannot tell a clear win from a near tie.

---

## Question 5 — How do you choose an embedding model, and how do you keep its cost under control?

**A strong answer contains**

- Anthropic does not offer its own embedding model, so this is a separate vendor choice. The docs say to assess several.
- The factors the docs list: dataset size and domain specificity, inference performance (lookup speed and end-to-end latency), and customization (continued training on private data).
- The trade-off inside one family: a larger model for quality against a lighter one for latency and cost. There is a model for code retrieval.
- Hosted against local: hosted means no model to run, but an account, a key and a price per token. Local means no account and no API cost, but you download and run the model yourself.
- API cost: embed the documents once and store the vectors with the model ID. Only the question is embedded per request. Log `usage.total_tokens`.
- Storage cost: a shorter `output_dimension`, and quantization with `output_dtype` (8-bit for 4x less storage, 1-bit for 32x), against the default `float`, which the docs describe as the highest accuracy.
- A change of model means re-embedding every document, because vectors from unrelated models, or of different dimensions, cannot be compared. (Voyage documents that the voyage-4 family shares one embedding space, so moves within that family are less costly.) That is a cost to plan for.
- A maturity note: the practice is established, and model IDs and prices change quickly, so re-check them.

**A common weak answer**

"I'd use the largest model for the best quality." It names one factor and no cost. A second weak answer quotes a price or a benchmark figure from memory. If you have not checked the current pricing page, say so. An interviewer prefers "I would check" to an invented number.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for a senior interviewer. They expect numbers, trade-offs and honesty about what is not verified. Where the lesson found no official source, a strong answer says "I would test that" and does not invent a fact.

---

## Question 6 — You are given a new corpus and asked to choose an embedding model. Walk me through it

**A strong answer contains**

- Anthropic has no embedding model, so this is a vendor choice. The docs list factors: dataset size and domain specificity, inference performance and customization.
- Use MTEB only to shortlist. It covers 8 task types, 58 datasets and 112 languages, and its authors found that no method dominates across all tasks. Vendor-reported scores (for example on a model card) are the vendor's own.
- BEIR shows that zero-shot dense retrieval often underperforms on a new domain, and that BM25 is a robust baseline, so a keyword baseline belongs in the comparison.
- Build an evaluation set from your own data: 20 to 50 real question and answer pairs, measure hit rate at k, with k set to what the next stage really takes. Add an adversarial set: negation, numbers, codes, rare names, another language.
- Compare cost, latency, context length and dimension, and check the role prefix or `input_type` is used correctly in the test harness.
- Say what you would not conclude from a small set: four questions cannot separate two models.
- Name the maturity: the practice is established, model IDs and prices are not, so re-check.

**A common weak answer**

"I'd pick the top model on the MTEB leaderboard." It treats a benchmark average as a decision, ignores that a leaderboard average may not reflect your domain and may be affected by contamination, which you would need to check, and never measures on the team's own data.

---

## Question 7 — Your index was built with one embedding model, and you want to switch. How do you do it safely?

**A strong answer contains**

- Start from the rule that vectors belong to a model. Unless the vendor states compatibility, assume you must re-embed the whole corpus. Voyage states the 4 series are compatible with each other. The pages read say nothing about 3.x against 4, so you cannot assume it.
- What you stored: model ID, dimension and `input_type` with every vector. Without them you cannot even tell that an index is mixed.
- The procedure: estimate tokens and cost first (`count_tokens`, price per million tokens, and the free allowance), build a new index beside the old one, run the eval set on both, switch the index and the query model together, keep the old index until the new one passes, then remove it.
- Failure modes: a mixed index fails silently and results get worse, not an error. A fixed score cutoff stops working because scores are not calibrated across models, so recalibrate it. A changed dimension should fail loudly if you check metadata.
- Operational points: a bulk job needs batching, backoff on 429, caching by hash of (model, text) so a restart does not pay twice, and a rollback path.
- Tie to your exercise: your `check_compatible` and cache keyed by model ID.

**A common weak answer**

"Just re-embed and swap it in." It skips the evaluation gate, the cutoff recalibration and the metadata check, and gives no plan for a half-finished job or a rollback.

---

## Question 8 — You must embed 50 million chunks. What do you design for?

**A strong answer contains**

- Arithmetic first: tokens, cost at a stated price and date, and the fewest requests under both caps. For the lesson's example, 50,000 chunks of 300 tokens is 15 million tokens, $0.90 at $0.06 per million, and 50 requests set by the 1,000-text cap. Scale it up, and say the price must be re-checked.
- Limits: at most 1,000 texts and a token cap per request (320K for `voyage-4`, 120K for `voyage-4-large`, 1M for `voyage-4-lite`); a per-minute request and token limit by tier, with HTTP 429 when exceeded. Say which limit binds for your job (at 8 million tokens per minute on Tier 1, the token rate is the likely one, a calculation, not a measurement).
- Reliability: exponential backoff with jitter, a bounded number of attempts, retry only rate-limit errors, idempotent batches that can be re-run, a record of which batches are done.
- Cost control: cache by hash of (model, text), embed only changed text, log tokens used per request.
- Correctness: count tokens with the right tokenizer (always pass `model`), refuse over-length text or chunk it first, keep `truncation=False` in tests so a silent cut becomes an error.
- Honest unknowns: whether `count_tokens` is local or a network call is not stated in the docs read, so you would check, and the size of the machine and time for local models is not stated either.

**A common weak answer**

"Loop over the chunks and call the API." It has no batching, no backoff, no cost estimate and no idea what happens on a 429 or an over-length text. Another weak answer quotes throughput numbers from memory that the docs do not give.

---

## Question 9 — Where does dense retrieval fail, and what do you do about it?

**A strong answer contains**

- Documented: negation. NevIR asks models to rank two documents that differ only by negation, and most models, including state-of-the-art ones, did not consider negation (read from the abstract). Cross-encoders did best, then late-interaction, then bi-encoders and sparse neural models. Domain shift: BEIR found zero-shot dense models often underperform and BM25 a robust baseline.
- Not documented in the sources read: numbers, rare entities, product and error codes, and other languages. A strong answer says these are plausible weaknesses that you would test, not facts. Say how: an adversarial set of such cases with the model you actually use.
- Scores are not calibrated, so absolute cutoffs do not transfer between models. Calibrate per model on labelled pairs, or use ranks and gaps.
- Silent truncation: the end of a long text is not in its vector unless you chunk.
- Remedies: BM25 or a sparse model for exact tokens (the sparse score can be listed token by token, so it is also more explainable), a reranker for ordering, and hybrid search, which topic 8.7 builds. Fine-tuning with in-batch and hard negatives is possible, but measure the base model first and plan a full re-embed afterwards.
- Explaining a rank: scores cannot be decomposed word by word, so show the table, the gaps and a reading marked as yours.

**A common weak answer**

"Embeddings understand meaning, so they rarely fail." Or the opposite, a list of weaknesses recited as facts, with numbers and codes presented as proven. The first ignores documented failures and the second claims what the sources did not show.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
