Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.1 Worked answers

These are reference answers, not the only right ones. Compare decisions, not wording. All code is a learning prototype.

---

## Part A — the exercise: `ticket_agent.py`

Put the starter data (`SUBJECTS`, `_body`, `TICKETS`) from `exercise.md` at the top of the file, then add this.

```python
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
COMPACT_BETA = "compact-2026-09-04"
SYSTEM = ("You research a small archive of support tickets. Use the tools. "
          "Keep answers short.")
MAX_TURNS = 15
BUDGET = 2500
COMPACT_MAX_TOKENS = 4096
CHUNK = 400

TOOLS = [
    {
        "name": "tickets_list",
        "description": (
            "List every ticket with its ID, subject and status. Use this first to find IDs. "
            "It never returns ticket text, so use tickets_get to read a ticket. "
            "The list has all tickets at once and takes no inputs."
        ),
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "tickets_get",
        "description": (
            "Return one piece of one ticket's text, at most 400 characters. "
            "ticket_id is an ID from tickets_list. start is the character position to begin "
            "at and defaults to 0. The result has total_chars and more: if more is true, call "
            "again with start set to the previous start plus 400 to read the next piece. "
            "Caveat: the text of a ticket is long, so read only the pieces you need."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "ticket_id": {"type": "string"},
                "start": {"type": "integer"},
            },
            "required": ["ticket_id"],
        },
    },
]


def tickets_list():
    return {"tickets": [{"id": k, "subject": v["subject"], "status": v["status"]}
                        for k, v in TICKETS.items()]}


def tickets_get(ticket_id, start=0):
    if not isinstance(ticket_id, str) or ticket_id not in TICKETS:
        raise ValueError(f"Unknown ticket_id {ticket_id!r}. Call tickets_list to see valid IDs.")
    if isinstance(start, bool) or not isinstance(start, int) or start < 0:
        raise ValueError(f"start must be an integer of 0 or more, got {start!r}. "
                         "Use the previous start plus 400 to read the next piece.")
    ticket = TICKETS[ticket_id]
    total = len(ticket["body"])
    if start >= total:
        raise ValueError(f"start {start} is past the end of the text ({total} characters). "
                         "Use a smaller start.")
    piece = ticket["body"][start:start + CHUNK]
    return {"id": ticket_id, "subject": ticket["subject"], "status": ticket["status"],
            "start": start, "total_chars": total, "more": start + len(piece) < total,
            "text": piece}


def run_tool(name, tool_input):
    if name == "tickets_list":
        return tickets_list()
    if name == "tickets_get":
        return tickets_get(tool_input.get("ticket_id"), tool_input.get("start", 0))
    raise ValueError(f"Unknown tool {name!r}. Use tickets_list or tickets_get.")


def context_tokens(usage):
    """Tokens this call used: all three input buckets, plus the output."""
    return (usage.input_tokens
            + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0)
            + usage.output_tokens)


def compact(client, messages):
    summary = client.beta.messages.create(
        model=MODEL, max_tokens=COMPACT_MAX_TOKENS, system=SYSTEM, tools=TOOLS,
        messages=messages, betas=[COMPACT_BETA], compaction={"type": "summarize"},
    )
    if summary.stop_reason != "compaction":
        print(f"No summary: stop_reason={summary.stop_reason}")
        return messages
    print("Compacted.")
    return [
        {"role": "assistant", "content": summary.content},
        {"role": "user", "content": "Continue the task from the summary."},
    ]


def describe_end(response):
    reason = response.stop_reason
    final = next((b.text for b in response.content if b.type == "text"), "")
    if reason == "end_turn":
        return final
    if reason == "max_tokens":
        return f"[cut off by max_tokens] {final}"
    if reason == "refusal":
        return f"[refused] {final}"
    if reason == "tool_use":
        return f"[stopped after {MAX_TURNS} turns without a final answer]"
    return f"[stopped: stop_reason={reason}] {final}"


def run_agent(task, client, budget=BUDGET):
    messages = [{"role": "user", "content": f"TASK: {task}"}]
    response = None
    for turn in range(1, MAX_TURNS + 1):
        response = client.beta.messages.create(
            model=MODEL, max_tokens=1024, system=SYSTEM, tools=TOOLS,
            messages=messages, betas=[COMPACT_BETA],
        )
        used = context_tokens(response.usage)
        print(f"turn {turn}: {used} tokens, {used / budget:.0%} of budget, "
              f"stop_reason={response.stop_reason}")
        if response.stop_reason != "tool_use":
            break
        results = []
        for block in response.content:
            if block.type == "tool_use":
                try:
                    result = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": json.dumps(result)})
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
        if used > budget:
            messages = compact(client, messages)
    return describe_end(response)


if __name__ == "__main__":
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
```

