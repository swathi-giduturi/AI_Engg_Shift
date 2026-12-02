# 5.8 Rubric — grade your own exercise

Use this on your `triage_server.py`, your `notes.md` and your run of `check_exercise.py`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_exercise.py` over stdio ends with `0 failure(s)` | Run it |
| M2 | The same check over HTTP passes, or every failure is explained in `notes.md` with the real error text | Run `check_exercise.py http` and read your notes |
| M3 | `--http` serves Streamable HTTP and `--port N` changes the port, with options passed to `run()` | Start two copies on 3001 and 3002 |
| M4 | No `print(` in the server file | The first check line |
| M5 | `ctx` is not in `scan_tickets`'s schema, and the progress rule is in a helper that receives `ctx` as an argument | Check line for the schema; read the helper |
| M6 | Progress is rate limited, uses floats, has a known total and a message, and strictly rises | Scan check lines |
| M7 | Unknown ticket is a `ToolError`, not a returned string | Check line for the unknown ticket |
| M8 | `Summarizer` type with two implementations, chosen by `via`; `triage_ticket` does not know which | Read the code |
| M9 | Sampling request has `max_tokens` 100, and the prompt marks ticket text as data and cuts the title to 200 characters | Read the prompt builder |
| M10 | A sampling failure or refusal becomes a tool error that says to use `via="direct"`; the real error goes to the log, not to the caller | Refusal check line; read the `except` branch |
| M11 | The server keeps no per-client state | Search for module-level dictionaries or lists that change per caller |
| M12 | `notes.md` has the four-cell matrix with real error text, the two-copies result, the 150-word explanation and the three-line comparison | Read the file |
| M13 | No secret appears in any file. Nothing reads or prints an API key unless you did the stretch goal, and then only from the environment | Search your folder |

### 1b. Must-have items for Part B (added 2026-11, deepening)

All must be met for Part B.

| # | Item | How to prove it |
|---|---|---|
| M14 | `check_part_b.py` ends with `0 failure(s)`, or every MCP-line failure is explained in `notes.md` with the real error text | Run it |
| M15 | `close_open_tickets` returns an `InputRequiredResult` on the first call and a plain string on the retry, with the exact four result strings | Kit lines for accept, decline and cancel; read the tool |
| M16 | Decline, cancel and accept-with-false are normal results, not raised errors | Read the tool; no `raise` on those branches |
| M17 | The count the user saw is carried in `request_state`, and a changed count asks again instead of closing | Read the tool |
| M18 | `guard.py` uses HMAC-SHA256, `keys[0]` seals, every key unseals, signature is checked before the payload is parsed, and the compare is constant time | Read `unseal` |
| M19 | `seal` refuses an empty list, keys under 32 bytes and a payload missing `principal`, `exp` or `req` | Kit lines |
| M20 | `HandleStore` gives the same "unknown handle" for missing and foreign handles, has 128 bits of randomness, an "expired" error and a `list` that hides other users' and expired handles | Kit lines; read `create` |
| M21 | No key, no secret, no per-client module variable in any Part B file | Search your folder |
| M22 | `notes.md` explains R18, key lists and different keys on two replicas in at most 120 words, and picks MRTR, task or handle for the 20-minute report with a reason | Read the file |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Rate-limit rule | One named constant and one helper; the last ticket is always reported; no duplicate values |
| Q2 | Tool descriptions | A docstring for each tool that says what it does and when to use it, so a model could choose between them |
| Q3 | Schemas | `Literal` for `status` and `via`; a described `ticket_id` |
| Q4 | Error messages | Each says what went wrong and what to try next; no traceback text |
| Q5 | Logging | `logging` to stderr with `logger.exception` on the sampling failure; nothing on stdout |
| Q6 | Output limits | Summary cut before returning; title cut before prompting |
| Q7 | Matrix honesty | The matrix shows what you saw, with pasted error text, and one sentence on what surprised you. No guessed cells |
| Q8 | No-state explanation | Names the era difference, what breaks behind a load balancer on the legacy path, what does not on the modern path, and why `requestState` is signed |
| Q9 | Comparison of the two summary routes | Covers key, payment and approval in three clear lines, and says sampling is deprecated |
| Q10 | Readability | Each function fits on a screen; the run block is short; names say what things are |

**Part B quality items (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 8. Part A plus Part B is 28.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Minimal state | `request_state` holds only the count (or similar small facts), not ticket data, and no secret |
| Q12 | Failure messages | `StateRejected` and `HandleError` messages are the exact short reasons, with no stack text and nothing that reveals whether a foreign handle exists |
| Q13 | Rotation story | You can say in two sentences how to rotate keys with no failed retries (deploy `[new, old]`, wait past the TTL, drop `old`) |
| Q14 | Boundary tests | You tested `exp == now`, a one-character edit of the signature and an empty payload, not only the kit's cases |

**Reading your score:** 16 to 20 (Part A) with all must-haves is strong. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lab steps that match your zeros.

---

## 3. Gaps to look for

Write down every gap you find in your own file. An honest list is worth more than a high score.

### Architecture

- Does `triage_ticket` branch on `via` in several places, instead of choosing a summariser once? The point of the `Summarizer` shape is one decision.
- Could you remove sampling by deleting one function and one default? If not, it is spread too far.
- Is any state kept between calls (a cache keyed by caller, a counter)? It breaks with two copies and is invisible in a one-process test.
- Does anything assume a back channel exists? Sampling must be optional, with a route that works without it.
- Did you design the progress so it still makes sense if the client sends no callback? (It should: with no callback `report_progress` does nothing.)
- Did you pick the transport options by reading the run page, or by guessing?

### Code

- Progress values that repeat or fall, or that are integers when the lab used floats.
- `ctx` used in a helper that does not receive it.
- A broad `except` that hides the cause and logs nothing, or a narrow `except` that misses the real error type.
- Returning an error string instead of raising `ToolError`.
- A progress update after the tool has finished (do not send any after the work is done).
- Reading the client's update list straight after `call_tool` in your own test, without waiting for late callbacks.
- Missing `max_tokens` on the sampling call.
- Arguments of `run()` placed on `MCPServer(...)`.

### Security

- The ticket text goes into the prompt unmarked. It is untrusted data, and the model's reply goes back to a caller.
- The error text includes a Python exception, a path or a value the caller should not see.
- No cap on title or summary length.
- A sampling request is sent with no way for the human on the client to deny it (that is the client's callback; in your notes, say where the human decision lives).
- A secret in a file or log (the stretch goal only): the key must come from the environment and never appear in output.
- Treating roots as access control. (This exercise has none, but if you added a path argument, validate it in the tool.)
- Not knowing that the server's `requestState`, if you ever add it, must be signed.

### Performance

- Reporting on every item with a large total: floods the client. The spec says both sides SHOULD rate limit.
- Fetching tickets one after another when they are independent. (The exercise says one at a time on purpose so progress is visible; say in your notes when you would use `asyncio.gather` instead, and what happens to the order of progress.)
- A large `max_tokens` for a one-sentence summary. It raises cost for whoever pays.
- A long call over HTTP with the client's default 5-second timeout. The exercise is short enough to avoid it; say when it would not be.
- Starting a new connection per call in your own test script when one `async with` would do.

---

### Gaps to look for in Part B (added 2026-11, deepening)

**Architecture**

- Does any Part B code store per-client data in a module variable, so that a second replica would answer differently? `HandleStore` in memory is fine for the exercise, but your notes should say it needs shared storage in production.
- Did you use MRTR for work that needs minutes or a client disconnect? That is a task or a handle plus a status tool.
- Does `close_open_tickets` depend on the same replica handling both legs? It must not.
- Is the confirmation tied to what the user saw (R18), or only to "the user said yes"?

**Code**

- Parsing the payload before checking the signature.
- Comparing signatures with `==` instead of `hmac.compare_digest`, or comparing a `str` that can raise on non-ASCII input.
- Treating `decline` and `cancel` as errors, or as the same as `accept`.
- Sealing with only one key, with no way to rotate.
- Re-using the first leg's JSON-RPC id, or editing the echoed state on the client side of your test.

**Security**

- Plain, unsigned state that influences authorization (the debug Part B fault 4).
- A handle lookup that ignores the principal, or that answers differently for "missing" and "someone else's".
- Handles with fewer than 128 random bits, or made from a counter, a timestamp or `random` instead of `secrets`.
- Believing that sealing gives single use. The spec says one-time redemption MUST be enforced server-side.
- Secrets inside `requestState` "because it is sealed". Keep them out.
- A key in a file or in output. It must come from the environment.
- Using form mode to ask for a password or token. Use URL mode and check who opens the URL.

**Performance**

- A state that grows with the data (a list of ticket bodies) instead of a count or digest.
- A very long TTL, which widens the replay window. The SDK default is 600 seconds.
- Listing ticket IDs twice per leg when once would do (note it, then decide).
- A handle store with no expiry or cleanup, which grows without bound.
- Caching the result of an MRTR retry. The spec says it must not be cached.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_exercise.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
