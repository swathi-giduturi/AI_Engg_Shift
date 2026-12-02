Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 8.1 Guided lab — make a failing log agent finish by changing only its context

**What you build:** a small agent that must find the cause of an outage in five large log files. You first run a version that fails, because its tool returns whole files. Then you fix it one change at a time, and write down the tokens per turn after each change. You only change what goes into the context window. The task, the model and the loop stay the same.

**Time:** about 90 to 120 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every step except 0 and 1 needs the API key and costs money (step 4 uses `count_tokens`, which needs the key; check in your topic 2.6 notes whether it is billed). The content team did not open the pricing page, so we cannot give a figure. Use the prices and the cost function from topic 2.6 to estimate before you start, and watch the usage page of your account.

- The failing baseline (step 2) is the most expensive run. It sends tens of thousands of input tokens per turn, but it stops itself at a budget you set (15,000 tokens), so it makes about 4 to 6 requests.
- The fixed runs (steps 3 and 5) are 3 to 8 requests, each well under 30,000 tokens.
- Step 6 to 8 are about 9 short requests each, plus one summary request.
- Step 9 (the Agent SDK) can use more tokens, because the built-in `Read` tool returns whole files. It has a spending cap, `max_budget_usd`, so a run stops at that cap.
- There is no mock route for this lab. Its purpose is to see real token numbers. The exercise and the debug task have a free offline route.
- Added 2026-11, steps 11 to 15. Step 11 (context rot probe) is the costly one: its largest prompts are on the order of 100,000 input tokens each, and it sends several. Start with the small sizes and measure with `usage` before you raise them. Step 12 is free (reading only). Step 13 is 2 short sessions of 3 to 8 small requests each. Step 14 runs the Agent SDK 2 to 4 times, each capped by `max_budget_usd`. Subagents make their own requests, so a run that uses one can cost more than a run that does not. The content team did not open the pricing page, so no figures are given.
- Time for steps 11 to 15: add about 60 to 90 minutes.

---

## Step 0 — Setup

**Do this**

1. Check Python. The `anthropic` and `claude-agent-sdk` packages need Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the two packages.

   ```bash
   pip install anthropic claude-agent-sdk
   ```

   The brief records `anthropic` 2.14.0 and `claude-agent-sdk` 0.2.189. The `pip install claude-agent-sdk` command was inferred from the package name; no official page the brief opened showed it. If it fails, check the Agent SDK page in the official docs. You only need the second package for step 9.

4. Set `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Do not write the key into any file in this folder.

5. Check that Python can see it, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10 or higher, installs without errors, and `key set`.

**Why:** `anthropic.Anthropic()` reads `ANTHROPIC_API_KEY` from the environment. The Agent SDK uses the same key. Neither needs the key in a file.

**Model ID.** The lab uses `claude-sonnet-5-5`, the ID used in topics 2.2 and 2.6. It is in the docs' supported-model lists for context editing and on-demand compaction. If the API says the model is unknown, take a current ID from the docs and change the `MODEL` line.

---

## Step 1 — Make the synthetic logs

All data in this lab is made up. Nothing real is read.

**Do this.** Create `make_logs.py`:

```python
import random
from pathlib import Path

random.seed(7)
LOG_DIR = Path("logs")
LOG_DIR.mkdir(exist_ok=True)
SERVICES = ["api-1", "api-2", "db-1", "db-2", "cache-1"]
LINES = 400

for svc in SERVICES:
    rows = []
    for i in range(LINES):
        ts = f"2026-11-20T03:{i // 60:02d}:{i % 60:02d}Z"
        latency = random.randint(5, 90)
        req = random.randint(10000, 99999)
        if i % 25 == 0:
            rows.append(f"{ts} WARN  svc={svc} slow request id={req} latency_ms={latency}")
        else:
            rows.append(f"{ts} INFO  svc={svc} request ok id={req} latency_ms={latency}")
    if svc == "db-2":
        rows[205] = ("2026-11-20T03:03:25Z WARN  svc=db-2 config reload applied "
                     "change cfg-4471 (pool max 50 -> 20)")
        for i in (210, 215, 220):
            rows[i] = (f"2026-11-20T03:03:{i % 60:02d}Z ERROR svc=db-2 connection pool "
                       "exhausted max=20")
    if svc == "api-1":
        for i in (212, 218):
            rows[i] = (f"2026-11-20T03:03:{i % 60:02d}Z ERROR svc=api-1 upstream timeout "
                       "calling db-2")
    (LOG_DIR / f"{svc}.log").write_text("\n".join(rows) + "\n")

