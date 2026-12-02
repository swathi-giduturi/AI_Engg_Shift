Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 3.2 Guided lab — watch the loop from the inside

**What you do:** you run one real request in Claude Code and record every turn. Then you test, one at a time, the parts of the harness that the lesson described: the context window, a denied tool call, `Bash` state, the `Edit` checks, a checkpoint, compaction, the transcript on disk and sessions. You finish by drawing the flow and linking each step to your 2.2 loop. That drawing is the outcome of this topic.

**Time:** about 90 minutes.

**Cost — read this first.** Steps 1 to 13 call a model, and that costs money. You need a paid Claude subscription or pre-paid Claude Console credits. The whole lab is roughly 15 to 20 short requests on a tiny project. The content team did not verify any price, so we cannot give you a figure. Check your plan or the usage page of your account before you start. Steps 0, 4, 12 and 14 are free. There is no local or mock route for the paid steps, because the purpose of the lab is to watch a real session. The exercise and the debug task have a free offline route.

**What this lab cannot show you.** The content team did not run Claude Code. The lab cannot show you what a tool-call line, a permission prompt, the `/context` output or the rewind screen looks like. Each step tells you what to look for. Where the lab says "you should see", it is an expectation taken from the docs, not a recorded result. Write down what you actually saw.

**Version.** The brief checked Claude Code 2.1.332 on 2026-11-25. Features in this lab change by version. If a command is missing, run `/help` and check the docs in `resources.md`.

---

## Step 0 — Setup (free)

**What to install:** Claude Code (you installed it in 3.1) and Python 3.10 or later with pytest (topic 1.1).

**Accounts:** one of a Claude subscription, a Claude Console account with pre-paid credits, or a supported cloud provider.

**Environment variables to set:** none.

**Environment variable to check:** `ANTHROPIC_API_KEY`. You do not need it for this lab. If it is set and you approve it when Claude Code asks, the login prompt is skipped. Decide on purpose which account you want to use.

**Do this**

1. Check the install.

   ```bash
   claude --version
   ```

2. Check whether the key is set, without printing it.

   ```bash
   python3 -c "import os; print('key is SET' if os.environ.get('ANTHROPIC_API_KEY') else 'key is not set')"
   ```

3. Open your 3.1 project and check its starting state.

   ```bash
   cd ~/cc-lab/first-project
   source .venv/bin/activate
   python -m pytest
   ```

   **Fallback, if you do not have the 3.1 project or its tests fail.** Do not repair it. Build a fresh one:

   ```bash
   mkdir -p ~/cc-lab/loop-project
   cd ~/cc-lab/loop-project
   python3 -m venv .venv
   source .venv/bin/activate
   python3 -m pip install -U pytest
   ```

   Create `app.py`:

   ```python
   def add(a, b):
       return a + b
   ```

   Create `test_app.py`:

   ```python
   from app import add


   def test_add():
       assert add(2, 3) == 5
   ```

   Create `CLAUDE.md`:

   ```markdown
   # Commands
   - Run all tests: python -m pytest
   ```

   Then run `python -m pytest`. Use `~/cc-lab/loop-project` wherever this lab says `~/cc-lab/first-project`.

4. Find your 2.2 loop file, `calendar_agent.py`. You will read it in step 14. You will not run it.

   **Fallback, if your 2.2 loop is missing or broken.** Do not debug it here. Open section 5 of the 2.2 lesson (`lessons/02-claude-api/2.2-tool-use-agent-loop/lesson.md`) and use the loop printed there, as it stands. It already has a turn cap.

5. Create your notes file **outside the project**, so that it is not part of what Claude reads.

   ```bash
   touch ~/cc-lab/flow-3.2.md
   ```

**You should see:** a version number followed by `(Claude Code)`, `key is SET` or `key is not set`, and a pytest run in which every test passes.

**Why:** the project is outside this learning workspace, as in 3.1, so that the workspace's own `CLAUDE.md` is not involved. Passing tests are your known starting state. You activate the virtual environment before you launch `claude`, because each `Bash` command runs in a separate process and an activation inside one command would not carry to the next.

---

## Step 1 — Start a named session in Manual mode (first paid step)

**Do this**

1. In the project folder, with the environment active:

   ```bash
   claude -n loop-lab
   ```

2. Press `Shift+Tab` until the mode is **Manual**.

**You should see:** a session starts. The mode name changes each time you press `Shift+Tab`. The modes are Auto, Manual, Accept edits and Plan.

**Why:** `claude -n <name>` gives the session a name, so that you can resume it by name in step 13. Auto mode is the built-in starting mode in interactive terminal and VS Code sessions from version 2.1.283. On earlier versions, Auto is the starting mode only on Pro, Max, Ultra and Team plans. So the mode you start in depends on your version and plan: do not assume, and check it with `Shift+Tab`. In Auto, a classifier checks most actions and you see few prompts. In Manual, Claude Code asks before file edits and shell commands. For this lab you want to see the permission check happen, so you choose Manual.

---

## Step 2 — Look at the context window before you type any request

**Do this.** Type:

```text
/context
```

Copy what you see into `~/cc-lab/flow-3.2.md` under a heading `Context before the request`.

**You should see:** a report of what is using the context window. You have not asked for anything yet, and the window is already partly used. Look for entries for the system prompt, for `CLAUDE.md` and for tools.

**Why:** some context loads before you type: the system prompt, environment information, `CLAUDE.md`, auto memory, MCP tool names and skill descriptions. In 2.2 terms, this is what goes in the `system` and `tools` parameters. Your 2.2 script sent two short tool definitions. Claude Code sends a great deal more, on every request.

The docs give example sizes: system prompt 4,200 tokens, project `CLAUDE.md` 1,800. Those are illustrations, not measurements of your project. Your numbers will differ.

---

## Step 3 — Check which tools your own session has

**Do this.** Type:

```text
without calling any tool, list the exact names of the tools you have available in this session. names only.
```

Copy the list into your notes under `Tools in my session`.

