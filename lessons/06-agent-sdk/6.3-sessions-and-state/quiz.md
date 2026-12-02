# 6.3 Quiz — sessions and state

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What does a session hold, and what does it not hold? Where is it stored by default?

**2. (easy)** Name the three ways to return to a session. For each, give the Python option you set.

**3. (easy)** A Python script calls `query()` twice in a row with no extra options. Do the two calls share history? Why or why not?

**4. (easy)** Where do you read the session ID from? Give two places in the message stream in Python.

**5. (medium)** True or false: "If the agent edited three files before the program stopped, `resume` puts those files back as they were at the last message." Explain, and say what your resume prompt should tell the agent.

**6. (medium)** Your run ends with the subtype `error_max_turns`. Which fields are on that result message and which is missing? What does `query()` do after yielding it, and what does your code need because of that?

**7. (medium)** A colleague writes this and says it saves the ID. It does not work after a limit error. Why?

```python
async for message in query(prompt=task, options=options):
    if isinstance(message, ResultMessage) and message.subtype == "success":
        session_id = message.session_id
        print(message.result)
save_state(session_id)
```

Name two separate faults.

**8. (medium)** A service keeps one conversation per user in one shared folder. A developer uses `continue_conversation=True` for follow-ups. It passes every test the developer runs alone. What goes wrong in production, and what is the fix?

**9. (hard)** The process is killed with Ctrl-C (or the container is stopped) in the middle of a run. No result message arrives. Describe what design choice lets your program still resume, and say what the docs do and do not tell you about the state of the session after such a kill.

**10. (hard)** Your agent runs in a container that is replaced on each deployment. After the restart, `resume` with a correct ID fails. Give the cause and the three options the docs list. Then say which one you would choose for a job that only needs the results of earlier steps, and why.

### Questions 11 to 15 (added 2026-11, deepening)

Pass mark for the added set: 4 out of 5, in full sentences. Questions 12 to 15 are hard.

**11. (medium)** Your agent edited five files with Write and Edit, and you want them back as they were after its first turn. Give the three steps to enable and use rewind (Python names). Which UUIDs are valid checkpoints? Why must `rewind_files()` be called inside the response loop? Name two kinds of change that rewind will not undo, and say what you must tell the agent afterwards.

**12. (hard)** A chat service lets users press Stop. The code calls `client.interrupt()` and then `client.query(new_question)` and reads `receive_response()`. Users see `None` answers and replies that are one question behind. Explain the cause using the documented behaviour of `interrupt()`, give the fix, and say what the interrupted `ResultMessage.terminal_reason` can be.

**13. (hard)** A service is killed during a call to a payment tool. After the restart you resume the session. Say what the docs promise about the interrupted tool call, what they do not say, and why "resume the session" is not "resume the execution". Then describe an idempotency ledger with `started` and `done` entries, say what each state means after a crash, and say which parts are official and which are your own design.

**14. (hard)** You host agents for many tenants on shared machines. List the documented isolation settings. Then explain why your service must keep its own tenant-to-session table and must not accept a session ID from the tenant directly.

**15. (hard)** A resumed session is very long and has been compacted. What does the resumed agent load, what is still in the file, and which hook can copy the full transcript first? Then say why you cannot use a `SessionStore` together with file checkpointing, and what a `mirror_error` tells you.

---

## Answers

**1.** A session holds the conversation history: the prompt, every tool call, every tool result and every response. It does not hold the filesystem. The SDK writes it to disk automatically, as `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl` (or under `$CLAUDE_CONFIG_DIR/projects/` if that variable is set). (Lesson 3.1 to 3.4.)

**2.** Continue: `continue_conversation=True`, picks the most recent session in the current directory. Resume: `resume=<session id>`, reopens one specific session. Fork: `resume=<id>` plus `fork_session=True`, copies the history into a new session with its own ID and leaves the original unchanged. (Lesson 3.5.)

**3.** No. Each Python `query()` call creates a new session by default, so the second call starts with empty history. They share history only if you pass `continue_conversation=True` or `resume=<id>`. (Lesson 3.6.)

**4.** From the `session_id` field of the `ResultMessage` (present on success and on every error subtype), and earlier from the init `SystemMessage`, where in Python it is nested inside `SystemMessage.data`. (Lesson 3.3.)

**5.** False. A session persists the conversation, not the filesystem. The session remembers that the files were edited. It does not restore, undo or re-check them. The resume prompt should tell the agent to check the current state of the files first and not redo finished work. (Lesson 3.2 and mistake 1.)

**6.** On the result: `session_id`, `total_cost_usd`, `usage` and `num_turns` (every subtype carries them). The `result` field is missing, because it exists only on `success`. After yielding the result, a single-shot `query()` raises an error. From Python SDK 0.2.140 it is a `ResultError` (a plain `Exception` before), its message has the form `Claude Code returned an error result: <the CLI's own report>` (for a turn limit, the report is a turn-limit message), and `ResultError.session_id` carries the ID (troubleshooting page, "Claude Code returned an error result", and the Python reference; see lesson 3.14). Your code needs a `try` / `except` around the loop, and it must save the ID inside the loop, where the result arrives. (Lesson 3.7 and 3.14.)

**7.** First fault: the ID is captured only when the subtype is `success`, so after a limit error `session_id` is never set. It is on every result, so read it from every `ResultMessage`. Second fault: there is no `try` / `except`. The error result is followed by a raise, which ends the program before `save_state` runs. Saving after the loop is the same trap: it should be inside the loop. (Mistakes 2 and 3. Also relevant: mistake 5, if `result` is read on other subtypes.)

