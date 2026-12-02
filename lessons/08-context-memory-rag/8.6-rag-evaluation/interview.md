# 8.6 Interview questions — RAG evaluation

Five questions an interviewer may ask for an agent engineering role, plus four senior-level questions added in the 2026-11 deepening (questions 6 to 9, further down). They map to JD lines P3 (knowledge of RAG, vector databases and context engineering) and R6 (build evaluation harnesses to measure accuracy, reliability, latency and cost; iterate on results).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my Harbourside harness I ..." is stronger than a general statement.

---

## Question 1 — How would you know whether your RAG system is any good?

**A strong answer contains**

- Two stages can fail separately: the retriever and the generator. So measure them separately.
- A golden dataset: a fixed list of questions with the right result written down in advance, hand-written to start, including edge cases such as questions with no answer in the corpus and questions that need two chunks.
- Retrieval measures against chunk-ID labels: Recall@K, Precision@K and MRR, computed with plain code and no model.
- Groundedness: the share of claims in the answer that the retrieved text supports.
- Report both numbers, with counts, K and the chunking settings. A change is judged by re-running the same dataset.
- An example from your own work with real numbers.

**A common weak answer**

"I'd try a few questions and see if the answers look right." Three looked-at answers are not evidence, and cannot show whether a change to chunking helped or hurt. A second weak answer names one metric ("I'd use accuracy") and does not split retrieval from generation.

---

## Question 2 — Explain Recall@K, Precision@K and MRR. When does each mislead you?

**A strong answer contains**

- Definitions with the divisors: Precision@K divides by K, Recall@K divides by the number of relevant items, reciprocal rank is 1 divided by the rank of the first relevant item, averaged over questions to give MRR.
- A worked example with numbers, such as the pastry example (0.5 and 0.667) or one from your own dataset.
- Precision and recall ignore order within the top K. MRR is rank-aware but looks only at the first relevant result.
- Where they mislead: with one relevant chunk and K = 3, the best Precision@3 is 0.333, so compare against that ceiling and not against 1.0. MRR can be perfect while the second chunk of a two-chunk question is missing, so read it with recall.
- Mention that NDCG exists for graded relevance, and say you did not need it for yes/no labels.

**A common weak answer**

"Precision is how accurate it is and recall is how much it finds." Vague, and no divisors. A second weak answer mixes the two up, which is the mistake the debug task plants, or ignores that one question can move a small dataset's score by several points.

---

## Question 3 — A model scores high on groundedness. Can you ship?

**A strong answer contains**

- No. Groundedness only measures whether the answer's claims match the retrieved text. It is not correctness.
- Example: retrieval fetches the wrong chunk, the model repeats it faithfully, and the answer is grounded and wrong. In the lab, `q02` was 1 of 1 grounded with recall 0.
- Look at Recall@K and MRR next, and at the unanswerable questions: did the pipeline refuse, or did it invent a policy?
- The grader is a model. Read a sample of its verdicts by hand and report agreement. Run it twice on a sample and report the disagreement. Grade with a different model from the one that wrote the answers.
- Ask how many questions are behind the number. A score on 25 questions is coarse.

**A common weak answer**

"Yes, 95% means almost all answers are right." This confuses faithfulness with accuracy. A second weak answer says "the LLM judge confirmed it" and treats the judge as a ground truth with no spot check.

---

## Question 4 — Design the golden dataset for a new RAG pipeline. What goes in it, and what goes wrong over time?

**A strong answer contains**

- Fixed fields kept stable, for example `id`, `question`, `reference_answer`, `relevant_chunk_ids`, `answerable`, because other code reads the file. Stored as JSONL with the code, under version control.
- Hand-written first questions that mirror the real mix of questions: single-chunk, multi-chunk, and some with no answer in the corpus. Anthropic's eval guide asks for edge cases and for task-specific tests.
- A validation script that checks IDs exist, fields are present and the `answerable` rules hold, so a typo does not score silently as a retrieval miss.
- Synthetic question generation only to propose extra questions, with each one reviewed.
- Drift: labels by chunk ID go stale when chunking changes, so re-label and record the chunking settings beside every result. Also: synthetic and non-personal data only.
- Honest limit on size: no official figure; 15 to 30 questions is a starting point, and small differences are not real.

