# Landscape 04: RAG, memory, context engineering, evaluation, observability

Research date: 2026-11-26. Every entry below was opened (fetched) in this run. Free status is as the page showed it; DeepLearning.AI (DLAI) pages say access is free "for a limited time during the platform beta", and graded quizzes/certificates need PRO. Lengths and dates are as shown on the pages.

## A. Context engineering, memory, RAG, embeddings, vector DBs

### 1. Context Engineering (DLAI)
- Provider: DeepLearning.AI with Chroma; Jeff Huber, guest Drew Breunig. Level: Intermediate
- URL: https://www.deeplearning.ai/short-courses/context-engineering/
- Free? Page does not say free; certificate needs PRO. Sign-up: platform account (assumed, not stated)
- Format: video, readings, code labs, graded assignments (PRO). Length: 19h 56m
- Modules: 1 Intro to Context Engineering (what it is, components, failure modes, context rot, agent harness, three labs); 2 Agentic Search (search strategies, tool registries, evaluating search, data prep); 3 Context Management (pruning, compaction, scratchpads, evaluating context mgmt); 4 Agentic Memory (reading memories, writing memories, evaluating memory)
- Depth: deepest of the set. Hands-on: yes, labs building agent harnesses in plain Python; no single end project stated
- Last updated: Nov 21, 2026

### 2. Agent Memory: Building Memory-Aware Agents (DLAI)
- Provider: DeepLearning.AI with Oracle; Richmond Alake, Nacho Martinez. Intermediate
- URL: https://www.deeplearning.ai/short-courses/agent-memory-building-memory-aware-agents/
- Free? Page does not say; quiz/assignment need PRO
- Format: short course, video + code. Length: 2h 2m
- Lessons: Intro; Why agents need memory; Memory manager; Semantic tool memory; Extraction, consolidation, self-updating memory; Memory-aware agent; Conclusion; Extra resources; Quiz; Build project locally with Spec.md
- Depth: intermediate. Hands-on: 4 code examples, builds a stateful memory-aware agent
- Last updated: Nov 11, 2026

### 3. Long-Term Agentic Memory With LangGraph (DLAI)
- Provider: DeepLearning.AI with LangChain; Harrison Chase. Intermediate
- URL: https://www.deeplearning.ai/courses/long-term-agentic-memory-with-langgraph
- Free? Yes (beta free access); PRO for quiz/accomplishment. Sign-up: platform account
- Format: short course. Length: 1h 24m
- Lessons: Intro; Intro to agent memory; Baseline email assistant; + semantic memory; + episodic memory; + procedural memory; Conclusion; Quiz; Appendix
- Depth: introductory-intermediate. Hands-on: 5 code examples building an email agent
- Last updated: Nov 11, 2026

### 4. Retrieval Augmented Generation (RAG) (DLAI)
- Provider: DeepLearning.AI; Zain Hasan (Together.ai). Intermediate
- URL: https://www.deeplearning.ai/courses/retrieval-augmented-generation
- Free? Partly: module 1 previewable; full access, assessments, certificate are paid. Also on Coursera
- Format: self-paced, 49 videos, 9 code examples, 10 graded assignments. Length: 26h 3m
- Modules: RAG Overview; IR and Search Foundations; IR with Vector Databases; LLMs and Text Generation; RAG Systems in Production
- Depth: deep. Hands-on: yes (semantic search vs BM25 vs RRF, Weaviate at scale, chatbots with Together AI)
- Last updated: July 23, 2026

### 5. Building and Evaluating Advanced RAG (DLAI)
- Provider: DeepLearning.AI with LlamaIndex and TruEra; Jerry Liu, Anupam Datta. Beginner
- URL: https://www.deeplearning.ai/short-courses/building-evaluating-advanced-rag/
- Free? Yes (beta free access); PRO for graded parts
- Format: short course. Length: 2h 5m
- Lessons: Intro; Advanced RAG pipeline; RAG Triad of metrics; Sentence-window retrieval; Auto-merging retrieval; Conclusion; Quiz
- Depth: intro. Hands-on: 4 code examples
- Last updated: Oct 7, 2025

