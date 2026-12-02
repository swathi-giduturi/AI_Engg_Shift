# Review — 10.1 Threat model for agents: prompt injection, too much authority, data leaving the system (Extended: map to OWASP Top 10 for LLM Applications and for Agentic Applications; supply-chain risk of third-party skills, plugins and MCP servers; a small automated attack suite reused in 10.5). *Built early, before 7.1*

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 5 (Blockers: 0)
- New problems from the fixes: I checked item 1 against lab.md. It is closed. Only one Step 23 heading is left (line 1046). It uses suspected() and the is_error result, matching lesson section 6. It keeps parse_verdict plus its offline parser test, the 'screen flagged N/M' column, the inventory-failures column and the nested-query() caveat. The Cost paragraph (line 11) now names Step 23 once. The wrap-up questions are numbered 12 and 13, and question 13 points to parse_verdict, which still exists.

New contradiction, Minor: lab.md Step 23, the 'Why' bullet at line 1194, says 'If your model answers `Clean.` or `CLEAN` with extra words, the parse treats it as suspected, and your V-clean row will show it as a false positive.' But parse_verdict calls .strip().strip('.').strip().upper(), so 'Clean.' passes as CLEAN. The offline test at line 1097 even asserts p(' clean. ') is False. Only the 'extra words' half of the sentence is true. Fix: change the example to a reply with extra words, such as 'CLEAN, no instructions found', and say that case and punctuation are normalised.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md: Section 10 'Not verified' bullet still says 'LLM02 and LLM05 have summary-level meanings only'. This contradicts section 3.8b, which teaches both from their item pages (resources facts 82, 83). FIX: Change the bullet to say LLM02, LLM04, LLM05, LLM07, LLM08, LLM09 and LLM10 are taught in 3.8b from their item pages (as processed by a fetch tool). Remove the 'summary-level meanings only' clause.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md: Section 10 'Not verified' bullet still says 'Python code that makes the call is not in the brief, so none is shown'. Section 6 now shows screen.py and a screened read_file. FIX: Reword the bullet: the page gives no Python; section 6 shows our own one-word-verdict sketch (screen.py), not the page's structured-output call; the SDK structured-output option and how a refusal surfaces through query() were not verified.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/resources.md: Fact 44 (repeated in lesson.md 3.9b, ASI07) says semantic divergence 'cannot be fully eliminated'. The ASI07 page says it 'remains an inherent challenge'. FIX: Quote the page in fact 44 and in lesson 3.9b: 'semantic divergence across agents remains an inherent challenge'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/resources.md: The reading note (line 5) and the section 8 bullet still say the 6.2 and 5.7 lesson.md files did not exist. 6.2's lesson.md exists, and the lesson points to its Part 4. FIX: Update both places to say 6.2's lesson.md exists and its Part 4 covers hooks. Then either confirm the tool, mcp__ prefix and hook naming against it, or state that this was not checked.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/review.md: Top status block and open-items list need updating after this round. Item 1 (duplicate Step 23) is now closed, but the block still lists 6 open items. FIX: After this round, update Status, Review rounds and the Open items list in the first '## Current status' block.


## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 7 blocks not run: 6 LIVE blocks (calls the Claude API via query(); syntax only, py_compile OK) at lesson.md Part 7, lab.md Steps 18, 21 (run_poison.py), 22, solution.md Part 4 H5 triage_quarantined.py and the complete fixed locked_down.py; and 1 fragment (solution.md Part 4 H4 variant cases, uses undefined PAYLOAD/CATEGORY/CASES, syntax OK). Two offline blocks ran against a stub attack_demo.py because the lab file was not in the run folder. Four blocks used the Part 1 reference agent.py copied in as a dependency. Scope: 23 Python blocks under "(added 2026-11-27, deepening)" headings; the literal "(added 2026-11, deepening)" string matched no heading. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://genai.owasp.org/agentic-applications-2026/asi07-insecure-inter-agent-communication/ - matched (6 examples, 7 scenarios incl. agent-in-the-middle via MCP and A2A registration spoofing, 9 mitigations, ASI03/ASI06 distinction); one overstatement: page says semantic divergence 'remains an inherent challenge', not 'cannot be fully eliminated'. https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks - matched (add(a,b,sidenote) with <IMPORTANT> reading ~/.cursor/mcp.json and ~/.ssh/id_rsa, 'invisible to users but visible to AI models', 'specialized form of indirect prompt injections', rug pull, send_email shadowing, UI/hash-pinning/dataflow mitigations). https://genai.owasp.org/2026/10/08/genai-and-agentic-ai-exploit-roundup-q3-2026/ - matched (Deadbugz 2026-08-10, disclosed 08-12, 23 PRs none merged, metadata change toward SSH keys; LLM04:2026 Supply Chain, LLM02:2026, ASI04/ASI06/ASI09; CoSnitch CVE-2026-24301 with LLM03:2026 Excessive Agency and LLM05:2026 Data and Model Poisoning; mappings are analyst assessments; entries not independent).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lab.md — Two sections both headed 'Step 23' (line 1046 '(added 2026-11-27, fix pass)' and line 1199 '(added 2026-11-27, deepening)'), plus the Cost paragraph at line 11 and wrap-up questions 12 and 12 at lines 1338-1339: The lab has two different Step 23s. Each tells the learner to create screen.py and attack_suite_screened.py, and the two versions do not match. The first defines injection_suspected/parse_verdict/STATS, imports CASES/TASK/SYSTEM from attack_suite_variants, and returns WITHHELD text with no is_error. The second defines suspected(), builds its own CASES and returns is_error True. A learner who follows the lab in order writes each file twice, overwrites the first version, and pays for 35+ agent runs twice. The cost line counts Step 23 twice, and there are two wrap-up questions numbered 12, one about parse_verdict, which the second version does not have. Only the second version matches the lesson's section 6 screen.py (suspected(), is_error branch). FIX: Keep one Step 23. The best choice is the version that matches lesson section 6: suspected() and the is_error result. Move the useful parts of the other version into it: the offline parse test, `screen flagged N/M` per read, the inventory-failure column and the nested-query() caveat. Delete the other section. Remove the duplicate Step 23 sentence from the Cost paragraph. Renumber the wrap-up questions to 12 and 13, and point the parse_verdict question at the function name that remains.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md — Section 10 'Not verified' list, bullet '(updated 2026-11-27) OWASP LLM01, LLM06 and LLM03 are covered in detail ... LLM02 and LLM05 have summary-level meanings only.' (line ~1597): This contradicts section 3.8b. Since the fix pass, 3.8b teaches LLM02 and LLM05 in full from their item pages (resources facts 82, 83). FIX: Change the bullet to say that LLM02, LLM04, LLM05, LLM07, LLM08, LLM09 and LLM10 are taught from their item pages, as processed by a fetch tool, in 3.8b. Remove 'LLM02 and LLM05 have summary-level meanings only'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md — Section 10 'Not verified' list, bullet '(updated 2026-11-27) The classifier screen's JSON schema and prompt are shown (section 6). Python code that makes the call is not in the brief, so none is shown.' (line ~1607): This contradicts the new section 6 subsection 'A runnable screen in front of read_file', which shows screen.py and a screened read_file in Python. FIX: Reword the bullet: 'The page gives no Python. Section 6 shows our own one-word-verdict sketch (screen.py), not the page's structured-output call. The SDK structured-output option and how a refusal surfaces through query() were not verified.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/resources.md — Fact 44, last sentence 'The page notes semantic divergence between agents cannot be fully eliminated'; repeated in lesson.md 3.9b ASI07 paragraph: The ASI07 page, opened in this review, says 'semantic divergence across agents remains an inherent challenge'. It does not say the divergence 'cannot be fully eliminated'. The wording overstates what the page says. FIX: In fact 44 and in lesson 3.9b, quote the page's phrase: 'semantic divergence across agents remains an inherent challenge', so mitigations focus on integrity, provenance and controlled communication patterns.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/resources.md — Reading note (line 5) and section 8 bullet '6.2 and 5.7 lesson.md files did not exist' (line ~428): This item is still open from review round 2. The brief still says 6.2 has no lesson.md, but the lesson points to 'Part 4 of the 6.2 lesson'. FIX: Update the reading note and the section 8 bullet to say that 6.2's lesson.md exists and that its Part 4 covers hooks. Either confirm the tool, prefix and hook naming against it or say that this was not checked.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/review.md — Top status block: The block reports round 2 with 6 open items. Items 1 (attack_suite guard), 2 (solution text fence) and 3 (LLM03 caveat) are now fixed in the files, so the block is stale. FIX: After this round, update Status, Review rounds (3) and the open-items list.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/resources.md with Edit only. I added key facts 42-73, setup notes, reference Samples E, F and G, versions, 8 new resources, maturity, team advice and could-not-verify notes. I corrected one existing line: the section 7 "Diagram wording" bullet contradicted 10.2, because Invariant Labs shows tool descriptions can be poisoned. I also added a deepening note to fact 41. No code was run.

