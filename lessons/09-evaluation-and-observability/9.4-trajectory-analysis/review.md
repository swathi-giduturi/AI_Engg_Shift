# Review — 9.4 Trajectory analysis (Extended: tool-call, router and multi-turn evaluation)

## Current status (blocker fix round 3, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 6
- Open items: 2 (Blockers: 0)
- New problems from the fixes: One stale note, Minor. In /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md, section 8, line 607 says: 'The review item about lesson/cheatsheet/lab text (items 1-2, 3, 5, 6, 8 lesson edits) was not applied: only resources.md was edited in this pass.' Those edits are now in lesson.md (lines 214, 231, 541, 625, 861-862, 887, 895, 974, 1472, 1694, 1710), cheatsheet.md (lines 90 and 131) and lab.md (lines 127, 143, 702, 758 and 1061-1075), so the note is wrong. Delete it or mark it done. No other contradictions were introduced. Item 1: lesson, cheatsheet, lab, interview and resources fact 49 now all say model_usage is split by model, not by agent, which matches the page ('a map of model name to per-model token counts and cost'; 'broken down by model'). Item 5: the single-shot wait sentence in fact 83 and lesson line 215 matches the page word for word. Item 7: the README check confirms that '--file' appears only in the voice quickstart line, which matches fact 59 and lesson line 373. Links checked: https://code.claude.com/docs/en/agent-sdk/cost-tracking matched (streaming-input running totals, max_budget_usd and /clear, modelUsage shape and costBasis, single-shot wait, subagent table). https://github.com/sierra-research/tau2-bench matched (tau2 view and data/simulations/; --file only in the voice quickstart). I did not re-open the subagents page this round. The general-purpose sentence in fact 84 was matched in the previous round's check of that page.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md: Item 2 is only partly closed. Section 3.14, Part 6, section 7, mistake 24, bullet 1806 and lab Step 22 Part B now follow cost-tracking fact 81. But the section 10 bullet at line 1815 still says: 'Not verified: per-turn versus cumulative `total_cost_usd` and `num_turns` on a reused `ClaudeSDKClient`'. That contradicts lines 255-257 and 961, which give the page's running-total rule. I re-opened https://code.claude.com/docs/en/agent-sdk/cost-tracking and it confirms the running-total wording. FIX: Delete line 1815, or reword it to match line 1806: total_cost_usd and model_usage are documented as running totals in streaming input mode. Still unverified: whether ClaudeSDKClient is that mode, what num_turns does, and whether max_turns counts per turn or per session.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md: Item 4 is only partly closed. The Part 1 bullet (line 625) and resources.md fact 82 now give the model_usage shape: keyed by model name, keys in TypeScript spelling, costBasis on v2.1.246 or later. But the section 10 last bullet (line 1820) still says 'The shape inside `model_usage` is not in resources.md.' That is now false. FIX: In line 1820, replace that sentence with: 'The model_usage shape is in resources.md fact 82 (TypeScript key names only); print one entry to confirm the Python key spelling.'

## History

### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 17 run, 17 passed, 0 reported failures before fixes; not run: Lab Step 22 (live Agent SDK checks, costs money) has no Python block, so nothing was run. Lesson Parts 5, 6 and 9 were only imported and defined (no top-level API call), so their live behaviour is not verified. No package was installed and no API key was used. Results: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.4/results_2026_11_27.json. Section appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/code-check.md.
- Links checked: https://code.claude.com/docs/en/agent-sdk/cost-tracking: partly matched. Matched: usage covers only the top-level loop, total_cost_usd includes subagents, model_usage gives whole-tree totals, per-step output_tokens is a placeholder, and results are client-side estimates. Not matched: the page describes model_usage as a per-model map, not per-agent (Blocker 1). The page also answers the per-turn versus cumulative question for streaming input mode (item 2). https://code.claude.com/docs/en/agent-sdk/subagents: matched. Agent/Task naming and v2.1.63, the parent_tool_use_id sentence, the context-isolation quote, TypeScript-only agent_id (v0.3.292), depth/concurrency caps, the max_budget_usd 'three ways' text, maxTurns partial output (v2.1.246), the rate-limit sentence, async_launched/completed/background and extract_agent_id are all as stated. https://github.com/sierra-research/tau2-bench: matched. Python >=3.12,<3.14, uv sync, the six domains, the first tau2 run command, --dry-run, LiteLLM, OPENAI_API_KEY in .env, and no pass^k or dual-control explanation are all as stated. Only the '--file' flag on tau2 view was not confirmed.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md (also resources.md fact 49 and cheatsheet.md line 131) — lesson.md section 3.13, bullet 'Cost is split across two places' (line 214: 'So for per-agent cost, use model_usage'); 'Step by step: recording a subagent tree' step 5 (line 535, 'Count steps, errors and tokens per owner ... using model_usage for tokens'); Part 5 'What it does not do' (line 888: 'For per-agent tokens use model_usage'); section 6 'For Project 1' step 2 (line 1463: 'Per-agent tokens come from model_usage'); cheatsheet.md line 131; resources.md fact 49 ('needed for per-agent cost attribution'): The lesson says model_usage gives per-agent (per-subagent) tokens and cost, and cites the cost-tracking page. The page does not say this. It describes modelUsage/model_usage as 'a map of model name to per-model token counts and cost'. Its subagent table says it counts subagent requests 'broken down by model'. So model_usage splits by model, not by agent. Two subagents on the same model, or a subagent on the parent's model, cannot be separated with it. resources.md fact 49 makes the same unsupported per-agent claim. This is a statement attributed to a page that the page does not make, and it is the core of the subagent cost-attribution teaching. FIX: In resources.md fact 49, replace 'needed for per-agent cost attribution' with the page's wording: model_usage is a map of model name to per-model tokens and cost, covering the whole tree, broken down by model. In lesson.md lines 214, 535, 888 and 1463 and in cheatsheet.md line 131, say: model_usage gives whole-tree totals per model. It gives a per-agent split only when each subagent runs on a different model (AgentDefinition.model). Otherwise, per-agent token attribution is not documented: count steps per owner from parent_tool_use_id and report tokens only as parent-only (usage) versus whole tree (model_usage or total_cost_usd).
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md (and lesson.md, lab.md) — resources.md section 8 ('whether ClaudeSDKClient reports total_cost_usd and num_turns per turn or cumulatively'; 'whether max_turns and max_budget_usd apply per turn or per session'); lesson.md 3.14 'Not verified' paragraph, Part 6 bullets on turn_summary and limits, section 7 'Multi-turn cost fields are unclear', mistake 24, section 10 bullets; lab.md Step 22 Part B: The cost-tracking page, which is already cited, answers most of this 'not verified' item. Under 'Track costs in streaming input mode', where one query() call carries several user turns and each turn emits its own result: 'usage' covers only that turn, and only the main loop. 'total_cost_usd and ... model_usage in Python carry the running total for the whole call so far'. The page says to 'read the latest result for call totals rather than summing across results'. It also says max_budget_usd 'counts only the call's own spend' and that '/clear' starts the budget over. The lesson still calls this unverified and sends the learner to a paid lab step to find out. FIX: Add a resources.md fact with these quotes, URL https://code.claude.com/docs/en/agent-sdk/cost-tracking. Update lesson 3.14, Part 6, section 7, mistake 24 and section 10 to say: total_cost_usd and model_usage are running totals, so take the last value; usage is per turn and main loop only. State as unverified only that a ClaudeSDKClient session is the 'streaming input mode' the page describes (streaming-vs-single-mode page not opened), and that num_turns remains unverified. Reframe lab Step 22 Part B as a confirmation of the documented behaviour.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Part 5 code, line 855 (spawns[b.id] = b.input.get("subagent_type")) and per_agent: The subagents page says: 'When Claude calls the Agent tool without a subagent_type, it gets the built-in general-purpose subagent.' Part 5 then stores None as the owner name. per_agent counts those steps under the key None, not under a readable name and not under 'unknown'. A Project 1 that lets Claude use general-purpose will produce a confusing None bucket. FIX: Add the general-purpose sentence to resources.md as a fact from the subagents page. In Part 5 (and lab Step 17 build_spawns), use b.input.get("subagent_type") or "general-purpose", and explain why in one bullet.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Part 1 'What each important part does', model_usage bullet (line 619: 'Its inner shape is not given in resources.md'); section 10 last bullet: The cost-tracking page shows the shape: a map of model name to per-model counts (TypeScript keys inputTokens, outputTokens, cacheReadInputTokens, cacheCreationInputTokens, costUSD; plus costBasis in Claude Code v2.1.246 or later). The lesson calls this unknown and tells the learner to print one and guess. FIX: Add the shape to resources.md (noting the keys shown are the TypeScript names and the Python key spelling is not shown on that page). Update the lesson bullet to say it is keyed by model name, and that the learner should print one to confirm the Python key names.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Section 3.13, 'What this does to a recorded tree' bullets ('A parent-only trajectory looks even cheaper'; 'A tree full of async_launched and few later reports can also mean the parent never waited'): The cost-tracking page says that in single message input mode, Claude Code waits for background subagents still running at the end of the final turn before it emits the result, up to a cap. The result's total_cost_usd, duration_api_ms and model_usage include that work. The lesson's reading of missing reports does not mention this, so a learner may misread a single-shot run. FIX: Add this sentence as a resources.md fact. In 3.13, add that for a single-shot query() the result waits for running background subagents (up to a cap), so missing reports there point more to the cap, a budget stop or a crash than to the parent not waiting.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Mistake 21, 'How to spot it' (line 1685): 'or usage is far below total_cost_usd': This compares a token dict (usage) with a USD estimate (total_cost_usd). The two are in different units, so the check cannot be applied as written. FIX: Change it to: 'or the token totals in usage are far below the totals in model_usage'. Both are token counts, and the cost-tracking page says model_usage includes subagents while usage does not.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md (and resources.md fact 59) — Section 3.20, tau2-bench paragraph: 'tau2 view --file <dir> browses results': The tau2-bench README as fetched says 'Use `tau2 view` to browse them' (results in data/simulations/). The --file flag was not confirmed on the page. FIX: Re-check the README. If --file is not there, write 'tau2 view browses saved results (data/simulations/)' in both files.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Part 6b code (ask_model uses STOP): ask_model refers to STOP, which is defined only in Part 6. Saved on its own, Part 6b raises NameError. The text does not say the two parts must share a file. FIX: Add one line before the code: 'Put this in the same file as Part 6 (it uses STOP and drive)', or define STOP again at the top of Part 6b.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md. I added facts 41-80 (section 1c), setup facts, reference samples G-I, a versions line, 6 resources, team advice and a could-not-verify list. Existing content is unchanged. The new sections are marked "added 2026-11" with "deepening" or "depth additions", but the wording is not identical everywhere.

