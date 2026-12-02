# 8.2 Interview questions — agent memory

Five questions an interviewer may ask for an agent engineering role, plus two added 2026-11 (questions 6 and 7, on memory types, consolidation and what the memory tool does and does not give you). They map to JD line P3 (retrieval, vector databases and context engineering techniques). Memory is a context engineering technique.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my notes agent, the handler refused ..." is stronger than a general statement.

---

## Question 1 — A model has no memory between calls. How would you give an agent memory that survives a restart?

**A strong answer contains**

- The model keeps nothing between calls. Everything it knows is in the messages you send, so something must write facts down outside the context window and load them again.
- Name the layers and keep them apart: working notes inside one task, durable cross-session memory, and the transcript.
- The Claude memory tool as one concrete route: a client-side tool, enabled with `{"type": "memory_20250818", "name": "memory"}`, six file commands, a handler in your own code that maps `/memories` onto real storage.
- The proof you would run: two separate processes on the same store, one writes, one reads, then a correction shown as a before and after of the file.
- Alternatives with a reason: application state passed into a fresh prompt, or a session resume, and when each fits.

**A common weak answer**

"I would put the whole chat history in the prompt each time" or "I would use a vector database". The first ignores context growth and cost. The second skips the question of what to store and how it is corrected. Neither shows an understanding of the layers, and neither can say how you would test that it survives a restart.

---

## Question 2 — What is the difference between resuming a session and having memory?

**A strong answer contains**

- A session is the conversation history written to disk. Resuming it brings back the whole old conversation, so context grows. "Sessions persist the conversation, not the filesystem."
- Memory brings back only the facts someone chose to write down, and loads them when needed.
- Practical differences: session files are local to the machine and old transcripts are deleted after a cleanup period, so a session is not safe for facts that must last.
- The rule of thumb: choose by whether the data must outlive the conversation. If so, use memory or the application's own state.
- A mention that you can capture results in your own state and pass them into a fresh prompt, which the docs say is often more robust than moving transcripts around.

**A common weak answer**

"They are the same, both let the agent remember." This confuses replaying a conversation with keeping facts. It also misses that a resumed session makes the context bigger every time, and that it disappears with the transcript.

---

## Question 3 — You expose a file-based memory tool to a model. What can go wrong, and what do you build into the handler?

**A strong answer contains**

- Path traversal: a path such as `/memories/../../secrets.env` reaching outside the folder. The defence is to validate every path in every command: require the prefix, resolve the real path, check it stays inside the base (`resolve()` and `relative_to()` in Python), reject `..`, backslashes and `%2e`. Ideally a test that proves a bad path is refused and changes nothing.
- Secrets: the model only "usually" refuses to store them, so the handler strips them before writing.
- Size and growth: cap file size, cap what `view` returns, expire files that have not been used.
- Honest error handling: return an `is_error` result with a clear message, and never report success when nothing changed.
- Per-user storage so that one user's memory is never served to another.
- The reasoning: the guarantees live in your code, not in the model's habits.

**A common weak answer**

"I tell the model in the system prompt not to store secrets and to stay in the folder." A prompt is a request, not a control. The answer has no handler checks, no test, and no mention of traversal. An interviewer hears someone who has not thought about the handler as a trust boundary.

---

## Question 4 — What should never be stored in agent memory, and why does that matter more than for a normal database?

**A strong answer contains**

- The list with reasons: secrets, personal data beyond what the feature needs, raw customer records, the raw conversation, facts the agent can cheaply re-derive, and anything taken from untrusted tool output without review.
- The key difference: a memory file is read back into the model's context in later runs. A bad entry does damage again and again, and a stored instruction becomes a persistent attack (memory poisoning).
- Defences: a date and a source on every entry, a handler that strips secrets, review before untrusted text may be saved, and a way to find and delete an entry.
- Honesty about the state of the field: the docs cover sensitive data and path traversal. Memory quality and poisoning have no settled standard, so label the defences as your own design.

