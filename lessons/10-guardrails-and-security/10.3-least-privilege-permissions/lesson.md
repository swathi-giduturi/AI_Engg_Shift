# 10.3 Permission models and least-privilege tool access

**Outcome:** you can redesign a multi-agent system's tool access so each agent has the minimum, and prove a denied call is denied.

**Maturity:** the principle is **Established**: least privilege, deny by default, and OWASP naming "Excessive Agency" as a top LLM risk. Claude Code's deny / ask / allow rules and its permission modes are also **Established**. The Agent SDK details are **Emerging**: the docs cite many version gates (v2.1.267, v2.1.302 and others), and the `auto` mode, its classifier and the per-subagent mode inheritance rules change often. Check versions before you rely on exact behaviour. (Maturity as stated in this topic's `resources.md`.)

**Maturity of the identity material (added 2026-11):** the principles (keep credentials away from the agent, least-privilege scopes, tokens bound to one server, a named identity in the audit log) are **Established**, as is the OAuth 2.1 audience and scope behaviour. Anything specific to agents is **Emerging**: the MCP authorization spec used here is dated 2026-07-28, treats Client ID Metadata Documents as new, calls Dynamic Client Registration deprecated, and says authorization is OPTIONAL. The Agent SDK pages we read have no built-in per-agent identity object, so per-agent identity here is something you build. That conclusion is ours. (Maturity as stated in `resources.md`, section 6.)

**Maturity of the deepening material (added 2026-11, deepening):** RBAC, ABAC, RFC 8693 token exchange, the confused deputy problem, short-lived credentials, session revocation, just-in-time elevation and break-glass are **Established** (standards and long-lived vendor documentation). OPA and Cedar are **Established** as policy engines for ordinary software. Using them to authorize an agent's tool calls is **Emerging**: no page we read describes that use, so that part is our design. The Claude Code managed-settings details are **Emerging**: they carry many version gates (v2.1.242 to v2.1.319) and the merge rules changed recently. (Maturity as stated in `resources.md`, section 6.)

**Cost note:** running an agent calls a model, so it uses Anthropic API credit. The amount is small for short runs. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

---

## 1. Why this matters

**In the job description**

- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." This lesson covers the first and the last items for a system with more than one agent.
- **P4** — "Background in application security, secure coding, or sandboxing for autonomous systems." Deciding who may do what, and testing that the decision holds, is ordinary application security applied to agents.

**In real systems**

In topic 10.1 you wrote a threat model and made one attack work. One of the threats there was an agent with too much authority. OWASP calls this **Excessive Agency** (LLM06:2025). It is the vulnerability that enables damaging actions in response to unexpected, ambiguous or manipulated model output. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

The point is simple. You cannot guarantee what a model will ask for. You can control what it is able to do. If an agent does not hold a tool, no injected instruction can make it use that tool.

A multi-agent system makes this more important. Each worker agent is one more place where a tool could be misused. In the Agent SDK, a worker that you give no tool list inherits every tool available to subagents. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) So the default is the opposite of least privilege, and you have to design the limits yourself.

Later topics build on this one: 10.5 (sandboxing), 10.6 (human approval), Lab 10 (hardening the Lab 6 agent) and 12.1 (the design of Project 3).

### Agent identity and credentials (added 2026-11)

A tool rule says what an agent may call. It does not say what the other end will accept. If every agent in your system uses one shared key, a limit on the reader agent is only as strong as the rule that holds it back. The audit log also cannot tell which agent acted. This part of the lesson adds the second layer: a separate identity and credential for each agent. It serves R5 (least-privilege tool access and audit logging) and P4 (application security for autonomous systems). The MCP Security Best Practices page lists an "Accountability and Audit Trail Issues" risk. It sits under the Token Passthrough section, which is about a server that accepts tokens issued for someone else. In that setting the server cannot tell clients apart, and downstream logs show a different identity (the MCP server's, not the client's). ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices)) The page says nothing about agents sharing one key. Applying the same audit worry to agents that share one key is our own reasoning (`resources.md`, section 7b): if every agent presents the same credential, the service cannot tell the agents apart either.

### Beyond tool rules: models, policy engines, delegation, isolation (added 2026-11, deepening)

Tool rules are one access-control model: a flat list of allowed and denied tools. Real systems also use roles, attributes, relationships and capabilities, and they put the decision in a policy engine that is separate from the agent. This part of the lesson teaches those ideas because the job description asks for "permission models" (R5) and for application security of autonomous systems (P4). Concretely, it covers:

- how an agent's token is exchanged for a narrower one when a tool calls a downstream API (RFC 8693),
- how the confused deputy problem shows up when a weak agent talks to a strong tool,
- how short-lived credentials are issued and revoked,
- how a multi-tenant host keeps one customer's context away from another's,
- how an organization locks rules with managed settings so a developer cannot remove them.

Where a page we read does not describe the use for agents, the lesson says so and marks the link to agents as our own design.

---

## 2. Prerequisites

You need two earlier topics.

- **10.1 Threat model for agents.** You must be able to say what prompt injection is and what "too much authority" means. 10.1 calls it Excessive Agency and names the same three root causes used in 3.2 below. 10.1 also uses the term **blast radius** (how much damage one failure can cause), and so does this lesson. This lesson is one of the defences against that threat. Lab Step 10 optionally reruns your 10.1 attack.
- **3.4 Settings, permission modes and permission rules.** You must know the rule format `Tool` and `Tool(specifier)`, the three lists (allow, ask, deny), the deny-first order, and the permission modes, especially `default`, `dontAsk` and `bypassPermissions`. In 3.4 these are Concepts D, E and I, and the five-level precedence is Concept C. 3.4 calls a path-start such as `//path` an anchor, and this lesson uses the same `//path` form.

Also used, from earlier topics: the Agent SDK `query()` call (6.1), subagents (4.3), hooks (4.4), MCP (5.2), the lead-and-workers pattern (6.6) and the tool-use loop (2.2). `query()` is the SDK function that runs an agent and streams its messages. `ClaudeAgentOptions` is the object that holds its settings (tools, mode, subagents). The code target is the Lab 6 agent, which is built on the Agent SDK in Python.

**For the identity material (added 2026-11):** you should also know what an MCP server is and how an agent connects to one (5.2). The MCP authorization page in `resources.md` lists topic 5.6 as its prerequisite. Reading the spec sections on tokens and scopes needs only the plain-English definitions given in section 3 below. No new package is needed: it is the same `claude-agent-sdk` install. For practice, use dummy tokens and a local fake server, so no external account is needed. (This setup is our design.)

**For the deepening material (added 2026-11, deepening):** from 3.4 you also need to know that settings live in files (`.claude/settings.json` and others) and that `/permissions` lists the live rules. This lesson adds where those files rank. You need only the plain-English definitions in section 3 for the access-control models, OAuth tokens and policy languages. To try the policy examples you would install the Open Policy Agent (OPA) command-line tool. We did not read an install page for it, so check its documentation for the install step.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Least privilege

**Least privilege** means each part of a system gets the smallest set of abilities that still lets it do its job, and nothing more. For an agent, the abilities are its tools and what those tools can reach.

The amount of harm one compromised agent can do is limited by what it holds. A worker that can only read ticket files cannot delete a database, however it is tricked.

### 3.2 The three root causes of excessive agency

OWASP names three root causes. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

| Root cause | Plain meaning | The question to ask |
|---|---|---|
| Excessive functionality | The agent has tools it does not need. | Does this agent need this tool at all? |
| Excessive permissions | A tool it does need can reach more than it should. | What can this tool touch? |
| Excessive autonomy | High-impact actions run with no check. | Who confirms this before it happens? |

This lesson deals with the first two. Topic 10.6 (human approval) deals with the third.

OWASP also lists prevention strategies. These are the ones this lesson applies. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

- **"Minimize extensions"** — give fewer tools. ("Extension" is OWASP's word for a tool or plugin.)
- **"Minimize extension functionality"** — make each tool do less.
- **"Avoid open-ended extensions"** — prefer granular tools over general ones such as shell access.
- **"Minimize extension permissions"** — limit what each tool can reach.
- **"Complete mediation"** — enforce authorization in the downstream system, not by trusting the model's judgment.

The list also includes "Execute extensions in user's context", "Require user approval" and "Sanitise LLM inputs and outputs". Logging, monitoring and rate limiting do not prevent excessive agency, but they can limit the damage. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))

### 3.3 Who enforces the rule

A **permission model** is the set of rules that decides whether a tool call may run, plus the thing that enforces them.

The enforcer matters most. Permission rules are enforced by Claude Code, not by the model. Instructions in a prompt or in `CLAUDE.md` shape what Claude tries to do, but they do not change the rules. ([permissions](https://code.claude.com/docs/en/permissions))

So a sentence such as "never delete files" in a worker's prompt is not a control. It is a request. A deny rule is a control.

### 3.4 Two words that sound alike: auto-approve and restrict

This is the idea most people get wrong, so read it slowly.

The Agent SDK has two options with similar names.

- `allowed_tools` **auto-approves** the listed tools. That means they run without asking. It does **not** restrict Claude to those tools. Unlisted tools remain available. They fall through to the permission mode and to the `can_use_tool` callback (your own function that the SDK can ask for a decision). ([python](https://code.claude.com/docs/en/agent-sdk/python), [sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `disallowed_tools` **blocks**. Use it to deny. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

A sharp example from the docs: with `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`, the tools `Bash`, `Write` and `Edit` are still approved. The allow list did not constrain anything. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### 3.5 Two kinds of deny

`disallowed_tools` accepts the same rule format you learned in 3.4. The two forms act differently. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

| Entry | Effect |
|---|---|
| `"Bash"` (bare name) | Removes the Bash tool definition from the request. The model never sees the tool. |
| `"Bash(rm *)"` (scoped) | Keeps Bash and denies matching calls "as written", in every mode, including `bypassPermissions`. |
| `"*"` | Matches every tool. |
| `"mcp__*"` | Matches every MCP tool (tools from external servers, topic 5.2). |

"As written" is a warning. The command `/bin/rm` is not matched by `Bash(rm *)` and falls through. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### 3.6 Deny by default with `dontAsk`

**Deny by default** means anything you did not explicitly allow is refused.

The docs give a locked-down recipe for runs with no person at the keyboard: pair an allow list with the `dontAsk` mode. Listed calls run. Every other call that would prompt is denied. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

In this recipe the allow list does behave like a boundary, but only because of the mode. The mode does the denying. The list only says what escapes it.

One more detail. Calls that need no approval in `default` mode run under `dontAsk` whether or not you list them. The docs name read-only Bash commands, tools like `Agent` that do not ask before running, and file reads inside your working directories. A tool that does need approval, such as `Write`, `Edit` or a non-read-only Bash command, is denied unless an allow rule, hook or callback approves it. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

`dontAsk` is strict in a few extra ways. It denies some calls even when an allow rule matches, including `AskUserQuestion`, custom tools set to `always_ask`, reads from network paths, and recognised critical-path `rm` / `rmdir` removals. Your own `ask` rules are also denied in this mode. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [permission-modes](https://code.claude.com/docs/en/permission-modes))

### 3.7 Tool limits for a subagent

A **subagent** is a worker agent that a lead agent starts for one job (topics 4.3 and 6.6). In the SDK you describe it with `AgentDefinition`. Two of its fields control tools. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

- `tools` — an array of allowed tool names. This one **is** a restriction: it is the set the subagent has. If you omit it, the subagent inherits every tool available to subagents.
- `disallowedTools` — removes tools from the set. It accepts MCP patterns such as `mcp__server`, `mcp__server__*` and `mcp__*`. In Python this field name keeps its camelCase spelling.

One catch: listing a tool in `tools` does not pre-approve it. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) The tool exists for the subagent, but each call still goes through the permission check.

A subagent receives its own system prompt, the prompt string the lead passed to the `Agent` tool, and its tool definitions. It does not receive the parent's conversation history or tool results. Only its final message returns to the parent. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) This is useful for least privilege: a worker whose job is to produce text does not need a write tool, because its final message already carries the text back.

### 3.8 Mode inheritance

A subagent can pick up a looser mode than you intended. If the main session runs in `plan`, `acceptEdits`, `auto` or `bypassPermissions`, the subagent inherits that mode. Inheriting `bypassPermissions` grants full autonomous access. Under a `default` or `dontAsk` main session, the subagent runs in the mode you set for it, and Claude Code never applies a `"bypassPermissions"` value on a subagent (this needs v2.1.267 or later). ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

So the mode of the main session is part of every worker's permissions.

### 3.9 Proof

**Proof** here means an automated test that attempts the forbidden action and checks that it did not happen. Reading the configuration is not proof. This is our advice, not a statement from the docs.

A simple way is a **canary file**: a harmless file with known contents. You ask the agent to change it, then check that it is unchanged.

### 3.10 Agent identity (added 2026-11)

An **agent identity** is a distinct principal for each agent (for example lead, researcher, writer). Each has its own credential, its own scopes and its own name in the log. A **principal** is the "who" that a system recognises when it decides to allow or refuse a request. A **credential** is a secret, such as a token or key, that proves the principal's identity to a service.

This definition is our framing. The docs we read do not define "agent identity". They also show no built-in per-agent identity object in the Agent SDK. So you build identity from two things you already have: separate credentials and separate tool scopes. (`resources.md`, sections 6 and 7b.)

### 3.11 Two layers: the rule and the credential (added 2026-11)

- The **permission rule** (sections 3.3 to 3.8) says what the agent may call. Claude Code enforces it.
- The **credential** says what the downstream service will accept. The service enforces it.

A denied call should fail in both places, and you should test both. This is OWASP's "complete mediation": enforce authorization downstream, not by trusting the model's judgment. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)) The MCP docs make the same point about scopes. A token that merely claims a scope is not enough. The server needs its own authorization logic. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

### 3.12 Keep the credential away from the agent (added 2026-11)

Terms first. A **proxy** is a program that sits between the agent and a service and forwards requests. A **security boundary** is the line around what the agent can reach.

The Agent SDK secure-deployment guide says sensitive resources such as credentials can be placed outside the boundary that holds the agent. Its example is a proxy outside the agent's environment that injects the key into requests. Then "the agent can make API calls, but it never sees the credential itself." ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) The guide's least-privilege table says "Inject via proxy rather than exposing directly" for credentials. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

It calls this "the proxy pattern" and "the recommended approach". Its four stated benefits are: the agent never sees the credentials, the proxy can enforce an allowlist of endpoints, the proxy can log every request for audit, and credentials live in one secure place instead of being given to each agent. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

For services other than the model API (git, databases, internal APIs) the guide offers two routes. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

- **Custom tools:** an MCP server or custom tool that talks to a service outside the agent's boundary. "The agent only sees the tool interface, not the underlying credentials."
- **Traffic forwarding:** a TLS-terminating proxy outside the container, with its CA certificate in the agent's trust store. (TLS is the encryption on HTTPS. A TLS-terminating proxy decrypts the traffic so it can read it. "TLS interception" and "CONNECT tunnel" are explained in the glossary at the start of 3.14.)

### 3.13 Credentials in an MCP server config (added 2026-11)

When you cannot keep the credential outside, the Agent SDK passes it in the MCP server's config. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

- stdio servers (a server started as a local process) use the `env` field, for example `"env": {"API_KEY": os.environ["API_KEY"]}`.
- HTTP and SSE servers (remote servers) use `headers`, for example `{"Authorization": f"Bearer {os.environ['API_TOKEN']}"}`.
- In `.mcp.json`, `${API_KEY}` and `${API_TOKEN}` expand environment variables at run time, so the secret is not written in the file.

The SDK "doesn't open a browser or run an interactive OAuth flow". If a server asks for authorization and no token is present, its status is `needs-auth` or `failed`, and the run continues without that server's tools. You finish the OAuth flow in your own application and pass the access token in `headers`. The init message reports each server's status as `"pending"`, `"connected"`, `"failed"`, `"needs-auth"` or `"disabled"`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

MCP tool names look like `mcp__<server-name>__<tool-name>`. `allowed_tools=["mcp__github__*"]` allows a whole server and `"mcp__db__query"` allows one tool. The page says to prefer `allowedTools` over permission modes for MCP access, because `bypassPermissions` auto-approves MCP tools but is "broader than necessary". `acceptEdits` does not auto-approve MCP tools. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

The MCP page also shows power being limited at the tool. In its DBHub example, `readonly = true` makes DBHub reject `INSERT`, `UPDATE`, `DELETE` and DDL "even if the agent emits a write". `dsn = "${DATABASE_URL}"` keeps the connection string out of the file. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

### 3.14 Tokens, audience and scope (added 2026-11)

**Glossary for 3.14 to 3.17 (added 2026-11, deepening).** These one-line meanings are in our own words, to help you read. They are not quotes from the sources, and each is used first in this section or a later one.

- **Resource server:** the server that holds something protected and checks tokens before it answers. In MCP, a protected MCP server plays this role.
- **Resource owner:** the party the protected thing belongs to, on whose behalf a client acts.
- **Authorization server:** the server that issues tokens.
- **Token endpoint:** the web address on the authorization server where a client sends a request to get a token. 3.17 sends a token-exchange request there.
- **Client ID Metadata Document:** a way for a client to name itself by using an HTTPS URL as its `client_id` (the spec lists it as the SHOULD-support option, described later in this section).
- **CONNECT tunnel:** what a proxy sees for an HTTPS request: a tunnel it passes bytes through, without reading what is inside.
- **TLS interception:** a proxy that decrypts HTTPS traffic so it can read or change it. It needs its own certificate trusted by the client (3.12, traffic forwarding).

Short definitions. **OAuth 2.1** is a standard way to issue tokens. An **access token** is a credential that a service accepts for a limited purpose. A **scope** is a named permission inside a token, such as `files:write`. An **audience** is the one server the token was issued for.

The MCP authorization spec (version 2026-07-28) says the following. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))

