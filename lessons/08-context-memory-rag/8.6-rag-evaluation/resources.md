# Resource brief: 8.6 RAG evaluation

Outcome: build a golden dataset for your pipeline and report retrieval quality and answer groundedness as numbers you measured. Prerequisite: 8.5. JD: P3, R6. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, not verbatim pages. Where a tool refused to quote long code, I say so and give only the lines it showed. The Anthropic develop-tests page was cut off (last 51,306 of 151,306 characters unread). The TOPICS.md "Notes for the content team" names 8.7 and 8.8 as reusing the 8.6 dataset (so the dataset file format must be stable and documented), and the general note applies: any model call has a small cost, so say so at the top of the lab and offer a no-model route. No 8.5 lesson.md existed, so names follow the TOPICS.md row only (8.5: "RAG pipeline: chunking, retrieval, answering with citations").

## 1. Key facts

1. Anthropic's eval design principles: be task-specific (mirror the real task distribution and include edge cases: irrelevant or nonexistent input data, overly long inputs, ambiguous cases where humans might disagree); automate when possible; "Prioritize volume over quality" (many automatically graded questions with slightly lower signal beat a few hand-graded ones). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
2. The guide's example evals include exact match, cosine similarity (SBERT) and ROUGE-L; the guide lists automated grading formats: multiple-choice, string match, code-graded and LLM-graded. It sets automated grading against "human hand-graded evals" in its volume-over-quality principle (hand-graded is not a named format and has no example); its LLM-based examples are a Likert scale (1-5) and binary classification (yes/no). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
3. The page recommends grading with a different model than the one that generated the output (exact code comment on the page: "Generally best practice to evaluate with a different model from the one used to generate the evaluated output"). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
4. Success criteria should be specific, measurable, achievable and relevant; most use cases need multidimensional evaluation. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
5. Precision@K = relevant items in top K divided by K. Not rank-aware. The page's donut/muffin/scone example (relevant {donut, muffin, scone}) shows only pytrec_eval code output, not worked arithmetic: `P_4` = 0.5. (My own check: 2 relevant in top 4, 2/4 = 0.5.) https://weaviate.io/blog/retrieval-evaluation-metrics
6. Recall@K = relevant items in top K divided by total relevant items. Same example's pytrec_eval output: `recall_4` = 0.6667 (code output; my check: 2 of 3 relevant retrieved). Not rank-aware. https://weaviate.io/blog/retrieval-evaluation-metrics
7. MRR (Mean Reciprocal Rank): RR = 1 / (rank of first relevant item), averaged over queries; considers only the first relevant result. Use when only the first relevant result matters. https://weaviate.io/blog/retrieval-evaluation-metrics
8. MAP@K averages precision at each relevant position. The page's MAP example is a different case from donut/muffin/scone (relevant = donut and muffin only) and shows `map_cut_4` = 0.8333 as pytrec_eval output; the arithmetic (1/1 + 2/3)/2 is my check, not on the page. NDCG@K = DCG@K / IDCG@K with DCG = sum of rel_i / log2(i+1) (formulas on the page); its example uses another query ("goes well with jam") with `ndcg_cut_4` = 0.4672 as code output; the DCG/IDCG numbers are my check. Use NDCG when relevance is graded, not yes/no. The page does not say what RR is when nothing is relevant. The page notes MRR is not available in `pytrec_eval`. MRR, MAP, NDCG are rank-aware. All these metrics range 0 to 1, higher is better. https://weaviate.io/blog/retrieval-evaluation-metrics
9. Anthropic's Contextual Retrieval article measures retrieval as "1 minus recall@20": the share of relevant documents NOT retrieved in the top 20 chunks. Baseline failure rate 5.7%; contextual embeddings 3.7% (35% reduction); plus contextual BM25 2.9% (49%); plus Cohere reranking 1.9% (67%). Data spanned codebases, fiction, ArXiv and science papers; headline graphs used Gemini Text 004 embeddings and top 20 chunks; it also tested 5 and 10 chunks. https://www.anthropic.com/news/contextual-retrieval
10. Ragas lists four RAG metrics: Context Precision, Context Recall, Faithfulness, Response Relevancy. Each is "a paradigm designed to evaluate a particular aspect of the application". https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/
11. Ragas Faithfulness "measures how factually consistent a `response` is with the `retrieved context`." Score 0 to 1, higher is better. Formula: response claims supported by the retrieved context divided by total claims in the response. This is the "grounded in retrieved text" measure. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/
12. Ragas Faithfulness API: `from ragas.metrics.collections import Faithfulness`, `from ragas.llms import llm_factory`; `scorer = Faithfulness(llm=llm)`; `await scorer.ascore(user_input=..., response=..., retrieved_contexts=...)`; result is read as `result.value`. The page says for synchronous code call `.score()` instead of `.ascore()`, without `await`. The docs example uses `llm_factory("gpt-4o-mini", client=client)` (an OpenAI model). https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/
13. Ragas Context Recall: "measures how many of the relevant documents (or pieces of information) were successfully retrieved." LLM variant formula: reference claims supported by the retrieved context divided by total reference claims. It needs a `reference` string (a proxy for `reference_contexts`, which are time-consuming to annotate). Non-LLM variant needs `reference_contexts`; ID-based variant needs `reference_context_ids`. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_recall/
14. Ragas Context Precision: "evaluates the retriever's ability to rank relevant chunks higher than irrelevant ones". Context Precision@K = sum over k=1..K of (Precision@k x v_k) divided by relevant items in the top K; v_k is 0 or 1 relevance at rank k; K is the number of chunks in `retrieved_contexts`. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/
15. Ragas Context Precision variants: `ContextPrecision` (with reference), `ContextUtilization` (compares contexts to the generated `response`, no reference), legacy `LLMContextPrecisionWithReference` and `LLMContextPrecisionWithoutReference`, `NonLLMContextPrecisionWithReference` (needs `rapidfuzz`), `IDBasedContextPrecision` (share of `retrieved_context_ids` found in `reference_context_ids`). The legacy API "will be deprecated in version 0.4 and removed in 1.0"; the collections API is recommended for new projects. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/
16. Ragas offers an ID-based precision metric, `IDBasedContextPrecision`, that compares `retrieved_context_ids` with `reference_context_ids` "without comparing the actual content" (Ragas context precision page). The page does not say whether a model is called; that our own scorer needs no model is our design, not a Ragas statement. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/
17. Ragas synthetic test-set generation: `TestsetGenerator(llm=..., embedding_model=..., knowledge_graph=kg)`, `generator.generate(testset_size=10, query_distribution=...)`, shortcut `generate_with_langchain_docs(docs, testset_size=10)`, output via `testset.to_pandas()`. Default query mix: `SingleHopSpecificQuerySynthesizer` 0.5, `MultiHopAbstractQuerySynthesizer` 0.25, `MultiHopSpecificQuerySynthesizer` 0.25. https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/
18. The Ragas test-set page says synthetic generation "can be confusing and hard", tells you to review the generated queries and pick which to keep, and its Azure example reads `azure_configs` after defining `azure_config` (fails as written). The output columns are shown only as an image, so field names were not confirmed there. https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/
19. Anthropic Citations: "Ground Claude's responses in your source documents. Citations return the exact passages that support each claim." All active models support it. Useful to check which cited passage backs each claim. https://platform.claude.com/docs/en/build-with-claude/citations
20. Anthropic's Likert grader pattern: send the model output in a prompt, instruct "Output only the number", call `client.messages.create(model=..., max_tokens=1024, messages=[{"role": "user", "content": ...}])`, parse `int(...)` from the first text block. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

