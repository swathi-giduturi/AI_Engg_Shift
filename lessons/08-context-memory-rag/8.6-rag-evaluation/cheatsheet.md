# 8.6 Cheat sheet: RAG evaluation

## What it is

Measure a RAG pipeline with a golden dataset, retrieval measures (Precision@K, Recall@K, MRR) and a claim-by-claim groundedness score, and report them as separate numbers.

**Maturity:** Established = retrieval measures, labelled test sets. Emerging = LLM-judged groundedness, synthetic test-set generation, the Ragas library (API still changing). Labels are the lesson's own reading, not a source rating.

## Key terms

| Term | Meaning |
|---|---|
| Golden dataset | Fixed list of questions with the right result written down in advance |
| Relevant chunk | A chunk the golden dataset lists for that question (labelled by chunk ID) |
| Top K | The first K retrieved chunks, in rank order (rank 1 = best) |
| Precision@K | Relevant in top K / K |
| Recall@K | Relevant in top K / total relevant |
| RR / MRR | RR = 1 / rank of first relevant item. MRR = average RR over questions |
| MAP@K, NDCG@K | Recognise only. MAP averages precision at each relevant rank. NDCG for graded relevance (0, 1, 2) |
| Claim | One single statement of fact inside an answer |
| Groundedness (Ragas: Faithfulness) | Claims supported by retrieved context / total claims |
| LLM grader | A model that scores another model's output (here: yes/no per claim) |
| answerable | `false` when the corpus has no answer; expected result is a refusal |

Precision, recall: not rank-aware. MRR, MAP, NDCG: rank-aware. All range 0 to 1, higher is better.

## How it works

```mermaid
flowchart TD
    G[golden.jsonl] --> P[8.5 pipeline] --> R[run_output.jsonl]
    G --> S1[Retrieval scorer: plain Python, no model]
    R --> S1 --> M1[Precision@K, Recall@K, MRR]
    R --> S2[Groundedness scorer] -->|yes/no per claim| J[Grader model, different from answer model]
    S2 --> M2[supported claims / total claims]
```

1. Write the golden dataset once (one JSON line per question, chunk-ID labels).
2. Run every question through the 8.5 pipeline. Save retrieved chunk IDs (rank order), retrieved texts, answer.
3. Retrieval scorer compares retrieved IDs with golden IDs. Computes Precision@K, Recall@K, RR. No model called.
4. Average over answerable questions. Average RR = MRR.
5. Groundedness scorer splits each answer into claims.
6. Per claim, ask the grader: "supported by this text, yes or no?" Text = only the chunks retrieved for that question.
7. Supported / total = groundedness. Keep counts.
8. Hand-check a sample of grader verdicts.
9. Report retrieval and groundedness on separate lines, with counts, K, chunking settings.

## Syntax and commands

Golden dataset line (`golden.jsonl`; field names are fixed, 8.7 and 8.8 read them):

```json
{"id": "q02", "question": "...", "reference_answer": "...", "relevant_chunk_ids": ["c3", "c7"], "answerable": true}
```

Retrieval scorer core:

```python
def precision_at_k(retrieved, relevant, k):
    return sum(1 for c in retrieved[:k] if c in relevant) / k

def recall_at_k(retrieved, relevant, k):
    return sum(1 for c in retrieved[:k] if c in relevant) / len(relevant)

def reciprocal_rank(retrieved, relevant):
    for rank, chunk_id in enumerate(retrieved, start=1):
        if chunk_id in relevant:
            return 1 / rank
    return 0.0  # our convention, not from Weaviate
```

Grader call (grader model must differ from the answer model; lesson sets `GRADER_MODEL = "claude-haiku-5-5"`; when grading 8.5 answers made by `claude-haiku-5-5`, switch to a different model such as `claude-sonnet-5-5`):

```python
client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
response = client.messages.create(model=GRADER_MODEL, max_tokens=1024,
    messages=[{"role": "user", "content": prompt}])
verdict = next(b.text for b in response.content if b.type == "text")
return verdict.strip().lower().startswith("yes")
```

Grader prompt ends with: `Use only the text.` ... `Answer yes or no. Output only the one word.`

Ragas Faithfulness (optional, Emerging; docs example uses OpenAI). Sketch only: `llm` and the `...` values are yours to fill in. Plain script, so the sync call is used (top-level `await` is a SyntaxError outside a notebook or `async def`):

