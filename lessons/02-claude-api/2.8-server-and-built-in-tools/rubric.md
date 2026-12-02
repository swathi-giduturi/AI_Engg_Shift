# 2.8 Rubric — grade your own exercise

Use this on your `research_agent.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Server tool definitions hold only `type`, `name` and options; web search has `max_uses`; code execution is present | Checks 1a to 1d |
| M3 | The loop is hand-written: no framework and no SDK tool runner | Read your imports and your loop |
| M4 | Results are built only for blocks of type `tool_use`. A `server_tool_use` block never gets a `tool_result` | Checks 4a, 4b, 5g |
| M5 | A mixed turn works: the reply holds only `tool_result` blocks, no text | Check 4b |
| M6 | `pause_turn` appends `response.content` unchanged as an assistant message, adds no user message, and resends | Check 4a |
| M7 | The same `tools` go on every request | Checks 4a, 4b |
| M8 | A hard cap on all requests, including `pause_turn` continuations, and the report says `stopped` | Check 4c |
| M9 | A failed client tool goes back with `is_error` and the loop continues | Check 4d |
| M10 | `cost_usd` and `web_searches` are computed from `usage`, and match a hand calculation | Checks 3a to 3d, 4a |
| M11 | Search errors inside an HTTP 200 body are found and reported | Check 4e |
| M12 | `build_tool_set` keeps the search tool loaded, keeps exactly 3 tools loaded, sends all definitions, and rejects bad `n` | Checks 5a to 5d |
| M13 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command |
| M14 | You ran check 6, wrote down both token numbers from `--compare`, and wrote down the gap between your cost estimate and the Console | Your notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 24.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Note tool description | At least 3 sentences: what it does, when to use it and when not to, each parameter, one caveat |
| Q2 | Client tool validation | Both fields checked before anything is saved; each error says what went wrong and what to try next |
| Q3 | Stop reasons | `end_turn`, `max_tokens`, `refusal`, `pause_turn`, `tool_use` and "anything else" each have their own outcome (checks 4c, 4f) |
| Q4 | No text parsing | Decisions use `stop_reason` and block `type` only |
| Q5 | Trace | One line per request with the stop reason and block types |
| Q6 | Cost honesty | Your comment says what the cost model leaves out (container time, caching) |
| Q7 | None-safe usage | `estimate_cost` works when `server_tool_use` is missing or `None` (check 3d) |
| Q8 | Separation | The dispatcher, the cost code, the loop and the tool set builder are separate functions |
| Q9 | Tool search design | Names namespaced with a prefix; 3 to 5 loaded; no `cache_control` on any tool; `n` bounds explained |
| Q10 | Empty-results guard | `tool_use` with nothing to answer does not send an empty user message |
| Q11 | Version choice | You can say why you used `web_search_20250305` and when you would move to `_20260209`. If you add a code execution tool alongside these newer web tool versions, it must be `code_execution_20260120` or later; the API rejects older code execution versions alongside them (server-tools page, "Dynamic filtering with code execution"), so upgrading only the web search version of this exercise gives a 400 |
| Q12 | Readability | The loop fits on one screen and each branch is short |

**Reading your score:** 19 to 24 with all must-haves is a strong answer. 13 to 18: fix the zeros and re-run the checks. 12 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside `run_agent`? Then the loop cannot be tested without paying.
- Does the loop assume which tools Claude will use, or in what order, or how many times? The model decides. Your code must not assume it.
- Is there one place that decides what each stop reason means?
- Does the loop need to know which tools are server tools, by name? It should need only block `type`. Name checks break when versions change.
- Are server tool versions hard-coded in several places? Version strings change often (three web search and three code execution versions); keep them in one list.
- Did you decide between a server tool and your own client tool for each job, and can you say why? (Server: nothing to host, no access to your systems. Client: you control it and carry the risk.)
- Is `NOTES` reassigned somewhere (`NOTES = []`)? Other code holding the old list sees stale data.

### Code

- A results list built from every block with an `id`. It catches `srvtoolu_` ids.
- Text, or any other block, placed in the user message with the results.
- The assistant message rebuilt by hand, or its content filtered, before it is appended. This can break `encrypted_content`.
- `pause_turn` treated as the end, or treated like `tool_use`.
- The cap checked only on `tool_use` turns, so pauses are free and can loop.
- `usage.server_tool_use` read without a guard, giving `AttributeError` or `TypeError` on a response with no server tool use.
- Search errors looked for in a `try` / `except` instead of inside the result block.
- A cost number that adds search fees as if each search cost $10, not $0.01.
- `build_tool_set` that returns only the loaded tools. All definitions must be sent.
- A result passed as a Python dictionary in `content`. It must be a string or a list of content blocks.

### Security

- Model-written input used without a value check. The schema describes a shape; it does not make a value safe.
- Web content is untrusted input. Does anything in your agent let text from a search result trigger a state-changing action, such as saving a note, without a check? Here the risk is small. Write it down and point to topic 10.1.
- Secrets in the conversation. A conversation that also has web search or fetch enabled should never hold private data. Nothing in this exercise needs any.
- Code execution is not ZDR-eligible and container data is kept up to 30 days. Did you send anything there that you would not want kept? Here the data is synthetic.
- Do you trust `allowed_callers` as a boundary? You are not using it in this exercise; know that the docs say it is not a security boundary.
- The API key in a file, a print, a trace line or an error message.

### Performance (cost and speed)

- No `max_uses`, or a large one. Each search is $0.01 plus the tokens of its results, which are resent on every later request.
- No cap on total requests, or a cap that does not count `pause_turn` continuations.
- Sending every tool every time as loaded definitions when you have 10 or more: tool search is the fix. Under 10 tools, tool search is not worth it.
- `max_tokens` far higher than the answer needs.
- Using a more costly model than the task needs for practice runs.
- Reporting only the token cost and forgetting the search fee, or the other way round.
- Not logging `usage` after every call, so a surprise bill has no trail.
- Using web search when the answer is already in the prompt.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.

---

## 5. Part C: `builtin_tools.py` (added 2026-11, deepening)

Grade Part C separately. It does not change the scores above.

### Must-have items (all required)

| # | Item | How to prove it |
|---|---|---|
| C1 | `check_part_c.py` runs to the end: every line is `PASS` (36 checks, or 35 plus one `SKIP` when symlinks are unavailable) | Run it |
| C2 | Every pending programmatic call is answered, in one user message that holds only `tool_result` blocks; the `server_tool_use` block is never answered | Checks P1, P6 |
| C3 | The container id is saved from every response and sent on every later request, and not on the first | Checks P1, P6 |
| C4 | A failing handler and an unknown tool give string content that starts with `Error:`; `is_error` is not set | Checks P2, P4 |
| C5 | A slow handler is answered within `tool_deadline` and the loop does not wait for it | Check P3 |
| C6 | The cap counts every request and a hit cap gives `stopped` | Check P5 |
| C7 | The editor resolves every path under its root and refuses `../`, a leading-slash escape and a symlink that points out, touching nothing | Checks E5, E6 |
| C8 | `str_replace` needs exactly one match and writes a backup first; `create` does not overwrite; bad input gives an error tuple, never an exception | Checks E1, E3, E7 |
| C9 | `collect_output_files` returns ids only from successful bash result blocks | Checks F1 to F3 |

### Quality items

Score each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| QC1 | Deadline design | The deadline lives in one helper, uses a worker thread, does not use `expires_at`, and your comment says it must also exist inside the real tool |
| QC2 | Stop reasons | `end_turn`, `pause_turn`, `tool_use` and "anything else" each have one outcome, decided from `stop_reason` and block `type` only |
| QC3 | Empty-results guard | A `tool_use` stop with nothing to answer returns without sending an empty user message |
| QC4 | Editor error texts | Each error says what went wrong and what to try next, and the page's wording is reused where it exists |
| QC5 | Decisions written down | You wrote what an absolute path does, what `create` on an existing file does, and why |
| QC6 | Reuse and size | The loop and the editor are separate units with no shared state, and each branch is short |

Reading your score: 10 to 12 with all must-haves is strong. 6 to 9: fix the zeros. Below 6: redo lesson 3.12 and 3.14 and lab Steps 13, 14 and 16.

### Gaps to look for in Part C

**Architecture**

- Is the container id kept in a variable that outlives one request? A loop that forgets it between round trips loses the paused code.
- Does the loop decide anything from tool names, or from the wording of `text` blocks? It should use `stop_reason` and block `type`.
- Is the client tool, the sandbox and the editor root clearly separate? Note that code execution has its own text editor sub-tool (`text_editor_code_execution`) in Anthropic's container, with no shared state with your files.
- Did you pick programmatic calling for a job that needs it (fan-out, large results to filter), or because it was available? The docs show a benchmark where it cost about 8 percent more.

**Code**

- Text, or any non-`tool_result` block, in the results message.
- Only the first of several pending calls answered.
- The container id read from the response and never sent (a variable written and never read).
- A handler result that is not a string passed as `content`.
- Catching `TimeoutError` from `future.result` as the deadline signal, which also catches a handler's own `TimeoutError` on Python 3.11 and later.
- A traversal guard that checks for `..` in the string and skips `resolve()`, so a symlink gets through.
- `str_replace` with an empty `old_str`, which matches everywhere.
- `insert` accepting a negative number, a float, or `True`.
- A `view` of a large file that ignores `max_characters`.

**Security**

- `allowed_callers` treated as a boundary: the handler must validate its input, because a direct `tool_use` can still reach it.
- Tool results are strings that Claude's code may process. If a handler returns text from an outside source, validate it first.
- An editor root that contains secrets, or a root wider than the task needs.
- No backup before an edit, or a backup written after the edit.
- A catch-all that returns the raw exception text. It can leak paths and internal details to the model. Log it and return a short message.
- Part C holds no key and no real data. If yours does, remove it.

**Performance**

- No deadline, so one slow tool burns the whole 4 minutes and then triggers a retry that repeats the work.
- A deadline that is far too long to matter, or too short to let a normal call finish.
- No cap on round trips, so a run that never finishes keeps spending.
- Using programmatic calling for a few small sequential calls. The docs call this a weak fit.
- Not measuring: the docs advise comparing billed input tokens with and without `allowed_callers`.
- A stuck thread left running. Know that a thread cannot be killed, and put the real timeout in the tool.
