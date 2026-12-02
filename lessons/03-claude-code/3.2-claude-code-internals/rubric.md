# 3.2 Rubric — grade your own exercise

Use this on your `mini_harness.py` and your `flow.md` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code, the line of output or the sentence that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and all 40 lines start with `PASS` | Run it |
| M2 | The loop is hand-written and is still the 2.2 loop: `TOOLS` on every request, `response.content` appended unchanged, one `user` message with one `tool_result` per `tool_use` | Checks 3a, 3c; read the two `append` lines |
| M3 | The permission check is in the loop, not in `run_tool`, and runs before the tool | Read `run_tool`: it never calls `session.permission`. Check 3b |
| M4 | A denied call does not run, and the model still gets a `tool_result` with `is_error` set to true. The loop continues | Check 3b, all five lines |
| M5 | `ws_read_file` runs without asking | Check 3b, "permission was asked for the edit only" |
| M6 | `ws_edit_file` applies the three checks: read before edit, exact match, uniqueness | Checks 2a, 2c, 2d |
| M7 | A rejected edit changes nothing on disk and adds no checkpoint | Check 2e |
| M8 | A checkpoint is taken before each edit that changes a file, and `rewind` restores it. (A per-edit checkpoint is a simplification: Claude Code checkpoints before each prompt that starts a turn, not per edit.) | Checks 2g, 2h, 2i, and the last 3a line |
| M9 | Tools cannot read or write outside the workspace | Check 2k, the first two lines |
| M10 | Every message, tool use and result is written to the JSONL transcript as it happens, in the required order | Checks 3a (order) and 3g (written before the failure) |
| M11 | A hard stop at `MAX_TURNS` requests, and only `end_turn` returns bare text | Checks 3d, 3e, 3f |
| M12 | The API key is read from the environment only. It is in no file, no print, no transcript entry and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M13 | `flow.md` has the ten-row table, and every row names a real line or function in your file | Open both files side by side |
| M14 | Check 4 run 2 (deny) ended with no crash, no 400 error and an unchanged file | Your terminal output and `cat` of the file |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Denial message | It says the call did not run, that nothing changed, and what to do next. It is not just "denied" |
| Q2 | Uniqueness message | It gives the number of occurrences and names both ways out: a longer `old_string`, or `replace_all` |
| Q3 | Other error messages | Each says what went wrong and what to try next. A missing input does not surface as a bare `KeyError` |
| Q4 | Description depth | Each tool description has at least 3 to 4 sentences: what it does, when to use it and when not to, each parameter, one caveat. The edit description states the exact-match and exactly-once rules |
| Q5 | Fail closed | Only a clear `True` from the permission function allows a call. `None` or anything else is a denial |
| Q6 | Checkpoint placement | The snapshot is taken after all checks pass and directly before the write |
| Q7 | Transcript writing | One small function appends one line and closes the file. Nothing is buffered until the end of the run |
| Q8 | Separation | Tool functions, the permission step, the loop and the "how did it end" logic are separate. The loop does not know what any tool does |
| Q9 | Script mode | Transcripts go outside the workspace. `anthropic` is imported only in script mode. The permission prompt shows the tool name and input before it asks |
| Q10 | `flow.md` paragraph | It names at least four things Claude Code's harness has and yours does not, and gives a concrete first step for staying inside the context window |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the permission check inside the tool function? Then the tool cannot be tested without a permission function, and a new tool can forget the check. In the lesson's diagram the check is a step of the harness, between "the model asks" and "the tool runs".
- Does a denial take a different path from a tool failure, with its own `return` or `raise`? Both should end in one `tool_result` and a loop that goes on.
- Is the transcript just a dump of `messages` at the end? They are two things. `messages` is what the model sees. The transcript is the record on disk.
- Is the client created inside `run_agent`? Then the loop cannot be tested without paying for API calls.
- Are `read_paths` and `checkpoints` module-level variables? Then two sessions share them. Check 3h passes anyway, so look for this yourself.
- Does your `flow.md` claim an order for the permission check, hooks and the checkpoint inside Claude Code? The lesson says that order is not stated in the docs it read. Claim only what you know: a denied call never runs, and the snapshot happens before the edit.
- Does your `flow.md` present the 2.2 mapping as a fact from the docs? It is a teaching frame. The docs pages in the brief do not show Claude Code's raw API requests.

### Code

- The match check trims or normalises whitespace (`strip()`, `split()`, a regex). The `Edit` rule is exact: one whitespace difference is a miss.
- `content.replace(old, new)` with no count check. That silently changes every occurrence, which is `replace_all` without being asked.
- The checkpoint is appended at the top of the edit function, so rejected edits leave checkpoints behind.
- `rewind` restores the content and forgets to remove the checkpoint from the list, so a second rewind "restores" the same thing again.
- `try` / `except` wrapped around the whole block loop, not around one tool call. One failure then leaves other calls without results.
- The `tool_result` transcript entry is missing for denied or failed calls.
- The `end` entry is missing on one of the exits. Count your `return` statements in `run_agent` and count the `end` entries.
- The cap is off by one: the run makes `MAX_TURNS + 1` requests (check 3d shows this).
- A relative transcript folder, so the file lands wherever the script happened to be started.
- Any decision taken by searching the model's text. Decisions come from `stop_reason` and block `type` only.

### Security

