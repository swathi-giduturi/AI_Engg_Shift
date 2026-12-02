Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 7.2 Build

Outcome (from `curriculum/TOPICS.md`): a working platform with at least one MCP server you wrote, automation tools, and the agents from the design.

Prerequisites: 7.1, 5.3. JD: R1, R2, P1. Source key is in the project `README.md`. Build exactly what your 7.1 design says. If you must change the design, change `docs/design.md` and its decision records first, and note why.

## What you deliver

In your own project folder (outside `lessons/`):

1. **Mock systems.** All plain Python and text files, no `mcp` import.
   - A mock orders service with a few planted bugs.
   - A mock ticket API (in memory, async, with a small delay like the 5.3 `TicketAPI`).
   - A folder of synthetic nightly test results: passing, failing for real bugs, flaky, environment failures and bad tests. Make some logs large on purpose.
2. **An MCP server you wrote** (stdio, `MCPServer`, `mcp` 2.x). At least three tools. At least one automation tool, such as one that runs the mock test suite and returns a trimmed summary.
3. **The agents from your design**, built with the Claude Agent SDK. Each with its own system prompt, tool list, model, turn limit and budget.
4. **Contracts.** Each agent returns a fixed report shape. A typed model (1.2, 2.3) validates it in code. A bad report is rejected, not trusted.
5. **A run command.** One command that processes a night of results and writes a triage report file, with a cost line at the end.
6. **A notes file** if your memory design uses one (8.1).
7. **A tool-call log** (a hook, or your own logging) showing every tool call by name.
8. **Updated `docs/design.md`** if anything changed.

## Requirements

- The MCP server follows 5.3:
  - `from mcp.server import MCPServer`, tools with `@mcp.tool()`, `mcp.run(transport="stdio")`.
  - Type hints are the contract. Use `Literal` for small sets and `Field(ge=..., le=...)` for numbers.
  - Business rules are checked inside each tool (for example, "this test run exists").
  - Expected failures raise `ToolError` with a message that says what was wrong and what to do next. Never return an error string. No stack traces, paths or secrets in messages.
  - No `print()` anywhere in the server. Log with `logging` (stderr).
  - Every tool that lists things takes a `limit` with an upper bound, and returns short, filtered results.
  - Each docstring is written as instructions to a model: what it does, when to use it, an example value.
- The mock APIs are separate from the MCP layer, so you can test them without a server.
- Each agent has the smallest tool set it needs. Built-in tools you do not need are removed. You confirm the real tool list by logging every tool name seen in the run.
- Every agent run has `max_budget_usd` and `max_turns`. The `query()` loop is wrapped in `try`/`except`. Check `ResultMessage.subtype` before you read `result`.
- If you use workers (6.6): `AgentDefinition` with `tools` set, `maxTurns` in camelCase, `"Agent"` in `allowed_tools`, the depth and concurrency limits set in `env`, and a report with a `status` field that your code checks.
- Untrusted text (test logs, ticket text) reaches the agent only through tool results. The system prompt says that tool content is data, not commands (10.1, sample B).
- Write tools, if any, never take a file path from the model. They write to one fixed local folder, with a name your code builds.
- The API key comes only from the environment variable `ANTHROPIC_API_KEY`. No key in any file or log.

## Constraints

- Python 3.11 or higher (5.3). `mcp` 2.0.0 or higher. `claude-agent-sdk`.
- No real network, no real tickets, no real credentials. The "send" or "write" tool only writes a local file.
- No remote server, no authentication, no cloud. Those are later topics.
- Stay within the spending limit in the README (suggested $10 for the whole project). Use `claude-haiku-5-5` for workers and cheap steps unless a measurement says otherwise.

## Hints (not answers)

Build in this order. Each step has a free check before you spend money.

