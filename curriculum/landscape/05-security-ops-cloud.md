# Landscape 05: Security, LLMOps, Cloud, Governance (free resources)

Researched 2026-11-26. Every item below had its page opened in this run. Details are paraphrased from the pages; "not stated" means the page did not say. DeepLearning.AI pages say course access is free for a limited time during a platform beta; graded quizzes, certificates and accomplishments need a paid PRO plan. Re-check before relying on "free".

## A. Security of LLM apps and agents

### 1. OWASP Top 10 for LLM Applications (2025)
- Provider: OWASP GenAI Security Project
- URL: https://genai.owasp.org/llm-top-10/
- Free: yes, no sign-up seen. Format: web reference list. Length: not stated.
- Items in order: Prompt Injection; Sensitive Information Disclosure; Supply Chain; Data and Model Poisoning; Improper Output Handling; Excessive Agency; System Prompt Leakage; Vector and Embedding Weaknesses; Misinformation; Unbounded Consumption.
- Depth: reference/awareness, not a course. Labs: none.
- Last updated: not shown on page (newest dated item July 22, 2025, translations).

### 2. OWASP Agentic Security Initiative page
- Provider: OWASP GenAI Security Project
- URL: https://genai.owasp.org/initiatives/agentic-security-initiative/
- Free: yes. Format: index of guides and blog posts. Length: not stated.
- Documents listed (newest first, dates approximate from upload paths): Securing Agentic Applications V2 (Nov 2026); Agent Control Standard (Sep 2026); State of Agentic AI Security and Governance 2.01 (Jun 2026); AIUC-1 Crosswalk for the Agentic Top 10 (May 2026); AI Security Solutions Landscape for Agentic AI Q2 2026 (Mar 2026); Practical Guide for Secure MCP Server Development (Feb 2026); Top 10 for Agentic Applications 2026; older: Agentic AI Taxonomy in Action (Jul 2025), NYC Insecure Agents Hackathon (Apr 2025), MCP security post (Apr 2025), initiative announcement (Dec 2024).
- Depth: reference; mix of beginner to practitioner. Labs: none.
- Last updated: not shown; newest item Nov 2026.

### 3. OWASP Top 10 for Agentic Applications for 2026
- Provider: OWASP GenAI Security Project
- URL: https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/
- Free: yes (download link on page; sign-up requirement not checked). Format: downloadable document. Length: not stated.
- Module list: the ten risk names were not visible in the page text I got (see Could not verify).
- Depth: reference. Labs: none. Published: December 9, 2025.

### 4. Red Teaming LLM Applications
- Provider: DeepLearning.AI with Giskard (Matteo Dora, Luca Martial)
- URL: https://www.deeplearning.ai/courses/red-teaming-llm-applications/
- Free: enrolment free (account implied), graded quiz needs PRO. Format: short video course. Length: 1h39m.
- Lessons: Important Note; Introduction; Overview of LLM Vulnerabilities; Red Teaming LLMs; Red Teaming at Scale; Red Teaming LLMs with LLMs; A Full Red Teaming Assessment; Conclusion; Quiz.
- Depth: beginner, basic Python. Labs: no code examples listed; practice described but not itemised.
- Last updated: Nov 17, 2026.

### 5. Safe and Reliable AI via Guardrails
- Provider: DeepLearning.AI with GuardrailsAI (Shreya Rajpal)
- URL: https://www.deeplearning.ai/courses/safe-and-reliable-ai-via-guardrails
- Free: enrolment free, quiz/accomplishment PRO. Format: short course, 10 videos, 7 code examples. Length: 1h42m.
- Lessons: Introduction; Failure modes in RAG applications; What are guardrails; Building your first guardrail; Checking for hallucinations with NLI; Using hallucination guardrail in a chatbot; Keeping a chatbot on topic; Ensuring no PII leaked; Preventing competitor mentions; Conclusion; Quiz.
- Depth: beginner, basic Python. Labs: code examples in lessons 2 and 4 to 9.
- Last updated: July 17, 2026.