**A common weak answer**

"Generate a few hundred questions with an LLM and use those." This skips review, skips the unanswerable and multi-chunk cases, and gives no way to keep the labels correct. A second weak answer labels by chunk text, or never mentions what happens when chunking changes.

---

## Question 5 — You built a hand-rolled harness. When would you use a library such as Ragas instead, and what are the risks?

**A strong answer contains**

- Why hand-roll first: you see the formula working. Faithfulness is supported claims divided by total claims, and retrieval measures are plain code over IDs, so a model is not needed for them. "Automate when possible" means use code where code can answer.
- Why a library: ready-made metrics (Faithfulness, Context Recall, Context Precision) and an ID-based variant, less code to maintain, and a shared vocabulary.
- The risks: the API is changing (legacy classes are being deprecated and a `collections` module is recommended), the docs examples use an OpenAI client and the Ragas adapters page documents an Anthropic setup, but with an old model ID, and we have not run it, and the library's judge is another model that needs the same spot checks.
- A maturity note: retrieval measures are established. LLM-judged groundedness and synthetic test sets are emerging.
- The decision depends on your constraints, such as the cost per run and whether you need to explain each number.

**A common weak answer**

"Just use Ragas, it does everything." Or the opposite: "Libraries are unreliable, I'd always write my own." Both give a preference with no trade-off, and neither shows that the candidate knows what the metric computes or has checked the judge.

---

## Senior-level questions (added 2026-11, deepening)

Four more questions, at senior level. Questions 6 to 9 go with the added lesson sections 3.10 to 3.16. They are about trust and judgement, not definitions. Answer aloud in under three minutes each.

## Question 6 — Version B passed 6 more questions than version A on your golden set. Do you ship B?

**A strong answer contains**

