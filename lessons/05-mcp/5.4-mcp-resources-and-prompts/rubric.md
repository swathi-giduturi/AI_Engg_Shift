# 5.4 Rubric — grade your own exercise

Use this on your `handbook_data.py`, `server.py` and `DECISIONS.md` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_data.py` runs to the end and all 23 lines start with `PASS` | Run it |
| M2 | `handbook_data.py` imports nothing from `mcp` | Read its imports |
| M3 | `import server` prints nothing and raises nothing | Check 2 |
| M4 | Exactly one direct resource, one resource template, two prompts and one tool are registered | Checks 3a, 3b, 3i, 3p |
| M5 | `handbook://services` shows `application/json` | Check 3c, and `mime_type=` on the decorator |
| M6 | A missing service or runbook gives `-32602`, never empty contents and never `-32603` | Checks 3e, 3f |
| M7 | No resource function and no prompt function changes any data | Check 5a, check 3s, and read each function |
| M8 | The only thing that changes data is the tool | Search both files for `append`, `=` on `SERVICES`, `RUNBOOKS`, `ACKS` |
| M9 | `start_incident` has `service` required and `severity` optional, and returns user, user, assistant | Checks 3i, 3j |
| M10 | A bad severity or an unknown service makes the prompt request fail with no messages | Checks 3l, 3m |
| M11 | `severity` is handled as a string and converted inside your code | Checks 4a, 4b; the parameter is annotated `str` |
| M12 | No `print(` in `server.py`, no secret, no environment variable, no file or network access | Search the file |
| M13 | `DECISIONS.md` exists and gives a block, a decider and a reason for all six needs | Open it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Decisions | For every need, the block follows from "who decides when it is used" and "does anything change". Need 6 names the model as the decider and explains why a resource alone is risky |
| Q2 | Trade-off stated | `DECISIONS.md` says where a resource and a tool for the same data would both be justified, and what that costs |
| Q3 | Thin MCP layer | Each decorated function calls a data function and translates errors. No business rule lives only in `server.py` |
| Q4 | Error messages | Each one says what was wrong and names valid values. None is just "not found" or "invalid" |
| Q5 | Argument descriptions | Each prompt's description states the format of every argument, with an example value |
| Q6 | Prompt wording | Message 1 gives the facts, message 2 gives the runbook URIs or says there are none, and the assistant message steers the reply |
| Q7 | Docstrings | Every resource, prompt and tool has a docstring that would make sense to someone reading only the list |
| Q8 | Title | `start_incident` has the display title `Start an incident` |
| Q9 | Tool description | It says what the tool does, when to use it, and that it changes data and is not for looking things up |
| Q10 | Readability | Data, rules and the MCP layer are separate. No function is longer than one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is everything a tool? If the runbook text or the service list is offered only through a tool, the model makes every decision, and the application and the user have no say.
- Is an action hidden in a resource? Look for a resource function that appends, counts, marks or logs to your data.
- Is a workflow that a person should start offered as a tool, so that the model starts it instead?
- Is the runbook a direct resource per runbook (three decorators) where one template would do? Adding a runbook then means changing code.
- Does logic sit inside the decorated functions, where only the Inspector can check it?
- Does your design assume the host will show resources to the model? The protocol does not mandate that. Did you say what you would add if the model must fetch a runbook on its own?
- Do the prompt and the resource template build the same URI in two different ways that could drift apart?

### Code

- A placeholder name that differs from the parameter name. The server then fails at import.
- A dict-returning resource with no `mime_type`. It shows as `text/plain`.
- `RUNBOOKS[(service, slug)]` with no handling. The `KeyError` becomes a generic `-32603`.
- A lookup failure that returns `""`, `None` or `"not found"` as content.
- `severity: int` on a prompt, or arithmetic and comparisons done on the string.
- A severity check built on `int(value)` alone, with no range check, or one that lets `"2.5"` or `""` through.
- A prompt that builds its messages before it validates its arguments.
- A required prompt argument given a default "to be safe", which hides a missing value.
- `ACKS = []` reassigned inside a function. Other code holding the old list sees stale data.
- An error string returned from the tool where `ToolError` should be raised (5.3).
- A `print()` left in the stdio server.
- Version 1 and version 2 imports mixed in one file (`FastMCP` next to `MCPServer`).

### Security

- Template values used to build a file path. This exercise needs none. If you opened a file, did you sanitize the path? The spec says servers MUST do so, and `safe_join` is the SDK's containment boundary.
- No test with `..` and with an absolute path (checks 3g, 3h). The docs say the SDK rejects these by default, but you should have tried them yourself and written down whether you got an error or no match.
- Reliance on the SDK's default checks as the only validation. The spec says servers MUST validate all resource URIs. Your own "is this a known key" check is that validation.
- Error messages that leak more than needed. Listing the three service names is fine for synthetic data. Ask yourself whether you would list every valid ID from a real system.
- No access control. The spec says access controls SHOULD be implemented for sensitive resources. This prototype has none. Say so in your notes.
- A state-changing tool with fewer checks than the read paths. `acknowledge_incident` should check the service and the name itself, and not rely on the model having checked.
- Prompt text that inserts an argument straight into the instructions. `service` is checked against known names. Is every argument that reaches the message text either checked or harmless?

### Performance (cost and speed)

