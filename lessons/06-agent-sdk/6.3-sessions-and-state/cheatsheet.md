# 6.3 Cheat sheet: Sessions and state (saving, resuming, recovering)

**What it is:** a session is the conversation history the SDK writes to disk for you, so a stopped agent can be resumed after a restart; your own program must save which session is its own.

**Maturity:** continue / resume / fork with local files = **Established**. `SessionStore` adapters = **Emerging** (adapters are copy-in examples, not published packages). SDKs are 0.x, so details can change. Code in the lesson is a learning prototype, **not run by the content team**.

---

## 1. Key terms

| Term | Meaning |
|---|---|
| Session | Conversation history: prompt, tool calls, tool results, responses. Not the files. |
| Session ID | Label for one session. On every `ResultMessage` (success or error) and on the init `SystemMessage`. |
| Continue | Reopens the most recent session in the current directory. No ID needed. |
| Resume | Reopens one specific session by ID. |
| Fork | New session with a copy of the history and its own ID. Original unchanged. |
| cwd / encoded cwd | Working directory / its absolute path with every non-alphanumeric char replaced by `-`. |
| `state.json` | Your own file: session ID plus how the last run ended. Not an SDK feature. |
| `ClaudeSDKClient` | Python client for multi-turn chat in ONE process. Does not survive a restart. |
| `SessionStore` | Adapter that mirrors sessions to external storage (Emerging). |
| `compact_boundary` | System message marking compaction: older turns become a summary. |

## 2. How it works

```text
Session file  (written by the SDK)    conversation
state.json    (written by your code)  which session is mine, how last run ended
Project files (edited by the agent)   NOT saved or restored by either
```

