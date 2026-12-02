# 6.7 Quiz: Managed Agents and choosing a surface

Ten questions, easy to hard. Answer on paper first, then check the end. Managed Agents is beta; if an answer here disagrees with the current docs, the docs win.

**1.** Name the four surfaces in the official chooser, and say which one has Anthropic host the agent.

**2.** What is the one-line difference between the Agent SDK and Managed Agents?

**3.** Name the four core concepts of Managed Agents and say what each is in one phrase.

**4.** A session has finished its work. Which status is it in?
(a) `terminated` (b) `idle` (c) `rescheduling` (d) `running`

**5.** You want a 75-cent cap on a session. What do you write as the amount, and what happens when the cap is reached?

**6.** What are the two parts of the Managed Agents bill? When is the second part metered?

**7.** Why must you open the event stream before you send the first `user.message`?

**8.** The agent calls your custom tool `get_ticket`. List the events in order, and say who runs the function. Then say why a permission policy does not apply to it.

**9.** A policy is `auto` on a built-in tool. Your teammate says this means a person reviews risky calls. Are they right? What would you use instead?

**10.** A team wants to triage tickets that contain real customer data and must have Zero Data Retention. Give your recommendation, with two reasons, and name one thing you would re-check because of the beta status.

---

## Answers

**1.** Agent SDK, Claude Code CLI, Client SDK, Managed Agents. Managed Agents is the hosted one.

**2.** The SDK runs in a process you operate. Managed Agents runs in Anthropic's infrastructure.

**3.** Agent: model, system prompt, tools, MCP servers, skills. Environment: where sessions run (cloud sandbox or self-hosted). Session: one running agent instance in an environment doing one task. Events: messages between your app and the agent.

**4.** (b) `idle`. A finished session goes idle, not terminated.

**5.** `"75"`, whole US cents as a string, currency `USD`. At the cap the session goes `idle` with stop reason `budget_reached`. The request already in flight finishes, so the cost can land slightly over. A `user.message` is then rejected with a 400.

**6.** Tokens at normal model rates, plus $0.08 per session-hour. The hour part is metered only while the status is `running`, not while idle, rescheduling or terminated. There is no Batch discount.

**7.** A stream delivers only events emitted after it opens. If you send first, early events are missed and the loop can wait for ever.

**8.** The agent emits `agent.custom_tool_use`. Your client runs the function (Claude does not). Your client replies with `user.custom_tool_result`, using the event's ID as `custom_tool_use_id`. Then the agent continues, emits `agent.message`, and the session goes idle with `end_turn`. Permission policies cover server-run tools (built-in and MCP toolsets). A custom tool runs in your own code, so you already control it.

**9.** No. `auto` is not a human checkpoint: a call judged safe runs before anyone sees it. Use `always_ask`, which pauses the session with `requires_action` until a `user.tool_confirmation` arrives.

**10.** Do not use hosted Managed Agents. It is not eligible for ZDR (or a HIPAA BAA) and keeps transcripts on the server until deleted. Options: the Agent SDK in a process you operate (check your own retention needs), or the self-hosted Managed Agents option, which the docs say is the exception for ZDR (pricing by contacting Anthropic). Re-check: the eligibility statement and the exact behaviour of the self-hosted option in the current docs, because the product may change between releases.
