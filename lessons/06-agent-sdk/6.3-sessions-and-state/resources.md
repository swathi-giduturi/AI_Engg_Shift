# Resources for 6.3 Sessions and state: saving, resuming, recovering

Researched 2026-11-25. Outcome: stop an agent mid-task, restart the program, and have it continue correctly. Prerequisite: 6.1.
Primary sources (all opened this run):
- S1 = https://code.claude.com/docs/en/agent-sdk/sessions
- S2 = https://code.claude.com/docs/en/agent-sdk/agent-loop
- S3 = https://code.claude.com/docs/en/agent-sdk/session-storage
- S4 = https://code.claude.com/docs/en/agent-sdk/python (first 100,000 of 165,705 characters read)
- S5 = https://code.claude.com/docs/en/agent-sdk/quickstart

(Note: docs.claude.com and platform.claude.com URLs redirect to code.claude.com for these pages.)

## 1. Key facts

1. A session is "the conversation history the SDK accumulates while your agent works": prompt, every tool call, every tool result, every response. The SDK writes it to disk automatically. https://code.claude.com/docs/en/agent-sdk/sessions
2. Sessions persist the conversation, not the filesystem. To snapshot and revert file changes use file checkpointing. https://code.claude.com/docs/en/agent-sdk/sessions
3. One-shot task needs nothing extra. Within a single `query()` call the agent already takes as many turns as it needs. https://code.claude.com/docs/en/agent-sdk/sessions
4. Continue, resume and fork are option fields on `query()`: `ClaudeAgentOptions` in Python, `Options` in TypeScript. https://code.claude.com/docs/en/agent-sdk/sessions
5. Continue = finds the most recent session in the current directory, no ID needed. Python `continue_conversation=True`, TypeScript `continue: true`. Good when the app runs one conversation at a time. https://code.claude.com/docs/en/agent-sdk/sessions
6. Resume = takes a specific session ID (`resume=session_id` / `resume: sessionId`). Required with multiple sessions (e.g. one per user) or to return to one that is not the most recent. https://code.claude.com/docs/en/agent-sdk/sessions
7. Fork = new session starting with a copy of the original's history; the original stays unchanged and the fork gets its own ID. Set `resume=<id>` plus `fork_session=True` (Python) / `forkSession: true` (TypeScript). Python docs: "When resuming with `resume`, fork to a new session ID instead of continuing the original session". https://code.claude.com/docs/en/agent-sdk/sessions and https://code.claude.com/docs/en/agent-sdk/python
8. Forking branches history, not files: if a forked agent edits files, those edits are real and visible to any session in the same directory. https://code.claude.com/docs/en/agent-sdk/sessions
9. Capture the ID from the `session_id` field on the result message (`ResultMessage` in Python, `SDKResultMessage` in TypeScript); it is present on every result, success or error. https://code.claude.com/docs/en/agent-sdk/sessions
10. The ID is also on the init `SystemMessage` earlier in the stream: direct field `session_id` in TypeScript, nested inside `SystemMessage.data` in Python. https://code.claude.com/docs/en/agent-sdk/sessions
11. Python `ClaudeSDKClient` tracks the session ID internally; each `client.query()` continues the same session, and `client.receive_response()` iterates the messages. For multi-turn chat in ONE process. TypeScript has no equivalent client; use `continue: true` on later `query()` calls. https://code.claude.com/docs/en/agent-sdk/sessions
12. Python `query()` "Creates a new session by default"; `ClaudeSDKClient` "Reuses same session"; `query()` does not support interrupts, `ClaudeSDKClient` does. https://code.claude.com/docs/en/agent-sdk/python
13. Restart-the-process recipe in the docs: capture the ID before shutdown, then pass it to `resume` after restart; or use `continue_conversation=True` / `continue: true` to pick up the most recent session. https://code.claude.com/docs/en/agent-sdk/sessions
14. Storage location: `~/.claude/projects/<encoded-cwd>/*.jsonl` (one `<session-id>.jsonl` per session); `$CLAUDE_CONFIG_DIR/projects/` if `CLAUDE_CONFIG_DIR` is set. Encoded cwd = every non-alphanumeric character of the absolute working directory replaced with `-` (`/Users/me/proj` becomes `-Users-me-proj`). https://code.claude.com/docs/en/agent-sdk/sessions
15. Resume lookup: the session file must exist on the current machine ("Same machine only"). Claude Code searches beyond the current project directory for the ID (v2.1.223 and later); before v2.1.223 lookup was scoped to the current project directory and its git worktrees, and SDK versions bundling an older CLI still behave that way. https://code.claude.com/docs/en/agent-sdk/sessions
16. Recovering from a limit: result subtypes `error_max_turns` and `error_max_budget_usd` mean the run hit `max_turns`/`maxTurns` or `max_budget_usd`/`maxBudgetUsd`; resume with a higher limit. https://code.claude.com/docs/en/agent-sdk/sessions and https://code.claude.com/docs/en/agent-sdk/agent-loop
17. ResultMessage subtypes: `success` = finished normally (has `result`); `error_max_turns` = hit turn limit (no `result`); `error_max_budget_usd` = hit budget limit (no `result`); `error_during_execution` = an error interrupted the loop, e.g. a cancelled request (no `result`); `error_max_structured_output_retries` = no valid structured output within retry limit (no `result`). The `result` field exists only on `success`, so check subtype first. https://code.claude.com/docs/en/agent-sdk/agent-loop
18. All result subtypes carry `total_cost_usd`, `usage`, `num_turns` and `session_id`, so you can track cost and resume even after errors. In Python `total_cost_usd`, `usage`, `model_usage` are optional, check for `None`. https://code.claude.com/docs/en/agent-sdk/agent-loop
19. A single-shot `query()` that ends on an error result yields the final result message, THEN raises. In Python SDK 0.2.140 and later the raise is a `ResultError` (subclass of `ProcessError`) whose message has the form `Claude Code returned an error result: <the CLI's own error report>` (for a turn-limit error, the report text after the colon is the CLI's own wording; record the exact text when you run it). Before 0.2.140 Python raised a plain `Exception`. `ResultError.session_id` carries the session ID. TypeScript rejects the loop with a plain `Error` of the same message shape. Wrap the loop in try/except (try/catch) so the program can capture the ID and carry on. Connection or process failures yield no result message, so the ID stays None/undefined. The earlier wording of this fact (error text `Reached maximum number of turns`) was replaced on 2026-12-01 after re-reading the troubleshooting page and the Python reference. Correction, re-checked 2026-12-01: the agent-loop page note does say a single-shot `query()` "raises an error that includes the failure text, such as `Reached maximum number of turns`", so that phrase appears on that page as an example. The `Claude Code returned an error result:` prefix is the documented message form; the lesson files use `<turn-limit report>` as illustrative text after the colon and say the exact wording is unconfirmed. https://code.claude.com/docs/en/agent-sdk/troubleshooting (section "Claude Code returned an error result"), https://code.claude.com/docs/en/agent-sdk/python (section `ResultError`), https://code.claude.com/docs/en/agent-sdk/agent-loop and https://code.claude.com/docs/en/agent-sdk/sessions
20. After a session crash the final result is an `error_during_execution` whose cost fields may be zeroed and whose `stop_reason` is `null`; the process exits after emitting it. https://code.claude.com/docs/en/agent-sdk/agent-loop
21. Iterate the stream to completion rather than breaking on the result; a few trailing system events such as `prompt_suggestion` can arrive after `ResultMessage`. https://code.claude.com/docs/en/agent-sdk/agent-loop
22. Stateless runs: TypeScript `persistSession: false` keeps the session only in memory for the call. Python has no such option; set `CLAUDE_CODE_SKIP_PROMPT_HISTORY` in the `env` option to suppress transcript writes. https://code.claude.com/docs/en/agent-sdk/sessions
23. Session helper functions: Python `list_sessions()`, `get_session_messages()`, `get_session_info()`, `rename_session()`, `tag_session()`; TypeScript `listSessions()`, `getSessionMessages()`, `getSessionInfo()`, `renameSession()`, `tagSession()`. Python signatures: `list_sessions(directory=None, limit=None, offset=0, include_worktrees=True) -> list[SDKSessionInfo]`; `get_session_messages(session_id, directory=None, limit=None, offset=0) -> list[SessionMessage]` (both synchronous). https://code.claude.com/docs/en/agent-sdk/sessions and https://code.claude.com/docs/en/agent-sdk/python
24. Across hosts (CI, containers, serverless) session files are local to the machine that made them. Options: (a) `session_store` / `sessionStore` adapter; (b) copy `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl` to the new host before `resume`; (c) don't rely on resume: save needed results as application state and pass into a fresh session's prompt ("often more robust than shipping transcript files around"). https://code.claude.com/docs/en/agent-sdk/sessions
25. `SessionStore` interface: two required methods `append(key, entries)` and `load(key)` (return `null`/`None` if unknown); four optional: `listSessions`/`list_sessions`, `listSessionSummaries`/`list_session_summaries`, `delete`, `listSubkeys`/`list_subkeys`. `SessionKey` = `projectKey`/`project_key`, `sessionId`/`session_id`, optional `subpath`. SDK ships `InMemorySessionStore` for dev and testing. https://code.claude.com/docs/en/agent-sdk/session-storage
26. Dual-write: the subprocess always writes locally first, and the SDK forwards each batch to `append()`; the store is a mirror. For a run resumed from the store the local copy is deleted at run end, so the store holds the only durable copy. Resume from a working directory matching the original run's (the `projectKey` encodes cwd). https://code.claude.com/docs/en/agent-sdk/session-storage
27. Store writes are best-effort: failed `append()` retried up to 2 more times (3 attempts); then the SDK emits `{ type: "system", subtype: "mirror_error" }`, drops the batch and continues. Dedupe by `entry.uuid`. The SDK never deletes from your store; retention is the adapter's job. https://code.claude.com/docs/en/agent-sdk/session-storage
28. Combining a store with TypeScript `persistSession: false` or with file checkpointing (`enableFileCheckpointing` / `enable_file_checkpointing`) makes the SDK throw at startup. https://code.claude.com/docs/en/agent-sdk/session-storage
29. After auto-compaction (`SystemMessage` subtype `compact_boundary`), older turns become a summary, so specific instructions from early in the conversation may not be preserved; put persistent rules in CLAUDE.md. Relevant to long resumed sessions. https://code.claude.com/docs/en/agent-sdk/agent-loop
30. Hook `Stop` ("When the agent finishes") is listed with common use "Validate the result, save session state". https://code.claude.com/docs/en/agent-sdk/agent-loop

### 1b. File checkpointing and rewind (added 2026-11, deepening)

Additional sources opened 2026-11-27: https://code.claude.com/docs/en/agent-sdk/file-checkpointing , https://code.claude.com/docs/en/agent-sdk/hosting , https://code.claude.com/docs/en/agent-sdk/hooks , https://code.claude.com/docs/en/sessions , https://code.claude.com/docs/en/agent-sdk/troubleshooting , https://code.claude.com/docs/en/agent-sdk/python (now read to the end of the hooks types, chars 0 to about 165,000 across two reads), https://code.claude.com/docs/en/agent-sdk/session-storage (re-read in full).

31. What is tracked: file changes made through the Write, Edit and NotebookEdit tools. The SDK backs a file up before the tool modifies it. Each prompt that starts a turn is a checkpoint, and that user message's UUID is the restore point. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
32. Rewind restores files on disk only; the conversation history is NOT rewound. A rewind deletes files Claude created and restores modified files to their content at that checkpoint. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
33. Three steps to enable and use: (1) `enable_file_checkpointing=True` (Python) / `enableFileCheckpointing: true` (TypeScript); (2) also pass `extra_args={"replay-user-messages": None}` / `extraArgs: { "replay-user-messages": null }`, "Required to get user message UUIDs in the stream", then capture `message.uuid` from `UserMessage`; (3) call `client.rewind_files(checkpoint_id)` (Python, `async def rewind_files(self, user_message_id: str) -> None`) / `query.rewindFiles(checkpointId)` (TypeScript). https://code.claude.com/docs/en/agent-sdk/file-checkpointing and https://code.claude.com/docs/en/agent-sdk/python
34. Only user messages that start a turn are checkpoints. User messages carrying tool results have a UUID but it is not a checkpoint. Filter with `message.tool_use_result is None and message.parent_tool_use_id is None` (Python example) . https://code.claude.com/docs/en/agent-sdk/file-checkpointing
35. Rewinding after the stream has finished: resume the session with an empty prompt (`await client.query("")`), set `enable_file_checkpointing=True` on the resumed options too, and call `rewind_files()` from inside the response loop. Calling it after the loop ends gives the error `ProcessTransport is not ready for writing`, because the CLI connection closes when the loop completes. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
36. Checkpoint error messages: `No file checkpoint found for this message` (checkpointing was not enabled on the original session, the session was not completed, or the UUID was a tool-result message); `File rewinding is not enabled` (resumed or CLI run without checkpointing enabled). https://code.claude.com/docs/en/agent-sdk/file-checkpointing
37. CLI form: `CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING=true claude -p --resume <session-id> --rewind-files <checkpoint-uuid>`. The flag is not in `claude --help`; on success it prints `Files rewound to state at message <checkpoint-uuid>`. The SDK sets that env var itself only when checkpointing is enabled on the session doing the rewind. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
38. Limitations table: Bash changes are not undone (e.g. `sed -i`), except in files the main conversation had already edited with Write/Edit; subagent edits are not tracked (a foreground skill with `context: fork` is tracked); checkpoints are tied to the session that created them; directory create/move/delete is not undone; remote or network files are not tracked. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
39. `RewindFilesResult.skippedLinks` counts paths a rewind skipped (symlink, hard link, other non-regular file, a parent directory that no longer resolves, or an unreadable backup). Skipping needs Claude Code v2.1.216 or later; earlier versions wrote and deleted through links. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
40. Checkpointing cannot be combined with a `SessionStore` (SDK throws at startup) because file backups go straight to local disk and are not mirrored. A fork made with the `fork_session()` helper "doesn't include the original session's file checkpoints", so you cannot rewind it to a checkpoint captured before the fork. https://code.claude.com/docs/en/agent-sdk/session-storage and https://code.claude.com/docs/en/agent-sdk/python

### 1c. Resume-at, fork helper and session helper types (added 2026-11, deepening)

41. `ClaudeAgentOptions.resume_session_at: str | None = None`: "When resuming, load the conversation only up to and including the message with this UUID. Use with `resume`, and usually `fork_session`, to branch from an earlier point." Requires Python Agent SDK 0.2.137 or later. https://code.claude.com/docs/en/agent-sdk/python
42. Python `fork_session(session_id: str, directory: str | None = None, up_to_message_id: str | None = None, title: str | None = None) -> ForkSessionResult`. The result's `session_id` is the new session's UUID; pass it as `resume` to continue the fork. `up_to_message_id` is the helper's equivalent of branching at a point. The doc shows no other `ForkSessionResult` fields. https://code.claude.com/docs/en/agent-sdk/python
43. Helper signatures: `get_session_info(session_id, directory=None) -> SDKSessionInfo | None`; `rename_session(session_id, title, directory=None) -> None` (raises `ValueError` if `session_id` is not a valid UUID or `title` is empty, `FileNotFoundError` if the session cannot be found); `tag_session(session_id, tag: str | None, directory=None) -> None` (pass `None` to clear). `list_sessions` and `get_session_messages` are synchronous. The reference lists no `delete_session` in the local-file functions; deletion exists as `delete_session_via_store()` for stores. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/session-storage
44. `SDKSessionInfo` fields: `session_id: str`, `summary: str` (display title), `last_modified: int` (ms since epoch), `file_size: int | None`, `custom_title: str | None`, `first_prompt: str | None`, `git_branch: str | None`, `cwd: str | None`, `tag: str | None`, `created_at: int | None`. `SessionMessage` fields: `type: Literal["user","assistant"]`, `uuid: str`, `session_id: str`, `message: Any`, `parent_tool_use_id: str | None`, `parent_agent_id: str | None` (0.2.140+). https://code.claude.com/docs/en/agent-sdk/python
45. Sessions created by `claude -p` or the Agent SDK are left out of the CLI session picker and out of `claude --continue`; you can still resume by ID with `claude --resume <session-id>`. This matters when you mix SDK and CLI. https://code.claude.com/docs/en/sessions

### 1d. Graceful shutdown, interrupts and what a crash leaves (added 2026-11, deepening)

46. `ClaudeSDKClient.interrupt()`: "Send interrupt signal (only works in streaming mode)". It "does not clear the message buffer": messages already produced, including the interrupted turn's `ResultMessage`, stay in the stream. You must drain them with `receive_response()` before reading the answer to a new query. The interrupted `ResultMessage.terminal_reason` is `"aborted_streaming"` or `"aborted_tools"`. https://code.claude.com/docs/en/agent-sdk/python
47. Cancelling a running tool with `interrupt()` does NOT fire the `PostToolUseFailure` hook; the tool result carries the interruption message instead. `PostToolUseFailure` input has `error: str` and optional `is_interrupt: bool`. https://code.claude.com/docs/en/agent-sdk/python
48. Python caveat: when iterating messages, "avoid using `break` to exit early as this can cause asyncio cleanup issues"; let the iteration finish or use flags. `query()` has no interrupts. Calling a `ClaudeSDKClient` method before `connect()` raises `CLIConnectionError` with `Not connected. Call connect() first.`; the `async with` form connects on entry. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/troubleshooting
49. When the CLI process dies: Python raises `ProcessError` (attributes `exit_code`, `stderr`; text `Command failed with exit code 1 (exit code: 1)`; the `Error output` line is fixed text, pass a `stderr` callback in `ClaudeAgentOptions` to see real stderr). If the CLI reported an error result first, Python raises `ResultError` (subclass of `ProcessError`, 0.2.140+; attributes `subtype`, `errors`, `result`, `api_error_status`, `terminal_reason`, `session_id`, `data`) with message `Claude Code returned an error result: ...`. TypeScript throws a plain `Error`: `Claude Code process exited with code 1. stderr: ...` or `Claude Code process terminated by signal <name>`. Put `except ResultError` before `except ProcessError`. https://code.claude.com/docs/en/agent-sdk/troubleshooting and https://code.claude.com/docs/en/agent-sdk/python
50. `ResultError` triage order given in the docs: check `data["stop_reason"]` first, then `terminal_reason`, then `subtype`. The ResultError section also says: "A failed final request has `subtype` `"success"` and its cause in `terminal_reason`, such as `"api_error"` for an API error." and "A declined response has `stop_reason` `"refusal"`, usually with `subtype` `"success"`". Limits you set (`max_turns`, `max_budget_usd`) give an `error_*` subtype. So a `ResultError` can carry subtype `"success"`; subtype alone must not be read as "done". (Re-opened 2026-12-01.) https://code.claude.com/docs/en/agent-sdk/python
51. Pickup after a failure: for `CLIJSONDecodeError` (message exceeds `max_buffer_size`, default 1,048,576), any change a tool already made stays in place. Steps per the page: (1) if you hold a `ClaudeSDKClient` open, call `disconnect()`: "The client receives no more messages after this error, but Claude Code keeps running and can still make changes." (2) start a new `query()` / `ClaudeSDKClient` with the larger limit and set `resume` to `data["session_id"]` from the init `SystemMessage`. In a multi-user app keep each user's session ID and resume with it; start a new session for a user whose ID you did not keep. Only "If your app runs one conversation at a time and you didn't keep the ID", set `continue_conversation=True` instead (resumes the most recent session in the working directory). So resume is the step; continue is the fallback. Order of work: `disconnect()` first, because Claude Code keeps running and can still make changes; then resume with the init `data["session_id"]` (per user in a multi-user app); `continue_conversation=True` only for a one-conversation app that did not keep the ID. (Re-opened 2026-12-01.) https://code.claude.com/docs/en/agent-sdk/troubleshooting
52. Interrupted tool calls on resume (Claude Code CLI doc): "a tool that was still running when the previous process ended, for example in a crash, doesn't get rerun when you resume." A background subagent, Bash command or workflow that ended with the old process shows in the resumed transcript as a note that it did not finish; Claude reads the note with your next prompt. Background Bash and monitor tasks are not restored. https://code.claude.com/docs/en/sessions
53. Two processes resuming the same session at once both write to one transcript, and "messages from one of them can be missing" on a later resume. Add `--fork-session` (CLI) to each to keep both (the page names only the CLI flag; `fork_session=True` is our SDK mapping of it). https://code.claude.com/docs/en/sessions
54. The docs on the pages read do not describe SIGTERM or SIGINT handling by the SDK, nor the exact bytes a hard-killed process leaves in the JSONL. The only documented guarantees are the ones above (tool not re-run; conversation file written continuously: "Sessions are saved continuously to local transcript files as you work"). https://code.claude.com/docs/en/sessions

54a. (added 2026-12-01) Resume lookup across projects (CLI doc, `claude --resume <session-id>`): Claude Code looks in (1) the current project directory and its git worktrees, then (2) every other project on this machine. "The cross-project search resolves the ID only when exactly one other project holds a transcript with messages for it, so a hand-copied duplicate makes Claude Code report not-found rather than resume an arbitrary copy." The not-found text is `No conversation found with session ID: <session-id>`. Relevant to copying a `.jsonl` to another host or project directory (fact 24, option b). https://code.claude.com/docs/en/sessions

### 1e. Idempotency, durable execution and what resume does not restore (added 2026-11, deepening)

55. Third-party (Diagrid, vendor) statement: "The SDK persists the conversation, but not the position inside the current agent loop." and "Resuming a session picks up the thread; it doesn't pick up execution." Its example failure is a SIGTERM during three parallel subagents: after restart, the shell-command subagent never finishes and only one of the three parallel branches appears in the transcript (vendor example; the page says "Only one made it back into the transcript"). Its fix is a Dapr workflow wrapper (`DaprWorkflowAgentRunner`, `pip install "diagrid[claude_agents]"`) that checkpoints each LLM call and tool invocation. This is a vendor page, not Anthropic docs. https://www.diagrid.io/learn/claude-agent-sdk-durable-execution
56. Official docs on the pages read do not name any durable-execution engine for the Agent SDK. A web search on 2026-11-27 found no official Temporal plugin for it (see section 8; search listing only, no Temporal page opened), so teach durable execution as a concept plus the Diagrid example, and label Temporal/Dapr/other engines as unverified options.
57. The official docs on the pages read say nothing about idempotency of side-effecting tools on resume. What they do say: the filesystem is not restored (fact 2), a running tool is not re-run on resume (fact 52), and a result that was never written to the transcript is simply absent. Idempotency design is therefore the application's job (see section 7).

### 1f. Hosting, concurrency and per-tenant isolation (added 2026-11, deepening)

58. Subprocess model: `query()` spawns a separate `claude` CLI process and talks to it over stdio; the subprocess owns the shell, working directory and JSONL transcripts. One agent session = one subprocess; N concurrent sessions = N subprocesses. By default all inherit the app's working directory; pass a distinct `cwd` per session. https://code.claude.com/docs/en/agent-sdk/hosting
59. State on local disk lost on container restart, scale-down or node move: session transcripts (`~/.claude/projects/` or `projects/` under `CLAUDE_CONFIG_DIR`), `CLAUDE.md` memory files, and working-directory artifacts. `SessionStore` mirrors transcripts only; memory files and artifacts need a mounted volume or object-store sync. https://code.claude.com/docs/en/agent-sdk/hosting
60. Four session patterns: Ephemeral (container per task; one-shot entrypoint reads `TASK_PROMPT`), Long-running (persistent containers, many SDK processes; TypeScript `streamInput()`, `startup()`, `prewarm()`; Python `ClaudeSDKClient`), Hybrid (ephemeral containers that hydrate from a `SessionStore` and persist back; "Shutting a container down without a `SessionStore` configured loses the transcript with it"), Multi-agent container (own working directory per agent, isolate settings). https://code.claude.com/docs/en/agent-sdk/hosting
61. Hybrid-pattern code: `query(prompt=user_input, options=ClaudeAgentOptions(resume=session_id, session_store=session_store))`, with `session_id` "looked up from your database by user". https://code.claude.com/docs/en/agent-sdk/hosting
62. Sizing: "1 GiB RAM, 5 GiB disk, and 1 CPU per agent is a reasonable starting point"; formula `agents per host = (host RAM - overhead) / (per-session RAM ceiling)`; measure peak RSS under real tool load; memory grows with session length. For long-running sessions behind a load balancer, pin each session to one container with consistent hashing on `sessionId`. https://code.claude.com/docs/en/agent-sdk/hosting
63. Known limitations: no top-level session timeout (use `max_turns`); memory growth over long sessions (cap length or recycle subprocesses); large parallel-subagent fanouts can hit rate limits; no per-subagent wall-clock deadline (`maxTurns` in `AgentDefinition`; `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is a stall watchdog, not a total deadline). https://code.claude.com/docs/en/agent-sdk/hosting
64. Multi-tenant isolation recipe: `cwd` per tenant on every call; `setting_sources=[]`; `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`; per-tenant `CLAUDE_CONFIG_DIR`; optional `CLAUDE_CODE_PROJECT_DIR_NAME` (1-64 letters, digits, hyphens, underscores; needs `CLAUDE_CONFIG_DIR` set; read once at startup from the shell environment that starts `claude`, so an `env` block in a settings file (settings.json) cannot set it, per the CLI sessions page; the hosting page says to set it "in `env`", i.e. the SDK `env` option, which sets the subprocess environment; TypeScript v0.3.234+, Python v0.2.140+); hosting page quote on `CLAUDE_CODE_PROJECT_DIR_NAME` (re-opened 2026-12-01): "When each config directory serves one working directory and you don't pass a SessionStore, you can also set CLAUDE_CODE_PROJECT_DIR_NAME in env to keep the transcript paths under it short" (so it applies only under those two conditions, and its stated purpose is short transcript paths; https://code.claude.com/docs/en/agent-sdk/hosting); "If you pass a `SessionStore`, give each tenant its own storage location, such as a separate key prefix in your adapter." (hosting page; store-side half of per-tenant isolation); per-tenant egress rules at the proxy. In TypeScript `env` replaces the subprocess environment (spread `...process.env`); in Python `env` is merged on top. https://code.claude.com/docs/en/agent-sdk/hosting and https://code.claude.com/docs/en/sessions
65. Transcript retention and size: local transcripts have a 30-day default sweep, changed by `cleanupPeriodDays` in settings.json; `CLAUDE_CODE_TRANSCRIPT_LOCAL_GC` limits growth of a `-p` / SDK session's transcript file; `CLAUDE_CODE_SKIP_PROMPT_HISTORY` suppresses writes; `--no-session-persistence` (with `claude -p`) suppresses writes for one run. A cwd name over 200 characters is truncated with a hash appended. https://code.claude.com/docs/en/sessions
66. Observability for hosted sessions: set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_*` variables at container level; `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` is needed only for traces. https://code.claude.com/docs/en/agent-sdk/hosting
67. Serverless: no dedicated serverless page was opened; the documented routes are the Hybrid pattern with a `SessionStore`, the file-copy route, or "don't rely on resume" (fact 24). The hosting page points to a cookbook with deployable code for Docker, Modal and Kubernetes (the cookbook itself was not opened). https://code.claude.com/docs/en/agent-sdk/hosting

### 1g. Compaction and resume (added 2026-11, deepening)

68. `PreCompact` hook exists in both SDKs ("Conversation compaction request"; use "Archive full transcript before summarizing"). `PostCompact` is TypeScript only ("Log the generated summary"). `SessionStart` and `SessionEnd` are TypeScript only. `Stop` is in both. https://code.claude.com/docs/en/agent-sdk/hooks
69. Python `PreCompactHookInput` fields: `hook_event_name: Literal["PreCompact"]`, `trigger: Literal["manual", "auto"]`, `custom_instructions: str | None`, plus base fields `session_id`, `transcript_path`, `cwd`, optional `permission_mode`. `transcript_path` is the path to the session transcript file, so a `PreCompact` callback can copy the full transcript before summarising. https://code.claude.com/docs/en/agent-sdk/python
70. Hook callbacks are `async def hook(input_data, tool_use_id, context)`; register as `hooks={"PreCompact": [HookMatcher(hooks=[my_callback])]}`; return `{}` for "no decision". Default hook timeout is 600 seconds for most events, 30 for `UserPromptSubmit`. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/hooks
71. What resume loads after compaction (CLI doc): "Claude continues with the last compaction's summary, the messages that compaction left unsummarized, and every message since. The messages that the last compaction summarized aren't loaded again." The SDK store doc agrees: after auto-compaction `getSessionMessages` returns the post-compaction chain (an example store with 503 raw entries returns 18 messages); call `store.load(key)` for the full raw history. https://code.claude.com/docs/en/sessions and https://code.claude.com/docs/en/agent-sdk/session-storage

71a. (added 2026-12-01) `ClaudeAgentOptions.max_budget_usd: float | None = None`: "Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom. Counts only the call's own spend; totals restored from a resumed session don't count." So on a resumed run the cap applies to the new call alone. Separately, the agent-loop page says init `SystemMessage` can be preceded by hook lifecycle messages when a `SessionStart` or `Setup` hook runs, and the CLI sessions page says a cwd name over 200 characters is truncated to 200 characters with a hash of the full path appended. https://code.claude.com/docs/en/agent-sdk/python , https://code.claude.com/docs/en/agent-sdk/agent-loop and https://code.claude.com/docs/en/sessions

### 1h. Session store adapters in depth (added 2026-11, deepening)

72. Adapters ship as copy-in examples (not packages): TypeScript `examples/session-stores/{s3,redis,postgres}`, Python `examples/session_stores/{s3,redis,postgres}_session_store.py`. Models: S3 = one part file per `append()`, `load()` lists, sorts, concatenates; Redis = one list per transcript plus a sorted index of sessions; Postgres = one row per entry ordered by a key assigned on insert. Each takes a pre-configured client. https://code.claude.com/docs/en/agent-sdk/session-storage
73. Optional method effects: without `listSessions`, `continue: true` throws; without `listSubkeys` only the main transcript is restored (subagent transcripts live at `subpath: "subagents/agent-<id>"`); without `delete`, `deleteSession` is a no-op; deleting the main key must cascade to subkeys and the summary entry. `load` must return entries deep-equal to what was appended, in order. https://code.claude.com/docs/en/agent-sdk/session-storage
74. Summary sidecar: `listSessionSummaries` is maintained by calling `foldSessionSummary` (Python `fold_session_summary`) on each batch inside `append`; skip keys with a `subpath`; stamp `mtime` yourself; serialise read-fold-write per session (transaction, compare-and-swap or lock) because concurrent appends race. https://code.claude.com/docs/en/agent-sdk/session-storage
75. Conformance suite: Python `from claude_agent_sdk.testing import run_session_store_conformance`, called as `await run_session_store_conformance(MyRedisStore)` with a zero-argument factory returning an empty store each time (requires `pip install pytest`, mark `@pytest.mark.anyio`); TypeScript copy `shared/conformance.ts`. https://code.claude.com/docs/en/agent-sdk/session-storage
76. Resume from a store: the SDK `load`s before spawning the subprocess, writes the transcript into a temporary config directory, runs with `CLAUDE_CONFIG_DIR` pointing there, deletes it at run end. If the store has nothing: `resume` passes the ID through to local resume; TypeScript `continue: true` starts fresh; Python `continue_conversation=True` continues the newest local session. Python copies only credentials and `.claude.json` into the temp dir, so an `apiKeyHelper` in user `settings.json` fails with `Not logged in` on store-resume. https://code.claude.com/docs/en/agent-sdk/session-storage
77. Python store-backed helpers: `list_sessions_from_store()`, `get_session_info_from_store()`, `get_session_messages_from_store()`, `list_subagents_from_store()`, `get_subagent_messages_from_store()`, `rename_session_via_store()`, `tag_session_via_store()`, `delete_session_via_store()`, `fork_session_via_store()`. `fork_session` against a store is not a byte copy: it rewrites every `sessionId` and remaps message UUIDs. https://code.claude.com/docs/en/agent-sdk/session-storage
78. Streaming input and `ClaudeSDKClient` method list: `connect(prompt=None)`, `query(prompt, session_id="default")`, `receive_messages()`, `receive_response()` (until and including a `ResultMessage`), `interrupt()`, `set_permission_mode(mode)`, `set_model(model=None)`, `rewind_files(user_message_id)`, `get_mcp_status()`, `get_context_usage()`, `reconnect_mcp_server(name)`, `toggle_mcp_server(name, enabled)`, `stop_task(task_id)`, `get_server_info()`, `disconnect()`. The `session_id` argument of `query()` defaults to `"default"` and is a per-client label for the stream; the docs read do not explain it further. https://code.claude.com/docs/en/agent-sdk/python

## 2. Setup facts

- Prerequisites: Node.js 18.14+ or Python 3.10+; an Anthropic account. https://code.claude.com/docs/en/agent-sdk/quickstart
- Python install (pip): `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. Or uv: `uv init` then `uv add claude-agent-sdk`. https://code.claude.com/docs/en/agent-sdk/quickstart
- TypeScript install: `npm install @anthropic-ai/claude-agent-sdk` (plus `npm install --save-dev tsx`, `npm pkg set type=module`). https://code.claude.com/docs/en/agent-sdk/quickstart
- Both SDKs bundle a native Claude Code binary; no separate install in most cases. https://code.claude.com/docs/en/agent-sdk/quickstart
- Env var: `export ANTHROPIC_API_KEY=your-api-key` (key from the Claude Console). The SDK does not load `.env` files automatically; load it yourself. https://code.claude.com/docs/en/agent-sdk/quickstart
- Cost: calls use the API and are billed per token. Current model IDs with prices: `claude-sonnet-5-5` ($2 in / $10 out per MTok), `claude-haiku-5-5` (from $0.10 / $0.50), `claude-opus-5-5` ($4 / $20), `claude-fable-5-2` ($8 / $40). https://platform.claude.com/docs/en/about-claude/models/overview . The `model` option accepts "Claude model alias or full model name" (Python `ClaudeAgentOptions.model`). https://code.claude.com/docs/en/agent-sdk/python
- Use `max_turns` / `max_budget_usd` while experimenting; budget "can pass this value, so leave headroom"; it "counts only the call's own spend; totals restored from a resumed session don't count" (fact 71a). https://code.claude.com/docs/en/agent-sdk/python
- Session files land under `~/.claude/projects/` (see fact 14), so exercises can inspect them with `ls`.
- Session-store adapters (S3, Redis, Postgres) are not published packages; copy from `examples/session_stores/` in https://github.com/anthropics/claude-agent-sdk-python (not opened as a repo page; path taken from the session-storage doc).
- (added 2026-11, deepening) Checkpointing needs no extra package, but needs `extra_args={"replay-user-messages": None}` to see UUIDs; update with `pip install --upgrade claude-agent-sdk` or `npm install @anthropic-ai/claude-agent-sdk@latest` if options are not recognised. https://code.claude.com/docs/en/agent-sdk/file-checkpointing
- (added 2026-11, deepening) Python session-store testing needs `pip install pytest` (not an SDK dependency). A store adapter needs its own backend client (e.g. `@aws-sdk/client-s3` in the TypeScript S3 example). https://code.claude.com/docs/en/agent-sdk/session-storage
- (added 2026-11, deepening) Hosting resources per agent: starting point 1 GiB RAM, 5 GiB disk, 1 CPU; container cost about $0.05 per hour minimal, tokens typically dominate. https://code.claude.com/docs/en/agent-sdk/hosting
- (added 2026-11, deepening) Hook and error classes used in the new samples: `HookMatcher`, `ClaudeSDKClient`, `UserMessage`, `ResultMessage`, `ResultError`, `ProcessError` all imported from `claude_agent_sdk`. https://code.claude.com/docs/en/agent-sdk/hooks and https://code.claude.com/docs/en/agent-sdk/troubleshooting

## 3. Reference code

### A. Capture the session ID (Python) — https://code.claude.com/docs/en/agent-sdk/sessions
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def main():
    session_id = None

    try:
        async for message in query(
            prompt="Analyze the auth module and suggest improvements",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Glob", "Grep"],
            ),
        ):
            if isinstance(message, ResultMessage):
                session_id = message.session_id
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        # A single-shot query() raises after yielding an error result. If the
        # failure was an error result, the loop above already captured session_id;
        # connection or process failures yield no result message, so session_id stays None.
        print(f"Session ended with an error: {error}")

    print(f"Session ID: {session_id}")
    return session_id


session_id = asyncio.run(main())
```
Unchanged.

### B. Resume by ID (Python) — https://code.claude.com/docs/en/agent-sdk/sessions
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

session_id = "..."  # The ID you captured in the previous example


async def main():
    # Earlier session analyzed the code; now build on that analysis
    async for message in query(
        prompt="Now implement the refactoring you suggested",
        options=ClaudeAgentOptions(
            resume=session_id,
            allowed_tools=["Read", "Edit", "Write", "Glob", "Grep"],
        ),
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```
Unchanged.

### C. Fork (Python, first half only) — https://code.claude.com/docs/en/agent-sdk/sessions
```python
async for message in query(
    prompt="Instead of JWT, outline how OAuth2 would work for the auth module",
    options=ClaudeAgentOptions(
        resume=session_id,
        fork_session=True,
        max_turns=5,
    ),
):
    if isinstance(message, ResultMessage):
        forked_id = message.session_id  # The fork's ID, distinct from session_id
```
Changed: extracted only the fork query from the full example; removed the surrounding `async def main()`, try/except, the `forked_id = None` line, the `if message.subtype == "success": print(...)` branch and the second "resume original" block.

### D. Checkpoint, then rewind after the stream ends (Python) (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/file-checkpointing
```python
import asyncio
from claude_agent_sdk import (
    ClaudeSDKClient,
    ClaudeAgentOptions,
    UserMessage,
    ResultMessage,
)


async def main():
    # Step 1: Enable checkpointing
    options = ClaudeAgentOptions(
        enable_file_checkpointing=True,
        permission_mode="acceptEdits",  # Auto-accept file edits without prompting
        extra_args={
            "replay-user-messages": None
        },  # Required to receive checkpoint UUIDs in the response stream
    )

    checkpoint_id = None
    session_id = None

    # Run the query and capture checkpoint UUID and session ID
    async with ClaudeSDKClient(options) as client:
        await client.query("Refactor the authentication module")

        # Step 2: Capture checkpoint UUID from the first user message
        async for message in client.receive_response():
            if isinstance(message, UserMessage) and message.uuid and not checkpoint_id:
                checkpoint_id = message.uuid
            if isinstance(message, ResultMessage) and not session_id:
                session_id = message.session_id

    # Step 3: Later, rewind by resuming the session with an empty prompt
    if checkpoint_id and session_id:
        async with ClaudeSDKClient(
            ClaudeAgentOptions(enable_file_checkpointing=True, resume=session_id)
        ) as client:
            await client.query("")  # Empty prompt to open the connection
            async for message in client.receive_response():
                await client.rewind_files(checkpoint_id)
                break
        print(f"Rewound to checkpoint: {checkpoint_id}")


asyncio.run(main())
```
Unchanged.

### E. Interrupt and drain (Python) (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/python
```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, ResultMessage


async def interruptible_task():
    options = ClaudeAgentOptions(allowed_tools=["Bash"], permission_mode="acceptEdits")

    async with ClaudeSDKClient(options=options) as client:
        # Start a long-running task
        await client.query("Count from 1 to 100 slowly, using the bash sleep command")

        # Let it run for a bit
        await asyncio.sleep(2)

        # Interrupt the task
        await client.interrupt()
        print("Task interrupted!")

        # Drain the interrupted task's messages (including its ResultMessage)
        async for message in client.receive_response():
            if isinstance(message, ResultMessage):
                print(f"Interrupted task: terminal_reason={message.terminal_reason!r}")
                # terminal_reason is "aborted_streaming" or "aborted_tools"
                # for interrupted turns

        # Send a new command
        await client.query("Just say hello instead")

        # Now receive the new response
        async for message in client.receive_response():
            if isinstance(message, ResultMessage) and message.subtype == "success":
                print(f"New result: {message.result}")


asyncio.run(interruptible_task())
```
Unchanged.

### F. Hybrid pattern: resume with a shared store (Python) (added 2026-11, deepening) — https://code.claude.com/docs/en/agent-sdk/hosting
```python
from claude_agent_sdk import query, ClaudeAgentOptions, SessionStore
import asyncio

user_input: str = ...
session_id: str = ...              # looked up from your database by user
session_store: SessionStore = ...  # an object store, key-value store, database, or your own adapter


async def main():
    async for message in query(
        prompt=user_input,
        options=ClaudeAgentOptions(
            resume=session_id,
            session_store=session_store,
        ),
    ):
        ...


asyncio.run(main())
```
Unchanged. (Not runnable as is: the `...` placeholders must be filled; the docs use them.)

Not copied, but verified in the docs and useful for the lesson: the `PreCompact` hook shape. Register `hooks={"PreCompact": [HookMatcher(hooks=[archive_transcript])]}` where `async def archive_transcript(input_data, tool_use_id, context)` reads `input_data["transcript_path"]` and `input_data["trigger"]`. This one-line pattern is our assembly of documented parts (field names from https://code.claude.com/docs/en/agent-sdk/python, registration shape from https://code.claude.com/docs/en/agent-sdk/hooks), not a copied docs sample, and has not been run.

Also available in the docs (not copied here): TypeScript versions of all three (`continue: true`, `resume`, `forkSession: true`), the `ClaudeSDKClient` multi-turn example, and the `InMemorySessionStore` example at https://code.claude.com/docs/en/agent-sdk/session-storage.

## 4. Versions (checked 2026-11-25)

- Python package `claude-agent-sdk`: 0.2.189, released November 25, 2026, requires Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- TypeScript package `@anthropic-ai/claude-agent-sdk`: v0.3.332 (marked "Latest", published 25 November; year not shown on page), parity with Claude Code v2.1.332. https://github.com/anthropics/claude-agent-sdk-typescript/releases (npmjs.com returned 403.)
- Version-gated session facts from docs: `CLAUDE_CODE_PROJECT_DIR_NAME` needs TypeScript SDK v0.3.234+ or Python SDK v0.2.140+; cross-directory resume lookup needs Claude Code v2.1.223+; TypeScript V2 session API (`createSession()`) was removed in 0.3.142. https://code.claude.com/docs/en/agent-sdk/sessions
- (added 2026-11, deepening, checked 2026-11-27) Version-gated facts from the new pages: `resume_session_at` needs Python SDK 0.2.137+; `ResultError` and `SessionMessage.parent_agent_id` need Python SDK 0.2.140+; rewind skipping of links needs Claude Code v2.1.216+; `CLAUDE_CODE_PROJECT_DIR_NAME` needs Claude Code v2.1.234+ (SDK TypeScript v0.3.234+, Python v0.2.140+); TypeScript store-resume copies `settings.json` from v0.3.222 and strips the `additionalMarketplaces` alias from v0.3.232. Package versions in the first bullet were not re-checked on 2026-11-27.
- Model ID for exercises: `claude-sonnet-5-5`. https://platform.claude.com/docs/en/about-claude/models/overview

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Work with sessions | https://code.claude.com/docs/en/agent-sdk/sessions | continue, resume, fork, capturing IDs, storage path, cross-host | 6.1 | 30 min | Essential |
| How the agent loop works | https://code.claude.com/docs/en/agent-sdk/agent-loop | message types, result subtypes, limits, compaction, error raising | 6.1 | 30 min | Essential |
| Persist sessions to external storage | https://code.claude.com/docs/en/agent-sdk/session-storage | `SessionStore`, dual-write, mirror errors, retention | sessions page | 25 min | Optional |
| Python SDK reference | https://code.claude.com/docs/en/agent-sdk/python | `ClaudeAgentOptions` fields, `list_sessions`, `ClaudeSDKClient` vs `query()` | Python basics | 30 min (only the sections above) | Optional |
| Agent SDK quickstart | https://code.claude.com/docs/en/agent-sdk/quickstart | install, API key, first agent | none | 15 min | Optional (done in 6.1) |
| Rewind file changes with checkpointing (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/file-checkpointing | enable, capture UUIDs, `rewind_files`, limitations, errors | sessions page | 25 min | Essential |
| Hosting the Agent SDK (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/hosting | subprocess model, 4 session patterns, sizing, multi-tenant isolation, limits | sessions page | 30 min | Essential |
| Manage sessions (Claude Code CLI) (added 2026-11, deepening) | https://code.claude.com/docs/en/sessions | what resume restores, crash behaviour, concurrent resume, retention env vars | none | 20 min | Optional |
| Troubleshoot the Agent SDK (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/troubleshooting | `ProcessError`, `ResultError`, process-exit messages, pick-up after errors | 6.1 | 15 min | Optional |
| Hooks guide (added 2026-11, deepening) | https://code.claude.com/docs/en/agent-sdk/hooks | hook events table incl. `PreCompact`, `Stop`, callbacks | 6.2 | 25 min | Optional |
| Durable execution for the SDK (Diagrid, vendor) (added 2026-11, deepening) | https://www.diagrid.io/learn/claude-agent-sdk-durable-execution | why session resume is not execution resume; one vendor fix | sessions page | 10 min | Optional (vendor view) |

## 6. Maturity

Established for continue/resume/fork with local JSONL files (core documented feature, same behaviour in both SDKs). Emerging for `SessionStore` adapters (recent addition; version-gated behaviours in the docs, reference adapters are copy-in examples not published packages). The SDKs are on 0.x versions, so details can change; the TypeScript V2 session API was already removed once.

## 7. Team advice, not from the docs

- Teach "crash safety" as the learner's own design: write the session ID to a small file (e.g. `state.json`) as soon as the init message arrives, not only at the result, because a hard kill yields no result message. The docs show capture on result and, in TypeScript, on init; this storage pattern is our suggestion.
- Keep an app-level checklist of task steps next to the ID so a resumed agent is told what is done; do not rely on the model's memory of progress alone.
- Test "restart" for real: run script, kill with Ctrl-C mid-task, rerun, check the agent does not repeat completed file edits. Since the filesystem is not restored (fact 2), tell the agent to check current file state after resuming.
- Prefer explicit `resume=<id>` over `continue` in anything multi-user or run from a shared directory; `continue` picks the newest session in the directory, which may not be yours.
- Treat transcripts as sensitive: they contain file contents and tool output. Do not commit `~/.claude/projects` files or copy them to shared storage without thought.
- Set `max_turns` and `max_budget_usd` in every exercise so a resume loop cannot run up cost.
- A resume after a limit error is a new run with new limits; the docs do not state whether turn counts carry over, so test and report it.

(added 2026-11, deepening) Additional team advice, not from the docs:
- Idempotency on resume: because the docs say a still-running tool is not re-run, but the transcript may lack its result, record each side-effecting action in your own store (key = tool_use_id or a business key) before and after executing it, and make the tool check that record. On resume, tell the agent which actions are recorded as done. Use `PreToolUse`/`PostToolUse` hooks as the place to write the record.
- Graceful shutdown pattern: on SIGTERM set a flag, call `client.interrupt()`, drain with `receive_response()`, write `session_id` (and last checkpoint UUID) to durable state, then `disconnect()`. This composes documented calls; the docs do not describe signal handling, so test it.
- Per-tenant layout: one `cwd` and one `CLAUDE_CONFIG_DIR` per tenant, plus your own tenant-to-session-ID table; never let a tenant supply a session ID that you have not mapped to them, because resume by ID will find sessions beyond the current project directory.
- Use git as the real undo for anything the checkpointing limits exclude (Bash edits, subagent edits); use checkpointing for quick Write/Edit rewinds only.
- Rewind does not rewind the conversation, so after a file rewind tell the agent in the next prompt that files were restored.
- Durable execution engines are worth the complexity only when a run has costly or non-repeatable side effects; for read-only analysis, session resume plus a checklist is enough.

## 8. Could not verify

- npm page for `@anthropic-ai/claude-agent-sdk` (HTTP 403); TypeScript version taken from GitHub releases, whose year is not shown on the page.
- (updated 2026-11-27) The Python SDK reference was read much further this run (functions, `ClaudeSDKClient`, error and hook types), but the middle part was only seen via summarising fetches; `ForkSessionResult` fields beyond `session_id` and the `SDKSessionInfo` / `SessionMessage` dataclass bodies (only property tables seen) were not seen.
- (added 2026-11, deepening) SIGTERM/SIGINT handling by the SDK, and what a hard-killed process leaves in the JSONL: not stated in any page read. Only CLI doc statements (facts 52, 54) were found.
- (added 2026-11, deepening) Idempotency of side-effecting tools on resume: no official page found; section 7 is our advice.
- (added 2026-11, deepening) Durable-execution alternatives: only the Diagrid vendor page was opened. A web search found no official Temporal integration for the Claude Agent SDK; a community `sagaflow` package and a paywalled claudelab.net guide appeared in results but were not opened.
- (added 2026-11, deepening) Serverless specifics (Lambda, Cloud Run, timeouts): no page opened beyond the hosting page's patterns; the hosting cookbook and the S3/Redis/Postgres adapter source files were not opened.
- (added 2026-11, deepening) TypeScript reference page (`rewindFiles`, `resumeSessionAt`, `forkSession()` return type) not opened; TypeScript names are from the checkpointing, hosting and storage pages only.
- TypeScript SDK reference page not opened (TS option names taken from the sessions page examples only).
- Behaviour of `max_turns` counting after resume, and exact behaviour when interrupting mid-tool-call (e.g. what a killed process leaves in the JSONL): not documented in the pages read.
- Reference adapter repository pages (S3/Redis/Postgres) not opened.
