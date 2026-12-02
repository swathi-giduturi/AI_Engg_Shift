# 8.3 Quiz — embeddings and similarity

10 core questions, from easy to hard, and 7 more added 2026-11 (questions 11 to 17, after question 10). Write your answers down before you look at the answer section at the end. No code needs to be run. Questions 2, 12, 13 and 14 need pen and paper.

**Pass mark for questions 1 to 10:** 8 out of 10, with questions 6 to 10 answered in full sentences. The pass mark for all 17 is given before question 11. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What is an embedding, and what does an embedding model give you back when you send it a sentence? How is that different from a chat model, which is a program that takes text and writes text?

**2. (easy)** Work out the dot product of `[0.6, 0.8]` and `[0.0, 1.0]` by hand. Show the two multiplications.

**3. (easy)** Cosine similarity is always between two numbers. Which two? Say what a result of 1, of 0 and of -1 means.

**4. (easy)** True or false: "To get embeddings for a Claude project, you call Anthropic's embedding model with your Anthropic API key." Explain.

**5. (medium)** You are embedding ten help articles and one customer question with the Voyage API. Which `input_type` does each get? What does the setting do to the text? What do the docs say about leaving it out?

**6. (medium)** Voyage embeddings are normalized to length 1.

- a) Why does that make the dot product and the cosine similarity the same number?
- b) Which of the two should you compute, and why?
- c) If you ranked the same vectors by Euclidean distance instead, what would be the same and what would you have to do differently?

**7. (medium)** This line is meant to embed one question. It has two problems. Name both and write the correct line.

```python
query_embd = vo.embed(query, model="voyage-4", input_type="query").embeddings
```

**8. (medium)** A script ranks 500 stored documents against a new question. Which of these happen at question time, and which do not?

- a) A chat model is asked which document is best.
- b) The 500 documents are embedded.
- c) The question is embedded.
- d) 500 dot products are computed.

Then say what is billed on the hosted route, and which field of the raw HTTP response tells you how much.

**9. (hard)** A team stored 1024-number `voyage-4` vectors for all its documents. To save space, a colleague keeps only the first 256 numbers of each stored vector. To save money, the colleague also embeds each question with a small model from a different vendor, outside the voyage-4 family, that happens to return 256 numbers. The dot product runs without an error, and the results got worse. Name the two separate mistakes and the fix for each.

**10. (hard)** A search returns this table for the query "Where do my invoices get sent?":

| Position | Score | Text |
|---|---|---|
| 1 | 0.71 | Invoices are emailed on the first day of each month to the billing contact. |
| 2 | 0.70 | To change the billing contact, an account owner must edit it under Billing settings. |
| 3 | 0.32 | Exports are available as CSV files. |

A colleague writes in the ticket: "Text 1 ranked first because it contains the word *invoices*." What is wrong with that sentence? Write the explanation you would give instead.

---

## Added questions (added 2026-11, deepening)

Questions 11 to 17 cover lesson sections 3.8 to 3.16 and lab Part 2. Write your answers first. **Pass mark for the whole quiz is now 13 out of 17**, with questions 14 to 17 answered in full sentences.

**11. (medium)** A 40,000-token manual is embedded with `voyage-4` and the default settings. A search for something said at the very end finds nothing, and no error was raised. Say why, name the parameter and its default, and give two fixes (one for tests, one for production).

**12. (medium)** Two models score the same three texts for one question. The first text is the only one that answers it. Model M gives 0.80, 0.60, 0.00. Model N gives 0.936, 0.80, 0.5376. The code keeps every text whose score is above 0.7. What does it keep for each model? What would you do instead, and what cutoffs would it give on these numbers?

**13. (medium)** You will embed 50,000 chunks of 300 tokens each with `voyage-4`, priced at $0.06 per million tokens (re-check the price). Work out: the total tokens, the cost, the fewest requests when a request may hold at most 1,000 texts and 320K tokens, and the number of requests at batch size 128. Then say what the service returns when you send too fast, and what your code should do about it.

**14. (hard)** On your own four questions, model-m1 puts the right text at ranks 1, 1, 2 and 3. Model-m2 puts it at ranks 1, 2, 2 and 1. Work out hit@1 and hit@2 for each. Which would you pick if you pass 2 texts to the next stage? Give two reasons why you should not yet trust the choice.

**15. (hard)** A sparse vector and a dense vector are both used to rank texts. For each, say how many numbers it has and how many are zero, which one can be explained token by token, and which one is more likely to find a paraphrase that shares no word with the query. Then say what one query type would trip up both kinds, and what the lesson recommends for exact codes and rare names.