### 6. Governing AI Agents
- Provider: DeepLearning.AI with Databricks (Amber Roberts)
- URL: https://www.deeplearning.ai/courses/governing-ai-agents
- Free: enrolment free, quiz/accomplishment PRO. Format: short course. Length: 1h30m.
- Lessons: Introduction; What is AI Agent Governance; Establishing Governance in Catalogs; Adding Identity to an Agent; Links and Resources; Lab 1 Governance Foundation; Building, Evaluating and Deploying Agents; Lab 2 HR Analytics Agent; Lab 3 Evaluate and Deploy; Conclusion; Quiz.
- Depth: beginner, basic Python; Databricks-flavoured. Labs: 3.
- Last updated: July 17, 2026.

### 7. Claude Code Security docs
- Provider: Anthropic
- URL: https://code.claude.com/docs/en/security
- Free: yes, no sign-up. Format: docs page. Length: not stated.
- Sections: How we approach security (permission modes, built-in protections); Protect against prompt injection; MCP security; IDE security; Cloud execution security; Security best practices (sensitive code, team); Reporting issues; Related resources (sandboxing, permissions, devcontainers).
- Depth: practical reference for sandboxing, least privilege, human approval in a real agent. Labs: none.
- Last updated: not shown.

### 8. Microsoft AI Red Team landing page
- Provider: Microsoft Learn (Security)
- URL: https://learn.microsoft.com/en-us/security/ai-red-team/
- Free: yes. Format: curated link hub. Length: not stated.
- Sections: About AI Red Team; Getting ready (PyRIT, risk assessment, shared responsibility); Understanding Threats (threat modeling, failure taxonomy, bug bar); Exploring secure solutions; Lessons learned (AI security training, red-teaming 100 products ebook).
- Depth: intermediate reference. Labs: none on the page itself (links out to PyRIT).
- Last updated: ms.date 2025-02-27; updated_at 2026-02-04.

## B. LLMOps and production

### 9. LLMOps
- Provider: DeepLearning.AI with Google Cloud (Erwin Huizenga)
- URL: https://www.deeplearning.ai/courses/llmops
- Free: enrolment free, quiz PRO. Format: short course, 6 videos, 3 code examples. Length: 1h31m.
- Lessons: Introduction; The Fundamentals; Data Preparation; Automation and Orchestration with Pipelines; Prediction, Prompts, Safety; Conclusion; Quiz.
- Depth: beginner; uses BigQuery, Kubeflow Pipelines, Google Cloud. Labs: 3 code examples.
- Last updated: Oct 8, 2025.

### 10. Automated Testing for LLMOps
- Provider: DeepLearning.AI with CircleCI (Rob Zuber)
- URL: https://www.deeplearning.ai/courses/automated-testing-llmops
- Free: enrolment free, quiz PRO. Format: short course. Length: 1h12m.
- Lessons: Introduction; Intro to CI; Overview of Automated Evals; Automating Model-Graded Evals; Comprehensive Testing Framework; Conclusion; Quiz; Optional CircleCI config file.
- Depth: intermediate. Labs: 4 code examples.
- Last updated: Oct 7, 2025.

### 11. Evaluating AI Agents
- Provider: DeepLearning.AI with Arize AI (John Gilhuly, Aman Khan)
- URL: https://www.deeplearning.ai/courses/evaluating-ai-agents
- Free: enrolment free, certificate/assignment PRO. Format: 15 videos, 6 code examples. Length: 2h41m.
- Lessons: Introduction; Evaluation in the time of LLMs; Decomposing agents; Lab 1 Build agent; Tracing agents; Lab 2 Tracing; Router and skill evals; Lab 3; Trajectory evals; Lab 4; Structure in evals; Lab 5; Improving LLM-as-judge; Monitoring agents; Conclusion; Quiz; Spec.md project reading; Appendix.
- Depth: beginner. Labs: 5.
- Last updated: Nov 4, 2026.

