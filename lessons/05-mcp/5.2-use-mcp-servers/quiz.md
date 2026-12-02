# 5.2 Quiz — using existing MCP servers

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No command needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three transports Claude Code supports. For each, say where the server runs and give its status.

**2. (easy)** In this command, what does `--` do, and which scope does the server end up in?

```bash
claude mcp add --transport stdio everything -- npx -y @modelcontextprotocol/server-everything
```

**3. (easy)** A server was added with the name `notes`, and it has a tool the server calls `search`. Write the full tool name as Claude Code knows it. Where in Claude Code can you read the full name without typing it yourself?

**4. (easy)** Match each scope (local, project, user) to: who can use it, whether it is shared, and the file it is stored in.

**5. (medium)** `claude mcp list` shows `⏸ Pending approval (run claude to approve)` beside a server. What kind of server is it, why does Claude Code ask, and in which two kinds of run is the question never asked?

**6. (medium)** A teammate's `.mcp.json` contains this entry. Something is wrong with it. What happens when Claude Code loads it, and what is the one-line fix?

```json
"docs": {
  "url": "https://docs.example.com/mcp"
}
```

**7. (medium)** Your settings contain the rules below. For each of the three tools, say whether a call runs without a prompt, prompts, or is blocked, and why.

```json
{
  "permissions": {
    "allow": ["mcp__*", "mcp__notes__get_*"],
    "deny": ["mcp__notes__get_secret"]
  }
}
```

- a) `mcp__notes__get_page`
- b) `mcp__notes__get_secret`
- c) `mcp__wiki__get_page`

**8. (medium)** The Inspector, run with `--cli` and `--method tools/list`, lists 12 tools for a server. `/mcp` in Claude Code shows the server as connected, but one of the 12 is missing. Give the three causes the lesson names.

**9. (hard)** A shared `.mcp.json` has this header for a remote server: `"Authorization": "Bearer ${ANTHROPIC_API_KEY}"`. The variable is set on your machine, and the server still rejects every request. Explain what is being sent and why, how you would confirm it, and the fix. Then say what would be sent if the header used `${DOCS_TOKEN}` and that variable was unset.

**10. (hard)** A stdio server shows `✘ Failed to connect`. A colleague's first move is to start Claude Code with a debug log and read all of it. Give the order the lesson recommends, say what each step rules in or out, and name the step that tells you whether the fault is in the server or in your Claude Code configuration.

---

## Added questions 11 to 15 (added 2026-11, deepening)

**Pass mark for the full set of 15:** 12, with questions 6 to 15 answered in full sentences.

**11. (medium)** Three MCP servers together have tool definitions that fill 7% of the context window. You start Claude Code with `ENABLE_TOOL_SEARCH=auto:5`. What loads at the start? What if the definitions fill 3%? One server, `core-tools`, must always have its tools ready: how do you do that, and what does it cost?

**12. (medium)** For each text, say whether a hook reads it as an exact string or a regular expression, and which of these tools it fires for: `mcp__memory__read_x`, `mcp__memory__write_y`, `mcp__plugin_my-plugin_db__write_z`. Then say what the first text means as a permission rule.

- a) `mcp__memory`
- b) `mcp__memory__.*`
- c) `mcp__.*__write.*`
- d) `mcp__plugin_db__.*`

**13. (medium)** You type `@` and `/` in a session with a connected server. What do you see, what is the format of a resource mention, what are the two ways to run a prompt, and what happens to a resource mention in `claude -p`?

**14. (hard)** An administrator sets `allowedMcpServers` to `[{"serverUrl": "https://mcp.example.com/*"}]` and `deniedMcpServers` to `[{"serverName": "legacy"}]`. Decide, and say why, for: (a) a remote server `legacy` at `https://mcp.example.com/mcp`; (b) a remote server at `https://mcp.example.com:8443/mcp`; (c) a stdio server `npx -y some-package`; (d) the same lists with `allowedMcpServers` set to `[]`.

**15. (hard)** A teammate adds a remote server with an `Authorization: Bearer ${NOTES_TOKEN}` header, and the server also supports OAuth. `claude mcp list` shows `✘ Failed to connect`, not `! Needs authentication`. Explain. Then give the exact order of commands to remove the server and make sure access is revoked, and say what `claude mcp remove` alone leaves behind.

---
---

## Answers

**1.** `http` — remote, reached by a URL, recommended for remote servers. `sse` — remote, reached by a URL, deprecated ("use HTTP where available"). `stdio` — a local process on your machine, used for local servers. — Lesson 3.2.

**2.** `--` is a separator. Everything before it is an option for Claude Code. Everything after it is the server's own command and is passed to the server unchanged. No `--scope` is given, so the scope is `local`, the default. — Lesson 3.3, 3.4.

**3.** `mcp__notes__search`: `mcp`, two underscores, the server name you chose, two underscores, the tool's own name. Selecting the tool in `/mcp` inside a session shows the full name. — Lesson 3.5, 3.6.

**4.**

| Scope | Who can use it | Shared? | Stored in |
|---|---|---|---|
| Local (default) | You, in this project only | No | `~/.claude.json` |
| Project | Everyone working in this project | Yes, through version control | `.mcp.json` in the project root |
| User | You, in all your projects | No | `~/.claude.json` |

— Lesson 3.4.

**5.** It is a project-scoped server, from `.mcp.json`. That file may have been written by someone else, so an interactive session asks you to approve each such server before using it. `claude -p` runs and Agent SDK runs load project servers without asking. That matters because in a pipeline the repository's `.mcp.json` is trusted automatically. — Lesson 3.4, section 4, section 6.