**You should see:** a list of names. Expect `Read`, `Edit`, `Write` and `Bash` at least. Look specifically for `Glob` and `Grep`. On macOS you should expect them to be missing from the list. Write down whether each is there. This is the model's own report, so treat it as a strong hint. The tool names that appear on screen when tools run (step 5) are the firmer evidence.

**Why:** the tool names are exact strings. You will use them later in permission rules (3.4), subagent tool lists (4.3) and hook matchers (4.4). The tools reference marks `Glob` and `Grep` as "Absent by default on macOS, Linux, and WSL". Its "Glob tool behavior" section explains why: on those platforms Claude Code leaves them out of the default tool set, and Claude searches with `find` and `grep` through the `Bash` tool (embedded `bfs` and `ugrep`). Those searches reach hooks and permission rules as `Bash` calls. The tools come back if you name `Glob` or `Grep` in `--tools` or `--allowedTools`, or if a subagent lists them without `Bash`. The Agent SDK page lists both as built-in, which is why you see them in the section 5 example. Compare this list with what your 3.1 tool log recorded for searches.

---

## Step 4 — Plant a failing test by hand (free)

**Do this.** In a **second terminal** (not the Claude Code one):

```bash
cd ~/cc-lab/first-project
source .venv/bin/activate
```

Add this function to the end of `app.py`. The bug is deliberate.

```python
def multiply(a, b):
    return a + b
```

Add this to the end of `test_app.py`.

```python
def test_multiply():
    from app import multiply
    assert multiply(3, 4) == 12
```

Run the tests:

```bash
python -m pytest
```

**You should see:** one failing test, `test_multiply`, with `assert 7 == 12`. The other tests pass.

**Why:** you need a request that makes the loop go through all three phases. A failing test gives Claude something to find (gather context), something to change (take action) and a way to check (verify results). You planted the bug yourself, so you know the right answer before Claude starts.

---

## Step 5 — One request, recorded turn by turn

**Do this**

1. In your notes file, add this table under a heading `Turn log`.

   ```markdown
   | Order | Tool name on screen | What it did (file or command) | Asked permission? | Phase | Name in my 2.2 loop |
   |---|---|---|---|---|---|
   ```

2. In the Claude Code terminal, type:

   ```text
   a test in this project fails. find the cause, fix app.py, and run python -m pytest to confirm. then show me the command you ran and its output.
   ```

3. Read each permission prompt before you approve it. For every tool call, add one row. In the last column write the 2.2 name for what just happened: `tool_use` when the model asks, `run_tool` when the harness runs it, `tool_result` when the output goes back.

**You should see:** tool calls in roughly this order. The model chooses its own tools, so the order and count can differ.

| What you are likely to see | Phase | Asked permission in Manual mode? |
|---|---|---|
| `Bash` running `python -m pytest` | Gather context | Yes, unless the command is in the built-in read-only set |
| `Read` on `app.py` and `test_app.py` | Gather context | No |
| `Edit` on `app.py` | Take action | Yes |
| `Bash` running `python -m pytest` again | Verify results | Yes, unless you already allowed it |
| A final message with text only | Loop ends | — |

If Claude also searches for something (for example for where `multiply` is defined), expect that search to appear as a `Bash` call running `find` or `grep`, not as `Glob` or `Grep`. On macOS those two tools are absent by default (step 3). Record such a call in your turn log as `Bash`, and write the actual command in the "What it did" column. It is a gather-context step.

In your second terminal, confirm the result yourself:

```bash
python -m pytest
cat app.py
```

All tests pass and `multiply` returns `a * b`.

**Why:** this is the loop from section 4 of the lesson, with your own eyes on it.

- Each tool call is one model output that asks for a tool. In 2.2 that was `stop_reason == "tool_use"` with a `tool_use` block.
- The harness ran the tool. In 2.2 that was your `run_tool` dispatcher.
- The output went back into context. In 2.2 that was the `tool_result` block.
- The last message had no tool call, so the loop ended. In 2.2 that was `stop_reason == "end_turn"` and the `break`.
- `Read` ran without asking and `Edit` asked. That is the permission check, which sits between "the model asks" and "the tool runs". Your 2.2 loop has nothing in that place.
- Did you see a `Read` on `app.py` before the `Edit`? Write down what you saw. The first of the three `Edit` checks is read-before-edit. The tools reference says Claude Opus 4.6, Claude Haiku 4.5 and older models always require the read. Newer models can edit an unread file when reading it would not need a permission prompt and the `Read` tool is available. `Read` needs no prompt here, so on a newer model you may see no `Read` first. Both results are normal. A read cut short by a `PARTIAL view` notice does not count as a read.

Optional: the Agent SDK agent-loop page says read-only tools can run concurrently, and `Edit`, `Write` and `Bash` run one after another. If you see two `Read` calls appear together, note it in your table. If you do not, that is fine: the docs do not say how an interactive session shows this.

---

## Step 6 — Look at the context window again

**Do this.** Type:

```text
/context
```

Copy the output into your notes under `Context after the request`. Compare it with step 2.

**You should see:** more of the window in use than in step 2. The growth is in the conversation: your request, the file contents that were read, and the test output from two runs.

**Why:** the window does not reset between turns. Everything accumulates. Each file read and each command output stays in context for the rest of the session. This is the same thing you saw in 2.2, where the `messages` list grew by two messages per round and was resent whole each time. Here the tool results are whole files and whole test logs, so the growth is faster.

---

## Step 7 — Deny a tool call

**Do this**

1. Type:

   ```text
   create a file called scratch.txt that contains the single word test
   ```

2. When Claude Code asks for permission, **refuse**. Choose the option that says no. If it asks again by another route (for example a `Bash` command that writes the file), refuse again.

3. Watch what Claude does next. Then, in your second terminal:

   ```bash
   ls scratch.txt
   ```

**You should see:** the session does not end and does not crash. Claude either tries a different way to do the task, or tells you it cannot proceed. `ls` reports that there is no such file.

**Why:** when a tool call is denied, Claude receives a rejection message as the tool result. It typically tries a different approach or reports that it cannot proceed. The closest thing in your 2.2 loop is a `tool_result` with `is_error: True`: the model still gets an answer for its tool call, so the conversation stays valid and the loop goes on. A denial is a tool result, not a stop. If you want Claude to stop, press `Esc`.

