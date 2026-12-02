# Review — 8.5 The RAG pipeline: chunking, retrieval, answering with citations

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 6 (Blockers: 0)
- New problems from the fixes: none. I checked item 1 against the live Search results page. resources.md fact 10b (line 20) now quotes the four citation-field definitions, the 'whole blocks, not substrings' sentence, and the 'Combining both methods' sentence 'search_result_index counts all search_result blocks in request order, regardless of source'. All of them match the page word for word (page lines 1286-1291 and 1340). I checked item 2 the same way. C7 (line 115) now quotes the 'Cache control' sentence 'Add cache_control on the search result block to cache it for reuse across requests.' and the 'Next steps' sentence 'Cache search results with cache_control to reduce cost and latency on repeated requests.' Both match the page (lines 2115 and 2208), and the team's conclusion in C7 is kept. Minor items 3-7 were left unchanged as instructed.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md: Section 10, last 'Not verified' bullet (line 1079: 'No code, old or added, has been run'), and the cheatsheet.md section 8b 'Unverified' line ('No code has been run'), contradict code-check.md. code-check.md records that the offline blocks were run on 2026-11-27 and matched: lab Steps 13-20, debug faults 1-3, and solution Part 1. FIX: Reword both lines to: 'No live code (API calls or Chroma) has been run. The offline blocks (lab Steps 13 to 20, debug faults 1 to 3) were run on 2026-11-27 and matched; see code-check.md.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lab.md: Step 2 'Why' (line 134) still says the step 'confirms the detail the lesson flagged as unverified: res["ids"][0]'. The lesson no longer flags this: Section 5 Part 2 and resources.md fact 27 source the nested shape. FIX: Change the sentence to 'This confirms the nested result shape the lesson describes (one inner list per question).'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md: Section 6 'Production detail' second bullet (line 791) and cheatsheet.md section 8b 'Caching' line (line 169) list only the 0.05x cache-read exception for Opus 5.5 and Sonnet 5.5. They leave out the 0.025x exception for Fable and Mythos 5.1 and 5.2, which resources.md C2 records. FIX: Add '(other per-model exceptions, such as 0.025x on Fable and Mythos 5.1 and 5.2, are in resources.md C2)'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md: These terms are used with no explanation and go beyond the 8.4 and 2.1 prerequisites: MinHash, pdfminer, detectron2_onnx, libmagic and Tesseract (3.9), Contriever (3.10), the 'hnsw' configuration key (3.12), and QuALITY (7). FIX: Add a one-line gloss at the first use of each term.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/code-check.md: Under 'Deepening run', 'Notes on the results', the note wrongly says the fault 4 proof 'needs the full debug run with Chroma'. debug_rag.py runs offline. The fault 4 'stored ids' output in solution.md has only been traced by hand. FIX: Run debug_rag.py offline with all four fixes applied, compare the result with solution.md's 'stored ids' block and carry-over citations, then correct the note.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/review.md: The status record is housekeeping and is out of date. Current-status items 1 and 2 are now closed, but the block still lists them as open. FIX: The parent agent updates review.md: round count, closed items, open items and links checked.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 8 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 19 run, 13 passed, 0 reported failures before fixes; not run: 6 of 19 blocks were not run, only py_compile checked (all compile OK): D01 (lesson Part 4, needs Parts 1-3 Chroma and live API), D02 (lesson Part 5, needs Chroma, chromadb not installed), D05 (lesson production detail, live request fragment), D14 (lab Step 18 part B, live API), D17 (exercise Part D check, needs learner faq_rag and chromadb), D19 (solution Part 3 reference, live API). Of the 13 run, 10 matched expected output exactly (D06-D13, D15, D16), 3 had no expected output in the text (D03, D04, D18). Six lab blocks (D07-D11, D15) and D08 failed only when run standalone with NameError because they depend on earlier steps; they passed when run cumulatively in step order. No API key was set and no live call was made. The debug.md fourth fault is a list item, not under a marked heading, so it was not counted. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/code-check.md under "## Deepening run (2026-11-27)". Copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.5/.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/search-results: matched. The four citation-field definitions, the cache_control 'reuse across requests' and 'repeated requests' sentences, and the RAG attribution sentence all appear on the page, but the field definitions and the cache sentences are missing from resources.md (items 1 and 2). https://platform.claude.com/docs/en/build-with-claude/prompt-caching: matched. Write prices of 1.25x and 2x, read price of 0.1x with exceptions of 0.05x (Opus and Sonnet 5.5) and 0.025x (Fable and Mythos 5.1 and 5.2), a 512-token minimum on the 5.5 models, no error below the minimum, the tools, system, messages invalidation order, a citations toggle invalidating system and messages, the usage formula, the 5-minute default and the ttl "1h" option. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks: matched. The direct versus indirect split, untrusted content only in tool_result, saying what the content is, a system-prompt policy with an untrusted_content_policy example, JSON-encoding, no own instructions in tool results, least privilege, a Haiku 5.5 screening call with an injection_suspected schema and a refusal treated as positive, red-teaming, and continuous monitoring.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/resources.md — Section 1, fact 10 (also used by lesson.md 3.6 line 151, the 3.9 citation table row at line 238, and lab.md Step 4): The lesson and lab quote the Search results page's definitions word for word. search_result_index is the "0-based index of the cited search result among all search_result blocks in the request, in the order they appear (across all messages and tool results)". start_block_index is "0-based". end_block_index is the "Exclusive end index ... Always greater than start_block_index". cited_text "Equals the contents of content[start_block_index:end_block_index] joined together". None of these definitions is in resources.md. Fact 10 lists only the field names. I opened the page and it does say all of this, so the claim is correct, but the brief does not back it. FIX: Add a key fact under fact 10 with the four verbatim field definitions from the page's citation-field table. Also add the sentence "search_result_index counts all search_result blocks in request order, regardless of source", with the Search results URL.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/resources.md — Section 1B-7, fact C7 (lesson.md section 6, 'Production detail', line 802): The lesson quotes two sentences from the Search results page. One is "Add cache_control on the search result block to cache it for reuse across requests". The other is the tip "Cache search results with cache_control to reduce cost and latency on repeated requests." Neither sentence is in resources.md. C7 says only that the page lists cache_control as an optional field, which makes the brief look less informed than the lesson. I confirmed both sentences on the page. FIX: Add both quotes to C7 with the Search results URL. Keep C7's team conclusion that per-question chunk sets rarely repeat, so savings across different questions remain untested.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md — Section 10, last 'Not verified' bullet ('No code, old or added, has been run'); also cheatsheet.md section 8b, 'Unverified' line ('No code has been run'): These lines contradict code-check.md, which records that on 2026-11-27 the offline blocks ran and matched their expected output. Those blocks are lab Steps 13 to 20, the debug task as given and as fixed for faults 1 to 3, and the solution's Part 1 against check_offline.py with a stub. The statements say less than what was actually done, so a learner gets the wrong picture of what was tested. FIX: Reword to: "No live code (API calls or Chroma) has been run. The offline blocks (lab Steps 13 to 20, debug faults 1 to 3) were run on 2026-11-27 and matched; see code-check.md."
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lab.md — Step 2, 'Why' paragraph: The lab says the step "confirms the detail the lesson flagged as unverified: res["ids"][0]". The lesson no longer flags this as unverified. Section 5, Part 2 cites the Chroma getting-started page for the nested shape, and resources.md fact 27 records it. This is a leftover contradiction between the old and new text. FIX: Change the sentence to "This confirms the nested result shape the lesson describes (one inner list per question)."
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md — Section 6, 'Production detail added in the deepening pass', second bullet; cheatsheet.md section 8b, 'Caching' line: The text gives the cache-read price as 0.1x, with an exception of 0.05x on Opus 5.5 and Sonnet 5.5 only. resources.md C2 and the Prompt caching page (checked) also list 0.025x for Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1. This is not wrong for the models the lesson uses, but the list of exceptions is incomplete. FIX: Add: "(other per-model exceptions, such as 0.025x on Fable and Mythos 5.1 and 5.2, are in resources.md C2)".
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md — Sections 3.9 (MinHash, pdfminer, detectron2_onnx, libmagic, Tesseract), 3.10 (Contriever), 3.12 (the "hnsw" configuration key) and 7 (QuALITY): Several terms appear in the new material with no explanation, and they go beyond the prerequisites 8.4 and 2.1. FIX: Add a short gloss at first use of each, for example: MinHash is a method for spotting near-duplicate texts; pdfminer is a PDF text-extraction library; detectron2 is a layout-detection model; libmagic detects file types from their content; HNSW is the index Chroma uses for nearest-neighbour search; QuALITY is a long-document question-answering benchmark; Contriever is an unsupervised dense retriever.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/code-check.md — 'Deepening run', 'Notes on the results': the Solution Fault 4 bullet and the 'Not covered' bullet: The code check says the fault 4 proof output "needs the full debug run with Chroma". That is wrong: debug_rag.py uses an offline stand-in store and needs no Chroma. As a result, the expected 'stored ids' line for fault 4 in solution.md has only been traced by hand. I re-traced the scores: 7 against 2 for the stale chunk, and 2/2/1 after the fix. They hold, but the output was never run. FIX: Run debug_rag.py offline with all four fixes applied and compare the result with the 'stored ids' block and the carry-over citations in solution.md. Then correct the note.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/review.md — 'Open items' 1, 2, 3 and 5: The record is out of date. Items 1, 2, 3 and 5 are now fixed: exercise.md and debug.md have their 'Not run' lines, the index-field rule is in lesson 3.6, and 'token' and 'embedder' are glossed in 3.2 and 3.4. The record does not describe round 3 of the deepening. FIX: Update review.md: the round number, which items are closed, and this round's open items and checked links. This is housekeeping for the parent agent.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/resources.md. I added key-facts block 1B (subsections 1B-1 to 1B-11) and section 9, covering setup, 4 reference code samples (D to G), versions, resources, maturity, team advice and could-not-verify. Each added heading is marked "(added 2026-11, deepening)". The two earlier "could not verify" bullets that are now resolved were marked resolved. I ran no code. I had no Grep tool, so I read DEPTH_AUDIT.md in chunks to find the 8.5 section.