- Do not decide from the raw difference. Same questions, so use a paired analysis (Anthropic's statistics article: paired differences remove question-difficulty variance). For pass or fail per question, build the 2x2 table and use an exact McNemar test.
- Only the discordant questions carry information. A worked example from your own work: 7 only-B and 1 only-A gave p about 0.070 (our arithmetic). B is 6 questions ahead net and still not significant at 0.05. 8 to 0 would be.
- Put intervals on each rate (Wilson at small n, because the normal interval can pass 1.0), and use a paired bootstrap for per-question scores. Say the intervals are rough below about 30 questions.
- Questions from the same source document are not independent. Anthropic's article warns that clustered errors can be over three times the naive ones. Bootstrap by document or state the limitation.
- Judge honestly what you cannot say: no official source gives a sample size. Say what you would do: compute the interval width you can live with, and add questions before deciding if it is too wide.
- Say what else decides a ship: cost, latency, the unanswerable and multi-chunk strata, and whether any stratum got worse.
- Say whether the numbers are held-out. If you tuned on this set, it is not evidence of generalisation.

**A common weak answer**

"Yes, B scores higher." Or the opposite error: "Not significant, so there is no difference." The first ignores noise. The second treats a failure to show a difference as proof of none. A third weak answer quotes a p-value with no table, no discordant counts, and no mention that the questions are shared.

---

## Question 7 — Your groundedness number comes from an LLM judge. Why should I believe it, and how do you keep believing it?

**A strong answer contains**

- The judge is a prompt you wrote, so validate it against humans. Hand-label 30 to 50 claim pairs, run the judge, report raw agreement, Cohen's kappa and the confusion counts. (Langfuse treats a judge exactly this way; the scikit-learn page gives the formula and no strength bands, so do not invent a threshold.)
- Why raw agreement misleads: if 90% of claims are supported, an always-yes judge scores 90% and a kappa of 0. A worked example.
- Report the false-pass rate on its own line. It is the error that inflates groundedness.
- Known biases from the MT-Bench abstract: position, verbosity, self-enhancement and limited reasoning. Say you did not read the mitigations, and describe the cheap tests you would run: swap order and count flips, pad a wrong claim and see if the verdict flips, grade with a different model from the one that wrote the answer.
- Use a different model from the answer model (Anthropic's guide), and fix the rubric: one criterion per question, a fixed output format, a short reason before the verdict (team advice).
- Re-validate whenever the judge model or prompt changes, and keep the result next to the number. Run the judge twice on a sample and report disagreement.
- Say what a library does: Ragas Faithfulness has an LLM split claims then check them. It is still a model and needs the same validation.

**A common weak answer**

"GPT or Claude agreed with the answers, so it's fine." Or: "We checked it once and it was 90% accurate." No kappa, no false-pass rate, no mention of bias, no plan to re-check after a prompt change. A second weak answer treats an LLM judge as ground truth.

---

## Question 8 — Design the evaluation for a production RAG assistant that cites its sources, refuses when it should, and must not quietly get worse.

**A strong answer contains**

- Two layers. Offline: a versioned golden set (stratified by type and document, a held-out split, no leakage into corpus or prompt, personal data removed, a dataset version string stored with every number). Online: a sampled fraction of live traces scored by a judge plus user feedback, with weekly means and intervals. Langfuse's online and offline split is the documented reference; its sampling setting we could not verify.
- Retrieval and groundedness reported separately. Add correctness against a reference, split into correct, complete and relevant.
- Citations: the API guarantees valid pointers and API-extracted `cited_text`, not that the passage supports the claim. So score citation precision and recall with a per-pair check, plus the structural check against gold chunk IDs. Say these definitions are yours, not a standard. Know that citations and structured outputs together return a 400.
- Refusals: score them as four outcomes, report refusal precision and recall as counts, and keep refusals out of the groundedness denominator.
- Drift: no source defines a procedure, so it is your design: alert on a drop larger than the baseline interval width, and re-run the golden set whenever the embedding model, chunking, prompt or generator model changes, keeping old results beside new ones. Bad cases, reviewed, go into the golden set.
- Where a CI gate fits (topic 13.10) and what it would block. Say that you know the eval-in-CI details are covered there.
- Cost: LLM metrics make several calls per question; trial on a cheap model first, estimate calls, sample live traffic.

**A common weak answer**

"Run Ragas on everything and watch the dashboard." It has no splitting of retrieval and generation, nothing on refusals or citations, no held-out set, no thought about how the judge is validated or what drift means, and no cost thinking. A second weak answer lists tools and no decisions.

---

## Question 9 — Two teams get different groundedness scores for the same answers. Where do you look?

**A strong answer contains**

- Claim decomposition first. The same answer scores 0 of 1 as one claim and 1 of 2 as two. Ragas exposes `atomicity` and `coverage` for exactly this reason, and a model splitter is itself a model that can merge, drop or invent claims. Fix the splitter and its settings and record them.
- The judge: different model, prompt, or threshold (for an NLI checker such as HHEM, the card gives no threshold, so you choose one and tune it on hand labels). Order matters for NLI: premise is the chunk, hypothesis is the claim.
- The context: one team graded against all retrieved text, the other against the whole corpus or the model's own knowledge. Faithfulness is defined against the retrieved context only.
- Refusal handling: one team counted refusals in the denominator.
- Detail: a Ragas metric's own settings and version (the API is changing; pin the version), and an embeddings model for metrics that need one.
- Say how you would settle it: take 30 to 50 shared claims, hand-label them, compute each team's agreement, kappa and false-pass rate against your labels, and read the disagreements.

**A common weak answer**

"One of the models must be wrong." It ignores that the number depends on how claims are split, on the context, and on refusal rules. It offers no way to decide which number to trust.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes. For the senior questions 6 to 9, "strong" means at least four of the listed points, one worked number from your own lab or exercise, and one limit you state plainly (for example, that no source gives a sample size, or that the citation definitions are yours).