```python
from ragas.llms import llm_factory
from ragas.metrics.collections import Faithfulness
# Claude judge (adapters page; old ID replaced, not run):
# llm = llm_factory("claude-sonnet-5-5", provider="anthropic", client=Anthropic())
scorer = Faithfulness(llm=llm)
result = scorer.score(user_input=..., response=..., retrieved_contexts=[...])
print(result.value)   # async version: await scorer.ascore(...) inside async def
```

Files: `golden.jsonl`, `run_output.jsonl` (`id`, `retrieved_chunk_ids` in rank order). Other Ragas names: `IDBasedContextPrecision`, `TestsetGenerator`; `pip install ragas`.

## Decision rules

- Use code (chunk-ID comparison) for retrieval scoring, not an LLM grader. Use the model only for claim checking.
- Use MRR when only the first relevant result matters; not alone when a question needs several chunks. Read it with Recall@K.
- Use NDCG when relevance is graded; not for yes/no labels.
- Use precision/recall when order inside top K does not matter; add MRR when it does.
- Use Ragas for ready-made metrics; not blindly: API is changing, docs examples are OpenAI-based, its judge needs spot checks too.
- Use synthetic questions only to propose extras, each reviewed; not unreviewed.
- Use a refusal check for `answerable: false` questions; not recall.
- Do not treat groundedness as correctness.

## Common mistakes

- One combined "RAG quality" score → report retrieval and groundedness on separate lines.
- High groundedness read as "answers are correct" → read with Recall@K; grounded on the wrong chunk is still wrong.
- Precision and recall divisors mixed up → precision / K, recall / total relevant. Test: the donut/muffin/scone example gives 0.5 and 0.667.
- Ranks start at 0 → `enumerate(retrieved, start=1)`.
- `ZeroDivisionError` in recall → skip `answerable: false` rows, report "refused n of m".
- Scores collapse after changing chunking → chunk IDs shifted; re-label and record settings.
- Same model writes and grades → use a different grader model.
- Grader never checked → read 10 verdicts, report agreement; run twice on a sample, report disagreement.
- Grader sees whole corpus or uses own knowledge → pass only that question's chunks; keep "Use only the text".
- Almost every claim "unsupported" → grader wrote a sentence; keep "Output only the one word", print raw replies, use `.strip().lower().startswith("yes")` not `== "yes"`.
- Percentages without counts → show counts (22/25).
- Renamed dataset fields → fix names now (KeyError in 8.7/8.8).
- No relevant chunk retrieved for a question → RR is 0.0 (our convention, not from Weaviate). The lesson code averages RR over all answerable rows, misses included.
- Legacy Ragas classes in new code → use the `collections` API.

## Numbers and limits

- Worked example: relevant {donut, muffin, scone}; two of the top 4 are relevant → Precision@4 = 2/4 = 0.5, Recall@4 = 0.6667 (Weaviate).
- Contextual Retrieval (1 minus recall@20): baseline 5.7%, contextual embeddings 3.7% (35% less), plus contextual BM25 2.9% (49%), plus reranking 1.9% (67%) (Anthropic).
- Hand-write the first 15 to 30 questions (team advice; no official figure found). At 20 to 30 questions one question moves a score 3 to 5 points.
- Grader cost: `claude-haiku-5-5` from $0.10 input / $0.50 output per million tokens (models overview). One grader call per claim. Retrieval half costs nothing.
- Ragas 0.4.4, Python 3.9 or later. Default synthetic mix: 50% single-hop specific, 25% multi-hop abstract, 25% multi-hop specific.
- Not run by the content team: the lesson code was not executed; verify in the lab.

## Interview one-liners

1. **How do you know your RAG is good?** Golden dataset, then retrieval measures (Recall@K, MRR) and groundedness, reported separately with counts, K and chunking settings.
2. **Precision@K vs Recall@K vs MRR?** Precision divides by K, recall by total relevant, RR is 1 / rank of first relevant (averaged = MRR). Precision and recall ignore order. MRR sees only the first hit.
3. **High groundedness, can you ship?** No. Grounded is not correct; check Recall@K, refusals on unanswerable questions, and spot-check the grader.
4. **What goes in a golden dataset?** `id`, `question`, `reference_answer`, `relevant_chunk_ids`, `answerable`; single-chunk, multi-chunk and no-answer questions; labels by chunk ID; re-label when chunking changes.
5. **Hand-rolled vs Ragas?** Hand-roll to see the formulas and keep retrieval model-free. Ragas gives ready metrics but its API is changing and its judge needs checking.

## Added 2026-11 (deepening)

