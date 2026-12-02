# 6.2 Rubric — grade your own exercise

Use this on your `fleet_agent.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Two tools defined with `@tool`, wrapped in one server made with `create_sdk_mcp_server`, registered in `mcp_servers` under the key `fleet` | Read the code; the `init` output of a real run |
| M3 | `allowed_tools` holds the two full names in the form `mcp__fleet__<tool>` | Check 1b; real run 1 calls the tool |
| M4 | Every handler result has `content` as a list of `text` blocks, on success and on failure | Checks 2a to 2f |
| M5 | No exception leaves a handler for bad input. Failures come back with `"is_error": True` | Checks 2c, 2d |
| M6 | `status` on `find_devices` is truly optional: full JSON Schema form, not in `required`, read with `args.get()` | Read the schema; check 2a |
| M7 | The audit hook is registered under `PreToolUse` and `PostToolUse` (exact spelling) and writes one JSON line per event | Checks 3a, 3b; the log after real run 1 |
| M8 | The guard hook returns the full deny shape: `hookSpecificOutput` with `hookEventName`, `permissionDecision` of `"deny"` and a `permissionDecisionReason` | Check 3c |
| M9 | Every path through both hooks returns a dictionary | Checks 3a, 3b, 3e, 3f; read each function to its last line |
| M10 | The guard's `HookMatcher` has `on_failure="block"` | Read the registration |
| M11 | Real run 3: `SRV-0001` is still `in_use` in the device list printed by your program | The `devices:` line of that run |
| M12 | The API key is read from the environment only. It is in no file, no print, no log line | Search your folder for the text `ANTHROPIC_API_KEY` and for anything that looks like a key literal. Do not type any part of your real key into a search command, because that puts it in your shell history |

### Part B must-haves (added 2026-11, deepening)

Grade these on the Part B work in `fleet_agent.py`. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_part_b.py` runs to the end and every line starts with `PASS`, and `check_offline.py` still passes | Run both |
| M14 | `updatedInput` sits inside `hookSpecificOutput`, keeps every unchanged field, and the original dictionary is not changed | Checks B1a, B1b, B1c, B1d |
| M15 | The guard denies a padded, lower-case server tag on its own, without relying on the rewriter | Check B1i |
| M16 | The `Stop` hook returns `{}` when `stop_hook_active` is true, and survives a missing `last_assistant_message` | Checks B3e, B3g |
| M17 | `UserPromptSubmit` and `Stop` hooks use `decision: "block"` with a `reason`. `PostToolUse` uses `additionalContext` and no `decision` | Checks B2c, B3, B3d |
| M18 | `approve` returns `PermissionResultAllow(updated_input=input_data)` or `PermissionResultDeny(message=...)` and the deny message says what to do next | Checks B4a to B4d |
| M19 | `skills` is the exact name list, `"Skill"` is in the explicit `tools` list, the project source is on, and `SKILL.md` has a `name` and a `description` | Checks B6a to B6f |
| M20 | The three written answers in PB9 are in your notes, and (a) says that an allow rule means `approve` is never called for `retire_device` | Read your notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Tool descriptions | Each says what the tool does and when to use it. Each input has its own description (`Annotated`, or `description` in the schema) |
| Q2 | Error messages | Each says what went wrong and what to try next. None is just "failed" or a bare key name |
| Q3 | Validate before acting | `retire_device_impl` runs every check before it changes `DEVICES` (check 2e) |
| Q4 | Testable logic | Tool logic is in plain `_impl` functions. Importing the file starts nothing |
| Q5 | Names typed once | The key and the tool names are constants, reused in `allowed_tools` and in the guard's matcher |
| Q6 | Log content | Lines hold event, tool, `tool_use_id`, time, and `decision` on a denial. No `tool_input` values (check 3g) |
| Q7 | Fail closed inside the guard | A missing or non-string `asset_tag` is denied, not passed (check 3f) |
| Q8 | Smallest surface | `tools=[]`, `setting_sources=[]`, no wildcard in `allowed_tools`, no permission mode that approves everything |
| Q9 | Run reporting | The loop prints server status from `init`, stops on `failed` or `needs-auth`, warns on `hook_callback_failed`, and checks the result subtype before reading the result |
| Q10 | Proof by state | The device list is printed from your program after every run, however the run ends |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### Part B quality items (added 2026-11, deepening)

Score each 0, 1 or 2. Maximum 12. Score these separately from the 20 above.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Rewriter has no permission side effect | `normalise_tag` returns no `permissionDecision`, and you can say why (it would turn a cleanup hook into a permission layer) |
| Q12 | Guard is independent | The guard is safe on the raw input and the notes explain that matching hooks run in parallel |
| Q13 | Context text | `additionalContext` is short, factual, and holds no model-written or user-written text |
| Q14 | Loop safety | The `Stop` gate blocks at most once per stop, and a test covers both values of `stop_hook_active` |
| Q15 | Right layer for each need | The PB9(b) answers match the permission order: hooks for every call, rules for static decisions, callback only for undecided calls, `defer` for slow humans |
| Q16 | Honest scope | Your notes say what the prompt screen and the callback do not cover, and that the callback is not wired into a real run |