- A resource that returns far more than the task needs, for example all runbook texts inside `handbook://services`. Everything attached to the context is paid for in tokens when a model is called.
- Work done at import or at list time that should happen at read time. The resource function runs only on a read. Use that.
- A prompt that pastes whole runbooks into its messages where a list of URIs would do.
- A resource function with a side effect such as a counter or a log write to your data. Reads may be repeated or cached, so the numbers would be wrong as well as slow.
- A slow lookup repeated inside one function, for example scanning `RUNBOOKS` once per message.
- Long, repeated wording in docstrings. Detail helps the user choose. Repetition is noise in every list response.

---

## 4. After grading

1. Fix every must-have gap and re-run all three checks.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.

---

## 5. Part C rubric (added 2026-11, deepening)

Use this on the Part C additions to `handbook_data.py` and `server.py`, and on `DECISIONS_C.md`. Same rule: point at a line of code or output that proves each item.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| CM1 | `check_part_c.py` prints 27 lines, all `PASS`, and `check_data.py` still prints 23 `PASS` | Run both |
| CM2 | `handbook_data.py` still imports nothing from `mcp` | Read its imports |
| CM3 | `handbook://logo` returns a `blob` with `image/gif`, from a `bytes` return, and has `mime_type=` on the decorator | Check 3u |
| CM4 | One `@mcp.completion()` handler that is `async def` with the `(ref, argument, context)` signature and returns `None` for anything it does not handle | Read it |
| CM5 | Completion values are filtered by prefix and by the caller, capped at 100, and no match gives `[]` | Checks 1a to 2e |
| CM6 | `list_runbook_uris` returns a page, an opaque `nextCursor` only when more remain, `ttlMs` and `cacheScope`, and raises on a bad cursor | Checks 3a to 3f |
| CM7 | `set_service_status` is a tool, is `async def`, takes a `Context` parameter, raises `ToolError` on a fixable failure, and calls `ctx.notify_resource_updated` only after the data changed | Checks 3w, 3y; read it |
| CM8 | No resource, prompt or completion function changes any data | Read each; check 3x after only reads |
| CM9 | `ChangeBus` matches by exact URI, sends only the URI, and replays nothing | Checks 4a to 4d |
| CM10 | `DECISIONS_C.md` answers all five questions | Open it |

### Quality items

Score each 0, 1 or 2. Maximum 16.

| # | Item | What "fully" looks like |
|---|---|---|
| CQ1 | Thin handler | The handler picks a data function and nothing more. No filtering logic lives inside it |
| CQ2 | Caller filter | Completion hides what the caller may not see, and `suggest_slugs` does not confirm that a hidden service exists |
| CQ3 | Cursor design | The cursor is opaque to the client, the error message says how to recover, and an empty string is not treated as "end of list" anywhere in your client code or notes |
| CQ4 | Cache reasoning | `DECISIONS_C.md` ties `public` and `private` to "does the result depend on the user", and says `cacheScope` is not access control |
| CQ5 | Notice reasoning | The answer says the notice is a cue, the client re-reads, and a reconnect needs both a new `subscriptions/listen` and a re-read |
| CQ6 | Replica reasoning | Names the per-process bus, the silent failure and a shared `SubscriptionBus` as the fix |
| CQ7 | Honest limits | States what is a stand-in (cursor, `ttlMs`, `cacheScope`, bus) and what was not verified (completions in Claude Code, binary handling, Inspector support) |
| CQ8 | Tool description | `set_service_status` says it changes data, when to use it, and not to use it for lookups |

**Reading your score:** 13 to 16 with all must-haves is strong. 9 to 12: fix the zeros and re-run the checks. 8 or below: redo lab steps 13 to 17.

### Gaps to look for (Part C)

**Architecture**

- Is the completion handler the only place the caller check lives, while the read path has none? A dropdown filter is not access control.
- Does the design depend on a single process for notices? Say what you would change behind a load balancer.
- Did you offer the same change as both a tool and something a resource read could trigger? A read must not change data.
- Does the plan assume the client sees every notice? It will not. It must re-read after a reconnect.
- Does the paging design let a client assume a fixed page size or a cursor format?

**Code**

- A completion helper that takes `prefix` and never uses it.
- A handler that is not `async def`, or has a different signature. It will not register as expected.
- Raising an error for "no match" where an empty list is the right result.
- A `ttlMs` that is a string, or negative, or missing from a page.
- `while cursor:` in any client loop. An empty string is a valid cursor.
- A cursor parsed by the client, or built by hand.
- Calling `notify_resource_updated` before the data changes, or when the change failed.
- A subscription matched by prefix instead of exact URI.
- `LOGO_BYTES` sent with no `mime_type`, so it shows as `text/plain`.

**Security**

- Completion lists that leak names or IDs the caller may not read.
- `cacheScope: "public"` on anything that depends on the user. Also relying on `cacheScope` as the access check.
- No rate limit on completions. The spec says servers MUST rate limit them. Say that your prototype has none.
- An error message on a bad cursor that reveals how cursors are built or which items exist.
- A notice stream with no check on who may watch a URI. In the Python SDK, by default any caller can watch any published URI, so a gate needs middleware.
- Treating `ctx.headers` as an identity. They are client-supplied.

**Performance**

- A completion handler that scans a large list on every keystroke. The client should debounce, and you cap results at 100.
- A page size so large that one page hits the host's output limits, or so small that a client makes many calls.
- A `ttlMs` of 0 on data that rarely changes, or a long one on data that changes often. `ttlMs` is a freshness hint, not a polling interval.
- Re-sending whole data in a notice instead of just the URI.
- A large blob in a resource that every client reads. No size limit is documented, so keep it small or split it.
