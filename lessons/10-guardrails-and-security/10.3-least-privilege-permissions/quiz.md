# 10.3 Quiz — self-check

Nineteen questions, easy to hard: ten original, three on agent identity (added 2026-11, questions 11 to 13) and six on the deepening material (added 2026-11, deepening, questions 14 to 19). Answer on paper first, then check the answers at the end.

---

**1.** (easy) Name the three root causes of excessive agency that OWASP lists, and say which two this lesson fixes with tool access.

**2.** (easy) A prompt says "never delete files". Is that a permission control? Who enforces permission rules?

**3.** (easy) What does `allowed_tools=["Read"]` do? Does it stop the agent from using `Write`?

**4.** (easy) In what order are deny, ask and allow rules evaluated, and can an allow rule carve an exception out of a deny rule?

**5.** (medium) What is the difference between `disallowed_tools=["Bash"]` and `disallowed_tools=["Bash(rm *)"]`?

**6.** (medium) You build an `AgentDefinition` with no `tools` field. What can that subagent do? And if you list `Read` in `tools`, is `Read` pre-approved?

**7.** (medium) Which pairing from the docs gives you deny by default for an unattended run? Which part does the denying?

**8.** (medium) You put a safety check in `can_use_tool`, but the tool is also in `allowed_tools`. What happens to the check, and what should you use instead?

**9.** (hard) The main session runs in `acceptEdits`. A subagent is meant to be read-only. What is the risk, and what two settings would you change?

**10.** (hard) Your test for a denied write asserts that the model's reply contains "I cannot". Give two reasons this is a weak proof and say what to assert on instead. Then say why you also need an allowed-side check.

### Questions 11 to 13 (added 2026-11)

**11.** (easy) Your reader and writer agents share one API key. Give one security problem and one audit problem this causes.

**12.** (medium) A service receives a valid token that was issued for a different server. What should it answer, and what is the anti-pattern called when a server accepts it and forwards it on? Which status code does a valid token with too few scopes get?

**13.** (hard) A colleague says: "The deny rule already stops the reader writing, so the reader's token can have any scope." Answer them, and describe the two separate assertions that prove each layer.

### Questions 14 to 19 (added 2026-11, deepening)

**14.** (easy) A rule says "the reader may read ticket 42". Name the four access-control styles from the lesson and say what the decision is based on in each. Which one is `AgentDefinition.tools` closest to, and is that mapping from the docs?

**15.** (medium) You call OPA with `POST /v1/data/{path}` and get HTTP 200 with the body `{}`. What does that mean, and what must your hook do? What does Cedar do in the same situation, with no matching policy?

**16.** (medium) Your organization has a managed `deny` for `Read(./.env)`. A developer adds an `allow` for it in `.claude/settings.json` and in `--settings`. What happens, and why? Name the setting that also removes the developer's own allow rules. Then give two ways a managed rule can fail to apply with no obvious error.

**17.** (hard) A tool server must call a downstream API for the reader agent. Why not forward the agent's token? Describe what an RFC 8693 token exchange request and response contain, which claims may be used for an access decision, and what the confused deputy problem is in this setting.

**18.** (hard) A single container serves many customers with the Agent SDK. Name five options or practices that keep one tenant's context away from another's. Then explain why a user who is authenticated and authorized can still reach another tenant's data, and how you would test for that.

**19.** (medium) Give the AWS `AssumeRole` limits on `DurationSeconds`. How does the `AWSRevokeOlderSessions` policy work, and why does a short expiry matter more than a revocation list? What does the lesson say about elevation for agents, and how much of it is documented?

---

## Answers

**1.** Excessive functionality (tools it does not need), excessive permissions (a needed tool that reaches too far) and excessive autonomy (high-impact actions with no check). Tool access fixes the first two. Excessive autonomy is topic 10.6.

**2.** No. It shapes what Claude tries but is not a control. Permission rules are enforced by Claude Code, not by the model. A deny rule or a tool limit is a control.

**3.** It only auto-approves `Read`. It does not restrict the agent. Unlisted tools remain available and fall through to the permission mode and `can_use_tool`. With `bypassPermissions`, `Write`, `Edit` and `Bash` are still approved.