### Reasoning for each decision

**Trim at the source: `tickets_get` returns 400 characters, not the body.** A ticket body is about 3,700 characters. If the tool returned it whole, every body would be resent on every later turn. The lesson calls this the cheapest fix and the first one to try: it loses only what you chose to leave out, costs no extra model call, and does not touch the prompt prefix after the fact. The result also tells the model how much text there is (`total_chars`) and whether there is more (`more`), so the model knows it was cut and how to get the rest.

**Just-in-time retrieval: `tickets_list` returns IDs and subjects only.** An ID is a few tokens. A ticket the agent never opens never enters the window. The `start` parameter lets the agent pull exactly the piece it needs, which is the "lightweight identifier plus load at runtime" idea from the lesson.

**Validate the model-written values.** The schema only describes a shape. `start` could be `-1`, `"0"` or `True` (a boolean is an `int` in Python, so the `isinstance(start, bool)` test is needed). Each error says what is wrong and what to try next, because the message goes back to the model as a `tool_result`.

**`context_tokens` adds all four fields, with `or 0`.** With caching, `input_tokens` is only the uncached part of the input. The fake client reports 80% of the input as cache reads on purpose, so a function that adds only `input_tokens` and `output_tokens` under-counts and never fires. `or 0` handles a cache field that is `None`.

**The budget is checked after the tool results are appended.** The reply goes back as input on the next request, so the output tokens count. Checking after appending means the history is in a clean shape for the compaction request: every `tool_use` has its `tool_result`.

**The compaction request repeats `system`, `tools`, `messages` and the beta header, and leaves out `context_management`.** The lesson says to send the same `system` and `tools`, and that `compaction` cannot be combined with `context_management`. `max_tokens=4096` leaves room for a summary, because `max_tokens` caps the whole call.

**Check `stop_reason` before using the summary.** A response with no summary is still HTTP 200 with empty `content`. Using it would replace your whole history with nothing. On any other stop reason, the safe prototype behaviour is: print it, keep the history, and try again after a later turn. A production loop would use the per-reason table in lesson section 4 (for `max_tokens`, resend with a larger limit, and so on).

**Rebuild: block first and unchanged, summarized messages gone.** The two silent mistakes in the lesson are leaving the block out and leaving the summarized messages in. In both cases there is no error. You only see it in the token counts. The test `"toolu_1" not in dump(after)` checks the second one.

**The extra `user` message is our addition, not from the docs.** The lesson's compaction loop has no tools, and the next thing it appends is a user question. In a tool loop there is no new user question, and a history that ends with an assistant message is not what we want to send. `Continue the task from the summary.` gives the model a turn to act on. Treat this as an assumption to check against the compaction docs in the optional real run. If the real API rejects it, the fix is in how you shape the first request after a summary.

**The header goes on every request.** Once a compaction block is in `messages`, later requests need the beta header. The check kit fails a request that has a block and no header.

**One place decides how the run ended.** `describe_end` maps each stop reason to a string whose start the caller can test. Nothing reads the model's wording.

**Things this prototype leaves out, on purpose.** Retries and rate limits (topic 2.4), a cap on tool errors (topic 2.2 added one, and you can add it here), summing `usage.iterations` for the true cost of a compaction call, and any handling of compaction errors such as a 400 `compaction_signature_invalid` or a 529 `compaction_unavailable`.