**MAP, NDCG by hand** (our arithmetic; relevance `[1,0,1,0]`, 2 relevant): AP@4 = (1/1 + 2/3)/2 = 0.8333. DCG@4 = 1.5, IDCG = 1.6309, NDCG@4 = 0.9197. Move the rank-3 hit to rank 2: AP and NDCG go to 1.0, Recall@4 does not change.

**Answer-side Ragas metrics** (all Emerging, all LLM-based)
- `FactualCorrectness`: LLM claims + NLI vs `reference`. `mode` = `"f1"` (default), `"precision"`, `"recall"`. `atomicity`, `coverage` set how claims are split. Page example: 0.67 (f1), 1.0 (precision).
- `AnswerCorrectness`: factual part + semantic similarity, adjustable `weights` (defaults not stated, page inconsistent). Needs embeddings.
- `AnswerRelevancy` (legacy `ResponseRelevancy`): N generated questions (`strictness`, default 3), mean cosine similarity to the input. Does not check facts. Needs embeddings. Can go below 0.
- `NoiseSensitivity`: incorrect claims / total claims, lower is better.
- Hand-rolled alternative: three yes/no judge questions (correct, complete, relevant) as counts out of N.

**How sure is the number**
- 95% CI = mean +/- 1.96 x SEM (Anthropic statistics article). Pass rate SEM = sqrt(p(1-p)/n).
- 22/25: normal 0.753 to 1.007 (runs past 1), Wilson about 0.70 to 0.96 (our arithmetic).
- `proportion_confint(count, nobs, alpha=0.05, method="wilson")`. Methods: normal, agresti_coull, beta, wilson, jeffreys, binom_test. Wilson for small n is our advice.
- `scipy.stats.bootstrap((x,), np.mean, confidence_level=0.95, method="BCa")`. `paired=True` keeps pairs together. Result: `.confidence_interval.low/.high`, `.standard_error`.
- `mcnemar(table, exact=True)`: only discordant cells matter. 7 vs 1 on 25 questions: p = 2 x 9/256 = 0.070, not significant (our arithmetic). Cell layout is not in the docs: write yours down.
- Questions sharing a source: cluster, clustered SE can be over 3x naive. Compare versions on the same questions (paired).
- No official dataset size. Wilson half-width near 0.8: about 0.15 at n=25, 0.08 at n=100 (our estimate, verify).

**Validate the judge**
- Cohen's kappa = (p_o - p_e) / (1 - p_e); `cohen_kappa_score(y1, y2)`. Docs example = 0.6875. No strength bands on the page.
- Hand-label 30 to 50 pairs. Report agreement, kappa, confusion counts, and the false-pass rate on its own line. Re-run if judge model or prompt changes (team advice).
- Named judge biases (MT-Bench abstract): position, verbosity, self-enhancement, limited reasoning. Mitigations not read.

**Claims and citations**
- Split claims with an LLM (fixed settings) or NLI. HHEM-2.1-Open: (premise = chunk, hypothesis = claim) pairs, `model.predict(pairs)` (not `model(pairs)`), score 0 to 1, you pick the threshold, `trust_remote_code=True`.
- Citations: valid pointers guaranteed, support NOT guaranteed. `char_location` (`document_index`) or `search_result_location` (`search_result_index`, `start_block_index`, `end_block_index`). Citations + structured outputs = 400 error.
- Our definitions: citation precision = supporting citations / citations emitted. Citation recall = claims with a supporting citation / claims needing one. Plus a structural check against gold chunk IDs.
- Refusals: unanswerable + refusal = correct; unanswerable + answer = failure; answerable + refusal = miss. Exclude refusals from the groundedness denominator.

**Production and golden set**
- Offline = fixed dataset before shipping. Online = judge on sampled live traces plus user feedback (Langfuse). No official drift procedure; ours: weekly means with intervals, alert on a drop wider than the interval, re-run the golden set on any model, chunking or prompt change.
- Langfuse datasets: `create_dataset`, `create_dataset_item` (`input`, `expected_output`, `metadata`, `source_trace_id`), versions via `get_dataset(name=..., version=...)`.
- Golden set from logs: strip personal data, stratify (single-fact, multi-chunk, unanswerable, ambiguous), keep a held-out split, never put golden items in the corpus or prompt, version every number.
- Claude as Ragas judge: `llm_factory(<model id>, provider="anthropic", client=Anthropic())`. The page's ID is old; not run.

## Links

- Weaviate, retrieval evaluation metrics (Essential): https://weaviate.io/blog/retrieval-evaluation-metrics
- Anthropic, create strong empirical evaluations (Essential): https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
- Ragas, Faithfulness (Essential): https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/
