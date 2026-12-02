# 6.3 Interview questions — sessions and state

Five questions an interviewer may ask for an agent engineering role. They map to JD line R1 (design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my job runner I ..." is stronger than a general statement.

---

## Question 1 — What is a session in the Agent SDK, and what does it not save?

**A strong answer contains**

- A session is the conversation history the SDK accumulates: the prompt, every tool call, every tool result, every response. The SDK writes it to disk automatically, as one `.jsonl` file per session under `~/.claude/projects/<encoded-cwd>/`.
- It persists the conversation, not the filesystem. If the agent edited files, a resume does not restore, undo or re-check them. File checkpointing is a separate feature.
- The practical result: after a resume, tell the agent to check the current state of the files first, because its memory may not match the disk.
- The file contains file contents and tool output, so it is sensitive.
- A one-shot task needs none of this: a single `query()` already takes as many turns as it needs.

**A common weak answer**

"It is the chat history, so the agent remembers everything after a restart." This misses that files are not restored, so the interviewer hears someone who would expect a resumed agent to redo or undo work correctly. It also never says where the data lives or that it needs care.

---

## Question 2 — Explain continue, resume and fork. When would you pick each?

**A strong answer contains**

- Continue (`continue_conversation=True`): finds the most recent session in the current directory, no ID needed. Fine when the app runs one conversation at a time.
- Resume (`resume=<id>`): reopens one specific session. Required with several sessions, for example one per user, or to return to one that is not the newest.
- Fork (`resume=<id>` plus `fork_session=True`): a new session that starts with a copy of the history, with its own ID. The original is unchanged. Use it to try another direction.
- The trap in each: continue picks "newest", which may not be yours. Resume needs you to store the ID. A fork branches history, not files, so edits made by the fork are real and visible to the original.
- A preference with a reason: explicit resume in anything multi-user or run from a shared directory.

**A common weak answer**

"Resume and continue are basically the same, one just needs an ID." This hides the multi-user failure: with two sessions in one folder, continue silently attaches a user to the wrong conversation. A weak answer on fork says it "copies the whole thing including the files".

---

## Question 3 — Your agent is stopped halfway through a long job and the program restarts. How do you make it continue correctly?

*Draw the two stores if you can: the SDK's session file and your own state.*

**A strong answer contains**

- Two stores: the session file (written by the SDK) and a small state file written by your own code, holding the session ID and how the last run ended. Empty variables after a restart cannot tell the program which session is its own.
- Save the ID at the init message and at every result, on success and on error. Do not save it only on success.
- On the next start: if the status is `success`, stop and do not pay again. Otherwise call `query()` with `resume=<ID>`, a prompt that says it was stopped and to check the files first, and a higher limit if the last run hit `error_max_turns` or `error_max_budget_usd`.
- Keep an app-level checklist if steps matter. Do not rely on the model's memory of progress alone.
- Admit what is undocumented and what you tested: whether `num_turns` carries over, and what a hard kill leaves in the session file.
- Say that you tested it for real by killing the process, not only by reading the docs.

**A common weak answer**

"I just call `query()` again with the same prompt." That starts a new session by default, so the agent begins from scratch, may redo finished edits, and the money is spent twice. Another weak answer stores the ID in a variable, which disappears with the process.

---

## Question 4 — How does a run end, and how do you handle each ending without losing the session?

**A strong answer contains**

- The result subtypes: `success` (has `result`), `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries` (none of these have `result`). Check `subtype` before reading `result`.
- Every subtype carries `session_id`, `total_cost_usd`, `usage` and `num_turns`, so you can resume and track cost after an error. In Python the cost fields can be `None`.
- A single-shot `query()` that ends on an error yields the result, then raises. So: `try` / `except` around the loop, and the save inside the loop.
- Iterate the stream to the end. Do not `break` at the result.
- Limit errors: resume with a higher limit. Connection or process failures: no result message, so the ID is `None` unless you saved it early.
- An honest limit: for `error_during_execution` and hard kills the docs do not promise that resume works, so keep a fallback (a fresh session with saved state).

**A common weak answer**

"Print `message.result` when the run is done." That prints an empty value on every limit error, and the program may die on the raised error before saving the ID. The weak answer also treats all failures as the same, so it cannot choose between resuming and starting fresh.

---

## Question 5 — The agent now runs in containers or serverless functions that are replaced often. What breaks, and what are your options?

**A strong answer contains**

- Session files are local to the machine that made them. A resume on another host fails, even with a correct ID. Before Claude Code v2.1.223, lookup was also scoped to the project directory, so resume from the original working directory.
- The three options in the docs: a `session_store` adapter (a mirror: the subprocess writes locally first and the SDK forwards to `append()`; two required methods, `append` and `load`); copying the `.jsonl` file to the new host before resume; or no resume at all, with results saved as application state and passed into a fresh session's prompt.
- Trade-offs: the store is **Emerging**, writes are best-effort (three attempts, then a `mirror_error` system message and the batch is dropped), and retention is your job. Copying files moves sensitive transcripts around. Fresh sessions lose detailed history but are often more robust.
- Transcripts are sensitive, so do not put them in shared storage without thought.
- A cap on cost: attempts limit, `max_turns` and `max_budget_usd` on every run, so a restart loop cannot run up spend.

**A common weak answer**

"Mount a shared disk, or just store the session ID in a database." The ID without the file is useless on a new host, since resume needs the file. The weak answer also never mentions that the storage feature is new and best-effort, or that saving results as state is a valid design.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 assume you have done the lab's Steps 11 to 19 and exercise Part 2. A senior answer separates what is documented, what is vendor opinion and what is your own design, and says what you tested.

## Question 6 — "Resume" is not "resume execution". Where does a session-based agent lose work in a crash, and how would you make a costly workflow safe?

**A strong answer contains**

- A session holds the conversation, not the files and not the loop position. The docs say a tool still running at a crash is not re-run on resume. A result that never reached the transcript is absent, so the agent can believe a side effect did not happen when it did, or the reverse. The Diagrid vendor page states it as "Resuming a session picks up the thread; it doesn't pick up execution" (label it a vendor claim).
- What the docs do not say, and that you would test: SIGTERM or SIGINT handling by the SDK, and what a hard-killed process leaves in the JSONL file.
- A graduated answer. For read-only analysis, session resume plus a checklist is enough. For costly or non-repeatable side effects, add your own idempotency ledger. If you need to resume at the exact loop step, a durable-execution engine is the next step. The only one with a source here is the vendor's Dapr wrapper. An official Temporal integration was not found, so call other engines unverified.
- The cost of an engine: more infrastructure and a vendor dependency. Use it only when the failure cost justifies it.
- You tested it: killed a run and looked at the session file and the ledger.

**A common weak answer**

"The SDK saves everything, so after a crash I just resume and it continues from where it was." This confuses the conversation with the execution. The interviewer hears someone who would double-charge a customer or lose a branch of work and never know.

---

## Question 7 — Design idempotent side-effecting tools for an agent that may be stopped and resumed at any point.

**A strong answer contains**

- The official facts: the filesystem is not restored, a running tool is not re-run, and the docs say nothing about idempotency on resume. So the application owns it.
- A ledger keyed by a business key (such as `refund:order-1042`) or the `tool_use_id`. Write `started` before the action and `done` with the result after it. `done` returns the saved result on a repeat. `started` without `done` means unknown, so refuse and check the outside world.
- A way out of `started`: a settle step where a person or an outside check records `done` or removes the entry. Without it a stuck key blocks forever.
- An action that raises leaves `started`, because you cannot know whether the outside world changed.
- Hooks (`PreToolUse` and `PostToolUse`) as the place to write the records, and telling the resumed agent which actions are recorded as done.
- Honest limits: a JSON file is a prototype. Production needs an atomic store with a lock, because two processes race. Write the file with a temporary file and `os.replace`, so a crash cannot corrupt it. Also, where the downstream API supports an idempotency key, pass your key to it as well (this is general practice, not from the Agent SDK docs).
- Say this is your design, not an SDK feature.

**A common weak answer**

"Tell the model in the prompt not to repeat actions." The model's memory of progress is exactly what a crash makes unreliable. A weak answer also retries failed actions as if they had not happened, or has no way to resolve an unknown state.

---

## Question 8 — You host this agent for many tenants in containers that restart often. Walk me through the design.

**A strong answer contains**

- Each agent session is a separate `claude` subprocess that owns the shell, the working directory and the transcripts. N concurrent sessions are N subprocesses. Size hosts from measured memory (the docs give 1 GiB RAM, 5 GiB disk and 1 CPU per agent as a starting point) and note that memory grows with session length.
- Local disk is lost on restart: transcripts, `CLAUDE.md` memory files and working-directory artifacts. A `SessionStore` mirrors transcripts only. Memory files and artifacts need a mounted volume or object-store sync. The Hybrid pattern: ephemeral containers resume from the store (`resume=session_id` plus `session_store`). Without a store, shutting a container down loses the transcript. For long-running sessions behind a load balancer, pin each session to one container, for example with consistent hashing on the session ID.
- Isolation: a `cwd` per tenant, `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, a per-tenant `CLAUDE_CONFIG_DIR`, and egress rules per tenant at the proxy. Your own tenant-to-session table, and never trust a session ID from the tenant, because resume by ID can find sessions beyond the current project directory.
- Store trade-offs: Emerging, best-effort writes (three attempts, then `mirror_error`), dedupe by `uuid`, retention is yours, cannot be combined with file checkpointing, and a Python store-resume does not carry an `apiKeyHelper`. Transcripts are sensitive.
- Limits: no top-level session timeout (use `max_turns`), no per-subagent wall-clock deadline, parallel fan-outs can hit rate limits. Alternative to resume: save results as application state and start fresh.
- Observability at container level (`CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_*`). Cost: tokens usually dominate container cost.

**A common weak answer**

"Put the session ID in a database and mount shared storage." The ID without the file is useless, a shared mount may leak one tenant's transcripts to another, and the answer has no tenant isolation, no sizing and no mention of what a store does not mirror.

---

## Question 9 — The agent has edited many files and you want to go back. Compare checkpoint rewind, resume-at-an-earlier-message, and git. Which would you use for what?

**A strong answer contains**

- Rewind (`enable_file_checkpointing`, `rewind_files`) restores files only, not the conversation. It covers Write, Edit and NotebookEdit changes, with checkpoints at the UUIDs of turn-starting user messages. It does not undo Bash changes (except in files the conversation already edited), subagent edits or directory operations. It cannot be combined with a `SessionStore`, and a fork made with the `fork_session()` helper does not carry the original's checkpoints.
- `resume_session_at` with `fork_session` (or the `fork_session()` helper with `up_to_message_id`) branches the conversation, not the files. Edits made in the branch are real on disk. Python 0.2.137 or later.
- Git undoes anything committed, and knows nothing about the conversation. Commit before risky runs; use git for everything checkpointing excludes.
- Combine them: rewind the files, then tell the agent in the next prompt that files were restored, because its conversation still remembers the old state. To branch the thinking at an earlier message, also make sure the files match that point.
- A table of what each restores: conversation, files, loop position. None restores the loop position.
- Say the version-gated and 0.x status of these features, and that you ran them in the lab.

**A common weak answer**

"Just resume from an earlier point and the files go back." Resume and fork never touch files. The weak answer also forgets the exclusions of rewind, or forgets to tell the agent that the disk changed under it.
