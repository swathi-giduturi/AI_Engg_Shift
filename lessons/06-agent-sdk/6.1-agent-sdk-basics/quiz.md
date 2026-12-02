# 6.1 Quiz — Agent SDK basics

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer. (Questions 11 to 18, added 2026-11, deepening, follow Question 10 and have their own pass mark.)

---

## Questions

**1. (easy)** What does `query()` return, and what three things must your Python code have in order to read it?

**2. (easy)** Name the five core message types. Which one ends the run, and what does it carry?

**3. (easy)** True or false: "`allowed_tools=["Read"]` means the agent can only use `Read`." Explain.

**4. (easy)** You leave `setting_sources` out of the options. What is loaded? What does `setting_sources=[]` change, and what is still read whatever you set?

**5. (medium)** Explain the difference between `disallowed_tools=["Bash"]` and `disallowed_tools=["Bash(rm *)"]`.

**6. (medium)** List the six checks the SDK makes for every tool call, in order. A hook says "allow" and a deny rule matches the same call. Which wins?

**7. (medium)** Find two faults in this branch. For each, say when it shows up.

```python
elif isinstance(message, ResultMessage):
    print(f"Done: {message.result}")
    print(f"Cost: ${message.total_cost_usd:.4f}")
```

**8. (medium)** An agent runs with its working directory set to a project folder. Its options include these deny rules. The author wants to protect the project's `config/` folder and the machine's `/etc` folder. What is wrong with each rule?

```python
disallowed_tools=["Write(/config/**)", "Edit(/etc/**)"]
```

**9. (hard)** An agent has `allowed_tools=["Read"]` and `permission_mode="bypassPermissions"`. The model asks for `Bash` with the command `rm -rf build`. What happens? What happens to the same call if you add `disallowed_tools=["Bash(rm *)"]`? Which mode should a headless read-only agent have used?

**10. (hard)** A run hits `max_turns`. Describe everything your program sees, in order, and say what you must not do. Then explain why a production agent also sets `max_budget_usd`, and why the final cost can be slightly above it.

## Questions 11 to 18 (added 2026-11, deepening)

Pass mark for this set: 6 out of 8, with questions 14 to 18 answered in full sentences.

**11. (medium)** A service sets `allowed_tools=["Read", "Write"]` and a `can_use_tool` callback that denies writes outside the task folder. A write outside the folder succeeds. Give the cause, say where else the check can live, and say what the callback must return to approve a call unchanged.

**12. (medium)** An app must answer a follow-up that uses the first answer, and the user must be able to stop a long answer. Which of `query()` and `ClaudeSDKClient` do you use? What does the interrupted response end with, and what must you do before you send the next message?

**13. (medium)** Compare three `system_prompt` choices: unset, the `claude_code` preset with `append`, and a custom string. Which two lose the preset's security and safety instructions, and which one does the docs call the lowest-risk customisation? You change `append` and `resume` a session, and the behaviour does not change. Why?

**14. (hard)** A `try` block has `except ProcessError:` followed by `except ResultError:`. What goes wrong? Once you hold a result error's data, in what order do you read `stop_reason`, `terminal_reason` and `subtype`, and why is `subtype` read last? Give the `subtype` that a refusal usually carries.

**15. (hard)** You pass `sandbox={"enabled": True}` on a Linux container that has no `bubblewrap`. What happens in Python by default, and which setting changes it? A colleague adds `deniedDomains=["example.com"]` to the sandbox network settings and expects `WebFetch` to be blocked. Is it? What does limit `WebFetch`?

**16. (hard)** You host agents for many customers. Name the four per-tenant settings that keep customers apart in the SDK options and environment, and the fifth control that lives outside the options. A host has 32 GiB RAM, 4 GiB overhead and a measured ceiling of 1.5 GiB per session. How many agents fit by the docs' formula? Why must a session stay on one container?

**17. (hard)** You stream with `include_partial_messages=True`. `message_stop` arrives while a tool call block is still open. What do you do with that call, and why? How does tool input arrive, and who joins it?

**18. (hard)** A teammate proposes `permission_mode="auto"` as the only control for an agent that reads untrusted web pages. List three facts about auto mode that make this a weak design. Which control should stand beside it?

---
---

## Answers

**1.** It returns an async iterator of messages. The messages arrive one by one as the agent works. To read it you need: an `async for message in query(...)` loop; an `async def` function around that loop, because `async for` is only allowed inside one; and `asyncio.run(...)` to start that function from normal code. — Lesson 3.2.