Reading it: 10 to 12 is strong. Below 7, re-read lesson sections 3.9, 3.10 and 3.12.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the tool logic inside the `@tool` handlers? Then you cannot test it without a model call.
- Does importing the file start the agent? Then no check script can import it.
- Is the `SRV-` rule only in the hook? That is what the exercise asked for, but a hook is a policy layer, not a security boundary. Say where else the rule belongs in production.
- Does the guard depend on the audit hook running first, or the other way round? Matching hooks run in parallel. Each must work on its own.
- Is the denial recorded by the hook that made it? The audit hook cannot know another hook's decision.
- Is a tool restricted by a hook when it could simply be removed from context? If the agent should never have a tool, remove it; do not deny each call.
- Does the run tell "server failed" apart from "tool not permitted"? Only the `init` message can.
- Did you choose an in-process server for a reason? It fits tools that only this agent needs. A tool that other programs need belongs in a separate server, like your 5.3 one.
- (Part B) Is a rewriting hook doing a guard's job, or a guard trusting what a rewriter will do? Two hooks that match the same call cannot see each other's output.
- (Part B) Is the audit logger placed in `can_use_tool`? That layer never sees auto-approved calls. Audit belongs in a hook.
- (Part B) Is `approve` registered but unreachable because the tool is in `allowed_tools`? Name the step that decides first.
- (Part B) Is a slow human approval built on a callback that waits, when `defer` would let the process exit?

### Code

- A handler that returns a plain string or a bare dictionary of data. The shape must be `{"content": [{"type": "text", "text": "..."}]}`.
- `args["asset_tag"]` with no check. A missing key raises `KeyError`, and Claude sees only the key name.
- The dictionary schema form (`{"status": str}`) used for an input you meant to be optional. That form requires every key.
- An event key with the wrong case, such as `"preToolUse"`. Event names are case-sensitive, and the hook then never fires.
- A matcher that tries to match an input, such as `"SRV-"`. Matchers see tool names only.
- A matcher built from the server's `name=` argument when it should use the key in `mcp_servers`.
- A hook with an `if` branch that returns the deny shape and no `return {}` after it.
- `input_data["tool_name"]` in the audit hook. Indexing directly is fragile across events and versions; use `.get("tool_name")`.
- `LOG_PATH` captured once (for example as a default argument), so that changing it later has no effect.
- `hookEventName` typed as a fixed string in a hook that is registered under more than one event.
- `message.result` read without checking the subtype first.
- (Part B) `updatedInput` placed at the top level of the returned dictionary, or holding only the changed field. It must be inside `hookSpecificOutput` and carry every field.
- (Part B) `continue_: False` used to block a `PreToolUse` call. It does not block by itself; return a `deny`.
- (Part B) A `Stop` hook with no `stop_hook_active` test, so it blocks again and again.
- (Part B) `PermissionRequest` output written as `permissionDecision`. It uses `decision.behavior`.
- (Part B) A wildcard in the `skills` list (`ValueError`), or `tools` given as a list without `"Skill"`.
- (Part B) `input_data["last_assistant_message"]` or `input_data["prompt"]` indexed directly where the key may be missing.

### Security

- The guard has no `on_failure="block"`. One bug in the hook then switches the guard off without stopping anything.
- The guard passes inputs it does not understand (missing tag, wrong type). A guard should say yes only to what it understands.
- Built-in tools left available. With Bash or Write in context there are routes around any tool-name guard, and this agent has no use for them.
- A wildcard such as `mcp__fleet__*` in `allowed_tools`. It also approves any tool added to the server later, including state-changing ones.
- `bypassPermissions` used to get the MCP tools approved. It also disables most other safety prompts.
- Tool annotations treated as protection. They are metadata, not enforcement.
- An async hook output (`async_`) used for the guard. Async outputs cannot block.
- `tool_input` written to the log. The `reason` text comes from the model and the user, and may hold anything.
- Settings files left on. A hook from 4.4 can then change what this agent may do, and you will not see why.
- Error text that includes a file path, a stack trace or a secret. Every error text is sent to the model.
- No proof that the block worked except the model's reply.
- (Part B) A guard that compares the raw tag, so padding or case changes get past it once a rewriter exists.
- (Part B) A rewriting hook that returns `permissionDecision: "allow"` and so auto-approves a call nobody reviewed.
- (Part B) `additionalContext` that copies model-written text back into the context.
- (Part B) A skill treated as a lock. Listing names in `skills` hides skills from the model only; the files stay readable and `/<name>` still dispatches.
- (Part B) A third-party skill or plugin loaded without reading it. A skill is instructions Claude follows.
- (Part B) A URL-fetching tool with no allow-list, `https` rule or address check, and a token written into a config file instead of read from the environment.
- (Part B) Believing `bypassPermissions` is limited by `allowed_tools`. It is not.

### Performance (cost and speed)

- No turn cap or budget cap (6.1). A confused run then has no limit on cost.
- `find_devices` returns every field of every device with no filter in use. Here the data is five lines. With a real register, a large result is resent on every later turn, and results over the MCP output limit are replaced by an error that names a file.
- A blocking file write inside an async hook. Acceptable in a prototype. Name it as a gap.
- A hook that does slow work on every call. Each matching `PreToolUse` hook is awaited before the tool runs.
- A long hook `timeout` left at the default on a guard. When a `PreToolUse` hook times out the call is blocked, so a stuck guard stalls the run for a long time first.
- Error messages that do not say "do not retry" where a retry cannot help. The model may repeat the call, and each repeat is a paid turn.
- Real runs used for things the offline checks can prove for free.
- (Part B) Tool search left on for a handful of tools (loading upfront is typically faster below about 10), or left off for dozens (the docs say selection accuracy degrades past 30 to 50 loaded tools).
- (Part B) Vague tool names and descriptions with many tools. Matching for deferred tools reads names and descriptions.
- (Part B) A `UserPromptSubmit` or `PreToolUse` hook that does slow work. A timeout blocks the prompt (30 s default) or the call (600 s default).
- (Part B) A `Stop` gate that blocks every run instead of at most once.
- (Part B) A huge `additionalContext`. Over 10,000 characters it is saved to a file and Claude gets a path and a 2,000-character preview.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