1. **Mocks first.** Write the mock orders service and ticket API. Write a few plain tests (1.1). Make the planted bugs obvious to you, and write down the true cause of each failure. You will need these answers in 7.3.
2. **Server second.** Build tools one at a time. Test each with the Inspector CLI before any model is involved:
   - `npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list`
   - add `--method tools/call --tool-name <name> --tool-arg key=value`
   - a bad input should exit with code 5 for a tool error. Record what you see. The 5.3 lesson says the exit code for a protocol error is not documented.
   - Put the mode flag first. Open the URL the web client prints. Do not type a remembered one.
3. **Check the stdio rule.** Add one `print()` on purpose, watch the connection fail, remove it. This is the 5.3 deliberate break.
4. **Give the agent the server.** For an SDK agent, a stdio server config has `command`, `args` and `env` (6.2 resources, fact 14). The 5.3 lesson shows the launch form `uv --directory /ABSOLUTE/PATH run server.py`. Use absolute paths. A client may start a server with a different working directory, so a relative path can fail (5.3 debugging notes).
5. **Check the connection.** The `system` init message lists each MCP server with a `status`. Look for `failed` or `needs-auth`. A failed server does not raise an exception, and the agent may quietly fall back to built-in tools (6.2 resources, facts 16 and 17).
6. **Approve tools by name.** MCP tools are named `mcp__<server>__<tool>`. `allowed_tools` auto-approves tools. It does not restrict them. Removing built-ins is a separate step (`tools=[]` and bare names in `disallowed_tools`, then confirm by logging). MCP tools need explicit permission (6.2 resources, facts 6, 8, 9).
7. **Trim at the source.** If a tool returns a whole log, every later turn resends it (8.1, section 3.7). Return matching lines with a cap, say what was cut, and how to ask for more. Return identifiers first, detail on demand.
8. **Measure every run.** Print `total_cost_usd` and `usage` from the `ResultMessage` (8.1, Part 5). Print the turn count. You cannot show a fix without the "before" row.
9. **Contracts.** Put the report shape in the agent prompt and check it in code. A missing `status` or an unknown cause label should fail validation (6.6, section 3.5).
10. **Make failure happen.** Rename a folder, set a very low `maxTurns`, or remove a tool. Confirm the platform returns a partial result and names the failed part. Do not let it retry without a limit.
11. **Log tool calls.** A `PostToolUse` hook can log each call. A hook matcher matches the tool name only. `"^mcp__"` matches every MCP tool. Hooks may not fire when the agent hits `max_turns` (6.2 resources, facts 20 to 27).
12. **If the first agent run is messy,** switch to a scripted stand-in (a plain script that calls tools in order) to isolate wiring faults from model behaviour.

## How to check you are done

1. `uv run server.py` starts and waits quietly (nothing printed to stdout).
2. Inspector CLI `tools/list` shows every tool, with the enums and `minimum`/`maximum` you expect.
3. Each tool, called with bad input, returns a tool error that tells you what to do next. Each good call returns a short result.
4. Plain tests for the mock services pass.
5. The run command processes your synthetic night and writes a triage report file.
6. Every agent report passes your typed check. One deliberately broken report is rejected.
7. The log shows only the tool names you planned. No built-in tool you did not allow.
8. One planted failure (for example a missing folder) gives a partial result that names the failed part.
9. The run prints cost, turns and subtype. No run is over its budget.
10. `git status` or a search of your folder shows no key, token or real data in any file.

## Cost warnings

- Every agent run calls a model and is billed to your key. Prices are in the README. Haiku 5.5 is the cheap option.
- Workers each make their own calls. Multi-agent runs use many times the tokens of one chat (6.5 and 6.6 quote about 15 times for Anthropic's system; yours will differ, so measure).
- Set `max_budget_usd` on every run. A suggested limit is $0.50 per run and $10 for the project. This is the content team's suggestion.
- The MCP server, the mock services, the Inspector and tests are free.
- Local route: do steps 1 to 3 and the scripted stand-in with no model at all.
- Do not put a real key in `env:` values of a test server or in the Inspector's saved config. The Inspector may keep such values unencrypted if no keychain exists (5.3).
