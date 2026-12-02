# Review — 16.2 System design for agentic systems, with the interview notes pulled together

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 7 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] lesson.md: Section 4.9 isolation table, Docker row overhead cell still says 'Not rated in this brief' (line 531), but resources.md item 60 records the page's row as Setup dependent / Low / Medium and the shared-host-kernel escape risk. FIX: Change the cell to 'Low (complexity Medium)' and add one line cited to secure-deployment: containers share the host kernel, so a kernel vulnerability could allow container escape.
2. [Minor] solution.md: Part 4 3A 'Containment' (line 493) still says Docker shares the host kernel '(content team's note, not from the brief)', but resources.md item 60 sources this. FIX: Replace the parenthetical with a citation to the secure-deployment page (resources.md item 60).
3. [Minor] solution.md: Part 1 Deep dive 1 (line 78) says a knowledge base is 'far larger than any window', which contradicts the 150,000-token base assumed in Part 4 3A. FIX: Reword it as an assumption (for example, 'if the base is larger than about 200,000 tokens') or link to the 3A prompt-vs-RAG decision.
4. [Minor] lesson.md: Section 5 intro (line 666, 'none has been run') and section 4.5 (line 345, 'hand arithmetic, not run output') contradict code-check.md, which records the offline samples as run and passed on 2026-11-27. FIX: Replace both with: 'The offline samples were run by the code checker on 2026-11-27 (see code-check.md); the live API samples in 4.6, 4.8 and 4.11 were not run.'
5. [Minor] quiz.md: Question 12 (line 29) still says 'with no retry-after header' and asks for both error_code values. The answer for ramp_limit_exceeded is incomplete: the rate-limits page says to wait at least retry-after first. FIX: Remove the retry-after clue or ask which value fits it. Add the ramp-limit steps to the answer: wait at least retry-after, hold traffic where requests succeed, raise by at most one step per minute, and start bulk jobs at a low rate.
6. [Minor] lesson.md: Section 4.4 architecture and 'Facts behind the boxes' still never mention the secret-manager option for ANTHROPIC_API_KEY that the hosting page gives. Only the proxy option is shown. FIX: Add a fact line cited to the hosting page that names both options (a key from a secret manager in the environment, or a proxy via ANTHROPIC_BASE_URL) and says which one keeps the key out of the agent's reach.
7. [Minor] cheatsheet.md: Section 9 Isolation bullet (line 153) still says 'sandbox runtime (low overhead)'. The source says 'very low', and Docker has no rating. FIX: Write 'sandbox runtime (very low overhead), Docker (setup dependent, low overhead, shares host kernel)'.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 8 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 24 run, 21 passed, 0 reported failures before fixes; not run: 3 LIVE samples were syntax-checked only with py_compile and not run: lesson.md section 4.6 (caching, Anthropic API), section 4.8 (approval callback, claude_agent_sdk), and section 4.11 (memory tool, Anthropic API). Their syntax checks passed. Also, debug.md, exercise.md and cheatsheet.md contain no python blocks, so nothing was run from them. No blocks were named as failures in code-check.md. The solution test files (test_ops_kit.py, test_guards.py) contain no pytest test functions, so pytest collected 0 tests and they were run as plain scripts instead (exit 0). Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.2/results.json. The new section "## Deepening run (2026-11-27)" was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/code-check.md.
- Links checked: https://platform.claude.com/docs/en/api/rate-limits: matched. Start/Build/Scale Sonnet 5.5 limits, the $500 / $1,000 / $200,000 spend caps, the token bucket, cache reads not counting toward ITPM (80% example), both 429 error_codes, the three ramp-limit steps quoted word for word, user-set limit returns 400 invalid_request_error, Batch exempt from ramp limits, Build batch limits 2,000 / 300,000 / 100,000, and the 40,000 to 30,000 workspace example. https://code.claude.com/docs/en/agent-sdk/hosting: matched. Subprocess model, the three kinds of state lost on restart (quote), SessionStore is transcripts only, mirror_error, the four session patterns, consistent hashing on sessionId, error_max_turns, no top-level session timeout, per-subagent maxTurns, the stall watchdog, multi-tenant settings, gateway auth and credential proxy, 1 GiB / 5 GiB / 1 CPU, $0.05 per hour and 'order of magnitude', Python 3.10+ and Node 18.14+. The page also names a secret-manager option the lesson leaves out (item 7). https://platform.claude.com/docs/en/build-with-claude/batch-processing: matched. 50% discount, 100,000 requests or 256 MB, most batches within 1 hour, 24-hour expiry, 29-day results, the custom_id regex, stream/speed/fallbacks/max_tokens 0 rejected, the 1-hour cache tip, not ZDR eligible (29-day retention), workspace scoping, and anthropic-version 2026-10-21 in the examples.

### Open items