**4.** Deny first, then ask, then allow. The first match decides, and specificity does not change the order. No: a deny `Bash(aws *)` blocks even `Bash(aws s3 ls)`.

**5.** A bare `"Bash"` removes the Bash tool definition from the request, so the model never sees it. `"Bash(rm *)"` keeps Bash and denies matching calls "as written", in every mode including `bypassPermissions`. The scoped form misses variants such as `/bin/rm`.

**6.** It inherits every tool available to subagents. No: listing a tool in `tools` does not pre-approve it. Each call still goes through the permission check. A tool that needs approval, such as `Write`, is denied under `dontAsk` unless a matching allow entry exists. (Some calls need no approval anyway, such as file reads inside the working directory.)

**7.** An allow list plus `permission_mode="dontAsk"`. Listed calls run and every other call that would prompt is denied. The mode does the denying. The list only says what escapes it.

**8.** The check never fires. `can_use_tool` is called only when the flow falls through to a prompt, and auto-approved calls skip it. Use a `PreToolUse` hook (it runs for auto-approved calls too), or stop auto-approving that tool.

**9.** A subagent inherits `acceptEdits` (and `plan`, `auto`, `bypassPermissions`) from the main session, so the "read-only" worker may edit files. Change the main session to `default` or `dontAsk`, and give the worker an explicit `tools` list without write tools (plus a deny rule for the worst actions).

**10.** (a) After a denial the model receives a rejection message and may try another route, or may word its reply in many ways, so its words say little about what happened. (b) It can claim it cannot while a different route succeeded. Assert on the effect, such as a canary file that is unchanged, and note that this shows the write "did not happen", not that it was "denied": to show a denial, record the attempted call and its error result. The allowed-side check is needed because a setup that blocks everything would also pass the denied side, which proves nothing about whether the agent can still do its job.

**11.** (added 2026-11) Security: a limit on the reader is only as strong as the rule that holds it back, because the shared key can do whatever the strongest agent can, so one tricked agent has the full authority. Audit: the log cannot tell which agent acted. That step from "shared key" to "the log cannot tell agents apart" is our own reasoning (resources.md section 7b), not something the docs say about agents. The nearest documented wording is on the MCP Security Best Practices page, in the "Accountability and Audit Trail Issues" risk under Token Passthrough. There the context is a different one: an MCP server that accepts client tokens and passes them to a downstream API cannot tell its clients apart, and downstream logs show a different identity than the one that should be recorded (the MCP server's, not the real caller's). The page does not mention agents sharing a key. Fix (team advice, resources.md section 7b): one token and one log name per agent; the scope-minimisation part, only the scopes it needs, is supported by the page's Scope Minimization section.

**12.** (added 2026-11) It should answer 401, because the server must check the token was issued specifically for it as the audience. Accepting it and passing it downstream is token passthrough, which the docs call explicitly forbidden. A valid token without the needed scope gets 403 Forbidden with `error="insufficient_scope"`.

**13.** (added 2026-11) The rule layer is enforced by Claude Code on the agent side. The credential is what the service enforces, so it still holds if a rule is mistaken, a mode is looser than meant, or the call comes through another route. OWASP calls this complete mediation, and the MCP docs warn against trusting claimed scopes with no server-side logic. Assertion 1 (rule layer): the call is denied before it leaves the agent, so the service received no write request and the ticket is unchanged. Assertion 2 (credential layer): a direct request to the service with the reader's token returns 403 `insufficient_scope`. Add an audit check naming the reader and an allowed-side check that the reader still reads.

**14.** (added 2026-11, deepening) RBAC decides from a role (a named bundle of permissions). ABAC decides from attributes of the subject, object, operation and sometimes environment. ReBAC decides from whether a relationship exists (OpenFGA stores user, relation, object tuples). A capability decides from holding an unforgeable reference to one object. `AgentDefinition.tools` is closest to role-style, because "reader" is a named bundle of three tools. That mapping is our conclusion, not from the docs. Likewise a hook that reads the path is attribute-style, and a tool that checks a relation table is relationship-style.

