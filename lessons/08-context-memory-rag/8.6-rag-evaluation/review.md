# Review — 8.6 RAG evaluation: a golden dataset, retrieval measures, checking that answers are grounded in the retrieved text

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 2 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 24 run, 11 passed, 2 reported failures before fixes; not run: 11 units not run, syntax check only. Missing packages, not installed and not installed by me: lesson.md L601 (scipy, statsmodels), lesson.md L647 (scikit-learn), lab.md Step 19 L852 (statsmodels), Step 20 L893 (statsmodels, scipy), Step 21 L955 (scikit-learn), Step 26 L1268 (statsmodels). LIVE or model download, py_compile only: lesson.md L714 (transformers), lesson.md L884 (Anthropic API, ragas), lab.md Step 24 L1166 (Anthropic API via grader.py), lesson.md L849 (earlier failure 1, openai and ragas, now compiles), cheatsheet.md L87 (earlier failure 2, ragas, now compiles). Passed: 11 units run offline with output matching the text, including the lab Step 25 leak break test in a copy. Failures 1 and 2 above are compile failures. Report: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/code-check.md (section 'Deepening run (2026-11-27)'). Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.6/runs/. Data files were copied from the earlier 8.6 check folder, not regenerated. The file code-check.md changed on disk while I was writing; my section is still present."
- Links checked: https://www.anthropic.com/research/statistical-approach-to-model-evals - matched (exact 1.96 x SEM sentence; clustered SEs 'over three times as large as naive standard errors'; paired differences with correlation 0.3 to 0.7; no sample-size formula; cites arXiv 2411.00640). https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/ - matched (collections import; mode precision/recall/f1 with f1 default; atomicity and coverage; Eiffel Tower example 0.67 in f1 mode and 1.0 in precision mode; uses NLI). https://www.statsmodels.org/stable/generated/statsmodels.stats.contingency_tables.mcnemar.html - matched (signature mcnemar(table, exact=True, correction=True); binomial when exact; chi-square large-sample approximation; correction only when exact=False; statistic = min(n1, n2); no cell layout and no example on the page).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/lesson.md — Section 3.13, Route 2, the paragraph after the HHEM bullets (line 280): This paragraph still says "the exact model ID string should be copied from the model card", as if the ID were unconfirmed. Part 7 (line 731) and resources.md D-D2 (checked 2026-12-01) both confirm the ID `vectara/hallucination_evaluation_model` from the card's own load call. The older text now contradicts the newer text. FIX: Change the last sentence to: "We did not run HHEM. The model ID `vectara/hallucination_evaluation_model` is the one the card's load call uses (see Part 7)."
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/resources.md — Section 8 'Could not verify', last bullet about Citations (line 155): One bullet contradicts itself. It says the SDK attribute names were not confirmed, then says the response field names were verified and that an earlier limit no longer applies. A bullet in a 'could not verify' list that partly reports something as verified is confusing. FIX: Keep only what is still unverified: "`anthropic` SDK Python attribute names for Citations objects (not confirmed; the JSON field names are verified in section 9E)."

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/resources.md. I added sections 9 and 10 (marked "added 2026-11, deepening"), four resource rows and a could-not-verify list. I also corrected two existing lines about Ragas with Claude. No code was run, and no reference code was added. The code shapes and API names are quoted in section 9.

Audit bullets (missing subtopics):
- Answer correctness, relevancy, completeness: VERIFIED (Ragas AnswerCorrectness, FactualCorrectness, AnswerRelevancy, NVIDIA-style metrics). Ragas docs say nothing on refusals.
- Statistical rigour (CIs, bootstrap, McNemar, how many questions): PARTLY VERIFIED. Anthropic's statistics article, scipy and statsmodels pages are sourced. No official source gives a question count.
- LLM-as-judge validation (kappa, biases, calibration, rubric design): PARTLY VERIFIED. Kappa, MT-Bench bias names and Langfuse validation are sourced. Rubric design is team advice because Anthropic's grading-tips section was unreadable.
- Better claim decomposition (LLM or NLI): VERIFIED (Ragas atomicity/coverage with NLI, Vectara HHEM). HHEM full code and exact model ID not verified.
- Citation precision and recall: PARTLY VERIFIED. Anthropic citation and search_result fields are sourced. The precision/recall definitions are my own advice, since the ALCE abstract doesn't define them.
- Online/production evaluation (feedback, tracing, CI gates, drift): PARTLY VERIFIED. Langfuse online/offline docs and live judges are sourced. No drift procedure was found.
- Golden set from real logs, stratifying, leakage: PARTLY VERIFIED. Langfuse datasets and versioning are sourced. Stratifying and leakage guarding are team advice only.

