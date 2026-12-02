Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.8 Worked reference answers

Compare decisions, not wording. Your code can differ and still be right if it passes the checks and meets the rubric.

---

## Part 1 — The exercise: `research_agent.py`

Learning prototype. Not production code.

```python
"""Research-notes agent: web search, code execution, a notes tool, a cost report.
Learning prototype."""
import re
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_REQUESTS = 8  # counts pause_turn continuations too

# claude-sonnet-5-5 prices from the lesson. Code execution container time and
# caching are ignored on purpose (free allowance / not used in this exercise).
PRICE_INPUT_PER_MTOK = 2.0
PRICE_OUTPUT_PER_MTOK = 10.0
PRICE_PER_1000_SEARCHES = 10.0

NOTES = []

CLIENT_TOOLS = [
    {
        "name": "notes_save_note",
        "description": (
            "Save one short research note and return its title. Use it after you have "
            "found a fact worth keeping. Do not use it to answer a question, or to save "
            "anything you have not checked. title is a short name for the note, 1 to 100 "
            "characters. text is the note body, 1 to 2000 characters. Saving cannot be "
            "undone, and the same title can be saved twice."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Short note name, 1-100 chars"},
                "text": {"type": "string", "description": "Note body, 1-2000 chars"},
            },
            "required": ["title", "text"],
        },
    },
]
SERVER_TOOLS = [
    {"type": "web_search_20250305", "name": "web_search", "max_uses": 2},
    {"type": "code_execution_20250825", "name": "code_execution"},
]
TOOLS = CLIENT_TOOLS + SERVER_TOOLS

SEARCH_TOOL = {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}


def _check_text(tool_input, key, limit):
    value = tool_input.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{key} must be a non-empty string. Send {key} as text.")
    if len(value) > limit:
        raise ValueError(f"{key} is {len(value)} characters; the limit is {limit}. Shorten it.")
    return value


def run_tool(name, tool_input):
    """Client tool dispatcher. Returns a dict. Raises on any failure."""
    if name == "notes_save_note":
        title = _check_text(tool_input, "title", 100)   # validate both before saving either
        text = _check_text(tool_input, "text", 2000)
        NOTES.append({"title": title, "text": text})
        return {"saved": title}
    match = re.fullmatch(r"crm_action_(\d+)", name)
    if match and int(match.group(1)) < 100:
        record_id = tool_input.get("record_id")
        if not isinstance(record_id, str) or not record_id:
            raise ValueError("record_id must be a non-empty string such as 'R-9'.")
        return {"status": "done", "action": name, "record_id": record_id}
    raise ValueError(f"Unknown tool {name!r}. Known tools: notes_save_note, "
                     "crm_action_0 to crm_action_99.")


def _searches(usage):
    stu = getattr(usage, "server_tool_use", None)
    return (getattr(stu, "web_search_requests", 0) or 0) if stu else 0


def estimate_cost(usage):
    tokens = (usage.input_tokens * PRICE_INPUT_PER_MTOK
              + usage.output_tokens * PRICE_OUTPUT_PER_MTOK) / 1_000_000
    return tokens + _searches(usage) * PRICE_PER_1000_SEARCHES / 1000


def find_search_errors(content):
    codes = []
    for block in content:
        if block.type == "web_search_tool_result":
            inner = block.content
            if getattr(inner, "type", None) == "web_search_tool_result_error":
                codes.append(inner.error_code)
    return codes


def run_agent(task, client, tools=None):
    tools = TOOLS if tools is None else tools
    messages = [{"role": "user", "content": task}]
    report = {"status": "stopped", "text": "", "requests": 0, "web_searches": 0,
              "cost_usd": 0.0, "search_errors": []}
    for request_no in range(1, MAX_REQUESTS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=2048, tools=tools, messages=messages
        )
        report["requests"] = request_no
        report["web_searches"] += _searches(response.usage)
        report["cost_usd"] += estimate_cost(response.usage)
        report["search_errors"] += find_search_errors(response.content)
        report["text"] = "".join(b.text for b in response.content if b.type == "text")
        print(f"request {request_no}: stop_reason={response.stop_reason} "
              f"blocks={[b.type for b in response.content]}")

        reason = response.stop_reason
        if reason == "end_turn":
            report["status"] = "done"
            return report
        if reason == "max_tokens":
            report["status"] = "cut_off"
            return report
        if reason == "refusal":
            report["status"] = "refused"
            return report
        if reason == "pause_turn":
            messages.append({"role": "assistant", "content": response.content})
            continue                                   # same tools, no user message
        if reason == "tool_use":
            results = []
            for block in response.content:
                if block.type != "tool_use":           # skips server_tool_use, text, results
                    continue
                try:
                    out = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(out)})
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
            if not results:                            # nothing we are allowed to answer
                return report
            messages.append({"role": "assistant", "content": response.content})
            messages.append({"role": "user", "content": results})
            continue
        return report                                  # any other stop reason: "stopped"
    return report                                      # cap reached: "stopped"


def make_crm_tool(i):
    return {
        "name": f"crm_action_{i}",
        "description": f"Fake CRM action number {i}. Stub tool for a token test.",
        "input_schema": {"type": "object",
                         "properties": {"record_id": {"type": "string"}},
                         "required": ["record_id"]},
    }


def build_tool_set(n=50, keep_loaded=3):
    if n < 10:
        raise ValueError("Tool search is for 10 or more tools. With fewer, send them all normally.")
    if n > 100:
        raise ValueError("This exercise supports at most 100 tools (crm_action_0 to crm_action_99).")
    tools = [make_crm_tool(i) for i in range(n)]
    deferred = [dict(t, defer_loading=True) for t in tools[keep_loaded:]]
    return [SEARCH_TOOL] + tools[:keep_loaded] + deferred   # ALL n definitions are sent


def compare_tool_tokens(client, n=50):
    with_search = build_tool_set(n)
    plain = [{k: v for k, v in t.items() if k != "defer_loading"}
             for t in with_search if "input_schema" in t]
    ask = [{"role": "user", "content": "Run crm_action_42 on record R-9."}]
    a = client.messages.create(model=MODEL, max_tokens=512, tools=plain, messages=ask)
    b = client.messages.create(model=MODEL, max_tokens=512, tools=with_search, messages=ask)
    return a.usage.input_tokens, b.usage.input_tokens


if __name__ == "__main__":
    client = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY from the environment
    if sys.argv[1:] == ["--compare"]:
        without, with_search = compare_tool_tokens(client)
        print("without tool search:", without)
        print("with tool search:   ", with_search)
    else:
        result = run_agent(sys.argv[1], client)
        print(result["text"])
        print({k: v for k, v in result.items() if k != "text"})
        print("NOTES:", NOTES)
```