**8.** Continue picks the most recent session in the directory, whatever it is. With several users, the follow-up from one user can land in another user's conversation, so the answer talks about the wrong history. The developer tested alone, so the newest session was always their own. The fix: store each user's session ID and use `resume=<that ID>`. (Mistake 6.)

**9.** Save the ID to your own storage (for example `state.json`) as soon as the init message arrives, not only at the result. A hard kill yields no result message, so an ID saved only at the result is lost. After the restart, pass the saved ID to `resume`. This early save is the content team's advice, not a documented feature. The docs pages do not say what a killed process leaves in the session file, or how resume behaves if the kill landed in the middle of a tool call. You have to test it and treat resume as something that may fail, with a fallback such as a fresh session with saved state. (Lesson 3.8 and section 4.)

**10.** Session files are local to the machine that made them ("same machine only"), and the new container does not have the file. The three options: (a) a `session_store` adapter that mirrors sessions to external storage; (b) copy the `<session-id>.jsonl` file into `~/.claude/projects/<encoded-cwd>/` on the new host before `resume`; (c) do not rely on resume, save what you need as application state and pass it into a fresh session's prompt. For a job that needs only the results of earlier steps, choose (c): the docs call it often more robust than shipping transcript files around, and it needs no transcript to move. The cost is that the agent loses the detailed history, so you must decide what to save. (Lesson section 6 and mistake 7.)

**Answers to 11 to 15 (added 2026-11, deepening)**

**11.** (1) Turn it on: `enable_file_checkpointing=True`. (2) Pass `extra_args={"replay-user-messages": None}`, which is required to get user message UUIDs in the stream, and capture `message.uuid` from each `UserMessage`. (3) Call `await client.rewind_files(checkpoint_id)`. Only user messages that start a turn are checkpoints; messages that carry tool results have a UUID that is not a checkpoint (filter with `tool_use_result is None` and `parent_tool_use_id is None`). To rewind after the stream finished, resume the session with an empty prompt, enable checkpointing on the resumed options, and call `rewind_files()` inside the loop, because the CLI connection closes when the loop ends and a later call gives `ProcessTransport is not ready for writing`. Not undone: Bash changes such as `sed -i` (except in files already edited with Write or Edit), subagent edits, creating, moving or deleting directories, remote files. Afterwards tell the agent that files were restored, because the conversation was not rewound. (Lesson 3.9, mistakes 13 to 15.)

**12.** `interrupt()` "does not clear the message buffer". The interrupted turn's messages, including its own `ResultMessage`, are still in the stream. `receive_response()` ends after a result, so the first read after the new query returns the stale interrupted result (no `result`, so `None`), and the real answer stays in the buffer for the next read, which makes every answer one behind. Fix: after `interrupt()`, loop over `receive_response()` to drain the interrupted turn (without `break`) before sending the next query. `terminal_reason` is `"aborted_streaming"` or `"aborted_tools"`. (Lesson 3.13, 5.3, mistake 16.)

**13.** The docs say a tool still running when the previous process ended, for example in a crash, is not re-run on resume, and that sessions are saved continuously. They do not say what a hard-killed process leaves in the JSONL file, how the SDK handles SIGTERM or SIGINT, or anything about idempotency. A session holds the conversation, not the position inside the agent loop (the vendor Diagrid page puts it this way; it is a vendor statement), so a result that was never written to the transcript is simply absent, and the agent may believe an action did not happen when it did. Ledger: before the tool acts, record `started` under a business key; after it acts, record `done` with the result. `done`: a repeat returns the saved result and does nothing. `started` with no `done`: the crash landed somewhere between the action and the record, so the answer is unknown, and the code refuses and asks for a check of the outside world (a `settle` step then records `done` or removes the entry). Official: tool not re-run, files not restored, result may be absent. Own design: the ledger and the `settle` step. (Lesson 3.13, 3.15, 5.5, mistake 19.)

**14.** A `cwd` per tenant on every call, `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`, a per-tenant `CLAUDE_CONFIG_DIR`, and per-tenant egress rules at the proxy; optionally `CLAUDE_CODE_PROJECT_DIR_NAME`. Resume by ID can find sessions beyond the current project directory (Claude Code v2.1.223 and later), so on a shared machine and config directory a tenant who supplies an ID could reach another tenant's session. Your own table says which ID belongs to which tenant, and an ID that does not match is refused. The table is our advice; the isolation settings are documented. (Section 6, "One session directory per tenant".)

**15.** After compaction a resumed session loads the last compaction's summary, the messages the compaction left unsummarized, and every message since. The summarised messages are not loaded again. The full raw history is still in the file (or in the store, via `store.load(key)`), but the agent no longer sees it. The `PreCompact` hook (in both SDKs) runs first; its input has `transcript_path`, `trigger` and `session_id`, so the callback can copy the transcript and return `{}`. A store cannot be combined with `enable_file_checkpointing`, and the SDK throws at startup, because file backups go straight to local disk and are not mirrored. `mirror_error` means a batch failed all three attempts and was dropped, so the store may be missing entries; the SDK carries on, so you must watch for it. It does not prove that nothing was written (the lab's Step 19 shows why). (Lesson 3.16, section 6, mistake 22.)