### 6. Vector Databases: from Embeddings to Applications (DLAI)
- Provider: DeepLearning.AI with Weaviate; Sebastian Witalec. Intermediate
- URL: https://www.deeplearning.ai/short-courses/vector-databases-embeddings-applications/
- Free? Yes (beta free access); PRO for accomplishment
- Format: short course. Length: 1h 5m
- Lessons: Intro; Obtaining vector representations; Searching similar vectors; Approximate nearest neighbours; Vector databases; Sparse, dense, hybrid search; Multilingual search app; Conclusion; Quiz
- Depth: intro. Hands-on: 6 code examples
- Last updated: Oct 12, 2026

### 7. Retrieval Optimization: Tokenization to Vector Quantization (DLAI)
- Provider: DeepLearning.AI with Qdrant; Kacper Lukawski. Beginner
- URL: https://www.deeplearning.ai/short-courses/retrieval-optimization-from-tokenization-to-vector-quantization/
- Free? Yes (beta free access); PRO for accomplishment
- Format: short course. Length: 1h 43m
- Lessons: Intro; Embedding models; Role of tokenizers; Practical implications of tokenization; Measuring search relevance; Optimizing HNSW search; Vector quantization; Conclusion; Quiz
- Depth: intro-to-middle on retrieval tuning. Hands-on: 6 code examples
- Last updated: Jul 17, 2026

### 8. Building Agentic RAG with LlamaIndex (DLAI)
- Provider: DeepLearning.AI with LlamaIndex; Jerry Liu. Beginner
- URL: https://www.deeplearning.ai/short-courses/building-agentic-rag-with-llamaindex/
- Free? Yes (beta free access); PRO for graded quiz
- Format: short course. Length: 54m
- Lessons: Intro; Router query engine; Tool calling; Agent reasoning loop; Multi-document agent; Conclusion; Quiz
- Depth: intro. Hands-on: 4 code examples (arXiv papers)
- Last updated: Oct 7, 2025

### 9. Knowledge Graphs for RAG (DLAI)
- Provider: DeepLearning.AI with Neo4j; Andreas Kollegger. Intermediate
- URL: https://www.deeplearning.ai/short-courses/knowledge-graphs-rag/
- Free? Yes (beta free access); PRO for accomplishment
- Format: short course. Length: 2h 4m
- Lessons: Intro; KG fundamentals; Querying KGs (Cypher); Preparing text for RAG; Building a KG from documents; Adding relationships; Expanding the KG; Chatting with the KG; Conclusion; Quiz
- Depth: intermediate. Hands-on: 6 code examples, SEC-filings KG
- Last updated: Oct 7, 2025

### 10. Qdrant Essentials
- Provider: Qdrant. URL: https://qdrant.tech/course/essentials/
- Free? Price not stated on page (a "Start Free" button appears, likely for Cloud). Sign-up: not stated
- Format: video-first, self-paced, daily projects, final project, certificate. Length: 7 days at 1-2 h/day, about 9-12 h total as stated
- Modules: Day 0 Setup and first steps; Day 1 Vector search fundamentals (chunking, distance metrics); Day 2 Indexing and performance (HNSW, filtering); Day 3 Hybrid search (sparse vectors, Universal Query API); Day 4 Optimization and scale (quantization, rescoring, ingestion); Day 5 Advanced APIs (multivectors, late interaction, recommendation); Day 6 Final project: documentation search engine; Day 7 bonus partner integrations (Haystack, Unstructured, LlamaIndex and others)
- Depth: intermediate, vendor-specific. Hands-on: yes, projects each day plus capstone
- Last updated: not stated (footer 2026)