**A common weak answer**

"Don't store passwords." It is true but it covers one item. It does not say why memory is special, does not mention poisoning or the read-back effect, and offers no way to trace or remove a bad entry.

---

## Question 5 — A user says the agent keeps giving them an old, wrong preference even after they corrected it. How do you find the cause and fix it?

*The interviewer may ask you to sketch the memory file and the commands.*

**A strong answer contains**

- Start by looking at the files, not at the model: print the memory file before and after the correction.
- Likely causes, each with a check: the correction added a line instead of replacing the old one (the file holds both); the `str_replace` failed and the handler reported success; the agent is reading a different store (a relative path or a changed per-user mapping); the old fact lives in a resumed session or a summary, not in memory.
- Fixes: correct with `str_replace` or `delete`; return `is_error` with the reference messages when the replace did not happen; use a fixed store location; steer the model with a system prompt that says keep memory up to date and replace old facts.
- Prevention: a date and a source on entries so that a stale or conflicting one can be spotted, and a test that runs the store, read, correct and read-again path across two processes.

**A common weak answer**

"Tell the model to forget it" or "clear the whole memory". The first is not a mechanism, because the model has no forget command and only reads files. The second loses good facts and does not find the cause, so the same fault will come back.

---

## Question 6 (added 2026-11) — What kinds of memory does an agent need, and how would you keep them from turning into a mess?

**A strong answer contains**

- The three types by what is stored: semantic (facts, such as facts about a user), episodic (past events or actions, often used as examples), procedural (rules for doing the task: a combination of model weights, agent code and the agent's prompt, in practice often the system prompt). Say that the words come from LangChain and LangMem, and that Claude Code labels its own files `user`, `feedback`, `project` and `reference`.
- Separate that from scope: short-term is within a thread or task, long-term is shared across sessions.
- A design: one folder per type inside the memory directory, a date and a source on every entry, and a choice between a profile (one document, error-prone as it grows) and a collection (less loss, harder updates and deletes).
- Extraction and consolidation: extraction pulls memories from a conversation, consolidation reconciles new facts with stored ones (merge, delete contradicted, rewrite). Mention both failure modes of extraction: over-extraction lowers precision, under-extraction lowers recall.
- When it runs: background or at session end, not every turn, with a backup, a diff, and a rule that a user correction is never dropped.
- Honesty: this is Emerging. There is no settled standard for automatic consolidation.

**A common weak answer**

"Put everything in a vector database and search it." It ignores what is stored, never mentions correction or deletion, and has no answer for duplicates or contradictions piling up. Another weak answer lists the three type names with no example and no design.

---

## Question 7 (added 2026-11) — What does the Claude memory tool give you, and what do you have to build yourself?

**A strong answer contains**

- What it gives: a client-side tool, enabled with `{"type": "memory_20250818", "name": "memory"}`, six file commands (`view`, `create`, `str_replace`, `insert`, `delete`, `rename`), and an automatic system instruction to view the memory directory first and to assume the context may be reset.
- What it does not give: memory types, extraction rules, a consolidation engine, path safety, secret stripping, size caps, expiry or per-user storage. Typed folders and consolidation are your design. The docs only offer the prompt "keep its content up-to-date, coherent and organized" and the idea of expiring unused files.
- A concrete build: a handler that validates every path, strips secrets, caps size and requires a date and source, plus a consolidation pass that backs up, diffs and protects corrections.
- The link to context tools: enable the memory tool with context editing so Claude is warned to save notes before old tool results are cleared. Context editing is beta. Compaction keeps the active context small and memory keeps what must survive summarisation.
- That memory is context, not enforced configuration. A rule that must hold needs a hook or code.

**A common weak answer**

"The memory tool remembers things for the model." This misses that it is client-side, that nothing is stored in the model, and that the handler, the types and the consolidation are all your code. It also gives no account of what can go wrong (traversal, secrets, lost corrections).