One note on the tool result `content`: the 2.2 loop used `json.dumps(out)`. Either `json.dumps` or `str` gives a string, which is what `content` needs. `json.dumps` is cleaner for the model to read; use it if you prefer.

### Reasoning for each decision

**Why `SERVER_TOOLS` has no `input_schema`.** Anthropic supplies the schema and description for server tools. You give `type`, `name` and options. Adding your own schema would be wrong and the check script rejects it.

**Why the loop filters on `block.type != "tool_use"` and `continue`s.** A `server_tool_use` block has an `id` that looks like a tool call, but the API ran it already, or will run it after your reply in a mixed turn. Sending a `tool_result` for a `srvtoolu_` id is rejected. Filtering on type means the same code handles three cases: only client calls, only server calls (no `tool_use` stop at all), and mixed.

**Why `pause_turn` appends and continues with no user message.** `pause_turn` means "I am not finished; send me back what I gave you". The assistant content goes back as is, with the same `tools`, and Claude resumes. It must count against `MAX_REQUESTS`, because a continued turn can pause again; the cap is the guard against paying for endless continuations. `response.content` is appended unchanged because web search results carry `encrypted_content` and a changed copy gives a 400. The check uses `is` to confirm you did not rebuild the list.

**Why the same `tools` on every request.** The docs describe a 400 when a server tool is still waiting (a paused turn ending in an unrun `server_tool_use`, or a mixed-turn resume): "a resume request that no longer defines the waiting server tool fails with a 400". The offline `fake_client.py` enforces this more strictly, for any history. What happens after a finished search is not documented, so the safe practice is to send the same `tools` every time. Do not trim `tools` to save tokens. Tool search is the sanctioned way to cut definition tokens.