Add a line to your notes: what did Claude do after the denial?

---

## Step 8 — `Bash` keeps no shell state

**Do this**

1. Type this as one prompt:

   ```text
   run these as two separate Bash commands, not joined into one. first: export LAB_VAR=hello. second: echo "LAB_VAR=[$LAB_VAR]". then tell me exactly what the second command printed.
   ```

   Approve the commands after reading them. Check on screen that they really were two separate `Bash` calls.

2. Then type:

   ```text
   run cd /tmp as one Bash command. then run pwd as a second, separate Bash command. tell me exactly what pwd printed.
   ```

**You should see:** the first test prints `LAB_VAR=[]`, with nothing between the brackets. In the second test, `pwd` should print your project folder, not `/tmp`. If Claude joined the commands into one call, the result will differ. Ask again and insist on two calls.

**Why:** `Bash` runs each command in a separate process. Environment variables do not persist between commands. `cd` carries over only from a foreground command that exits with code 0 and ends inside the project directory. `/tmp` is outside the project, so that `cd` is not kept. Claude Code resets to the project directory and appends `Shell cwd was reset to <dir>` to the tool result, so look for that text on screen. This is common mistake 4. It is also why you activated the virtual environment before launching `claude` in step 0.

Two more facts to note, which this step does not test: the default timeout is two minutes and the ceiling is ten, and output comes back inline up to roughly 30,000 characters (roughly 10,000 for failure output).

---

## Step 9 — The `Edit` checks: exact match and uniqueness

**Do this**

1. In your second terminal, create `notes.txt` in the project folder with exactly this content.

   ```text
   task: write docs
   status: todo
   task: add tests
   status: todo
   task: release
   status: todo
   ```

2. In the Claude Code terminal, type:

   ```text
   in notes.txt, change the status of the task "add tests" to done. change nothing else in the file.
   ```

3. When the permission prompt for the edit appears, read it **before** you approve. Look at the text Claude wants to replace.

4. After approving, in your second terminal:

   ```bash
   cat notes.txt
   ```

**You should see:** on an older model, a `Read` on `notes.txt` first, with no permission prompt. On a newer model the `Read` may be skipped, because `Read` needs no prompt here. Write down which you saw. Then an `Edit`. The text being replaced should be longer than `status: todo` alone. It should include the line `task: add tests`, or enough around it to appear only once. After the edit, only the fourth line has changed, to `status: done`.

You may instead see a first `Edit` fail and a second one succeed. That is the same lesson, shown more directly.

**Why:** `Edit` does exact string replacement with an `old_string` and a `new_string`. There is no regex and no fuzzy matching. Three checks must pass.

1. **Read before edit.** The file must have been read in the current conversation. Older models always do this. Newer models may skip it when `Read` needs no prompt. This is the rule, not something you are guaranteed to have seen. A read cut short by a `PARTIAL view` notice does not count.
2. **Match.** `old_string` must appear exactly as written. One whitespace difference is a miss.
3. **Uniqueness.** `old_string` must appear exactly once. `status: todo` appears three times, so it cannot be used alone. The ways out are a longer string, or `replace_all: true`, which would have changed all three and was not what you asked for.

---

## Step 10 — Rewind with a checkpoint, and name what it cannot undo

**Do this**

1. In the Claude Code terminal, press `Esc` twice. Follow what the screen offers to rewind the `notes.txt` change. If you cannot find your way through it, type `undo the change you just made to notes.txt`.

2. In your second terminal:

   ```bash
   cat notes.txt
   ```

3. In your notes, answer in one line each:
   - What did the rewind restore?
   - Suppose step 9 had also run a command that changed a row in a remote database. Would the rewind have restored that row?

**You should see:** `notes.txt` back to three `status: todo` lines. Note what choices the rewind screen gave you. The brief does not record them.

**Why:** a checkpoint is taken before each prompt you send that starts a turn (not per edit). It covers files changed by Claude's file-editing tools, and the last 100 are kept. Checkpoints are separate from git and cover file changes only. They cannot undo remote actions such as changes to databases, APIs or deployments. So the answer to the second question is no. For a remote action, the protection has to come before the tool runs, at the permission check. This is common mistake 6.

---

## Step 11 — Compaction: what the summary keeps

**Do this**

1. Give a rule in chat only:

   ```text
   for the rest of this session, end every reply with this exact line: -- lab rule active
   ```

2. Ask one small question to see the rule at work:

   ```text
   in one sentence, what does multiply do?
   ```

3. Record the context, compact with a focus, and record it again:

   ```text
   /context
   /compact focus on the multiply fix and the commands that were run
   /context
   ```

4. Ask another small question:

   ```text
   in one sentence, what does add do?
   ```

**You should see**

- The reply in part 2 ends with `-- lab rule active`.
- The second `/context` shows less space used by the conversation than the first. The entries for the system prompt and `CLAUDE.md` are still there.
- The reply in part 4 may or may not end with `-- lab rule active`. Write down which. Either result is useful.

**Why:** compaction replaces the conversation history with a summary. Your chat rule lived only in that history. Whether it survives depends on whether the summary kept it, and that is not guaranteed: detailed early instructions may be lost. What does survive is re-loaded from outside the history: the system prompt and output style, project-root `CLAUDE.md` and auto memory (re-injected from disk), up to five most recently modified files, and the bodies of skills you invoked. So a rule that must last belongs in `CLAUDE.md`, not only in chat. This is common mistake 2.

In the docs' example, 22,225 tokens were in use before `/compact` and 17,095 after. That is an illustration. Your numbers will differ.

You ran `/compact` by hand. As context nears the limit, Claude Code does the same thing automatically. Your 2.2 loop has no such step. It appends two messages per round and never trims.

---

## Step 12 — The transcript on disk (free, read-only)

**Careful.** A transcript stores file contents and command output, so it can hold secrets. Open it read-only. Do not copy it, share it or commit it. This is the content team's advice, not a statement from the docs.

**Do this.** In your second terminal:

