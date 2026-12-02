# Review record — 6.7 **New. Emerging.** Managed Agents and choosing the right Claude surface

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/managed-agents/budgets - matched: cents as a string with "25.00" rejected, USD only, set only at creation (adding later gives a 400), removal is one-way, budget_reached on idle, the in-flight request finishes, the list of events accepted at the cap, usage.list_cost and usage.active_seconds, session.usage arrives just before idle, $0.08 per hour, and the Python code is identical. https://platform.claude.com/docs/en/managed-agents/session-operations - matched: the four statuses, "goes idle, not terminated", the workflow-run idle caveat, archive vs delete, a running session cannot be archived or deleted (send user.interrupt), agents and environments are not affected by session deletion, only tools and mcp_servers can change after creation, and sessions.retrieve is shown. https://platform.claude.com/docs/en/managed-agents/permission-policies - matched: always_allow, always_ask and auto; defaults (built-in toolset always_allow, MCP toolsets always_ask); policies do not apply to custom tools; "auto is not a human checkpoint"; requires_action with event_ids; user.tool_confirmation fields; a 400 when evaluated_permission is not ask; the code snippets are identical.

## Open items

1. [Minor] resources.md — Section 1, facts 13 and 22: lesson.md 3.4 quotes the session-operations caveat that a session "can be idle while a workflow run is still open". lesson.md 3.7 and the common-mistakes table say that adding a budget to an existing session returns a 400. Both claims are true on the live pages (session-operations and budgets), but neither is recorded in resources.md, so the lesson is not fully backed by its research file. FIX: Add both statements to fact 13 and fact 22, with their URLs.
2. [Minor] debug.md — Symptoms, item 2: The symptom text says the session is "waiting on a tool request that your script never saw". That points straight at the cause (events missed because the stream was opened late), so it partly gives away fault 2. FIX: Describe only what the learner would observe: the script prints nothing, never returns, and the Console shows the session idle. Remove the explanation of why.
3. [Minor] lab.md — Step 3, Why paragraph: "This session is already costing nothing but is now stored on the server" reads as a contradiction and does not say why it costs nothing (it is idle, and runtime is billed only while running). FIX: Reword to: "An idle session is not billed for runtime, but it is now stored on the server."
4. [Minor] lesson.md — Section 5.1, explanation of finally: delete: The sentence "The brief does not list calls to remove those" uses the word "brief", a content-team term the learner never sees. FIX: Replace "The brief" with "This lesson".

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.7-managed-agents-and-surfaces/resources.md with all 8 sections and 28 key facts. It is labelled Emerging (beta, dated beta header) and warns about cost, budget caps and ZDR/HIPAA ineligibility. It notes that the Lab 5 MCP server must be reachable at a URL.

Could not verify:
- Memory-store beta header (search-summary only).
- Full `stop_reason` list for `session.status_idle` (only `end_turn`, `requires_action`, `budget_reached` seen).
- Pages not opened: sessions, agent-setup, environments, vaults, webhooks, scheduled deployments, self-hosted.
- Self-hosted pricing.
- Existing 6.1 to 6.6 lesson text, not read.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.7-managed-agents-and-surfaces/lesson.md (Emerging, stated at top; cost and synthetic-data warnings included).

Missing from the brief: calls to delete agents and environments, so the lesson tells the learner to check the docs. Also missing: the full stop_reason list, the webhook pages, and the Lab 6 starter code. The sample uses a starter triage task with in-memory tickets and no MCP.

Unsure: the 5.1 sample combines reference snippets A and B with the model, tool and try/finally changes. Two "400 error" mistake rows are inferred from the budget and permission facts.

- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.7-managed-agents-and-surfaces/. Nothing was run.

Gaps from the inputs:
- The tool-use event's `name` field is not confirmed in lesson.md or resources.md. The lab has the learner print a live event to check it.
- The session-retrieve call for reading `usage.list_cost` is not named. The lab flags `sessions.retrieve` as an assumption.
- No delete calls are given for agents and environments, so the lab points to the Console or docs.
- No SDK-side code was given, so the learner uses their own 6.1/6.2/Lab 6 agent.
- I did not find the TOPICS.md "Notes for the content team" section by search. I read the tail of the file only, so I may have missed a note naming 6.7.