---

## Part A2 — exercise Part B: notes and a researcher subagent (added 2026-11)

Learning prototype. Not run by the content team.

### Changes to `ticket_agent.py`

`run_agent` takes `tools` and `runner`, and `compact` takes the tool list. Everything else is unchanged.

```python
def compact(client, messages, tools):
    summary = client.beta.messages.create(
        model=MODEL, max_tokens=COMPACT_MAX_TOKENS, system=SYSTEM, tools=tools,
        messages=messages, betas=[COMPACT_BETA], compaction={"type": "summarize"},
    )
    if summary.stop_reason != "compaction":
        print(f"No summary: stop_reason={summary.stop_reason}")
        return messages
    print("Compacted.")
    return [
        {"role": "assistant", "content": summary.content},
        {"role": "user", "content": "Continue the task from the summary."},
    ]


def run_agent(task, client, budget=BUDGET, tools=None, runner=None):
    tools = TOOLS if tools is None else tools
    runner = run_tool if runner is None else runner
    messages = [{"role": "user", "content": f"TASK: {task}"}]
    response = None
    for turn in range(1, MAX_TURNS + 1):
        response = client.beta.messages.create(
            model=MODEL, max_tokens=1024, system=SYSTEM, tools=tools,
            messages=messages, betas=[COMPACT_BETA],
        )
        # ... unchanged: trace line, stop_reason check, tool loop using runner(...) ...
        if used > budget:
            messages = compact(client, messages, tools)
    return describe_end(response)
```

In the tool loop, replace `run_tool(block.name, block.input)` with `runner(block.name, block.input)`.

### `session_agent.py`

