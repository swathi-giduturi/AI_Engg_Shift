# 6.3 Sessions and state: saving, resuming, recovering

**Outcome:** you can stop an agent mid-task, restart the program, and have it continue correctly.

**Maturity:** continue, resume and fork with local session files are **Established**. They are a core documented feature and behave the same in the Python and TypeScript SDKs. External session storage (`SessionStore` adapters) is **Emerging**: it is a recent addition, some of its behaviour depends on the version, and the reference adapters are copy-in examples, not published packages. Both SDKs are on 0.x versions, so details can change. The TypeScript V2 session API (`createSession()`) was already removed once, in 0.3.142. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

**Maturity of the added material (added 2026-11, deepening):** file checkpointing and rewind, `resume_session_at`, the `fork_session()` helper, `ResultError` and the hosting patterns are documented features, but several are version-gated (see 3.9, 3.10 and 3.14) and the SDKs are 0.x. The brief does not label them, so this lesson treats them as **Emerging**. Durable-execution engines are **Experimental** for the Agent SDK: the only source opened is a vendor page (see 3.15). ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing), [hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**Cost note:** this topic calls a model, so running the lab has a small cost. Calls are billed per token. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." A real agent does not always finish in one go. It hits a limit, the program is restarted, or a user comes back the next day. An agent you can only run from the start each time is not finished work.

**In real systems**

- A run stops because it hit its turn limit or its money limit. You want to raise the limit and carry on, not pay for the same work twice. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- A service is restarted during a deployment while agents are part-way through tasks.
- An application serves many users, and each user has their own conversation to return to. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

Later work in this curriculum builds on this topic. Lab 6 requires "resume after restart". Topic 8.2 (memory that survives a restart) lists 6.3 as a prerequisite.

---

## 2. Prerequisites

You need one earlier topic.

- **6.1 Agent SDK basics.** You must be able to call `query()` with a prompt and `ClaudeAgentOptions`, loop over the messages with `async for`, recognise a `ResultMessage` with `isinstance()`, read its `subtype`, and set `allowed_tools`, `max_turns` and `max_budget_usd`.

Nothing else is assumed. Three terms from other topics appear in the deepening sections (3.9, 3.12, 3.13, 3.16, 5.6) and are defined in one line each where first used: subagent, streaming mode and hook. This lesson uses Python. The TypeScript names are given where the brief has them.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a session is

A **session** is "the conversation history the SDK accumulates while your agent works". It holds the prompt, every tool call, every tool result and every response. The SDK writes it to disk automatically. You do not have to ask. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

Think of it as the `messages` list from topic 2.2, saved to a file for you.

### 3.2 A session saves the conversation, not the files

This is the most important limit in the lesson. Sessions persist the conversation, not the filesystem. If the agent edited three files and you resume later, the session remembers that it edited them. It does not restore, undo or re-check the files. To snapshot and revert file changes there is a separate feature called **file checkpointing**. It is taught in 3.9 below. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

### 3.3 The session ID

Each session has a **session ID**: a label that names one session. You read it from the `session_id` field of the result message (`ResultMessage` in Python, `SDKResultMessage` in TypeScript). It is present on every result, success or error. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

The ID also arrives earlier. An early message in the stream is an init `SystemMessage` (hook lifecycle messages from a `SessionStart` or `Setup` hook can arrive before it, per the agent-loop page). In TypeScript the ID is a direct field, `session_id`. In Python it is nested inside `SystemMessage.data`. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

### 3.4 Where the session lives on disk

Each session is one file: `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl`. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

- **cwd** means the current working directory: the folder your program runs in.
- **Encoded cwd** is the absolute path of that folder with every non-alphanumeric character replaced by `-`. So `/Users/me/proj` becomes `-Users-me-proj`.
- If the environment variable `CLAUDE_CONFIG_DIR` is set, the files go under `$CLAUDE_CONFIG_DIR/projects/` instead.

Source for all three points: [sessions](https://code.claude.com/docs/en/agent-sdk/sessions). You can look at these files with `ls`.

### 3.5 Three ways to return to a session

All three are option fields on `query()`: `ClaudeAgentOptions` in Python, `Options` in TypeScript. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

| Name | What it does | Python | TypeScript | Use it when |
|---|---|---|---|---|
| **Continue** | Finds the most recent session in the current directory. No ID needed. | `continue_conversation=True` | `continue: true` | The app runs one conversation at a time. |
| **Resume** | Reopens one specific session by its ID. | `resume=session_id` | `resume: sessionId` | There are several sessions (for example one per user), or you want one that is not the most recent. |
| **Fork** | Makes a new session that starts with a copy of the original's history. The original stays unchanged. The fork gets its own ID. | `resume=<id>` plus `fork_session=True` | `resume` plus `forkSession: true` | You want to try a different direction without changing the original. |

Source: [sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [python reference](https://code.claude.com/docs/en/agent-sdk/python).

A fork branches the history, not the files. If a forked agent edits files, those edits are real and every session in the same directory sees them. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

### 3.6 When you need none of this

A one-shot task needs nothing extra. Within a single `query()` call the agent already takes as many turns as it needs. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

By default, each Python `query()` call creates a new session. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) So two `query()` calls in a row do not share history unless you use continue or resume.

For a chat with several turns inside ONE running process, Python has `ClaudeSDKClient`. It tracks the session ID internally. Each `client.query()` continues the same session, and `client.receive_response()` iterates the messages. It also supports interrupts, which `query()` does not. TypeScript has no equivalent client; there you pass `continue: true` on later `query()` calls. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

`ClaudeSDKClient` does not solve this lesson's problem. Our problem is the process ending and starting again.

### 3.7 How a run can end

In 6.1 you met the result subtypes. Here they tell you whether and how to recover. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| `subtype` | Meaning | Has `result`? |
|---|---|---|
| `success` | Finished normally. | Yes |
| `error_max_turns` | Hit the `max_turns` limit. | No |
| `error_max_budget_usd` | Hit the `max_budget_usd` limit. | No |
| `error_during_execution` | An error interrupted the loop, for example a cancelled request. | No |
| `error_max_structured_output_retries` | No valid structured output within the retry limit. | No |

Three facts matter for recovery.

1. Every subtype carries `session_id`, `total_cost_usd`, `usage` and `num_turns`. So you can resume and track cost even after an error. In Python `total_cost_usd`, `usage` and `model_usage` are optional, so check for `None`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
2. A single-shot `query()` that ends on an error result first yields that result message, THEN raises. From Python SDK 0.2.140 the raised error is a `ResultError`; before 0.2.140 it was a plain `Exception`. Its message starts `Claude Code returned an error result:`, followed by the CLI's own error report (for a turn limit, the agent-loop page gives `Reached maximum number of turns` as an example of the failure text, and the troubleshooting page documents the prefix `Claude Code returned an error result:`; the full line on your install is still unconfirmed, so record it in your notes.md row 10 in the lab). `ResultError.session_id` carries the session ID. You need `try` / `except` around the loop. Section 3.14 covers `ResultError` in full. ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting), section "Claude Code returned an error result"; [python reference](https://code.claude.com/docs/en/agent-sdk/python), section `ResultError`; [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
3. Connection or process failures yield no result message at all. If you only capture the ID from the result, it stays `None`. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

For `error_max_turns` and `error_max_budget_usd`, the documented recovery is: resume the session with a higher limit. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

### 3.8 State: what your own program must remember

**State**, in this lesson, means the small facts your program needs after a restart. The session file holds the conversation. But a restarted program starts with empty variables. It does not know which session ID was its own, or whether the task finished.

The docs give the recipe: capture the ID before shutdown, then pass it to `resume` after restart. Or use `continue_conversation=True` to pick up the most recent session. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

Where you keep the ID between runs is your design. **Content team's own advice, not from the docs:** write the ID to a small file such as `state.json` as soon as the init message arrives, not only at the result. A hard kill yields no result message, so an ID saved only at the end is lost exactly when you need it.

### 3.9 File checkpointing and rewind (added 2026-11, deepening)

A session does not restore files (3.2). **File checkpointing** is the separate feature that does. Three terms first.

- A **checkpoint** is a restore point. Each prompt that starts a turn is a checkpoint, and the UUID of that user message is the restore point's name. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))
- **Rewind** means putting files back to their content at a checkpoint. It deletes files Claude created and restores files Claude modified. It restores files on disk only. The conversation history is NOT rewound. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))
- **Tracked** changes are those made through the Write, Edit and NotebookEdit tools. The SDK backs a file up before the tool modifies it. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))

Three steps to use it. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

