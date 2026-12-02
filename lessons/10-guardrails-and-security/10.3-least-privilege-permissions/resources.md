# Resource brief: 10.3 Permission models and least-privilege tool access

Outcome: redesign a multi-agent system's tool access so each agent has the minimum, and prove a denied call is denied. Prerequisites: 10.1, 3.4. JD: R5, P4. Brief built 2026-11-25.

Reading note: pages were read through WebFetch (processed text). Pages marked "(cut off)" were longer than the tool read (first 100,000 characters). The 10.1 and 3.4 lesson folders had no lesson.md at build time, so names followed the TOPICS.md rows; both lessons now exist (10.1-agent-threat-model and 3.4-settings-and-permissions), and lab Step 10 optionally reruns the 10.1 attack. No note in "Notes for the content team" names 10.3. The Agent SDK in Python is the code route here because the Lab 10 target is the Lab 6 agent, which is built on the Agent SDK.

## 1. Key facts

1. OWASP LLM06:2025 "Excessive Agency" is the vulnerability that enables damaging actions in response to unexpected, ambiguous or manipulated LLM outputs. It names three root causes: "excessive functionality", "excessive permissions", "excessive autonomy". https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
2. OWASP prevention strategies (names quoted from the page): "Minimize extensions", "Minimize extension functionality", "Avoid open-ended extensions" (prefer granular tools over general ones like shell access), "Minimize extension permissions", "Execute extensions in user's context", "Require user approval", "Complete mediation" (enforce authorization in downstream systems, not by trusting the LLM's judgment), "Sanitise LLM inputs and outputs". Logging, monitoring and rate-limiting do not prevent excessive agency but can limit the damage. https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
3. Claude Code permission rules are enforced by Claude Code, not by the model. Instructions in a prompt or `CLAUDE.md` shape what Claude tries to do but do not change the rules. https://code.claude.com/docs/en/permissions
4. Rule format is `Tool` or `Tool(specifier)`. A bare name (`Bash`, `Read`, `WebFetch`) matches all uses. Examples: `Bash(npm run build)` (exact command), `Read(./.env)`, `WebFetch(domain:example.com)`. https://code.claude.com/docs/en/permissions
5. Three rule types: Allow (use without manual approval), Ask (prompt for confirmation), Deny (prevent use). Evaluation order is deny, then ask, then allow. The first match decides, and specificity does not change the order. An allow rule cannot carve an exception out of a deny rule (a deny `Bash(aws *)` blocks even `Bash(aws s3 ls)`). https://code.claude.com/docs/en/permissions
6. A bare-name deny rule (`Bash`, or `Bash(*)`) removes the tool from Claude's context entirely, so Claude never sees it. A scoped deny such as `Bash(rm *)` leaves the tool available and blocks matching calls when attempted. https://code.claude.com/docs/en/permissions
7. In a `*` Bash rule, put the `*` after the subcommand: `Bash(git log *)` allows only `git log` commands, `Bash(git *)` allows every git command. A push written another way, such as `git -C . push`, is not matched by `Bash(git push *)`; the page points to a "what a Bash rule doesn't match" section (not read in full). https://code.claude.com/docs/en/permissions
8. Permission modes in Claude Code (settings key `defaultMode`): `default` (prompts before most edits, shell commands and network requests; `manual` is an alias), `acceptEdits` (auto-accepts file edits and common filesystem commands in the working directory or `additionalDirectories`), `plan` (read and explore, no source edits), `auto` (a background classifier checks actions before they run), `dontAsk` (auto-denies every call that would otherwise prompt), `bypassPermissions` (skips prompts except actions no mode auto-approves). https://code.claude.com/docs/en/permissions
9. `permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode` set to `"disable"` prevent those modes; they are most useful in managed settings where they cannot be overridden. `permissions.denyInsteadOfPrompting: true` denies calls that would wait on a prompt so an unattended session keeps working. https://code.claude.com/docs/en/permissions
10. `/permissions` lists all permission rules and the `settings.json` file each comes from. This is the in-product way to inspect which rules are live. https://code.claude.com/docs/en/permissions
11. Project settings file `.claude/settings.json` holds shared rules. When you choose "Yes, and don't ask again" and the approval saves permanently, such as for a Bash command or a WebFetch domain, Claude Code saves the rule to `.claude/settings.local.json` at the root of the git repository. A file-modification approval is not saved to the file: it lasts until the session ends (re-read 2026-12-01). https://code.claude.com/docs/en/permissions
12. Agent SDK evaluation order has six steps: 1 Hooks, 2 Deny rules, 3 Ask rules, 4 Permission mode, 5 Allow rules, 6 `canUseTool` callback. A deny rule from `disallowed_tools` or a loaded settings file denies the call even in `bypassPermissions` mode and even when a hook returned `allow`, and `canUseTool` is not called. https://code.claude.com/docs/en/agent-sdk/permissions
13. `allowed_tools` (Python) / `allowedTools` (TypeScript) only auto-approves the listed tools. It does NOT restrict Claude to them. Unlisted tools remain available and fall through to the permission mode and `canUseTool`. Use `disallowed_tools` to block. https://code.claude.com/docs/en/agent-sdk/permissions (re-opened 2026-11-26; the page says: "Any other tool not listed in `allowed_tools` is still available to Claude, and a call to it that needs approval falls through to the permission mode.")
14. `disallowed_tools=["Bash"]` removes the Bash tool definition from the request. `disallowed_tools=["Bash(rm *)"]` keeps Bash and denies matching calls "as written" in every mode including `bypassPermissions` (`/bin/rm` is not matched and falls through). `disallowed_tools=["*"]` matches every tool and `"mcp__*"` every MCP tool. https://code.claude.com/docs/en/agent-sdk/permissions
15. `allowed_tools` does not constrain `bypassPermissions`: with `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`, `Bash`, `Write` and `Edit` are still approved. Use `disallowed_tools` to block specific tools in that mode. https://code.claude.com/docs/en/agent-sdk/permissions
16. Locked-down headless recipe from the docs: pair `allowedTools` with `permissionMode: "dontAsk"` (`allowedTools: ["Read", "Glob", "Grep"]`). Listed calls run; every other call that would prompt is denied. https://code.claude.com/docs/en/agent-sdk/permissions
17. `can_use_tool` is invoked only when the flow falls through to a prompt. Auto-approved calls (by `allowed_tools`, allow rules, `acceptEdits` or `bypassPermissions`) never reach it, so checks placed there are silently bypassed for those tools. To check auto-approved calls, use a `PreToolUse` hook, which runs for those calls too; a hook deny applies even in `bypassPermissions`. https://code.claude.com/docs/en/agent-sdk/permissions
18. Python deny result: `PermissionResultDeny(behavior="deny", message: str = "", interrupt: bool = False)`. `message` explains why the tool was denied; `interrupt=True` interrupts the run. `ResultMessage.permission_denials` exists (`list[Any] | None`) but its contents were not described in the part read. https://code.claude.com/docs/en/agent-sdk/python (cut off)
19. When a tool is denied, Claude receives a rejection message as the tool result and typically tries a different approach or reports it cannot proceed. A `PreToolUse` hook that rejects a call prevents it from executing and Claude receives the rejection message. https://code.claude.com/docs/en/agent-sdk/agent-loop
20. Start mode for SDK runs: with Claude Code v2.1.302 or later, `claude -p` and Agent SDK runs with no mode set start in `default`; calls needing approval are denied unless approved by an allow rule, hook, `canUseTool` callback or `--permission-prompt-tool`. https://code.claude.com/docs/en/permission-modes (cut off)
21. `dontAsk` mode denies even when an allow rule matches: `AskUserQuestion`, MCP tools marked `_meta["anthropic/requiresUserInteraction"]`, custom tools set to `always_ask`, reads from network paths, recognized critical-path `rm`/`rmdir` removals. Your own `ask` rules are also denied in this mode. https://code.claude.com/docs/en/agent-sdk/permissions and https://code.claude.com/docs/en/permission-modes (cut off)
22. Subagent tool limits: `AgentDefinition(description, prompt, tools, disallowedTools, model, mcpServers, maxTurns, permissionMode, ...)`. `tools` is an array of allowed tool names; listing one does not pre-approve it; omitting `tools` means the subagent inherits every tool available to subagents. `disallowedTools` removes tools from the set; MCP patterns `mcp__server`, `mcp__server__*`, `mcp__*` are accepted. In Python these two field names keep camelCase. https://code.claude.com/docs/en/agent-sdk/subagents
23. Subagent inheritance warning: the subagent inherits `plan`, `acceptEdits`, `auto` or `bypassPermissions` from the main session. Under a `default` or `dontAsk` main session it runs in the mode you set, but Claude Code never applies a `"bypassPermissions"` value on the subagent (requires v2.1.267 or later). Inheriting `bypassPermissions` grants full autonomous access. https://code.claude.com/docs/en/agent-sdk/permissions
24. A subagent receives its own system prompt, the Agent tool's prompt string and its tool definitions; it does not receive the parent's conversation history or tool results. Only its final message returns to the parent. https://code.claude.com/docs/en/agent-sdk/subagents
25. Subagent file form (`.claude/agents/*.md`): frontmatter `tools` (allowlist, inherits all if omitted), `disallowedTools` (denylist; an entry with a specifier such as `Bash(git push *)` still removes the whole tool), `permissionMode`, `mcpServers`. Restrict which subagents an agent run with `claude --agent` can spawn with `tools: Agent(worker, researcher), Read, Bash`; omitting `Agent` means it cannot spawn subagents. https://code.claude.com/docs/en/sub-agents (cut off, last ~15,000 characters not read)
26. Spawn-growth caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20; refusal text `Concurrent subagent limit reached`), and `max_budget_usd` (refusal `Budget limit reached`; result subtype `error_max_budget_usd`). `max_turns` gives subtype `error_max_turns`. Claude Code enforces these however Claude decides to delegate. At the depth limit (subagents page table, re-read 2026-12-01): default `3` layers of subagents below the main agent, `1` stops your subagents from spawning any of their own; Claude Code "Leaves a subagent at the bottom layer unable to spawn, so it does its delegated work itself." https://code.claude.com/docs/en/agent-sdk/subagents and https://code.claude.com/docs/en/agent-sdk/agent-loop
27. Deny rules can match a top-level input parameter with `Tool(param:value)` (example `Agent(model:opus)`), but not a tool's primary content field: `Bash(command:rm *)` is ignored with a startup warning. Use `Bash(rm *)` instead. https://code.claude.com/docs/en/permissions
28. A `Edit(path)` rule governs all built-in file-writing tools (`Write`, `NotebookEdit`). A rule written as `Write(path)` "matches no call". Path prefix `//path` is absolute; `/path` is relative to the working directory. A deny `Edit(//secrets/**)` covers Claude's file tools and Bash `tee`/`>`, but a script Claude runs can still write there; the page points to sandboxing for OS-level enforcement. In `allowed_tools` and `disallowed_tools` the SDK page documents only `//` and a single leading `/`; it does not show `./` there. https://code.claude.com/docs/en/agent-sdk/permissions
29. Calls that need no approval in `default` mode run under `dontAsk` whether or not you list them in `allowed_tools`. The page's words: "Calls that need no approval in `default` mode run whether or not you list them. These include read-only Bash commands, tools like `Agent` that don't ask before running, and file reads inside your working directories." Step 5 of the evaluation order also says a file read inside your working directories or a read-only Bash command "is resolved at this step too, with no rule needed". So removing `Read` from `allowed_tools` does NOT make a `Read` of a file inside the working directory fail under `dontAsk`, and the lead does not need `Agent` in `allowed_tools`. A tool that does need approval (for example `Write`, `Edit`, non-read-only `Bash`) is denied under `dontAsk` unless an allow rule, hook or `canUseTool` approves it. Reads from network paths are denied even when an allow rule matches. https://code.claude.com/docs/en/agent-sdk/permissions
30. Path pattern forms (Claude Code permissions page, "How path patterns match", gitignore syntax): `//path` absolute from filesystem root; `~/path` from home directory; `/path` relative to the settings source (example `Edit(/src/**/*.ts)` matches `<primary working directory>/src/**/*.ts` in project settings); `path` or `./path` relative to current directory (example `Read(*.env)` matches `<cwd>/*.env`). The page warns `/Users/alice/file` is not absolute; use `//Users/alice/file`. `Edit` rules apply to all built-in tools that edit files; `Write(path)` rules "don't match" (use `Edit(docs/**)` in place of `Write(docs/**)`). Re-checked 2026-11-26 for the allow side: the pages show `Edit(path)` as the rule form for Write and only give deny examples; no page read gives an example of an allow rule `Edit(path)` approving a `Write` call, so that is unverified and needs a live test. Also: `Edit(*)`/`Write(*)` allow rules pre-approve the tool only inside the working directories; a bare `Edit` pre-approves paths outside them too. https://code.claude.com/docs/en/permissions and https://code.claude.com/docs/en/agent-sdk/permissions