Audit bullets:
- parent_tool_use_id multi-agent attribution: PARTLY VERIFIED. The field is documented; matching it to the Agent call's id is my inference.
- Driving a multi-turn SDK session (ClaudeSDKClient): VERIFIED, with one gap. Whether `total_cost_usd` is per turn or cumulative is not stated.
- Building a simulated user: VERIFIED. Sources are the tau-bench paper and repo, Anthropic and Hamel.
- Trajectory-level LLM judge with calibration: PARTLY VERIFIED. Only general judge guidance exists, nothing trajectory-specific.
- Locating the earliest wrong step: VERIFIED (Hamel's first-upstream-failure and transition matrix, plus the Who&When abstract).
- Scaling error analysis: PARTLY VERIFIED. Open and axial coding and LLM-assisted grouping are sourced. Embedding clustering is not.
- Statistical before/after comparison: VERIFIED. The formulas come from the Anthropic error-bars paper; I read the HTML version through the fetch tool, so re-check them against the PDF before printing.
- tau-bench / tau2-bench: VERIFIED. The pass^k definition comes from the paper.
- TTFT and tokens/sec: PARTLY VERIFIED. Stream events and metric names are documented; the measurement method is team advice.
- Shallow: Part 4 multi-turn scoring method: PARTLY VERIFIED.
- Shallow: simulated users and partial credit (3.12): PARTLY VERIFIED. The simulated user is verified. Partial credit is only the Anthropic one-liner, already in fact 30.
- Shallow: DeepEval/Phoenix code paraphrased: PARTLY VERIFIED. The Phoenix snippets came back via the fetch tool, but one has a type-annotation inconsistency. The DeepEval examples could not be confirmed verbatim.

Not rechecked: package versions.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/. I could not run any code.

The nine audit bullets are now sections 3.13-3.21, with code Parts 5-9. Each added heading is marked "(added 2026-11, deepening)". I also added Diagram 4, real-world use, limits, mistakes 21-29, explain-it-back prompts 6-9 and sources. I replaced the stale "not covered" lines.

code-check.md reported 0 failures, so I made no code fixes. I did not open CODE_CHECK.md. Grep was disabled in this session, so I found the 9.4 audit section by reading the file.

The audit's "locating the earliest wrong step" and "scaling error analysis" bullets are covered as method only. Part 7 has no worked clustering or tagging code.

Could not verify, and stated as unverified in the lesson:
- Whether `parent_tool_use_id` equals the Agent call's `id` in Python.
- Whether cost and turn counts on a reused `ClaudeSDKClient` are per turn or cumulative.
- How `ClaudeSDKClient` takes options. Part 6 uses the no-argument form.
- Embedding-based clustering of trajectories.
- Braintrust.
- Any official trajectory-judge recipe.

The error-bars formulas came from a summarised page, so they need re-checking against the paper.
- Practice Builder: Deepening of the 9.4 practice set is written. Nothing was run.

Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/

lesson.md and resources.md already held the audit's depth material (sections 3.13 to 3.21, Parts 5 to 9), so I changed neither. Only the practice files were stale.

Edited:
- lab.md: Steps 17 to 22 added. They cover subagent attribution, a scripted and a simulated user, judge calibration, a paired CI, and TTFT replay, all offline with expected output. Step 22 is optional and paid, and checks the two points the lesson marks "not verified". I also fixed a contradiction in Step 14.
- exercise.md: Part 5 and its fixtures.
- solution.md: Parts E and F.
- debug.md: Part D, with two planted faults.
- rubric.md: M21 to M28, Q12 to Q16.
- quiz.md: Q14 to Q18.
- interview.md: four senior questions (8 to 11).

code-check.md had no failures, so no code fixes. I could not run the new code. I hand-computed every expected output and the formatting of the printed lines.


## Current status (blocker fix round 1, 2026-11-27)

- Status: PASS
- Items closed in this round: 4
- Open items: 0 (Blockers: 0)
- New problems from the fixes: One stale hedge, Minor. /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md, section 10, last bullet (line 1759): "The Step 25 code itself is in lab.md and still needs to be checked against that sample by the lab owner." This is now out of date. I compared the lab.md Step 25 code with https://code.claude.com/docs/en/agent-sdk/custom-tools and resources.md facts 70b, 70c and sample K. The decorator form, the async handler returning {"content": [{"type": "text", ...}]}, create_sdk_mcp_server(name=, version=, tools=), mcp_servers={"notes": ...} with allowed_tools mcp__notes__*, and the ToolSearch note all match. Fix: delete that sentence or say the code was checked against sample K. There is also an optional improvement in lab.md Step 25, Sources paragraph. It says resources.md "does not say what happens to" built-in tools. The custom-tools page says `tools: []` removes all built-ins so that Claude can only use your MCP tools. This could be added as a fact and used in the fallback, but it is not a contradiction. No other contradictions were introduced. The clustered-SE wording now agrees across lesson.md 3.19 and Part 8, lab.md, solution.md, quiz.md and resources.md fact 75. Fact 70a and lab Step 24 and lesson Part 7c agree on the accept-or-reject loop. Part 5's text-part iteration matches resources.md sample L and the subagents page's extract_agent_id code. Links checked: https://code.claude.com/docs/en/agent-sdk/custom-tools matched (facts 70b, 70c and sample K are verbatim, apart from removed comments). https://code.claude.com/docs/en/agent-sdk/subagents matched (the agentId trailer sentence, the Explore/Plan caveat and extract_agent_id are verbatim). https://hamel.dev/blog/posts/evals-faq/ and https://arxiv.org/html/2411.00640v1 were confirmed in the previous round. The fact 70a quotes and the fact 75 cluster wording are consistent with that confirmation.

### Open items

None.


### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 4 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 17 run, 17 passed, 0 reported failures before fixes; not run: Lab Step 22 (live Agent SDK checks, costs money) has no Python block, so nothing was run. Lesson Parts 5, 6 and 9 were only imported and defined (no top-level API call), so their live behaviour is not verified. No package was installed and no API key was used. Results: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.4/results_2026_11_27.json. Section appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/code-check.md.
- Links checked: https://code.claude.com/docs/en/agent-sdk/subagents: matched. The Agent/Task naming and v2.1.63, parent_tool_use_id, agent_id (TypeScript v0.3.292), the context-isolation quote, the depth/concurrency/spend caps (Python v0.2.127), maxTurns partial output (v2.1.246), the rate-limit sentence, and async_launched/completed/background are all present as the lesson states. https://hamel.dev/blog/posts/evals-faq/ (both halves): matched. TPR/TNR with the 10-and-8 example, 50/50, 100 to 200, the 10-20/40-45/40-45 split, axial coding, 30 traces, theoretical saturation, cluster the data, first upstream failure, cascade sentence, transition matrix, N-1 and simulate users are all present. The accept-or-reject wording that the lesson calls unverified is also on the page. https://arxiv.org/html/2411.00640v1: mostly matched. SE, binary SE, the reporting quote, the 1.96 CI, paired SE and its recommendation, the pooled-KN quote, the power formula and 1,000 questions are all present. Mismatch: the paper's clustered SE is for related question groups, not for K repeats as lesson section 3.19 says.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lab.md — Step 25, 'Fallback starter agent with planted waste': the fallback_agent.py code block and its 'Not in resources.md' paragraph. The same gap is noted in lesson.md section 10, last bullet.: The fallback agent depends on SDK APIs that resources.md does not source: `from claude_agent_sdk import tool, create_sdk_mcp_server`, the `@tool(name, description, {"query": str})` decorator, the tool return shape `{"content": [{"type": "text", "text": ...}]}`, `create_sdk_mcp_server(name=, version=, tools=)`, `ClaudeAgentOptions(mcp_servers=..., system_prompt=...)` and the `mcp__notes__search_notes` naming. The file admits this. But a code sample with no source in resources.md is still unsourced. This starter is the only route to the topic outcome (Exercise Part 3, a real measured change) for a learner whose Project 1 is not usable. FIX: Open the custom-tools section of https://code.claude.com/docs/en/agent-sdk/python, or the SDK custom tools page. Add to resources.md section 1c a fact that gives the `tool` decorator signature, the return content shape, the `create_sdk_mcp_server` signature, the `mcp_servers` and `system_prompt` options and the `mcp__<server>__<tool>` naming rule. Add the docs' reference sample to section 3. Correct the Step 25 code wherever it differs from the docs. Then replace the 'Not in resources.md' paragraph and the matching lesson.md section 10 bullet with a citation to that fact.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Section 3.19, 'Repeats' bullet; Part 8, 'What it does not do', first bullet: The lesson says that when each question is answered K times, the K answers form a cluster and 'The paper gives a clustered standard error for this.' The paper (arxiv.org/html/2411.00640v1) does not say this. Its clustered standard error (Section 2.2) is for questions 'drawn in groups, or clusters', such as several questions about one passage. Repeated answers to one question are a separate topic, handled by resampling in Section 3.1. resources.md fact 75 has this right. The lesson attributes to the paper a claim it does not make, and Part 8 then tells the learner it is skipping the paper's clustered SE as a stand-in for the per-task average. FIX: Reword the Repeats bullet: 'If each question is answered K times, "computing a pooled standard error across all KN answers will be inconsistent" (Section 3.1). Average the K answers per question first. Separately, the paper gives a clustered standard error for questions drawn in related groups (Section 2.2).' In Part 8, change the bullet to: 'Averaging per task handles the K repeats. If your tasks come in related groups, the paper's clustered standard error applies; this code does not compute it.'
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md — Section 1c, facts 69 and 70. Related text in lesson.md Part 7c (intro paragraph) and section 10 (last Part 7c bullet), and lab.md Step 24 ('Why', bullet 5).: The two files disagree. lab.md Step 24 says 'The loop that Hamel's FAQ describes is accept or reject', but resources.md does not record that statement. lesson.md Part 7c and section 10 say this wording 'is not in resources.md, so read the FAQ answer before you quote it.' I opened the FAQ. It does say to 'let it search the remaining traces for likely instances of the failures you described' and to 'Accept or reject its suggestions', after 'Start by annotating at least 30 traces yourself before reviewing suggestions from an agent.' FIX: Add these quoted sentences to resources.md as a new fact next to fact 70, with the URL https://hamel.dev/blog/posts/evals-faq/. Cite that fact in lab.md Step 24. Remove the 'not in resources.md, read before you quote' hedge from lesson.md Part 7c and from section 10. The accept-or-reject loop in Part 7c can then be marked as sourced, while the parser and agreement code stay the content team's own.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Part 5 (status matching comment and 'What each important part does' bullet); section 10 bullet 'how the status of an Agent tool result sits inside ToolResultBlock.content': The lesson says the layout of the Agent tool result inside `block.content` is not shown in the docs, so Part 5 searches `str(b.content)`. The subagents page (Resume subagents) does show it, in a sample that reads it: `parts = block.content if isinstance(block.content, list) else [{"text": block.content}]`, then each part's `text`. It also says a completed Agent result includes a text block containing `agentId: <id>`. That partly closes the 'not verified' item, and the lesson can drop the guess. FIX: Add a resources.md fact quoting the `extract_agent_id` handling of `ToolResultBlock.content` (a list of dicts with `text`, or a str) and the `agentId:` trailer. In Part 5, iterate the text parts the same way rather than calling `str()` on the whole content. Narrow the 'not verified' bullet to the exact position of the `status` value.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md. I added facts 41-80 (section 1c), setup facts, reference samples G-I, a versions line, 6 resources, team advice and a could-not-verify list. Existing content is unchanged. The new sections are marked "added 2026-11" with "deepening" or "depth additions", but the wording is not identical everywhere.

Audit bullets:
- parent_tool_use_id multi-agent attribution: PARTLY VERIFIED. The field is documented; matching it to the Agent call's id is my inference.
- Driving a multi-turn SDK session (ClaudeSDKClient): VERIFIED, with one gap. Whether `total_cost_usd` is per turn or cumulative is not stated.
- Building a simulated user: VERIFIED. Sources are the tau-bench paper and repo, Anthropic and Hamel.
- Trajectory-level LLM judge with calibration: PARTLY VERIFIED. Only general judge guidance exists, nothing trajectory-specific.
- Locating the earliest wrong step: VERIFIED (Hamel's first-upstream-failure and transition matrix, plus the Who&When abstract).
- Scaling error analysis: PARTLY VERIFIED. Open and axial coding and LLM-assisted grouping are sourced. Embedding clustering is not.
- Statistical before/after comparison: VERIFIED. The formulas come from the Anthropic error-bars paper; I read the HTML version through the fetch tool, so re-check them against the PDF before printing.
- tau-bench / tau2-bench: VERIFIED. The pass^k definition comes from the paper.
- TTFT and tokens/sec: PARTLY VERIFIED. Stream events and metric names are documented; the measurement method is team advice.
- Shallow: Part 4 multi-turn scoring method: PARTLY VERIFIED.
- Shallow: simulated users and partial credit (3.12): PARTLY VERIFIED. The simulated user is verified. Partial credit is only the Anthropic one-liner, already in fact 30.
- Shallow: DeepEval/Phoenix code paraphrased: PARTLY VERIFIED. The Phoenix snippets came back via the fetch tool, but one has a type-annotation inconsistency. The DeepEval examples could not be confirmed verbatim.

Not rechecked: package versions.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/. I could not run any code.

The nine audit bullets are now sections 3.13-3.21, with code Parts 5-9. Each added heading is marked "(added 2026-11, deepening)". I also added Diagram 4, real-world use, limits, mistakes 21-29, explain-it-back prompts 6-9 and sources. I replaced the stale "not covered" lines.

code-check.md reported 0 failures, so I made no code fixes. I did not open CODE_CHECK.md. Grep was disabled in this session, so I found the 9.4 audit section by reading the file.

The audit's "locating the earliest wrong step" and "scaling error analysis" bullets are covered as method only. Part 7 has no worked clustering or tagging code.

Could not verify, and stated as unverified in the lesson:
- Whether `parent_tool_use_id` equals the Agent call's `id` in Python.
- Whether cost and turn counts on a reused `ClaudeSDKClient` are per turn or cumulative.
- How `ClaudeSDKClient` takes options. Part 6 uses the no-argument form.
- Embedding-based clustering of trajectories.
- Braintrust.
- Any official trajectory-judge recipe.

The error-bars formulas came from a summarised page, so they need re-checking against the paper.
- Practice Builder: Deepening of the 9.4 practice set is written. Nothing was run.

Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/

lesson.md and resources.md already held the audit's depth material (sections 3.13 to 3.21, Parts 5 to 9), so I changed neither. Only the practice files were stale.

Edited:
- lab.md: Steps 17 to 22 added. They cover subagent attribution, a scripted and a simulated user, judge calibration, a paired CI, and TTFT replay, all offline with expected output. Step 22 is optional and paid, and checks the two points the lesson marks "not verified". I also fixed a contradiction in Step 14.
- exercise.md: Part 5 and its fixtures.
- solution.md: Parts E and F.
- debug.md: Part D, with two planted faults.
- rubric.md: M21 to M28, Q12 to Q16.
- quiz.md: Q14 to Q18.
- interview.md: four senior questions (8 to 11).

code-check.md had no failures, so no code fixes. I could not run the new code. I hand-computed every expected output and the formatting of the printed lines.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Links checked by reviewer: Opened and matched: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (matched; transcript definition, grade-the-output warning, pass@k/pass^k, YAML example, latency keys and tau-Bench all present); https://code.claude.com/docs/en/agent-sdk/cost-tracking (matched, apart from the model_usage-optional attribution); https://hamel.dev/blog/posts/field-guide/ (matched; 60% and 33% to 95% quotes). Also checked and matched: agent-loop, python reference, Phoenix cookbook and tool-calling eval, Langfuse, DeepEval tool-correctness, conversation-completeness and getting-started (OPENAI_API_KEY wording only partly matched), PyPI pages for claude-agent-sdk, arize-phoenix-evals and deepeval, and the SDK __init__.py on GitHub. The hand-derived numbers in the lab, exercise, debug and solution files were recomputed and are correct.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lab.md (also exercise.md Part 3, lesson.md header) — lab.md header 'Fallback if Project 1 is not usable'; exercise.md Part 3 'Fallback if Project 1 is not usable': TOPICS.md 'Notes for the content team' says 9.4 uses Project 1 (7.2) and to 'Give a fallback starter'. The fallback is only a sentence: 'use your 2.2 loop or a 6.1 single agent with one planted waste', with no starter code. A learner with no usable Project 1 must invent the planted-waste agent, the tools and the pass checks before Part 3 (the real measured change, which is the topic outcome) can start. FIX: Add a small starter to lab.md. For example, a 30-line Agent SDK agent with an in-process search tool that returns 40 lines and a lookup tool, 2 or 3 tasks with pass checks, and a ready-made runner skeleton. Mark it as a planted-waste fallback. Point exercise.md Part 3 and the lesson fallback note to it.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md (Part 1 recorder) and lab.md Step 1, exercise.md Part 3 table — Part 1 ResultMessage branch; lesson section 6 'Getting cost and tokens right'; exercise Part 3 table row 'Mean input tokens': The lesson says Project 1 is multi-agent, that `usage` excludes subagent tokens, and that you should use `model_usage` for whole-tree accounting. But the recorder (and lab record.py) writes only `usage`, and the Part 3 table and `trajectory_report.py` read only `usage.input_tokens`. A learner following the steps will under-count tokens on a multi-agent Project 1. The recorder also drops `parent_tool_use_id` (documented on AssistantMessage and UserMessage), so subagent calls are mixed into one step list. Adjacent identical-call detection can then be wrong. FIX: Add `"model_usage": message.model_usage` and `parent_tool_use_id` (on call and result rows) to the recorder and the lab record.py. In Part 3, tell the learner to compare tokens from `model_usage` if Project 1 uses subagents. Or state plainly that Part 3 token numbers undercount for multi-agent systems and that steps and cost carry the comparison. Make the analyser compare neighbours only within the same `parent_tool_use_id`.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md (and lesson.md section 5 DeepEval install bullet) — resources.md section 2 'Setup facts for the tool-call...' DeepEval bullet; lesson.md line ~548: The resources say the DeepEval getting-started page says `OPENAI_API_KEY` is needed for LLM-judged metrics 'by default'. The opened page says 'Set your OPENAI_API_KEY as an env variable' in the LLM-as-a-judge example, and says you can configure another LLM. It does not say 'by default'. Only the FAQ calls OpenAI 'the quickest default path for many examples'. The lesson repeats the 'by default' wording with that page as the source. FIX: Reword in both files: 'the getting-started page's LLM-as-a-judge example sets OPENAI_API_KEY; other judge LLMs can be configured'. Drop 'by default'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/exercise.md — Part 2 item 1 ('For after/t2-4.jsonl no rule fires...'); Part 4 findings items 2 and 3: The task text gives away parts of the analysis it asks the learner to do. It says no rule fires on t2-4. It sorts the four router misses as 'selection errors a better description might fix, an overtrigger, and one that may be a valid route'. It says s5 is 'missing a required lookup' while the outcome passes. These are the conclusions that solution.md's reference findings give. FIX: Ask neutrally: 'Which rule, if any, catches t2-4?', 'Sort the four misses by what you would change', and 'For s4 and s5, compare the outcome with the rule results'. Remove the category list and the t2-4 statement from the prompts.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lab.md — Cost section, first bullet: It says 'Steps 1 and 2 ... call the model'. Step 2 only reads the file recorded in Step 1 and makes no API call. This overstates the cost and conflicts with the later 'Steps 3 to 9' list. FIX: Change to 'Step 1 (and the optional Part B of step 10) call the model'. Say that Step 2 is free.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lab.md — Step 1 (record.py) and lesson Part 1: The recorder uses bare `ClaudeAgentOptions(max_turns, max_budget_usd)`. The agent-loop page says that with the default permission mode and no `canUseTool` callback, calls that need approval are denied. A learner who picks a Bash-using task will record denials, not a normal run. Nothing warns about this, and the lesson only mentions denials as a source of wasted steps. FIX: Add one line to Step 1: for the practice run pick a read-only task (Read, Glob, Grep), or pass `allowed_tools` explicitly. Note that denied calls appear as tool results in the recording.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lab.md — Step 7 'Do this': It tells the learner to label a run `repeated search` if it has a 'repeated identical call finding on search_test_cases'. But the Part 2/Step 3 analyser findings are `(step, label)` tuples with no tool name, so the rule cannot be applied from the analyser output alone. The learner has to open each file. FIX: Either include the tool name in the findings (for example `(step, label, tool)`) in analyse.py, or say in Step 7 that you check the tool name by opening the file.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md — Section 3.10 (Anthropic conversational example), Step 4 of 'running the added checks': The terms 'state check' and 'LLM rubric' are used before they are defined. Step 4 says 'a state check, as in section 3.2', but 3.2 never uses that term. It only describes the outcome. FIX: Add a one-line definition in 3.2 or 3.10: a state check is code that reads the final environment, for example a database row. An LLM rubric is a model that scores text against written criteria.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md — Fact 18; code sample E note: Fact 18 cites only cost-tracking for 'total_cost_usd, usage, model_usage are optional'. The cost-tracking page says this only for total_cost_usd and usage. The three-field statement is on the agent-loop page. Sample E says it was 'shortened by the fetch tool'. The page's example in fact differs in `actual_output` ('...at no extra cost') and calls `evaluate(...)`, which the lesson already says. FIX: Cite agent-loop for the model_usage optionality. In the sample E note, say that the lesson's example changes the `actual_output` string and uses `metric.measure`.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/resources.md with 26 key facts, 3 code samples and all 8 sections.

Could not verify:
- A current model ID.
- The Agent SDK quickstart page was not re-opened this run, so the `ANTHROPIC_API_KEY` statement leans on the 6.1 brief.
- The arXiv trajectory-analysis papers and the adk-eval analyzer were not opened, so they are not cited.
- No official page defines wasteful-path rules; those are in section 7.
- Whether Project 1 (7.2) uses the Agent SDK, because no 7.x lesson exists yet.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/lesson.md (maturity: Emerging; fallback note applied).
- Missing from brief: a model ID; a sample importing `UserMessage`/`ToolResultBlock`; the type of `UserMessage.content`; the meaning of `parent_tool_use_id` (subagent steps); a sample passing `max_turns`/`max_budget_usd` to `ClaudeAgentOptions` in this topic's brief; any official definition of wasteful-path rules.
- Unsure: recorder code assumes those imports and constructor arguments; the analyser script and the illustrative trajectory are content-team-made, labelled as such; whether Project 1 uses the Agent SDK. All are listed in the lesson's "Not verified" section.
- Practice Builder: Wrote debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.4-trajectory-analysis/. lab.md and exercise.md were already there. I kept them unchanged after checking their fixture numbers by hand.

Nothing was run, so solution.md's expected numbers are hand-derived.

The debug task is an offline report tool with 3 planted faults: a path rule overrides the pass/fail grade, unknown cost is counted as zero, and the "first wrong step" is the last step. These map to common mistakes 4, 8 and 2.

The lab and exercise still carry the lesson's unverified SDK assumptions: imports, constructor limits, and the type of `UserMessage.content`. The lab flags them. No model ID is used.
