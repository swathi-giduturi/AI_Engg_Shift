# 10.7 Interview questions — audit logging for agents

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R5 (guardrails, including audit logging), R10 (working with security, legal and compliance) and P6 (regulated industries, where auditability matters).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise: "in my audit trail I ..." is stronger than a general statement.

---

## Question 1 — An agent deleted a record last Tuesday. How would you find out who approved it and what it actually ran?

**A strong answer contains**

- Look in a dedicated audit log, not the debug log.
- Filter by `tool_use_id`, the ID that joins the request, the approval and the result.
- Read the sequence: `tool_requested`, then `approval_granted` (with the approver's stand-in), then `tool_result`, each with a UTC timestamp.
- A refusal or timeout leaves `tool_requested` and an approval record with no result. Silence has `approver: none`.
- The records come from real hook inputs, not from the model's summary, because a model can claim something that did not happen.
- Admit the limit: a hashed command shows that a command existed and its size. If someone names the command, you hash it and compare. You cannot read it back.
- The stand-in resolves to a real person through a mapping kept elsewhere, with tighter access.

**A common weak answer**

"I'd check the application logs and the agent's chat history." This relies on logs with no fixed schema and no join key, and treats the model's own account as evidence. It never mentions the approver as a separate actor.

---

## Question 2 — What must never be in an audit log, and how do you stop it getting in?

**A strong answer contains**

- Passwords, keys and other secrets, session identifiers (hash them if you need to track a session), and personal data that the law or policy does not allow. OWASP: "Never log data unless it is legally sanctioned."
- Why it is worse for agents: tool inputs are written by a model and tool results come from outside, so you do not control what flows through.
- Layers: allow-list first (log argument names, sizes and hashes), a key-based scrubber second, a value scan third, pseudonymized people, capped sizes, never full results or prompts.
- Why allow-list over deny-list: it fails safe, a deny-list only catches secrets you thought of.
- A test: plant a fake secret and a fake email, run the writer, assert neither appears in the file. Mention what you found about holes, for example a readable field that still held an email until you added the scan.
- Hashes of short or guessable values can be guessed back.

**A common weak answer**

"I redact anything that looks like a password." This is a deny-list and a single layer. It does not say what happens to a secret under an unexpected key, never tests, and ignores personal data.

---

## Question 3 — What happens if the audit write fails while the agent is working? What do you want to happen?

**A strong answer contains**

- By default a failing SDK hook fails open: the action goes ahead, the app only gets a warning with the tag `hook_callback_failed`.
- For risky actions you want to fail closed: no record, no action. Use `on_failure="block"` on the `PreToolUse` matcher (SDK v0.2.177 or later), and a hand-written deny in the approval gate, because the gate is not a hook.
- Why an async hook cannot do this: its output cannot block or modify.
- The trade-off: a blocking write adds latency before each call. Complete against fast. For read-only tools you may accept the async route.
- You tested it: pointed the path at a missing folder and saw the tool not run. If you could not test it live, you say so and what you would check.
- The decision record is written before the allow is returned.

**A common weak answer**

"I'd wrap it in try/except and log an error." Swallowing the failure means the risky action runs unrecorded, which is the worst result. Another weak answer: "make the hook async so it doesn't slow the agent", which removes the ability to block.

---

## Question 4 — A compliance team asks whether your audit log is tamper-proof. What do you tell them?

**A strong answer contains**

- Honesty first: not tamper-proof. OWASP asks for tamper detection but does not prescribe a method.
- What a hash chain gives: each record stores the hash of the previous line, so an edit or deletion in the middle is detected at the next line.
- What it does not: removal of the last lines, or a full rewrite by someone who can recompute every hash. Restarts also break a naive chain, so the writer must resume from the last line.
- What does the real work: copying the log to read-only storage the agent cannot change as soon as possible, restricted and reviewed read access, secure transmission, and one writer.
- Retention is a minimum and a maximum, set with legal and compliance (R10), not guessed by engineering.
- A prototype single-file log is not legal evidence.

**A common weak answer**

"Yes, it uses a blockchain-style hash chain so it can't be changed." Over-claims, and ignores the limits and the storage controls. The other weak answer is "no idea, that's security's job", which shows no ownership of the evidence.

---

## Question 5 — Why not just use the SDK's telemetry or Python's `logging` module as the audit log?

**A strong answer contains**

- They are useful, and many teams run both: telemetry for operations, a separate audit file for a fixed schema, redaction and the tamper check.
- With telemetry you do not control the schema, and export failures can be silent (9.5).
- With `logging`, formatting errors can drop a message: a format string that names an `extra` key a call did not supply means the message is not logged. For audit, a line that silently goes missing is the worst outcome, so write a fixed set of fields directly.
- A `logging.Filter` on a handler is still good for redacting your ordinary logs, as a second layer. A single email pattern has holes.
- Audit logs have longer retention, tighter read access and a fixed schema, so they should not share a file with debug output.
- Keep levels in deployment configuration, and DEBUG out of live deployments, since raw payloads leak there.

**A common weak answer**

"Logging is logging, I'd just set the level to INFO and ship it." This ignores schema, retention, access and redaction, and mixes audit with debug.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