print("wrote", len(SERVICES), "files")
```

Run it, then look at the sizes:

```bash
python make_logs.py
wc -c logs/*.log
```

**You should see:** `wrote 5 files`, then five files of roughly 28,000 to 30,000 bytes each.

**Why:** the answer is hidden in `db-2.log`: a config change `cfg-4471` cut the connection pool from 50 to 20, then the pool ran out. `api-1.log` has errors too, but they are only symptoms. Every other line is noise. A file this size is on the order of 10,000 tokens. You will measure the real number in the next steps.

---

## Step 2 — The failing agent, and measure before you change anything

**Do this.** Create `log_agent.py`. This is the baseline: its `read_log` tool returns a whole file.

```python
import json
from pathlib import Path

import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"
BUDGET = 15_000  # our own limit, far below the real window, so the lab fails quickly and cheaply
MAX_TURNS = 12
LOG_DIR = Path("logs")

TASK = ("An outage happened on 2026-11-20. Look in the log files and tell me its root "
        "cause, including the ID of any config change involved. Keep the answer under 80 words.")

tools = [
    {
        "name": "list_logs",
        "description": (
            "List the available log files with their sizes in bytes. Use this first to find "
            "file names. It does not return file contents."
        ),
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "read_log",
        "description": (
            "Return the full text of one log file. name is a file name from list_logs. "
            "Files are large."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"name": {"type": "string"}},
            "required": ["name"],
        },
    },
]


def context_tokens(usage):
    """Tokens this call used: all three input buckets, plus the output."""
    return (usage.input_tokens
            + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0)
            + usage.output_tokens)


def list_logs():
    return [{"name": p.name, "bytes": p.stat().st_size} for p in sorted(LOG_DIR.glob("*.log"))]


def read_log(name):  # BASELINE: returns the whole file
    path = LOG_DIR / Path(name).name
    return {"name": path.name, "text": path.read_text()}


def run_tool(name, tool_input):
    if name == "list_logs":
        return list_logs()
    if name == "read_log":
        return read_log(tool_input["name"])
    raise ValueError(f"Unknown tool: {name}")


messages = [{"role": "user", "content": TASK}]
over_budget = False
response = None

for turn in range(1, MAX_TURNS + 1):
    response = client.messages.create(
        model=MODEL, max_tokens=1024, tools=tools, messages=messages
    )
    used = context_tokens(response.usage)
    print(f"turn {turn}: {used} tokens, {used / BUDGET:.0%} of budget, "
          f"stop_reason={response.stop_reason}")
    if response.stop_reason != "tool_use":
        break
    if used > BUDGET:
        over_budget = True
        break
    results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                result = run_tool(block.name, block.input)
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": json.dumps(result)})
                print(f"  ran {block.name}({block.input})")
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
                print(f"  ran {block.name}({block.input}) -> ERROR: {exc}")
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": results})

if over_budget:
    print(f"FAILED: over the {BUDGET} token budget before the task finished.")
elif response.stop_reason == "end_turn":
    print("FINISHED:", next((b.text for b in response.content if b.type == "text"), ""))
else:
    print(f"STOPPED: stop_reason={response.stop_reason}")
```

Run it:

```bash
python log_agent.py
```

**You should see:** something close to this. The numbers will differ.

```text
turn 1: 700 tokens, 2% of budget, stop_reason=tool_use
  ran list_logs({})
turn 2: 1000 tokens, 3% of budget, stop_reason=tool_use
  ran read_log({'name': 'api-1.log'})
  ...
turn 3: 12000 tokens, 80% of budget, stop_reason=tool_use
  ran read_log({'name': 'db-2.log'})
turn 4: 23000 tokens, 153% of budget, stop_reason=tool_use
FAILED: over the 15000 token budget before the task finished.
```

The key pattern is a jump of many thousands of tokens straight after a `read_log` turn. The model may read several files in one turn, so the jump may be bigger and the run shorter. One file is about 10,000 tokens, so after two files the run is over 15,000.

**If your baseline finishes under budget** (for example the model guessed `db-2.log` and read only that file), you have no failure to fix and no valid "before". Lower `BUDGET` to 8,000, or change `TASK` to the step 5 task (all five files), and run again until you see `FAILED`. Use the same value in every later step that says to restore the budget.

**Why:** a whole file is in `messages`, and `messages` is resent on every turn. Large tool outputs fill the window fastest. Here you hit your own budget wall. With a 1M window the real wall is further away, but context rot (lesson section 3.3) starts before it. **Write down your table now.** For each turn: tokens used and `stop_reason`. This is your "before". Without it you cannot show that a fix worked.

---

## Step 3 — Fixes 1 and 2: trim at the source and load on demand

**Do this.** You change only the tool. Keep `list_logs` as it is: it already returns identifiers and sizes, never contents. That is just-in-time retrieval.

1. Add `MAX_LINES = 40` near the top of `log_agent.py`.
2. Replace the `read_log` function:

   ```python
   def read_log(name, pattern):
       """Only the lines that contain `pattern`, capped at MAX_LINES."""
       path = LOG_DIR / Path(name).name  # drops any folder part the model sends
       with open(path) as f:
           hits = [line.rstrip() for line in f if pattern in line]
       shown = hits[:MAX_LINES]
       note = f"{len(hits)} matching lines in {path.name}; showing {len(shown)}."
       if len(hits) > len(shown):
           note += " Use a narrower pattern to see the rest."
       return note + "\n" + "\n".join(shown)
   ```

3. In `run_tool`, change the `read_log` branch to `return read_log(tool_input["name"], tool_input["pattern"])`.
4. Replace the `read_log` tool definition so the model knows about `pattern`:

   ```python
       {
           "name": "read_log",
           "description": (
               "Return only the lines of one log file that contain a text pattern, at most "
               "40 lines. name is a file name from list_logs. pattern is plain text and case "
               "sensitive, for example ERROR or WARN. The result starts with a line that says "
               "how many lines matched and whether the list was cut. Do not use an empty "
               "pattern: it matches every line."
           ),
           "input_schema": {
               "type": "object",
               "properties": {"name": {"type": "string"}, "pattern": {"type": "string"}},
               "required": ["name", "pattern"],
           },
       },
   ```

Run it again.

**You should see:** `FINISHED:` and an answer that names `cfg-4471` and the pool going from 50 to 20 (or the pool being exhausted at 20). Every turn is a few thousand tokens at most, and the percentages stay low. The run usually takes 3 to 6 turns.

**Why:** the tool decides what text goes into the `tool_result`. It now returns only matching lines, capped. `MAX_LINES` is a hard cap, so even a bad pattern cannot flood the window. The first line of the result says what was left out and how to get it. Without that note the model cannot know the result was cut. `Path(name).name` keeps only the file name, so a model-written value cannot point outside `logs/`. Nothing about the model, the task or the loop changed, and the same task now finishes. **Add the new table to your notes.**

If the answer is wrong, read the `ran read_log(...)` lines to see which patterns the model used. A weak tool description is the first thing to improve.

---

## Step 4 — Upfront loading versus on demand, measured

**Do this.** Create `count_upfront.py`. It counts tokens before any call, the way you did in topic 2.6.

```python
from pathlib import Path

import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
TASK = "Find the root cause of the 2026-11-20 outage."

everything = "\n\n".join(p.read_text() for p in sorted(Path("logs").glob("*.log")))

upfront = client.messages.count_tokens(
    model=MODEL, messages=[{"role": "user", "content": TASK + "\n\n" + everything}]
)
on_demand = client.messages.count_tokens(
    model=MODEL, messages=[{"role": "user", "content": TASK + "\n\nLog files: api-1.log, "
                            "api-2.log, db-1.log, db-2.log, cache-1.log"}]
)
print("upfront :", upfront.input_tokens)
print("on demand:", on_demand.input_tokens)
```

Run it. Whether this call is billed is covered by what you recorded in topic 2.6.

**You should see:** the upfront number at tens of thousands of tokens (about 50,000 or more), and the on-demand number at well under 100.

**Why:** an identifier costs a few tokens, and the data behind it costs thousands. With just-in-time retrieval a file that is never needed never enters the window. The lesson recommends a hybrid for many tasks: a little loaded upfront, the rest fetched on demand. Here the file names are the "little" and the lines are fetched.

---

## Step 5 — Fix 3: clear old tool results (context editing)

This step makes results pile up on purpose, so that you can see clearing act. It is a beta feature, so you print what the response reports instead of assuming it worked.

**Do this.** Make these changes to `log_agent.py`.

1. Set `MAX_LINES = 200` and `BUDGET = 60_000`. Also change `40` to `200` in the `read_log` tool description, so the description matches the behaviour.
2. Change `TASK` to:

   ```python
   TASK = ("For each of the five log files, call read_log with the pattern 'request ok' "
           "and report the largest latency_ms you can see in each file.")
   ```

3. Add a switch and a function above the loop, and use the function in the loop in place of `client.messages.create(...)`:

   ```python
   USE_CLEARING = False  # run once with False, then once with True


   def call_model(messages):
       if USE_CLEARING:
           return client.beta.messages.create(
               model=MODEL,
               max_tokens=1024,
               tools=tools,
               messages=messages,
               betas=["context-management-2025-06-27"],
               context_management={
                   "edits": [
                       {
                           "type": "clear_tool_uses_20250919",
                           "trigger": {"type": "input_tokens", "value": 12000},
                           "keep": {"type": "tool_uses", "value": 2},
                           "clear_at_least": {"type": "input_tokens", "value": 3000},
                       },
                   ]
               },
           )
       return client.messages.create(
           model=MODEL, max_tokens=1024, tools=tools, messages=messages
       )
   ```

   In the loop use `response = call_model(messages)`. Straight after the `print(f"turn ...")` line, add:

   ```python
       print("  context_management:", getattr(response, "context_management", None))
   ```

4. Run with `USE_CLEARING = False`. Write down the tokens per turn. Then set `USE_CLEARING = True` and run again.

**You should see**

- With `False`: tokens climb turn by turn, because each `read_log` result is about 4,000 to 6,000 tokens and stays in the list. `context_management: None`. The final answer lists five values.
- With `True`: the same climb until input passes about 12,000. After that, `context_management` shows `applied_edits` with `cleared_tool_uses` and `cleared_input_tokens` above 0, and the token count of the next turn is lower than it would have been. The answer may be missing a file's value, or the model may call `read_log` again for a file it already read.

The trigger and `clear_at_least` values here are smaller than the docs' examples, to fit this lab. If the API rejects them, use the lesson's values (`trigger` 50,000, `clear_at_least` 5,000) and a task that reads more.

If `context_management` prints `None` with clearing on, either the trigger was not reached, or the Python SDK exposes the field under another name. Print `response.model_dump()` once to look. The lesson did not confirm how the Python SDK exposes it.

**Why:** clearing is server-side. Your local `messages` list still holds every full result, and the server replaces the oldest results with placeholder text before the model sees them. It is lossy in the way that matters: the model no longer has the cleared text, so it must re-fetch it or work without it. That is why the lesson says do not clear what the agent must reread and cannot get again (use `exclude_tools`, or save the facts first). Clearing also changes the prompt prefix, so it breaks any prompt cache you set up in topic 2.6. Your lab has no caching, so you cannot see that cost here. `clear_at_least` exists to make each clearing worth that cost.

**Then** set `USE_CLEARING = False` again and `MAX_LINES = 40` (and `40` in the description), `BUDGET = 15_000`, and restore the original `TASK` from step 2.

---

## Step 6 — Fix 4: compact on demand, and plant a fact to test it

This is a separate script with no tools, so you see compaction alone.

**Do this.** Create `compact_demo.py`:

```python
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
COMPACT_AT_TOKENS = 1200  # the lesson used 2500; lower so that this short chat compacts sooner
SYSTEM = "You help design a recipe app's data model. Keep answers short."
QUESTIONS = [
    "Remember this: my project codename is PLUM-17. What are the main entities in the data model?",
    "Which fields should Recipe have?", "Which fields should Ingredient have?",
    "Which fields should RecipeIngredient have?", "Which fields should Step have?",
    "Which indexes should these tables have?", "Which fields should be required?",
    "Which fields should have default values?",
    "Before we finish: what is my project codename?",
]

history = []
for turn, question in enumerate(QUESTIONS, start=1):
    history.append({"role": "user", "content": question})
    response = client.beta.messages.create(
        model=MODEL, max_tokens=8192, system=SYSTEM,
        betas=["compact-2026-09-04"], messages=history,
    )
    history.append({"role": "assistant", "content": response.content})

    # The next request sends this reply too, so count it.
    conversation_tokens = response.usage.input_tokens + response.usage.output_tokens
    print(f"turn {turn}: {conversation_tokens} tokens")
    if conversation_tokens > COMPACT_AT_TOKENS and turn < len(QUESTIONS):
        summary = client.beta.messages.create(
            model=MODEL, max_tokens=4096, system=SYSTEM,
            betas=["compact-2026-09-04"], messages=history,
            compaction={"type": "summarize"},
        )
        if summary.stop_reason == "compaction":
            history = [{"role": "assistant", "content": summary.content}]
            print(f"Compacted before turn {turn + 1}")
            print("summary block:", summary.content)
        else:
            print(f"No summary: stop_reason={summary.stop_reason}")

print("FINAL ANSWER:", next((b.text for b in response.content if b.type == "text"), ""))
```

Run it.

**You should see:** token counts that rise turn by turn, then a line `Compacted before turn N` and a printed summary block. On the turn after it, the token count is much lower than the one before. Then, at the end, a final answer that should contain `PLUM-17`.

If `Compacted` never prints, lower `COMPACT_AT_TOKENS` (try 800). 2,500 is the docs' sample value and was not tested on this model by the content team.

**Why:** this is the lesson's on-demand loop, with the model ID moved to a constant and one planted fact. Four details matter.

- The compaction request sends the same `system` and `messages`, plus `compaction={"type": "summarize"}`. If you had `tools`, you would send the same `tools` too.
- The beta header is on **every** call, not only the compaction call. Once a compaction block is in `history`, later requests need it.
- You use the summary only when `stop_reason` is `"compaction"`.
- You replace the whole `history` with the returned block, so the summarized messages are gone.

The summary is lossy. If your final answer does not contain `PLUM-17`, you have just seen a summary drop a fact. That is not a bug in your code. It is the limit the lesson warns about: put a fact that must survive somewhere that compaction cannot reach (for an Agent SDK agent, CLAUDE.md; or notes outside the window, as in step 13). **Record the result, and the token counts before and after compaction.** Remember that the compaction call itself is billed like any request. It shows up in `usage.iterations`, and the top-level token fields are zero for that call.

---

## Step 7 — Break it: leave the summarized messages in place

**Do this.** In `compact_demo.py`, change the rebuild line to:

```python
            history = [{"role": "assistant", "content": summary.content}] + history
```

Run it.

**You should see:** `Compacted` printed, and then a token count on the next turn that is **not** lower. It is probably higher. The first compaction is silent: nothing fails and nothing saved. Because the count did not fall below `COMPACT_AT_TOKENS` (1200), compaction fires again on the next turn. Now the history holds a new block first and the old block still inside the old messages, so the next request carries two compaction blocks. Expect a 400 error a few turns after the first compaction. The docs say to send exactly one block, in the right place. Read the error and **write it down**. If you see no error, record that too.

**Why:** the compaction block is there, but all the old messages come after it, so they are sent again. You paid for a summary and saved nothing. The first time, only the token counts show it, which is why step 6 told you to record them. The second time, the duplicated block makes the API reject the request.

**Then restore** the correct line:

```python
            history = [{"role": "assistant", "content": summary.content}]
```

---

## Step 8 — Break it: a compaction call that produces no summary

**Do this.** In `compact_demo.py`, change `max_tokens=4096` in the **compaction** call (the second `create`) to `max_tokens=50`. Run it.

**You should see:** `No summary: stop_reason=max_tokens`, and the script carries on with the full history. It is not emptied.

**Why:** `max_tokens` caps the whole compaction call, so 50 tokens cuts the summary off. A cut-off summary is not a summary. The response is still HTTP 200, with empty `content`. Your `if summary.stop_reason == "compaction"` check is the only thing between this and a history of `[{"role": "assistant", "content": []}]`, which would leave the model with nothing. Do not run that version on purpose. Just note that without the check it would run silently.

**Then restore** `max_tokens=4096`.

---

## Step 9 — Put a rule where compaction cannot reach it (Agent SDK)

This step uses the Agent SDK from topic 6.1. It reuses the `logs/` folder.

**Do this.**

1. In `work/` create `CLAUDE.md`. The first section is copied from the docs. The second is our own rule, to test where persistent rules live.

   ```markdown
   # Summary instructions

   When summarizing this conversation, always preserve:
   - The current task objective and acceptance criteria
   - File paths that have been read or modified
   - Test results and error messages
   - Decisions made and the reasoning behind them

   # Rules

   Always end your final answer with the exact line: Reviewed-by: context-lab
   ```

2. Create `sdk_agent.py`. Run it from `work/`, so that `logs/` and `CLAUDE.md` are in the current folder.

   ```python
   import asyncio
   from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


   async def main():
       options = ClaudeAgentOptions(
           allowed_tools=["Read", "Glob", "Grep"],
           permission_mode="dontAsk",
           setting_sources=["project"],  # this is what loads CLAUDE.md
           max_turns=30,
           max_budget_usd=0.50,  # hard cap on spend for this run
       )
       try:
           async for message in query(
               prompt="Find the cause of the outage in the logs folder.", options=options
           ):
               if isinstance(message, SystemMessage):
                   subtype = getattr(message, "subtype", None)
                   print("system message:", subtype)
                   if subtype == "compact_boundary":
                       print("Context was compacted here.")
               elif isinstance(message, ResultMessage):
                   if message.subtype == "success":
                       print(message.result)
                   else:
                       print(f"Stopped without a result: {message.subtype}")
                   print(message.usage)
       except Exception as exc:
           print(f"Run ended with an error: {exc}")


   asyncio.run(main())
   ```

   The cost cap `max_budget_usd=0.50` is our own number, not from the docs. Change it if you want a lower cap.

3. Run it: `python sdk_agent.py`.

**You should see:** at least one `system message:` line (probably `init`), a final answer that names `cfg-4471`, and the last line of the answer reading `Reviewed-by: context-lab`. Then a `usage` dictionary. A short run like this will probably **not** reach compaction, so you will probably not see `Context was compacted here.` That is fine.

To see where the rule comes from, change `setting_sources=["project"]` to `setting_sources=[]` and run again.

**You should see with `[]`:** the final line `Reviewed-by: context-lab` is missing, because `CLAUDE.md` was not loaded.

**Why:** `setting_sources=["project"]` loads `CLAUDE.md`, and its content is re-injected on every request. So the rule cannot be summarized away. A rule typed into the first prompt is part of the history, so a summary may drop it. If you ever see a `compact_boundary` line and the agent then breaks a rule, suspect a rule that was not in `CLAUDE.md`. The lesson did not show how the Python SDK exposes the `compact_boundary` subtype. Your print of every system message subtype is how you check the real attribute name. Built-in tools such as `Read` return whole files here, and the lesson does not cover trimming them. The levers it gives for an SDK agent are subagents, scoped tools and lower `effort`.

**Then restore** `setting_sources=["project"]`.

---

## Step 10 — Write the comparison

Fill in one table from your notes. These are your measured numbers, not ours.

| Run | Max tokens in one turn | Turns | Finished? |
|---|---|---|---|
| Step 2: whole files | | | no (over budget) |
| Step 3: trimmed at source | | | |
| Step 5: results piling up, no clearing | | | |
| Step 5: with clearing | | | |
| Step 6: before compaction / after | | | |

Then answer in writing: which fix would you try first on a new failing agent, and why? Use the order in lesson section 3.6 and the trade-off table in section 7.

---

## Step 11 — Probe for context rot (added 2026-11)

You will plant one fact in synthetic logs, pad the prompt to three sizes, and ask for the fact. This tests the lesson's claim (sections 3.3 and 3.13) on your own model. It is a small probe, not a benchmark.

**Do this.** Create `rot_probe.py`:

```python
import random

import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
SIZES = (50, 800)      # log lines of padding. Add 2500 later if the cost is fine.
TRIALS = 2
DISTRACTOR = False     # run once with False, then once with True

FACT = "2026-11-20T04:00:30Z WARN  svc=api-9 maintenance window ticket MW-5532 approved by Dana"
NEAR_MISS = ("2026-11-20T04:00:31Z WARN  svc=api-9 maintenance window ticket MW-5523 "
             "was rejected and cancelled")
QUESTION = ("Which maintenance window ticket was approved? "
            "Answer with the ticket ID only.")


def build_prompt(n_lines):
    random.seed(11)  # same padding every run
    rows = [f"2026-11-20T04:{(i // 60) % 60:02d}:{i % 60:02d}Z INFO  svc=api-{i % 3} "
            f"request ok id={random.randint(10000, 99999)} latency_ms={random.randint(5, 90)}"
            for i in range(n_lines)]
    spot = len(rows) // 10  # the fact sits early in the prompt
    rows.insert(spot, FACT)
    if DISTRACTOR:
        rows.insert(spot + 1, NEAR_MISS)
    return "\n".join(rows) + "\n\n" + QUESTION


for n_lines in SIZES:
    prompt = build_prompt(n_lines)
    right = 0
    tokens = 0
    for _ in range(TRIALS):
        r = client.messages.create(model=MODEL, max_tokens=50,
                                   messages=[{"role": "user", "content": prompt}])
        answer = "".join(b.text for b in r.content if b.type == "text")
        tokens = r.usage.input_tokens
        right += "MW-5532" in answer
    print(f"lines={n_lines} input_tokens={tokens} correct={right}/{TRIALS} "
          f"distractor={DISTRACTOR}")
```

Run it with `DISTRACTOR = False`. Then set `DISTRACTOR = True` and run again. Write down both result lines.

**You should see:** one line per size, with the real `input_tokens` the API reports. Many current models will answer `MW-5532` every time at these sizes, so a table of all `correct=2/2` is a normal result. If a size shows fewer correct answers, or the distractor run does worse than the plain run, that is rot showing up in your own data. If you add 2500 lines and the run is cheap enough, record that row too.

**Why:** the lesson says recall can degrade as the token count grows, even inside a 1M window, and that a single distractor can hurt (Chroma's finding, third-party research). It also says exact thresholds vary by model, so you measure your own. Two runs per size is too few to prove anything. A clean result means "no rot seen at these sizes on this easy task", not "no rot". Do not draw a rule about how to order your own prompts from this probe, and do not copy Chroma's shuffled-haystack result into one. Keep the table. You use it in step 15.

---

## Step 12 — Find the harness in your own code (added 2026-11)

This step costs nothing. You only read.

**Do this.** Open `log_agent.py` from step 3 (the trimmed version). Using the lesson's working definition of an agent harness (section 3.14: the code around the model that runs the loop, supplies tools, and decides what goes into each request), write four short notes:

1. Which lines run the loop?
2. Which lines supply the tools?
3. Which lines decide what goes into each request?
4. Which lines decide when the run stops, and how it says why?

Then write one more line: for each of steps 3, 4, 5 and 6, say which of these jobs you changed.

**You should see (in your own notes):**

1. The `for turn in range(...)` loop.
2. The `tools` list, `run_tool`, `list_logs` and `read_log`.
3. The `messages` list and its two `append` calls, the tool results (what `read_log` returns), and, in step 5, `call_model` with `context_management`.
4. The `MAX_TURNS` limit, the `BUDGET` check and the final `FINISHED` / `FAILED` / `STOPPED` prints.

Your changes: step 3 changed what the tools return. Step 4 measured what is loaded upfront. Step 5 changed what the server keeps in each request. Step 6 changed what the history holds after a summary.

**Why:** the lesson calls the term loose and gives the team's own definition, so there is no single right answer, only a consistent one. The point is that "changing only what goes into context" meant editing the harness. The harness article's two agents (initializer and coding agent) share one harness and differ only in the first user prompt. That is the design you build in the next step: same code, different first message.

---

## Step 13 — Notes that survive a reset (added 2026-11)

You build the harness-article pattern in miniature: a progress file and a JSON feature list, read at the start of each session. Each session starts with an empty window.

**Do this.** Create `notes_agent.py` in the `work/` folder (it uses the `logs/` folder from step 1):

```python
import json
import sys
from pathlib import Path

import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
LOG_DIR = Path("logs")
NOTES_DIR = Path("notes")
PROGRESS = NOTES_DIR / "claude-progress.txt"
FEATURES = NOTES_DIR / "feature_list.json"
MAX_LINES = 40
MAX_TURNS = 10
SYSTEM = ("You investigate an outage in log files. You have no memory between sessions: "
          "your notes are your only memory. Work on one feature at a time. Use notes_append "
          "to record what you learn. When a feature is done, call notes_mark_passed. "
          "Never redo work your notes say is done.")

INITIAL_FEATURES = [
    {"category": "diagnosis",
     "description": "Identify which service first logged the outage error",
     "steps": ["List logs", "Search each log for the first ERROR line"], "passes": False},
    {"category": "diagnosis",
     "description": "Record the root cause with file path and line",
     "steps": ["Read the matching lines", "Write the cause to the progress file"],
     "passes": False},
]

TOOLS = [
    {"name": "list_logs",
     "description": "List log files with sizes in bytes. Never returns contents.",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "read_log",
     "description": ("Return only the lines of one log file that contain a text pattern, at "
                     "most 40. name is a file name from list_logs. pattern is plain text, "
                     "case sensitive, for example ERROR. The first line says how many lines "
                     "matched. Do not use an empty pattern."),
     "input_schema": {"type": "object",
                      "properties": {"name": {"type": "string"}, "pattern": {"type": "string"}},
                      "required": ["name", "pattern"]}},
    {"name": "notes_append",
     "description": ("Append one line (at most 300 characters, no line breaks) to the "
                     "progress file. Use it for findings, IDs and decisions."),
     "input_schema": {"type": "object", "properties": {"line": {"type": "string"}},
                      "required": ["line"]}},
    {"name": "notes_mark_passed",
     "description": ("Mark one feature as done. index is its position in the feature list, "
                     "starting at 0. This changes only the passes field."),
     "input_schema": {"type": "object", "properties": {"index": {"type": "integer"}},
                      "required": ["index"]}},
]


def context_tokens(usage):
    return (usage.input_tokens + (usage.cache_read_input_tokens or 0)
            + (usage.cache_creation_input_tokens or 0) + usage.output_tokens)


def init_notes():
    NOTES_DIR.mkdir(exist_ok=True)
    if PROGRESS.exists() or FEATURES.exists():
        sys.exit("Notes already exist. Delete the notes/ folder to start again.")
    PROGRESS.write_text("")
    FEATURES.write_text(json.dumps(INITIAL_FEATURES, indent=2))
    print("notes created")


def list_logs():
    return [{"name": p.name, "bytes": p.stat().st_size} for p in sorted(LOG_DIR.glob("*.log"))]


def read_log(name, pattern):
    path = LOG_DIR / Path(name).name  # drops any folder part the model sends
    with open(path) as f:
        hits = [line.rstrip() for line in f if pattern in line]
    shown = hits[:MAX_LINES]
    note = f"{len(hits)} matching lines in {path.name}; showing {len(shown)}."
    return note + "\n" + "\n".join(shown)


def notes_append(line):
    if not isinstance(line, str) or not line.strip() or "\n" in line or len(line) > 300:
        raise ValueError("line must be one non-empty line of at most 300 characters.")
    with open(PROGRESS, "a") as f:
        f.write(line.strip() + "\n")
    return "ok"


def notes_mark_passed(index):
    entries = json.loads(FEATURES.read_text())
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(entries):
        raise ValueError(f"index must be an integer from 0 to {len(entries) - 1}.")
    entries[index]["passes"] = True  # the only field the agent may change
    FEATURES.write_text(json.dumps(entries, indent=2))
    return "ok"


def run_tool(name, tool_input):
    if name == "list_logs":
        return list_logs()
    if name == "read_log":
        return read_log(tool_input["name"], tool_input["pattern"])
    if name == "notes_append":
        return notes_append(tool_input.get("line"))
    if name == "notes_mark_passed":
        return notes_mark_passed(tool_input.get("index"))
    raise ValueError(f"Unknown tool: {name}")


def session(task):
    notes = (PROGRESS.read_text() or "(empty)") + "\n\nFeature list:\n" + FEATURES.read_text()
    messages = [{"role": "user",
                 "content": f"{task}\n\nYour notes from earlier sessions:\n{notes}"}]
    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, system=SYSTEM, tools=TOOLS, messages=messages)
        print(f"turn {turn}: {context_tokens(response.usage)} tokens, "
              f"stop_reason={response.stop_reason}")
        if response.stop_reason != "tool_use":
            print("FINAL:", next((b.text for b in response.content if b.type == "text"), ""))
            return
        results = []
        for block in response.content:
            if block.type == "tool_use":
                try:
                    out = run_tool(block.name, block.input)
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": json.dumps(out)})
                    print(f"  ran {block.name}({block.input})")
                except Exception as exc:
                    results.append({"type": "tool_result", "tool_use_id": block.id,
                                    "content": str(exc), "is_error": True})
                    print(f"  ran {block.name}({block.input}) -> ERROR: {exc}")
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    print("STOPPED: MAX_TURNS reached")


if __name__ == "__main__":
    if sys.argv[1] == "init":
        init_notes()
    else:
        session(sys.argv[2])
```

Run these commands one at a time. The second and third are separate processes, so the second session has an empty window.

```bash
python notes_agent.py init
python notes_agent.py run "Session A. Do ONLY the first feature. Also record this fact in your notes: the incident ticket is INC-9021. Then stop."
cat notes/claude-progress.txt
cat notes/feature_list.json
cp -r notes notes_backup
python notes_agent.py run "Session B. Do the remaining feature. In your final answer give the root cause, the config change ID, and the incident ticket ID."
```

**You should see**

- After session A: the progress file has a few lines, including `INC-9021` and that `db-2` logged the first error. In `feature_list.json`, entry 0 has `"passes": true` and entry 1 still has `false`. The other fields are unchanged.
- Session B: the first turn is small (a few thousand tokens at most), because the window held only the task and the notes. The final answer names `cfg-4471`, the pool change from 50 to 20, and `INC-9021`. The model did not see `INC-9021` in any log. It could only have it from the notes.

**Why:** this is the harness article's recipe reduced to its core. The notes are outside the window, so a new session rebuilds what it needs from a few lines. The tools have no path input, so the model cannot write anywhere except the two fixed files. `notes_mark_passed` takes only an index, so the model cannot rewrite the list. Compaction alone would not carry a fact like `INC-9021` across sessions, because a new session has no history to compact. The agent's own discipline still matters: if it never calls `notes_append`, the next session is blind.

**Break it.** Empty the progress file and run session B again:

```bash
: > notes/claude-progress.txt
python notes_agent.py run "Session B. Do the remaining feature. In your final answer give the root cause, the config change ID, and the incident ticket ID."
```

**You should see:** the model cannot give `INC-9021`. It may say it does not know, or it may guess. Write down which. Then restore: `rm -r notes && mv notes_backup notes`.

**Why:** the note was the only place the fact lived. That is why the lesson says notes are only as good as what the agent writes to them.

---

## Step 14 — Isolate a noisy search in a subagent (added 2026-11)

This step uses the Agent SDK again. Run it from `work/`. The prompt is long, so each run has a spending cap.

**Do this.** Create `sdk_subagent.py`:

```python
import asyncio
import sys

from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage

MODE = sys.argv[1]  # "direct", "sub", or "sub-vague"

REPORT_PROMPT = {
    "sub": ("You search log files. Report only: the file paths you checked, the exact "
            "error lines that matter, any config change ID you saw, and your conclusion."),
    "sub-vague": "You search log files. Report briefly whether you found the cause.",
}

TASK = ("Find the cause of the outage in the logs folder. Give the file path, the exact "
        "error lines, and the config change ID.")


async def main():
    if MODE == "direct":
        prompt = TASK
        agents = None
        tools = ["Read", "Grep", "Glob"]
    else:
        prompt = "Use the log-reader subagent for this, and wait for its report. " + TASK
        agents = {
            "log-reader": AgentDefinition(
                description="Searches large log files and reports findings",
                prompt=REPORT_PROMPT[MODE],
                tools=["Read", "Grep", "Glob"],  # read-only
            )
        }
        tools = ["Read", "Grep", "Glob", "Agent"]  # "Agent" lets the parent start it
    options = ClaudeAgentOptions(
        allowed_tools=tools, agents=agents, permission_mode="dontAsk",
        max_turns=30, max_budget_usd=0.50,  # our own cap, not from the docs
    )
    inside = 0
    try:
        async for message in query(prompt=prompt, options=options):
            if getattr(message, "parent_tool_use_id", None):
                inside += 1  # a message from inside a subagent
            if isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(message.result)
                else:
                    print(f"Stopped without a result: {message.subtype}")
                print(message.usage)
    except Exception as exc:
        print(f"Run ended with an error: {exc}")
    print("messages from inside a subagent:", inside)


asyncio.run(main())
```

Run these three, one at a time, and write down the printed `usage` and the final answer each time:

```bash
python sdk_subagent.py direct
python sdk_subagent.py sub
python sdk_subagent.py sub-vague
```

**You should see**

- `direct`: an answer with `db-2.log`, the error lines and `cfg-4471`. `messages from inside a subagent: 0`.
- `sub`: the same facts in the answer, and a count above 0 for messages from inside a subagent. If the count is 0, either the parent did the work itself or your SDK exposes the field under another name. Print `type(message).__name__` and the message to check. The lesson says messages from a subagent carry `parent_tool_use_id`, but not how Python exposes it.
- `sub-vague`: an answer that is thinner. The file path, the exact lines or `cfg-4471` may be missing, because the parent saw only the short report.

**Why:** the subagent's many tool calls and results stay in its own window. Only its final message returns, so the parent's window grows by a report and not by every file read. The parent got nothing from the subagent except what that final message held, so the report prompt decides which facts survive. `"Agent"` in `allowed_tools` is what lets the parent start it, and `tools=[...]` keeps the subagent read-only. Do not assume the `usage` from the `sub` run covers the subagent's own requests. The lesson says only that `max_budget_usd` includes subagent spend. Compare the totals on your account's usage page if you want the true cost. The lesson's point stands either way: the main window is smaller, but the total spend can be larger.

**Break it.** Remove `"Agent"` from the `tools` list in the `sub` branch and run `python sdk_subagent.py sub`.

**You should see:** the subagent is never started (the count stays 0). The parent either does the search itself with `Read` and `Grep`, or says it cannot delegate. Write down which. Then restore `"Agent"`.

---

## Step 15 — Add the new results to your comparison (added 2026-11)

Add these rows to the table from step 10. Use your measured numbers.

| Run | What you measured | Result |
|---|---|---|
| Step 11, no distractor | `correct` by size | |
| Step 11, with distractor | `correct` by size | |
| Step 13, session A | Tokens on turn 1 | |
| Step 13, session B | Tokens on turn 1, and whether `INC-9021` came back | |
| Step 13, notes emptied | Did the model know `INC-9021`? | |
| Step 14, `direct` / `sub` / `sub-vague` | Facts in the final answer, `usage`, subagent message count | |

Then answer in writing:

1. Did you see rot? If not, say what you would change to look for it (size, distractors, a harder question).
2. Which of compaction, note-taking and subagents did steps 13 and 14 use, and which task from lesson section 3.17 does each one suit?
3. What did the subagent cost you that the `direct` run did not?

---

## Finish

1. Keep `log_agent.py`. Exercise and debug practice use the same ideas against an offline fake.
2. Leave the virtual environment with `deactivate` when you stop.
3. Answer the four "Explain it back" questions in `lesson.md` section 9 (question 4 was added 2026-11), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A token jump of thousands straight after a tool that returned a whole file, and the run failing at your budget.
- [ ] The same task finishing after you changed only the tool's output.
- [ ] The token cost of upfront loading versus identifiers.
- [ ] `context_management` showing what was cleared, or a note of what you printed instead.
- [ ] A compaction that produced a summary, with token counts before and after.
- [ ] A planted fact that survived the summary, or did not.
- [ ] A compaction that saved nothing because old messages were left in, and the error (probably a 400 for two compaction blocks) when it fired a second time.
- [ ] A compaction call that returned `max_tokens` and no summary.
- [ ] A rule in `CLAUDE.md` that appeared with `setting_sources=["project"]` and vanished without it.
- [ ] (added 2026-11) A rot probe table with real `input_tokens` per size, with and without a distractor, and an honest note on whether any rot showed.
- [ ] (added 2026-11) Your own labels for the four harness jobs in your loop.
- [ ] (added 2026-11) A fact (`INC-9021`) that came back in a fresh session from the notes file, and the same run failing after you emptied the file.
- [ ] (added 2026-11) A feature list where only `passes` changed.
- [ ] (added 2026-11) A subagent run where only the report reached the parent, and a vague report that lost facts.