### 12. Evaluating and Improving Agentic Applications
- Provider: DeepLearning.AI with Arize AI (Laurie Voss)
- URL: https://www.deeplearning.ai/courses/evaluating-and-improving-agentic-applications
- Free: no price listed; enrolment available, graded work and certificate need PRO ($25/mo annual or $30/mo monthly as stated). Format: 28 videos, 2 readings, 6 code labs. Length: 15h7m.
- Modules: 1 Foundations of Evals (why evals, process, traces, tracing labs); 2 Observing and Benchmarking Agents (requirements to test cases, labelling failures, Northwind benchmark); 3 Building Evaluators You Can Trust (code evaluators, LLM judge, rubrics, validating judges); 4 Evaluating Agent Actions and Outcomes (tool calls, trajectories, multi-turn, outcomes); 5 Improving Agentic Applications (improvement tests, version comparison, regressions, post-deployment, production failures to regression tests).
- Depth: intermediate. Labs: 6.
- Last updated: Nov 11, 2026.

### 13. Full Stack LLM Bootcamp
- Provider: The Full Stack (Full Stack Deep Learning)
- URL: https://fullstackdeeplearning.com/llm-bootcamp/
- Free: yes (stated). Format: recorded lectures from a two-day April 2023 bootcamp. Length of each lecture: not stated.
- Lectures: Launch an LLM App in One Hour; LLM Foundations; Prompt Engineering; Augmented Language Models; Project Walkthrough askFSDL; UX for Language User Interfaces; LLMOps; What's Next; How to train your own LLM (Reza Shabani); Agents (Harrison Chase); Fireside chat with Peter Welinder.
- Depth: beginner to intermediate; page warns tools have moved on since 2023. Labs: not stated.
- Last updated: 2023 content.

### 14. Made With ML
- Provider: Anyscale
- URL: https://madewithml.com/
- Free: not stated on the page (self-paced lessons plus a live cohort option). Format: lesson site. Length: not stated.
- Lessons: Design; Data; Model; Develop; Utilities; Testing; Reproducibility; Production (jobs and services, CI/CD workflows, monitoring, data engineering).
- Depth: classic MLOps, not LLM-specific; intermediate. Labs: code-based lessons implied, not itemised.
- Last updated: not shown (footer 2025).

### 15. Claude Code GitHub Actions
- Provider: Anthropic
- URL: https://code.claude.com/docs/en/github-actions
- Free: docs are free; running it needs an API key or Claude subscription and uses GitHub Actions minutes. Format: docs page. Length: not stated.
- Sections: Setup (quick via /install-github-app, manual, organization, uninstall, app permissions); Interactive and automation modes (who can trigger runs); Example use cases (@claude mentions, run a skill/code review, scheduled run); Best practices (CLAUDE.md, credentials, managing costs); Cloud provider use (Bedrock, Vertex-style, Foundry); Troubleshooting; Advanced configuration (inputs, CLI args); Upgrade from beta.
- Depth: practical how-to, with copyable workflows. Labs: none.
- Last updated: not shown.

## C. Cloud training

### 16. Google Skills: Deploy and Manage Generative AI Models (path 1283)
- Provider: Google Cloud (Google Skills, formerly Cloud Skills Boost)
- URL: https://www.skills.google/paths/1283
- Free: not stated; sign-in needed to see the activity list. Format: learning path, 7 activities. Length: not stated.
- Courses: not visible. Description says it is MLOps for generative AI and ends with a lab training and deploying a model on Vertex AI.
- Depth: intermediate (inferred from description). Labs: yes, at least one final lab.
- Last updated: "about 1 year ago" per page.

### 17. Google Skills: Beginner: Introduction to Generative AI (path 118)
- Provider: Google Cloud
- URL: https://www.skills.google/paths/118
- Free: not stated on the page. Format: learning path, 4 activities. Length: not stated.
- Courses: not shown on the page.
- Depth: beginner. Labs: not stated.
- Last updated: "3 months ago" per page.

