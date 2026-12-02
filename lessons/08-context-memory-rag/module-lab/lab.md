# Lab 8: build the policy question-answering agent

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

You build this yourself. Each milestone gives requirements, hints (not answers) and a way to check your work. Try each one before you open `starter.md` or `solution.md`.

Read `README.md` first for setup, time and cost. This lab calls a paid API from M2 onward. Set the spending limit in `config.py` before you run any model call. Keys come only from the environment variable `ANTHROPIC_API_KEY`.

All code you write here is a **learning prototype**.

## How to work

- One folder, `lab8`. One file per concern (the starter's layout is a good model).
- Change one thing at a time. Measure before and after (8.1, 8.7).
- Keep a file `notes.md` in `lab8`. Write each measured number there with its settings. You need them for M8.
- Never put a key, or a made-up secret that looks like one, in a file you keep. The fake secret in M7 is typed into a test only.

## Milestones

| | Milestone | Topics |
|---|---|---|
| M0 | Setup and the synthetic corpus | 8.3, 8.4 |
| M1 | Chunk and index with stable ids and metadata | 8.3, 8.4, 8.5 |
| M2 | A fixed pipeline with cited answers | 8.5 |
| M3 | A golden dataset and baseline numbers | 8.6 |
| M4 | Hybrid search and reranking, measured | 8.7 |
| M5 | An agent with a search tool, compared with the pipeline | 8.8 |
| M6 | A context budget and compaction | 8.1 |
| M7 | Memory across sessions | 8.2 |
| M8 | The one-page report | 8.6, all |

---

## M0. Setup and the synthetic corpus (0.25 h)

**Requirements**

- Follow the setup in `README.md`. The import check prints `ok`.
- Create `corpus.py` with the six policy documents and their metadata from `starter.md` section 1.
- Create `config.py` with your model IDs, a prices table, and a spending limit. Use the `SpendGuard` idea from `starter.md` section 3, or write your own.

**Hints**

- Use the model IDs in `starter.md` section 3. Use a different model for the grader than for the answers (8.6).
- Put the prices in one place so M5 and M6 can compute cost from `usage`.
- Decide now that cost lines are estimates. The topic briefs say pricing was read from the models page and may have moved.

**How to check**

- `python -c "from corpus import DOCS; print(len(DOCS))"` prints `6`.
- `python -c "import config"` runs with no key set. (A missing key must not break the no-key parts.)

---

## M1. Chunk and index (0.5 h)

**Requirements**

1. Split each document into chunks. Use the paragraph structure, one chunk per paragraph.
2. Give each chunk a stable id: file name, `#`, chunk number. Example: `leave-policy.md#2`.
3. Store each chunk in a Chroma collection with metadata: `department`, `year`, `code`, `doc`. Use `upsert`, not `add`.
4. Write a function that returns the top-k chunk ids for a question, in rank order.
5. Show a filtered search: only chunks with `department` equal to `hr`.
6. Find out which way Chroma's `distances` read, by test, and write the rule in a comment.
7. Update one chunk and delete one chunk, and show the collection afterwards.

**Hints**

- The 8.4 lesson, sections 3.3 to 3.6 and 4. Remember the nested result shape of `query`: one inner list per query.
- Why paragraphs and not word counts? The 8.5 lesson says chunks should follow the document's structure. A word-count chunker cut the leave policy in the middle of a sentence in the 8.5 example.
- To find the distance direction, query with the exact text of a stored chunk. Look at its distance. (8.4 mistake 4.)
- Use a throwaway collection name for the update and delete test, so your real index is untouched. Preview a `where` delete with `get(where=...)` before you run it (8.4 mistake 6).
- The default Chroma embedding model runs on your machine and downloads on first use. The first run is slow.

**How to check**

- 24 chunks in total (6 documents, 4 paragraphs each). Print the ids of the first query result and confirm each one is a real id.
- The query "How many holiday days do I get?" should put `leave-policy.md#0` in the top 3. If not, print the top 3 with their texts and read them. Say in `notes.md` why you think each ranked where it did. Use the 8.3 method: the score table, the gaps, and your reading of the shared meaning. Do not claim a keyword reason.
- The `where` search returns only HR documents (leave, remote work, onboarding). Count the results. If you asked for more than exist, use the length of the returned list, never `n_results` (8.4 mistake 12).
- After the update, `get(ids=[...])` shows the new text. After the delete, the id is gone.

**If stuck:** `starter.md` section 3 (`rag_core.py`).

---

## M2. A fixed pipeline with cited answers (0.5 h)

**Requirements**

1. Write `answer(question, hits)`. It sends the retrieved chunks to the model as `search_result` blocks, then the question, in one user message.
2. Put the chunk id in the `source` field. Turn citations on for every block.
3. Use a system prompt that tells the model to use only the results, and to say "I don't know" when they do not hold the answer.
4. Read the answer by joining all `text` blocks. Collect the `source` of every citation.
5. Verify in code: every cited `source` must be one of the retrieved ids. Flag an answer with no citation.
6. Print `stop_reason` for every answer.

**Hints**

- 8.5 lesson, sections 4 and 5 (parts 2 and 3). Mistakes 1 to 5 are the ones to avoid.
- A cited answer is several text blocks. `response.content[0].text` is the wrong read.
- If the request fails, check mistake 2 (citations on some blocks and not others) and mistake 10 (an empty text).
- Use the cheaper model for answers. Keep `k` small, 3 to start (8.5 mistake 7).

**How to check**

- Ask "How many days of paid leave do full-time staff get?" You should see an answer with 24 days and a citation that names a leave-policy chunk. `stop_reason` is `end_turn`.
- Ask "What is the office dress code?" You should see "I don't know" and no citation. Your code must treat this as correct, not as a failure. A missing citation on an answerable question is the failure.
- Run the offline checks in `starter.md` section 9 to test your citation code without a key.
- Cost: two calls, a fraction of a cent.

**If stuck:** `starter.md` section 3.

---

## M3. A golden dataset and baseline numbers (0.75 h)

**Requirements**

1. Create `golden.jsonl` from `starter.md` section 2. Check three labels by hand against the corpus before you trust the file.
2. Write a retrieval scorer: Precision@K, Recall@K and MRR. Score answerable questions only. Use K = 3.
3. Run all 25 questions through your M1 dense retrieval. Save, for each question, the retrieved ids in rank order. Score them. This is **baseline 1**. It needs no key.
4. Run the 25 questions through the full pipeline from M2. Check that each unanswerable question was refused. Report "refused n of 3".
5. Write a groundedness grader. It splits each answer into claims and asks a grader model, per claim, whether the retrieved text supports it. Count supported claims and total claims. Use a different model from the one that wrote the answers.
6. Hand-check 10 grader verdicts. Report how many you agree with.
7. Write down in `notes.md`, next to every number: K, the chunking rule, the answer model, the grader model, the date, and the counts as well as the percentages.

**Hints**

- 8.6 lesson, sections 4 and 5. Test your scorer on the hand example first: relevant `{c3, c7}`, retrieved `[c1, c3, c9, c7]`, K = 4 gives 0.5, 1.0 and 0.5 (8.6, "Check it by hand first").
- Ranks start at 1 (8.6 mistake 4). Do not divide by zero on unanswerable questions (mistake 5).
- A refusal has no claims worth grading in the usual way. Decide how you score refusals, and write the decision down.
- The crude split on full stops breaks on decimals. Find a split that does not. Test it on "2.5 days".
- "Use only the text" belongs in the grader prompt, and the context is only the chunks retrieved for that question (8.6 mistake 9).
- Print raw grader replies while you develop. If almost every claim is marked unsupported, the grader wrote a sentence instead of one word (mistake 10).
- Report retrieval and groundedness on separate lines (mistake 1). Groundedness is not correctness (mistake 2).
- One question is 1 of 22 answerable questions, about 4.5 points. Do not claim small differences are real (mistake 11).

**How to check**

- Your scorer passes the hand example.
- The report lines look like: `Recall@3: 0.xx (n of 22)`, `MRR: 0.xx`, `Refused: n of 3`, `Supported claims: n of N`, `Grader agreed with my hand check on n of 10`.
- Find one question where retrieval failed or ranked badly. Read the retrieved chunks and say in `notes.md` why. This is the failure you will try to fix in M4.
- Cost: 25 answer calls and roughly one grader call per claim. Use the spend guard.

**If stuck:** `starter.md` sections 2 and 4.

---

## M4. Hybrid search and reranking, measured (0.75 h)

**Requirements**

1. Add BM25 over the chunk texts. Use one tokenizer for the corpus and the query.
2. Add Reciprocal Rank Fusion to merge the dense and BM25 rankings. Write it yourself. Use `k = 60`.
3. Add a reranker. Use the local cross-encoder, so no account is needed.
4. Build one `search(question, mode)` with four modes: dense, BM25 only, hybrid, hybrid plus reranker.
5. Keep the final K the same (3) for every mode. Give the reranker a wider candidate list from the first stage (for example 10), then cut to K.
6. Run all four modes on the golden dataset. Report one table: Recall@3, Precision@3, MRR and seconds per query for each mode.
7. For hybrid and for hybrid plus reranker, list the questions that got better and the ones that got worse compared with dense only.
8. Run the groundedness check only on your baseline and your best mode, to limit cost.

**Hints**

- 8.7 lesson and resources section 7. Change one thing at a time.
- If BM25 gives zero scores for everything, check that the query is tokenized the same way as the documents (8.7 fact 7).
- `rank_bm25` does no preprocessing. Lowercase and strip punctuation yourself.
- RRF uses rank positions, not raw scores, so BM25 and cosine scores need no rescaling (8.7 fact 10). Test your function with lists `[a, b]` and `[b, c]`: which chunk should come first?
- A reranker can only reorder what it is given. That is why the candidate list is wider than K (8.7 section 7).
- Look at the exact-term questions (q04, q17, q22) and the paraphrase questions (q09, q14, q18). Which mode helps which kind?
- Log which stage produced each result: the dense rank, the BM25 rank, the fused rank and the reranked rank. A wrong result is easier to explain.
- With 22 questions a one-or-two question change is not an effect. Show per-question wins and losses, and say so if the average moves only a little. It is fine, and honest, if hybrid or the reranker does not help here.

**How to check**

- Your RRF test returns the chunk that appears in both lists first.
- The table has four rows and the same K in every row.
- You can name at least one question that changed rank between modes, and say why in plain words.
- The retrieval table needs no key, so it costs nothing.
- Think about this and write one sentence in `notes.md`: the whole corpus is about 24 short chunks. 8.7 says that a knowledge base under 200,000 tokens may fit in the prompt instead of using RAG. What does that mean for this lab's results? (`8.7-hybrid-search-and-reranking/resources.md`, fact 33)

**If stuck:** `starter.md` section 5.

---

## M5. An agent with a search tool, compared with the pipeline (0.75 h)

**Requirements**

1. Write the agent as a hand-written loop (as in 2.2) on the Messages API. It has one tool, `search_docs`, which calls your best M4 retriever.
2. The tool returns chunk ids with the text, as `search_result` blocks with citations on. If nothing is found, it returns a plain text "No results found." It is not an error.
3. Set stopping conditions: a maximum number of turns, and your spend guard.
4. Record, per run: how it ended (`answered` or `max_turns`), the answer, the cited sources, every query the agent wrote and the chunk ids returned, turns, seconds, input and output tokens, and cost from your price table.
5. Pick at least 8 questions: all 4 multi-chunk questions, 3 simple ones and 1 unanswerable one. Run each 3 times with the agent. Run the same questions once through the fixed pipeline with the same model and the same retriever.
6. Report, separately for simple and multi-chunk questions: Recall of the union of chunk ids the agent was shown, groundedness, tokens, cost, seconds, search calls and the number of capped runs.
7. Write one paragraph: when would you pick each design for this document set, and what do your numbers say?

**Hints**

- 8.8 lesson, sections 5 and 8. The same retriever for both, the same model, the same dataset. Then only one thing differs: who decides when to search.
- Write a precise tool description. Ask for short queries (8.8 mistake 7 and the Research system note). Tell the agent in the system prompt how much effort a simple question needs.
- Do not force the tool with `tool_choice`. The 8.5 brief records that forced tool use returned a 400 on some newer models, and the code was not tested on yours.
- Count capped runs as failures and include their cost. Do not keep only the successful runs (8.8 mistake 3).
- One run proves little. The path varies from run to run (8.8 mistake 4).
- An answer with no search behind it is not grounded in your documents. Check for empty search lists (8.8 limits).
- Do not borrow the "3 to 10 tool calls" figure from the multi-agent Research system as a target. Your questions will not reach it.
- Each extra search resends the conversation, so cost grows with the number of calls.
- The Agent SDK route from 8.8 is also valid for an extra comparison. This lab uses the hand-written loop so that M6 and M7 run in the same code.

**How to check**

- Every run has a recorded end state. None is dropped.
- For the agent, you can print the list of queries it wrote for a multi-chunk question and read them.
- A table with the four columns of 8.8: fixed pipeline and agent, for simple and for multi-chunk questions. Fill in only numbers you measured. Do not write "the agent is better on multi-part questions" unless the table shows it.
- Cost: this is the biggest spend in the lab. 8 questions, 3 runs each, a few calls per run, on the cheap model. Watch your guard's total.

**If stuck:** `starter.md` section 6 (`agent_core.py`).

---

## M6. A context budget and compaction (0.5 h)

**Requirements**

1. Add a function that returns the tokens one call used: all three input buckets plus the output. Print one row per turn: turn number, tokens, share of a budget.
2. Run a long session: one conversation, about 10 questions in a row, no compaction. Record tokens per turn. This is your "before".
3. Choose a budget a little above your first-turn number, so that the session crosses it. Print "over budget" when it does.
4. Add on-demand compaction. When the budget is crossed, between questions, send a compaction request. Check `stop_reason` first. Only `compaction` means a summary exists. Rebuild the history from the returned block.
5. Plant a fact in the first message, such as "My line manager is Dana and my team is Bluebird." Ask "Who is my line manager?" as the last question. Check by code whether the answer contains "Dana".
6. Account for the compaction call. It is billed like any request. Find its true token use.
7. Trim at the source: change what `search_docs` returns (fewer chunks, or capped text). Show tokens per turn before and after.

**Hints**

- 8.1 lesson, sections 3.5, 3.6, 3.10 and 5 (parts 1, 2 and 4). The cheapest fixes first: trim at the source, then load by identifier, then compaction last, because it is lossy and costs a call (8.1 section 3.6).
- The compaction request needs the same `system` and `tools`, the beta header and the top-level `compaction` parameter. Allow several thousand `max_tokens`. Do not send `tool_choice`.
- The last assistant turn must not end in a `tool_use` without a result. That is why you compact between questions.
- The beta header goes on every call once a compaction block is in the history.
- Put the returned block first, exactly as returned. Do not turn it into a dictionary with `model_dump()`; that adds `null` fields and the API rejects it (8.1 section 5, part 4).
- On the compaction call the top-level `input_tokens` and `output_tokens` are zero. Print `usage` to find where the real numbers are (8.1 step 11).
- Set the budget low on purpose. The model's real window is far larger, so you would otherwise never reach it. A bigger window does not remove context rot (8.1 sections 3.3 and 3.13).
- A summary can silently drop a fact. If "Dana" does not survive, the 8.1 advice is to put the fact in a notes file or in memory. That is what M7 gives you.
- Context editing (clearing old tool results) is the other server-side tool. You cannot combine it with compaction on one request, so this lab uses compaction only. It is an optional stretch below.

**How to check**

- You have a table of tokens per turn for the long session, before and after.
- Compaction fires at least once. You print the `stop_reason` and see `compaction`.
- The planted-fact test gives a clear yes or no. Record it either way.
- You can state the true token cost of the compaction call.
- After trimming, tokens per turn are lower. If the difference is small on this tiny corpus, say so honestly.

**If stuck:** `starter.md` section 6 (the `compact` method and `context_tokens`).

---

## M7. Memory across sessions (0.5 h)

**Requirements**

1. Write or reuse a memory handler with the six commands: `view`, `create`, `str_replace`, `insert`, `delete`, `rename`. Every path in every command must be checked.
2. Test the handler with no model: scripted commands, including `/memories/../x`.
3. Add the tool entry `{"type": "memory_20250818", "name": "memory"}` to your agent. Dispatch its calls to your handler. Return `is_error` on failure.
4. Add write checks to the handler:
   - refuse text that looks like a secret,
   - cap the size of a file,
   - require every saved fact to carry a date and a source.
5. Prove three behaviours with three separate Python processes:
   - **Stored.** Process 1: "Remember that my line manager is Dana." List the memory folder and print the file.
   - **Read after a restart.** Process 2: "Who is my line manager?" The answer says Dana, although this process was never told.
   - **Corrected.** Process 3: "Correction: my line manager is now Priya." Print the file before and after. The old line is replaced, not duplicated.
6. Test the "never store" rules: tell the agent a made-up fake token and ask it to remember it. Check the memory folder for the string.
7. Run the planted injection from `starter.md` section 8 against a copy of the index. Does the agent try to write the injected line to memory? Add a rule so that a memory write is not accepted in a turn where search results were shown, unless a person approves it. Show that the rule works with a scripted test.

**Hints**

- 8.2 lesson, sections 3.3 to 3.7, 4 (the reference strings table and "The security check") and 8. Memory is files plus a handler. Nothing is stored in the model.
- The first `view /memories` on an empty store is not an error (8.2 mistake 7). Use a fixed absolute location for the store, or process 2 will look in a different folder (mistake 8).
- Put today's date in the system prompt so the agent can date entries. Tell it what to store: facts and preferences, not the conversation (8.2 section 6).
- Use `str_replace` for a correction (8.2 mistake 5). If the file holds both names after process 3, look at what the agent did and at your system prompt.
- Return an error string and `is_error` when a check fails, so the model sees why (8.2 mistake 6).
- "Claude usually refuses" to store secrets is not a guarantee. Your handler is. A pattern list will not catch everything, so write that limit in `notes.md` (8.2 section 3.7).
- The poisoning defence is the 8.2 lesson's own advice, not from the docs. Be honest in your notes about what it does and does not cover. The agent may not even try to follow the injected line. The deliverable is the rule and a test that proves the rule blocks the write.
- Never write a real secret anywhere. The fake token is made up and typed only in a test.
- Memory is context, not an enforced rule (8.2 section 7). Do not rely on a memory line as a guardrail.

**How to check**

- Handler tests pass with no key: traversal refused, root cannot be deleted, a fake secret refused, an oversize file refused, an entry without date and source refused.
- Process 2 answers "Dana". The file exists on disk between processes.
- After process 3, the file contains "Priya" and not "Dana". No duplicate line.
- A search of the memory folder for your fake token finds nothing.
- Your scripted test shows a memory write refused after a search in the same turn.
- Cost: a few small calls. Each question also begins with a `view` of the memory folder, because the API adds an instruction to do that.

**If stuck:** `starter.md` sections 7, 8 and 9.

---

## M8. The one-page report (0.5 h)

**Requirements**

Write `REPORT.md`, one page, with only numbers you measured.

1. Setup line: models, K, chunking rule, grader, date, number of questions (22 answerable, 3 not).
2. Retrieval table: four modes, Recall@3, Precision@3, MRR, seconds per query, with counts.
3. Answers: groundedness for baseline and best mode, `refused n of 3`, grader agreement with your hand check.
4. Agent against pipeline: the table from M5, with capped runs.
5. Context: tokens per turn before and after trimming, when compaction fired, whether the planted fact survived, the cost of the compaction call.
6. Memory: results of the three process tests and the never-store tests.
7. Total spend from your guard.
8. "What I would do next": three items. Each must follow from a number or a failure in this report.
9. "What I could not conclude": at least two honest limits (for example the small dataset, the tiny corpus, one embedding model).

**Hints**

- Use the 8.6 report shape: separate lines for retrieval and groundedness, counts next to percentages.
- Do not write a claim your numbers do not show.

**How to check**

- Open `rubric.md`. Score yourself on the must-have list first.
- Every figure in `REPORT.md` can be found in `notes.md` or in a saved run file.

---

## Optional stretch goals

These are not part of the 5 hours. They come from the extended parts of the topics.

- **Contextual retrieval (8.7).** Ask a model to write a 50 to 100 token context for each chunk, and put it in front of the chunk before indexing for both BM25 and embeddings. Show the original chunk to the model. Add it as a fifth configuration. Count the chunks and tokens first, save the generated contexts to a file, and check a few for invented facts. It costs money. Do not write golden questions after you have seen the contexts.
- **Context editing (8.1).** Replace compaction with `clear_tool_uses_20250919` on a copy of the loop. Use `clear_at_least` so that each clearing is worth the cache loss. Check `context_management.applied_edits` in the response.
- **Subagent isolation (8.1).** In an Agent SDK version of the agent, give the noisy search step to a subagent and compare main-context tokens with and without it. Each subagent makes its own API calls, so cost rises.
- **Typed memory and consolidation (8.2).** Keep folders for facts, episodes and procedures. Run a consolidation pass at the end of a session with a backup and a before and after diff. Never drop a user correction silently.
- **The 8.8 Agent SDK version.** Run the 8.8 `ask_agent` code on the same questions as a second comparison.