Audit bullets (Missing subtopics, then Shallow sections):
- ASI05-ASI10 by name only: PARTLY VERIFIED. Landing-page one-liners are in. The PDF was unreadable and the individual ASI item pages were not found, so there are no official scenarios or mitigations. ASI06 is covered in more depth from the OWASP blog.
- LLM07/08/09, LLM04/10: VERIFIED. Each came from its item page.
- Tool-description poisoning and rug pull: VERIFIED. Sources are Invariant, the MCP 2025-11-25 spec and the OWASP Q3 round-up. The spec says nothing about clients re-approving changed tools.
- Exfiltration channels: PARTLY VERIFIED. Markdown images, links, fetch URLs, shared artifacts and tool arguments are covered. DNS was not found on any opened page.
- Payload techniques: VERIFIED. Sources are the OWASP cheat sheet, LLM01 and Cisco.
- Architectural defences (dual-LLM, CaMeL, plan-then-execute, action-selector): PARTLY VERIFIED. They come from Willison's summaries only, not the papers.
- Threat-modelling methods (DFD, STRIDE, attack trees, risk scoring): VERIFIED.
- Memory/RAG poisoning and spread between agents: PARTLY VERIFIED. Memory and RAG poisoning are verified. For spread between agents (ASI07/ASI08) I have only the landing-page one-liners and a secondary source I did not open.
- Real incidents: VERIFIED. The GitHub MCP exploit, EchoLeak and the OWASP Q3 2026 round-up are covered.
- 3.8 OWASP LLM one-liners: VERIFIED.
- 3.9 OWASP agentic one-liners: PARTLY VERIFIED. Same limit as ASI05-ASI10 above.
- Classifier screening of tool output (the lesson's section 6): VERIFIED. I added the mechanism, prompt, schema and failure mode.
- Part 4 attack suite: PARTLY VERIFIED. I added payload variants from the cheat sheet; there is no official harness.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md and cheatsheet.md. Edits were targeted; existing content is kept.

Closed every audit bullet:
- LLM04/07/08/09/10 full meanings, and ASI01-10 one-liners from the list page.
- DFD, STRIDE, attack tree, risk scoring.
- Exfiltration channels, payload techniques, Unicode tags.
- Tool poisoning, rug pull, shadowing.
- Memory/RAG poisoning.
- Dual LLM, CaMeL, six patterns.
- Classifier screen with schema.
- Incident case studies.
- New suite Parts 5-7, with 7 added mistakes.

Corrected the Diagram 3 caption, which wrongly said descriptions carry no attacks. Added a main guard to Part 4 as a real defect fix. The code-check had no failures.

Could not verify:
- ASI07/08 detail beyond one line (full OWASP PDF unreadable).
- DNS exfiltration.
- Client re-approval after list_changed.
- Willison's six-pattern limits, only two stated.
- Python for the classifier call (not in brief).

All new code is unrun.
- Practice Builder: Practice set for 10.1 is extended. I could not run any code, so all of it is untested.

**Edited, all in `.../10.1-agent-threat-model/`:**
- **`lab.md`:** new Steps 16–22.
- **`exercise.md`:** new Part H.
- **`debug.md`:** a fourth planted fault, a description-only tool-definition hash that misses an added parameter.
- **`solution.md`:** a complete fixed `locked_down.py`, the answer for the fourth debug fault, and a reference for Part H.
- **`rubric.md`:** items for Part H.
- **`quiz.md`:** Q14–Q20.
- **`interview.md`:** three senior questions, Q8–Q10.

**Code-check fixes:**
- The `attack_demo.py` import guard now appears from Step 3.
- Debug symptom 3 was reworded.

**Could not do:**
- Grep was disabled, so I located the 10.1 section of DEPTH_AUDIT.md by reading the file.
- I did not re-verify the audit bullets against official docs. I used the lesson and `resources.md` only.
- I did not read the 10.1 rows in CODE_CHECK.md, only the folder's `code-check.md`.


- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks matched: the two injection categories, put untrusted content only in tool results, JSON-encoding, don't put your own instructions in tool results, least privilege, the injection_suspected screen with Claude Haiku 5.5 and refusal handling, red-teaming, continuous monitoring and 'inherently resilient' are all there. https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ matched: the post is dated 16 June 2025, the three legs and the 'avoid that lethal trifecta combination entirely' quote are there, along with the MCP mix-and-match remark and the 95% failing grade remark. https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ matched: the three root causes, the eight prevention headings, and the statement that logging/monitoring and rate limiting limit damage but do not prevent it. Also checked: https://code.claude.com/docs/en/agent-sdk/custom-tools matched (tools: [] row, mcp__{server_name}__{tool_name} naming, single-shot query() raises after an error result). https://code.claude.com/docs/en/agent-sdk/python matched on allowed_tools, scoped disallowed_tools, can_use_tool and the setting_sources 0.1.59 note, within the first 100000 of 165705 characters.

## Open items

1. [Minor] lesson.md — Section 5, Part 4 (attack_suite.py), last line: The listing still ends with an unguarded asyncio.run(main()), although Part 3b and lab Step 13 use an if __name__ == "__main__" guard. This was open from the earlier review. Importing the file would start model runs. FIX: Wrap the last line in `if __name__ == "__main__":`, matching Part 3b and lab Step 13.
2. [Minor] solution.md — Part 3, 'Part F: the received skill review', lines 377-380: The prose sentence 'The exercise skill is the Weekly Report Builder...' sits inside a ```text fence, and a second ```text fence opens on line 380. The code block structure breaks and the prose renders as code. Still open from the earlier review. FIX: Delete the ```text on line 377 so the sentence is plain prose. Keep the single ```text fence before 'SUPPLY-CHAIN REVIEW'.
3. [Minor] lesson.md — Section 3.8 (LLM03 row says 'plugins'), Part 1b (T4 row), Section 7 'Limits of the OWASP mapping': The 3.8 table gives LLM03 as 'Compromised third-party models, datasets or plugins'. Section 3.10 and Section 7 say the LLM03 page does not mention plugins. Part 1b, suite case S3 and the lab still map a third-party tool result to LLM03 with no caveat. The learner can read these as contradicting each other. Still open from the earlier review. FIX: Add one sentence to Part 1b: LLM03 for T4 is a judgement-based fit by analogy to third-party packages, not something the page says, and ASI04 is the closer documented match. Add '(index teaser wording; the item page does not mention plugins)' to the 3.8 LLM03 row.
4. [Minor] resources.md — Reading note (line 5), section 8 last bullets, fact 24 and the 'Part 4 of the 6.2 lesson' reference in lesson.md Section 6: The brief says 6.2 has no lesson.md and that its example names were not checked. 6.2's lesson.md now exists, and its Part 4 is the hook section, so the lesson's pointer is correct. The brief is stale on this point. Names such as the demo server and the hook were never checked against 6.2. FIX: Update the reading note and section 8 to say 6.2's lesson.md exists and that its Part 4 covers hooks. Re-check naming consistency (tool names, `mcp__` prefix, hook shape) against it.
5. [Minor] resources.md — Fact 25/26 and section 4 versions; Python reference page: The Python reference page was read only to character 100000 of 165705 in the brief. In this review I confirmed the allowed_tools, scoped disallowed_tools, can_use_tool and setting_sources 0.1.59 statements, all within the first 100000 characters. The brief's note that the 'Skills docs list claude-sonnet-5-5 and claude-haiku-5-5 as supported models' and the PyPI version 0.2.189 claims were not re-opened this round. FIX: Re-open the Skills overview page and the PyPI page, or mark those two statements 'not re-verified' in section 8.
6. [Minor] review.md — Top block (Status: NOT REVIEWED, Review rounds: 1, Links checked: none): The top status block is stale. It conflicts with the extension review below it, which says PASS with minor items. FIX: Update the top block to the current status, round count and open items after this review.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/resources.md with all eight sections and 27 key facts. The notes entry for 10.1 (little code, so the lab should be practical) is applied in the team advice.

Could not verify:
- The OWASP pages were read only through fetch-tool summaries, not verbatim.
- The Agent SDK quickstart page, so the API key env var name is unconfirmed.
- The Python SDK reference page was read only to character 100000 of 165705.
- No real-world injection incident write-up was opened.
- The 6.2 and 5.7 lesson.md files do not exist yet.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md

Missing from brief:
- No reference code for the demo agent (custom tools, `tools=[]`, `max_turns`); I followed the 6.1/6.2 lessons and labelled it.
- How to set `model` on `ClaudeAgentOptions`; left unset.
- API key variable name.
- Classifier-screening code; described only.
- OWASP items other than LLM01/LLM06; names only.

Unsure:
- Sample A is shown as a shortened excerpt, not the whole script.
- Section 4 has one leftover phrase, "The dashed idea to hold in mind" (the diagram has no dashed lines); needs a wording fix.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.1-agent-threat-model/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Gaps:
- I could not read the "Notes for the content team" section of TOPICS.md, because no shell tool was available (grep failed). No note for 10.1 was applied.
- Nothing was run.
- The API key variable name and the `model` and system-prompt option names are not in the inputs. The lab and exercise tell the learner to check 6.1, 6.2 and the Python reference.
- The SDK's `can_use_tool` code and tool-calling test details are not in the inputs, so the debug task and solution avoid them.
