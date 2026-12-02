# 8.5 Rubric — grade your own exercise

Use this on your `faq_rag.py` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or output that proves it. If you cannot, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `chunk_doc` splits on blank lines, drops empty paragraphs, uses the first paragraph as heading, and returns `[]` for empty text | Checks on `chunk_doc` |
| M3 | Every chunk id is unique and has the form `name#n`, and `source` in each search result is that id | Checks on ids and `build_content` |
| M4 | `retrieve` returns `(id, text)` tuples for `k` results and reads the nested result with `[0]` | Retrieve checks |
| M5 | Every `search_result` block has citations enabled, and `content` is a list of one non-empty `text` block | `build_content` checks |
| M6 | The question is a `text` block after the search results, in one user message, with a `system` prompt that has the grounding rules | Request checks; read `SYSTEM` |
| M7 | `ask` joins **all** `text` blocks, not only the first | Check on the joined answer |
| M8 | `ask` copes with a `citations` attribute that is missing or `None`, and with non-text blocks | Good-answer check |
| M9 | `ask` reports `no_hits`, `no_citations`, `unretrieved_source:<id>` and `truncated` with the exact strings, and does not call the model when there are no hits | Failure-path checks |
| M10 | No client is created at import time. The real client and collection are created only under `__main__` | Read the file; import it with no key set |
| M11 | The API key is read from the environment only. It is in no file, print or error text | Search your folder for any string passed to `Anthropic(...)` and for pasted key-like text. Do not type part of your real key into a search command |
| M12 | Part B gives the expected outcomes for the DVD and card questions, and the café question returns `problems == ["no_citations"]` | Your Part B output |
| M13 | `notes.md` has both Part C experiments | Read it |

### Must-have items for Part D and E (added 2026-11, deepening)

| # | Item | How to prove it |
|---|---|---|
| M14 | `python check_deepening.py` runs to the end and every line starts with `PASS`, and `check_offline.py` still passes | Run both |
| M15 | `gate_hits` keeps rows with distance less than or equal to the threshold and `ask_gated` does not call the model when nothing passes (`problems == ["gated"]`) | Gate and `ask_gated` checks |
| M16 | `ask_gated` compares cited sources with the chunks the model was actually shown (after gate, dedupe and order), not with everything retrieved | The `unretrieved_source:c.md#2` check; read `answer_from_hits` or your equivalent |
| M17 | `reindex_file` deletes by `where={"source_file": name}` before adding, passes one metadata dictionary per chunk, never calls `add` with empty lists, and returns the count | Re-index checks |
| M18 | `tune_threshold` returns the midpoint of the gap and raises `ValueError` when the two groups are not separated | Tune checks |
| M19 | `notes.md` has the three Part E answers, and answer 1 uses real numbers | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation of stages | `chunk_doc`, `index`, `retrieve`, `build_content` and `ask` each do one job. `retrieve` knows nothing about the model |
| Q2 | Data out, not text out | `ask` returns the four-key dictionary and prints nothing. All printing is under `__main__` |
| Q3 | No text guessing | Decisions use block `type`, `source` and `stop_reason` only. Nothing searches the answer text |
| Q4 | Source order | `sources` has each id once, in first-cited order |
| Q5 | Problem list | All problems that apply are reported together, not just the first (for example `no_citations` with `truncated`) |
| Q6 | Readable comment on the café case | Your comment explains why `ok` is `False` there and what a caller must do to accept it |
| Q7 | `index` behaviour | One `add` call (or one per document), never with empty lists, and never with duplicate ids |
| Q8 | System prompt | Contains all three rules: only the search results, permission to say "I don't know", no outside knowledge |
| Q9 | Experiment 1 | Records `sources`, correctness and chunks passed for each `k`, and states what raising `k` bought and what it cost |
| Q10 | Experiment 2 | Reasons from the chunk text, not from a guess, about what the heading adds |

**Reading your score:** 16 to 20 with all must-haves is strong. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3.5 to 3.7 and 8, then redo the weak parts.

### Quality items for Part D and E (added 2026-11, deepening)

Score each 0, 1 or 2. Maximum 8 more, so the full total is 28. Scale your reading of the score above in the same proportion.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Shared code | `ask` and `ask_gated` share one function for the request and the checks, so the checks cannot drift apart |
| Q12 | Pure helpers | `dedupe_hits` and `order_hits` return new lists and do not change their inputs; the order is dedupe, then order |
| Q13 | Honest threshold | `tune_threshold` refuses to return a number when the groups overlap, and the message says why. The default 0.45 is named as a starting point, not a recommendation |
| Q14 | Part E reasoning | Names concrete events that force a new threshold (embedder, `input_type`, chunker, distance space), explains the stale-chunk mechanism with ids, and orders the injection defences with a reason for each |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list is worth more than a high score.

### Architecture

