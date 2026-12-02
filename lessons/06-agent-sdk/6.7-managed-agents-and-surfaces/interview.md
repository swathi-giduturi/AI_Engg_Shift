# 6.7 Interview questions

Managed Agents is beta. A strong candidate says so and says what they would re-check.

## 1. Who runs the agent loop in the Agent SDK, the Client SDK and Managed Agents? Why does it matter?

**Strong answer contains**
- Client SDK: you write the loop (or use the tool runner). Agent SDK: a library runs the loop, in a process you operate. Managed Agents: Anthropic runs it; your code sends and receives events.
- Consequences: who needs servers, where state lives (local file against server-side), where built-in tools run (your machine against a cloud sandbox), what the code has to handle (events, custom tool replies).
- Uses the words agent, environment, session and events correctly.

**Common weak answer**
"Managed Agents is just the SDK in the cloud." This misses that the config is created once and versioned, that custom tools are answered by your client, and that state and data rules change.

## 2. A colleague wants to move our Agent SDK triage agent to Managed Agents. What do you check first?

**Strong answer contains**
- Data: the hosted service has no ZDR or HIPAA BAA, and transcripts persist until deleted. What data does the agent see?
- MCP: servers must be reachable at a URL. A local server will not work.
- Cost: tokens plus $0.08 per running hour, no Batch discount. Measure on the same input.
- Mapping: `ClaudeAgentOptions` to agent create; `@tool` to custom tools; permission mode to per-tool policies; `cwd` to session resources.
- Beta status and who owns the risk.

**Common weak answer**
Lists only features ("it has persistent sessions and scheduling") with no check on data, cost or reachability.

## 3. How would you stop a Managed Agent session spending more than intended?

**Strong answer contains**
- A `budget` at session creation, in whole US cents as a string, USD only.
- It is a hard cap, but the in-flight request finishes, so the final cost can pass it slightly.
- At the cap the session goes idle with `budget_reached`; the client loop must break on that, and `user.message` returns 400.
- The $0.08 hour fee, deleting sessions, and an overall timeout on the client.
- Can compare with `max_budget_usd` in the SDK, which also overshoots by up to one response (source: 6.1 resources.md, fact 13, https://code.claude.com/docs/en/agent-sdk/agent-loop).

**Common weak answer**
"Set a max_tokens." That is a per-request setting, not a session spend cap. Or "write the budget as dollars".

## 4. Describe how a human approval step works on a built-in tool in Managed Agents. Where does it not apply?

**Strong answer contains**
- Policy `always_ask` on the tool. The session goes idle with `requires_action` and lists blocking event IDs.
- The client replies with `user.tool_confirmation`, `allow` or `deny` (optional message).
- A confirmation for a call that did not need approval gives a 400.
- `auto` is not a human checkpoint.
- Policies do not cover custom tools; your client controls those.

**Common weak answer**
Says `auto` asks the human only when risky, or that the policy covers custom tools.

## 5. Write the one-page argument for choosing a surface for a new weekly reporting job. What goes in it?

**Strong answer contains**
- A decision record: context, options, criteria, decision, consequences, revisit when.
- Criteria tied to facts: loop owner, state location, data eligibility, cost model, MCP reach, approval model.
- Numbers from a measured run on the same input, and an honest note that a small test does not predict scale.
- Revisit triggers: beta ends, pricing changes, data changes.
- Prefers the simplest option that meets the needs (6.5), and does not say a newer surface is better by default.

**Common weak answer**
"Managed Agents is the newest, so use it", or a record with no numbers and no revisit triggers.