### 11. Weaviate Academy
- Provider: Weaviate. URL: https://academy.weaviate.io/ (docs.weaviate.io/academy redirects here)
- Free? Not stated; a Login link shown. Format: self-paced courses
- Courses listed: Key Concepts and Architecture (1h); Hands-on Weaviate with Python (3h, storing/searching, RAG); A Gentle Deep Dive into AI Models (2h); Your First AI App, Search and RAG (2h); Intro to Weaviate Agents (2h, "Coming Soon"); Architectural Decisions Guide (1.5h)
- Depth: beginner-intermediate, vendor-specific. Hands-on: described as hands-on for Python and the app course. Module lists not shown on the hub page. Hybrid search and chunking are not on this page
- Last updated: not stated

### 12. The Context Course (Hugging Face)
- Provider: Hugging Face. URL: https://huggingface.co/learn/context-course/unit0/introduction.md
- Free? Not stated on page; needs a Hugging Face account. Format: units with concepts, code, project, quiz; certificate options
- Length: 6 core units plus bonus, about 2-3 h per unit
- Units: 0 Onboarding; 1 Agent Skills; 2 MCP; 3 Plugins; 4 Sub-agents; 5 Hooks; 6 Bonus Nano Harness
- Depth: practical, focused on coding-agent context (not RAG). Hands-on: project per unit, capstone for the certificate
- Last updated: not stated

## B. Evaluation, LLM-as-judge, trajectory evaluation, observability, tracing

### 13. Evaluating AI Agents (DLAI)
- Provider: DeepLearning.AI with Arize AI; John Gilhuly, Aman Khan. Beginner
- URL: https://www.deeplearning.ai/short-courses/evaluating-ai-agents/
- Free? Yes (beta free access); PRO for graded assignment
- Format: short course, 15 videos, 6 code examples. Length: 2h 41m
- Lessons: Intro; Evaluation in the time of LLMs; Decomposing agents; Lab 1 build agent; Tracing agents; Lab 2 tracing; Router and skill evals; Lab 3; Trajectory evals; Lab 4; Structured evaluations; Lab 5; Improving LLM-as-judge; Monitoring agents; Conclusion; Quiz; Spec.md project; Appendix
- Depth: intro. Hands-on: five labs
- Last updated: Nov 4, 2026

### 14. Evaluating and Improving Agentic Applications (DLAI)
- Provider: DeepLearning.AI with Arize AI; Laurie Voss. Intermediate
- URL: https://www.deeplearning.ai/courses/evaluating-and-improving-agentic-applications
- Free? Price not stated; graded work and certificate need PRO
- Format: 28 videos, 6 code examples, 10 graded assignments. Length: 15h 7m
- Modules: 1 Foundations of evals (traces, Python and Phoenix tracing); 2 Observing and benchmarking (requirements to test cases, failure labelling, Northwind benchmark); 3 Building trustworthy evaluators (code evals, LLM judge, rubrics, validating judges); 4 Evaluating actions and outcomes (tool calls, trajectories, multi-turn, task outcomes); 5 Improving applications (A/B comparisons, regressions, production failures into regression tests)
- Depth: deepest eval course found. Hands-on: yes, Phoenix labs and a benchmark build
- Last updated: Nov 11, 2026

### 15. Evaluating and Debugging Generative AI (DLAI)
- Provider: DeepLearning.AI with Weights & Biases; Carey Phelps. Format: short course
- URL: https://www.deeplearning.ai/short-courses/evaluating-debugging-generative-ai/
- Free? Yes (beta free access); PRO for quiz. Length: about 1 hour
- Lessons: Intro; Instrument W&B; Training a diffusion model; Evaluating diffusion models; LLM evaluation and tracing with W&B; Finetuning a language model; Conclusion; Quiz
- Depth: intro, partly non-LLM. Hands-on: 5 code examples
- Last updated: May 14, 2026

### 16. LLM Evaluation Basics (Arize University)
- Provider: Arize; Laurie Voss. URL: https://courses.arize.com/l/pdp/llm-evaluation-basics
- Free? Yes; sign-up via Enroll Now. Format: one lecture module plus quiz. Length: not stated
- Content (as described): setting up tracing, code evals, LLM-as-judge evals, pointer to Phoenix docs
- Depth: intro. Hands-on: described as hands-on, labs not itemised. Last updated: not stated