```python
import json
from pathlib import Path

import ticket_agent as ta

PROGRESS = "claude-progress.txt"
FEATURES = "feature_list.json"
REPORT_MAX = 1500
MAX_LINE = 300

NOTES_TOOLS = [
    {
        "name": "notes_append",
        "description": ("Append one line (at most 300 characters, no line breaks) to the "
                        "progress file. Use it for findings, IDs and decisions."),
        "input_schema": {"type": "object", "properties": {"line": {"type": "string"}},
                         "required": ["line"]},
    },
    {
        "name": "notes_mark_passed",
        "description": ("Mark one feature as done. index is its position in the feature list, "
                        "starting at 0. This changes only the passes field."),
        "input_schema": {"type": "object", "properties": {"index": {"type": "integer"}},
                         "required": ["index"]},
    },
]

RESEARCH_TOOL = {
    "name": "research",
    "description": ("Run a separate researcher on the ticket archive in its own window and "
                    "return a short report. The researcher cannot see this conversation, so "
                    "the question must include every ID and detail it needs, and say exactly "
                    "what to report (IDs and exact sentences)."),
    "input_schema": {"type": "object", "properties": {"question": {"type": "string"}},
                     "required": ["question"]},
}


def init_notes(notes_dir, features):
    folder = Path(notes_dir)
    folder.mkdir(parents=True, exist_ok=True)
    progress, listing = folder / PROGRESS, folder / FEATURES
    if progress.exists() or listing.exists():
        raise FileExistsError(f"Notes already exist in {folder}. Delete them to start again.")
    entries = [{"category": f["category"], "description": f["description"],
                "steps": list(f["steps"]), "passes": False} for f in features]
    progress.write_text("")
    listing.write_text(json.dumps(entries, indent=2))


def read_notes(notes_dir):
    folder = Path(notes_dir)
    try:
        progress = (folder / PROGRESS).read_text()
        listing = (folder / FEATURES).read_text()
    except FileNotFoundError as exc:
        raise FileNotFoundError(f"Notes are missing in {folder}. Run init_notes first.") from exc
    return f"Progress log:\n{progress or '(empty)'}\n\nFeature list (JSON):\n{listing}"


def append_progress(notes_dir, line):
    if not isinstance(line, str) or not line.strip() or "\n" in line or len(line) > MAX_LINE:
        raise ValueError(f"line must be one non-empty line of at most {MAX_LINE} characters.")
    with open(Path(notes_dir) / PROGRESS, "a") as f:
        f.write(line.strip() + "\n")


def mark_passed(notes_dir, index):
    path = Path(notes_dir) / FEATURES
    entries = json.loads(path.read_text())
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(entries):
        raise ValueError(f"index must be an integer from 0 to {len(entries) - 1}, got {index!r}.")
    entries[index]["passes"] = True  # the only field that ever changes
    path.write_text(json.dumps(entries, indent=2))


def run_notes_tool(notes_dir, name, tool_input):
    if name == "notes_append":
        append_progress(notes_dir, tool_input.get("line"))
        return {"ok": True}
    if name == "notes_mark_passed":
        mark_passed(notes_dir, tool_input.get("index"))
        return {"ok": True}
    raise ValueError(f"Unknown notes tool {name!r}. Use notes_append or notes_mark_passed.")


def run_session(task, client, notes_dir, budget=ta.BUDGET):
    def runner(name, tool_input):
        if name in ("notes_append", "notes_mark_passed"):
            return run_notes_tool(notes_dir, name, tool_input)
        return ta.run_tool(name, tool_input)

    full_task = (f"{task}\n\nRules: write findings and IDs with notes_append. When a feature "
                 "is done, call notes_mark_passed. Do not redo work the notes say is done.\n\n"
                 + read_notes(notes_dir))
    return ta.run_agent(full_task, client, budget, tools=ta.TOOLS + NOTES_TOOLS, runner=runner)


def run_research(question, sub_client, budget=ta.BUDGET):
    if not isinstance(question, str) or not question.strip():
        raise ValueError("question must be a non-empty string that holds every detail needed.")
    report = ta.run_agent(question, sub_client, budget)
    if report.startswith("["):
        raise RuntimeError(f"The researcher did not finish: {report[:200]}")
    if len(report) > REPORT_MAX:
        report = report[:REPORT_MAX] + " [report cut]"
    return {"report": report}


def run_with_researcher(task, client, sub_client, budget=ta.BUDGET):
    def runner(name, tool_input):
        if name == "research":
            return run_research(tool_input.get("question"), sub_client, budget)
        raise ValueError(f"Unknown tool {name!r}. Use research.")

    return ta.run_agent(task, client, budget, tools=[RESEARCH_TOOL], runner=runner)
```

### Reasoning for each decision

**The notes are outside the window, and each session rebuilds from them.** A new session has no history, so there is nothing to compact. `run_session` puts the progress log and the feature list into the first message. That is the harness article's start-of-session read in miniature. The task marker `TASK:` still comes from `run_agent`, so the fresh window still has its task.

**Two narrow tools instead of a general file tool.** `notes_append` takes a line. `notes_mark_passed` takes an index. Neither takes a path, so a model-written value cannot reach any other file. This is the same idea as `Path(name).name` in the lab, taken further: do not accept a path at all.

**`mark_passed` flips only `passes`.** The article chose JSON for the feature list because models alter it less than Markdown, and told agents to change only `passes`. Here the code enforces it: the tool does not accept a whole entry, so the model cannot rewrite a description or drop a step. Telling the model is not enough. Debug Part 2 shows what happens when the handler trusts a dictionary from the model.

**Validate every model-written value.** `index` may be a string, a boolean (a boolean is an `int` in Python), a float, negative or too large. `line` may be empty, hold a line break, or be very long. A line cap keeps the progress file small, so reading it at session start stays cheap. Notes that grow without limit become a context problem of their own.

**`init_notes` refuses to overwrite.** A second `init_notes` would wipe real progress. The error says what to do.

**`run_agent` gets `tools` and `runner`, and `compact` gets the same tools.** The lesson says the compaction request sends the same `system` and `tools` as the rest of the conversation. If the session added tools but `compact` still sent `TOOLS`, the compaction request would differ from the normal ones. Giving the parameters defaults keeps Part A's checks working.

