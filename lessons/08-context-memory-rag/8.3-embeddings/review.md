# Review — 8.3 Embeddings and similarity

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 7 run, 7 passed, 0 reported failures before fixes; not run: 12 deepening blocks found; 5 compile-only (py_compile, not run): lesson.md Examples 4, 5, 6 (lines 416, 453, 480), lab.md Step 15 (line 781) and Step 16 (line 809), which need voyageai, tenacity, sentence_transformers, datasets or a live API, none installed and none installed by this run. Exercise check_ops.py was run against the solution's reference embed_ops.py (solution Part C), not a learner's file. Supplementary: debug.md Scenario 4 (plain label, not a heading) ran with repro.py 4 and matched its text as a broken-version PASS. Work copies: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.3/. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: LINKS CHECKED: (1) https://docs.voyageai.com/docs/embeddings: matched. truncation defaults to True ('Whether to truncate the input texts to fit within the context length'); at most 1,000 texts per request; token caps of 1M (voyage-4-lite), 320K (voyage-4) and 120K (voyage-4-large, voyage-code-3); the table header is 'Context Length (tokens)' with 32,000 for the voyage-4 family, voyage-code-4 and voyage-finance-2, 16,000 for voyage-law-2 and 32,000 for voyage-4-nano; 'Embeddings generated with and without the input_type argument are compatible' and the page recommends specifying it; 'All embeddings created with the 4 series are compatible with each other'. (2) https://arxiv.org/abs/2104.08663: matched. 18 datasets; BM25 is a robust baseline; 'dense and sparse-retrieval models are computationally more efficient but often underperform other approaches'. (3) https://docs.voyageai.com/docs/rate-limits: matched. Tier 1 limits are voyage-4 and voyage-code-4 at 8M TPM / 2000 RPM, voyage-4-large at 3M / 2000 and voyage-4-lite at 16M / 2000; Tier 2 (at least $100 paid) is 2x and Tier 3 (at least $1000 paid) is 3x; exceeding a limit returns 429; the example waits are 1, 2 and 4 s; tenacity uses wait_random_exponential(multiplier=1, max=60) and stop_after_attempt(6); there is a time.sleep(0.1) example; 512 documents at batch size 128 is 4 requests.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lesson.md — Section 3.11, first paragraph: The lesson says '`voyage-4` will give different numbers for the same texts' as a fact. No page in resources.md says this. Fact 42 only says that the sbert and Qwen examples show scores differ by model. FIX: Reword it as a team expectation to check in the lab, for example: 'expect `voyage-4` to give different numbers for the same texts (team expectation; compare in lab step 4)'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/interview.md — Question 6, 'A common weak answer': The answer gives 'may be affected by contamination' as a reason to distrust a leaderboard. resources.md fact 34 says the MTEB README says nothing about overfitting or contamination, so the point has no source. FIX: Either drop the contamination clause, or mark it as team judgement that the lesson could not verify. Keep the sourced point that MTEB found no method wins on all tasks.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lesson.md — Section 3.14, 'Per-request limits': The token caps are listed for voyage-4-lite, voyage-4, voyage-4-large and voyage-code-3. voyage-code-4 is in the model table in section 6, but the reader is not told that the Voyage page gives no per-request token cap for it. I opened the page and it does not name voyage-code-4 in any cap. FIX: Add one sentence: 'The embeddings page names no per-request token cap for voyage-code-4; check before bulk use.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lesson.md — Section 3.13 ('tiktoken') and section 7 Alternatives ('SPLADE'): 'tiktoken' and 'SPLADE' are used without being defined. A learner who has only the prerequisites will not know either name. FIX: Add short definitions at first use. For example, tiktoken is 'OpenAI's tokenizer library, used here only as a comparison'. SPLADE is 'the sparse model family behind `naver/splade-cocondenser-ensembledistil` in 3.12'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lab.md — Step 4, last paragraph ('The gap between row 1 and row 2 is probably much larger...'): Carried over from the review record and still present. It predicts the shape of the scores ('five texts ... sit close together') with no source, and the lab says elsewhere that it predicts no scores. FIX: Rephrase it as a check for the learner, for example: 'Is the first gap larger than the rest? Write it down.' Then drop the claim about the other five scores.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/resources.md — Key fact 20, and lesson.md section 3.4: Carried over and still present. 'Cosine suits semantic search where direction carries the content' is a paraphrase written as if it were the Pinecone page's wording. FIX: Use the page's framing instead: cosine is an example metric for semantic search and document classification, and it compares direction, not magnitude. Mark any extra gloss as a team explanation.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/exercise.md — Cost paragraph ('about 100 tokens in total'): Carried over and still present. The estimate looks low for six FAQ sentences plus questions over two runs. FIX: Say 'a few hundred tokens at most (an estimate, not a measurement)', and point the learner to usage.total_tokens.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/resources.md with Edit only. Added key facts 26-59, setup facts, 3 code samples (C, D, E), versions, 3 resource tables, maturity and team advice, each marked "(added 2026-11, deepening)". I corrected fact 25: the Voyage docs head the context-length column "Context Length (tokens)", so the unit is tokens. Nothing was run. Some pages were cut off.

