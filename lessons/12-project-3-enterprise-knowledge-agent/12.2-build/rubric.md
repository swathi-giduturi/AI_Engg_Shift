Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 12.2 Build: rubric

Mark each item Yes, Partly or No. For each Yes, point to a test, a file or an output. "It works on my machine" is not evidence.

## Must have

All of these must be Yes to pass.

- [ ] A synthetic corpus with at least 20 chunks, at least 4 access groups and at least 3 users.
- [ ] The command line takes a user and a question and prints an answer.
- [ ] Answers cite chunk IDs.
- [ ] The permission rule runs in your retrieval code, before text reaches the model.
- [ ] A no-model test loops over every user and every chunk and passes.
- [ ] A model test shows the allowed user gets a marker word and the denied user does not, over at least 3 runs.
- [ ] The model has no way to choose the user. The tool input has no user field.
- [ ] `tools=[]` or an equivalent restriction removes built-in tools. A canary test shows a denied write did not happen.
- [ ] `max_turns` and `max_budget_usd` are set. A capped run keeps its row.
- [ ] Memory is per user. User B cannot read user A's memory.
- [ ] Memory survives a restart. The three-run test (store, read in a new process, correct) passes.
- [ ] A correction replaces the old fact.
- [ ] Memory refuses a path outside the user's folder. Memory refuses a fake secret.
- [ ] Tracing works: a `handle_request` span with a request ID, with `claude_code.interaction` under it, seen in a collector.
- [ ] A planted tool failure is found from the trace.
- [ ] No secret in code, logs, memory or traces. The key is read from the environment.
- [ ] Your own record of checks, `build-notes.md`, lists each check and its result.

## Quality items

These show care. Aim for most of them.

- [ ] The tool returns small results, and says how to narrow the search when it truncates.
- [ ] Handler errors return `is_error: True` with a message that tells the model what to try.
- [ ] The tool is marked read-only.
- [ ] A search log exists per request, not shared.
- [ ] Runs with no search are flagged. An answer with an empty `searches` list is a warning sign.
- [ ] The "nothing visible" answer does not hint that restricted documents exist.
- [ ] Each memory entry has a date and a source.
- [ ] Memory has a size cap and an expiry rule, even if simple.
- [ ] The trace carries a pseudonymous user attribute, with the value percent-encoded.
- [ ] Trace content flags are off, and you checked.
- [ ] The injection test passes: a visible chunk with hostile instructions did not expose a restricted one.
- [ ] Tests are repeatable and need no model where possible.
- [ ] The code has clear modules: corpus, permission, tools, memory, tracing, run.
- [ ] Versions are pinned and written in the README.
- [ ] `design/changes.md` explains every difference from the design.

## Gaps to look for

Read your code and your tests. Look for these.

### Architecture

- A permission rule that lives only in the prompt or in the tool description.
- A tool built once for all users, with the user passed as an argument.
- Memory, retrieval and permission code tangled in one file, so no test can reach them alone.
- Memory on one SDK and the agent on another, with no stated reason or glue.
- A shared global (search log, current user) that breaks when two requests overlap.
- A design that works only in the happy path. No answer for cap hit, tool failure or empty result.
- Tracing added in a way that changes behaviour.

### Code

- Tests that check the model's words, not the effect. A model may say "I cannot", or try another route.
- Tests that only prove the denied side. A system that blocks everything passes them.
- One run treated as proof.
- Only `success` results kept. Capped runs lost.
- `result` used without checking for `None`.
- No `try/except` around `query()`.
- A tool handler that lets a raw exception reach the model.
- Path validation by string matching only. It should resolve the path and check it is inside the folder.
- Memory that adds a second, contradicting fact on a correction.
- Hard-coded model names, endpoints or ports with no config.

### Security

- A restricted chunk leaking through a title, an ID, a count, or an error message.
- A restricted chunk taking a top-k slot, so results are wrong or leak by absence.
- `allowed_tools` treated as a restriction. It only approves.
- Built-in tools left on.
- A subagent with no tool list, which inherits every tool.
- Memory written from document text (poisoning).
- Secrets accepted into memory because "the model usually refuses".
- One memory folder for all users, or a folder named after a real person.
- Real names or emails in spans.
- Trace content flags turned on with anything but synthetic data.
- The API key in a file, a log, a test, or a shell history line you pasted into notes.
- Settings files from your machine silently changing the test result. Check `setting_sources`.

### Performance

- No turn cap or no dollar cap.
- A tool that returns too many chunks per call, so input grows fast with each search.
- Near-duplicate searches for a simple question. Check the logged queries.
- No worst-case arithmetic before a batch.
- Running tests with a model that could run without one.
- Export interval left at the default in a short script, so spans are lost.
- Export errors hidden because the diagnostic switch is off.

## Result

- Pass: every must-have is Yes.
- Not yet: any must-have is Partly or No.

List your top three gaps in `build-notes.md`. You carry them into 12.3.