### 17. AI Agent Mastery (Arize docs course)
- Provider: Arize (uses Arize AX). URL: https://arize.com/docs/ax/learn/courses/ai-agent-mastery/overview.md
- Free? not stated. Length: not stated; 7 modules
- Modules: Intro to agents; Agent engineering and observability; Architectures and frameworks; Tools and MCP; RAG and agentic RAG; Agent evaluation; Post-deployment and monitoring
- Depth: not stated beyond overview. Hands-on: stated hands-on. Last updated: not stated

### 18. OpenTelemetry for Generative AI (Linux Foundation microcourse)
- Provider: Linux Foundation. URL: https://training.linuxfoundation.org/resources/opentelemetry-for-generative-ai/
- Free? Not stated (page mentions free resources and a paid subscription). Sign-up: not stated
- Format: microcourse. Length: not stated. Modules: not listed; covers semantic conventions and instrumentation libraries
- Last updated: published Dec 13, 2025, modified Sep 30, 2026 (page metadata)

## C. Guides (articles, not courses)

### 19. Introducing Contextual Retrieval (Anthropic)
- URL: https://www.anthropic.com/news/contextual-retrieval. Free, no sign-up. Article, dated Sep 19, 2024
- Sections: RAG primer; Contextual Retrieval; Boosting with reranking; Conclusion; Appendix I
- Covers chunk context prepending, BM25 plus embeddings, rank fusion, reranking, prompt caching. Links a cookbook with code. Reported failure-rate reductions of 35%, 49%, 67% (as the article states)

### 20. Effective context engineering for AI agents (Anthropic)
- URL: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents. Free article, Sep 29, 2025
- Sections: context vs prompt engineering; why it matters; anatomy of context; retrieval and agentic search; long-horizon tasks (compaction, structured note-taking, sub-agents); Conclusion

## Topics that appear in 3 or more of these items
- Hybrid / sparse + dense search (BM25, rank fusion): items 4, 6, 10, 19 (and 7 touches search relevance)
- Vector search internals, HNSW / approximate nearest neighbours, embeddings: items 4, 6, 7, 10, 11
- Chunking and retrieval strategy tuning: items 4, 5, 10, 19, 11 (listed as unit in Weaviate source only via search summary, so not counted there)
- Agent memory (semantic / episodic / procedural, read/write): items 1, 2, 3
- Compaction, pruning, scratchpads / note-taking: items 1, 20 (only 2; listed for contrast)
- Tracing / traces: items 13, 14, 15, 16, 17, 18
- LLM-as-a-judge and judge validation: items 13, 14, 16, 17
- Agent evaluation (tool calls, trajectories, outcomes): items 13, 14, 17
- Reranking: items 4 (RRF), 19 only; below threshold
- Vendor-neutral evaluation tooling with Phoenix: items 13, 14, 16
- Monitoring / production feedback loops: items 13, 14, 17
- RAG evaluation metrics (RAG triad, retrieval relevance): items 5, 7, 17

(Counts come from lesson/module titles only; two items can cover a topic that its titles do not show.)

## Could not verify
- Langfuse: academy.langfuse.com did not resolve; no official Langfuse course found. Only the docs page (langfuse.com/docs/evaluation/overview) was opened; it is documentation, not a course
- W&B own courses (Weave 101, LLM Apps: Evaluation, RAG++): wandb.ai course URLs returned 404 or redirected to CoreWeave; search snippets only, so not listed
- Pinecone Learning Center: page opened, no structured free course found, only articles and an e-book
- Hugging Face Cookbook: page opened, no RAG/eval recipes visible on the index page
- Arize-Phoenix tutorials and Arize "LLM Observability Certification": appeared in search only, not opened
- Udemy / Coursera / O'Reilly paid courses: not opened, excluded
- OpenTelemetry GenAI semantic conventions docs and blog posts: seen in search results only, not opened
- DLAI "Context Engineering" and other DLAI courses: free status not stated on the page; confirm at enrollment