| Step | Python | TypeScript |
|---|---|---|
| 1. Turn it on | `enable_file_checkpointing=True` | `enableFileCheckpointing: true` |
| 2. Get the UUIDs into the stream | `extra_args={"replay-user-messages": None}` ("Required to get user message UUIDs in the stream"), then read `message.uuid` from each `UserMessage` | `extraArgs: { "replay-user-messages": null }` |
| 3. Rewind | `await client.rewind_files(checkpoint_id)` (signature `async def rewind_files(self, user_message_id: str) -> None`) | `query.rewindFiles(checkpointId)` |

Rules that trip people up:

- **Only user messages that start a turn are checkpoints.** User messages that carry tool results also have a UUID, but it is not a checkpoint. The docs' Python example filters with `message.tool_use_result is None and message.parent_tool_use_id is None`. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))
- **Rewinding after the stream has finished.** Resume the session with an empty prompt (`await client.query("")`), set `enable_file_checkpointing=True` on the resumed options too, and call `rewind_files()` from inside the response loop. If you call it after the loop ends you get `ProcessTransport is not ready for writing`, because the CLI connection closes when the loop completes. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))
- **Two error messages.** `No file checkpoint found for this message` means checkpointing was not enabled on the original session, the session was not completed, or the UUID was a tool-result message. `File rewinding is not enabled` means a resumed or CLI run had no checkpointing enabled. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))
- **CLI form.** `CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING=true claude -p --resume <session-id> --rewind-files <checkpoint-uuid>`. The flag is not in `claude --help`. On success it prints `Files rewound to state at message <checkpoint-uuid>`. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))
- **Checkpoints belong to the session that made them.** They cannot be combined with a `SessionStore`: the SDK throws at startup, because file backups go to local disk and are not mirrored. A fork made with the `fork_session()` helper does not include the original's checkpoints, so you cannot rewind it to a checkpoint captured before the fork. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

What checkpointing does NOT undo. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))

| Change | Undone by rewind? |
|---|---|
| Bash changes, for example `sed -i` | No, except in files the main conversation had already edited with Write or Edit |
| Subagent edits | Not tracked; a rewind reverts them only in files the main conversation had already edited with Write/Edit; use git for the rest (a foreground skill with `context: fork` is tracked) |
| Creating, moving or deleting a directory | No |
| Remote or network files | Not tracked |

A **subagent** (used in the table above) is a separate agent that the main agent starts for one subtask; the agent-loop page says it returns only its final response to the main agent. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

`RewindFilesResult.skippedLinks` counts paths a rewind skipped: a symlink, a hard link, another non-regular file, a parent directory that no longer resolves, or an unreadable backup. Skipping needs Claude Code v2.1.216 or later. Earlier versions wrote and deleted through links. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))

**Content team's advice, not from the docs:** use git as the real undo for everything in the table above. Use checkpointing for quick Write/Edit rewinds only. After a rewind, tell the agent in your next prompt that files were restored, because its conversation still remembers the old state.

### 3.10 Branching at an earlier point: `resume_session_at` and `fork_session()` (added 2026-11, deepening)

Resume and fork (3.5) start from the end of a session. Two more tools start from an earlier message.

- **`ClaudeAgentOptions.resume_session_at: str | None = None`.** "When resuming, load the conversation only up to and including the message with this UUID. Use with `resume`, and usually `fork_session`, to branch from an earlier point." It needs Python Agent SDK 0.2.137 or later. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- **`fork_session(session_id, directory=None, up_to_message_id=None, title=None) -> ForkSessionResult`.** This is a helper function, not an option. The result's `session_id` is the new session's UUID. Pass it as `resume` to continue the fork. `up_to_message_id` branches at a point. The docs show no other `ForkSessionResult` fields. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- Against a store, `fork_session` is not a byte copy: the store version (`fork_session_via_store()`) rewrites every `sessionId` and remaps message UUIDs. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

Remember: forks branch history, not files (3.5). The branch point changes what the agent remembers, not what is on disk.

### 3.11 Looking at sessions: helper functions and their types (added 2026-11, deepening)

Signatures, Python. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

- `list_sessions(directory=None, limit=None, offset=0, include_worktrees=True) -> list[SDKSessionInfo]` (synchronous)
- `get_session_messages(session_id, directory=None, limit=None, offset=0) -> list[SessionMessage]` (synchronous)
- `get_session_info(session_id, directory=None) -> SDKSessionInfo | None`
- `rename_session(session_id, title, directory=None) -> None`. Raises `ValueError` if `session_id` is not a valid UUID or `title` is empty. Raises `FileNotFoundError` if the session cannot be found.
- `tag_session(session_id, tag: str | None, directory=None) -> None`. Pass `None` to clear the tag.

There is no `delete_session` among the local-file functions in the reference. Deletion exists as `delete_session_via_store()` for stores. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

`SDKSessionInfo` fields: `session_id`, `summary` (display title), `last_modified` (milliseconds since the epoch), `file_size`, `custom_title`, `first_prompt`, `git_branch`, `cwd`, `tag`, `created_at`. The last seven can be `None`. `SessionMessage` fields: `type` ("user" or "assistant"), `uuid`, `session_id`, `message`, `parent_tool_use_id`, and `parent_agent_id` (0.2.140 and later). The `uuid` on a `SessionMessage` is what you would give to `resume_session_at` or `up_to_message_id`. (That last link between the two is our reading; the docs do not say it in one sentence.) ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

Mixing the SDK with the CLI: sessions created by `claude -p` or the Agent SDK are left out of the CLI session picker and out of `claude --continue`. You can still resume them by ID with `claude --resume <session-id>`. ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

### 3.12 `ClaudeSDKClient` in depth (added 2026-11, deepening)

3.6 gave the one-paragraph version. Here is the full picture. `query()` has no interrupts and creates a new session by default. `ClaudeSDKClient` reuses the same session and supports interrupts. Its methods. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

| Method | What it does |
|---|---|
| `connect(prompt=None)` | Starts the CLI connection. The `async with` form connects on entry. |
| `query(prompt, session_id="default")` | Sends a prompt. `session_id` is a per-client label for the stream; the docs read do not explain it further. |
| `receive_response()` | Yields messages until and including a `ResultMessage`. |
| `receive_messages()` | Yields messages without stopping at a result. |
| `interrupt()` | Sends an interrupt signal. Streaming mode only. |
| `rewind_files(user_message_id)` | Restores files (3.9). |
| `set_permission_mode(mode)`, `set_model(model=None)` | Change settings during a run. |
| `get_mcp_status()`, `get_context_usage()`, `reconnect_mcp_server(name)`, `toggle_mcp_server(name, enabled)`, `stop_task(task_id)`, `get_server_info()` | Inspect or control the running agent. |
| `disconnect()` | Closes the connection. |

**Streaming mode** (the table says `interrupt()` works there only): in this lesson it means the connection that `ClaudeSDKClient` keeps open between prompts, so you can send input and read messages while a turn runs. A single `query()` call is not this mode, which is why `query()` has no interrupts. (Our plain-words reading; the reference says only "only works in streaming mode" and that `query()` does not support interrupts.) ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

Two failure modes. Calling a method before `connect()` raises `CLIConnectionError` with `Not connected. Call connect() first.` And when iterating messages, "avoid using `break` to exit early as this can cause asyncio cleanup issues"; let the iteration finish or use flags. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting))

### 3.13 Interrupts, shutdown and what a crash leaves (added 2026-11, deepening)

**Interrupt.** `ClaudeSDKClient.interrupt()` stops the current turn. It "does not clear the message buffer". Messages already produced, including the interrupted turn's `ResultMessage`, stay in the stream. You must drain them with `receive_response()` before you read the answer to a new query. The interrupted `ResultMessage.terminal_reason` is `"aborted_streaming"` or `"aborted_tools"`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Term: hook.** A **hook** is a callback function that the SDK runs at a named point in the agent loop, for example before a tool runs (`PreToolUse`), after it fails (`PostToolUseFailure`), when the agent finishes (`Stop`) or before compaction (`PreCompact`). Hooks run in your application process, not inside the model's context window. You register one with `hooks={"EventName": [HookMatcher(hooks=[your_callback])]}`; `HookMatcher` is the wrapper object that holds the callback list. Hooks are taught in 6.2; this is all you need here. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

**Cancelling a tool.** Cancelling a running tool with `interrupt()` does NOT fire the `PostToolUseFailure` hook. The tool result carries the interruption message instead. (`PostToolUseFailure` input has `error: str` and an optional `is_interrupt: bool`.) ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**A hard kill.** What the docs promise is short. Sessions "are saved continuously to local transcript files as you work". And "a tool that was still running when the previous process ended, for example in a crash, doesn't get rerun when you resume." A background subagent, Bash command or workflow that ended with the old process shows in the resumed transcript as a note that it did not finish. Claude reads that note with your next prompt. Background Bash and monitor tasks are not restored. ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