- The path check looks at the text (`".." in path`) and does not resolve the real path. An absolute path has no `..` in it.
- The path is checked for reading and not for editing, or the other way round.
- The transcript holds the full content of every file read. Where is your transcript folder? Could it be committed with the project? Could the agent's own read tool open it? The lesson's advice (content team's, not from the docs): a transcript can hold secrets. Read it locally. Never share or commit it.
- A permission function that returns something truthy but not `True`, or that raises. What does your loop do? It should not run the tool.
- The permission prompt does not show the input. The person is then approving a tool name, not a change.
- `rewind` is the only undo. It covers file contents and nothing else. If you ever add a tool that calls a remote system, no checkpoint will undo it. The guard for such a tool has to come before it runs.
- The API key, or any environment value, in a print, a transcript entry or an error message. Every error text is sent to the model and written to the transcript.
- A file read by the tool can contain text that tries to instruct the model (2.2: untrusted content in tool results). The permission check on edits is what stands between such text and your files. Is there any tool in your harness that changes something without asking?

### Performance (cost and speed)

- `ws_read_file` returns the whole file, whatever its size. Every tool result stays in `messages` and is resent on every later request. The lesson notes that Claude Code's `Bash` returns output inline only up to roughly 30,000 characters. Your read tool has no limit at all. Say so in `flow.md`, even if you do not fix it.
- `messages` is never trimmed. This is the gap the lesson calls the biggest: no compaction. On a long task the loop would eventually exceed the context window.
- No cap on error retries. A model that keeps sending a non-unique `old_string` spends requests until `MAX_TURNS`.
- The file is read from disk several times inside one edit call.
- The transcript file is opened once and held open for the whole run. That is faster, but an entry may not be on disk when the run dies. For this exercise, correctness of the record comes first.
- Tool descriptions padded with repetition. Detail helps the model. Repetition is paid for on every request.
- `MAX_TURNS` raised far above 8 "to be safe". A high cap does not limit cost in practice.

---

## 3b. Part B — grade `ctx_tools.py` and `notes-b.md` (added 2026-11, deepening)

Grade Part B the same way: point at a line of code or output for every item.

### Must-have items

| # | Item | How to prove it |
|---|---|---|
| M15 | `check_part_b.py` runs to the end and all 19 lines start with `PASS`. `check_offline.py` still prints 40 `PASS` lines | Run both |
| M16 | A valid result over the limit is saved whole to a file, and only the path and a 2,000-character preview go back into context. A failure keeps head and tail and writes no file | Checks 1c to 1f |
| M17 | Exit code 1 is a failure except for the listed commands | Check 1g |
| M18 | Exit code 2 from the hook blocks in all three cases: shown to the user on manual, skipped quietly on auto, `ContextLimitError` while recovering. `state` is never changed | Checks 2i, 2j, 2k; read `compact` for any assignment into `state` |
| M19 | After compaction: five newest files, a path only above 5,000 tokens, skills capped then oldest dropped, CLAUDE.md kept, nested rules gone | Checks 2a to 2e |
| M20 | `notes-b.md` separates documented numbers from the toy's own choices | Read it against exercise RB4 |

### Quality items

Score each 0, 1 or 2. Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Named constants | Every lesson number is a module-level constant with a comment saying where it comes from. No bare `30000` inside a function |
| Q12 | Honest labelling | Behaviour the docs do not state (other exit codes, the marker wording, the hash file name) is marked as the toy's choice in a comment or in `notes-b.md`, not presented as Claude Code behaviour |
| Q13 | Order of the two skill limits | Cap each body first, then drop the oldest while over the total. You can say why the other order is wrong |
| Q14 | Failure-mode reasoning | In `notes-b.md` you explain why a blocked compaction during context-limit recovery must fail the request, and why skipping a proactive auto-compaction is safe |

### Gaps to look for

**Architecture**

- Is `cap_output` called inside the tool function? Then the cap cannot be tested alone and a new tool can forget it. In the lesson the harness applies the limit to what comes back, not the tool author.
- Does `compact` change `state` in place? A blocked compaction would then already have lost history.
- Is the hook's contract (`(exit_code, text)`, `trigger`, `custom_instructions`) the same shape for both triggers? The lesson says `custom_instructions` is `null` for `auto`.
- Do you claim, in comments or notes, that this is how Claude Code is built? The lesson says the summary budget, the system prompt text and the classifier position are not documented.

**Code**

- `limit` compared with `<` instead of `<=`: a result of exactly 30,000 characters spills (check 1b).
- Head and tail taken as `text[:half]` and `text[half:]`: that is the whole text, not the tail. The tail is `text[-half:]`.
- `sorted(...)` without `reverse=True`, so the oldest five files are kept.
- Skills dropped from the end of the list (newest) instead of the start.
- `is_failure` compares the whole command text with the list, so `grep foo notes.txt` is not recognised.
- A hash file name built from `hash(text)`: Python's `hash` of a string changes between runs.

**Security**

- The spill file lands in the working directory or the project. A spilled result can hold secrets (file contents, command output, an environment dump). Keep it in a folder outside the project, and say who may read it. This is the content team's advice, as with transcripts.
- A preview that is built from the result of a tool the model controls: the preview goes back into context and can carry instructions. The cap is a size limit, not a safety filter.
- A hook that exits 2 only on the `manual` path, so a policy block can be bypassed by waiting for auto-compaction. Check that the `auto` path honours the block too.
- Test data containing anything that looks like a real key or path to a real home folder.

**Performance**

- Writing the spill file on every call, even for output under the limit.
- Re-sorting and re-capping skills in a loop with `sum(...)` each pass: fine for ten skills, but say so if you leave it.
- No retention rule for spilled files, so a long-running harness fills the disk.
- Putting the whole text into the result "for safety": it defeats the purpose, because every result stays in the window and is resent on every request.
- Compacting too often: each compaction rebuilds the cache for the shorter history (lesson 3.11), and after a long pause it costs most. A harness should not compact on every turn.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
5. Tell your reviewer which gaps you left open on purpose. A skipped gap is recorded as a revision item, not hidden.