### 1b. Agent identity and credentials for agents (added 2026-11)

Pages for this subsection were read through WebFetch on 2026-11-26. The MCP authorization page and the MCP Security Best Practices page were read in full (no cut-off seen). The Agent SDK secure-deployment and MCP pages were also read in full.

31. Agent SDK secure-deployment guide, "Security boundaries": sensitive resources such as credentials can be placed outside the boundary that contains the agent. Its example: run a proxy outside the agent's environment that injects the key into requests, so "The agent can make API calls, but it never sees the credential itself." https://code.claude.com/docs/en/agent-sdk/secure-deployment
32. Same guide, "Least privilege" table, Credentials row: "Inject via proxy rather than exposing directly". Other rows: Filesystem (mount only needed directories, prefer read-only), Network (restrict to specific endpoints via proxy), System capabilities (drop Linux capabilities in containers). https://code.claude.com/docs/en/agent-sdk/secure-deployment
33. "The proxy pattern" is called "the recommended approach". Four stated benefits: the agent never sees the actual credentials; the proxy can enforce an allowlist of permitted endpoints; the proxy can log all requests for auditing; credentials are stored in one secure location rather than distributed to each agent. https://code.claude.com/docs/en/agent-sdk/secure-deployment
34. Two ways to route Claude Code through a proxy: `ANTHROPIC_BASE_URL` (the page labels it "simple but only for sampling API requests") and `HTTP_PROXY` / `HTTPS_PROXY`. For HTTPS the proxy sees only a CONNECT tunnel and cannot see or modify contents without TLS interception. https://code.claude.com/docs/en/agent-sdk/secure-deployment
35. For credentials to other services (git, databases, internal APIs) the guide offers two approaches: "Custom tools" (an MCP server or custom tool that routes to a service outside the agent's boundary; "The agent only sees the tool interface, not the underlying credentials") and "Traffic forwarding" (a TLS-terminating proxy outside the container plus its CA certificate in the agent's trust store). https://code.claude.com/docs/en/agent-sdk/secure-deployment
36. Cloud deployment step 4 in the guide: "Assign minimal IAM permissions to the agent's service account, routing sensitive access through the proxy where possible". Step 5: log all traffic at the proxy for audit. https://code.claude.com/docs/en/agent-sdk/secure-deployment
37. Warnings in the guide: within a proxy's allowlist "the agent can send data to any allowed domain"; if the agent has permissive credentials for an allowed domain, ensure it cannot use that domain to trigger other requests or exfiltrate data; even read-only code mounts can expose credentials (`.env`, `~/.aws/credentials`, `~/.git-credentials`, `~/.kube/config`, `*.pem` and others are listed); avoid mounting `~/.ssh`, `~/.aws`, `~/.config`. https://code.claude.com/docs/en/agent-sdk/secure-deployment
38. Agent SDK MCP page, "Authentication": credentials for an MCP server are passed in its config. For stdio servers use the `env` field (Python `"env": {"API_KEY": os.environ["API_KEY"]}`). For HTTP and SSE servers use `headers` (`{"Authorization": f"Bearer {os.environ['API_TOKEN']}"}`). In `.mcp.json` the syntax `${API_KEY}` / `${API_TOKEN}` expands environment variables at runtime. https://code.claude.com/docs/en/agent-sdk/mcp
39. Same page, "OAuth2 authentication": the SDK "doesn't open a browser or run an interactive OAuth flow". If a server returns an authorization challenge and there is no token, the server status is `needs-auth` or `failed`, and the run continues without that server's tools. You supply credentials by finishing the OAuth flow in your own application and passing the access token in `headers`. Server `status` values in the init message: `"pending"`, `"connected"`, `"failed"`, `"needs-auth"`, `"disabled"`. https://code.claude.com/docs/en/agent-sdk/mcp
40. MCP tool names are `mcp__<server-name>__<tool-name>`; `allowed_tools=["mcp__github__*"]` allows a whole server, `"mcp__db__query"` one tool. The page says to prefer `allowedTools` over permission modes for MCP access: `bypassPermissions` auto-approves MCP tools but is "broader than necessary". `acceptEdits` does not auto-approve MCP tools. https://code.claude.com/docs/en/agent-sdk/mcp
41. The MCP page's DBHub example shows scoping the credential's power at the tool, not just the permission rule: `readonly = true` in `dbhub.toml` makes DBHub reject `INSERT`, `UPDATE`, `DELETE` and DDL "even if the agent emits a write"; `dsn = "${DATABASE_URL}"` keeps the connection string out of the file. https://code.claude.com/docs/en/agent-sdk/mcp
42. MCP spec 2026-07-28, roles: a protected MCP server is an OAuth 2.1 resource server; an MCP client is an OAuth 2.1 client acting for a resource owner; the authorization server issues tokens. Authorization is OPTIONAL. HTTP-based transports SHOULD follow the spec; STDIO transports SHOULD NOT and "instead retrieve credentials from the environment". https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
43. MCP spec, Resource Parameter: clients MUST send the RFC 8707 `resource` parameter in both authorization and token requests, identifying the MCP server (canonical URI, for example `https://mcp.example.com`), "regardless of whether authorization servers support it". https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
44. MCP spec, Token Handling: servers MUST validate that access tokens "were issued specifically for them as the intended audience". Invalid or expired tokens MUST get HTTP 401. "MCP servers MUST NOT accept or transit any other tokens." Clients MUST NOT send tokens to the MCP server other than ones issued by that server's authorization server. https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
45. MCP Security Best Practices, "Token Passthrough": an anti-pattern where a server accepts client tokens without validating they were issued to it and passes them to the downstream API. It is "explicitly forbidden". Named risks: security control circumvention, accountability and audit trail issues (the server cannot tell clients apart; downstream logs show a different identity), trust boundary issues, future compatibility risk. Mitigation: "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices
46. MCP spec, scope handling: servers SHOULD include a `scope` parameter in the `WWW-Authenticate` header, following the principle of least privilege (the spec's 401 example shows one, and its 403 `insufficient_scope` example also carries `scope`). Clients SHOULD request only the scopes necessary. At runtime an under-scoped token gets `HTTP 403 Forbidden` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="...", resource_metadata="..."`. Error table: 401 authorization required or token invalid; 403 invalid scopes or insufficient permissions; 400 malformed request. Clients retry step-up "no more than a few times", then treat it as a permanent failure. https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
47. MCP Security Best Practices, "Scope Minimization": the mitigation is a progressive least-privilege scope model (minimal initial scope such as `mcp:tools-basic`, elevation through targeted `scope="..."` challenges, log elevation events with correlation IDs). "Common Mistakes" include publishing all scopes in `scopes_supported`, wildcard or omnibus scopes (`*`, `all`, `full-access`), and "Treating claimed scopes in token as sufficient without server-side authorization logic". https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices
48. MCP spec, client identity: clients MUST obtain a client ID through Client ID Metadata Documents, pre-registration or Dynamic Client Registration. Servers and clients SHOULD support Client ID Metadata Documents (the client uses an HTTPS URL as `client_id`). Dynamic Client Registration is "deprecated and retained for backwards compatibility". Servers MUST implement Protected Resource Metadata (RFC 9728). Clients acting on their own behalf are called `client_credentials` clients. https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
## 1c. Access-control models: RBAC, ABAC, ReBAC, capabilities (added 2026-11, deepening)

Pages for sections 1c to 1j were opened through WebFetch on 2026-11-27. Where a page was cut off or did not say something, it is noted.

49. RBAC (NIST): "Role based access control (RBAC) (also called "role based security")" is described as having "become the predominant model for advanced access control." Mechanism, quoted: "Each user is assigned one or more roles, and each role is assigned one or more privileges". NIST adopted the model as American National Standard 359-2004, revised as INCITS 359-2012. The page did not describe core, hierarchical, SSD or DSD parts. https://csrc.nist.gov/projects/role-based-access-control
50. ABAC (NIST SP 800-162): "ABAC is a logical access control methodology where authorization to perform a set of operations is determined" by evaluating attributes of the subject, the object, the requested operations and, in some cases, environment conditions, against policies, rules or relationships. The page did not mention RBAC. https://csrc.nist.gov/pubs/sp/800/162/upd2/final
51. ReBAC in practice (OpenFGA): access is decided by whether a relationship exists between a user and an object. A relationship tuple is "user", "relation", "object", for example `{"user": "user:anne", "relation": "editor", "object": "document:new-roadmap"}`. The check endpoint "responds with { "allowed": true } if a relationship exists", and implied relations work (an editor can also pass a `viewer` check when the model says so). The page does not define the term ReBAC, and says OpenFGA's model syntax "closely follows the original syntax in the Zanzibar Paper". https://openfga.dev/docs/concepts
52. Object-capability model (Wikipedia, community source): "A capability describes a transferable right to perform one (or more) operations on a given object." Objects interact only through references, and the model relies on "not being able to forge references". The article says the model's advantages "correspond to security goals such as least privilege and privilege separation". It does not explain ACLs, ambient authority or the confused deputy; the phrase "principle of least authority" is not on that page. https://en.wikipedia.org/wiki/Object-capability_model

## 1d. Policy as code: OPA/Rego and Cedar (added 2026-11, deepening)

53. OPA default deny in Rego: `default allow := false` is used when all rules named `allow` are undefined. The page: "The default value is used when all the rules sharing the same name are undefined." and "Without the default definition, the `allow` document would be undefined for the same input." A rule body is an AND: "OPA searches for variable bindings that make all of the expressions true." (Page cut off at 100,000 of 121,747 characters; the unread tail was not needed for these facts.) https://www.openpolicyagent.org/docs/policy-language
54. OPA `input` document: the data supplied at query time (request details). Over the REST API: `POST /v1/data/{path}` with body `{"input": {...}}`. A true decision returns `{"result": true}`. If the document is undefined the `result` key is omitted and the body is `{}` with HTTP 200 (200 also covers undefined paths). 400 = malformed input, 500 = server error. `decision_id` appears when decision logging is on. https://www.openpolicyagent.org/docs/rest-api
55. OPA CLI: `opa eval <query>` with `-d/--data` (policy or data files, repeatable), `-i/--input` (input file), `--format` (`json`, `values`, `bindings`, `pretty`, `source`, `raw`, `discard`). `opa test <path>` runs rules whose names start with `test_`; `todo_` rules are skipped; flags `-v`, `-r/--run`, `-w/--watch`, `--bench`. Docs example test: `test_post_allowed if { allow with input as {"path": ["users"], "method": "POST"} }`. https://www.openpolicyagent.org/docs/cli
56. Cedar policy shape: four elements, effect, scope, conditions, annotations. Effect `permit` gives Allow, `forbid` gives Deny. Scope names principal, action, resource ("Inclusion of these elements is mandatory"). Conditions are `when` (must be true) and `unless` (must be false). Annotations are optional and do not affect evaluation. https://docs.cedarpolicy.com/policies/syntax-policy.html
57. Cedar evaluation: with no matching `permit` the request is denied ("implicit deny"). "Forbid overrides permit": one explicit Deny beats any Allow. https://docs.cedarpolicy.com/policies/syntax-policy.html
58. Cedar terms: principal (a verified user or device making a request), action, resource, context (transient details such as IP address or whether MFA was used), entity (principals, actions and resources are all entities). "An authorization request is a request by an application for an authorization decision." https://docs.cedarpolicy.com/overview/terminology.html

## 1e. Delegated authority: on-behalf-of and RFC 8693 token exchange (added 2026-11, deepening)

59. RFC 8693 request: POST to the token endpoint with `grant_type` = `urn:ietf:params:oauth:grant-type:token-exchange` (REQUIRED). `subject_token` (REQUIRED, the party on whose behalf the request is made) and `subject_token_type` (REQUIRED). Optional: `actor_token` (the acting party), `actor_token_type` (REQUIRED if `actor_token` is present, MUST NOT be sent otherwise), `resource` (absolute URI of the target service), `audience` (logical name of the target), `scope` (space-delimited), `requested_token_type`. https://www.rfc-editor.org/rfc/rfc8693
60. RFC 8693 response: `access_token` (REQUIRED; name is historical, it need not be an OAuth access token), `issued_token_type` (REQUIRED), `token_type` (REQUIRED, such as `Bearer`; `N_A` if not applicable), `expires_in` (RECOMMENDED), `scope` (REQUIRED only if different from the requested scope), `refresh_token` (OPTIONAL). https://www.rfc-editor.org/rfc/rfc8693
61. Impersonation vs delegation (RFC 8693): in impersonation the acting party gets all of the subject's rights in a defined context and is indistinguishable from the subject there. In delegation the acting party keeps its own separate identity and acts as an agent for the subject; actions are understood to be taken by the actor representing the subject. https://www.rfc-editor.org/rfc/rfc8693
62. RFC 8693 claims: `act` marks that delegation happened and names the current actor (a JSON object of identity claims); nested `act` claims record earlier actors, with the least recent most deeply nested. Section 4.1, re-opened 2026-12-01, says (exact words as returned by the fetch tool) that the token consumer "MUST only consider the token's top-level claims and the party identified as the current actor by the "act" claim", and that nested `act` claims (prior actors) are "informational only" for access control decisions. Earlier wording of this fact, "Access control decisions consider only the top-level claims and the current actor. Prior actors are informational.", was a paraphrase, not the RFC's sentence: do not present it as a quote. `may_act` states that one party is authorized to become the actor for the token's subject, and an authorization server can check it when deciding whether to allow a requested delegation or impersonation. https://www.rfc-editor.org/rfc/rfc8693
63. RFC 8693 example (section 2.3 as summarised by the fetch tool): a resource server sends its access token as `subject_token` to get a new token for a backend API and sets `resource` to that backend; the response is a new Bearer token with `expires_in` 60. https://www.rfc-editor.org/rfc/rfc8693

## 1f. Confused deputy as a named problem (added 2026-11, deepening)

64. AWS definition: "The confused deputy problem is a security issue where an entity that doesn't have permission to perform an action can coerce a more-privileged entity to perform the action." https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
65. AWS cross-account fix: the third party generates a unique `ExternalId` per customer, controlled by the third party and not the customer, and the customer adds a `Condition` to the role trust policy: `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` with `"Action": "sts:AssumeRole"`. Even if another customer supplies your role ARN, it cannot control the external ID the third party sends, so `AssumeRole` fails. The role ARN "isn't a secret". https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
66. AWS cross-service fix: use global condition keys `aws:SourceArn` (a specific resource), `aws:SourceAccount` (an account), `aws:SourceOrgID` (an organization), `aws:SourceOrgPaths` (an organization path) in resource policies wherever an AWS service principal is granted access. https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
67. MCP confused deputy (proxy servers): possible when the proxy uses a static client ID with a third-party authorization server, allows dynamic client registration, the third party sets a consent cookie, and the proxy lacks per-client consent. Mitigation: proxy servers MUST keep a per-user registry of approved `client_id` values and check it before the third-party flow, use exact string matching on `redirect_uri`, and validate a single-use, short-lived `state` that is set only after consent is approved. Cookies MUST use the `__Host-` prefix with `Secure`, `HttpOnly`, `SameSite=Lax`. https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices
68. MCP state handle hijacking: MCP is stateless; servers that need state mint a handle returned as a tool argument. Servers "MUST NOT treat possession of a state handle as authentication" and SHOULD bind handles server-side to the authenticated user, for example keying stored state as `<user_id>:<handle>` with the user ID taken from the verified token, not supplied by the client (the "not supplied by the client" phrase is our paraphrase, not the page's wording; do not put it in quotation marks). https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices

## 1g. Short-lived identity, rotation and revocation (added 2026-11, deepening)

69. AWS STS `AssumeRole` returns temporary credentials (access key ID, secret access key, session token) with `Expiration`. `DurationSeconds`: minimum 900, maximum 43200, default 3600, capped by the role's maximum session duration (1 to 12 hours); with role chaining the session is limited to one hour and a larger value fails. https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
70. Session policy (scoping a session down): pass `Policy` (inline JSON) and/or `PolicyArns.member.N` (up to 10 managed ARNs); combined plaintext cannot exceed 2,048 characters. "The resulting session's permissions are the intersection of the role's identity-based policy and the session policies." Session policies cannot grant more than the role allows. Error `PackedPolicyTooLarge` if the session token gets too big. https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
71. Identity in audit logs: `RoleSessionName` (required, 2 to 64 characters) is part of the assumed-role ARN and visible in CloudTrail. `SourceIdentity` persists across chained role sessions and can be required with the `sts:SourceIdentity` condition key. Session tags (up to 50) can be made transitive with `TransitiveTagKeys`. https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
72. Revoking issued role sessions (AWS): "Revoke active sessions" attaches an inline policy `AWSRevokeOlderSessions` that denies all actions to sessions that assumed the role before a point in time (the console sets it about 30 seconds into the future to allow for propagation). Sessions started later are not affected. It uses the condition key `aws:TokenIssueTime`: `"Condition": {"DateLessThan": {"aws:TokenIssueTime": "2014-05-07T23:47:00Z"}}`. You need `PutRolePolicy`. You cannot revoke the session of a service-linked role. The AWS CLI caches credentials; delete `~/.aws/cli/cache` to force refresh. https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html
73. Vault leases (dynamic secrets): reading a dynamic secret returns a `lease_id`; the lease has a TTL (`lease_duration`, seconds). Consumers must renew or request a new secret. "The requested increment is completely advisory." `vault lease revoke <lease_id>` "invalidates that secret immediately and prevents any further renewals"; lease IDs start with the request path so `vault lease revoke -prefix aws/` revokes a whole tree. The page did not cover max TTL. https://developer.hashicorp.com/vault/docs/concepts/lease
74. SPIFFE workload identity: a SPIFFE ID is a URI `spiffe://<trust domain>/<workload identifier>`. An SVID proves it, as an X.509 certificate or a JWT; the page advises X.509-SVIDs "whenever possible" because tokens are vulnerable to replay. The Workload API hands a workload its ID, a short-lived key and certificate, and a trust bundle, and "all private keys (and corresponding certificates) are short lived, rotated frequently and automatically." The page did not describe SPIRE or attestation. https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/

## 1h. Just-in-time elevation and break-glass (added 2026-11, deepening)

75. AWS just-in-time elevation (SEC10-BP05): "AWS recommends reducing or eliminating reliance on long-lived credentials wherever possible, in favor of temporary credentials and just-in-time privilege escalation mechanisms." The flow described: a user requests elevation to a higher role, an approver is asked, if approved the user gets temporary credentials, and after they expire "the user must submit a new elevation request." The page says to use AWS STS and session policies to scope access. Anti-pattern named: "Manipulating IAM permissions directly when providing just-in-time privilege elevation." https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html
76. AWS break-glass: needed when federated identity is unavailable (compromised IdP, broken federation, DDoS). Controls named: dedicated pre-provisioned accounts in a separate security account with the fewest privileges; one named account per responder, not shared; MFA required; no access keys if the playbook needs only the console; the accounts can only assume incident-response roles elsewhere, whose trust policy requires MFA; name them clearly, for example `<USER_ID>-BREAK-GLASS` and `BREAK-GLASS-ROLE`; log `AssumeRole` in CloudTrail and alert on it (the page gives a CloudWatch metric filter on `$.eventName = "AssumeRole"`); revoke extra access immediately after the incident; review in joiner-mover-leaver processes. It warns that temporarily adding IAM policies to escalate "makes it unclear what access users had during the incident, and risks the escalated privileges not being revoked." https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html
77. No Claude Code or Agent SDK page read documents a just-in-time elevation or break-glass feature for agents. Not found; see section 8.

## 1i. Multi-tenant isolation (added 2026-11, deepening)

78. AWS tenant isolation: "tenant isolation is separate from general security mechanisms." "A user could be authenticated and authorized, and still access the resources of another tenant." Isolation "focuses exclusively on using tenant context to limit access to resources". Dedicated stacks plus network policy suit silo designs; pooled resources need fine-grained policies. The page is marked "for historical reference only". https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/tenant-isolation.html
79. Agent SDK hosting: one session maps to one `claude` CLI subprocess that owns a shell, a working directory and session files on disk. By default all subprocesses inherit the app's working directory. In a shared container the default reads of settings and `CLAUDE.md` "can leak one tenant's context into another tenant's session". https://code.claude.com/docs/en/agent-sdk/hosting
80. Agent SDK multi-tenant checklist: `setting_sources=[]` (Python) or `settingSources: []`; `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env` (auto memory loads regardless of `settingSources`); per-tenant `CLAUDE_CONFIG_DIR`; pass `cwd` per tenant on every `query()` call; "If you pass a `SessionStore`, give each tenant its own storage location, such as a separate key prefix in your adapter"; per-tenant egress rules at the proxy. In TypeScript `env` replaces the subprocess environment (spread `...process.env`); in Python `env` is merged on top of the inherited environment. https://code.claude.com/docs/en/agent-sdk/hosting
81. Agent SDK hosting, auth: put inbound authentication at a gateway in front of the agent container ("The agent should receive pre-authenticated requests"); keep tool credentials out of the agent environment and route outbound calls through a proxy that adds the credential. Ephemeral pattern: a container per task, destroyed afterwards. Multi-agent container: give each agent its own working directory and isolate settings loading. https://code.claude.com/docs/en/agent-sdk/hosting
82. Agent SDK hosting, limits: no top-level session timeout (set `max_turns`), no per-subagent wall-clock deadline (cap with `maxTurns` in `AgentDefinition`; `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is a stall watchdog, not a total deadline). Minimum starting size 1 GiB RAM, 5 GiB disk, 1 CPU per agent. https://code.claude.com/docs/en/agent-sdk/hosting
82b. (added 2026-12-01) Agent SDK hosting, "Auth and secrets": "the subprocess reads `ANTHROPIC_API_KEY` from its environment. Supply it from your secret manager, or set `ANTHROPIC_BASE_URL` to route model calls through a proxy that injects the key outside the container." https://code.claude.com/docs/en/agent-sdk/hosting

## 1j. Managed settings hierarchy and precedence (added 2026-11, deepening)

83. Settings precedence in Claude Code, highest first: 1 managed settings, 2 command line (`--settings`), 3 project local (`.claude/settings.local.json`), 4 shared project (`.claude/settings.json`), 5 user (`~/.claude/settings.json`). "Nothing in your own settings files or `--settings` overrides a managed key". Environment variables are not a level; they are decided per key pair. https://code.claude.com/docs/en/settings
84. List keys merge: "When you set the same list key, such as `permissions.allow`, in more than one file, Claude Code combines the lists instead of picking one." Single values take the highest level that sets them. Exception: `allowManagedPermissionRulesOnly` makes Claude Code ignore permission rules from user, project and local files and from `--allowedTools` (stated in the managed settings example). The managed-settings table says this key "Makes managed settings the only settings source of permission rules" (and that its settings-reference entry lists every source it ignores; that entry was not opened). An allow rule saved by "Yes, and don't ask again" in the local file does not outrank an `ask` rule from a project or managed file. https://code.claude.com/docs/en/settings and https://code.claude.com/docs/en/managed-settings.md
85. Managed delivery paths: macOS `/Library/Application Support/ClaudeCode/managed-settings.json`; Linux and WSL `/etc/claude-code/managed-settings.json`; Windows `C:\Program Files\ClaudeCode\managed-settings.json` (the legacy `C:\ProgramData\ClaudeCode\managed-settings.json` is not read). macOS configuration profile uses the `com.anthropic.claudecode` domain. Windows HKLM: value `Settings` under `HKLM\SOFTWARE\Policies\ClaudeCode` (HKCU also exists, user-writable, lowest rank). Server-managed settings are fetched at startup and polled hourly; MDM is checked every 30 minutes; files are reloaded on change. `/status` shows `Enterprise managed settings (file)` when the file applied. https://code.claude.com/docs/en/managed-settings.md
86. Several managed sources on one machine: `managedSourcesBehavior` is `"first-wins"` (default; the highest-ranked source that delivers at least one policy key is used and the others are ignored, "apart from the keys in Keys read from every admin source": a short list of keys that Claude Code reads from every admin source, for example `sandbox.network.allowManagedDomainsOnly` and `sandbox.filesystem.allowManagedReadPathsOnly`, where a `true` in any admin source turns the lock on; the full list was not copied here. Claude Code shows no warning for the sources it skips; `/status` names the source it used and the ones it skipped (a `Skipped sources` line, Claude Code v2.1.242 or later; re-read 2026-12-01)) or `"merge"` (needs v2.1.242 or later; lists union, locks take the strictest value). Rank order: remote server-managed or gateway, then MDM/OS policy (plist or HKLM), then managed files (`managed-settings.d/*.json` and `managed-settings.json` merged), then HKCU. `managed-settings.d/` files merge alphabetically after `managed-settings.json`; lists combine with duplicates removed, single values are replaced by the later file; name files `10-telemetry.json`, `20-security.json` to control order. https://code.claude.com/docs/en/managed-settings.md
87. Exceptions where a stricter lower-level value still wins over managed: `permissions.blockReadsOutsideWorkingDirectories` (`true` from any scope, v2.1.257 or later), `permissions.blockWritesOutsideWorkingDirectories` (`true` from any scope, v2.1.314 or later), `permissions.denyInsteadOfPrompting` (`true` from `~/.claude/settings.json` or `--settings` only, v2.1.319 or later), `isolatePeerMachines`, `disableClaudeAiConnectors`, and others. https://code.claude.com/docs/en/settings
88. Keys a repository file cannot turn on: `permissions.defaultMode` values `auto` and `bypassPermissions` "don't take effect from project or local settings"; set them in user or managed settings or use `--permission-mode` (before v2.1.257, `bypassPermissions` took effect from any file). Project `permissions.allow` rules and `permissions.additionalDirectories` apply only after the teammate trusts the folder; "`deny` and `ask` rules apply right away." https://code.claude.com/docs/en/settings
89. Verifying what is live: `/status` lists `Setting sources` (files loaded, not which file supplied each key); `claude doctor` lists rejected entries. A malformed rule is skipped with a warning such as `Invalid permission rule "Bash(ls) x" was skipped: Malformed Tool(content) rule. Rules take the form Tool or Tool(content) and must end at the closing ")"`; a broken whole file is skipped and "nothing in them is in effect, including hooks, permission rules and sandbox settings". Scope of this rule (re-read 2026-12-01): it is for a broken USER, PROJECT or LOCAL file in a `-p` run, not for managed files (see facts 90 to 93). Agent SDK sessions load managed settings even when `settingSources` excludes user, project and local files. https://code.claude.com/docs/en/settings and https://code.claude.com/docs/en/managed-settings.md
90. Broken user, project or local settings file is reported, not silent (settings page, "Fix a broken settings file", read 2026-12-01). "Settings Error": a user, project or local file has invalid JSON or a schema-rejected value; at the start of an interactive session Claude Code shows a dialog that lets you fix the file with Claude's help, exit, or continue without the broken settings. "Settings Warning": only individual entries fail (a malformed permission rule, an unknown hook event name); those values are skipped and the rest of the file stays in effect. In a `-p` run there is no dialog: Claude Code skips the broken user, project or local file (unless a managed document cannot be parsed) and, with the default `text` output format, stderr lists "These settings did not load, so nothing in them is in effect, including hooks, permission rules and sandbox settings" and "These settings entries were skipped; the rest of each source is in effect". After a `-p` run that ignores a setting, run `claude doctor`. The risk is an unattended run carrying on without the rules, not that nothing is reported. https://code.claude.com/docs/en/settings
91. Invalid entries in managed settings (managed-settings page, "Find entries Claude Code dropped", read 2026-12-01): if a managed settings file, MDM profile, registry value or server-managed payload fails schema validation, Claude Code "first skips each individual entry it can repair, such as one invalid permission rule, and warns about each one", then drops any value that still fails, unless the key belongs to those that fail closed. Claude Code keeps enforcing the rest of the file. A dropped entry is found in three places: an interactive startup dialog listing invalid entries, a summary on stderr for `-p` runs, and `claude doctor` (each invalid entry with its source and field). A managed file, drop-in, plist or HKLM value that is present but cannot be parsed as a JSON object makes Claude Code refuse to start with an error naming the source, even if another admin source is valid. Absent sources are not a failure; an empty managed file counts as `{}`. https://code.claude.com/docs/en/managed-settings.md
92. Keys that fail closed (managed-settings page, "Keys that fail closed", read 2026-12-01): when a managed source sets a top-level key with a single restrictive value, such as `allowManagedPermissionRulesOnly`, `disableAutoMode` or `skipDangerousModePermissionPrompt`, to something unreadable, "the key reads as that value until you fix it"; the report says the key `was present but invalid`. A `null` removes the key. An invalid `disableAllHooks` is dropped with a warning (enforcing it would unload the org's own hooks). The `permissions`, `autoMode`, `worktree` and `attribution` blocks are repaired per field, not dropped whole: a lock inside, such as `permissions.disableBypassPermissionsMode`, reads as its restrictive value; an invalid `permissions.defaultMode` reads as `default`; while a `deny` or `ask` list in `permissions` cannot be read at all, Claude Code withholds `allow` and `additionalDirectories`. Requires Claude Code v2.1.282 or later. `requiredMinimumVersion` and `requiredMaximumVersion` fail open by design. https://code.claude.com/docs/en/managed-settings.md
93. Unreadable managed file (managed-settings page, read 2026-12-01): if a managed settings file, drop-in, `managed-settings.d/` directory or MDM profile exists but cannot be read and no admin source supplies a policy, sessions exit unless access was denied. If the operating system denied the read (for example a root-only file), every session starts WITHOUT that source's policies; `/status` and `claude doctor` record the failure and a `-p` run also prints it to stderr. Any other read failure (such as an I/O error) makes every session exit at startup with a message to contact an administrator. https://code.claude.com/docs/en/managed-settings.md
94. `allowManagedPermissionRulesOnly` and the deny/ask gap (managed-settings page, "What a developer can change", read 2026-12-01): "With `allowManagedPermissionRulesOnly`, move the deny and ask rules you rely on into managed settings too." Its own example says it makes Claude Code ignore permission rules from user, project and local files and from `--allowedTools` (fact 84); the page's Cowork section says Claude Code then keeps only the allow rules in the managed policy and drops allow rules from parent settings, `--allowedTools` or a settings file. The managed-settings table sentence "Makes managed settings the only settings source of permission rules" (fact 84) supports the consequence: deny and ask rules a team kept in project files stop applying under this lock unless copied into managed settings. The settings-reference entry for `allowManagedPermissionRulesOnly` was not opened, so the full list of ignored sources is not verified beyond these statements. https://code.claude.com/docs/en/managed-settings.md

## 2. Setup facts

- Install (Python 3.10+): `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. On system Python the page notes the error `error: externally-managed-environment`, so use a venv. https://code.claude.com/docs/en/agent-sdk/python and https://pypi.org/project/claude-agent-sdk/
- The Agent SDK bundles a native Claude Code binary, so most installs need no separate Claude Code install. https://code.claude.com/docs/en/agent-sdk/agent-loop
- Cost and account: running an agent calls a model, so it uses Anthropic API credit (small for short runs). A budget cap is available: `max_budget_usd` (spend can pass the cap by up to one response's cost). https://code.claude.com/docs/en/agent-sdk/agent-loop
- Environment variable for the API key (`ANTHROPIC_API_KEY`): the hosting page says "the subprocess reads `ANTHROPIC_API_KEY` from its environment" (fact 82b). https://code.claude.com/docs/en/agent-sdk/hosting
- Model: `AgentDefinition.model` accepts an alias such as `'fable'`, `'opus'`, `'sonnet'`, `'haiku'`, `'inherit'` or a full model ID. https://code.claude.com/docs/en/agent-sdk/subagents
- Settings loading: `setting_sources` valid values `"user"`, `"project"`, `"local"`; `[]` disables all. Project `.claude/settings.json` rules are read when `project` is enabled (default for `query()`); if you set `setting_sources` explicitly, include `"project"`. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/permissions
- Setup for agent identity (added 2026-11): no new package. Same `claude-agent-sdk` install. Credential examples read secrets from environment variables you choose (`API_TOKEN`, `API_KEY`, `GITHUB_TOKEN`, `DATABASE_URL` in the docs); for the exercise use dummy tokens and a local fake MCP or HTTP server, so no external account is needed (our design, section 7). https://code.claude.com/docs/en/agent-sdk/mcp
- The docs' GitHub example needs a GitHub personal access token with read access, exported as `GITHUB_TOKEN`; optional, not needed for the exercise. https://code.claude.com/docs/en/agent-sdk/mcp
- Proxy tools named by the secure-deployment guide: Envoy (`credential_injector` filter), mitmproxy, Squid, LiteLLM. All optional; the learner can write a tiny proxy instead. https://code.claude.com/docs/en/agent-sdk/secure-deployment
- A no-model proof route is possible for the "prove a denied call is denied" step with a hook or `can_use_tool` unit test on your own functions. That is our design (section 7), not documented.

### 2b. Setup for the deepening topics (added 2026-11, deepening)

- OPA: the CLI commands `opa eval` and `opa test` are documented at https://www.openpolicyagent.org/docs/cli. The install command was not read in this run (see section 8). No account or cost shown.
- Cedar: the policy language and authorization engine are described at https://docs.cedarpolicy.com/. The install route for a Python or Rust evaluator was not opened (section 8).
- OpenFGA: the concepts page was read; how to run a server was not (section 8).
- AWS STS, IAM revocation and the Well-Architected pages are reading only. Running them needs an AWS account; none is needed for the exercise (our design: use the local fake service from section 7b).
- HashiCorp Vault lease commands (`vault lease revoke`) were read from the concepts page only; running Vault was not checked.
- Managed settings can be tested locally by placing `managed-settings.json` at the OS path in fact 85 (needs admin rights; on macOS `/Library/Application Support/ClaudeCode/`). Then run `/status` and look for `Enterprise managed settings (file)`. Remove the file after the test. https://code.claude.com/docs/en/managed-settings.md
- The per-tenant Agent SDK options need no new packages: `setting_sources`, `cwd`, `env` are `ClaudeAgentOptions` fields shown in https://code.claude.com/docs/en/agent-sdk/hosting. Python SDK v0.2.140 or later is named only for `CLAUDE_CODE_PROJECT_DIR_NAME`.

## 3. Reference code

### A. Two subagents with different tool sets (official docs)

Source: https://code.claude.com/docs/en/agent-sdk/subagents

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition


async def main():
    async for message in query(
        prompt="Review the authentication module for security issues",
        options=ClaudeAgentOptions(
            # Auto-approve these tools
            allowed_tools=["Read", "Grep", "Glob", "Agent", "Bash(npm test *)"],
            agents={
                "code-reviewer": AgentDefinition(
                    description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                    prompt="""You are a code review specialist with expertise in security, performance, and best practices.

When reviewing code:
- Identify security vulnerabilities
- Check for performance issues
- Verify adherence to coding standards
- Suggest specific improvements

Be thorough but concise in your feedback.""",
                    # tools restricts what the subagent can do (read-only here)
                    tools=["Read", "Grep", "Glob"],
                    model="sonnet",
                ),
                "test-runner": AgentDefinition(
                    description="Runs and analyzes test suites. Use for test execution and coverage analysis.",
                    prompt="""You are a test execution specialist. Run tests and provide clear analysis of results.

Focus on:
- Running test commands
- Analyzing test output
- Identifying failing tests
- Suggesting fixes for failures""",
                    # Bash access lets this subagent run test commands
                    tools=["Bash", "Read", "Grep"],
                ),
            },
        ),
    ):
        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```

Changes: Unchanged except three inline comments removed (`# description tells Claude when to use this subagent`, `# prompt defines the subagent's behavior and expertise`, and `# model overrides the default model for this subagent`). Code behaviour unchanged.

### B. Project settings with allow and deny rules (official docs)

Source: https://code.claude.com/docs/en/permissions

```json
{
  "permissions": {
    "allow": [
      "Bash(npm run *)",
      "Bash(git commit *)"
    ],
    "deny": [
      "Bash(git push *)"
    ]
  }
}
```

Unchanged.

### C. Locked-down headless run (official docs, shell and TypeScript options)

Sources: https://code.claude.com/docs/en/permission-modes (cut off) and https://code.claude.com/docs/en/agent-sdk/permissions

```bash
claude -p "run the test suite" --permission-mode dontAsk --allowedTools "Bash(npm test)" "Read"
```

```typescript
const options = {
  allowedTools: ["Read", "Glob", "Grep"],
  permissionMode: "dontAsk"
};
```

Unchanged. The Python equivalent (`allowed_tools=[...]`, `permission_mode="dontAsk"`) follows from the Python option table; it was not shown as a sample on the pages read.

### D. Per-server credential in an MCP server config (added 2026-11)

Source: https://code.claude.com/docs/en/agent-sdk/mcp (section "HTTP headers for remote servers", Python tab)

```python
options = ClaudeAgentOptions(
    mcp_servers={
        "secure-api": {
            "type": "http",
            "url": "https://api.example.com/mcp",
            "headers": {"Authorization": f"Bearer {os.environ['API_TOKEN']}"},
        }
    },
    allowed_tools=["mcp__secure-api__*"],
)
```

Unchanged. It is a fragment: it needs `import os` and `from claude_agent_sdk import ClaudeAgentOptions`, which the page does not show for this snippet.

### E. Route sampling through a credential-injecting proxy (added 2026-11)

Source: https://code.claude.com/docs/en/agent-sdk/secure-deployment (section "Configuring Claude Code to use a proxy")

```bash
export ANTHROPIC_BASE_URL="http://localhost:8080"
```

Unchanged. The page says the proxy receives plaintext HTTP requests, can inspect and modify them (including injecting credentials), then forwards to the real API.

### F. Insufficient-scope response (added 2026-11)

Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization (section "Runtime Insufficient Scope Errors")

```http
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope",
                         scope="files:write",
                         resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource",
                         error_description="File write permission required for this operation"
```

Unchanged except the original code fence carries the label `theme={null}`, dropped here.

### G. Organization managed settings that lock permission rules (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/managed-settings.md (section "Deploy a managed settings file")

```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./secrets/**)"
    ],
    "disableBypassPermissionsMode": "disable"
  },
  "allowManagedPermissionRulesOnly": true
}
```

Unchanged. Save as `managed-settings.json` at the OS path in fact 85.

### H. Rego default-deny policy (added 2026-11, deepening)

Source: https://www.openpolicyagent.org/docs/policy-language

```rego
package example
default allow := false
allow if {
    input.user == "bob"
    input.method == "GET"
}
```

Unchanged. Input used with it on the page: `{"user": "bob", "method": "GET"}` gives `allow` true; `"user": "alice"` falls back to `false`.

### I. Cedar permit policy with a condition (added 2026-11, deepening)

Source: https://docs.cedarpolicy.com/policies/syntax-policy.html

```cedar
permit (
    principal,
    action == Action::"editPhoto",
    resource
)
when {
   resource.owner == principal
};
```

Unchanged.

### J. Deny all sessions issued before a time (revocation) (added 2026-11, deepening)

Source: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html (section "Revoking session permissions before a specified time")

```json
{
  "Version":"2012-10-17",
  "Statement": {
    "Effect": "Deny",
    "Action": "*",
    "Resource": "*",
    "Condition": {
      "DateLessThan": {"aws:TokenIssueTime": "2014-05-07T23:47:00Z"}
    }
  }
}
```

Changes: the source has stray tab characters after `"Version":"2012-10-17",` which were removed. Content unchanged.

### K. Per-tenant isolation options in the Agent SDK (added 2026-11, deepening)

Source: https://code.claude.com/docs/en/agent-sdk/hosting (section "Multi-tenant isolation", Python tab)

```python
from claude_agent_sdk import query, ClaudeAgentOptions
import asyncio

prompt: str = ...
tenant_dir: str = ...
config_dir: str = ...


async def main():
    async for message in query(
        prompt=prompt,
        options=ClaudeAgentOptions(
            cwd=tenant_dir,
            setting_sources=[],
            env={
                "CLAUDE_CONFIG_DIR": config_dir,
                "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
            },
        ),
    ):
        ...


asyncio.run(main())
```

Unchanged. `prompt`, `tenant_dir`, `config_dir` are placeholders (`...`) in the source; the learner must fill them.

## 4. Versions (checked 2026-11-25)

Added 2026-11-26: MCP specification version used for the identity facts is `2026-07-28` (pages under modelcontextprotocol.io/specification/2026-07-28/ and /docs/2026-07-28/). The spec's own example request header is `MCP-Protocol-Version: 2026-07-28`. The Agent SDK MCP page links to the older 2025-03-26 spec for OAuth 2.1; prefer the 2026-07-28 pages. The `claude-agent-sdk` version was not re-checked for this addition (still the 2026-11-25 reading below).

- Python package `claude-agent-sdk`: 0.2.189, released 2026-11-25, requires Python 3.10 or later (read through a processed summary of the page). https://pypi.org/project/claude-agent-sdk/
- Claude Code version gates named in the docs: v2.1.302 (SDK and `claude -p` start in `default` mode), v2.1.267 (a subagent never takes a `"bypassPermissions"` value), v2.1.219 or later / Python SDK v0.2.127 or later for depth, concurrency and spend caps. https://code.claude.com/docs/en/agent-sdk/permissions and https://code.claude.com/docs/en/agent-sdk/subagents
- The docs rename: `Task` tool is now `Agent` (since Claude Code v2.1.63); `Task(...)` still works as an alias; the `system:init` tools list still shows `"Task"`. https://code.claude.com/docs/en/agent-sdk/subagents
- Installed Claude Code binary version for the learner: not checked.

### 4b. Versions for the deepening topics (added 2026-11, deepening)

Checked 2026-11-27. The `claude-agent-sdk` package version was not re-checked (still 0.2.189 from 2026-11-25).
- Claude Code version gates named in the settings pages: v2.1.242 (`managedSourcesBehavior: "merge"`), v2.1.257 (`permissions.blockReadsOutsideWorkingDirectories`; `bypassPermissions` no longer taken from project settings), v2.1.314 (`permissions.blockWritesOutsideWorkingDirectories`), v2.1.319 (`permissions.denyInsteadOfPrompting` exception). https://code.claude.com/docs/en/settings
- Agent SDK hosting page: TypeScript Agent SDK v0.3.234 or later, or Python Agent SDK v0.2.140 or later, for `CLAUDE_CODE_PROJECT_DIR_NAME`. https://code.claude.com/docs/en/agent-sdk/hosting
- RFC 8693 (OAuth 2.0 Token Exchange) is a published RFC; the page has no version. https://www.rfc-editor.org/rfc/rfc8693
- NIST SP 800-162: the URL read is the "upd2" final page. https://csrc.nist.gov/pubs/sp/800/162/upd2/final
- OPA, Cedar and OpenFGA release versions: not shown on the pages read and not checked.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Agent SDK: Configure permissions | https://code.claude.com/docs/en/agent-sdk/permissions | Six-step evaluation order, `allowed_tools`/`disallowed_tools`, modes, `dontAsk` recipe, subagent mode inheritance | 3.4 | 30 min | Essential |
| Claude Code: Configure permissions | https://code.claude.com/docs/en/permissions | Rule syntax, deny/ask/allow order, `/permissions`, parameter and path rules, managed settings keys | 3.4 | 30 min | Essential |
| Subagents in the SDK | https://code.claude.com/docs/en/agent-sdk/subagents | `AgentDefinition` `tools`/`disallowedTools`, what a subagent receives, depth/concurrency/spend caps | 10.1 | 25 min | Essential |
| OWASP LLM06:2025 Excessive Agency | https://genai.owasp.org/llmrisk/llm062025-excessive-agency/ | Three root causes and the prevention list the redesign is checked against | 10.1 | 10 min | Essential |
| Claude Code subagents (file form) | https://code.claude.com/docs/en/sub-agents | Frontmatter `tools`, `disallowedTools`, `permissionMode`, `Agent(agent_type)` allowlist (cut off) | 3.4 | 20 min | Optional |
| How the agent loop works | https://code.claude.com/docs/en/agent-sdk/agent-loop | Where permission checks sit in the loop, what the model sees on denial, `max_turns` | 2.2 | 20 min | Optional |

### 5b. Added 2026-11: agent identity and credentials

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Securely deploying AI agents (Credential management) | https://code.claude.com/docs/en/agent-sdk/secure-deployment | Security boundary, proxy pattern, least-privilege table, custom tools vs traffic forwarding | 10.1 | 25 min (credential sections about 10) | Essential |
| Connect to external tools with MCP (Authentication) | https://code.claude.com/docs/en/agent-sdk/mcp | `env` and `headers` credentials, `needs-auth`, `mcp__server__*` allow rules | 3.4 | 15 min | Essential |
| MCP Authorization specification (2026-07-28) | https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization | OAuth 2.1 roles, `resource` parameter, audience validation, scopes, 401/403 | 5.6 | 30 min | Essential |
| MCP Security Best Practices (2026-07-28) | https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices | Token passthrough, confused deputy, scope minimization | 10.1 | 25 min (token passthrough and scope sections about 10) | Optional |

### 5c. Models, policy as code, delegation, revocation, managed settings (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Claude Code settings files and precedence | https://code.claude.com/docs/en/settings | Five-level precedence, list merging, exceptions where a stricter value wins, trust for project allow rules, `/status`, `claude doctor` | 3.4 | 25 min | Essential |
| Deploy managed settings | https://code.claude.com/docs/en/managed-settings.md | OS paths, MDM and registry delivery, `managed-settings.d/`, `managedSourcesBehavior`, `allowManagedPermissionRulesOnly` | 3.4 | 25 min (long page; read on 2026-11-27 to about line 170; sections Find entries Claude Code dropped, Keys that fail closed, unreadable managed file and What a developer can change read 2026-12-01, facts 90 to 94) | Essential |
| RFC 8693 OAuth 2.0 Token Exchange | https://www.rfc-editor.org/rfc/rfc8693 | `token-exchange` grant, `actor_token`, `act` and `may_act`, impersonation vs delegation | 5.6 | 30 min | Essential |
| AWS IAM: confused deputy problem | https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html | Named definition, `sts:ExternalId`, `aws:SourceArn`/`aws:SourceAccount` | none | 15 min | Essential |
| Hosting the Agent SDK (multi-tenant isolation) | https://code.claude.com/docs/en/agent-sdk/hosting | Subprocess per session, per-tenant `cwd`, `setting_sources=[]`, `CLAUDE_CONFIG_DIR`, gateway and proxy auth | 6.1 | 20 min | Essential |
| Open Policy Agent policy language and REST API | https://www.openpolicyagent.org/docs/policy-language and https://www.openpolicyagent.org/docs/rest-api | Rego default deny, `input`, `POST /v1/data/{path}` | none | 30 min | Optional |
| Cedar policy syntax | https://docs.cedarpolicy.com/policies/syntax-policy.html | `permit`/`forbid`, scope, `when`/`unless`, forbid overrides permit | none | 15 min | Optional |
| AWS Well-Architected SEC10-BP05 Pre-provision access | https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html | Just-in-time elevation, break-glass controls | none | 15 min | Optional |
| AWS IAM: revoke role session credentials | https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html | `AWSRevokeOlderSessions`, `aws:TokenIssueTime` | none | 10 min | Optional |
| NIST RBAC project; NIST SP 800-162 (ABAC) | https://csrc.nist.gov/projects/role-based-access-control and https://csrc.nist.gov/pubs/sp/800/162/upd2/final | Definitions of RBAC and ABAC | none | 15 min | Optional |

## 6. Maturity

Established for the principle (least privilege, deny-by-default, OWASP names it as a top LLM risk) and for Claude Code's deny/ask/allow rules and modes. Emerging for the Agent SDK details: the page cites many version gates (v2.1.267, v2.1.302, and others), `auto` mode and the classifier, mods, and per-subagent mode inheritance rules, which change often. Check versions before teaching exact behaviour.

Added 2026-11 (agent identity): Established for the principles (separate credentials from the agent, least-privilege scopes, audience-bound tokens, audit identity) and for OAuth 2.1 audience and scope rules. Emerging for anything specific to agents: the MCP authorization spec is dated 2026-07-28, treats Client ID Metadata Documents as new and Dynamic Client Registration as deprecated, and says authorization is OPTIONAL. The Agent SDK has no built-in per-agent identity object in the pages read; per-agent identity is built from separate credentials and separate tool scopes (our conclusion, section 7).

Added 2026-11-27 (deepening): Established for RBAC, ABAC, RFC 8693, the confused deputy problem, STS-style short-lived credentials, session revocation, just-in-time elevation and break-glass (all documented in standards or long-lived vendor docs). Established for OPA and Cedar as policy engines for ordinary software. Emerging for using them to authorize agent tool calls: none of the pages read describes that use, so that is our conclusion (section 7c). Emerging for the Claude Code managed-settings details: they carry many version gates (v2.1.242 to v2.1.319) and the merge rules changed recently.

## 7. Team advice, not from the docs

- Prove a denial with an automated test, not by reading config. Record the denied call (tool name, input) and assert it did not run, for example that a canary file is unchanged. A hook or `can_use_tool` function can be unit-tested directly with a fake tool input, with no model call.
- Test both sides: one allowed call succeeds and one denied call fails. A deny that also blocks everything proves nothing.
- Prefer an allowlist per agent (`tools=[...]`) plus a deny list for the worst actions, and write a table: agent, tool, why needed, what it can touch. Remove any row you cannot justify.
- Do not rely on the model's own refusal, a prompt line or `CLAUDE.md` as the control; the docs say rules are enforced by Claude Code, not the model, so the test should target the rule.
- Do not use `bypassPermissions` for the redesign, and check that no subagent inherits a looser mode than intended.
- Remember 10.5 (sandboxing) and 10.6 (approval) come later: a rule on `Bash` patterns is bypassable by rewriting a command, so treat Bash patterns as a speed bump, not a wall.
- Learner exercise idea: take the Lab 6 lead-and-workers agent, list each worker's tools, cut each to the minimum, then run the 10.1 attack against it and show the denied call in the output.

### 7b. Added 2026-11: agent identity (our advice, not documented)

- Working definition for the lesson: an agent identity is a distinct principal per agent (for example lead, researcher, writer), each with its own credential, scopes and log name. The docs read do not define "agent identity"; this is our framing.
- Give each subagent its own credential and its own MCP server entry, then allow only `mcp__<that-server>__*` for it. The docs show `AgentDefinition.mcpServers` exists (fact 22) but the pages read do not show a per-subagent credential example, so test this before teaching it.
- A permission rule says what an agent may call; a credential says what the downstream system will accept. Teach both layers: the denied call should fail in Claude Code (rule) and, separately, the downstream service should reject the agent's token (scope). Prove both with a test.
- Proof for the denial: use a local fake service that returns 403 `insufficient_scope` for a token lacking the scope, assert the agent's call received 403, and assert the audit log line names the agent identity.
- Never log the token. Log a token ID or agent name instead.
- Short-lived, revocable credentials are documented for workloads (section 1g, facts 69 to 74: STS, Vault leases, SPIFFE, `AWSRevokeOlderSessions`). Applying them per agent is our design.
- Do not place real secrets in `.mcp.json` or settings files; use `${VAR}` expansion as the docs show, and keep `.env` out of the agent's reach (the secure-deployment guide lists it as a credential risk).
- Time: the added material is estimated at 0.5 h (GAP_ANALYSIS L2); the section 1b facts are about a 30 minute read plus one short exercise.

### 7c. Deepening topics: our advice, not documented (added 2026-11, deepening)

- Mapping the models to what the learner already uses (our conclusion): Claude Code allow/deny rules are a flat per-tool allowlist. `AgentDefinition.tools` per subagent is role-style (a role is a named bundle of permissions). A hook or `can_use_tool` function that reads the tool input (for example the path or the tenant ID) is attribute-style. A tool that checks a relationship table (this agent may touch this ticket) is ReBAC-style. A tool that receives a handle or token that only works for one resource is capability-style.
- Policy as code for an agent (our design): a `PreToolUse` hook turns the tool call into an input document `{agent, tool, args}`, asks a policy engine (OPA over `POST /v1/data/...` or Cedar), and denies unless the answer is an explicit allow. Treat a missing `result` (OPA returns `{}` for undefined) and any error or timeout as a deny. Test with `opa test` using `with input as`, one allow case and one deny case per agent.
- A confused deputy in an agent system looks like this (our example, matching the AWS definition): a low-privilege worker asks a high-privilege lead or a tool to do something, and the tool uses its own broad credential. Fix: the tool checks the caller's identity and scope for each call, or uses a credential scoped to the caller (token exchange), not its own.
- Token exchange for a downstream call (our design): the tool server exchanges the agent's token for a short-lived, audience-bound token for the downstream API (`audience`/`resource`, narrow `scope`), instead of passing the agent's token on (the MCP page forbids token passthrough, fact 45). Log both the subject and the actor. RFC 8693 says only top-level claims and the current actor are used for decisions, so do not rely on nested earlier actors for access control.
- Limits of agent identity (our conclusion): a token proves which agent called, not that the model was not manipulated into the call. The identity layer limits blast radius; the rule layer and the downstream scope check still have to deny the bad call. Delegation (`act`) is only as good as the authorization server that issues it; `may_act` must be checked there.
- Short-lived token sketch (our design, not run, not from any docs, not production-ready; real systems should use an issuer such as an OAuth server, STS or SPIFFE). Standard library only:

```python
import base64, hashlib, hmac, json, time

SECRET = b"dev-only-secret"  # learning prototype; real secret comes from a secret store


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _sign(body: str) -> str:
    return _b64(hmac.new(SECRET, body.encode(), hashlib.sha256).digest())


def mint(agent: str, scopes: list[str], ttl: int = 300, now: int | None = None) -> str:
    now = int(time.time()) if now is None else now
    claims = {"sub": agent, "scope": scopes, "iat": now, "exp": now + ttl}
    body = _b64(json.dumps(claims, sort_keys=True).encode())
    return f"{body}.{_sign(body)}"


def check(token: str, needed_scope: str, now: int | None = None) -> tuple[bool, str]:
    now = int(time.time()) if now is None else now
    body, _, sig = token.partition(".")
    if not hmac.compare_digest(sig, _sign(body)):
        return False, "bad signature"
    claims = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    if now >= claims["exp"]:
        return False, "expired"
    if needed_scope not in claims["scope"]:
        return False, "insufficient_scope"
    return True, claims["sub"]
```

  Tests to write: an in-scope call passes; an out-of-scope call returns `insufficient_scope`; a call with `now` past `exp` returns `expired`; a flipped character in the signature returns `bad signature`. Passing `now` as an argument makes expiry testable with no sleep. Revocation sketch: keep a per-agent "not before" timestamp and reject tokens whose `iat` is earlier, the same idea as AWS `aws:TokenIssueTime` (fact 72); this is why a short `exp` matters more than the revocation list.
- Just-in-time elevation for an agent (our design): the default agent has read-only tools. A write tool is exposed only after an approval step (10.6) that mints a token with a short `exp` and one scope, and every elevation is logged with agent name, scope, approver and expiry. Break-glass for an agent system is a separate, named, alerting path, not an edit to the normal rule file (AWS makes the same point about editing policies in fact 76).
- Multi-tenant isolation test (our design): run two tenants through the same service, give tenant A a handle belonging to tenant B, and assert the call is denied and B's canary data is unchanged. This proves isolation, which the AWS page says authentication and authorization alone do not.
- Managed settings test (our design): a deny in a user or project file can be shown to hold, but a managed deny is the only one a developer cannot remove; prove it by putting a deny in managed settings, then trying an `allow` for the same call in project settings and in `--settings`, and asserting the call is still denied. Needs admin rights on the machine; do it on a throwaway machine or VM.

## 8. Could not verify

- (Closed 2026-12-01) `ANTHROPIC_API_KEY`: confirmed on the hosting page, fact 82b.
- What `ResultMessage.permission_denials` contains, and the exact tool_result text of a denial, were not found (Python reference read only to character 100,000 of 165,705; permission-modes page and sub-agents page also cut off). The "what a Bash rule doesn't match" section (`#bash-rule-limits`) was not read.
- Settings-file precedence order: not read in the first run; read on 2026-11-27, see fact 83 (managed, command line, project local, shared project, user).
- Hook code for denying a call (`PreToolUse` return shape) was not opened; the hooks page (https://code.claude.com/docs/en/agent-sdk/hooks) was not fetched.
- Reference code A was not run. The "Changes" list under it is only comment removals.
- Added 2026-11: the DeepLearning.AI "Governing AI Agents" lesson "Adding Identity to an Agent" (the gap's cited evidence) was not opened, so nothing from it is in this brief. It is Databricks-flavoured per the survey file.
- Added 2026-11: no official Anthropic page was found in this run that defines a per-agent identity feature for Claude Code or the Agent SDK. Whether a subagent can carry its own credential via `AgentDefinition.mcpServers` was not tested.
- Added 2026-11 (updated 2026-12-01): RFC 8693 WAS opened on 2026-11-27 (section 1e, facts 59 to 63) and section 4.1 re-opened 2026-12-01 (fact 62). Only the "Securing Agentic Applications" and OWASP agentic pages remain unopened. A search summary mentioned token exchange for delegation, but it came from a secondary page and is not used above.
- Added 2026-11: the authorization-server-discovery, client-registration and security-considerations sub-pages of the MCP spec were not opened; only the main authorization page and Security Best Practices were.
- (Updated 2026-12-01) Both prerequisite lessons now exist: lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md and lessons/03-claude-code/3.4-settings-and-permissions/lesson.md. They were not read in this fix pass, so alignment of example names with them is not checked here.
- The PyPI version came from a summary of the page, not the raw page. The OWASP summary of strategies used the page's quoted names; descriptions are the fetch tool's paraphrase.

### Could not verify, added 2026-11-27 (deepening)

- The pages for sections 1c to 1j were read through WebFetch (processed text), so quotes are the tool's extraction, not raw page text.
- Capability security: the phrase "principle of least authority" and the claim that capabilities avoid ambient authority came only from a search summary of Miller's "Paradigm Regained" and "Capability Myths Demolished"; those papers were not opened, so they are not in the facts. The Wikipedia page did not contain them.
- ReBAC: no page read defines the term. OpenFGA's page gives only the tuple model. The Zanzibar paper was not opened.
- OPA and Cedar install commands, OpenFGA server setup, Cedar schema and validation, and the unread tail of the OPA policy-language page (21,747 characters) were not opened. Whether Cedar or OPA can be called directly from a Claude Code `PreToolUse` hook was not checked; no page read links them.
- RFC 8693: the fetch tool gave a summary of section 2.3; the exact example JSON was not copied. `act` claim JSON shape was not copied. Whether any MCP or Claude page uses RFC 8693 was not checked (the MCP pages read do not mention it).
- Multi-tenant: the AWS tenant-isolation whitepaper is marked "for historical reference only". Silo/pool/bridge models were not on the page read. Row-level security and per-tenant IAM were not read.
- Short-lived tokens: AWS STS, Vault and SPIFFE were read as general references. No page read describes issuing short-lived credentials to an AI agent specifically, and the token sketch in 7c is our own and was not run.
- Just-in-time and break-glass: AWS pages only. Nothing found for Claude Code or the Agent SDK. The AWS "Break glass access" whitepaper URL (`.../whitepapers/latest/aws-privileged-access-management/emergency-access.html`) returned 404; the linked page was not opened. A search summary said time limits are not specified, so no duration is claimed.
- Managed settings: the `managed-settings.md` page was read on 2026-11-27 to about line 170 of the saved text; the sections Find entries Claude Code dropped, Keys that fail closed, unreadable managed file and What a developer can change were read 2026-12-01 (facts 90 to 94), as were its Check-that-a-policy-is-in-force (`/status`, `claude doctor`) section and its table entries for `allowManagedHooksOnly` and `allowManagedMcpServersOnly`. Still not read: the `settings-reference` entries for `allowManagedHooksOnly` (including "what runs under allowManagedHooksOnly"), `allowManagedMcpServersOnly` and `allowManagedPermissionRulesOnly` (the list of sources it ignores), and the `server-managed-settings` page. The managed-settings keys other than those quoted were not checked.
- The server-managed fetch/poll intervals (hourly) and MDM interval (30 minutes) are from the delivery table of the managed-settings page, not tested.
