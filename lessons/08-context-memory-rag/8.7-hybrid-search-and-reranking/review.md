# Review record — 8.7 Hybrid search and reranking

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://learn.microsoft.com/en-us/azure/search/hybrid-search-ranking matched (1/(rank+k), k=60 wording, the separate-k note, BM25 'No upper limit', weights 0.5/2.0/default 1.0, BM25 row 'NA', semantic ranking after RRF with @search.rerankerScore). https://sbert.net/docs/cross_encoder/usage/usage.html matched (cross-encoder quality versus bi-encoder and slower, re-ranks top-k, CrossEncoder("cross-encoder/ms-marco-MiniLM-L6-v2"), rank with corpus_id and score, logits 8.607138 / -4.3200774, Sigmoid activation_fn). https://www.mongodb.com/docs/voyageai/models/rerankers.md matched (rerank signature, 1,000 doc / 8,000 / 32,000 / 600K limits, RerankingObject fields, model list, joint-pair statement, ai.mongodb.com/v1/rerank). Also opened: https://www.anthropic.com/news/contextual-retrieval matched (rank fusion, TS-999, latency trade-off, 150 to 20, Cohere, $1.02 assumptions, 200K tokens, caching 2x/90%, labelled-context suggestion). https://platform.claude.com/docs/en/build-with-claude/embeddings matched. https://pypi.org/project/rank-bm25/ matched. PyPI versions for sentence-transformers 6.3.0 and voyageai 0.6.0 matched. https://platform.claude.com/docs/en/build-with-claude/prompt-caching matched on the first 100,000 characters (Haiku tiering omitted). https://www.mongodb.com/docs/voyageai/tutorials/semantic-search/ did NOT match fact 21: the 'pass only top-k in a larger system' note is absent, and the models are voyage-4-large and rerank-2.5. The Anthropic cookbook notebook was not re-opened this round; the prior round's check stands.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/resources.md — Section 1, fact 21, and Section 5 row for the Voyage semantic search tutorial: Fact 21 says the tutorial 'passes all six documents to rerank(); in a larger system you would pass only the top-k candidates from first-stage retrieval.' The page I opened has no such note. It passes all six documents to rerank() and shows the top three. The nearest content is a 'Semantic Search in Production' section recommending a vector database. The page's numbers also come from specific models that the fact leaves out: 0.6107 and 0.0212 are voyage-4-large similarities, and 0.9414 and 0.2852 are rerank-2.5 scores. The page itself says it does not know whether the two score sets are comparable. The resources table also describes it as a 'Two-stage embedding then rerank example', which overstates it. FIX: Delete the 'in a larger system you would pass only the top-k candidates' clause from fact 21, or move it to section 7 as team advice. Name the models (embedding voyage-4-large, reranker rerank-2.5). Add that the page does not say the two score scales are comparable. Reword the table row to 'embed, then rerank a six-document list, with scores'.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/solution.md — Part 2, Extra fault 4, 'Why' paragraph (also rubric.md section 3 Security last bullet, and interview.md question 7, 'keeps the context out of the answer prompt'): Three files say the generated context must be kept out of the answer prompt. Lesson section 4 step 4, mistake 15, lab step 18, and exercise.md Part D all allow a second choice: the context labelled as generated and kept separate. The Anthropic page supports that choice: it suggests passing the contextualized chunk 'with the distinction' between context and chunk may improve responses. A learner who follows the lesson and then self-grades with the rubric is told they are wrong. This item was open in the previous round and is still unfixed. FIX: In solution.md, change 'for the review view only, and keep it out of the answer prompt' to say the answer step gets either the original chunk only or the context labelled as generated and kept separate, and never the merged unlabelled ctx_texts. Make the same change in the rubric Security bullet and in interview Q7. Interview Q6 already words it correctly.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/lesson.md — Section 6, 'Contextual retrieval in production', cache prices bullet. Also resources.md fact 38 and section 8: The prompt caching page lists Haiku 5.5, the contextualizer model this lesson uses, with tiered base pricing: $0.10/MTok for prompts up to 100,000 tokens and $0.50/MTok above. Cache reads are $0.01 and $0.05/MTok. It also lists a 0.025x read multiplier for the Fable and Mythos models. The bullet and fact 38 omit this. Both say live Haiku 5.5 prices were not checked, but they are on the page already read. FIX: Add one sentence to the bullet and to fact 38 with the Haiku 5.5 tiers, citing the prompt caching page. Say the 'prices not checked' notes now mean 'not checked for other pricing pages'. Keep the advice to compute cost from live pricing.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/debug.md — Faults 1 and 3 versus lab.md step 13: Lab step 13 has the learner deliberately reproduce two of the three debug faults (query tokenized differently; reranker given only the final top-k), with the symptoms spelled out. A learner who does the lab first will recognise them at once, so the debug task tests recall more than diagnosis. FIX: Change the debug script so fault 1 is a different tokenisation slip, for example a missing .lower() on the query, and fault 3 is a different candidate-list slip, for example a candidate list built before dedup. Or accept the overlap and add a line in debug.md saying so. Keep fault 2, the wrong-list mapping, as it is.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/exercise.md — Top of file and Part D, and debug.md top: The check scripts (check_hybrid.py, check_ctx.py) and the expected values are not marked 'not run by the content team'. lab.md and solution.md carry that line, and only the report.py sanity facts in step 6 say it. I traced check_hybrid.py by hand and the logic and the 0.75 and 6/8 baseline are correct, but the learner is not told they were never executed. FIX: Add the same 'Not run by the content team' line used in lab.md to the top of exercise.md and debug.md.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/resources.md with 25 key facts, all eight sections. It covers the TOPICS.md note for 8.7 (reuse the 8.6 dataset, give a fallback starter) and the model cost/account note.

Could not verify:
- Voyage rerank pricing (MongoDB pricing page not opened).
- Anthropic's Contextual Retrieval numbers, read only as a tool summary, not verbatim.
- The cross-encoder code sample, which the tool trimmed.
- Any 8.6 lesson.md (the folder does not exist yet).
- Recommended candidate-list size for reranking beyond Anthropic's 150-to-20 example.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/lesson.md

Missing from the brief:
- No reference code for the dense (embedding) search call, so `dense_search` is treated as the learner's 8.5 function and not shown.
- Fallback starter (about 20 chunks, 15 golden questions) is not in the lesson; it only has a 4-chunk corpus and points to the lab.
- Voyage pricing.

Unsure:
- Whether RRF rank starts at 0 or 1 (used 1).
- Whether `CrossEncoder.rank` returns sorted results (sorted explicitly).
- 8.6 field names (`question`, `relevant_chunk_ids`): no 8.6 lesson.md exists yet.
- RRF and four-configuration harness code are our own, not from a source.
- Practice Builder: All seven practice files for 8.7 already existed and were complete, so I wrote nothing new.

Files, all in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

I checked these by hand and they were correct:
- Lab dense baseline Recall@3 of 0.68 (9 of 14 questions fully found).
- Exercise dense baseline Recall@2 of 0.75 (6 of 8 questions fully found).
- The `explain` expectations in `check_hybrid.py`.
- Quiz answer 3.

The `solution.md` and `lab.md` headers are in place. The lab covers the TOPICS.md fallback-starter note with its synthetic data.

Gaps from the inputs:
- I did not read the 8.7 note in TOPICS.md directly. My Grep call failed, and only resources.md's description of that note was available.
- Nothing was run.
- Voyage pricing is unverified.
