# 8.6 RAG evaluation: a golden dataset, retrieval measures, checking that answers are grounded in the retrieved text

**Outcome:** you can build a golden dataset for your pipeline and report retrieval quality and answer groundedness as numbers you measured.

**Maturity:** two labels apply.

- **Established:** retrieval measures (precision, recall, MRR, NDCG) and building a labelled test set. This is standard information-retrieval practice. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics), [Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Emerging:** using a model to judge groundedness, and generating test questions automatically. The Ragas library that packages both is still changing its API. ([Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/))

Added in the 2026-11 deepening: confidence intervals, McNemar and kappa are **Established** statistics. LLM-judge validation, NLI claim checking, citation scoring, online evaluation and building a golden set from logs are **Emerging**. Each added section states its own label.

These labels are our reading of the sources. No source states them as a rating.

**Cost note:** the retrieval half of this topic needs no model and no API key. The groundedness half calls a model once per claim, so it has a small cost. No free tier was verified. If you want a no-cost route, do the retrieval half only and grade groundedness by hand on a few answers.

---

## 1. Why this matters

**In the job description**

- **P3** — "Knowledge of retrieval-augmented generation (RAG), vector databases, and context engineering techniques." Knowing RAG includes knowing whether your RAG works. This lesson gives you the numbers.
- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." A golden dataset plus a scoring script is a small evaluation harness. You build one here for retrieval.

**In real systems**

In 8.5 you built a pipeline that retrieves chunks and writes an answer with citations. You probably tried a few questions and the answers looked fine. That is not evidence. You cannot tell whether a change to chunking made things better or worse by looking at three answers.

Real teams report retrieval quality as a number. Anthropic's Contextual Retrieval article does exactly this. It measures the share of relevant documents that were not retrieved in the top 20 chunks (this is "1 minus recall@20"; recall is taught in section 3.5), and reports that this failure rate fell from 5.7% to 3.7% with one change, to 2.9% with a second, and to 1.9% with a third. ([Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval))

Topics 8.7 and 8.8 reuse the dataset you build here. In 8.7 you add hybrid search and a reranker (both are taught in 8.7) and show the measured effect of each on this dataset. So the file format you choose now must stay stable.

---

## 2. Prerequisites

You need one earlier topic.

- **8.5 The RAG pipeline: chunking, retrieval, answering with citations.** You must have a pipeline that takes a question, retrieves chunks from a synthetic document set, and writes an answer that cites the chunks it used. You must be able to get, for one question, the list of retrieved chunk IDs in rank order, the text of those chunks, and the answer.

8.5 itself depends on 8.4 (vector databases) and 2.1 (calling the Claude API with `client.messages.create`). This lesson uses both without re-teaching them.

If your 8.5 pipeline is not in a usable state, Step 4 of the lab gives you a ready pipeline output file (questions, retrieved chunk IDs, answers), so you can still do this topic.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Two things can go wrong, so you measure two things

A RAG pipeline has two stages. The **retriever** finds chunks. The **generator** (the model) writes an answer from them. Each stage can fail on its own.

- The retriever can fetch the wrong chunks.
- The generator can write something the chunks do not say.

So you measure them separately. A bad answer with good retrieval and a bad answer with bad retrieval need different fixes. (Team advice, not from the docs.)

Anthropic's evaluation guide says the same thing in general terms: most use cases need evaluation on more than one dimension, and success criteria should be specific and measurable. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

### 3.2 The golden dataset

A **golden dataset** is a fixed list of test questions where you have written down the right result for each one in advance. "Golden" means it is the reference you trust. Every later measurement compares the pipeline's output against it.

For retrieval, the "right result" is the list of chunks that answer the question. You label these by **chunk ID**: the unique name your 8.5 pipeline gives each chunk. Ragas offers an ID-based precision metric that compares IDs without comparing content. ([Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/)) That our own scorer needs no model is our design, not a Ragas statement. A dataset labelled by ID lets our scorer compute retrieval measures with plain Python.

Anthropic's guide gives three design principles for any evaluation set. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

1. **Be task-specific.** Mirror the real mix of questions, and include edge cases: irrelevant or nonexistent input data, overly long inputs, and ambiguous cases where humans might disagree.
2. **Automate when possible.**
3. **Prioritize volume over quality.** Many automatically graded questions with slightly lower signal beat a few hand-graded ones.

### 3.3 "Relevant" and "top K"

Two words appear in every retrieval measure.

- A chunk is **relevant** to a question if your golden dataset lists it for that question.
- **Top K** means the first K chunks the retriever returned, in rank order. K is a number you pick, such as 4. Rank 1 is the chunk the retriever thinks is best.

### 3.4 Precision@K

**Precision@K** answers: "Of the K chunks I retrieved, what share were relevant?"

> Precision@K = relevant items in the top K ÷ K

The source's example gives the relevant items as {donut, muffin, scone}. It shows `P_4` = 0.5 as code output (from a library called pytrec_eval). Our own check: two of the top 4 are relevant, so Precision@4 = 2/4 = 0.5. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

### 3.5 Recall@K

**Recall@K** answers: "Of all the relevant chunks that exist, what share did I retrieve?"

> Recall@K = relevant items in the top K ÷ total relevant items

In the same example the source's output shows `recall_4` = 0.6667. Our own check: three items are relevant in total, and two of them are in the top 4, so Recall@4 = 2/3 = 0.667. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

Precision and recall are **not rank-aware**. That means they do not care about order inside the top K. A relevant chunk at rank 1 and a relevant chunk at rank 4 score the same. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

### 3.6 MRR

**MRR** stands for Mean Reciprocal Rank. It is rank-aware. For one question, the **reciprocal rank** (RR) is:

> RR = 1 ÷ (rank of the first relevant item)

If the first relevant chunk is at rank 1, RR is 1. At rank 2, RR is 0.5. At rank 4, RR is 0.25. MRR is the average of RR over all questions. It looks only at the first relevant result, so use it when only the first relevant result matters. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

### 3.7 Two more measures you should recognise

You will not code these in the main example, but you will meet the names. Section 3.7a works through them by hand.

- **MAP@K** (Mean Average Precision) averages the precision at each position where a relevant item appears. The source's MAP example (a different case, where only donut and muffin are relevant) shows `map_cut_4` = 0.8333 as code output. Our own check of that arithmetic: relevant items at ranks 1 and 3 give precision 1 and 0.667, so (1 + 0.667) / 2 = 0.833.
- **NDCG@K** (Normalised Discounted Cumulative Gain) = DCG@K ÷ IDCG@K, where DCG@K is the sum of rel_i ÷ log2(i + 1) over the ranks i (the page gives these formulas). Use it when relevance is graded (for example 0, 1, 2) and not just yes or no.

Both are rank-aware. All the measures in sections 3.4 to 3.7 range from 0 to 1, and higher is better. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

### 3.7a MAP and NDCG, worked (added 2026-11, deepening)

Section 3.7 only named these two. Here is the arithmetic. The formulas are from the Weaviate page. The worked numbers below are our own arithmetic, not on any page. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

Take one question. The retriever returns 4 chunks. Mark each as relevant (1) or not (0), in rank order: `[1, 0, 1, 0]`. Two chunks are relevant in total.

- **Precision@4** = 2/4 = 0.5. **Recall@4** = 2/2 = 1.0. **RR** = 1/1 = 1.0.
- **AP@4** (average precision). Look only at the ranks that hold a relevant chunk. At rank 1 the precision so far is 1/1. At rank 3 it is 2/3. Average them: (1 + 0.667) / 2 = **0.8333**. The page's `map_cut_4` = 0.8333 example is a different case, but it has the same arithmetic. MAP is the average of AP over all questions.
- **DCG@4** = 1/log2(2) + 0 + 1/log2(4) + 0 = 1 + 0.5 = 1.5.
- **IDCG@4** is the DCG of the best possible order, `[1, 1, 0, 0]`: 1/log2(2) + 1/log2(3) = 1 + 0.6309 = 1.6309.
- **NDCG@4** = 1.5 / 1.6309 = **0.9197**.

Now move the second relevant chunk from rank 3 up to rank 2, so the list is `[1, 1, 0, 0]`. AP becomes (1 + 1) / 2 = 1.0. NDCG becomes 1.0. Recall@4 stays 1.0, because both chunks were in the top 4 either way. This is why Recall@K alone hides ordering problems.

One more link. Ragas Context Precision@K is the sum over ranks k = 1 to K of (Precision@k x v_k), divided by the number of relevant items in the top K, where v_k is 1 if the chunk at rank k is relevant and 0 if not. ([Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/)) On `[1, 0, 1, 0]` that is (1 x 1 + 2/3 x 1) / 2 = 0.8333, the same as AP@4. (Our reading of the formula.)

The Weaviate page does not say what RR is when nothing relevant is retrieved. It also notes that MRR is not available in `pytrec_eval`. Our code returns 0.0 for a miss. That is our convention.

**Maturity:** Established (our reading).

### 3.8 Groundedness

An answer is **grounded** when every statement in it is supported by the retrieved text. The Ragas library calls this measure **Faithfulness** and defines it as how factually consistent a response is with the retrieved context. ([Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/))

A **claim** is one single statement of fact inside the answer. The formula is:

> Faithfulness = claims in the answer supported by the retrieved context ÷ total claims in the answer

The score runs from 0 to 1, and higher is better. ([Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/))

A person can check each claim by reading. That does not scale, so you use a model as the checker. A model used to score another model's output is called an **LLM grader** (or judge). Anthropic's guide lists multiple-choice, string match, code-graded and LLM-graded formats, and sets automated grading against human hand-grading. Its example evals include exact match, cosine similarity (SBERT, a sentence-embedding model) and ROUGE-L (a word-overlap score against a reference text). Its LLM-based examples are a Likert scale (a 1 to 5 rating) and binary classification (yes/no). ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) We use yes/no per claim.

### 3.9 Groundedness is not correctness

This is the idea most people miss. An answer can be fully grounded in the retrieved text and still be wrong, because retrieval fetched the wrong chunk. The model faithfully repeated the wrong source. That is why you report both numbers. (Team advice, not from the docs.)

### 3.10 Answer correctness, relevancy and completeness (added 2026-11, deepening)

Groundedness compares the answer with the retrieved text. Three other questions compare the answer with something else.

- **Correctness:** does the answer agree with your `reference_answer`?
- **Completeness:** does the answer contain all the key points of the reference?
- **Relevancy:** does the answer address the question that was asked?

Ragas has metrics for these. All are LLM-based and all are **Emerging** (our reading). Details from the Ragas pages:

| Metric | What it compares | How it scores | Needs |
|---|---|---|---|
| `FactualCorrectness` ([page](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/)) | response vs `reference` | An LLM splits both into claims. Natural language inference (NLI, a check of whether one text supports another) decides the overlap. Reported as precision, recall or F1. | an LLM |
| `AnswerCorrectness` ([page](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_correctness/)) | response vs `reference` | A factual part and a semantic-similarity part, combined "using a weighted scheme". | an LLM and an embeddings model |
| `AnswerRelevancy` ([page](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_relevance/)) | response vs `user_input` | An LLM writes N artificial questions from the response (default 3, set by `strictness`). The score is the mean cosine similarity between each question's embedding and the user input's embedding. | an LLM and an embeddings model |
| `NoiseSensitivity` ([page](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/noise_sensitivity/)) | response claims vs retrieved documents | Incorrect claims in the response / total claims in the response (relevant mode). Lower is better. `mode="irrelevant"` switches the check. | an LLM |

**FactualCorrectness in detail.**