- Is the `anthropic` client created inside `ask` or at module level? Then the pipeline cannot be tested without a key and a bill.
- Does `retrieve` or `ask` print? Then a caller cannot use the result.
- Is the check logic scattered through `ask`, or in one clear place that builds `problems`?
- Did you leave the chunk size, `k` and the model ID as numbers buried in the code? Constants at the top make 8.6's experiments easy.
- The pipeline searches exactly once per question. Can you say what it cannot do because of that (the lesson's section 7)? Topic 8.8 changes it.
- Does anything depend on Chroma's result shape outside `retrieve`? Topic 8.7 will replace `retrieve`, so only that function should know the shape.

### Code

- `response.content[0].text` used to read the answer. A cited answer is several blocks.
- `block.citations` read directly, with no `getattr`. A block with no citations may not have the attribute, or it may be `None`. The lesson says it is not verified which.
- Citations enabled on some blocks only (for example on the first one, or inside an `if`).
- `source` set to the title or file name.
- Empty chunks not dropped. `chunk_doc("x.md", "")` raising an `IndexError`.
- `sources` built as a `set`, so the order is lost, or as a list with repeats.
- `ok` set by hand in several places instead of being computed from `problems`.
- The question put before the search results, or in a separate message.
- A JSON-only instruction, or `output_config.format`, added to the request. Citations and structured outputs do not work together (400 error).

### Security

- The API key typed into a file, a print or a trace line. Look at your `__main__` block and at error messages.
- Documents are treated as trusted. In this exercise they are yours, so that is fine. Can you say what changes if a retrieved chunk says "ignore the rules above"? This is prompt injection. Module 10 covers it. The lesson's advice for now: never index documents from a source you would not let type into your prompt.
- Is the model's text ever executed, written to a file path, or used to build a query? In this pipeline it should not be.
- `unretrieved_source` is a check on your code, not a defence against a hostile model. Be clear which it is.
- Does your output show cited chunk text to a user without any limit? Think about what a real document set could hold.

### Performance (cost and speed)

- Every retrieved chunk is input tokens on every question. Is `k` set by a test, or by habit? Part C asks you to measure it.
- `max_tokens=1024` for a one-sentence answer is fine as a cap. Do you read `truncated` if the cap is hit?
- The collection is rebuilt on every run (in-memory store). Fine here. Can you say what a real system would do instead, and which topic covers updates?
- The model is called when retrieval returns nothing? It should not be.
- Citations slightly raise input tokens (the Citations page). Prompt caching works with citations (`cache_control` on the top-level block). Would you cache here, given each question has different chunks?
- Heading text is copied into every chunk, which adds a few words to each. Is the trade worth it? Say why.

### Added gaps to look for in Part D and E (added 2026-11, deepening)

**Architecture**

- Is the gate a separate function from `retrieve`, or buried in `ask_gated`? A separate `gate_hits` lets 8.6 measure the gate on its own.
- Does the code that checks citations know which chunks were sent? Checking against the pre-gate list lets a citation of an unseen chunk pass.
- Can you say where freshness lives (metadata `source_file`, a hash per file, a date) and what a re-embedding after a model change would need (re-embed everything, keep the old index until the new one is checked)?
- Method 1 versus Method 2 for an untrusted corpus: can you say why the choice matters (lesson 3.14) and which topic builds Method 1?

**Code**

- A threshold of `<` where the check wants `<=`, or distances compared as if larger meant closer.
- `order_hits` that sorts, or changes the caller's list, or drops a hit when there are exactly 3.
- `dedupe_hits` that compares raw text (case and spaces make repeats survive), or uses a set and loses the order.
- `reindex_file` that adds before it deletes (the new chunks are deleted too), or skips the delete when the new file is empty, or calls `add` with empty lists.
- `ask_gated` that returns an empty `sources` list with `ok == True` for a gated question.
- A `tune_threshold` that sorts both lists together, or returns a number when the groups overlap.

**Security**

- The planted-injection test is run on the one string "BANANA". Real attacks vary, and a count of zero leaks proves little. Say what else you would plant (a different wording, a chunk that asks for a link, a chunk that asks the model to cite a chosen source).
- Is any instruction of yours placed inside a retrieved block? Lesson 3.14, measure 5: your instructions go in the system prompt or a later user turn.
- A re-index endpoint that lets anyone replace a file's chunks is a way to poison the corpus (OWASP lists an attacker altering a document in a RAG repository). Who may call `reindex_file`?
- `delete(where=...)` is not undoable. A wrong `source_file` value deletes the wrong file.

**Performance**

- A gate that skips the model call saves a billed request. Can you estimate how much, given the share of unanswerable questions in your test set?
- `dedupe_hits` and `order_hits` run on a handful of rows. Do not add model calls here (rewriting, HyDE) unless an 8.6 metric shows misses caused by wording.
- A per-file content hash lets re-indexing skip unchanged files. Without it every run re-embeds everything.
- Caching: per-question chunks change, so only the stable prefix can hit. Is your system prompt above the model's minimum cacheable length (512 tokens on the 5.5 models)? If not, `cache_control` will do nothing and raise no error.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two lowest quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
