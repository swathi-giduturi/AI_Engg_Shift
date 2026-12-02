# 5.1 Rubric — grade your own exercise

Use this on your `mcp_check.py` and `diagram.md` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code, the line of output, or the arrow in the diagram that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

### Part A — the checker

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_exercise.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `kind` separates request, response and notification by `id` and `method`, and rejects anything else with `ValueError` | Checks 1a to 1g |
| M3 | A notification is never reported as unanswered | Check 3c |
| M4 | A legacy log gets no findings, and `era` names it `legacy` | Checks 2b, 3b |
| M5 | A `tools/call` name is compared with `name` from `tools/list`, never with `title` | Check 3d, and read the comparison line |
| M6 | A malformed entry does not crash the checker, and the other entries are still checked | Check 3i |
| M7 | On `captured_log.json` the output is era `modern` and exactly one finding, at entry 2 | Run it |
| M8 | Standard library only. No network, no model call, no environment variable read | Read your imports |

### Part B — the diagram

| # | Item | How to prove it |
|---|---|---|
| M9 | Lanes for the user, the host, two clients, two servers and the ticketing API | Count the lanes |
| M10 | No arrow between the model and any client or server | Follow every arrow that touches the model |
| M11 | One client per server. No client lane has arrows to two servers | Follow the arrows from each client |
| M12 | `tools/list` for both servers, before the user's question reaches the model | Read top to bottom |
| M13 | The `tools/call` request and its response are named, with the same `id` on both | Point at the two arrows |
| M14 | The ticketing API is reached only from the `tickets` server | Follow the arrows into that lane |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One rule, one place | Only `kind` tests for `id` and `method`. The other functions call it |
| Q2 | Pairing | Requests wait in one structure keyed by `id`, a response removes its request, and what is left is the unanswered list |
| Q3 | Era handling | The `_meta` rule is applied to modern logs only, and the reason is in a comment or you can say it |
| Q4 | Safe reads | No `message["params"]["_meta"][...]` chain that crashes when a key is missing or a value has the wrong type |
| Q5 | HTTP check | Missing and different headers are both caught. `Accept` order does not matter. `Mcp-Name` is checked for `tools/call` only |
| Q6 | No invented facts | `mismatch_reply` returns 400 and `-32020` for mismatches only, and nothing for a bad `Accept` |
| Q7 | Command line | Era on the first line, one readable line per finding, and a clear line when there are none |
| Q8 | Fields on the arrows | The request arrow names `params.name`, `params.arguments` and `params._meta`. The response arrow names `result.resultType` and `result.content` |
| Q9 | The 2.2 link | The diagram marks where the `tool_use` block appears and where the `tool_result` block is built, both inside the host |
| Q10 | Written answers | All four questions answered in 150 to 250 words, with the transport answer naming both what changes and what stays the same |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Does the diagram have a lane called "MCP client" that talks to both servers? That is treating the host and the client as one thing.
- Is the model drawn as a lane of its own? Then check that its arrows go to the host and nowhere else.
- Is there an `initialize` exchange in the diagram? The scenario says current revision. That exchange belongs to legacy revisions.
- Does the `weather` server do something during the ticket call? Nothing was sent to it.
- Does your written answer say how the host picks the client? "It just knows" is not an answer. The host recorded which client listed which tool.
- In the checker: is the data layer check (`check_log`) mixed with the transport check (`check_http`)? They are two layers. A log check should not need headers, and a header check should not need a log.
- Does the checker treat a server's `error` response as a fault in the log? An error is a valid response. The fault is whatever caused it.

### Code

- The `id` and `method` test repeated in `check_log` or `era`, when both could call `kind`.
- `if message.get("id"):` used to test for an `id`. That is false for an `id` of 0. Test with `"id" in message`.
- `"method" in message` run on a value that may be a string. On a string that is a substring test.
- One `try` / `except` around the whole loop in `check_log`. One bad entry then hides every finding after it.
- The unanswered list built by searching the whole log again for each request, when one dictionary would do.
- The tool-name set taken from the first `tools/list` response only, when the requirement says the most recent one before the call.
- `UNKNOWN_TOOL_NAME` reported twice for one entry, or findings that carry the `id` when the requirement asks for the index.
- `check_log` changing the log it was given (check 3j).
- Header comparison written as `if header and header != value`. A missing header then passes.

### Security

- A log is outside data. Does any path use a value from it without checking its type first? Check 3i covers two shapes only. Think about `params` being a list, or `result` being a string.
- Does the command line print whole messages? A real captured log can hold customer data inside `arguments` and `content`. Print the code and the index, not the payload.
- No secret is needed here. Did you add an environment variable or a key anyway? Remove it.
- In the diagram and answers for a move to Streamable HTTP: did you mention that the server must validate `Origin`, should require authentication, and that a local one should bind to `127.0.0.1`? Those are the rules the lesson gives for that transport.
- Tools are model-controlled. Does your diagram or your text say where a person could approve the call? That control lives in the host. It is a fair addition, and its absence is a gap to note.
- Does your checker give a clean result to a log it did not really check, for example an empty list or a legacy log? "No faults found" should not read as "this is safe". Say what was not checked.

### Performance (cost and speed)

- `era(log)` or `_kinds(log)` called inside the loop, so the whole log is re-read for every entry. Call it once.
- Pairing done with nested loops. On a log of a few thousand messages that is slow, and a dictionary keyed by `id` is not.
- The whole file loaded and then copied before checking. A copy is not needed, because the checker only reads.
- In the diagram: `tools/list` sent again before every `tools/call`. Discovery is drawn once. The lesson gives change notifications as the way to keep a list fresh, and they are opt-in and best effort.
- In the written answers: any claim that one transport is faster than the other. The lesson gives no numbers, so make no such claim.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_exercise.py`.
2. Pick the two worst quality scores and fix them.
3. Redraw the diagram once from memory, without your first version open. Time yourself. Under five minutes is the target.
4. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
5. Then read `solution.md` and compare decisions, not wording.