**2.** `SystemMessage`, `AssistantMessage`, `UserMessage`, `StreamEvent` and `ResultMessage`. `ResultMessage` ends the run. It carries the result text, usage, cost and session ID, and its `subtype` says how the run ended. (`SystemMessage` carries session events, `AssistantMessage` carries what Claude produced, `UserMessage` carries tool results sent back to Claude, and `StreamEvent` appears only when partial messages are switched on.) — Lesson 3.4.

**3.** False. `allowed_tools` only pre-approves the listed tools, which means they run without asking. Tools that are not listed still exist. A call to one of them is not blocked by the list. It falls through to the permission mode and then to the `canUseTool` callback. To restrict which built-in tools exist, the docs say to pass the `tools` option. To block, use `disallowed_tools`. — Lesson 3.7.

**4.** Leaving it out equals `["user", "project", "local"]`. That loads CLAUDE.md, `.claude/settings.json`, skills and hooks. `[]` disables user, project and local settings. Managed policy settings, `~/.claude.json`, auto memory and claude.ai connectors are read regardless. (Also: `settings.json` and hooks load from `<cwd>/.claude/` only, where `<cwd>` is the process's current directory when the `cwd` option is unset. CLAUDE.md and rules are also read from parent directories.) — Lesson 3.12.

**5.** The bare name `"Bash"` removes the tool definition from the request, so the model does not see the tool at all. The scoped rule `"Bash(rm *)"` keeps `Bash` available but denies every call that matches the rule. It does this in every permission mode, including `bypassPermissions`. — Lesson 3.8.

**6.** 1 hooks, 2 deny rules, 3 ask rules, 4 permission mode, 5 allow rules, 6 the `canUseTool` callback. The deny rule wins. A deny rule wins over a hook that says allow, and it wins even in `bypassPermissions`. — Lesson 3.10.

**7.** — Lesson 3.11, mistakes 3 and 6.

- `message.result` is read without checking `subtype`. Only `success` has `result`. On a run that hit a limit (`error_max_turns`, `error_max_budget_usd`) or was interrupted, there is no answer, and the code prints `Done:` as if there were. Fix: check `message.subtype == "success"` first.
- `total_cost_usd` is formatted without a `None` test. In Python it can be `None`, and then the format raises an error. Fix: `if message.total_cost_usd is not None:`.

**8.** — Lesson 3.8, mistakes 7 and 8.

- `Write(/config/**)`: a rule written as `Write(path)` matches no call. `Edit(path)` governs all built-in file-writing tools, including `Write` and `NotebookEdit`. It should be `Edit(/config/**)`. The single slash is right here, because `/path` means inside the working directory.
- `Edit(/etc/**)`: the tool name is right, but one slash means a folder named `etc` inside the working directory. An absolute path needs two slashes: `Edit(//etc/**)`.

**9.** The call runs. `allowed_tools` does not constrain `bypassPermissions`. `Bash` was never removed, there is no deny rule, and at step 4 of the evaluation order the mode approves the call without a prompt. (A plain `rm -rf build` is approved by the mode. Recognized critical-path removals such as `rm -rf ~`, and commands flagged as a dangerous rm, are an exception: they still go to the `canUseTool` callback even in `bypassPermissions`. Source: the permissions page.) The docs give this as a warning: with that combination `Bash`, `Write` and `Edit` are still approved. With `disallowed_tools=["Bash(rm *)"]` added, the call is denied at step 2, before the mode is looked at, because a deny rule wins even in `bypassPermissions`. Other `Bash` commands would still run, and so would `Write` and `Edit`. A headless read-only agent should use `dontAsk` with `allowed_tools=["Read", "Glob", "Grep"]`: the listed tools run and everything that would have needed approval is denied. `bypassPermissions` is for isolated environments only. — Lesson 3.9, 3.10, mistake 2.

**10.** — Lesson 3.11, mistakes 3, 4 and 5.

- A `ResultMessage` arrives with `subtype` of `error_max_turns`.
- It still carries `total_cost_usd`, `usage`, `num_turns` and `session_id`.
- You must not read `result` as an answer. Only `success` has `result`.
- Then `query()` raises an error that carries the failure text, such as `Reached maximum number of turns`. Without a `try` / `except` around the `async for`, the script ends with an unhandled error.

`max_turns` limits the number of passes through the loop, not what each pass costs. Both limits default to no limit, and the docs call a budget "a good default for production agents". The budget is approximate: spend can pass the cap by up to the cost of the one response that reaches it.

### Answers to questions 11 to 18 (added 2026-11, deepening)

**11.** `Write` is pre-approved by `allowed_tools`. The callback is step 6, the last step, and it never runs for a call an allow rule has already approved. So the write is settled at step 5 and the guard is never called. Fix: remove `Write` from `allowed_tools` so the call falls through to the callback (in `default` mode), or put the check where it runs before the allow rule, in a `PreToolUse` hook (topic 6.2), or add a deny rule for the protected path (`Edit(//path/**)`), because a deny rule is step 2. To approve unchanged, return `PermissionResultAllow(updated_input=input_data)`. — Lesson 3.17, mistakes 11 and 14.

**12.** `ClaudeSDKClient`. It keeps one session open, so a follow-up has the first answer in context, and it supports `interrupt()`. `query()` starts a fresh session each call and does not support interrupts (unless you pass `resume` or `continue_conversation=True`, which covers memory but not interrupts). The interrupted response ends with an `error_during_execution` result; Python's `receive_response()` yields it without raising. Before the next message, drain the old response with `receive_response()` until the result arrives, and do not leave the loop with `break`. Then call `client.query()`. — Lesson 3.18, mistakes 17 and 18.

**13.** Unset: a minimal prompt that covers tool calling and omits the preset's security and safety instructions. Custom string: the SDK sends only what you provide, and you must replace the tool guidance and safety instructions yourself. Both lose them. Preset plus `append` removes nothing and is the one the docs call "the lowest-risk customization". On a resumed session Claude Code records the system prompt on the first request and reuses it until compaction, so a new `append` is not seen. Put the new instructions in the next user message, return `additionalContext` from a hook, or set `snapshot: False` (Python 0.2.153 or later) and accept that this request cannot reuse the session's prompt cache. — Lesson 3.16, mistakes 15 and 16.

**14.** `ResultError` is a subclass of `ProcessError`, so the first `except` catches both and the `ResultError` branch can never run. Every refusal and turn-limit error is then reported as a process failure. Put `except ResultError` first. Order: `stop_reason` first, `terminal_reason` second, `subtype` last. A refusal has `stop_reason` `"refusal"`, usually with `subtype` `"success"`, and a failed final request has `subtype` `"success"` with `terminal_reason` `"api_error"`. Read `subtype` first and both look like good runs. — Lesson 3.22, mistake 21.

**15.** In Python, if `enabled` is `True` but the sandbox cannot start, the default is to run commands unsandboxed with a warning on stderr. Set `"failIfUnavailable": True` to stop; then `query()` raises `ResultError`, with the reason in its `errors` list. (The TypeScript default for `failIfUnavailable` is `true`.) On Linux the sandbox needs tools such as `bubblewrap` and `socat`. `deniedDomains` is a sandbox network setting that applies to sandboxed Bash only, so it does not block `WebFetch`. Permission rules limit `WebFetch`. — Lesson 3.21, mistake 19.

**16.** `setting_sources=[]`; `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in `env`; a per-tenant `CLAUDE_CONFIG_DIR`; a per-tenant `cwd` on every `query()` call. The fifth control is per-tenant egress rules at the proxy. The formula is `(host RAM - overhead) / per-session ceiling` = (32 - 4) / 1.5 = 18.67, so 18 agents. Transcripts live on the subprocess's local disk, so a session must return to the container that holds its transcript (the docs say to pin it with consistent hashing on `sessionId`), or be mirrored with a `SessionStore`. The 1 GiB per agent in the docs is a floor, so measure peak memory on a representative session. — Lesson section 6, hosting.

**17.** Treat that call's input as incomplete: do not parse it and do not run it. A cut stream still gives you `message_stop`, but `content_block_stop` and `message_delta` can be missing. Running a tool with half its arguments could do the wrong thing. Tool input arrives as `input_json_delta` events carrying `partial_json` chunks, and you join them yourself, parsing only when the block closes. — Lesson 3.19.

**18.** Any three of: the docs say it "reduces permission prompts but does not guarantee safety"; it is model-gated (unsupported on older models and some providers); a classifier makes the call, and boundaries you state in conversation are re-read from the transcript and can be lost by compaction; after 3 blocks in a row or 20 in total it pauses and goes back to prompting; in a headless run a blocked action just does not run and Claude keeps working; broad allow rules such as `Bash(*)` are dropped on entering it. Stand beside it: deny rules for must-never actions (they hold in every mode), and an isolating control such as the sandbox or a hardened container. The deny-plus-isolation pairing is team advice, not from the docs. — Lesson 3.20, section 6.
