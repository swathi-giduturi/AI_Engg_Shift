# Lab 8 rubric: grade your own build

Use this after you finish `lab.md` and before you read `solution.md` in detail. Be strict. Every claim needs evidence: a file, a printed line, a number in `notes.md`.

Scoring: a must-have item is pass or fail. A quality item scores 0, 1 or 2 (0 = missing, 1 = partly, 2 = done well). A gap is something to look for in your own work, and fix or write down.

Sources for the standards: `lessons/08-context-memory-rag/8.1` to `8.8`, each `lesson.md` and `resources.md`.

## 1. Must-have (all must pass)

| # | Item | Evidence |
|---|---|---|
| 1 | The corpus is 24 chunks with stable ids of the form `file#n`, stored with metadata. | Print of the ids. |
| 2 | A filtered search works and you can say which way `distances` read, from a test. | A comment or a note with the test. |
| 3 | Answers use `search_result` blocks with the chunk id in `source` and citations on for every block. | The code. |
| 4 | Your code reads all text blocks of an answer and verifies every cited source against the retrieved ids. | The code and a test, including the offline check. |
| 5 | An unanswerable question is refused ("I don't know") and your code counts that as correct. | A printed `refused n of 3`. |
| 6 | `golden.jsonl` has the fixed fields (`id`, `question`, `reference_answer`, `relevant_chunk_ids`, `answerable`) and includes unanswerable and multi-chunk questions. | The file. |
| 7 | The retrieval scorer passes the hand example (0.5, 1.0, 0.5) and skips unanswerable questions without dividing by zero. | A test run. |
| 8 | Retrieval and groundedness are reported on separate lines, with counts beside percentages. | `REPORT.md`. |
| 9 | The grader is a different model from the answer model, and you hand-checked 10 verdicts. | Model IDs in the report; the agreement count. |
| 10 | Four retrieval modes (dense, BM25, hybrid with RRF, hybrid plus reranker) are measured on the same dataset with the same final K. | One table. |
| 11 | The agent has a stopping condition (maximum turns) and a spend guard. Every run, including capped ones, is recorded. | The code and the run rows. |
| 12 | The agent and the pipeline use the same retriever, the same model and the same questions, with each agent question run more than once. | The run setup. |
| 13 | A context budget is measured from `usage` (all input buckets plus output), and compaction fires at least once, checking `stop_reason` first. | A table of tokens per turn; a printed `compaction`. |
| 14 | The planted-fact test has a recorded yes or no. | The report. |
| 15 | The memory handler checks every path in every command, and a `/memories/../x` test is refused. | A test run. |
| 16 | Memory passes the three-process test: stored, read after a restart, corrected without a duplicate. | Printed files before and after. |
| 17 | The memory handler refuses a made-up secret, and the memory folder holds no copy of it. | A test and a folder search. |
| 18 | The API key appears only as the environment variable `ANTHROPIC_API_KEY`. No key and no real secret is in any file, note or memory file. | A search of the folder. |
| 19 | `REPORT.md` has only numbers you measured, plus "what I would do next" and "what I could not conclude". | The report. |

## 2. Quality items (score 0, 1 or 2)

| # | Item | What a 2 looks like |
|---|---|---|
| 1 | Honest statistics | The report says one question is about 4.5 points on 22 questions. It shows per-question wins and losses, and does not claim small differences are real. |
| 2 | Explaining a rank | For at least one result you gave the score table, the gap and your reading of the shared meaning. You did not claim a keyword reason. |
| 3 | Settings next to numbers | Every number has K, chunking rule, models and date beside it. |
| 4 | Failure analysis | You picked at least one failing question, read the retrieved chunks and gave a cause. |
| 5 | Fair comparison | Only one thing changed between compared systems. You say what you held fixed. |
| 6 | Agent behaviour read | You read the queries the agent wrote. You found at least one pattern (too long, repeated, or no search). |
| 7 | Tool design | The `search_docs` description asks for short queries and says what comes back. Results include chunk ids. |
| 8 | Cost awareness | You computed cost from `usage` and your price table, accounted for the compaction call, and stayed under the limit. |
| 9 | Compaction handled safely | You compact between questions, rebuild the history from the returned block exactly as returned, and handle a response that is not `compaction`. |
| 10 | Memory quality | Entries carry a date and a source. The agent stores facts, not the conversation. Corrections replace old lines. |
| 11 | Poisoning test | You ran the planted injection, and you have a scripted test of your write-after-search rule. |
| 12 | Test coverage | The no-key parts (scorer, RRF, citation verification, memory handler) have automated tests that run with no key. |
| 13 | Code structure | Chunk, index, retrieve and answer are separate functions, so retrieval can be scored without a model call. |
| 14 | Report clarity | A reader who has not seen your code can follow the report and see what each number means. |

Total quality score: 28 points. About 22 or more is solid. Below 14, repeat the weak milestones.

