# Lab 8: a policy question-answering agent with measured results

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

This is the module lab for module 8. It is one build that combines every topic in the module. You build it on your own. The files in this folder tell you what to build, give you fallbacks if your earlier work is broken, and give you a reference to check against afterwards.

## Goal

Build a question-answering agent over a synthetic set of company policy documents. By the end it has:

- chunking and a vector index,
- hybrid search and a reranker,
- cited answers that you check in code,
- memory that survives a restart,
- a context budget with compaction,
- a golden dataset with numbers you measured.

You finish with a one-page report. Every number in it must come from your own runs.

## What it combines

| Topic | What you use from it | Source files |
|---|---|---|
| 8.1 Context engineering | Measure tokens per turn, set a budget, trim tool results, compact on demand | `lessons/08-context-memory-rag/8.1-context-engineering/lesson.md`, `resources.md` |
| 8.2 Agent memory | A memory handler with the six commands, path checks, a restart test, a correction | `lessons/08-context-memory-rag/8.2-agent-memory/lesson.md`, `resources.md` |
| 8.3 Embeddings | Why a text ranks where it does; one model for documents and questions | `lessons/08-context-memory-rag/8.3-embeddings/lesson.md`, `resources.md` |
| 8.4 Vector databases | Chroma collection, stable ids, metadata, filter, upsert | `lessons/08-context-memory-rag/8.4-vector-databases/lesson.md`, `resources.md` |
| 8.5 RAG pipeline | Chunk, index, retrieve, answer with `search_result` citations, verify citations | `lessons/08-context-memory-rag/8.5-rag-pipeline/lesson.md`, `resources.md` |
| 8.6 RAG evaluation | Golden dataset, Precision@K, Recall@K, MRR, groundedness | `lessons/08-context-memory-rag/8.6-rag-evaluation/lesson.md`, `resources.md` |
| 8.7 Hybrid search and reranking | BM25, rank fusion, a cross-encoder reranker, measured effect | `lessons/08-context-memory-rag/8.7-hybrid-search-and-reranking/lesson.md`, `resources.md` |
| 8.8 Agent-driven retrieval | A search tool for the agent; compare with the fixed pipeline | `lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md`, `resources.md` |

The Lab 8 row in `curriculum/TOPICS.md` says: "A question-answering agent over a synthetic policy document set: chunking, hybrid search, reranking, cited answers, memory across sessions, a context budget, and a golden dataset with measured results." Needs 8.1 to 8.8. Estimated 5 hours.

`curriculum/GAP_ANALYSIS.md` Step 6 ("Extend module labs") lists extensions for Labs 2, 4, 5, 10 and 13 only. It lists none for Lab 8. So this lab has no gap-analysis extension. The optional stretch goals at the end of `lab.md` come from the extended topics (contextual retrieval, memory types, subagents). They are not part of the 5 hours.

## Prerequisites

- Topics 8.1 to 8.8 done, or at least read.
- Through them: 6.1 and 6.2 (agent basics, custom tools), 6.3 (sessions), 2.1, 2.2 and 2.6 (messages, the hand-written loop, token counting), 1.5 to 1.8.
- Basic Python. You know how to make a virtual environment and run a script (1.1).
- You do not need Lab 5 or Lab 6. This lab reuses no earlier module lab.

## What it reuses, and the fallback for each

The module-lab rules say to give a fallback for every earlier piece you reuse. If your own work from a topic is broken or missing, use the matching section in `starter.md`.

| You reuse | From | Fallback in `starter.md` |
|---|---|---|
| Your chunker, index and cited-answer pipeline | 8.4, 8.5 | Section 3 |
| Your golden dataset | 8.6 | Section 2 |
| Your retrieval scorer | 8.6 | Section 4 |
| Your hybrid search and reranker | 8.7 | Section 5 |
| Your agent loop and search tool | 2.2, 8.8 | Section 6 |
| Your memory handler | 8.2 | Section 7 |
| A planted-injection test | 8.2, 8.5 | Section 8 |
| Offline checks if you have no API key | 8.2, 8.5 | Section 9 |

## Setup

You need Python 3.10 or later. The `anthropic`, `sentence-transformers` and recent `voyageai` packages ask for 3.10. (`lessons/08-context-memory-rag/8.5-rag-pipeline/resources.md`, `8.3-embeddings/resources.md`)

1. Make a folder called `lab8` and a virtual environment inside it.

```bash
mkdir lab8 && cd lab8
python -m venv .venv
source .venv/bin/activate
```

2. Install the packages. All are named in the topics' resources.md files.

```bash
pip install anthropic chromadb rank-bm25 sentence-transformers numpy
```