**The researcher runs in a fresh window.** `run_research` calls `run_agent` on `sub_client`, so its `messages` list starts new and holds only the question. The sub-run never sees the parent's task. The only channel from parent to subagent is the question string, which is why `RESEARCH_TOOL`'s description says to put every ID and detail in it. This copies how the Agent SDK treats a non-fork subagent.

**Only a short report returns.** Check 5e shows the parent's window holds the report and none of the ticket text. That is the point of isolation: the main window grows by a report, and not by every body the researcher read. The report is capped at `REPORT_MAX` and says when it was cut, so the parent knows the report is incomplete.

**A failed sub-run is an error, not a report.** `run_research` raises when the sub-run's string starts with `[`. The parent then gets an `is_error` result with the reason. Otherwise the parent would treat "[stopped after 15 turns...]" as a finding.

**Subagents are not free.** Check 5d shows the cost: the sub-run made 3 requests and the parent 2. Each request resends its own growing history and is billed. The parent's window is small, but the total is larger than doing the same lookups directly, because of the extra loop and the handoff. For a task this small, a subagent is a loss. It pays only when the noisy work would otherwise fill the main window.

**What the question to "Write about it" should say.**

1. The subagent costs its own API requests (3 here) plus the parent's request that waits for it. Nothing in the parent's token count shows that.
2. The model would write a question like "check the ticket we discussed". The subagent has no history, so it would guess or waste turns.
3. Part B added note-taking (progress file and feature list, for work with milestones across sessions) and subagents (for noisy research). Compaction came from Part A and suits a long back-and-forth.
4. A cut report can lose the one sentence that mattered. Make the question ask for exact IDs and sentences first, so the facts come early in the report, and give the researcher a "report the answer first, then evidence" instruction. Do not raise the cap without measuring the parent's window.

**Left out on purpose.** Real concurrency, depth and spend limits (the SDK has `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` and `max_budget_usd`; this hand-written version has only `MAX_TURNS`), git as part of the memory, and any defence against untrusted ticket text. The lesson teaches none of those for hand-written loops.

---

## Part B — the debug task: `docs_agent.py`

### Fault 1 — the budget check ignores the cache fields

**Line:** `return usage.input_tokens + usage.output_tokens` in `context_tokens`.

**Matches:** common mistake 2, reading `input_tokens` as the whole input.

**Why it shows up as symptom 1.** With caching, input is split across `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`, and all three count toward the window. The fake reports 80% as cache reads, so the function sees only a fifth of the real input. The printed percentages are low and the alarm is late or silent. The run can later fail as too long.

**Fix:**

```python
def context_tokens(usage):
    return (usage.input_tokens
            + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0)
            + usage.output_tokens)
```

### Fault 2 — `docs_read` returns the whole guide

**Line:** `return {"id": doc_id, "title": ..., "text": DOCS[doc_id]["text"]}`.

**Matches:** common mistake 3, a tool that returns everything.

**Why it shows up as symptom 2.** Each result is about 3,000 characters and stays in `messages`, and `messages` is resent on every turn. By the ninth request the simulated window is full. Compaction is not the answer here (the budget was huge on purpose): the cheapest fix is at the source, and the lesson's order says to try it first.

**Fix:** return a capped piece, say what was left out, and say how to get more. The simplest version:

```python
LIMIT = 400

def docs_read(doc_id, start=0):
    if doc_id not in DOCS:
        raise ValueError(f"Unknown doc_id {doc_id!r}. Call docs_list to see valid IDs.")
    text = DOCS[doc_id]["text"]
    piece = text[start:start + LIMIT]
    return {"id": doc_id, "title": DOCS[doc_id]["title"], "start": start,
            "total_chars": len(text), "more": start + len(piece) < len(text), "text": piece}
```

If you add `start`, also add it to the tool's `input_schema` and say in the description what it does, and pass it from `run_tool`. A fix that only cuts the text with no note is weaker: the model cannot tell that anything was left out. A fix that only trims in the loop (cutting the `tool_result` text after the tool ran) also works for the check, but the tool is the better place, because it can tell the model how to get the rest.

