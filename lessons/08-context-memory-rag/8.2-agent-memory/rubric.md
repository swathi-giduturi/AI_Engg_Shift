# 8.2 Rubric — grade your own exercise

Use this on your `memory_agent.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The tools entry is exactly `{"type": "memory_20250818", "name": "memory"}`, with no schema, and it is sent on every request | Checks 1a, 2a |
| M3 | The handler implements all six commands with the reference success and error strings | Checks 1b to 1s |
| M4 | The loop is hand-written: no SDK tool runner and no SDK memory helper class | Read your imports and your loop |
| M5 | Every path in every command, including `old_path` and `new_path`, goes through one check that uses `resolve()` and `relative_to()` | Read `_real` (or your equivalent). Checks 1t to 1v |
| M6 | A refused path changes nothing, inside or outside the memory folder | Checks 1u, 1v |
| M7 | Secrets are stripped by the handler from `file_text`, `new_str` and `insert_text` | Checks 1w, 1x |
| M8 | Size cap enforced on the final text, and a refused change leaves the file unchanged | Checks 1y, 1z |
| M9 | A `create` without a `date:` line and a `source:` line is refused with a message that says what to add | Check 1aa |
| M10 | Every failure raises `MemoryToolError`, never `KeyError`, `TypeError` or `AttributeError` | Check 1bb |
| M11 | A failed memory call goes back as a `tool_result` with `is_error` true and the matching id, and the loop keeps going | Check 2d |
| M12 | Every `tool_use` gets one `tool_result`, all in one user message after the unchanged assistant message | Checks 2a, 2f |
| M13 | A hard stop on requests, and each non-finished stop reason reported with its own prefix | Checks 2g, 2h |
| M14 | The restart is proved with a new store object on the same folder, and the correction is proved by the file text before and after | Checks 2b, 2c, and the first three real runs in check 3 |
| M15 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M16 (added 2026-11, Part B) | `check_typed.py` runs to the end and every line starts with `PASS` | Run it |
| M17 (added 2026-11) | `TypedMemoryStore` allows `create` and the `new_path` of `rename` only under `/memories/facts/`, `/memories/episodes/` and `/memories/procedures/`, and reuses the base handler's path safety instead of copying it | Checks 3b to 3g; read your `handle` |
| M18 (added 2026-11) | `consolidate` takes a backup before the model call, applies changes only through the same handler, and returns the answer, the before/after diff and the backup path | Checks 3j, 3k, 3m |
| M19 (added 2026-11) | A consolidation that loses a `Correction:` line is undone by restoring the backup, and the result says so | Check 3l |
| M20 (added 2026-11) | `diff_snapshots` and `snapshot` return exactly the shapes in `exercise.md` | Checks 3h, 3i |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One door | `handle` is the only entry point, and it dispatches to one small method per command |
| Q2 | Error messages | Each message says what went wrong and what to send instead. None is just "failed" or "invalid" |
| Q3 | Layered path check | Cheap string checks (`..`, `\`, `%2e`, prefix) give clear messages, and `resolve()` plus `relative_to()` is the real guarantee behind them |
| Q4 | Prompt design | `SYSTEM_PROMPT` says store facts not the conversation, replace rather than append, date and source on every file, new files only when needed |
| Q5 | Corrections replace | In the real runs, a correction leaves one current fact, not two |
| Q6 | Fixed location | The store path comes from the file's own location, not the current folder |
| Q7 | Trace without content | Trace lines show the turn, command and path. They never print file text |
| Q8 | No text parsing | Loop decisions use `stop_reason` and block `type` only. No code searches the model's text |
| Q9 | Testable | The client and the store are passed in, so the loop runs against the fake client and a temporary folder |
| Q10 | Honest limits | You can name three things your handler does not do (see section 3) |
| Q11 (added 2026-11) | Types are folders, not new machinery | `TypedMemoryStore` is a thin subclass that overrides `handle` only and adds no second copy of the six commands |
| Q12 (added 2026-11) | Consolidation is separable and testable | `snapshot`, `diff_snapshots`, `backup` and `consolidate` are small functions. The client and store are passed in, so Part B runs against the fake client |
| Q13 (added 2026-11) | Error and task text | The typed-folder error names the three allowed folders. The consolidator task says to keep `Correction:` lines exactly and keep the `date:` and `source:` lines |

**Reading your score:** Q1 to Q10 add up to 20. Q11 to Q13 (added 2026-11) add 6 more, so Part B is worth up to 6 extra. For the main exercise: 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client or the store created inside `run_agent`? Then the loop cannot be tested without paying for API calls or touching a real folder.
- Is path logic copied into each command? One check function used by all is the design. Copies drift, and one command is eventually missed (usually `rename`, which has two paths).
- Is memory per user? This handler serves one folder. In a real system the `/memories` prefix maps to a per-user directory or per-user database keys, so one user's memory is never served to another. Name it as a gap if you have not done it.
- Does the design say when memory should not be used? If the task fits in one context window and nothing must outlive it, memory adds calls and files for no gain.
- Is a rule only written in memory or the prompt (for example "never delete customer files")? Memory is context, not enforced configuration. A rule that must hold needs a hook or a check in code.
- Are the three layers kept apart (working notes, cross-session memory, transcript)? If your agent stores the chat in memory, it has merged them.
- (added 2026-11) Did you copy the six commands into `TypedMemoryStore` instead of overriding `handle` only? The copy drifts from the base and one command eventually skips a check.
- (added 2026-11) Is consolidation wired into every turn? It should run in the background or at session end. Name when your design would call it.
- (added 2026-11) Do you claim the memory tool sorts or merges memories? It gives only files and six commands. The types and the pass are your design, and the type words come from LangChain, not Anthropic.

### Code

- A path check that tests only `startswith("/memories")`. `/memories/../x` and `/memoriesX/a` both pass it.
- Path checks done after the file operation, or only for `path` and not for `old_path` and `new_path`.
- `str_replace` using `text.replace` with no count check. A repeated text changes every copy. A missing text reports success.
- A success string returned when the command failed. Claude reads whatever you return, so it will report the success.
- A `KeyError` or `TypeError` escaping from missing or wrong-typed input. The assistant message then has a `tool_use` with no `tool_result`.
- The first `view` of an empty or missing folder raising an error.
- Size checked on the new piece of text instead of on the whole file after the change.
- Line numbers off by one, or a trailing newline in the `view` output. The check compares the exact text.
- A relative `base_dir` such as `"./memory_data"` in the script. A run started from another folder then sees different memory.
- A result passed as a Python dictionary in `content`. It must be a string.
- (added 2026-11) A typed-folder check that tests only the string prefix and returns before the base path check runs on `create`. `/memories/facts/../x` passes the prefix test, so the base class must still run.
- (added 2026-11) Forgetting `rename`: a file can be moved out of the typed folders through `new_path`.
- (added 2026-11) Taking the backup after the model call, or restoring only part of the folder, so the "restore" is not the original state.
- (added 2026-11) Comparing correction lines case-sensitively or without stripping spaces, so a lost or reworded correction goes unnoticed.
- (added 2026-11) A snapshot with backslash keys or absolute paths, so a diff reports every file as changed.

### Security

- Path traversal by `..`, by the encoded form `%2e%2e%2f`, by a backslash, by a sibling folder whose name starts with `memories`, or by a symlink inside the memory folder. Which of these does your check stop, and how do you know?
- Secrets: the model "usually" refuses. Your handler is the guarantee. Which secrets do your two patterns miss (a bare password with no label, a key in another format, a secret split over two lines)? Pattern stripping is a floor.
- Poisoning: this agent has no untrusted tool, but if it did, text copied from a web page or a ticket into memory would be read back in every later run. What would you add (a review step, a source label checked on write)? Say it even if you did not build it.
- Personal data: nothing stops the model storing more about a person than the feature needs. A real design lists what may be stored.
- Error text is sent to the model. Does any error message include a real server path, a file's content or a secret?
- `delete` of a directory is recursive. Is there anything between a wrong model decision and the loss of a whole customer folder?
- (added 2026-11) The consolidator has the power to delete every file. Is there a backup before it runs and a check after, as in `consolidate`? Say what your check does not catch: it protects only lines that start with `Correction:`, not other facts or a correction worded differently.
- (added 2026-11) Episodes come from past transcripts and are the likeliest place for a secret to leak in. Does your handler's secret stripping apply to files created under `episodes/`? (It does here, because all creates go through the base handler.)
- (added 2026-11) A consolidator that reads text which came from untrusted tool output may turn a poisoned entry into a "merged fact". Name the review or source check you would add.
- (added 2026-11) The backup folder holds a full copy of memory, including anything sensitive. Who can read it, and when is it deleted?

### Performance (cost and speed)

- Memory that only grows. Is there an expiry for files not accessed for a long time? Is there a cap on what `view` returns for a large folder, so the model can page with `view_range`?
- Many tiny files. Each `view` of the directory costs input tokens on every later turn. Does your prompt say not to create new files unless necessary?
- A memory file that holds the chat log. It grows each run and is read back in full each time.
- Facts the agent could cheaply re-derive stored anyway, so they cost tokens and can go stale.
- No turn cap, or one so high it does not limit spend. Each turn resends the whole message list.
- The model views the whole directory on every run, as the API's instruction tells it to. Keep the directory small and the file names meaningful so that listing is cheap.
- Two processes writing the same store at the same time are not safe in this design. Name it.
- (added 2026-11) A consolidation pass is one more model call that reads all memory files, so its token cost grows with memory size. Do you cap what it reads, or run it only when memory has changed?
- (added 2026-11) Consolidating every turn adds latency and cost. Run it at session end or in the background, and accept that updates are delayed.
- (added 2026-11) Each pass leaves a dated backup folder, so disk use grows. Is there a clean-up rule?
- (added 2026-11) `snapshot` reads every file into memory. Fine for a prototype, but name the limit for a large store.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