1. Find the folder for your project. Its name is your project path with every non-alphanumeric character replaced by `-`.

   ```bash
   ls ~/.claude/projects/ | grep cc-lab
   ```

2. Move into that folder (use the name you just saw) and list the transcripts, newest first.

   ```bash
   cd ~/.claude/projects/<the folder name you saw>
   ls -lt *.jsonl
   ```

3. Take the newest file name and look at its size, without changing it.

   ```bash
   wc -l <newest file>.jsonl
   grep -c tool_use <newest file>.jsonl
   ```

4. Read a little of it. Press `q` to leave.

   ```bash
   less <newest file>.jsonl
   ```

5. Go back to your project folder: `cd ~/cc-lab/first-project`.

**You should see:** a folder with a name like `-Users-yourname-cc-lab-first-project`. One or more `.jsonl` files, each named with a session ID. A line count well above the number of prompts you typed. A `tool_use` count above zero. In `less`, long lines of JSON. Look for the text of your step 5 request and for the test output.

The entry format is internal and changes between versions. If `grep -c tool_use` prints 0, the format may have changed. Look in `less` for how tool calls are recorded in your version.

**Why:** every message, tool use and result is written to a plaintext JSONL file. In 2.2 terms, this is roughly your `messages` list, saved to disk (approximate: the transcript also records requests sent to the model and metadata entries, see 3.19). Your 2.2 script kept `messages` in memory and lost it when the script ended. The transcript is what makes resume and fork possible. Default retention is 30 days, set by `cleanupPeriodDays` in `settings.json`. Because the format is internal, do not build tools that depend on it.

---

## Step 13 — Sessions: continue, start fresh, resume by name, fork

**Do this.** Leave the session first with `/exit`. After each part below, leave with `/exit` again.

1. **Continue.** Reopen the most recent session in this folder.

   ```bash
   claude --continue
   ```

   Ask:

   ```text
   without calling any tool, what bug did we fix in this session?
   ```

2. **A new session.**

   ```bash
   claude
   ```

   Ask:

   ```text
   without calling any tool, what bug did we fix in the previous session?
   ```

3. **Resume by name.**

   ```bash
   claude --resume loop-lab
   ```

   Ask the same question as in part 1.

4. **Fork.** Count the transcript files, fork, then count again. Use the folder name from step 12.

   ```bash
   ls ~/.claude/projects/<the folder name you saw>/*.jsonl | wc -l
   claude --continue --fork-session
   ```

   Type one short message in the forked session (for example `say ok`), then `/exit`, and count again:

   ```bash
   ls ~/.claude/projects/<the folder name you saw>/*.jsonl | wc -l
   ```

5. **An ID that does not exist.**

   ```bash
   claude --resume 00000000-0000-0000-0000-000000000000
   ```

**You should see**

| Part | Expected |
|---|---|
| 1 | Claude answers correctly: the `multiply` function added where it should multiply. The history is there |
| 2 | Claude says it has no record of a previous session. If it does know, run `/context` and look for where the knowledge came from: auto memory or `CLAUDE.md` |
| 3 | The same correct answer as part 1 |
| 4 | The second count is one higher than the first |
| 5 | The message `No conversation found with session ID: 00000000-0000-0000-0000-000000000000` |

Check the mode each time. On `--continue` or `--resume` it is usually restored; a plain `claude` starts in the default starting mode (sessions page).

**Why:** sessions are independent. Each new session starts with a fresh context window and no history from earlier sessions. Only auto memory and `CLAUDE.md` carry over. That is common mistake 1. Resume keeps the same session ID and appends to the same transcript. Fork copies the history into a new session ID and leaves the original unchanged, which is why one more file appeared. If you ever want two lines of work from one history, fork. Resuming the same session in two terminals makes both write to one transcript, and messages can go missing (common mistake 7).

---

## Step 14 — Draw the flow and link it to your 2.2 loop (free)

This step is the outcome of the topic. Do it from memory first. Only then compare with the lesson.

**Do this.** In `~/cc-lab/flow-3.2.md`:

1. **Draw the flow** for your step 5 request, from "I typed the request" to "the file on disk changed" to "the final answer". Use boxes and arrows on paper, or a Mermaid diagram. Use your own turn log, not the lesson's `auth.ts` example. Your drawing must show: the context being assembled, the model evaluating, the question "does the output have tool calls?", the permission check with both of its exits, the tool running, the checkpoint taken when you sent the prompt, the result going back into context, the transcript, and the end of the loop.

2. **Open your 2.2 loop file** beside the drawing (or the fallback loop from the 2.2 lesson). Next to each box, write the name from that file. Use the real names: `messages`, `tools`, `tool_use`, `run_tool`, `tool_result`, `is_error`, `stop_reason`, `end_turn`, `MAX_TURNS`. For each one, also write the line of your file where it lives.

3. **Mark every box that has no match** in your 2.2 file with the words "not in my 2.2 loop". For each, write the lab step where you saw it happen.

4. **Write three sentences** on what you would add to your 2.2 loop so that it does not exceed the context window on a long task.

**You should see:** when you are done, compare with section 4 of the lesson. A complete answer has these links.

| In Claude Code | In your 2.2 loop |
|---|---|
| Your typed request | The first `user` message in `messages` |
| System prompt, tool definitions, `CLAUDE.md` | The `system` and `tools` parameters |
| Model output that requests a tool | `stop_reason == "tool_use"` with a `tool_use` block |
| The harness running `Read`, `Edit` or `Bash` | Your `run_tool` dispatcher |
| The tool output going back into context | The `tool_result` block |
| A denied tool call | A `tool_result` with `is_error: True` (closest match) |
| Final text with no tool call | `stop_reason == "end_turn"`, the `break` |
| One turn | One trip round your `for` loop |
| The JSONL transcript | Your `messages` list, saved to disk (approximate: the transcript also records requests sent to the model and metadata entries, see 3.19) |

And these five boxes marked "not in my 2.2 loop":

| Not in the 2.2 loop | Where you saw it in this lab |
|---|---|
| Permission checks | Steps 5 and 7 |
| Checkpoints | Step 10 |
| Compaction | Step 11 |
| Session persistence (transcript, resume, fork) | Steps 12 and 13 |
| Hooks | Not seen in this lab. Topic 4.4 |

