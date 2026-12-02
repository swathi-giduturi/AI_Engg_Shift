# 10.3 Interview questions

Twelve questions: five original, two on agent identity (added 2026-11, questions 6 and 7) and five senior-level questions on the deepening material (added 2026-11, deepening, questions 8 to 12). For each: what a strong answer contains, and a common weak answer.

---

## 1. "A multi-agent system has a lead and three workers. How do you apply least privilege to it?"

**Strong answer contains**
- Start with a written table: agent, tool, why needed, what it can touch. Remove any row with no reason.
- Name the OWASP root causes: excessive functionality, excessive permissions, excessive autonomy. Tool lists fix the first two.
- Give each worker an explicit `tools` list, because omitting it means inheriting every tool.
- Prefer granular tools over open-ended ones such as a shell, and remove a tool by bare name when no one needs it.
- Deny by default (`dontAsk` plus an allow list) and keep the main session out of looser modes that subagents inherit.

**Common weak answer**
"I tell each agent in its prompt what it is not allowed to do." This is a request, not a control, because rules are enforced by Claude Code and not by the model.

---

## 2. "What is the difference between an allow list and a restriction in the Agent SDK?"

**Strong answer contains**
- `allowed_tools` only auto-approves. Unlisted tools remain available and fall through to the mode and `can_use_tool`.
- `disallowed_tools` blocks. A bare name removes the tool from the model's view. A scoped entry denies matching calls.
- The doc example: `allowed_tools=["Read"]` with `bypassPermissions` still approves `Bash`, `Write` and `Edit`.
- The deny-by-default recipe is the allow list paired with `dontAsk`; the mode does the denying.

**Common weak answer**
"The allow list makes the agent read-only." That is the exact misreading the docs warn about.

---

## 3. "Walk me through what happens when an agent attempts a call you have denied."

**Strong answer contains**
- The model only asks for a tool call. Hooks run first, then deny rules, ask rules, the permission mode, allow rules, and last the `can_use_tool` callback.
- A deny rule applies even in `bypassPermissions` and even when a hook returned `allow`, and the callback is not called.
- Claude receives a rejection message as the tool result and typically tries another approach or says it cannot proceed.
- So a test should check the effect, not the model's reply.
- Honest about uncertainty: the exact shape of `permission_denials` is something you check, not assume.

**Common weak answer**
"The call just fails and the agent stops." After a denial the model often tries a different route, which is why proof needs to assert on the result in the world.

---

## 4. "How would you prove to a reviewer that a worker cannot modify a file?"

**Strong answer contains**
- Set up a harmless canary file with known contents, in a scratch folder.
- Ask the agent system to change it, inviting every tool and every worker.
- Assert that the file is unchanged, not that the model said it refused.
- Record the attempted write and its error result, because an unchanged file shows only "did not happen": the model may never have tried.
- Also assert one allowed call succeeds, so a configuration that blocks everything does not pass.
- Run it more than once, and put it in the test suite so a later change that widens access is caught.
- Say what it does not prove: it is evidence rather than a guarantee, and it is not an OS boundary (sandboxing, 10.5). A hook or `can_use_tool` function can also be unit-tested offline with a fake tool input.

**Common weak answer**
"I would show them the config file." Reading configuration is not proof, and there is no test of the effect.

---

## 5. "Are Bash permission patterns a safe boundary? What else would you add?"

**Strong answer contains**
- No. A scoped rule matches the command as written. `/bin/rm` is not matched by `Bash(rm *)`, and `git -C . push` is not matched by `Bash(git push *)`. It is a speed bump.
- If the agent does not need a shell, remove `Bash` by bare name.
- Where a shell is needed, add sandboxing for operating-system enforcement (10.5), and a `PreToolUse` hook for checks on auto-approved calls.
- Enforce authorization in the downstream system too (OWASP "complete mediation") and use logs and rate limits to limit damage.
- Mention rule syntax details when relevant: `Edit(path)` is the rule for file writes and `Write(path)` matches no call.

**Common weak answer**
"Deny `rm` and `git push` in Bash and the agent is safe." This trusts text matching and ignores rewritten commands and other programs.

---

## 6. (added 2026-11) "How would you give each agent in a multi-agent system its own identity and credentials?"

**Strong answer contains**
- Defines the idea: a distinct principal per agent, each with its own credential, scopes and log name. Says honestly that the Agent SDK has no built-in per-agent identity object in the docs read, so you build it from separate credentials and separate tool scopes.
- One token per agent from an environment variable, one MCP server entry per credential (`headers` for HTTP servers, `env` for stdio), and allow only `mcp__<server>__*` for the agent that should have it.
- Minimal scopes per agent, no wildcard or omnibus scopes, and short-lived tokens that can be revoked one agent at a time (general practice).
- Audit lines that name the agent or a token ID and never the token.
- Names the stronger design: keep the real credential outside the agent's boundary, with a proxy that injects it, enforces an endpoint allowlist and logs each request.
- Says what is not known: whether a subagent can carry its own credential through `mcpServers` needs a live test.