Audit bullets, in the audit's order:

Missing subtopics
- Chunking beyond fixed windows (recursive, structure-aware, semantic, sentence windows, parent-child, late chunking, token sizing): PARTLY VERIFIED. Recursive, structure-aware, parent-child, late chunking and token sizing are sourced. Semantic chunking and sentence windows are NOT VERIFIED (no official page defines them).
- Document ingestion (PDF, HTML, tables, OCR, cleaning, dedup, metadata): PARTLY VERIFIED. PDF, OCR, tables and parsing are sourced. Dedup, cleaning and metadata-extraction recipes are NOT VERIFIED.
- Query-side techniques: PARTLY VERIFIED. HyDE, multi-query, rewriting and reranking are sourced. Decomposition and routing are NOT VERIFIED.
- Prompt building (chunk order, dedup, metadata, conflicting sources): PARTLY VERIFIED. Chunk order, XML structure and metadata are sourced. Procedures for conflicting or outdated sources and dedup are team advice only.
- Detecting "no relevant result": PARTLY VERIFIED. Chroma returns n nearest regardless, distance spaces are sourced, and "No results found" and "I don't know" are sourced. No recommended threshold exists in any source.
- Incremental re-indexing and freshness: VERIFIED for Chroma upsert, update and delete. Migrating between embedding models is NOT VERIFIED.
- Prompt caching, latency budget, streaming cited answers: PARTLY VERIFIED. Caching and `citations_delta` are sourced. A latency budget and a Python loop that collects `citations_delta` events are NOT VERIFIED.
- RAG vs long context vs fine-tuning: PARTLY VERIFIED. The 200k-token statement is sourced, but it predates the 1M windows now listed. The fine-tuning comparison is NOT VERIFIED.
- GraphRAG, RAPTOR, multimodal RAG: PARTLY VERIFIED. Only the paper abstracts and the Voyage multimodal models were opened.
- Prompt injection in retrieved chunks: VERIFIED. Sources are Anthropic's mitigation page and OWASP LLM01.

