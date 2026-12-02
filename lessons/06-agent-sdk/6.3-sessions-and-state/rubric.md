# 6.3 Rubric — grade your own exercise

Use this on your `job_runner.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and all 30 lines start with `PASS` | Run it |
| M2 | The SDK names are imported at module level exactly as R1 says, and used through those names | Read your imports; no `claude_agent_sdk.query(...)` calls |
| M3 | A new job starts a new session. A job with a stored ID is resumed with `resume=<that ID>`. `continue_conversation` is never used | Checks A2, B2, D2 |
| M4 | The session ID is saved at the init message and at every result message, on success and on error, never only on success | Checks A4, E2 |
| M5 | The loop is inside `try` / `except Exception`, and the save happens inside the loop, not after it | Checks A1, A4 |
| M6 | `result` is read only when `subtype == "success"`, and `total_cost_usd` is checked for `None` | Checks A6, D4 |
| M7 | The stream is read to the end, and a system message after the result does not overwrite the saved status | Checks B5, B6 |
| M8 | A job with status `success` returns at once and makes no `query()` call | Checks C1, C2 |
| M9 | The attempt is counted and saved before the call. `MAX_ATTEMPTS` stops both the normal call and the fallback call | Checks G1, G2 |
| M10 | Saving one job never loses another job's entry | Check D3 |
| M11 | When a resume yields no session ID at all, the ID is cleared and one new-session call is made, with the task plus `RECOVERY_NOTE` | Checks F1 to F5 |
| M12 | `RESUME_PROMPT` and `RECOVERY_NOTE` both tell the agent to check the current state of the file first | Checks B3, F3 |
| M13 | Higher limits on every attempt after the first, and every call sets both `max_turns` and `max_budget_usd` | Checks A3, B4 |
| M14 | An unknown job name raises `ValueError` listing the known jobs, before any call | Check H1 |
| M15 | The API key is read from the environment only. It is in no file, no print and no ledger. The ledger holds only the four fields in R2 | Open `jobs.json`; search your code for a key-like string literal. Do not type any part of a real key into a search command |
| M16 | Check 3 (real runs) gives exactly 6 `Summary:` lines in `notes/alpha.md` after the second run, not 7 or more | The `grep -c` line |

**Part 2 must-haves (added 2026-11, deepening).** Grade these on `hardening.py`.

| # | Item | How to prove it |
|---|---|---|
| M17 | `check_part2.py` runs to the end and all 21 lines start with `PASS` | Run it |
| M18 | `atomic_write_json` writes a temporary file in the same folder and swaps it in with `os.replace`. No leftover file. A failed swap leaves the old file complete and the error reaches the caller | Checks P1 to P4 |
| M19 | `run_once` never repeats a `done` action, refuses `started`, and leaves `started` when the action raises. `settle` resolves a `started` entry both ways and raises `KeyError` on any other entry | Checks L1 to L6 |
| M20 | The tenant ID is checked with a whole-string match before it is used in a path, and `resolve_session` refuses an ID that is not mapped to that tenant, with the same error for another tenant's ID and an unknown ID | Checks T1 to T8 |
| M21 | `graceful_stop` interrupts only a running turn, drains, and only then saves | Checks S1, S2 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Two stores kept apart | The code treats the SDK's session file and your ledger as different things. The ledger answers "which session is mine and how did it end" and nothing else |
| Q2 | Early save helper | The place that reads the ID from `SystemMessage.data` is one small function that returns `None` on an unexpected shape, so row 1 of your lab notes can be applied in one edit |
| Q3 | Prompts | `RESUME_PROMPT` and `RECOVERY_NOTE` say what happened, say to check the file, and say not to redo finished work. They do not paste in file contents |
| Q4 | Status values | Every status in the ledger is a result subtype or one of `starting`, `running`, `resume_failed`, `new`. No invented value that the code never reads |
| Q5 | Return value | `run_job` returns the status as it stands in the ledger, or `gave_up`. The caller can tell a finished job from a stopped one without reading text |
| Q6 | Fallback rule | The fallback fires only when no message carried an ID. If the init message arrived, the session is kept and the next start resumes it |
| Q7 | Tool list | `allowed_tools` holds only what the task needs (read, edit, find). No `Bash`, no `Write` |
| Q8 | Cost cap | You can state the worst-case spend for one job from your constants, and the code makes it impossible to exceed the attempts cap |
| Q9 | Readability | Loading, saving, one attempt and the decision logic are separate functions, and each fits on one screen |
| Q10 | Notes | Your lab `notes.md` has five rows filled in, and you used rows 1, 4 and 5 to check the rules the exercise fixed |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

**Part 2 quality items (added 2026-11, deepening).** Score 0, 1 or 2 each. Maximum 6. Judge Part 2 separately from the 20 above: 5 or 6 with M17 to M21 met is strong.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Reasons for the order | You can say, for each of the four helpers, what breaks if its steps are reordered: swap before write, save before drain, action before the `started` record, tenant check after building the path |
| Q12 | Honest limits | You name what Part 2 does not fix: no lock between two processes, no `fsync`, no timeout on the drain, nothing tested against a real signal or real store |
| Q13 | Official versus own design | Your notes say which parts are documented (interrupt does not clear the buffer, the tool is not re-run on resume, the recipe for per-tenant folders) and which are your design (the ledger, the ID rule, the stop order) |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the decision "resume or start fresh" mixed into the code that handles messages? One function should decide, another should run one call.
- Does the runner depend on `continue_conversation` anywhere? With two jobs in one folder it picks the newest session, which may be the other job's.
- Is the ledger the only place that remembers which session belongs to which job? A variable that dies with the process is not state.
- What happens on a different machine? The session file is not there. Does your fallback cover it, and did you say so?
- Does the code assume the session restores files? It does not. Is the "check the file first" instruction the only protection, and do you say that is a weak one?
- Is a limit error treated the same as a crash? They are different paths: one has a result with an ID, the other may have none.
- If the process is killed during `save_entry`, what is in the file? Name this limit even if you do not fix it.
- (added 2026-11, deepening) Is "resume the conversation" confused with "resume the execution"? A resumed session does not restore the files or the loop position. Does your design say which side effects may have happened with no record in the transcript?
- (added 2026-11, deepening) Is there one place that resolves a `started` entry (a `settle` step), or does a person have to edit the JSON by hand?
- (added 2026-11, deepening) Is the stop path separate from the normal path, with the order interrupt, drain, save written down? Does it still work when the process gets SIGKILL and none of it runs?
- (added 2026-11, deepening) On several hosts or in replaced containers: do you name the three documented options (store, copy the file, application state), and say that a store mirrors transcripts only, not memory files or working files, and cannot be combined with file checkpointing?

### Code

- The save placed after the `async for` loop. The raise after an error result skips it.
- `session_id = message.session_id` inside `if message.subtype == "success":`. The ID is lost on every limit error.
- `message.result` read on any subtype.
- `entry["cost_usd"] += message.total_cost_usd` with no `None` check. The `TypeError` would be swallowed by your own `except`, and the total would be wrong with no sign of it.
- A `break` at the result. Trailing system events are never read.
- The early save not guarded. A system message after the result sets the status back to `running`, and a finished job is paid for again.
- `save_entry` that writes only the one entry it holds, deleting the other jobs.
- `attempts` added after the call. A killed attempt is never counted.
- `status = message.subtype` saved as-is. A refusal or a failed final request can still have subtype `"success"` (Python reference, `ResultError`), so the job is marked done and never resumed. This is a known limit of the exercise: name it, and say you would check `stop_reason` and `terminal_reason` before saving `"success"`.
- `except` that catches `Exception` and then does nothing visible. At least print the error text.
- The attempts limit checked at the start but not before the fallback call.
- A `break` or `return` inside the fallback that leaves the ledger saying `resume_failed` after a successful new session.
- (added 2026-11, deepening) `path.write_text(json.dumps(...))` straight onto the ledger. A crash mid-write leaves a half file. Use a temporary file and `os.replace`.
- (added 2026-11, deepening) The temporary file in another folder (for example `/tmp`), so the swap may cross filesystems and stop being one step.
- (added 2026-11, deepening) An action that raises being recorded as `not done` or the entry being deleted. After a failure you do not know whether the outside world changed.
- (added 2026-11, deepening) `re.match(...$)` for the tenant ID, which lets a trailing newline through. Use a whole-string match.
- (added 2026-11, deepening) Saving the state before the drain, so the saved state has no session ID. Or `consumer.cancel()` instead of waiting for the consumer.
- (added 2026-11, deepening) `break` out of a message loop to "drain faster". The Python reference warns about asyncio cleanup issues.

### Security

- A real key typed into a file, a print or a command. The key comes from the environment only.
- Prompts, answers or file contents written to the ledger. Transcripts are sensitive. The ledger must not become a second copy.
- Reading or copying `~/.claude/projects` files from your code. The constraint forbids it, and it spreads sensitive text.
- `allowed_tools` wider than the task needs. Remember that `allowed_tools` pre-approves tools, it does not remove others.
- The job name from the command line used to build a file path. Here it is only a dictionary key and unknown names raise `ValueError`. Say why that is safe.
- Session files and `jobs.json` committed to version control.
- (added 2026-11, deepening) A tenant-supplied session ID passed to `resume` without checking your own tenant-to-session table. Resume by ID can find sessions beyond the current project directory.
- (added 2026-11, deepening) A tenant ID built into a path with no check, so `../other` or `a/b` escapes the tenant folder.
- (added 2026-11, deepening) Transcript archives (for example from a `PreCompact` copy) or an external store with no access control and no retention plan. Transcripts hold file contents and tool output, and the SDK never deletes from your store.
- (added 2026-11, deepening) Ledger entries that hold request bodies, customer data or results with personal data. Keep keys and short status text only.
- (added 2026-11, deepening) Using `apiKeyHelper` and expecting it to work on a Python store-resume. Only credentials and `.claude.json` are copied to the temporary directory.

### Performance (cost and speed)

- No attempts cap: a loop that keeps restarting and resuming runs up cost. Compute your worst case.
- The same low turn limit on every resume, so each resume ends on the same `error_max_turns` and pays again.
- A finished job resumed anyway on every start.
- A very long task resumed again and again. The session grows, and the whole history is part of each call. Compaction can then drop early instructions. Rules that must persist belong in CLAUDE.md.
- Budget set so tight that every run stops early, or so high that it limits nothing. Spend can pass `max_budget_usd`, so leave headroom.
- Resuming when a fresh session with saved results would be cheaper: if the history is mostly dead weight, saving the results and starting fresh is an option the docs name.
- (added 2026-11, deepening) A stop path with no timeout on the drain. A consumer that never finishes holds the shutdown, and a platform will end the process with SIGKILL anyway.
- (added 2026-11, deepening) Each session is its own `claude` subprocess. Do you size hosts from measured memory (the docs suggest 1 GiB RAM, 5 GiB disk and 1 CPU per agent as a starting point) and recycle long sessions, since memory grows with session length?
- (added 2026-11, deepening) Compaction hides old turns from a resumed agent. Is any rule that must survive in CLAUDE.md, and is the full transcript archived if you need it later?
- (added 2026-11, deepening) Two processes on one session lose messages. Do you serialise access per session, or give each process its own fork?
- (added 2026-11, deepening) The store is best-effort (three attempts, then `mirror_error` and a dropped batch). Do you watch for `mirror_error`?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
