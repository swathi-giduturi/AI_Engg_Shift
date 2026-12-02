# 5.3 Rubric — grade your own exercise

Use this on your `build_api.py` and `server.py` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code, the line of check output, or the Inspector result that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_api.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `build_api.py` imports nothing from `mcp`, and can be used with plain Python | Check 2a; checks 1a to 1l ran without a server |
| M3 | The server object is `MCPServer("builds")` from `from mcp.server import MCPServer`, and the file runs with `mcp.run(transport="stdio")` | Checks 2c, 2f; read the import line |
| M4 | Three tools named `get_build`, `list_builds` and `retry_build`, each with `@mcp.tool()`, type hints, a `str` return type and a docstring | The Inspector's tool list |
| M5 | The allowed values of `status` and the range of `limit` are in the type hints and show in the schema: an enum with four values, `minimum` 1, `maximum` 20, default 5, only `status` required | The schema in the Inspector |
| M6 | A bad `limit` or `status` is refused before your function runs, with no `if` check of yours | Inspector calls 7 and 8; read the body of `list_builds` |
| M7 | Unknown ID, not retryable and timeout each arrive as a result marked as an error, with your own message | Inspector calls 2, 3, 10, 11, 12 |
| M8 | No result anywhere contains `Error executing tool` | All 13 Inspector calls |
| M9 | No tool returns an error message as a normal result | Search `server.py` for `return` and read each one |
| M10 | Every API call has a 2-second timeout, and the slow ID answers in about 2 seconds | Inspector call 3; check 2e |
| M11 | No `print(` in `server.py` | Check 2b |
| M12 | No tool returns the `log` field or part of it | Inspector calls 1, 4, 13; check 2g |
| M13 | No secret, key or password in any file | Read both files. There is nothing to hide in this exercise, so there should be nothing that looks like one |

**Added 2026-11 (Part B, the Inspector CLI script).** Needed if you did Part B.

| # | Item | How to prove it |
|---|---|---|
| M14 | `check_errors.sh` puts `--cli` first in every Inspector command, and runs assertions 1 to 8 with one `PASS` or `FAIL` line each | Read the script; run it |
| M15 | It asserts exit code `5` for unknown ID, slow ID, passed-build retry and unknown tool, and `0` for the good calls | Run it; read each assertion |
| M16 | It reads the error JSON from the last line of stderr (`tool_is_error`, `tool_not_found`) | Read the script |
| M17 | It checks that the payload does not contain `Error executing tool`, so an escaped exception is caught | Break `server.py` by removing one `except` branch and see a `FAIL` |
| M18 | The script exits non-zero when a check fails, and the stderr temp file is removed | Read the end of the script |

**Added 2026-11-27, deepening (Part C: typed results, a safe write tool, a rate limit, in-process tests).** Needed if you did Part C.

| # | Item | How to prove it |
|---|---|---|
| M19 | `uv run pytest -q` ends with `6 passed`, twice in a row | Run it two times |
| M20 | `get_build_data` returns a Pydantic model built from named fields, and its `structured_content` has exactly `id`, `branch`, `status`, `minutes` | Test 2; read the line that builds the model |
| M21 | A `ValidationError` in `get_build_data` becomes a `ToolError`, not a crash | Read the `except ValidationError` branch |
| M22 | `start_build` returns the first build for a repeated `request_id` and creates none | Test 4; read `BuildAPI.start` |
| M23 | `start_build` has all four annotation hints set, each with a stated reason, and its docstring says it changes data | Read the decorator and the comment |
| M24 | The limiter is called as the first line of `start_build`, refuses with a `ToolError` that gives a wait time, and is tested as a class | Read the tool; test 5 |
| M25 | The server file still has no `print(`, `build_api.py` still imports nothing from `mcp`, and `server.py` still has exactly three tools | Checks 2a and 2b; assertion 1 of the Part B script still passes |
| M26 | You broke the code three ways and each break failed at least one test | Your notes from "How to check it works", Part C |

