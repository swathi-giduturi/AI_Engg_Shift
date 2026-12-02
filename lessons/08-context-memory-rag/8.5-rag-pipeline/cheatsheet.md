# 8.5 Cheat sheet: The RAG pipeline (chunking, retrieval, answering with citations)

**What it is:** split documents into chunks, retrieve the top-k for a question, give them to Claude as `search_result` blocks with citations on, then check the cited sources in code.

**Maturity:** pattern = **Established** (the lesson's own label, no source cited). `search_result` blocks and citations = `stable` on their docs pages. Best chunk size and best k = task-specific, test them.
**Cost:** the lab calls a model (small cost, API key needed). Retrieval runs locally, no account. The code is a **learning prototype**, "Not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| RAG | Retrieval-augmented generation: find relevant pieces, add them to the request, model answers from them |
| Chunk / chunking | One piece of a document / the act of splitting |
| Overlap | End of one chunk repeated at the start of the next (content team's own term) |
| Chunk id | Stable unique string, here `file#n`, e.g. `leave-policy.md#1` |
| Top-k | The k most similar chunks passed to the model |
| `search_result` block | Content block holding one chunk: `type`, `source`, `title`, `content` (+ optional `citations`, `cache_control`) |
| Citation | Pointer from part of the answer to the exact source text |
| Grounded | Every claim is supported by the supplied text |
| Hallucination | A claim the supplied text does not support |
| Fixed pipeline | Your code decides when to search: once per question |
| BM25 / reranking | Keyword-match ranking / second pass that re-orders results (previews, topic 8.7) |

## 2. How it works

```text
INDEXING (once):   documents -> chunk() -> index()  [collection.add(ids, documents)]
ANSWERING (each question):
  question -> retrieve() top-k -> answer(): one user message =
     [search_result x k (source=chunk id, citations on), text(question)]
  -> Claude -> several text blocks (some with citations) -> show(): verify
```

1. Chunk each document. 2. Give each chunk a unique id (file + `#` + number). 3. Add ids and texts to Chroma (it embeds for you).
4. Retrieve top-k with `collection.query`. 5. Build one `search_result` per chunk, then the question as a `text` block, all in one user message.
6. Call the model with a grounding `system` prompt. 7. Loop over all `text` blocks, join text, collect each citation `source`.
8. Verify: at least one citation, every cited `source` is one of the chunk ids retrieval returned.

Keep four separate functions (`chunk`, `index`, `retrieve`, `answer`): 8.6 scores `retrieve` alone, 8.7 swaps in a new one.

## 3. Syntax and commands

```bash
pip install anthropic chromadb      # Python 3.10+; key in ANTHROPIC_API_KEY
```

```python
import anthropic, chromadb
from anthropic.types import SearchResultBlockParam, TextBlockParam
client = anthropic.Anthropic()      # reads ANTHROPIC_API_KEY
MODEL = "claude-haiku-5-5"
collection = chromadb.Client().get_or_create_collection(name="policies")  # in-memory
```

```python
collection.add(ids=ids, documents=pieces)                       # ids: unique strings
res = collection.query(query_texts=[question], n_results=k)     # n_results defaults to 10
hits = list(zip(res["ids"][0], res["documents"][0]))           # [0] = our one question
```

```python
SearchResultBlockParam(type="search_result", source=chunk_id,
    title=chunk_id.split("#")[0],
    content=[TextBlockParam(type="text", text=text)],
    citations={"enabled": True})
```

```python
client.messages.create(model=MODEL, max_tokens=1024, system=SYSTEM,
    messages=[{"role": "user", "content": content}])   # blocks first, question text last
```

```python
for block in response.content:
    if block.type != "text": continue
    for c in getattr(block, "citations", None) or []:
        cited.add(c.source)            # also: c.cited_text, c.title, c.search_result_index
```

Citation fields: `type: "search_result_location"`, `cited_text`, `source`, `title`, `search_result_index`, `start_block_index`, `end_block_index`.
Grounding prompt: "Answer using only the search results ... say "I don't know" ... Do not use outside knowledge."
Voyage only: `vo.embed(..., input_type="document")` for chunks, `"query"` for the question.

## 4. Decision rules

- Use `search_result` blocks in a user message (Method 2) when your code searches once per question. Use a tool that returns them (Method 1) when the model should decide when to search: that is topic 8.8.
- Put the chunk id in `source` when you want to look the citation up in your store. Not the file name or title.
- Use smaller chunks when you want finer citation boundaries; not when losing context (which policy a chunk is from) would hurt.
- Raise k when the right chunk is being missed; not when tokens are tight or answers wander. Test on your own data.
- Chunk on logical boundaries and keep identifying context with each chunk; not blind word counts.
- Use the citations feature, not "list your sources" in the prompt: `cited_text` is not output tokens, pointers are valid, and it cites better. Cost: enabling it slightly increases input tokens.
- Use `document` blocks with `citations.enabled=true` for sentence-level citations (`char_location`); not when you want your own `source` string back.
- Skip RAG when the whole document set fits in every request (content team's judgement), when you need strict structured output in the same call, or when sources are not text.

## 5. Common mistakes

- Citations not enabled (answer fine, no `citations`) -> `citations={"enabled": True}` on every block.
- Citations on some blocks only -> error; all on or all off.
- `source` = file name or title -> use the chunk id.
- Reading only `response.content[0]` -> loop over all `text` blocks.
- No code check after the call -> check citation present and each source was retrieved.
- No "I don't know" permission -> state it in `system`, use only provided results.
- Too many chunks -> lower k, retest.
- Chunks meaningless alone -> chunk on logical boundaries and keep identifying context with the chunk.
- JSON-only prompt or `output_config.format` with citations -> 400 or lost citations; ask one line per field, parse yourself.
- Empty `text` in a block -> drop empty chunks before indexing.
- Duplicate chunk ids -> build id from file name and chunk number.
- Voyage `input_type` omitted -> `"document"` / `"query"`.

## 6. Numbers and limits

- Chunks "usually no more than a few hundred tokens" (contextual-retrieval).
- Anthropic tested 5, 10, 20 chunks; 20 best for their data; too many can distract (contextual-retrieval).
- Plain embedding retrieval missed the right chunk in the top 20 in 5.7% of cases. Contextual Retrieval (model-written 50-100 token context per chunk): 3.7% (-35%) with embeddings alone; with BM25 2.9% (-49%); with reranking 1.9% (-67%) (contextual-retrieval).
- `search_result`: user messages only, text only, no images; citations all-or-nothing (search-results).
- Citations + `output_config.format` = 400 error (citations page).
- `n_results` default 10; `chromadb.Client()` loses data on exit (chroma).
- All four models listed have a 1M token context window; `claude-haiku-5-5` is the lowest-priced and supports citations (models, citations).
- Grounding rules "don't eliminate" hallucinations (reduce-hallucinations).

## 7. Interview one-liners

1. **Walk through RAG?** Index once (chunk, id, add to vector DB); per question retrieve top-k, send one user message of `search_result` blocks plus the question, read cited `text` blocks, verify. Fixed pipeline, one search per question.
2. **Why is a citation trustworthy?** The API guarantees valid pointers to what you sent; it does not force the model to stay inside your documents, and grounding is not guaranteed. Put the chunk id in `source` and check in code.
3. **How to choose chunk size and k?** No single value; test on your own data. Smaller = finer citations, less context. Larger k = fewer misses, more tokens and distraction.
4. **Model answers outside the documents?** Add grounding rules (use only the provided documents, permission to say "I don't know"), citations and a code check. They reduce but do not eliminate it.
5. **When not RAG, and risks?** Skip when everything fits in the request, output must be strict structured, or sources are not text. Risks: retrieval misses, lost context, prompt injection (documents are untrusted input; module 10).

## 8. Limits, alternatives and real-world use

- Limits: retrieval can miss; chunks lose context; grounding is not guaranteed; a citation may be missing (lesson's own precaution: check every answer); text only; one search per question in a fixed pipeline.
- Trade-offs: smaller chunks = finer citation boundaries but more lost context; larger k = better chance the right chunk is included but more tokens and distraction. No single right value, test on your data.
- Alternatives: `document` blocks (sentence-level `char_location`); Method 1 search tool (topic 8.8); Contextual Retrieval, hybrid search, reranking (topic 8.7); a different embedder such as Voyage AI (vectors normalized to length 1, so dot-product = cosine).
- Real-world use: same four functions; chunks follow document structure and carry context; store on disk or hosted and updated when documents change; k chosen by testing; UI turns each `source` into a link; code checks every answer.
- Cost: every retrieved chunk is input tokens on every question; `cache_control` goes on the top-level block (generated citation blocks cannot be cached directly).
- Security (lesson's own advice): documents are untrusted input; retrieved text can look like an instruction (prompt injection, module 10).

## 8b. Deepening additions: key facts (added 2026-11, deepening)

**Chunking**
- LangChain `RecursiveCharacterTextSplitter`: separators `["\n\n", "\n", " ", ""]`; docs say start here. Base defaults `chunk_size=4000`, `chunk_overlap=200`, `length_function=len` (characters!), `keep_separator=False` (True for Recursive), `add_start_index=False`. Overlap > size raises `ValueError`.
- Token sizing: `from_tiktoken_encoder(...)`; tiktoken only approximates Claude tokens. Pip name `langchain-text-splitters` is inferred, not confirmed.
- Unstructured: `basic` (fill chunks) vs `by_title` (new section at each `Title`). `max_characters` 500, `new_after_n_chars` = max, `overlap` 0 (only for oversized chunks), `combine_text_under_n_chars` (by_title only). `Table` always isolated.
- Parent-child (`ParentDocumentRetriever`): embed small, return the larger parent. Late chunking (arXiv 2409.04701) and Voyage `voyage-context-4` via `contextualized_embed()` (120,000 tokens only with `enable_auto_chunking`, else 32,000 total) keep document context in chunk vectors.
- Citation granularity: plain-text `document` = sentences; custom content = one block is the smallest citable unit.
- Not documented in sources read: semantic chunking, sentence-window retrieval.

**Ingestion**
- Claude PDF limits: 128 MB, 600 pages (100 if context under 1M), no encrypted PDFs; pages are read as images. `.docx`/`.xlsx` not allowed in `document` blocks.
- Unstructured `partition()` elements: `Title`, `NarrativeText`, `ListItem`, `Table`, `PageBreak`, `Header`, `Footer`. PDF `strategy`: `auto` (default), `fast` (text PDFs), `hi_res`, `ocr_only` (scans).
- Voyage `voyage-multimodal-3.5` via `multimodal_embed()`. `search_result` stays text only.
- Dedup, boilerplate removal, metadata extraction: team advice only (hash normalized text, drop empty chunks, keep `source_file` and date).

**Query side**
- Multi-query = LLM writes queries, return the unique union (dedupe by id). HyDE = embed an invented answer passage, never show it. Rerank: retrieve wide (Anthropic 150), keep few (20); Voyage `rerank-3` / `rerank-3-lite` are cross-encoders. Decomposition and routing: no source.
- Voyage `input_type` adds a prefix: "Represent the query for retrieving supporting documents: " vs "Represent the document for retrieval: ".

**Prompt building**
- Lost in the middle (arXiv 2307.03172): best at start or end of context. Anthropic: long documents first, question last (up to 30% better in tests); `<document>` / `<document_content>` / `<source>` tags for plain text; ask for quotes first. Best chunk first, second best last = team reasoning.
- `document` blocks: `title` and `context` are visible but not citable; use `context` for dates and versions.

**No relevant result**
- `query` always returns k results. Chroma space: `l2` (default), `cosine`, `ip`, set at creation via `configuration={"hnsw": {"space": "cosine"}}`. Tune the distance gate on answerable vs unanswerable questions; re-tune on any embedder, `input_type`, chunker or space change. Gate fails: skip the model call, say "I do not know".

**Re-indexing (Chroma)**
- `upsert` adds or updates. `update` on a missing id: logged and ignored. `delete(ids=[...])` or `delete(where=...)`: cannot be undone. `where` operators: `$eq $gt $gte $lte $and $or $in $nin $contains $not_contains`. Store `source_file`; delete by it, then add. Otherwise a shorter file leaves stale `#n` chunks.

**Caching, streaming, cost**
- `cache_control: {"type": "ephemeral"}` (add `"ttl": "1h"` for 1 hour). Default 5 min. Write 1.25x (5 min) / 2x (1 h); read 0.1x (0.05x on Sonnet 5.5 and Opus 5.5). Minimum 512 tokens on Sonnet/Opus/Haiku 5.5; shorter = no caching, no error.
- Cache order `tools` > `system` > `messages`. Toggling citations invalidates `system` and `messages`. Usage: `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens`.
- Per-question RAG: chunks change, so cache the stable prefix (team conclusion).
- Streaming: `citations_delta` arrives inside `content_block_delta`, one citation each. `text_stream` yields text only. No sourced Python loop for citations.
- Contextual Retrieval context generation: $1.02 per million document tokens (article-era prices).

**Decision rules**
- Knowledge base under 200,000 tokens: Anthropic says you may skip RAG (article-era; current models have 1M windows, no updated threshold). Fine-tuning vs RAG: no source; team view is style yes, changing facts no.
- GraphRAG (arXiv 2404.16130, global questions) and RAPTOR (arXiv 2401.18059, summary tree): Experimental, abstracts only.

**Injection in chunks**
- Indirect injection = trusted user, untrusted content. Anthropic: untrusted content only in `tool_result`; say what it is; system-prompt policy; JSON-encode; own instructions in a user turn after the result; least privilege; screen with a small classifier (`{"injection_suspected": boolean}`, refusal counts as positive); red-team. OWASP: RAG does not fully mitigate injection.
- Method 2 (`search_result` in a user message) vs "tool results only": the docs do not say how instructions inside `search_result` are weighed, so use Method 1 for untrusted corpora. A `tool_result` with any `search_result` must hold only `search_result` blocks, so JSON-encoding and citing do not mix.
- Citations: Messages API yes, Managed Agents no.

**Added mistakes:** stale chunks after shrink; no distance gate; copied thresholds; characters vs tokens; overlap > size; scanned PDF with `fast`; answer buried in the middle; chunk text obeyed as instructions; `text` block mixed into a `search_result` tool result; expecting cache hits under 512 tokens; query rewriting without a measured need.

**Maturity:** Established = recursive/structure chunking, top-k plus rerank, `cache_control`, citations. Emerging = Contextual Retrieval, contextualized embeddings, late chunking, HyDE. Experimental = GraphRAG, RAPTOR (team labels).
**Unverified (check in lab):** distance threshold value, `rerank()` and `contextualized_embed()` signatures, `citations_delta` Python loop, `delete()` with no match, cache on `search_result` across questions. No code has been run.

## 9. Links

- Search results: https://platform.claude.com/docs/en/build-with-claude/search-results (Essential, 40 min)
- Citations: https://platform.claude.com/docs/en/build-with-claude/citations (Essential, 30 min)
- Contextual Retrieval: https://www.anthropic.com/news/contextual-retrieval (Essential, 20 min)
- Reduce hallucinations: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations (Essential, 10 min)
- Models overview: https://platform.claude.com/docs/en/models/overview (Essential, 10 min)
- Mitigate jailbreaks and prompt injections: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks (Essential, 15 min)
- Prompt caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching (Essential, 25 min)
- Streaming: https://platform.claude.com/docs/en/build-with-claude/streaming (Essential, 15 min)
- Lost in the Middle: https://arxiv.org/abs/2307.03172 (Essential, 10 min)
- PDF support: https://platform.claude.com/docs/en/build-with-claude/pdf-support (Optional, 15 min)
- Unstructured chunking: https://docs.unstructured.io/open-source/core-functionality/chunking (Optional, 20 min)
- LangChain splitters: https://docs.langchain.com/oss/python/integrations/splitters/index (Optional, 10 min)