**Not documented (we looked).** The pages read do not describe SIGTERM or SIGINT handling by the SDK. They do not say what bytes a hard-killed process leaves in the JSONL file. Do not assume either. Test it in the lab. ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

**Content team's advice, not from the docs: graceful shutdown.** On SIGTERM: set a flag, call `client.interrupt()`, drain with `receive_response()`, write `session_id` (and the last checkpoint UUID) to durable state, then `disconnect()`. Section 5.4 shows this. It composes documented calls only, so test it.

### 3.14 When the process dies: exceptions and how to pick up (added 2026-11, deepening)

| Failure | What Python raises | Notes |
|---|---|---|
| CLI process exits with an error | `ProcessError`, attributes `exit_code` and `stderr`. Text: `Command failed with exit code 1 (exit code: 1)` | The `Error output` line is fixed text. Pass a `stderr` callback in `ClaudeAgentOptions` to see real stderr. |
| CLI reported an error result first | `ResultError`, a subclass of `ProcessError` (0.2.140 and later). Attributes: `subtype`, `errors`, `result`, `api_error_status`, `terminal_reason`, `session_id`, `data` | Message starts `Claude Code returned an error result:`. |
| A message exceeds `max_buffer_size` (default 1,048,576) | `CLIJSONDecodeError` | Any change a tool already made stays in place. |

TypeScript throws a plain `Error`: `Claude Code process exited with code 1. stderr: ...` or `Claude Code process terminated by signal <name>`. ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

Put `except ResultError` before `except ProcessError`, because the first is a subclass of the second. To triage a `ResultError`, the docs give an order: check `data["stop_reason"]` first, then `terminal_reason`, then `subtype`. `ResultError.session_id` gives you the ID to resume from. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Do not read subtype alone.** A `ResultError` can carry `subtype` `"success"`. The Python reference says a failed final request has subtype `"success"` with its cause in `terminal_reason` (for example `"api_error"`), and a declined response has `stop_reason` `"refusal"`, usually with subtype `"success"`. Only your own limits (`max_turns`, `max_budget_usd`) give an `error_*` subtype. So check `data["stop_reason"]` and `terminal_reason` before you save "done". If your `run.py` saves `status=subtype`, a failed run could be recorded as `"success"` and never resumed. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), section `ResultError`)

Pickup after `CLIJSONDecodeError`: first call `disconnect()` if you hold a `ClaudeSDKClient`. The client receives no more messages after this error, but "Claude Code keeps running and can still make changes". Then start a new `query()` or `ClaudeSDKClient` with a larger `max_buffer_size` and set `resume` to the `session_id` from the init `SystemMessage` `data`. In a multi-user app, keep each user's own ID and resume with that one. Use `continue_conversation=True` only for an app that runs one conversation at a time and did not keep the ID. ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting))

### 3.15 Resume is not execution resume: idempotency and durable execution (added 2026-11, deepening)