**16. (hard)** A team on a `voyage-3.x` model wants to move to the `voyage-4` family and keep its 2 million stored vectors. What does the lesson say you can and cannot assume? What do you store with every vector, and in what order do you cut over?

**17. (medium)** A contrastive training batch holds 32 (anchor, positive) pairs and uses `MultipleNegativesRankingLoss`. How many in-batch negatives does each anchor see, and what is the loss trying to make true? What does an explicit hard negative add, and why does the docs' advice to use `BatchSamplers.NO_DUPLICATES` matter?

---
---

## Answers

**1.** An embedding is a vector, a list of numbers, that represents a piece of text. Texts with similar meaning get vectors that are close to each other. The embedding model returns numbers only: with `voyage-4`, 1024 floating-point numbers per text. It does not write text. A chat model, by contrast, takes text and writes text. — Lesson 3.1 and 3.2.

**2.** `0.6 * 0.0 + 0.8 * 1.0 = 0.0 + 0.8 = 0.8`. Multiply the matching components, then add. — Lesson 3.3.

**3.** Between -1 and 1. A result of 1 means the two vectors point in the same direction. 0 means they are orthogonal: at a right angle, unrelated. -1 means they point in opposite directions. — Lesson 3.3.

**4.** False. Anthropic does not offer its own embedding model. The Anthropic docs point to Voyage AI by MongoDB as one provider and say to assess several vendors. The hosted route in this topic uses a Voyage model API key in the `VOYAGE_API_KEY` environment variable. No Anthropic API key is needed. A local model with no key at all is the other route. — Lesson section 1 and the cost note.

**5.** The ten articles are what you search over, so they get `input_type="document"`. The question gets `input_type="query"`. The setting puts a short instruction in front of the text before it is embedded: "Represent the document for retrieval: " for documents and "Represent the query for retrieving supporting documents: " for queries. So the same sentence gives a different vector for each role. The docs say to set it for all retrieval use cases, and: "Do not omit `input_type` or set `input_type=None`." — Lesson 3.5.

**6.** — Lesson 3.3 and 3.4.

- a) Cosine similarity is the dot product divided by the product of the two lengths. If both lengths are 1, you divide by 1 times 1, so the number does not change.
- b) The dot product. It gives the same answer and is quicker to compute.
- c) The ranking would be identical. But the direction is reversed: with Euclidean distance a smaller number is closer, so you sort from lowest to highest.

**7.** First, `query` is passed as a bare string. `embed` takes a list of texts, so it must be `[query]`. Second, `.embeddings` is a list of vectors, one per input. To get the one vector you need `.embeddings[0]`. Correct line:

```python
query_embd = vo.embed([query], model="voyage-4", input_type="query").embeddings[0]
```

— Lesson section 5 (example 2) and mistake 4.

**8.** At question time: c and d. Not at question time: a and b. No chat model is involved at all: ranking is arithmetic on stored numbers. The documents were embedded once, ahead of time, and their vectors were stored. On the hosted route you are billed per token for what you embed, so at question time only the question is billed. The raw HTTP response reports the count in `usage.total_tokens`. If a script embeds the unchanged documents on every run, it pays for them every time. The fix is to save the vectors with the model ID. — Lesson section 4, section 6 and mistake 10.

**9.** — Mistakes 3 and 7.

- **Mistake one: the stored vectors were shortened without normalizing again.** After cutting, a vector no longer has length 1, so the dot product is no longer cosine similarity. Fix: keep the leading dimensions and normalize again. Or embed the documents again with `output_dimension=256`.
- **Mistake two: the question and the documents come from different model families.** Vectors from unrelated models do not share an embedding space, so their numbers are not comparable. The dimensions now match (256 and 256), so nothing fails, and the scores are meaningless. Fix: use the same model for documents and query, and store the model ID with the vectors. If you change to a model outside the family, re-embed the documents. (Note: Voyage states that the voyage-4 models share an embedding space, so mixing `voyage-4-lite` queries with `voyage-4` documents is allowed. The safe default is still one model for both.)

**10.** The scores cannot be broken down word by word. Nothing in the output says which word produced a score, so the claim cannot be proved. It is also weak on its face: text 2 does not contain the word and scored almost the same. An honest explanation has three parts. — Lesson 3.7 and mistake 6.

- **The table:** show the query and all three rows with scores.
- **The gap:** text 1 is only 0.01 above text 2. That is close to a tie, so the order of the first two is not reliable. Both are 0.38 or more above text 3, which is clearly separated.
- **The meaning overlap, as your reading:** "My reading: the question asks where invoices go. Text 1 says they are emailed to the billing contact, which answers it. Text 2 is about the same billing contact but about changing it, so it shares part of the meaning. Text 3 is about exports and shares little."