Check 3 (Claude Code) is not a must-have, because it needs a working Claude Code login. If you did it, use it as evidence for Q1 and Q4 below. If you did not, write "check 3 not done" in your notes.

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20 for Q1 to Q10, or 24 if you did Part B (Q11 and Q12, added 2026-11), or 32 if you also did Part C (Q13 to Q16, added 2026-11-27).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Docstrings written for a model | Each says what the tool does, when to use it, and which tool to use instead. In check 3, Claude picked the right tool for a vague request |
| Q2 | Argument descriptions | `build_id` has a `Field(description=...)` with an example ID in every tool that takes it |
| Q3 | Error messages | Each names what was wrong (with the value given) and what to do next. None is only "failed", "not found" or "invalid input" |
| Q4 | The not-retryable message stops a loop | It says why, and tells the model not to try again for that build. In check 3, Claude did not repeat the call |
| Q5 | Only expected exceptions are caught | Three named exceptions. No bare `except:` and no `except Exception` |
| Q6 | An empty result is a normal result | `No cancelled builds.` is returned, not raised |
| Q7 | Thin tools | The tools hold no data and no build-system rules. "Only failed builds, only once" is in `BuildAPI.retry` |
| Q8 | No repetition that can drift | The one-line format, the not-found text and the timeout value each exist in one place |
| Q9 | The write tool is marked as one | The docstring of `retry_build` says it changes data and says when not to use it |
| Q10 | Logging | A `logging` logger is used for at least one line per tool call, and no log line contains a `log` field |
| Q11 (added 2026-11) | Tests that break when the code breaks | Both deliberate breaks from Part B are caught, and you can say which assertion caught each and why the exit code alone missed one |
| Q12 (added 2026-11) | Honest about the Inspector's limits | Assertion 8 does not claim an exit code that the sources do not give; the script comment says what the Protocol tab showed; the "retry twice" gap is explained, not hidden |
| Q13 (added 2026-11-27) | The write tool is honest | Annotations match what the code does and each value has a reason; the description says "repeated key returns the first build"; a test would fail if the code stopped doing so |
| Q14 (added 2026-11-27) | Typed results leak nothing | The model is built from named fields; no `log`; the failure path is a `ToolError` with "do not retry" where retrying cannot help |
| Q15 (added 2026-11-27) | Tests are independent and aimed | Own keys per test; the limiter is tested as a class; no test depends on run order; `list_tools()` use is checked against the real attribute names |
| Q16 (added 2026-11-27) | Written answers show judgement | C5 answers name the overlap and a decision, put `properties` at the root with presence-only `oneOf` branches, say what happens on a reused key with new arguments, and name at least three limiter gaps without claiming the SDK or spec has an algorithm |

Maximum: 20 for Q1 to Q10, 24 with Part B (Q11, Q12), 32 with Part C as well (Q13 to Q16).

**Reading your score:** 16 to 20 with all must-haves is a strong answer (with Part B, 19 to 24; with Parts B and C, 26 to 32). 11 to 15: fix the zeros and re-run the checks (with Part B, 13 to 18; with Parts B and C, 18 to 25). 10 or below: redo the lesson sections that match your zeros before moving on (with Part B, 12 or below; with Parts B and C, 17 or below).

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is the data dictionary, or a rule such as "only failed builds can be retried", inside `server.py`? Then the internal system cannot be tested without MCP, and other code can skip the rule.
- Does `build_api.py` know about models? An API exception whose message says "call list_builds" has mixed the two layers. The API reports facts. The server writes the advice.
- Is one `BuildAPI` object shared by the tools, or does each call create a new one? A new one per call loses the result of every retry.
- Can you say which layer catches each bad input: the schema, or your code? If you cannot, re-read lesson section 3.4.
- Is the timeout value written in several places, or in a message that no longer matches the number?
- Does any tool depend on another tool having been called first? `retry_build` must be safe when called cold, because the model decides the order.
- Would this be better as a tool inside one program's own loop (topic 2.2)? For one user, yes. Write one sentence on why a server is justified here.
- (added 2026-11) Is the debug order written down: Inspector first (Tools, Protocol, Console), then the target client? Do you know that the Inspector starts the server from your own shell, so a pass there does not prove the registered command works from another folder?
- (added 2026-11) Does your script depend on state from an earlier call? Each CLI run starts a new server process, so it cannot.
- (added 2026-11-27) Is the idempotency rule in `BuildAPI`, next to the data, or only in the tool? In the tool, another caller of the API can skip it.
- (added 2026-11-27) Did you add `get_build_data` next to `get_build` without deciding which one a model should use? Overlapping tools make the choice random. Is the decision written in the docstrings?
- (added 2026-11-27) Is the limiter a module-level object shared by all calls and all tests? Then it is global state: say so, and say what changes for per-caller limits.
- (added 2026-11-27) Does the tool set stay stable? Tools registered in one fixed order, and a test that fails when a name or the order changes, protect prompt-cache hits and deliberate schema changes.
- (added 2026-11-27) State that survives only in memory (keys, limiter counts) is lost on restart and not shared between processes. Is that written down as a limit?