Versions recorded when the resource briefs were built (2026-11-25): `anthropic` 2.14.0, `chromadb` 1.5.9, `rank-bm25` 0.2.2, `sentence-transformers` 6.3.0. Newer ones may exist. If a call fails, read the current docs. Sources: `8.5-rag-pipeline/resources.md`, `8.4-vector-databases/resources.md`, `8.7-hybrid-search-and-reranking/resources.md`.

3. Set your key in the environment. Do not write it in any file.

```bash
export ANTHROPIC_API_KEY="<your key>"
```

Type your own key in place of the placeholder, in the terminal only. Never put a key in code, in a notes file, in a memory file or in a git commit. The SDK reads `ANTHROPIC_API_KEY` by itself.

4. Check that Python can import everything.

```bash
python -c "import anthropic, chromadb, rank_bm25, sentence_transformers, numpy; print('ok')"
```

You should see `ok`.

No other account is needed. The embedding model that Chroma uses by default runs on your machine. The cross-encoder reranker also runs on your machine. Both download model files on first use, so the first run is slower and needs internet. (`8.4-vector-databases/resources.md`, `8.7-hybrid-search-and-reranking/resources.md`)

## Time

About 5 hours. This is the estimate from `curriculum/TOPICS.md`, not a measurement.

| Milestone | Estimate |
|---|---|
| M0 Setup and corpus | 0.25 h |
| M1 Chunk and index | 0.5 h |
| M2 Fixed pipeline with cited answers | 0.5 h |
| M3 Golden dataset and baseline numbers | 0.75 h |
| M4 Hybrid search and reranking | 0.75 h |
| M5 Agent with a search tool, compared with the pipeline | 0.75 h |
| M6 Context budget and compaction | 0.5 h |
| M7 Memory across sessions | 0.5 h |
| M8 The one-page report | 0.5 h |

## Cost: this lab calls a paid API

Read this before you start.

- **What costs money.** Calls to the Claude API. That is M2 (answers), M3 (the groundedness grader), M5 (the agent), M6 (a long session and a compaction call) and M7 (memory runs). A compaction call is billed like any other request. (`8.1-context-engineering/lesson.md`)
- **What is free.** Chunking, indexing, BM25, rank fusion, the reranker, and every retrieval measure (Precision@K, Recall@K, MRR). The memory handler tests are free too. M1, M4 and the retrieval half of M3 need no key.
- **Prices used for the estimate.** The topic briefs list, per million input and output tokens: `claude-sonnet-5-5` $2 and $10, `claude-haiku-5-5` from $0.10 and $0.50. Check the models page for the current figures before you rely on them. (`8.5-rag-pipeline/resources.md`, `8.6-rag-evaluation/resources.md`)
- **Rough size (the content team's estimate from those prices, not a measurement).** The corpus is tiny: 24 short chunks, 25 questions. The whole lab should cost well under 1 US dollar if you follow the milestones. The agent runs in M5 are the biggest part, because every search call resends the conversation.
- **Spending limit.** Set `SPEND_LIMIT_USD = 2.00` in `config.py`. The `SpendGuard` class in `starter.md` section 3 adds up the cost of every call from `usage` and raises an error when the limit is passed. Also use `max_turns` on the agent loop. If your Anthropic account lets you set a spending limit or use a separate key for experiments, do that too. This lab does not check how.
- **Local or no-key route.** M1, M4, the retrieval half of M3, and the memory handler tests in M7 run with no key. `starter.md` section 9 gives offline checks for the citation code. You can finish those parts and read `solution.md` for the model parts. You will not have measured numbers for groundedness, the agent comparison or compaction without a key.
- **Hosted embeddings are not used.** Voyage AI needs a MongoDB Atlas account and is paid per token. This lab uses local embeddings so that no second account is needed. (`8.3-embeddings/resources.md`)

## Safety rules for this lab

- The key lives only in the environment variable `ANTHROPIC_API_KEY`.
- All data is synthetic. The company, the people and the policies are made up.
- The "secret" in the memory test is a fake string made up for the test. Never type a real secret into a prompt, a test or a memory file.
- Documents are untrusted input. M7 includes a planted instruction inside a document to test that.

## Files in this folder

| File | What it is |
|---|---|
| `lab.md` | The milestones you build on your own. Requirements, hints, how to check. |
| `starter.md` | Fallback code and the synthetic data. Use it when your own earlier work is not usable. |
| `solution.md` | Reference design and key code, with reasoning. Read it after you try. |
| `rubric.md` | How to grade yourself: must-have, quality, and gaps under architecture, code, security and performance. |

Start with `lab.md`. Open `starter.md` only for the data in M0 and for a fallback when you need one.