- `mode="f1"` is the default. `mode="precision"` is the share of response claims supported by the reference. `mode="recall"` is the share of reference claims covered by the response.
- `atomicity` controls how finely sentences are split into claims. `coverage` controls how many details the claims keep.
- The page's example: response "The Eiffel Tower is located in Paris." against a reference that adds "It has a height of 1000ft." The response has 1 claim, the reference has 2. Precision = 1/1 = 1.0, recall = 1/2 = 0.5, and F1 = 0.67. The page reports `0.67` in f1 mode and `1.0` with `mode="precision"`. (The arithmetic is ours.)
- Mapping to RAG words (our reading, not stated on the page): precision mode asks "did the answer add anything wrong?" and recall mode asks "is the answer complete?"

**AnswerCorrectness in detail.**

- The factual part is F1 = TP / (TP + 0.5 x (FP + FN)). TP is the statements in both response and reference. FP is the ones only in the answer. FN is the ones only in the reference.
- The weights are adjustable through a `weights` parameter. The page does not state the defaults. The page is also inconsistent: it says "weighted" in one place and "sum" in another. So do not teach the exact combination without running it.
- The page's example output is `0.95`.

**AnswerRelevancy in detail.**

- It "doesn't evaluate factual accuracy". It penalises incomplete answers and answers padded with extra material.
- Scores usually fall from 0 to 1, but cosine similarity can go from -1 to 1, so a score can be negative.
- The legacy name is `ResponseRelevancy`, "deprecated in 0.4 and removed in 1.0". The page does not say how noncommittal answers are scored.

**The NVIDIA-style metrics** are three more Ragas metrics. ([page](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/nvidia_metrics/))

- `Answer Accuracy`: response vs reference. Judges rate 0, 2 or 4, converted to 0 to 1 and averaged, with two judge prompts.
- `Context Relevance`: retrieved contexts vs the input. Judges rate 0, 1 or 2, normalised.
- `Response Groundedness`: response supported by the retrieved contexts. Judges rate 0, 1 or 2, normalised.

**A hand-rolled route (team advice, not from the docs).** Do not start with a library. Ask a judge three yes/no questions per answer, against your `reference_answer`: Is it **correct** (no contradiction)? Is it **complete** (all key points present)? Is it **relevant** (does it answer what was asked)? Report each as a count out of N. Anthropic's guide has a similar LLM-graded criterion: "How effectively does the model use provided context?" ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**Cost.** LLM-based Ragas metrics make several model calls per question (claim extraction plus verdicts). Estimate the number of calls before you run, and try a cheap model on a few questions first. (Team advice, not from the docs.)

### 3.11 How sure is the number? (added 2026-11, deepening)

**Maturity:** Established (standard statistics; our reading). The Ragas and library calls are as stated on their pages.

A report line "22 of 25 passed" is one sample. Another set of 25 questions would give a slightly different number. A **confidence interval** is a range that shows how much the number could move from sampling alone. You should report one.

**The Anthropic method.** Anthropic's statistics article says to report the standard error of the mean (SEM) with each eval score. "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 x SEM from the mean score." The variance of the eval score is SEM squared. ([Anthropic statistics](https://www.anthropic.com/research/statistical-approach-to-model-evals))

**A pass rate, worked.** Each question is pass (1) or fail (0). With 22 passes in 25 questions, the mean is 0.88. (Everything in this block is our arithmetic.)

- SEM = sqrt(0.88 x 0.12 / 25) = 0.065.
- Normal interval = 0.88 plus or minus 1.96 x 0.065 = 0.753 to 1.007. The top goes above 1, which is impossible. That is a sign the normal method is poor at small n.
- Wilson interval for 22/25: about 0.70 to 0.96. This stays inside 0 to 1 and is wider on the low side.

`statsmodels.stats.proportion.proportion_confint(count, nobs, alpha=0.05, method='normal', alternative='two-sided')` returns `ci_low, ci_upp`. The `method` options are `"normal"` (the default), `"agresti_coull"`, `"beta"` (Clopper-Pearson, "at least 1-alpha, but is in general conservative"), `"wilson"`, `"jeffreys"` and `"binom_test"`. The page names no recommended method. Choosing `"wilson"` for small pass rates is our advice. ([statsmodels proportion_confint](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))

**Questions that share a source.** If several questions come from the same document, they are not independent. Anthropic's article says to cluster the standard errors on the unit of randomisation. Clustered errors on popular evals can be "over three times as large as naive standard errors". The page gives no formula and points to arXiv:2411.00640. ([Anthropic statistics](https://www.anthropic.com/research/statistical-approach-to-model-evals)) Our advice: bootstrap by document, or state this as a limitation in your report.

**Bootstrap.** A bootstrap makes many fake datasets by drawing questions with replacement, and recomputes the score each time. The spread of those scores gives an interval. Use it for scores that are not 0 or 1, such as per-question recall or RR. The call is `scipy.stats.bootstrap(data, statistic, *, n_resamples=9999, batch=None, vectorized=None, paired=False, axis=0, confidence_level=0.95, alternative='two-sided', method='BCa', ...)`.

- `data` is a sequence of samples, so wrap one sample as `(x,)`.
- `method` is `'percentile'`, `'basic'` or `'BCa'` (the default).
- `paired=True` applies the same resampled indices to every sample, so paired observations stay together.
- The result has `.confidence_interval.low`, `.confidence_interval.high`, `.standard_error` and `.bootstrap_distribution`.

([scipy.stats.bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html)) With fewer than about 30 questions, say the interval is rough. (Team advice.)