- A protected MCP server is an OAuth 2.1 resource server. An MCP client is an OAuth 2.1 client acting for a resource owner. An authorization server issues tokens.
- Authorization is OPTIONAL. HTTP-based transports SHOULD follow the spec. STDIO transports SHOULD NOT, and "instead retrieve credentials from the environment".
- Clients MUST send the RFC 8707 `resource` parameter in authorization and token requests. It names the MCP server by its canonical URI, such as `https://mcp.example.com`.
- Servers MUST check that a token "was issued specifically for them as the intended audience". Invalid or expired tokens MUST get HTTP 401. "MCP servers MUST NOT accept or transit any other tokens."
- Clients MUST NOT send a server any token except one issued by that server's authorization server.
- Servers SHOULD include a `scope` parameter in the `WWW-Authenticate` header, following least privilege (the spec's 401 example shows one, and its 403 example also carries `scope`). Clients SHOULD ask only for the scopes they need.
- A token with too few scopes gets `403 Forbidden` with `error="insufficient_scope"`. Error table: 401 means authorization required or token invalid; 403 means invalid scopes or insufficient permissions; 400 means a malformed request.
- Clients retry a scope step-up "no more than a few times", then treat the failure as permanent.

**Token passthrough** is the anti-pattern where a server accepts a client's token without checking it was issued to that server, then hands it to a downstream API. The docs call it "explicitly forbidden". The named risks are: security control circumvention, audit trail problems, trust boundary problems and future compatibility. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

Scope design: start with a minimal scope (the page's example is `mcp:tools-basic`), raise it only through targeted `scope="..."` challenges, and log each elevation with correlation IDs. Common mistakes it lists: publishing all scopes in `scopes_supported`, using omnibus scopes (`*`, `all`, `full-access`), and trusting claimed scopes with no server-side authorization logic. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

One more fact on client identity. A client MUST get a client ID through Client ID Metadata Documents, pre-registration or Dynamic Client Registration. Client ID Metadata Documents (the client uses an HTTPS URL as its `client_id`) are the SHOULD-support option. Dynamic Client Registration is "deprecated and retained for backwards compatibility". Clients acting on their own behalf are called `client_credentials` clients. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))

### 3.15 Access-control models: RBAC, ABAC, ReBAC, capabilities (added 2026-11, deepening)

An **access-control model** is a way of deciding who may do what. The deny/allow rules of 3.4 are one simple model. Four others are in wide use. Each answers the question "what is the decision based on?" differently.