Audit bullets (Missing subtopics)
- How models work (encoder, pooling, contrastive, in-batch and hard negatives): PARTLY VERIFIED. Only mean pooling is shown for sbert; last-token pooling for Qwen is my inference from its code.
- MTEB vs own data: PARTLY VERIFIED. Abstracts only; the leaderboard page was not opened.
- Symmetric vs asymmetric, query prefixes: VERIFIED
- Scores not calibrated, anisotropy: NOT VERIFIED. The anisotropy paper covers word representations, not sentence embeddings.
- Truncation parameter: VERIFIED
- Batching, rate limits, retries, cost: VERIFIED (Voyage only)
- Known weaknesses: PARTLY VERIFIED. Negation and domain shift are sourced; numbers, rare entities, codes and multilingual are not.
- Fine-tuning, re-embedding: PARTLY VERIFIED. The sbert trainer is sourced; Voyage 4-series compatibility is sourced; no Voyage fine-tuning page and no 3.x-to-4 guidance.
- Sparse vs dense: VERIFIED

Shallow sections
- Explaining a rank: NOT VERIFIED. Team advice only.
- When not to use: PARTLY VERIFIED. Negation and BEIR evidence added; the rest is team advice.
- Context-limit units and Qwen local route: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/. I closed all 9 audit "Missing subtopics" bullets and the 3 "Shallow sections" bullets.

Added to lesson.md, each marked "(added 2026-11, deepening)":
- Sections 3.8–3.16, covering model internals, symmetric vs asymmetric search, model choice, uncalibrated scores, sparse vs dense, truncation and tokens, limits and cost, weaknesses, and fine-tuning and migration.
- A new diagram of the embed call in section 4.
- Examples 4–6 in section 5.
- A production table in section 6.
- Extra limits and a longer "when not to use" list in section 7.
- Mistakes 11–18 in section 8.
- Explain-it-back prompts 4–6.
- More sources.

Replaced the stale pricing, context-length-unit and "no facts" statements with the verified material from resources.md.

Cheatsheet: added a new facts block, mistakes and links.

code-check.md showed no failures, so I changed no code. I did not open CODE_CHECK.md because Grep was disabled.

Not verified, and the lesson says so:
- Thresholds not portable across models.
- Weaknesses with numbers, codes and multilingual text.
- A Voyage fine-tuning how-to.
- Voyage 3.x vs 4-series compatibility.
- Whether `count_tokens` is local.
- Pricing parity between the Voyage and MongoDB pages.

Code unrun.
- Practice Builder: 8.3 deepening done. I could not run any code, so all new expected outputs were worked out by hand.

Files changed in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/:
- lab.md: Part 2, steps 10-16. Steps 10-14 are offline and cover cutoffs, truncation, batching/backoff/cost, a sparse toy, and hit@k. Steps 15-16 are optional, with a real model.
- exercise.md: Part B (`embed_ops.py`) with a 23-check offline kit and a `model_choice.md` task.
- debug.md: fourth fault (hard-coded cutoff), scenario 4, and a fake lite model.
- solution.md, rubric.md: matching additions.
- quiz.md: questions 11-17. interview.md: senior questions 6-9.

lesson.md and resources.md already contained the deepening material. I did not edit them. code-check.md had no failures.

Fixed contradictions: stale lab/exercise price notes, and "three" Explain-it-back questions (now six).

Unverified, as the lesson says: cutoff portability, and weaknesses with numbers and codes.

