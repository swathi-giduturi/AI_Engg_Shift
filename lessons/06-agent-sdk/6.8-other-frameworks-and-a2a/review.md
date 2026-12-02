# Review record — 6.8 **New.** Other agent frameworks and A2A: reading them, comparing them

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://docs.langchain.com/oss/python/langgraph/persistence: matched, apart from one point. The page confirms InMemorySaver (lost on restart), the import line, compile(checkpointer=...), thread_id and SqliteSaver for development. AsyncPostgresSaver is not in the production list. https://a2a-protocol.org/latest/topics/life-of-a-task/: matched. It confirms Message vs Task, the 'such as' wording for states, the interrupted and terminal states, no restart after a terminal state, and a new task in the same contextId. https://a2a-protocol.org/latest/topics/a2a-and-mcp/: matched. All three quotes are on the page word for word.

## Open items

1. [Minor] lesson.md — Section 3.3 last paragraph; section 8 mistake 4 (also lab.md step 8, interview.md Q3, quiz.md answer 10): These lines say the persistence page lists `AsyncPostgresSaver` under production checkpointers. I opened the page. Under 'Use a persistent checkpointer for production' it lists `PostgresSaver` ('PostgreSQL with async support'). `AsyncPostgresSaver` appears only in a note about `thread_id` length, not in that list. Separately, the page itself puts `PostgresSaver` under the production heading, so calling 'Postgres for production' only the team's recommendation undersells what the page says. FIX: Rewrite the sentence along these lines: 'The page lists `PostgresSaver` under production checkpointers and describes `SqliteSaver` as local file-based storage for development. `AsyncPostgresSaver` is the async variant the page also mentions.' Remove '(or AsyncPostgresSaver)' from the description of the production list.
2. [Minor] resources.md — Section 1 key fact 12, and section 7 bullet 4 (checkpointer recommendation): Key fact 12 says the page lists both savers under the production heading and then repeats the SqliteSaver description in the next sentence. It also calls the Postgres-for-production split the team's inference. The opened page labels `SqliteSaver` 'for development' and puts `PostgresSaver` under 'Use a persistent checkpointer for production', so the split is stated by the page, not inferred. FIX: Cut key fact 12 to the page's own wording: PostgresSaver for production, SqliteSaver as local file-based storage for development, AsyncPostgresSaver mentioned in the thread_id note. Remove the 'not something the page states' sentence and the matching 'our inference' wording in section 7.
3. [Minor] lesson.md — Section 3.2, the `Send` bullet ('map-reduce'), and section 3.3 ('thread'): The terms 'map-reduce' and 'thread' (as in a thread ID for checkpoints) are used without a plain-language definition. Neither is covered by the 6.6 prerequisite. FIX: Add a short definition the first time each term appears. 'Map-reduce': run the same step on each item, then combine the results. 'Thread': one named conversation or run whose saved state a checkpointer keeps under its `thread_id`.
4. [Minor] lesson.md — Section 4, last paragraph (bindings): The lesson lists the bindings as JSON-RPC, gRPC and HTTP+JSON/REST. resources.md key fact 22 also lists custom bindings, which the lesson leaves out. FIX: Add 'and custom bindings' so the lesson matches key fact 22.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.8-other-frameworks-and-a2a/resources.md with all eight sections. It has 27 key facts, 3 reference code samples and 6 resource rows.

Could not verify:
- Current Claude model IDs. The LangGraph page uses claude-sonnet-4-6.
- The InMemorySaver import path, and get_state.
- JSON-RPC names for the A2A push-notification methods. The last 157,757 characters of the A2A spec were not read.
- Any A2A Python class names or a runnable A2A example.
- The CrewAI install command, and frameworks such as Microsoft Agent Framework and AutoGen, which I did not open.
- Evidence of A2A adoption.
- The claude-agent-sdk version and SDK facts, which come from the 6.6 brief and were not re-opened.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.8-other-frameworks-and-a2a/lesson.md.

Missing from the brief:
- ChatAnthropic call syntax, current Claude model IDs, and the InMemorySaver import path.
- Agent Card field names and A2A Python SDK class names. Part 5 is a no-code "read a card" task instead.
- The exact wording of JD line R9. I did not open JD.md, so the lesson paraphrases R9 and flags that.

Unsure of:
- The SDK-versus-LangGraph mapping and the fit rules are the brief's own opinion. They are labeled that way in the lesson.
- The error behaviour when `route` returns a name missing from the mapping is flagged as unconfirmed.
- The code samples are untested.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.8-other-frameworks-and-a2a/. Nothing was run.

Gaps from the inputs:
- The lab's Agent Card step and the `InMemorySaver` import path are left for the learner to look up, since resources.md lacks them.
- No A2A server building is taught. Agent Card field names and the exact error wording for a bad route name are unconfirmed and flagged as such.
- The SDK steps (lab steps 6-7) cost money, with a per-run budget cap and a skip option. The rest is free and uses stub nodes.
- The exact wording of JD line R9 was not checked.