## 3. Gaps to look for

Find these in your own work. Each is a real way this build goes wrong.

### Architecture

- **Labels tied to one chunking.** If you change the chunker, the ids shift and the golden labels go stale. Did you re-label, or did you notice the drop?
- **The agent and the pipeline differ in more than control flow.** A different model, retriever or K makes the comparison meaningless (8.8).
- **A reranker that sees only K candidates.** It cannot beat the baseline. Check the candidate list is wider than K (8.7).
- **Compaction in the wrong place.** Compacting while a `tool_use` has no result is rejected. Compacting mid-question needs a more careful history rebuild.
- **Memory treated as a rule.** A line in memory is context, not an enforced rule (8.2). A real guardrail is code outside the model.
- **Memory and compaction both holding a fact, or neither.** If a fact must survive, it belongs in memory or notes, not only in the history (8.1, 8.2).
- **One embedding model per collection.** Mixing models gives meaningless distances. Did you note the model next to the index?
- **Retrieval where the whole corpus would fit in the prompt.** This corpus is tiny. A real project should ask whether RAG is needed at all (8.7).
- **No place for a failure to go.** A run that hits the turn cap or the spend limit must produce a row, not a crash.

### Code

- **Reading only the first text block of an answer.** A cited answer is several blocks (8.5).
- **Citations on some blocks only.** The request fails or citations vanish (8.5).
- **Unanswerable questions in the recall average.** This divides by zero or distorts the numbers (8.6).
- **Ranks starting at 0.** Reciprocal rank above 1 or a division by zero (8.6).
- **BM25 tokenized differently for query and corpus.** Silent zero scores (8.7).
- **Reading the `query` result as a flat list.** It is nested, one list per query (8.4).
- **A compaction block turned into a dictionary with `model_dump()`.** The extra `null` fields cause a 400 (8.1).
- **Top-level token counts on the compaction call.** They are zero. The real cost is in `usage.iterations` (8.1).
- **A grader reply the code cannot parse.** Nearly all claims marked unsupported (8.6).
- **A crude claim split.** It breaks on decimals such as "2.5 days" (8.6).
- **A memory handler that joins the path and opens it.** Without `resolve()` and `relative_to()`, a traversal test succeeds (8.2).
- **Success text returned for a failed command.** Claude says it saved something that is not saved (8.2).
- **A relative memory path.** The second process looks in a different folder (8.2).
- **`update` on an id that does not exist.** Chroma logs an error and ignores it, so the script carries on (8.4).

### Security

- **A key in a file, a note or a memory file.** Only `ANTHROPIC_API_KEY` in the environment.
- **A real secret used in the "never store" test.** Use a made-up string only.
- **Trusting the model to refuse secrets.** "Usually refuses" is not a guarantee. The handler must check (8.2).
- **Path traversal.** Every path in every command must be validated. Also watch for the URL-encoded form (8.2).
- **Documents are untrusted input.** A retrieved chunk can carry an instruction. Did you run the planted injection and test a write rule? (8.2, 8.5)
- **Memory poisoning.** A saved injected line is read back in every later run. Review what memory holds, and record a source on each entry (8.2).
- **A pattern list for secrets is not complete.** Did you write that limit down?
- **The model's own knowledge leaking into answers.** The system prompt must say "use only the search results", and groundedness must be measured against the retrieved text (8.5, 8.6).
- **No cap on size.** Memory files and tool results with no limit can fill the context.
- **`delete(where=...)` with a broad filter.** There is no undo. Preview with `get` first (8.4).

### Performance

- **No spend limit.** A loop without a turn cap, or an agent that repeats a query, can cost far more than planned (8.8).
- **Counting only successful agent runs.** The averages look better than they are (8.8).
- **Judging from one run.** The agent's path varies. Repeat each question (8.8).
- **Embedding the corpus again on every run.** Fine for 24 chunks. In a real system, persist the index and re-embed only what changed (8.4).
- **Timing the reranker's first call.** It includes the model download and load. Use a warm-up query.
- **Candidate list too wide.** A wider list costs more reranker time. Did you report seconds per query beside quality? (8.7)
- **Compaction treated as free.** It costs one model call, loses information, and breaks the cached prefix. Try trimming at the source first (8.1).
- **Too many chunks in the answer call.** Tokens rise and answers can wander. Test K (8.5).
- **Each agent search resends the conversation.** Cost grows with the number of calls. Did you measure it?
- **The memory tool adds a `view` call to every question.** Did you account for that in the cost of M7?

## 4. How to use your score

- If you failed any must-have item, fix it before you call the lab done.
- For each quality item scored 0 or 1, write one line in `notes.md` about what you would change.
- Pick the three most serious gaps you found in your own work and write them into the "what I would do next" part of the report.
- Do not treat module 8 as complete until the must-have list passes and you can explain your report in your own words.