## History

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/embeddings (matched: Anthropic has no embedding model, voyage-4 1024 dims, input_type prompts and the 'Do not omit' warning, normalized-to-length-1 equivalence, output_dtype, Matryoshka, HTTP route, voyageai 0.3.7, context 32,000 with no unit for voyage-4); https://www.pinecone.io/learn/vector-similarity/ (matched on the three definitions, the -1 to 1 range, 'match the metric used to train', and 'normalize and use dot product'; the 'direction carries the content' wording is a paraphrase); https://blog.voyageai.com/2026/01/15/voyage-4/ (matched: shared embedding spaces, 'mix and match models for query and document embedding'). Also opened https://sbert.net/docs/quickstart.html (matched: Qwen/Qwen3-Embedding-0.6B, scores 0.6115, 0.4360 and 0.1893, shape (1024,) (3, 1024)).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lab.md — Step 4, 'Why' paragraph: States as fact that the row 1 to row 2 gap is 'probably much larger' than the other gaps and that the other five texts 'have nothing to do with the question, so their scores sit close together'. Nothing in resources.md supports this, and the lesson says it predicts no scores. FIX: Reword as something to check in the learner's own run, for example 'Look at your gaps: is the first gap larger than the rest?', and drop the claim about the other five scores sitting close together.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lesson.md — Sections 1, 3.2 and 6: Some terms appear before they are defined or without a definition: 'vector database' (section 1, in the JD quote), 'latency', 'open-weight', 'Hugging Face', 'Matryoshka' and 'contextualized chunk' (section 6). A learner starting from the prerequisites alone may not know them. FIX: Add a short plain-language gloss at first use, for example 'latency = time until the answer comes back' and 'open-weight = the model files are public, so you can run them yourself', or say 'covered in 8.4' for vector database.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lab.md — Step 5, keyword-trap description: Says the trap text shares 'apple' with the query, but the query contains "Apple's" and the trap contains "apple". It is a near match, not an identical word. FIX: Say it shares 'call', 'when', 'conference' and 'scheduled' exactly, plus 'apple' (the query has "Apple's").
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/exercise.md — Cost paragraph: The 'about 100 tokens in total' estimate looks low for six FAQ sentences plus a question on a first run. It is labelled an estimate, but it could understate the cost. FIX: Say 'a few hundred tokens at most, an estimate, not a measurement', or point to usage.total_tokens in the raw response.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/resources.md — Key facts 20 and 5-line reading note: Fact 20 says Pinecone states that 'cosine suits semantic search where direction carries the content'. The page does say cosine is suited to semantic search and document classification, and that cosine compares direction. The phrase 'where direction carries the content' is a paraphrase, not a statement from the page. The lesson repeats it in section 3.4. FIX: Change fact 20 and the lesson to the page's wording: cosine is an example use case for semantic search and document classification, and is not suitable when vector magnitude matters.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/resources.md with all 8 sections and 22 key facts. TOPICS.md has no note naming 8.3. I added a free local route using sentence-transformers.

Could not verify:
- Voyage pricing and free tier (MongoDB pricing page not opened).
- The last 8,671 characters of the sbert quickstart. The local code sample is assembled from quoted lines and needs a test run.
- The Pinecone page is a tool summary, not verbatim text.
- Whether an Atlas key needs a payment method.
- Prerequisite lessons 1.5 and 1.8 were not checked for naming.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/lesson.md

Missing from brief: Voyage pricing/free tier; unit of "context length 32,000"; actual score values for the Voyage quickstart; full sbert snippet (Example 3 is a sketch); facts for "when not to use" and hybrid search (kept short, labelled team judgement).

Unsure: basic definitions of vector, length and normalize, and the pure-Python Example 1, are content-team written, not from a cited source (flagged in the lesson). The `sorted(zip(...))` ranking lines replacing `np.argmax` are my addition and unrun. No TOPICS.md note names 8.3; general cost note applied.

- Practice Builder: I wrote no files. All seven practice files for 8.3 already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.3-embeddings/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md. I read them against lesson.md, resources.md and the format rules. I found nothing to fix, so I changed nothing. I re-worked the hand-made-vector numbers by hand. These matched: the exercise checks (26 of them), the debug scenario outputs, and quiz Q10. The 8.3 section of TOPICS.md has no specific note, and the general cost note is applied. Nothing was run. The Voyage price, the local model's download size and the local model's output were not available from the inputs.