## 2. Setup facts

- Anthropic Python package `anthropic` (PyPI): requires Python >=3.10; latest 2.14.0 (Nov 24, 2026). https://pypi.org/project/anthropic/
- Anthropic SDK and key: used for the LLM grader and the 8.5 pipeline. Environment variable `ANTHROPIC_API_KEY` (shown in the Citations cURL example as `-H "x-api-key: $ANTHROPIC_API_KEY"`). https://platform.claude.com/docs/en/build-with-claude/citations
- Current Claude API model IDs: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. Prices per MTok input/output: Fable 5.2 $8/$40, Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 from $0.10/$0.50. Haiku 5.5 is described for "high-volume, latency-sensitive tasks such as classification, extraction, and routing". https://platform.claude.com/docs/en/about-claude/models/overview
- Cost: a golden-dataset run makes one grader call per answer (plus the answer calls). Small cost; no free tier was verified. A hand-computed retrieval-only route (facts 5-8, 16) needs no model or key.
- Ragas (optional library): `pip install ragas`; latest 0.4.4, Python >=3.9. https://pypi.org/project/ragas/
- Ragas doc examples use OpenAI (`AsyncOpenAI`, `llm_factory("gpt-4o-mini", client=client)`), so they need an OpenAI key unless you pass another client; the metric pages I opened did not show a Claude-based setup. A separate Ragas page does (see section 9, fact D1). https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/
- Retrieval metrics (Precision@K, Recall@K, MRR) need only plain Python and a labelled dataset; no install.
- Embedding and vector store setup comes from 8.3 and 8.4 (not repeated here).

## 3. Reference code

### A. LLM grader (Anthropic develop-tests page)
Source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

```python
def evaluate_likert(model_output, target_tone):
    tone_prompt = f"""Rate this customer service response on a scale of 1-5 for being {target_tone}:
    <response>{model_output}</response>
    1: Not at all {target_tone}
    5: Perfectly {target_tone}
    Output only the number."""

    # Generally best practice to evaluate with a different model from the one used to generate the evaluated output
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": tone_prompt}],
    )
    return int(next(block.text for block in response.content if block.type == "text").strip())
```

Changes: Unchanged (as shown by the tool; `client` is assumed to be an `anthropic.Anthropic()` instance defined earlier, not shown). Lesson writers will adapt it to a groundedness yes/no grader; that adaptation is not from the docs.

### B. Ragas Faithfulness
Source: https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/

```python
from openai import AsyncOpenAI
from ragas.llms import llm_factory
from ragas.metrics.collections import Faithfulness

# Setup LLM
client = AsyncOpenAI()
llm = llm_factory("gpt-4o-mini", client=client)

# Create metric
scorer = Faithfulness(llm=llm)

# Evaluate
result = await scorer.ascore(
    user_input="When was the first super bowl?",
    response="The first superbowl was held on Jan 15, 1967",
    retrieved_contexts=[
        "<context string: the page's long AFL-NFL World Championship Game sentence>"
    ],
)
print(f"Faithfulness Score: {result.value}")
```