Shallow sections
- Chunking, one paragraph: closed (see the chunking items above).
- Top-k, two vendor citations: PARTLY VERIFIED. I added the 150 to 20 rerank, the "lost in the middle" paper, and the long-context advice.
- Security, one bullet: VERIFIED (1B-10).
- Later Citations page parts (PDF, streaming): VERIFIED (read).

No existing facts were found to be outdated.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md (new sections 3.8-3.14, extended flow, cache/stream internals, code Parts 4-7, production, RAG vs long context, advanced patterns, mistakes 13-23, prompts 4-6, sources), and updated cheatsheet.md (new section 8b plus links). Every audit bullet is covered. Everything the brief could not verify is stated plainly, e.g. semantic chunking, dedup, decomposition and routing, the citations_delta Python loop, and rerank() signatures. code-check.md and CODE_CHECK.md showed no real defects in my files. Not run; Grep was disabled, so I read DEPTH_AUDIT.md in full. I did not re-read the edited lesson.
- Practice Builder: Edited the 8.5 practice set in place at /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/. I did not run any code, and the expected outputs in the new steps are traced by hand. I did not touch lesson.md or resources.md.

**Audit section:** Grep was disabled, so I could not read the "8.5" audit section directly. I worked from DEPTH_AUDIT.md lines 391–408, which I found by reading the file. The lesson and resources were already deepened, so I only extended the practice files.

