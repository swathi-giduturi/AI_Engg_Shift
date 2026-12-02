Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 7.2 Build: rubric

Grade your own build. Mark each item yes, partly or no, with one line of evidence.

## Must-have

- [ ] An MCP server you wrote runs over stdio and has at least three tools.
- [ ] At least one automation tool runs something (for example the mock test suite) and returns a trimmed summary.
- [ ] Every tool has type hints with limits (`Literal`, `ge`/`le`) and a model-facing docstring.
- [ ] Expected failures raise `ToolError` with a helpful message. No tool returns an error string.
- [ ] No `print()` in the server. Logging goes to stderr.
- [ ] The mock APIs have no `mcp` import and have their own tests.
- [ ] Every agent in your 7.1 design exists, with its own prompt, tool list, model, turn limit and budget.
- [ ] Each agent report is checked by a typed model in code. A broken report is rejected.
- [ ] Every run has `max_budget_usd`, `max_turns` and a `try`/`except` around `query()`.
- [ ] One run command produces a triage report and prints cost and turns.
- [ ] The tool-call log shows only planned tools.
- [ ] One planted failure gives a partial result that names the failed part.
- [ ] No secret in any file. The key comes from `ANTHROPIC_API_KEY`.

## Quality

- Each tool call tested with the Inspector CLI, good and bad input, with exit codes recorded.
- The deliberate `print()` break was done and understood.
- Error messages say what was wrong and what to do next. They are short.
- Results are small. Lists take a `limit` and say when they cut output.
- Tool descriptions pick the right tool for a vague request (try one).
- The agent prompt tells the model that tool content is untrusted data.
- Worker briefs contain objective, output format, tools and sources, boundaries (if you use workers).
- Code is small and readable. Names match the design document.
- `docs/design.md` is updated for every change you made.

## Gaps to look for

### Architecture

- Agents that do work the design gave to plain code, or the reverse.
- Logic in the MCP tool bodies that belongs in the mock service (hard to test).
- An agent that quietly falls back to built-in tools because the server failed to connect.
- Retry loops with no limit. A failed worker retried again and again.
- The lead agent summarises a worker's report so a failure is lost.
- No separation between "what the agent decides" and "what the code checks".

### Code

- A `print()` or other stdout write in the server.
- A returned error string, or an ordinary exception escaping the tool.
- A relative path in the server command. A server that works by hand and not from the agent.
- Snake_case inside `AgentDefinition` (use `maxTurns`).
- `"Agent"` missing from `allowed_tools`, or a handoff matched on only one tool name (`"Agent"` and `"Task"`).
- The report is read from the first tool result, before a background worker has finished.
- Result read before `subtype` is checked.
- Stale code after a server change, because the client was not restarted.

### Security

- `allowed_tools` treated as a restriction. Built-ins still available.
- A write tool that takes a path from the model, or can overwrite any file.
- Untrusted log text placed in the system prompt, or your own instructions placed in tool results.
- A tool with excessive functionality (reads any file, when the task needs one folder).
- Error messages with paths, traces or secrets.
- A key in code, in the Inspector's saved config, or in the log.
- Annotations used as protection. They are hints only.

### Performance

- A tool returns a whole log. Every later turn resends it.
- No `limit` on a list tool.
- Large model on every step with no reason.
- No cost or token line printed, so nothing is measured.
- Worker turns not capped. Depth and concurrency limits left at the defaults (3 and 20).
- Output over the client limit (default 25,000 tokens), so results are replaced by a file path message.
