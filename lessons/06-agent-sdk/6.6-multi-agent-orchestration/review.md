# Review — 6.6 Multi-agent orchestration: a lead agent with workers, handoffs, parallel work

## Current status (blocker fix round 3, 2026-11-27)

- Status: PASS
- Items closed in this round: 6
- Open items: 0 (Blockers: 0)
- New problems from the fixes: Two minor issues came from the fixes. Neither is a blocker.

(1) [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/debug.md, Symptom 2 (line 133). The made-up user report says the denied write "showed up in the run's denied-permission records". But lesson.md mistake 5 (line 834) and lesson.md line 960 say it is not verified whether `permission_denials` records a worker's denial. A learner could take the symptom as proof that the field captures worker denials. Fix: reword the symptom to "the worker's transcript showed a Write attempt that was denied, and nothing was created". Do not say where the denial was recorded.

(2) [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/resources.md, lines 118-122. New facts 86 and 87 (subsection 1.J) were placed between fact 83 and fact 84. Fact 84 now sits under the "1.J Added 2026-12-01 (review fixes)" heading instead of 1.I, where it belongs. Fix: move fact 84 back under 1.I, after fact 83.

Checked against the live permissions page (https://code.claude.com/docs/en/agent-sdk/permissions). It matches the rewritten Fault 2 text in solution.md, lesson mistake 5 and resources fact 86. The page confirms the default-mode denial quote (v2.1.302) and that a subagent inherits plan, acceptEdits, auto or bypassPermissions from the main session. It also confirms that acceptEdits auto-approves Edit, Write and NotebookEdit, and that Agent calls 'run whether or not you list them', which is the basis for the cheatsheet and exercise R3 fixes. All 6 listed items are closed: the cheatsheet lines 105, 112 and 138, exercise R3 and the new check 1f2, interview Q7, the ultracode definition in lesson line 155, and the two citations in fact 83. The new check 1f2 is in Part A, so the '28 lines' count for Part B in exercise.md, rubric.md and solution.md is still right.

### Open items

None.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 6 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 14 run, 11 passed, 0 reported failures before fixes; not run: 3 LIVE blocks were syntax-checked only (py_compile), not run: lesson.md line 642 (OTLP collector, Part 5), lesson.md line 706 (whole-tree cost, Part 7), lab.md line 622 (Step 16 cost split). They call query() or model-backed helpers. Also not run: the optional live part of lab.md Step 12. Not run from debug.md: the tracing OTEL_ENV block at line 65, which sits inside the unmarked "## The code" block and is outside the heading scope. The exercise check (exercise.md line 337) ran against the reference fanin.py from solution.md Part C, not a learner file: 28 PASS, 0 FAIL. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/code-check.md under "## Deepening run (2026-11-27)". Scratch copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.6/.
- Links checked: https://code.claude.com/docs/en/agent-sdk/permissions: matched. Confirmed that Agent calls 'run whether or not you list them', that dontAsk runs 'calls to Agent' as normal, 'Auto-approved tools never reach canUseTool', that a hook deny applies in bypassPermissions, that allowed_tools does not constrain bypassPermissions, the subagent inheritance rules (v2.1.267), and the dontAsk lock-down example. The same page also shows that default mode denies unapproved calls, which is the basis of item 1. https://www.anthropic.com/engineering/multi-agent-research-system: matched. Confirmed synchronous subagent execution and its reasons, the async challenges, external-storage references, Memory and 200,000 tokens, about 20 queries, the single-call 0.0-1.0 judge, CitationAgent receiving all findings, rainbow deployments and 15x tokens. The article gives no conflict-resolution method, as the lesson says. https://openai.github.io/openai-agents-python/handoffs/: matched. Confirmed the delegate quote, transfer_to_<agent_name> and the refund example, 'always transfers control', all eight handoff() parameters, input_filter and HandoffInputData, the full-history default, and Agent.as_tool 'without transferring the conversation'.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/debug.md — Symptom 2 (line 133). Same claim in solution.md Fault 2, 'Symptom it explains' (line 240), and the 'How to spot it' line of lesson.md mistake 5 (line 834): The symptom says a file appeared in policies/ because the policy-finder with no `tools` field 'was able to edit files and run commands'. solution.md repeats it: the worker 'could edit files and run commands. The stray file ... is what that power looks like.' No source supports this, and the permissions page (opened in this review) contradicts it for this code. buggy_lead.py sets no permission_mode and no canUseTool, and only Read/Grep/Glob/Agent are in allowed_tools. The page says that from Claude Code v2.1.302 the app starts in `default` mode, and that 'In `default` mode, Claude Code denies any tool call needing approval unless you approve it through an allow rule, hook, `canUseTool` callback, or permission prompt tool.' resources.md fact 5 also says listing a tool 'does not pre-approve it'. So an inherited Write, Edit or non-read-only Bash call would be denied, not run. Fault 2 is still a real least-privilege fault, but the observable symptom and its explanation are wrong. FIX: Rewrite Symptom 2 around what can actually be observed. For example: 'repro.py 2 shows policy-finder: tools = None. In a real run the worker tried a Write and it was denied, or it showed up in permission_denials. Our reviewer says the worker had been given every tool.' In solution.md Fault 2, explain that the worker inherits every tool definition, so with no approval route it can attempt writes. Those calls are denied in default mode, but they run as soon as the lead runs in acceptEdits, auto or bypassPermissions (mode inheritance, lesson 3.12), or once an allow rule or hook approves them. Cite the permissions page. Change the 'How to spot it' line of lesson mistake 5 the same way: denied write attempts, or edits under an inherited acceptEdits/bypass mode.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/cheatsheet.md — Section 5 Common mistakes, line 105 and line 112; Section 8 one-liner, line 138: Line 105 says '"Agent" missing from allowed_tools -> add it'. Lesson 3.3, mistake 1, quiz A1, solution Fault 2 note and lab Step 7 now teach, from the permissions page, that Agent calls run whether or not they are listed, and that only disallowed_tools blocks a handoff. Line 112 says 'tell lead to wait, or set `background`'. Lesson 3.6 and mistake 8 say `background=True` keeps the worker in the background and is NOT the fix. Line 138 implies Agent must be 'in allowed_tools'. These are stale versions of claims the lesson has already corrected. FIX: Line 105: '"Agent" in disallowed_tools by mistake -> remove it (leaving it out of allowed_tools does not block handoffs)'. Line 112: '-> tell the lead to wait for the report; do not set background=True (it forces background)'. Line 138: drop '(in allowed_tools)' or say 'needs no approval'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/exercise.md — R3 first bullet (line 93) and check 1f (line 201): R3 asks for 'allowed_tools so that handoffs run without a prompt', and check 1f fails the learner's code unless "Agent" is in allowed_tools. That implies Agent must be listed for a handoff to run without a prompt, which contradicts lesson 3.3 and the permissions page ('run whether or not you list them'). rubric.md M4 hedges the point, but the requirement text does not. FIX: Reword R3 to: 'allowed_tools lists "Agent" (as the docs' examples do; not required for handoffs) and the workers' read tools; disallowed_tools must not contain "Agent"'. Optionally add a check that "Agent" is not in opts.disallowed_tools.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/interview.md — Question 7, 'Idempotency' bullet (line 121): The bullet states 'restarted workers can repeat side effects' with no hedge. Lesson 3.13, resources fact 58 and quiz A16 say this is documented only for dynamic-workflow agents, and that for ordinary workers it is the content team's inference. The bullet above it on the same page is careful about this; this one is not. FIX: Change to: 'a restarted workflow agent can repeat side effects (files "stay changed"); for ordinary workers a retry or resume may repeat a write (content team inference). The docs give no idempotency guarantee, so ...'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md — Section 3.7 limits table, 'Running workers' row (line 155): '(sessions with ultracode active are never refused)' uses the term ultracode before it is defined. It is never defined anywhere in the lesson; 3.14 only mentions 'the ultracode keyword'. It is not in the prerequisites either, so a learner starting from zero cannot read this row. FIX: Add one clause from the source defining ultracode, or drop the parenthesis from the table and keep it in resources.md only.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/resources.md — Section 1.I, fact 83 (line 116): Fact 83 bundles three statements: 'multiple subagents can run concurrently', the async_launched default, and the docs' parallel prompt. It cites only https://code.claude.com/docs/en/sub-agents. The first two come from the agent-sdk/subagents page (facts 11 and 12 cite that page). As written, the fact attributes them to a page that is not their source. FIX: Cite both URLs in fact 83, or attribute each statement: concurrency and async_launched to agent-sdk/subagents, and the parallel prompt to sub-agents.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/resources.md. Added key facts 31-85 (subsections 1.A-1.I), setup 2.A, reference code D/E/F, resources 5.A, maturity 6.A, advice 7.A, unverified 8.A. Existing content untouched.

Audit bullets:
- Transfer-of-control handoffs vs delegate-and-return: PARTLY VERIFIED (the Claude SDK has no handoff; handoff facts come from OpenAI docs; agent teams are CLI-only)
- Shared state patterns: PARTLY VERIFIED (no documented "blackboard"; mechanisms documented)
- Conflict resolution/synthesis: PARTLY VERIFIED (no resolution method; voting, debate and adversarial verification documented)
- Evaluating multi-agent systems: PARTLY VERIFIED (Anthropic article only)
- Per-worker cost, timeouts, retry/idempotency: PARTLY VERIFIED (no per-subagent cost or timeout field; no idempotency guarantee)
- OpenTelemetry for subagent trees: VERIFIED (traces are beta)
- Workflow tool and dynamic workflows: VERIFIED (Python support not verified)
- Security across the handoff: VERIFIED
- Shallow 3.6 (does the lead launch two workers at once): NOT VERIFIED (prompt-dependent; no guarantee documented)
- Shallow section 7 (Workflow tool): VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/. Every 6.6 audit bullet is now covered, drawn only from resources.md, and each new heading is marked "(added 2026-11, deepening)".

- **lesson.md:**
  - New 3.9–3.15: handoff types, shared state, disagreement, security, cost/timeouts/idempotency, Workflow tool, evaluation.
  - New 4.A on OpenTelemetry.
  - New code Parts 4–7: parallel-launch check, OTel env, workflow script, `model_usage`.
  - Additions to sections 6–10: real-world use, limits and alternatives, mistakes 12–20, explain-it-back prompts 4–6, sources.
  - Replaced the "not verified" parallel-launch paragraph and the Workflow row ("not covered / not assessed") with real material.
- **cheatsheet.md:** new section 9 of quick facts, more links, two more interview one-liners.
- **Code check:** no Grep, so I did not read the 6.6 rows in CODE_CHECK.md. code-check.md lists no failures, so I made no code fixes.
- **Still unverified, as in resources.md:** a swarm-style handoff in the Claude SDK, a conflict-resolution method, Python `Workflow`, a per-worker timeout or cost field, Python `model_usage` keys, and span nesting under parallel workers.
- **My own code:** the Part 4 parallel check is new code of mine.
- Practice Builder: Edited all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/. Nothing was run, so the new code and its expected output are unrun.
- lab.md: Steps 12-19, offline except short optional live parts in Steps 12 and 16.
- exercise.md: Part B, offline `fanin.py` with a 28-line `check_part_b.py`.
- debug.md and solution.md: fourth fault (`console` trace exporter), plus the Part B solution.
- rubric.md: items M16-M22 and Q11-Q13, plus new gap bullets.
- quiz.md: Q11-Q16.
- interview.md: Q6-Q8.
Not done:
- The tools reported Grep as disabled, so I read DEPTH_AUDIT.md in pieces.
- I did not open CODE_CHECK.md. The folder's code-check.md reports no failures, so I made no fixes for it.
- `ToolUseBlock(id=..., name=..., input=...)` is assumed. Lab Step 12 says what to do if it fails.


## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 14 run, 11 passed, 0 reported failures before fixes; not run: 3 LIVE blocks were syntax-checked only (py_compile), not run: lesson.md line 642 (OTLP collector, Part 5), lesson.md line 706 (whole-tree cost, Part 7), lab.md line 622 (Step 16 cost split). They call query() or model-backed helpers. Also not run: the optional live part of lab.md Step 12. Not run from debug.md: the tracing OTEL_ENV block at line 65, which sits inside the unmarked "## The code" block and is outside the heading scope. The exercise check (exercise.md line 337) ran against the reference fanin.py from solution.md Part C, not a learner file: 28 PASS, 0 FAIL. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/code-check.md under "## Deepening run (2026-11-27)". Scratch copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.6/.
- Links checked: https://code.claude.com/docs/en/workflows.md matched. Checked: the stall and restart rule (at most five restarts, stallMs, CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS 'also applies to subagents outside workflows', files 'stay changed'), null on failure with .filter(Boolean), the three '6 attempts' error strings, the limits (16 concurrent, 4,096 items, 1,000 agents), resume order and 'nothing to resume', /deep-research voting and 'unverified instead of refuted', Large workflow at 25 agents or 1.5M tokens, five schema attempts with MAX_STRUCTURED_OUTPUT_RETRIES, and the sample script, which is verbatim. https://code.claude.com/docs/en/agent-sdk/observability matched. Checked: the subagent spans nesting under the parent's claude_code.tool span, TRACEPARENT/TRACESTATE injection and when it is skipped, the console-exporter warning, CLAUDE_CODE_OTEL_DIAG_STDERR (v2.1.179), the 60 s and 5 s defaults, 'Tracing is in beta', span names and claude_code.hook requirements, and the Python sample, which is verbatim. https://code.claude.com/docs/en/agent-sdk/cost-tracking matched. Checked: the usage, total_cost_usd and modelUsage/model_usage table for subagents, the 'whole-tree token accounting' quote, client-side estimate and 'Don't bill end users', dedup by message ID, the output_tokens placeholder, error_max_budget_usd behaviour, and the Python sample, which is verbatim. A fourth page was also opened: https://code.claude.com/docs/en/agent-teams.md matched. Checked: 'Subagents report results back to the main agent', 'Return a result to the caller', the -p and Agent SDK no-teammates sentence, task states and file locking, the mailbox and task-list paths, the overwrite warning, the consent and relayed-approval rules, competing hypotheses and anchoring, and 'experimental and disabled by default'.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/interview.md — Question 5, last bullet of 'A strong answer contains': The bullet says the docs point to the `Workflow` tool (TypeScript) for dozens or hundreds of agents, 'not covered here'. Lesson section 3.14, lesson Part 6, lab Step 18 and interview Q7 now cover it. The old note contradicts the added material. FIX: Replace 'not covered here' with 'see lesson 3.14 (TypeScript SDK v0.3.149+; Python unverified)'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/interview.md — Question 1, first bullet: It says '"Agent" must be in `allowed_tools`' with no hedge. Lesson 3.3, quiz A1 and solution Fault 2 were reworded in round 1 to say every docs example lists it, which auto-approves it, and that what happens without it is an inference tested in lab Step 7. This bullet still states the stronger claim. FIX: Reword to: 'Every docs example lists "Agent" in `allowed_tools`, which auto-approves the call; without it the call is not auto-approved (inference, tested in lab Step 7).'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lab.md — Step 10, 'Test it without the API' snippet; cost paragraph at the top: The step does not say where to put the `print(check_report(...))` test. If the learner appends it to lab_lead.py and runs the script, the `if __name__` block from Step 9 still calls `query()`. That makes a paid API call, but the step says 'No model call is made' and the cost paragraph says Step 10 is free. FIX: Tell the learner to replace the body of the `if __name__` block with the test print for this step, or to put the test in a separate file `step10.py` that does `from lab_lead import check_report, WorkerReport`.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md — Section 3.13, paragraph 'Resume keeps work, and side effects': The sentence 'So a workflow restart, or a resume or retry of a worker, can repeat side effects' cites sdk-subagents and workflows. For ordinary subagents, neither page says that resume or retry repeats side effects. The subagents page only says a resumed subagent keeps its history. For non-workflow workers this is the content team's inference, but it is not labelled as one. resources.md fact 58 and mistake 17 are careful about this point. FIX: Split the sentence. Keep 'a workflow restart can repeat side effects (files stay changed)' with the workflows citation. Add 'a retried worker may repeat a write; this is the content team's inference, not a docs statement' for ordinary subagents.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/resources.md. Added key facts 31-85 (subsections 1.A-1.I), setup 2.A, reference code D/E/F, resources 5.A, maturity 6.A, advice 7.A, unverified 8.A. Existing content untouched.

Audit bullets:
- Transfer-of-control handoffs vs delegate-and-return: PARTLY VERIFIED (the Claude SDK has no handoff; handoff facts come from OpenAI docs; agent teams are CLI-only)
- Shared state patterns: PARTLY VERIFIED (no documented "blackboard"; mechanisms documented)
- Conflict resolution/synthesis: PARTLY VERIFIED (no resolution method; voting, debate and adversarial verification documented)
- Evaluating multi-agent systems: PARTLY VERIFIED (Anthropic article only)
- Per-worker cost, timeouts, retry/idempotency: PARTLY VERIFIED (no per-subagent cost or timeout field; no idempotency guarantee)
- OpenTelemetry for subagent trees: VERIFIED (traces are beta)
- Workflow tool and dynamic workflows: VERIFIED (Python support not verified)
- Security across the handoff: VERIFIED
- Shallow 3.6 (does the lead launch two workers at once): NOT VERIFIED (prompt-dependent; no guarantee documented)
- Shallow section 7 (Workflow tool): VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/. Every 6.6 audit bullet is now covered, drawn only from resources.md, and each new heading is marked "(added 2026-11, deepening)".

- **lesson.md:**
  - New 3.9–3.15: handoff types, shared state, disagreement, security, cost/timeouts/idempotency, Workflow tool, evaluation.
  - New 4.A on OpenTelemetry.
  - New code Parts 4–7: parallel-launch check, OTel env, workflow script, `model_usage`.
  - Additions to sections 6–10: real-world use, limits and alternatives, mistakes 12–20, explain-it-back prompts 4–6, sources.
  - Replaced the "not verified" parallel-launch paragraph and the Workflow row ("not covered / not assessed") with real material.
- **cheatsheet.md:** new section 9 of quick facts, more links, two more interview one-liners.
- **Code check:** no Grep, so I did not read the 6.6 rows in CODE_CHECK.md. code-check.md lists no failures, so I made no code fixes.
- **Still unverified, as in resources.md:** a swarm-style handoff in the Claude SDK, a conflict-resolution method, Python `Workflow`, a per-worker timeout or cost field, Python `model_usage` keys, and span nesting under parallel workers.
- **My own code:** the Part 4 parallel check is new code of mine.
- Practice Builder: Edited all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/. Nothing was run, so the new code and its expected output are unrun.
- lab.md: Steps 12-19, offline except short optional live parts in Steps 12 and 16.
- exercise.md: Part B, offline `fanin.py` with a 28-line `check_part_b.py`.
- debug.md and solution.md: fourth fault (`console` trace exporter), plus the Part B solution.
- rubric.md: items M16-M22 and Q11-Q13, plus new gap bullets.
- quiz.md: Q11-Q16.
- interview.md: Q6-Q8.
Not done:
- The tools reported Grep as disabled, so I read DEPTH_AUDIT.md in pieces.
- I did not open CODE_CHECK.md. The folder's code-check.md reports no failures, so I made no fixes for it.
- `ToolUseBlock(id=..., name=..., input=...)` is assumed. Lab Step 12 says what to do if it fails.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 8 (Blockers: 0)
- Links checked by reviewer: https://code.claude.com/docs/en/agent-sdk/subagents (matched: parallelism, async_launched default, Agent/Task, caps table, inheritance quote, maxTurns partial; the only gap is that it never says Agent is required in allowed_tools); https://www.anthropic.com/engineering/multi-agent-research-system (matched: orchestrator-worker, brief contents, 4x/15x, retry logic and checkpoints, 90%, 3-5 subagents, poor fit); https://code.claude.com/docs/en/agent-sdk/python (matched: AgentDefinition camelCase and TypeError, agents field, ResultMessage fields, TaskNotificationMessage statuses). Also opened https://code.claude.com/docs/en/sub-agents (matched: removed tools, model order and IDs, API-error behaviour, concurrency text) and https://pypi.org/project/claude-agent-sdk/ (matched: 0.2.189, Nov 25 2026, Python 3.10+).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lab.md — Cost paragraph at the top: "Steps 6 and 8 fail before any API call and cost nothing.": Wrong. Step 6 (maxTurns=1) and Step 7 (Agent removed) both call the model and cost money. The steps that cost nothing are 8 (TypeError at construction) and 10 (offline test). A learner would run a paid step believing it was free. FIX: Change to "Steps 8 and 10 cost no API calls" and say Steps 5, 6, 7 and 9 and the earlier runs do cost money, up to the cap.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md — Section 3.3 ("So \"Agent\" must be in allowed_tools for the handoff to run without a permission prompt"), repeated in section 8 mistake 1, quiz A1, debug Fault 2 and the lab step 7 "Why": The SDK subagents page (opened) says Claude invokes subagents through the Agent tool and every example lists "Agent" in allowed_tools, but it never states that it is required or what happens without it. The lesson cites the page for a requirement it does not state. resources.md fact 3 hedges ("the docs' examples all list it"), but the lesson drops the hedge. FIX: Reword as an inference: "every docs example lists Agent in allowed_tools, which auto-approves it; without it the call is not auto-approved". Mark the denial behaviour as one the learner confirms in lab step 7. Add the same hedge in quiz A1 and the debug Fault 2 text.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md — Section 6, last paragraph ("the SubagentStart and SubagentStop hook events were named there"): The claim is not in this topic's resources.md. It is true (the sub-agents page lists both events, and 6.2 lesson.md line 114 names them for the SDK), but it carries no source in this topic. FIX: Add a fact to resources.md citing https://code.claude.com/docs/en/agent-sdk/hooks (as 6.2 does) and cite it in the lesson sentence.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/resources.md — Header line 3, section 8 last bullet, and the matching notes in lesson.md sections 2 and 10: Says the 6.2 and 6.5 lessons do not exist and names are unaligned. Both lesson.md files now exist (6.2-sdk-tools-mcp-hooks, 6.5-choosing-architecture), so the statement is stale and the lesson tells the learner its terms may not match 6.5. FIX: Read the two lessons, align the terms (decision record, 6.2 hook names and tool names), and delete or update the "did not exist" statements.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lab.md — Steps 3 and 4 ("Add this to the end of lab_lead.py ... and replace the if __name__ block"): Ambiguous placement. If the learner appends check_report after the existing if __name__ block, the block runs before check_report is defined and raises NameError. FIX: Say "Insert the new function above the existing if __name__ block, then replace that block with the one shown."
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/exercise.md — R5 and R6 compared with lab.md step 10 and the lead/worker setup: The exercise reuses the lab's structure and the WorkerReport rules almost word for word (the lab dataclass is nearly identical to the solution's). The new work is mainly renaming, plus parse_report, assess and verdict. It does require real code, but it differs only weakly from the lab. FIX: Add a requirement that the lab does not teach, for example a worker that returns findings with a per-item severity field, or a retry-once rule decided in code, so the learner has to design something new.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/debug.md — The three planted faults: All three faults repeat things the lab already breaks on purpose (step 8 snake_case, step 7 missing Agent, step 4 status check), and the lesson's check_report is visible for comparison. They are real, but easy to spot by diffing against the lab. FIX: Optionally swap one fault for a subtler one, such as env values passed as integers, or findings validation that accepts a string.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md — Section 3.4 ("the project CLAUDE.md, when setting sources load it"): "setting sources" (settingSources) is used without being defined, and it is not in the listed prerequisites. FIX: Add one sentence defining it, or remove the CLAUDE.md bullet.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/resources.md with 30 key facts, all 8 sections. The "Notes for the content team" section names no 6.6-specific note, so none was applied.

Could not verify:
- The last parts of the sub-agents page and the Python SDK reference were cut off, including the full TaskNotificationMessage text and the Python exception classes.
- Whether two workers actually run in parallel in a single turn.
- Whether permission_denials or errors on ResultMessage capture a worker's failure.
- Current model IDs beyond the examples in the docs.
- The TypeScript package version.
- The ANTHROPIC_API_KEY detail is carried over from the 6.1 brief, not re-opened.
- Lessons 6.2 and 6.5 don't exist yet, so names couldn't be aligned.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/lesson.md (Emerging; three learning-prototype samples, none run).

Missing from the brief:
- No docs sample for handling a failed worker; Part 3 (contract check) and the failure plan are team advice, labelled as such.
- No way shown to force two workers in parallel.
- Import path and full description of the Task*Message types, so the example avoids them.
- Per-worker pricing.

Unsure:
- The 6.5 lesson does not exist yet, so terms are unaligned.
- JD quotes for R1/R2 were copied from the 2.2 and 4.3 lessons, not from JD.md.
- No TOPICS.md note names 6.6.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.6-multi-agent-orchestration/.

Nothing was run.
- The offline checks read AgentDefinition attributes (tools, maxTurns, model), and the SDK docs I had don't confirm those names.
- Whether the two workers run in parallel and what a failed worker returns are written as "check by running", because resources.md does not confirm them.
- Prices are unknown; every real run is capped by max_budget_usd.
- 6.2 and 6.5 lessons were not available.
- No TOPICS.md note names 6.6.