**Comparing two pipeline versions.** Run both on the same questions. Anthropic's article says to use a paired-differences analysis on the shared question list. It removes question-difficulty variance. The standard error of the mean difference shrinks as the correlation between the two systems' per-question scores rises (the article reports 0.3 to 0.7 for frontier models on popular evals). Resampling answers per question reduces within-question variance. ([Anthropic statistics](https://www.anthropic.com/research/statistical-approach-to-model-evals))

For pass/fail per question, use **McNemar's test**. Build a 2x2 table of right and wrong per question. Only the **discordant** questions carry information: the ones where one version was right and the other wrong. Questions both got right, or both got wrong, say nothing about which version is better. `statsmodels.stats.contingency_tables.mcnemar(table, exact=True, correction=True)` takes the 2x2 table and returns `statistic` and `pvalue`. The null hypothesis is equal marginal distributions. `exact=True` uses the binomial distribution, and the statistic is the smaller discordant count. `exact=False` uses the chi-square large-sample approximation. `correction` matters only when `exact=False`. The page does not state the cell layout and has no example, so write your own cell order down. ([statsmodels mcnemar](https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html))

Worked example (our numbers and arithmetic). Version B got 7 questions right that A got wrong. A got 1 right that B got wrong. That is 8 discordant questions. If the two versions were equal, each discordant question would be a fair coin flip. The exact two-sided p-value is 2 x P(X <= 1 | n = 8, p = 0.5) = 2 x 9/256 = 0.070. That is not significant at 0.05, even though B is ahead by 6 questions net.

**How many questions?** No official source gives a number. Anthropic's article says only that power analysis links the number of observations, power, false-positive rate and effect size, and it gives no sample-size formula. ([Anthropic statistics](https://www.anthropic.com/research/statistical-approach-to-model-evals)) Our rule of thumb: before you collect more questions, decide the interval width you can live with. Our estimate from the Wilson formula, near a pass rate of 0.8: about plus or minus 0.15 at n = 25 (the formula gives 0.151) and about plus or minus 0.08 at n = 100. Verify this in code (lab Step 19).

### 3.12 Validating the LLM judge (added 2026-11, deepening)

**Maturity:** Emerging (our reading). The statistics are Established. The judge methods are still moving.

Your groundedness number is only as good as the judge behind it. Langfuse's docs treat an LLM judge as a prompt you wrote that must be checked against human reviewers. You calibrate it against labelled examples, or compare its scores with human annotation scores using Cohen's kappa and a confusion matrix. ([Langfuse LLM-as-a-judge](https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge))

**Cohen's kappa** measures agreement between two raters after removing the agreement you would get by chance. kappa = (p_o - p_e) / (1 - p_e), where p_o is the observed agreement and p_e is the chance agreement computed from each rater's label frequencies. 0.0 means no agreement beyond chance. `sklearn.metrics.cohen_kappa_score(y1, y2, *, labels=None, weights=None, sample_weight=None, replace_undefined_by=nan)` returns a value in [-1, 1]. `weights` is `None`, `'linear'` or `'quadratic'`. The page gives no strength bands (no "0.6 is good" rule). ([scikit-learn cohen_kappa_score](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html))

Worked example from the docs: `y1 = ["negative","positive","negative","neutral","positive"]` and `y2 = ["negative","positive","negative","neutral","negative"]` give `0.6875`. Our check: the raters agree on 4 of 5, so p_o = 0.8. y1 has counts 2, 2, 1 and y2 has 3, 1, 1 for (negative, positive, neutral), so p_e = (2x3 + 2x1 + 1x1) / 25 = 0.36. kappa = (0.8 - 0.36) / (1 - 0.36) = 0.6875.

Why not just use raw agreement? If 90% of claims are "supported", a judge that always says "yes" agrees 90% of the time. Kappa corrects for that. (Our reasoning.)

**Judge validation protocol (team advice, not from the docs).**

1. Hand-label 30 to 50 answer-and-claim pairs yourself.
2. Run the judge on the same pairs.
3. Report raw agreement, Cohen's kappa and the four confusion counts.
4. Report the **false-pass rate** on its own: claims you labelled unsupported that the judge passed. A judge that lets ungrounded claims through inflates groundedness.
5. Use `weights="quadratic"` only for ordinal scales such as 0/1/2.
6. Re-run the whole check whenever the judge model or the judge prompt changes.

**Known judge biases.** The MT-Bench paper abstract names four limitations of LLM judges: position bias, verbosity bias, self-enhancement bias and limited reasoning ability. It reports that strong judges reach "over 80% agreement" with human preferences, equal to human-human agreement according to the authors. The abstract says mitigations are proposed but does not describe them, and we read only the abstract. ([MT-Bench paper](https://arxiv.org/abs/2306.05685)) Langfuse cites 80 to 90% agreement for strong judges as its own claim. ([Langfuse](https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge))

Cheap tests you can run (our suggestions; only the bias names come from the paper):

- **Position:** show a pairwise judge two candidate answers, then swap their order. Count how often the verdict flips.
- **Verbosity:** pad a correct answer with fluff. Does the score rise?
- **Self-preference:** grade once with the model that wrote the answer and once with a different model. Compare.

**Rubric design.** Anthropic's guide has a rubric pattern, shown in its Java, PHP and Ruby samples (we did not read the Python version): the prompt says "Grade this answer based on the rubric: <rubric>...</rubric> <answer>...</answer> Output 'correct' or 'incorrect' in <result> tags." Then code checks for the string `<result>correct</result>`. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) The guide's "Tips for LLM-based grading" section was not readable, so the rest is team advice: one criterion per question; define each score level with an example; ask for a short reason before the verdict; force a fixed output format (yes/no or 0/1/2).

### 3.13 Better claim decomposition (added 2026-11, deepening)

**Maturity:** Emerging (our reading).

The lesson's first grader splits on full stops. That breaks on "2.5 days" and misses sentences holding two facts. Two better routes:

**Route 1: an LLM splits the answer.** Ragas Faithfulness and `FactualCorrectness` both have an LLM split the response into claims. `FactualCorrectness` exposes `atomicity` and `coverage` to control how fine and how complete the split is. ([Ragas factual correctness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/)) One consequence is our reading, not a page statement: because the split is model-controlled and tunable, two settings can give different claim counts for the same answer, and so different scores. So fix the settings, and write them next to the number.

**Route 2: an NLI checker.** After you have claims, you can check each one with a small NLI model and no big LLM. `FactualCorrectness` uses NLI to decide which claims are supported. A standalone checker is Vectara HHEM-2.1-Open. ([HHEM model card](https://huggingface.co/vectara/hallucination_evaluation_model))

- Input is a list of (premise, hypothesis) pairs. Output is a score from 0 to 1: near 0 means not supported, near 1 means supported. The page gives no threshold, so you choose it.
- Order matters. "I visited Iowa" is unsupported by the premise "I visited the United States", but not the reverse.
- It has "unlimited context length" and an Apache-2.0 licence.
- Load with `AutoModelForSequenceClassification.from_pretrained(..., trust_remote_code=True)`, then call `model.predict(pairs)`. The page warns: "Do not do model(pairs)".
- For groundedness: premise = the retrieved chunk text, hypothesis = one claim. (Our mapping.)

`trust_remote_code=True` runs code from the model repository on your machine. Read the repository first. (Our caution.) We did not run HHEM, and the exact model ID string should be copied from the model card.

### 3.14 Citation precision and recall (added 2026-11, deepening)

**Maturity:** Emerging (our reading). The Citations API is documented. The scoring definitions below are ours.

In 8.5 your pipeline cites chunks. Groundedness asks whether the answer matches the retrieved text as a whole. Citation scoring asks whether each citation points at text that supports the claim it is attached to.

**What the API guarantees.** ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations))

- "Citations are guaranteed to contain valid pointers to the provided documents." The `cited_text` is extracted by the API, not written by the model, and it does not count toward output tokens.
- The docs do **not** say the cited passage supports the claim. That is what you must check.
- For structured data, the page says the API does not guarantee each field has a value or at least one citation: "Check that each field has a value and at least one citation".

**Setting it up.**

- Set `citations: {enabled: true}` on each `document` block. A request cannot mix documents with citations enabled and disabled. Claude can cite text, not images.
- Plain text and PDF documents are auto-chunked into sentences. Custom content documents are used as given.
- The docs' own tip: to let Claude cite sentences from RAG chunks, put each chunk in a plain-text document. To avoid further chunking, use custom content documents.
- Citations cannot be combined with structured outputs. Enabling citations on a `document` or `search_result` block and also sending `output_config.format` (or the deprecated `output_format`) returns a 400 error. A prompt asking for only JSON may produce few or no citations.

**Response shape.** Text blocks carry a `citations` list.

- Plain text: `{"type": "char_location", "cited_text": ..., "document_index": 0, "document_title": ..., "start_char_index": 0, "end_char_index": 20}`. Indexes are 0-based and the end is exclusive. `document_index` counts across all document blocks in the request.
- PDF: a page range (1-indexed, exclusive end). Custom content: a content-block index range (0-indexed, exclusive end).
- `search_result` blocks have fields `type`, `source`, `title`, `content` (an array of text blocks), optional `citations: {enabled: true}` and optional `cache_control`. The citation is `{"type": "search_result_location", "cited_text": ..., "source": ..., "title": ..., "search_result_index": 0, "start_block_index": 0, "end_block_index": 1}`. `search_result_index` follows the order the `search_result` blocks appear in the conversation. All search results in a request must use the same citations setting. ([Search results](https://platform.claude.com/docs/en/build-with-claude/search-results))

**Definitions (ours, loosely in the spirit of the ALCE benchmark, not quoted from it).**

- **Citation precision** = citations that really support the claim they are attached to / all citations emitted.
- **Citation recall** = claims with at least one supporting citation / all claims that need a citation.
- A cheap **structural check** first: the cited `search_result_index` (or `document_index`) must map to a chunk ID that is in the gold `relevant_chunk_ids`.
- The **per-pair check** is the groundedness check again, run between `cited_text` and the claim, with an NLI model or a judge.

Small illustration (our numbers): an answer has 3 claims and the model emitted 4 citations. A pair check says 3 of the 4 support their claim: citation precision 3/4. Two of the 3 claims have at least one supporting citation: citation recall 2/3.

**Why it matters.** The ALCE benchmark (arXiv 2305.14627) evaluates cited generation on fluency, correctness and citation quality. On ELI5, even the best models lack complete citation support about 50% of the time. The abstract does not define citation precision or recall. ([ALCE](https://arxiv.org/abs/2305.14627))

### 3.15 Scoring refusals (added 2026-11, deepening)

**Maturity:** the rules below are team advice. No source opened says how Ragas scores a refusal. Anthropic's guide asks for edge cases such as irrelevant or nonexistent input data, which is the reason to include unanswerable questions. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

| `answerable` | Pipeline | Outcome |
|---|---|---|
| false | refuses | correct refusal |
| false | gives a substantive answer | failure (a made-up answer) |
| true | gives an answer | score it for correctness and groundedness as usual |
| true | refuses | a miss. It lowers correctness. It does not lower groundedness. |

- Report refusal precision and refusal recall as separate counts. Refusal recall is correct refusals / unanswerable questions. Refusal precision is correct refusals / all refusals.
- **Exclude refusals from the groundedness denominator.** A refusal has no claims, so an empty claim list would divide by zero.
- Decide how you detect a refusal (a flag from the pipeline, or a fixed phrase) and write it in the report.

### 3.16 Building the golden set from real logs (added 2026-11, deepening)

**Maturity:** Emerging (our reading). Langfuse's dataset features are documented. Stratification and leakage guidance are not stated in any source we opened; they are team advice.

Hand-written questions are a good start. Over time, real user questions show you what people actually ask. Anthropic's first principle is to mirror the real task distribution and include edge cases. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**What Langfuse datasets offer.** ([Langfuse datasets](https://langfuse.com/docs/evaluation/experiments/datasets))

- Create a dataset with `langfuse.create_dataset(name=..., description=..., metadata=...)`.
- Add items with `create_dataset_item`. The item fields are `input`, `expected_output` and `metadata` (all optional). Pass `source_trace_id` (and optionally `source_observation_id`) to link an item to a production trace. The page's workflow: pick traces where the app underperformed, have an expert add the expected output, and test new versions on the same data. Check the page for the full call signature, because our notes do not list every parameter.
- Upsert by passing an existing `id`. `status="ARCHIVED"` removes an item from future experiment runs.
- Each add, update, delete or archive of items creates a new dataset **version** (schema changes do not). `get_dataset(name=..., version=...)` fetches a past state. Experiments can be pinned to a version, so results can be reproduced. `dataset.run_experiment(name=..., task=...)` runs an experiment.

A mapping from our JSONL fields (our design): `question` goes in `input`, `reference_answer` in `expected_output`, and `relevant_chunk_ids` and `answerable` in `metadata`.

**Rules for a log-derived golden set (team advice, not from the docs).**

1. **Remove personal data** from queries before storing them (modules 10 and 15 cover this).
2. **Stratify.** Cover single-fact, multi-chunk, unanswerable and ambiguous questions, and spread them across source documents. For comparison, the Ragas synthetic generator's default mix is a built-in stratification: 0.5 single-hop specific, 0.25 multi-hop abstract, 0.25 multi-hop specific. ([Ragas testset](https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/))
3. **Keep a held-out split.** Set aside a small test split that you never use to tune the prompt or the chunking. If you tune on the whole set, say plainly that the number is not held-out.
4. **Guard against leakage.** Never put golden questions or answers into the indexed corpus or the prompt. If you do, the pipeline can look up the answer and the score means nothing.
5. **Version the dataset.** Store a dataset version string with every reported number.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    G[golden.jsonl<br/>question, relevant_chunk_ids,<br/>reference_answer, answerable] --> P[Your 8.5 pipeline]
    P --> R[run output per question:<br/>retrieved chunk IDs in rank order,<br/>retrieved texts, answer]
    G --> S1[Retrieval scorer<br/>plain Python, no model]
    R --> S1
    S1 --> M1[Precision@K, Recall@K, MRR]
    R --> S2[Groundedness scorer]
    S2 -->|one yes/no call per claim| J[Grader model<br/>different from the answer model]
    J --> S2
    S2 --> M2[Groundedness: supported claims / total claims]
    M1 --> REP[Report: both numbers,<br/>with counts, K and chunking settings]
    M2 --> REP
```

### Step by step

1. **You write the golden dataset once.** One line per question, in a file. Each line holds the question and the IDs of the chunks that answer it.
2. **You run every question through the 8.5 pipeline.** For each one you save the retrieved chunk IDs in rank order, the retrieved texts, and the answer.
3. **The retrieval scorer compares IDs.** For each question it compares the retrieved IDs with the golden IDs and computes Precision@K, Recall@K and the reciprocal rank. This is plain Python. No model is called. (That is our design. Ragas has an ID-based precision metric that compares IDs without comparing content, but the page does not say whether it calls a model. [Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/))
4. **It averages over questions.** The average reciprocal rank is the MRR. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))
5. **The groundedness scorer splits each answer into claims.**
6. **For each claim it asks a grader model one question:** "is this claim supported by this text, yes or no?" The text is the retrieved chunks for that question, not the whole corpus.
7. **It counts.** Supported claims divided by total claims is the groundedness score for that answer. ([Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/))
8. **You check the grader by hand.** The grader is itself a model and can be wrong. Read a sample of its verdicts and count how often you agree. (Team advice, not from the docs.)
9. **You write the report.** Retrieval numbers and groundedness numbers go in separate lines, each with its counts.

Steps 5 to 7 hand-roll what the Ragas `Faithfulness` metric packages. We do it by hand first so that you see the formula working. (Team advice, not from the docs.)

### 4.1 The extended flow (added 2026-11, deepening)

The core flow above gives you two numbers. The extended flow adds trust in those numbers, and a loop that keeps them alive in production. All of it is our design, built from the facts in section 3.

```mermaid
flowchart TD
    A[Run output + golden set] --> B[Retrieval scores per question]
    A --> C[Claim splitter: LLM]
    C --> D[Claim checker: judge or NLI]
    D --> E[Groundedness counts, refusals excluded]
    A --> F[Citation scorer: structural + per-pair check]
    B --> G[Intervals: Wilson or bootstrap]
    E --> G
    F --> G
    H[Human labels on 30 to 50 pairs] --> I[Judge check: agreement, kappa, false-pass rate]
    D --> I
    G --> J[Report with counts, K, chunking, dataset version]
    I --> J
    K[Live traces: sampled judge + user feedback] --> L[Weekly means with intervals]
    L -->|bad cases, reviewed| M[Add to golden set]
    M --> A
```

Numbered walk through the added stages:

10. **Split with a model, not full stops.** An LLM turns each answer into self-contained claims. Fix its settings (Ragas calls them `atomicity` and `coverage`) and record them.
11. **Check each claim** against the chunk text, with a judge model or an NLI model. Refusals skip this step.
12. **Score citations.** For every citation, check the structural pointer against the gold chunk IDs, then check the pair (claim, `cited_text`).
13. **Put intervals on every number.** Wilson for pass/fail rates. Bootstrap for per-question scores. Cluster by source document if questions share one.
14. **Validate the judge.** Compare its verdicts with your own labels on 30 to 50 pairs. Report agreement, kappa and the false-pass rate.
15. **Compare versions with a paired test.** Same questions, McNemar for pass/fail, a paired bootstrap for scores.
16. **Close the loop.** Sample live traffic, run the judge on it, collect user feedback, and chart weekly means with intervals. Review the bad cases and add them to the golden set. Re-run the whole golden set when the embedding model, chunking, prompt or generator model changes, and keep the old results next to the new ones. (Team design, not from the docs. Langfuse's online evaluation is described in section 6.)

---

## 5. Small working example

Three parts: the dataset file, the retrieval scorer, and the groundedness grader.

### Part 1 — the golden dataset file (learning prototype)

The file is JSONL: one JSON object per line (topic 1.3 covers JSON). Save it as `golden.jsonl`.

```json
{"id": "q01", "question": "How many days of annual leave does a new employee get?", "reference_answer": "20 days per year.", "relevant_chunk_ids": ["c3"], "answerable": true}
{"id": "q02", "question": "Can unused leave be carried over, and what is the deadline to use it?", "reference_answer": "Up to 5 days carry over and must be used by 31 March.", "relevant_chunk_ids": ["c3", "c7"], "answerable": true}
{"id": "q03", "question": "What is the company policy on pet insurance?", "reference_answer": "The documents do not cover this.", "relevant_chunk_ids": [], "answerable": false}
```

Data file written by us. The field names are our suggested format. The questions, answers and chunk IDs here are generic and made up for illustration (for example `c3` and "20 days", and K = 4 in Part 2). They are not from any source. The lab uses the real Northwind chunk IDs (such as `leave-policy.md#0`), the 24-day figure and K = 3. Use the lab values when you run anything.

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `id` — a stable name for the question. Results are matched to questions by this, not by position.
- `question` — the text sent to the pipeline.
- `reference_answer` — the answer you wrote yourself. It is not used by the two scorers below. It is there for later topics and for reading failures.
- `relevant_chunk_ids` — the chunks that answer the question. `c3` and `c7` are placeholders. Use the real chunk IDs from your own 8.5 pipeline.
- `answerable` — `false` when the corpus has no answer. The expected result for those is a refusal. `q03` is one of the edge cases Anthropic's guide asks for: nonexistent input data. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- `q02` needs two chunks. Include some of these, because a retriever that finds one chunk well can still miss the second.

**Rules for this file (team advice, not from the docs)**

- Hand-write the first 15 to 30 questions.
- Do not rename the fields later. Topics 8.7 and 8.8 read this file.
- Keep it in the same folder as the code, under version control.
- Label by chunk ID, not by chunk text. When you change chunking, chunk IDs shift, and you must re-label.

### Part 2 — the retrieval scorer (learning prototype)

This part needs no API key and costs nothing.

```python
import json

def precision_at_k(retrieved, relevant, k):
    return sum(1 for c in retrieved[:k] if c in relevant) / k

def recall_at_k(retrieved, relevant, k):
    return sum(1 for c in retrieved[:k] if c in relevant) / len(relevant)

def reciprocal_rank(retrieved, relevant):
    for rank, chunk_id in enumerate(retrieved, start=1):
        if chunk_id in relevant:
            return 1 / rank
    return 0.0  # our convention: no relevant chunk was retrieved at all

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]

K = 4
golden = [row for row in load("golden.jsonl") if row["answerable"]]
runs = {row["id"]: row for row in load("run_output.jsonl")}

p, r, rr = [], [], []
for row in golden:
    retrieved = runs[row["id"]]["retrieved_chunk_ids"]
    relevant = set(row["relevant_chunk_ids"])
    p.append(precision_at_k(retrieved, relevant, K))
    r.append(recall_at_k(retrieved, relevant, K))
    rr.append(reciprocal_rank(retrieved, relevant))

n = len(golden)
print(f"Questions scored: {n} (answerable only), K={K}")
print(f"Precision@{K}: {sum(p)/n:.3f}  Recall@{K}: {sum(r)/n:.3f}  MRR: {sum(rr)/n:.3f}")
```

Written by us from the formulas in the Weaviate article. The article gives formulas and example outputs; we have no code from it. Source for the formulas: [Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `precision_at_k` counts relevant chunks in the first K and divides by K. That is the Precision@K formula.
- `recall_at_k` counts the same chunks but divides by the total number of relevant chunks. That is the Recall@K formula.
- `reciprocal_rank` walks the list from rank 1 and returns 1 ÷ rank at the first relevant chunk. `enumerate(..., start=1)` makes ranks start at 1, not 0.
- `return 0.0` covers the case where no relevant chunk was retrieved. This is our own convention. The Weaviate page does not say what RR is in that case.
- `load` reads a JSONL file and skips blank lines.
- `if row["answerable"]` leaves out questions with no answer in the corpus. They have zero relevant chunks, so `recall_at_k` would divide by zero. Leaving them out here is our design choice. You score them separately, by checking that the pipeline refused.
- `run_output.jsonl` is your pipeline's output, one line per question, with `id` and `retrieved_chunk_ids` in rank order. This file name and these field names are ours. They match the lab.
- The first `print` shows how many questions were scored and the value of K. A score without those two facts cannot be compared with anything.

**Check it by hand first.** Take a question where the relevant chunks are `{c3, c7}` and the retriever returned `[c1, c3, c9, c7]`. With K = 4: two of four retrieved are relevant, so precision is 2/4 = 0.5. Both relevant chunks were found, so recall is 2/2 = 1.0. The first relevant chunk is at rank 2, so RR is 1/2 = 0.5. Your functions must return these three values.

### Part 3 — the groundedness grader (learning prototype)

This part calls a model once per claim and has a small cost.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
GRADER_MODEL = "claude-haiku-5-5"  # must differ from the model that wrote the answers

def claim_supported(claim, context):
    prompt = f"""Is this claim supported by the text below? Use only the text.
    <text>{context}</text>
    <claim>{claim}</claim>
    Answer yes or no. Output only the one word."""

    # Generally best practice to evaluate with a different model from the one used to generate the evaluated output
    response = client.messages.create(
        model=GRADER_MODEL,
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    verdict = next(block.text for block in response.content if block.type == "text")
    return verdict.strip().lower().startswith("yes")

def groundedness(answer, retrieved_texts):
    claims = [s.strip() for s in answer.split(".") if s.strip()]  # crude split, see below
    if not claims:
        return None  # nothing to check
    context = "\n\n".join(retrieved_texts)
    supported = sum(claim_supported(claim, context) for claim in claims)
    return supported, len(claims)
```

Adapted from the Likert grader on Anthropic's develop-tests page. What we kept: the `client.messages.create` call shape, `max_tokens=1024`, the "Output only ..." instruction, the comment about evaluating with a different model (same wording as the page), and reading the first text block. What we changed: the docs grader rates tone from 1 to 5 and returns `int(...)`; ours asks a yes/no question about one claim and returns `True` or `False`. The docs sample uses `claude-opus-5-5`; we use `claude-haiku-5-5`. The `groundedness` function and the claim splitting are ours and are not from the docs. Source: [Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `GRADER_MODEL` is set apart from the answer model on purpose. Anthropic's page says to grade with a different model than the one that generated the output. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) The 8.5 lab answers with `claude-haiku-5-5`, the same model as this default. So when you grade your own 8.5 pipeline's answers, change `GRADER_MODEL` to a different model, such as `claude-sonnet-5-5` (listed in [models overview](https://platform.claude.com/docs/en/about-claude/models/overview)). Otherwise you hit mistake 7.
- `claude-haiku-5-5` is the cheapest listed model (from $0.10 input and $0.50 output per million tokens) and is described for high-volume tasks such as classification. ([models overview](https://platform.claude.com/docs/en/about-claude/models/overview)) A yes/no verdict is a classification. Whether it is a good enough grader for your data is something you must check against your own hand labels. (Team advice, not from the docs.)
- The prompt wraps the text and the claim in tags, as the docs sample wraps the response, and ends with "Output only the one word" so the reply is easy to parse.
- "Use only the text" tells the grader not to use its own knowledge. A claim that is true in the world but absent from the chunks must count as unsupported.
- `next(...)` reads the first text block. If it raises `StopIteration`, the reply had no text block (for example, the output was cut off by `max_tokens`, or the reply held only a non-text block). When that happens, print `response.stop_reason` and `response.content` to see why.
- `verdict.strip().lower().startswith("yes")` turns the reply into `True` or `False`. Any reply that does not start with "yes" counts as unsupported.
- `answer.split(".")` splits the answer into claims at full stops. **Known weakness, left in on purpose:** this is crude. It breaks on decimals such as "2.5 days", it treats a sentence with two facts as one claim, and it will treat citation markers as part of a claim. You will improve it in the lab.
- `return None` handles an answer with no claims. Without it, the score would divide by zero.
- `context` joins only the chunks retrieved for this question. Groundedness is measured against what the model was given.
- The function returns two counts, not a ratio, so that the report can show "supported 41 of 46 claims" and not only a percentage.

**What this prototype does not do**

- It does not handle API errors, retries or rate limits. Topic 2.4 covers those.
- It does not treat a refusal ("the documents do not cover this") specially. A refusal will be split and graded like any other answer. Decide in the lab how you score refusals, and say so in your report. Section 3.15 and Part 9 give the rules: exclude refusals from the groundedness denominator and score them as refusal precision and recall.
- It makes one call per claim, so cost grows with answer length.

### What the report looks like

```text
Pipeline: 8.5 baseline. Chunking: <your 8.5 settings>. K = 4. Date: <date>.
Dataset: golden.jsonl, 25 questions (22 answerable, 3 unanswerable).

Retrieval (22 answerable questions)
  Recall@4:    <measured>
  Precision@4: <measured>
  MRR:         <measured>

Groundedness (grader: claude-haiku-5-5, answers by: <your answer model>)
  Supported claims: <n> of <total>
  Grader agreed with my hand check on <n> of 10 verdicts
  (10 verdicts is a quick smoke test; a real judge validation uses 30 to 50 pairs with kappa and the false-pass rate, section 3.12.)

Unanswerable questions: refused <n> of 3
```

Template written by us. The counts 25, 22 and 3 are an example of a dataset size; every `<...>` is a number you measure yourself.

Not run by the content team — you will run and verify it in the lab.

### Part 4 — intervals and a paired comparison (added 2026-11, deepening) (learning prototype)

Needs `pip install statsmodels scipy numpy`. No API key, no cost.

```python
import numpy as np
from statsmodels.stats.proportion import proportion_confint
from statsmodels.stats.contingency_tables import mcnemar
from scipy.stats import bootstrap

# 1. Interval for a pass rate: 22 of 25 questions passed
for method in ("normal", "wilson"):
    low, high = proportion_confint(22, 25, alpha=0.05, method=method)
    print(f"{method:7s} 95% interval: {low:.3f} to {high:.3f}")

# 2. Two versions on the SAME 25 questions. Cell order is OUR choice:
#                 B right   B wrong
table = [[10, 1],            # A right: both right, only A right
         [7, 7]]             # A wrong: only B right, both wrong
print("McNemar exact p =", round(mcnemar(table, exact=True).pvalue, 3))

# 3. Bootstrap interval for mean recall over 10 questions
recalls = np.array([1, 1, 0.5, 1, 0, 1, 1, 0.5, 1, 1])
res = bootstrap((recalls,), np.mean, confidence_level=0.95, method="BCa")
print("bootstrap:", res.confidence_interval.low, res.confidence_interval.high)

# 4. Paired bootstrap of B minus A on per-question scores
a = np.array([1, 0.5, 0, 1, 0.5, 1, 0, 1, 1, 0.5])
b = np.array([1, 1, 0.5, 1, 1, 1, 0, 1, 1, 1])
d = bootstrap((a, b), lambda x, y: np.mean(y - x), paired=True,
              vectorized=False, confidence_level=0.95)
print("paired B-A:", d.confidence_interval.low, d.confidence_interval.high)
```

Written by us from the call signatures on the statsmodels and scipy pages. Sources: [proportion_confint](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html), [mcnemar](https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html), [bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- Block 1 compares two interval methods on the same count. Our hand arithmetic (section 3.11) gives normal 0.753 to 1.007 and Wilson about 0.70 to 0.96. The library may clip the normal upper end to 1.000. If your Wilson numbers differ from ours, trust the library and re-check our arithmetic.
- Block 2 holds the 2x2 table. The 7 and the 1 are the discordant cells. The docs do not state the cell layout, so we chose one and wrote it in the comment. With `exact=True` the statistic is the smaller discordant count, so swapping the two off-diagonal cells should not change the p-value (our reading; test it). Our arithmetic says p is about 0.070.
- Block 3 wraps the sample as `(recalls,)` because `data` is a sequence of samples. The bootstrap interval changes slightly from run to run, because the resampling is random.
- Block 4 passes two samples with `paired=True`, so each question keeps its A and B scores together. The statistic takes one array per sample. `vectorized=False` tells scipy the lambda does not handle an `axis` argument. We did not test this call; if it errors, read the scipy page for the statistic rules.
- With 10 questions the intervals are very rough. That is the point: see how wide they are.

### Part 5 — checking the judge against your labels (added 2026-11, deepening) (learning prototype)

No API key needed. You supply the two label lists.

```python
from sklearn.metrics import cohen_kappa_score

# 1 = claim supported, 0 = not supported. One entry per claim.
human = [1, 1, 0, 1, 0, 1, 1, 0, 1, 1]   # your hand labels
judge = [1, 1, 1, 1, 0, 1, 1, 0, 1, 1]   # the grader's verdicts, same order

agree = sum(h == j for h, j in zip(human, judge))
both_yes = sum(h == 1 and j == 1 for h, j in zip(human, judge))
both_no = sum(h == 0 and j == 0 for h, j in zip(human, judge))
false_pass = sum(h == 0 and j == 1 for h, j in zip(human, judge))
false_fail = sum(h == 1 and j == 0 for h, j in zip(human, judge))
unsupported = human.count(0)

print(f"raw agreement: {agree} of {len(human)}")
print(f"counts: both yes {both_yes}, both no {both_no}, "
      f"judge passed an unsupported claim {false_pass}, "
      f"judge failed a supported claim {false_fail}")
print(f"false-pass rate: {false_pass} of {unsupported} unsupported claims")
print(f"kappa: {cohen_kappa_score(human, judge):.3f}")
```

Written by us. `cohen_kappa_score` is called as on the scikit-learn page. Source: [cohen_kappa_score](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- The four counts are a confusion matrix written out by hand (both yes, both no, false pass, false fail). We use plain Python here because the sources we read show only `cohen_kappa_score`.
- The false-pass count is the one that inflates your groundedness score. It is reported on its own line.
- Our arithmetic for the sample data: agreement 9 of 10, one false pass among 3 unsupported claims, p_e = (3x2 + 7x8) / 100 = 0.62, so kappa = (0.9 - 0.62) / 0.38 = 0.737. Check that the script prints about that.
- Ten pairs is only a demo size. The protocol in section 3.12 says 30 to 50.

### Part 6 — splitting claims with a model (added 2026-11, deepening) (learning prototype)

Costs one model call per answer. Reuses `client` and `GRADER_MODEL` from Part 3.

```python
def split_claims(answer):
    prompt = f"""Split this answer into separate factual claims, one per line.
    Each claim must make sense on its own. Ignore citation markers.
    Output only the claims.
    <answer>{answer}</answer>"""
    response = client.messages.create(
        model=GRADER_MODEL,
        max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    )
    text = next(block.text for block in response.content if block.type == "text")
    return [line.strip("-* ").strip() for line in text.splitlines() if line.strip()]
```

Adapted from the same Anthropic develop-tests grader pattern as Part 3 (same call shape, "Output only ..." instruction, first text block). The splitting prompt and the line parsing are ours, not from the docs. Source: [Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- "Make sense on its own" asks the model to replace pronouns, so each claim can be checked without the rest of the answer. This is the same idea as Ragas's `atomicity` and `coverage` settings, written by hand.
- Run it on the answer "New employees get 24 days. Unused days expire on 31 March." You should get two lines. Run it on an answer with "2.5 days" in it, and check that the decimal survives. That was the failure of `split(".")`.
- The splitter is also a model. It can merge, drop or invent claims. Read the output for 10 answers before you trust it.
- To plug it in, replace the `claims = [...]` line in `groundedness` with `claims = split_claims(answer)`.

### Part 7 — an NLI claim checker (added 2026-11, deepening) (learning prototype)

Needs `pip install transformers` and a model download. No API key. Read the model card first, because it loads remote code.

```python
from transformers import AutoModelForSequenceClassification

# Copy the exact ID from the model card: https://huggingface.co/vectara/hallucination_evaluation_model
MODEL_ID = "vectara/hallucination_evaluation_model"
THRESHOLD = 0.5   # your choice; tune it on your hand labels

model = AutoModelForSequenceClassification.from_pretrained(
    MODEL_ID, trust_remote_code=True
)

def nli_supported(chunk_text, claims):
    pairs = [(chunk_text, claim) for claim in claims]   # (premise, hypothesis)
    scores = model.predict(pairs)                        # not model(pairs)
    return [float(s) >= THRESHOLD for s in scores]
```

Written by us from the usage the HHEM model card describes: `from_pretrained(..., trust_remote_code=True)`, then `model.predict(pairs)`, with the premise first and the hypothesis second. The model ID `vectara/hallucination_evaluation_model` is the one the card's load call uses. The card also shows a `device_map="auto"` variant, which needs `accelerate` installed (`pip install -U transformers accelerate`). The 0.5 threshold is a placeholder, because the card gives none. Source: [HHEM model card](https://huggingface.co/vectara/hallucination_evaluation_model)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- The premise is the retrieved chunk and the hypothesis is one claim. Order matters: swapping them changes the meaning.
- `model.predict(pairs)` is the call the card tells you to use.
- With several chunks, you may need to test each claim against each chunk, or against the chunks joined together. The card's input limit is "unlimited context length", but we did not test long inputs.
- Compare its verdicts with the LLM grader and with your hand labels, using Part 5. Where they disagree, read the case.

### Part 8 — scoring citations (added 2026-11, deepening) (learning prototype)

Pure Python. The `supports` argument is your judge or NLI check.

```python
def citation_scores(blocks, chunk_ids, gold_ids, supports):
    """blocks: [{"text": str, "citations": [{"search_result_index": int,
                                             "cited_text": str}, ...]}, ...]
    chunk_ids: our chunk IDs, in the order the search_result blocks were sent."""
    emitted = good = in_gold = cited_claims = 0
    for b in blocks:
        supported_here = False
        for c in b["citations"]:
            emitted += 1
            if chunk_ids[c["search_result_index"]] in gold_ids:
                in_gold += 1                       # structural check
            if supports(b["text"], c["cited_text"]):
                good += 1                          # per-pair check
                supported_here = True
        cited_claims += supported_here
    return {"emitted": emitted, "in_gold": in_gold,
            "citation_precision": good / emitted if emitted else None,
            "citation_recall": cited_claims / len(blocks) if blocks else None}

blocks = [
    {"text": "Employees get 24 days.",
     "citations": [{"search_result_index": 0, "cited_text": "24 days of annual leave"}]},
    {"text": "Unused days expire.", "citations": []},
]
print(citation_scores(blocks, ["leave-policy.md#0", "leave-policy.md#1"],
                      {"leave-policy.md#0"},
                      lambda claim, text: "24" in claim and "24" in text))
```

Written by us. The field names in `blocks` follow the `search_result_location` shape in the search-results docs (`search_result_index`, `cited_text`). Turning a real API response into `blocks` is not shown, because our notes do not give the Python attribute names of the SDK objects; read each text block's `citations` list from the response. Source: [Search results](https://platform.claude.com/docs/en/build-with-claude/search-results)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `chunk_ids[c["search_result_index"]]` turns the API's index back into your chunk ID. The index follows the order the `search_result` blocks appear in the conversation, so keep that order.
- `in_gold` is the cheap structural check. `good` is the per-pair check, using `supports`. The lambda here is a toy stand-in; use your judge or NLI check for real.
- Expected output for the sample (our arithmetic): `emitted` 1, `in_gold` 1, `citation_precision` 1.0, `citation_recall` 0.5. The second block has no citation, so it counts against recall.
- Weakness: this treats every text block as a claim that needs a citation. A block such as "Here is the answer:" does not. Decide how you filter those, and say so in your report.

### Part 9 — scoring refusals and keeping them out of the denominator (added 2026-11, deepening) (learning prototype)

Pure Python.

```python
def outcome(answerable, refused):
    if answerable and refused:
        return "missed"             # refused a question the corpus can answer
    if answerable:
        return "answered"           # score for correctness and groundedness
    if refused:
        return "correct_refusal"
    return "false_answer"           # answered a question with no answer in the corpus

def groundedness_counts(rows):
    supported = total = 0
    for r in rows:                  # r: {"refused": bool, "supported": int, "total_claims": int}
        if r["refused"] or r["total_claims"] == 0:
            continue                # no claims: skip, do not divide by zero
        supported += r["supported"]
        total += r["total_claims"]
    return supported, total

print(outcome(False, True), outcome(True, True), outcome(False, False))
```

Written by us. The rules come from our team advice in section 3.15; no source documents how refusals are scored. Source for including unanswerable questions: [Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `outcome` gives each row one of four labels. Count them and report refusal precision and recall as two separate pairs of counts.
- `groundedness_counts` skips refusals, so a refusal never adds a zero-claim answer to the denominator.
- The expected print is `correct_refusal missed false_answer`.
- `refused` has to come from somewhere. Decide in your pipeline how a refusal is flagged, for example a fixed phrase or a field in `run_output.jsonl`. If you add a field, keep it separate from the fields 8.7 and 8.8 read.

### Part 10 — correct, complete and relevant against `reference_answer` (added 2026-11, deepening) (learning prototype)

Pure Python, no key. `reference_stand_in` is a stand-in for a model judge, so you can practise the counting. It is crude on purpose: it compares numbers, not meaning.

```python
import re

STOP = {"the", "a", "of", "is", "how", "many", "much", "are", "do", "does"}

def words(text):
    return set(re.findall(r"[a-z0-9]+", text.lower()))

def numbers(text):
    return set(re.findall(r"\d+", text))

def reference_stand_in(criterion, question, reference, answer):
    if criterion == "correct":        # no number in the answer that the reference lacks
        return numbers(answer) <= numbers(reference)
    if criterion == "complete":       # every number in the reference is in the answer
        return numbers(reference) <= numbers(answer)
    if criterion == "relevant":       # the answer shares a content word with the question
        return len((words(question) & words(answer)) - STOP) > 0

rows = [  # (question, reference_answer, answer)
    ("How many days of leave?", "24 days per year.", "Staff get 24 days of leave."),
    ("How many unused days carry over and when do they expire?",
     "Up to 5 days carry over and expire on 31 March.", "Up to 5 days carry over."),
    ("How much is the home office grant?", "300 euros.", "The grant is 500 euros."),
]
for criterion in ("correct", "complete", "relevant"):
    n = sum(reference_stand_in(criterion, q, ref, ans) for q, ref, ans in rows)
    print(f"{criterion}: {n} of {len(rows)}")
```

Written by us. The three questions are the hand-rolled route from section 3.10 (team advice, not from the docs). The `reference_answer` finally gets used here: the retrieval scorer and the groundedness grader ignore it.

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `reference_stand_in` takes the criterion name (it is named differently from the `fake_judge(claim, context)` in the exercise and debug kit, which has another signature; do not import one over the other) and returns `True` or `False`, the same shape a model judge call returns after you parse "yes" or "no". Replace its body with a model call later and keep the counting loop.
- "Correct" fails when the answer holds a number the reference does not (500 against 300). "Complete" fails when a reference number is missing (31 March is absent in row 2).
- The expected print (our arithmetic) is `correct: 2 of 3`, `complete: 1 of 3`, `relevant: 3 of 3`. Row 2 is correct but incomplete. Row 3 is relevant but wrong.
- Each criterion is its own count out of N. Do not merge them into one score: row 2 and row 3 fail for different reasons.
- Weakness: a numbers-only stand-in cannot see a wrong answer without numbers. A real judge can, and needs the validation in section 3.12.

---

## 6. Real-world use

**A published example.** Anthropic's Contextual Retrieval article reports retrieval as "1 minus recall@20": the share of relevant documents not retrieved in the top 20 chunks. Its results: ([Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval))

| Setup | Failure rate | Reduction from baseline |
|---|---|---|
| Baseline | 5.7% | — |
| Contextual embeddings | 3.7% | 35% |
| Plus contextual BM25 | 2.9% | 49% |
| Plus reranking | 1.9% | 67% |

Plain-words glosses (the article's techniques; 8.7 teaches the ones you will build). "Contextual embeddings" means each chunk is embedded together with added context about where it came from. "BM25" is a keyword-matching ranking method, used alongside vector search. A "reranker" is a second step that re-orders the retrieved chunks. "Contextual BM25" is BM25 over the context-added chunks. Here, only the measure matters: a lower failure rate is better. ([Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval))

Notice three things about how it is reported. One measure is used throughout, so rows can be compared. Each row adds one change. And the conditions are stated: the data spanned codebases, fiction, ArXiv and science papers, the headline graphs used one named embedding model and the top 20 chunks, and the team also tested 5 and 10 chunks. ([Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval)) Your report in 8.7 will follow the same pattern on your own dataset.

**Libraries.** In production, teams often use an evaluation library instead of hand-written scorers. Ragas is one. It lists four RAG metrics: Context Precision, Context Recall, Faithfulness and Response Relevancy. ([Ragas metrics](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/))

- **Faithfulness** is the groundedness measure from section 3.8. ([Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/))
- **Context Recall** measures how many of the relevant documents or pieces of information were retrieved. Its model-based variant compares the retrieved context with a `reference` answer string, because labelling reference contexts takes a lot of time. It also has a non-LLM variant and an ID-based variant. ([Ragas context recall](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_recall/))
- **Context Precision** measures whether the retriever ranks relevant chunks above irrelevant ones. Its ID-based variant, `IDBasedContextPrecision`, is the share of `retrieved_context_ids` found in `reference_context_ids`. ([Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/))

The Ragas Faithfulness API, from the docs page:

```python
import asyncio
from openai import AsyncOpenAI
from ragas.llms import llm_factory
from ragas.metrics.collections import Faithfulness

async def main():
    client = AsyncOpenAI()
    llm = llm_factory("gpt-4o-mini", client=client)
    scorer = Faithfulness(llm=llm)

    result = await scorer.ascore(
        user_input="When was the first super bowl?",
        response="The first superbowl was held on Jan 15, 1967",
        retrieved_contexts=["<the page's long context sentence>"],
    )
    print(f"Faithfulness Score: {result.value}")

asyncio.run(main())
```

Learning prototype. The page's long context string is replaced by a placeholder, so replace it with a real sentence before you run it. The page's example calls `await` at the top level, which works only in a notebook. We wrapped the call in `async def main()` and `asyncio.run(main())` so it compiles as a plain script. The page's output is `Faithfulness Score: 1.0`. The docs example uses an OpenAI model, so it needs an OpenAI key unless you pass another client (see the Claude setup below). In a plain script you can also call the synchronous `scorer.score(...)` instead, which the page mentions. Source: [Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/)

Not run by the content team — you will run and verify it in the lab.

**Citations as a second check.** Anthropic's Citations feature returns the exact passages the answer cites for each claim. That gives you, per claim, the passage the model says it relied on, which you can inspect. ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations)) The response field names and the way to score them as citation precision and recall are in sections 3.14 and 5 (Part 8). Remember the docs guarantee valid pointers, not that the passage supports the claim.

### Claude as the Ragas judge (added 2026-11, deepening)

**Maturity:** Emerging (our reading). We did not run this.

The Ragas "LLM adapters" page shows an Anthropic setup: `from anthropic import Anthropic`, `from ragas.llms import llm_factory`, `client = Anthropic(api_key="your-key")`, then `llm = llm_factory("claude-3-sonnet", provider="anthropic", client=client)`. The Instructor adapter is selected automatically (`adapter="auto"` is the default). You can force `adapter="instructor"` or `adapter="litellm"`. The Instructor adapter "works with OpenAI, Anthropic, Azure, Groq, Mistral, Cohere, and many others", and the LiteLLM adapter covers 100+ providers. The model ID on that page is old. ([Ragas LLM adapters](https://docs.ragas.io/en/latest/howtos/llm-adapters/))

The "customize models" page lists Anthropic under direct provider support. Other providers go through LiteLLM with `provider="litellm"` and `client=litellm.completion` ("Pass litellm.completion (the function), not the module"). The factories use the Instructor library for structured outputs, and embeddings come from `embedding_factory`. ([Ragas customize models](https://docs.ragas.io/en/stable/howtos/customizations/customize_models/))

```python
from anthropic import Anthropic
from ragas.llms import llm_factory
from ragas.metrics.collections import Faithfulness

client = Anthropic()  # reads ANTHROPIC_API_KEY from the environment
# Replace the page's old ID with a current one, and use a different model
# from the one that wrote the answers.
llm = llm_factory("claude-sonnet-5-5", provider="anthropic", client=client)

scorer = Faithfulness(llm=llm)
result = scorer.score(            # synchronous call, no await
    user_input="How many days of annual leave does a new employee get?",
    response="New employees get 24 days of annual leave.",
    retrieved_contexts=["Employees receive 24 days of annual leave each year."],
)
print(f"Faithfulness Score: {result.value}")
```

Learning prototype. Adapted from the Ragas LLM adapters page and the Faithfulness page. What we changed: the model ID (the page's `claude-3-sonnet` is old; `claude-sonnet-5-5` is from the [models overview](https://platform.claude.com/docs/en/about-claude/models/overview)), the use of the sync `.score()` call the Faithfulness page mentions, and the example strings, which we made up. We have not confirmed that this exact combination runs. Print `ragas.__version__` and pin the version, because the Ragas docs pages disagree on some version-specific details. ([Ragas](https://pypi.org/project/ragas/))

Not run by the content team — you will run and verify it in the lab.

**Embeddings.** `AnswerCorrectness` and `AnswerRelevancy` need an embeddings model as well as the LLM. Anthropic offers no embeddings model in what we opened, so these need a second provider or a local embedder. This is our reading; we did not open a Ragas page on local embeddings. `Faithfulness` and `FactualCorrectness` take only an `llm` in their examples. ([Ragas answer correctness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_correctness/))

### Online and production evaluation (added 2026-11, deepening)

**Maturity:** Emerging (our reading).

Everything so far is **offline** evaluation: you run a fixed dataset before you ship. Langfuse separates this from **online** evaluation, which runs on live production traces to measure quality and track trends. Its tools include datasets, experiments (UI, SDK, OpenTelemetry), CI/CD experiments that "can block deploys on regressions", LLM-as-a-Judge on live traces, user feedback scores, and annotation queues for manual review. ([Langfuse evaluation overview](https://langfuse.com/docs/evaluation/overview)) Two parts of this list get a worked sketch below: how user feedback becomes a score on a trace, and a CI gate. Both sketches are our own design in plain Python. We could not verify the Langfuse call details (see "What we could not verify" under the sketches). The full CI setup is taught in 13.10.

How live judge rules work in Langfuse ([LLM-as-a-judge page](https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge)):

- **Filters** pick which traces to judge: observation type, name, metadata, and trace userId, sessionId, tags and version. An "Is Root Observation" filter exists.
- The judge prompt can use the variables `{{input}}`, `{{output}}` and `{{ground_truth}}`. One score is written per evaluator per observation.
- The judge's own runs show up as traces in the `langfuse-llm-as-a-judge` environment, with statuses Completed, Error, Delayed and Pending. Rate-limit (429) errors and failures get up to four queued retries after the first attempt, spread over a 120-minute window (a retry can run after it).
- After the November 16, 2026 cutover (now past), trace-level evaluators on Cloud stop producing results.
- Sampling is described as cost control, but the page does not describe the setting.

**Drift.** No page we opened defines "drift" or gives a procedure. The only related documented feature is Langfuse's trend tracking over production traces. Our design (team advice, not from the docs):

1. Sample a fixed fraction of live traffic. Run the groundedness judge on it, and collect thumbs up and down.
2. Chart weekly means with intervals (section 3.11).
3. Alert on a drop bigger than the interval width.
4. Re-run the golden set whenever the embedding model, chunking, prompt or generator model changes. Keep the old results next to the new ones.

#### Feedback becomes a score on a trace (added 2026-11, deepening) (learning prototype)

A **trace** is the recorded path of one request through your app. A **score** is a named number or label attached to a trace. User feedback is a score that a person gives. What the Langfuse pages we read say: user feedback scores exist as an evaluation tool, and scores can be numeric, categorical or boolean. ([Langfuse evaluation overview](https://langfuse.com/docs/evaluation/overview), [LLM-as-a-judge page](https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge)) The same datasets page says a dataset item can link back to a production trace with `source_trace_id`. ([Langfuse datasets](https://langfuse.com/docs/evaluation/experiments/datasets))

The mechanism has four steps. This is our design of the general idea, not a copy of a Langfuse page.

1. When the app answers, it keeps the trace ID of that request and sends it to the user interface with the answer.
2. The user clicks thumbs up or thumbs down. The click sends the trace ID back with the choice.
3. Your server turns the click into a score record with four fields: the trace ID it belongs to, a name (for example `user-feedback`), a value, and a data type (here, boolean).
4. The record is written to the tracing tool. The trace ID is what links the score to the trace. Without it you know a user was unhappy but not which question, chunks and answer caused it.

```python
def feedback_to_score(trace_id, thumbs_up):
    """Turn a thumbs click into a score record. Field names are ours."""
    if not trace_id:
        raise ValueError("no trace id: the score cannot be linked to a trace")
    return {
        "trace_id": trace_id,
        "name": "user-feedback",
        "value": bool(thumbs_up),      # thumbs up = True, thumbs down = False
        "data_type": "BOOLEAN",
    }

print(feedback_to_score("trace-123", True))
print(feedback_to_score("trace-456", False))
```

Learning prototype. Written by us. It only builds the record. Sending it to Langfuse is the step we could not verify.

Not run by the content team — you will run and verify it in the lab.

What each part does: the check on `trace_id` stops an orphan score (a score with no trace). `value` is a real boolean, so you can later count thumbs-down traces and copy them, once reviewed, into the golden set (section 3.16). Expected print: two dicts, the first with `'value': True` and the second with `'value': False`.

**What we could not verify.** The exact Langfuse SDK call or API endpoint that writes a score to a trace or observation, its required parameter names, and the accepted data-type strings were not in the pages we read, and this session could not open more. Our notes do not hold them, so we did not write them from memory. Before you build this, open the Langfuse scores documentation and copy the call and field names from it. Map our four fields onto them. Also unverified: whether the Langfuse tool can attach a score to a single observation as well as a whole trace.

#### A CI gate for the golden set (added 2026-11, deepening) (learning prototype)

A **CI gate** is a check that runs automatically when code changes and blocks the change if the check fails. Langfuse lists CI/CD experiments that "can block deploys on regressions". ([Langfuse evaluation overview](https://langfuse.com/docs/evaluation/overview)) We did not open the Langfuse CI/CD experiments page, so we do not describe its API. The sketch below uses no vendor tool. It applies the statistics from section 3.11.

The flow: run the golden set with the new code and save per-question pass or fail. Compare with a stored baseline from the last good version, on the same questions. Fail the build if the new version is worse in a way chance does not explain. "Fail" means the process exits with a non-zero code, which every CI system reads as a failed step.

```python
import json
import sys
from statsmodels.stats.proportion import proportion_confint
from statsmodels.stats.contingency_tables import mcnemar

def load(path):
    with open(path) as f:
        return json.load(f)             # {"q01": true, "q02": false, ...}

base, new = load("baseline.json"), load("current.json")
if set(base) != set(new):
    sys.exit("question sets differ: re-baseline before comparing")
ids = sorted(base)
both = sum(base[i] and new[i] for i in ids)
only_base = sum(base[i] and not new[i] for i in ids)   # regressions
only_new = sum(new[i] and not base[i] for i in ids)    # improvements
neither = len(ids) - both - only_base - only_new

low, high = proportion_confint(sum(new.values()), len(ids), method="wilson")
p = mcnemar([[both, only_base], [only_new, neither]], exact=True).pvalue
print(f"pass {sum(new.values())}/{len(ids)}, Wilson {low:.3f} to {high:.3f}")
print(f"regressions {only_base}, improvements {only_new}, exact McNemar p = {p:.3f}")

if only_base > only_new and p < 0.05:
    print("FAIL: a drop that chance does not explain")
    sys.exit(1)                          # non-zero exit blocks the deploy
print("PASS")
```

Learning prototype. Written by us from the `proportion_confint` and `mcnemar` pages. ([proportion_confint](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html), [mcnemar](https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html))

Not run by the content team — you will run and verify it in the lab.

What each part does:

- The set check stops a comparison on different questions, which would make the paired test meaningless.
- The four counts are the 2x2 table from section 3.11. Only `only_base` and `only_new` carry information.
- `sys.exit(1)` is the gate. `sys.exit("message")` also exits non-zero.
- Worked check (our arithmetic from section 3.11): 1 regression and 7 improvements gives p about 0.070, and `only_base > only_new` is false, so it passes. Eight regressions and none better gives p = 2 x 1/256 = 0.008, so it fails.
- Limit: this gate is blunt on small sets. With 25 questions, 7 regressions against 1 improvement gives p about 0.070 and still passes, so only a large, clear drop blocks a deploy. You can add a second rule, such as failing if any question that must never fail does. Pick the rule before you see the result, and write it down. (Team advice.)
- Run it on the held-out split rules of section 3.16 and store a dataset version string with each baseline.

**What we could not verify.** Our notes hold only the Langfuse sentence above about CI/CD experiments. We did not read that page, so we cannot say how Langfuse runs or gates an experiment in CI. Read it before you adopt it. Topic 13.10 teaches CI gates in full.

**Production concerns (team advice, not from the docs)**

- **Record the settings next to each result.** Write down K, the chunking settings from 8.5, the grader model and the date. A number without its settings cannot be compared later.
- **Check the grader.** Read 10 grader verdicts yourself and report how many you agree with. 10 verdicts is a quick smoke test; a real judge validation uses 30 to 50 pairs with kappa and the false-pass rate (section 3.12). Run the grader twice on a sample and report how often the two runs disagree.
- **Cost.** One grader call per claim, on top of one answer call per question. Prices per million tokens are in the [models overview](https://platform.claude.com/docs/en/about-claude/models/overview).
- **Keep the dataset alive.** When chunking changes, chunk IDs shift and labels go stale. Re-label before you trust the next run.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A small dataset gives a coarse number.** With 20 to 30 questions, one question moves a score by 3 to 5 points. Report counts next to percentages (for example 22/25), and do not claim that small differences are real. (Team advice, not from the docs.) The sources show no official guidance on how many questions a golden dataset needs.
- **Precision and recall ignore order.** They are not rank-aware. If order matters, add a rank-aware measure such as MRR. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))
- **MRR looks at only the first relevant result.** For a question that needs two chunks, a perfect MRR can hide a missing second chunk. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics)) Read it together with Recall@K.
- **Groundedness is not correctness.** See section 3.9.
- **The grader is a model.** It can be wrong, and it can give different verdicts on different runs. (Team advice, not from the docs.)
- **Chunk-ID labels are tied to one chunking.** Change the chunking and the labels must be redone. (Team advice, not from the docs.)

**Limits of the added material (added 2026-11, deepening)**

- **Intervals assume independent questions.** Questions from one source document are not independent. Clustered errors can be over three times the naive ones, and the Anthropic page gives no formula. ([Anthropic statistics](https://www.anthropic.com/research/statistical-approach-to-model-evals))
- **Wilson, bootstrap and McNemar all need enough questions to say anything.** With 8 discordant questions, a 7 to 1 split was still not significant (p about 0.070, our arithmetic). No official source gives a minimum dataset size.
- **Judge validation is only as good as your labels.** Your 30 to 50 hand labels are themselves one person's judgement. Kappa gives no strength bands on the scikit-learn page.
- **Known judge biases.** Position, verbosity and self-enhancement bias, and limited reasoning ability, are named in the MT-Bench abstract. We did not read the proposed mitigations. ([MT-Bench](https://arxiv.org/abs/2306.05685))
- **Citations prove a pointer, not support.** The API guarantees valid pointers and API-extracted `cited_text`. It does not say the passage backs the claim. ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- **Citations and structured outputs do not mix.** Both together return a 400 error. ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- **Ragas metrics with embeddings** (`AnswerCorrectness`, `AnswerRelevancy`) need a second provider or local embedder when your judge is Claude. `AnswerRelevancy` does not check facts at all. `AnswerCorrectness` docs are inconsistent about how the parts combine.
- **Ragas on refusals.** No page we opened says how Ragas scores a refusal or "I don't know" answer. Score refusals yourself (section 3.15).
- **Not verified:** the Langfuse sampling setting, an official definition of citation precision or recall, a drift procedure, and any official guidance on stratifying or leakage. These are team advice in this lesson.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Ragas library (`pip install ragas`, version 0.4.4, Python 3.9 or later) ([PyPI](https://pypi.org/project/ragas/)) | Ready-made Faithfulness, Context Recall and Context Precision metrics. | The API is changing: the legacy context-precision classes are being deprecated and the `collections` API is recommended for new projects. ([Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/)) The metric pages' examples use OpenAI. A separate adapters page shows an Anthropic setup, but with an old model ID, and we did not run it (see section 6). | Emerging |
| Synthetic test-set generation (Ragas `TestsetGenerator`) ([Ragas testset](https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/)) | A model proposes questions from your documents. The default mix is 50% single-hop specific, 25% multi-hop abstract and 25% multi-hop specific queries. | The page itself says generation "can be confusing and hard" and tells you to review the generated queries and choose which to keep. One of its examples fails as written (it reads `azure_configs` after defining `azure_config`). | Emerging |
| Model-based Context Recall, using a reference answer and no chunk labels ([Ragas context recall](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_recall/)) | No need to label chunk IDs, so labels survive a chunking change. | Needs a model call per question, so it costs money and inherits grader error. | Emerging |
| Code-graded answer checks, such as the guide's example evals: exact match, cosine similarity (SBERT), ROUGE-L ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) | Compares the answer with your `reference_answer` with no grader model. | Measures similarity to a reference, which is a different question from groundedness. | Established |
| Human (hand) grading, which the guide sets against automated grading ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)) | A person reads every answer. | Does not scale. Anthropic's guide prefers many automatically graded questions over a few hand-graded ones. | Established |
| NDCG@K ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics)) | Handles graded relevance. | You must label each chunk with a grade, not just yes or no. | Established |
| (added 2026-11, deepening) Ragas `FactualCorrectness` / `AnswerCorrectness` ([page](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/)) | Correctness and completeness against a `reference`, without hand-written judge prompts. | Several LLM calls per question. `AnswerCorrectness` also needs embeddings. Needs a good `reference`. | Emerging |
| (added 2026-11, deepening) Hand-rolled correct / complete / relevant yes/no questions | You see exactly what is asked and counted. | You write and validate the prompts yourself. | Emerging |
| (added 2026-11, deepening) NLI checker such as HHEM-2.1-Open ([card](https://huggingface.co/vectara/hallucination_evaluation_model)) | A claim check with no large LLM call; score 0 to 1; Apache-2.0. | You choose the threshold; loads remote code; we did not run it. | Emerging |
| (added 2026-11, deepening) Langfuse online evaluation and datasets ([overview](https://langfuse.com/docs/evaluation/overview)) | Live judges on production traces, user feedback, versioned datasets. | A hosted or self-run service to adopt. Sampling setting not verified. | Emerging |
| (added 2026-11, deepening) Wilson interval, bootstrap, McNemar | Honest uncertainty and a fair two-version comparison. | Need enough questions; assume independence unless you cluster. | Established |

**When not to use what this lesson teaches**

- **Do not use an LLM grader when a code check can answer the question.** Retrieval quality against chunk-ID labels needs no model. Use the model only for the part code cannot do. This follows from Anthropic's "automate when possible" principle and the code-graded formats among its example evals. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Do not use MRR alone when a question needs several chunks.** It considers only the first relevant result. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))
- **Do not use synthetic questions unreviewed.** Use generation only to propose extra questions, then review each one. (Team advice, in line with the Ragas page's own instruction to review. [Ragas testset](https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/))
- **Do not treat a groundedness score as proof the answer is right.** It only says the answer matches what was retrieved.
- **(added 2026-11, deepening) Do not use `AnswerRelevancy` as a check on facts.** The Ragas page says it does not evaluate factual accuracy.
- **(added 2026-11, deepening) Do not use the normal interval for a small pass rate.** It can run past 1. Use Wilson or a bootstrap.
- **(added 2026-11, deepening) Do not claim "version B is better" from a raw score difference.** Run a paired test on the same questions.
- **(added 2026-11, deepening) Do not combine citations with structured outputs.** The API returns a 400 error.
- **(added 2026-11, deepening) Do not tune on the whole golden set and call the result held-out.**

---

## 8. Common mistakes

**1. Reporting one combined score**

- *How to spot it:* the report has a single "RAG quality" number, and you cannot say whether a failure came from retrieval or from the answer.
- *How to fix it:* report retrieval measures (Recall@K, MRR) on their own lines and groundedness on its own line. (Team advice, not from the docs.)

**2. Reading high groundedness as "the answers are correct"**

- *How to spot it:* groundedness is high but Recall@K is low, and answers that you read by hand are wrong.
- *How to fix it:* always read the two numbers together. A grounded answer built on the wrong chunk is still wrong. (Team advice, not from the docs.)

**3. Mixing up precision and recall**

- *How to spot it:* the code divides by K in both functions, or by the number of relevant chunks in both.
- *How to fix it:* precision divides by K. Recall divides by the total number of relevant items. Test with the pastry example: it must give 0.5 and 0.667. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

**4. Ranks that start at 0**

- *How to spot it:* a `ZeroDivisionError` in the reciprocal rank, or an RR above 1.
- *How to fix it:* rank 1 is the first result. Use `enumerate(retrieved, start=1)`. RR is 1 ÷ rank of the first relevant item, and all these measures stay between 0 and 1. ([Weaviate metrics](https://weaviate.io/blog/retrieval-evaluation-metrics))

**5. Scoring unanswerable questions for recall**

- *How to spot it:* a `ZeroDivisionError` in `recall_at_k`, because the question has no relevant chunks.
- *How to fix it:* leave questions with `answerable: false` out of the retrieval scores and report them separately as "refused n of m". Keep them in the dataset: nonexistent input data is an edge case the guide asks for. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**6. Stale labels after a chunking change**

- *How to spot it:* every retrieval score drops sharply right after you changed chunk size, even on questions the pipeline clearly answers well.
- *How to fix it:* chunk IDs shifted. Re-label the dataset, and write the chunking settings next to every result. (Team advice, not from the docs.)

**7. The same model writes and grades**

- *How to spot it:* the answer model ID and `GRADER_MODEL` are the same string.
- *How to fix it:* grade with a different model than the one that generated the output. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**8. Trusting the grader without checking it**

- *How to spot it:* the report has a groundedness number but no line saying how often the grader agreed with a human.
- *How to fix it:* spot-check 10 grader verdicts by hand and report the agreement. 10 verdicts is a quick smoke test; a real judge validation uses 30 to 50 pairs with kappa and the false-pass rate (section 3.12). Run the grader twice on a sample and report disagreement. (Team advice, not from the docs.)

**9. Grading against the whole corpus, or against the model's own knowledge**

- *How to spot it:* the grader says "yes" to a claim that is true but appears in none of the retrieved chunks.
- *How to fix it:* pass only the chunks retrieved for that question, and keep "Use only the text" in the prompt. Faithfulness is defined against the retrieved context. ([Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/))

**10. A grader reply the code cannot parse**

- *How to spot it:* almost every claim is marked unsupported. Print a few raw replies: the grader wrote a sentence instead of one word.
- *How to fix it:* keep the "Output only ..." instruction from the docs pattern, and print raw verdicts while you develop. ([Anthropic develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))

**11. Percentages with no counts, on a tiny dataset**

- *How to spot it:* a report says "recall improved from 84% to 88%" on 25 questions. That is one question.
- *How to fix it:* report counts next to percentages and do not claim small differences are real. (Team advice, not from the docs.)

**12. Renaming dataset fields**

- *How to spot it:* a `KeyError` in 8.7 or 8.8 when they read your file.
- *How to fix it:* fix the field names now and do not change them. (Team advice, not from the docs.)

**13. Using the legacy Ragas classes in new code**

- *How to spot it:* imports such as `LLMContextPrecisionWithReference`, or a deprecation warning.
- *How to fix it:* use the `collections` API, which the docs recommend for new projects. ([Ragas context precision](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/))

**14. (added 2026-11, deepening) Reporting a score with no interval**

- *How to spot it:* the report says "88%" and nothing else. Or the normal interval runs above 1.0.
- *How to fix it:* report counts and a Wilson interval (for example 22/25, about 0.70 to 0.96, our arithmetic). Use a bootstrap for per-question scores. ([statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html))

**15. (added 2026-11, deepening) Declaring a winner without a paired test**

- *How to spot it:* "B beat A by 6 questions" with no test. Count the discordant questions: 7 to 1 gave p about 0.070 (our arithmetic), not significant at 0.05.
- *How to fix it:* build the 2x2 table on the same questions and run an exact McNemar test. Write down your cell order, because the docs do not state it. ([statsmodels mcnemar](https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html))

**16. (added 2026-11, deepening) Treating questions from one document as independent**

- *How to spot it:* many questions share a source, and the interval looks suspiciously narrow.
- *How to fix it:* bootstrap by document, or state the limitation. Clustered errors can be over three times as large as naive ones. ([Anthropic statistics](https://www.anthropic.com/research/statistical-approach-to-model-evals))

**17. (added 2026-11, deepening) A judge that was never validated, or only checked on raw agreement**

- *How to spot it:* no kappa and no false-pass rate in the report. Or agreement is high only because almost every label is "supported".
- *How to fix it:* hand-label 30 to 50 pairs, report agreement, kappa and the false-pass rate, and re-run when the judge model or prompt changes. (Team advice; kappa from [scikit-learn](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html).)

**18. (added 2026-11, deepening) Splitting claims with `split(".")`**

- *How to spot it:* a claim such as "New employees get 2" or a count that is far off the number of facts in the answer.
- *How to fix it:* use an LLM splitter with fixed settings, or Ragas, and record the settings (`atomicity`, `coverage`). Two settings can give different scores for the same answer. ([Ragas factual correctness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/))

**19. (added 2026-11, deepening) Assuming a citation proves the claim**

- *How to spot it:* a high citation count, but a hand check finds `cited_text` that does not support the claim.
- *How to fix it:* the API guarantees valid pointers, not support. Run the per-pair check and report citation precision and recall. ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations))

**20. (added 2026-11, deepening) Refusals dividing by zero, or counted as groundedness failures**

- *How to spot it:* a `ZeroDivisionError` on an empty claim list, or groundedness drops when you add unanswerable questions.
- *How to fix it:* exclude refusals from the groundedness denominator and report refusal precision and recall separately (section 3.15).

**21. (added 2026-11, deepening) Golden questions leaking into the corpus or the prompt**

- *How to spot it:* a score that is too good, and a golden question found verbatim in an indexed chunk or in the prompt text.
- *How to fix it:* keep the golden set outside the indexed corpus and the prompt, keep a held-out split, and store a dataset version string with each number. (Team advice, not from the docs.)

**22. (added 2026-11, deepening) Turning on citations together with structured outputs**

- *How to spot it:* a 400 error when `output_config.format` (or the deprecated `output_format`) is sent with citations enabled.
- *How to fix it:* choose one. Ask for plain cited text, then parse it. ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations))

**23. (added 2026-11, deepening) Top-level `await` in a Ragas script**

- *How to spot it:* `SyntaxError: 'await' outside function` when you run the docs' Ragas example as a script.
- *How to fix it:* wrap it in `async def main()` and call `asyncio.run(main())`, or use the synchronous `scorer.score(...)`.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A question has three relevant chunks. Your retriever returns five chunks, and the relevant ones are at ranks 2 and 5. Work out Precision@5, Recall@5 and the reciprocal rank, showing the division for each. Then say which of the three would change if the two relevant chunks moved to ranks 1 and 2, and why the other two would not.
2. Your pipeline scores 0.95 on groundedness, and a colleague says "so 95% of our answers are correct". Explain what the number does and does not tell you, give one concrete way an answer can be fully grounded and still wrong, and say which other number you would look at.
3. Describe your golden dataset to someone who will reuse it in 8.7: what each field holds, why you label by chunk ID, what happens to the labels when chunking changes, why some questions have no answer in the corpus, and why you report counts next to percentages.
4. (added 2026-11, deepening) Your pipeline passed 22 of 25 questions. A colleague's new version passed 24 of 25 and they say it is better. Explain what you would compute, what a Wilson interval tells you that "88%" does not, and what the discordant questions are and why only they matter for a McNemar test.
5. (added 2026-11, deepening) You built an LLM groundedness judge. Describe how you would validate it: how many labelled pairs, which three numbers you report, why raw agreement can mislead, and why the false-pass rate gets its own line.
6. (added 2026-11, deepening) The answer cites three passages. Explain what the Citations API guarantees about them and what it does not, how you would compute citation precision and citation recall, and how you would score a refusal on an unanswerable question without breaking the groundedness average.
7. (added 2026-11, deepening) You will seed the golden set from production logs and monitor it weekly. Describe how you stratify it, keep a held-out split, guard against leakage and personal data, and decide when a weekly drop is an alert.

---

## 10. Sources

All URLs are taken from this topic's `resources.md`.

- Anthropic: Create strong empirical evaluations — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (the last part of this page was not read)
- Weaviate: Retrieval evaluation metrics — https://weaviate.io/blog/retrieval-evaluation-metrics
- Ragas: available metrics — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/
- Ragas: Faithfulness — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/
- Ragas: Context Recall — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_recall/
- Ragas: Context Precision — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/
- Ragas: Generate a synthetic test set — https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/
- Anthropic: Introducing Contextual Retrieval — https://www.anthropic.com/news/contextual-retrieval
- Anthropic: Citations — https://platform.claude.com/docs/en/build-with-claude/citations (sections read on 2026-11-27: document types, response shape, structured outputs incompatibility, and structured data with citations; the SDK's Python attribute names were not confirmed)
- Anthropic: models overview — https://platform.claude.com/docs/en/about-claude/models/overview
- Ragas on PyPI — https://pypi.org/project/ragas/
- (added 2026-11, deepening) Anthropic: A statistical approach to model evals — https://www.anthropic.com/research/statistical-approach-to-model-evals
- (added 2026-11, deepening) Ragas: Factual Correctness — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/
- (added 2026-11, deepening) Ragas: Answer Correctness — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_correctness/
- (added 2026-11, deepening) Ragas: Answer Relevancy — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_relevance/
- (added 2026-11, deepening) Ragas: NVIDIA metrics — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/nvidia_metrics/
- (added 2026-11, deepening) Ragas: Noise Sensitivity — https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/noise_sensitivity/
- (added 2026-11, deepening) Ragas: LLM adapters — https://docs.ragas.io/en/latest/howtos/llm-adapters/
- (added 2026-11, deepening) Ragas: customize models — https://docs.ragas.io/en/stable/howtos/customizations/customize_models/
- (added 2026-11, deepening) Anthropic: Search results — https://platform.claude.com/docs/en/build-with-claude/search-results
- (added 2026-11, deepening) statsmodels proportion_confint — https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
- (added 2026-11, deepening) statsmodels mcnemar — https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html
- (added 2026-11, deepening) scipy.stats.bootstrap — https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html
- (added 2026-11, deepening) scikit-learn cohen_kappa_score — https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html
- (added 2026-11, deepening) MT-Bench paper — https://arxiv.org/abs/2306.05685
- (added 2026-11, deepening) ALCE benchmark — https://arxiv.org/abs/2305.14627
- (added 2026-11, deepening) Vectara HHEM-2.1-Open model card — https://huggingface.co/vectara/hallucination_evaluation_model
- (added 2026-11, deepening) Langfuse: Evaluation overview — https://langfuse.com/docs/evaluation/overview
- (added 2026-11, deepening) Langfuse: LLM-as-a-judge — https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge
- (added 2026-11, deepening) Langfuse: Datasets — https://langfuse.com/docs/evaluation/experiments/datasets

The pages were read as processed summaries, not word for word.

**Not verified — check in the lab before relying on it**

- None of the code in this lesson has been run.
- The retrieval scorer was written from formulas, not adapted from source code. Check it against the examples in sections 3.4, 3.5 and 5.
- The yes/no grader is an adaptation of a 1 to 5 tone grader. The docs do not show a groundedness grader.
- Whether Ragas can use a Claude model as the judge: partly resolved. The Ragas adapters page shows `provider="anthropic"`, but with an old model ID. Our version with `claude-sonnet-5-5` was not run.
- The column names of a Ragas-generated test set were not confirmed (the page shows them only as an image).
- The Citations response field names are now given in section 3.14 from the docs. The Python attribute names on SDK response objects were not confirmed.
- Whether the grader model accepts a low temperature setting was not checked. Check current parameter support before you set one.
- No official guidance was found on how many questions a golden dataset needs. The 15 to 30 figure is our advice.
- The chunk IDs (`c3`, `c7`) in this lesson are generic placeholders. The lab uses the real Northwind IDs.

**Not verified (added 2026-11, deepening)**

- The Anthropic develop-tests "Tips for LLM-based grading" section and its Python grader sample were not readable.
- No official definition of citation precision or recall, no drift procedure, and no official guidance on golden-set stratification or leakage. Those parts are team advice and are labelled so.
- Ragas `AnswerCorrectness` default weights and exact combination; how Ragas scores refusals; how `AnswerRelevancy` scores noncommittal answers.
- The McNemar 2x2 cell layout (the docs do not state it) and the MT-Bench mitigations (abstract only).
- The HHEM sample was not run.
- The Langfuse sampling setting, and the full `create_dataset_item` signature.
- The Langfuse SDK call or API that writes a score to a trace, its required fields, and the Langfuse CI/CD experiments page (not opened). The feedback and CI gate sketches in section 6 are vendor-neutral designs of ours.
- Ragas with local embeddings (no page opened).
- The Part 4 paired-bootstrap call, the Part 6 splitter and all new code samples have not been run.
- The retrieval-only and statistics routes need no API key. Parts 3, 6 and the Claude-judge Ragas example call a model and have a small cost.