### Answers to the added questions (added 2026-11, deepening)

**11.** `voyage-4` reads at most 32,000 tokens. The `truncation` parameter defaults to `True`, which cuts over-length input to fit and raises nothing, so the last 8,000 or so tokens are not in the vector, and a search for them cannot match. Fixes: in tests pass `truncation=False`, so over-length text raises an error. In production split the manual into chunks that fit (topic 8.5), and use `count_tokens(texts, model="voyage-4")` to check sizes. — Lesson 3.13, mistake 11.

**12.** Model M: only the first text (0.80 is above 0.7; 0.60 is not). Model N: the first two (0.936 and 0.80 are both above 0.7). The order is the same on both, but the scales differ, so one fixed cutoff gives different results. Better: calibrate a cutoff per model on labelled pairs, for example halfway between the lowest relevant score and the highest irrelevant one: M gives (0.80 + 0.60) / 2 = 0.70, N gives (0.936 + 0.80) / 2 = 0.868. Recalibrate whenever the model changes, and use ranks and gaps where you can. Honest limit: the lesson found no official page that says cutoffs are not portable, so this is team advice. — Lesson 3.11, mistake 12, lab step 10.

**13.** Tokens: 50,000 x 300 = 15,000,000. Cost: 15,000,000 / 1,000,000 x 0.06 = $0.90, inside the 200 million free tokens the pricing page listed. Fewest requests: the text cap gives 50,000 / 1,000 = 50, the token cap gives 15,000,000 / 320,000 = 46.875, rounded up to 47. Both caps apply, so the answer is the larger, 50. At batch size 128: 50,000 / 128 = 390.6, rounded up to 391. Sending too fast returns HTTP 429. Pace the requests and retry with exponential backoff with jitter (wait longer after each failure, with a random part), up to a fixed number of attempts, and retry only on rate-limit errors. — Lesson 3.14, lab step 12.

**14.** Model-m1: hit@1 = 2/4 = 0.50, hit@2 = 3/4 = 0.75. Model-m2: hit@1 = 2/4 = 0.50, hit@2 = 4/4 = 1.00. For 2 texts passed on, pick model-m2. Do not trust it yet because: (1) four questions are far too few, the lesson's advice is 20 to 50 real pairs from your own data, and (2) the models tie at k = 1 and differ only at k = 2, so the result changes if the pipeline's k changes. Add an adversarial set (negation, numbers, codes, other languages) and compare cost and latency. Also MTEB is for shortlisting only. — Lesson 3.10, lab step 14.

**15.** A dense vector has about 1,024 numbers, nearly all non-zero. A sparse vector has one dimension per vocabulary token (for example 30,522 in the SPLADE example), and more than 99% of them are zero. Sparse can be explained token by token, because each non-zero dimension is a specific token. Dense is more likely to find a paraphrase with no shared word, because it carries meaning, not tokens. A negation query ("not available" against "available") trips up both kinds: NevIR found that most retrieval models, including state-of-the-art ones, do not consider negation (read from the abstract only). For exact codes and rare names the lesson has no source that says dense models fail, so it says to test them on an adversarial set and add BM25 or a sparse model (topic 8.7). — Lesson 3.12 and 3.15, lab step 13.

**16.** The Voyage page says all embeddings from the 4 series are compatible with each other. It does not say whether 3.x and 4 embeddings are compatible. So you cannot assume it, and the safe plan is to re-embed all 2 million texts. Store the model ID, the dimension and the `input_type` with every vector. Order: build a new index beside the old one, embed the whole corpus into it, run your eval set (hit rate at k on your own questions), switch queries and index together only if it passes, keep the old index for a while, then remove it. Estimate the cost with `count_tokens` and the price before you start. — Lesson 3.16, mistake 16.

**17.** Each anchor sees the other 31 positives in the batch as in-batch negatives (32 minus its own; this is arithmetic from "other texts in the batch serve as wrong answers"). The loss tries to make the correct pair (anchor, its positive) have the highest similarity of all in-batch alternatives. An explicit hard negative is an extra document that looks relevant but is not the answer, which is a harder wrong answer than a random one. The docs recommend `BatchSamplers.NO_DUPLICATES` so that no in-batch "negative" is a duplicate of the anchor or the positive, which would be a right answer wrongly labelled as wrong. The loss has `scale=20.0` (temperature 0.05) by default. — Lesson 3.8.