Audit bullets (shallow sections):
- MAP and NDCG recognition only: VERIFIED. The Weaviate formulas were already sourced. The worked arithmetic in section 9I is mine.
- Ragas example uses OpenAI, no Claude setup: PARTLY VERIFIED. The Ragas llm-adapters page shows `provider="anthropic"`, but with an old model ID. The embedding-based metrics need an embeddings model; I found no Ragas page covering a non-OpenAI embedder.
- Scoring refusals left to the learner: NOT VERIFIED. No source says how refusals are scored, so the rule is team advice.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/. I wrote no other files.

DEPTH_AUDIT.md has no "#### 8.6 " heading in the usual spot, only "#### 8.6 RAG evaluation" in the medium-priority list. I used that entry's bullets as the work list.

Closed from the work list, each marked "(added 2026-11, deepening)":
- MAP and NDCG worked by hand (3.7a).
- Answer correctness, relevancy and completeness (3.10).
- Statistics: Wilson, bootstrap, McNemar and sample size (3.11).
- Judge validation and kappa (3.12).
- Claim decomposition with an LLM or NLI (3.13).
- Citation precision and recall (3.14).
- Scoring refusals (3.15).
- Golden set from logs, stratifying and leakage (3.16).
- Claude as the Ragas judge, plus online evaluation and drift.
- Added code Parts 4-9, an extended flow in section 4, new rows in the limits and alternatives tables, mistakes 14-23, explain-it-back prompts 4-6, and sources.

Code-check fix: wrapped the top-level `await` in the Ragas snippet in `async def main()` plus `asyncio.run`, and gave the cheatsheet the sync `.score()` version. resources.md has the same defect, but I did not touch it.

Unverified, and labelled in the lesson:
- A "not run" line sits under every code sample.
- The McNemar cell layout, HHEM model ID and the paired-bootstrap call are untested.
- No drift, citation-precision or stratification source exists.
- Ragas Claude example uses a swapped model ID.
- The Python attribute names on SDK response objects are unknown.
- Practice Builder: Deepened the 8.6 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/. Nothing was run.

**Added (all marked "added 2026-11, deepening"):**
- lab.md: Steps 18-27, all offline with expected output (MAP/NDCG, Wilson vs normal, McNemar plus paired bootstrap, kappa and verbosity test, refusals, citation scoring, claim granularity, golden-set hygiene, drift alert). Only optional Step 24b calls the model.
- exercise.md: Part 2 (`rag_trust.py` plus `check_trust.py` and 4 manual checks).
- solution.md: reference `rag_trust.py`, answers, fault 4.
- debug.md: fault 4 (normal interval runs above 1).
- rubric.md: M14-M18, Q11-Q14, new gaps under all four headings.
- quiz.md: 7 new questions (11-17).
- interview.md: 4 senior questions (6-9).

**Code-check fixes:** lab Step 8b wording (AssertionError first, then ZeroDivisionError), and the solution MRR line spacing.

**Not done:**
- The Grep tool was disabled, so I read DEPTH_AUDIT.md only for its header and not the 8.6 section. I worked from the lesson and resources.md, which already carry the deepening.
- CODE_CHECK.md was not read.
- The Ragas `await` failures are in lesson.md, cheatsheet.md and resources.md, which are outside my files, so I did not touch them.
- The Wilson formula in exercise P1 is standard statistics, not from the lesson text.
- Wilson/McNemar/kappa figures are hand arithmetic. The paired-bootstrap output varies by run.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 24 run, 11 passed, 2 reported failures before fixes; not run: 11 units not run, syntax check only. Missing packages, not installed and not installed by me: lesson.md L601 (scipy, statsmodels), lesson.md L647 (scikit-learn), lab.md Step 19 L852 (statsmodels), Step 20 L893 (statsmodels, scipy), Step 21 L955 (scikit-learn), Step 26 L1268 (statsmodels). LIVE or model download, py_compile only: lesson.md L714 (transformers), lesson.md L884 (Anthropic API, ragas), lab.md Step 24 L1166 (Anthropic API via grader.py), lesson.md L849 (earlier failure 1, openai and ragas, now compiles), cheatsheet.md L87 (earlier failure 2, ragas, now compiles). Passed: 11 units run offline with output matching the text, including the lab Step 25 leak break test in a copy. Failures 1 and 2 above are compile failures. Report: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/code-check.md (section 'Deepening run (2026-11-27)'). Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.6/runs/. Data files were copied from the earlier 8.6 check folder, not regenerated. The file code-check.md changed on disk while I was writing; my section is still present."
- Links checked: 1) https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge: matched. The page confirms up to four queued retries over a 120-minute window, the November 16, 2026 cutover for trace-level evaluators, the {{input}}/{{output}}/{{ground_truth}} variables, the langfuse-llm-as-a-judge environment with its four statuses, calibration against human-annotated examples with Cohen's kappa and a confusion matrix in Score Analytics, 80-90% agreement for strong judges, and no stated sampling setting. 2) https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/factual_correctness/: matched. It confirms the precision, recall and f1 modes with f1 as default, what atomicity and coverage control, NLI-based overlap, and the Eiffel Tower example scoring 0.67 in f1 mode and 1.0 in precision mode. 3) https://www.anthropic.com/research/statistical-approach-to-model-evals: matched. It confirms the 1.96 x SEM interval, clustered standard errors 'over three times as large as naive standard errors', paired differences with a 0.3 to 0.7 correlation, resampling answers per question, and that no power formula is written out in the post.