**Why:** the outcome of this topic is to draw and explain the path from a typed request to an edited file, and to link each step to your own loop. The map is the content team's teaching frame. The docs say that tool results feed back and that the loop ends when there are no tool calls. They do not show Claude Code's raw API requests on the pages the brief read. The brief also does not state the exact order of the permission check, the hook and the checkpoint snapshot inside the harness. Your drawing should claim only what you saw: a denied call did not run, and the checkpoint existed before the edit (it was taken when you sent the prompt), because you could rewind to it.

---

# Part 2 — the deepening steps, 15 to 23 (added 2026-11, deepening)

These steps cover lesson sections 3.11 to 3.19 and the harness-order diagram. Steps 15, 16, 17 and 23 are free and run offline with the Python standard library only. Steps 18 to 22 use Claude Code and cost tokens like any turn. Expect about 10 short requests in total, plus step 21, which reads a large file and can use tens of thousands of input tokens. The content team did not check prices, so we give no figure: look at your usage page afterwards. Extra time: about 75 minutes.

**Environment variables to set:** none. (Steps 19 and 22 set one for a single launch, on the same command line.)

**Honesty note.** The offline programs in steps 15 to 17 are toy models written by the content team to make the lesson's rules visible. They are not Claude Code's code and not the API's code. A match between a toy and the real tool is a match with what the docs say, not with a recording.

Make a folder for the toys, outside your project:

```bash
mkdir -p ~/cc-lab/deepening
cd ~/cc-lab/deepening
```

---

## Step 15 — Watch exact-prefix caching and the TTL in a toy (free, offline) (added 2026-11, deepening)

**Do this.** Create `prefix_cache_sim.py` with this content, then run `python3 prefix_cache_sim.py`.

```python
"""Toy model of exact-prefix prompt caching with a TTL. Teaching frame only:
this is not Claude Code's code and not the API's code."""
import hashlib


class PrefixCache:
    def __init__(self, ttl_seconds):
        self.ttl = ttl_seconds
        self.expires = {}  # fingerprint of a whole prefix -> time its cache entry ends

    def request(self, model, blocks, now):
        """blocks is a list of (layer, text). Returns (cached_tokens, new_tokens).
        A block is a hit only if the exact prefix up to and including it was cached
        for the same model and has not expired. Every use resets the timer."""
        prefix = hashlib.sha256(model.encode("utf-8"))
        cached = total = 0
        for layer, text in blocks:
            prefix.update(b"\x00" + text.encode("utf-8"))
            key = prefix.hexdigest()
            tokens = len(text.split())  # one word is one token: a deliberate toy choice
            total += tokens
            if self.expires.get(key, -1) >= now:
                cached += tokens
            self.expires[key] = now + self.ttl
        return cached, total - cached


def words(tag, count):
    return " ".join(f"{tag}{i}" for i in range(count))


def build(tools_tokens=60, project_tag="claude", turns=()):
    blocks = [
        ("1 system prompt", words("sys", 40)),
        ("1 tool definitions", words("tool", tools_tokens)),
        ("2 project context", words(project_tag, 20)),
    ]
    for number, size in enumerate(turns):
        blocks.append(("3 conversation", words(f"turn{number}_", size)))
    return blocks


cache = PrefixCache(ttl_seconds=300)


def show(label, now, blocks, model="model-a"):
    cached, new = cache.request(model, blocks, now)
    print(f"{label}: cached={cached} new={new}")


show("1 first request", 0, build(turns=[30]))
show("2 append a message", 60, build(turns=[30, 25]))
show("3 append another message", 120, build(turns=[30, 25, 10]))
show("4 project context text changed", 130,
     build(project_tag="rules", turns=[30, 25, 10]))
show("5 same request again", 140, build(project_tag="rules", turns=[30, 25, 10]))
show("6 tool list grows", 150,
     build(tools_tokens=90, project_tag="rules", turns=[30, 25, 10]))
show("7 model switched", 160,
     build(tools_tokens=90, project_tag="rules", turns=[30, 25, 10]), model="model-b")
show("8 same request after 301 s idle", 461,
     build(tools_tokens=90, project_tag="rules", turns=[30, 25, 10]), model="model-b")
```

**You should see** exactly this:

```text
1 first request: cached=0 new=150
2 append a message: cached=150 new=25
3 append another message: cached=175 new=10
4 project context text changed: cached=100 new=85
5 same request again: cached=185 new=0
6 tool list grows: cached=40 new=175
7 model switched: cached=0 new=215
8 same request after 301 s idle: cached=0 new=215
```

**Why:** each line is one rule from lesson section 3.11.

- Lines 2 and 3: a new message only changes layer 3, so layers 1 and 2 stay cached. Even the old conversation turns are hits, because the prefix up to them is unchanged.
- Line 4: the project-context text changed, so that block and everything after it is recomputed (85 = 20 + 30 + 25 + 10). The system prompt and tool definitions (100 tokens) are still hits. In real Claude Code, editing `CLAUDE.md` mid-session does not do this, because the file is read at session start and held in memory. The change reaches the prompt after `/clear`, `/compact` or a restart, and that is when layer 2 changes.
- Line 6: a change in layer 1 (a tool definition) invalidates everything after it. Only the 40 system-prompt tokens before it are hits. This is why connecting an MCP server mid-session breaks the cache when tool definitions load upfront.
- Line 7: the cache is per model. Switching with `/model` re-reads the whole history uncached.
- Line 8: the timer. After a pause longer than the TTL, the whole prefix is reprocessed as uncached input. The toy does not model what real Claude Code does with `/compact` after a pause, but the lesson says it costs most then.

**Try it.** Change `ttl_seconds=300` to `ttl_seconds=3600` and run again. Lines 1 to 7 do not change. Line 8 now prints `cached=215 new=0`, because 301 seconds is inside a one-hour TTL. That is the effect of `promptCacheTtl` set to `1h`, at the price of a higher cache-write rate.

---

## Step 16 — The order of one tool call, as a toy (free, offline) (added 2026-11, deepening)