**Why the mixed-turn reply holds only `tool_result` blocks.** In a mixed turn the API deferred the server tool. Your reply, with only `tool_result` blocks for your client calls and the same `tools`, lets the API run it. Text after the results gives a 400 about a `srvtoolu_` id without a result block.

**Why an empty `results` list stops the run.** If `stop_reason` is `tool_use` and you have nothing to answer, sending an empty user message is a 400. Stopping with status `stopped` makes the problem visible instead of crashing.

**Why `estimate_cost` handles `server_tool_use` being missing.** The field can be absent or `None` on responses that used no server tool. The guard stops a `TypeError` in the cost code from breaking a working agent. The cost model is: input tokens plus output tokens plus $10 per 1,000 searches. Search results are input tokens, so they are in the first part. Code execution container time is left out because it sits in the free allowance (1,550 free hours per organization per month); a real report would add it when the allowance is used up.

**Why the search error check looks inside the block.** A web search error arrives with HTTP 200 as a `web_search_tool_result_error`, so `try` / `except` never sees it. An empty `content` list means no matches, not an error. A search that failed with an error is not billed, but it still counts toward `max_uses`.

**Why `max_uses` is 2.** It is the in-code cost cap per turn. Failed searches count. Going over gives `max_uses_exceeded` in the result block, with no exception.

**Why `build_tool_set` keeps exactly 3 loaded and rejects `n < 10`.** The docs recommend 3 to 5 non-deferred tools, require at least one, and say never defer the search tool. They advise tool search for 10 or more tools and to skip it under 10. All `n` definitions are still sent; tool search saves tokens that reach the model, not request size. No `cache_control` is added, because a deferred tool cannot carry it.

**Why `compare_tool_tokens` removes `defer_loading` for the plain list.** The "before" request is the normal 2.6 baseline: every tool loaded, no search tool. The "after" request is the same tools with deferral. The difference in `usage.input_tokens` is your measured saving. With tiny fake tools it will be modest; the docs' 85 percent is for a large real setup.

**Where `crm_action_*` is handled.** The discovered tool arrives as an ordinary client `tool_use` block. The same `run_tool` dispatcher handles it. The loop never knows tool search happened, except that it skipped the `server_tool_use` block.

### What to compare with your version

- Did you handle `pause_turn` by appending and looping, and count it against the cap?
- Is the results list built from `tool_use` blocks only?
- Does `report["cost_usd"]` match `searches / 1000 * 10` plus tokens when you work an example by hand (check 4a)?
- Did you write down the gap between your estimate and the Console in check 6? A gap is normal; explaining it is the skill.

---

## Part 2 — The debug task: `buggy_server_agent.py`

### Fault 1 — answering a `server_tool_use` block (lesson mistake 1)

**Symptom.** Scenario A fails, but not first with this fault. With the given `fake_client.py`, the first crash in A is `Simulated 400: a server tool was used but no web_search tool was provided` (that is fault 3, because `tools = CLIENT_TOOLS` is set before the second request). The `Simulated 400: a tool_result was sent for a server tool id` message appears only once fault 3 is fixed.

**Cause.** `if block.type in ("tool_use", "server_tool_use"):`. The loop builds a result for every block that looks like a call. `run_tool` then raises "Unknown tool: web_search", and the `except` branch turns that into a `tool_result` for a `srvtoolu_` id, which the API rejects.

**Fix.**

```python
            if block.type == "tool_use":
```

**Why.** The API runs server tools. You never answer a `srvtoolu_` id. In a mixed turn the `server_tool_use` block has no result yet; that is expected, and your reply holds only `tool_result` blocks for client calls.