Changes: the long context string is replaced by a placeholder (the fetch tool would not reproduce it). Everything else as the page shows. The page's output is `Faithfulness Score: 1.0`. Note: top-level `await` only works in a notebook or inside an `async def` function (run with `asyncio.run`); in a plain script use the sync `scorer.score(...)`, which the page mentions. Needs an OpenAI key.

## 4. Versions (as of 2026-11-25)

- `ragas` 0.4.4, released Nov 14, 2026, Python >=3.9. https://pypi.org/project/ragas/
- Ragas legacy context-precision classes slated for deprecation in 0.4, removal in 1.0; collections API recommended. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/
- Claude model IDs: see section 2. https://platform.claude.com/docs/en/about-claude/models/overview
- Anthropic API version header shown in the Citations cURL example: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/citations
- `anthropic` Python SDK: latest 2.14.0, released Nov 24, 2026; requires Python >=3.10 (checked 2026-11-26). https://pypi.org/project/anthropic/

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Anthropic: Create strong empirical evaluations | https://platform.claude.com/docs/en/test-and-evaluate/develop-tests | Eval design principles, grading methods, LLM grader code | 8.5, 2.1 | 25 min | Essential |
| Weaviate: Retrieval evaluation metrics | https://weaviate.io/blog/retrieval-evaluation-metrics | Precision@K, Recall@K, MRR, MAP, NDCG with worked examples | basic Python | 25 min | Essential |
| Ragas: Faithfulness | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/ | Claim-based groundedness definition, formula, API | 8.5 | 15 min | Essential |
| Ragas: Context Recall and Context Precision | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_recall/ and https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/context_precision/ | Retrieval metrics defined with LLM, non-LLM and ID-based variants | 8.4 | 20 min | Optional |
| Anthropic: Introducing Contextual Retrieval | https://www.anthropic.com/news/contextual-retrieval | A real recall@20 failure-rate evaluation and its reported numbers | 8.4 | 20 min | Optional |
| Ragas: Generate a synthetic test set | https://docs.ragas.io/en/stable/getstarted/rag_testset_generation/ | Automated question generation and its caveats | Python | 20 min | Optional |
| (added 2026-11, deepening) Anthropic: A statistical approach to model evals | https://www.anthropic.com/research/statistical-approach-to-model-evals | SEM, 95% CI, clustered SE, paired differences, power | basic statistics | 20 min | Essential |
| (added 2026-11, deepening) Ragas: Factual Correctness and Answer Correctness | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/ | Claim and NLI based correctness with mode, atomicity, coverage | 8.6 core | 15 min | Optional |
| (added 2026-11, deepening) Anthropic: Search results (citations) | https://platform.claude.com/docs/en/build-with-claude/search-results | search_result blocks and search_result_location citations | 8.5 | 15 min | Essential |
| (added 2026-11, deepening) Langfuse: Evaluation overview and LLM-as-a-judge | https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge | Online evaluation, live judges, judge validation with kappa | basic tracing | 20 min | Optional |
| (added 2026-11, deepening) statsmodels: proportion_confint | https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html | Confidence intervals for pass rates; `method="wilson"` etc. | basic statistics | 10 min | Essential |
| (added 2026-11, deepening) statsmodels: mcnemar | https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html | Paired test on two systems' right/wrong counts; `exact`, `correction` | proportion intervals | 10 min | Essential |
| (added 2026-11, deepening) scipy.stats.bootstrap | https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html | Bootstrap intervals, `paired=True`, methods | basic statistics | 10 min | Optional |
| (added 2026-11, deepening) scikit-learn: cohen_kappa_score | https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html | Judge-vs-human agreement beyond chance | 8.6 core | 10 min | Essential |
| (added 2026-11, deepening) MT-Bench paper (abstract) | https://arxiv.org/abs/2306.05685 | Named LLM-judge biases and agreement with humans (abstract only) | none | 5 min | Optional |
| (added 2026-11, deepening) ALCE paper (abstract) | https://arxiv.org/abs/2305.14627 | Benchmark for cited generation: fluency, correctness, citation quality (abstract only) | 8.5 | 5 min | Optional |
| (added 2026-11, deepening) Vectara HHEM-2.1-Open model card | https://huggingface.co/vectara/hallucination_evaluation_model | NLI-style (premise, hypothesis) support scorer, `predict` usage | Python, transformers | 15 min | Optional |
| (added 2026-11, deepening) Langfuse: Datasets | https://langfuse.com/docs/evaluation/experiments/datasets | `create_dataset`, items, `source_trace_id`, versions, `run_experiment` | basic tracing | 20 min | Optional |
| (added 2026-11, deepening) Langfuse: Evaluation overview | https://langfuse.com/docs/evaluation/overview | Online vs offline evaluation; list of Langfuse evaluation tools | none | 10 min | Optional |
| (added 2026-11, deepening) Ragas: LLM adapters | https://docs.ragas.io/en/latest/howtos/llm-adapters/ | Instructor and LiteLLM adapters; Anthropic example with `provider="anthropic"` | Ragas basics | 15 min | Optional |
| (added 2026-11, deepening) Ragas: Customize models | https://docs.ragas.io/en/stable/howtos/customizations/customize_models/ | Provider support, `litellm.completion`, `embedding_factory` | Ragas basics | 15 min | Optional |
| (added 2026-11, deepening) Ragas: Answer Correctness | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_correctness/ | Factual F1 plus semantic similarity against a reference | 8.6 core | 10 min | Optional |
| (added 2026-11, deepening) Ragas: Answer Relevancy | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_relevance/ | Generated-questions cosine score, `strictness` | 8.6 core | 10 min | Optional |
| (added 2026-11, deepening) Ragas: NVIDIA metrics | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/nvidia_metrics/ | Answer Accuracy, Context Relevance, Response Groundedness (judge ratings) | 8.6 core | 10 min | Optional |
| (added 2026-11, deepening) Ragas: Noise Sensitivity | https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/noise_sensitivity/ | Share of incorrect claims given relevant or irrelevant contexts | 8.6 core | 10 min | Optional |