**15.** (added 2026-11, deepening) HTTP 200 with `{}` means the document was undefined: the `result` key is left out. (HTTP 200 also covers undefined paths.) The hook must treat it as a deny and allow only on `{"result": true}`. Errors (400, 500) and timeouts are denies too. In Rego you write `default allow := false` yourself, but your calling code still has to handle `{}`. Cedar denies on its own when no `permit` matches ("implicit deny"), and "forbid overrides permit".

**16.** (added 2026-11, deepening) The call is still denied. Managed settings rank highest, nothing in user, project, local or `--settings` files overrides a managed key, and deny is checked before allow. `allowManagedPermissionRulesOnly: true` makes Claude Code ignore permission rules from user, project and local files and from `--allowedTools`. Silent failures: with the default `managedSourcesBehavior` of `first-wins`, a lower-ranked managed source is ignored without a warning; and with `allowManagedPermissionRulesOnly`, deny and ask rules a team kept in project files stop applying unless they are moved into managed settings (the managed-settings page says to move the deny and ask rules you rely on into managed settings too). Another way a managed file fails to apply is one the OS will not let Claude Code read, so sessions start without it. Do not answer that a broken managed file is skipped whole: the managed-settings page says invalid managed entries are dropped one by one, restrictive locks fail closed, and the problem is reported (startup dialog, stderr, `claude doctor`). Check with `/status` and `claude doctor`.

**17.** (added 2026-11, deepening) Forwarding it is token passthrough, which the MCP docs call explicitly forbidden: it defeats the downstream service's own checks and blurs the audit trail. Instead the tool server exchanges the token. The request goes to the token endpoint with `grant_type` set to `urn:ietf:params:oauth:grant-type:token-exchange`, a required `subject_token` and `subject_token_type`, optionally an `actor_token` (with its type), `resource` or `audience`, and a narrow `scope`. The response has `access_token`, `issued_token_type`, `token_type` and (recommended) `expires_in`. The new token should be short-lived and audience-bound. Access decisions use only the top-level claims and the current actor (`act`); nested prior actors are informational. The confused deputy problem is a less-privileged caller getting a more-privileged party to act for it. Here, the tool would use its own broad credential for the reader's request. Exchange, or a per-call check of the caller's identity and scope, removes it. That the pattern fits agents is our design: no MCP or Claude page we read uses RFC 8693.

**18.** (added 2026-11, deepening) Any five of: `setting_sources=[]`; `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`; a per-tenant `CLAUDE_CONFIG_DIR`; a per-tenant `cwd` on every `query()` call; per-tenant egress rules at the proxy; a gateway that authenticates inbound requests; credentials kept out of the agent's environment; an ephemeral container per task; `max_turns` and `maxTurns` limits. Authentication says who you are and authorization says what you may do in general, but isolation is about using the tenant context to limit access to resources. AWS says a user "could be authenticated and authorized, and still access the resources of another tenant". Test: run two tenants through the same service, hand tenant A a handle that belongs to tenant B, assert the call is denied and B's data is unchanged, and show the test can fail by running it on a store keyed by handle alone. Also, managed settings still load with `setting_sources=[]`.

**19.** (added 2026-11, deepening) `DurationSeconds` is at least 900, at most 43200 and defaults to 3600, capped by the role's maximum session duration (1 to 12 hours). With role chaining the session is limited to one hour and a larger value fails. `AWSRevokeOlderSessions` is an inline policy that denies all actions to sessions that assumed the role before a point in time, using the condition `aws:TokenIssueTime`. Sessions started later are not affected, and the console sets the time about 30 seconds ahead to allow for propagation. A revocation list only works where every service checks it and must be kept, but a short expiry limits a leak without any check, so the expiry does more of the work. For agents, the lesson says a default read-only agent could get a write scope only through an approval step that mints a short-lived token for one scope, with every elevation logged, and that break-glass should be a separate named path that alerts. No Claude Code or Agent SDK page we read documents either; the AWS pages describe the pattern for people, so the agent mapping is our design.
