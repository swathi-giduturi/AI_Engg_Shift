# 5.2 Interview questions — using existing MCP servers

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R2 (build tools and MCP servers that connect agents to internal systems) and P1 (experience building or deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my shared setup I ..." is stronger than a general statement.

---

## Question 1 — Your team wants every engineer to have the same MCP server in Claude Code. How do you set that up, and what can go wrong?

**A strong answer contains**

- Project scope. The entry lives in `.mcp.json` in the project root and travels with the repository. Local and user scope live in `~/.claude.json` on one machine and are not shared.
- No secrets in the file. It refers to environment variables with `${VAR}`, and uses `${VAR:-default}` where a default is safe, such as a base URL.
- For a remote server, `"type": "http"` is stated. An entry with a `url` and no `type` is treated as stdio and skipped.
- What each engineer must still do: approve the server once in an interactive session, and set the variables.
- What goes wrong: an unset variable with no default leaves the literal text `${VAR}` in the request, with only a warning in `claude mcp list`. A same-named local entry hides the project entry whole, with no merging. Credential variable names expand as empty toward a remote server.
- The pipeline point: `claude -p` and Agent SDK runs load project servers without the approval question, so changes to `.mcp.json` are reviewed like code.

**A common weak answer**

"I'd run `claude mcp add` and tell everyone to do the same." This is local scope repeated by hand. It does not share anything, it says nothing about secrets, and it misses approval and unattended runs. The interviewer hears someone who has used a server and has not deployed one.

---

## Question 2 — You connected a server with 30 tools. The agent should only read from it. How do you enforce that, and how do you know it works?

**A strong answer contains**

- Permission rules in settings, matched against the full name `mcp__<server>__<tool>`. Claude Code enforces them, not the model. A CLAUDE.md instruction changes no rule.
- The order: deny, then ask, then allow; first match wins; specificity does not change the order. So an allow rule cannot make an exception to a deny rule.
- A narrow allow: literal names, or a glob after a literal server prefix such as `mcp__github__get_*`. An unanchored allow glob such as `mcp__*` is skipped.
- Explicit deny rules for the write tools. A bare-name or glob deny removes the tool from Claude's context, so the model does not even see it.
- First an inventory: list the tools with the Inspector or `/mcp`, and read each description before marking it read or write.
- Proof: ask the agent to call a denied tool and watch it fail; check `/permissions` for the rules and their source file.
- The honest limit: rules match names, not behaviour or arguments. A settings file skips `mcp__` rules with parentheses; the only documented per-parameter route is a deny rule through `--disallowedTools`.

**A common weak answer**

"I'd tell the agent in the system prompt or CLAUDE.md to only use read tools." That is a request to the model, not an enforced limit. A second weak answer is "allow everything and deny the dangerous ones": it is the loose way round, and a new write tool on the server runs unseen.

---

## Question 3 — An MCP server that worked yesterday shows "Failed to connect" today. Walk me through how you find the cause.

**A strong answer contains**

- A fixed order, cheapest step first, and a reason for the order.
- `claude mcp list` for the status. Not every bad status is a failure: pending approval, rejected through `disabledMcpjsonServers`, disabled in `/mcp`, needs authentication and blocked by policy each have their own fix.
- `claude mcp get <name>` to read what is really stored: command, URL, scope.
- Run the server's command by hand. Does the process start?
- The Inspector with `--cli --method tools/list` as the dividing test: if it lists tools and Claude Code cannot, the fault is in the Claude Code configuration; if it fails too, the fault is in the server or its command.
- Then `claude --debug-file` and the log.
- Likely causes named from experience: a wrong package or command, a command not on PATH, an unset variable, a same-named entry in a higher-priority scope, a slow start that needs `MCP_TIMEOUT`.
- What Claude Code already does by itself: a first connection that fails with a temporary error is retried up to three times; a dropped remote server is retried up to five times with exponential backoff; `/mcp reconnect all` retries on request.

**A common weak answer**

"I'd restart Claude Code and, if that fails, remove the server and add it again." This may hide the fault without finding it, and it destroys the evidence (the stored entry). There is no method, and no step that separates "the server is broken" from "my configuration is broken".

---

## Question 4 — What do you check before you connect a third-party MCP server to an agent that works on company code?

**A strong answer contains**

- What kind of trust each transport asks for. A stdio server is code running on your machine with your rights. A remote server is another party that receives your prompts and data.
- Read the README and the source before adding it. The Claude Code docs do not vet third-party servers.
- Whether it is still maintained. The ecosystem moves: reference servers for GitHub, Slack, PostgreSQL and others were moved to an archive repository.
- Start in local scope while testing. Move to project scope only when the team should have it.
- List its tools with the Inspector before connecting it to an agent, and write rules first: narrow allow, explicit deny, prove a refusal.
- Credentials through environment variables with a dedicated name, never in the file.
- When not to connect it: you have not read what it does; you need one tool and cannot limit the rest; it holds real credentials and you are only practising.
- Stating which parts are documented behaviour and which are your own judgement.

**A common weak answer**

"I'd check it has a lot of GitHub stars and then add it." Popularity is not a review. The answer does not mention what the server can do on the machine, what data it receives, or any limit on its tools.

---

## Question 5 — A tool shows up in the MCP Inspector but the agent says it does not exist. A different day, an allowed tool keeps prompting. Explain both.

**A strong answer contains**

For the missing tool:

- A bare-name or glob deny rule removes a tool from Claude's context entirely. Check `/permissions`.
- A full name over 128 characters is left out. The server name is part of the full name, so a long server name makes this more likely.
- An invalid input schema excludes that one tool while the others stay. The server log gives the reason.
- After resuming a session, `No such tool available` means the server had not connected within 10 seconds; check status and reconnect.

For the allowed tool that prompts:

- A typo in the rule, usually one underscore where two belong. The rule is valid text that matches nothing.
- An unanchored allow glob (`*` or `mcp__*`), which is skipped.
- A rule with parentheses, which a settings file skips; it shows in the invalid-settings dialog and `claude doctor`.
- The server was renamed, or runs under a different name in another scope, so the rule's server part no longer matches.
- An ask rule that matches: ask is checked before allow.

And the method that ties both together: copy the full name from `/mcp`, compare it with the rule character by character, then test with a real call.

**A common weak answer**

"It's probably a bug in the server, I'd reinstall it." The Inspector already showed the server offers the tool, so the server is the one part that has been ruled out. The answer does not use the evidence in the question.

---

## Added questions 6 to 9 — senior level (added 2026-11, deepening)

## Question 6 — You own MCP governance for 200 engineers on Claude Code. Design the controls, and say where they are weak.

**A strong answer contains**

- The three documented mechanisms and when each fits: `managed-mcp.json` for exclusive control (only its servers, `managedMcpServers` servers and a few built-ins load); `managedMcpServers` in managed settings to hand every user some remote servers while they keep their own; `allowedMcpServers` and `deniedMcpServers` to filter. By default anyone can connect any server.
- Match on what runs, not on a label. `serverUrl` (with `*`) and `serverCommand` (exact array; `env` is not compared) are real controls. `serverName` is a label the user picks, so it is useful only in a denylist.
- Evaluation facts: unset allowlist means all allowed, `[]` means none; the denylist always wins; with `allowManagedMcpServersOnly: true` user and project allowlists are ignored while denylists still merge from every scope; once the list has a `serverUrl` entry remote servers must match a URL, and likewise for `serverCommand` and stdio.
- Practical delivery points: paths per OS, administrator rights needed, and `managed-mcp.json` cannot be delivered through server-managed settings.
- Verification and monitoring: `claude mcp list` should show only managed servers; `/status` and the `MCP config diagnostics` section; `OTEL_LOG_TOOL_DETAILS=1` records MCP server and tool names in OpenTelemetry events. Blocked configured servers disappear silently, so users need a message about why.
- Honest weak spots: a pinned `serverCommand` is exact matching, and pinning as a practice is the speaker's own judgement; a stdio server is blocked when the list holds only `serverUrl` entries, since it has no command or name entry to match (the managed-mcp "URL-only allowlist" example), so a URL-only list quietly shuts out all local servers; Anthropic does not security-audit servers, and an allowed URL can still change what it serves; claude.ai connectors need their own switch (`disableClaudeAiConnectors`).

**A common weak answer**

"I'd write a policy file listing the approved server names." Names are chosen by users, so this blocks nobody who renames a server. The answer shows no knowledge of the three mechanisms, the denylist rule, or how to verify the policy works.

## Question 7 — Your agent uses six MCP servers and the sessions are slow, costly and the model picks the wrong tool. How do you diagnose and fix it?

**A strong answer contains**

- Measure first: `/context` shows what fills the window by category, with deferred tools labelled `(deferred)` or `(loaded on-demand)`. Compare before and after adding each server.
- Tool search is on by default, so only tool names and server instructions load at the start. Check that it is not switched off by `ENABLE_TOOL_SEARCH=false`, by a deny of `ToolSearch`, by `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS`, or by a model that is too old (loaded upfront on models earlier than Opus 4 / Sonnet 4).
- Tune: `auto:N` for a threshold, `"alwaysLoad": true` for the one or two servers whose tools are used in nearly every session, `"alwaysLoad": false` to keep a chatty server deferred (2.1.287 or later).
- Reduce the surface: deny whole servers or tools the task does not need, since a bare deny removes a tool from Claude's context entirely.
- Description limits: server instructions and upfront descriptions are cut at 4,096 characters, tool-search descriptions at 16,384, so a long careful description can be truncated; `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` (2.1.280 or later) changes both.
- Behind an `ANTHROPIC_BASE_URL` gateway, an error naming `defer_loading` or `tool_reference` means the gateway must forward them; 2.1.305 or later can retry without tool search after a 400 or 422.
- Wrong-tool choice is partly a naming and description problem on the server side (5.3), which you cannot fix from the host; say so.

**A common weak answer**

"Use fewer servers." It may be right, but it names no measurement, no setting, and no mechanism. It also ignores that deferral already exists and may be off.

## Question 8 — The business wants a tool restricted by its arguments, and one of the servers fetches external web content. What layers do you use, and what can you honestly promise?

**A strong answer contains**

- Rules first: deny whole tools by full name or glob; allow narrowly. Rules are enforced by Claude Code, not by the model.
- The honest limit on arguments: a settings file skips any `mcp__` rule with parentheses; for an MCP tool the docs say only to pass a deny rule through `--disallowedTools` and give no worked example or exact syntax. So you do not promise a per-argument rule from the docs.
- A `PreToolUse` hook matching `mcp__<server>__<tool>` as the programmable layer: it can deny with `permissionDecision: "deny"` or by exiting 2 (before rules are evaluated). A hook `allow` cannot override deny or ask. The full output schema was not verified in the lesson, so test it.
- The author's hint `_meta["anthropic/requiresUserInteraction"]` prompts on every call even in `bypassPermissions`; it is set by the server author, not by you.
- Prompt injection: a server that fetches external content can carry hostile text into the model. The Claude Code docs say to trust only servers you have vetted and that Anthropic does not audit servers. Keep write tools denied or on `ask` for sessions that read untrusted content.
- Parameters can be seen with `claude -p ... --output-format stream-json --verbose`, reading `input` in the `tool_use` block, which is how you design a hook's checks.
- Not claiming: tool poisoning and rug pull guidance is not in the docs read for this lesson, so say what is your own judgement (re-check tool descriptions after upgrades).

**A common weak answer**

"Add a rule like `mcp__db__query(table:users)`." That has parentheses, so a settings file skips it and nothing is restricted. It also invents syntax the docs do not show. The answer promises a control it cannot deliver.

## Question 9 — A remote MCP server will not log in. Walk through how you separate a user-side configuration problem from a server-side one.

**A strong answer contains**

- Read the status first. `! Needs authentication` means the server answered 401 or 403 and wants a login. `✘ Failed to connect` after you set an `Authorization` header means the manual header is used and OAuth is not tried.
- The user-side flow: add the server, `/mcp` or `claude mcp login <name>`; over SSH `--no-browser` and paste the full redirect URL (an interactive terminal, `ssh -t`).
- "Incompatible auth server: does not support dynamic client registration" means register an OAuth app, then add with `--client-id`, `--client-secret` (masked prompt, or `MCP_CLIENT_SECRET`) and `--callback-port`; the redirect URI is `http://localhost:PORT/callback`; the secret can only be set at add time; `claude mcp get` shows whether credentials are configured.
- Discovery and scopes: `oauth.authServerMetadataUrl` (must be `https://`) overrides discovery, which defaults to RFC 9728 then RFC 8414 paths; a 403 `insufficient_scope` gives `needs additional permissions` and is fixed with `oauth.scopes` and re-authentication.
- Special cases: `headersHelper` output is used as the credential and re-runs once on 401 or 403; Microsoft 365, Gmail and Google Calendar connectors do not support local OAuth (the error says so) and are connected on claude.ai.
- Hygiene: `claude mcp logout` before `remove`, since `remove` does not revoke tokens at the authorization server.
- The deciding evidence for server-side fault: the same problem outside Claude Code. Server-side authentication design is topic 5.6.

**A common weak answer**

"Delete the server and add it again until it works." It skips the status, ignores the header-versus-OAuth rule, leaves tokens un-revoked, and produces no evidence about where the fault is.