**Do this.** Create `harness_order.py`, then run `python3 harness_order.py`.

```python
"""Toy model of the order the lesson assembles for one tool call:
PreToolUse hook, then rules (deny, ask, allow), then the mode.
Teaching frame only. The docs give pairwise orders, not this single list."""
import fnmatch

RULES = {
    "deny": [("Bash", "aws *")],
    "ask": [],
    "allow": [("Bash", "aws s3 ls"), ("Bash", "npm test")],
}
# Which tools would prompt in each mode when no rule or hook decides. A simplification.
PROMPTS = {
    "default": {"Bash", "Edit", "Write"},
    "acceptEdits": {"Bash"},
    "dontAsk": {"Bash", "Edit", "Write"},
}


def first_match(tool, arg):
    for kind in ("deny", "ask", "allow"):  # the first match in this order wins
        for rule_tool, pattern in RULES[kind]:
            if rule_tool == tool and fnmatch.fnmatchcase(arg, pattern):
                return kind
    return None


def decide(tool, arg, hook, mode):
    trace = []
    verdict = hook(tool, arg) if hook else None
    if verdict:
        trace.append(f"hook: {verdict[0]}")
        if verdict[0] == "exit2":
            return "blocked", trace  # stops the call before rules are evaluated
        if verdict[0] == "rewrite":
            arg = verdict[1]  # rules are evaluated against the rewritten input
    says = verdict[0] if verdict else None
    if says == "deny":
        return "blocked", trace
    rule = first_match(tool, arg)
    trace.append(f"rules (input {arg!r}): {rule}")
    if rule == "deny":
        return "blocked", trace  # a hook "allow" cannot override this
    if rule == "ask" or says == "ask":
        prompts = True
    elif rule == "allow" or says == "allow":
        prompts = False
    else:
        prompts = tool in PROMPTS[mode]
    if prompts:
        return ("blocked" if mode == "dontAsk" else "prompt"), trace
    return "runs", trace


def hook_allow(tool, arg):
    return ("allow",)


def hook_exit2(tool, arg):
    return ("exit2",)


def hook_rewrite(tool, arg):
    return ("rewrite", "aws s3 ls") if arg == "npm test" else None


def show(label, tool, arg, hook=None, mode="default"):
    outcome, trace = decide(tool, arg, hook, mode)
    print(f"{label}: {outcome}")
    for line in trace:
        print("    " + line)


show("A allow rule", "Bash", "npm test")
show("B deny beats a narrower allow", "Bash", "aws s3 ls")
show("C hook allow cannot beat a deny rule", "Bash", "aws s3 ls", hook_allow)
show("D hook exit 2 beats an allow rule", "Bash", "npm test", hook_exit2)
show("E hook rewrites the input", "Bash", "npm test", hook_rewrite)
show("F1 Edit, default mode", "Edit", "app.py")
show("F2 Edit, acceptEdits mode", "Edit", "app.py", mode="acceptEdits")
show("F3 Edit, dontAsk mode", "Edit", "app.py", mode="dontAsk")
show("G hook allow skips the prompt", "Edit", "app.py", hook_allow)
```

**You should see** exactly this:

```text
A allow rule: runs
    rules (input 'npm test'): allow
B deny beats a narrower allow: blocked
    rules (input 'aws s3 ls'): deny
C hook allow cannot beat a deny rule: blocked
    hook: allow
    rules (input 'aws s3 ls'): deny
D hook exit 2 beats an allow rule: blocked
    hook: exit2
E hook rewrites the input: blocked
    hook: rewrite
    rules (input 'aws s3 ls'): deny
F1 Edit, default mode: prompt
    rules (input 'app.py'): None
F2 Edit, acceptEdits mode: runs
    rules (input 'app.py'): None
F3 Edit, dontAsk mode: blocked
    rules (input 'app.py'): None
G hook allow skips the prompt: runs
    hook: allow
    rules (input 'app.py'): None
```

**Why:** each case is one documented fact from lesson section 4 ("Harness order for one tool call").

- B: "deny, then ask, then allow. The first match in that order determines the outcome", whatever the specificity. The broad `aws *` deny beats the narrow `aws s3 ls` allow.
- C: a hook `"allow"` skips the prompt but deny and ask rules are still evaluated. This is common mistake 15.
- D: exit code 2 stops the call before rules are evaluated, so the block holds even with an allow rule.
- E: `updatedInput` replaces the input, and the rules see the replaced input. Here the rewrite walks into a deny rule.
- F1 to F3: with no rule and no hook, the mode decides. `dontAsk` turns every would-be prompt into a denial.
- G: a hook `"allow"` removes the prompt that the mode would have shown.

**What the toy cannot tell you.** The lesson says the position of the auto-mode classifier relative to `PreToolUse` hooks is not stated in the docs pages read, so the toy has no `auto` mode. The mode table is a simplification: real `acceptEdits` also lets common filesystem commands through. The toy's rule patterns use `fnmatch` for convenience, which is not Claude Code's matcher. Write down which rows you would want to test in a real session.

---

## Step 17 — The compaction unit trap and the 100K floor (free, offline) (added 2026-11, deepening)

**Do this.** Create `compact_units.py` and run it.

```python
"""Units for the compaction window. Teaching frame only, from lesson section 3.18."""
MIN_WINDOW = 100_000


def from_env(text):
    return int(text)  # CLAUDE_CODE_AUTO_COMPACT_WINDOW: a bare number is tokens


def from_command(text):
    text = text.strip().lower()
    if text.endswith("k"):
        return int(text[:-1]) * 1000
    return int(text) * 1000  # "/autocompact 200" means 200,000


def check(requested, model_window=1_000_000):
    if requested < MIN_WINDOW:
        return "treated as the 100K minimum (warning)"
    return f"compacts at {min(requested, model_window):,} tokens"


for label, tokens in [
    ("env 200", from_env("200")),
    ("command 200", from_command("200")),
    ("command 500k", from_command("500k")),
    ("env 200000", from_env("200000")),
    ("command 2000k", from_command("2000k")),
]:
    print(f"{label}: {check(tokens)}")
```

**You should see** exactly this:

