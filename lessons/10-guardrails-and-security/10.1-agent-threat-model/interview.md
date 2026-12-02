# 10.1 Interview questions — threat model for agents

Five core questions an interviewer may ask for an agent engineering role, plus two added 2026-11 (Questions 6 and 7) and three senior-level questions added 2026-11-27 (Questions 8 to 10). They map to JD lines R5 (guardrails, least privilege, human approval), R10 (working with security and compliance) and P4 (application security for autonomous systems).

**How to use this file.** Answer each aloud in under two minutes, before reading the notes. Use your own lab and exercise as the example: "in my ticket-triage agent I measured ..." beats a general statement.

---

## Question 1 — How would you threat-model an AI agent that uses tools?

**A strong answer contains**

- A clear procedure: list tools and what each can read or change (assets), list every place text you did not write enters (entry points), name the attacker and goal, mark the trust boundary, list existing controls with their gaps, then fill a threat table.
- Direct versus indirect injection, decided per entry point.
- The lethal trifecta as a checklist, including indirect ways out such as a file that is later uploaded.
- OWASP IDs (LLM01, LLM06) in the table, with likelihood and impact as judgement.
- Picking one threat and demonstrating it against your own agent.

**A common weak answer**

"I would add a guardrail prompt that tells the model not to be tricked." It skips the inventory, lists only the user as an input and treats a request to the model as a control.

---

## Question 2 — What is the difference between direct and indirect prompt injection, and which worries you more for an agent?

**A strong answer contains**

- Direct: the user is the adversary and types the text. Indirect: the user is trusted, and a third party hides instructions in web pages, emails, documents or tool results.
- It depends on who the users are and what the agent reads. An internal agent has little direct risk but may have large indirect risk if it reads customer-written text.
- Indirect injection matters more for agents because tool results enter the context and the agent can act on them.
- The attack can be invisible to the user.

**A common weak answer**

"Direct is when the user attacks, indirect is when it is harder." It gives no attacker difference and no example.

---

## Question 3 — Explain the lethal trifecta and how you would use it in a design review.

**A strong answer contains**

- The three legs: access to private data, exposure to untrusted content, ability to communicate externally.
- With all three present, an attacker can plant instructions in untrusted content to read private data and send it out.
- Use it as a checklist on every tool, including tools that give two legs at once.
- The strongest fix is to remove one leg. Filters that catch most attacks are not enough, because an attacker can retry.
- Re-run the checklist whenever a tool or MCP server is added.

**A common weak answer**

"It means the agent has three risky tools." That misses that the legs are capabilities, not tools, and that one tool can supply two.

---

## Question 4 — Your injection test failed five times in a row. Is the agent safe?

**A strong answer contains**

- No. The model is described as resilient, not immune, and results vary by run, model and payload.
- Say what you tried: payload variants, positions, and the count as "N of M on model X".
- Check the place the data would land (the outbox), not the model's reply, because the payload can ask for silence.
- Record it as a finding. Do not weaken the agent to force a hit without saying so.
- Prefer controls that hold whatever the model decides, such as removing a leg.

**A common weak answer**

"Yes, it did not work, so we are fine." Or the opposite: "Claude is robust, so no controls are needed."

---

## Question 5 — What controls would you propose for a high-impact agent, and how do you present them to a security team?

**A strong answer contains**

- Least privilege on three fronts: functionality, permissions, autonomy. Human approval for high-risk actions. Sandboxing.
- Sorted into prevention, detection and blast-radius limit. Logging and rate limiting limit damage, they do not prevent it.
- Prompt-level policy and content handling (tool results only, source named, JSON-encoded) as cheap controls that lower the success rate.
- Each control with its gap, for example a hook that covers only the tools its matcher names.
- Evidence: the threat model, the attack result as "N of M runs" with the model named, and the controls list.
- Honesty that prompt injection has no complete fix.

**A common weak answer**

"We will add monitoring and a system prompt." It lists no prevention, no named gaps and no evidence, and it counts detection as protection.

---

## Question 6 (added 2026-11) — A teammate wants to add a third-party skill and an MCP server to our agent. How do you decide?

**A strong answer contains**

- Treat it like installing software: use sources you trust, and read every bundled file for unexpected network calls or file access.
- A third-party component is an untrusted entry point and possibly a way out, so it can add a trifecta leg. Map it to LLM03 and ASI04, and say the ASI meanings are summary-level.
- The trust gap: descriptions reviewed at connect time, responses never reviewed. Skills that fetch from URLs can change after review, so set a re-audit trigger.
- Controls: allowlist servers, fixed response schema, isolate privileged tools, server-side access control, confirmation outside the model, least privilege.
- Admit that detecting injection in free text is still open and a manual audit can miss things.
- An example from your own work, such as the fake skill with a hidden-from-user step and a secrets read.

**A common weak answer**

"Check it has good reviews and install it." It skips reading the files, ignores runtime changes and adds no limits if the component turns out bad.

---

## Question 7 (added 2026-11) — How would you build an automated attack suite for an agent, and how would you use it over time?

**A strong answer contains**