### Code

- A `return "Error: ..."` or `return f"Could not ..."` on a failure path. It arrives as a success.
- A missing `except` branch for one of the three expected failures in one of the tools. The usual one is the timeout branch in `retry_build` or `list_builds`.
- `except Exception` or a bare `except:`. It turns your own bugs into friendly messages and hides them.
- `status: str` or `limit: int` with `if` checks in the body. The rule is then missing from the schema.
- A default on `status`, or no default on `limit`. Check the `required` list in the Inspector.
- `asyncio.wait_for` around the wrong thing, for example around a function call that was already awaited.
- `time.sleep` used where `asyncio.sleep` is needed, in the API class. It blocks the whole server while it waits.
- A plain `def` tool that tries to call the async API without `await`.
- An import of `FastMCP`, copied from an older tutorial.
- A `print(` left in from debugging, including inside the `if __name__ == "__main__":` block.
- (added 2026-11) A mode flag (`--cli`) placed after the server command.
- (added 2026-11) `$?` read after another command has run, so it holds the wrong exit code.
- (added 2026-11) Passing both `--tool-arg` and `--tool-args-json` in one call. They are mutually exclusive.
- (added 2026-11) Only the exit code checked. An escaped exception and a `ToolError` both exit `5`.
- (added 2026-11) A stray `print()` in `server.py` left in after the Part B experiment.
- A sort that works by accident. Do builds still come newest first after a retry adds `B-2046`?
- (added 2026-11-27) `BuildData(**build)` instead of named fields. It works today and leaks the day someone adds a field.
- (added 2026-11-27) A `ValidationError` left to escape. The model then gets only "Error executing tool get_build_data".
- (added 2026-11-27) `idempotent_hint=True` set with no stored key behind it. The hint enforces nothing, so the claim must be true in code.
- (added 2026-11-27) An `await` between the key lookup and the write in a real backend call. Two simultaneous retries can both pass the check.
- (added 2026-11-27) `limiter.check()` placed after the work, or after a log line about work, so refused calls still cost something.
- (added 2026-11-27) A test that uses the shared tool limiter in a loop. It uses up the budget for every later test and fails on the second run.
- (added 2026-11-27) `Audio(data=...)` or `Image(data=...)` with no `format=` when the bytes are not the default type (lab step 21). Nothing raises.
- (added 2026-11-27) A `ctx` parameter used inside a helper function. It is injected only into the registered function, so pass it as an argument.
- (added 2026-11-27) Type rules inside `oneOf` branches in a hand-written schema. They are not enforced for the branch that does not match.

### Security