## 6. Maturity

Retrieval metrics (precision, recall, MRR, NDCG) and building a labelled test set: Established (standard information-retrieval practice, documented by Anthropic's eval guide and Weaviate). LLM-judged groundedness (Faithfulness-style claim checking) and synthetic test-set generation: Emerging. The Ragas API is changing (legacy classes deprecated, new `collections` module, version 0.4.x), and the test-set page itself calls generation "confusing and hard". This label is my reading, not a stated rating.

## 7. Team advice, not from the docs

- Hand-write the first 15-30 questions over the 8.5 synthetic corpus. Include some with no answer in the corpus (the expected result is a refusal) and some needing two chunks. Use synthetic generation only to propose extra questions, then review each.
- Store the dataset as one JSON or JSONL file with fixed fields (for example `id`, `question`, `reference_answer`, `relevant_chunk_ids`, `answerable`), versioned with the code. 8.7 and 8.8 reuse it, so do not rename fields later.
- Label relevance by chunk ID, not by text, and re-label when chunking changes (chunk IDs shift). Note the 8.5 chunking settings next to each result.
- Report retrieval measures (Recall@K, MRR) separately from groundedness. A bad answer with good retrieval and a bad answer with bad retrieval need different fixes.
- Groundedness is not correctness: an answer can be grounded in the retrieved text and still wrong if retrieval fetched the wrong chunk. Report both numbers.
- Hand-roll the groundedness grader first (split answer into claims, ask a different model per claim "supported by this text, yes or no", count) so learners see the formula; offer Ragas as an optional comparison. Spot-check 10 grader verdicts by hand and report agreement.
- The grader is itself a model: set temperature low if supported, run twice on a sample, and report disagreement. Check current parameter support for the model chosen before teaching.
- With 20-30 questions, one question moves a score by 3-5 points; report counts (for example 22/25) next to percentages, and do not claim small differences are real.
- Cost and no-key route: the retrieval half is free; for the grader half a tiny model such as `claude-haiku-5-5` is cheaper (price in section 2), but check it is a good enough grader against your hand checks.
- Provide a fallback starter: a ready 8.5 pipeline output file (questions, retrieved chunk IDs, answers) so the learner can do 8.6 if their own 8.5 is broken.

## 8. Could not verify

- The Faithfulness sample's long context string (tool would not reproduce it; replaced by a placeholder).
- RR value when no relevant item is retrieved: the Weaviate page does not say.
- Whether Ragas can run with a Claude model as the judge: partly resolved on 2026-11-27, see section 9 fact D1 (the llm-adapters page shows `provider="anthropic"`, but with an old model ID and not run by me).
- Ragas test-set output column names (shown only as an image).
- Last 51,306 characters of the Anthropic develop-tests page.
- `anthropic` SDK attribute names for Citations objects (not confirmed). The Citations response field names were verified in the deepening on 2026-11-27 (see section 9E, D-E1 to D-E5); the earlier "header and intro only" limit no longer applies.
- Any official guidance on how many questions a golden dataset needs; none found.

---

### Could not verify (added 2026-11, deepening)

- Anthropic develop-tests "Tips for LLM-based grading" section and the Python grader sample: not in the parts of the page I could read.
- Any official definition of citation precision/recall, a drift procedure, golden-set stratification or leakage guidance.
- Ragas Claude example uses an old model ID and was not run; Ragas embeddings without OpenAI not verified.
- McNemar 2x2 cell layout and the MT-Bench mitigations (abstract only).
- HHEM full code sample (tool would not reproduce it); the HHEM code was not run by me.
- Langfuse sampling setting; Ragas scoring of refusals.

## 9. Deepening additions (added 2026-11, deepening)

Source reading note: pages below were read via WebFetch on 2026-11-27 (processed summaries, not verbatim). Items that are my own arithmetic or advice are marked "my check" and are not page statements.

### 9A. Answer correctness, relevancy, completeness (added 2026-11, deepening)

D-A1. Ragas `AnswerCorrectness` (`from ragas.metrics.collections import AnswerCorrectness`) scores a response against a `reference`, 0 to 1. It has a factual part and a semantic-similarity part combined "using a weighted scheme"; weights are adjustable via a `weights` parameter, defaults not stated on the page. Required inputs: `user_input`, `response`, `reference`; it also needs an embeddings model. The page is internally inconsistent (weighted average vs "sum"), so do not teach the exact combination without running it. Factual part: F1 = TP / (TP + 0.5 x (FP + FN)), where TP = statements in both, FP = only in the answer, FN = only in the reference. Example output on the page: `0.95`. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_correctness/
D-A2. Ragas `FactualCorrectness`: an LLM splits response and reference into claims, then natural language inference (NLI) decides overlap; reported as precision, recall or F1. Parameters: `mode` = `"f1"` (default), `"precision"` (share of response claims supported by the reference), `"recall"` (share of reference claims covered by the response); `atomicity` (how finely sentences are split); `coverage` (how many details claims keep). Page example: response "The Eiffel Tower is located in Paris." vs reference "...Paris. It has a height of 1000ft." gives `0.67` in f1 mode and `1.0` with `mode="precision"`. Mapping to RAG words (my reading, not stated): precision mode = "nothing wrong added", recall mode = "completeness". https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/
D-A3. Ragas `AnswerRelevancy` (collections API; legacy name `ResponseRelevancy`, "deprecated in 0.4 and removed in 1.0"): an LLM generates N artificial questions from the response (default 3, set by `strictness`), then the score is the mean cosine similarity between each question's embedding and the user input's embedding. Needs `user_input`, `response`, an LLM and an embeddings model. It "doesn't evaluate factual accuracy" and penalises incomplete or padded answers. Scores usually 0 to 1 but cosine can go from -1 to 1. Page output: `0.9165088378587264`. The page does not say how noncommittal answers are scored. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_relevance/
D-A4. Ragas NVIDIA-style metrics: `Answer Accuracy` (response vs reference; judges rate 0, 2 or 4, converted to 0-1 and averaged, two judge prompts), `Context Relevance` (retrieved contexts vs input; judges rate 0, 1, 2, normalised), `Response Groundedness` (response supported by retrieved contexts; judges rate 0, 1, 2, normalised). https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/nvidia_metrics/
D-A5. Ragas `NoiseSensitivity`: "how often a system gives incorrect responses when it uses relevant or irrelevant retrieved documents"; 0 to 1, lower is better; formula (relevant mode) = incorrect claims in the response / total claims in the response; `mode="irrelevant"` switches the check. The page does not say how refusals or "I don't know" answers are handled. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/noise_sensitivity/
D-A6. Scoring refusals: no source opened says how Ragas scores a refusal. Anthropic's eval guide says to include edge cases such as irrelevant or nonexistent input data (already fact 1), which is the basis for including unanswerable questions; the scoring rule below is team advice (section 10), not documented.

### 9B. Statistical rigour (added 2026-11, deepening)

D-B1. Anthropic's statistics article: report the standard error of the mean (SEM) with each eval score; "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 x SEM from the mean score." Variance of the eval score = SEM squared. https://www.anthropic.com/research/statistical-approach-to-model-evals
D-B2. Same article: when questions share a source (for example one passage), cluster the standard errors on the unit of randomisation; clustered errors on popular evals can be "over three times as large as naive standard errors". The page does not give the formula (it points to arXiv:2411.00640). https://www.anthropic.com/research/statistical-approach-to-model-evals
D-B3. Same article: compare two systems with a paired-differences analysis on the shared question list, which removes question-difficulty variance; the standard error of the mean difference shrinks as the correlation between the two systems' per-question scores rises (reported 0.3 to 0.7 for frontier models on popular evals). Resampling answers per question reduces within-question variance. Power analysis links number of observations, power, false-positive rate and effect size; the page gives no sample-size formula. https://www.anthropic.com/research/statistical-approach-to-model-evals
D-B4. `statsmodels.stats.proportion.proportion_confint(count, nobs, alpha=0.05, method='normal', alternative='two-sided')` returns `ci_low, ci_upp`. `method` options: `"normal"` (default, asymptotic), `"agresti_coull"`, `"beta"` (Clopper-Pearson, "at least 1-alpha, but is in general conservative"), `"wilson"`, `"jeffreys"`, `"binom_test"`. The page names no recommended method; choosing `"wilson"` for small pass-rates is my advice (section 10). https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_confint.html
D-B5. `scipy.stats.bootstrap(data, statistic, *, n_resamples=9999, batch=None, vectorized=None, paired=False, axis=0, confidence_level=0.95, alternative='two-sided', method='BCa', ...)`. `data` is a sequence of samples, so wrap one sample as `(x,)`. `method` is `'percentile'`, `'basic'` or `'BCa'` (default). `paired=True` applies the same resampled indices to every sample so paired observations stay together. Result: `.confidence_interval.low`, `.confidence_interval.high`, `.standard_error`, `.bootstrap_distribution`. https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html
D-B6. `statsmodels.stats.contingency_tables.mcnemar(table, exact=True, correction=True)` takes a 2x2 table; returns `statistic` and `pvalue` (null: equal marginal distributions). `exact=True` uses the binomial distribution (statistic = the smaller discordant count); `exact=False` uses chi-square, "the large-sample approximation"; `correction` only matters when `exact=False`. The page does not state the cell layout nor an example. Discordant counts are the off-diagonal cells (questions one system got right and the other wrong). https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html
D-B7. How many questions: no official source gives a number (confirmed again; see section 8). Anthropic's article only says power analysis links sample size to effect size. Use section 10 arithmetic instead.

### 9C. Validating the LLM judge (added 2026-11, deepening)

D-C1. `sklearn.metrics.cohen_kappa_score(y1, y2, *, labels=None, weights=None, sample_weight=None, replace_undefined_by=nan)`; `weights` is None, `'linear'` or `'quadratic'`; returns kappa in [-1, 1]; kappa = (p_o - p_e) / (1 - p_e) where p_o is observed agreement and p_e is chance agreement from each annotator's label frequencies; 0.0 means no agreement beyond chance. Docs example: `y1 = ["negative","positive","negative","neutral","positive"]`, `y2 = ["negative","positive","negative","neutral","negative"]` gives `0.6875`. The page gives no strength bands. https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html
D-C2. MT-Bench paper abstract names four LLM-judge limitations: position bias, verbosity bias, self-enhancement bias, limited reasoning ability; strong judges reach "over 80% agreement" with human preferences (equal to human-human agreement, per the authors). The abstract says mitigations are proposed but does not describe them (I read only the abstract). https://arxiv.org/abs/2306.05685
D-C3. Langfuse docs treat an LLM judge as a prompt you wrote that must be checked against reviewers: calibrate against labelled examples or compare judge scores with human annotation scores in Score Analytics (Cohen's Kappa and a confusion matrix). The judge returns reasoning with each score; scores can be numeric, categorical or boolean. The page cites 80-90% agreement for strong judges as its own claim. https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge
D-C4. Anthropic's eval guide (visible parts): grader should differ from the generator (fact 3); the page's LLM-graded examples are Likert (1-5), binary yes/no, and a context-utilization criterion ("How effectively does the model use provided context?"). Its "Tips for LLM-based grading" section was not readable (see section 8), so rubric-design advice below is team advice. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
D-C5. Rubric grader pattern shown on the same page (other-language samples): prompt "Grade this answer based on the rubric: <rubric>...</rubric> <answer>...</answer> Output 'correct' or 'incorrect' in <result> tags.", then code checks for the string `<result>correct</result>`. Seen in Java, PHP and Ruby samples; the Python version was not in the part I read. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

### 9D. Better claim decomposition (added 2026-11, deepening)

D-D1. Ragas Faithfulness and `FactualCorrectness` both have an LLM split the response into claims; `FactualCorrectness` exposes `atomicity` and `coverage` to control how fine and how complete the split is (D-A2). Faithfulness formula: supported claims / total claims (fact 11).
D-D2. NLI route: after decomposition, `FactualCorrectness` uses NLI to decide which claims are supported (D-A2). A standalone NLI-style checker is Vectara HHEM-2.1-Open: input is (premise, hypothesis) pairs, output score 0 to 1 (near 0 = not supported, near 1 = supported), order matters ("I visited Iowa" is unsupported by "I visited the United States", not the reverse), no threshold given (you choose), "unlimited context length", Apache-2.0. Load with `AutoModelForSequenceClassification.from_pretrained(..., trust_remote_code=True)` then `model.predict(pairs)`; the page warns "Do not do model(pairs)". For groundedness: premise = retrieved chunk text, hypothesis = one claim. I did not run it. Confirmed on the model card (opened 2026-12-01): the load call is `AutoModelForSequenceClassification.from_pretrained('vectara/hallucination_evaluation_model', trust_remote_code=True)`; the Transformers snippet also shows a variant `from_pretrained("vectara/hallucination_evaluation_model", trust_remote_code=True, device_map="auto")` with the comment "pip install -U transformers accelerate" (so `accelerate` is needed for `device_map="auto"`). https://huggingface.co/vectara/hallucination_evaluation_model
D-D3. Failure mode I could confirm from the docs: the Ragas pages show claim splitting is LLM-controlled and tunable (`atomicity`), so two settings can give different claim counts for the same answer and so different scores. That consequence is my reading (section 10).

### 9E. Citation precision and recall (added 2026-11, deepening)

D-E1. Anthropic Citations: set `citations: {enabled: true}` on each `document` block; a request cannot mix documents with citations enabled and disabled; Claude can cite text, not images. Plain text and PDF are auto-chunked into sentences; custom content documents are used as given (no further chunking). The doc's own tip: to let Claude cite sentences from RAG chunks, put each chunk in a plain-text document; to avoid further chunking, use custom content documents. https://platform.claude.com/docs/en/build-with-claude/citations
D-E2. Response shape: text blocks carry a `citations` list. Plain text: `{"type": "char_location", "cited_text": ..., "document_index": 0, "document_title": ..., "start_char_index": 0, "end_char_index": 20}` (0-indexed, exclusive end). PDF: page range (1-indexed, exclusive end). Custom content: content-block index range (0-indexed, exclusive end). `document_index` is 0-indexed across all document blocks in the request. https://platform.claude.com/docs/en/build-with-claude/citations
D-E3. For `search_result` blocks (fields `type`, `source`, `title`, `content` (array of text blocks), optional `citations: {enabled: true}`, optional `cache_control`), the citation is `{"type": "search_result_location", "cited_text": ..., "source": ..., "title": ..., "search_result_index": 0, "start_block_index": 0, "end_block_index": 1}`; `search_result_index` follows the order the `search_result` blocks appear in the conversation. All search results in a request must use the same citations setting. https://platform.claude.com/docs/en/build-with-claude/search-results
D-E4. Guarantees: "citations are guaranteed to contain valid pointers to the provided documents" and `cited_text` is extracted by the API, not written by the model; `cited_text` does not count toward output tokens. The docs do NOT say the cited passage actually supports the claim, and the "Get structured data with citations" section says the API does not guarantee each field has a value or at least one citation ("Check that each field has a value and at least one citation"). https://platform.claude.com/docs/en/build-with-claude/citations
D-E5. Citations and structured outputs are incompatible: enabling citations on a `document` or `search_result` block and also sending `output_config.format` (or deprecated `output_format`) returns a 400 error. A prompt asking for only JSON may produce few or no citations. https://platform.claude.com/docs/en/build-with-claude/citations
D-E6. ALCE benchmark (arXiv 2305.14627) evaluates cited generation on three dimensions: fluency, correctness, citation quality; on ELI5 even the best models lack complete citation support about 50% of the time. The abstract does not define citation precision or recall, so those definitions are in section 10 as team advice. https://arxiv.org/abs/2305.14627

### 9F. Online and production evaluation (added 2026-11, deepening)

D-F1. Langfuse separates online evaluation (runs on live production traces to measure quality and track trends) from offline evaluation (runs the app on a pre-defined dataset before shipping). Tools: datasets, experiments (UI, SDK, OpenTelemetry), CI/CD experiments that "can block deploys on regressions", LLM-as-a-Judge on live traces, user feedback scores, annotation queues for manual review. https://langfuse.com/docs/evaluation/overview
D-F2. Langfuse live judge rules: filters (observation type, name, metadata; trace userId, sessionId, tags, version); "Is Root Observation" filter; prompt variables `{{input}}`, `{{output}}`, `{{ground_truth}}`; one score per evaluator per observation; executions appear as traces in the `langfuse-llm-as-a-judge` environment with statuses Completed, Error, Delayed, Pending; 429s and failures get up to four queued retries after the first attempt, spread over a 120-minute window (a retry can run after the window ends); after the November 16, 2026 cutover (now past; checked 2026-12-01), trace-level evaluators on Cloud stop producing results. Sampling is described as cost control but its setting was not described on the page. https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge
D-F3. Drift: no page I opened defines "drift" or gives a drift procedure. Langfuse's trend tracking over production traces (D-F1) is the only related documented feature; a drift method is team advice (section 10).
D-F4. CI gate and eval-in-CI details belong to 13.10; only the Langfuse statement in D-F1 was verified here.

### 9G. Building the golden set from real logs (added 2026-11, deepening)

D-G1. Langfuse datasets: create with `langfuse.create_dataset(name=..., description=..., metadata=...)`; add items with `create_dataset_item` with fields `input`, `expected_output`, `metadata` (all optional); link an item to a production trace with `source_trace_id` (and optional `source_observation_id`); upsert by passing an existing `id`; `status="ARCHIVED"` removes an item from future experiment runs. The page describes the workflow: pick traces where the app underperformed, have an expert add an expected output, test new versions on the same data. https://langfuse.com/docs/evaluation/experiments/datasets
D-G2. Langfuse dataset versioning: each add, update, delete or archive of items creates a new dataset version (schema changes do not); `get_dataset(name=..., version=...)` fetches a past state; experiments can be pinned to a version to reproduce results. `dataset.run_experiment(name=..., task=...)` runs an experiment. https://langfuse.com/docs/evaluation/experiments/datasets
D-G3. Anthropic eval principle (fact 1): mirror the real task distribution and include edge cases. Stratifying by question type and leakage guarding are not stated by any opened source; see section 10. Ragas synthetic generation default mix is a built-in stratification (fact 17): 0.5 single-hop specific, 0.25 multi-hop abstract, 0.25 multi-hop specific.

### 9H. Claude as the Ragas judge (added 2026-11, deepening)

D1. Ragas "LLM adapters" page: Anthropic example is `from anthropic import Anthropic`; `from ragas.llms import llm_factory`; `client = Anthropic(api_key="your-key")`; `llm = llm_factory("claude-3-sonnet", provider="anthropic", client=client)`; the Instructor adapter is selected automatically (`adapter="auto"` default; can force `adapter="instructor"` or `adapter="litellm"`). Instructor adapter "works with OpenAI, Anthropic, Azure, Groq, Mistral, Cohere, and many others"; LiteLLM adapter covers 100+ providers. The model ID on that page is old; replace with a current ID from section 2 (for example `claude-haiku-5-5`) and verify it runs. https://docs.ragas.io/en/latest/howtos/llm-adapters/
D2. Ragas "customize models" page: Anthropic is listed under direct provider support; other providers go through LiteLLM with `provider="litellm"` and `client=litellm.completion` ("Pass litellm.completion (the function), not the module"); factories use the Instructor library for structured outputs; embeddings via `embedding_factory`. https://docs.ragas.io/en/stable/howtos/customizations/customize_models/
D3. Metrics that need embeddings (`AnswerCorrectness`, `AnswerRelevancy`) need an embeddings model in addition to the LLM; Anthropic has no embeddings model in what I opened, so these need a second provider or a local embedder (my reading; I did not open a page on Ragas with local embeddings). `Faithfulness` and `FactualCorrectness` examples take only an `llm`. https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/answer_correctness/

### 9I. MAP and NDCG, worked (added 2026-11, deepening)

The Weaviate page's formulas and pytrec_eval outputs are in fact 8. The worked numbers below are MY ARITHMETIC, not on any page.
- Ranked relevance for 4 results = [1, 0, 1, 0], 2 relevant in total.
- AP@4 = (1/1 + 2/3) / 2 = 0.8333.
- DCG@4 = 1/log2(2) + 0 + 1/log2(4) + 0 = 1.5. Ideal order [1,1,0,0] gives IDCG = 1 + 1/log2(3) = 1.6309. NDCG@4 = 1.5 / 1.6309 = 0.9197.
- The relevant item at rank 3 instead of rank 2 costs MAP more than it costs Recall@4, which is unchanged; this shows why Recall@K alone hides ordering.

## 10. Team advice for the deepening sections, not from the docs (added 2026-11, deepening)

- Pass-rate intervals, my arithmetic: 22/25 = 0.88. Normal approximation SEM = sqrt(0.88 x 0.12 / 25) = 0.065, interval 0.753 to 1.007 (exceeds 1, a sign the normal method is poor at small n). Wilson 95% interval for 22/25 is about 0.70 to 0.96. Teach this contrast, then run `proportion_confint(22, 25, method="wilson")` and `method="normal"` to confirm.
- Comparing two pipeline versions on the same questions: build the 2x2 table of right/wrong per question. Example (my numbers): 7 questions only B got right, 1 question only A got right; exact McNemar p = 2 x P(X <= 1 | n=8, p=0.5) = 2 x 9/256 = 0.070, so not significant at 0.05 despite 6 net questions. Check with `mcnemar(table, exact=True)` and make learners write the table cell order down because the docs do not.
- With clustered questions (several questions from the same source document), cite the clustered-SE warning (D-B2) and either bootstrap by document or state the limitation.
- Bootstrap: resample question indices with `paired=True` for comparing two systems; report the BCa interval; with under about 30 questions, say the interval is rough.
- Sample size rule of thumb to teach as advice only: before collecting more questions, compute the interval width you can live with; a Wilson interval at p near 0.8 is about +/-0.15 at n=25 (formula gives 0.151), about +/-0.08 at n=100 (my estimate from the formula, verify in code).
- Judge validation protocol: hand-label 30-50 answer/claim pairs, run the judge, compute raw agreement, Cohen's kappa and a confusion matrix; report false-pass rate separately, since a judge that lets ungrounded claims through inflates groundedness. Re-run when the judge model or prompt changes. Use `weights="quadratic"` only for ordinal scales (for example 0/1/2).
- Bias checks you can run cheaply: (1) position, swap the order of two candidate answers in a pairwise judge and count flips; (2) verbosity, pad a correct answer with fluff and see if the score rises; (3) self-preference, grade with the same model that generated and with a different one and compare. These tests are my suggestions; only the bias names come from the MT-Bench abstract.
- Rubric design: one criterion per question, define each score level with an example, ask for a short reason before the verdict, force a fixed output format (yes/no or 0/1/2). Not documented in the sources I could read.
- Citation precision and recall (definitions are mine, loosely in the ALCE spirit but not quoted from it): citation precision = cited passages that actually support the claim they are attached to / all citations emitted; citation recall = claims in the answer that have at least one supporting citation / all claims that need a citation. Compute both from the `citations` list in the response, using a per-pair groundedness check (NLI or judge) between `cited_text` and the claim. Also keep a cheap structural check: the cited `search_result_index` or `document_index` must map to a chunk ID in the gold `relevant_chunk_ids`.
- Refusal scoring: for `answerable = false` questions, score a refusal as correct and any substantive answer as a failure; for answerable questions a refusal is a miss (lowers correctness, not groundedness). Report refusal precision and recall as a separate pair of counts, and exclude refusals from the faithfulness denominator, otherwise an empty claim list divides by zero.
- Answer correctness without Ragas: split into three judged questions against the reference answer: correct (no contradiction), complete (all key points present), relevant (answers the question asked). Report each as a count out of N.
- Production and drift (team design): sample a fixed fraction of live traffic, run the groundedness judge and collect thumbs up/down; chart weekly means with intervals; alert on a drop larger than the interval width; re-run the golden set whenever the embedding model, chunking, prompt or generator model changes and keep the old results next to the new ones.
- Golden set from real logs: remove personal data before storing queries (see module 10 and 15), stratify by question type (single-fact, multi-chunk, unanswerable, ambiguous) and by source document, and keep a small fixed test split that is never used to tune the prompt or chunking. If you tune on the whole set, report that it is not a held-out number. Never put golden questions or answers into the indexed corpus or the prompt (leakage). Store a dataset version string with every reported number.
- Cost: LLM-based Ragas metrics make several model calls per question (claim extraction plus verdicts); estimate calls before running and use a cheap model for a trial pass.
- Ragas API churn: the docs pages disagree about version-specific details (legacy vs collections). Pin the version, print `ragas.__version__` in the lab, and prefer the hand-rolled grader as the primary route.