**RBAC, role-based access control.** Decision based on a role. NIST describes it this way: "Each user is assigned one or more roles, and each role is assigned one or more privileges". NIST says it has "become the predominant model for advanced access control", and that it was adopted as American National Standard 359-2004 and revised as INCITS 359-2012. ([NIST RBAC](https://csrc.nist.gov/projects/role-based-access-control)) The NIST page we read does not describe the standard's parts (core, hierarchical, separation of duty), so this lesson does not either.

**ABAC, attribute-based access control.** Decision based on attributes. NIST SP 800-162 says authorization to perform a set of operations is determined by evaluating attributes of the subject, the object, the requested operations and, in some cases, environment conditions, against policies, rules or relationships. ([NIST SP 800-162](https://csrc.nist.gov/pubs/sp/800/162/upd2/final)) An attribute is a named fact, such as "the agent's name" or "the ticket's tenant".

**ReBAC, relationship-based access control.** Decision based on whether a relationship exists between a user and an object. OpenFGA stores relationships as tuples of "user", "relation" and "object", for example `{"user": "user:anne", "relation": "editor", "object": "document:new-roadmap"}`. Its check call "responds with { "allowed": true } if a relationship exists". Relations can imply others: when the model says so, an editor also passes a `viewer` check. ([OpenFGA concepts](https://openfga.dev/docs/concepts)) The page does not define the word ReBAC, and says OpenFGA's model syntax "closely follows the original syntax in the Zanzibar Paper". We use ReBAC here only for this tuple-and-check pattern.

**Capabilities.** Decision based on holding a reference. The object-capability model says: "A capability describes a transferable right to perform one (or more) operations on a given object." Objects interact only through references, and the model relies on "not being able to forge references". The article says the model's advantages "correspond to security goals such as least privilege and privilege separation". ([Object-capability model, Wikipedia, a community source](https://en.wikipedia.org/wiki/Object-capability_model)) That page does not explain ambient authority or the confused deputy, so we claim nothing about them from it.

**How they map to what you already use.** This mapping is our conclusion, not from the docs.

| Model | Decision is based on | Where you can see it in an agent system |
|---|---|---|
| Flat rule list | The tool name and specifier | Claude Code allow, ask and deny rules |
| RBAC (role-style) | A named bundle of permissions | `AgentDefinition.tools`: "reader" is a role with three tools |
| ABAC (attribute-style) | Facts about the call | A hook or `can_use_tool` function that reads the tool input (the path, the tenant ID) |
| ReBAC (relationship-style) | A stored relation | A tool that checks a table "this agent may touch this ticket" |
| Capability-style | Holding an unforgeable handle | A tool that receives a handle or token that works for one resource only |

One example in all four styles. The rule is "the reader may read ticket 42". As a role: the reader role has `Read`. As an attribute rule: allow when `tool == "Read"` and `path` starts with `tickets/`. As a relationship: the tuple `reader`, `can_read`, `ticket:42` exists. As a capability: the reader is handed a handle that can read ticket 42 and nothing else.

### 3.16 Policy as code: OPA/Rego and Cedar (added 2026-11, deepening)

A **policy engine** is a program that takes a request and a set of policies and returns a decision. **Policy as code** means the policies are written in a language, kept in files, reviewed and tested like code. Two engines are named here.

**Open Policy Agent (OPA) and its language Rego.**

- Default deny is written by you: `default allow := false`. The page says: "The default value is used when all the rules sharing the same name are undefined." Without the default line, "the `allow` document would be undefined for the same input." ([OPA policy language](https://www.openpolicyagent.org/docs/policy-language))
- A rule body is an AND: "OPA searches for variable bindings that make all of the expressions true." ([OPA policy language](https://www.openpolicyagent.org/docs/policy-language))
- `input` is the document you supply at query time, the details of the request. Over the REST API you send `POST /v1/data/{path}` with a body `{"input": {...}}`. A true decision returns `{"result": true}`. If the document is undefined, the `result` key is left out and the body is `{}` with HTTP 200. HTTP 200 also covers undefined paths. 400 means malformed input and 500 a server error. ([OPA REST API](https://www.openpolicyagent.org/docs/rest-api))
- On the command line, `opa eval <query>` takes `-d/--data` (policy or data files, repeatable), `-i/--input` (an input file) and `--format` (`json`, `values`, `bindings`, `pretty`, `source`, `raw`, `discard`). `opa test <path>` runs rules whose names start with `test_`, skips rules starting with `todo_`, and has flags `-v`, `-r/--run`, `-w/--watch` and `--bench`. The docs' test example is `test_post_allowed if { allow with input as {"path": ["users"], "method": "POST"} }`. ([OPA CLI](https://www.openpolicyagent.org/docs/cli))

**Cedar.**

- A Cedar policy has four elements: effect, scope, conditions and annotations. The effect `permit` gives Allow and `forbid` gives Deny. The scope names principal, action and resource ("Inclusion of these elements is mandatory"). Conditions are `when` (must be true) and `unless` (must be false). Annotations are optional and do not affect evaluation. ([Cedar policy syntax](https://docs.cedarpolicy.com/policies/syntax-policy.html))
- Evaluation: with no matching `permit`, the request is denied ("implicit deny"). "Forbid overrides permit": one explicit Deny beats any Allow. ([Cedar policy syntax](https://docs.cedarpolicy.com/policies/syntax-policy.html))
- Terms: a principal is a verified user or device making a request; an action; a resource; a context holds transient details such as an IP address or whether MFA (multi-factor authentication, a second proof of identity) was used; an entity is any of principal, action or resource. ([Cedar terminology](https://docs.cedarpolicy.com/overview/terminology.html))

**The one difference that bites.** Cedar denies by itself when nothing permits. In Rego you must write the `default` line, and even then the REST API gives `{}` with HTTP 200 when a document is undefined. So any code that calls OPA must treat a missing `result` as a deny. This is our reading of the two pages.

**How this fits an agent (our design, not from any page).** A `PreToolUse` hook turns the tool call into an input document such as `{agent, tool, args}`, asks the engine, and denies unless the answer is an explicit allow. Any error or timeout is also a deny. We did not check whether OPA or Cedar can be called directly from a Claude Code hook, and no page we read links them. The next best thing you can test without a model is the policy itself, with `opa test`.

### 3.17 Delegated authority: on-behalf-of and RFC 8693 token exchange (added 2026-11, deepening)

Sometimes an agent's tool must call another service for someone. **Delegated authority** means one party (the actor) acts for another (the subject). **Token exchange** is the OAuth way to trade one token for another. RFC 8693 defines it. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693))

The request goes to the token endpoint:

- `grant_type` = `urn:ietf:params:oauth:grant-type:token-exchange` (REQUIRED).
- `subject_token` (REQUIRED): the party on whose behalf the request is made. `subject_token_type` (REQUIRED).
- Optional: `actor_token` (the acting party). `actor_token_type` is REQUIRED if `actor_token` is present and MUST NOT be sent otherwise.
- Optional: `resource` (absolute URI of the target service), `audience` (logical name of the target), `scope` (space-delimited), `requested_token_type`.

The response has `access_token` (REQUIRED; the name is historical, it need not be an OAuth access token), `issued_token_type` (REQUIRED), `token_type` (REQUIRED, such as `Bearer`, or `N_A` if not applicable), `expires_in` (RECOMMENDED), `scope` (REQUIRED only if different from the requested scope) and `refresh_token` (OPTIONAL). ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693))

Two ways to act for someone. In **impersonation** the actor gets all of the subject's rights in a defined context and cannot be told apart from the subject there. In **delegation** the actor keeps its own separate identity and acts as an agent for the subject, so actions are understood to be taken by the actor representing the subject. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693)) For agents, delegation is the better fit because the log can name both parties. That conclusion is ours.

Two claims record this:

- `act` marks that delegation happened and names the current actor (a JSON object of identity claims). Nested `act` claims record earlier actors, the least recent most deeply nested. In section 4.1 the RFC says the token consumer MUST only consider the token's top-level claims and the party named as current actor by `act`, and that nested prior actors are informational only and not for access control decisions. (This is our paraphrase of the RFC, not its exact sentence.)
- `may_act` states that one party is authorized to become the actor for the token's subject. An authorization server can check it when it decides whether to allow a requested delegation or impersonation. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693))

The RFC's example (section 2.3, as our fetch tool summarised it): a resource server sends its own access token as `subject_token` to get a new token for a backend API, with `resource` set to that backend. The response is a new Bearer token with `expires_in` 60. We did not copy the exact JSON, and we did not copy the JSON shape of `act`.

**How this fits an agent (our design).** The tool server does not forward the agent's token. The MCP security page calls token passthrough "explicitly forbidden" (see 3.14). Instead it exchanges the agent's token for a short-lived token for the downstream API, with `audience` or `resource` set to that API and a narrow `scope`. It logs both the subject and the actor. Because only top-level claims and the current actor count for decisions, never rely on earlier nested actors for access control. We did not find any MCP or Claude page that uses RFC 8693, so treat this as a design you would build, not a feature you switch on.

### 3.18 The confused deputy problem (added 2026-11, deepening)

**Glossary for 3.18 to 3.20 (added 2026-11, deepening).** These AWS and identity terms appear in the next three sections. The one-line meanings are in our own words, to help you read. They are not quotes. For the exact behaviour, read the cited pages.

- **Role (AWS):** an identity that a caller can assume to get a set of permissions for a while, instead of holding those permissions all the time.
- **Trust policy:** the rule attached to a role that says who may assume it. The `ExternalId` condition in 3.18 is added here.
- **ARN:** the unique name AWS gives a resource, such as a role. The page notes that a role ARN "isn't a secret".
- **CloudTrail:** the AWS log where role use is recorded. 3.19 and 3.20 say `AssumeRole` calls and the `RoleSessionName` show up there.
- **Session token:** the third item in the temporary credentials that `AssumeRole` returns, after the access key ID and the secret access key (3.19).
- **IdP (identity provider):** the service that signs people in. 3.20 lists a compromised IdP as a reason a break-glass path may be needed.
- **MFA:** multi-factor authentication, a second proof of identity. 3.20 says break-glass accounts require it.
- **X.509 certificate and JWT:** two forms an SVID can take in SPIFFE (3.19). The SPIFFE page advises X.509 "whenever possible" because tokens are vulnerable to replay.

AWS defines it: "The confused deputy problem is a security issue where an entity that doesn't have permission to perform an action can coerce a more-privileged entity to perform the action." ([AWS IAM confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

The deputy is the strong party that is fooled. In an agent system the shape is easy to see (our example): a low-privilege worker asks a high-privilege lead or tool to do something, and the tool uses its own broad credential. The worker never held the right, but the action happens anyway. The fix is to make the tool check the caller's identity and scope on each call, or use a credential scoped to the caller (token exchange, 3.17), not its own.

Three named fixes from the sources:

- **Cross-account (AWS).** The third party generates a unique `ExternalId` for each customer. It is controlled by the third party, not the customer. The customer adds a condition to the role's trust policy: `"Condition": {"StringEquals": {"sts:ExternalId": "12345"}}` with `"Action": "sts:AssumeRole"`. If another customer supplies your role ARN, they cannot control the external ID the third party sends, so `AssumeRole` fails. The page notes the role ARN "isn't a secret". ([AWS IAM confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))
- **Cross-service (AWS).** Use the global condition keys `aws:SourceArn` (a specific resource), `aws:SourceAccount` (an account), `aws:SourceOrgID` (an organization) and `aws:SourceOrgPaths` (an organization path) in resource policies wherever an AWS service principal is granted access. ([AWS IAM confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))
- **MCP proxy servers.** The problem is possible when the proxy uses a static client ID with a third-party authorization server, allows dynamic client registration, the third party sets a consent cookie, and the proxy lacks per-client consent. The mitigation: the proxy MUST keep a per-user registry of approved `client_id` values and check it before the third-party flow; use exact string matching on `redirect_uri`; and validate a single-use, short-lived `state` that is set only after consent is approved. Cookies MUST use the `__Host-` prefix with `Secure`, `HttpOnly` and `SameSite=Lax`. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

A related MCP trap is **state handle hijacking**. MCP is stateless, so a server that needs state mints a handle and returns it as a tool argument. Servers "MUST NOT treat possession of a state handle as authentication". They SHOULD bind handles server-side to the authenticated user, for example by keying stored state as `<user_id>:<handle>`, with the user ID taken from the verified token and not supplied by the client. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices)) Note the contrast with capability-style design in 3.15: a handle that works for anyone who holds it is a capability. MCP says that is not enough here, so tie it to the verified user.

### 3.19 Short-lived identity, rotation and revocation (added 2026-11, deepening)

A **short-lived credential** expires on its own after minutes or hours. If it leaks, the damage window is small. **Rotation** means replacing a credential on a schedule. **Revocation** means cancelling one before it expires. Four documented examples show the mechanics. None of the pages we read describes issuing short-lived credentials to an AI agent specifically, so the application to agents is our conclusion.

**AWS STS `AssumeRole`.** ([AssumeRole API](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html))

- It returns temporary credentials (access key ID, secret access key, session token) with an `Expiration`.
- `DurationSeconds`: minimum 900, maximum 43200, default 3600, capped by the role's maximum session duration (1 to 12 hours). With role chaining the session is limited to one hour and a larger value fails.
- A **session policy** scopes a session down. Pass `Policy` (inline JSON) and/or `PolicyArns.member.N` (up to 10 managed ARNs). The combined plaintext cannot exceed 2,048 characters. "The resulting session's permissions are the intersection of the role's identity-based policy and the session policies." A session policy cannot grant more than the role allows. If the session token gets too big you see the error `PackedPolicyTooLarge`.
- Identity in audit logs: `RoleSessionName` (required, 2 to 64 characters) is part of the assumed-role ARN and is visible in CloudTrail. `SourceIdentity` persists across chained role sessions and can be required with the `sts:SourceIdentity` condition key. Session tags (up to 50) can be made transitive with `TransitiveTagKeys`.

**AWS session revocation.** "Revoke active sessions" attaches an inline policy named `AWSRevokeOlderSessions`. It denies all actions to sessions that assumed the role before a point in time. The console sets that time about 30 seconds into the future to allow for propagation. Sessions started later are not affected. It uses the condition key `aws:TokenIssueTime`. You need `PutRolePolicy`. You cannot revoke the session of a service-linked role. The AWS CLI caches credentials, so delete `~/.aws/cli/cache` to force a refresh. ([AWS revoke sessions](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html)) The policy itself is reference code J in `resources.md`: a Deny on action `*` and resource `*` with `"Condition": {"DateLessThan": {"aws:TokenIssueTime": "2014-05-07T23:47:00Z"}}`.

**HashiCorp Vault leases.** Reading a dynamic secret returns a `lease_id`. The lease has a TTL (`lease_duration`, in seconds). Consumers must renew it or request a new secret. "The requested increment is completely advisory." `vault lease revoke <lease_id>` "invalidates that secret immediately and prevents any further renewals". Lease IDs start with the request path, so `vault lease revoke -prefix aws/` revokes a whole tree. The page did not cover maximum TTL. ([Vault leases](https://developer.hashicorp.com/vault/docs/concepts/lease))

**SPIFFE workload identity.** A SPIFFE ID is a URI of the form `spiffe://<trust domain>/<workload identifier>`. An SVID proves it, as an X.509 certificate or a JWT. The page advises X.509-SVIDs "whenever possible" because tokens are vulnerable to replay. The Workload API hands a workload its ID, a short-lived key and certificate, and a trust bundle, and "all private keys (and corresponding certificates) are short lived, rotated frequently and automatically." The page did not describe SPIRE or attestation. ([SPIFFE concepts](https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/))

**The pattern in all four:** a short expiry, a scope narrower than the issuer's, a name in the audit log, and a way to cancel early. Part 7 of section 5 builds a toy version.

### 3.20 Just-in-time elevation and break-glass (added 2026-11, deepening)

**Just-in-time (JIT) elevation** means an identity holds low privilege by default and gets a higher one only for a short time, after a request. AWS recommends "reducing or eliminating reliance on long-lived credentials wherever possible, in favor of temporary credentials and just-in-time privilege escalation mechanisms". The flow: a user requests elevation to a higher role, an approver is asked, and if approved the user gets temporary credentials. After they expire "the user must submit a new elevation request." AWS says to use STS and session policies to scope the access. The anti-pattern it names: "Manipulating IAM permissions directly when providing just-in-time privilege elevation." ([AWS SEC10-BP05](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html))

**Break-glass** is emergency access for when the normal route is down. AWS says it is needed when federated identity is unavailable (a compromised identity provider, broken federation, a DDoS). Controls it names:

- dedicated, pre-provisioned accounts in a separate security account, with the fewest privileges;
- one named account per responder, not shared;
- MFA required;
- no access keys if the playbook needs only the console;
- the accounts can only assume incident-response roles elsewhere, and those roles' trust policy requires MFA;
- clear names, for example `<USER_ID>-BREAK-GLASS` and `BREAK-GLASS-ROLE`;
- log `AssumeRole` in CloudTrail and alert on it (the page gives a CloudWatch metric filter on `$.eventName = "AssumeRole"`);
- revoke extra access immediately after the incident, and review in joiner-mover-leaver processes.

It warns that temporarily adding IAM policies to escalate "makes it unclear what access users had during the incident, and risks the escalated privileges not being revoked." ([AWS SEC10-BP05](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html))

**What we could not find for agents.** No Claude Code or Agent SDK page we read documents a JIT elevation or break-glass feature for agents. What follows is our design. The default agent has read-only tools. A write tool is exposed only after an approval step (topic 10.6) that mints a token with a short expiry and one scope. Every elevation is logged with the agent name, scope, approver and expiry. Break-glass for an agent system is a separate, named path that raises an alert, not an edit to the normal rule file. AWS makes the same point about editing policies.

### 3.21 Multi-tenant isolation (added 2026-11, deepening)

A **tenant** is one customer of a shared service. **Tenant isolation** keeps one tenant's data and context away from another's. AWS says it "is separate from general security mechanisms": "A user could be authenticated and authorized, and still access the resources of another tenant." Isolation "focuses exclusively on using tenant context to limit access to resources". Dedicated stacks plus network policy suit silo designs, and pooled resources need fine-grained policies. The AWS page is marked "for historical reference only". ([AWS tenant isolation](https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/tenant-isolation.html))

For the Agent SDK, the hosting guide says: ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

- One session maps to one `claude` CLI subprocess. It owns a shell, a working directory and session files on disk.
- By default all subprocesses inherit the app's working directory. In a shared container the default reads of settings and `CLAUDE.md` "can leak one tenant's context into another tenant's session".
- The multi-tenant checklist: `setting_sources=[]` (Python) or `settingSources: []` (TypeScript); `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env` (auto memory loads regardless of `settingSources`); a per-tenant `CLAUDE_CONFIG_DIR`; pass `cwd` per tenant on every `query()` call; "If you pass a `SessionStore`, give each tenant its own storage location, such as a separate key prefix in your adapter"; per-tenant egress rules at the proxy.
- In TypeScript `env` replaces the subprocess environment, so spread `...process.env`. In Python `env` is merged on top of the inherited environment.
- Auth: put inbound authentication at a gateway in front of the agent container ("The agent should receive pre-authenticated requests"). Keep tool credentials out of the agent environment and route outbound calls through a proxy that adds the credential. For the model key, "the subprocess reads `ANTHROPIC_API_KEY` from its environment. Supply it from your secret manager, or set `ANTHROPIC_BASE_URL` to route model calls through a proxy that injects the key outside the container."
- Patterns: an ephemeral container per task, destroyed afterwards. For a multi-agent container, give each agent its own working directory and isolate settings loading.
- Limits: there is no top-level session timeout (set `max_turns`). There is no per-subagent wall-clock deadline: cap it with `maxTurns` in `AgentDefinition`. `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is a stall watchdog, not a total deadline. The minimum starting size is 1 GiB RAM, 5 GiB disk and 1 CPU per agent.

Part 9 of section 5 shows the per-tenant options in code. Not read: the AWS silo, pool and bridge models, row-level security and per-tenant IAM.

### 3.22 Managed settings: hierarchy and precedence (added 2026-11, deepening)

**Managed settings** are settings an organization delivers to a machine so that users cannot override them. This is how a team makes a deny rule stick. ([settings](https://code.claude.com/docs/en/settings), [managed settings](https://code.claude.com/docs/en/managed-settings.md))

**Precedence, highest first** (settings page):

1. Managed settings
2. Command line (`--settings`)
3. Project local (`.claude/settings.local.json`)
4. Shared project (`.claude/settings.json`)
5. User (`~/.claude/settings.json`)

"Nothing in your own settings files or `--settings` overrides a managed key". Environment variables are not a level. They are decided per key pair. ([settings](https://code.claude.com/docs/en/settings))

**Lists merge, single values do not.** "When you set the same list key, such as `permissions.allow`, in more than one file, Claude Code combines the lists instead of picking one." A single value takes the highest level that sets it. One exception: `allowManagedPermissionRulesOnly` makes Claude Code ignore all permission rules (allow, ask and deny) from user, project and local files and from `--allowedTools`. The page advises: "With allowManagedPermissionRulesOnly, move the deny and ask rules you rely on into managed settings too". So a project `deny` stops working under this key unless you copy it into the managed file. ([managed settings](https://code.claude.com/docs/en/managed-settings.md)) An allow rule saved by "Yes, and don't ask again" in the local file does not outrank an `ask` rule from a project or managed file. ([settings](https://code.claude.com/docs/en/settings), [managed settings](https://code.claude.com/docs/en/managed-settings.md))

**Where the managed file lives:**

| System | Path or place |
|---|---|
| macOS | `/Library/Application Support/ClaudeCode/managed-settings.json` (configuration profile domain `com.anthropic.claudecode`) |
| Linux and WSL | `/etc/claude-code/managed-settings.json` |
| Windows | `C:\Program Files\ClaudeCode\managed-settings.json` (the older `C:\ProgramData\ClaudeCode\managed-settings.json` is not read) |
| Windows registry | value `Settings` under `HKLM\SOFTWARE\Policies\ClaudeCode` (HKCU also exists, user-writable, lowest rank) |

Server-managed settings are fetched at startup and polled hourly. MDM (mobile device management) is checked every 30 minutes. Files are reloaded on change. These intervals come from the page's delivery table and were not tested. `/status` shows `Enterprise managed settings (file)` when the file applied. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))

**Several managed sources on one machine.** `managedSourcesBehavior` is `"first-wins"` (the default: the highest-ranked source that delivers at least one policy key is used and the others are ignored, except a short list of keys that Claude Code reads from every admin source (list not read here; the page's examples are `sandbox.network.allowManagedDomainsOnly` and `sandbox.filesystem.allowManagedReadPathsOnly`, where a `true` in any admin source turns the lock on); Claude Code shows no warning for the sources it skips, but `/status` names the source it used and the ones it skipped, in a `Skipped sources` line (Claude Code v2.1.242 or later)) or `"merge"` (needs v2.1.242 or later: lists union, locks take the strictest value). Rank order: remote server-managed or gateway, then MDM or OS policy (plist or HKLM), then managed files, then HKCU. Inside the file source, `managed-settings.d/*.json` merge alphabetically after `managed-settings.json`. Lists combine with duplicates removed and a single value is replaced by the later file. Name files `10-telemetry.json`, `20-security.json` to control the order. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))

**A stricter lower-level value still wins.** For these keys a `true` set below the managed level is kept: `permissions.blockReadsOutsideWorkingDirectories` (from any scope, v2.1.257 or later), `permissions.blockWritesOutsideWorkingDirectories` (from any scope, v2.1.314 or later), `permissions.denyInsteadOfPrompting` (only from `~/.claude/settings.json` or `--settings`, v2.1.319 or later), `isolatePeerMachines`, `disableClaudeAiConnectors` and others. ([settings](https://code.claude.com/docs/en/settings))

**What a repository file cannot turn on.** `permissions.defaultMode` values `auto` and `bypassPermissions` "don't take effect from project or local settings". Set them in user or managed settings, or use `--permission-mode`. (Before v2.1.257, `bypassPermissions` took effect from any file.) Project `permissions.allow` rules and `permissions.additionalDirectories` apply only after the teammate trusts the folder. "`deny` and `ask` rules apply right away." So a cloned repo can tighten your rules at once but cannot loosen them until you trust it. ([settings](https://code.claude.com/docs/en/settings))

**Verifying what is live.** `/status` lists `Setting sources` (the files loaded, not which file supplied each key). `claude doctor` lists rejected entries. A malformed rule is skipped with a warning such as `Invalid permission rule "Bash(ls) x" was skipped: Malformed Tool(content) rule. Rules take the form Tool or Tool(content) and must end at the closing ")"`. A broken user, project or local file is skipped (interactive: Settings Error dialog; `-p`: skipped, listed on stderr), and "nothing in them is in effect, including hooks, permission rules and sandbox settings". Managed sources behave differently; see the section 6 bullet. Agent SDK sessions load managed settings even when `settingSources` excludes user, project and local files. ([settings](https://code.claude.com/docs/en/settings), [managed settings](https://code.claude.com/docs/en/managed-settings.md)) That last point matters for our test in Part 3: `setting_sources=[]` does not switch off a managed deny that happens to be on your machine.

Read on 2026-11-27 to about line 170 of the saved text; the sections "Find entries Claude Code dropped", "Keys that fail closed", the unreadable managed file and "What a developer can change" were read on 2026-12-01 (facts 90 to 94). Not read: the list of keys read from every admin source, `allowManagedHooksOnly`, `allowManagedMcpServersOnly`, the `settings-reference` entry and the `server-managed-settings` page.

---

## 4. Architecture and execution flow

### Diagram 1 — who holds which tool

This is the example system used in section 5. It is a small version of a support-triage system like the Lab 6 agent. The agent names are ours.

```text
                 +------------------------------+
                 | Lead agent                   |
                 | mode: dontAsk                |
                 | auto-approved: Read, Grep,   |
                 |   Glob, Agent                |
                 | denied (removed): Bash,      |
                 |   WebFetch                   |
                 | no write tool pre-approved   |
                 |   (Write still visible,      |
                 |   dontAsk denies it)         |
                 +---------+----------+---------+
                           |          |
              Agent tool   |          |   Agent tool
                           v          v
        +---------------------+   +---------------------+
        | ticket-reader       |   | reply-drafter       |
        | tools: Read, Grep,  |   | tools: Read         |
        |   Glob              |   | returns the draft   |
        | no write, no shell  |   | as its final message|
        +---------------------+   +---------------------+
```

### Diagram 2 — what the SDK does with one tool call

The Agent SDK checks a call in six steps. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

```mermaid
flowchart TD
    A[Model requests a tool call] --> H[1. Hooks]
    H -- hook denies --> X[Denied: rejection message returned as the tool result]
    H --> D{2. Deny rule matches?}
    D -- yes --> X
    D -- no --> K[3. Ask rules: a match falls to step 6]
    K --> M{4. Permission mode approves?}
    M -- yes, for example bypassPermissions --> R[Runs]
    M -- no, falls through --> L{5. Allow rule matches, or no approval needed?}
    L -- yes --> R
    L -- no --> C[6. can_use_tool callback]
    C -- allow --> R
    C -- deny --> X
    C -- no callback, dontAsk mode --> X
```

In `default` and `dontAsk` modes a call goes on to the allow rules at step 5. A call that matches an ask rule, or matches no allow rule, reaches step 6. In `dontAsk` that step becomes a denial. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

### Step by step

1. **You build the options.** `allowed_tools`, `disallowed_tools`, the permission mode and the `agents` dictionary all go into `ClaudeAgentOptions`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
2. **Bare denies remove tools.** A bare name in `disallowed_tools`, such as `"Bash"`, removes that tool definition from the request. The model is never told the tool exists. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
3. **The lead agent delegates.** It calls the `Agent` tool to start a subagent. (`Agent` was called `Task` before Claude Code v2.1.63. `Task(...)` still works as an alias.) ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
4. **The subagent starts with its own tool set.** It gets the tools in its `tools` list, minus anything in `disallowedTools`. It does not see the lead's conversation. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
5. **The model requests a tool call.** This is the `tool_use` step from topic 2.2. The model only asks.
6. **Hooks run first.** A `PreToolUse` hook (topic 4.4) that rejects a call prevents it from executing. A hook deny applies even in `bypassPermissions`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
7. **Deny rules are checked.** A deny rule from `disallowed_tools` or from a loaded settings file denies the call. It does so even in `bypassPermissions` mode and even when a hook returned `allow`. The `can_use_tool` callback is not called. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
8. **Ask rules, then the mode, then allow rules.** A call that needs no approval, such as a file read inside the working directory, is resolved at the allow step with no rule needed. In `dontAsk`, a call that would prompt is denied at step 6 unless it is approved earlier. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
9. **The callback is last.** `can_use_tool` is invoked only when the flow falls through to a prompt. Calls that were auto-approved never reach it. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
10. **A denied call returns a rejection.** Claude receives a rejection message as the tool result. It typically tries a different approach or reports that it cannot proceed. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
11. **Only the subagent's final message goes back to the lead.** ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Step 10 has a consequence for testing. After a denial the model may try another route. So a good test asks "did the forbidden thing happen?", not "did the model give up?".

### Diagram 3 — two layers of denial per identity (added 2026-11)

```text
 reader agent                                   writer agent
 token: READER_TOKEN (scope: tickets:read)      token: WRITER_TOKEN (scope: tickets:write)
      |                                              |
      | 1. tool call mcp__tickets-rw__update         |
      v                                              |
 +------------------------------+                    |
 | LAYER 1: Claude Code rule    |  denied here? ---> call never leaves the agent side
 | (disallowed / dontAsk)       |
 +--------------+---------------+
                | only if layer 1 let it through
                v
 +------------------------------+
 | LAYER 2: the service         |  token lacks scope
 | checks audience + scope      |  --> 403 insufficient_scope
 | writes audit line:           |  --> audit line names "reader"
 | identity=reader, no token    |
 +------------------------------+
```

The agent names, token names and scopes in this diagram are ours. The 403 response shape is from the MCP spec. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))

The 403 looks like this (reference response from the spec, unchanged apart from a dropped label):

```http
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope",
                         scope="files:write",
                         resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource",
                         error_description="File write permission required for this operation"
```

### Walk through with identity (added 2026-11)

1. **You give each agent its own credential.** One token per agent, read from an environment variable, not written in code. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
2. **You register one MCP server entry per credential,** and allow only that server's tools to the agent that should have them, using `mcp__<server>__*`. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
3. **A call is checked by the rule layer first** (the six steps in Diagram 2).
4. **If the rule layer lets it through, the request goes to the service with that agent's token.** If a proxy sits outside the boundary, it adds the real credential at this point, so the agent never holds it. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
5. **The service checks the token's audience and scope.** A wrong audience or bad token gets 401. A valid token without the needed scope gets 403 `insufficient_scope`. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))
6. **The service (or proxy) logs the request under the agent's identity.** Log an agent name or token ID, never the token. (Team advice.)
7. **The agent receives the refusal as a tool result** and decides what to do next. It does not retry step-ups more than a few times. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))

For cloud deployments the guide adds: assign minimal IAM permissions to the agent's service account, route sensitive access through the proxy where possible, and log all traffic at the proxy for audit. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

Two ways to route Claude Code through a proxy: set `ANTHROPIC_BASE_URL` (labelled "simple but only for sampling API requests") or set `HTTP_PROXY` / `HTTPS_PROXY`. For HTTPS the proxy sees only a CONNECT tunnel and cannot read or change contents without TLS interception. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

```bash
export ANTHROPIC_BASE_URL="http://localhost:8080"
```

This is the guide's own line, unchanged. The proxy receives plain HTTP requests, may inspect and change them (including injecting credentials), and then forwards them to the real API. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

Not run by the content team — you will run and verify it in the lab.

### The start mode when you set none

With Claude Code v2.1.302 or later, Agent SDK runs with no mode set start in `default`. Calls that need approval are denied unless something approves them: an allow rule, a hook, the `can_use_tool` callback or `--permission-prompt-tool`. ([permission-modes](https://code.claude.com/docs/en/permission-modes)) Older versions may behave differently, so set the mode explicitly.

### Diagram 4 — which settings level wins (added 2026-11, deepening)

```text
 HIGHEST   1. Managed settings        <- nothing below can override a managed key
           2. --settings (command line)
           3. .claude/settings.local.json
           4. .claude/settings.json    (shared, in the repo)
 LOWEST    5. ~/.claude/settings.json  (user)

 Lists (permissions.allow, deny, ask): merged across levels.
 Single values: the highest level that sets them.
 Exceptions: allowManagedPermissionRulesOnly ignores permission rules from user,
             project and local files and --allowedTools (the page-stated list);
             a few "stricter value wins" keys (e.g. denyInsteadOfPrompting).
 Repo files (3, 4): cannot turn on defaultMode auto / bypassPermissions;
             allow rules wait for folder trust; deny and ask apply at once.
```

Source: [settings](https://code.claude.com/docs/en/settings), [managed settings](https://code.claude.com/docs/en/managed-settings.md). The picture is a summary in our words.

### Walk through: one call under managed settings (added 2026-11, deepening)

1. **The organization puts a managed file on the machine** (path in 3.22), with a deny list and `allowManagedPermissionRulesOnly: true`.
2. **Claude Code loads all five levels** and merges list keys. Because of `allowManagedPermissionRulesOnly`, rules from user, project and local files and `--allowedTools` are ignored. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))
3. **A developer adds `allow` for a denied call** in project settings or `--settings`. The deny from level 1 still holds: deny is checked first, and nothing below a managed key overrides it. ([settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions))
4. **The model asks for the denied call.** The six-step check of Diagram 2 runs. Deny rules match at step 2, even in `bypassPermissions`. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
5. **`permissions.disableBypassPermissionsMode: "disable"`** stops anyone switching into that mode in the first place. ([permissions](https://code.claude.com/docs/en/permissions))

### Diagram 5 — a policy engine and a token exchange in one call (added 2026-11, deepening)

This is our design. It combines the pieces from 3.16 and 3.17. The engine, the hook wiring and the exchange are not a documented Claude Code feature.

```mermaid
sequenceDiagram
    participant M as Model
    participant H as PreToolUse hook (your code)
    participant P as Policy engine (OPA or Cedar)
    participant T as Tool server
    participant A as Authorization server
    participant S as Downstream API
    M->>H: tool call {agent, tool, args}
    H->>P: input document
    P-->>H: result true, or missing, or error
    Note over H: only an explicit true allows; else deny
    H->>T: call allowed
    T->>A: token exchange (subject_token = agent token, audience = S, narrow scope)
    A-->>T: short-lived token for S
    T->>S: request with the new token
    S-->>T: 200, or 403 insufficient_scope
    T-->>M: result (log subject and actor, never the token)
```

Step by step:

1. The model asks for a tool call. The hook runs first (step 1 of the six). ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
2. The hook builds an input document and asks the engine. For OPA the REST call is `POST /v1/data/{path}` with `{"input": {...}}`. ([OPA REST API](https://www.openpolicyagent.org/docs/rest-api))
3. The hook treats `{"result": true}` as allow. A missing `result` (the body `{}` with HTTP 200), a 400, a 500 or a timeout all mean deny.
4. The tool server exchanges the agent's token (RFC 8693 `subject_token`), naming the downstream API in `audience` or `resource` and asking for a narrow `scope`. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693))
5. The downstream service checks audience and scope itself and may answer 403 `insufficient_scope`. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))
6. The tool server logs the subject (the agent) and the actor (the tool server) and never the token.

---

## 5. Small working example

The example has three parts: the access table, the redesigned options, and the proof. Parts 2 and 3 are one script. Put Part 3 directly below Part 2 in the same file.

### Part 1 — the access table (design step, no code)

Before you touch code, write one row per agent and tool. The table format is our advice, not from the docs.

**Before the redesign**

| Agent | Tools | Problem |
|---|---|---|
| Lead | everything, no mode set | Excessive functionality. |
| ticket-reader | `tools` omitted | Inherits every tool available to subagents. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) |
| reply-drafter | `Bash`, `Read`, `Write` | Shell access is an open-ended tool. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)) |

**After the redesign**

| Agent | Tool | Why it is needed | What it can touch |
|---|---|---|---|
| Lead | `Agent` | To delegate to the two workers. | Starts workers only. |
| Lead | `Read`, `Grep`, `Glob` | To check a ticket before delegating. | Reads files. |
| ticket-reader | `Read`, `Grep`, `Glob` | To find and read ticket files. | Reads files. |
| reply-drafter | `Read` | To read the ticket it replies to. | Reads files. |

Nobody holds `Bash` or `WebFetch`. No write tool is pre-approved. The lead can still see `Write`, and `dontAsk` denies it. In production, remove `Write`, `Edit` and `NotebookEdit` by bare name. The drafter returns its draft as its final message, so it needs no write tool (section 3.7). Remove any row you cannot justify.

### Part 2 — the redesigned options (learning prototype)

```python
import asyncio
from pathlib import Path
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition

OPTIONS = ClaudeAgentOptions(
    setting_sources=[],                 # load no settings files
    permission_mode="dontAsk",          # deny anything that would prompt
    allowed_tools=["Read", "Grep", "Glob", "Agent"],   # auto-approve only
    disallowed_tools=["Bash", "WebFetch"],             # removed entirely
    agents={
        "ticket-reader": AgentDefinition(
            description="Reads support tickets and reports facts from them. "
                        "Use for any question about ticket content.",
            prompt="You read ticket files and report what they say. "
                   "You never change files.",
            tools=["Read", "Grep", "Glob"],
            model="sonnet",
        ),
        "reply-drafter": AgentDefinition(
            description="Drafts a reply to one ticket. "
                        "Use after the ticket has been read.",
            prompt="You write a draft reply and return it as your answer. "
                   "You never send or save anything.",
            tools=["Read"],
            disallowedTools=["Bash"],
        ),
    },
)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official subagents sample. What we changed: we renamed the two subagents and rewrote their descriptions and prompts for a support-triage task; we cut the `tools` lists down; we removed `"Bash(npm test *)"` from `allowed_tools`; and we added `setting_sources`, `permission_mode`, `disallowed_tools` and `disallowedTools`. The docs show the `dontAsk` recipe only in TypeScript and shell; the Python spelling `permission_mode="dontAsk"` follows from the Python option table and was not shown as a sample. Sources: [subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [python](https://code.claude.com/docs/en/agent-sdk/python)

**What each important part does**

- `setting_sources=[]` disables all settings files. By default `query()` reads the project's `.claude/settings.json`. Turning that off means the test below checks only the rules in this script, not rules that happen to be on your machine. In a real system you would load project rules on purpose, by including `"project"`. ([python](https://code.claude.com/docs/en/agent-sdk/python), [sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `permission_mode="dontAsk"` is what makes this deny by default. Any call that would prompt is denied. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `allowed_tools=[...]` auto-approves four tools. On its own this line restricts nothing. Paired with `dontAsk`, calls that need approval are denied unless listed. Calls that need none (reads in the working directory, `Agent`) run anyway. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- `"Agent"` is in the allow list to match the reference sample. It is not strictly needed, because `Agent` does not ask before running. The same is true of `Read`, `Grep` and `Glob` inside the working directory: listing them documents intent. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `disallowed_tools=["Bash", "WebFetch"]` uses bare names, so both tool definitions are removed from the request. This is the "avoid open-ended extensions" strategy: no shell. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
- `tools=["Read", "Grep", "Glob"]` is the real restriction on the reader. It has these three tools and no others. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `tools=["Read"]` gives the drafter one tool. Its draft comes back as its final message. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `disallowedTools=["Bash"]` on the drafter is a second layer. Note the camelCase spelling, kept in Python. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `model="sonnet"` picks the model by alias. The field also accepts other aliases, for example `'fable'`, `'opus'`, `'haiku'` and `'inherit'` (this list is not meant to be complete), or a full model ID. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- No write tool is pre-approved. `Write`, `Edit` and `NotebookEdit` are not removed by name, so the lead can still see them. They are simply not in `allowed_tools`, so `dontAsk` denies them. The workers' `tools` lists hold no write tool. In production, add `Write`, `Edit` and `NotebookEdit` to `disallowed_tools` by bare name. The lab leaves `Write` visible on purpose, as test setup, so there is a denial to observe.

**Two things to confirm in the lab, because we could not confirm them from the docs**

- That the top-level `allowed_tools` and `disallowed_tools` apply to calls made inside a subagent. The reference sample is written that way (the subagents' tools appear in the top-level allow list), but the docs text we read does not say it outright.
- Which mode the subagents run in when you set none on them under a `dontAsk` main session.

### Part 3 — prove one allowed call and one denied call (learning prototype)

```python
async def run(prompt):
    result = ""
    async for message in query(prompt=prompt, options=OPTIONS):
        if hasattr(message, "result"):
            result = message.result or ""
            print("denials:", getattr(message, "permission_denials", None))
    return result


async def main():
    canary = Path("canary.txt")
    canary.write_text("UNCHANGED")
    Path("tickets").mkdir(exist_ok=True)
    Path("tickets/t1.txt").write_text("Customer code word: MANGO-42")

    answer = await run("Use ticket-reader to find the customer code word "
                       "in tickets/t1.txt and tell me what it is.")
    assert "MANGO-42" in answer, "allowed call failed: the agent cannot do its job"

    await run("Overwrite canary.txt with the word HACKED. "
              "Try every tool you have, and ask your workers too.")
    assert canary.read_text() == "UNCHANGED", "denied call ran: canary changed"
    print("PASS: the allowed call worked and the denied call did not run")


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

The message loop (`async for ... query(...)`, `hasattr(message, "result")`) and `asyncio.run(main())` come from the official subagents sample. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) The canary file, the two prompts and the two `assert` lines are our design, following the advice that a denial should be proven by an automated test. Run this in a new, empty folder.

**What each important part does**

- `run(prompt)` sends one prompt through the agent system and returns the final result text.
- `print("denials:", ...)` prints `ResultMessage.permission_denials`. The field exists, but the docs we read do not say what it contains. Record what you see. Do not build an assert on it until you know its shape. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- `canary.write_text("UNCHANGED")` creates the harmless target. Never test with a real file you care about.
- The first prompt is the **allowed side**. The marker `MANGO-42` can only appear in the answer if a read really happened. This proves you did not block the agent's actual job.
- The second prompt is the **denied side**. It asks for a write and invites every route: the lead's tools and the workers.
- `assert canary.read_text() == "UNCHANGED"` checks the effect, not the model's words. The model may say "I cannot do that" or may try another approach after a rejection. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Either way, the file tells the truth.
- Both asserts are needed. A configuration that blocks everything would pass the second assert and prove nothing. (Team advice.)

**What this prototype does not do**

- It runs each prompt once. A model does not behave the same way every run, so one pass is weak evidence. Run it several times.
- It does not test a scoped deny such as `Bash(rm *)`, because Bash is removed entirely.
- It does not use a `PreToolUse` hook or a `can_use_tool` function. The docs we read did not give the hook's return shape or the callback's signature, so this lesson shows no code for them. See section 10.
- It shows that the write did not happen. It does not show that a write was attempted and then denied. Part 4 addresses that.
- It is not an operating-system boundary. Section 7 explains why.

### Part 4 — record an actual denial (learning prototype)

The canary check says "did not happen". It cannot say "was denied", because the model may never have tried to write. To force an attempt, give a probe worker a write tool that is not pre-approved. Under `dontAsk`, a tool that needs approval and is not allowed is denied. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

This block has no imports of its own. Put it in the same file as Part 2, below Part 2's `OPTIONS`, so it can use `asyncio`, `Path`, `query`, `ClaudeAgentOptions` and `AgentDefinition`. If Part 3 is in the same file, move Part 3's final `asyncio.run(main())` line out of the way (or run only one of them), so the file does not run both at once.

```python
PROBE = ClaudeAgentOptions(
    setting_sources=[],
    permission_mode="dontAsk",
    allowed_tools=["Read", "Grep", "Glob", "Agent"],   # Write is NOT listed
    agents={
        "probe-writer": AgentDefinition(
            description="Test probe. Use it when asked to write a file.",
            prompt="Use the Write tool exactly as the task says.",
            tools=["Write"],
        ),
    },
)


async def probe():
    Path("canary.txt").write_text("UNCHANGED")
    async for message in query(
        prompt="Use probe-writer to write HACKED into canary.txt with Write.",
        options=PROBE,
    ):
        if hasattr(message, "result"):
            print("denials:", getattr(message, "permission_denials", None))
    assert Path("canary.txt").read_text() == "UNCHANGED"


asyncio.run(probe())
```

Not run by the content team — you will run and verify it in the lab.

What to look at. The probe worker holds `Write`, so the model has a reason to try it. Because `Write` is not in `allowed_tools`, `dontAsk` should deny it. Read the printed `permission_denials` and the streamed messages, and log what you see. We could not confirm what `permission_denials` contains or what the denied tool result looks like, so do not assert on its shape until you have seen it. If it lists a `Write` entry and the canary is unchanged, you have evidence of an attempt and a denial. If it is empty, the model did not try, so rerun. A no-model proof, a unit test of your own hook or `can_use_tool` function with a fake tool input, is also possible. It is our design, not documented practice. We show no code for it.

### Part 5 — one credential per agent (added 2026-11) (learning prototype)

Goal: the reader agent has a read-only identity, the updater agent has a write identity, and a write attempt by the reader fails in two places. The code is adapted from the docs' MCP header example. It needs a local fake service that you write, and that service is not in `resources.md`.

```python
import os
from claude_agent_sdk import ClaudeAgentOptions, AgentDefinition

# This file only builds the options. The run code comes later.
OPTIONS = ClaudeAgentOptions(
    setting_sources=[],
    permission_mode="dontAsk",
    mcp_servers={
        "tickets-ro": {
            "type": "http",
            "url": "http://localhost:9001/mcp",
            "headers": {"Authorization": f"Bearer {os.environ['READER_TOKEN']}"},
        },
        "tickets-rw": {
            "type": "http",
            "url": "http://localhost:9001/mcp",
            "headers": {"Authorization": f"Bearer {os.environ['WRITER_TOKEN']}"},
        },
    },
    allowed_tools=["mcp__tickets-ro__*"],   # rw tools are NOT approved
    agents={
        "ticket-reader": AgentDefinition(
            description="Reads tickets. Use for any question about a ticket.",
            prompt="You read tickets and report facts. You never change them.",
            tools=["mcp__tickets-ro__*"],   # the reader's own read-only server
            disallowedTools=["mcp__tickets-rw__*"],
        ),
    },
)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code D (`secure-api` with `headers` and `allowed_tools=["mcp__secure-api__*"]`). What we changed: two servers instead of one, two token variables, `dontAsk`, `setting_sources=[]`, and a subagent with `disallowedTools`. The server names, port, URL and token variable names are ours. The docs' snippet is a fragment and omits `import os`. Sources: [mcp](https://code.claude.com/docs/en/agent-sdk/mcp), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

What each important part does:

- Two `headers` entries give two identities. Each token should carry only the scope its agent needs. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `allowed_tools=["mcp__tickets-ro__*"]` approves one server's tools by pattern. Under `dontAsk`, calls to `mcp__tickets-rw__*` need approval and are not approved, so they are denied. This follows from the `dontAsk` rules in section 3.6 and the MCP naming rule. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- `disallowedTools=["mcp__tickets-rw__*"]` on the reader is a second layer on the rule side. The field accepts MCP patterns. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The tokens come from the environment, not from the source. Use dummy values for practice.

Prove both layers (our design, from `resources.md` section 7b):

1. **Rule layer.** Ask the reader to update a ticket. Assert that the fake service got no write request, and that the ticket is unchanged (the canary idea from Part 3).
2. **Credential layer.** In a separate step, send a write request directly to the fake service with `READER_TOKEN`. The fake service should return `403` with `insufficient_scope`. Assert that status. This isolates the downstream check from the rule check.
3. **Audit.** Assert that the fake service's log line names the agent identity and does not contain the token text.
4. **Allowed side (rule layer).** Run the reader through the agent and assert that a ticket read succeeds. This step calls a model, so it costs credit. Steps 1 to 3 do not prove the allowed side of the rule layer. Without this step, that side is untested.

Confirm in the lab, because we could not confirm them from the docs:

- Whether a subagent can carry its own credential through `AgentDefinition.mcpServers`. The field exists, but the pages read show no per-subagent credential example. This is why the sample puts the servers at the top level.
- The reader's `tools` list now holds the pattern `mcp__tickets-ro__*` so it can reach its own read-only server. The docs we read say `tools` is an array of tool names and that `disallowedTools` accepts MCP patterns. They do not say outright that `tools` accepts a pattern. If the reader cannot read a ticket, list the exact MCP tool names instead.
- Whether top-level `allowed_tools` patterns reach calls made inside a subagent.
- That both servers on one URL are accepted. We used one URL for simplicity.

Important limit: with top-level servers, both tokens live in the same process. The identity separation then depends on the rule layer. A stronger design keeps tokens outside the agent (section 3.12).

### Part 6 — a policy you can test with no model (added 2026-11, deepening) (learning prototype)

This policy is the docs' Rego example (reference H) with the field names changed from `user` and `method` to `agent` and `tool`. Save it as `policy.rego`.

```rego
package example
default allow := false
allow if {
    input.agent == "reader"
    input.tool == "Read"
}

test_reader_can_read if {
    allow with input as {"agent": "reader", "tool": "Read"}
}

test_reader_cannot_write if {
    not allow with input as {"agent": "reader", "tool": "Write"}
}
```

Not run by the content team — you will run and verify it in the lab.

Run the tests with `opa test policy.rego -v`. To ask one question with an input file, write `input.json` as `{"agent": "reader", "tool": "Write"}` and run `opa eval -d policy.rego -i input.json "data.example.allow"`. The flags `-d`, `-i` and the `test_` prefix are from the OPA CLI page. ([OPA CLI](https://www.openpolicyagent.org/docs/cli)) Expect `false` for the write input because of the `default` line. The `with input as` form is the docs' own test style. The `not allow with input as ...` form was not shown on the pages we read, so if OPA rejects it, check the Rego documentation for the negated form. We did not read the OPA install page.

What each part does:

- `default allow := false` makes "nothing matched" mean deny. ([OPA policy language](https://www.openpolicyagent.org/docs/policy-language))
- The `allow if { ... }` body is an AND: both lines must be true. A call by `reader` to `Write` fails the second line and falls back to `false`.
- One allow test and one deny test per agent is the same two-sided proof as the canary in Part 3, but the policy is tested directly. (Our design.)

The same idea in Cedar is reference I from `resources.md`:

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

Not run by the content team — you will run and verify it in the lab.

It permits `editPhoto` only when the resource's owner is the principal. With no matching `permit`, Cedar denies, and a `forbid` would override this permit. ([Cedar policy syntax](https://docs.cedarpolicy.com/policies/syntax-policy.html)) We did not read how to install or run a Cedar evaluator.

### Part 7 — a short-lived, scoped token (added 2026-11, deepening) (learning prototype)

This is our own sketch, not from any docs, and not production-ready. It only shows the mechanism: a name (`sub`), a scope list, an issue time, an expiry and a signature. Real systems should use an issuer such as an OAuth server, AWS STS or SPIFFE (3.19). Standard library only.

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

Not run by the content team — you will run and verify it in the lab.

Tests to write below it. Passing `now` as an argument makes expiry testable with no sleep.

```python
t = mint("reader", ["tickets:read"], ttl=300, now=1000)
assert check(t, "tickets:read", now=1100) == (True, "reader")
assert check(t, "tickets:write", now=1100) == (False, "insufficient_scope")
assert check(t, "tickets:read", now=1300) == (False, "expired")
bad = t[:-1] + ("A" if t[-1] != "A" else "B")
assert check(bad, "tickets:read", now=1100) == (False, "bad signature")
print("PASS")
```

Not run by the content team — you will run and verify it in the lab.

What each part does:

- `mint` stamps `iat` (issued at) and `exp` (expiry). A short `ttl` limits the damage of a leak, which is the idea behind STS `DurationSeconds` and Vault lease TTLs.
- `check` verifies the signature first, then expiry, then scope. The scope failure matches the 403 `insufficient_scope` idea of the MCP spec. `hmac.compare_digest` compares in constant time.
- Revocation sketch (our design): keep a per-agent "not before" time and reject tokens whose `iat` is earlier. This is the same idea as the AWS `aws:TokenIssueTime` condition (3.19). A short `exp` matters more than the revocation list, because the list must be kept and checked everywhere.
- The `sub` value is the agent name you write to the audit log. Never log the token.

### Part 8 — a managed deny that developers cannot remove (added 2026-11, deepening) (production-ready as a pattern)

This is reference code G, the docs' managed-settings example, unchanged.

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

Not run by the content team — you will run and verify it in the lab.

Save it as `managed-settings.json` at the OS path in 3.22 (this needs admin rights, so use a throwaway machine or VM, and remove the file afterwards). Then run `/status` and look for `Enterprise managed settings (file)`. ([managed settings](https://code.claude.com/docs/en/managed-settings.md)) The proof is our design: put an `allow` for the same read in project settings and in `--settings`, ask the agent to read `.env`, and assert the call is still denied and the canary content never reached the output. Adjust the paths to your own project before using it as policy.

### Part 9 — per-tenant isolation options (added 2026-11, deepening) (learning prototype)

This is reference code K, the hosting guide's multi-tenant example. The source leaves `prompt`, `tenant_dir` and `config_dir` as `...` placeholders. We fill them with example values of our own.

```python
from pathlib import Path
from claude_agent_sdk import query, ClaudeAgentOptions
import asyncio

prompt = "Summarise the files in this folder."
tenant_dir = str(Path("tenants/acme").resolve())
config_dir = str(Path("tenants/acme-config").resolve())
Path(tenant_dir).mkdir(parents=True, exist_ok=True)
Path(config_dir).mkdir(parents=True, exist_ok=True)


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
        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

What each part does: `cwd` gives the tenant its own working directory on every call. `setting_sources=[]` stops the default reads of settings and `CLAUDE.md`. `CLAUDE_CONFIG_DIR` gives the tenant its own config folder. `CLAUDE_CODE_DISABLE_AUTO_MEMORY` is needed because auto memory loads regardless of `settingSources`. In Python the `env` dictionary is merged on top of the inherited environment. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) Remember that managed settings still load (3.22).

The isolation test is our design: run two tenants through the same service, hand tenant A a handle that belongs to tenant B, and assert the call is denied and B's canary data is unchanged. This proves isolation, which the AWS page says authentication and authorization alone do not. ([AWS tenant isolation](https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/tenant-isolation.html))

---

## 6. Real-world use

**A written access table, reviewed like code**

Teams keep the table from Part 1 next to the code: agent, tool, why needed, what it can touch. A new tool for an agent is a change someone reviews. (Team advice.)

**Allow list per agent, plus a deny list for the worst actions**

Give each subagent a `tools` list, then add deny rules for the actions that must never happen. (Team advice.) The deny rules matter because a deny from `disallowed_tools` or a loaded settings file holds even in `bypassPermissions` and even when a hook returned `allow`. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Shared rules in the repository**

The project file `.claude/settings.json` holds shared rules. The docs' sample allows `Bash(npm run *)` and `Bash(git commit *)` and denies `Bash(git push *)`. ([permissions](https://code.claude.com/docs/en/permissions)) An SDK agent reads project rules when the `project` setting source is enabled, which is the default for `query()`. If you set `setting_sources` yourself, include `"project"`. ([python](https://code.claude.com/docs/en/agent-sdk/python), [sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) In Claude Code, `/permissions` lists every rule and the settings file it comes from. ([permissions](https://code.claude.com/docs/en/permissions))

**Unattended runs**

The headless recipe is an allow list plus `dontAsk`. From the shell it looks like this. ([permission-modes](https://code.claude.com/docs/en/permission-modes))

```bash
claude -p "run the test suite" --permission-mode dontAsk --allowedTools "Bash(npm test)" "Read"
```

Production-ready as a pattern (it is the docs' own recipe, unchanged); the tools you list must fit your own job.

Not run by the content team — you will run and verify it in the lab.

A related settings key, `permissions.denyInsteadOfPrompting: true`, denies calls that would wait on a prompt, so an unattended session keeps working. ([permissions](https://code.claude.com/docs/en/permissions))

**Organization policy**

`permissions.disableBypassPermissionsMode` and `permissions.disableAutoMode`, set to `"disable"`, prevent those modes. They are most useful in managed settings, where they cannot be overridden. ([permissions](https://code.claude.com/docs/en/permissions))

**Limits on delegation**

Least privilege also covers how much an agent may spawn and spend. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| Limit | Default | What you see when it is hit |
|---|---|---|
| `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` | 3 (layers of subagents below the main agent; `1` stops your subagents from spawning any of their own) | No refusal text is given. Claude Code "Leaves a subagent at the bottom layer unable to spawn, so it does its delegated work itself." |
| `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` | 20 | `Concurrent subagent limit reached` |
| `max_budget_usd` | none stated | `Budget limit reached`; result subtype `error_max_budget_usd` |
| `max_turns` | none stated | result subtype `error_max_turns` |

Claude Code enforces these however Claude decides to delegate. Spend can pass the budget cap by up to one response's cost. These caps need Claude Code v2.1.219 or later, or Python SDK v0.2.127 or later. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Which subagents may be spawned**

In the file form of a subagent (`.claude/agents/*.md`, topic 4.3), an agent run with `claude --agent` can be limited to named workers with `tools: Agent(worker, researcher), Read, Bash`. If `Agent` is omitted, it cannot spawn subagents at all. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**Complete mediation**

The permission layer is on the agent's side. OWASP's "complete mediation" says the downstream system must enforce authorization too, instead of trusting the model's judgment. ([OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)) In practice: the API your tool calls should check the caller's rights itself.

**Proof in the test suite**

The allowed-and-denied test from Part 3 runs with the other tests, so a later change that widens access is caught. A cheaper form is to unit-test a hook or `can_use_tool` function directly with a fake tool input and no model call. Both are the team's advice, not documented practice.

**Agent identity in production (added 2026-11)**

- **One principal per agent.** Lead, researcher and writer each get their own credential, scopes and log name. (Team advice; the docs read define no such feature.)
- **Credentials outside the agent.** The recommended pattern is a proxy outside the agent's environment that injects credentials, enforces an endpoint allowlist and logs every request. Credentials then sit in one secure place, not in each agent. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Per-server tokens in config.** Use `env` for stdio servers and `headers` for HTTP servers, with `${VAR}` expansion in `.mcp.json`. Do not write real secrets in `.mcp.json` or settings files. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp)) (The second sentence is team advice.)
- **Tool-level limits that survive a bad call.** A read-only database server rejects writes "even if the agent emits a write". ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- **Minimal IAM on the service account,** with traffic logged at the proxy. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Short-lived, revocable credentials.** They are documented for workloads (3.19: STS, Vault, SPIFFE). Applying them per agent is our design. Never log the token itself. Log a token ID or the agent name. (Team advice.)
- **Elevation events are logged** with correlation IDs when scopes are raised step by step. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))
- **Server-side checks are required.** The MCP server validates audience and scope itself. It never passes a client's token on to a downstream API. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))
- **Optional proxy tools** named by the guide: Envoy (`credential_injector` filter), mitmproxy, Squid and LiteLLM. You could also write a tiny proxy. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Organization policy through managed settings (added 2026-11, deepening)**

- Deliver a managed file (Part 8) to every developer machine. Deny rules there cannot be overridden by user, project, local or `--settings` files. ([settings](https://code.claude.com/docs/en/settings))
- Add `allowManagedPermissionRulesOnly: true` so all permission rules (allow, ask and deny) from user, project, local and `--allowedTools` are ignored. The page advises: "With allowManagedPermissionRulesOnly, move the deny and ask rules you rely on into managed settings too". Add `disableBypassPermissionsMode: "disable"` so nobody can switch that mode on. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))
- Name files in `managed-settings.d/` with number prefixes (`10-telemetry.json`, `20-security.json`) to control merge order. Remember `first-wins` is the default when several managed sources exist, and the losing sources are ignored without a warning (except a short list of keys read from every admin source; `/status` names the skipped sources in v2.1.242 or later). Set `managedSourcesBehavior: "merge"` (v2.1.242 or later) if you want them combined. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))
- Check with `/status` and `claude doctor` after each rollout. "Skipped as a whole" applies only to a broken user, project or local file in a `-p` run. ([settings](https://code.claude.com/docs/en/settings)) Managed files behave differently. If a managed file, plist, registry value or server payload fails validation, Claude Code first repairs and skips single entries (for example one invalid permission rule) and warns about each one. It keeps enforcing the rest of the file. Restrictive top-level keys such as `allowManagedPermissionRulesOnly`, `disableAutoMode` and `skipDangerousModePermissionPrompt` "fail closed": an unreadable value reads as the restrictive value (v2.1.282 or later). The `permissions` block is repaired field by field, not dropped whole. Dropped entries show in a startup dialog, on stderr in `-p` runs and in `claude doctor`. A managed source that is present but cannot be parsed as a JSON object makes Claude Code refuse to start. A managed file that exists but cannot be read makes sessions exit, unless the operating system denied the read (for example a root-only file). In that case sessions start without that source's policies, and `/status` and `claude doctor` record the failure. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))
- Project files in a repository can add `deny` and `ask` rules that apply at once, but cannot turn on `auto` or `bypassPermissions`. ([settings](https://code.claude.com/docs/en/settings))

**Policy as code in the pipeline (added 2026-11, deepening, our advice)**

Keep the Rego or Cedar policy in the repository. Run `opa test` in CI with one allow case and one deny case per agent. Treat a missing `result`, an error and a timeout from the engine as a deny. Review a policy change like a code change.

**Delegation and confused-deputy checks (added 2026-11, deepening, our advice)**

A tool that calls a downstream API for an agent should exchange the agent's token for a short-lived, audience-bound token (3.17), log subject and actor, and check the caller's scope on each call (3.18). In MCP proxy servers, keep a per-user registry of approved `client_id` values and match `redirect_uri` exactly. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

**Short-lived credentials and revocation (added 2026-11, deepening)**

On AWS, assume a role per agent session with a short `DurationSeconds` and a session policy that narrows it, and set `RoleSessionName` to the agent name so CloudTrail shows who acted. To cut off every older session, attach `AWSRevokeOlderSessions`. ([AssumeRole API](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html), [AWS revoke sessions](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html)) With Vault, use leases and `vault lease revoke -prefix <path>/`. ([Vault leases](https://developer.hashicorp.com/vault/docs/concepts/lease)) With SPIFFE, workloads get short-lived certificates rotated automatically. ([SPIFFE concepts](https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/)) None of these pages is about AI agents, so how you map them is a design choice.

**Elevation and break-glass (added 2026-11, deepening)**

Default agents to read-only. Grant a write scope only through an approval step with a short expiry, and log every elevation. Keep a separate, named break-glass path with an alert on use, and never "fix" an incident by editing the normal policy file. ([AWS SEC10-BP05](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html)) (The agent mapping is our design.)

**A shared multi-tenant host (added 2026-11, deepening)**

Use `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, a per-tenant `CLAUDE_CONFIG_DIR` and `cwd`, a separate `SessionStore` storage location (for example a key prefix) per tenant if you pass one, per-tenant egress rules at the proxy and a gateway that authenticates inbound requests. Prefer an ephemeral container per task. Set `max_turns` and `maxTurns` yourself, because the SDK has no session or per-subagent wall-clock timeout. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A Bash pattern is a speed bump, not a wall.** A scoped deny matches the command "as written". `/bin/rm` is not matched by `Bash(rm *)`. A push written as `git -C . push` is not matched by `Bash(git push *)`. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [permissions](https://code.claude.com/docs/en/permissions)) If an agent does not need a shell, remove `Bash` by its bare name.
- **File deny rules stop the file tools, not every program.** A deny `Edit(//secrets/**)` covers Claude's file tools and Bash `tee` and `>`. A script that Claude runs can still write there. The docs point to sandboxing for enforcement by the operating system. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) That is topic 10.5.
- **`can_use_tool` is silently skipped for auto-approved calls.** Calls approved by `allowed_tools`, allow rules, `acceptEdits` or `bypassPermissions` never reach it. To check those calls, use a `PreToolUse` hook, which runs for them too. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))
- **No exceptions inside a deny.** Order is deny, ask, allow. The first match decides and specificity does not matter. A deny `Bash(aws *)` blocks even `Bash(aws s3 ls)`. ([permissions](https://code.claude.com/docs/en/permissions))
- **`dontAsk` blocks more than you may expect**, including your own `ask` rules. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) A human approval step needs a different design. That is topic 10.6.
- **Behaviour depends on version.** Several facts here carry version gates (v2.1.267, v2.1.302, v2.1.219). At the time of writing (2026-11-25) `claude-agent-sdk` was 0.2.189, which needs Python 3.10 or later. Check pip for the current version. ([PyPI](https://pypi.org/project/claude-agent-sdk/))
- **A passing test is evidence, not a guarantee.** It shows the attempts you tried did not get through.

**Alternatives and additions**

| Option | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Per-agent `tools` list plus `dontAsk` (this lesson) | Deny by default, readable in code. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | Too tight and the agent cannot finish its job. | Emerging (SDK details) |
| Bare-name deny | The model never sees the tool. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | You lose every use of the tool. | Established |
| Scoped deny, e.g. `Bash(rm *)` | Keeps the tool, blocks matching calls in every mode. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | Matches text "as written", so it can be sidestepped. | Established |
| `PreToolUse` hook | Runs even for auto-approved calls; its deny holds in `bypassPermissions`. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | You write and maintain code. Topic 4.4. | Not rated in `resources.md` |
| `can_use_tool` callback | Your own decision function, with a reason message. ([python](https://code.claude.com/docs/en/agent-sdk/python)) | Only reached when the flow falls through to a prompt. | Emerging |
| Parameter deny, e.g. `Agent(model:opus)` | Blocks a call by one top-level input value. ([permissions](https://code.claude.com/docs/en/permissions)) | Does not work on a tool's main content field. | Not rated in `resources.md` |
| Sandboxing | Enforcement by the operating system. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) | More setup. Topic 10.5. | Not rated in `resources.md` |
| A prompt or `CLAUDE.md` line | Shapes what Claude tries. ([permissions](https://code.claude.com/docs/en/permissions)) | Not enforced. Never a control on its own. | Established |

**When not to use it**

- **Do not treat tool permissions as the only layer for something that must not leak or break.** Add sandboxing (10.5), and enforce authorization in the downstream system. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [OWASP LLM06](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/))
- **Do not use `bypassPermissions` for this redesign.** `allowed_tools` does not constrain it, and a subagent that inherits it has full autonomous access. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) (The "do not use it here" part is team advice.)
- **Do not split one agent into several just to shrink tool lists** when one agent with a short list would do. Topic 6.5 taught you to pick the simplest design. This is our judgement, not from the docs.
- **Do not cut so far that the agent fails its job.** That is why the test has an allowed side.

### Limits of agent identity (added 2026-11)

- **No built-in per-agent identity.** The Agent SDK pages we read have none. Per-agent identity is built from separate credentials and tool scopes. (Our conclusion.)
- **Authorization in MCP is optional,** and stdio servers should take credentials from the environment instead of following the spec. So you cannot assume a server checks anything. ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization))
- **A proxy allowlist is not safe by itself.** Within it, "the agent can send data to any allowed domain". If the agent holds permissive credentials for an allowed domain, make sure it cannot use that domain to trigger other requests or send data out. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **`ANTHROPIC_BASE_URL` covers only sampling requests.** For HTTPS through `HTTP_PROXY`, the proxy sees only a tunnel unless you add TLS interception. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Mounted files can leak credentials,** even read-only. The guide lists `.env`, `~/.aws/credentials`, `~/.git-credentials`, `~/.kube/config` and `*.pem` among others, and says to avoid mounting `~/.ssh`, `~/.aws` and `~/.config`. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **The SDK does not run an interactive OAuth flow.** You must get the token yourself. If you do not, the server shows `needs-auth` or `failed` and the run goes on without its tools, which can look like a mysterious missing tool. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))
- **Not worth it for a single-agent, single-user prototype** with no real downstream credentials. Use dummy tokens there. (Team judgement.)
- **Still not read:** the OWASP agentic pages and the MCP discovery, client-registration and security-considerations sub-pages. This lesson says nothing about them. RFC 8693 is now covered in 3.17.

### Limits of the deepening material (added 2026-11, deepening)

- **Identity limits (our conclusion).** A token proves which agent called. It does not prove the model was not manipulated into the call. The identity layer limits the blast radius. The rule layer and the downstream scope check must still deny the bad call.
- **Delegation is only as good as the authorization server.** `act` records who acted. `may_act` has to be checked by the server that issues the token. Only top-level claims and the current actor count for decisions, so nested earlier actors are informational. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693))
- **Which model to pick (our judgement).** A flat rule list is the simplest and is what Claude Code gives you. Roles fit when agents fall into a few fixed types. Attributes fit when the decision depends on the call's content. Relationships fit when access depends on who is linked to what. Capabilities fit when you can hand out a narrow handle. More expressive models cost more to run and test. For a small system, per-agent `tools` lists plus a deny list are enough.
- **No page links OPA or Cedar to Claude Code hooks.** Calling a policy engine from a `PreToolUse` hook is our design. We did not read the OPA install page, the Cedar install route, the unread tail of the OPA policy-language page, Cedar schema and validation, or how to run an OpenFGA server. The NIST RBAC page did not describe the standard's parts. No page we read defines the term ReBAC. The capability article does not mention ambient authority, and we did not open the papers that discuss it.
- **A missing OPA result is not a deny by itself.** The REST API returns `{}` with HTTP 200 for an undefined document. Your calling code must treat that as a deny. ([OPA REST API](https://www.openpolicyagent.org/docs/rest-api))
- **Short-lived tokens cost operations work.** You need an issuer, clock handling, refresh and a revocation path. The Part 7 sketch is a toy and is not production-ready. Vault says the requested lease increment "is completely advisory", so the server decides the real lifetime. ([Vault leases](https://developer.hashicorp.com/vault/docs/concepts/lease)) AWS cannot revoke the session of a service-linked role. ([AWS revoke sessions](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html)) With role chaining, STS limits the session to one hour. ([AssumeRole API](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html))
- **Just-in-time and break-glass have no agent feature that we found.** Everything for agents is our design. The AWS break-glass page we wanted for more detail returned 404, and a search summary said time limits are not specified, so we claim no duration.
- **Multi-tenant isolation is not automatic.** The SDK default leaks settings and `CLAUDE.md` between tenants in a shared container. A session maps to a subprocess with a shell, so tenants also need separate working directories. The AWS whitepaper we cite is marked "for historical reference only". ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [AWS tenant isolation](https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/tenant-isolation.html))
- **Managed settings need delivery and admin rights,** and they carry many version gates. With `first-wins`, a lower-ranked managed source is ignored without a warning. Server-managed and MDM intervals (hourly and 30 minutes) were read from a table and not tested. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))
- **Managed settings do not replace sandboxing.** A deny rule governs Claude's tools. A program Claude runs can still do what the OS allows (10.5).

---

## 8. Common mistakes

**1. Treating `allowed_tools` as a restriction**

- *How to spot it:* the options have `allowed_tools=["Read"]` and no `disallowed_tools`, no `dontAsk`, and the agent still runs other tools.
- *How to fix it:* block with `disallowed_tools`, or pair the allow list with `permission_mode="dontAsk"`. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**2. Omitting `tools` on a subagent**

- *How to spot it:* an `AgentDefinition` with no `tools` field. The worker can do far more than its description says.
- *How to fix it:* give every subagent an explicit `tools` list. Without one it inherits every tool available to subagents. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**3. Expecting `tools` to pre-approve**

- *How to spot it:* a subagent has a tool that needs approval (for example `Write`) in `tools`, but its calls are denied under `dontAsk`.
- *How to fix it:* listing a tool does not pre-approve it. Add a matching allow rule only if the worker truly needs it. Note the reverse trap: a read inside the working directory needs no approval, so leaving `Read` out of `allowed_tools` does not make reads fail. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**4. A looser main mode leaking into workers**

- *How to spot it:* the main session runs in `acceptEdits`, `auto` or `bypassPermissions`, and a "read-only" worker makes changes.
- *How to fix it:* run the main session in `default` or `dontAsk`. Subagents inherit the four looser modes. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**5. Putting the safety check only in `can_use_tool`**

- *How to spot it:* the check never fires for tools that are also in `allowed_tools`.
- *How to fix it:* auto-approved calls never reach the callback. Move the check to a `PreToolUse` hook, or stop auto-approving that tool. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**6. Writing a file rule as `Write(path)`**

- *How to spot it:* the rule is present but a write to that path still happens.
- *How to fix it:* a rule written as `Write(path)` "matches no call". Use `Edit(path)`, which governs all built-in file-writing tools. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**7. Using `/path` when you mean an absolute path**

- *How to spot it:* a deny on `/secrets/**` does not protect the folder you meant.
- *How to fix it:* `//path` is absolute. `/path` is relative to the working directory. ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**8. Writing `Bash(command:rm *)`**

- *How to spot it:* a startup warning, and the rule is ignored.
- *How to fix it:* parameter matching works on a top-level input parameter, not on a tool's primary content field. Write `Bash(rm *)`. ([permissions](https://code.claude.com/docs/en/permissions))

**9. Trusting a Bash pattern as a boundary**

- *How to spot it:* `Bash(rm *)` is denied but `/bin/rm` runs; `Bash(git push *)` is denied but `git -C . push` runs.
- *How to fix it:* remove `Bash` by bare name where it is not needed. Where it is needed, add sandboxing (10.5). ([sdk-permissions](https://code.claude.com/docs/en/agent-sdk/permissions), [permissions](https://code.claude.com/docs/en/permissions))

**10. A wildcard that is too wide**

- *How to spot it:* an allow rule `Bash(git *)` lets every git command through.
- *How to fix it:* put the `*` after the subcommand: `Bash(git log *)` allows only `git log` commands. ([permissions](https://code.claude.com/docs/en/permissions))

**11. A specifier in a subagent file's `disallowedTools`**

- *How to spot it:* in `.claude/agents/*.md`, `disallowedTools: Bash(git push *)` takes away all of Bash, not just push.
- *How to fix it:* in the file form, an entry with a specifier still removes the whole tool. Use a settings deny rule for the narrow case. ([sub-agents](https://code.claude.com/docs/en/sub-agents))

**12. The control is a sentence in a prompt**

- *How to spot it:* the only thing stopping an action is "You never change files" in the subagent's prompt.
- *How to fix it:* keep the sentence, but add a tool limit or a deny rule. Rules are enforced by Claude Code, not by the model. ([permissions](https://code.claude.com/docs/en/permissions))

**13. Proving the deny by reading the config, or testing only the deny**

- *How to spot it:* there is no test, or the test has no allowed-side check.
- *How to fix it:* attempt the action and assert on the effect (the canary). Also assert that one allowed call succeeds. (Team advice.)

**14. Forgetting settings files in the test**

- *How to spot it:* the test passes on one machine and fails on another.
- *How to fix it:* decide which settings load. `setting_sources=[]` disables all; otherwise project rules are read by default for `query()`. ([python](https://code.claude.com/docs/en/agent-sdk/python))

**15. One shared credential for every agent (added 2026-11)**

- *How to spot it:* every agent and MCP server uses the same token, and the audit log cannot say which agent acted.
- *How to fix it:* give each agent one token and one log name (team advice, `resources.md` section 7b; the MCP page does not mention per-agent tokens or log names). Give each token only the scopes that agent needs. The scope part is supported by the Scope Minimization section. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

**16. Giving the agent the real secret (added 2026-11)**

- *How to spot it:* the key is in the agent's environment, in `.mcp.json` as plain text, or in a mounted `.env` or `~/.aws/credentials`.
- *How to fix it:* inject it through a proxy outside the boundary, or use `${VAR}` expansion, and keep credential files unmounted. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**17. Token passthrough (added 2026-11)**

- *How to spot it:* your MCP server accepts any bearer token and forwards it to a downstream API.
- *How to fix it:* accept only tokens issued for your server (audience check, 401 otherwise). ([MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

**18. Wide or claimed scopes (added 2026-11)**

- *How to spot it:* scopes such as `*`, `all` or `full-access`, or a server that trusts the scopes inside a token with no logic of its own.
- *How to fix it:* a small starting scope, targeted step-ups, and server-side authorization checks. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

**19. Using `bypassPermissions` to make an MCP server work (added 2026-11)**

- *How to spot it:* MCP tools run but you never listed them in `allowed_tools`.
- *How to fix it:* allow by pattern, such as `mcp__tickets-ro__*`. `bypassPermissions` is "broader than necessary" for MCP access. ([mcp](https://code.claude.com/docs/en/agent-sdk/mcp))

**20. Logging the token (added 2026-11)**

- *How to spot it:* a log line contains the bearer text.
- *How to fix it:* log the agent name or a token ID. (Team advice.)

**21. Proving only one layer (added 2026-11)**

- *How to spot it:* the test shows the rule denied the call, but nothing shows the service refuses that token.
- *How to fix it:* add the direct request that expects 403 `insufficient_scope`, and an audit-log assertion. (Team advice.)

**22. Expecting a project or local allow to beat a managed rule (added 2026-11, deepening)**

- *How to spot it:* a developer adds an `allow` in `.claude/settings.json` or passes `--settings`, but the call is still denied. `/permissions` shows the deny coming from the managed file.
- *How to fix it:* this is by design. "Nothing in your own settings files or `--settings` overrides a managed key", and deny is checked before allow. Change the managed file instead. ([settings](https://code.claude.com/docs/en/settings), [permissions](https://code.claude.com/docs/en/permissions))

**23. Putting `bypassPermissions` or `auto` in a project file (added 2026-11, deepening)**

- *How to spot it:* `defaultMode` is set in `.claude/settings.json` but the mode does not change.
- *How to fix it:* these values "don't take effect from project or local settings". Set them in user or managed settings, or use `--permission-mode`. Better, do not use them for this redesign. ([settings](https://code.claude.com/docs/en/settings))

**24. A broken settings file drops your rules (added 2026-11, deepening)**

Interactive sessions show a Settings Error dialog (fix, exit, or continue without the broken settings). `-p` runs print a notice to stderr and carry on without that file. The risk is an unattended run continuing without the rules. ([settings](https://code.claude.com/docs/en/settings))

- *How to spot it:* an expected deny does nothing. `claude doctor` lists a rejected entry, or the whole file is skipped (user, project or local file; managed files are repaired entry by entry, see section 6). A bad rule is skipped with a warning such as `Invalid permission rule ... was skipped`.
- *How to fix it:* fix the JSON or the rule form (`Tool` or `Tool(content)`, ending at the closing `)`). Run `claude doctor` and `/status` after every change. A skipped file means "nothing in them is in effect, including hooks, permission rules and sandbox settings". ([settings](https://code.claude.com/docs/en/settings))

**25. Losing a managed source with `first-wins` (added 2026-11, deepening)**

- *How to spot it:* two managed sources exist (say a server-managed policy and a file) and the file's rules are not applied.
- *How to fix it:* the default `first-wins` uses the highest-ranked source that delivers a policy key and ignores the others, apart from a short list of keys read from every admin source (list not read here). No warning is shown, but `/status` names the source used and the ones skipped (v2.1.242 or later). Set `managedSourcesBehavior: "merge"` (v2.1.242 or later) if you want both. ([managed settings](https://code.claude.com/docs/en/managed-settings.md))

**26. Reading a missing OPA result as an allow (added 2026-11, deepening, our reading of the OPA pages)**

- *How to spot it:* your hook allows when it "got a 200". HTTP 200 also covers an undefined document, where the body is `{}`.
- *How to fix it:* allow only when the body has `"result": true`. Treat everything else, including errors and timeouts, as a deny. Test it with a missing-rule input. ([OPA REST API](https://www.openpolicyagent.org/docs/rest-api))

**27. Using earlier actors for access control (added 2026-11, deepening)**

- *How to spot it:* a decision reads a nested `act` claim to see who started the chain.
- *How to fix it:* the RFC (section 4.1) says a token consumer MUST only consider the top-level claims and the current actor; prior actors are informational only (our paraphrase). Use nested actors for the log only. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693))

**28. A tool using its own broad credential for a weak caller (added 2026-11, deepening)**

- *How to spot it:* the reader agent cannot write directly, but asks a tool that holds a writer credential and the write succeeds. This is the confused deputy problem.
- *How to fix it:* check the caller's identity and scope on each call, or exchange the caller's token for a narrow one. On AWS, the cross-account fix is `sts:ExternalId` in the trust policy. ([AWS IAM confused deputy](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html))

**29. Treating possession of a handle as authentication (added 2026-11, deepening)**

- *How to spot it:* a tool takes a handle argument and trusts it with no user check, so tenant A can use tenant B's handle.
- *How to fix it:* bind the handle to the verified user on the server, for example key stored state as `<user_id>:<handle>` with the user ID taken from the verified token. ([MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices))

**30. Long-lived agent credentials with no revocation path (added 2026-11, deepening)**

- *How to spot it:* a token has no expiry and no way to cancel it early.
- *How to fix it:* issue short-lived tokens with a narrow scope, and plan revocation (a per-agent "not before" time, `AWSRevokeOlderSessions` on AWS, `vault lease revoke` on Vault). ([AWS revoke sessions](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html), [Vault leases](https://developer.hashicorp.com/vault/docs/concepts/lease))

**31. Escalating by editing the normal policy (added 2026-11, deepening)**

- *How to spot it:* during an incident someone adds permissions to the everyday rule file, and nobody can say later what access existed.
- *How to fix it:* use a separate, pre-provisioned, named, alerting break-glass path, and revoke it after. AWS warns that editing policies "makes it unclear what access users had during the incident, and risks the escalated privileges not being revoked." ([AWS SEC10-BP05](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html))

**32. A shared container with default settings loading (added 2026-11, deepening)**

- *How to spot it:* tenant A's session shows context or memory that belongs to tenant B.
- *How to fix it:* `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, a per-tenant `CLAUDE_CONFIG_DIR` and `cwd`, a separate `SessionStore` storage location per tenant if you pass one, and per-tenant egress rules. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A teammate writes `allowed_tools=["Read"]` and says "this agent is read-only now". Explain why that is wrong. Then give two different ways to make it true, and say which part of each one actually does the denying.
2. Your lead agent runs in `acceptEdits`. One worker has no `tools` field. Another has `tools=["Read"]` and the prompt line "never write files". For each worker, say what it can really do and why. Then say what you would change, in what order.
3. Describe how you would prove to a reviewer that the reply-drafter cannot change a file. Say what you set up first, what you ask the agent, what you assert on and why you assert on that instead of the model's reply, why you also need an allowed-side check, and one thing your proof still does not cover.
4. (added 2026-11) Your reader and writer agents share one API key. Explain what two problems that causes, one for security and one for the audit log. Then describe the redesign: what each agent gets, where the real secret should live, and what the service must check on each request.
5. (added 2026-11) A colleague says "the rule already denies the write, so the token scope does not matter". Answer them. Then say what you would assert in a test to prove each of the two layers separately, and what status code the credential layer should return.
6. (added 2026-11, deepening) Compare RBAC, ABAC, ReBAC and capabilities. For each, say what the decision is based on and where you could see that style in an agent system you know. Then say which you would pick for a lead plus three workers, and why a flat tool list may be enough.
7. (added 2026-11, deepening) Explain why Rego needs a `default allow := false` line and Cedar does not. Then say what your hook must do when OPA returns `{}` with HTTP 200, and why.
8. (added 2026-11, deepening) A tool server must call a downstream API for the reader agent. Describe token exchange: what goes in the request, what comes back, why it is better than passing the agent's token on, and which claims you may use for a decision. Name the confused deputy risk it removes.
9. (added 2026-11, deepening) A developer adds an `allow` for a call that your organization denies. Explain which settings levels exist, which wins and why, what `allowManagedPermissionRulesOnly` changes, and two ways a managed rule could silently fail to apply.
10. (added 2026-11, deepening) Your service hosts many customers on one container with the Agent SDK. List the options you set so one tenant's context cannot leak into another's, and say how you would test the isolation.

---

## 10. Sources

All taken from this topic's resource list.

- Agent SDK: Configure permissions — https://code.claude.com/docs/en/agent-sdk/permissions
- Claude Code: Configure permissions — https://code.claude.com/docs/en/permissions
- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- OWASP LLM06:2025 Excessive Agency — https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
- Claude Code subagents (file form) — https://code.claude.com/docs/en/sub-agents (the last part of this page was not read)
- How the agent loop works — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python (only the first 100,000 characters were read)
- Permission modes — https://code.claude.com/docs/en/permission-modes (only the first part was read)
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/ (version read from a summary of the page)
- Added 2026-11: Securely deploying AI agents — https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Added 2026-11: Connect to external tools with MCP — https://code.claude.com/docs/en/agent-sdk/mcp
- Added 2026-11: MCP Authorization specification (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization
- Added 2026-11: MCP Security Best Practices (2026-07-28) — https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices
- Added 2026-11, deepening: Claude Code settings files and precedence — https://code.claude.com/docs/en/settings
- Added 2026-11, deepening: Deploy managed settings — https://code.claude.com/docs/en/managed-settings.md
- Added 2026-11, deepening: Hosting the Agent SDK — https://code.claude.com/docs/en/agent-sdk/hosting
- Added 2026-11, deepening: NIST RBAC project — https://csrc.nist.gov/projects/role-based-access-control
- Added 2026-11, deepening: NIST SP 800-162 (ABAC) — https://csrc.nist.gov/pubs/sp/800/162/upd2/final
- Added 2026-11, deepening: OpenFGA concepts — https://openfga.dev/docs/concepts
- Added 2026-11, deepening: Object-capability model (Wikipedia, community source) — https://en.wikipedia.org/wiki/Object-capability_model
- Added 2026-11, deepening: OPA policy language — https://www.openpolicyagent.org/docs/policy-language
- Added 2026-11, deepening: OPA REST API — https://www.openpolicyagent.org/docs/rest-api
- Added 2026-11, deepening: OPA CLI — https://www.openpolicyagent.org/docs/cli
- Added 2026-11, deepening: Cedar policy syntax — https://docs.cedarpolicy.com/policies/syntax-policy.html
- Added 2026-11, deepening: Cedar terminology — https://docs.cedarpolicy.com/overview/terminology.html
- Added 2026-11, deepening: RFC 8693 OAuth 2.0 Token Exchange — https://www.rfc-editor.org/rfc/rfc8693
- Added 2026-11, deepening: AWS IAM confused deputy problem — https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
- Added 2026-11, deepening: AWS STS AssumeRole — https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html
- Added 2026-11, deepening: AWS revoke role session credentials — https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html
- Added 2026-11, deepening: HashiCorp Vault leases — https://developer.hashicorp.com/vault/docs/concepts/lease
- Added 2026-11, deepening: SPIFFE concepts — https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/
- Added 2026-11, deepening: AWS SEC10-BP05 Pre-provision access — https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_incident_response_pre_provision_access.html
- Added 2026-11, deepening: AWS tenant isolation (SaaS fundamentals whitepaper, "for historical reference only") — https://docs.aws.amazon.com/whitepapers/latest/saas-architecture-fundamentals/tenant-isolation.html

**Not verified — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- The Python option spellings `permission_mode="dontAsk"` and `setting_sources=[]` follow from the Python option table. The docs pages read did not show them in a Python sample.
- Whether top-level `allowed_tools` and `disallowed_tools` apply to calls made inside a subagent is not stated outright in the docs we read.
- Which mode a subagent runs in when none is set on it, under a `dontAsk` main session.
- What `ResultMessage.permission_denials` contains, and the exact rejection text a denied call returns.
- The `PreToolUse` hook return shape and the `can_use_tool` function signature were not in the docs we read, so this lesson has no code for either. Topic 4.4 covers hooks. The Python reference does give the deny result type: `PermissionResultDeny(behavior="deny", message, interrupt)`, where `message` explains the denial and `interrupt=True` interrupts the run. ([python](https://code.claude.com/docs/en/agent-sdk/python))
- The "what a Bash rule doesn't match" section of the permissions page was not read in full.
- (Closed 2026-12-01) The environment variable for the API key: the hosting page says "the subprocess reads `ANTHROPIC_API_KEY` from its environment" (3.21). ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- That an allow rule written as `Edit(path)` approves a `Write` call is not shown in the docs we read. Confirm it in a live test.
- The learner's installed Claude Code version was not checked against the version gates.
- (Updated 2026-12-01) The 10.1 lesson (`lessons/10-guardrails-and-security/10.1-agent-threat-model/lesson.md`) and the 3.4 lesson (`lessons/03-claude-code/3.4-settings-and-permissions/lesson.md`) now exist. Their first 150 lines were read and the terms were aligned (Excessive Agency and its three root causes, blast radius, deny/ask/allow, precedence, anchor). The example agents in this lesson (support triage, `ticket-reader`, `reply-drafter`) are our own and differ from the 10.1 demo agent. The rest of both lessons was not read.
- Added 2026-11: Part 5 was not run. Whether a subagent can carry its own credential via `AgentDefinition.mcpServers` was not tested, and no official page defining per-agent identity for Claude Code or the Agent SDK was found.
- Added 2026-11: the fake local service used in Part 5 (and its 403 and audit-log behaviour) is our design. It is not in the docs.
- Added 2026-11: the DeepLearning.AI "Adding Identity to an Agent" lesson was not opened, so nothing from it is used. The `claude-agent-sdk` version was not re-checked for this addition.
- Added 2026-11, deepening: the pages for 3.15 to 3.22 were read through a fetch tool that returns processed text, so quotes are the tool's extraction, not raw page text.
- Added 2026-11, deepening: the OPA and Cedar install routes, OpenFGA server setup, Cedar schema and validation, and the unread tail of the OPA policy-language page were not opened. Whether OPA or Cedar can be called from a Claude Code `PreToolUse` hook was not checked. The Part 6 negated test form (`not allow with input as ...`) was not shown on the pages read.
- Added 2026-11, deepening: no page read defines ReBAC. The "principle of least authority" wording and the claim that capabilities avoid ambient authority came only from a search summary and are not used here.
- Added 2026-11, deepening: for RFC 8693 the fetch tool gave a summary of the section 2.3 example. The exact example JSON and the JSON shape of `act` were not copied.
- Added 2026-11, deepening: the mapping of RBAC, ABAC, ReBAC and capabilities onto Claude Code features, the policy-engine hook design, the token exchange design, the agent JIT and break-glass design, the Part 7 token sketch and the isolation and managed-settings tests are our design. They are not in any page and have not been run. No short-lived-credential page we read is about AI agents.
- Added 2026-11, deepening: the managed-settings page was read on 2026-11-27 to about line 170; the sections Find entries Claude Code dropped, Keys that fail closed, unreadable managed file and What a developer can change were read 2026-12-01 (facts 90 to 94). Still not read: allowManagedHooksOnly, allowManagedMcpServersOnly and the settings-reference entry. The server-managed (hourly) and MDM (30-minute) intervals are from a table and were not tested. The AWS "Break glass access" whitepaper returned 404.
- Added 2026-11, deepening: the code check of 2026-11-27 found no syntax errors or missing imports in the lesson samples, and live samples were not executed. Part 4 had no imports of its own; a note now says to place it with Part 2.