A vendor (Diagrid) states it this way: "The SDK persists the conversation, but not the position inside the current agent loop." and "Resuming a session picks up the thread; it doesn't pick up execution." Its example failure is a SIGTERM during three parallel subagents, after which, on restart, the shell-command subagent never finishes and only one of the three parallel branches appears in the transcript (vendor example). This is a vendor page, not Anthropic documentation. ([Diagrid](https://www.diagrid.io/learn/claude-agent-sdk-durable-execution))

Put the official facts next to it. The filesystem is not restored (3.2). A tool still running at the crash is not re-run (3.13). A result that was never written to the transcript is simply absent. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [sessions CLI doc](https://code.claude.com/docs/en/sessions)) So after a crash the agent may believe a side effect did not happen when it did, or the reverse.

**Idempotent** means doing the same action twice has the same effect as doing it once. The official docs on the pages read say nothing about idempotency of side-effecting tools on resume. It is your application's job. **Content team's advice, not from the docs:** record each side-effecting action in your own store (key = `tool_use_id` or a business key) before and after executing it, make the tool check that record, and tell the resumed agent which actions are recorded as done. A "started" record with no "done" record means "unknown: check the outside world". Section 5.5 shows a ledger.

**Durable execution** means a workflow engine that records each step, so a crashed run continues from the last finished step. The Diagrid fix is a Dapr workflow wrapper (`DaprWorkflowAgentRunner`, installed with `pip install "diagrid[claude_agents]"`) that checkpoints each LLM call and tool invocation. The official docs on the pages read name no durable-execution engine for the Agent SDK. A web search on 2026-11-27 found no official Temporal plugin (search listing only; no Temporal page was opened). So treat Temporal, Dapr and other engines as **unverified options**. **Content team's advice:** an engine is worth its complexity only when a run has costly or non-repeatable side effects. For read-only analysis, session resume plus a checklist is enough.

### 3.16 Compaction and resume (added 2026-11, deepening)

Compaction (section 6) replaces older turns with a summary. What does a resumed session load? "Claude continues with the last compaction's summary, the messages that compaction left unsummarized, and every message since. The messages that the last compaction summarized aren't loaded again." ([sessions CLI doc](https://code.claude.com/docs/en/sessions)) The store doc agrees: after auto-compaction, `getSessionMessages` returns the post-compaction chain. Its example store with 503 raw entries returns 18 messages. Call `store.load(key)` for the full raw history. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

So the full transcript is still in the file, but the agent no longer sees it. To keep a copy of the full transcript, use the `PreCompact` hook. It exists in both SDKs. Its Python input has `trigger` ("manual" or "auto"), `custom_instructions`, and the base fields `session_id`, `transcript_path`, `cwd`. `transcript_path` is the path to the session transcript file, so the callback can copy it before summarising. `PostCompact` (log the generated summary), `SessionStart` and `SessionEnd` are TypeScript only. `Stop` is in both. ([hooks](https://code.claude.com/docs/en/agent-sdk/hooks), [python reference](https://code.claude.com/docs/en/agent-sdk/python)) Hook callbacks are `async def hook(input_data, tool_use_id, context)`, registered as `hooks={"PreCompact": [HookMatcher(hooks=[my_callback])]}`. Return `{}` for "no decision". The default hook timeout is 600 seconds for most events and 30 for `UserPromptSubmit`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks)) Section 5.6 shows a sample.

### 3.17 Two processes, one session; retention (added 2026-11, deepening)

- **Concurrent resume.** Two processes resuming the same session at once both write to one transcript, and "messages from one of them can be missing" on a later resume. Add `fork_session=True` (CLI: `--fork-session`) to each to keep both (`fork_session=True` is our SDK mapping of the CLI flag the page names). ([sessions CLI doc](https://code.claude.com/docs/en/sessions))
- **Retention.** Local transcripts have a 30-day default sweep, changed by `cleanupPeriodDays` in settings.json. `CLAUDE_CODE_TRANSCRIPT_LOCAL_GC` limits growth of a `-p` or SDK session's transcript file. `CLAUDE_CODE_SKIP_PROMPT_HISTORY` suppresses writes. `--no-session-persistence` (with `claude -p`) suppresses writes for one run. A cwd name over 200 characters is truncated with a hash appended. A session older than the sweep may not be there to resume. (Our inference from the sweep; the docs do not say it in that sentence.) ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant P as Your program
    participant S as state.json (yours)
    participant K as Agent SDK
    participant F as Session file (~/.claude/projects/.../<id>.jsonl)

    Note over P: RUN 1
    P->>S: read (no file yet)
    P->>K: query(prompt=TASK, max_turns=3)
    K->>F: write history as the agent works
    K-->>P: SystemMessage (init) with session ID
    P->>S: save ID, status "running"
    K-->>P: ResultMessage subtype = error_max_turns
    P->>S: save ID, status "error_max_turns"
    K-->>P: raises ResultError "Claude Code returned an error result: ..."
    Note over P: process ends

    Note over P: RUN 2 (after restart)
    P->>S: read ID and status
    P->>K: query(prompt="check files, then finish", resume=ID, higher limit)
    K->>F: load history, then keep writing
    K-->>P: ResultMessage subtype = success
    P->>S: save ID, status "success"
```

There are two stores. Keep them apart in your mind.

```text
Session file  (written by the SDK)    the conversation: prompt, tool calls, results, responses
state.json    (written by your code)  which session is mine, and how the last run ended
Project files (edited by the agent)   NOT saved or restored by either of the above
```

### Step by step

1. **Run 1 starts.** Your program looks for `state.json`. There is none, so this is a fresh task.
2. **You call `query()`** with the task and a low `max_turns`. A new session is created by default. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
3. **The SDK writes the session to disk automatically** as the agent works, in the file described in 3.4. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
4. **The init `SystemMessage` arrives** with the session ID inside `data` (Python). ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) Your code saves the ID with status "running". (Saving it this early is the content team's advice.)
5. **The agent works until the limit.** The run ends with a `ResultMessage` whose subtype is `error_max_turns`. It has no `result` field, but it has `session_id`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
6. **Your code saves the ID and the subtype.**
7. **`query()` raises an error** after yielding that result. Your `except` catches it, so the program ends cleanly. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
8. **Run 2 starts.** Your program reads `state.json` and finds an ID and a status that is not `success`.
9. **You call `query()` with `resume=<that ID>`** and a higher limit. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
10. **The SDK looks up the session file.** It must exist on the current machine. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
11. **The agent continues with its earlier history.** Your new prompt is the next message in that conversation, as in the docs' resume example ("Now implement the refactoring you suggested"). ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
12. **The run ends with `success`.** Your code saves that, so a third start does nothing.

### What decides which path you take

| How run 1 ended | What you have | What to do |
|---|---|---|
| `success` | ID and `result` | Nothing. Do not rerun. |
| `error_max_turns` or `error_max_budget_usd` | ID on the result | Resume with a higher limit. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) |
| Any `ResultError`, even with subtype `success` | A `ResultError` can carry subtype `"success"`; check `data["stop_reason"]` and `terminal_reason` first (3.14). ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) | Do not treat subtype alone as "done". |
| `error_during_execution` | ID on the result. After a session crash the cost fields may be zeroed and `stop_reason` is `null`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) | Try to resume. The docs pages in the brief do not promise it works in every case. |
| Connection or process failure, or a hard kill | No result message. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) Only an ID you saved early, or `continue_conversation=True`. | Try to resume. See the warning below. |

**Partly documented (updated 2026-11, deepening):** a tool that was still running when the process ended is not re-run on resume, and an unfinished background task shows in the resumed transcript as a note that it did not finish (3.13). ([sessions CLI doc](https://code.claude.com/docs/en/sessions)) **Still not documented:** what bytes a killed process leaves in the session file, and exactly how the agent behaves when a kill lands mid tool call. You will test this in the lab. Do not assume it either way.

### Inside: the subprocess model (added 2026-11, deepening)

`query()` spawns a separate `claude` CLI process and talks to it over stdio. That subprocess owns the shell, the working directory and the JSONL transcripts. One agent session is one subprocess, so N concurrent sessions are N subprocesses. By default they all inherit the app's working directory, so pass a distinct `cwd` per session. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) This explains the crash facts above. Your Python program and the subprocess are two processes. The transcript is written by the subprocess.

Resume from a store works like this. The SDK `load`s the transcript before it spawns the subprocess, writes it into a temporary config directory, and runs the subprocess with `CLAUDE_CONFIG_DIR` pointing there. At run end it deletes that directory. If the store has nothing for the key: `resume` passes the ID through to a local resume, TypeScript `continue: true` starts fresh, and Python `continue_conversation=True` continues the newest local session. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

### Memory-aid: what each recovery tool restores (added 2026-11, deepening)

| Tool | Conversation | Files on disk | Loop position (which tool call was next) |
|---|---|---|---|
| `resume` | Yes (compacted history if compaction ran) | No | No |
| `rewind_files` | No | Write/Edit/NotebookEdit changes only | No |
| Git | No | Yes, everything committed | No |
| Durable-execution wrapper (vendor) | Via the SDK | No | Yes, per the vendor | 

The last row is the vendor's claim, not an Anthropic fact. ([Diagrid](https://www.diagrid.io/learn/claude-agent-sdk-durable-execution))

### Resume lookup rules

- **Same machine only.** The session file must exist on the machine that resumes. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- **Directory.** From Claude Code v2.1.223, the lookup searches beyond the current project directory for the ID. Before that version it was scoped to the current project directory and its git worktrees, and SDK versions that bundle an older CLI still behave that way. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) The safe habit is to resume from the same working directory as the original run.
- **Cross-project lookup and hand-copied duplicates.** The lookup first searches the current project directory and its git worktrees, then every other project on the machine. The cross-project search resolves the ID only when exactly one other project holds a transcript with messages for it. A hand-copied duplicate therefore makes Claude Code report not-found, with the text `No conversation found with session ID: <session-id>`, rather than resume an arbitrary copy. This matters for option 2 in section 6 (copy the `.jsonl` to a new host): copy it into the one project directory you will resume from, and do not leave a second copy in another project. (The last sentence is our reading of the rule.) ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

---

## 5. Small working example

One script, `run.py`. Run it once and it stops early on purpose. Run the same script again and it continues.

The task edits a file called `utils.py` in the working directory. The lab gives you that file.

### `run.py` (learning prototype)

```python
import asyncio, json, pathlib
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage

STATE = pathlib.Path("state.json")
TASK = "Add a docstring to every function in utils.py, one function at a time."
RESUME_PROMPT = ("You were stopped part-way through the task. Check the current "
                 "state of the files first. Then finish. Do not redo finished work.")

def save(session_id, status):
    STATE.write_text(json.dumps({"session_id": session_id, "status": status}))

async def main():
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    if state.get("status") == "success":
        print("Task already finished.")
        return
    old_id = state.get("session_id")
    extra = {"resume": old_id} if old_id else {}
    options = ClaudeAgentOptions(
        model="claude-sonnet-5-5",
        allowed_tools=["Read", "Edit", "Glob", "Grep"],
        max_turns=20 if old_id else 3,
        max_budget_usd=0.50,
        **extra,
    )
    sid = None
    try:
        async for message in query(prompt=RESUME_PROMPT if old_id else TASK, options=options):
            if sid is None and isinstance(message, SystemMessage):
                sid = message.data.get("session_id")
                if sid: save(sid, "running")
            if isinstance(message, ResultMessage):
                sid = message.session_id
                save(sid, message.subtype)
                if message.subtype == "success":
                    print(message.result)
    except Exception as error:
        print(f"Session ended with an error: {error}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' "capture the session ID" and "resume by ID" examples. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) What we kept: the `try` / `except` around the loop, the `isinstance(message, ResultMessage)` check, reading `message.session_id`, checking `subtype == "success"` before `message.result`, and `resume=session_id`. What we added: `state.json` and the `save` function, the early capture from `SystemMessage`, joining the two examples into one script, the task and resume prompts, `model`, `max_turns` and `max_budget_usd`.

**What each important part does**

- `STATE` and `save` are your program's own state. They are not an SDK feature. They store two things: which session is yours, and how the last run ended.
- `state = json.loads(...) if STATE.exists() else {}` is the restart check. No file means a fresh task.
- `if state.get("status") == "success": return` stops a finished task from being run, and paid for, again.
- `extra = {"resume": old_id} if old_id else {}` adds the `resume` option only when there is an ID. With `resume`, `query()` reopens that specific session. Without it, `query()` creates a new session. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `model="claude-sonnet-5-5"` names the model. The `model` option accepts a model alias or full model name. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `allowed_tools=[...]` pre-approves the tools the task needs, as you learned in 6.1. The docs' resume example passes `allowed_tools` again on the resumed call, and so does this script. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- `max_turns=20 if old_id else 3` does two jobs. On the first run, 3 turns forces an early stop so you can practise recovery. On a resumed run the limit is higher, which is the documented way to recover from `error_max_turns`. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- `max_budget_usd=0.50` is a money cap. Spend can pass this value, so leave headroom. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The figure 0.50 is an illustration, not a measured cost. The Python reference adds that the budget "counts only the call's own spend; totals restored from a resumed session don't count", so on a resumed run `max_budget_usd=0.50` limits the new call, not the sum of both runs. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- The `SystemMessage` branch is the early capture. In Python the ID is nested inside `SystemMessage.data`. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) `sid is None` makes this run only until an ID is found, so a later system message cannot overwrite the final status. **Unverified detail:** the brief says the ID is "nested inside `SystemMessage.data`" but does not give the exact key or confirm that `data` is a dictionary. `data.get("session_id")` is our reading. Print `message.data` in the lab and correct the line if needed.
- The `ResultMessage` branch saves the ID and the subtype. This works for error results too, because `session_id` is on every result. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- `if message.subtype == "success"` comes before `message.result`, because `result` exists only on `success`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- There is no `break` after the result. The docs say to iterate the stream to completion, because a few trailing system events can arrive after `ResultMessage`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `except Exception` catches the error that `query()` raises after an error result. By then the loop has already saved the ID. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- `RESUME_PROMPT` tells the agent to check the files before continuing. The session does not restore files (3.2), so the agent's memory of what it did may not match the disk. Telling it to check is the content team's advice.

**What you should see**

- Run 1: a line that starts with `Session ended with an error: Claude Code returned an error result:`, followed by the CLI's report (for example a turn-limit message). The prefix is the `ResultError` message form from Python SDK 0.2.140 on; the agent-loop page gives `Reached maximum number of turns` as an example of the failure text, but the full line on your install is unconfirmed, so copy it into your notes.md row 10. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting), [python reference](https://code.claude.com/docs/en/agent-sdk/python)) `state.json` holds an ID and `error_max_turns`.
- Run 2: the final answer is printed. `state.json` holds the same kind of record with `success`.
- Run 3: `Task already finished.`

If run 1 finishes inside 3 turns, the task was too small to interrupt. Lower `max_turns` or use a bigger file. The lab handles this.

**What this prototype does not do**

- It has no fallback when the resume itself fails, for example when the session file is missing. A failure of that kind may yield no result message. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) A fuller program would then start a fresh session and pass in what it knows.
- A run that ends on a refusal or a failed final request can still have subtype `"success"`; this script saves it as done and the next start prints `Task already finished.` Check `stop_reason` and `terminal_reason` (3.14) before saving `"success"`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), section `ResultError`)
- It does not keep a checklist of finished steps (see section 6).
- It handles one task and one session. It is not safe for several users.
- `state.json` is written in one step with no protection against a crash during the write.

### Fork, for comparison (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

This is a fragment from the docs' fork example, not a full script. It must sit inside an `async` function, and `session_id` must already hold a captured ID. Source: [sessions](https://code.claude.com/docs/en/agent-sdk/sessions)

- `resume=session_id` plus `fork_session=True` means: copy that session's history into a new session, and continue in the copy. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `forked_id` is a different ID from `session_id`. The original is unchanged, so you can still resume it. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

### 5.2 Checkpoint, then rewind after the stream ends (added 2026-11, deepening) (learning prototype)

```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, UserMessage, ResultMessage

async def main():
    options = ClaudeAgentOptions(
        enable_file_checkpointing=True,
        permission_mode="acceptEdits",
        extra_args={"replay-user-messages": None},  # needed to see checkpoint UUIDs
    )
    checkpoint_id = session_id = None
    async with ClaudeSDKClient(options) as client:
        await client.query("Refactor the authentication module")
        async for message in client.receive_response():
            if isinstance(message, UserMessage) and message.uuid and not checkpoint_id:
                checkpoint_id = message.uuid
            if isinstance(message, ResultMessage) and not session_id:
                session_id = message.session_id

    if checkpoint_id and session_id:
        rewound = False
        async with ClaudeSDKClient(
            ClaudeAgentOptions(enable_file_checkpointing=True, resume=session_id)
        ) as client:
            await client.query("")  # empty prompt opens the connection
            async for message in client.receive_response():
                if not rewound:  # rewind from INSIDE the loop
                    await client.rewind_files(checkpoint_id)
                    rewound = True
        print(f"Rewound to checkpoint: {checkpoint_id}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' checkpointing example. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing)) One change: the docs example uses `break` after the first message. We use a flag, because the Python reference warns that breaking out early can cause asyncio cleanup issues. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) **Untested change:** no page read says that a resumed client with an empty prompt yields a `ResultMessage`, so the flag version relies on that stream ending by itself. It could hang. In the lab, wrap the second loop in `asyncio.timeout(...)`, give the resumed options `max_turns` and `max_budget_usd`, and record in your notes: "did the empty-prompt stream end on its own?"

- `enable_file_checkpointing=True` must be set on BOTH the original and the resumed options. Otherwise you get `File rewinding is not enabled`.
- `extra_args={"replay-user-messages": None}` is what makes `UserMessage` objects with UUIDs appear in the stream.
- The first `UserMessage` UUID is the checkpoint "before the first turn". With a multi-prompt session, pick the UUID of the turn you want to return to. Messages that carry tool results are not checkpoints (3.9).
- `rewind_files` runs inside the loop. After the loop it would raise `ProcessTransport is not ready for writing`.
- The conversation is not rewound. Tell the agent next time that files were restored.

### 5.3 Interrupt, then drain (added 2026-11, deepening) (learning prototype)

```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, ResultMessage

async def interruptible_task():
    options = ClaudeAgentOptions(allowed_tools=["Bash"], permission_mode="acceptEdits")
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Count from 1 to 100 slowly, using the bash sleep command")
        await asyncio.sleep(2)
        await client.interrupt()
        # Drain the interrupted turn's messages, including its ResultMessage
        async for message in client.receive_response():
            if isinstance(message, ResultMessage):
                print(f"terminal_reason={message.terminal_reason!r}")
        await client.query("Just say hello instead")
        async for message in client.receive_response():
            if isinstance(message, ResultMessage) and message.subtype == "success":
                print(f"New result: {message.result}")

asyncio.run(interruptible_task())
```

Not run by the content team — you will run and verify it in the lab.

From the Python reference. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) Key point: `interrupt()` does not clear the buffer. If you skip the first `receive_response()` loop, the second loop would read the interrupted turn's leftover messages instead of the answer to "Just say hello instead".

### 5.4 Graceful shutdown on SIGTERM (added 2026-11, deepening) (learning prototype)

This is **our assembly** of the documented calls `interrupt()`, `receive_response()` and `disconnect()` (the `async with` does the disconnect). The docs do not describe signal handling. `add_signal_handler` is ordinary asyncio on Unix, not from the brief.

```python
import asyncio, json, signal, pathlib
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, ResultMessage

STATE = pathlib.Path("state.json")

async def consume(client, state):
    async for m in client.receive_response():
        if isinstance(m, ResultMessage):
            state.update(session_id=m.session_id, status=m.subtype,
                         terminal_reason=m.terminal_reason)

async def main(task):
    state, stop = {}, asyncio.Event()
    asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, stop.set)
    async with ClaudeSDKClient(ClaudeAgentOptions(max_turns=20, max_budget_usd=0.50)) as client:
        await client.query(task)
        consumer = asyncio.create_task(consume(client, state))
        waiter = asyncio.create_task(stop.wait())
        await asyncio.wait({consumer, waiter}, return_when=asyncio.FIRST_COMPLETED)
        waiter.cancel()
        if stop.is_set() and not consumer.done():
            await client.interrupt()  # then drain the interrupted turn
            await consumer
    STATE.write_text(json.dumps(state))

asyncio.run(main("Add a docstring to every function in utils.py"))
```

Not run by the content team — you will run and verify it in the lab.

- The signal handler only sets a flag. Real work happens in normal code.
- `asyncio.wait(..., FIRST_COMPLETED)` waits for either the agent to finish or the signal.
- After `interrupt()`, `await consumer` drains the stream, so the interrupted `ResultMessage` (with its `session_id`) is captured.
- State is written last, after the connection work. If the process is killed with SIGKILL none of this runs. Save the ID at init too (section 5 `run.py`).

### 5.5 An idempotency ledger for side-effecting tools (added 2026-11, deepening) (learning prototype)

**Our design, not from the docs.** Call it inside the tool that has the side effect.

```python
import json, pathlib

LEDGER = pathlib.Path("ledger.json")

def _read():
    return json.loads(LEDGER.read_text()) if LEDGER.exists() else {}

def run_once(key, action):
    """key: a business key such as 'refund:order-1042'."""
    ledger = _read()
    entry = ledger.get(key)
    if entry and entry["status"] == "done":
        return entry["result"]            # already done: do not repeat
    if entry and entry["status"] == "started":
        raise RuntimeError(f"{key}: started but not confirmed. Check the outside world first.")
    ledger[key] = {"status": "started"}
    LEDGER.write_text(json.dumps(ledger))
    result = action()
    ledger[key] = {"status": "done", "result": result}
    LEDGER.write_text(json.dumps(ledger))
    return result
```

Not run by the content team — you will run and verify it in the lab.

- `done` returns the saved result, so a resumed agent that repeats the call does no harm.
- `started` without `done` is the dangerous case: the crash landed between the action and the record. The code refuses and asks for a human or an outside check, because it cannot know.
- A JSON file is enough for a prototype. A real system needs an atomic store (a database), and it needs the lock that two processes would need.

### 5.6 Archive the transcript before compaction (added 2026-11, deepening) (learning prototype)

Assembled from documented parts: the field names (`transcript_path`, `trigger`, `session_id`) come from the Python reference and the registration shape from the hooks guide. It is not a copied docs sample. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [hooks](https://code.claude.com/docs/en/agent-sdk/hooks))

```python
import pathlib, shutil, time
from claude_agent_sdk import ClaudeAgentOptions, HookMatcher

ARCHIVE = pathlib.Path("transcript_archive")

async def archive_transcript(input_data, tool_use_id, context):
    src = pathlib.Path(input_data["transcript_path"])
    ARCHIVE.mkdir(exist_ok=True)
    name = f"{input_data['session_id']}-{input_data['trigger']}-{time.time_ns()}.jsonl"
    shutil.copy2(src, ARCHIVE / name)
    return {}  # no decision: let compaction go ahead

options = ClaudeAgentOptions(
    hooks={"PreCompact": [HookMatcher(hooks=[archive_transcript])]},
)
```

Not run by the content team — you will run and verify it in the lab.

The timestamp in the name stops a second compaction from overwriting the first copy. Transcripts hold file contents and tool output, so protect the archive folder (see section 6).

### 5.7 Hybrid pattern: resume with a shared store (added 2026-11, deepening) (learning prototype)

```python
from claude_agent_sdk import query, ClaudeAgentOptions, SessionStore
import asyncio

user_input: str = ...
session_id: str = ...              # looked up from your database by user
session_store: SessionStore = ...  # an object store, key-value store, database, or your own adapter

async def main():
    async for message in query(
        prompt=user_input,
        options=ClaudeAgentOptions(resume=session_id, session_store=session_store),
    ):
        ...

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

From the hosting guide. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) It cannot run as printed: the `...` placeholders must be filled, as in the docs. The container can be thrown away between requests, because the store holds the transcript.

---

## 6. Real-world use

**One session per user or per job**

A production service stores the session ID next to the thing it belongs to: a user, a ticket, a job. It then uses `resume` with that exact ID. Resume is required when there are multiple sessions. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) Content team's advice: prefer explicit `resume=<id>` over continue in anything multi-user or run from a shared directory. Continue picks the newest session in the directory, and that may not be yours.

**More than one machine**

Session files are local to the machine that made them. In CI, containers and serverless platforms, the restarted program often runs on a different machine. The docs give three options. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

1. Use a `session_store` (Python) / `sessionStore` (TypeScript) adapter that mirrors sessions to external storage.
2. Copy `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl` to the new host before calling `resume`. Beware of duplicates: a second hand-copied file in another project can give `No conversation found with session ID: <session-id>` (see "Resume lookup rules" in section 4).
3. Do not rely on resume. Save the results you need as application state and pass them into a fresh session's prompt. The docs call this "often more robust than shipping transcript files around".

**How a session store works (Emerging)**

- A store implements two required methods: `append(key, entries)` and `load(key)`, which returns `None` / `null` for an unknown key. Four more are optional: `list_sessions`, `list_session_summaries`, `delete`, `list_subkeys`. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- The key has a `project_key`, a `session_id` and an optional `subpath`. The project key encodes the working directory, so resume from a working directory that matches the original run's. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- It is a mirror. The SDK always writes locally first, then forwards each batch to `append()`. For a run resumed from the store, the local copy is deleted at the end of the run, so the store holds the only durable copy. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- Writes are best-effort. A failed `append()` is retried up to 2 more times. After that the SDK emits a system message with subtype `mirror_error`, drops the batch and continues. Production code watches for `mirror_error`. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- Retention is your job. The SDK never deletes from your store. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- The SDK ships `InMemorySessionStore` for development and testing. The S3, Redis and Postgres adapters are examples to copy from `examples/session_stores/` in the Python SDK repository, not published packages. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage)) The repository itself and the adapter source files were not opened by the content team; the descriptions below come from the session-storage doc.

**Session store adapters in depth (added 2026-11, deepening)**

- **Where the examples live.** TypeScript `examples/session-stores/{s3,redis,postgres}`, Python `examples/session_stores/{s3,redis,postgres}_session_store.py`. Each takes a pre-configured client. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Storage models.** S3: one part file per `append()`; `load()` lists, sorts and concatenates. Redis: one list per transcript plus a sorted index of sessions. Postgres: one row per entry, ordered by a key assigned on insert. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **What the optional methods buy you.** Without `list_sessions`, TypeScript `continue: true` throws. Without `list_subkeys`, only the main transcript is restored (subagent transcripts live at `subpath: "subagents/agent-<id>"`). Without `delete`, `deleteSession` is a no-op. Deleting the main key must cascade to subkeys and the summary entry. `load` must return entries deep-equal to what was appended, in order. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Duplicates.** Writes are retried, so a batch can arrive twice. Dedupe by `entry.uuid`. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Summary sidecar.** `list_session_summaries` is kept up to date by calling `fold_session_summary` on each batch inside `append`. Skip keys with a `subpath`, stamp `mtime` yourself, and serialise read-fold-write per session (transaction, compare-and-swap or lock), because concurrent appends race. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Test your adapter.** Python: `from claude_agent_sdk.testing import run_session_store_conformance`, called as `await run_session_store_conformance(MyRedisStore)`. It needs a zero-argument factory that returns an empty store each time, plus `pip install pytest` and `@pytest.mark.anyio`. TypeScript: copy `shared/conformance.ts`. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Store-backed helpers (Python).** `list_sessions_from_store()`, `get_session_info_from_store()`, `get_session_messages_from_store()`, `list_subagents_from_store()`, `get_subagent_messages_from_store()`, `rename_session_via_store()`, `tag_session_via_store()`, `delete_session_via_store()`, `fork_session_via_store()`. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Known trap.** On store-resume Python copies only credentials and `.claude.json` into the temporary directory. An `apiKeyHelper` in user `settings.json` therefore fails with `Not logged in`. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Not for memory files.** A store mirrors transcripts only. `CLAUDE.md` memory files and working-directory artifacts need a mounted volume or object-store sync. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**Hosting sessions in containers and serverless (added 2026-11, deepening)**

State on local disk is lost when a container restarts, scales down or moves node: session transcripts, `CLAUDE.md` memory files and working-directory artifacts. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) The hosting guide gives four patterns.

| Pattern | Idea | Session consequence |
|---|---|---|
| Ephemeral | A container per task; a one-shot entrypoint reads `TASK_PROMPT`. | Nothing to resume. Save results elsewhere. |
| Long-running | Persistent containers run many SDK processes (TypeScript `streamInput()`, `startup()`, `prewarm()`; Python `ClaudeSDKClient`). | Pin each session to one container with consistent hashing on `sessionId`. |
| Hybrid | Ephemeral containers hydrate from a `SessionStore` and persist back (sample 5.7). With many tenants, give each its own key prefix in the store. | "Shutting a container down without a `SessionStore` configured loses the transcript with it." |
| Multi-agent container | Own working directory per agent; isolate settings. | Keeps transcripts and files apart. |

Source for the table: [hosting](https://code.claude.com/docs/en/agent-sdk/hosting). **Serverless:** no dedicated serverless page was opened. The documented routes are the Hybrid pattern with a `SessionStore`, the file-copy route, or not relying on resume. The hosting page points to a cookbook with deployable code for Docker, Modal and Kubernetes; the cookbook was not opened. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

Sizing and limits from the same page:

- "1 GiB RAM, 5 GiB disk, and 1 CPU per agent is a reasonable starting point". Formula: agents per host = (host RAM - overhead) / (per-session RAM ceiling). Measure peak RSS under real tool load. Memory grows with session length. Container cost is about $0.05 per hour at the minimum, and tokens typically dominate.
- No top-level session timeout (use `max_turns`). Memory growth over long sessions (cap length or recycle subprocesses). Large parallel-subagent fan-outs can hit rate limits. No per-subagent wall-clock deadline (`maxTurns` in `AgentDefinition`; `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is a stall watchdog, not a total deadline).
- Observability: set `CLAUDE_CODE_ENABLE_TELEMETRY=1` and `OTEL_*` variables at container level. `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` is needed only for traces.

Source: [hosting](https://code.claude.com/docs/en/agent-sdk/hosting).

**One session directory per tenant (added 2026-11, deepening)**

The documented isolation recipe, for a service with many tenants: a `cwd` per tenant on every call, `setting_sources=[]`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`, a per-tenant `CLAUDE_CONFIG_DIR`, and per-tenant egress rules at the proxy. Optional: `CLAUDE_CODE_PROJECT_DIR_NAME`, to be used only when each config directory serves one working directory and you do not pass a `SessionStore` (conditions from the hosting page; 1 to 64 letters, digits, hyphens or underscores; needs `CLAUDE_CONFIG_DIR` set; read from the shell environment at startup; TypeScript v0.3.234+, Python v0.2.140+). The SDK `env` option is fine for it, because that option sets the subprocess environment (hosting page shows it "in `env`"). What does not work is an `env` block in a settings.json file (CLI sessions page). Also, if you pass a `SessionStore`, give each tenant its own storage location, such as a separate key prefix in your adapter (hosting page). In TypeScript `env` replaces the subprocess environment, so spread `...process.env`. In Python `env` is merged on top. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [sessions CLI doc](https://code.claude.com/docs/en/sessions))

```python
options = ClaudeAgentOptions(
    cwd=f"/srv/tenants/{tenant_id}/work",
    setting_sources=[],
    resume=session_ids.get(tenant_id),          # your own tenant -> session table
    env={"CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
         "CLAUDE_CONFIG_DIR": f"/srv/tenants/{tenant_id}/claude"},
)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype, assembled from the recipe above (not a docs sample). **Content team's advice:** keep your own tenant-to-session-ID table, and never let a tenant supply a session ID you have not mapped to them. Resume by ID finds sessions beyond the current project directory (from Claude Code v2.1.223), so an unmapped ID could reach another tenant's session if the files share a machine and config directory.

**Long sessions**

A long resumed session can fill the context window. The SDK then compacts it: older turns become a summary, marked by a `SystemMessage` with subtype `compact_boundary`. Specific instructions from early in the conversation may not be preserved. Put rules that must persist in CLAUDE.md. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Housekeeping**

- Helper functions list and inspect sessions: `list_sessions()`, `get_session_messages()`, `get_session_info()`, `rename_session()`, `tag_session()`. In Python `list_sessions` and `get_session_messages` are synchronous. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- The `Stop` hook runs when the agent finishes. The docs list "save session state" as one of its common uses. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Hooks are covered in 6.2.
- Cost is tracked per run from `total_cost_usd` on the result, which is present even on errors. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**Content team's own advice, not from the docs**

- Keep an app-level checklist of task steps next to the session ID. On resume, tell the agent what is done. Do not rely on the model's memory of progress alone.
- Treat transcripts as sensitive. They contain file contents and tool output. Do not commit files from `~/.claude/projects`, and do not copy them to shared storage without thought.
- Set `max_turns` and `max_budget_usd` on every run, so a loop that keeps resuming cannot run up cost.
- Test a restart for real: kill the script mid-task, rerun it, and check the agent does not repeat finished edits.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Files are not restored.** A session is conversation only. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- **Same machine only**, unless you add a store or copy the file. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- **No ID after some failures.** Connection or process failures yield no result message. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- **Compaction loses detail** in long sessions. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **Store writes can be dropped** after three failed attempts. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **A store cannot be combined with file checkpointing** (`enable_file_checkpointing`) or with TypeScript `persistSession: false`. The SDK throws at startup. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))
- **Undocumented:** whether turn counts carry over when you resume after a limit error, and what a killed process leaves in the session file. Test both and write down what you find. (The money cap is documented, unlike the turn count: `max_budget_usd` ignores totals restored from a resumed session. See section 5.)
- **Resume does not restore the loop position** (added 2026-11, deepening). A running tool is not re-run, and a result never written to the transcript is absent (3.13, 3.15).
- **Rewind has gaps** (added 2026-11, deepening): Bash edits, subagent edits, directory operations and remote files are not undone (3.9). The conversation is not rewound.
- **Compaction hides old turns from a resumed agent** (added 2026-11, deepening) (3.16).
- **Two processes on one session lose messages** unless each forks (3.17).
- **Hosting limits** (added 2026-11, deepening): no top-level session timeout, memory growth in long sessions, no per-subagent wall-clock deadline (section 6).
- **Local transcripts expire** after a 30-day default sweep (3.17).
- **Idempotency and durable execution have no official answer** in the pages read (3.15).

**Alternatives added 2026-11, deepening**

| Approach | Good for | Trade-off | Maturity |
|---|---|---|---|
| File checkpointing and `rewind_files` | Quick undo of Write/Edit changes | Not Bash, subagents or directories; cannot combine with a store | Emerging |
| Git | Undo of anything committed | You must commit; it knows nothing about the conversation | Established |
| `resume_session_at` plus `fork_session` | Branch from an earlier message | Files are shared; Python 0.2.137+ | Emerging |
| Own idempotency ledger (5.5) | Safe repeats of side effects | Your code; needs an atomic store in production | Our advice |
| Durable-execution wrapper (Dapr via Diagrid) | Resuming the loop position | Vendor page only; extra infrastructure; other engines unverified | Experimental |

Sources: [file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing), [python reference](https://code.claude.com/docs/en/agent-sdk/python), [Diagrid](https://www.diagrid.io/learn/claude-agent-sdk-durable-execution). The maturity labels are ours.

**When not to use a durable-execution engine:** read-only analysis tasks. Session resume plus a checklist is enough. **When not to use a store:** if you only ever resume on the same machine, local files are simpler (no best-effort mirror, no retention job).

**Alternatives**

| Approach | Good for | Trade-off | Maturity |
|---|---|---|---|
| Continue (`continue_conversation=True`) | One conversation at a time; no ID to store. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | Picks the most recent session in the directory, whichever it is. | Established |
| Resume by ID | Many sessions; exact control. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | You must store the ID yourself. | Established |
| Fork | Trying a second approach from the same starting point. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | File edits are still shared with the original. | Established |
| `ClaudeSDKClient` | Multi-turn chat in one process (Python). ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | Does not by itself survive a process restart. | Established |
| `SessionStore` adapter | Resume across hosts. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage)) | Best-effort writes; you own retention; adapters are copy-in examples. | Emerging |
| Fresh session plus your own application state | Any host; no transcript to move. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) | You must decide what to save and write it into the new prompt. The agent loses the detailed history. | Established |

**When not to use resume**

- **One-shot tasks.** A single `query()` call already takes as many turns as it needs. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))
- **Runs that should leave nothing behind.** In TypeScript, `persistSession: false` keeps the session only in memory. Python has no such option; set `CLAUDE_CODE_SKIP_PROMPT_HISTORY` in the `env` option to suppress transcript writes. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) A run like this cannot be resumed later.
- **Work that moves between machines with no shared storage.** Saving results as application state and starting fresh is often more robust. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

---

## 8. Common mistakes

**1. Expecting resume to undo or restore file edits**

- *How to spot it:* after a resume, the agent repeats an edit, or acts on a file as it remembers it rather than as it is.
- *How to fix it:* remember that a session holds the conversation, not the filesystem. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) Tell the resumed agent to check the current files first (content team's advice).

**2. Capturing the ID only when the run succeeds**

- *How to spot it:* `session_id = message.session_id` sits inside `if message.subtype == "success":`. After a limit error the ID is `None`.
- *How to fix it:* read `session_id` from every `ResultMessage`. It is present on success and on error. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

**3. No `try` / `except` around the `query()` loop**

- *How to spot it:* the program crashes with a traceback whose message starts `Claude Code returned an error result:` (a `ResultError` from Python SDK 0.2.140; a plain `Exception` before) and never reaches the line that saves the ID.
- *How to fix it:* wrap the loop. A single-shot `query()` yields the error result and then raises. Save the ID inside the loop, where the result arrives. `ResultError.session_id` also carries it (3.14). ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting), [python reference](https://code.claude.com/docs/en/agent-sdk/python), [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**4. Keeping the ID only in a variable**

- *How to spot it:* after a restart the program starts a brand-new session and the agent begins the task again.
- *How to fix it:* write the ID somewhere that survives the process, then pass it to `resume` after restart. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) Saving it at the init message as well is the content team's advice.

**5. Reading `result` without checking `subtype`**

- *How to spot it:* an error or an empty value on the line that reads `message.result`, on runs that hit a limit.
- *How to fix it:* check `subtype == "success"` first. `result` exists only on `success`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**6. Using continue where several sessions exist**

- *How to spot it:* the agent answers with history from a different task or user.
- *How to fix it:* continue finds the most recent session in the current directory. With multiple sessions, use `resume` with the specific ID. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

**7. Resuming on a different machine or from a different directory**

- *How to spot it:* the resume fails, although the ID is correct. The program is running in a new container, or from another folder with an SDK that bundles an older CLI.
- *How to fix it:* the session file must exist on the current machine. Use a session store, copy the `.jsonl` file, or start fresh with saved application state. Resume from the original working directory. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions))

**8. Resuming after a limit error with the same limit**

- *How to spot it:* every resumed run ends with the same `error_max_turns` or `error_max_budget_usd`.
- *How to fix it:* resume with a higher limit. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) Whether turn counts carry over is not documented, so measure it.

**9. Rerunning a task that already finished**

- *How to spot it:* every start of the program costs money, even when nothing is left to do.
- *How to fix it:* store the last subtype with the ID and stop early when it is `success`. This is the content team's design, shown in section 5.

**10. Forking and expecting separate files**

- *How to spot it:* edits made in the fork appear when you return to the original session.
- *How to fix it:* a fork branches history, not files. Run the fork in a separate copy of the directory if the edits must stay apart, or do not let the fork edit. ([sessions](https://code.claude.com/docs/en/agent-sdk/sessions)) (The separate-copy suggestion is the content team's.)

**11. Breaking out of the loop at the result**

- *How to spot it:* a `break` directly after the `ResultMessage` branch.
- *How to fix it:* iterate the stream to completion. A few trailing system events can arrive after the result. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**12. Relying on early instructions in a very long session**

- *How to spot it:* after many turns the agent stops following a rule you gave at the start. The stream showed a `compact_boundary` system message.
- *How to fix it:* put persistent rules in CLAUDE.md. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**13. Calling `rewind_files()` after the loop (added 2026-11, deepening)**

- *How to spot it:* `ProcessTransport is not ready for writing`.
- *How to fix it:* resume with an empty prompt, enable checkpointing on the resumed options, and call `rewind_files()` inside the response loop. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))

**14. Using a tool-result UUID as a checkpoint (added 2026-11, deepening)**

- *How to spot it:* `No file checkpoint found for this message`. Other causes of the same message: checkpointing was off on the original session, or the session did not complete.
- *How to fix it:* collect UUIDs only from user messages that start a turn (`tool_use_result is None` and `parent_tool_use_id is None`), and pass `replay-user-messages`. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))

**15. Expecting rewind to undo Bash or subagent edits (added 2026-11, deepening)**

- *How to spot it:* a file changed by `sed -i` or by a subagent is still changed after rewind.
- *How to fix it:* commit to git before risky runs. Checkpointing covers Write, Edit and NotebookEdit only. ([file-checkpointing](https://code.claude.com/docs/en/agent-sdk/file-checkpointing))

**16. Not draining after `interrupt()` (added 2026-11, deepening)**

- *How to spot it:* the answer to your new query is the old interrupted turn's messages, or you see `terminal_reason` of `aborted_streaming` when you expected a result.
- *How to fix it:* loop over `receive_response()` after `interrupt()` before you send the next query. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**17. `break` out of a Python message loop (added 2026-11, deepening)**

- *How to spot it:* asyncio cleanup warnings or errors at shutdown.
- *How to fix it:* let the loop finish, or use a flag as in sample 5.2. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**18. `except ProcessError` before `except ResultError` (added 2026-11, deepening)**

- *How to spot it:* your error result handling never runs, though the CLI reported an error result.
- *How to fix it:* `ResultError` is a subclass, so list it first, then read `session_id`, `subtype` and `terminal_reason` from it. ([troubleshooting](https://code.claude.com/docs/en/agent-sdk/troubleshooting), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

**19. Assuming a resumed agent repeats a lost tool call correctly (added 2026-11, deepening)**

- *How to spot it:* a side effect (email, payment, file move) happens twice, or never, after a crash.
- *How to fix it:* a running tool is not re-run, and its result may be missing. Use a ledger (5.5), tell the agent what is recorded as done, and check the outside world for `started` entries. The ledger is our design. ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

**20. Two processes resuming one session (added 2026-11, deepening)**

- *How to spot it:* messages from one process are missing on a later resume.
- *How to fix it:* give each process `fork_session=True` (`fork_session=True` is our SDK mapping of the CLI flag the page names), or serialise access per session ID. ([sessions CLI doc](https://code.claude.com/docs/en/sessions))

**21. Throwing away the container without a store (added 2026-11, deepening)**

- *How to spot it:* after a redeploy every resume fails, though the IDs are in your database.
- *How to fix it:* use the Hybrid pattern with a `SessionStore`, mount a volume for `~/.claude/projects`, or save results as application state. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**22. Combining a store with checkpointing (added 2026-11, deepening)**

- *How to spot it:* the SDK throws at startup.
- *How to fix it:* choose one. Backups go to local disk and are not mirrored. ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

**23. Using `apiKeyHelper` with a Python store-resume (added 2026-11, deepening)**

- *How to spot it:* `Not logged in` on a run resumed from the store.
- *How to fix it:* only credentials and `.claude.json` are copied into the temporary directory. Provide credentials another way, such as the API key environment variable. (That fix is our suggestion; the docs state the cause.) ([session-storage](https://code.claude.com/docs/en/agent-sdk/session-storage))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your agent edited two of five files and then hit `error_max_turns`. You restart the program and resume. What exactly does the session give back to the agent, and what does it not give back? Where is the session kept, who wrote it, and what must your own program have saved for the resume to be possible?
2. Compare continue, resume and fork. For each, say what it needs from you, what it does to the original session, and one situation where it is the right choice. Then say what a fork does and does not separate.
3. Walk through the end of a run that hits its turn limit: which message arrives, what is and is not on it, and what `query()` does next. Then describe a failure where no session ID reaches your code at all, and one design choice that protects you against it.

(added 2026-11, deepening)

4. Your agent edited five files, and you want to go back to the state after its first turn. Describe the three steps to enable and use rewind, which UUIDs count as checkpoints, why `rewind_files()` must sit inside the loop, what rewind will not undo, and what you must tell the agent afterwards.
5. A service is killed with SIGTERM while an agent is calling a payment tool. Say what the docs promise about the tool call on resume, what they do not say, why "resume" is not the same as "resume execution", and how a ledger with `started` and `done` entries protects you. Say which part is official and which part is the team's design.
6. You run agents in containers that restart often, for many tenants. Explain the Hybrid pattern, what a `SessionStore` mirrors and what it does not, why checkpointing cannot be combined with it, how you would separate tenants, and what happens to a resumed session after compaction.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Work with sessions — https://code.claude.com/docs/en/agent-sdk/sessions
- How the agent loop works — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Persist sessions to external storage — https://code.claude.com/docs/en/agent-sdk/session-storage
- Python SDK reference — https://code.claude.com/docs/en/agent-sdk/python (first read 100,000 of 165,705 characters; read to about 165,000 on 2026-11-27, though the middle part was seen only through summarising fetches)
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart

Added 2026-11-27 (deepening), all from this topic's `resources.md`:

- Rewind file changes with checkpointing — https://code.claude.com/docs/en/agent-sdk/file-checkpointing
- Hosting the Agent SDK — https://code.claude.com/docs/en/agent-sdk/hosting
- Manage sessions (Claude Code CLI) — https://code.claude.com/docs/en/sessions
- Troubleshoot the Agent SDK — https://code.claude.com/docs/en/agent-sdk/troubleshooting
- Hooks guide — https://code.claude.com/docs/en/agent-sdk/hooks
- Durable execution for the SDK (Diagrid, a vendor page, not Anthropic documentation) — https://www.diagrid.io/learn/claude-agent-sdk-durable-execution

Version-gated facts recorded 2026-11-27: `resume_session_at` needs Python SDK 0.2.137+; `ResultError` and `SessionMessage.parent_agent_id` need 0.2.140+; rewind link-skipping needs Claude Code v2.1.216+; `CLAUDE_CODE_PROJECT_DIR_NAME` needs TypeScript v0.3.234+ or Python v0.2.140+.

Versions recorded in the brief on 2026-11-25: Python package `claude-agent-sdk` 0.2.189, requiring Python 3.10+ (https://pypi.org/project/claude-agent-sdk/).

**Not verified in the brief — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- The exact key that holds the session ID inside Python's `SystemMessage.data`, and whether `data` is a dictionary. The brief says only that the ID is "nested inside `SystemMessage.data`".
- What a killed process leaves in the session file, and how resume behaves after a kill in the middle of a tool call.
- Whether `max_turns` counting carries over into a resumed run.
- Whether resuming keeps the same session ID on the new result message. The brief says fork creates a new ID "instead of continuing the original session", which implies resume keeps it, but does not state it directly.
- `ForkSessionResult` fields beyond `session_id`. The field tables for `SDKSessionInfo` and `SessionMessage` are now in 3.11, but only property tables were seen, not the dataclass bodies. (updated 2026-11-27)
- The TypeScript SDK reference page was not opened. TypeScript option names here come from the sessions, checkpointing, hosting and storage pages only (`rewindFiles`, `resumeSessionAt` and the TypeScript `forkSession()` return type were not seen).
- The reference session-store adapters (S3, Redis, Postgres): source files and repository pages were not opened. The descriptions in section 6 come from the session-storage doc. (updated 2026-11-27)
- SIGTERM and SIGINT handling by the SDK, and what a hard-killed process leaves in the JSONL file: no page read states it.
- Idempotency of side-effecting tools on resume: no official page found. 3.15 and sample 5.5 are team advice.
- Durable-execution alternatives: only the Diagrid vendor page was opened. No official Temporal integration was found; a community `sagaflow` package and a paywalled guide appeared in search results but were not opened.
- Serverless specifics (Lambda, Cloud Run, timeouts) and the hosting cookbook were not opened.
- The meaning of the `session_id` argument of `ClaudeSDKClient.query()` (default `"default"`) beyond "per-client label".
- Whether the added samples (5.2 to 5.7) run: none were run. The code check of 2026-11-27 found no failures in the earlier samples; live samples were only syntax-checked.
- The cost of the example. `max_budget_usd=0.50` is an illustration, not a measurement.