1. [Should fix] lesson.md and lab.md — lesson.md section 5 'Step 6 — A second worked prompt: enterprise knowledge agent'; lab.md Part C Step 20 (rag_vs_prompt.py): The deepening added a worked answer to the same prompt the exercise uses ('Design an enterprise knowledge agent'). Lesson Step 6 gives the Clarify questions, the prompt-vs-RAG decision, the sketch and the failure answers. Lab Step 20 then works out exercise Part 3A item 1 with exactly the assumptions in solution.md Part 4 3A: a 150,000-token base, 1,000-token question, 500-token answer, 5,000 questions a day, and results of $0.307 / $0.022 / $0.039. A learner who does the lesson and lab before the exercise already has the reference answer, so the exercise no longer tests them. FIX: Move Step 6 to a prompt that is not used in practice (for example a document-intake or contract-review agent), or change the exercise prompt. In lab Step 20, apply the comparison to the code review agent (repository docs or style guide as the 'base') with different assumed numbers, so solution.md 3A is not reproduced line for line.
2. [Minor] lesson.md — Section 4.9, isolation options table, Docker row: The overhead cell says 'Not rated in this brief'. resources.md item 60 (re-read 2026-11-27) records the page's table row: Containers (Docker), isolation 'Setup dependent', overhead Low, complexity Medium. It also quotes the page saying containers share the host kernel, so a kernel vulnerability could allow container escape. The lesson now contradicts its own brief and leaves out a sourced trade-off. FIX: Change the cell to 'Low (complexity Medium)'. Add one line citing secure-deployment: Docker containers share the host kernel, so a kernel vulnerability could allow container escape, which is why gVisor and microVMs rate higher.
3. [Minor] solution.md — Part 4, 3A 'Containment' paragraph: The solution says Docker 'shares the host kernel (content team's note, not from the brief)'. resources.md item 60 now quotes the secure-deployment page saying exactly this, so the attribution is out of date. FIX: Replace '(content team's note, not from the brief)' with a citation to the secure-deployment page (resources.md item 60).
4. [Minor] solution.md — Part 1, 'Deep dive 1: context management': The text says 'A knowledge base is far larger than any window, so loading everything is not possible anyway'. Part 4 3A of the same file, lesson Step 6 and lab Step 20 all assume a 150,000-token base that fits in the window and may skip RAG. The reference answers contradict each other. FIX: Reword it as an assumption ('if the base is larger than about 200,000 tokens...'), or link to the 3A prompt-vs-RAG decision so both parts use the same assumed size.
5. [Minor] lesson.md — Section 5 intro paragraph ('Each is labelled and none has been run'); section 4.5 explanation ('The expected prints are the content team's hand arithmetic, not run output'): These lines contradict the lines added in the same lesson ('Offline samples were run by the code checker on 2026-11-27 and matched') and code-check.md, which records 21 offline samples passing. FIX: Change both to: 'The offline samples were run by the code checker on 2026-11-27 (see code-check.md); the live API samples in 4.6, 4.8 and 4.11 were not run.'
6. [Minor] quiz.md — Question 12 and its answer: The question says the 429s come 'with no retry-after header' and then asks for both special error_code values. The answer for ramp_limit_exceeded says only 'slow down'. The rate-limits page (checked in this review) says the first step for a ramp-limit 429 is to 'Wait at least the number of seconds in the retry-after header'. Only the spend-cap 429 has no retry-after. The answer is incomplete and disagrees with lesson 4.5. FIX: Remove 'with no retry-after header' from the question, or ask which value fits that clue. In the answer, add for ramp_limit_exceeded: wait at least retry-after, hold traffic where requests succeed, raise by at most one step per minute, and start bulk jobs at a low rate.
7. [Minor] lesson.md — Section 4.4, the fuller production architecture and 'Facts behind the boxes': The audit asked for a secrets manager in the architecture. The hosting page (checked in this review) says the subprocess reads ANTHROPIC_API_KEY from its environment: 'Supply it from your secret manager, or set ANTHROPIC_BASE_URL to route model calls through a proxy that injects the key outside the container.' The lesson shows only the proxy option and never names the secret-manager option or this trade-off. FIX: Add a fact line, cited to the hosting page, with both options: a key from a secret manager in the environment, or a proxy via ANTHROPIC_BASE_URL. Say which one keeps the key out of the agent's reach.
8. [Minor] cheatsheet.md — Section 9, 'Tools and security', Isolation bullet: The cheat sheet says 'sandbox runtime (low overhead)'. The source table and lesson 4.9 say 'very low', and the Docker entry gives no rating even though the page rates it Low. FIX: Write 'sandbox runtime (very low overhead), Docker (setup dependent, low overhead, shares host kernel)'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/resources.md in place. Added key facts 22-88 in sections 1A-1J, setup facts, three reference samples, a versions block, 8 new resources, a maturity note, team advice and a could-not-verify list. Existing facts are unchanged. I replaced one outdated line in section 8. Pricing, limits and model names were read on 2026-11-27 via WebFetch summaries. No code was run.

Audit bullets:
- Money and latency estimation: PARTLY VERIFIED. Prices and rate limits are verified. No TTFT or tokens-per-second numbers were found.
- Cost levers: VERIFIED.
- Runtime architecture: PARTLY VERIFIED. SDK hosting and Temporal are covered. No idempotency source was found.
- Human-in-the-loop detail: VERIFIED.
- Tool and integration layer: VERIFIED.
- RAG design depth: PARTLY VERIFIED. Only Contextual Retrieval was read. Nothing on ACL filtering or freshness.
- Memory design: VERIFIED.
- Reliability: PARTLY VERIFIED. SRE load shedding and the 429/529 errors are covered. No provider failover or SLO source. The server-side fallback is for refusals only.
- Observability specifics: PARTLY VERIFIED. OTel GenAI agent spans and SDK telemetry are covered. Metric names, sampling and alerting were not found.
- Data governance: VERIFIED.
- Claude building blocks: VERIFIED.
- Pull notes from modules 1-15: NOT VERIFIED. Internal course work, no source to check.
- More canonical prompts: NOT VERIFIED. Internal course work.
- Shallow sections:
  - 6.2 cheat sheet: PARTLY VERIFIED. Source facts supplied.
  - Estimate step: VERIFIED.
  - Failure-mode table: PARTLY VERIFIED. Error names and retry rules supplied.
  - Default architecture: PARTLY VERIFIED. Components supplied.
- Lesson Builder: Deepened lesson.md and cheatsheet.md for 16.2 in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/.

lesson.md changes:
- New 3.9 vocabulary.
- New 4.4–4.14: fuller architecture, money and rate limits, caching/Batch/tiering/budgets, runtime and durability, human-in-the-loop, MCP/auth/sandbox/egress, RAG, memory, reliability, observability, governance.
- Five unrun code samples.
- Step 2 now has money figures.
- Step 5b adds a failure/mitigation table.
- Step 6 adds a second worked prompt.
- New 6.3, 7.1 and mistakes 14–26.
- Explain-it-back prompts 4–6.
- Sources and a "could not verify" list.
- Corrected the "no code" and "no prices" statements.

Gaps, stated in the lesson as unverified: ACL filtering and freshness, RRF, failover/SLO/degraded modes, idempotency keys, TTFT numbers, eval sampling thresholds. The module 1–14 pull-together is not written (not sourced). The Step 6 prompt is the content team's own.

code-check.md showed no failures.
- Practice Builder: Added a third practice layer to the existing 16.2 files. Nothing was run; expected outputs are hand-checked arithmetic.

Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/

I found that lesson.md and resources.md already close every audit bullet, so I did not touch them. The gaps were in the practice files.

Changed:
- lab.md: Part C (Steps 20-29), seven offline programs with expected output (prompt vs RAG cost, Batch checker, MCP gate, container audit, telemetry check, effort-scaling guard, data eligibility), plus an evidence bank. Also fixed review.md items 3, 4, 5, 8: prompt-chaining label, the multi-agent inference now labelled, an optional peer challenger, and a different repeat prompt.
- exercise.md: Part 3 (design addendum plus `guards.py` and tests); "Not run" line added.
- debug.md: planted faults 5 (cache prefix) and 6 (silent telemetry); "Not run" line added; hint that gave away fault 2 reworded.
- solution.md: answers for faults 5 and 6, and reference `guards.py` with tests.
- rubric.md: Part 3 must-have and quality items, and gap bullets under all four headings.
- quiz.md: questions 17-22.
- interview.md: senior questions 11-15.

Could not do:
- code-check.md predates the code (reports no samples) and CODE_CHECK.md has no 16.2 rows, so there were no failures to fix. I traced the existing code by hand and found no defects.
- The Part 3 400 status for a token in the query and the 403 header layout are not in resources.md. They are marked as my own choices.
- A module-by-module summary of modules 1-14 is not sourced, so Step 28 has the learner build it.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 8 (Blockers: 0)
- Links checked by reviewer: https://www.anthropic.com/engineering/multi-agent-research-system (matched: 4x/15x, 90.2%, 200,000-token truncation, 50 subagents, effort scaling, rainbow deployments, 20 queries, 0.0-1.0 judge, SEO farms, BrowseComp 80%, CitationAgent, synchronous bottleneck; coding is said to fit less well); https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions (matched: seven steps, estimate items, eight layers, 40 to 70% claim, five failure modes, prompt hashes, clarify as most reported failure); https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (matched: context rot, attention budget, compaction, clearing tool results, NOTES.md, sub-agent summaries, just-in-time retrieval, hybrid, minimal viable tool set)

## Open items

1. [Should fix] lesson.md — Sections 3.5, 4.3 item 14, 5 Step 5, 6.2 F: Several terms are used before they are defined, or never defined. Prompt injection is named in 4.3 but defined only in 6.2. Embedding, faithfulness, context recall, answer relevance and ground truth are used without any definition. 'Retrieval' and 'token' are assumed. FIX: Add a short glossary line, or define each term at first use. Define prompt injection and embedding drift when the failure list first appears in 4.3. Define faithfulness and context recall before they appear in section 5. Mark 'token' and 'context window' as assumed from earlier topics.
2. [Should fix] lesson.md, exercise.md, debug.md — Top of each file (lesson section 5 has 'nothing to run'): The 'Not run by the content team' line is only in lab.md and solution.md. The 2.2 reference topic carries it in the lesson, exercise and debug files too. The worked design in the lesson is stated to be unbuilt, but the standard line is missing. FIX: Add the standard 'Not run by the content team' line to lesson.md, exercise.md and debug.md.
3. [Minor] lab.md (step 3 item 3) and lesson.md (section 5 step 3): The fixed workflow is labelled 'prompt chaining', but its steps are 'programmatic checks, then one model call' (lab) and 'retrieve, then draft' (lesson). The source defines prompt chaining as sequential LLM steps with checks between them. Retrieval and programmatic checks are not LLM steps, so the label is loose. FIX: Either make the workflow two LLM calls with a programmatic check between them, or say 'a fixed workflow, close to prompt chaining' and explain the difference.
4. [Minor] lab.md — Step 3 item 8: The lab says code review is 'close to a coding task' and therefore a poor fit for multi-agent. The source says only that most coding tasks suit multi-agent less well. Applying that to code review is an inference presented as fact. FIX: Label it as the content team's judgement and tell the learner to argue the point from the PR size and shared context.
5. [Minor] lab.md — Step 1 and Step 8: The learner plays both interviewer and candidate. The outcome says 'defend each trade-off', but nothing in the lab has an outside person challenge the defence. FIX: Add an optional step: ask a peer or a model-free partner to challenge three boxes. Or point to 16.3 for live defence.
6. [Minor] debug.md — 'How to check yourself', second bullet: It lists the four items every subagent needs (objective, output format, tool guidance, task boundaries). That gives away the fix for fault 2, vague delegation. FIX: Reword to a neutral prompt, such as 'does every subagent have enough instruction to avoid overlap?'.
7. [Minor] resources.md — Key fact 19: It calls the routing '40 to 70%' claim 'an unverified vendor-style claim'. The KDnuggets page does say 'routing usually saves 40 to 70%'. It bases this on 60 to 80% of requests being routine and cites a third-party source. 'Vendor-style' is the team's own characterisation, not something the page says. FIX: Reword to 'the article attributes this to a third-party source and gives no measurement; unverified here'.
8. [Minor] lab.md — Step 9 and exercise.md: Step 9 sends the learner back to the 'QA platform' prompt, but debug.md already walks through a flawed QA platform design. Part of that repeat attempt is spoiled. FIX: Use a different third prompt for the repeat, or do the debug task after the repeat.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/resources.md with all 8 sections and 21 key facts. It has no reference code, because I opened no official code sample for this design topic.

Could not verify:
- The datainterview.com playbook returned HTTP 429, so its time splits come from search snippets only (fact 21).
- The spawn08 and Exponent pages were not opened.
- The 15.4 lesson.md doesn't exist yet, so names come from the TOPICS.md row.
- The Anthropic articles show no publication dates.
- The KDnuggets "40 to 70%" routing saving is unverified.
- No source gave a 40-minute time split.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/lesson.md

Missing from the brief:
- No reference code, so section 5 is a worked whiteboard design with no code sample and no "Not run" line.
- No sourced 40-minute time split; the team's suggestion is used and labelled.
- No detection methods for the five failure modes and no definition of embedding drift; both are labelled as content-team suggestions.
- No prices, so the estimate stops at tokens.

Unsure of:
- 15.4 lesson.md does not exist, so its terms are unchecked.
- I read curriculum/JD.md for the R1 and R9 wording.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/.

- Lab: a code review agent design on paper. Exercise: an enterprise knowledge agent from a blank design.md. Debug: a flawed QA platform design with 3 planted faults (no effort scaling, vague delegation, restart on failure).
- There is no code, cost or API key. The TOPICS.md note for 16.2 asked for diagram and flawed-design tasks, so the exercise and debug task are design work.
- I added a fallback card of three synthetic decision lines for use if the learner's 15.4 records are unusable.
- Nothing was run. The estimate arithmetic was checked by hand.
- Grep was disabled, so I read the TOPICS.md notes by line range.