**Changes:**
- **lab.md:** new Steps 13–21, all offline except the optional live Step 18B, which sends 4 short requests. They cover:
  - a no-result gate tuned on two groups of questions;
  - the stale-chunk trap and the delete-then-add fix;
  - paragraph chunking against word windows;
  - dedupe and chunk order;
  - a planted-injection test;
  - cache usage and cost;
  - collecting citations from stream events.
- **exercise.md:** Part D (7 functions plus the offline `check_deepening.py`) and Part E (notes on thresholds, freshness and injection).
- **debug.md:** fourth planted fault, re-indexing without deleting old chunks.
- **solution.md:** fault 4, Part D reference code, Part E answers.
- **rubric.md:** must-haves M14–M19, quality items Q11–Q14, and gaps under all four headings.
- **quiz.md:** questions 11–17.
- **interview.md:** senior questions 6–9.

**code-check fixes (solution.md):** removed a mention of a "remote-work" chunk that the debug document set does not contain, and corrected the claim that the debug copy of `show` has a `cited - allowed` check. The debug stand-in collection is now dict-based, but the earlier outputs for faults 1–3 are unchanged.

**Not verifiable from the sources:**
- The stream-event field names in lab Step 20 (`index`, `delta`, `text`, `citation`) are an assumption; the lab flags this.
- What Chroma `add` does with a duplicate id was not verified.
- The untrusted-content policy sentence in lab Step 18B is my own wording, not Anthropic's.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/build-with-claude/search-results: matched (citations off by default, all-or-nothing, tool_result must be all search_result, 'No results found.', user messages only, 'Break long content into logical text blocks', RAG sentence). https://www.anthropic.com/news/contextual-retrieval: matched (a few hundred tokens, 3% revenue example, 35%/49%/67% and 5.7% to 3.7%, 5/10/20 chunks with 20 best, 50-100 token context). https://platform.claude.com/docs/en/build-with-claude/citations: matched (cited_text not in output tokens, valid pointers, more likely to cite relevant quotes, 400 with structured outputs, RAG chunks as plain text documents). Also opened and matched: models overview, reduce-hallucinations, embeddings, Chroma getting-started.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/exercise.md — top of file, and section 3 Part A (check_offline.py) and Part B expectations: No 'Not run by the content team' line anywhere. The file ships a 60-line checker (check_offline.py) and says 'Every line must start with PASS'. It also gives expected live outputs (sources borrowing.md#0 and membership.md#1). The content team did not run the checker or the live code. The 2.2 reference topic has this line in its exercise.md. lab.md and solution.md have it. FIX: Add near the top: 'Not run by the content team: check_offline.py and the expected Part B outputs were traced by hand, not executed. If a check fails and your code matches the spec, suspect the checker too.'
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/debug.md — top of file / 'The code' section: No 'Not run' line. debug_rag.py (with its fake store and fake model) has never been executed by the content team. The expected output in solution.md (two labels, leave#0 then expenses#0) was hand-traced. I re-traced it and it holds, but the learner is not told it was not run. FIX: Add one line at the top: 'Not run by the content team: the stand-ins and the expected output were traced by hand. If your output differs, print hits and response.content before assuming your fix is wrong.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md and resources.md — lesson section 3.6 (index fields bullet) and section 10 'Not verified'; resources.md section 8: Both files say the meaning of search_result_index, start_block_index and end_block_index is unknown. The Search results page does explain at least one of them: 'search_result_index counts all search_result blocks in request order, regardless of source'. The lesson leaves a learner with no stated rule when one exists on a page already listed as a source. This is not a false statement. It is a gap. FIX: Add the quoted rule to resources.md as a key fact (with the Search results URL). In lesson 3.6, state that search_result_index counts search_result blocks in request order. Keep the lab Step 4 check as a confirmation. Remove or narrow the 'not verified' bullet for that index.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/review.md — header and notes: Status is 'NOT REVIEWED' with 'Review rounds: 1' and 'Practice Builder: no reply', although the practice files now exist and this is round 3. The record does not match the folder. (Housekeeping for the parent agent. I wrote nothing.) FIX: Parent agent updates review.md: round count, status, open items listed here, and the links checked.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md — section 3.2 and 3.4 (first use of 'tokens', 'embedder'): 'Tokens' is used in 3.2 ('a few hundred tokens') with no definition. It is covered by the 2.1 prerequisite, but the lesson does not say so there. 'Embedder' appears in 3.4 before it is defined (3.4 defines embedding only via the 8.4/8.3 reference in section 2). FIX: Add a short clause at first use: 'tokens (the units the model counts, from 2.1)' and 'an embedder (the tool that turns text into an embedding)'.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/resources.md with all eight sections and 25 key facts. Could not verify:
- Which vector store and embedder topics 8.3 and 8.4 use (no lesson.md existed yet).
- Whether the forced `tool_choice` in reference sample A works on `claude-sonnet-5-5`; no code was run.
- The Citations page was read only to its "Feature compatibility" section, so streaming and PDF parts are unread.
- The long-context prompting section was not read.
- Chroma `where` filters and persistence were not on the page I read.
- Voyage and Anthropic pricing pages were not opened.
- `anthropic` 2.14.0 came from a processed PyPI summary.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md

Missing from the 8.5 brief:
- Chroma collection creation (`get_or_create_collection`) and the nested `query` result shape (`res["ids"][0]`). Taken from the 8.4 brief and flagged in the lesson.
- Meaning of the citation index fields.
- Long-document prompt placement advice.

Unsure:
- The lesson uses Method 2 (direct `search_result` blocks), because 2.2 is not a prerequisite.
- `claude-haiku-5-5` was my choice; the docs example uses opus.
- Whether `citations` is absent or empty on uncited blocks; the code uses `getattr`.
- The 8.3 lesson.md appeared mid-run and was not read, so names are not aligned with it.

No code was run.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/08-context-memory-rag/8.5-rag-pipeline/. No code was run.

Not done or unverified:
- Chroma's default embedder, and whether it downloads on first use, are not in the inputs. The lab flags this.
- The lab asks the learner to work out the citation index fields by printing them.
- Live results for the chunk-size and k experiments cannot be predicted, so the docs give expectations only.
- The exercise and debug task have free offline checks that use fake clients.
- The lab's cost estimate comes from the listed haiku prices. The pricing page was not opened.
- No notes in TOPICS.md name 8.5.
