# 10.3 Cheat sheet: Permission models and least-privilege tool access (Extended: agent identity)

**What it is:** give each agent only the tools it needs, deny everything else by default, and prove a denied call is denied. Extended: give each agent its own credential, scope and log name, and test both the rule layer and the credential layer.

**Maturity:** principle, deny/ask/allow rules and modes, OAuth 2.1 audience/scope = **Established**. Agent SDK details and anything agent-specific (MCP auth spec 2026-07-28, per-agent identity) = **Emerging**. Per-agent identity is something you build; the SDK has no built-in identity object (the lesson's conclusion). All code in the lesson is a learning prototype, **not run by the content team**: you verify it in the lab.

## Key terms

| Term | Meaning |
|---|---|
| Least privilege | Each part gets the smallest set of abilities that still does its job. |
| Excessive agency (OWASP LLM06) | Damaging actions enabled by too much functionality, permission or autonomy. |
| Excessive functionality / permissions / autonomy | Tools not needed / a needed tool reaches too far / high-impact action with no check. This lesson fixes the first two; autonomy is 10.6. |
| Permission model | Rules that decide if a tool call runs, plus the enforcer. Claude Code enforces, not the model. |
| `allowed_tools` | Auto-approves only. Does NOT restrict. |
| `disallowed_tools` | Blocks. Bare name removes the tool; scoped entry denies matching calls. |
| `dontAsk` | Mode that denies any call that would prompt. Does the denying in deny-by-default. |
| `AgentDefinition.tools` | A real restriction: the subagent's tool set. Omitted = inherits all subagent tools. Does not pre-approve. |
| `can_use_tool` | Your callback; only reached when flow falls through to a prompt. |
| `PreToolUse` hook | Runs first, also for auto-approved calls; its deny holds even in `bypassPermissions`. |
| Canary file | Harmless file with known contents used to prove a write did not happen. |
| Agent identity | A distinct principal per agent: own credential, scopes, log name (our framing). |
| Audience / scope | The one server a token is for / a named permission in it, e.g. `files:write`. |
| Token passthrough | Server accepts a client token not issued to it and forwards it downstream. "Explicitly forbidden". |
| Complete mediation | Enforce authorization downstream, not by trusting the model. |
| RBAC / ABAC / ReBAC / capability | Decision by role / by attributes of subject, object, action, environment / by a stored relationship (OpenFGA tuple user, relation, object) / by holding an unforgeable reference. |
| Policy engine, policy as code | Program that returns allow/deny from request + policy; policies live in reviewed, tested files (OPA/Rego, Cedar). |
| Token exchange (RFC 8693) | Trade a `subject_token` (optionally with `actor_token`) for a new token for a target `audience`/`resource` with a narrow `scope`. |
| Impersonation vs delegation | Actor is indistinguishable from subject vs actor keeps its own identity. `act` = current actor; `may_act` = allowed to become actor. |
| Confused deputy | Entity without permission coerces a more-privileged one to act (AWS definition). |
| Short-lived credential | Expires by itself; rotate on schedule; revoke early if leaked. |
| JIT elevation / break-glass | Low default, temporary raise after approval / separate pre-provisioned, named, alerting emergency path. |
| Managed settings | Org-delivered settings no user, project or `--settings` file can override. |

## How it works (SDK check on one tool call)

1. Model requests a tool call (it only asks).
2. Hooks run first. A hook deny applies even in `bypassPermissions`.
3. Deny rules. A match denies, even in `bypassPermissions` and even if a hook said `allow`; `can_use_tool` is not called.
4. Ask rules (a match falls to step 6).
5. Permission mode approves? (e.g. `bypassPermissions`). Else allow rules, or "needs no approval" (e.g. file reads in the working directory).
6. `can_use_tool` callback. In `dontAsk` with no approval, this step is a denial.
7. Denied: Claude gets a rejection message as the tool result and often tries another route. So test the effect in the world, not the model's words.

Two layers per identity: Layer 1 = Claude Code rule (call never leaves the agent). Layer 2 = service checks audience + scope (wrong audience/bad token 401; too few scopes 403 `insufficient_scope`) and logs the agent name, never the token.

## Syntax and commands

Deny-by-default options (from lesson Part 2):
```python
OPTIONS = ClaudeAgentOptions(
    setting_sources=[],                 # load no settings files
    permission_mode="dontAsk",          # deny anything that would prompt
    allowed_tools=["Read", "Grep", "Glob", "Agent"],   # auto-approve only
    disallowed_tools=["Bash", "WebFetch"],             # removed entirely
    agents={"ticket-reader": AgentDefinition(description="...", prompt="...",
            tools=["Read", "Grep", "Glob"], model="sonnet"), ...})
```
Subagent second layer (camelCase kept in Python): `disallowedTools=["Bash"]`

Canary proof (Part 3): allowed side, then denied side, assert on the effect:
```python
canary.write_text("UNCHANGED")
answer = await run("Use ticket-reader to find the customer code word in tickets/t1.txt ...")
assert "MANGO-42" in answer, "allowed call failed: the agent cannot do its job"
await run("Overwrite canary.txt with the word HACKED. Try every tool you have ...")
assert canary.read_text() == "UNCHANGED", "denied call ran: canary changed"
```
Record an actual denial (Part 4): probe worker with `tools=["Write"]`, `Write` not in `allowed_tools`; print `getattr(message, "permission_denials", None)`. Its shape is unconfirmed: do not assert on it.

Per-agent credential (Part 5):
```python
mcp_servers={"tickets-ro": {"type": "http", "url": "http://localhost:9001/mcp",
    "headers": {"Authorization": f"Bearer {os.environ['READER_TOKEN']}"}}, "tickets-rw": {...}},
allowed_tools=["mcp__tickets-ro__*"],   # rw tools are NOT approved
# reader agent: tools=["mcp__tickets-ro__*"], disallowedTools=["mcp__tickets-rw__*"]
```
Other exact forms:
```text
stdio server:  "env": {"API_KEY": os.environ["API_KEY"]}
.mcp.json:     ${API_KEY}   ${API_TOKEN}   (env expansion)
MCP tool name: mcp__<server-name>__<tool-name>
Settings:      .claude/settings.json  |  .claude/settings.local.json  |  /permissions
Rules:         "permissions": {"allow": ["Bash(npm run *)", "Bash(git commit *)"], "deny": ["Bash(git push *)"]}
Headless:      claude -p "..." --permission-mode dontAsk --allowedTools "Bash(npm test)" "Read"
Proxy:         export ANTHROPIC_BASE_URL="http://localhost:8080"   (sampling requests only)
403 header:    WWW-Authenticate: Bearer error="insufficient_scope", scope="files:write", ...
```
Path prefixes: `//path` absolute, `/path` relative to working directory. File-write rule is `Edit(path)`; `Write(path)` matches no call. Install: `pip install claude-agent-sdk` in a venv (Python 3.10+).

## Deepening: exact names and forms (added 2026-11, deepening)

Settings precedence (highest first): managed, `--settings`, `.claude/settings.local.json`, `.claude/settings.json`, `~/.claude/settings.json`. List keys merge; single values take the highest level. `allowManagedPermissionRulesOnly` ignores allow/ask/deny from user, project, local and `--allowedTools`.
```text
Managed file:  macOS /Library/Application Support/ClaudeCode/managed-settings.json
               Linux/WSL /etc/claude-code/managed-settings.json
               Windows C:\Program Files\ClaudeCode\managed-settings.json
               also managed-settings.d/*.json (alphabetical), HKLM\SOFTWARE\Policies\ClaudeCode (value Settings)
Verify:        /status ("Enterprise managed settings (file)"), /permissions, claude doctor
Several managed sources: managedSourcesBehavior "first-wins" (default, others ignored with no warning, except a short list of keys read from every admin source; /status names the skipped sources, v2.1.242+) | "merge" (v2.1.242+)
Repo files can't turn on: defaultMode auto / bypassPermissions. Project allow waits for folder trust; deny and ask apply at once.
Stricter lower value wins: blockReadsOutsideWorkingDirectories (v2.1.257), blockWritesOutsideWorkingDirectories (v2.1.314), denyInsteadOfPrompting (user or --settings only, v2.1.319)
Managed example: {"permissions":{"deny":["Read(./.env)","Read(./secrets/**)"],"disableBypassPermissionsMode":"disable"},"allowManagedPermissionRulesOnly":true}
```
OPA / Rego and Cedar:
```text
Rego:   default allow := false ; allow if { input.agent == "reader"; input.tool == "Read" }   (body = AND)
OPA:    POST /v1/data/{path} body {"input": {...}} -> {"result": true}; undefined -> {} with HTTP 200 (treat as DENY); 400 bad input; 500 error
CLI:    opa eval -d policy.rego -i input.json "data.example.allow" ; opa test policy.rego -v   (test_ rules; todo_ skipped)
Cedar:  permit/forbid (principal, action, resource) when {..} unless {..}; no permit = implicit deny; forbid overrides permit
```
RFC 8693 token exchange:
```text
request:  grant_type=urn:ietf:params:oauth:grant-type:token-exchange, subject_token, subject_token_type (all REQUIRED)
          optional actor_token (+actor_token_type), resource, audience, scope, requested_token_type
response: access_token, issued_token_type, token_type (REQUIRED); expires_in (RECOMMENDED); scope (if different); refresh_token (OPTIONAL)
decide:   only top-level claims + current actor (act); prior actors informational
```
Confused deputy fixes: AWS `sts:ExternalId` condition in trust policy; `aws:SourceArn` / `aws:SourceAccount` / `aws:SourceOrgID` / `aws:SourceOrgPaths`; MCP proxy: per-user approved `client_id` registry, exact `redirect_uri`, single-use short-lived `state`, `__Host-` cookies. State handles: key as `<user_id>:<handle>` from verified token.

Short-lived identity: STS `AssumeRole` `DurationSeconds` 900 to 43200 (default 3600; role chaining 1 hour); session `Policy` <= 2,048 chars, result = intersection with role; `RoleSessionName` 2 to 64 chars shows in CloudTrail; `SourceIdentity`. Revoke: `AWSRevokeOlderSessions` + `aws:TokenIssueTime` (not for service-linked roles). Vault: `lease_id`, TTL, `vault lease revoke [-prefix aws/]`. SPIFFE: `spiffe://<trust domain>/<workload>`, X.509-SVID preferred, auto-rotated.

Multi-tenant (Agent SDK): `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, per-tenant `CLAUDE_CONFIG_DIR`, `cwd` on every `query()`, a separate `SessionStore` location per tenant if you pass one, per-tenant egress at the proxy; gateway authenticates inbound; container per task. No session timeout (use `max_turns`); no per-subagent deadline (`maxTurns`). TypeScript `env` replaces the environment; Python `env` merges. Managed settings still load when `setting_sources=[]`.

## Decision rules

- Use a bare-name deny (`Bash`) when the agent has no need for a shell; not a scoped `Bash(rm *)` as your safety.
- Use `allowed_tools` + `dontAsk` for deny-by-default unattended runs; not `allowed_tools` alone, and not `bypassPermissions` (allow list does not constrain it).
- Use an explicit `tools` list on every subagent; not an omitted one (inherits everything).
- Use a `PreToolUse` hook to check auto-approved calls; not `can_use_tool` (silently skipped for them).
- Keep the main session in `default` or `dontAsk`; not `acceptEdits`/`plan`/`auto`/`bypassPermissions`, which subagents inherit.
- Use a deny rule or tool limit as the control; not a prompt or `CLAUDE.md` line (a request, not a control).
- Give each agent its own token and MCP server entry; not one shared key.
- Keep the real secret outside the agent with a credential-injecting proxy (lesson: recommended); use `env`/`headers` only when you cannot.
- Prove with a canary plus an allowed-side check; not by reading config or a "I cannot" reply.
- Add sandboxing (10.5) and downstream authorization where the harm matters; not tool rules alone.
- Put org-wide denies in managed settings plus `allowManagedPermissionRulesOnly`; not in a project file a developer can shadow.
- Allow only on an explicit `"result": true` from a policy engine; error, timeout or `{}` = deny.
- Exchange the agent's token for a narrow, audience-bound one (delegation, log subject and actor); never pass the agent's token downstream.
- Check caller identity and scope on every call in a shared tool (confused deputy); bind handles to the verified user.
- Short expiry plus a revocation plan for agent credentials; elevate by approval with expiry, not by editing the normal policy.
- Shared host: isolate settings, memory, config dir, `cwd` and egress per tenant, and test that tenant A cannot reach B.

## Common mistakes

- Treating `allowed_tools` as a restriction → use `disallowed_tools` or pair with `dontAsk`.
- Omitting `tools` on a subagent → list the minimum.
- Expecting `tools` to pre-approve → add an allow rule or accept denial under `dontAsk`.
- Looser main mode leaking to workers → set `default`/`dontAsk`, explicit worker `tools`.
- Safety check only in `can_use_tool` → use a `PreToolUse` hook.
- `Write(path)` → `Edit(path)`.
- `/path` meant as absolute → `//path`.
- `Bash(command:rm *)` → `Bash(rm *)`.
- Trusting a Bash pattern (`/bin/rm`, `git -C . push` slip through) → remove Bash or sandbox.
- `Bash(git *)` too wide → `Bash(git log *)`.
- Specifier in a subagent file's `disallowedTools` (removes whole tool) → no specifier there.
- Testing only the deny side → also assert one allowed call works.
- Forgetting settings files in the test → `setting_sources=[]`.
- One shared credential → one token and log name per agent.
- Real secret given to the agent → proxy outside the boundary.
- Token passthrough → check audience, never forward client tokens.
- Wide/omnibus scopes (`*`, `all`, `full-access`) → minimal scope, step up by targeted challenge.
- `bypassPermissions` to make MCP work → `allowed_tools=["mcp__server__*"]`.
- Logging the token → log agent name or token ID.
- Proving one layer only → assert rule layer and credential layer separately.
- Project/local `allow` expected to beat a managed deny → it cannot; edit the managed file.
- `bypassPermissions`/`auto` in a project file → ignored there; use user/managed settings or `--permission-mode` (better: don't).
- Broken settings file drops your rules (interactive: Settings Error dialog; `-p`: notice on stderr, run carries on without that file) → `claude doctor`, `/status` after each change.
- Two managed sources, one ignored (`first-wins`; `/status` names the skipped source, v2.1.242+) → `managedSourcesBehavior: "merge"` (v2.1.242+).
- Write tools still visible to the lead (only `Bash`/`WebFetch` removed; `dontAsk` denies `Write`) → in production remove `Write`, `Edit`, `NotebookEdit` by bare name.
- OPA `{}` with HTTP 200 read as allow → allow only on `"result": true`.
- Nested `act` actors used for access control → top-level claims and current actor only.
- Tool uses its own broad credential for a weak caller → check caller scope, or exchange its token.
- Handle possession treated as authentication → key by `<user_id>:<handle>` from the verified token.
- Long-lived agent token, no revocation → short `exp`, "not before" time, `AWSRevokeOlderSessions`, `vault lease revoke`.
- Escalating by editing the everyday policy → separate named break-glass path, alert on use.
- Shared container with default settings loading → per-tenant options above.

## Numbers and limits (source: lesson and resources.md)

- Order: deny, then ask, then allow; first match wins; no exceptions inside a deny (`Bash(aws *)` blocks `Bash(aws s3 ls)`). (permissions docs)
- Six SDK evaluation steps. (sdk-permissions)
- Version gates: v2.1.302 (no mode set starts in `default`), v2.1.267 (subagent never takes `bypassPermissions`), v2.1.219 / Python SDK 0.2.127 (depth, concurrency, spend caps), v2.1.63 (`Task` renamed `Agent`). Set the mode explicitly.
- Caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` default 3; `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` default 20; `max_budget_usd` (can overshoot by one response). (resources.md section 1, fact 26)
- What you see at a cap: `Concurrent subagent limit reached` (concurrency); `Budget limit reached` with result subtype `error_max_budget_usd` (budget); `max_turns` gives result subtype `error_max_turns`. At the spawn-depth limit there is no refusal text: Claude Code leaves a bottom-layer subagent unable to spawn, so it does the delegated work itself (depth `1` stops your subagents spawning their own). `max_budget_usd` and `max_turns` have no default stated. (lesson section 6; resources.md fact 26)
- Python deny result: `PermissionResultDeny(behavior="deny", message: str = "", interrupt: bool = False)`; `message` explains the denial, `interrupt=True` interrupts the run. (resources.md fact 18)
- `claude-agent-sdk` 0.2.189 on 2026-11-25, Python 3.10+. (PyPI, via resources.md)
- MCP spec 2026-07-28: 401 = auth required/invalid token; 403 = insufficient scope; 400 = malformed; scope step-up retried "no more than a few times".
- Run the proof several times: one model pass is weak evidence. A passing test is evidence, not a guarantee.

## Limits, alternatives and trade-offs (lesson section 7)

Limits:
- A Bash pattern is a speed bump, not a wall: matched "as written" (`/bin/rm` not matched by `Bash(rm *)`; `git -C . push` not matched by `Bash(git push *)`). No shell needed: remove `Bash` by bare name.
- File deny rules (`Edit(//secrets/**)`) stop Claude's file tools and Bash `tee` / `>`, not every program a script runs. OS enforcement = sandboxing (10.5).
- `can_use_tool` is silently skipped for auto-approved calls (`allowed_tools`, allow rules, `acceptEdits`, `bypassPermissions`). Use a `PreToolUse` hook.
- No exceptions inside a deny: order deny, ask, allow; first match wins.
- `dontAsk` blocks more than expected, including your own `ask` rules. Human approval needs another design (10.6).
- Behaviour depends on version; check pip for the current SDK version.
- A passing test is evidence, not a guarantee.
- Identity limits: no built-in per-agent identity; MCP authorization is optional (cannot assume a server checks anything); a proxy allowlist is not safe alone ("the agent can send data to any allowed domain"); `ANTHROPIC_BASE_URL` covers sampling requests only; mounted files (`.env`, `~/.aws/credentials`, `~/.git-credentials`, `~/.kube/config`, `*.pem`) can leak credentials; the SDK runs no interactive OAuth flow (server shows `needs-auth` or `failed`, run continues without its tools).

Alternatives (trade-off):

| Option | Trade-off |
|---|---|
| Per-agent `tools` + `dontAsk` | Too tight and the agent cannot finish its job. |
| Bare-name deny | You lose every use of the tool. |
| Scoped deny, e.g. `Bash(rm *)` | Matches text as written; can be sidestepped. |
| `PreToolUse` hook | You write and maintain code (topic 4.4). |
| `can_use_tool` callback | Only reached when flow falls through to a prompt. |
| Parameter deny, e.g. `Agent(model:opus)` | Does not work on a tool's main content field. |
| Sandboxing | More setup (10.5). |
| Prompt or `CLAUDE.md` line | Not enforced; never a control on its own. |

When not to use it:
- Tool permissions as the only layer for something that must not leak or break: add sandboxing and downstream authorization.
- `bypassPermissions` for this redesign (team advice).
- Splitting one agent into several only to shrink tool lists (our judgement).
- Cutting so far the agent fails its job; keep the allowed-side test.
- Per-agent identity for a single-agent, single-user prototype with no real downstream credentials: use dummy tokens (team judgement).
- A policy engine or token exchange for a small system: per-agent `tools` plus a deny list is enough (our judgement). Calling OPA/Cedar from a `PreToolUse` hook is our design; no page links them.
- Limits of the new material: a token proves which agent called, not that the model was not manipulated; delegation is only as good as the authorization server (`may_act` is checked there); no agent-specific JIT or break-glass feature was found; managed settings do not replace sandboxing (10.5). Not verified: OPA/Cedar install, OPA negated-test form, `act` JSON shape, managed-settings keys beyond those quoted.

## Interview one-liners

1. **How do you apply least privilege to a lead plus three workers?** Written table of agent/tool/why/what it touches; explicit `tools` per worker; no open-ended tools like Bash; `dontAsk` plus allow list; main session not in a looser mode.
2. **Allow list vs restriction?** `allowed_tools` only auto-approves; `disallowed_tools` blocks; the allow list becomes a boundary only with `dontAsk`.
3. **What happens on a denied call?** Hooks, deny, ask, mode, allow, `can_use_tool`; deny holds even in `bypassPermissions`; the model gets a rejection and may try another route.
4. **Prove a worker cannot modify a file?** Canary file, ask every route, assert it is unchanged, record the attempt, also assert an allowed call succeeds, repeat runs. It is evidence, not an OS boundary.
5. **Are Bash patterns a safe boundary?** No, they match "as written" (`/bin/rm` slips through): remove Bash, add sandboxing (10.5), hooks, downstream authorization.
6. **Per-agent identity?** One token, one MCP server entry, one log name per agent; minimal scopes; ideally a proxy keeps the secret out of the agent; the SDK has no built-in identity object.
7. **Rule denies it, so why test the token scope?** The rule is agent-side; the credential is what the service accepts. Test each alone (rule: no write seen; credential: 403 `insufficient_scope`), plus audit and allowed-side checks.

8. **Which access-control model for agents?** Flat rules are what Claude Code gives; `tools` per subagent is role-style; a hook reading tool input is attribute-style; a relationship table is ReBAC-style; a narrow handle is capability-style (our mapping). Pick the simplest that works.
9. **How do you stop a developer loosening a deny?** Managed settings (highest level), `allowManagedPermissionRulesOnly`, `disableBypassPermissionsMode`; verify with `/status` and `claude doctor`.
10. **Confused deputy in agents?** A weak worker coerces a strong tool using its own credential; fix by checking caller scope per call or exchanging the caller's token (RFC 8693, delegation, log subject and actor).

## Links

- Settings precedence (Essential): https://code.claude.com/docs/en/settings
- Managed settings (Essential): https://code.claude.com/docs/en/managed-settings.md
- Hosting the Agent SDK (Essential): https://code.claude.com/docs/en/agent-sdk/hosting
- RFC 8693 (Essential): https://www.rfc-editor.org/rfc/rfc8693
- AWS confused deputy (Essential): https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
- OPA policy language / Cedar syntax (Optional): https://www.openpolicyagent.org/docs/policy-language , https://docs.cedarpolicy.com/policies/syntax-policy.html

- Agent SDK: Configure permissions (Essential): https://code.claude.com/docs/en/agent-sdk/permissions
- Subagents in the SDK (Essential): https://code.claude.com/docs/en/agent-sdk/subagents
- OWASP LLM06:2025 Excessive Agency (Essential): https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