### Fault 3 — the compaction response is used without checking it

**Lines:** `COMPACT_MAX_TOKENS = 300` and, in `compact`, the rebuild that never looks at `summary.stop_reason`.

**Matches:** common mistake 6, not checking `stop_reason` on the compaction call. The small `max_tokens` is the reason the call fails here: `max_tokens` caps the whole compaction call, so 300 cuts the summary off.

**Why it shows up as symptom 3.** The call returned HTTP 200 with `stop_reason: "max_tokens"` and empty `content`. The code printed `Compacted.` anyway and replaced the history with an assistant message that holds nothing. The task text is gone, so the next answer is `I do not see any task.` Nothing raised an error.

**Fix:** both parts, because the check script tests both.

```python
COMPACT_MAX_TOKENS = 4096

def compact(client, messages):
    summary = client.beta.messages.create(
        model=MODEL, max_tokens=COMPACT_MAX_TOKENS, system=SYSTEM, tools=TOOLS,
        messages=messages, betas=[COMPACT_BETA], compaction={"type": "summarize"},
    )
    if summary.stop_reason != "compaction":
        print(f"No summary: stop_reason={summary.stop_reason}")
        return messages
    print("Compacted.")
    return [
        {"role": "assistant", "content": summary.content},
        {"role": "user", "content": "Continue the task from the summary."},
    ]
```

Only the check, with `300` left as it was, makes the run finish but the compaction never works, which is why the last `label` line asks for a real summary. Only the bigger number, with no check, works today and breaks on the day the summary is cut off or the model refuses.

### Fault 4 — the notes handler accepts whatever the model sends (added 2026-11)

**File and line:** `notes_debug.py`, `entries[index].update(changes)` in `update_feature`.

**Matches:** common mistake 18, a notes file that the agent rewrites. The instruction "change only `passes`" lives only in the prompt, and the code does not enforce it.

**Why it shows up as symptom 4.** `dict.update` copies every key the model sends. The scripted "tidy-up" sent `description` and `steps` along with `passes`, so both were overwritten. In a real run the same thing wipes test steps, changes shape, or marks a feature as passing with nothing behind it.

**Fix (keeps the signature the check script calls):** reject any key other than `passes`, and set only that field.

```python
def update_feature(path, index, changes):
    """Tool handler. Only `passes` (a boolean) may change."""
    if not isinstance(changes, dict) or set(changes) != {"passes"} \
            or not isinstance(changes["passes"], bool):
        raise ValueError("changes must be exactly {'passes': true or false}. "
                         "No other field may be changed.")
    entries = read_features(path)
    entries[index]["passes"] = changes["passes"]
    Path(path).write_text(json.dumps(entries, indent=2))
    return entries[index]
```

In the check script the "tidy-up" call is rejected, so the file is unchanged and the first label passes. The plain `{"passes": True}` call still works, so the second label passes.

**A stronger design** is a handler with a narrow signature, such as `mark_passed(path, index)`, with an `index` check as in Part A2. A tool that cannot receive a description cannot be talked into changing one. Use it if you also change the check script. Also check the `index` in either version: a bad one should raise a clear error, not an `IndexError` with no advice.

**Not enough:** a fix that only adds a sentence to the system prompt. The check script does not read prompts, and a model can ignore a sentence.

### Things in the debug code that are not faults

- `compaction={"type": "summarize"}`, the header on every request, the same `system` and `tools`, and no `context_management` are all right.
- `docs_list` returns IDs and titles only. That is already just-in-time retrieval.
- The `TASK:` prefix is for the check kit, not a lesson rule.

---

## Part C — how the three faults relate to the lab

| Fault | Lab step where you saw its cousin |
|---|---|
| 1. Under-counting the budget | Step 2 (the printed percentages), step 7 (comparing token counts) |
| 2. A tool that returns everything | Steps 2 and 3 |
| 3. Unchecked compaction response | Step 8 |
| 4. A notes handler that takes a whole entry (added 2026-11) | Step 13 (`notes_mark_passed` takes only an index) |