### Open items

1. [Minor] lab.md — Step 28 (after Step 27 'Wrap up Steps 18 to 26'): Step 28 comes after the wrap-up step, which already says 'You are ready for exercise.md'. It also repeats work done in Step 24c and lesson Part 10 (correct, complete and relevant against reference_answer). The file header's time estimate and the line 'Steps 18 to 27 below deepen the lab' do not mention it. So the lab ends on an unordered duplicate step whose expected counts are left unworked. FIX: Either delete Step 28 and keep Step 24c, which already has worked expected output, or move it before Step 27, renumber, and update the time line and the 'Steps 18 to 27' references at line 7 and line 759.
2. [Minor] lab.md — Step 19, 'Why' paragraph: An editing note was left in the learner text: '(The lesson now says about 0.15, matching the 0.151 above; the code is the authority.)'. It refers to a past edit, not to anything the learner did. FIX: Replace it with 'This matches the lesson's section 3.11 estimate of about plus or minus 0.15 at n = 25.'
3. [Minor] lesson.md — Section 5, Part 3, 'What this prototype does not do', second bullet: The old text still says 'Decide in the lab how you score refusals', as if no rule exists. Section 3.15 and Part 9 (added in the deepening) now give explicit refusal-scoring rules, so this bullet is out of date. FIX: Change it to: 'It does not treat a refusal specially. Section 3.15 and Part 9 give the scoring rules: exclude refusals from the groundedness denominator and report refusal precision and recall separately.'
4. [Minor] lesson.md — Section 5 report template ('Grader agreed with my hand check on <n> of 10 verdicts'); Section 6 'Production concerns' ('Read 10 grader verdicts'); mistake 8: The old text says 10 hand-checked verdicts are enough to check the grader. The new section 3.12 asks for 30 to 50 hand-labelled pairs plus kappa and a false-pass rate. A learner reading both gets two different standards, and nothing in the old text says how they relate. FIX: Add one sentence where 10 verdicts appear: '10 verdicts is a quick smoke test; a real judge validation uses 30 to 50 pairs with kappa and the false-pass rate (section 3.12).'

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/resources.md. I added sections 9 and 10 (marked "added 2026-11, deepening"), four resource rows and a could-not-verify list. I also corrected two existing lines about Ragas with Claude. No code was run, and no reference code was added. The code shapes and API names are quoted in section 9.

  Audit bullets (missing subtopics):
  - Answer correctness, relevancy, completeness: VERIFIED (Ragas AnswerCorrectness, FactualCorrectness, AnswerRelevancy, NVIDIA-style metrics). Ragas docs say nothing on refusals.
  - Statistical rigour (CIs, bootstrap, McNemar, how many questions): PARTLY VERIFIED. Anthropic's statistics article, scipy and statsmodels pages are sourced. No official source gives a question count.
  - LLM-as-judge validation (kappa, biases, calibration, rubric design): PARTLY VERIFIED. Kappa, MT-Bench bias names and Langfuse validation are sourced. Rubric design is team advice because Anthropic's grading-tips section was unreadable.
  - Better claim decomposition (LLM or NLI): VERIFIED (Ragas atomicity/coverage with NLI, Vectara HHEM). HHEM full code and exact model ID not verified.
  - Citation precision and recall: PARTLY VERIFIED. Anthropic citation and search_result fields are sourced. The precision/recall definitions are my own advice, since the ALCE abstract doesn't define them.
  - Online/production evaluation (feedback, tracing, CI gates, drift): PARTLY VERIFIED. Langfuse online/offline docs and live judges are sourced. No drift procedure was found.
  - Golden set from real logs, stratifying, leakage: PARTLY VERIFIED. Langfuse datasets and versioning are sourced. Stratifying and leakage guarding are team advice only.

  Audit bullets (shallow sections):
  - MAP and NDCG recognition only: VERIFIED. The Weaviate formulas were already sourced. The worked arithmetic in section 9I is mine.
  - Ragas example uses OpenAI, no Claude setup: PARTLY VERIFIED. The Ragas llm-adapters page shows `provider="anthropic"`, but with an old model ID. The embedding-based metrics need an embeddings model; I found no Ragas page covering a non-OpenAI embedder.
  - Scoring refusals left to the learner: NOT VERIFIED. No source says how refusals are scored, so the rule is team advice.
  - Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/. I wrote no other files.

  DEPTH_AUDIT.md has no "#### 8.6 " heading in the usual spot, only "#### 8.6 RAG evaluation" in the medium-priority list. I used that entry's bullets as the work list.

  Closed from the work list, each marked "(added 2026-11, deepening)":
  - MAP and NDCG worked by hand (3.7a).
  - Answer correctness, relevancy and completeness (3.10).
  - Statistics: Wilson, bootstrap, McNemar and sample size (3.11).
  - Judge validation and kappa (3.12).
  - Claim decomposition with an LLM or NLI (3.13).
  - Citation precision and recall (3.14).
  - Scoring refusals (3.15).
  - Golden set from logs, stratifying and leakage (3.16).
  - Claude as the Ragas judge, plus online evaluation and drift.
  - Added code Parts 4-9, an extended flow in section 4, new rows in the limits and alternatives tables, mistakes 14-23, explain-it-back prompts 4-6, and sources.

  Code-check fix: wrapped the top-level `await` in the Ragas snippet in `async def main()` plus `asyncio.run`, and gave the cheatsheet the sync `.score()` version. resources.md has the same defect, but I did not touch it.

  Unverified, and labelled in the lesson:
  - A "not run" line sits under every code sample.
  - The McNemar cell layout, HHEM model ID and the paired-bootstrap call are untested.
  - No drift, citation-precision or stratification source exists.
  - Ragas Claude example uses a swapped model ID.
  - The Python attribute names on SDK response objects are unknown.
  - Practice Builder: Deepened the 8.6 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/. Nothing was run.

  **Added (all marked "added 2026-11, deepening"):**
  - lab.md: Steps 18-27, all offline with expected output (MAP/NDCG, Wilson vs normal, McNemar plus paired bootstrap, kappa and verbosity test, refusals, citation scoring, claim granularity, golden-set hygiene, drift alert). Only optional Step 24b calls the model.
  - exercise.md: Part 2 (`rag_trust.py` plus `check_trust.py` and 4 manual checks).
  - solution.md: reference `rag_trust.py`, answers, fault 4.
  - debug.md: fault 4 (normal interval runs above 1).
  - rubric.md: M14-M18, Q11-Q14, new gaps under all four headings.
  - quiz.md: 7 new questions (11-17).
  - interview.md: 4 senior questions (6-9).

  **Code-check fixes:** lab Step 8b wording (AssertionError first, then ZeroDivisionError), and the solution MRR line spacing.

  **Not done:**
  - The Grep tool was disabled, so I read DEPTH_AUDIT.md only for its header and not the 8.6 section. I worked from the lesson and resources.md, which already carry the deepening.
  - CODE_CHECK.md was not read.
  - The Ragas `await` failures are in lesson.md, cheatsheet.md and resources.md, which are outside my files, so I did not touch them.
  - The Wilson formula in exercise P1 is standard statistics, not from the lesson text.
  - Wilson/McNemar/kappa figures are hand arithmetic. The paired-bootstrap output varies by run.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://weaviate.io/blog/retrieval-evaluation-metrics matched (P_4 0.5, recall_4 0.6667, map_cut_4 0.8333, ndcg_cut_4 0.4672; MRR absent from pytrec_eval; precision and recall not rank-aware). https://www.anthropic.com/news/contextual-retrieval matched (1 minus recall@20; 5.7, 3.7, 2.9 and 1.9 percent with 35, 49 and 67 percent reductions; Gemini Text 004; 5, 10 and 20 chunks tested). https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/ matched (definition, formula, 0 to 1, code sample, .score() sync note). Also opened and matched, except for the hand-graded wording in item 2: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests, https://platform.claude.com/docs/en/about-claude/models/overview (model IDs and prices) and https://pypi.org/project/ragas/ (0.4.4, Nov 14 2026, Python 3.9 or later).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/debug.md — "The symptoms" section, Symptom 3 and Symptom 2: The symptoms leak the answers, so the debug task is partly solved for the learner. Symptom 3 says one question "seems to have been left out of the average", which names fault 3's cause. Symptom 2 adds "every retrieval list has three entries", which points at the precision divisor. The file says the symptoms "describe what was seen, not the cause". FIX: Reword Symptom 3 to the observation only: "MRR prints 0.900 but the reviewer's hand sum of reciprocal ranks over the 6 scored questions gives 0.750." Drop the "left out of the average" clause. In Symptom 2, drop the clause about every list having three entries and keep only that the Recall and Precision lines are identical on every question.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/resources.md — Key fact 2 (and the lesson.md text copied from it: section 3.8 and the alternatives-table row "Human (hand) grading, a format the guide names"): The develop-tests page, as I opened it, lists the grading formats as multiple-choice, string match, code-graded and LLM-graded. "Human hand-graded" appears only inside the volume-over-quality sentence ("fewer questions with high-quality human hand-graded evals"), not as a named format. Fact 2 says the guide "names ... human hand-graded formats", and resources.md omits multiple-choice. FIX: Reword fact 2 to: the guide lists multiple-choice, string match, code-graded and LLM-graded formats, and contrasts automated grading with "human hand-graded evals" in its volume-over-quality principle. In lesson.md 3.8 and the alternatives table, say the guide contrasts automated grading with human hand-grading, not that it names hand-grading as a format.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/solution.md — Part B, Fault 3, "Lesson mistake" bullet: It says the fault breaks "the convention in section 3.6". Section 3.6 never states what RR is when nothing relevant is retrieved. Only the Part 2 code comment ("our convention") and the 5-part example do. FIX: Say "the convention in the lesson's Part 2 code (`return 0.0`, labelled as our convention) and the exercise requirement R2", and drop the section 3.6 reference.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/lesson.md — Section 3.8, paragraph on LLM graders: SBERT, ROUGE-L and "Likert scale" appear without a one-line gloss. A from-zero reader meets terms before they are defined. They are only listed as the guide's examples and are never used again. FIX: Add short glosses, for example "ROUGE-L (word-overlap score against a reference text)" and "SBERT (a sentence-embedding model)". Alternatively cut the list down to the two LLM-based examples that the lesson actually uses.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/resources.md with all 8 sections and 20 key facts.

  Could not verify:
  - Full Ragas code samples; the tool would not quote them.
  - Whether Ragas can use Claude as the judge; the docs examples use OpenAI.
  - Ragas test-set column names; the page shows them only as an image.
  - The last 51k characters of the Anthropic develop-tests page.
  - The `anthropic` SDK version.
  - Citations response field names; I read only the page header.
  - Any official guidance on golden-dataset size.

  No 8.5 lesson.md existed, so names follow the TOPICS.md row only.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/lesson.md

  Missing from brief: 8.5 lesson (chunk ID format, answer model, run-output field names are placeholders); complete Ragas Faithfulness sample and Claude-as-judge setup; Citations response fields; dataset-size guidance; grader temperature support; anthropic SDK version.

  Unsure: retrieval scorer is written from the Weaviate formulas (no reference code existed); RR=0 when nothing relevant is retrieved and excluding unanswerable questions from retrieval scores are my conventions, labelled as such; `run_output.jsonl` naming is mine; sentence-split claim extraction is deliberately crude; Haiku as grader follows team advice, not docs. Nothing was run.
- Practice Builder: Wrote solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.6-rag-evaluation/. lab.md, exercise.md and debug.md were already there, so I kept them. I checked their numbers by hand: Recall 0.75, Precision 0.278, MRR 0.75, 7 of 9 claims supported, and the debug task's 3 faults. The exercise check script has 45 checks.

Nothing was run, and no 8.5 files were changed. I did not search the TOPICS.md notes section for 8.6 notes beyond what resources.md already says.