```text
env 200: treated as the 100K minimum (warning)
command 200: compacts at 200,000 tokens
command 500k: compacts at 500,000 tokens
env 200000: compacts at 200,000 tokens
command 2000k: compacts at 1,000,000 tokens
```

**Why:** the same digits mean different things in the two places (common mistake 14). The lesson gives three limits: a minimum of 100K, a cap at the model's context window (the 1M window in this toy), and the unit rule. **What a value under 100K does (model-config page, "Values and warnings"):** Claude Code shows a warning that the value reads as `<N>` tokens and treats it as the 100K minimum, and the session then uses the smaller of 100,000 and the model's window. So `env 200` compacts at 100K, not at 200 tokens and not at the 200K you may have meant. The toy's first line is a short paraphrase, not Claude Code's exact message. To see the real warning, set the value in a throwaway session and watch. For models with a native 1M window the default compact point is about 967K tokens, and `CLAUDE_CODE_DISABLE_1M_CONTEXT=1` moves it to 200K. Those numbers are version-gated: check them in `model-config` before relying on them.

---

## Step 18 — Read the cache in a real session (small cost) (added 2026-11, deepening)

**Do this**

1. In your project, start `claude` and do two or three small turns (for example, ask about `app.py`). Type `/usage` and read the `Prompt cache (main)` line. Write down the hit ratio and whether the cache is warm. (This line needs v2.1.251 or later.)
2. Switch model with `/model` (pick a different alias from the one you use) and ask one short question. Claude Code may ask you to confirm the switch because the cache is warm. Confirm it. (It asks only while the cache is warm and the new model did not produce the last response; v2.1.238 or later checks the TTL. [prompt-caching](https://code.claude.com/docs/en/prompt-caching).) Type `/usage` again. Write down the hit ratio and any "likely cause" text (v2.1.260 or later). Switch back if you wish.
3. Leave the session. In a terminal, run:

   ```bash
   claude -p "hello" --output-format json
   ```

   In the JSON, find `usage.cache_creation`. Write down which of `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens` is above zero.

**You should see:** in part 1, a high hit ratio after the first turn. In part 2, a lower ratio after the switch, because the cache is per model. The "likely cause" may mention the model change. In part 3, the lesson's rule: the main conversation's default TTL is one hour on a Claude subscription within plan usage, and five minutes with usage credits, an API key or a cloud provider. So you should see `ephemeral_1h_input_tokens` above zero on a subscription and `ephemeral_5m_input_tokens` above zero on an API key. If a `-p` run writes nothing to the cache (for example because the prompt is too short to cache), both may be zero. Write that down rather than guess.

**Why:** this is the real counterpart of step 15. It was not recorded by the content team, so the exact text of the `/usage` line is yours to record. If your account type is not in the lesson's two cases, say so in your notes.

---

## Step 19 — Tool search and `(deferred)` tools (free apart from tokens; needs an MCP server) (added 2026-11, deepening)

**Skip this step if you have no MCP server configured.** MCP is module 5, and this lab does not add one.

**Do this.** With an MCP server already configured:

1. Start `claude`, type `/context`, and note how the MCP tools are listed (look for the labels `(deferred)` or `(loaded on-demand)`). Exit.
2. Start with tool search off for this launch:

   ```bash
   ENABLE_TOOL_SEARCH=false claude
   ```

   Type `/context` again and compare the tool lines and the total.
3. Optional: start with `ENABLE_TOOL_SEARCH=auto:5 claude` and compare once more.

**You should see:** by default (variable unset) the MCP tools are deferred, so only their names are in the window. With `false` all MCP tool definitions load upfront, so the tool lines are larger and the labels are gone. With `auto:5`, tools load upfront if their definitions total under 5% of the context window and are deferred at 5% or more. Which side of the line you land on depends on your server.

**Why:** this is lesson section 3.12. Tool definitions cost context on every request, and with tool search the list from the first request is kept for the whole conversation, so a server that connects late does not break the cache. On models earlier than those named in the lesson all MCP tools load upfront whatever you set.

---

## Step 20 — A subagent keeps the heavy reading out of your window (small cost) (added 2026-11, deepening)

**Do this**

1. In a fresh `claude` session in your project, type `/context` and note the total.
2. Type:

   ```text
   use the Explore subagent to find where multiply is defined and what it returns. report only the file name and the one-line answer.
   ```

3. Look at the tool call on screen. Write down its tool name. Approve a prompt only if you understand it.
4. Type `/context` again and note the growth. Compare it with the growth you saw in step 6 after reading files in the main window.

**You should see:** a call named `Agent` (not `Task`: it was renamed in v2.1.63). It runs in a separate context window. The subagent's own reads and searches do not appear in your conversation, only its final result. The growth in the main window should be small. Explore is read-only: `Write` and `Edit` are denied for it. If Claude did the search itself and did not spawn a subagent, say so in your notes and ask once more by name.

**Why:** lesson section 3.14. The `Agent` tool returns only the subagent's final result to the parent. In the docs' example, a subagent used 9,890 tokens in its own window and 420 tokens came back. Your numbers will be far smaller on a tiny project, so the effect is hard to see here. The point of the step is the tool name and the "summary only" return, not the size.

**Limit.** Do not run `/rewind` expecting subagent edits to come back. Rewind does not usually restore subagent edits.

---

## Step 21 — The limits on `Read` and `Bash` output (cost: can be tens of thousands of input tokens) (added 2026-11, deepening)

**Do this**

1. In your second terminal, in the project folder, make a synthetic file that is larger than 256 KB:

   ```bash
   python3 -c "open('big.txt', 'w').write('line of filler text\n' * 14000)"
   ls -l big.txt
   ```

2. In Claude Code, type:

   ```text
   use the Read tool, not Bash, to read the whole of big.txt in one call. tell me exactly what the tool returned: an error, a partial view, or the content. do not retry and do not page.
   ```

3. Then type:

   ```text
   run this with the Bash tool and tell me exactly what came back, quoting the first 40 characters and any file path shown: python3 -c "print('x' * 40000)"
   ```

4. Type `/context` and look at how much the two results added.
5. Clean up: `rm big.txt`.

**You should see:** `ls` reports about 280,000 bytes. In part 2, `Read` refuses a whole file over 256 KB with an error that points to `offset` and `limit` or to `Grep`. On v2.1.296 or later Claude may instead set `allow_large: true`, sized against the room left in the window, and then you will see content and a larger cost. Either result is useful: write down which. In part 3, the output is about 40,000 characters, over the roughly 30,000 limit for a valid result, so you should see a saved file path and a preview of at most the first 2,000 characters, not the whole output.

**Why:** lesson section 3.15. Every tool result stays in the window for the rest of the session, so the harness caps what comes back. A `PARTIAL view` read does not satisfy the read-before-edit check (step 9). The exact wording of the notices was not recorded by the content team, so copy what you see.

---

## Step 22 — See a real `tool_use` block, and why you do not parse the transcript (small cost) (added 2026-11, deepening)

**Do this**

1. In your project, create a tiny file:

   ```bash
   printf 'hello from the lab\nsecond line\n' > README.md
   ```

2. Run:

   ```bash
   claude -p "Read README.md and tell me its first line" --output-format stream-json --verbose
   ```

3. In the output, find the `tool_use` block. Write down its `name` and its `input`.
4. Look back at your step 12 transcript. In your notes, write one sentence on why a script that reads that file directly is a risk, and name two documented alternatives.

**You should see:** a `tool_use` block with `name` set to `Read` and an `input` that holds the path of `README.md`. The reply says the first line is `hello from the lab`. The `Read` call needs no permission, so `-p` can run it.

**Why:** this is the closest documented view of the 2.2 `tool_use` block. Compare `name` and `input` with the fields you read in your 2.2 loop. The transcript's entry format is internal and changes between versions, so a script that parses it can break on any release. The documented alternatives are `/export`, `claude -p --output-format json` or `stream-json`, the `transcript_path` field that hooks receive, and the Agent SDK.

---

## Step 23 — Redraw the flow with the deepening parts (free) (added 2026-11, deepening)

**Do this.** Open your step 14 drawing and add, in a different colour or under a new heading in `~/cc-lab/flow-3.2.md`:

1. The `PreToolUse` hook box before the permission check, with its exits (exit 2 or deny blocks, `allow` skips the prompt, `updatedInput` rewrites the input).
2. The rules box (deny, then ask, then allow) and the mode box after it.
3. `PostToolUse` after the tool runs, and `PostToolBatch` after a parallel batch.
4. A "prompt cache" box around the front of the request, with the three layers, and a note on which boxes in your drawing would change the prefix.
5. A "subagent" box off the `Agent` tool, with its own window and the summary coming back.
6. A `PreCompact` hook box before compaction, and what comes back after it.

Mark each box either "documented" or "team's assembly". Use the lesson's honesty note under "Harness order for one tool call".

**You should see:** when you finish, compare with the "Harness order" diagram in lesson section 4. Your drawing is right if it claims the pairwise facts (a hook runs before the prompt, deny beats allow, exit 2 stops before rules, rules see the rewritten input) and marks the single end-to-end order as the team's assembly. It is also right if it marks the auto-mode classifier's position as not stated in the docs.

**Why:** the outcome of this topic is a drawing you can defend. After the deepening, a defensible drawing separates what the docs state from what the content team assembled.

**Not practised in this lab:** the `PreCompact` hook itself. The settings wrapper that registers a hook was not copied from a docs page in the lesson, so the lab does not give one. You will register hooks in topic 4.4. What you can do now is read the input the lesson shows (lesson section 5, Part 4) and say what exit code 2 would do for `manual` and for `auto`.

---

## Finish

1. Keep `~/cc-lab/flow-3.2.md`. The interview questions for this topic ask you to draw this flow.
2. Remove `notes.txt` from the project if you do not want it. Leave `scratch.txt` alone: it should not exist. Also remove `big.txt` and `README.md` if you made them in steps 21 and 22.
3. Answer the "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. There are six now. Questions 4 to 6 were added in the deepening.

**Checklist for steps 15 to 23 (added 2026-11, deepening)**

- [ ] `prefix_cache_sim.py` printed the eight lines, and you can say why line 4 changes less than line 6.
- [ ] `harness_order.py` printed the nine cases, and you can explain C and D in one sentence each.
- [ ] `compact_units.py` printed five lines, and you can say what Claude Code does with `CLAUDE_CODE_AUTO_COMPACT_WINDOW=200` (a warning, then compaction at 100K).
- [ ] A `Prompt cache (main)` line from `/usage` before and after a `/model` switch, and the TTL bucket from `usage.cache_creation`.
- [ ] (If you have an MCP server) `/context` with tool search on and off.
- [ ] An `Agent` tool call for the Explore subagent, and the size of its effect on `/context`.
- [ ] What `Read` did with a file over 256 KB, and what `Bash` did with a 40,000-character output.
- [ ] A real `tool_use` block with its `name` and `input`.
- [ ] The redrawn flow, with each box marked "documented" or "team's assembly".

The checklist below is the original one for steps 0 to 14.

**Checklist — you have seen each of these with your own eyes**

- [ ] `/context` output before any request, with the window already partly used.
- [ ] The list of tools in your own session, with a note on `Glob` and `Grep`, and any search recorded as a `Bash` call.
- [ ] One request recorded as a turn log, with the phase and the 2.2 name for every tool call.
- [ ] `/context` output after the request, larger than before.
- [ ] A denied tool call that did not end the session.
- [ ] `LAB_VAR=[]` from a second `Bash` call, and a `cd` that was not kept.
- [ ] An `Edit` that used a longer `old_string` because the short one appeared three times.
- [ ] A file restored from a checkpoint, and one line on what a checkpoint cannot undo.
- [ ] `/context` before and after `/compact`, and what happened to the chat rule.
- [ ] The transcript `.jsonl` file for your session, opened read-only.
- [ ] A new session that did not know the previous one, and a resumed session that did.
- [ ] One more transcript file after a fork.
- [ ] A drawing of the flow with every box linked to your 2.2 loop or marked "not in my 2.2 loop".