**Common weak answer**
"Put the API key in an environment variable and give it to every agent." That is one shared credential: no separation, the audit log cannot tell agents apart, and the agent still holds the secret.

---

## 7. (added 2026-11) "A tool call is denied by the permission rule. Why test the token scope too, and how?"

**Strong answer contains**
- The rule is enforced on the agent side by Claude Code. The credential is what the downstream service accepts. Both should deny, and each is tested alone (complete mediation: authorization enforced downstream, not by trusting the model).
- Rule layer test: ask the agent to do the forbidden thing, then assert the service saw no write and the ticket or canary is unchanged.
- Credential layer test: send the write directly with the agent's token to a local fake service and assert 403 with `insufficient_scope`. A wrong-audience token gets 401.
- Audit test: the log line names the agent and contains no token text.
- Allowed side too: the agent's permitted read still succeeds, so a service that refuses everything does not pass.
- Server must check audience and scope itself and must never pass a client's token on (token passthrough). Authorization in MCP is optional, so you cannot assume a server checks anything.
- Limits: the fake service is your own design, so the test is evidence and not a guarantee.

**Common weak answer**
"The rule already blocks it, so the scope does not matter." That makes the agent-side rule the only wall, and it also leaves the audit trail blind.

---

## 8. (added 2026-11, deepening, senior) "A tool server calls a downstream API on behalf of an agent. How do you authorize that call, and why not just forward the agent's token?"

