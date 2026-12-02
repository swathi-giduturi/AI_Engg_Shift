# 10.7 Quiz — audit logging

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** OWASP says each logged event should answer four questions. Name them.

**2. (easy)** An agent system has two "who"s. Name both and say which field value you write when nobody answered an approval request.

**3. (easy)** Which of these belong in an audit record, and which do not? Give a reason for each that does not.
- a) the tool name
- b) the API key the agent used
- c) the approver's stand-in ID
- d) the full text a tool returned
- e) the length of the command

**4. (easy)** True or false: "The audit log can use the same file as the debug log, as long as it is JSON." Explain.

**5. (medium)** One approved tool call produces three records. Name the three events in order, and the field that joins them. Where does that field come from?

**6. (medium)** A tool input has the key `pwd` holding a password and the key `note` holding a customer's email. Your summarizer has a key list of `password`, `token`, `api_key`, `authorization`, `secret` and an allow-list of `file_path`. What does each value become, and why is the allow-list the safer design?

**7. (medium)** What does a failing hook do by default, why is that dangerous for an audit hook, and which setting changes it? Why can an async hook (`{"async_": True}`) not give the same protection?

**8. (medium)** Your gate writes `approval_refused` and `approval_timeout` records. A colleague says: "Timeout is just a refusal, use one event." Give two reasons they are wrong, and say what the `approver` field holds for a timeout.

**9. (hard)** Each record stores the hash of the previous line. Name two kinds of tampering this will not detect, and say what else OWASP asks for that the chain does not provide.

**10. (hard)** The model's final message says "I deleted the old file". The audit file has `tool_requested` and `approval_refused` for the delete call, and nothing after. Which source do you trust, why, and what does this say about how records must be built?

---

## Answers

**1.** When, where, who and what (OWASP). Lesson section 3.2.

**2.** The actor (the agent that asked for the tool call) and the approver (the person who decided at the gate). With no reply the approver value is `"none"`. Section 3.3.

**3.** a, c and e belong. b does not: a secret in the audit log is a leak that lasts, because the log is read by more people and kept for longer. d does not: tool results can hold file contents or customer data, so log only the size. Sections 3.6 and 3.7.

**4.** False. The audit log has a fixed schema, longer retention and a restricted set of readers. A debug log has none of these, and stack traces and raw payloads would end up in the file everyone can read. JSON fixes the format, not the purpose. Section 3.1 and mistake 14.

**5.** `tool_requested`, then `approval_granted`, then `tool_result`. They are joined by `tool_use_id`, which the SDK passes to every hook callback and which correlates the `PreToolUse` and `PostToolUse` events of one call. Sections 3.4 and 4.

**6.** `pwd` is not matched by the key list, but it is not on the allow-list either, so it becomes `{"len": ..., "sha256": ...}`: hidden. `note` is also hidden the same way. Only `file_path` would be readable. A deny-list catches only the names its author thought of, so `pwd` would have leaked; an allow-list fails safe because an unexpected field is hidden by default. The cost: the auditor sees that a field existed and how long it was, not its text. Sections 3.7 and mistake 2.

**7.** It fails open: "if a callback throws ... the action goes ahead", and your app gets a warning tagged `hook_callback_failed`. For an audit hook that means the disk fills, the write fails, and the risky tool runs with no record. `on_failure="block"` on the `HookMatcher` (SDK v0.2.177 or later) blocks instead. An async hook's output cannot block or modify, so it cannot stop the call. It suits low-risk tools only. Sections 3.12, 7 and mistake 5.

**8.** First, they are different facts: a refusal means a person said no, a timeout means nobody answered, and an auditor will ask which one it was. Second, they need different responses (a missed reply may need follow-up and tells you about process, not judgement), and the deny messages to the agent differ. On a timeout `approver` is `"none"` because nobody decided; naming a person would say a person did. Sections 3.4 and mistakes 7 and 8.

**9.** It does not detect removal of the last lines (nothing after them holds their hash), and it does not stop someone who can rewrite the whole file and recompute every hash. OWASP also asks for copies on read-only media as soon as possible, restricted and periodically reviewed read privileges, and secure transmission over untrusted networks. Sections 3.9 and 5.

**10.** Trust the audit file. The model's summary can be false (1.7): it may claim a delete that the human refused. Records must be built only from the real hook inputs and the real decision, never from the model's description of its work. Section 3.5 and mistake 10.

---

**Scoring:** count one point per question where your answer has the main points above.