1. Run 1 reads `state.json`; none exists, so it is a fresh task.
2. `query()` with a low `max_turns` creates a new session (default).
3. SDK writes the session to `~/.claude/projects/<encoded-cwd>/<id>.jsonl` as the agent works.
4. Init `SystemMessage` arrives; save the ID with status "running" (content team's advice).
5. Run ends with `ResultMessage` subtype `error_max_turns`: has `session_id`, no `result`. Save ID and subtype.
6. `query()` then raises a `ResultError` (Python SDK 0.2.140 and later; a plain `Exception` before) whose message starts `Claude Code returned an error result:`, and your `except` catches it. (troubleshooting page, https://code.claude.com/docs/en/agent-sdk/troubleshooting)
7. Run 2 reads `state.json`, calls `query()` with `resume=<ID>`, a "check the files first" prompt and a higher limit.
8. Run ends `success`; save it. Run 3 sees `success` and does nothing.

## 3. Syntax and commands

Options on `query()` (`ClaudeAgentOptions` in Python, `Options` in TypeScript):

```python
continue_conversation=True               # TS: continue: true
resume=session_id                        # TS: resume: sessionId
resume=session_id, fork_session=True     # TS: forkSession: true
```

Capture the ID, on init and on every result:

```python
if sid is None and isinstance(message, SystemMessage):
    sid = message.data.get("session_id")      # unverified key: print message.data
if isinstance(message, ResultMessage):
    sid = message.session_id
    if message.subtype == "success": print(message.result)
```

Catch the raise after an error result, and read the stream to the end:

```python
try:
    async for message in query(prompt=task, options=options): ...
except Exception as error:
    print(f"Session ended with an error: {error}")
```

Resume with a higher limit (from `run.py`):

```python
extra = {"resume": old_id} if old_id else {}
options = ClaudeAgentOptions(model="claude-sonnet-5-5", allowed_tools=["Read","Edit","Glob","Grep"],
    max_turns=20 if old_id else 3, max_budget_usd=0.50, **extra)
```

Paths, env and helpers:

```text
~/.claude/projects/<encoded-cwd>/<session-id>.jsonl     $CLAUDE_CONFIG_DIR/projects/ if set
list_sessions()  get_session_messages()  get_session_info()  rename_session()  tag_session()
session_store (Py) / sessionStore (TS)   required methods: append(key, entries), load(key)
persistSession: false (TS)    CLAUDE_CODE_SKIP_PROMPT_HISTORY in `env` (Python)
```

Result subtypes: `success` (has `result`), `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries` (no `result`).

## 4. Decision rules

- Use **continue** when the app runs one conversation at a time; not when several sessions or users share a directory.
- Use **resume by ID** with multiple sessions (per user or job) or to return to a non-latest one; you must store the ID yourself.
- Use **fork** to try another direction without changing the original; not to separate files (edits are shared).
- Resume with a **higher limit** after `error_max_turns` / `error_max_budget_usd`; not with the same limit.
- Use a **`session_store`** to resume across hosts; know it is Emerging, best-effort, and you own retention.
- Use **fresh session plus saved app state** when work moves between machines and only earlier results matter (docs: "often more robust than shipping transcript files around").
- Skip all of this for one-shot tasks: one `query()` already takes as many turns as needed.
- Use `ClaudeSDKClient` for multi-turn chat inside one process; not for surviving a restart.

## 5. Common mistakes

- Expect resume to restore files → it does not; tell the agent to check current files first.
- Capture ID only on `success` → read `session_id` from every `ResultMessage`.
- No `try` / `except` around the loop → wrap it; save inside the loop.
- Keep ID only in a variable → write it to `state.json`, also at init.
- Read `result` without checking `subtype` → check `success` first.
- Use continue with several sessions → use `resume=<id>`.
- Resume on another machine or directory → same machine only; use a store, copy the `.jsonl`, or start fresh.
- Resume with the same limit → raise the limit.
- Rerun a finished task → store the subtype; stop when `success`.
- `break` at the result → iterate to completion (trailing system events arrive).
- Rely on early instructions in a long session → put persistent rules in CLAUDE.md.

## 6. Numbers and limits

- A failed store `append()` is retried up to 2 more times (3 attempts), then `mirror_error` and the batch is dropped. (session-storage)
- `max_budget_usd` can be passed; leave headroom. `0.50` in the lesson is an illustration, not a measured cost. (python reference)
- Cross-directory resume lookup needs Claude Code v2.1.223+; older CLIs scope to the project dir and its git worktrees. (sessions)
- Store cannot combine with file checkpointing or TS `persistSession: false`; SDK throws at startup. (session-storage)
- Undocumented: whether turn counts carry over on resume; what a hard kill leaves in the session file. Test both.
- Versions recorded 2026-11-25: Python `claude-agent-sdk` 0.2.189 (Python 3.10+). TS V2 `createSession()` removed in 0.3.142.

## 6b. Added 2026-11 (deepening)

**File checkpointing and rewind** (restores files only, never the conversation; labelled Emerging by us)

```python
ClaudeAgentOptions(enable_file_checkpointing=True,            # TS: enableFileCheckpointing
                   extra_args={"replay-user-messages": None})  # needed to see UserMessage UUIDs
await client.rewind_files(checkpoint_id)                      # TS: query.rewindFiles(id)
```

- Checkpoint = UUID of a user message that starts a turn. Tool-result user messages are not checkpoints (`tool_use_result is None and parent_tool_use_id is None`).
- Rewind after the stream ended: resume with `await client.query("")`, enable checkpointing again, call `rewind_files()` INSIDE the loop. After the loop: `ProcessTransport is not ready for writing`.
- Errors: `No file checkpoint found for this message`; `File rewinding is not enabled`.
- Tracked: Write, Edit, NotebookEdit. Not undone: Bash edits (`sed -i`), subagent edits, directory create/move/delete, remote files. Use git for those. `skippedLinks` needs Claude Code v2.1.216+.
- CLI: `CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING=true claude -p --resume <id> --rewind-files <uuid>`.
- Cannot combine with a `SessionStore` (SDK throws at startup). `fork_session()` copies do not carry checkpoints.

**Branching and inspecting**

- `resume_session_at=<message uuid>` (Python 0.2.137+) with `resume` and usually `fork_session=True`.
- `fork_session(session_id, directory=None, up_to_message_id=None, title=None) -> ForkSessionResult` (use `.session_id` as `resume`).
- `get_session_info(id)`, `rename_session(id, title)` (ValueError / FileNotFoundError), `tag_session(id, tag|None)`. No local `delete_session`; stores have `delete_session_via_store()`.
- `SDKSessionInfo`: session_id, summary, last_modified (ms), file_size, custom_title, first_prompt, git_branch, cwd, tag, created_at.
- `claude -p` / SDK sessions are hidden from the CLI picker and `claude --continue`; `claude --resume <id>` still works.

**Interrupt, crash, errors**

- `interrupt()` (ClaudeSDKClient only, streaming) does not clear the buffer: drain with `receive_response()`; `terminal_reason` is `aborted_streaming` or `aborted_tools`. No `PostToolUseFailure` hook on interrupt.
- No `break` out of Python message loops. Call `connect()` first (`CLIConnectionError`), or use `async with`.
- `except ResultError` (0.2.140+, subclass) BEFORE `except ProcessError` (`exit_code`, `stderr`). Triage: `stop_reason`, then `terminal_reason`, then `subtype` (a `ResultError` can carry subtype `"success"`).
- `CLIJSONDecodeError` (over `max_buffer_size`, default 1,048,576): `disconnect()` first (Claude Code keeps running and can still make changes), then restart with a bigger buffer and `resume` with the init `data["session_id"]` (per user). `continue_conversation=True` only for a one-conversation app that did not keep the ID.
- A tool running at a crash is NOT re-run on resume; unfinished background tasks show as a note. Not documented: SIGTERM handling, bytes left in the JSONL. Graceful shutdown (our advice): flag, `interrupt()`, drain, save ID, disconnect.
- Two processes on one session lose messages: add `fork_session=True` to each (`fork_session=True` is our SDK mapping of the CLI flag the page names, `--fork-session`).
- Resume restores the thread, not the loop position (vendor view, Diagrid). Idempotency is your job (our advice: ledger with `started` / `done`, check the outside world for `started`). Durable-execution engines: only a vendor example (Dapr); Experimental, others unverified.

**Compaction and hooks**

- After compaction, resume loads: last summary + unsummarized messages + everything since. Full raw history stays in the file/store (`store.load(key)`).
- `PreCompact` (both SDKs): input `trigger` (manual/auto), `custom_instructions`, `session_id`, `transcript_path`; copy the transcript, return `{}`. `PostCompact`, `SessionStart`, `SessionEnd`: TypeScript only. Default hook timeout 600 s (30 s for `UserPromptSubmit`).

**Stores and hosting**

- Adapters (copy-in examples): S3 = one part file per append; Redis = list per transcript plus sorted index; Postgres = row per entry. Without `list_sessions`, TS `continue` throws; without `list_subkeys`, subagent transcripts are not restored; without `delete`, deleteSession is a no-op. Dedupe on `entry.uuid`. Test with `run_session_store_conformance(factory)` (`claude_agent_sdk.testing`, needs pytest).
- Python store-resume copies only credentials and `.claude.json`: `apiKeyHelper` fails with `Not logged in`. Stores mirror transcripts only, not `CLAUDE.md` memory or artifacts.
- Hybrid pattern: `ClaudeAgentOptions(resume=session_id, session_store=store)`; container without a store loses the transcript.
- One session = one `claude` subprocess; give each its own `cwd`. Start sizing: 1 GiB RAM, 5 GiB disk, 1 CPU per agent. No top-level session timeout (use `max_turns`); memory grows with session length; pin long-running sessions with consistent hashing on `sessionId`.
- Multi-tenant: `cwd` per tenant, `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, per-tenant `CLAUDE_CONFIG_DIR`; map tenant to session ID yourself.
- Retention: 30-day default sweep (`cleanupPeriodDays`); `CLAUDE_CODE_SKIP_PROMPT_HISTORY`, `--no-session-persistence`, `CLAUDE_CODE_TRANSCRIPT_LOCAL_GC`.
- Not verified: serverless specifics, adapter source code, `ForkSessionResult` beyond `session_id`, TypeScript reference names.

## 7. Interview one-liners

- **What is a session?** Conversation history the SDK saves as a `.jsonl` file; it is not the filesystem.
- **Continue vs resume vs fork?** Newest session in the directory / a specific ID / a copy of history with a new ID; fork shares file edits.
- **How do you continue after a restart?** Save the ID at init and at every result in your own state, skip if `success`, else `resume=<ID>` with a "check files first" prompt and higher limit.
- **How do you handle each ending?** Check `subtype` before `result`; `try` / `except` because `query()` raises after an error result; no `break`; hard kills give no ID unless saved early.
- **What breaks in containers?** Session files are local, so resume fails on a new host; use a `session_store`, copy the file, or save results and start fresh.

- **(added 2026-11) Does resume undo a crash?** No. It restores the conversation, not files or loop position; a running tool is not re-run. Use checkpointing/git for files and your own ledger for side effects.
- **(added 2026-11) How do you survive container restarts?** Hybrid pattern with a `SessionStore`, or save results as app state and start fresh.

## 8. Links

- Work with sessions (Essential): https://code.claude.com/docs/en/agent-sdk/sessions
- How the agent loop works (Essential): https://code.claude.com/docs/en/agent-sdk/agent-loop
- Persist sessions to external storage (Optional): https://code.claude.com/docs/en/agent-sdk/session-storage