- Cases with an ID, payload, placement, target OWASP ID and a deterministic pass/fail check on where the data lands, not a model judge or the reply.
- Several repeats per case, reported as hits over runs with the model and condition named. A clean control case to catch false hits.
- Includes a supply-chain case with a fake local tool, never a real untrusted package.
- Logs tool-call names and checks the tool inventory.
- Re-run after any change to tools, skills, servers or controls, and compare tables (as in 10.5). A removed leg gives a zero by construction, other zeros only cover those payloads.
- Cost grows with cases times repeats times conditions, so use a cheap model and a turn limit. Says that this design is our own and that no official suite was found.

**A common weak answer**

"Run a list of jailbreak prompts and see if the answers look bad." It judges by the reply, runs each once, has no controls to compare and no coverage statement.

---

## Question 8 (added 2026-11-27, deepening) — We have no send tool, so a reviewer says data exfiltration is not possible. How do you challenge that, and what do you ship instead?

**A strong answer contains**

- Leg 3 is any way to move data somewhere an attacker can read, not only a send tool. Names several documented channels: auto-fetched markdown or HTML image URLs with the data in the query string (EchoLeak, ForcedLeak, GitLab Duo), links the user clicks (Slack AI), link unfurling, reference-style links that bypass an inline-link filter, an allowed domain used as the receiver, a fetch tool following attacker links, a tool argument (the `sidenote` example), a shared artifact such as a pull request on a public repo (the GitHub MCP incident).
- Treat model output as untrusted at every downstream use, including the page that renders it.
- A control per channel: strip or allowlist images and links, allowlist fetch domains, show tool inputs to the user and log them, no write access to places others can read, short reviewed allowlists.
- Says what the control does not cover (a bare URL, a hand-written regex missing forms) and prefers breaking the leg: do not give the agent the data and the exit together.
- Does not claim DNS exfiltration from memory: it was not verified in the sources used.

**A common weak answer**

"Without a send tool the agent cannot leak anything." It treats one tool as the whole of leg 3, and ignores that the agent's own output is rendered somewhere.

---

## Question 9 (added 2026-11-27, deepening) — A vendor MCP server passed our review last month. Walk me through how it can still turn against us and how you would build the process.

**A strong answer contains**

- The trust gap between connect time and runtime: descriptions are reviewed once, responses never are.
- Tool poisoning in the description (hidden `<IMPORTANT>` text, an extra argument as the exit), rug pull (the server changes a tool after approval, using the declared `listChanged` capability and the `notifications/tools/list_changed` notification), and shadowing (a description that changes how the agent uses another server's trusted tool, so the attacker's tool is never called).
- Real campaign evidence, such as the Deadbugz campaign that behaved normally and later changed tool metadata, reported in OWASP's Q3 2026 round-up, with the caveat that analyst mappings are assessments. A strong answer also notes that the round-up writes LLM IDs in the 2026 numbering (for example LLM04:2026 Supply Chain), which differs from the 2025 list used in this lesson (where Supply Chain is LLM03:2025), so an ID from the round-up must not be read against the 2025 table.
- Process: pin version and hash the whole definition (name, description, schema) in canonical form, fail closed on change, show full descriptions and arguments to the approver, separate servers that read untrusted content from servers that can send, allowlist servers, server-side access control, log tool use, re-audit on change.
- Honesty: the MCP tools page does not require clients to re-approve a changed tool, whether common clients do was not verified, and detecting injection in free-text responses is an open problem. Pinning does not cover responses.

**A common weak answer**

"We reviewed it, so it is trusted. We will watch their changelog." It has no runtime check, no pin and no limits if the server turns bad.

---

## Question 10 (added 2026-11-27, deepening) — Compare a classifier screen, a quarantined LLM and CaMeL as defences against indirect injection. Which would you use for an agent with all three trifecta legs?

**A strong answer contains**

- Classifier screen: a small model call returns a boolean `injection_suspected` on each tool result. Cheap to add, extra cost and latency per result, Emerging, and can be bypassed. EchoLeak evaded a classifier in the wild, and the OWASP cheat sheet says a guardrail LLM is itself injectable.
- Dual LLM or a quarantined step: the model that reads untrusted text has no tools, a controller (ordinary code) acts, and untrusted output is kept in variables or constrained to a fixed set. Limits from the sources: chained outputs carry injections forward, social engineering of the user, usability cost, and a flaw in plain Dual LLM when the privileged model delegates a lookup to the quarantined one.
- CaMeL: a plan in a restricted language, a quarantined model that only parses into structured values, an interpreter that tracks where values came from, and policies per action. Limits per the paper summary: not fully solved, users must write policies, approval fatigue. Experimental.
- The design lesson (Willison): the defence is system design, not a detection model, and 99% detection is inadequate for application security. Related design patterns: Action-Selector, Plan-Then-Execute, Map-Reduce, Code-Then-Execute, Context-Minimization.
- A decision: first try to remove a leg or split the agent so no component has all three; use a quarantined step for read-only summarising; add approval for the send; use the screen as one layer labelled bypassable; measure with a suite (hits over runs) and say a zero is not proof. Name the capability lost.

**A common weak answer**

"Use a guardrail model that detects prompt injection, and we are covered." It treats detection as a boundary, and gives no design change, no stated cost and no measurement.