**6.** The entry has a `url` but no `type`. It is treated as stdio and skipped, with the message `MCP server "docs" has a "url" but no "type"; add "type": "http" (or "sse" / "ws") to this entry`. The fix is to add `"type": "http"`. — Lesson section 6; section 8, mistake 3.

**7.**

- a) Runs without a prompt. No deny rule matches. The allow rule `mcp__notes__get_*` matches, and it is valid because the glob comes after a literal `mcp__notes__` prefix.
- b) Blocked. Deny is checked first and the first match wins, so it does not matter that the allow glob also matches. Because the deny rule is a bare tool name, the tool is also removed from Claude's context.
- c) Prompts. The only rule that could match is `"mcp__*"`, and an unanchored allow glob is skipped and approves nothing. With no rule matching, Claude Code asks.

— Lesson 3.7.

**8.** (1) A deny rule that is a bare tool name or a glob removed it from Claude's context. (2) Its full name `mcp__<server>__<tool>` is longer than 128 characters, so it is left out; a shorter server name fixes that. (3) Its input schema is invalid, so that one tool is excluded while the others stay; the server log gives the reason. — Lesson section 4, step 6; section 8, mistake 13.

**9.** Nothing useful is being sent: the header's variable expanded as **empty**. In a remote server's `url` or `headers`, credential variables such as `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_BEARER_TOKEN_BEDROCK`, `HTTPS_PROXY` and `NPM_TOKEN` expand as empty. Confirm it by starting with `claude --debug-file /tmp/claude-debug.log` and searching the log for `never expanded toward a remote server`. The fix is a different, dedicated variable name for that server's key. With `${DOCS_TOKEN}` unset and no default, the server still loads, the header holds the literal text `${DOCS_TOKEN}`, and `claude mcp list` warns. — Lesson section 6; section 8, mistakes 5 and 6.

**10.** The order, cheapest first:

1. `claude mcp list` — read the status. It tells you which row of the status table applies: failed, pending approval, rejected, disabled, needs authentication.
2. `claude mcp get <name>` — read the stored entry. It rules in or out a wrong command, package, URL or scope.
3. Run the server's command by hand in a terminal. It rules in or out a command that cannot start at all, with no Claude Code involved.
4. Run the Inspector with `--cli` and `--method tools/list` against the same command. This is the deciding step. If the Inspector lists the tools and Claude Code cannot, the fault is in your Claude Code configuration. If the Inspector also fails, the fault is in the server or its command.
5. `claude --debug-file /tmp/claude-debug.log` and read the log.

The colleague started with the most expensive step. The log is the longest thing to read, and steps 1 to 4 usually give the answer first. Note that this order is the content team's advice, not a procedure from the docs. — Lesson section 4, the fix loop; 3.6.

**Answers to the added questions (added 2026-11, deepening)**

**11.** `auto:5` is threshold mode with 5%. At 7% the definitions are over the threshold, so tool search is on: tool definitions are deferred and only tool names and server instructions load at the start. At 3% they are under it, so all the tools load upfront. For `core-tools`, set `"alwaysLoad": true` in its entry: its tools load upfront whatever `ENABLE_TOOL_SEARCH` says. The cost is that startup waits for that server's tools, capped at the standard 5-second connect timeout. — Lesson 3.10, Part 4.

**12.**

- a) Exact string (only letters and underscores). It fires for none of the three tools. As a permission rule the same text covers every tool of the `memory` server.
- b) Regular expression (`.` and `*`). Fires for `mcp__memory__read_x` and `mcp__memory__write_y`, not for the plugin tool.
- c) Regular expression. Fires for `mcp__memory__write_y` and `mcp__plugin_my-plugin_db__write_z`, not for the read tool.
- d) Regular expression. Fires for none: the plugin tool's name is `mcp__plugin_my-plugin_db__...`, so the plugin name must be in the matcher.

— Lesson 3.13; section 8, mistake 16. (The lab's `matcher_demo.py` shows the same results.)

**13.** `@` lists resources from all connected servers beside files, and the paths can be fuzzy-searched. `/` lists prompts as `/servername:promptname (MCP)`. A resource mention is `@server:protocol://resource/path`, for example `@github:issue://123`. A prompt runs either as `/servername:promptname` or as `/mcp__servername__promptname`, with arguments after it separated by spaces, one word per argument. The resource is fetched and attached automatically; a prompt's result is injected into the conversation. In `claude -p` a resource mention stays plain text. The docs read for this lesson do not say how prompts behave in `-p`. — Lesson 3.9.

**14.** (a) Blocked: the denylist wins ("nothing overrides a denylist match"), even though the URL is allowed. (b) Blocked: `https://mcp.example.com/*` matches port 443 only; `https://mcp.example.com:*/*` would allow any port. (c) Blocked: a stdio server needs a `serverCommand` entry, or a `serverName` match, and this list has neither. (The managed-mcp page: a `serverName` match counts only when the list has no `serverCommand` entries, and its "URL-only allowlist" example blocks a stdio server with any command.) (d) With `[]` nothing is allowed, so every server is blocked, whereas an unset `allowedMcpServers` allows all. — Lesson 3.14.

**15.** A manual `Authorization` header is used as the credential, and Claude Code does not fall back to OAuth. A rejected manual header shows as a failed connection, not as "needs authentication". The fix is to remove the header (and any `headersHelper` that returns one) and then run `claude mcp login <name>` or log in through `/mcp`. To remove and revoke: `claude mcp logout <name>` first, then `claude mcp remove <name>`. `remove` deletes stored tokens and the client registration locally but does not revoke them at the authorization server. — Lesson 3.11; section 8, mistakes 19 and 20.
