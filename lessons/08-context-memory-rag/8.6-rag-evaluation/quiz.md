# 8.6 Quiz — RAG evaluation

17 questions, from easy to hard: the original 10, then 7 added in the 2026-11 deepening (questions 11 to 17, below the first 10). Write your answers down before you look at the answer section at the end. No code needs to be run; a calculator helps for questions 11 to 15.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences. Then see the note after the answers for questions 11 to 17. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Write the formulas for Precision@K and Recall@K in words. Which one divides by K?

**2. (easy)** What is a golden dataset, and what does each line of the one in this topic contain? Name the five fields.

**3. (easy)** In the Weaviate pastry example the relevant items are {donut, muffin, scone} and the top 4 retrieved are donut, bagel, muffin, croissant. What are Precision@4 and Recall@4?

**4. (easy)** Why are chunk IDs used for labelling relevance instead of the chunk text?

**5. (medium)** A question has three relevant chunks. The retriever returns five chunks (K = 5) and the relevant ones are at ranks 2 and 5. Work out Precision@5, Recall@5 and the reciprocal rank. Show each division.

**6. (medium)** Your retrieval scorer crashes with `ZeroDivisionError` inside `recall_at_k` on a dataset that has a question like "What is the office dress code?". What is the cause, and how should such questions be handled?

**7. (medium)** State the groundedness (Faithfulness) formula. A 4-sentence answer has 3 sentences that the retrieved text supports. What is the score? What would the score be if the grader was given the whole corpus instead of this question's chunks, and why is that wrong?

**8. (medium)** Your pipeline scores 0.95 groundedness and a colleague says "95% of our answers are correct". Explain what is wrong with that, give one concrete way an answer can be fully grounded and wrong, and name the number you would look at next.

**9. (hard)** You change the chunk size from 30 words to 12 words and rerun. Every retrieval score drops sharply, even on questions the pipeline clearly still answers well. What is the likely cause, and what must you do before trusting the next run?

**10. (hard)** On a 25-question dataset, Recall@4 went from 0.84 (21 of 25) to 0.88 (22 of 25) after a change. Your teammate says the change helps. What do you say, and what would you do to learn more? Also name one way the LLM grader behind the groundedness number should itself be checked.

### Added questions 11 to 17 (added 2026-11, deepening)

**11. (medium)** 22 of 25 questions pass. The normal interval is 0.753 to 1.007. What is wrong with it, what does it tell you about the method, and which method would you use instead? Give the interval to two decimals.

**12. (medium)** Versions A and B run on the same 25 questions. 10 questions both pass, 7 questions only B passes, 1 question only A passes, 7 questions both fail. Which questions carry information for the comparison? Compute the exact two-sided McNemar p-value and state the conclusion at 0.05.

**13. (medium)** A groundedness judge agrees with your hand labels on 9 of 10 claims, and 9 of your 10 labels are "supported". Another colleague's judge says "supported" to every claim. What are the second judge's raw agreement, kappa and false-pass rate? Why is raw agreement a poor measure here?

**14. (medium)** An answer has 4 claims that need citations and the model emitted 5 citations. A per-pair check says 3 of the 5 support the claim they are attached to, and 3 of the 4 claims have at least one supporting citation. Give citation precision and citation recall. Then say what the Citations API does and does not guarantee about a citation.

**15. (hard)** A dataset has 5 unanswerable questions. The pipeline refuses 2 of them, makes up an answer for the other 3, and also wrongly refuses 1 answerable question. Compute refusal precision and refusal recall, say which of these three outcomes lower the groundedness score, and say why refusals must be left out of the groundedness denominator.

**16. (hard)** You build a golden set from real user logs. List four rules you apply before and after you store the questions, and give a concrete example of leakage. What must you re-run when the embedding model changes, and what must you store beside each result?

**17. (hard)** One answer is "Staff get 24 days of paid leave and can carry over 5 days." The retrieved text states only the 24 days. A judge scores the answer as one claim, and a second run scores it as two claims. What are the two scores, and what does this tell you about how to report groundedness?

---

## Answers

**1.** Precision@K = relevant items in the top K divided by K. Recall@K = relevant items in the top K divided by the total number of relevant items. Precision divides by K. Neither one cares about order inside the top K. (Lesson 3.4 and 3.5.)

**2.** A golden dataset is a fixed list of test questions where you wrote down the right result in advance, so that every later measurement compares against a trusted reference. Fields: `id`, `question`, `reference_answer`, `relevant_chunk_ids`, `answerable`. (Lesson 3.2 and section 5, Part 1.)

**3.** Precision@4 = 2/4 = 0.5. Recall@4 = 2/3 = 0.667. Two of the four retrieved are relevant, and three items are relevant in total. (Lesson 3.4 and 3.5.)

**4.** Chunk IDs are stable names, so the scorer compares IDs with no model and no text matching. Text would break whenever whitespace or boundaries change, and would need a model or fuzzy matching to compare. The trade-off is that IDs are tied to one chunking. (Lesson 3.2 and section 7.)

**5.** Precision@5 = 2/5 = 0.4. Recall@5 = 2/3 = 0.667. The first relevant chunk is at rank 2, so RR = 1/2 = 0.5. (Lesson 3.4 to 3.6.)

**6.** That question is unanswerable: it has no relevant chunks, so `len(relevant)` is 0 and recall divides by zero. Leave `answerable: false` questions out of the retrieval scores, keep them in the dataset, and report them separately as "refused n of m". They test the edge case "nonexistent input data". Catching the exception would hide real bugs. (Lesson section 8, mistake 5.)