### 18. AWS free AI and generative AI courses roundup
- Provider: Amazon (news article pointing to AWS Educate and AWS Skill Builder)
- URL: https://www.aboutamazon.com/news/aws/aws-free-ai-skills-training-courses
- Free: described as free and open to anyone (sign-up on the course platforms assumed, not checked). Format: article listing eight courses; lengths not stated.
- Courses listed: Introduction to Generative AI (Educate); Generative AI Learning Plan for Decision Makers (3 courses); Intro to CodeWhisperer (Educate); Foundations of Prompt Engineering; Low-Code ML on AWS; Building Language Models on AWS; Amazon Transcribe Getting Started; Building Generative AI Applications Using Amazon Bedrock (the only Bedrock course).
- Depth: mostly beginner. Labs: not stated. Published Nov 20, 2023, so course availability may have changed. I did not open the Skill Builder course pages themselves.

### 19. Get started with AI applications and agents on Azure
- Provider: Microsoft Learn
- URL: https://learn.microsoft.com/en-us/training/paths/introduction-generative-ai/ (redirects to get-ai-apps-agents path)
- Free: yes, no account needed to read. Format: learning path, 8 modules. Length: not stated.
- Modules: Get started with AI in Azure; generative AI and agents; text analysis; speech; computer vision; information extraction; Foundry IQ; voice agents in Foundry.
- Depth: beginner, needs basic Python. Labs: not itemised.
- Last updated: ms.date 2026-07-31; updated 2026-11-11.

## D. Governance and compliance

### 20. NIST AI Risk Management Framework
- Provider: NIST
- URL: https://www.nist.gov/itl/ai-risk-management-framework
- Free: yes. Format: framework landing page linking the framework, Playbook, Resource Center. Length: not stated.
- Contents: voluntary framework released Jan 26, 2023; four functions Govern, Map, Measure, Manage; Generative AI Profile (NIST-AI-600-1, Jul 26, 2024); Playbook; page notes AI RMF 1.0 is being revised.
- Depth: reference for engineers and risk teams. Labs: none.
- Last updated: not shown (newest item Apr 7, 2026).

### 21. EU Artificial Intelligence Act website
- Provider: Future of Life Institute
- URL: https://artificialintelligenceact.eu/
- Free: pricing not stated, no paywall seen. Format: web resources. Length: Compliance Checker about 10 minutes, summary about 10 minutes (as stated).
- Resources: AI Act Explorer; Compliance Checker; High-Level Summary; Small Business Guide; sector and topic guides; implementation and GPAI Code of Practice resources; newsletter.
- Depth: introductory to intermediate. Labs: Compliance Checker is the interactive piece.
- Last updated: footer 2026; Code of Practice intro updated Aug 14, 2025.

## Could not verify
- Anthropic "Claude in Amazon Bedrock" course (anthropic.skilljar.com/claude-in-amazon-bedrock) and the Anthropic Skilljar catalogue: HTTP 403. A search result linked it, but no content seen, so it is not listed.
- AWS Skill Builder course pages (Amazon Bedrock Getting Started, Securing Generative AI on AWS, Cloud Quest Generative AI Practitioner): not opened with content; the AWS blog page showed only a title. No lengths or modules claimed.
- The ten risk names of the OWASP Top 10 for Agentic Applications 2026: not in the fetched page text.
- Course lists, lengths and cost for Google Skills paths 118 and 1283 (login-gated); Vertex AI-specific labs and the "MLOps for Generative AI" path are therefore unconfirmed.
- Microsoft "AI red teaming agent" page (404); Microsoft "AI Security Training" subpage not opened.
- Made With ML price/free status; EU AI Act site pricing.
- Not opened (seen only in search results): Udemy, Udacity, Coursera, SANS agent-security courses; DeepLearning.AI "Quality and Safety for LLM Applications"; the Claude Code Action repo security doc.
