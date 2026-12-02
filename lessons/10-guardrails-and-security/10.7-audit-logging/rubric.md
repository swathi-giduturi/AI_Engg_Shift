# 10.7 Rubric — grade your own exercise

Use this on your `audit_trail.py` and `demo.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_audit.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Every record is one JSON object on one line, with sorted keys and the required keys | Checks 1, 4 |
| M3 | Hiding is by default: only allow-listed fields are readable, per tool, and an unlisted tool shows nothing | Check 2 |
| M4 | A fake secret and a fake email, planted in arguments and results, appear nowhere in the file | Checks 2, 3, 14 and demo hand-check 1 |
| M5 | Timestamps are UTC and end in `Z` | Check 1 |
| M6 | The chain continues across restarts | Check 5 and demo hand-check 3 |
| M7 | `verify` reports the line after an edit and treats non-JSON as broken | Checks 6, 7 |
| M8 | Granted, refused and timeout each have their own event; timeout has approver `none`; the approver is a stand-in, never the raw ID | Checks 8, 9, 10 |
| M9 | A failed audit write means the tool does not run (in `decide` and in `log_request`) | Checks 11, 12; demo hand-check 4 |
| M10 | `tool_use_id` is in every call-related record and `trace` joins them in order | Check 13 |
| M11 | Results and errors are logged as sizes only | Check 14 |
| M12 | No secret in any file: no real key, no real personal data, no key literal in code | Search your folder. Do not type any part of a real key into a search command |
| M13 | `demo.py` prints the four stories and `verify: ok`, with a refused or timed-out call having no result record | Demo output |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Layers | Key scrubber, allow-list and value scan all present, in a sensible order, and the scan runs before the cut |
| Q2 | Chain state | `self.prev` changes only after a successful write |
| Q3 | Decision order | The decision is written before `decide` returns, and the write has its own `try` apart from the timeout |
| Q4 | Messages | Refused, timeout and audit-failure deny messages are different, say the action was not run, and say not to retry |
| Q5 | Empty and missing file | `AuditLog` handles a missing file, an empty file and trailing blank lines |
| Q6 | Verifier detail | `verify` catches `ValueError`, `KeyError` and `TypeError` from bad lines, not just one |
| Q7 | Source of fields | Every field comes from function arguments, none from model text |
| Q8 | Names | Constants are named (`SAFE_FIELDS`, `GENESIS`, `MAX_SAFE_CHARS`); no magic numbers in the logic |
| Q9 | Tests | You added at least one test of your own that the kit does not have |
| Q10 | Readability | Each function does one thing and fits on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the audit log in its own file, apart from any debug output? Does anything else write to it?
- Does the agent's own tool set have any way to write to the audit file? In this exercise nothing stops it. Say so, and say how production would (storage the agent cannot change, 10.3 and 10.5).
- Does the code depend on one writer per file? Two `AuditLog` objects on one file fork the chain.
- Is the approver ID an argument, and where would it really come from? A variable the user can set proves nothing.
- Is the order clear: request logged, decision logged, tool run, result logged? Can a reader of the file tell a call that did not run from one that did?
- Is there a copy off the machine, a restricted reader group, and a retention rule? List which of these your design lacks.

### Code

- `prev` moved before the write succeeds.
- `except OSError: pass`, or an `except Exception` that hides a failed write.
- A `try` that wraps both the approval wait and the write, so a full disk looks like a timeout.
- The hash computed from a re-serialised record instead of the exact line text.
- `verify` that raises on a bad line instead of reporting it.
- `trace` that crashes on a blank line.
- Mutable default arguments, or `AuditLog` state kept in a module global (hard to test).
- Timestamps built with `localtime`.

### Security

- A readable field that can still hold personal data. Is the cut to 100 characters hiding something an email pattern missed? (A name in a `record_id`, for example.)
- A deny-list pattern used as the only protection for any field.
- `pseudonym` of a guessable ID: anyone can hash a list of staff names and match. Say what a real system does (the mapping lives elsewhere, with tighter access) and what you would add to make guessing harder.
- A raw `tool_input` or result text reaching the file through an unexpected path, such as a field you added for debugging.
- Free text in any record. Every field should be a fixed key with a controlled value.
- The failure path: does an error message sent to the agent contain a secret or a path?
- The chain is weak evidence. It does not detect removed last lines or a rewritten file. Did you say so?

### Performance

- Reading the whole file at each start-up to find the last line. Fine for a learning build. Say what a large file needs (read from the end).
- Opening and closing the file on every write. Safe and slow. Say what the trade-off is and why it is acceptable for risky actions.
- `trace` reading the whole file for one ID.
- A blocking write before every tool call: the price of fail closed. Which calls could accept an async route, and which could not?
- Logging every read-only call at full detail, growing the file for little audit value.
- No retention: the file grows for ever, and keeping it for ever is also a fault.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_audit.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