**7.** Faithfulness = claims in the answer supported by the retrieved context divided by total claims. Here 3/4 = 0.75. If the grader saw the whole corpus, a claim that is true but was never in this question's chunks would be marked supported, so the score would be too high and would say nothing about whether the model stayed within what it was given. Pass only the chunks retrieved for that question, and tell the grader to use only that text. (Lesson 3.8 and mistake 9.)

**8.** Groundedness only says that the claims match the retrieved text. It does not say the retrieved text was the right text. If retrieval fetched the wrong chunk, the model can repeat it faithfully and the answer is grounded and wrong (for example, asked about carry-over leave, it answers from the chunk about annual leave). Look at Recall@K (and MRR) next, and read the two numbers together. (Lesson 3.9, mistakes 1 and 2.)

**9.** The chunk IDs shifted. `leave-policy.md#1` now holds different text, so the labels point at the wrong chunks and the retriever is scored as missing. Re-label the dataset against the new chunks (the check script from the lab will show unknown IDs but not wrong ones, so you must read them), and write the chunking settings next to each result. (Lesson mistake 6.)

**10.** One question moved the score by 4 points, so the difference is not evidence of a real effect. Report counts (21/25 against 22/25), do not claim the change helps, and add more questions or look at which question changed and why. For the grader: read 10 of its verdicts yourself and report how many you agree with, and run it twice on a sample and report how often the two runs disagree. (Lesson section 7 and mistakes 8 and 11.)

**11.** The top, 1.007, is above 1.0, which is impossible for a share. It shows the normal method is poor at small n and at rates near 1. Use a Wilson interval: about 0.70 to 0.96 (0.700 to 0.958). Bootstrap is the alternative for per-question scores that are not 0 or 1. (Lesson 3.11, mistake 14.)

**12.** Only the discordant questions: the 7 only-B and the 1 only-A. The 10 both-right and 7 both-wrong say nothing about which version is better. n = 8, p = 2 x P(X <= 1 | n = 8, 0.5) = 2 x (1 + 8) / 256 = 0.0703. Not significant at 0.05, even though B is 6 questions ahead net. Do not claim B is better; collect more questions. (Lesson 3.11, mistake 15.)

**13.** Raw agreement 9 of 10 = 0.9. Kappa = 0: p_o = 0.9, p_e = (9 x 10 + 1 x 0) / 100 = 0.9, so (0.9 - 0.9) / 0.1 = 0. False-pass rate: 1 of 1 unsupported claim (100%). Raw agreement is poor because when almost every label is "supported", a judge that always says yes gets high agreement without checking anything. Kappa removes chance agreement and the false-pass rate shows the damage: an always-yes judge inflates groundedness. (Lesson 3.12, mistake 17.)

**14.** Citation precision = 3 supporting citations / 5 emitted = 0.6. Citation recall = 3 claims with a supporting citation / 4 claims = 0.75. (The definitions are ours, not quoted from the ALCE abstract.) The API guarantees valid pointers to the provided documents, and `cited_text` is extracted by the API, not written by the model. It does not say the cited passage supports the claim, and for structured data it does not guarantee that each field has at least one citation. You must run the per-pair check yourself. (Lesson 3.14, mistake 19.)

**15.** Correct refusals are 2; all refusals are 3 (2 correct plus 1 wrong refusal of an answerable question). Refusal precision = 2 of 3. Refusal recall = 2 of 5 unanswerable questions. The made-up answers (3 false answers) have claims, and their claims go through the groundedness check, where unsupported claims lower the score. The wrong refusal of an answerable question is a miss: it lowers correctness and refusal precision, not groundedness. Correct refusals have no claims, so including them would add an empty claim list (a division by zero, or a fake failure) to the denominator. Leave refusals out and report them as separate counts. (Lesson 3.15, mistake 20. The scoring rules are team advice; no source we read says how Ragas scores refusals.)

**16.** Any four of: remove personal data before storing queries (modules 10 and 15); stratify by question type (single-fact, multi-chunk, unanswerable, ambiguous) and by source document; keep a held-out test split that is never used to tune the prompt or chunking, and say plainly if you tuned on everything; never put golden questions or answers into the indexed corpus or the prompt; store a dataset version string with every number. Leakage example: an FAQ page containing a golden question and its answer gets indexed, so the retriever finds it verbatim and the score looks great. When the embedding model (or chunking, prompt or generator model) changes, re-run the whole golden set and keep the old results next to the new ones. Store the settings (K, chunking, grader model, dataset version, date) beside every result. (Lesson 3.16 and section 4.1. All team advice.)

**17.** One claim: "24 and 5" is not fully supported, so 0 of 1 = 0.0. Two atomic claims: the 24-day claim is supported and the carry-over claim is not, so 1 of 2 = 0.5. The same answer scores 0.0 or 0.5 depending on how it is split. So fix the claim splitter (and Ragas's `atomicity` and `coverage` if you use it), record its settings next to every groundedness number, and do not compare numbers made with different splitters. Check the split by reading it for several answers. (Lesson 3.13, mistake 18.)

**Scoring:** 1 point per question. 8 to 10: move on to the interview questions. 5 to 7: redo the lab steps for the questions you missed. Below 5: re-read the lesson from section 3. For the added questions 11 to 17: 6 or more out of 7 means you can defend your numbers; fewer means redo lab Steps 18 to 26.
