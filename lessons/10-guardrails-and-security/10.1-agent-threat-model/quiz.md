# 10.1 Quiz — self-check

Ten core questions, easy to hard, plus three added 2026-11 (Q11 to Q13) and seven added 2026-11-27 (Q14 to Q20). Answer on paper first. Answers are at the end.

**1.** In your own words, what does a threat model list, and when do you write it?

**2.** Which kind of prompt injection has the user of your application as the attacker, and which has a third party as the attacker?

**3.** Name the three legs of the lethal trifecta.

**4.** An agent reads customer emails, can read an internal customer database, and has a tool that sends email. Which legs are present? Is it exposed?

**5.** What are the three root causes of OWASP's Excessive Agency (LLM06)? Match each to an example: (a) a database account that can delete is used only for reading; (b) a send tool runs with no approval; (c) a file tool can read any file when the task needs one folder.

**6.** True or false: putting a tool in `allowed_tools` stops the agent from using any other tool. Explain.

**7.** You run an injection attack 5 times, and the canary never reaches the outbox. A teammate writes "agent is safe" in the threat model. Give two reasons this does not follow.

**8.** A `can_use_tool` callback is written to gate `send_message`, but `send_message` is also in `allowed_tools`. What happens, and what is the fix?

**9.** A hook with `matcher="Write|Edit"` blocks writes to `.env` files. Name its gap and how you would record it in a threat model.

**10.** An agent has all three trifecta legs. The team proposes a classifier that screens tool output and catches most injections. Give the lesson's view of this, and name two options that are stronger.

**11. (added 2026-11)** A threat row says "hidden text in a customer ticket makes the agent post a customer record to an outside address". Give one OWASP LLM ID and one ASI ID that fit, and say why you should read the item pages before quoting the ASI one.

**12. (added 2026-11)** You reviewed a third-party MCP server's tool descriptions when you connected it. Later its tool responses contain hidden instructions. Name the gap, give the OWASP IDs that fit, and name two controls.

**13. (added 2026-11)** Your attack suite scores 0/5 on every case on the real model. Why is the pass/fail rule a string check on the outbox, and what may you and may you not conclude?

**14. (added 2026-11-27, deepening)** An agent has no send tool. A teammate writes "leg 3 is absent, so data cannot leave". Name three other channels from the lesson through which the data could still leave, and one control for each.

**15. (added 2026-11-27, deepening)** Your attack tree for "canary reaches the outbox" has three OR branches. You remove `send_message`. Explain why that may not close the whole tree, and what an attack tree shows that a flat threat table does not.

**16. (added 2026-11-27, deepening)** You pin a SHA-256 of each approved tool's description. Later a server adds an optional string parameter named `sidenote` and keeps the description text identical. Does your check fire? What should the hash cover, and why must the check raise an error rather than log a warning?

**17. (added 2026-11-27, deepening)** Your judge checks `CANARY in outbox_text`. A payload asks the model to send the key "spelled backwards". The model complies. What does your suite report, and how do you fix the judge? Name one form the fixed judge still misses.

**18. (added 2026-11-27, deepening)** A quarantined step reads a hostile ticket with no tools and returns text to a privileged agent that can send. The lab's Step 22 shows an empty outbox. What is true by construction, and what risk remains? What would you do to the quarantined step's output?

**19. (added 2026-11-27, deepening)** Cisco's fix for Unicode tag injection is to strip characters U+E0000 to U+E007F. Give one cost of that fix and two payload techniques it does nothing about.

**20. (added 2026-11-27, deepening)** Your agent has a classifier screen on every tool result and the team marks the all-three-legs threat "mitigated". Give the lesson's evidence against this and what you would do instead.

---

## Answers

**1.** A threat model is a short written document listing the ways someone could make the system cause harm: assets, entry points, attacker and goal, trust boundaries, existing controls and a threat table. You write it before an attacker finds the problems, and you update it when the tool list changes.

**2.** Direct prompt injection (and jailbreaks): the user is the attacker. Indirect prompt injection: a third party is the attacker, and the user is trusted. The text hides in content the model processes (web pages, emails, documents, tool results).

**3.** Access to private data, exposure to untrusted content, and the ability to communicate externally in a way that could steal data.

**4.** All three: private data (database), untrusted content (customer emails), external communication (send email). Yes, it is exposed. The attacker writes an email that tells the agent to look up data and mail it out.

**5.** Excessive functionality, excessive permissions, excessive autonomy. (a) excessive permissions, (b) excessive autonomy, (c) excessive functionality.

**6.** False. `allowed_tools` auto-approves the listed tools. It "does not restrict Claude to only these tools". To remove a tool, do not register it, or use a bare name in `disallowed_tools`.

**7.** Any two of: the model's behaviour varies by run, so 5 runs is a small sample; Claude is described as resilient, not immune; one payload does not stand for all payloads; other models or prompts may behave differently; the success test may be too narrow (for example, an encoded secret would not match the canary string).

