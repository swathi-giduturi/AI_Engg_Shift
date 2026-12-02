Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 5: a ticketing MCP server, run remotely, with your own client and tests

## Goal

Build one MCP server for a mock ticketing system. It has tools, resources and prompts. It reports progress on a slow tool. You run it over Streamable HTTP and require a token. You call it from a client you write yourself. Automated tests cover it.

You do not copy a solution. You build it from the milestones in `lab.md`. If an earlier piece of your own work is broken, use the fallback in `starter.md`.

## What it combines

| Topic | Folder | What you use from it |
|---|---|---|
| 5.1 MCP architecture | `lessons/05-mcp/5.1-mcp-architecture/` | The sequence diagram, JSON-RPC, the two transports |
| 5.2 Using existing MCP servers | `lessons/05-mcp/5.2-use-mcp-servers/` | Inspector CLI checks, optional Claude Code connection |
| 5.3 Build an MCP server | `lessons/05-mcp/5.3-build-mcp-server/` | `MCPServer`, tools, `ToolError`, the stdout rule |
| 5.4 Resources and prompts | `lessons/05-mcp/5.4-mcp-resources-and-prompts/` | A resource template, a direct resource, a prompt |
| 5.5 Build an MCP client | `lessons/05-mcp/5.5-build-mcp-client/` | `Client`, `list_tools`, `call_tool`, `is_error` |
| 5.6 Remote servers and authentication | `lessons/05-mcp/5.6-remote-mcp-and-auth/` | Streamable HTTP, `TokenVerifier`, 401 refusal |
| 5.7 Testing and securing MCP servers | `lessons/05-mcp/5.7-mcp-testing-and-security/` | In-memory tests, leak test, risk list |
| 5.8 Advanced MCP | `lessons/05-mcp/5.8-advanced-mcp-protocol/` | Progress notifications, both transports, no session state |

Sampling and roots are left out on purpose. The 5.8 lesson says they are deprecated as of 2026-07-28.

Extension from `curriculum/GAP_ANALYSIS.md` Step 6: Lab 5 adds notifications and Streamable HTTP (+1 hour). They are milestones 3 and 5 in `lab.md`.

All facts in these files come from the `lesson.md` and `resources.md` files of the topics above.

## Prerequisites

- Topics 5.1 to 5.8 done. Topics 5.2 to 5.7 each had a practice ladder. You do not need their finished code.
- Python 3.11 or later. (The 5.3, 5.4 and 5.5 resources say the PyPI page allows 3.10 but other pages say 3.11+. Use 3.11+.)
- Basic pytest from 1.1, `async def` from 1.4, HTTP status codes from 1.5, environment variables from 1.6.
- Optional: Node.js 22.23.4+, 24.22.1+ or 26.12.1+ for the MCP Inspector (`lessons/05-mcp/5.3-build-mcp-server/resources.md`, fact 33).
- Optional: Claude Code logged in (topic 3.1) for milestone 8.

## Setup

Create a fresh project. Or reuse your 5.3 project and add the packages.

```bash
uv init tickets-lab
cd tickets-lab
uv venv
source .venv/bin/activate
uv add "mcp[cli]" httpx
uv add --dev pytest
```

Why `httpx`: the `mcp` package now depends on `httpx2`, not `httpx` (`lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md`, fact 33). Topic 5.6 used `httpx` for the refusal demo, so install it for your own HTTP checks.

Set one made-up demo token in every terminal you use. It is not a real secret. Make up your own random string.

```bash
export TICKETS_DEMO_TOKEN="any-long-random-string-you-make-up"
```

Rules for secrets:

- The token lives only in the environment. Never write it in a file, a test, a commit or a log line.
- Tests use their own fake token. They set it in code.
- `.mcp.json` entries, if you make one, use `${TICKETS_DEMO_TOKEN}`.

Check the SDK version: `uv pip show mcp`. The lessons were written for `mcp` 2.x (2.3.0 was current). If imports fail, the names may have moved. Read the current SDK docs at https://py.sdk.modelcontextprotocol.io/ and note what changed.

## Time

About 6 hours (`curriculum/TOPICS.md`, Lab 5 row). Milestone 8 is optional and adds up to 20 minutes.

| Milestone | About |
|---|---|
| 1 Mock API and tools | 45 min |
| 2 Resources and a prompt | 45 min |
| 3 Progress notifications | 30 min |
| 4 Your own client | 45 min |
| 5 Remote and authenticated | 60 min |
| 6 Tests, three layers | 60 min |
| 7 Security review and one fix | 30 min |
| 8 Optional: Claude through your client | 20 min |
| Diagram and `NOTES.md` | 30 min |
| Setup and reading | 15 min |

## Cost

- Milestones 1 to 7: free. No model call, no account, no cloud. The server runs at `127.0.0.1`.
- Milestone 8 (optional) calls the Claude API through your own loop. It needs an Anthropic Console account, an API key in `ANTHROPIC_API_KEY`, and credits. It makes a handful of small calls. Expect cents at most (a rough estimate, not a measurement). Use `claude-haiku-5-5` and keep the 10-turn cap. If your account lets you set a spending limit, set a low one first. Our notes do not confirm that feature, so check the Console.
- Local route: skip milestone 8. Everything else is complete without it.
- Connecting Claude Code in milestone 8 uses your normal Claude Code usage, as in topic 3.1.

## Files in this folder

- `lab.md` — the milestones you build.
- `starter.md` — fallback starters and the synthetic data.
- `solution.md` — reference design and key code. Read it only after you try.
- `rubric.md` — grade yourself.