**Proof.** Fix fault 3 first, run `repro.py`: A now fails on the `tool_result` for a `srvtoolu_` id. Apply this fix and A prints `PASS`.

### Fault 2 — treating `pause_turn` as the end (lesson mistake 2)

**Symptom.** Scenario B returns "Looking." after one request.

**Cause.** `if response.stop_reason != "tool_use": break`. Every stop reason other than `tool_use` leaves the loop, including `pause_turn`, which means "not finished".

**Fix.** Add a branch before it:

```python
        if response.stop_reason == "pause_turn":
            messages.append({"role": "assistant", "content": response.content})
            continue
        if response.stop_reason != "tool_use":
            break
```

**Why.** The server-side loop paused a long turn. You pass the paused content back as an `assistant` message with the same `tools`, and Claude continues. The loop is already capped by `range(MAX_TURNS)`, and the `continue` uses one of those turns, so pauses cannot run forever.

**Proof.** Scenario B prints `PASS` for the final answer and for 2 requests.

### Fault 3 — dropping the server tool from `tools` (lesson mistake 4)

**Symptom.** Scenario C fails the "same tools" check. Scenario A crashes first with `Simulated 400: a server tool was used but no web_search tool was provided` (the fake enforces this more strictly than the docs, which describe the 400 for a still-waiting server tool, as in A's mixed turn).

**Cause.** `tools = CLIENT_TOOLS` at the bottom of the loop, with the comment "the search already ran". Later requests no longer carry `web_search`, while the history may hold `server_tool_use` blocks that need it.

**Fix.** Delete that line (and the `tools = ALL_TOOLS` variable if you like; passing `ALL_TOOLS` directly is simpler).

**Why.** Send the same `tools` array on every request. If your problem is that too many definitions cost tokens, use tool search with `defer_loading`, not trimming.

**Proof.** Scenario C prints `PASS` for the same-tools line. Scenario A then moves on to the `tool_result` error (fault 1) until that is fixed, after which A prints `PASS`.

### Final expected output of `repro.py`

```text
PASS  A returns the final text
PASS  A saved one note
PASS  B returns the final answer, not the partial text
PASS  B made 2 requests
PASS  C returns the final text
PASS  C sent the same tools on every request
```

### Lessons beyond the three faults

- The faults hid each other. That is typical for loop bugs: fix one, re-run everything.
- A `pause_turn` bug shows no error at all. Only a test that scripts a paused turn can catch it; that is why the offline scripted client is worth having.
- The code has other gaps that are not planted: no `max_tokens` or `refusal` branch, no cost report, no check for search errors in the body, and a note tool that does not check the length of `text`. The exercise covers them.

---

## Part 3 — Exercise Part C: `builtin_tools.py` (added 2026-11, deepening)

Learning prototype. Not production code. It was not run by the content team; it was written against `check_part_c.py` and the stand-in `ptc_fake.py`, so run `python check_part_c.py` and expect 36 checks (35 `PASS` and one `SKIP` if your system cannot create symlinks).

```python
"""Part C: a programmatic tool calling loop, a safe text editor, output file ids.
Learning prototype."""
import pathlib
from concurrent.futures import ThreadPoolExecutor, wait

MODEL = "claude-sonnet-5-5"
DENIED = ("Error: Permission denied. Cannot write to file.", True)


def _call_handler(fn, tool_input, deadline):
    """Run fn in a worker thread. Return (string, "ok" or "error")."""
    pool = ThreadPoolExecutor(max_workers=1)
    try:
        future = pool.submit(fn, tool_input)
        done, _ = wait([future], timeout=deadline)
        if not done:                                   # stuck: answer now, do not wait for it
            return (f"Error: tool did not answer within {deadline} seconds. "
                    "Try a smaller request."), "error"
        try:
            return str(future.result()), "ok"
        except Exception as exc:
            return f"Error: {exc}", "error"
    finally:
        pool.shutdown(wait=False)


def run_ptc(client, task, tools, handlers, max_round_trips=6, tool_deadline=1.0):
    messages = [{"role": "user", "content": task}]
    container_id = None
    calls = []
    report = {"status": "stopped", "text": "", "round_trips": 0,
              "container_id": None, "tool_calls": calls}
    for n in range(1, max_round_trips + 1):
        kwargs = dict(model=MODEL, max_tokens=4096, messages=messages, tools=tools)
        if container_id:
            kwargs["container"] = container_id         # never on the first request
        response = client.messages.create(**kwargs)
        container = getattr(response, "container", None)
        if container:
            container_id = container.id
        report["round_trips"] = n
        report["container_id"] = container_id
        report["text"] = "".join(b.text for b in response.content if b.type == "text")

        reason = response.stop_reason
        if reason == "end_turn":
            report["status"] = "done"
            return report
        if reason == "pause_turn":
            messages.append({"role": "assistant", "content": response.content})
            continue                                   # same tools, no user message
        if reason == "tool_use":
            results = []
            for block in response.content:
                if block.type != "tool_use":           # Claude's code block gets no result
                    continue
                handler = handlers.get(block.name)
                if handler is None:
                    content, outcome = f"Error: unknown tool '{block.name}'", "error"
                else:
                    content, outcome = _call_handler(handler, block.input, tool_deadline)
                calls.append((block.name, outcome))
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": content})
            if not results:                            # nothing we may answer
                return report
            messages.append({"role": "assistant", "content": response.content})
            messages.append({"role": "user", "content": results})   # ONLY tool_result blocks
            continue
        return report                                  # any other stop reason: "stopped"
    return report                                      # cap reached: "stopped"


class SafeEditor:
    COMMANDS = ("view", "create", "str_replace", "insert")

    def __init__(self, root, max_characters=None):
        self.root = pathlib.Path(root).resolve()
        self.max_characters = max_characters

    def handle(self, inp):
        """Return (text, is_error). Never raises for bad input."""
        try:
            return self._handle(inp)
        except Exception as exc:                       # safety net for I/O surprises
            return f"Error: {exc}", True

    def _handle(self, inp):
        cmd, raw = inp.get("command"), inp.get("path")
        if cmd not in self.COMMANDS:
            return f"Error: unsupported command {cmd!r}", True
        if not isinstance(raw, str):
            return "Error: path is required and must be a string.", True
        path = (self.root / raw.lstrip("/")).resolve()
        try:
            path.relative_to(self.root)                # blocks ../ and symlinks that point out
        except ValueError:
            return DENIED

        if cmd == "view":
            return self._view(path, inp.get("view_range"))
        if cmd == "create":
            file_text = inp.get("file_text")
            if not isinstance(file_text, str):
                return "Error: file_text is required and must be a string.", True
            if path.exists():
                return f"Error: {path.name} already exists. Use str_replace to change it.", True
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(file_text)
            return f"File created at {path.name}", False
        if not path.is_file():
            return "Error: File not found", True
        text = path.read_text()
        if cmd == "str_replace":
            old, new = inp.get("old_str"), inp.get("new_str")
            if not isinstance(old, str) or not old or not isinstance(new, str):
                return "Error: old_str must be non-empty text and new_str must be text.", True
            n = text.count(old)
            if n == 0:
                return "Error: No match found for replacement. Please check your text and try again.", True
            if n > 1:
                return (f"Error: Found {n} matches for replacement text. "
                        "Please provide more context to make a unique match."), True
            path.with_name(path.name + ".backup").write_text(text)     # backup first
            path.write_text(text.replace(old, new))
            return "Successfully replaced text at exactly one location.", False
        lines = text.splitlines(keepends=True)         # cmd == "insert"
        at, insert_text = inp.get("insert_line"), inp.get("insert_text")
        if isinstance(at, bool) or not isinstance(at, int) or not 0 <= at <= len(lines):
            return f"Error: Invalid insert_line {at!r}. It should be within [0, {len(lines)}]", True
        if not isinstance(insert_text, str):
            return "Error: insert_text is required and must be a string.", True
        if at == len(lines) and lines and not lines[-1].endswith("\n"):
            lines[-1] += "\n"                          # do not glue onto an unterminated last line
        lines.insert(at, insert_text)
        path.write_text("".join(lines))
        return "Successfully inserted text.", False

    def _view(self, path, view_range):
        if path.is_dir():
            return "".join(f"{p.name}\n" for p in sorted(path.iterdir())), False
        if not path.is_file():
            return "Error: File not found", True
        text = path.read_text()
        if view_range is not None:
            if (not isinstance(view_range, (list, tuple)) or len(view_range) != 2
                    or not all(isinstance(i, int) and not isinstance(i, bool) for i in view_range)):
                return "Error: view_range must be two integers.", True
            lines = text.splitlines(keepends=True)
            start, end = view_range
            end = len(lines) if end == -1 else end
            if start < 1 or end < start:
                return "Error: view_range is invalid. Lines are numbered from 1.", True
            text = "".join(lines[start - 1:end])
        if self.max_characters is not None and len(text) > self.max_characters:
            text = text[:self.max_characters] + "\n[truncated]"
        return text, False


def collect_output_files(content):
    ids = []
    for block in content:
        if getattr(block, "type", None) != "bash_code_execution_tool_result":
            continue
        result = block.content
        if getattr(result, "type", None) != "bash_code_execution_result":
            continue                                   # the error variant carries no files
        ids += [item.file_id for item in result.content]
    return ids
```

### Reasoning for each decision

**Why `run_ptc` answers every `tool_use` block and never the `server_tool_use` block.** One paused response can hold several `tool_use` blocks, because Claude's code may start calls in parallel (for example with `asyncio.gather`). The API needs one `tool_result` for every pending call in one user message. The block that holds Claude's code is a server block and gets no result. Filtering on `type` handles one call, three calls and a second pause with the same code.

**Why the container id is saved from every response and sent from the second request on.** The API rejects a continuation with pending programmatic calls and no container id, and after `pause_turn` a missing id gives a fresh container and loses earlier files. Saving it on every response, not only the first, keeps you on the newest id. The first request carries no `container` field because there is no container yet (check P1 and P6).

**Why the user message holds only `tool_result` blocks.** Any text, even after the results, is invalid while programmatic calls are pending. A 2.2 loop that adds a hint after the results breaks here, although it was legal for ordinary client tools.

**Why content is always a string, and errors are plain text without `is_error`.** Claude's code receives your `tool_result` text as the return value of an async function and parses it itself. Image and document blocks are rejected for programmatic calls. The programmatic calling page shows errors as plain content (its example is `"Error: Query timeout - table lock exceeded 30 seconds"`), so the loop follows it. `str(...)` on the handler result means a handler that returns a dict does not break the request.

**Why the deadline uses a worker thread and `wait`.** A pending call times out inside Claude's code after about 4 minutes, and the clock starts before the paused response reaches you. Your own deadline must be far shorter, and it must answer without waiting for the stuck call, so `shutdown(wait=False)`. `wait([future], timeout=...)` is used instead of catching `TimeoutError` from `future.result`, because on Python 3.11 and later the futures timeout is the built-in `TimeoutError`, and a handler that raises its own `TimeoutError` would be mistaken for a deadline. A thread cannot be killed, so a stuck handler keeps running in the background. In production, put the deadline inside the tool (a database statement timeout, an HTTP timeout) as well. Never use the response's `expires_at` as your deadline.

**Why the cap counts `pause_turn` and returns `stopped`.** Every request can cost money and a continued turn can pause again. Falling off the end of the loop leaves `status` at its initial `"stopped"`, so a cap that is hit is visible (check P5).

**Why the editor resolves first and checks containment second.** `resolve()` follows `..` and symlinks, then `relative_to(root)` proves the real location is inside the root. A string check for `..` alone misses a symlink inside the root that points out (check E6). The leading `/` is stripped so that `/` means the root, which also lets the directory listing work with `path="/"`. An absolute path such as `/etc/passwd` then lands inside the root and is simply not found. That is safe, but it is your choice, and you should know you made it.

**Why `str_replace` needs exactly one match, and an empty `old_str` is rejected.** An ambiguous edit makes Claude resend with more context instead of editing the wrong place. `"".count` would report a match at every position, so an empty `old_str` must be refused. The backup is written before the edit, as the page advises.

**Why `create` refuses an existing file.** It stops Claude overwriting work by accident. The error says what to do next (`str_replace`). Overwriting would also be a defensible choice, if you wrote it down.

**Why `handle` has a catch-all.** The requirement is that bad input never raises. The specific checks cover the cases you thought of; the catch-all turns a surprise (a permission error, a path whose parent is a file) into an error tuple Claude can read. The cost is that it can hide your own bugs, so log the exception in real code.

**Why `collect_output_files` checks the inner type.** Only `bash_code_execution_result` carries a `content` list of file ids. The error variant `bash_code_execution_tool_result_error` does not. An empty list is a normal outcome: it means nothing was copied to the top level of `$OUTPUT_DIR`, so the prompt must ask Claude to `cp` the file there and `ls` it.

### What to compare with your version

- Does your loop answer all pending calls in one message, and nothing else in that message?
- Is the container id sent on every request except the first?
- Does a stuck handler return an error string within your deadline, without waiting for the thread?
- Does the editor stay inside its root for `../`, an absolute path and a symlink?
- Did you decide what an absolute path and an existing `create` target should do, and can you say why?

---

## Part 4 — Debug Part 2: faults 4 and 5 in `buggy_ptc.py` (added 2026-11, deepening)

### Fault 4 — text after the tool results (lesson 3.12, reply rule 1)

**Symptom.** Scenario D prints `FAIL  D crashed: Simulated 400: the user message after a programmatic call must hold only tool_result blocks`. This is the first crash because the stand-in checks the message content before it checks the container.

**Cause.** `results.append({"type": "text", "text": "Use the results above to answer the user."})` just before the user message is appended. In the 2.2 loop, text after `tool_result` blocks is allowed for ordinary client tool calls. While programmatic calls are pending it is invalid.

**Fix.** Delete that line. If you need to steer Claude, put the instruction in the system prompt or in the tool description, not in the results message.

**Why.** The API pairs your results with the paused code. Anything other than `tool_result` blocks in that message is rejected. The stand-in's wording is its own; the docs say the rule, not the message.

**Proof.** After the fix, the crash message changes to the container message (fault 5). That change shows fault 4 is gone.

### Fault 5 — the container id is saved but never sent (lesson 3.12, reply rule 2)

**Symptom.** After fault 4 is fixed, Scenario D prints `FAIL  D crashed: Simulated 400: a continuation with pending programmatic calls needs the container id of the paused response`. The code reads `response.container.id` into `container_id` on every response, so it looks as if the id is handled.

**Cause.** `container_id` is assigned and never used. The `create` call has no `container` argument.

**Fix.** Build the arguments and add the field when you have an id:

```python
        kwargs = dict(model=MODEL, max_tokens=4096, messages=messages, tools=TOOLS)
        if container_id:
            kwargs["container"] = container_id
        response = client.messages.create(**kwargs)
```

**Why.** The paused code lives in that container. The API rejects a continuation with pending programmatic calls and no container id. Even for a plain `pause_turn`, omitting it gives a new container and earlier files are lost. A variable that is written and never read is the clue: a linter would flag it.

**Proof.** Scenario D now prints four `PASS` lines. The `sent the container id` line checks `fake.containers_sent == [None, "container_1"]`: absent on the first request, present on the second.

### Final expected output of `repro_ptc.py`

```text
PASS  D returns the final text
PASS  D made 2 requests
PASS  D sent the container id on the continuation
PASS  D the results message holds only tool_result blocks
```

### Lessons beyond the two faults

- The faults hid each other again: fix the first reply, and the second rule is the next one to fail.
- Both faults come from porting a loop that was right for an ordinary client tool. The mistake is a habit, not ignorance: always check which rules change for the new tool type.
- Not planted, but worth adding: your own deadline on the tool (lab Step 14), a cap that counts every request, and a check for a `tool_use` stop with nothing to answer.