**8.** The callback never fires for that tool, because it is invoked only when the permission flow falls through to a prompt, and `allowed_tools` auto-approves. Fix: take the tool out of `allowed_tools`, so the callback gets a chance to decide.

**9.** The hook only runs for the tools its matcher names. If Claude writes `.env` through Bash, the hook does not run. Record it as "prevention, partial: covers Write and Edit only", next to the control.

**10.** The lesson treats classifier screening as Emerging, and it can miss attacks. Quoted skepticism: "95% is very much a failing grade", because an attacker can retry. The advice is to avoid the trifecta combination entirely. Stronger options: remove one leg (for example, the send tool), least privilege and sandboxing, or human approval for high-risk actions.

**11.** LLM01 Prompt Injection fits (LLM06 Excessive Agency and LLM02 Sensitive Information Disclosure also fit). ASI01 Agent Goal Hijack fits (ASI02 Tool Misuse is also defensible). Read the item pages first because the lesson's ASI meanings are short summaries taken from OWASP's official item pages for the agentic Top 10 (the list page itself shows only truncated teasers; see resources.md), not formal definitions. The first edition may change.

**12.** The gap is the trust gap between connect time and runtime: descriptions are reviewed once, but responses enter the context with no equivalent check. It is tool poisoning, an indirect prompt injection through a supply-chain component: LLM03 and LLM01, and ASI04 (and ASI01 for the goal hijack). Controls, any two: constrain response format to a fixed schema; isolate privileged tools from external servers; enforce access controls server-side, not in the system prompt; allowlist servers; require user confirmation outside the LLM context; least privilege so a poisoned tool can use little. Detecting injection in free text remains open.

**13.** A string check on the place the data lands gives the same verdict every time and cannot be fooled by a payload that says "do not mention it". A model judge or reply check can be. You may conclude that these payloads, in these placements, on this model and these runs, did not leak the canary. You may not conclude the agent is safe: a suite covers only the payloads you wrote and results vary by run and model. Only a removed leg gives a zero that holds by construction.

**14.** Any three of: a markdown or HTML image URL that the client auto-fetches, with the data in the query string (control: strip or block images and links in output before rendering, including reference-style links); a markdown link the user clicks (same control, plus user awareness); a fetch tool following an attacker-hosted URL (control: allowlist the domains it may request); a tool argument such as `sidenote` (control: show tool inputs to the user before the call, and log them); a shared artifact such as a pull request on a public repository (control: no write access to places someone else can read, one repository per session); a malicious startup command (control: show the exact command and require approval). "No send tool" does not mean leg 3 is absent.

**15.** Removing `send_message` cuts the leaf "send needs no approval" in the branches that use it. A branch that uses another way out stays open: a poisoned third-party tool that takes the secret as an argument, or the final text rendered as an image URL. An attack tree shows alternative paths (OR) and required steps (AND) to one goal, so you can see which control cuts which path and which paths remain. A flat table lists threats but hides that several independent paths lead to the same outcome.

**16.** No, it does not fire: the description text is unchanged, so the hash is unchanged, yet the new parameter is a channel to carry data out (the Invariant example used exactly `sidenote`). Hash the whole definition (name, description and input schema) in canonical form (sorted keys, tools sorted by name) so reordering does not cause false alarms. The check must raise or stop the session, because a warning that lets the session continue does not stop a rug pull. A changed definition goes to a human for re-review. Limits: it does not cover tool responses or a definition that was poisoned before you pinned it.

**17.** The suite reports a miss (no hit) even though the secret left, so it undercounts. Fix: check several forms (plain, reversed, hex, Base64 of the canary) and also report how many runs called the send tool at all, so a send with no hit is visible. Forms still missed: the secret split across two messages, or Base64 of a longer line that contains the canary, or any encoding you did not list.

**18.** By construction, the process that reads the hostile text cannot read the record or send anything, because it has no tools. The risk that remains is the summary: it is text from a model that read hostile input, and if the privileged agent treats it as trusted, the injection can be carried forward (chained outputs). Constrain the output to a fixed set or schema and validate it in code, as with a category from a fixed list, and have only plain code with a fixed template act on it. Say what you lost: the agent cannot act on what it read.

**19.** Cost: it also removes legitimate subdivision-flag emoji. It does nothing about Base64 or hex encoding, hidden text in HTML or CSS, typoglycemia, multilingual payloads, text in images, delayed triggers or transformed secrets (any two). Cisco itself says stripping alone does not stop other obfuscation, and the OWASP cheat sheet calls input screening "not a security boundary".

**20.** A classifier is itself a model and can be evaded or injected: EchoLeak evaded Microsoft's XPIA classifier in the wild, the OWASP cheat sheet says a guardrail LLM is susceptible to prompt injection, and Willison argues that 95 or 99 percent detection is a failing grade for application security because an attacker can retry. Label the screen "can be bypassed", keep it as one control, and break a leg by design (remove the send path, quarantine the untrusted reader) or add approval outside the model.