- **Validation.** The spec says a server MUST validate all tool inputs. Which inputs does your schema validate, and which does your code validate? `build_id` is a free string. What happens with an empty string, or a 10,000-character string? (Here: a not-found error that repeats the string back. Is that message still short?)
- **Access control and rate limits.** The spec requires both. This exercise has neither. `retry_build` changes data and anyone who can connect can call it as often as they like. You are not asked to fix this here. You are asked to write it down as a known gap. Topics 5.6, 5.7 and 10.2 cover it.
- **Error text.** Does any error message contain a stack trace, a file path, a Python exception class name, or text from a `log` field? If you pass an API exception's message through with `str(exc)`, do you know every string it can hold?
- **Output.** The spec says to sanitize tool outputs. A build log is text written by other programs and people. If a tool returned it, a line in a log could try to instruct the model. Returning four known fields removes that path. Does any of your tools return a field you did not choose on purpose, for example by formatting the whole dictionary?
- **Hints are not protection.** If you added annotations such as a read-only hint, nothing enforces them. The check that a build may be retried must be in code.
- **The Inspector itself (added 2026-11).** Its backend can start processes on your machine. Did you use `DANGEROUSLY_OMIT_AUTH=true` or `HOST=0.0.0.0` anywhere? Did you open the printed URL with its token? Did you end the sessions (Terminate, or close the tab and wait 60 seconds) so no stdio server process stays running?
- **Inspector secrets (added 2026-11).** Stdio `env:` values saved in the Inspector go to the OS keychain, or with no keychain to `~/.mcp-inspector/secrets.json` unencrypted. Did you put any value like a key in the script or in the Inspector? There should be none.
- **Write tools (added 2026-11-27).** `start_build` creates data and anyone who can connect can call it, up to the limiter. Annotations such as `destructive_hint=False` are hints; clients should not base decisions on annotations from an untrusted server. Is the safe-retry rule enforced in code and tested, not only described? What stops a caller from reusing a key with other arguments?
- **Rate limit and access control (added 2026-11-27).** The spec says servers MUST rate limit tool invocations and implement proper access controls, and gives no algorithm. Your limiter is global and in memory. Does your answer to C5.4 say that it cannot tell callers apart, and that identity must come from your authorization layer, not from `ctx.headers` (client-supplied)? Is a refusal message free of internals?
- **Typed output (added 2026-11-27).** The spec says servers MUST sanitize tool outputs. Does the typed model carry only fields you chose? Is `structured_content` checked in a test for the absence of `log`?
- **Schemas (added 2026-11-27).** Any `$ref` in a hand-written schema must not point to a URL: implementations must not fetch it, and an unresolved external `$ref` should be rejected. Did you keep schemas small and flat?
- **Secrets.** There are none in this exercise. If you added an environment variable for any reason, it must not appear in a log line or an error message.
- **Sharing.** If you put this server in a project `.mcp.json`, everyone on the project gets a tool that writes data. Would you share it as it is?

### Performance (cost and speed)

- **Output size.** What is the largest result `list_builds` can return? With 20 builds and four fields each, it is about 20 short lines. With the `log` field it would be about 76,000 characters, past the 50,000-character point where Claude Code replaces a text result with a file path, and far past the 10,000-token warning.
- **The upper bound on `limit`.** Is it in the schema? Without it the model can ask for everything.
- **The timeout.** Is every API call covered? One uncovered call can hold a tool call open for as long as the backend hangs.
- **Error length.** Claude Code cuts error text longer than about 11,000 characters. Are all of yours a sentence or two?
- **Docstring length.** The description is sent to the model with the tool definitions. Detail that helps the model choose is worth it. Repetition is not.
- **Blocking.** Is every slow step awaited? A blocking call in an `async def` tool stops the server from doing anything else until it returns.
- **Script speed (added 2026-11).** Every CLI call starts `npx` and a new server process, so the script takes seconds per assertion. Is that acceptable for a check you run often? Does the timing bound for the slow ID leave room for that start-up and still prove the 30-second hang did not happen?
- **Tool count and descriptions (added 2026-11-27).** Each tool definition is sent to the model, and the sources say selection accuracy degrades with more than 30 to 50 tools loaded, with tool search matching on names and descriptions. Five tools is fine. Is every description worth its tokens, and does it say when not to use the tool?
- **Rate limit versus concurrency (added 2026-11-27).** A rate limit counts arrivals per window; a semaphore caps simultaneous calls. Does `start_build` need a concurrency cap too? A slow build system with many simultaneous retries is a different load from a fast one with many sequential calls.
- **Listing (added 2026-11-27).** `MCPServer` returns every tool in one page. Is that fine for your tool count? What would force paging? Is the order stable, so prompt caching still works?
- **Test speed (added 2026-11-27).** In-process tests start no subprocess and no Node.js, so they run in about a second. The Part B script starts `npx` and a new server for every assertion. Which one belongs in a commit hook, and which in a nightly run?
- **Round trips.** Does a common question need two tool calls where one would do? "Which builds failed?" should need one call, because `list_builds` already returns status, branch and minutes.

---

## 4. After grading

1. Fix every must-have gap and re-run check 1 and check 2.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