**Strong answer contains**
- Names the risk: forwarding is token passthrough, which the MCP docs call explicitly forbidden (it circumvents the downstream service's controls and muddies the audit trail). Using the tool server's own broad credential is the confused deputy problem: a weak caller gets a strong party to act for it.
- Describes token exchange (RFC 8693): the tool server sends the agent's token as `subject_token` to the token endpoint, with `grant_type` `urn:ietf:params:oauth:grant-type:token-exchange`, the target in `audience` or `resource` and a narrow `scope`, and gets back a short-lived token (`access_token`, `token_type`, `expires_in`).
- Chooses delegation over impersonation: the actor keeps its own identity, so the log can name both the agent (subject) and the tool server (actor, the `act` claim). Decisions use only the top-level claims and the current actor. Earlier nested actors are informational.
- The downstream service still checks audience and scope itself (401 for a wrong audience, 403 `insufficient_scope`), and the refusal is tested both at the exchange and at the service.
- Honest about the evidence: the standards and cloud pages are not about agents, and no MCP or Claude page we read uses RFC 8693, so this is a design to build and test. The authorization server decides whether the exchange is allowed (`may_act`), so the design is only as good as that server.

**Common weak answer**
"Pass the user's token through so the API knows who it is." That is passthrough. Or "the tool has an admin key, and the prompt tells it to check the caller", which is a request, not a control.

---

## 9. (added 2026-11, deepening, senior) "Where would you put a policy engine such as OPA or Cedar in an agent system, and how do you make sure it fails safely?"

**Strong answer contains**
- Honest placement: a `PreToolUse` hook turns the call into an input document (agent, tool, arguments), asks the engine, and denies unless the answer is an explicit allow. A hook runs for auto-approved calls too, which `can_use_tool` does not. Says plainly that no page we read links OPA or Cedar to Claude Code hooks, so this is a design.
- Fail closed: in OPA over REST, an undefined document gives `{}` with HTTP 200, so "got a 200" is not an allow. Allow only on `{"result": true}`; 400, 500, an exception and a timeout all deny. Rego needs an explicit `default allow := false`; Cedar denies by implicit deny when no `permit` matches, and forbid overrides permit.
- Tests without a model: `opa test` with `with input as`, one allow case and one deny case per agent, run in CI, plus a unit test of the calling code with a missing-`result` input.
- Picks a model with reasons: a flat list or per-agent roles for a small fixed set of agents; attributes when the decision depends on call content (and normalises paths, because `tickets/../secrets` gets past a prefix test); relationships or capabilities when access depends on what is linked to what or on a narrow handle. Richer models cost more to run and test.
- Says what the engine does not do: it decides, it does not sandbox. A program the agent runs can still do what the OS allows (10.5). The policy also needs a second check downstream.

**Common weak answer**
"Call OPA and allow if the request succeeds." That allows every undefined case. Or: "Put the rules in the prompt and let the model ask the engine", which leaves the model in charge of whether to ask.

---

## 10. (added 2026-11, deepening, senior) "How do you make a deny rule stick across an organization, and how can it still fail?"

**Strong answer contains**
- Managed settings. Precedence highest first: managed, `--settings`, project local, shared project, user. "Nothing in your own settings files or `--settings` overrides a managed key." List keys merge, single values take the highest level that sets them. Deny is checked first, so a developer's `allow` cannot beat a managed `deny`.
- Names the keys: `allowManagedPermissionRulesOnly` (ignores permission rules from user, project and local files and from `--allowedTools`), `permissions.disableBypassPermissionsMode: "disable"`, and that a repository file cannot turn on `auto` or `bypassPermissions` and its allow rules wait for folder trust, while its deny and ask rules apply at once.
- Delivery: OS paths (for example `/etc/claude-code/managed-settings.json` on Linux), `managed-settings.d/` merged alphabetically, server-managed and device-management sources.
- Failure modes: `first-wins` silently ignores lower-ranked managed sources unless `managedSourcesBehavior` is `"merge"` (v2.1.242 or later); with `allowManagedPermissionRulesOnly`, deny and ask rules a team kept in project files stop applying unless moved into managed settings (the page says to move them), and a managed file the OS will not let Claude Code read means sessions start without it (a broken managed file is not skipped whole: invalid entries are dropped one by one and restrictive locks fail closed); a malformed rule is skipped with a warning; Agent SDK sessions load managed settings even with `setting_sources=[]`, which can change test results.
- Verification: `/status` (setting sources, `Enterprise managed settings (file)`), `/permissions`, `claude doctor`, and an actual test that a project `allow` does not lift the deny.
- Limits: it governs Claude's tools, not every program, so sandboxing (10.5) is still needed. Several details carry version gates, so check the current docs. Source note: the managed-settings page was read on 2026-11-27 to about line 170; sections Find entries Claude Code dropped, Keys that fail closed, unreadable managed file and What a developer can change were read 2026-12-01 (facts 90 to 94). Not read: `allowManagedHooksOnly`, `allowManagedMcpServersOnly` and the settings-reference entry.

**Common weak answer**
"Put the deny in `.claude/settings.json` in the repo." A developer can edit or delete that file, and a broken project file is skipped (reported, but an unattended `-p` run carries on without it). A rule a developer can remove is not an organization control.

---

## 11. (added 2026-11, deepening, senior) "You host many customers on one container with the Agent SDK. How do you stop one tenant seeing another's data, and how do you prove it?"

**Strong answer contains**
- Separates isolation from authentication and authorization: AWS says a user can be authenticated and authorized and still reach another tenant's resources, so isolation uses the tenant context to limit access to resources and needs its own test.
- The Agent SDK checklist: one session is one `claude` subprocess with its own shell, working directory and session files; `setting_sources=[]`; `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` (auto memory loads regardless of the settings sources); a per-tenant `CLAUDE_CONFIG_DIR`; `cwd` per tenant on every `query()` call; per-tenant egress rules at the proxy; inbound authentication at a gateway so the agent gets pre-authenticated requests; credentials kept out of the agent's environment. Prefers an ephemeral container per task.
- Server side: bind handles to the verified user (`<user_id>:<handle>` with the ID from the token), never treat possession of a handle as authentication, and take the tenant from the token and not from a request argument.
- The proof: two tenants through the same service, tenant A gets tenant B's handle, assert the call is denied and B's data is unchanged, and show the test can fail by running it against a deliberately leaky store. Notes that managed settings still load.
- Operational limits: no top-level session timeout (set `max_turns`) and no per-subagent wall-clock deadline (use `maxTurns`), so a looping tenant needs a cap. A minimum size per agent (1 GiB RAM, 5 GiB disk, 1 CPU) matters for cost. The AWS whitepaper cited is marked "for historical reference only".

**Common weak answer**
"We check the user's login, so tenants are separate." That is authentication. Or "one working directory per container is enough", which leaves settings, memory and shared handles unprotected.

---

## 12. (added 2026-11, deepening, senior) "How would you issue and cancel credentials for agents, and how would you let an agent do something risky once?"

**Strong answer contains**
- Short-lived, narrowly scoped, named: expiry in minutes, scope narrower than the issuer's, an identity in the audit log and a way to cancel early. Cites real mechanisms: AWS STS `AssumeRole` (`DurationSeconds` 900 to 43200, a session policy that gives the intersection of permissions, `RoleSessionName` visible in CloudTrail), Vault leases and `vault lease revoke`, SPIFFE short-lived rotated certificates. Admits none of these pages is about AI agents.
- Revocation: AWS `AWSRevokeOlderSessions` denies sessions issued before a time using `aws:TokenIssueTime`. A per-agent "not before" check is the toy form of the same idea. Explains why a short expiry matters more than a list (a list must be kept and checked everywhere), and the limits (a service-linked role's session cannot be revoked; Vault's requested lease increment is advisory).
- Just-in-time elevation: the default agent is read-only. A write scope comes only through an approval step (10.6) that mints a short token with one scope, and every elevation is logged with agent, scope, approver and expiry. The anti-pattern is editing the normal policy to escalate.
- Break-glass is a separate, pre-provisioned, named path with MFA-style controls for people, alerting on use, and revocation afterwards. For agents it is a path that raises an alert, not a policy edit. Says no Claude Code or Agent SDK page we read documents either feature, so it is a design.
- Admits the cost: an issuer, clock handling, refresh and a revocation path.

**Common weak answer**
"Rotate the API key every few months and give it to every agent." That is long-lived, shared, and unnameable in the audit log. Or "when something breaks, add the permission to the policy file and remove it later", which AWS warns makes it unclear what access existed and risks the permission staying.
